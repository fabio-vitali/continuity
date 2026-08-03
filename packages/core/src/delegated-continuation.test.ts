import type { DomainEvent, PendingEvent, ProcedureDefinition } from '@continuity/contracts/runtime';
import type { RunStepCompletedData } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { readState } from './application/context.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { startRunCommand, type StartRunResult } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import { PersistenceError, UsageError } from './errors.js';
import type {
  ApplicationPorts,
  BaseBranchRelation,
  CheckEvaluation,
  CheckEvaluatorPort,
  LedgerPort,
  ObservedPullRequest,
  OpenPullRequestRequest,
  PublicationPort,
  PublicationTarget,
  PullRequestOutcome,
  PushCandidateRequest,
  PushOutcome,
} from './ports.js';
import { candidateRef } from './publication-text.js';
import {
  createTestPorts,
  DELEGATION_PROCEDURE,
  PROPOSAL,
  StubCommandRunner,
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
 * `C09`'s falsification set: **a delegated, publishing Run survives the loss of
 * its process and its workspace** (review finding R3's remaining half,
 * `consolidation-program.md` §6's `C09` matrix — **seven rows**, counted in this
 * session from the document, plus the half-failure row ADR-0047's dated note
 * directs, which makes **eight**).
 *
 * Every fault is injected by a deterministic seam and never by timing: a ledger
 * whose `append` throws at a chosen call (the seam `C07` built), and a
 * publication port that throws at a chosen provider call (the seam `C08`
 * built). **A thrown call and `kill -9` leave byte-identical durable state** —
 * the executor loop has a `finally` and no `catch`, so the exception escapes
 * `startRunCommand` and the Run is abandoned for the next write session to
 * sweep.
 *
 * What judges each row is never a string in an output: the new Run's
 * `resumes_run_id`, its own `check.evaluated` events, the provider's branch and
 * pull-request counts, an exit code, and a reason code on the record.
 */

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';

/** The candidate commit `StubWorkspace` makes, deterministically. */
const CANDIDATE_COMMIT = 'c'.repeat(40);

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

/** A Check evaluator whose verdict a test can move between two Runs. */
class MovingChecks implements CheckEvaluatorPort {
  evaluation: CheckEvaluation = {
    status: 'passed',
    reasonCode: 'check-passed',
    detail: 'The declared assertion passed.',
  };
  async evaluate(): Promise<CheckEvaluation> {
    return this.evaluation;
  }
}

/** A definition source whose Procedure digest a test can move between two Runs. */
class MovingDefinitions extends StubDefinitions {
  digest = `sha256:${'1'.repeat(64)}`;
  override async loadProcedure(id: string, version: string) {
    const resolved = await super.loadProcedure(id, version);
    return { definition: resolved.definition, digest: this.digest };
  }
}

/**
 * The local kill point: a ledger whose next append throws.
 * `appendsBeforeDeath` counts the transitions that land.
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

/**
 * The provider kill point, copied from `C08`: a publication port that dies after
 * the push and before the pull request. It is the only way to stage W3, because
 * the arm performs both provider writes before its single ledger append.
 */
class CrashAfterPush implements PublicationPort {
  crashing = true;
  constructor(readonly inner: StubPublication) {}
  resolveTarget(): Promise<PublicationTarget> {
    return this.inner.resolveTarget();
  }
  assertPublishCredential(): void {
    this.inner.assertPublishCredential();
  }
  remoteRefSha(target: PublicationTarget, ref: string): Promise<string | null> {
    return this.inner.remoteRefSha(target, ref);
  }
  baseBranchSha(target: PublicationTarget): Promise<string | null> {
    return this.inner.baseBranchSha(target);
  }
  baseBranchRelation(sha: string, baseRevision: string): Promise<BaseBranchRelation> {
    return this.inner.baseBranchRelation(sha, baseRevision);
  }
  pullRequestForHead(target: PublicationTarget, ref: string): Promise<ObservedPullRequest | null> {
    return this.inner.pullRequestForHead(target, ref);
  }
  async pushCandidate(request: PushCandidateRequest): Promise<PushOutcome> {
    const outcome = await this.inner.pushCandidate(request);
    if (this.crashing) throw new Error('the process died after the push');
    return outcome;
  }
  openPullRequest(request: OpenPullRequestRequest): Promise<PullRequestOutcome> {
    return this.inner.openPullRequest(request);
  }
}

async function publishingProject(overrides: TestPortsOverrides = {}): Promise<ApplicationPorts> {
  const ports = createTestPorts({
    definitions: new MovingDefinitions(PUBLISH_PROCEDURE),
    scanner: new StubScanner(WORKER_PROFILE),
    workspace: new StubWorkspace(CHANGED),
    publication: new StubPublication(),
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

const runPublishing = (ports: ApplicationPorts, caseId: string): Promise<StartRunResult> =>
  startRunCommand(ports, TEST_ENVELOPE, {
    caseId,
    procedureId: PUBLISH_PROCEDURE.procedureId,
    procedureVersion: PUBLISH_PROCEDURE.version,
  });

/** The whole of what a continuation is asked for: the Run it continues. */
const continueRun = (ports: ApplicationPorts, runId: string): Promise<StartRunResult> =>
  startRunCommand(ports, TEST_ENVELOPE, { resumeRunId: runId });

/** Whatever a Run threw, so a crash can be asserted rather than swallowed. */
async function died(work: Promise<unknown>): Promise<Error> {
  try {
    await work;
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected the Run to die');
}

/** Whatever a command refused with. */
async function refused(work: Promise<unknown>): Promise<UsageError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof UsageError) return error;
    throw error;
  }
  throw new Error('expected a refusal');
}

const branches = (provider: StubPublication): readonly string[] => [...provider.remoteRefs.keys()];

const delegationStep = (steps: readonly RunStepCompletedData[]): RunStepCompletedData => {
  const step = steps.find((candidate) => candidate.executor === 'delegation');
  if (!step) throw new Error('no delegation step was recorded');
  return step;
};

/** The id of the Run this project recorded last. */
async function lastRunId(ports: ApplicationPorts): Promise<string> {
  const state = await readState(ports);
  const dead = [...state.runs.values()].at(-1);
  if (!dead) throw new Error('expected a Run on the record');
  return dead.record.runId;
}

/**
 * Interrupt a publishing Run by killing its process at a chosen transition.
 *
 * The Procedure records six: `run.started`, the delegation step, the declared
 * command's step, the Check's step, the publish step, and `run.completed`. So
 * `landing = 2` leaves the record holding a candidate and nothing after it,
 * which is ADR-0047's W1; `landing = 4` leaves both provider writes done and the
 * publish step unrecorded, which is W4.
 */
async function interruptAt(
  ports: ApplicationPorts,
  caseId: string,
  landing: number,
): Promise<string> {
  const killed: ApplicationPorts = { ...ports, ledger: new DeadAfter(ports.ledger, landing) };
  await died(runPublishing(killed, caseId));
  return lastRunId(ports);
}

// ------------------------------------------------------------------- row 1 --

describe('C09: a delegated Run interrupted after delegation is continued, not redone', () => {
  it('is a new Run naming the interrupted one, restoring the workspace from the artifact', async () => {
    const workspace = new StubWorkspace(CHANGED);
    const provider = new StubPublication();
    const ports = await publishingProject({ workspace, publication: provider });
    const caseId = await grantedCase(ports);

    const deadRunId = await interruptAt(ports, caseId, 2);
    const afterCrash = await readState(ports);
    const recorded = afterCrash.runs.get(deadRunId);
    expect(recorded?.steps.map((step) => step.executor)).toEqual(['delegation']);
    const artifact = delegationStep(recorded?.steps ?? []).delegationResult?.candidate?.artifact;
    expect(artifact).toBeDefined();

    // The clone the delegated worker ran in is gone: the Run disposed it on the
    // way out, exactly as an interrupted Run does.
    expect(workspace.disposedCount).toBe(workspace.createdCount);

    const continued = await continueRun(ports, deadRunId);

    // A **new** Run, naming the one it continues (ADR-0034 D-C).
    expect(continued.run.runId).not.toBe(deadRunId);
    expect(continued.run.resumesRunId).toBe(deadRunId);

    // The delegation step was **restored**, not redone: no second worker ran,
    // and the step says which Run's record it came from.
    const restored = delegationStep(continued.steps);
    expect(restored.replayedFrom?.runId).toBe(deadRunId);
    expect(restored.action).toContain('No worker was invoked');
    expect(workspace.stored.size).toBe(1);

    // …from the artifact the record names, and from nothing else.
    expect(workspace.restores).toHaveLength(1);
    expect(workspace.restores[0]?.artifact.digest).toBe(artifact?.digest);
    expect(workspace.restores[0]?.commit).toBe(CANDIDATE_COMMIT);

    // Every command re-ran and every Check was re-evaluated, by this Run.
    expect(continued.steps.map((step) => step.executor)).toEqual([
      'delegation',
      'command',
      'check',
      'publish',
    ]);
    const state = await readState(ports);
    const evaluated = state.events.filter(
      (event) =>
        event.type === 'check.evaluated' &&
        (event.data as { runId?: string }).runId === continued.run.runId,
    );
    expect(evaluated).toHaveLength(1);

    // And it published exactly once, under the identity the origin reserved.
    expect(continued.execution).toBe('succeeded');
    expect(continued.verification).toBe('passed');
    expect(branches(provider)).toEqual([candidateRef(deadRunId)]);
    expect(provider.pullRequests).toHaveLength(1);
  });
});

/**
 * **A continuation supplies nothing, and keeps the origin's declaration
 * verbatim** (ADR-0058 D-C).
 *
 * The restore arm rebuilds the step from the record and invokes no worker, so
 * there is nothing to supply to. What the restored step carries is the origin
 * Run's own `worker_model`, copied whole — never re-derived from whatever the
 * Profile says now. Re-deriving would be a claim about a moment that has
 * passed: the value in the record is what was put in a process's environment
 * on a day that is over.
 */
describe('a continuation carries the requested tier verbatim, and supplies nothing', () => {
  it('restores what the origin asked for, and invokes no worker to ask again', async () => {
    const commands = new StubCommandRunner();
    const workspace = new StubWorkspace(CHANGED);
    const ports = await publishingProject({
      commands,
      workspace,
      scanner: new StubScanner({
        ...PROPOSAL,
        commands: {
          ...PROPOSAL.commands,
          worker: {
            ...WORKER_COMMAND,
            workerModel: {
              selection: { catalogId: 'anthropic.claude-haiku-4-5', effort: 'low' },
              justification: 'The cheapest tier that has finished this Brief unaided.',
            },
          },
        },
      }),
    });
    const caseId = await grantedCase(ports);

    const deadRunId = await interruptAt(ports, caseId, 2);
    const origin = delegationStep((await readState(ports)).runs.get(deadRunId)?.steps ?? []);
    const asked = origin.delegationResult?.workerModel;
    expect(asked).toEqual({
      catalogId: 'anthropic.claude-haiku-4-5',
      effort: 'low',
      wireModelId: 'claude-haiku-4-5',
    });

    const suppliedByTheOrigin = commands.invocations.filter(
      (call) => call.options.supplied !== undefined,
    ).length;
    expect(suppliedByTheOrigin).toBe(1);

    const continued = await continueRun(ports, deadRunId);

    // Verbatim, and from the record alone.
    expect(delegationStep(continued.steps).delegationResult?.workerModel).toEqual(asked);
    // And no second invocation was given anything: the restore ran no worker,
    // so there was no environment to put a declaration in.
    expect(commands.invocations.filter((call) => call.options.supplied !== undefined)).toHaveLength(
      suppliedByTheOrigin,
    );
  });
});

// ------------------------------------------------------------------- row 6 --

describe('C09: the candidate ref is inherited from the origin Run', () => {
  it('publishes under the origin’s ref, so one grant is still one branch', async () => {
    const provider = new StubPublication();
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);

    const deadRunId = await interruptAt(ports, caseId, 2);
    const continued = await continueRun(ports, deadRunId);

    // The ref is a pure function of the **origin** Run's id, not of this Run's.
    expect(continued.publication?.intent.ref).toBe(candidateRef(deadRunId));
    expect(continued.publication?.intent.ref).not.toBe(candidateRef(continued.run.runId));
    expect(branches(provider)).toHaveLength(1);
    expect(provider.pushes).toHaveLength(1);
  });
});

// ----------------------------------------- the C08 publication boundaries --

describe('C09: a continuation at each publication boundary finishes the act, never repeats it', () => {
  it('W1 — nothing at the provider: the continuation pushes and opens', async () => {
    const provider = new StubPublication();
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);

    const deadRunId = await interruptAt(ports, caseId, 2);
    expect(provider.pushes).toHaveLength(0);

    await continueRun(ports, deadRunId);
    expect(provider.pushes).toHaveLength(1);
    expect(provider.pullRequests).toHaveLength(1);
  });

  it('W3 — the branch is there and no pull request: it opens ONLY the pull request', async () => {
    const provider = new CrashAfterPush(new StubPublication());
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);

    await died(runPublishing(ports, caseId));
    const deadRunId = await lastRunId(ports);
    expect(branches(provider.inner)).toHaveLength(1);
    expect(provider.inner.pullRequests).toHaveLength(0);

    provider.crashing = false;
    const continued = await continueRun(ports, deadRunId);
    expect(provider.inner.pushes).toHaveLength(1);
    expect(provider.inner.pullRequests).toHaveLength(1);
    expect(continued.publication?.observed.alreadyHeld?.branch).toBe('matching');
    expect(continued.publication?.act.push.attempted).toBe(false);
    expect(continued.execution).toBe('succeeded');
  });

  it('W3 — and a fresh Run under the same grant is still refused, so R2 stays closed', async () => {
    const provider = new CrashAfterPush(new StubPublication());
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);

    await died(runPublishing(ports, caseId));
    provider.crashing = false;

    const error = await refused(runPublishing(ports, caseId));
    expect(error.exitCode).toBe(2);
    expect(branches(provider.inner)).toHaveLength(1);
  });

  it('W4 — both are there: it records observations and writes nothing', async () => {
    const provider = new StubPublication();
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);

    const deadRunId = await interruptAt(ports, caseId, 4);
    expect(branches(provider)).toHaveLength(1);
    expect(provider.pullRequests).toHaveLength(1);

    const continued = await continueRun(ports, deadRunId);
    expect(provider.pushes).toHaveLength(1);
    expect(provider.pullRequests).toHaveLength(1);
    expect(continued.publication?.observed.alreadyHeld).toEqual({
      branch: 'matching',
      pullRequest: 'matching',
    });
    expect(continued.execution).toBe('succeeded');
  });
});

// ------------------------------------------------------------- rows 2 and 7 --

describe('C09: no verification crosses a continuation', () => {
  it('a Check that now fails fails the continuation, and nothing further is published', async () => {
    const checks = new MovingChecks();
    const provider = new StubPublication();
    const ports = await publishingProject({ checks, publication: provider });
    const caseId = await grantedCase(ports);

    const deadRunId = await interruptAt(ports, caseId, 4);
    // The origin's own Check passed and is on the record.
    const afterCrash = await readState(ports);
    expect(afterCrash.runs.get(deadRunId)?.checkResults.map((result) => result.status)).toEqual([
      'passed',
    ]);
    const pushesBefore = provider.pushes.length;
    const pullsBefore = provider.pullRequests.length;

    // The tree moved under it, so the declared Check no longer passes.
    checks.evaluation = {
      status: 'failed',
      reasonCode: 'test-failed',
      detail: 'The declared assertion reported "not ok".',
    };
    const continued = await continueRun(ports, deadRunId);

    expect(continued.verification).toBe('failed');
    expect(continued.checkResults.map((result) => result.status)).toEqual(['failed']);
    // The recorded verdict of the Run it continues was never carried.
    const state = await readState(ports);
    expect(state.cases.get(caseId)?.lifecycle).toBe('open');
    expect(provider.pushes).toHaveLength(pushesBefore);
    expect(provider.pullRequests).toHaveLength(pullsBefore);
  });
});

// ------------------------------------------------------------------- row 3 --

describe('C09: a candidate that cannot be restored refuses by name', () => {
  it('fails the Run closed with the adapter’s reason code, and publishes nothing', async () => {
    const provider = new StubPublication();
    const ports = await publishingProject({
      workspace: new StubWorkspace({
        ...CHANGED,
        refuseRestore: {
          reasonCode: 'candidate-artifact-missing',
          message: 'The durable artifact is not in this project’s candidates directory.',
        },
      }),
      publication: provider,
    });
    const caseId = await grantedCase(ports);

    const deadRunId = await interruptAt(ports, caseId, 2);
    const continued = await continueRun(ports, deadRunId);

    expect(continued.execution).toBe('failed');
    const state = await readState(ports);
    expect(state.runs.get(continued.run.runId)?.failure?.reasonCode).toBe(
      'candidate-artifact-missing',
    );
    // A started Run says how it ended, and never by a throw (ADR-0045 D-F).
    expect(
      state.events.some(
        (event) =>
          event.type === 'run.failed' &&
          (event.data as { runId?: string }).runId === continued.run.runId,
      ),
    ).toBe(true);
    expect(provider.pushes).toHaveLength(0);
  });
});

// ------------------------------------------------------------------- row 4 --

describe('C09: what was reviewed is what runs, across a continuation', () => {
  it('refuses when the Procedure the Run pinned now loads at a different digest', async () => {
    const definitions = new MovingDefinitions(PUBLISH_PROCEDURE);
    const ports = await publishingProject({ definitions });
    const caseId = await grantedCase(ports);
    const deadRunId = await interruptAt(ports, caseId, 2);

    definitions.digest = `sha256:${'9'.repeat(64)}`;
    const error = await refused(continueRun(ports, deadRunId));
    expect(error.exitCode).toBe(2);
    expect(error.message).toContain('9'.repeat(64));

    // The fact that is false: the same digest continues.
    definitions.digest = `sha256:${'1'.repeat(64)}`;
    const continued = await continueRun(ports, deadRunId);
    expect(continued.run.resumesRunId).toBe(deadRunId);
  });
});

// ------------------------------------------------------------------- row 5 --

describe('C09: a continuation runs under the Case’s latest Decision, not the one it continues', () => {
  it('refuses when the acceptance that granted publishing has been superseded', async () => {
    const provider = new StubPublication();
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);
    const deadRunId = await interruptAt(ports, caseId, 2);

    // The owner accepts the Case again without the flag, which is how a
    // publication grant is withdrawn.
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId,
      reasonCode: 'scope-confirmed',
    });

    const error = await refused(continueRun(ports, deadRunId));
    expect(error.exitCode).toBe(2);
    expect(error.message).toContain('--may-publish');
    expect(provider.pushes).toHaveLength(0);
  });

  it('and cites the later Decision when it does still authorise', async () => {
    const ports = await publishingProject();
    const caseId = await grantedCase(ports);
    const deadRunId = await interruptAt(ports, caseId, 2);
    const before = await readState(ports);
    const citedByOrigin = before.runs.get(deadRunId)?.record.decisionId;

    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId,
      reasonCode: 'scope-confirmed',
      mayPublish: true,
    });
    const continued = await continueRun(ports, deadRunId);
    expect(continued.run.decisionId).not.toBe(citedByOrigin);
    expect(continued.execution).toBe('succeeded');
  });
});

// ---------------------------------------------- the added row: half-failure --

describe('C09: a publication that pushed and could not open its pull request does not complete', () => {
  it('fails the Run closed, leaves the Case open, and records the publish step all the same', async () => {
    const provider = new StubPublication({ pullRequestStatus: 500 });
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);

    const result = await runPublishing(ports, caseId);

    // The branch is on somebody else's server and the pull request is not.
    expect(branches(provider)).toHaveLength(1);
    expect(result.execution).toBe('failed');

    const state = await readState(ports);
    expect(state.runs.get(result.run.runId)?.failure?.reasonCode).toBe('publication-unsettled');
    // The Case must not say "done" about an effect that is half applied.
    expect(state.cases.get(caseId)?.lifecycle).toBe('open');
    // The observation is true and a person needs to see it.
    expect(result.steps.some((step) => step.executor === 'publish')).toBe(true);
  });

  it('is caught before a fresh Run can put a second branch there', async () => {
    const provider = new StubPublication({ pullRequestStatus: 500 });
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);
    await runPublishing(ports, caseId);

    const error = await refused(runPublishing(ports, caseId));
    expect(error.exitCode).toBe(2);
    // Refused because the grant is spent by a candidate, not because the Case
    // completed — the Case is exactly what must stay open (D-F.1).
    expect(error.message).toContain('has already been used');
    const state = await readState(ports);
    expect(state.cases.get(caseId)?.lifecycle).toBe('open');
    expect(branches(provider)).toHaveLength(1);
  });

  it('and the continuation settles it, opening only the pull request', async () => {
    const provider = new StubPublication({ pullRequestStatus: 500 });
    const ports = await publishingProject({ publication: provider });
    const caseId = await grantedCase(ports);
    const half = await runPublishing(ports, caseId);
    const attemptsBefore = provider.pullRequests.length;

    // The provider recovers; the act is finished rather than repeated.
    const settling = new StubPublication();
    settling.remoteRefs.set(candidateRef(half.run.runId), CANDIDATE_COMMIT);
    const continued = await continueRun({ ...ports, publication: settling }, half.run.runId);

    expect(continued.run.resumesRunId).toBe(half.run.runId);
    expect(settling.pushes).toHaveLength(0);
    expect(settling.pullRequests).toHaveLength(1);
    expect(provider.pullRequests).toHaveLength(attemptsBefore);
    expect(continued.execution).toBe('succeeded');
    const state = await readState(ports);
    expect(state.cases.get(caseId)?.lifecycle).toBe('completed');
  });
});

// ------------------------------------------------------ what still refuses --

describe('C09: a continuation still refuses what the record cannot carry', () => {
  it('refuses a delegated Run whose record holds no candidate, naming why', async () => {
    // A Procedure that delegates and does not publish stores no artifact
    // (ADR-0046 D-I), so there is nothing to restore and the work is redone.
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
    const ran = await startRunCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      procedureId: DELEGATION_PROCEDURE.procedureId,
      procedureVersion: DELEGATION_PROCEDURE.version,
    });
    expect(delegationStep(ran.steps).delegationResult?.candidate).toBeUndefined();

    const error = await refused(continueRun(ports, ran.run.runId));
    expect(error.exitCode).toBe(2);
    expect(error.message).toContain('no durable candidate');
    expect(error.message).toContain('fresh attempt');
  });

  it('refuses a Run that never reached its delegation step', async () => {
    const ports = await publishingProject();
    const caseId = await grantedCase(ports);
    // One transition lands — `run.started` — and the delegation step's own
    // append is the one that dies, so the record names no candidate at all.
    const deadRunId = await interruptAt(ports, caseId, 1);
    const state = await readState(ports);
    expect(state.runs.get(deadRunId)?.steps).toHaveLength(0);

    const error = await refused(continueRun(ports, deadRunId));
    expect(error.exitCode).toBe(2);
    expect(error.message).toContain('did not reach');
  });
});
