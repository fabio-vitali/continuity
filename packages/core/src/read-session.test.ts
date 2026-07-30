import type { DomainEvent, PendingEvent, ProjectProfile } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { readState } from './application/context.js';
import { profileDigest, withReadSession } from './application/read-session.js';
import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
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
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import { buildStudioSnapshot } from './application/studio.js';
import type { ApplicationPorts, LedgerPort, LedgerReplay } from './ports.js';
import {
  createTestPorts,
  RecordingLock,
  SIGNAL_ENVELOPE,
  TEST_ENVELOPE,
  type InMemoryProfileStore,
  type TestPortsOverrides,
} from './test-doubles.js';

/**
 * `C03`'s proofs (ADR-0042), and the deterministic fault matrix the
 * consolidation program wrote for this session before it started
 * (`consolidation-program.md` §6).
 *
 * **Two rules every proof here inherits from that section.** A fault is injected
 * by a **deterministic seam** — a test double or an injected callback, never a
 * sleep or a timing window. And "nothing was appended" is always stated as
 * *nothing beyond the sweep it was owed*, because `withWriteSession` sweeps
 * abandoned Runs before its body runs. No Run is left pending in these fixtures,
 * so the sweep is owed nothing and the ledger deltas below are exact.
 */

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';

const SNAPSHOT_OPTIONS = {
  capturePolicy: 'standard',
  projectRoot: '/tmp/project',
  continuityVersion: '0.0.0',
} as const;

/**
 * A ledger that counts replays, and can commit a write **between** two of them.
 *
 * The counter is the instrument the matrix's "exactly one projection" rows are
 * decided by: every projection the application layer builds on a read path is
 * built from a ledger read, so counting reads counts replays. The callback is
 * the interleaving seam — it fires after the numbered read, synchronously, with
 * no clock involved.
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

  /** Count this replay, then run the seam — with the seam's own replays uncounted. */
  async #counted(): Promise<void> {
    if (this.#suspended) return;
    this.reads += 1;
    if (!this.afterRead) return;
    // The interleaved command reads this same ledger. Suspending keeps its
    // reads out of the count and stops the seam from re-entering itself.
    this.#suspended = true;
    try {
      await this.afterRead(this.reads);
    } finally {
      this.#suspended = false;
    }
  }
}

async function acceptedProject(overrides: TestPortsOverrides = {}): Promise<ApplicationPorts> {
  const ports = createTestPorts(overrides);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal: await proposeProfile(ports),
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

/** A Signal, a Case, its acceptance and a Run: something for every query to answer about. */
async function walkedProject(overrides: TestPortsOverrides = {}) {
  const ports = await acceptedProject(overrides);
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
  const run = await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  });
  return {
    ports,
    signalId: submitted.signal.signalId,
    caseId: opened.case.caseId,
    runId: run.run.runId,
  };
}

/**
 * Leave the project in the one state a crash can produce: the ledger records an
 * acceptance whose bytes never finished reaching disk, and the **previously**
 * accepted revision is still there (ADR-0024 D-F).
 */
async function interruptedMaterialization(ports: ApplicationPorts): Promise<{
  onDisk: ProjectProfile;
  accepted: ProjectProfile;
}> {
  const store = ports.profiles as InMemoryProfileStore;
  const onDisk = store.profile;
  if (!onDisk) throw new Error('expected an accepted profile');
  const proposal = await proposeProfile(ports);
  const accepted = await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal: {
      ...proposal,
      commands: {
        test: { ...proposal.commands.test, argv: ['npm', 'run', '--silent', 'test:hermetic'] },
      },
    },
    reasonCode: 'reviewed-and-accepted',
    testScript: 'test:hermetic',
  });
  store.profile = onDisk;
  return { onDisk, accepted: accepted.profile };
}

/** Every read-only query, run against one project, so "each" is a list and not a sample. */
async function everyReadOnlyQuery(
  ports: ApplicationPorts,
  ids: { signalId: string; caseId: string; runId: string },
): Promise<void> {
  await withReadSession(ports, listSignals);
  await withReadSession(ports, listCases);
  await withReadSession(ports, listRuns);
  await withReadSession(ports, listAcceptedBriefs);
  await withReadSession(ports, (session) => inspectSignal(session, ids.signalId));
  await withReadSession(ports, (session) => inspectCase(session, ids.caseId));
  await withReadSession(ports, (session) =>
    explainRun(session, ids.runId, {
      capturePolicy: SNAPSHOT_OPTIONS.capturePolicy,
      projectRoot: SNAPSHOT_OPTIONS.projectRoot,
    }),
  );
  await withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS));
}

// ------------------------------------------------- a read writes nothing --

describe('C03: a read-only query writes no file and appends no event', () => {
  it('does not repair an interrupted materialization — the record already says what governs', async () => {
    const lock = new RecordingLock();
    const walked = await walkedProject({ lock });
    const { onDisk } = await interruptedMaterialization(walked.ports);
    const store = walked.ports.profiles as InMemoryProfileStore;
    const eventsBefore = (await walked.ports.ledger.read()).length;
    const operationsBefore = [...lock.operations];

    await everyReadOnlyQuery(walked.ports, walked);

    // The file is exactly the bytes the read found. A read observes that the
    // materialization is behind the record; it does not finish it.
    expect(store.profile).toEqual(onDisk);
    // No lock was taken, because nothing needed one.
    expect(lock.operations).toEqual(operationsBefore);
    // And no event: a read appends nothing, which was true before and stays true.
    expect((await walked.ports.ledger.read()).length).toBe(eventsBefore);
  });

  it('answers from the accepted bytes while the file is behind — the ledger is the authority', async () => {
    const walked = await walkedProject();
    const { accepted } = await interruptedMaterialization(walked.ports);

    const snapshot = await withReadSession(walked.ports, (session) =>
      buildStudioSnapshot(session, SNAPSHOT_OPTIONS),
    );

    expect(snapshot.project.profile_id).toBe(accepted.profileId);
    expect(snapshot.project.profile_digest).toBe(profileDigest(walked.ports, accepted));
  });

  it('refuses a missing materialization deterministically, and writes nothing', async () => {
    const walked = await walkedProject();
    const store = walked.ports.profiles as InMemoryProfileStore;
    const eventsBefore = (await walked.ports.ledger.read()).length;
    store.profile = null;

    await expect(withReadSession(walked.ports, listCases)).rejects.toThrow(
      /no reviewed Project Profile/,
    );

    expect(store.profile).toBeNull();
    expect((await walked.ports.ledger.read()).length).toBe(eventsBefore);
  });

  it('refuses a drifted materialization by name, and writes nothing', async () => {
    const walked = await walkedProject();
    const store = walked.ports.profiles as InMemoryProfileStore;
    const accepted = store.profile;
    if (!accepted) throw new Error('expected an accepted profile');
    const edited = {
      ...accepted,
      commands: {
        test: { ...accepted.commands.test, timeoutMs: accepted.commands.test.timeoutMs + 1 },
      },
    };
    store.profile = edited;
    const eventsBefore = (await walked.ports.ledger.read()).length;

    await expect(withReadSession(walked.ports, listCases)).rejects.toThrow(
      /has changed since it was accepted/,
    );

    expect(store.profile).toEqual(edited);
    expect((await walked.ports.ledger.read()).length).toBe(eventsBefore);
  });
});

// ------------------------------------------------ one command, one replay --

describe('C03: one command constructs exactly one projection', () => {
  it('replays once for one query', async () => {
    const walked = await walkedProject();
    const counted = new InstrumentedLedger(walked.ports.ledger);
    const ports: ApplicationPorts = { ...walked.ports, ledger: counted };

    await withReadSession(ports, listCases);

    expect(counted.reads).toBe(1);
  });

  it('replays once for a command that asks four questions', async () => {
    const walked = await walkedProject();
    const counted = new InstrumentedLedger(walked.ports.ledger);
    const ports: ApplicationPorts = { ...walked.ports, ledger: counted };

    // The shape of the Studio command: one command asking four questions.
    await withReadSession(ports, async (session) => {
      await listSignals(session);
      await listCases(session);
      await listRuns(session);
      await listAcceptedBriefs(session);
    });

    expect(counted.reads).toBe(1);
  });

  it('replays once for a whole Studio snapshot', async () => {
    const walked = await walkedProject();
    const counted = new InstrumentedLedger(walked.ports.ledger);
    const ports: ApplicationPorts = { ...walked.ports, ledger: counted };

    await withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS));

    expect(counted.reads).toBe(1);
  });
});

// --------------------------------------------- one command, one moment --

describe('C03: a command answers from one moment', () => {
  it('does not mix a Profile it validated with a Profile it did not', async () => {
    const walked = await walkedProject();
    const store = walked.ports.profiles as InMemoryProfileStore;
    const before = store.profile;
    if (!before) throw new Error('expected an accepted profile');

    // The seam: a superseding acceptance commits after the command's first
    // replay. It is a real acceptance through the real command, under the
    // writer lock, and it lands a new reviewed output bound.
    const superseding = async (count: number) => {
      if (count !== 1) return;
      const proposal = await proposeProfile(walked.ports);
      await acceptProfileProposal(walked.ports, TEST_ENVELOPE, {
        proposal: {
          ...proposal,
          commands: {
            test: { ...proposal.commands.test, maxOutputBytes: 4096 },
          },
        },
        reasonCode: 'reviewed-and-accepted',
      });
    };
    const ports: ApplicationPorts = {
      ...walked.ports,
      ledger: new InstrumentedLedger(walked.ports.ledger, superseding),
    };

    const explanation = await withReadSession(ports, (session) =>
      explainRun(session, walked.runId, {
        capturePolicy: SNAPSHOT_OPTIONS.capturePolicy,
        projectRoot: SNAPSHOT_OPTIONS.projectRoot,
      }),
    );

    // The bound reported is the bound of the Profile this command resolved —
    // never one that arrived while it was answering.
    const diagnostics = explanation['diagnostics'] as Record<string, unknown>;
    expect(diagnostics['payload_limit_bytes']).toBe(before.commands.test.maxOutputBytes);
    expect(diagnostics['payload_limit_bytes']).not.toBe(4096);
  });

  it('sees a Profile accepted before it, and only what was accepted before it', async () => {
    const walked = await walkedProject();
    const first = await readState(walked.ports);

    const proposal = await proposeProfile(walked.ports);
    const accepted = await acceptProfileProposal(walked.ports, TEST_ENVELOPE, {
      proposal: {
        ...proposal,
        commands: { test: { ...proposal.commands.test, maxOutputBytes: 8192 } },
      },
      reasonCode: 'reviewed-and-accepted',
    });

    const second = await withReadSession(walked.ports, (session) =>
      buildStudioSnapshot(session, SNAPSHOT_OPTIONS),
    );

    expect(first.profile?.profileId).not.toBe(accepted.profile.profileId);
    expect(second.project.profile_id).toBe(accepted.profile.profileId);
  });
});
