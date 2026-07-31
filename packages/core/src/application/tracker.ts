import type { SignalRecordJson } from '@continuity/contracts/runtime';

import type { PollPorts } from '../capabilities.js';
import type { Clock, DigestPort, ObservedIssue } from '../ports.js';
import type { ProjectionState } from '../projection.js';
import { readState, type CommandEnvelope } from './context.js';
import { requireAcceptedProfile } from './read-session.js';
import { submitSignal } from './signals.js';

/**
 * `continuity poll <owner>/<repo>` — the product's front door (ADR-0028).
 *
 * **Propose-only is structural, not policed** — and since `C10` the type
 * checker is what says so (ADR-0049). {@link pollTracker} is handed
 * {@link PollPorts}: one tracker read, one Signal ingress, and the two reads a
 * write session needs. `openCaseCommand` and `acceptCaseCommand` want
 * `definitions` and a publication target, and `startRunCommand` wants the
 * aggregate, so **none of the three can be called from here** — the argument
 * does not typecheck, and a `capability-boundaries.test.ts` fixture fails
 * compilation if it ever does.
 *
 * Until then this paragraph claimed the same thing about **imports**, which was
 * true and was not the property a reader took from it: the module was handed
 * `ApplicationPorts`, so `ports.publication.pushCandidate` was reachable in this
 * body with no import at all. Guard 13 still holds the one clause a type cannot
 * — accepting a Project Profile needs nothing this surface does not already
 * hold (ADR-0049 D-H) — and a test asserts the whole property from outside,
 * over the ledger footprint.
 *
 * **A poll is not atomic, and that is the decision.** Each observed issue is
 * submitted through the Signal Gateway in its own write session, so a poll
 * interrupted halfway has recorded exactly the facts it observed, and a re-poll
 * is idempotent by fingerprint. The cost is one ledger replay per issue,
 * bounded by the adapter's page bound.
 *
 * **The read happens before any write lock is taken.** No lock is ever held
 * across a network call — which matters, because deferral entry 2's observed
 * trigger is "a user blocked by the lock during a real run".
 */

/** The fingerprint a polled issue gets: the immutable node id, and nothing else. */
export function trackerFingerprint(provider: 'github', itemId: string): string {
  return `${provider}:issue:${itemId}`;
}

/**
 * What the poll can say about the Cases that cite an observed ask. It
 * **proposes**; it never resolves. Ambiguity is reported (R6 §11.5: a mapping
 * "may not select one of multiple plausible Cases silently").
 */
export type TrackerCorrelation =
  | {
      readonly kind: 'no-case';
      /** The exact, runnable line a human may choose to type. Nothing runs it. */
      readonly openCommand: string;
      /** Reviewed proposals the project already carries, as candidates. */
      readonly candidateProposals: readonly string[];
    }
  | {
      readonly kind: 'one-case';
      readonly caseId: string;
      readonly title: string;
      readonly acceptance: string;
      readonly lifecycle: string;
    }
  | { readonly kind: 'many-cases'; readonly caseIds: readonly string[] };

export interface PolledIssue {
  /** The provider's immutable node id — the identity. */
  readonly itemId: string;
  /** The issue number as a string. Mutable, and labelled as such everywhere. */
  readonly displayKey: string;
  /** The title as the provider reported it. **Observed**, never accepted scope. */
  readonly observedTitle: string;
  readonly url: string;
  readonly fingerprint: string;
  /**
   * The envelope that was submitted, verbatim. It validates against the public
   * `signal.schema.json`, so a human can pipe it back into
   * `continuity signal submit -` and watch it deduplicate: the proof that a
   * poll has no privileged ingress (ADR-0028 D-E).
   */
  readonly envelope: Record<string, unknown>;
  readonly outcome: 'recorded' | 'remembered';
  /** The Signal this ask is, whether it was recorded now or remembered. */
  readonly signalId: string;
  /**
   * For a remembered ask only: whether the content the provider reports now
   * differs from the content the remembered Signal recorded. A derived
   * comparison at the surface, adding no event and no field — and it cannot say
   * *what* changed, because showing a delta is entry 8's machinery.
   */
  readonly contentChanged?: boolean;
  readonly correlation: TrackerCorrelation;
}

export interface PollTrackerResult {
  readonly provider: 'github';
  readonly container: string;
  /** The host the credential was sent to. Every readout names it. */
  readonly host: string;
  readonly itemsRead: number;
  readonly pullRequestsSkipped: number;
  readonly morePagesExist: boolean;
  readonly issues: readonly PolledIssue[];
  readonly recorded: number;
  readonly remembered: number;
}

export interface PollTrackerInput {
  readonly container: string;
  /**
   * Reviewed Case proposals the project already carries under
   * `.continuity/cases/`, supplied by the surface because the domain reads no
   * filesystem. They are named as candidates a human chooses between — never
   * one chosen for them.
   */
  readonly candidateProposals?: readonly string[];
}

export async function pollTracker(
  ports: PollPorts,
  envelope: CommandEnvelope,
  input: PollTrackerInput,
): Promise<PollTrackerResult> {
  await requireAcceptedProfile(ports);

  // One bounded read, before any lock. A poll that cannot read records nothing.
  const observation = await ports.tracker.observeOpenIssues(input.container);

  // What the ledger already remembers, read once, so the content comparison
  // below is against the record as it stood before this poll began.
  const before = await readState(ports);

  const issues: PolledIssue[] = [];
  for (const issue of observation.issues) {
    const fingerprint = trackerFingerprint(observation.provider, issue.itemId);
    const remembered = before.signalIdByFingerprint.get(fingerprint);
    const rememberedSignal = remembered ? before.signals.get(remembered) : undefined;

    const submitted = buildEnvelope(ports, envelope, observation.container, issue, fingerprint);
    // The one ingress. Every guarantee it carries — the `mutation_authority`
    // const, the envelope digest, the fingerprint deduplication, the trace
    // parent — comes from here unchanged, because there is no second path.
    const result = await submitSignal(ports, envelope, { envelope: submitted });
    const signalId =
      result.outcome === 'accepted' ? result.signal.signalId : result.duplicateOfSignalId;

    issues.push({
      itemId: issue.itemId,
      displayKey: issue.displayKey,
      observedTitle: issue.title,
      url: issue.url,
      fingerprint,
      envelope: submitted,
      signalId,
      ...(result.outcome === 'accepted'
        ? { outcome: 'recorded' as const }
        : {
            outcome: 'remembered' as const,
            // Only sayable when the remembered Signal recorded a digest to
            // compare against: a Signal a human typed carries none.
            ...(rememberedSignal?.externalRef === undefined
              ? {}
              : {
                  contentChanged:
                    rememberedSignal.externalRef.observedContentDigest !== issue.contentDigest,
                }),
          }),
      // Correlated against the state as it stood **before** this poll: a Case
      // can only cite a Signal that already existed, so a freshly recorded ask
      // is always uncited, and says so.
      correlation: correlate(before, signalId, input.candidateProposals ?? []),
    });
  }

  const recorded = issues.filter((entry) => entry.outcome === 'recorded').length;
  return {
    provider: observation.provider,
    container: observation.container,
    host: observation.host,
    itemsRead: observation.itemsRead,
    pullRequestsSkipped: observation.pullRequestsSkipped,
    morePagesExist: observation.morePagesExist,
    issues,
    recorded,
    remembered: issues.length - recorded,
  };
}

/**
 * The envelope a poll submits — exactly an envelope a human could have typed.
 * Its trace parent is derived from the fingerprint and the command's own
 * correlation id, so it is a real W3C value rather than a fabricated one and a
 * re-poll of the same ask reproduces it.
 */
function buildEnvelope(
  ports: { readonly clock: Clock; readonly digest: DigestPort },
  envelope: CommandEnvelope,
  container: string,
  issue: ObservedIssue,
  fingerprint: string,
): Record<string, unknown> {
  const seed = ports.digest
    .sha256(`${envelope.correlationId} ${fingerprint}`)
    .replace('sha256:', '');
  const externalRef: NonNullable<SignalRecordJson['external_ref']> = {
    provider: 'github',
    container,
    item_id: issue.itemId,
    display_key: issue.displayKey,
    url: issue.url,
    observed_content_digest: issue.contentDigest,
  };
  return {
    specversion: '1.0',
    id: fingerprint,
    // Where the ask came from, in the provider's own terms. Deliberately not
    // the host that answered: the record says nothing about authentication or
    // about which deployment an operator pointed a credential at (D-G).
    source: `github:${container}`,
    type: 'tracker.issue-observed',
    time: ports.clock.now(),
    subject: `${container}#${issue.displayKey}`,
    datacontenttype: 'application/json',
    correlationid: envelope.correlationId,
    causationid: envelope.causationId,
    traceparent: `00-${seed.slice(0, 32)}-${seed.slice(32, 48)}-01`,
    data: {
      summary: issue.title,
      fingerprint,
      mutation_authority: false,
      evidence_refs: [],
      external_ref: externalRef,
    },
  };
}

/** Deterministic, and propose-only. Nothing here opens, accepts, or authorizes. */
function correlate(
  state: ProjectionState,
  signalId: string,
  candidateProposals: readonly string[],
): TrackerCorrelation {
  const citing = [...state.cases.values()].filter((entry) =>
    entry.record.signalIds.includes(signalId),
  );

  if (citing.length === 1) {
    const only = citing[0];
    if (only) {
      return {
        kind: 'one-case',
        caseId: only.record.caseId,
        title: only.record.title,
        acceptance: only.acceptance,
        lifecycle: only.lifecycle,
      };
    }
  }
  if (citing.length > 1) {
    return { kind: 'many-cases', caseIds: citing.map((entry) => entry.record.caseId) };
  }
  return {
    kind: 'no-case',
    openCommand: `continuity case open --from-signal ${signalId} --from <path/to/proposal>`,
    candidateProposals,
  };
}
