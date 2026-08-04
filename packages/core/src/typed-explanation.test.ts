import type {
  DomainEvent,
  PendingEvent,
  ProcedureDefinition,
  RunExplanationPublishDetails,
  RunExplanationStepDetails,
} from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { readState } from './application/context.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import {
  explainRun,
  inspectCase,
  inspectSignal,
  listAcceptedBriefs,
  listCases,
  listRuns,
  listSignals,
} from './application/queries.js';
import { withReadSession } from './application/read-session.js';
import { resumeReadiness, type ResumeReadiness } from './application/resume-plan.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import {
  composeStudioSnapshot,
  deriveProfileRescan,
  type StudioSnapshotInputs,
} from './application/studio.js';
import { renderPublicationRows, renderStepDetails } from './explanation-text.js';
import { PersistenceError } from './errors.js';
import type { ApplicationPorts, LedgerPort } from './ports.js';
import { candidateRef } from './publication-text.js';
import {
  createTestPorts,
  DELEGATION_PROCEDURE,
  PROPOSAL,
  SIGNAL_ENVELOPE,
  StubDefinitions,
  StubPublication,
  StubScanner,
  StubWorkspace,
  TEST_ENVELOPE,
  WORKER_COMMAND,
  type TestPortsOverrides,
} from './test-doubles.js';

/**
 * **`C11`'s behavioural proofs: a fact travels as a fact** (ADR-0050).
 *
 * Two of the session's four proofs live here, because both can be stated
 * against the code as it is and both are **red** at the baseline for the reason
 * they name. The other two — historical decoding, and exhaustive rendering per
 * executor detail variant — need the typed carrier itself and live in
 * `run-explanation-decoding.test.ts`.
 *
 * Nothing here is hand-authored: every explanation below is produced by the
 * real query over a ledger the real engine wrote, exactly as ADR-0031 D-M
 * requires of a Studio input.
 */

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';
const CANDIDATE_COMMIT = 'c'.repeat(40);

const OPTIONS = {
  capturePolicy: 'standard',
  projectRoot: '/tmp/a-machine/tiny-orders',
  continuityVersion: '0.1.0',
} as const;

const PUBLISH_PROCEDURE: ProcedureDefinition = {
  ...DELEGATION_PROCEDURE,
  procedureId: 'project.delegate-verify-publish',
  mutating: true,
  steps: [
    ...DELEGATION_PROCEDURE.steps,
    { stepId: 'publish-candidate', title: 'Publish the candidate', executor: 'publish' },
  ],
};

const WORKER_PROFILE = { ...PROPOSAL, commands: { ...PROPOSAL.commands, worker: WORKER_COMMAND } };

/** A worker that changed something, which is what makes a candidate exist at all. */
const CHANGED = {
  diff: {
    changedPaths: ['src/outbox.ts'],
    filesChanged: 1,
    insertions: 3,
    deletions: 1,
    patch: 'diff --git a/src/outbox.ts b/src/outbox.ts\n',
  },
};

async function publishingProject(overrides: TestPortsOverrides = {}): Promise<ApplicationPorts> {
  const ports = createTestPorts({
    definitions: new StubDefinitions(PUBLISH_PROCEDURE),
    scanner: new StubScanner(WORKER_PROFILE),
    workspace: new StubWorkspace(CHANGED),
    ...overrides,
  });
  const proposal = await proposeProfile(ports);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal,
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

async function grantedCase(ports: ApplicationPorts): Promise<string> {
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    title: 'Verify the declared outbox test',
    intendedOutcome: 'The declared outbox test passes with Proof.',
    conditionStatement: `The declared test "${TEST_NAME}" passes.`,
    checkId: CHECK_ID,
    checkVersion: '1.0.0',
    params: { test_name: TEST_NAME },
  });
  await acceptCaseCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    reasonCode: 'outcome-agreed',
    mayPublish: true,
  });
  return opened.case.caseId;
}

const runPublishing = (ports: ApplicationPorts, caseId: string) =>
  startRunCommand(ports, TEST_ENVELOPE, {
    caseId,
    procedureId: PUBLISH_PROCEDURE.procedureId,
    procedureVersion: PUBLISH_PROCEDURE.version,
  });

const continueRun = (ports: ApplicationPorts, resumeRunId: string) =>
  startRunCommand(ports, TEST_ENVELOPE, { resumeRunId });

/** Gather the composer's inputs over one read session, exactly as the query does. */
async function gather(ports: ApplicationPorts): Promise<StudioSnapshotInputs> {
  return withReadSession(ports, async (session) => {
    const state = session.state;
    const signals = await listSignals(session);
    const cases = await listCases(session);
    const runs = await listRuns(session);
    const acceptedBriefs = await listAcceptedBriefs(session);
    return {
      generatedAt: '2026-07-31T00:00:00.000Z',
      continuityVersion: OPTIONS.continuityVersion,
      eventCount: state.events.length,
      profile: session.profile,
      profileDigest: state.profile?.digest ?? '',
      signals,
      cases,
      runs,
      acceptedBriefs,
      inspectedSignals: await Promise.all(
        signals.map((signal) => inspectSignal(session, signal.signalId)),
      ),
      inspectedCases: await Promise.all(cases.map((entry) => inspectCase(session, entry.caseId))),
      explainedRuns: await Promise.all(
        runs.map((run) =>
          explainRun(session, run.runId, {
            capturePolicy: OPTIONS.capturePolicy,
            projectRoot: OPTIONS.projectRoot,
          }),
        ),
      ),
      // The committed artefacts and the rescan derivation, exactly as the
      // query gathers them (ADR-0055 D-D clause 1).
      committedProcedures: await ports.artifacts.listProcedures(),
      committedBriefs: await ports.artifacts.listBriefs(),
      committedCaseProposals: await ports.artifacts.listCaseProposals(),
      committedSignalEnvelopes: await ports.artifacts.listSignalEnvelopes(),
      profileRescan: await deriveProfileRescan(session, ports.scanner),
      // The one reading from outside the record, gathered exactly as the query
      // gathers it: one `inspect()`, with the moment it was taken (ADR-0062 D-5).
      runLock: { observedAt: ports.clock.now(), inspected: await ports.runLock.inspect() },
      // Every Procedure the page asks about, resolved exactly as the query
      // resolves it — each Run's, and each one a Case's proposal named for its
      // first Run (ADR-0057 D-C, ADR-0060 D-D). `null` is the answer for a
      // definition that does not load here, and it is a fact rather than an
      // error.
      procedureDefinitions: new Map(
        await Promise.all(
          [
            ...new Set([
              ...runs.map((run) => run.procedure),
              ...(await Promise.all(cases.map((entry) => inspectCase(session, entry.caseId))))
                .map((record) => record.intendedProcedure)
                .filter((intended) => intended !== undefined)
                .map((intended) => `${intended.procedureId}@${intended.version}`),
            ]),
          ].map(async (ref): Promise<[string, ProcedureDefinition | null]> => {
            const [id, version] = ref.split('@');
            return ports.definitions
              .loadProcedure(id ?? '', version ?? '')
              .then((resolved): [string, ProcedureDefinition | null] => [ref, resolved.definition])
              .catch((): [string, ProcedureDefinition | null] => [ref, null]);
          }),
        ),
      ),
      acceptedProcedures: state.acceptedProcedures,
      acceptedBriefKeys: [...state.acceptedBriefs.keys()],
      // What a continuation would carry for each Run, from the module the
      // command decides from (ADR-0050 D-H).
      resumeReadiness: new Map(
        await Promise.all(
          runs.map(async (run): Promise<[string, ResumeReadiness]> => {
            const recorded = state.runs.get(run.runId);
            const [id, version] = run.procedure.split('@');
            const procedure = await ports.definitions
              .loadProcedure(id ?? '', version ?? '')
              .then((resolved): ProcedureDefinition | null => resolved.definition)
              .catch(() => null);
            if (!recorded) return [run.runId, { can: false, why: 'no record' }];
            return [
              run.runId,
              resumeReadiness({
                run: recorded,
                owner: state.cases.get(recorded.record.caseId),
                procedure,
              }),
            ];
          }),
        ),
      ),
    };
  });
}

// -------------------------------------------------------------- proof one --

/**
 * **A label is a rendering, and a fact is not.**
 *
 * The program's first named proof: change a human-readable label while holding
 * the typed facts constant, and show the old parser breaks. It is stated the
 * only way that can be checked — as the property that ought to hold. The
 * explanation's own rendering of a publish step is relabelled, nothing else is
 * touched, and the facts a reader is shown must be the same facts.
 *
 * **Red at the baseline**, and for exactly the named reason: `studio.ts` reads
 * those facts back out of the rendering with `line.startsWith('act: ')`, so a
 * label nobody declared decides whether two of the three facts exist at all.
 */
describe('C11 proof 1: a publish step’s facts survive a relabelled rendering', () => {
  it('shows the same three facts under a label the parser was never told about', async () => {
    const provider = new StubPublication();
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);
    await runPublishing(ports, caseId);

    const inputs = await gather(ports);
    const asRecorded = composeStudioSnapshot(inputs);

    // The one thing that moves: the words in front of the facts. Every typed
    // field of every step is left exactly as the query produced it.
    const relabelled = composeStudioSnapshot({
      ...inputs,
      explainedRuns: inputs.explainedRuns.map((explanation) =>
        JSON.parse(
          JSON.stringify(explanation)
            .replace(/intent: /g, 'intent — ')
            .replace(/act: /g, 'act — ')
            .replace(/observed: /g, 'observed — '),
        ),
      ),
    });

    const publishOf = (snapshot: ReturnType<typeof composeStudioSnapshot>) => {
      const step = snapshot.runs
        .flatMap((run) => run.steps)
        .find((candidate) => candidate.publish !== null);
      if (!step?.publish) throw new Error('expected a publish step on the page');
      return step.publish;
    };

    const before = publishOf(asRecorded);
    const after = publishOf(relabelled);

    // Every fact under the labels is a fact about the record, so relabelling
    // the record's rendering changes none of them.
    expect(after.intent).toBe(before.intent);
    expect(after.act).toBe(before.act);
    expect(after.observed).toBe(before.observed);
    // Was `confirmed`, the boolean; it left the payload in ADR-0065 D-9 because
    // nothing rendered it. This reads the sentence a person actually sees, which
    // is the stronger assertion for the same fact.
    expect(after.confirmation_note).toBe(before.confirmation_note);

    // And the facts are actually there — a proof that passed because both sides
    // were empty would be no proof at all.
    expect(before.act).not.toBe('');
    expect(before.observed).not.toBe('');
  });
});

// -------------------------------------------------------------- proof two --

/**
 * **The page's answer is the command's answer.**
 *
 * Half of the program's fourth proof, stated behaviourally: exactly one module
 * decides what a continuation carries, so a printed line and a refusal cannot
 * disagree. `C09` single-sourced the candidate half (ADR-0048 D-L) and left the
 * rest; ADR-0050 D-A's seventh reading measures what stayed, and these are the
 * two disagreements a scenario can reach without an exotic ledger.
 *
 * **Both red at the baseline**, in opposite directions.
 */
describe('C11 proof 2: a page offers a continuation exactly when the command allows one', () => {
  it('offers one for a failed Run whose publication is unsettled — the command does', async () => {
    // The push landed and the pull request did not: the one failure a
    // continuation answers rather than skips (ADR-0048 D-E).
    const provider = new StubPublication({ pullRequestStatus: 500 });
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);
    const half = await runPublishing(ports, caseId);
    expect(half.execution).toBe('failed');

    // The page is read **first**, because a continuation completes the Case and
    // would change the question this asks. This is the assertion: it offers it.
    const page = composeStudioSnapshot(await gather(ports));
    const failed = page.runs.find((run) => run.run_id === half.run.runId);
    expect(failed?.next_command?.command).toBe(`continuity run start --resume ${half.run.runId}`);
    // …as a line, never a control (ADR-0057 D-C): a continuation of a
    // publishing Run publishes, so it stays terminal under the served
    // surface's bound, and the reason is on the page.
    expect(failed?.next_command?.act).toBeNull();
    expect(failed?.next_command?.printed_only_note).toContain('would publish');
    expect(failed?.next_command?.printed_only_note).toContain('begun at a terminal');

    // And the command allows it — proof of that rather than an assumption about
    // it: the provider recovers, and the continuation settles the act.
    const settling = new StubPublication();
    settling.remoteRefs.set(candidateRef(half.run.runId), CANDIDATE_COMMIT);
    const continued = await continueRun({ ...ports, publication: settling }, half.run.runId);
    expect(continued.run.resumesRunId).toBe(half.run.runId);
    expect(continued.execution).toBe('succeeded');
  });

  it('offers none for an interrupted Run whose Case a later Run completed — nor does the command', async () => {
    const provider = new StubPublication();
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);

    // Kill the process after the delegation step, leaving a Run that is
    // interrupted and carries a durable candidate.
    const killed: ApplicationPorts = { ...ports, ledger: new DeadAfter(ports.ledger, 2) };
    await expect(runPublishing(killed, caseId)).rejects.toThrow();
    const state = await readState(ports);
    const deadRunId = [...state.runs.values()].at(-1)?.record.runId ?? '';
    expect(deadRunId).not.toBe('');

    // A continuation of it succeeds and completes the Case.
    const continued = await continueRun(ports, deadRunId);
    expect(continued.execution).toBe('succeeded');
    expect((await readState(ports)).cases.get(caseId)?.lifecycle).toBe('completed');

    // The interrupted Run is still interrupted, and is now uncontinuable:
    // refusal 6 — a Case a later Run completed authorises nothing further.
    await expect(continueRun(ports, deadRunId)).rejects.toThrow(/completed/);

    const page = composeStudioSnapshot(await gather(ports));
    const dead = page.runs.find((run) => run.run_id === deadRunId);
    expect(dead?.execution).toBe('interrupted');
    expect(dead?.next_command?.command).not.toContain('--resume');
  });
});

/**
 * **The candidate identity travels on the delegation details** (ADR-0057 D-D).
 *
 * The fact has been on the envelope since `0.10.0` — recorded at the moment
 * the commit is made — and on no surface since `C07`. The explanation now
 * carries it, purely additively, and the renderer states it in the recorded
 * register. What it never becomes is a second place a page derives an offer
 * from: resumability stays `resume-plan.ts`'s alone (ADR-0050 D-H).
 */
describe('the candidate identity on the delegation details (ADR-0057 D-D)', () => {
  it('carries the recorded identity, verbatim, and renders it in the recorded register', async () => {
    const provider = new StubPublication();
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);
    const finished = await runPublishing(ports, caseId);
    const recorded = finished.steps.find((step) => step.executor === 'delegation')?.delegationResult
      ?.candidate;
    expect(recorded).toBeDefined();
    if (!recorded) throw new Error('expected a recorded candidate');

    const explanation = await withReadSession(ports, (session) =>
      explainRun(session, finished.run.runId, OPTIONS),
    );
    const details = explanation.steps.find((step) => step.executor === 'delegation')?.details;
    expect(details?.kind).toBe('delegation');
    if (details?.kind !== 'delegation') throw new Error('expected delegation details');
    expect(details.candidate).toEqual({
      originRunId: recorded.originRunId,
      commit: recorded.commit,
      ref: recorded.ref,
      artifactDigest: recorded.artifact.digest,
    });

    // The surface is one sentence, composed where every explanation sentence
    // is: the identity in the recorded register — the ref, the commit, the
    // artifact digest — never a verdict and never an offer.
    const lines = renderStepDetails(details).join(' ');
    expect(lines).toContain(recorded.ref);
    expect(lines).toContain(recorded.commit);
    expect(lines).toContain(recorded.artifact.digest);
    expect(lines).toContain('recorded candidate');
  });

  it('carries no candidate on a delegation that made none, and the sentence says so by absence', async () => {
    // A non-publishing delegation records no candidate (ADR-0046 D-I), so the
    // explanation has none to carry and invents nothing.
    const ports = createTestPorts({
      definitions: new StubDefinitions(DELEGATION_PROCEDURE),
      scanner: new StubScanner(WORKER_PROFILE),
      workspace: new StubWorkspace(CHANGED),
    });
    const proposal = await proposeProfile(ports);
    await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal,
      reasonCode: 'matches-observed-facts',
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      title: 'Verify the declared outbox test',
      intendedOutcome: 'The declared outbox test passes with Proof.',
      conditionStatement: `The declared test "${TEST_NAME}" passes.`,
      checkId: CHECK_ID,
      checkVersion: '1.0.0',
      params: { test_name: TEST_NAME },
    });
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
    });
    const finished = await startRunCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      procedureId: DELEGATION_PROCEDURE.procedureId,
      procedureVersion: DELEGATION_PROCEDURE.version,
    });
    const explanation = await withReadSession(ports, (session) =>
      explainRun(session, finished.run.runId, OPTIONS),
    );
    const details = explanation.steps.find((step) => step.executor === 'delegation')?.details;
    if (details?.kind !== 'delegation') throw new Error('expected delegation details');
    expect(details.candidate).toBeUndefined();
    expect(renderStepDetails(details).join(' ')).not.toContain('recorded candidate');
  });
});

/**
 * The kill point, in the shape `C07` established and `C09` reuses: a ledger
 * whose append throws once the chosen number of transitions have landed. A
 * thrown append and `kill -9` leave byte-identical durable state.
 */
class DeadAfter implements LedgerPort {
  #left: number;
  constructor(
    private readonly delegate: LedgerPort,
    appendsBeforeDeath: number,
  ) {
    this.#left = appendsBeforeDeath;
  }
  read() {
    return this.delegate.read();
  }
  replay() {
    return this.delegate.replay();
  }
  async append(events: readonly PendingEvent[]): Promise<DomainEvent[]> {
    if (this.#left <= 0) throw new PersistenceError('the process died here');
    this.#left -= 1;
    return this.delegate.append(events);
  }
}

// ------------------------------------------------------------ proof three --

/**
 * **Every executor detail variant renders, and each one says something the
 * others do not.**
 *
 * The runtime half of the program's third proof; the type-level half is in
 * `explanation-boundaries.test.ts`, where a sixth variant stops the renderer
 * compiling. This one catches what a type cannot: a variant that compiles and
 * renders nothing, or renders the same sentence as its neighbour.
 */
describe('C11 proof 3: rendering is exhaustive per executor detail variant', () => {
  const VARIANTS: readonly RunExplanationStepDetails[] = [
    { kind: 'command', exitCode: 0, timedOut: false, outputRetained: true },
    {
      kind: 'delegation',
      workerRef: 'worker',
      brief: { briefId: 'project.brief', version: '1.0.0', digest: `sha256:${'a'.repeat(64)}` },
      exitCode: 0,
      timedOut: false,
      patchRetained: true,
      workspace: { baseRevision: 'b'.repeat(40), isolation: 'workspace-not-security' },
      diff: { filesChanged: 1, insertions: 3, deletions: 1, pathsTruncated: false },
      boundary: { unchanged: true, excludes: 1 },
    },
    { kind: 'inference', answerRef: 'agent-answer.schema.json', answerRetained: true },
    { kind: 'check', resultId: 'res-0123456789ab' },
    {
      kind: 'publish',
      intent: {
        decisionId: 'dec-0123456789ab',
        grant: 'publish:github:octo/tiny-orders',
        provider: 'github',
        container: 'octo/tiny-orders',
        host: 'github.com',
        ref: 'refs/heads/continuity/candidate/run-0123456789ab',
        baseBranch: 'main',
        diffDigest: `sha256:${'c'.repeat(64)}`,
        commit: 'd'.repeat(40),
      },
      act: {
        push: { attempted: true, reportedSuccess: true, refspec: 'HEAD:refs/heads/x' },
        pullRequest: { attempted: true, status: 201 },
      },
      observed: { remoteRefSha: 'd'.repeat(40), pullRequest: null },
    },
  ];

  it('renders every variant the contract declares, and no two alike', () => {
    // One row per `kind` the closed union has: a variant added without a row
    // here is a variant nobody wrote a sentence for.
    expect(VARIANTS.map((variant) => variant.kind)).toEqual([
      'command',
      'delegation',
      'inference',
      'check',
      'publish',
    ]);
    const rendered = VARIANTS.map((variant) => renderStepDetails(variant).join(' '));
    for (const [index, lines] of rendered.entries()) {
      expect(lines.length, VARIANTS[index]?.kind).toBeGreaterThan(0);
      expect(lines, VARIANTS[index]?.kind).not.toContain('no renderer claims');
    }
    expect(new Set(rendered).size).toBe(VARIANTS.length);
  });

  it('keeps a publish step at three rows, and puts why a half was skipped inside the act', () => {
    const skipped: RunExplanationStepDetails = {
      ...(VARIANTS[4] as RunExplanationPublishDetails),
      act: { push: { attempted: false }, pullRequest: { attempted: false } },
      observed: {
        alreadyHeld: { branch: 'matching', pullRequest: 'matching' },
        remoteRefSha: 'd'.repeat(40),
        pullRequest: null,
      },
    };
    // Rule 6: three rows, and still three. A push that did not happen because
    // the provider already held the candidate is not a failure, and a reader
    // who is not told that reads it as one.
    expect(renderStepDetails(skipped)).toHaveLength(3);
    const rows = renderPublicationRows(skipped as RunExplanationPublishDetails);
    expect(rows.act).toContain('already held this candidate');
    expect(rows.act).toContain('already open for this head');
  });
});
