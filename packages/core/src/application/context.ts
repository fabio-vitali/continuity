import type { Decision, PendingEvent, ReasonCode } from '@continuity/contracts/runtime';

import type { EngineContext } from '../engine.js';
import { interruptRun } from '../engine.js';
import { UsageError } from '../errors.js';
import type { RecordWritePorts } from '../capabilities.js';
import type { LedgerPort, SpanHandle } from '../ports.js';
import type { ProjectionState } from '../projection.js';
import { project } from '../projection.js';

import { candidateRetention } from './candidates.js';
import { isInterruptedMaterialization } from './read-session.js';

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

/**
 * Decision reason codes a human may cite. Anything else is a usage error.
 *
 * The four are literals rather than a widened `ReasonCode[]` so that anything
 * keyed by them is exhaustive at compile time — the Studio payload carries a
 * meaning per code, and a missing one was an empty string on a control until
 * `C04` (ADR-0043 D-E).
 */
export const DECISION_REASON_CODES = [
  'reviewed-and-accepted',
  'matches-observed-facts',
  'outcome-agreed',
  'scope-confirmed',
] as const satisfies readonly ReasonCode[];

export type DecisionReasonCode = (typeof DECISION_REASON_CODES)[number];

export function assertDecisionReasonCode(code: string): ReasonCode {
  if ((DECISION_REASON_CODES as readonly string[]).includes(code)) return code as ReasonCode;
  throw new UsageError(
    `Unknown Decision reason code "${code}". Allowed: ${DECISION_REASON_CODES.join(', ')}.`,
    'other',
    { reasonCode: code },
  );
}

/**
 * The eight fields every Decision this product records carries identically
 * (ADR-0051 D-C).
 *
 * There are four Decision constructions — a Procedure acceptance, a Brief
 * acceptance, a Case acceptance and a Profile acceptance — and until `C12` each
 * spelled out `status: 'approved'`, `basis: human-review@1.0.0`, the actor
 * twice and the timestamp twice. What differs is what each Decision **decides**:
 * its kind, its target, its scope and its summary, all of which stay at the call
 * site where a reader can see them.
 *
 * The basis is `human-review` because there is no other: invariant 4's floor is
 * that a human records every Decision, and a second basis would be the first
 * place that stopped being true.
 */
export function humanReviewDecision(input: {
  readonly decisionId: string;
  readonly at: string;
  readonly actor: string;
  readonly reasonCode: ReasonCode;
  readonly kind: Decision['kind'];
  readonly target: Decision['target'];
  readonly scope: readonly string[];
  readonly summary: string;
}): Decision {
  return {
    decisionId: input.decisionId,
    kind: input.kind,
    status: 'approved',
    target: input.target,
    basis: { id: 'human-review', version: '1.0.0' },
    scope: [...input.scope],
    requestedBy: input.actor,
    requestedAt: input.at,
    actor: input.actor,
    decidedAt: input.at,
    summary: input.summary,
    reasonCode: input.reasonCode,
  };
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
  ports: Pick<RecordWritePorts, 'ledger' | 'runLock'>,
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

/**
 * Finish a `profile.json` an acceptance authorized and a crash interrupted —
 * **the one repair path, and it holds the writer lock** (ADR-0042 D-C).
 *
 * Until 2026-07-30 this happened wherever the Profile was first resolved,
 * including on `continuity list cases`, without the lock (ADR-0026 D-C, F3).
 * Nothing about the write itself has changed: the bytes are the ones an
 * acceptance event already pinned, nothing is appended, and nothing can be
 * invented, superseded or re-accepted here. What changed is that a read no
 * longer does it, so every write to `.continuity/` now happens under the lock.
 *
 * **It runs in the prologue of every write session**, before the body, and that
 * position is load-bearing: `acceptProfileProposal` re-reads the file inside
 * its own session and refuses drift against the accepted digest, which an
 * interrupted materialization would otherwise trip. Before this session, the
 * only reason `continuity init --accept` survived an interrupted acceptance was
 * that some earlier read had quietly repaired the file first.
 */
async function completeInterruptedMaterialization(
  ports: Pick<RecordWritePorts, 'digest' | 'ledger' | 'profiles' | 'warn'>,
  state: ProjectionState,
): Promise<void> {
  const accepted = state.profile;
  if (!accepted?.profile) return;
  const onDisk = await ports.profiles.read();
  if (!onDisk) return;
  if (!isInterruptedMaterialization(ports, state, onDisk)) return;
  await ports.profiles.write(accepted.profile);
  ports.warn?.(
    `The Project Profile accepted on ${accepted.acceptedAt} had not finished reaching disk: ` +
      'the previously accepted revision was still there. The accepted bytes have been written ' +
      'from the acceptance record, and nothing was re-accepted.',
  );
}

/**
 * How long an artifact nothing needs is left alone before it is unlinked
 * (ADR-0039 D-F, ADR-0046 D-H).
 *
 * **It is load-bearing rather than kind, and the reason is the record.** An
 * accepted event is immutable and names its artifact by digest forever. Without a
 * grace, an artifact would be unlinked in the very write session that completes
 * its Case — so a Run that succeeded would end with the ledger naming a file that
 * had already gone, and "the record points at nothing" would be the ordinary case
 * rather than the exceptional one. D-F's atomicity clause exists to make that
 * state impossible; a grace is what keeps it that way once collection exists.
 *
 * D-F's own stated reason — a crash stays diagnosable — is true as well, and so
 * is the third: it is what makes it safe for a collector to run on the write path
 * at all.
 */
const RETENTION_GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * How many artifacts one write session may unlink. Cleanup never becomes a job:
 * a backlog drains over successive commands instead of in one burst.
 */
const COLLECTION_LIMIT = 8;

/**
 * Remove candidate artifacts nothing on the record needs (ADR-0046 D-H).
 *
 * **It runs on the write path and never on a read path.** `C03` and `C04` proved
 * "a read appends no event and writes no file" at read/write granularity, and a
 * collector reachable from a query would break a proof this program already
 * holds.
 *
 * **And it runs after the lock is released, not in the prologue.** ADR-0039 D-F
 * said "at the start of a write session"; running it at the end is better on two
 * counts and worse on none. `C05` banked a proof that the **whole** workspace
 * port is unreachable while the writer lock is held, and a collector in the
 * prologue would have widened that to "unreachable except one method" — an
 * opening this program exists to close rather than make. And the session's
 * *final* state already contains whatever it just appended, so an artifact the
 * session claimed is claimed before the collector ever looks at it: the orphan
 * grace becomes a backstop for a genuine crash rather than something normal
 * operation leans on. Nothing is lost, because the collector needs no lock — it
 * unlinks, `force`, which is idempotent between processes, and one Run at a time
 * is the run lock's job.
 *
 * **It can never fail a transition.** Cleanup is not product truth: a directory
 * that cannot be listed, or a file that cannot be unlinked, leaves the artifact
 * where it is and the command carries on. A collector that could fail a write
 * would have authority over a transition, which is precisely what the artifact
 * does not have.
 */
async function collectCandidateArtifacts(
  ports: Pick<RecordWritePorts, 'workspace'>,
  state: ProjectionState,
  at: string,
): Promise<void> {
  try {
    await ports.workspace.collectCandidates({
      retain: candidateRetention(state),
      cutoff: new Date(Date.parse(at) - RETENTION_GRACE_MS).toISOString(),
      limit: COLLECTION_LIMIT,
    });
  } catch {
    // Deliberately silent. See above: nothing a Run does depends on it, and a
    // warning on every write session of a project whose directory is unwritable
    // would be noise about something no reader can act on mid-command.
  }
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
  ports: RecordWritePorts,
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
  /** What this session ends holding, for the one piece of work that happens after the lock. */
  const closing: { state: ProjectionState | null; at: string | null } = { state: null, at: null };
  try {
    const replayed = project(await ports.ledger.read());
    const context = engineContext(envelope, span, ports.clock.now());
    const recovered = await recordInterruptedRuns(ports, replayed, context);
    // Two recoveries, both owed by the lock rather than by the command: a Run
    // an earlier process abandoned, and a materialization an earlier process
    // did not finish. Neither appends anything the command asked for, and the
    // second appends nothing at all.
    await completeInterruptedMaterialization(ports, recovered.state);

    let state = recovered.state;
    closing.state = state;
    closing.at = context.at;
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
        closing.state = state;
      },
    };
    return await body(session);
  } finally {
    span.end();
    await handle.release();
    // The one piece of maintenance that happens **after** the lock, and it
    // appends nothing, decides nothing, and cannot fail this session.
    if (closing.state !== null && closing.at !== null) {
      await collectCandidateArtifacts(ports, closing.state, closing.at);
    }
  }
}

/**
 * Replay portable truth, once, with no lock and no writes.
 *
 * **This is not how a query reads any more** — a query answers from a
 * {@link ReadSession}, which replays once for the whole command (ADR-0042).
 * What is left here are the reads a *write* command takes deliberately at a
 * moment of its own choosing: the publish gate re-deriving the grant at the
 * instant of acting, the poll's picture of the record before it begins, and
 * `run start`'s lockless preflight. Each is documented at its call site, and
 * none of them may be folded into a session — a session's whole value is that
 * it does not move, and these have to.
 */
export async function readState(ports: { readonly ledger: LedgerPort }): Promise<ProjectionState> {
  return project(await ports.ledger.read());
}
