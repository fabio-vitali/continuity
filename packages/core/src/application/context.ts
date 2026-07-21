import type { PendingEvent, ProjectMode, ReasonCode } from '@continuity/contracts/runtime';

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

/** Read the reviewed binding, refusing a mode this version cannot honour. */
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
  return profile;
}

/**
 * A Run left `running` while no process holds the lock belonged to a process
 * that is gone. Recording it is the honest alternative to leaving a Case
 * wedged; resuming it is deferred.
 */
async function recordInterruptedRuns(
  ports: ApplicationPorts,
  state: ProjectionState,
  context: EngineContext,
): Promise<{ state: ProjectionState; interrupted: readonly string[] }> {
  const stale = [...state.runs.values()].filter((run) => run.status === 'running');
  if (stale.length === 0) return { state, interrupted: [] };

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
 * Run a mutating command under the single-writer lock: replay portable truth,
 * record any Run the previous process abandoned, then hand the caller a
 * session whose appends keep the projection in step.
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
