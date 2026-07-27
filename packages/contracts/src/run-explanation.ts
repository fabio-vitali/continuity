import type {
  AvailableModel,
  ComposedContext,
  ContextPack,
  StepExecution,
  StudioFixture,
} from './types.js';

type AuthoredBy = 'human' | 'system';

function composedContextExplanation(composed: ComposedContext, packById: Map<string, ContextPack>) {
  return {
    ...(composed.recipeOf ? { recipe_of: composed.recipeOf } : {}),
    objective: composed.objective,
    scope_area_ids: composed.scopeAreaIds,
    packs: composed.packs.map((pack) => {
      const summary = packById.get(pack.id)?.summary;
      return {
        id: pack.id,
        layer: pack.layer,
        ...(summary ? { summary } : {}),
      };
    }),
    included: composed.included.map((slice) => ({
      type: slice.type,
      label: slice.label,
      bytes: slice.bytes,
      ...(slice.areaId ? { area_id: slice.areaId } : {}),
    })),
    excluded: composed.excluded.map((exclusion) => ({
      label: exclusion.label,
      reason: exclusion.reason,
    })),
    est_tokens: composed.estTokens,
    rationale: composed.rationale,
  };
}

// The execution free text is human/system authored and sanitized; it is never model
// chain-of-thought. This preview routes those fields through the same redaction
// discipline as diagnostic exports so an external reader can audit their provenance.
function redactionPreview(execution: StepExecution, packById: Map<string, ContextPack>) {
  const authoredText: Array<{ field: string; authored_by: AuthoredBy }> = [
    { field: 'justification', authored_by: execution.selectedBy === 'human' ? 'human' : 'system' },
  ];
  const composed = execution.composedContext;
  if (composed) {
    authoredText.push({ field: 'objective', authored_by: 'human' });
    authoredText.push({ field: 'rationale', authored_by: 'system' });
    composed.included.forEach((_slice, index) => {
      authoredText.push({ field: `included[${index}].label`, authored_by: 'system' });
    });
    composed.packs.forEach((pack, index) => {
      const resolved = packById.get(pack.id);
      if (!resolved?.summary) return;
      authoredText.push({
        field: `packs[${index}].summary`,
        authored_by: resolved.source === 'official' ? 'system' : 'human',
      });
    });
  }
  return {
    sanitized: true as const,
    contains_model_reasoning: false as const,
    authored_text: authoredText,
  };
}

function stepExecutionExplanation(
  execution: StepExecution,
  modelById: Map<string, AvailableModel>,
  packById: Map<string, ContextPack>,
) {
  const model = modelById.get(execution.modelId);
  if (!model) {
    throw new Error(`Unknown fixture model: ${execution.modelId}`);
  }
  return {
    model: {
      id: model.id,
      label: model.label,
      cost_relative: model.costRelative,
    },
    effort: execution.effort,
    ...(execution.selectedBy ? { selected_by: execution.selectedBy } : {}),
    ...(execution.escalated ? { escalated: execution.escalated } : {}),
    justification: execution.justification,
    ...(execution.composedContext
      ? { composed_context: composedContextExplanation(execution.composedContext, packById) }
      : {}),
    redaction: redactionPreview(execution, packById),
  };
}

export function createFixtureRunExplanation(fixture: StudioFixture, runId: string) {
  const run = fixture.runs.find((candidate) => candidate.id === runId);
  if (!run) {
    throw new Error(`Unknown fixture Run: ${runId}`);
  }

  const decision = fixture.decisions.find((candidate) => candidate.id === run.decisionId);
  if (!decision) {
    throw new Error(`Missing fixture Decision: ${run.decisionId}`);
  }
  const caseRecord = fixture.cases.find((candidate) => candidate.id === run.caseId);
  if (!caseRecord) {
    throw new Error(`Missing fixture Case: ${run.caseId}`);
  }

  const evidenceById = new Map(fixture.evidence.map((evidence) => [evidence.id, evidence]));
  const modelById = new Map(fixture.modelCatalog.map((model) => [model.id, model]));
  const packById = new Map(fixture.contextPacks.map((pack) => [pack.id, pack]));
  const reasonCodes = new Set([
    decision.reasonCode,
    ...run.timeline.flatMap((event) => (event.reasonCode ? [event.reasonCode] : [])),
    ...run.checks.map((check) => check.reasonCode),
    ...run.failures.map((failure) => failure.code),
  ]);
  const hasDiagnosticBundle = fixture.diagnosticBundle.runId === run.id;
  const derivedTruthRecordCount =
    1 + run.timeline.length + run.checks.length + run.effects.length + run.failures.length;

  return {
    schema_version: '0.3.0' as const,
    signal_id: run.context.signalId,
    case_id: run.context.caseId,
    run_id: run.context.runId,
    // The fixture keeps its own Stage-0 prototype vocabulary; the shared
    // contract speaks the two facts a Run actually carries (ADR-0024 D-C).
    execution:
      run.status === 'complete'
        ? ('succeeded' as const)
        : run.status === 'failed'
          ? ('failed' as const)
          : run.status === 'interrupted'
            ? ('interrupted' as const)
            : ('pending' as const),
    verification: run.checks.some((check) => check.status === 'failed')
      ? ('failed' as const)
      : run.checks.length > 0 && run.checks.every((check) => check.status === 'passed')
        ? ('passed' as const)
        : ('pending' as const),
    attempt: run.attempt,
    ...(run.priorRunId ? { prior_run_id: run.priorRunId } : {}),
    decision: {
      id: decision.id,
      kind: decision.kind,
      status: decision.status,
      target: decision.target,
      basis: decision.basis,
      scope: decision.scope,
      requested_by: decision.requestedBy,
      requested_at: decision.requestedAt,
      summary: decision.summary,
      reason_code: decision.reasonCode,
      ...(decision.actor ? { actor: decision.actor } : {}),
      ...(decision.decidedAt ? { decided_at: decision.decidedAt } : {}),
    },
    procedure: {
      id: run.context.procedureId,
      version: run.context.procedureVersion,
    },
    trace_id: run.context.traceId,
    correlation_id: run.context.correlationId,
    causation_id: run.context.causationId,
    capture_policy: run.capturePolicy,
    completion_conditions: caseRecord.completionConditions.map((condition) => ({
      id: condition.id,
      statement: condition.statement,
      check_ids: condition.checkIds,
    })),
    timeline: run.timeline.map((event) => {
      const step = event.stepId
        ? run.steps.find((candidate) => candidate.id === event.stepId)
        : undefined;

      return {
        event_id: event.id,
        at: event.at,
        kind: event.kind,
        title: event.title,
        detail: event.detail,
        signal_id: run.context.signalId,
        case_id: run.context.caseId,
        run_id: run.context.runId,
        procedure_id: run.context.procedureId,
        procedure_version: run.context.procedureVersion,
        decision_id: run.context.decisionId,
        trace_id: run.context.traceId,
        correlation_id: run.context.correlationId,
        causation_id: event.causationId,
        ...(event.stepId ? { step_id: event.stepId } : {}),
        ...(step?.checkId ? { check_id: step.checkId } : {}),
        ...(event.reasonCode ? { reason_code: event.reasonCode } : {}),
      };
    }),
    steps: run.steps.map((step) => ({
      step_id: step.id,
      title: step.title,
      executor: step.executor,
      status: step.status,
      action: step.action,
      effect_ids: step.effectIds,
      ...(step.durationMs === undefined ? {} : { duration_ms: step.durationMs }),
      ...(step.retry === undefined ? {} : { retry: step.retry }),
      ...(step.checkId ? { check_id: step.checkId } : {}),
      ...(step.boundedOutput ? { bounded_output: step.boundedOutput } : {}),
      ...(step.execution
        ? { execution: stepExecutionExplanation(step.execution, modelById, packById) }
        : {}),
    })),
    checks: run.checks.map((check) => ({
      result_id: check.resultId,
      check_id: check.id,
      version: check.checkVersion,
      name: check.name,
      status: check.status,
      completion_condition_ids: check.completionConditionIds,
      proof: check.proofIds.map((proofId) => {
        const evidence = evidenceById.get(proofId);
        if (!evidence) {
          throw new Error(`Missing fixture Evidence: ${proofId}`);
        }
        return {
          id: evidence.id,
          digest: evidence.digest,
          availability: evidence.availability,
          sanitized: evidence.sanitized,
          truncated: evidence.truncated,
        };
      }),
      duration_ms: check.durationMs,
      reason_code: check.reasonCode,
      ...(check.feedbackSignalId ? { feedback_signal_id: check.feedbackSignalId } : {}),
    })),
    effects: run.effects.map((effect) => ({
      effect_id: effect.id,
      type: effect.type,
      summary: effect.summary,
      reversible: effect.reversible,
      ...(effect.files ? { files: effect.files } : {}),
    })),
    failures: run.failures.map((failure) => ({
      code: failure.code,
      category: failure.category,
      message: failure.message,
      retryable: failure.retryable,
      step_id: failure.stepId,
    })),
    reason_codes: [...reasonCodes],
    feedback_safety: {
      origin_run_id: fixture.feedbackGuard.originRunId,
      feedback_depth: fixture.feedbackGuard.feedbackDepth,
      maximum_depth: fixture.feedbackGuard.maximumDepth,
      deduplication_window: fixture.feedbackGuard.deduplicationWindow,
      rate_limit: fixture.feedbackGuard.rateLimit,
      circuit_breaker: fixture.feedbackGuard.circuitBreaker,
      mutation_authority: fixture.feedbackGuard.mutationAuthority,
    },
    diagnostics: {
      bundle_available: hasDiagnosticBundle,
      required_truth_record_count: hasDiagnosticBundle
        ? fixture.diagnosticBundle.requiredTruthRecordCount
        : derivedTruthRecordCount,
      optional_telemetry_record_count: hasDiagnosticBundle
        ? fixture.diagnosticBundle.optionalTelemetryRecordCount
        : 0,
      expires_at: hasDiagnosticBundle ? fixture.diagnosticBundle.expiresAt : null,
      redaction_count: hasDiagnosticBundle ? fixture.diagnosticBundle.redactions.length : 0,
      truncated_record_count: hasDiagnosticBundle
        ? fixture.diagnosticBundle.truncatedRecordCount
        : 0,
      payload_limit_bytes: fixture.diagnosticBundle.payloadLimitBytes,
      verbosity_changes_truth: false as const,
    },
  };
}
