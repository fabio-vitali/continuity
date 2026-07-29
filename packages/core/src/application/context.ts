import type {
  PendingEvent,
  ProjectMode,
  ProjectProfile,
  ReasonCode,
} from '@continuity/contracts/runtime';
import { canonicalJson, toRecord } from '@continuity/contracts/runtime';

import type { EngineContext } from '../engine.js';
import { interruptRun } from '../engine.js';
import { UsageError } from '../errors.js';
import { assertModeSupported } from '../policy.js';
import type { ApplicationPorts, SpanHandle } from '../ports.js';
import type { ProjectionState } from '../projection.js';
import { project } from '../projection.js';

/**
 * Every ingress — CLI today, HTTP or MCP later — normalizes into these
 * commands. The envelope carries who asked, why, and an idempotency key that
 * seeds identifier generation, so a retried command mints the same identifiers
 * and lands on the engine's existing-state guards instead of duplicating work.
 */
export interface CommandEnvelope {
  readonly actor: string;
  readonly correlationId: string;
  readonly causationId: string;
  readonly idempotencyKey: string;
}

/** Decision reason codes a human may cite. Anything else is a usage error. */
export const DECISION_REASON_CODES: readonly ReasonCode[] = [
  'reviewed-and-accepted',
  'matches-observed-facts',
  'outcome-agreed',
  'scope-confirmed',
];

export function assertDecisionReasonCode(code: string): ReasonCode {
  if ((DECISION_REASON_CODES as readonly string[]).includes(code)) return code as ReasonCode;
  throw new UsageError(
    `Unknown Decision reason code "${code}". Allowed: ${DECISION_REASON_CODES.join(', ')}.`,
    'other',
    { reasonCode: code },
  );
}

export function engineContext(
  envelope: CommandEnvelope,
  span: SpanHandle,
  at: string,
): EngineContext {
  return {
    actor: envelope.actor,
    correlationId: envelope.correlationId,
    causationId: envelope.causationId,
    traceId: span.traceId,
    at,
  };
}

/** The canonical digest of a profile's bytes — the same recipe acceptance pins. */
export function profileDigest(ports: ApplicationPorts, profile: ProjectProfile): string {
  return ports.digest.sha256(canonicalJson(toRecord(profile)));
}

/** The refusal a drifted profile earns: the same shape accepted Procedures have had since increment 5. */
export function profileDriftError(acceptedAt: string): UsageError {
  return new UsageError(
    `The Project Profile has changed since it was accepted on ${acceptedAt}, so it does not ` +
      'load. What was reviewed is what runs. Restore the accepted bytes, or review the change ' +
      'as a rescan: run `continuity init` to see the diff, then `continuity init --accept ' +
      '--reason <code>` to accept a new profile version.',
    'other',
  );
}

/**
 * Read the reviewed binding, refusing a mode this version cannot honour and a
 * profile whose bytes no longer match the latest `profile.accepted` event's
 * digest. Invariant 8, enforced rather than described: after this, the only
 * way to change reviewed configuration is a reviewed rescan — a hand-edited,
 * schema-valid profile stops loading.
 *
 * **One write happens outside every write session, deliberately** (ADR-0026
 * D-C, F3). This function is called from read-only queries as well as from
 * commands, and it is not itself wrapped in `withWriteSession`, so the
 * interrupted-acceptance completion below can write `profile.json` **without
 * holding the writer lock**. That is documented rather than fixed, and the
 * reasons are worth stating because "refuse on read paths" is the obvious
 * wrong answer:
 *
 * - the bytes written are not a decision. They are the exact bytes an
 *   acceptance event already pinned; the completion writes what a human
 *   already accepted and appends nothing to the ledger. It cannot invent,
 *   supersede, or re-accept configuration, so no product truth can be
 *   written without the lock;
 * - refusing on read paths would reintroduce exactly the accusation C6
 *   removed — the product telling a user their profile drifted, about the
 *   product's own half-finished write, on a command as innocent as
 *   `continuity list cases`;
 * - the concurrent-writer race it leaves is two processes writing the same
 *   bytes to the same path, which is the one race whose outcome does not
 *   depend on who wins.
 *
 * It is a real hole all the same: a lockless write is a lockless write, and
 * the honest place for it to close is the supervisor (deferral entry 2), where
 * a write path that does not hold the lock is a design question rather than a
 * footnote. `application.test.ts` pins the behaviour — the completion happens
 * on a read-only query, and nothing is appended.
 */
export async function requireAcceptedProfile(ports: ApplicationPorts) {
  const profile = await ports.profiles.read();
  if (!profile) {
    throw new UsageError(
      'This project has no reviewed Project Profile. Run `continuity init` to review one, then ' +
        '`continuity init --accept --reason <code>` to accept it.',
      'other',
    );
  }
  assertModeSupported(profile.mode as ProjectMode);

  const state = project(await ports.ledger.read());
  const accepted = state.profile;
  if (!accepted) {
    throw new UsageError(
      'A Project Profile exists on disk, but the ledger records no acceptance behind it. ' +
        'Reviewed configuration takes its authority from the recorded Decision, so this file ' +
        'is not honoured. Remove it and onboard again with `continuity init`.',
      'other',
    );
  }
  const onDisk = profileDigest(ports, profile);
  if (onDisk === accepted.digest) return profile;

  // The acceptance event is persisted before the file it authorises, so a
  // crash in that window leaves the *previous* accepted revision on disk
  // beside a newer accepted digest. That is not drift: it is a projection this
  // product interrupted, and the record that authorized the write says exactly
  // what to write (ADR-0024 D-F). Finishing it changes no configuration —
  // the human already accepted these bytes.
  const interrupted =
    state.acceptedProfileDigests.has(onDisk) &&
    accepted.profile !== undefined &&
    profileDigest(ports, accepted.profile) === accepted.digest;
  if (interrupted && accepted.profile) {
    await ports.profiles.write(accepted.profile);
    ports.warn?.(
      `The Project Profile accepted on ${accepted.acceptedAt} had not finished reaching disk: ` +
        'the previously accepted revision was still there. The accepted bytes have been written ' +
        'from the acceptance record, and nothing was re-accepted.',
    );
    return accepted.profile;
  }

  // Bytes matching no accepted revision are a human edit, and the human
  // decides. This refusal is unchanged.
  throw profileDriftError(accepted.acceptedAt);
}

/**
 * A Run is recorded as interrupted when its execution is `pending` **and no live
 * run lock exists** (ADR-0030 D-C). Recording it is the honest alternative to
 * leaving a Case wedged.
 *
 * From increment 26 it is also what makes a **continuation** possible, and the
 * ordering matters: this sweep runs **before** a write session's body, so by the
 * time `run start --resume` judges whether the Run it names may be continued, a
 * dead Run is already `interrupted` and a live one has refused the run lock at
 * exit 3 by name (ADR-0034 D-G, D-J).
 *
 * That second clause is the whole of C3's correctness, and it is one clause
 * moving from implicit to explicit. Until increment 22 the rule read "pending"
 * alone, justified by "a Run left pending while no process holds the lock
 * belonged to a process that is gone" — an inference that was sound only because
 * the writer lock spanned the entire Run. Once the lock is released between
 * transitions that inference becomes false, and a second invocation would record
 * a Run that is genuinely executing as interrupted. The run lock is the evidence
 * that replaces it: its holder is alive by construction, so a Run's own write
 * sessions cannot sweep it and no other process can either.
 *
 * Three properties follow, and the third is a deliberate false negative stated
 * rather than discovered:
 *
 * - a **live** Run is never recorded as interrupted, by any process, including
 *   itself;
 * - a **crashed** Run is recorded as interrupted by the next command that opens
 *   a write session, and its stale run lock is reclaimed with the same warning a
 *   stale writer lock earns;
 * - while a Run executes, a *previously* crashed Run is **not** swept, because
 *   the predicate asks "is any Run live", not "is this Run live". It is swept by
 *   the next command that runs with no Run executing. That is a **late sweep,
 *   never a corruption**, and it is the correct direction to be wrong in.
 *   `run start` sweeps before it takes its own run lock, so a crash followed by
 *   a restart heals immediately.
 *
 * **No third state.** `unknown` and `inconclusive` stay on §8's deletion list:
 * "is a process holding this project's run lock alive" has two answers on one
 * machine, and the residual — pid reuse after a crash — leaves a Run honestly
 * `pending` until it is swept rather than in an unknown state.
 */
async function recordInterruptedRuns(
  ports: ApplicationPorts,
  state: ProjectionState,
  context: EngineContext,
): Promise<{ state: ProjectionState; interrupted: readonly string[] }> {
  const stale = [...state.runs.values()].filter((run) => run.execution === 'pending');
  if (stale.length === 0) return { state, interrupted: [] };

  const holder = await ports.runLock.inspect();
  if (holder?.alive) return { state, interrupted: [] };
  // Nothing is executing, so whoever left the run lock behind is gone and the
  // file goes with them. Every caller of this holds the writer lock, and so does
  // every acquisition of the run lock, so the two never race.
  if (holder) await ports.runLock.reclaimIfStale();

  let current = state;
  for (const run of stale) {
    const events = interruptRun(current, context, { runId: run.record.runId });
    const appended = await ports.ledger.append(events);
    current = project([...current.events, ...appended]);
  }
  return { state: current, interrupted: stale.map((run) => run.record.runId) };
}

export interface MutatingSession {
  readonly state: ProjectionState;
  readonly context: EngineContext;
  readonly span: SpanHandle;
  readonly interruptedRuns: readonly string[];
  /** Append an accepted transition and advance the in-memory projection. */
  apply(events: readonly PendingEvent[]): Promise<void>;
}

/**
 * Run **one transition** under the single-writer lock: replay portable truth,
 * record any Run an earlier process abandoned, then hand the caller a session
 * whose appends keep the projection in step.
 *
 * Since C3 (ADR-0030 D-B) a session is short by construction. `run start` no
 * longer wraps a whole Run in one of these: each transition opens its own, and
 * no step executes while the lock is held. Two rules follow for every caller:
 *
 * - **compute the transition inside the session**, from the state this session
 *   replayed. The world can move between a Run's transitions, and a transition
 *   computed from a stale projection would be a transition nobody authorized;
 * - **facts about anything but the caller's own Run must be read fresh here**.
 *   The publish grant is the concrete one: a human may record a superseding
 *   acceptance while a Run executes, and a withdrawn grant must not publish.
 */
export async function withWriteSession<T>(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  operation: string,
  spanOptions: { parentTraceparent?: string } | undefined,
  body: (session: MutatingSession) => Promise<T>,
): Promise<T> {
  const handle = await ports.lock.acquire(operation);
  const span = ports.telemetry.startSpan(operation, {
    ...(spanOptions?.parentTraceparent === undefined
      ? {}
      : { parentTraceparent: spanOptions.parentTraceparent }),
    attributes: { 'continuity.correlation.id': envelope.correlationId },
  });
  try {
    const replayed = project(await ports.ledger.read());
    const context = engineContext(envelope, span, ports.clock.now());
    const recovered = await recordInterruptedRuns(ports, replayed, context);

    let state = recovered.state;
    const session: MutatingSession = {
      get state() {
        return state;
      },
      context,
      span,
      interruptedRuns: recovered.interrupted,
      async apply(events) {
        if (events.length === 0) return;
        const appended = await ports.ledger.append(events);
        state = project([...state.events, ...appended]);
      },
    };
    return await body(session);
  } finally {
    span.end();
    await handle.release();
  }
}

/** Replay portable truth for a read-only query. No lock, no writes. */
export async function readState(ports: ApplicationPorts): Promise<ProjectionState> {
  return project(await ports.ledger.read());
}
