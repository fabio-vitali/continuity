import type {
  Case,
  CheckResult,
  Decision,
  PendingEventPayload,
  PendingEvent,
  ProcedureDefinition,
  ProjectMode,
  ProjectProfile,
  ReasonCode,
  Run,
  RunStepCompletedData,
  SignalRecord,
} from '@continuity/contracts/runtime';

import { TransitionRejectedError, UsageError } from './errors.js';
import { assertProcedureAllowed, type RunAuthority } from './policy.js';
import type { ProjectionState } from './projection.js';
import {
  BRIEF_WORDS,
  PROCEDURE_WORDS,
  reviewedArtifactKey,
  type ReviewedAcceptance,
  type ReviewedArtifactWords,
} from './reviewed-artifact.js';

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

function pending(context: EngineContext, payload: PendingEventPayload): PendingEvent {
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
  /** The accepted Profile itself, so the acceptance is self-contained (ADR-0024 D-F). */
  readonly profile: ProjectProfile;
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
        profile: input.profile,
        acceptedAt: context.at,
        ...(input.supersedesProfileId === undefined
          ? {}
          : { supersedesProfileId: input.supersedesProfileId }),
      },
    }),
  ];
}

/**
 * **The reviewed-artifact acceptance rule**, held once for both nouns
 * (ADR-0051 D-C).
 *
 * Re-accepting the same version with the same digest is a friendly no-op: the
 * consumer already did this, and saying so is kinder than failing. Re-accepting
 * it with a *different* digest is refused, because a changed artifact is a new
 * version and never a rewrite — invariant 8's "never silently rewrite accepted
 * configuration", read from the artifact's side.
 *
 * It branches on nothing about which artifact it serves: the noun arrives as
 * {@link ReviewedArtifactWords}, the caller supplies its own accepted event, and
 * the refusal's `details` stay the caller's because they name the caller's own
 * fields.
 */
function acceptReviewedArtifact(input: {
  readonly state: ProjectionState;
  readonly context: EngineContext;
  readonly words: ReviewedArtifactWords;
  readonly key: string;
  readonly existing: ReviewedAcceptance | undefined;
  readonly digest: string;
  readonly decision: Decision;
  readonly details: Readonly<Record<string, string>>;
  /** The artifact's own acceptance event, built only once the rule permits it. */
  readonly accepted: () => PendingEventPayload;
}): PendingEvent[] {
  const { state, context, words, key, existing, digest, decision } = input;
  requireProfile(state);
  if (state.decisions.has(decision.decisionId)) return [];

  if (existing) {
    if (existing.digest === digest) return [];
    throw new TransitionRejectedError(
      `${key} was already accepted on ${existing.acceptedAt}, with different contents. A changed ` +
        `${words.artifact} is a new version, never a rewrite: publish it as the next version and ` +
        'accept that. Restoring the accepted bytes is the other way out.',
      'other',
      { ...input.details, acceptedDigest: existing.digest },
    );
  }

  return [
    pending(context, { type: 'decision.recorded', data: { decision } }),
    pending(context, input.accepted()),
  ];
}

export interface AcceptProcedureInput {
  readonly procedureId: string;
  readonly version: string;
  readonly procedureDigest: string;
  readonly decision: Decision;
}

/** Accept a consumer-owned Procedure definition, under the rule above. */
export function acceptProcedureDefinition(
  state: ProjectionState,
  context: EngineContext,
  input: AcceptProcedureInput,
): PendingEvent[] {
  const key = reviewedArtifactKey(input.procedureId, input.version);
  return acceptReviewedArtifact({
    state,
    context,
    words: PROCEDURE_WORDS,
    key,
    existing: state.acceptedProcedures.get(key),
    digest: input.procedureDigest,
    decision: input.decision,
    details: { procedureId: input.procedureId, version: input.version },
    accepted: () => ({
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
  });
}

export interface AcceptBriefInput {
  readonly briefId: string;
  readonly version: string;
  readonly briefDigest: string;
  readonly bytes: number;
  readonly decision: Decision;
}

/**
 * Accept a consumer-owned Brief — the Markdown a delegated worker is given.
 *
 * It is the same rule, because the guarantee is the same one (ADR-0025 D-B),
 * and since `C12` it is the same code rather than the same paragraph written
 * twice. Continuity never writes a Brief; this record is the only thing
 * acceptance writes, and it is what gives a committed file any authority at all.
 */
export function acceptBrief(
  state: ProjectionState,
  context: EngineContext,
  input: AcceptBriefInput,
): PendingEvent[] {
  const key = reviewedArtifactKey(input.briefId, input.version);
  return acceptReviewedArtifact({
    state,
    context,
    words: BRIEF_WORDS,
    key,
    existing: state.acceptedBriefs.get(key),
    digest: input.briefDigest,
    decision: input.decision,
    details: { briefId: input.briefId, version: input.version },
    accepted: () => ({
      type: 'brief.accepted',
      data: {
        briefId: input.briefId,
        version: input.version,
        provenance: 'project',
        briefDigest: input.briefDigest,
        bytes: input.bytes,
        decisionId: input.decision.decisionId,
        acceptedAt: context.at,
      },
    }),
  });
}

// ------------------------------------------------------------------ signals --

/**
 * A Signal proposes attention and never acquires authority. Deduplication is by
 * fingerprint, and a duplicate is recorded rather than dropped so the Inbox can
 * explain why nothing was added.
 *
 * What is recorded is a *capture*: observation, never permission. The first
 * epoch called the event `signal.accepted`, a name that borrowed the word this
 * product reserves for what a human decides (ADR-0024 D-E).
 */
export function captureSignal(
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
  return [pending(context, { type: 'signal.captured', data: { signal } })];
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
  if (record.acceptance !== 'proposed' || record.lifecycle !== 'open') {
    throw new TransitionRejectedError(
      `A Case is opened proposed and open, not "${record.acceptance}" and "${record.lifecycle}".`,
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

/**
 * Accept a Case, or supersede an earlier acceptance of one that is still open.
 *
 * A second acceptance is not a rewrite: it appends a further `decision.recorded`
 * and `case.accepted`, and `run start` reads `decisionIds.at(-1)`, so the latest
 * acceptance is what the next Run acts under while every earlier one stays in
 * the ledger exactly as it was. This is the Profile's superseding acceptance
 * from increment 8, one noun over.
 *
 * It exists because a Case acceptance can now carry a **publish grant**
 * (ADR-0029 D-B), and a permission that can be given and never taken back is
 * not a permission. Withdrawing one is accepting the Case again without
 * `--may-publish`: a recorded fact rather than an edit.
 *
 * A **completed** Case is refused. Its Runs are done and its conditions are
 * verified; re-authorising work on it would be authorising nothing.
 */
export function acceptCase(
  state: ProjectionState,
  context: EngineContext,
  input: { readonly caseId: string; readonly decision: Decision },
): PendingEvent[] {
  requireProfile(state);
  if (state.decisions.has(input.decision.decisionId)) return [];
  const caseState = state.cases.get(input.caseId);
  if (!caseState) throw new UsageError(`Unknown Case: ${input.caseId}`, 'other');
  if (caseState.lifecycle !== 'open') {
    throw new TransitionRejectedError(
      `Case ${input.caseId} is completed, so there is nothing left to authorise. A new goal is a ` +
        'new Case.',
      'other',
      { acceptance: caseState.acceptance, lifecycle: caseState.lifecycle },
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
  /**
   * What the authorizing Decision permits beyond the Case itself. Absent means
   * nothing beyond it, which is what every Run before increment 21 meant.
   */
  readonly authority?: RunAuthority;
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
  if (caseState.acceptance !== 'accepted') {
    throw new TransitionRejectedError(
      `Case ${input.run.caseId} has not been accepted. Record a Decision with ` +
        '`continuity case accept` before starting a Run.',
      'other',
      { acceptance: caseState.acceptance },
    );
  }
  if (caseState.lifecycle !== 'open') {
    throw new TransitionRejectedError(
      `Case ${input.run.caseId} is completed and cannot start a Run.`,
      'other',
      { lifecycle: caseState.lifecycle },
    );
  }
  // C4: what a Run ran against is part of what it was. A Run that cannot say
  // is refused rather than recorded with the question left open (ADR-0024 D-D).
  if (input.run.sourceRevision === undefined) {
    throw new TransitionRejectedError(
      `Run ${input.run.runId} names no source revision. A Run records the state of the tree it ` +
        'ran against, so that "verified" is bound to a revision and not only to a moment.',
      'other',
    );
  }
  if (!state.decisions.has(input.run.decisionId)) {
    throw new TransitionRejectedError(
      `Run ${input.run.runId} cites Decision ${input.run.decisionId}, which is not recorded.`,
      'other',
    );
  }
  // C05: a Run acts under the Case's **latest** Decision, not merely under a
  // recorded one (ADR-0044 D-D). Until 2026-07-30 existence was the whole test,
  // and a plan prepared before a superseding acceptance could start a Run whose
  // record named a Decision the Case had already replaced — which is exactly how
  // a publication grant is withdrawn (`application/cases.ts`).
  //
  // It is here, in the transition authority, so that it holds for **every**
  // caller rather than for the one application function that checks it today.
  // `startRunCommand` refuses earlier and with an actionable sentence
  // (`application/run-plan.ts`), so this is the durable statement behind that
  // refusal rather than the message a person usually reads.
  const latestDecisionId = caseState.decisionIds.at(-1);
  if (input.run.decisionId !== latestDecisionId) {
    throw new TransitionRejectedError(
      `Run ${input.run.runId} cites Decision ${input.run.decisionId}, which Case ` +
        `${input.run.caseId} has superseded with ${latestDecisionId ?? 'none'}. A Run acts under ` +
        'the latest Decision on its Case.',
      'other',
      { decisionId: input.run.decisionId, latestDecisionId: latestDecisionId ?? 'none' },
    );
  }

  assertProcedureAllowed(input.mode, input.procedure, input.authority);

  return [pending(context, { type: 'run.started', data: { run: input.run } })];
}

function requireRunningRun(state: ProjectionState, runId: string) {
  const run = state.runs.get(runId);
  if (!run) throw new UsageError(`Unknown Run: ${runId}`, 'other');
  if (run.execution !== 'pending') {
    throw new TransitionRejectedError(
      `Run ${runId} already ended as "${run.execution}" and accepts no further step.`,
      'other',
      { execution: run.execution },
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

/**
 * Why an open Case wants a human's attention, derived rather than stored
 * (ADR-0024 D-C).
 *
 * The first epoch persisted this as a `blocked` stage, which made a reason
 * look like a state and left a Case sitting in a dead end. It is neither: it
 * is what the latest Run says about a Case that is still open, and it stops
 * being true the moment a later Run says otherwise. Computing it applies the
 * same completion rule the engine applies — the only difference is that
 * nothing is written.
 */
export interface CaseAttention {
  readonly runId: string;
  readonly at: string;
  readonly reasonCode: string;
  readonly summary: string;
}

export function caseAttention(state: ProjectionState, caseId: string): CaseAttention | null {
  const caseState = state.cases.get(caseId);
  if (!caseState || caseState.lifecycle !== 'open') return null;
  const latestRunId = caseState.runIds.at(-1);
  if (latestRunId === undefined) return null;
  const run = state.runs.get(latestRunId);
  if (!run || run.endedAt === null) return null;

  if (run.failure) {
    return {
      runId: latestRunId,
      at: run.endedAt,
      reasonCode: run.failure.reasonCode,
      summary: run.failure.message,
    };
  }
  if (run.verification === 'passed') return null;

  const unsatisfied = assessCompletion(caseState.record, run.checkResults).conditions.find(
    (condition) => !condition.satisfied,
  );
  return {
    runId: latestRunId,
    at: run.endedAt,
    reasonCode: unsatisfied?.reasonCode ?? 'check-failed',
    summary: unsatisfied
      ? `Completion condition "${unsatisfied.conditionId}" is not verified: ${unsatisfied.detail}`
      : 'A declared completion condition is not verified.',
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
 *
 * A Run whose verification did not pass emits nothing about its Case: the Case
 * is still open because nothing closed it, which is invariant 5 held by
 * construction rather than by an event that says so (ADR-0024 D-C).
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
  // Checks that never ran leave verification honestly pending: a Run that
  // produced no result verified nothing, and did not fail to verify either.
  const verification = assessment.satisfied
    ? 'passed'
    : run.checkResults.length === 0
      ? 'pending'
      : 'failed';
  const events: PendingEvent[] = [
    pending(context, {
      type: 'run.completed',
      data: {
        runId: input.runId,
        caseId: run.record.caseId,
        completedAt: context.at,
        durationMs: input.durationMs,
        verification,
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
  }
  return events;
}

export interface FailRunInput {
  readonly runId: string;
  readonly reasonCode: ReasonCode;
  readonly message: string;
  readonly stepId?: string;
}

/**
 * The attempt could not continue. Its Case is left open, untouched: a failed
 * Run is recorded and never erased (invariant 5), and planning the next one is
 * a human's move, not a state this transition has to invent.
 */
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
  ];
}

/**
 * A Run left pending by a process that is gone. It is recorded and explained,
 * and the record is **terminal**: nothing reopens it.
 *
 * Its Case is untouched — it was open and accepted before, and it stays open and
 * accepted, so the next act needs nothing undone. (Until increment 16 that
 * sentence read "the Case returns to `ready`"; `ready` has not been a state
 * since ADR-0024 split the fused stage into two facts.)
 *
 * From increment 26 the next act may be a **continuation** rather than only a
 * fresh attempt: `continuity run start --resume <run-id>` opens a new Run naming
 * this one and replays the steps whose whole contribution is on the record
 * (ADR-0034). What it may not do is append to this Run, which is why this
 * transition needs no counterpart.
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
