import type { ProcedureDefinition, SourceRevision } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import { UsageError } from './errors.js';
import type {
  ApplicationPorts,
  DefinitionSourcePort,
  LockHandle,
  LockHolder,
  LockPort,
} from './ports.js';
import {
  createTestPorts,
  DELEGATION_PROCEDURE,
  NoopLock,
  PROPOSAL,
  RecordingLock,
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
 * `C05`'s proofs (ADR-0044), and the deterministic fault matrix the
 * consolidation program wrote for this session before it started
 * (`consolidation-program.md` §6).
 *
 * **The two rules every proof here inherits from that section.** A fault is
 * injected by a **deterministic seam** — here a lock whose acquisition runs
 * another command first — never by a sleep or a timing window. And "nothing was
 * appended" is always stated as *nothing beyond the sweep it was owed*, because
 * `withWriteSession` sweeps abandoned Runs before its body runs. No Run is left
 * pending in these fixtures, so the sweep is owed nothing and the deltas below
 * are exact.
 *
 * **The matrix's seven rows, and where each is satisfied.** No row was removed;
 * one row is answered at the pin rather than by a re-read under the lock, and
 * ADR-0044 D-F is the recorded reason.
 *
 * | §6 row                                   | Here                                                             |
 * | ---------------------------------------- | ---------------------------------------------------------------- |
 * | A new **Profile** at the boundary        | "refuses a plan prepared under a Profile that no longer governs"  |
 * | A new **Decision** at the boundary       | "refuses a plan prepared under a Decision the Case superseded"    |
 * | Another process holds the **run lock**   | "refuses at exit 3 while another process holds the run lock"      |
 * | The Case **completes** at the boundary   | "lets the engine refuse a Case that completed at the boundary"    |
 * | The **source revision** moves            | "records the revision the plan read, and reads none under the lock" |
 * | The Procedure's **bytes change on disk** | "runs and records the bytes the plan holds" (ADR-0044 D-F)        |
 * | What runs **inside** the lock            | "calls only these port methods while the writer lock is held"     |
 */

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';

/** The consumer-owned Procedure that delegates, verifies, and publishes. */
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

const CHANGED = {
  diff: {
    changedPaths: ['src/outbox.ts'],
    filesChanged: 1,
    insertions: 3,
    deletions: 1,
    patch: 'diff --git a/src/outbox.ts b/src/outbox.ts\n',
  },
};

// ------------------------------------------------------------- the seam --

/**
 * A writer lock that runs one other command **once**, immediately before the
 * first acquisition.
 *
 * That instant is exactly the boundary the matrix names: the plan has been
 * resolved from a lockless read, and the writer lock that will append
 * `run.started` has not been taken. The interleaved command is a real command
 * through the real application layer, holding its own lock, and it has finished
 * before this one begins — so the two never overlap and no timing is involved.
 */
class SeamedLock implements LockPort {
  #fired = false;

  constructor(
    private readonly delegate: LockPort,
    private readonly before: () => Promise<void>,
  ) {}

  async acquire(operation: string): Promise<LockHandle> {
    if (!this.#fired) {
      this.#fired = true;
      await this.before();
    }
    return this.delegate.acquire(operation);
  }

  inspect(): Promise<{ holder: LockHolder; alive: boolean } | null> {
    return this.delegate.inspect();
  }

  reclaimIfStale(): Promise<LockHolder | null> {
    return this.delegate.reclaimIfStale();
  }
}

// -------------------------------------------------------------- fixtures --

async function acceptedProject(overrides: TestPortsOverrides = {}): Promise<ApplicationPorts> {
  const ports = createTestPorts(overrides);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal: await proposeProfile(ports),
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

/** A Signal, a Case and its acceptance: everything a Run start reads, and no Run. */
async function readyCase(
  ports: ApplicationPorts,
  options: { mayPublish?: boolean } = {},
): Promise<string> {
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
    ...(options.mayPublish === true ? { mayPublish: true } : {}),
  });
  return opened.case.caseId;
}

const startOfficialRun = (ports: ApplicationPorts, caseId: string) =>
  startRunCommand(ports, TEST_ENVELOPE, {
    caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  });

/** Accept a new Project Profile whose bytes — and therefore whose digest — differ. */
async function supersedeProfile(ports: ApplicationPorts): Promise<void> {
  const proposal = await proposeProfile(ports);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal: {
      ...proposal,
      commands: { ...proposal.commands, test: { ...proposal.commands.test, maxOutputBytes: 4096 } },
    },
    reasonCode: 'reviewed-and-accepted',
  });
}

const refusal = async (attempt: Promise<unknown>): Promise<UsageError> => {
  const thrown = await attempt.then(
    () => null,
    (error: unknown) => error,
  );
  expect(thrown).toBeInstanceOf(UsageError);
  return thrown as UsageError;
};

const typesOf = async (ports: ApplicationPorts): Promise<string[]> =>
  (await ports.ledger.read()).map((event) => event.type);

// -------------------------------------- authority that moved under the plan --

describe('C05: a Run starts only from a plan the writer re-validated', () => {
  it('refuses a plan prepared under a Profile that no longer governs', async () => {
    const base = await acceptedProject();
    const caseId = await readyCase(base);
    const ports: ApplicationPorts = {
      ...base,
      lock: new SeamedLock(new NoopLock(), () => supersedeProfile(base)),
    };
    const before = await typesOf(ports);

    const error = await refusal(startOfficialRun(ports, caseId));

    expect(error.exitCode).toBe(2);
    expect(error.message).toMatch(/Project Profile/);
    // Nothing beyond the sweep it was owed — and it was owed none — except the
    // seam's own acceptance, which is a command a person ran.
    const after = await typesOf(ports);
    expect(after.filter((type) => type.startsWith('run.'))).toEqual(
      before.filter((type) => type.startsWith('run.')),
    );
    expect(after).not.toContain('run.started');
  });

  it('refuses a plan prepared under a Decision the Case has since superseded', async () => {
    const base = await acceptedProject();
    const caseId = await readyCase(base);
    const supersede = async () => {
      await acceptCaseCommand(base, TEST_ENVELOPE, { caseId, reasonCode: 'scope-confirmed' });
    };
    const ports: ApplicationPorts = { ...base, lock: new SeamedLock(new NoopLock(), supersede) };

    const error = await refusal(startOfficialRun(ports, caseId));

    expect(error.exitCode).toBe(2);
    expect(error.message).toMatch(/Decision/);
    expect(await typesOf(ports)).not.toContain('run.started');
  });

  it('starts when the Profile was re-accepted with the same bytes', async () => {
    // The comparison is over what the plan depends on, not over what happened:
    // an acceptance that does not move the bytes does not move the digest, so
    // the mode and every binding are the ones the plan resolved.
    const base = await acceptedProject();
    const caseId = await readyCase(base);
    const reaccept = async () => {
      await acceptProfileProposal(base, TEST_ENVELOPE, {
        proposal: await proposeProfile(base),
        reasonCode: 'reviewed-and-accepted',
      });
    };
    const ports: ApplicationPorts = { ...base, lock: new SeamedLock(new NoopLock(), reaccept) };

    const result = await startOfficialRun(ports, caseId);

    expect(result.verification).toBe('passed');
  });
});

// ------------------------------------------- the refusals that already held --

describe('C05: the refusals at this boundary that already held', () => {
  it('refuses at exit 3 while another process holds the run lock', async () => {
    const runLock = new RecordingLock(9999);
    const base = await acceptedProject({ runLock });
    const caseId = await readyCase(base);
    // A live holder no command in this test took: another process's Run.
    runLock.plant({ pid: 9999, command: 'continuity.run.start' });
    runLock.holderAlive = true;
    const before = await typesOf(base);

    const thrown = await startOfficialRun(base, caseId).then(
      () => null,
      (error: unknown) => error,
    );

    expect((thrown as { exitCode?: number }).exitCode).toBe(3);
    expect(await typesOf(base)).toEqual(before);
  });

  it('lets the engine refuse a Case that completed at the boundary', async () => {
    const base = await acceptedProject();
    const caseId = await readyCase(base);
    // The seam runs a whole Run to completion, so the Case is closed by the time
    // the outer plan reaches the writer lock.
    const ports: ApplicationPorts = {
      ...base,
      lock: new SeamedLock(new NoopLock(), async () => {
        await startOfficialRun(base, caseId);
      }),
    };

    const error = await refusal(startOfficialRun(ports, caseId));

    expect(error.exitCode).toBe(2);
    expect(error.message).toMatch(/completed and cannot start a Run/);
  });
});

// ---------------------------------------------------- one reading, one plan --

describe('C05: the plan is one reading, taken before any lock', () => {
  it('constructs exactly one projection before the writer lock is taken', async () => {
    const base = await acceptedProject();
    const caseId = await readyCase(base);
    let reads = 0;
    let readsAtLock: number | null = null;
    const ports: ApplicationPorts = {
      ...base,
      ledger: {
        read: async () => {
          reads += 1;
          return base.ledger.read();
        },
        replay: async () => {
          reads += 1;
          return base.ledger.replay();
        },
        append: (events) => base.ledger.append(events),
      },
      lock: new SeamedLock(new NoopLock(), async () => {
        readsAtLock = reads;
      }),
    };

    await startOfficialRun(ports, caseId);

    // One command, one look at the record — the rule `C03` established for every
    // query, now true of the command that starts a Run.
    expect(readsAtLock).toBe(1);
  });
});

// ------------------------------------------------- what the lock is held for --

/**
 * Every method the application layer **calls** on a port while the writer lock
 * reports itself held, as `port.method`.
 *
 * It is `C04`'s instrument (ADR-0043 D-F) pointed at a different question. The
 * observation is on **call** rather than on property access, and the lock port
 * itself is excluded because it is the instrument: `held` is false while
 * `acquire` runs and false again once `release` has returned.
 */
function watchUnderLock(
  ports: ApplicationPorts,
  lock: RecordingLock,
): { ports: ApplicationPorts; called: Set<string> } {
  const called = new Set<string>();
  const watched = new Proxy(ports, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver) as unknown;
      if (typeof property !== 'string' || property === 'lock') return value;
      if (value === null || typeof value !== 'object') return value;
      const port = property;
      return new Proxy(value as object, {
        get(portTarget, method) {
          // The port itself is the receiver: a port is a class instance, and a
          // getter invoked with the proxy as `this` cannot reach a private field.
          const member = Reflect.get(portTarget, method, portTarget) as unknown;
          if (typeof member !== 'function' || typeof method !== 'string') return member;
          return (...args: unknown[]) => {
            if (lock.held) called.add(`${port}.${method}`);
            return (member as (...rest: unknown[]) => unknown).apply(portTarget, args);
          };
        },
      });
    },
  }) as ApplicationPorts;
  return { ports: watched, called };
}

/**
 * What a transition legitimately reaches while the writer lock is held: the
 * writer's own replay and its append, the sweep's liveness question, the one
 * locked repair path, and the clock and telemetry a transition needs.
 * Everything else in `ApplicationPorts` is work, and work does not happen here
 * (course correction C3, ADR-0030 D-B).
 *
 * `ids.next` is **not** here, and that is an observation rather than a rule:
 * every identifier a Run start mints — the Run's own, and each effect's — is
 * minted while the plan is being composed, outside the lock. Event identifiers
 * are the ledger adapter's own business and reach this bag through nothing.
 */
const ALLOWED_UNDER_LOCK: readonly string[] = [
  'clock.now',
  'digest.sha256',
  'ledger.append',
  'ledger.read',
  'profiles.read',
  'runLock.acquire',
  'runLock.inspect',
  'telemetry.startSpan',
];

const FORBIDDEN_PORTS: readonly string[] = [
  'briefs',
  'checks',
  'commands',
  'definitions',
  'evidence',
  'models',
  'publication',
  'reports',
  'scanner',
  'sourceRevision',
  'tracker',
  'workspace',
];

describe('C05: what the writer lock is held for', () => {
  async function publishingProject(overrides: TestPortsOverrides = {}) {
    const lock = new RecordingLock(4242);
    const base = await acceptedProject({
      lock,
      definitions: new StubDefinitions(PUBLISH_PROCEDURE),
      scanner: new StubScanner(WORKER_PROFILE),
      workspace: new StubWorkspace(CHANGED),
      publication: new StubPublication(),
      ...overrides,
    });
    return { lock, base };
  }

  it('calls only these port methods while the writer lock is held', async () => {
    const { lock, base } = await publishingProject();
    const caseId = await readyCase(base, { mayPublish: true });
    const watched = watchUnderLock(base, lock);

    const result = await startRunCommand(watched.ports, TEST_ENVELOPE, {
      caseId,
      procedureId: PUBLISH_PROCEDURE.procedureId,
      procedureVersion: PUBLISH_PROCEDURE.version,
    });
    expect(result.verification).toBe('passed');

    expect([...watched.called].sort()).toEqual([...ALLOWED_UNDER_LOCK].sort());
    for (const port of FORBIDDEN_PORTS) {
      expect(
        [...watched.called].some((call) => call.startsWith(`${port}.`)),
        `${port} was reached under the writer lock`,
      ).toBe(false);
    }
  });

  it('records the revision the plan read, and reads none under the lock', async () => {
    const { lock, base } = await publishingProject();
    const caseId = await readyCase(base, { mayPublish: true });
    // The tree moves at every opportunity. What the Run records is the reading
    // the plan took, because the source revision is observational (ADR-0044 D-E).
    const revisions: SourceRevision[] = [];
    const ports: ApplicationPorts = {
      ...base,
      sourceRevision: {
        read: async () => {
          const revision = {
            head: `${revisions.length + 1}`.repeat(40).slice(0, 40),
            dirty: false,
          };
          revisions.push(revision);
          return revision;
        },
      },
    };
    const watched = watchUnderLock(ports, lock);

    const result = await startRunCommand(watched.ports, TEST_ENVELOPE, {
      caseId,
      procedureId: PUBLISH_PROCEDURE.procedureId,
      procedureVersion: PUBLISH_PROCEDURE.version,
    });

    expect(revisions).toHaveLength(1);
    expect(result.run.sourceRevision).toEqual(revisions[0]);
    expect([...watched.called].some((call) => call.startsWith('sourceRevision.'))).toBe(false);
  });
});

// ------------------------------------------------------------------ the pin --

/**
 * A definition source whose answer changes after the first load — the file
 * edited on disk while the plan holds the bytes it resolved.
 */
class ShiftingDefinitions implements DefinitionSourcePort {
  #loads = 0;

  constructor(
    private readonly first: StubDefinitions,
    private readonly second: StubDefinitions,
  ) {}

  loadProcedure(id: string, version: string) {
    this.#loads += 1;
    return (this.#loads === 1 ? this.first : this.second).loadProcedure(id, version);
  }
  loadCheck(id: string, version: string) {
    return this.first.loadCheck(id, version);
  }
  loadModelCatalog() {
    return this.first.loadModelCatalog();
  }
}

describe('C05: a definition is pinned by the plan that loaded it', () => {
  it('runs and records the bytes the plan holds', async () => {
    // The second definition names a step the first does not, so "which bytes
    // ran" is decided by the recorded steps rather than by a digest alone.
    const edited: ProcedureDefinition = {
      ...DELEGATION_PROCEDURE,
      steps: [DELEGATION_PROCEDURE.steps[0]!],
    };
    const definitions = new ShiftingDefinitions(
      new StubDefinitions(DELEGATION_PROCEDURE),
      new StubDefinitions(edited),
    );
    const base = await acceptedProject({
      definitions,
      scanner: new StubScanner(WORKER_PROFILE),
      workspace: new StubWorkspace(CHANGED),
    });
    const caseId = await readyCase(base);

    const result = await startRunCommand(base, TEST_ENVELOPE, {
      caseId,
      procedureId: DELEGATION_PROCEDURE.procedureId,
      procedureVersion: DELEGATION_PROCEDURE.version,
    });

    // Every step the plan's definition declares ran, and the record cites the
    // digest of exactly those bytes.
    expect(result.steps.length).toBeGreaterThan(edited.steps.length);
    expect(result.run.procedureDigest).toBe(`sha256:${'1'.repeat(64)}`);
  });
});
