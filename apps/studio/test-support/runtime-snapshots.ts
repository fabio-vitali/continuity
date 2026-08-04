import type { ProcedureDefinition, StudioSnapshot } from '@continuity/contracts/runtime';
import { toRecord } from '@continuity/contracts/runtime';
import {
  acceptCaseCommand,
  acceptProfileProposal,
  acceptProjectBrief,
  buildStudioSnapshot,
  listRuns,
  openCaseCommand,
  openCaseFromProposal,
  proposeProfile,
  startRunCommand,
  submitSignal,
  withReadSession,
  type ApplicationPorts,
  type CheckEvaluation,
  type CheckEvaluatorPort,
  type Clock,
  type CommandOutcome,
  type CommandRunnerPort,
} from '@continuity/core';
import {
  AGENT_PROCEDURE,
  createTestPorts,
  StubArtifacts,
  DELEGATION_PROCEDURE,
  DroppedScriptScanner,
  GROUNDING_CHECK,
  PROPOSAL,
  RecordingLock,
  SIGNAL_ENVELOPE,
  StubCheckEvaluator,
  StubCommandRunner,
  StubDefinitions,
  StubPublication,
  StubScanner,
  StubWorkspace,
  TEST_ENVELOPE,
  WORKER_COMMAND,
  type TestPortsOverrides,
} from '@continuity/core/test-doubles';

/**
 * Snapshots for the component tests, **produced by the runtime** (ADR-0031
 * D-M).
 *
 * The binding rule of this increment's proof is that **no input to any Studio
 * test is hand-authored**. A component test over a hand-written object would
 * prove exactly what the Stage-0 fixture Studio proved, which is nothing about
 * a runtime — and §16.2's row about that fixture is why this increment retired
 * it.
 *
 * So everything here walks the real path: the real application commands, over
 * the real engine, appending to a real ledger, read back through the real
 * queries and composed by the real snapshot query. What this module does is
 * arrange the four situations **this repository's own ledger cannot produce** —
 * a publish step the provider never confirmed, a delegated step, a Case open
 * with a failed verification, and a Run recorded interrupted.
 *
 * It lives outside `apps/studio/src/` on purpose: guard 15 says no file in the
 * browser bundle imports the domain, and this file imports the domain. The
 * guard is about the bundle, and this is not in it.
 */

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';

const SNAPSHOT_OPTIONS = {
  capturePolicy: 'standard',
  projectRoot: '/tmp/a-machine/tiny-orders',
  continuityVersion: '0.1.0',
} as const;

/** Delegate, verify, publish — the shape §6 step 3 describes. */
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

const CHANGED_WORKSPACE = {
  diff: {
    changedPaths: ['src/outbox.ts'],
    filesChanged: 1,
    insertions: 3,
    deletions: 1,
    patch: 'diff --git a/src/outbox.ts b/src/outbox.ts\n',
  },
};

/**
 * A clock that advances one second per reading.
 *
 * The default double is fixed, which is right for every record whose times are
 * incidental — and wrong for exactly one thing: an ordering assertion over
 * equal timestamps agrees with whatever order it was given and decides nothing.
 * A builder whose subject is the order things happened in needs them to have
 * happened at distinguishable moments.
 */
class AdvancingClock implements Clock {
  #seconds = 0;

  now(): string {
    const at = new Date(Date.UTC(2026, 6, 22, 9, 0, this.#seconds)).toISOString();
    this.#seconds += 1;
    return at;
  }
}

/** A command runner whose child never reports back, as a killed process does not. */
class ProcessDiedCommandRunner implements CommandRunnerPort {
  async run(): Promise<CommandOutcome> {
    throw new Error('the process that owned this Run exited');
  }
}

async function acceptedProject(overrides: TestPortsOverrides): Promise<ApplicationPorts> {
  const ports = createTestPorts(overrides);
  const proposal = await proposeProfile(ports);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal,
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

async function acceptedCase(ports: ApplicationPorts, mayPublish = false) {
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
    mayPublish,
  });
  return opened.case;
}

async function publishedRun(
  publication: StubPublication,
  afterTheRun?: (ports: ApplicationPorts, caseId: string) => Promise<void>,
): Promise<StudioSnapshot> {
  const ports = await acceptedProject({
    definitions: new StubDefinitions(PUBLISH_PROCEDURE),
    scanner: new StubScanner(WORKER_PROFILE),
    workspace: new StubWorkspace(CHANGED_WORKSPACE),
    publication,
  });
  const opened = await acceptedCase(ports, true);
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.caseId,
    procedureId: PUBLISH_PROCEDURE.procedureId,
    procedureVersion: PUBLISH_PROCEDURE.version,
  });
  await afterTheRun?.(ports, opened.caseId);
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * A publish step the provider **never confirmed**: the push reported failure
 * and the read-back found no ref. The act's success must never read as the
 * observation's (rule 6), and the grant must still read standing.
 */
export function unconfirmedPublishSnapshot(): Promise<StudioSnapshot> {
  return publishedRun(new StubPublication({ pushFails: true }));
}

/** A publish step the provider confirmed, so the grant is spent by that Run. */
export function confirmedPublishSnapshot(): Promise<StudioSnapshot> {
  return publishedRun(new StubPublication());
}

/**
 * **The same published candidate, under a grant the record no longer resolves**
 * (ADR-0063 D-2), and it is what makes "the reversibility sentence is not
 * derivable from the payload" a demonstrated property rather than an argument.
 *
 * The push succeeds and the **pull request is refused**, which is the half
 * failure ADR-0048 D-E names: the branch is on the provider and the Run fails,
 * so the Case stays open and can be accepted again. Accepting it again without
 * `--may-publish` is how a grant is withdrawn.
 *
 * Confirmation is then derived from the Case's **latest** Decision — a grant is
 * spent by an observation, and this one resolves against a Decision no
 * publication was made under — so it reads `false` and the grant reads standing.
 * The **step's own recorded effect has not moved**: the ref was read back, the
 * effect is `reversible: false`, and the branch is exactly where it was. Two
 * questions, one about the Case's current grant and one about this step's own
 * record, and this is where they come apart.
 */
export function supersededGrantPublishSnapshot(): Promise<StudioSnapshot> {
  return publishedRun(new StubPublication({ pullRequestStatus: 422 }), async (ports, caseId) => {
    await acceptCaseCommand(ports, TEST_ENVELOPE, { caseId, reasonCode: 'scope-confirmed' });
  });
}

/**
 * A publish step whose base branch did **not** contain the revision the
 * candidate was built on (ADR-0036 D-F). Two commits already in the repository
 * travelled with the candidate, and no Check judged either — which the page says
 * as a note beside the three rows, never as a fourth row.
 */
export function carriedCommitsPublishSnapshot(): Promise<StudioSnapshot> {
  return publishedRun(
    new StubPublication({
      baseBranchSha: 'c'.repeat(40),
      baseBranchRelation: { containsBaseRevision: false, commitsNotOnBaseBranch: 2 },
    }),
  );
}

/**
 * The worker binding, carrying the model tier a person reviewed for it
 * (ADR-0058 D-I). The `test` binding beside it declares none, which is what
 * makes the Project page's two rows different from each other.
 */
const DECLARING_WORKER_PROFILE = {
  ...PROPOSAL,
  commands: {
    ...PROPOSAL.commands,
    worker: {
      ...WORKER_COMMAND,
      workerModel: {
        selection: { catalogId: 'anthropic.claude-haiku-4-5', effort: 'low' as const },
        justification: 'The cheapest tier that has finished this Brief unaided.',
      },
    },
  },
};

/** A delegated step: a standalone clone, and a diff Continuity computed itself. */
export async function delegatedRunSnapshot(): Promise<StudioSnapshot> {
  const ports = await acceptedProject({
    definitions: new StubDefinitions(DELEGATION_PROCEDURE),
    scanner: new StubScanner(DECLARING_WORKER_PROFILE),
    workspace: new StubWorkspace(CHANGED_WORKSPACE),
  });
  const opened = await acceptedCase(ports);
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.caseId,
    procedureId: DELEGATION_PROCEDURE.procedureId,
    procedureVersion: DELEGATION_PROCEDURE.version,
  });
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * A project that has **accepted a Brief** (ADR-0032 D-I).
 *
 * This repository's own ledger carries no accepted Brief — nothing here
 * delegates — so the rows the Project view gained have to be produced somewhere,
 * and this produces them the same way everything else in this module does: by
 * running the real acceptance command over the real engine.
 *
 * The Brief accepted here is deliberately **not** the one the delegation stub
 * loads. Its acceptance pins the digest of these exact bytes; the stub Brief
 * source returns a fixed digest of its own, and binding the two together would
 * be arranging a coincidence rather than exercising anything.
 */
export async function acceptedBriefSnapshot(): Promise<StudioSnapshot> {
  const ports = await acceptedProject({});
  await acceptProjectBrief(ports, TEST_ENVELOPE, {
    briefId: 'project.fix-the-outbox',
    version: '1.0.0',
    text: '# Fix the outbox\n\nMake the declared outbox test pass. Change nothing else.\n',
    location: '.continuity/briefs/project.fix-the-outbox.1.0.0.brief.md',
    reasonCode: 'reviewed-and-accepted',
  });
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * A Case **awaiting acceptance** — the one situation in which the record itself
 * proposes an act this surface may perform (ADR-0033 D-E, D-F).
 *
 * It is produced the same way everything else here is: a real Signal, a real
 * Case opened by the real application command, and nothing accepted. The
 * snapshot's own derivation is what marks the line as recordable; the component
 * tests then assert what a page does with that, and the served endpoint asserts
 * that it re-derives the same fact before recording anything.
 *
 * A Case title carrying a `</script` sequence and a `$&` is deliberate: both are
 * the escaping traps this increment's seam has already produced once, and the
 * form must survive a recorded string that contains them.
 */
export async function awaitingAcceptanceSnapshot(): Promise<StudioSnapshot> {
  const ports = await acceptedProject({});
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  await openCaseCommand(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    title: 'Verify the outbox </script><img onerror=alert(1)> and a $& besides',
    intendedOutcome: 'The declared outbox test passes with Proof.',
    conditionStatement: `The declared test "${TEST_NAME}" passes.`,
    checkId: CHECK_ID,
    checkVersion: '1.0.0',
    params: { test_name: TEST_NAME },
  });
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * A Case that is **open** with a Run whose verification **failed**. Rule 4 says
 * the word "failed" belongs to the Run and to a named Check, never to the Case.
 */
export async function failedVerificationSnapshot(): Promise<StudioSnapshot> {
  const ports = await acceptedProject({
    commands: new StubCommandRunner({
      exitCode: 1,
      stdout: `TAP version 13\n1..1\nnot ok 1 - ${TEST_NAME}\n`,
    }),
    checks: new StubCheckEvaluator({
      status: 'failed',
      reasonCode: 'check-failed',
      detail: `The declared assertion "${TEST_NAME}" did not pass.`,
    }),
  });
  const opened = await acceptedCase(ports);
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  });
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * A Run recorded **interrupted**: the process that owned it exited while its
 * execution was still `pending`, and the next command that opened a write
 * session swept it once no run lock was live (ADR-0030 D-C). Resume is
 * deferred, so the honest next act is a fresh attempt — the one Run state that
 * names a command (D-H).
 */
export async function interruptedRunSnapshot(): Promise<StudioSnapshot> {
  const runLock = new RecordingLock();
  const ports = await acceptedProject({ runLock, commands: new ProcessDiedCommandRunner() });
  const opened = await acceptedCase(ports);
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  }).catch(() => undefined);

  // The same state, with the process gone: the lock file is what says so.
  runLock.plant();
  runLock.holderAlive = false;

  await submitSignal(
    ports,
    { ...TEST_ENVELOPE, idempotencyKey: 'idem-bystander' },
    {
      envelope: {
        ...SIGNAL_ENVELOPE,
        id: 'SIG-2100',
        data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'tiny-orders:test.regressed:again' },
      },
    },
  );

  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * A Run still recorded **`pending`**, and the process that owned it is gone
 * (ADR-0062 D-4).
 *
 * It is `interruptedRunSnapshot`'s record **one command earlier**: the same
 * crash, the same stale run lock, and no bystander write session yet — so
 * nothing has swept it. This is the state the page used to call "active right
 * now", and it is not a rare one: a read never sweeps, so a `pending` Run whose
 * process died stays `pending` on every page load until some command opens a
 * write session.
 *
 * The run lock is left **planted and dead** on purpose, because that is what a
 * crashed Run leaves behind and it is what the page's own observation reads.
 */
export async function pendingRunSnapshot(): Promise<StudioSnapshot> {
  const runLock = new RecordingLock();
  const ports = await acceptedProject({ runLock, commands: new ProcessDiedCommandRunner() });
  const opened = await acceptedCase(ports);
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  }).catch(() => undefined);

  runLock.plant();
  runLock.holderAlive = false;

  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * The same crash, with the run lock **held by a live process** at the moment
 * the document was produced (ADR-0062 D-5).
 *
 * It is the second of the three answers `LockPort.inspect` gives, and the page
 * must state it as an observation with its moment rather than as a claim that
 * any particular Run is executing — the lock names a pid, a moment, a host and a
 * command, and never a Run.
 */
export async function heldRunLockSnapshot(): Promise<StudioSnapshot> {
  const runLock = new RecordingLock();
  const ports = await acceptedProject({ runLock, commands: new ProcessDiedCommandRunner() });
  const opened = await acceptedCase(ports);
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  }).catch(() => undefined);

  runLock.plant();
  runLock.holderAlive = true;

  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * **Two Cases in two lifecycles, two Signals, and one Run** — the record a
 * default rendering has to hold something back from (ADR-0056 D-E, the owner's
 * ask of 2026-08-02: _"ora sono presenti anche oggetti completati e fanno
 * perdere il focus su oggetti 'hot'"_).
 *
 * The first Case is opened, accepted and completed by a real Run; the second is
 * opened afterwards from a second ask and stays open. Both groups are therefore
 * non-empty, and the later one is unambiguously the newer — which is what makes
 * the ordering assertion decide something rather than hold vacuously.
 */
export async function twoLifecyclesSnapshot(): Promise<StudioSnapshot> {
  const ports = await acceptedProject({ clock: new AdvancingClock() });
  const completed = await acceptedCase(ports);
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: completed.caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  });

  const later = await submitSignal(
    ports,
    { ...TEST_ENVELOPE, idempotencyKey: 'idem-later-ask' },
    {
      envelope: {
        ...SIGNAL_ENVELOPE,
        id: 'SIG-2200',
        data: {
          ...SIGNAL_ENVELOPE.data,
          // Its own words, so an ordering assertion over what the page renders
          // can tell the two asks apart at all.
          summary: 'The declared outbox test needs verification a second time.',
          fingerprint: 'tiny-orders:test.regressed:later',
        },
      },
    },
  );
  if (later.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  await openCaseCommand(
    ports,
    { ...TEST_ENVELOPE, idempotencyKey: 'idem-later-case' },
    {
      fromSignalId: later.signal.signalId,
      title: 'The later ask, still open',
      intendedOutcome: 'The second declared test passes with Proof.',
      conditionStatement: `The declared test "${TEST_NAME}" passes, again.`,
      checkId: CHECK_ID,
      checkVersion: '1.0.0',
      params: { test_name: TEST_NAME },
    },
  );

  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * A snapshot **and the two counts of the record it was read from** (ADR-0043
 * D-D): how many accepted events the ledger holds, and how many accepted
 * transitions appended them. They are different facts and the page states one
 * of them, so the rendering test needs both to decide whether the number and
 * the word beside it agree.
 */
export async function snapshotWithLedgerCounts(): Promise<{
  snapshot: StudioSnapshot;
  eventCount: number;
  transitionCount: number;
}> {
  const ports = await acceptedProject({});
  const opened = await acceptedCase(ports);
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  });
  const replayed = await ports.ledger.replay();
  return {
    snapshot: await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports),
    ),
    eventCount: replayed.events.length,
    transitionCount: replayed.transitionCount,
  };
}

/**
 * A Check evaluator whose process never answers, so a Run dies **after** its
 * inference step recorded — the one shape that leaves something a continuation
 * can carry.
 */
class ProcessDiedCheckEvaluator implements CheckEvaluatorPort {
  async evaluate(): Promise<CheckEvaluation> {
    throw new Error('the process that owned this Run exited');
  }
}

/** An accepted project and Case whose Procedure has an inference step. */
async function acceptedAgentCase(overrides: TestPortsOverrides) {
  const ports = await acceptedProject({
    definitions: new StubDefinitions(AGENT_PROCEDURE, GROUNDING_CHECK),
    ...overrides,
  });
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    title: 'Name the declared tests that stand behind the outcome',
    intendedOutcome: 'The assertions that stand behind the outcome are named from the report.',
    conditionStatement: 'Every assertion the agent step cited appears verbatim in the report.',
    checkId: 'official.citations-are-grounded',
    checkVersion: '1.0.0',
    params: {},
  });
  await acceptCaseCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    reasonCode: 'outcome-agreed',
  });
  return { ports, caseId: opened.case.caseId };
}

/**
 * A Run interrupted **after** its inference step recorded, so its record holds
 * exactly the one thing a continuation can carry (ADR-0034 D-L).
 *
 * Its printed line is therefore the `--resume` one, and it is a **printed line
 * and not a control**: ADR-0033's cut stands unchanged, because a resumed Run
 * is a Run and a Run is work rather than a Decision.
 */
export async function resumableInterruptedRunSnapshot(): Promise<StudioSnapshot> {
  const { ports } = await interruptedAgentRun();
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/** The continuation itself: a new Run naming the one it continues. */
export async function resumedRunSnapshot(): Promise<StudioSnapshot> {
  const { ports, priorRunId } = await interruptedAgentRun();
  await startRunCommand(
    { ...ports, checks: new StubCheckEvaluator() },
    { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
    { resumeRunId: priorRunId },
  );
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

async function interruptedAgentRun() {
  const runLock = new RecordingLock();
  const { ports, caseId } = await acceptedAgentCase({
    runLock,
    checks: new ProcessDiedCheckEvaluator(),
  });
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId,
    procedureId: AGENT_PROCEDURE.procedureId,
    procedureVersion: AGENT_PROCEDURE.version,
  }).catch(() => undefined);

  // The lock the dead Run held was released as it unwound, so the next command
  // that opens a write session records the interruption. Nothing here decides
  // that; the liveness rule does.
  await submitSignal(
    ports,
    { ...TEST_ENVELOPE, idempotencyKey: 'idem-bystander' },
    {
      envelope: {
        ...SIGNAL_ENVELOPE,
        id: 'SIG-2200',
        data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'tiny-orders:test.regressed:continued' },
      },
    },
  );

  const runs = await withReadSession(ports, listRuns);
  return { ports, caseId, priorRunId: runs[0]?.runId ?? '' };
}

/**
 * The record proposes recording a committed Signal envelope (ADR-0056 D-B):
 * a person-authored ask in the project's own tree, in the exact shape
 * `continuity signal submit <file>` reads, whose fingerprint the ledger has
 * not captured. The snapshot is still produced by the real composition over a
 * ledger the real engine wrote.
 */
export async function signalEnvelopeAwaitingSnapshot(): Promise<StudioSnapshot> {
  const envelopeDocument = {
    ...SIGNAL_ENVELOPE,
    id: 'SIG-3301',
    subject: 'orders retry',
    data: {
      ...SIGNAL_ENVELOPE.data,
      summary: 'The retry behaviour needs a verified Case.',
      fingerprint: 'tiny-orders:test.regressed:retry',
    },
  };
  const ports = await acceptedProject({
    artifacts: new StubArtifacts({
      signalEnvelopes: [
        {
          document: envelopeDocument,
          summary: envelopeDocument.data.summary,
          source: envelopeDocument.source,
          subject: envelopeDocument.subject,
          type: envelopeDocument.type,
          fingerprint: envelopeDocument.data.fingerprint,
          digest: `sha256:${'e'.repeat(64)}`,
          location: '.continuity/signals/orders-retry.signal.json',
        },
      ],
    }),
  });
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * The record proposes all four of increment 32's acts at once (ADR-0055 D-D):
 * a committed project Procedure and Brief the ledger has not accepted, a Case
 * proposal the ledger has not opened beside one open Signal, and a rescan the
 * deterministic scanner derives a change for. The committed artefacts are
 * consumer-authored in real life too; the snapshot is still produced by the
 * real composition over a ledger the real engine wrote.
 */
export async function proposalsAwaitingSnapshot(): Promise<StudioSnapshot> {
  const proposedProcedure: ProcedureDefinition = {
    schemaVersion: '0.4.0',
    procedureId: 'project.verify-the-declared-test',
    version: '1.0.0',
    title: 'Verify the declared test',
    provenance: 'project',
    mutating: false,
    steps: [
      {
        stepId: 'run-declared-test',
        title: 'Run the declared test command',
        executor: 'command',
        commandRef: 'test',
      },
      {
        stepId: 'evaluate-declared-test',
        title: 'Evaluate the declared-test Check',
        executor: 'check',
        checkId: CHECK_ID,
        checkVersion: '1.0.0',
      },
    ],
  };
  const caseProposalDocument = {
    title: 'Verify the declared outbox test end to end',
    intended_outcome: 'The declared outbox test passes with Proof.',
    completion_conditions: [
      {
        condition_id: 'declared-completion',
        statement: `The declared test "${TEST_NAME}" passes.`,
        checks: [{ check_id: CHECK_ID, version: '1.0.0', params: { test_name: TEST_NAME } }],
      },
    ],
  };
  const ports = await acceptedProject({
    artifacts: new StubArtifacts({
      procedures: [
        {
          definition: proposedProcedure,
          document: toRecord(proposedProcedure),
          digest: `sha256:${'d'.repeat(64)}`,
          location: '.continuity/procedures/project.verify-the-declared-test.1.0.0.procedure.json',
        },
      ],
      briefs: [
        {
          briefId: 'project.fix-the-outbox',
          version: '1.0.0',
          text: 'Fix the failing outbox test without changing the declared suite.\n',
          digest: `sha256:${'b'.repeat(64)}`,
          bytes: 64,
          location: '.continuity/briefs/project.fix-the-outbox.1.0.0.brief.md',
        },
      ],
      caseProposals: [
        {
          proposal: {
            title: caseProposalDocument.title,
            intendedOutcome: caseProposalDocument.intended_outcome,
            completionConditions: [
              {
                conditionId: 'declared-completion',
                statement: `The declared test "${TEST_NAME}" passes.`,
                checks: [{ checkId: CHECK_ID, version: '1.0.0', params: { test_name: TEST_NAME } }],
              },
            ],
          },
          document: caseProposalDocument,
          digest: `sha256:${'c'.repeat(64)}`,
          location: '.continuity/cases/verify-outbox.case.json',
        },
      ],
    }),
  });
  // One open Signal: recorded, and answered by no Case.
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  // The project moved under the accepted Profile, so the rescan proposes.
  const moved: ApplicationPorts = {
    ...ports,
    scanner: new StubScanner({
      ...PROPOSAL,
      facts: [
        ...PROPOSAL.facts,
        {
          factId: 'fact-000000000002',
          kind: 'package-manager' as const,
          value: 'pnpm',
          source: 'pnpm-lock.yaml',
          confidence: 1,
          method: 'deterministic' as const,
        },
      ],
    }),
  };
  return withReadSession(moved, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, moved));
}

/**
 * A Case whose **committed proposal named the Procedure its first Run should
 * use** (ADR-0060), accepted and with no Run under it — and the same intention
 * on a committed proposal the ledger has not opened, so both panels that show
 * one are in the same document.
 *
 * The Procedure resolves and its plan performs no provider write, so this is
 * the state where the record proposes the first Run **whole** and the served
 * page may offer a control for it.
 */
export async function intendedProcedureSnapshot(): Promise<StudioSnapshot> {
  const intended = { procedure_id: 'official.verify-declared-test', version: '1.0.0' };
  const awaitingDocument = {
    title: 'A committed proposal that names its first Procedure',
    intended_outcome: 'The declared outbox test passes with Proof.',
    intended_procedure: intended,
    completion_conditions: [
      {
        condition_id: 'declared-completion',
        statement: `The declared test "${TEST_NAME}" passes.`,
        checks: [{ check_id: CHECK_ID, version: '1.0.0', params: { test_name: TEST_NAME } }],
      },
    ],
  };
  const ports = await acceptedProject({
    artifacts: new StubArtifacts({
      caseProposals: [
        {
          proposal: {
            title: awaitingDocument.title,
            intendedOutcome: awaitingDocument.intended_outcome,
            intendedProcedure: { procedureId: intended.procedure_id, version: intended.version },
            completionConditions: [
              {
                conditionId: 'declared-completion',
                statement: `The declared test "${TEST_NAME}" passes.`,
                checks: [{ checkId: CHECK_ID, version: '1.0.0', params: { test_name: TEST_NAME } }],
              },
            ],
          },
          document: awaitingDocument,
          digest: `sha256:${'a'.repeat(64)}`,
          location: '.continuity/cases/first-run.case.json',
        },
      ],
    }),
  });
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  const opened = await openCaseFromProposal(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    document: {
      title: 'Verify the declared outbox test',
      intended_outcome: 'The declared outbox test passes with Proof.',
      intended_procedure: intended,
      completion_conditions: [
        {
          condition_id: 'declared-completion',
          statement: `The declared test "${TEST_NAME}" passes.`,
          checks: [{ check_id: CHECK_ID, version: '1.0.0', params: { test_name: TEST_NAME } }],
        },
      ],
    },
    location: '.continuity/cases/verify-outbox.case.json',
  });
  await acceptCaseCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    reasonCode: 'outcome-agreed',
  });
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * The same shape, where the intended Procedure **publishes**. The line stays
 * printed and the panel carries the sentence rule 13 makes load-bearing:
 * accepting a Case that names a publishing Procedure grants no publish.
 */
export async function intendedPublishingProcedureSnapshot(): Promise<StudioSnapshot> {
  const ports = await acceptedProject({
    definitions: new StubDefinitions(PUBLISH_PROCEDURE),
    scanner: new StubScanner(WORKER_PROFILE),
  });
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  const opened = await openCaseFromProposal(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    document: {
      title: 'A Case whose intended Procedure would publish',
      intended_outcome: 'The declared outbox test passes with Proof.',
      intended_procedure: {
        procedure_id: PUBLISH_PROCEDURE.procedureId,
        version: PUBLISH_PROCEDURE.version,
      },
      completion_conditions: [
        {
          condition_id: 'declared-completion',
          statement: `The declared test "${TEST_NAME}" passes.`,
          checks: [{ check_id: CHECK_ID, version: '1.0.0', params: { test_name: TEST_NAME } }],
        },
      ],
    },
    location: '.continuity/cases/publishing.case.json',
  });
  await acceptCaseCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    reasonCode: 'outcome-agreed',
  });
  return withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/**
 * **The project stopped declaring the script the acceptance bound** (ADR-0061
 * D-6): the deterministic rescan refuses, and the refusal is the diff.
 *
 * Nobody types anything here. The rescan re-applies the selection the
 * acceptance recorded — which is the whole reason the refusal is a fact about
 * the project rather than a usage error — and the scanner double refuses the
 * way the real one refuses.
 */
export async function driftedProfileSnapshot(): Promise<StudioSnapshot> {
  const ports = await acceptedProject({});
  const drifted: ApplicationPorts = { ...ports, scanner: new DroppedScriptScanner('test') };
  return withReadSession(drifted, (session) =>
    buildStudioSnapshot(session, SNAPSHOT_OPTIONS, drifted),
  );
}
