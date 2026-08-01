import type { Decision } from '@continuity/contracts/runtime';

import { utf8ByteLength } from '../bytes.js';
import { acceptBrief } from '../engine.js';
import { UsageError } from '../errors.js';
import type { BriefAcceptPorts } from '../capabilities.js';
import {
  assertProjectNamespace,
  BRIEF_WORDS,
  priorAcceptance,
  reviewedArtifactKey,
} from '../reviewed-artifact.js';
import {
  assertDecisionReasonCode,
  humanReviewDecision,
  withWriteSession,
  type CommandEnvelope,
} from './context.js';
import { requireAcceptedProfile } from './read-session.js';

/**
 * `continuity brief accept` — the review gate in front of a consumer-owned
 * Brief, the ninth noun and the only free text that ever reaches a delegated
 * worker (ADR-0025 D-B).
 *
 * It is `procedure accept`'s mechanism, unchanged: the file is the consumer's,
 * committed in their repository; the only thing acceptance writes is the ledger
 * — a `decision.recorded` and a `brief.accepted` — and the digest recorded
 * there is what the loader recomputes afterwards. Continuity never writes a
 * Brief.
 *
 * The Brief is **system-input**. Nothing a worker prints in response ever
 * becomes an instruction, a parameter, or a change to what Continuity does
 * next; the only thing Continuity reads back from a delegated run is its own
 * observation of the workspace.
 */
export interface AcceptBriefInput {
  /** The Brief's own bytes, exactly as the file contains them. */
  readonly text: string;
  /** How the file is named on the surface that reported it, for messages. */
  readonly location: string;
  readonly briefId: string;
  readonly version: string;
  readonly reasonCode: string;
  /**
   * Record the acceptance only while the ledger holds **none** for this
   * version (ADR-0055 D-D clause 3). The served surface passes it; the CLI
   * does not — see the same field on {@link AcceptProcedureInput}.
   */
  readonly onlyWhileUnaccepted?: boolean;
}

export interface AcceptBriefResult {
  readonly briefId: string;
  readonly version: string;
  readonly digest: string;
  readonly bytes: number;
  readonly decision: Decision;
  readonly acceptedAt: string;
  /** True when this exact version and digest had already been accepted. */
  readonly alreadyAccepted: boolean;
}

/**
 * How big a Brief may be. It is bounded because it is written to a worker's
 * stdin, and an unbounded write to a pipe a worker never drains would hang a
 * Run. 64 KiB is far more prose than a reviewable Brief has any business
 * carrying, which is the other half of the reason.
 */
export const MAX_BRIEF_BYTES = 65536;

/**
 * Everything a Brief can be refused for, in one place — applied at acceptance
 * so a consumer fails fast, and again at load, because a file can be edited
 * after it was accepted and a digest is what catches that.
 */
export function assertAcceptableBrief(text: string, location: string): void {
  if (text.trim().length === 0) {
    throw new UsageError(
      `${location} is empty, so it was refused. A Brief is the only thing a delegated worker is ` +
        'told; an empty one would send a worker off with no instruction at all.',
    );
  }
  const bytes = utf8ByteLength(text);
  if (bytes > MAX_BRIEF_BYTES) {
    throw new UsageError(
      `${location} is ${bytes} bytes, and a Brief may be at most ${MAX_BRIEF_BYTES}. It is ` +
        'bounded because it is written to a worker’s stdin, and because a Brief longer than ' +
        'this is not a thing a human reviews. Shorten it, or split the work into more than one ' +
        'Case.',
    );
  }
}

export async function acceptProjectBrief(
  ports: BriefAcceptPorts,
  envelope: CommandEnvelope,
  input: AcceptBriefInput,
): Promise<AcceptBriefResult> {
  const reasonCode = assertDecisionReasonCode(input.reasonCode);
  await requireAcceptedProfile(ports);

  // The reserved namespace, asked here rather than on the surface that happens
  // to be calling. Until `C12` a Procedure was refused in this layer and a Brief
  // only in the CLI, so this command would record an acceptance its own loader
  // refuses by name (ADR-0051 D-A).
  assertProjectNamespace(BRIEF_WORDS, input.briefId);
  assertAcceptableBrief(input.text, input.location);
  const digest = ports.digest.sha256(input.text);
  const bytes = utf8ByteLength(input.text);

  return withWriteSession(
    ports,
    envelope,
    'continuity.brief.accept',
    undefined,
    async (session) => {
      const key = reviewedArtifactKey(input.briefId, input.version);
      const existing = session.state.acceptedBriefs.get(key);
      // Authority, re-derived from the writer's own replay (ADR-0055 D-D
      // clause 3): an artefact already accepted is not awaiting an acceptance,
      // whatever a page read before the lock.
      if (input.onlyWhileUnaccepted === true && existing) {
        throw new UsageError(
          `${key} is not awaiting an acceptance, so nothing was recorded. An acceptance is ` +
            'recorded only where the record itself proposes one, and by the moment this was ' +
            'read under the lock, the ledger already held one for this version.',
          'other',
        );
      }
      const prior = priorAcceptance({
        key,
        existing,
        digest,
        decisions: session.state.decisions,
      });
      if (prior && existing) {
        return {
          briefId: input.briefId,
          version: input.version,
          digest,
          bytes: existing.bytes,
          decision: prior,
          acceptedAt: existing.acceptedAt,
          alreadyAccepted: true,
        };
      }

      const decisionId = ports.ids.next('decision');
      const at = session.context.at;
      const decision = humanReviewDecision({
        decisionId,
        at,
        actor: envelope.actor,
        reasonCode,
        kind: 'brief-acceptance',
        target: { type: 'brief', id: key },
        scope: ['brief'],
        summary:
          `Accept the consumer-owned Brief ${key} as reviewed at ${input.location}. Its digest is ` +
          'pinned: a delegation step loads it only while the file still matches what was reviewed. ' +
          'It is the only free text a delegated worker is given, and it grants no authority — ' +
          'the declared Checks decide what a delegated Run proves.',
      });

      await session.apply(
        acceptBrief(session.state, session.context, {
          briefId: input.briefId,
          version: input.version,
          briefDigest: digest,
          bytes,
          decision,
        }),
      );

      session.span.setAttributes({ 'continuity.decision.id': decisionId });
      return {
        briefId: input.briefId,
        version: input.version,
        digest,
        bytes,
        decision,
        acceptedAt: at,
        alreadyAccepted: false,
      };
    },
  );
}
