import type { DomainEvent, PendingEvent, StudioSnapshot } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import {
  buildStudioSnapshot,
  readStudioCaseAct,
  readStudioSnapshot,
} from './application/studio.js';
import { withReadSession } from './application/read-session.js';
import type { ApplicationPorts, LedgerPort, LedgerReplay } from './ports.js';
import {
  createTestPorts,
  SIGNAL_ENVELOPE,
  StubCheckEvaluator,
  StubCommandRunner,
  TEST_ENVELOPE,
  type TestPortsOverrides,
} from './test-doubles.js';

/**
 * `C04`'s proofs (ADR-0043), and the deterministic fault matrix the
 * consolidation program wrote for this session before it started
 * (`consolidation-program.md` §6).
 *
 * **The two rules every proof here inherits from that section.** A fault is
 * injected by a **deterministic seam** — a test double or an injected callback,
 * never a sleep or a timing window. And "nothing was appended" is always stated
 * as *nothing beyond the sweep it was owed*, because `withWriteSession` sweeps
 * abandoned Runs before its body runs.
 *
 * **The matrix's six rows, and where each is satisfied.** No row was removed;
 * one row's *old-code* half was overtaken by `C03` and that is recorded in
 * ADR-0043 rather than silently dropped.
 *
 * | §6 row                                     | Here                                                             |
 * | ------------------------------------------ | ---------------------------------------------------------------- |
 * | Between the old snapshot's reads (new half) | "is the document it would have been without the barrier"        |
 * | One snapshot, file mode                    | "replays once, and answers every question from that replay"      |
 * | One snapshot, served POST path             | "answers the served act's one question without reading a Run"    |
 * | A port write through any allowed port      | "reports a write through an allowed port as a violation"         |
 * | Served accept, state changes underneath    | `apps/continuity/src/studio-server.test.ts`, which owns the POST |
 * | Rendering, 595 transitions / 790 events    | `apps/studio/test-support/studio-page.test.tsx`, and `cli.test.ts` |
 */

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';

const OPTIONS = {
  capturePolicy: 'standard',
  projectRoot: '/tmp/a-machine/tiny-orders',
  continuityVersion: '0.1.0',
} as const;

/**
 * A ledger that counts replays and can commit a write **between** two of them —
 * the same instrument `read-session.test.ts` uses, because the property is the
 * same one: every projection a read path builds is built from a ledger read, so
 * counting reads counts replays.
 */
class InstrumentedLedger implements LedgerPort {
  reads = 0;
  #suspended = false;

  constructor(
    private readonly delegate: LedgerPort,
    private readonly afterRead?: (count: number) => Promise<void>,
  ) {}

  async replay(): Promise<LedgerReplay> {
    const replayed = await this.delegate.replay();
    await this.#counted();
    return replayed;
  }

  async read(): Promise<DomainEvent[]> {
    const events = await this.delegate.read();
    await this.#counted();
    return events;
  }

  async append(events: readonly PendingEvent[]): Promise<DomainEvent[]> {
    return this.delegate.append(events);
  }

  async #counted(): Promise<void> {
    if (this.#suspended) return;
    this.reads += 1;
    if (!this.afterRead) return;
    this.#suspended = true;
    try {
      await this.afterRead(this.reads);
    } finally {
      this.#suspended = false;
    }
  }
}

// ------------------------------------------------ the port-surface observer --

/**
 * Every method the application layer **calls** on a port, as `port.method`.
 *
 * The observation is on **call** rather than on property access, so reading a
 * method without invoking it is not reported as a use, and it is nested: the
 * proof this replaces recorded which *ports* were touched, which would pass
 * unchanged over a body that called `ports.profiles.write` or
 * `ports.ledger.append` — both ports being on the allowed list. That is the hole
 * the program's evidence names, and the granularity is the fix.
 */
function watchPorts(ports: ApplicationPorts): { ports: ApplicationPorts; called: Set<string> } {
  const called = new Set<string>();
  const watched = new Proxy(ports, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver) as unknown;
      if (typeof property !== 'string') return value;
      if (value === null || typeof value !== 'object') return value;
      const port = property;
      return new Proxy(value as object, {
        get(portTarget, method) {
          // The port itself is the receiver: a port is a class instance, and a
          // getter invoked with the proxy as `this` cannot reach a private field.
          const member = Reflect.get(portTarget, method, portTarget) as unknown;
          if (typeof member !== 'function' || typeof method !== 'string') return member;
          return (...args: unknown[]) => {
            called.add(`${port}.${method}`);
            return (member as (...rest: unknown[]) => unknown).apply(portTarget, args);
          };
        },
      });
    },
  }) as ApplicationPorts;
  return { ports: watched, called };
}

/**
 * Which port methods **read** and which **write**, declared once so that a proof
 * about a read path is a proof rather than a list somebody kept up to date.
 * `digest.sha256` is a pure function of its argument and reaches nothing.
 */
const PORT_READS: Readonly<Record<string, readonly string[]>> = {
  clock: ['now'],
  digest: ['sha256'],
  ledger: ['read', 'replay'],
  profiles: ['read', 'exists'],
  evidence: ['read', 'has'],
  diagnostics: ['summarize'],
  definitions: ['loadProcedure', 'loadCheck', 'loadModelCatalog'],
  // The proposal derivations' two sources, added in increment 32 (ADR-0055
  // D-D clause 1). Both are readings: the artifacts port declares no write at
  // all, and a scan writes nothing. Increment 33 added the committed-envelope
  // listing (ADR-0056 D-B), deliberately — a fourth reading on the same port.
  artifacts: ['listProcedures', 'listBriefs', 'listCaseProposals', 'listSignalEnvelopes'],
  scanner: ['scan'],
  // The one thing a document reads from outside the record (ADR-0062 D-5, D-6).
  // `inspect` and nothing else: `acquire` takes the lock a Run holds, and
  // `reclaimIfStale` removes a dead one — the step a bystander takes *before*
  // recording a Run interrupted — so a read that reached either would be a read
  // with a write's consequences. Neither is on the narrowed type the build
  // takes, and neither is here.
  runLock: ['inspect'],
};

const PORT_WRITES: Readonly<Record<string, readonly string[]>> = {
  ledger: ['append'],
  profiles: ['write'],
  evidence: ['put'],
};

/** What is wrong with a set of calls, in the words the assertion needs. */
function portSurfaceViolations(called: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  for (const call of [...called].sort()) {
    const [port = '', method = ''] = call.split('.');
    if ((PORT_WRITES[port] ?? []).includes(method)) {
      problems.push(`a snapshot read wrote through ${call}`);
      continue;
    }
    if (!(PORT_READS[port] ?? []).includes(method)) {
      problems.push(`a snapshot read reached ${call}, which no read path declares`);
    }
  }
  return problems;
}

// ---------------------------------------------------------------- fixtures --

async function acceptedProject(overrides: TestPortsOverrides = {}): Promise<ApplicationPorts> {
  const ports = createTestPorts(overrides);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal: await proposeProfile(ports),
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

/**
 * A Signal, a Case, its acceptance and one Run whose Check **failed**, so the
 * Case stays open and a second Run can be started at a barrier. Everything is
 * walked through the real application commands over the real engine.
 */
async function walkedOpenProject(): Promise<{
  ports: ApplicationPorts;
  caseId: string;
  procedure: { id: string; version: string };
}> {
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
  const procedure = { id: 'official.verify-declared-test', version: '1.0.0' };
  await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    procedureId: procedure.id,
    procedureVersion: procedure.version,
  });
  return { ports, caseId: opened.case.caseId, procedure };
}

/** A Case awaiting its acceptance: the one state the record proposes an act for. */
async function proposedCaseProject(): Promise<{ ports: ApplicationPorts; caseId: string }> {
  const ports = await acceptedProject();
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
  return { ports, caseId: opened.case.caseId };
}

/**
 * Everything in one document that can disagree with something else in the same
 * document. A mixed document is one where a counter names a moment its objects
 * do not, or an object names an identity the document does not carry.
 */
function incoherences(snapshot: StudioSnapshot, eventCount: number): string[] {
  const problems: string[] = [];
  const runIds = new Set(snapshot.runs.map((run) => run.run_id));
  const caseIds = new Set(snapshot.cases.map((entry) => entry.case_id));
  const signalIds = new Set(snapshot.signals.map((signal) => signal.signal_id));

  for (const entry of snapshot.cases) {
    for (const runId of entry.run_ids) {
      if (!runIds.has(runId))
        problems.push(`Case ${entry.case_id} names Run ${runId}, absent here`);
    }
    for (const signalId of entry.signal_ids) {
      if (!signalIds.has(signalId)) {
        problems.push(`Case ${entry.case_id} names Signal ${signalId}, absent here`);
      }
    }
  }
  for (const run of snapshot.runs) {
    if (!caseIds.has(run.case_id)) problems.push(`Run ${run.run_id} names Case ${run.case_id}`);
  }

  const awaiting =
    snapshot.cases.filter((entry) => entry.next_command !== null).length +
    snapshot.runs.filter((run) => run.next_command !== null).length +
    snapshot.proposals.procedures.length +
    snapshot.proposals.briefs.length +
    (snapshot.proposals.profile === null ? 0 : 1) +
    snapshot.proposals.cases.length;
  if (snapshot.snapshot.awaiting_count !== awaiting) {
    problems.push(
      `awaiting_count is ${snapshot.snapshot.awaiting_count}, the views hold ${awaiting}`,
    );
  }
  if (snapshot.snapshot.event_count !== eventCount) {
    problems.push(
      `event_count is ${snapshot.snapshot.event_count}, the reading held ${eventCount}`,
    );
  }
  return problems;
}

/**
 * The moments a second reading of the same record is allowed to move — and
 * since increment 39 there are **two** (ADR-0062 D-5).
 *
 * `generated_at` is when the document was stamped. `run_lock.observed_at` is
 * when the run lock was read, and it is a separate field on purpose: the fact
 * it stamps is the first on the page that can change with no event in between,
 * and an observation that borrowed the document's moment would be claiming to
 * have been read at a moment it was not.
 *
 * **What is deliberately still compared is the observation's own value.** The
 * lock's state is outside the record and may genuinely differ between two
 * readings, so blanking it here would be defensible — but every reading in this
 * file runs against an in-process lock double under the test's own control, so
 * comparing it is deterministic and is a stronger proof than skipping it.
 */
function withoutObservedMoments(snapshot: StudioSnapshot): StudioSnapshot {
  return {
    ...snapshot,
    snapshot: {
      ...snapshot.snapshot,
      generated_at: '',
      run_lock: { ...snapshot.snapshot.run_lock, observed_at: '' },
    },
  };
}

// --------------------------------------------------- one coherent document --

describe('C04: one document describes one moment', () => {
  /**
   * The matrix's first row, **new-code half**. Its old-code half asked for a
   * demonstrably mixed document from the independent reads the old snapshot
   * performed; `C03` removed those reads, so there is nothing left to inject a
   * barrier between, and ADR-0043 records that the half was closed by `C03`
   * rather than here.
   */
  it('is the document it would have been without the barrier', async () => {
    const walked = await walkedOpenProject();
    const before = await readStudioSnapshot(walked.ports, OPTIONS);
    const eventsBefore = (await walked.ports.ledger.read()).length;

    // The seam: a second Run of the same Case starts after this command's one
    // replay and before it has composed anything. It appends `run.started` and
    // a `run.step.completed`, through the real command, under the real engine.
    let appended = 0;
    const barrier = async (count: number) => {
      if (count !== 1) return;
      await startRunCommand(walked.ports, TEST_ENVELOPE, {
        caseId: walked.caseId,
        procedureId: walked.procedure.id,
        procedureVersion: walked.procedure.version,
      });
      appended = (await walked.ports.ledger.read()).length - eventsBefore;
    };
    const ports: ApplicationPorts = {
      ...walked.ports,
      ledger: new InstrumentedLedger(walked.ports.ledger, barrier),
    };

    const during = await readStudioSnapshot(ports, OPTIONS);

    // The barrier really did append a Run step: without that this proves nothing.
    expect(appended).toBeGreaterThan(0);
    const stepKinds = (await walked.ports.ledger.read())
      .slice(eventsBefore)
      .map((event) => event.type);
    expect(stepKinds).toContain('run.step.completed');

    // And the document is exactly the one built before the barrier fired: one
    // reading, one moment, every counter and every object from it.
    expect(incoherences(during, eventsBefore)).toEqual([]);
    expect(withoutObservedMoments(during)).toEqual(withoutObservedMoments(before));

    // …while the next command, which opens its own reading, sees the new Run.
    const after = await readStudioSnapshot(walked.ports, OPTIONS);
    expect(after.runs).toHaveLength(before.runs.length + 1);
    expect(incoherences(after, (await walked.ports.ledger.read()).length)).toEqual([]);
  });

  it('replays once, and answers every question from that replay', async () => {
    const walked = await walkedOpenProject();
    const counted = new InstrumentedLedger(walked.ports.ledger);
    const ports: ApplicationPorts = { ...walked.ports, ledger: counted };

    const snapshot = await readStudioSnapshot(ports, OPTIONS);

    expect(counted.reads).toBe(1);
    expect(incoherences(snapshot, (await walked.ports.ledger.read()).length)).toEqual([]);
  });

  it('builds the same document in both modes, because there is one construction', async () => {
    const walked = await walkedOpenProject();

    const first = await readStudioSnapshot(walked.ports, OPTIONS);
    const second = await withReadSession(walked.ports, (session) =>
      buildStudioSnapshot(session, OPTIONS, walked.ports),
    );

    expect(withoutObservedMoments(second)).toEqual(withoutObservedMoments(first));
  });
});

// --------------------------------------- one question, asked of one Case --

describe('C04: the served act asks about one Case', () => {
  /**
   * The matrix's third row. The served endpoint asks whether the record
   * proposes this act; until 2026-07-30 the only implementation of that
   * question built the **whole** document — every Signal inspected, every Case
   * inspected, every Run explained, every Procedure definition loaded — and
   * then performed one `find`.
   */
  it('answers the served act’s one question without reading a Run', async () => {
    const walked = await walkedOpenProject();
    const watched = watchPorts(walked.ports);

    const answer = await readStudioCaseAct(watched.ports, walked.caseId);

    expect(answer).toEqual({ outcome: 'no-act' });
    expect([...watched.called].sort()).toEqual(['digest.sha256', 'ledger.replay', 'profiles.read']);
  });

  it('names the one act the record proposes, and says so in the same words the page does', async () => {
    const project = await proposedCaseProject();
    const watched = watchPorts(project.ports);

    const answer = await readStudioCaseAct(watched.ports, project.caseId);

    expect(answer).toEqual({ outcome: 'proposes', act: 'case-acceptance' });
    expect([...watched.called].sort()).toEqual(['digest.sha256', 'ledger.replay', 'profiles.read']);

    // The page's own line for that Case names the same act, from the same
    // derivation: one function decides it, so a surface cannot offer an act the
    // endpoint refuses.
    const snapshot = await readStudioSnapshot(project.ports, OPTIONS);
    expect(snapshot.cases[0]?.next_command?.act).toBe('case-acceptance');
  });

  it('answers unknown-case for a Case the record does not carry', async () => {
    const project = await proposedCaseProject();

    expect(await readStudioCaseAct(project.ports, 'case-000000000000')).toEqual({
      outcome: 'unknown-case',
    });
  });
});

// ------------------------------------- reads that append nothing, proven --

describe('C04: a snapshot read appends no event and writes no file', () => {
  /**
   * The matrix's fourth row, at the granularity that makes it a proof. The
   * assertion this strengthens recorded which **ports** were touched, and both
   * `profiles` and `ledger` are on its allowed list — so it would have passed
   * over a body that wrote through either.
   */
  it('touches only read methods, on only the ports the queries need', async () => {
    const walked = await walkedOpenProject();
    const watched = watchPorts(walked.ports);

    await readStudioSnapshot(watched.ports, OPTIONS);

    expect(portSurfaceViolations(watched.called)).toEqual([]);
    expect(watched.called.has('ledger.append')).toBe(false);
    expect(watched.called.has('profiles.write')).toBe(false);
    expect(watched.called.has('evidence.put')).toBe(false);
  });

  /**
   * **The one lock method a document build may reach** (ADR-0062 D-6).
   *
   * A run-lock reading is not a write, so `PORT_WRITES` is the wrong instrument
   * for it; what makes it safe is that exactly **one** of the port's three
   * methods is declared readable. `acquire` takes the lock and `reclaimIfStale`
   * removes a dead one — both are things a page must never do — and the
   * negative control below keeps them reported.
   */
  it('declares the one lock method a read path may reach, and neither of the two that act', () => {
    expect(portSurfaceViolations(new Set(['runLock.inspect']))).toEqual([]);
    expect(portSurfaceViolations(new Set(['runLock.acquire', 'runLock.reclaimIfStale']))).toEqual([
      'a snapshot read reached runLock.acquire, which no read path declares',
      'a snapshot read reached runLock.reclaimIfStale, which no read path declares',
    ]);
  });

  it('reports a write through an allowed port as a violation, so the proof can fail', async () => {
    const walked = await walkedOpenProject();
    const watched = watchPorts(walked.ports);
    const profile = await walked.ports.profiles.read();
    if (!profile) throw new Error('expected an accepted profile');

    // A snapshot build that writes through a port the surface is allowed to
    // read — the lockless repair, exactly as it existed until `C03` moved it.
    await withReadSession(watched.ports, async (session) => {
      await session.ports.profiles.write(profile);
      return buildStudioSnapshot(session, OPTIONS, watched.ports);
    });

    expect(portSurfaceViolations(watched.called)).toEqual([
      'a snapshot read wrote through profiles.write',
    ]);
    // …and the observation the old proof made — which ports were touched — is
    // identical either way, which is why it had to become finer. `artifacts`
    // and `scanner` joined the read surface in increment 32 (ADR-0055 D-D), and
    // `runLock` in increment 39 — at exactly one method, which is a distinction
    // this coarser list cannot make and the finer one above does (ADR-0062 D-6).
    const ports = new Set([...watched.called].map((call) => call.split('.')[0]));
    expect([...ports].sort()).toEqual(
      [
        'artifacts',
        'clock',
        'definitions',
        'diagnostics',
        'digest',
        'evidence',
        'ledger',
        'profiles',
        'runLock',
        'scanner',
      ].sort(),
    );
  });

  it('leaves the ledger byte-identical', async () => {
    const walked = await walkedOpenProject();
    const before = await walked.ports.ledger.read();

    await readStudioSnapshot(walked.ports, OPTIONS);

    expect(JSON.stringify(await walked.ports.ledger.read())).toBe(JSON.stringify(before));
  });
});
