import { readFileSync } from 'node:fs';

import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';

import { createFixtureRunExplanation } from './run-explanation.js';
import { studioFixture } from './studio-fixture.js';

describe('Studio fixture contract', () => {
  it('correlates every Run across the public identity chain', () => {
    for (const run of studioFixture.runs) {
      expect(run.context.signalId).toBe(run.signalId);
      expect(run.context.caseId).toBe(run.caseId);
      expect(run.context.runId).toBe(run.id);
      expect(run.context.procedureId).toBe(run.procedureId);
      expect(run.context.procedureVersion).toBe(run.procedureVersion);
      expect(run.context.decisionId).toBe(run.decisionId);
      expect(run.context.traceId).toMatch(/^[0-9a-f]{32}$/);
      expect(run.context.correlationId.length).toBeGreaterThan(8);
    }
  });

  it('never grants mutation authority to a Signal or feedback guard', () => {
    expect(studioFixture.signals.every((signal) => signal.mutationAuthority === false)).toBe(true);
    expect(studioFixture.feedbackGuard.mutationAuthority).toBe(false);
  });

  it('keeps product truth invariant across presentation verbosity', () => {
    const levels = ['quiet', 'normal', 'detailed', 'diagnostic'] as const;
    const snapshots = levels.map((presentationVerbosity) => {
      const presentationState = {
        ...studioFixture,
        diagnosticBundle: {
          ...studioFixture.diagnosticBundle,
          presentationVerbosity,
        },
      };

      return JSON.stringify({
        cases: presentationState.cases,
        runs: presentationState.runs,
        decisions: presentationState.decisions,
        evidence: presentationState.evidence,
        requiredTruthRecordCount: presentationState.diagnosticBundle.requiredTruthRecordCount,
        capturePolicy: presentationState.diagnosticBundle.capturePolicy,
      });
    });

    expect(new Set(snapshots)).toHaveLength(1);
    expect(levels).toHaveLength(4);
  });

  it('documents redaction, expiry, and feedback circuit breaking', () => {
    expect(studioFixture.diagnosticBundle.redactions.length).toBeGreaterThan(0);
    expect(studioFixture.diagnosticBundle.expiresAt).toBeTruthy();
    expect(studioFixture.diagnosticBundle.estimatedBytes).toBeLessThanOrEqual(
      studioFixture.diagnosticBundle.payloadLimitBytes,
    );
    expect(studioFixture.diagnosticBundle.truncatedRecordCount).toBeGreaterThan(0);
    expect(studioFixture.feedbackGuard.maximumDepth).toBeGreaterThan(
      studioFixture.feedbackGuard.feedbackDepth,
    );
    expect(studioFixture.feedbackGuard.circuitBreaker).toBe('closed');
  });

  it('keeps causal entities and Run timelines chronologically coherent', () => {
    for (const caseRecord of studioFixture.cases) {
      const causingSignals = caseRecord.signalIds.flatMap((id) => {
        const signal = studioFixture.signals.find((candidate) => candidate.id === id);
        return signal ? [signal] : [];
      });
      expect(causingSignals).toHaveLength(caseRecord.signalIds.length);

      const earliestSignalTime = Math.min(
        ...causingSignals.map((signal) => Date.parse(signal.receivedAt)),
      );
      expect(Date.parse(caseRecord.createdAt)).toBeGreaterThanOrEqual(earliestSignalTime);

      for (const runId of caseRecord.runIds) {
        const run = studioFixture.runs.find((candidate) => candidate.id === runId);
        expect(run).toBeDefined();
        if (run?.startedAt) {
          expect(Date.parse(run.startedAt)).toBeGreaterThanOrEqual(
            Date.parse(caseRecord.createdAt),
          );
        }
      }

      for (const condition of caseRecord.completionConditions) {
        expect(condition.checkIds.every((checkId) => caseRecord.checkIds.includes(checkId))).toBe(
          true,
        );
      }

      for (const decisionId of caseRecord.decisionIds) {
        expect(studioFixture.decisions.some((decision) => decision.id === decisionId)).toBe(true);
      }
    }

    for (const run of studioFixture.runs) {
      const eventTimes = run.timeline.map((event) => Date.parse(event.at));
      expect(eventTimes).toEqual([...eventTimes].sort((left, right) => left - right));
      expect(
        studioFixture.cases.find((caseRecord) => caseRecord.id === run.caseId)?.decisionIds,
      ).toContain(run.decisionId);

      const caseRecord = studioFixture.cases.find((candidate) => candidate.id === run.caseId);
      for (const check of run.checks) {
        for (const conditionId of check.completionConditionIds) {
          const condition = caseRecord?.completionConditions.find(
            (candidate) => candidate.id === conditionId,
          );
          expect(condition?.checkIds).toContain(check.id);
        }
      }
    }
  });

  it('orders the activity feed newest first', () => {
    const activityTimes = studioFixture.activity.map((item) => Date.parse(item.at));
    expect(activityTimes).toEqual([...activityTimes].sort((left, right) => right - left));
  });

  it('uses complete SHA-256 content addresses for evidence', () => {
    for (const evidence of studioFixture.evidence) {
      expect(evidence.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
      expect(evidence.retained).toBe(evidence.availability === 'retained');
      expect(evidence.retentionReason).toBeTruthy();
    }

    const unavailableProof = studioFixture.evidence.find((evidence) => !evidence.retained);
    expect(unavailableProof?.availability).toBe('not-retained');
    expect(unavailableProof?.truncated).toBe(true);
  });

  it('uses unique Check result identities for feedback causation', () => {
    const resultIds = studioFixture.runs.flatMap((run) =>
      run.checks.map((check) => check.resultId),
    );
    expect(new Set(resultIds).size).toBe(resultIds.length);
    expect(resultIds).toContain(
      studioFixture.signals.find((signal) => signal.id === 'SIG-1048')?.causationId,
    );
    expect(studioFixture.runs.find((run) => run.id === 'RUN-42-A')?.context.causationId).toBe(
      'SIG-1048',
    );
  });

  it('models Case and Project Profile reviews as durable Decisions', () => {
    const caseRecord = studioFixture.cases.find((candidate) => candidate.id === 'CASE-42');
    const acceptance = studioFixture.decisions.find(
      (decision) =>
        decision.kind === 'case-acceptance' && caseRecord?.decisionIds.includes(decision.id),
    );
    expect(acceptance?.status).toBe('approved');
    expect(Date.parse(acceptance?.decidedAt ?? '')).toBeLessThan(
      Date.parse(studioFixture.runs.find((run) => run.id === 'RUN-42-0')?.startedAt ?? ''),
    );

    const profileReview = studioFixture.decisions.find(
      (decision) => decision.id === studioFixture.project.proposedDiffDecisionId,
    );
    expect(profileReview?.kind).toBe('profile-change');
    expect(profileReview?.status).toBe('pending');

    for (const decision of studioFixture.decisions) {
      expect(decision.target.id).toBeTruthy();
      expect(decision.basis.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(decision.scope.length).toBeGreaterThan(0);
      expect(decision.requestedBy).toBeTruthy();
    }
  });

  it('validates the shared structured Run explanation contract', () => {
    const schema = JSON.parse(
      readFileSync(new URL('../schemas/run-explanation.schema.json', import.meta.url), 'utf8'),
    );
    const common = JSON.parse(
      readFileSync(new URL('../schemas/common.schema.json', import.meta.url), 'utf8'),
    );
    const ajv = new Ajv2020({ strict: true });
    ajv.addSchema(common);
    const validate = ajv.compile(schema);
    const explanation = createFixtureRunExplanation(studioFixture, 'RUN-42-0');
    const pendingExplanation = createFixtureRunExplanation(studioFixture, 'RUN-42-A');

    expect(validate(explanation), JSON.stringify(validate.errors)).toBe(true);
    expect(validate(pendingExplanation), JSON.stringify(validate.errors)).toBe(true);
    expect(explanation.diagnostics.bundle_available).toBe(true);
    expect(pendingExplanation.diagnostics).toMatchObject({
      bundle_available: false,
      expires_at: null,
      optional_telemetry_record_count: 0,
      redaction_count: 0,
      truncated_record_count: 0,
    });
    expect(
      explanation.timeline.every(
        (event) =>
          event.signal_id === explanation.signal_id &&
          event.case_id === explanation.case_id &&
          event.run_id === explanation.run_id &&
          event.procedure_id === explanation.procedure.id &&
          event.decision_id === explanation.decision.id,
      ),
    ).toBe(true);
  });

  it('references only catalogued models and keeps the cheapest at costRelative 1', () => {
    const modelIds = new Set(studioFixture.modelCatalog.map((model) => model.id));
    expect(modelIds.size).toBe(studioFixture.modelCatalog.length);
    expect(Math.min(...studioFixture.modelCatalog.map((model) => model.costRelative))).toBe(1);

    for (const run of studioFixture.runs) {
      for (const step of run.steps) {
        if (!step.execution) continue;
        expect(modelIds.has(step.execution.modelId)).toBe(true);
        expect(step.execution.justification.length).toBeGreaterThan(0);
      }
    }
  });

  it('reviews project Context Packs like Facts and never composes an unreviewed one', () => {
    const packById = new Map(studioFixture.contextPacks.map((pack) => [pack.id, pack]));
    for (const pack of studioFixture.contextPacks) {
      if (pack.layer !== 'project') continue;
      expect(pack.areaId).toBeTruthy();
      expect(typeof pack.confidence).toBe('number');
      expect(typeof pack.reviewed).toBe('boolean');
    }

    const unreviewedIds = new Set(
      studioFixture.contextPacks
        .filter((pack) => pack.layer === 'project' && pack.reviewed === false)
        .map((pack) => pack.id),
    );
    expect(unreviewedIds.size).toBeGreaterThan(0);

    for (const run of studioFixture.runs) {
      for (const step of run.steps) {
        const composed = step.execution?.composedContext;
        if (!composed) continue;
        for (const packRef of composed.packs) {
          expect(unreviewedIds.has(packRef.id)).toBe(false);
          const pack = packById.get(packRef.id);
          expect(pack).toBeDefined();
          expect(packRef.digest).toBe(pack?.digest); // pinned at compose
          expect(packRef.layer).toBe(pack?.layer);
        }
      }
    }
  });

  it('models escalation to more power as a new Run, not an execution history', () => {
    const first = studioFixture.runs.find((run) => run.id === 'RUN-42-0');
    const escalated = studioFixture.runs.find((run) => run.id === 'RUN-42-A');
    expect(escalated?.priorRunId).toBe('RUN-42-0');
    expect(first?.priorRunId).toBeUndefined();

    const firstAgentSteps = (first?.steps ?? []).filter((step) => step.executor === 'inference');
    const escalatedAgentSteps = (escalated?.steps ?? []).filter(
      (step) => step.executor === 'inference',
    );
    expect(firstAgentSteps.every((step) => step.execution && !step.execution.escalated)).toBe(true);
    expect(escalatedAgentSteps.every((step) => step.execution?.escalated === true)).toBe(true);

    const costOf = (modelId: string | undefined) =>
      studioFixture.modelCatalog.find((model) => model.id === modelId)?.costRelative ?? 0;
    const firstPeak = Math.max(...firstAgentSteps.map((step) => costOf(step.execution?.modelId)));
    const escalatedPeak = Math.max(
      ...escalatedAgentSteps.map((step) => costOf(step.execution?.modelId)),
    );
    expect(escalatedPeak).toBeGreaterThan(firstPeak);
  });

  it('resolves every recipe reference and template default against the catalog and packs', () => {
    const packIds = new Set(studioFixture.contextPacks.map((pack) => pack.id));
    const modelIds = new Set(studioFixture.modelCatalog.map((model) => model.id));
    const recipeIds = new Set(studioFixture.contextRecipes.map((recipe) => recipe.id));

    for (const recipe of studioFixture.contextRecipes) {
      for (const packRef of recipe.packRefs) {
        expect(packIds.has(packRef)).toBe(true);
      }
    }
    for (const procedure of studioFixture.procedures) {
      for (const step of procedure.steps) {
        if (step.recipeRef) expect(recipeIds.has(step.recipeRef)).toBe(true);
        if (step.modelDefault?.modelId) expect(modelIds.has(step.modelDefault.modelId)).toBe(true);
      }
    }
  });

  it('exposes resolved per-step execution and the escalation chain in the Run explanation', () => {
    const explanation = createFixtureRunExplanation(studioFixture, 'RUN-42-A');
    expect(explanation.prior_run_id).toBe('RUN-42-0');

    const steps = explanation.steps as unknown as Array<{
      execution?: {
        model: { id: string; cost_relative: number };
        escalated?: boolean;
        redaction: { contains_model_reasoning: boolean; sanitized: boolean };
        composed_context?: { packs: unknown[]; est_tokens: number };
      };
    }>;
    const executions = steps.flatMap((step) => (step.execution ? [step.execution] : []));
    expect(executions.length).toBeGreaterThan(0);
    for (const execution of executions) {
      expect(execution.model.id).toBeTruthy();
      expect(execution.redaction.contains_model_reasoning).toBe(false);
      expect(execution.redaction.sanitized).toBe(true);
    }
  });

  it('models consolidation at completion as an authority-free, human-gated proposal', () => {
    const completed = studioFixture.cases.find((item) => item.id === 'CASE-40');
    expect(completed?.stage).toBe('complete');

    // Completion is justified solely by the Case's own Checks and Proof.
    const completedRun = studioFixture.runs.find((run) => run.id === 'RUN-40-A');
    expect(completedRun?.status).toBe('complete');
    expect(completedRun?.checks.every((check) => check.status === 'passed')).toBe(true);
    expect(completedRun?.checks.flatMap((check) => check.proofIds).length).toBeGreaterThan(0);
    expect(completedRun?.failures).toHaveLength(0);

    // The post-completion learning Signal never carries mutation authority.
    const learningSignal = studioFixture.signals.find((signal) => signal.id === 'SIG-40-LEARN');
    expect(learningSignal?.mutationAuthority).toBe(false);
    expect(learningSignal?.type).toBe('run.feedback');
    expect(completed?.signalIds).toContain('SIG-40-LEARN');
    expect(
      completed?.relationships.some(
        (relationship) =>
          relationship.type === 'feedback-from' && relationship.targetId === 'SIG-40-LEARN',
      ),
    ).toBe(true);

    // The promotion stays a pending, human-floor Decision; nothing is applied.
    const promotion = studioFixture.decisions.find((decision) => decision.id === 'DEC-PROMO-40');
    expect(promotion?.kind).toBe('promotion');
    expect(promotion?.status).toBe('pending');
    expect(promotion?.actor).toBeUndefined();
    expect(promotion?.decidedAt).toBeUndefined();
    expect(completed?.decisionIds).toContain('DEC-PROMO-40');

    // The exemplar re-pin names its target honestly and stays a labeled suggestion.
    expect(promotion?.target.type).toBe('context-pack');
    const targetPack = studioFixture.contextPacks.find((pack) => pack.id === promotion?.target.id);
    expect(targetPack).toBeDefined();
    expect(targetPack?.sourceRef).toBeTruthy();
    expect(promotion?.summary).not.toMatch(/confidence 1(\.0)?\b/);

    // The drift it reacts to is real: a completed Run changed the pinned exemplar's file.
    const pinnedPath = targetPack?.sourceRef?.split('@')[0];
    const completedChangedFiles = studioFixture.runs
      .filter((run) => run.status === 'complete')
      .flatMap((run) => run.effects.flatMap((effect) => effect.files ?? []));
    expect(pinnedPath).toBeTruthy();
    expect(completedChangedFiles).toContain(pinnedPath);

    // The promotion is never part of what justified completion.
    expect(
      completed?.completionConditions.flatMap((condition) => condition.checkIds),
    ).not.toContain('DEC-PROMO-40');
    expect(completed?.checkIds).not.toContain('DEC-PROMO-40');
  });

  it('validates every Signal CloudEvents-compatible envelope', () => {
    const schema = JSON.parse(
      readFileSync(new URL('../schemas/signal.schema.json', import.meta.url), 'utf8'),
    );
    // The envelope references the shared definitions since 0.6.0: its `data`
    // may carry the external reference a poll observed (ADR-0028 D-D), defined
    // once in `common` and shared with the accepted record.
    const common = JSON.parse(
      readFileSync(new URL('../schemas/common.schema.json', import.meta.url), 'utf8'),
    );
    const ajv = new Ajv2020({ strict: true });
    addFormats(ajv);
    ajv.addSchema(common);
    const validate = ajv.compile(schema);

    for (const signal of studioFixture.signals) {
      expect(validate(signal.envelope), JSON.stringify(validate.errors)).toBe(true);
      expect(signal.envelope.id).toBe(signal.id);
      expect(signal.envelope.time).toBe(signal.receivedAt);
      expect(signal.envelope.correlationid).toBe(signal.correlationId);
      expect(signal.envelope.causationid).toBe(signal.causationId);
      expect(signal.envelope.data.mutation_authority).toBe(false);
    }
  });
});
