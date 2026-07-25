import type {
  Case,
  CheckResult,
  Decision,
  DomainEventPayload,
  PendingEvent,
  ProcedureDefinition,
  ProjectMode,
  ReasonCode,
  Run,
  RunStepCompletedData,
  SignalRecord,
} from '@continuity/contracts/runtime';

import { TransitionRejectedError, UsageError } from './errors.js';
import { assertProcedureAllowed } from './policy.js';
import type { ProjectionState } from './projection.js';

/**
 * The Case Engine: the sole authority that accepts a lifecycle transition.
 *
 * Every function here is pure. It reads the projection, refuses what the
 * current state does not permit, and returns the events that must be persisted
 * before the transition may be acknowledged. Executors, the CLI, and telemetry
 * request transitions; none of them writes state around this module.
 *
 * A transition returning an empty array is an accepted no-op: a retry of a
 * command that already landed. That is how the command envelope's idempotency
 * key stays safe without a second bookkeeping record.
 */

export interface EngineContext {
  readonly actor: string;
  readonly correlationId: string;
  readonly causationId: string;
  readonly traceId: string;
  readonly at: string;
}

function pending(context: EngineContext, payload: DomainEventPayload): PendingEvent {
  return {
    ...payload,
    actor: context.actor,
    correlationId: context.correlationId,
    causationId: context.causationId,
    traceId: context.traceId,
  };
}

function requireProfile(state: ProjectionState): void {
  if (state.profile) return;
  throw new UsageError(
    'This project has no reviewed Project Profile. Run `continuity init` to review one, then ' +
      '`continuity init --accept --reason <code>` to accept it.',
    'other',
  );
}

// -------------------------------------------------------------- onboarding --

export interface AcceptProfileInput {
  readonly profileId: string;
  readonly projectName: string;
  readonly mode: ProjectMode;
  readonly profileDigest: string;
  readonly decision: Decision;
  /**
   * The profile this acceptance replaces. Required to name the currently
   * accepted profile on a rescan acceptance and to be absent on a first
   * acceptance: a first acceptance cannot masquerade as a rescan, nor the
   * reverse.
   */
  readonly supersedesProfileId?: string;
}

export function acceptProfile(
  state: ProjectionState,
  context: EngineContext,
  input: AcceptProfileInput,
): PendingEvent[] {
  if (state.decisions.has(input.decision.decisionId)) return [];
  const current = state.profile;
  const supersedes = input.supersedesProfileId;
  if (current) {
    if (supersedes === undefined) {
      throw new TransitionRejectedError(
        'A reviewed Project Profile already exists. Accepting another is a rescan acceptance, ' +
          'which supersedes the accepted profile by id — it never silently rewrites it.',
        'other',
        { profileId: current.profileId },
      );
    }
    if (supersedes !== current.profileId) {
      throw new TransitionRejectedError(
        `This acceptance supersedes ${supersedes}, but the accepted Project Profile is ` +
          `${current.profileId}. A rescan replaces exactly the profile it compared against.`,
        'other',
        { profileId: current.profileId, supersedesProfileId: supersedes },
      );
    }
  } else if (supersedes !== undefined) {
    throw new TransitionRejectedError(
      'There is no accepted Project Profile to supersede: a first acceptance carries no ' +
        'supersession.',
      'other',
      { supersedesProfileId: supersedes },
    );
  }
  return [
    pending(context, { type: 'decision.recorded', data: { decision: input.decision } }),
    pending(context, {
      type: 'profile.accepted',
      data: {
        profileId: input.profileId,
        projectName: input.projectName,
        decisionId: input.decision.decisionId,
        mode: input.mode,
        profileDigest: input.profileDigest,
        acceptedAt: context.at,
        ...(input.supersedesProfileId === undefined
          ? {}
          : { supersedesProfileId: input.supersedesProfileId }),
      },
    }),
  ];
}

export interface AcceptProcedureInput {
  readonly procedureId: string;
  readonly version: string;
  readonly procedureDigest: string;
  readonly decision: Decision;
}

/**
 * Accept a consumer-owned Procedure definition.
 *
 * Re-accepting the same version with the same digest is a friendly no-op: the
 * consumer already did this, and saying so is kinder than failing. Re-accepting
 * it with a *different* digest is refused, because a changed definition is a
 * new version and never a rewrite — invariant 8's "never silently rewrite
 * accepted configuration", read from the definition's side.
 */
export function acceptProcedureDefinition(
  state: ProjectionState,
  context: EngineContext,
  input: AcceptProcedureInput,
): PendingEvent[] {
  requireProfile(state);
  if (state.decisions.has(input.decision.decisionId)) return [];

  const key = `${input.procedureId}@${input.version}`;
  const existing = state.acceptedProcedures.get(key);
  if (existing) {
    if (existing.digest === input.procedureDigest) return [];
    throw new TransitionRejectedError(
      `${key} was already accepted on ${existing.acceptedAt}, with different contents. A changed ` +
        'definition is a new version, never a rewrite: publish it as the next version and accept ' +
        'that. Restoring the accepted bytes is the other way out.',
      'other',
      { procedureId: input.procedureId, version: input.version, acceptedDigest: existing.digest },
    );
  }

  return [
    pending(context, { type: 'decision.recorded', data: { decision: input.decision } }),
    pending(context, {
      type: 'procedure.accepted',
      data: {
        procedureId: input.procedureId,
        version: input.version,
        provenance: 'project',
        procedureDigest: input.procedureDigest,
        decisionId: input.decision.decisionId,
        acceptedAt: context.at,
      },
    }),
  ];
}

// ------------------------------------------------------------------ signals --

/**
 * A Signal proposes attention and never acquires authority. Deduplication is by
 * fingerprint, and a duplicate is recorded rather than dropped so the Inbox can
 * explain why nothing was added.
 */
export function acceptSignal(
  state: ProjectionState,
  context: EngineContext,
  input: { readonly signal: SignalRecord },
): PendingEvent[] {
  requireProfile(state);
  const { signal } = input;
  if (signal.mutationAuthority !== false) {
    throw new UsageError('A Signal may never carry mutation authority.', 'other');
  }
  const duplicateOf = state.signalIdByFingerprint.get(signal.fingerprint);
  if (duplicateOf) {
    return [
      pending(context, {
        type: 'signal.deduplicated',
        data: {
          fingerprint: signal.fingerprint,
          duplicateOfSignalId: duplicateOf,
          envelopeId: signal.envelopeId,
          envelopeDigest: signal.envelopeDigest,
          receivedAt: signal.receivedAt,
        },
      }),
    ];
  }
  return [pending(context, { type: 'signal.accepted', data: { signal } })];
}

// -------------------------------------------------------------------- cases --

export function openCase(
  state: ProjectionState,
  context: EngineContext,
  input: { readonly case: Case },
): PendingEvent[] {
  requireProfile(state);
  const record = input.case;
  if (state.cases.has(record.caseId)) return [];
  if (record.stage !== 'proposed') {
    throw new TransitionRejectedError(
      `A Case is opened in stage "proposed", not "${record.stage}".`,
      'other',
    );
  }
  for (const signalId of record.signalIds) {
    if (!state.signals.has(signalId)) {
      throw new UsageError(`Unknown Signal: ${signalId}`, 'other', { signalId });
    }
  }
  return [pending(context, { type: 'case.opened', data: { case: record } })];
}

export function acceptCase(
  state: ProjectionState,
  context: EngineContext,
  input: { readonly caseId: string; readonly decision: Decision },
): PendingEvent[] {
  requireProfile(state);
  if (state.decisions.has(input.decision.decisionId)) return [];
  const caseState = state.cases.get(input.caseId);
  if (!caseState) throw new UsageError(`Unknown Case: ${input.caseId}`, 'other');
  if (caseState.stage !== 'proposed') {
    throw new TransitionRejectedError(
      `Case ${input.caseId} is in stage "${caseState.stage}" and cannot be accepted.`,
      'other',
      { stage: caseState.stage },
    );
  }
  return [
    pending(context, { type: 'decision.recorded', data: { decision: input.decision } }),
    pending(context, {
      type: 'case.accepted',
      data: {
        caseId: input.caseId,
        decisionId: input.decision.decisionId,
        acceptedAt: context.at,
      },
    }),
  ];
}

// --------------------------------------------------------------------- runs --

export interface StartRunInput {
  readonly run: Run;
  readonly procedure: ProcedureDefinition;
  readonly mode: ProjectMode;
}

export function startRun(
  state: ProjectionState,
  context: EngineContext,
  input: StartRunInput,
): PendingEvent[] {
  requireProfile(state);
  if (state.runs.has(input.run.runId)) return [];

  const caseState = state.cases.get(input.run.caseId);
  if (!caseState) throw new UsageError(`Unknown Case: ${input.run.caseId}`, 'other');
  if (caseState.stage !== 'ready') {
    throw new TransitionRejectedError(
      caseState.stage === 'proposed'
        ? `Case ${input.run.caseId} has not been accepted. Record a Decision with ` +
            '`continuity case accept` before starting a Run.'
        : `Case ${input.run.caseId} is in stage "${caseState.stage}" and cannot start a Run.`,
      'other',
      { stage: caseState.stage },
    );
  }
  if (!state.decisions.has(input.run.decisionId)) {
    throw new TransitionRejectedError(
      `Run ${input.run.runId} cites Decision ${input.run.decisionId}, which is not recorded.`,
      'other',
    );
  }

  assertProcedureAllowed(input.mode, input.procedure);

  return [pending(context, { type: 'run.started', data: { run: input.run } })];
}

function requireRunningRun(state: ProjectionState, runId: string) {
  const run = state.runs.get(runId);
  if (!run) throw new UsageError(`Unknown Run: ${runId}`, 'other');
  if (run.status !== 'running') {
    throw new TransitionRejectedError(
      `Run ${runId} is "${run.status}" and accepts no further step.`,
      'other',
      { status: run.status },
    );
  }
  return run;
}

export function recordStep(
  state: ProjectionState,
  context: EngineContext,
  input: { readonly step: RunStepCompletedData },
): PendingEvent[] {
  const run = requireRunningRun(state, input.step.runId);
  if (input.step.stepIndex !== run.steps.length + 1) {
    throw new TransitionRejectedError(
      `Run ${input.step.runId} expects step ${run.steps.length + 1}, not ${input.step.stepIndex}.`,
      'other',
    );
  }
  return [pending(context, { type: 'run.step.completed', data: input.step })];
}

export function recordCheck(
  state: ProjectionState,
  context: EngineContext,
  input: {
    readonly runId: string;
    readonly caseId: string;
    readonly stepId: string;
    readonly result: CheckResult;
  },
): PendingEvent[] {
  requireRunningRun(state, input.runId);
  return [
    pending(context, {
      type: 'check.evaluated',
      data: {
        runId: input.runId,
        caseId: input.caseId,
        stepId: input.stepId,
        result: input.result,
      },
    }),
  ];
}

// ------------------------------------------------------------- completion ---

export interface ConditionAssessment {
  readonly conditionId: string;
  readonly satisfied: boolean;
  readonly verifiedBy: readonly string[];
  readonly reasonCode: string;
  readonly detail: string;
}

export interface CompletionAssessment {
  readonly satisfied: boolean;
  readonly conditions: readonly ConditionAssessment[];
  readonly verifiedBy: readonly string[];
}

/**
 * Invariant 6, made computable: completion follows the declared Checks and
 * their Proof. A step that exited zero contributes nothing here.
 */
export function assessCompletion(
  caseRecord: Case,
  results: readonly CheckResult[],
): CompletionAssessment {
  const conditions = caseRecord.completionConditions.map((condition): ConditionAssessment => {
    const verifiedBy: string[] = [];
    for (const declared of condition.checks) {
      const covering = results.filter(
        (result) =>
          result.checkId === declared.checkId &&
          result.version === declared.version &&
          result.completionConditionIds.includes(condition.conditionId),
      );
      if (covering.length === 0) {
        return {
          conditionId: condition.conditionId,
          satisfied: false,
          verifiedBy: [],
          reasonCode: 'check-failed',
          detail: `Check ${declared.checkId}@${declared.version} produced no result for this condition.`,
        };
      }
      const failed = covering.find((result) => result.status !== 'passed');
      if (failed) {
        return {
          conditionId: condition.conditionId,
          satisfied: false,
          verifiedBy: [],
          reasonCode: failed.reasonCode,
          detail: failed.detail,
        };
      }
      verifiedBy.push(...covering.map((result) => result.resultId));
    }
    return {
      conditionId: condition.conditionId,
      satisfied: true,
      verifiedBy,
      reasonCode: 'check-passed',
      detail: 'Every declared Check passed with Proof.',
    };
  });

  const satisfied = conditions.every((condition) => condition.satisfied);
  return {
    satisfied,
    conditions,
    verifiedBy: satisfied ? conditions.flatMap((condition) => condition.verifiedBy) : [],
  };
}

export interface CompleteRunInput {
  readonly runId: string;
  readonly durationMs: number;
}

/**
 * Execution finished. Whether the Case completes is a separate question,
 * answered only by {@link assessCompletion} — which is exactly the distinction
 * scenario B exists to demonstrate.
 */
export function completeRun(
  state: ProjectionState,
  context: EngineContext,
  input: CompleteRunInput,
): PendingEvent[] {
  const run = requireRunningRun(state, input.runId);
  const caseState = state.cases.get(run.record.caseId);
  if (!caseState) throw new UsageError(`Unknown Case: ${run.record.caseId}`, 'other');

  const assessment = assessCompletion(caseState.record, run.checkResults);
  const events: PendingEvent[] = [
    pending(context, {
      type: 'run.completed',
      data: {
        runId: input.runId,
        caseId: run.record.caseId,
        completedAt: context.at,
        durationMs: input.durationMs,
        checksPassed: assessment.satisfied,
      },
    }),
  ];

  if (assessment.satisfied) {
    events.push(
      pending(context, {
        type: 'case.completed',
        data: {
          caseId: run.record.caseId,
          runId: input.runId,
          completedAt: context.at,
          verifiedBy: [...assessment.verifiedBy],
        },
      }),
    );
    return events;
  }

  const firstUnsatisfied = assessment.conditions.find((condition) => !condition.satisfied);
  events.push(
    pending(context, {
      type: 'case.blocked',
      data: {
        caseId: run.record.caseId,
        runId: input.runId,
        blockedAt: context.at,
        reasonCode: 'check-failed',
        summary: firstUnsatisfied
          ? `Completion condition "${firstUnsatisfied.conditionId}" is not verified: ${firstUnsatisfied.detail}`
          : 'A declared completion condition is not verified.',
      },
    }),
  );
  return events;
}

export interface FailRunInput {
  readonly runId: string;
  readonly reasonCode: ReasonCode;
  readonly message: string;
  readonly stepId?: string;
}

export function failRun(
  state: ProjectionState,
  context: EngineContext,
  input: FailRunInput,
): PendingEvent[] {
  const run = requireRunningRun(state, input.runId);
  return [
    pending(context, {
      type: 'run.failed',
      data: {
        runId: input.runId,
        caseId: run.record.caseId,
        failedAt: context.at,
        reasonCode: input.reasonCode,
        message: input.message,
        ...(input.stepId === undefined ? {} : { stepId: input.stepId }),
      },
    }),
    pending(context, {
      type: 'case.blocked',
      data: {
        caseId: run.record.caseId,
        runId: input.runId,
        blockedAt: context.at,
        reasonCode: input.reasonCode,
        summary: input.message,
      },
    }),
  ];
}

/**
 * A Run left `running` by a process that is gone. It is recorded and explained;
 * resuming it is deferred, so the Case returns to `ready` for a fresh attempt.
 */
export function interruptRun(
  state: ProjectionState,
  context: EngineContext,
  input: { readonly runId: string },
): PendingEvent[] {
  const run = requireRunningRun(state, input.runId);
  return [
    pending(context, {
      type: 'run.interrupted',
      data: {
        runId: input.runId,
        caseId: run.record.caseId,
        detectedAt: context.at,
        reasonCode: 'process-exit-detected',
      },
    }),
  ];
}
