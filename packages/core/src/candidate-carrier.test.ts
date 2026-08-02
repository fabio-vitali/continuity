import type {
  DomainEvent,
  PendingEvent,
  ProcedureDefinition,
  RunStepCompletedData,
} from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { candidateRetention, originRunId } from './application/candidates.js';
import { readState, withWriteSession } from './application/context.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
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
 * **The durable candidate carrier, at the application boundary** (ADR-0039 D-F
 * and D-G, implemented by ADR-0046).
 *
 * What the adapter does with real git and a real filesystem is
 * `packages/runtime/src/candidate-artifact.test.ts`. What this file asks is the
 * half only the application can answer: what the **ledger** says about an
 * artifact, what happens to a Run when one cannot be made, and what a reader of
 * the directory sees that a reader of the ledger does not.
 */

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';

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

async function acceptedCase(ports: ApplicationPorts): Promise<string> {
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

const startPublishingRun = (ports: ApplicationPorts, caseId: string) =>
  startRunCommand(ports, TEST_ENVELOPE, {
    caseId,
    procedureId: PUBLISH_PROCEDURE.procedureId,
    procedureVersion: PUBLISH_PROCEDURE.version,
  });

const delegationStep = (steps: readonly RunStepCompletedData[]): RunStepCompletedData => {
  const step = steps.find((candidate) => candidate.executor === 'delegation');
  if (!step) throw new Error('no delegation step was recorded');
  return step;
};

describe('the ledger names the artifact, and the identity is anchored to the origin Run', () => {
  it('records the five parts, on the delegation step, at the moment the commit is made', async () => {
    const workspace = new StubWorkspace(CHANGED);
    const ports = await publishingProject({ workspace });
    const caseId = await acceptedCase(ports);
    const result = await startPublishingRun(ports, caseId);

    const recorded = delegationStep(result.steps).delegationResult?.candidate;
    expect(recorded).toBeDefined();
    // Four of the five are here; the fifth — the base revision — has been on the
    // same object since 0.5.0 and is not restated (ADR-0046 D-C).
    expect(recorded?.producer).toBe('runner');
    expect(recorded?.originRunId).toBe(result.run.runId);
    expect(recorded?.commit).toBe('c'.repeat(40));
    expect(recorded?.ref).toBe(candidateRef(result.run.runId));
    expect(recorded?.artifact.kind).toBe('git-bundle');
    expect(delegationStep(result.steps).delegationResult?.workspace.baseRevision).toBe(
      'a'.repeat(40),
    );

    // The artifact the port was asked for is the artifact the record names, and
    // the ref it carries is the identity's own.
    const asked = workspace.stored.get(recorded?.artifact.digest ?? '');
    expect(asked?.ref).toBe(candidateRef(result.run.runId));
    expect(asked?.commit).toBe(recorded?.commit);

    // **The bytes never enter the record.** The ledger holds a digest, a size
    // and a kind, and no line of any event is the artifact.
    const ledger = JSON.stringify(await readState(ports).then((state) => state.events));
    expect(ledger).toContain(recorded?.artifact.digest);
    expect(ledger).not.toContain('.bundle');
    expect(ledger).not.toContain('candidates/');
  });

  it('is the Run’s own id when it began from nothing, and its predecessor’s when it did not', async () => {
    const ports = await publishingProject();
    const caseId = await acceptedCase(ports);
    const result = await startPublishingRun(ports, caseId);
    const state = await readState(ports);

    // A Run that began from nothing is its own origin. A Run that continues
    // another inherits that other's origin, and the row below is where the walk
    // takes its hop — reachable in production since `C09` moved the allowlist
    // (ADR-0039 D-G, ADR-0048 D-G). What the continuation does with it is
    // `delegated-continuation.test.ts`.
    expect(originRunId(state, result.run.runId, null)).toBe(result.run.runId);
    expect(delegationStep(result.steps).delegationResult?.candidate?.originRunId).toBe(
      result.run.runId,
    );
    // And the ref the publish step actually pushed is the same function of it.
    expect(result.publication?.intent.ref).toBe(candidateRef(result.run.runId));
  });

  it('follows a continuation chain back to its first Run', () => {
    // A projection whose Runs form a chain of three. The product produces chains
    // of two on the paths `C09` opened; this is stated at the level the rule
    // lives at — the record — so that a chain of any depth is covered by the
    // function rather than by whichever depth a scenario happened to reach.
    const state = {
      runs: new Map([
        [
          'run-000000000003',
          { record: { runId: 'run-000000000003', resumesRunId: 'run-000000000002' } },
        ],
        [
          'run-000000000002',
          { record: { runId: 'run-000000000002', resumesRunId: 'run-000000000001' } },
        ],
        ['run-000000000001', { record: { runId: 'run-000000000001' } }],
      ]),
    } as unknown as Parameters<typeof originRunId>[0];

    expect(originRunId(state, 'run-000000000004', 'run-000000000003')).toBe('run-000000000001');
    expect(originRunId(state, 'run-000000000004', null)).toBe('run-000000000004');
    // A record cannot contain a cycle; a walk over one must still terminate.
    const looped = {
      runs: new Map([
        [
          'run-00000000000a',
          { record: { runId: 'run-00000000000a', resumesRunId: 'run-00000000000b' } },
        ],
        [
          'run-00000000000b',
          { record: { runId: 'run-00000000000b', resumesRunId: 'run-00000000000a' } },
        ],
      ]),
    } as unknown as Parameters<typeof originRunId>[0];
    expect(originRunId(looped, 'run-00000000000c', 'run-00000000000a')).toBe('run-00000000000b');
  });
});

describe('an artifact the ledger does not name grants nothing', () => {
  /**
   * The kill point: the artifact is written and the append that would claim it
   * never happens. A ledger whose next append throws is the deterministic seam —
   * no signal, no timing, no sleeping.
   */
  class DeadOnStep implements LedgerPort {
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

  it('is an orphan: the file exists, no event names it, and retention says collect it', async () => {
    const workspace = new StubWorkspace(CHANGED);
    const ports = await publishingProject({ workspace });
    const caseId = await acceptedCase(ports);

    // Two appends survive — `run.started`, and then nothing. The delegation
    // step's own `run.step.completed` is the append that dies.
    const base = ports.ledger;
    const killed: ApplicationPorts = { ...ports, ledger: new DeadOnStep(base, 1) };
    await expect(startPublishingRun(killed, caseId)).rejects.toBeInstanceOf(PersistenceError);

    // The file exists — the port was asked for it and answered.
    expect(workspace.stored.size).toBe(1);
    const orphan = [...workspace.stored.keys()][0]!;

    // And nothing on the record names it. That is the whole of what makes it an
    // orphan, and the ledger's reader is the one who is right.
    const state = await readState(ports);
    expect(candidateRetention(state)).not.toContain(orphan);
    expect(JSON.stringify(state.events)).not.toContain(orphan);
  });

  it('is claimed once the append lands, and retained while its Case is open', async () => {
    const ports = await publishingProject();
    const caseId = await acceptedCase(ports);
    const result = await startPublishingRun(ports, caseId);
    const digest = delegationStep(result.steps).delegationResult?.candidate?.artifact.digest;

    const state = await readState(ports);
    expect(JSON.stringify(state.events)).toContain(digest);
    // This Run verified and completed its Case, so nothing needs the artifact
    // any more — which is the release half of the same rule. It is unlinked once
    // it is older than the grace, and not before: the record names it forever,
    // and a record naming a file that has already gone is the state D-F's
    // atomicity clause exists to make impossible.
    expect(state.cases.get(caseId)?.lifecycle).toBe('completed');
    expect(candidateRetention(state)).toEqual([]);
  });

  it('retains it while the Case is still open', async () => {
    // A worker whose change is real and whose declared suite then fails. The
    // Case does not complete, so a continuation or a reconciliation may still
    // need the candidate — and that is the whole of the retention rule.
    const ports = await publishingProject({
      workspace: new StubWorkspace(CHANGED),
      checks: {
        evaluate: async () => ({
          status: 'failed' as const,
          reasonCode: 'test-failed',
          detail: 'The declared assertion reported "not ok".',
        }),
      },
    });
    const caseId = await acceptedCase(ports);
    const result = await startPublishingRun(ports, caseId);
    const digest = delegationStep(result.steps).delegationResult?.candidate?.artifact.digest;
    expect(result.verification).toBe('failed');

    const state = await readState(ports);
    expect(state.cases.get(caseId)?.lifecycle).toBe('open');
    expect(candidateRetention(state)).toEqual([digest]);
  });
});

describe('a candidate with no durable form fails the Run closed', () => {
  it('records the delegation step, then fails the Run by name, and publishes nothing', async () => {
    const publication = new StubPublication();
    const ports = await publishingProject({
      workspace: new StubWorkspace({
        ...CHANGED,
        refuseStore: 'the candidates directory is full',
      }),
      publication,
    });
    const caseId = await acceptedCase(ports);
    const result = await startPublishingRun(ports, caseId);

    expect(result.execution).toBe('failed');
    // The observation is true and a person needs to see it, so the step is
    // recorded — with no candidate on it, because there is none.
    const step = delegationStep(result.steps);
    expect(step.delegationResult?.candidate).toBeUndefined();
    expect(step.delegationResult?.diff.filesChanged).toBe(1);

    // The Run says how it ended, by name, and never as a throw (ADR-0045 D-F).
    const state = await readState(ports);
    expect(state.runs.get(result.run.runId)?.failure?.reasonCode).toBe(
      'candidate-artifact-not-stored',
    );
    expect(state.events.some((event) => event.type === 'run.failed')).toBe(true);
    // Nothing reached the provider, and no publish step ran at all.
    expect(publication.pushes).toHaveLength(0);
    expect(result.steps.some((each) => each.executor === 'publish')).toBe(false);
  });
});

describe('collection runs on the write path, and never inside the writer lock', () => {
  it('is asked once per write session, with the record’s own retention split', async () => {
    const workspace = new StubWorkspace(CHANGED);
    const ports = await publishingProject({ workspace });
    const caseId = await acceptedCase(ports);
    const before = workspace.collections.length;
    const result = await startPublishingRun(ports, caseId);
    const digest = delegationStep(result.steps).delegationResult?.candidate?.artifact.digest;

    expect(workspace.collections.length).toBeGreaterThan(before);
    const last = workspace.collections.at(-1);
    expect(last?.limit).toBe(8);
    // The Case completed, so nothing needs it — and it is still there, because
    // the grace has not passed.
    expect(digest).toBeDefined();
    expect(last?.retain).toEqual([]);
    // Twenty-four hours behind the session's own clock, taken from the injected
    // clock and never from an ambient one.
    expect(last?.cutoff).toBe(
      new Date(Date.parse(ports.clock.now()) - 24 * 60 * 60 * 1000).toISOString(),
    );
  });

  it('cannot fail a transition: a collector that refuses leaves the command alone', async () => {
    const workspace = new StubWorkspace(CHANGED);
    const ports = await publishingProject({
      workspace: Object.assign(workspace, {
        collectCandidates: async () => {
          throw new Error('the candidates directory cannot be read');
        },
      }),
    });
    const caseId = await acceptedCase(ports);
    const result = await startPublishingRun(ports, caseId);
    expect(result.execution).toBe('succeeded');
    expect(result.verification).toBe('passed');
  });

  it('is not reached while the writer lock is held', async () => {
    const workspace = new StubWorkspace(CHANGED);
    const ports = await publishingProject({ workspace });
    let heldWhenCollected: boolean | null = null;
    let held = false;
    const watched: ApplicationPorts = {
      ...ports,
      lock: {
        acquire: async (command) => {
          held = true;
          const handle = await ports.lock.acquire(command);
          return {
            release: async () => {
              held = false;
              await handle.release();
            },
          };
        },
        inspect: () => ports.lock.inspect(),
        reclaimIfStale: () => ports.lock.reclaimIfStale(),
      },
      workspace: Object.assign(
        Object.create(Object.getPrototypeOf(workspace) as object),
        workspace,
        {
          collectCandidates: async (request: Parameters<typeof workspace.collectCandidates>[0]) => {
            heldWhenCollected = held || heldWhenCollected === true;
            return workspace.collectCandidates(request);
          },
        },
      ) as typeof workspace,
    };
    await withWriteSession(watched, TEST_ENVELOPE, 'test', undefined, async () => undefined);
    expect(heldWhenCollected).toBe(false);
  });
});
