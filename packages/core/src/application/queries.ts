import type { CapturePolicy } from '@continuity/contracts/runtime';
import { sanitizeText, toRecord } from '@continuity/contracts/runtime';

import { UsageError } from '../errors.js';
import type { ApplicationPorts } from '../ports.js';
import type { CaseState, ProjectionState, RunState } from '../projection.js';
import { readState, requireAcceptedProfile } from './context.js';

/**
 * Queries read projections and immutable accepted records; none of them
 * mutates. `inspect run --format json` emits the shared `run-explanation`
 * contract, so a human, the Studio Run Inspector, and a coding agent all read
 * the same explanation.
 */

export interface ListedSignal {
  readonly signalId: string;
  readonly type: string;
  readonly summary: string;
  readonly receivedAt: string;
  readonly fingerprint: string;
}

export interface ListedCase {
  readonly caseId: string;
  readonly title: string;
  readonly stage: string;
  readonly runIds: readonly string[];
  readonly createdAt: string;
}

export interface ListedRun {
  readonly runId: string;
  readonly caseId: string;
  readonly attempt: number;
  readonly status: string;
  readonly procedure: string;
  readonly startedAt: string;
  readonly checksPassed: boolean | null;
}

export async function listSignals(ports: ApplicationPorts): Promise<ListedSignal[]> {
  await requireAcceptedProfile(ports);
  const state = await readState(ports);
  return [...state.signals.values()].map((signal) => ({
    signalId: signal.signalId,
    type: signal.type,
    summary: signal.summary,
    receivedAt: signal.receivedAt,
    fingerprint: signal.fingerprint,
  }));
}

export async function listCases(ports: ApplicationPorts): Promise<ListedCase[]> {
  await requireAcceptedProfile(ports);
  const state = await readState(ports);
  return [...state.cases.values()].map((entry) => ({
    caseId: entry.record.caseId,
    title: entry.record.title,
    stage: entry.stage,
    runIds: entry.runIds,
    createdAt: entry.record.createdAt,
  }));
}

export async function listRuns(ports: ApplicationPorts): Promise<ListedRun[]> {
  await requireAcceptedProfile(ports);
  const state = await readState(ports);
  return [...state.runs.values()].map((entry) => ({
    runId: entry.record.runId,
    caseId: entry.record.caseId,
    attempt: entry.record.attempt,
    status: entry.status,
    procedure: `${entry.record.procedureId}@${entry.record.procedureVersion}`,
    startedAt: entry.record.startedAt,
    checksPassed: entry.checksPassed,
  }));
}

export async function inspectSignal(ports: ApplicationPorts, signalId: string) {
  await requireAcceptedProfile(ports);
  const state = await readState(ports);
  const signal = state.signals.get(signalId);
  if (!signal) throw new UsageError(`Unknown Signal: ${signalId}`, 'other');
  return toRecord<Record<string, unknown>>(signal);
}

export async function inspectCase(ports: ApplicationPorts, caseId: string) {
  await requireAcceptedProfile(ports);
  const state = await readState(ports);
  const entry = state.cases.get(caseId);
  if (!entry) throw new UsageError(`Unknown Case: ${caseId}`, 'other');
  return {
    ...toRecord<Record<string, unknown>>({ ...entry.record, stage: entry.stage }),
    run_ids: entry.runIds,
    decision_ids: entry.decisionIds,
    outcome: entry.outcome ? toRecord<Record<string, unknown>>(entry.outcome) : null,
  };
}

const TIMELINE_TITLES: Readonly<Record<string, string>> = {
  'run.started': 'Run started',
  'run.step.completed': 'Step completed',
  'check.evaluated': 'Check evaluated',
  'run.completed': 'Run execution completed',
  'run.failed': 'Run failed',
  'run.interrupted': 'Run interrupted',
  'case.completed': 'Case completed',
  'case.blocked': 'Case blocked',
};

export interface RunExplanationOptions {
  readonly capturePolicy: CapturePolicy;
  /** Replaced with `<project>` so no absolute path reaches the explanation. */
  readonly projectRoot: string;
  readonly boundedOutputChars?: number;
}

function resolveRun(state: ProjectionState, runId: string): { run: RunState; owner: CaseState } {
  const run = state.runs.get(runId);
  if (!run) throw new UsageError(`Unknown Run: ${runId}`, 'other');
  const owner = state.cases.get(run.record.caseId);
  if (!owner) throw new UsageError(`Run ${runId} references an unknown Case.`, 'other');
  return { run, owner };
}

/**
 * Build the shared structured explanation. Presentation verbosity is not an
 * input here: it changes rendering, never this document, which is what the
 * `verbosity_changes_truth: false` claim rests on.
 */
export async function explainRun(
  ports: ApplicationPorts,
  runId: string,
  options: RunExplanationOptions,
): Promise<Record<string, unknown>> {
  await requireAcceptedProfile(ports);
  const state = await readState(ports);
  const { run, owner } = resolveRun(state, runId);
  const record = run.record;

  const decision = state.decisions.get(record.decisionId);
  if (!decision) {
    throw new UsageError(`Run ${runId} cites Decision ${record.decisionId}, which is absent.`);
  }

  const replacements = [{ literal: options.projectRoot, placeholder: '<project>' }];
  let redactionCount = 0;

  const steps: Record<string, unknown>[] = [];
  for (const step of run.steps) {
    let boundedOutput: string | undefined;
    if (step.commandResult) {
      const payload = await ports.evidence.read(step.commandResult.stdout.digest);
      if (payload !== null) {
        const sanitized = sanitizeText(payload, {
          replacements,
          maxLength: options.boundedOutputChars ?? 2000,
        });
        redactionCount += sanitized.redactionCount;
        boundedOutput = sanitized.text;
      }
    }
    const action = sanitizeText(step.action, { replacements, maxLength: 400 });
    redactionCount += action.redactionCount;

    steps.push({
      step_id: step.stepId,
      title: step.title,
      executor: step.executor,
      status: step.status,
      action: action.text,
      duration_ms: step.durationMs,
      effect_ids: step.effects.map((effect) => effect.effectId),
      ...(step.checkResultId
        ? {
            check_id: run.checkResults.find((result) => result.resultId === step.checkResultId)
              ?.checkId,
          }
        : {}),
      ...(boundedOutput === undefined ? {} : { bounded_output: boundedOutput }),
    });
  }

  // Availability is computed from the store as it is now, never rewritten into
  // history: in a fresh clone the payload is absent, so `inspect` says so while
  // the recorded Check result stands unchanged.
  const checks: Record<string, unknown>[] = [];
  let truncatedRecordCount = 0;
  for (const result of run.checkResults) {
    const proof: Record<string, unknown>[] = [];
    for (const evidence of result.proof) {
      const retained = await ports.evidence.has(evidence.digest);
      if (evidence.truncated) truncatedRecordCount += 1;
      proof.push({
        id: evidence.evidenceId,
        digest: evidence.digest,
        availability: retained ? 'retained' : 'not-retained',
        sanitized: evidence.sanitized,
        truncated: evidence.truncated,
      });
    }
    checks.push({
      result_id: result.resultId,
      check_id: result.checkId,
      version: result.version,
      name: result.name,
      status: result.status,
      completion_condition_ids: result.completionConditionIds,
      proof,
      duration_ms: result.durationMs,
      reason_code: result.reasonCode,
    });
  }

  const failures: Record<string, unknown>[] = [];
  if (run.failure) {
    failures.push({
      code: run.failure.reasonCode,
      category: 'executor',
      message: sanitizeText(run.failure.message, { replacements, maxLength: 400 }).text,
      retryable: run.failure.reasonCode === 'step-timeout',
      step_id: run.failure.stepId ?? '',
    });
  }
  for (const step of run.steps) {
    if (step.executor !== 'command' || step.status !== 'failed') continue;
    failures.push({
      code: 'command-failed',
      category: 'executor',
      message: `The declared command exited with code ${step.commandResult?.exitCode ?? 'unknown'}.`,
      retryable: true,
      step_id: step.stepId,
    });
  }

  // `run.started` carries its identity inside the Run record; every later event
  // carries it at the top level. Both belong to this Run's required truth.
  const runEvents = state.events.filter((event) =>
    event.type === 'run.started'
      ? event.data.run.runId === runId
      : 'runId' in event.data && event.data.runId === runId,
  );
  const timeline = runEvents.map((event) => {
    const stepId = 'stepId' in event.data ? event.data.stepId : undefined;
    const reasonCode =
      event.type === 'check.evaluated'
        ? event.data.result.reasonCode
        : 'reasonCode' in event.data
          ? event.data.reasonCode
          : undefined;
    return {
      event_id: event.eventId,
      at: event.at,
      kind: event.type,
      title: TIMELINE_TITLES[event.type] ?? event.type,
      detail: describeEvent(event.type, stepId),
      signal_id: record.signalId,
      case_id: record.caseId,
      run_id: runId,
      procedure_id: record.procedureId,
      procedure_version: record.procedureVersion,
      decision_id: record.decisionId,
      trace_id: event.traceId,
      correlation_id: event.correlationId,
      causation_id: event.causationId,
      ...(stepId === undefined ? {} : { step_id: stepId }),
      ...(reasonCode === undefined ? {} : { reason_code: reasonCode }),
    };
  });

  const reasonCodes = new Set<string>([decision.reasonCode]);
  for (const result of run.checkResults) reasonCodes.add(result.reasonCode);
  for (const failure of failures) reasonCodes.add(String(failure['code']));
  if (owner.outcome?.kind === 'blocked') reasonCodes.add(owner.outcome.reasonCode);
  if (owner.outcome?.kind === 'completed') reasonCodes.add('checks-passed');

  const diagnostics = await ports.diagnostics.summarize(runId);
  const profile = await ports.profiles.read();

  return {
    // 0.2.0 makes `feedback_safety` optional. This runtime implements no
    // FeedbackGuard, so it omits the object rather than reporting a rate limit
    // and a circuit breaker that no code enforces (ADR-0009).
    schema_version: '0.2.0',
    signal_id: record.signalId,
    case_id: record.caseId,
    run_id: runId,
    status: run.status,
    attempt: record.attempt,
    decision: {
      id: decision.decisionId,
      kind: decision.kind,
      status: decision.status,
      target: toRecord<Record<string, unknown>>(decision.target),
      basis: toRecord<Record<string, unknown>>(decision.basis),
      scope: decision.scope,
      requested_by: decision.requestedBy,
      requested_at: decision.requestedAt,
      actor: decision.actor,
      decided_at: decision.decidedAt,
      summary: decision.summary,
      reason_code: decision.reasonCode,
    },
    procedure: { id: record.procedureId, version: record.procedureVersion },
    trace_id: record.traceId,
    correlation_id: record.correlationId,
    causation_id: record.causationId,
    capture_policy: options.capturePolicy,
    completion_conditions: owner.record.completionConditions.map((condition) => ({
      id: condition.conditionId,
      statement: condition.statement,
      check_ids: condition.checks.map((check) => check.checkId),
    })),
    timeline,
    steps,
    checks,
    effects: run.steps.flatMap((step) =>
      step.effects.map((effect) => ({
        effect_id: effect.effectId,
        type: effect.type,
        summary: effect.summary,
        reversible: effect.reversible,
      })),
    ),
    failures,
    reason_codes: [...reasonCodes],
    diagnostics: {
      bundle_available: false,
      required_truth_record_count: runEvents.length,
      optional_telemetry_record_count: diagnostics.retainedSpanCount,
      expires_at: diagnostics.expiresAt,
      redaction_count: redactionCount,
      truncated_record_count: truncatedRecordCount,
      payload_limit_bytes: profile?.commands.test.maxOutputBytes ?? 1048576,
      verbosity_changes_truth: false,
    },
  };
}

function describeEvent(type: string, stepId: string | undefined): string {
  switch (type) {
    case 'run.started':
      return 'The Run was bound to its Procedure and Check definition digests.';
    case 'run.step.completed':
      return `Step "${stepId ?? 'unknown'}" completed and recorded its declared effects.`;
    case 'check.evaluated':
      return 'A declared Check was evaluated against bounded evidence.';
    case 'run.completed':
      return 'Execution finished. Whether the Case completes follows the declared Checks.';
    case 'run.failed':
      return 'Execution could not continue and produced no verifiable report.';
    case 'run.interrupted':
      return 'The process that owned this Run exited. Resume is deferred.';
    case 'case.completed':
      return 'Every declared completion condition was verified with Proof.';
    case 'case.blocked':
      return 'A declared completion condition was not verified.';
    default:
      return type;
  }
}
