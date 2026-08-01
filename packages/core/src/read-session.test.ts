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
import { UsageError } from './errors.js';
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
 *
 * **The matrix's six rows, and where each is satisfied.** No row was removed;
 * three tests were added beyond them.
 *
 * | §6 row                       | Here                                                         |
 * | ---------------------------- | ------------------------------------------------------------ |
 * | missing materialization      | "refuses a missing materialization deterministically"         |
 * | drifted materialization      | "refuses a drifted materialization by name"                   |
 * | interrupted materialization  | "leaves an interrupted materialization to the next locked command" |
 * | one command, many queries    | "replays once for a command that asks four questions"         |
 * | between two commands         | "gives command B the new Profile while command A is unchanged" |
 * | inside one command           | "answers from the projection it constructed"                  |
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

/**
 * Every read-only query, each in its own session, so "each read-only query" is
 * a list rather than a sample. `inferenceBrief` joins them where the fixture
 * declares an inference step; these eight are the ones every project has.
 */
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
  await withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports));
}

/** Every read-only query, and the refusal each of them owes. */
async function everyReadOnlyQueryRefuses(
  ports: ApplicationPorts,
  ids: { signalId: string; caseId: string; runId: string },
  refusal: RegExp,
): Promise<void> {
  const attempts: (() => Promise<unknown>)[] = [
    () => withReadSession(ports, listSignals),
    () => withReadSession(ports, listCases),
    () => withReadSession(ports, listRuns),
    () => withReadSession(ports, listAcceptedBriefs),
    () => withReadSession(ports, (session) => inspectSignal(session, ids.signalId)),
    () => withReadSession(ports, (session) => inspectCase(session, ids.caseId)),
    () =>
      withReadSession(ports, (session) =>
        explainRun(session, ids.runId, {
          capturePolicy: SNAPSHOT_OPTIONS.capturePolicy,
          projectRoot: SNAPSHOT_OPTIONS.projectRoot,
        }),
      ),
    () =>
      withReadSession(ports, (session) => buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports)),
  ];
  for (const attempt of attempts) {
    const error = await attempt().then(
      () => null,
      (thrown: unknown) => thrown,
    );
    // Judged by type and exit code, never by reading the message for a verdict.
    expect(error).toBeInstanceOf(UsageError);
    expect((error as UsageError).exitCode).toBe(2);
    expect((error as UsageError).message).toMatch(refusal);
  }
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
      buildStudioSnapshot(session, SNAPSHOT_OPTIONS, walked.ports),
    );

    expect(snapshot.project.profile_id).toBe(accepted.profileId);
    expect(snapshot.project.profile_digest).toBe(profileDigest(walked.ports, accepted));
  });

  it('refuses a missing materialization deterministically, and writes nothing', async () => {
    const walked = await walkedProject();
    const store = walked.ports.profiles as InMemoryProfileStore;
    const eventsBefore = (await walked.ports.ledger.read()).length;
    store.profile = null;

    await everyReadOnlyQueryRefuses(walked.ports, walked, /no reviewed Project Profile/);

    // The file is still absent: a read does not reconstruct it, even though the
    // record carries the bytes that would (ADR-0042, finding 1).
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

    await everyReadOnlyQueryRefuses(walked.ports, walked, /has changed since it was accepted/);

    expect(store.profile).toEqual(edited);
    expect((await walked.ports.ledger.read()).length).toBe(eventsBefore);
  });

  it('leaves an interrupted materialization to the next locked command', async () => {
    const walked = await walkedProject();
    const { onDisk, accepted } = await interruptedMaterialization(walked.ports);
    const store = walked.ports.profiles as InMemoryProfileStore;
    const eventsBefore = (await walked.ports.ledger.read()).length;

    await everyReadOnlyQuery(walked.ports, walked);
    expect(store.profile).toEqual(onDisk);
    expect((await walked.ports.ledger.read()).length).toBe(eventsBefore);

    // …and the file changes only when a command that takes the writer lock runs.
    await submitSignal(walked.ports, TEST_ENVELOPE, {
      envelope: { ...SIGNAL_ENVELOPE, id: 'SIG-1046' },
    });
    expect(store.profile?.profileId).toBe(accepted.profileId);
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

    await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, SNAPSHOT_OPTIONS, ports),
    );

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
    expect(explanation.diagnostics.payloadLimitBytes).toBe(before.commands.test.maxOutputBytes);
    expect(explanation.diagnostics.payloadLimitBytes).not.toBe(4096);
  });

  /**
   * The matrix's "between two commands" row. Command A holds its session open
   * for its whole life while a Profile is accepted; command B is opened after.
   * A answers with what it read, B answers with what is there now, and the two
   * rendered Profile identities are how it is decided.
   */
  it('gives command B the new Profile while command A is unchanged for its whole life', async () => {
    const walked = await walkedProject();

    const { firstSeenAtOpen, firstSeenAtClose, accepted } = await withReadSession(
      walked.ports,
      async (commandA) => {
        const firstSeenAtOpen = commandA.profileIdentity.profileId;

        const proposal = await proposeProfile(walked.ports);
        const accepted = await acceptProfileProposal(walked.ports, TEST_ENVELOPE, {
          proposal: {
            ...proposal,
            commands: { test: { ...proposal.commands.test, maxOutputBytes: 8192 } },
          },
          reasonCode: 'reviewed-and-accepted',
        });

        // A's session is what it was when it opened, at the end of A's life.
        const snapshot = await buildStudioSnapshot(commandA, SNAPSHOT_OPTIONS, walked.ports);
        return {
          firstSeenAtOpen,
          firstSeenAtClose: snapshot.project.profile_id,
          accepted: accepted.profile.profileId,
        };
      },
    );

    const commandB = await withReadSession(walked.ports, (session) =>
      buildStudioSnapshot(session, SNAPSHOT_OPTIONS, walked.ports),
    );

    expect(firstSeenAtClose).toBe(firstSeenAtOpen);
    expect(firstSeenAtClose).not.toBe(accepted);
    expect(commandB.project.profile_id).toBe(accepted);
  });

  /**
   * The matrix's "inside one command" row, with the write session as the seam:
   * a real command commits between session construction and query execution,
   * and the session's answer is still the projection it constructed.
   */
  it('answers from the projection it constructed, not the one that exists now', async () => {
    const walked = await walkedProject();
    const before = await readState(walked.ports);

    await withReadSession(walked.ports, async (session) => {
      await submitSignal(walked.ports, TEST_ENVELOPE, {
        envelope: {
          ...SIGNAL_ENVELOPE,
          id: 'SIG-1047',
          data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'tiny-orders:test.regressed:second' },
        },
      });

      // The record now holds a second Signal. This command does not.
      expect(await listSignals(session)).toHaveLength(before.signals.size);
      expect(session.ledger.eventCount).toBe(before.events.length);
      expect(session.ledger.lastSeq).toBe(before.lastSeq);
    });

    const after = await withReadSession(walked.ports, listSignals);
    expect(after).toHaveLength(before.signals.size + 1);
  });

  it('states both counts, and they are different facts', async () => {
    const walked = await walkedProject();

    const ledger = await withReadSession(walked.ports, async (session) => session.ledger);

    expect(ledger.eventCount).toBe((await walked.ports.ledger.read()).length);
    expect(ledger.transitionCount).toBe((await walked.ports.ledger.replay()).transitionCount);
    // One transition appends one or more events, so the ledger always holds at
    // least as many events as transitions, and this fixture holds more.
    expect(ledger.transitionCount).toBeLessThan(ledger.eventCount);
    expect(ledger.lastSeq).toBe(ledger.eventCount);
  });

  /**
   * The completion is owed only to a file that is behind. A write session over
   * an intact materialization writes nothing and says nothing — without this,
   * every write command would rewrite an untouched file and warn about it, and
   * the demo's narration is where that showed up.
   */
  it('does not rewrite an intact materialization, and does not warn about one', async () => {
    const warnings: string[] = [];
    const walked = await walkedProject();
    const store = walked.ports.profiles as InMemoryProfileStore;
    let writes = 0;
    const ports: ApplicationPorts = {
      ...walked.ports,
      warn: (message: string) => warnings.push(message),
      profiles: {
        read: () => store.read(),
        exists: () => store.exists(),
        write: async (profile) => {
          writes += 1;
          await store.write(profile);
        },
      },
    };

    await submitSignal(ports, TEST_ENVELOPE, {
      envelope: { ...SIGNAL_ENVELOPE, id: 'SIG-1048' },
    });

    expect(writes).toBe(0);
    expect(warnings).toEqual([]);
  });

  it('answers nothing after the command that opened it has finished', async () => {
    const walked = await walkedProject();
    const escaped = await withReadSession(walked.ports, async (session) => session);

    expect(() => escaped.state).toThrow(/used after the command that opened it finished/);
    expect(() => escaped.profile).toThrow(/never retained, cached, or shared/);
    expect(() => escaped.ledger).toThrow(/read session/);
  });
});
