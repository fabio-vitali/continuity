import type {
  Case,
  CheckResult,
  EvidenceReference,
  ProcedureDefinition,
  Run,
  RunStepCompletedData,
  StepExecution,
} from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { ContinuityError } from '../errors.js';
import type { CaseState, ProjectionState, RunState } from '../projection.js';
import { emptyProjection } from '../projection.js';
import {
  RESUMABLE_EXECUTORS,
  assertResumableNow,
  deriveResumePlan,
  requireRunToResume,
} from './resume-plan.js';
import {
  AGENT_PROCEDURE,
  DELEGATION_PROCEDURE,
  OFFICIAL_PROCEDURE,
  CASE as SAMPLE_CASE,
} from '../test-doubles.js';

/**
 * The resume plan, decided from the record alone.
 *
 * Every decision here is a pure function over the projection, which is what
 * makes guard 17's claim checkable rather than promised: nothing below reaches a
 * file, a command, a provider or an evidence payload, because the module it
 * tests cannot name one.
 *
 * Each decision is asserted **twice** — once where its fact is true and once
 * where it is false — because an assertion that cannot be shown to fail is
 * decoration.
 */

const PROCEDURE_DIGEST = `sha256:${'a'.repeat(64)}`;
const GROUNDING_DIGEST = `sha256:${'b'.repeat(64)}`;
const TEST_CHECK_DIGEST = `sha256:${'c'.repeat(64)}`;

const ANSWER_EVIDENCE: EvidenceReference = {
  evidenceId: 'ev-0123456789ab',
  digest: `sha256:${'4'.repeat(64)}`,
  kind: 'agent-answer',
  bytes: 44,
  truncated: false,
  sanitized: false,
  availability: 'retained',
  retentionReason: 'required-by-completion-rule',
};

const EXECUTION: StepExecution = {
  modelId: 'recorded.no-model-invoked',
  effort: 'low',
  selectedBy: 'policy',
  justification: 'Quoting names out of a bounded report needs the cheapest model.',
  composedContext: {
    objective: 'Name the assertions that bear on this Case.',
    scopeAreaIds: [],
    packs: [],
    included: [{ type: 'case-outcome', label: "The Case's intended outcome", bytes: 42 }],
    excluded: [{ label: "The project's source files", reason: 'Excluded by default.' }],
    estTokens: 11,
    rationale: 'No Context Pack exists in this version.',
  },
};

/**
 * A `run.step.completed` record, in the shape the projection hands back.
 *
 * The overrides are deliberately loose: several assertions below stage a record
 * the current contract would refuse — an answer under a shape the definition
 * does not declare, an answer whose contents no longer validate — because that
 * is exactly what a resumption has to refuse rather than trust.
 */
function step(overrides: Record<string, unknown> = {}): RunStepCompletedData {
  return {
    runId: 'run-000000000001',
    caseId: SAMPLE_CASE.caseId,
    stepId: 'run-declared-test',
    stepIndex: 1,
    title: 'Run the declared test command',
    executor: 'command',
    status: 'passed',
    action: 'npm test',
    startedAt: '2026-07-29T10:00:00.000Z',
    durationMs: 3,
    effects: [
      {
        effectId: 'eff-000000000001',
        type: 'none',
        summary: 'No effect: the Procedure declares no mutation.',
        reversible: true,
      },
    ],
    ...overrides,
  } as RunStepCompletedData;
}

function inferenceStep(overrides: Record<string, unknown> = {}): RunStepCompletedData {
  return step({
    stepId: 'name-verifying-tests',
    stepIndex: 2,
    title: 'Name the assertions that bear on the intended outcome',
    executor: 'inference',
    action: 'Answer one objective from the evidence given.',
    execution: EXECUTION,
    agentResult: {
      answerRef: 'cited-assertions',
      answer: { citedAssertions: ['orders outbox dispatches once'] },
      answerEvidence: ANSWER_EVIDENCE,
    },
    ...overrides,
  });
}

function runState(overrides: Partial<RunState> = {}, record: Partial<Run> = {}): RunState {
  const run: Run = {
    runId: 'run-000000000001',
    caseId: SAMPLE_CASE.caseId,
    attempt: 1,
    procedureId: AGENT_PROCEDURE.procedureId,
    procedureVersion: AGENT_PROCEDURE.version,
    procedureDigest: PROCEDURE_DIGEST,
    resolvedChecks: [
      {
        checkId: 'official.citations-are-grounded',
        version: '1.0.0',
        digest: GROUNDING_DIGEST,
      },
    ],
    execution: 'interrupted',
    verification: 'pending',
    sourceRevision: { head: 'a'.repeat(40), dirty: false },
    startedAt: '2026-07-29T10:00:00.000Z',
    startedBy: 'human:fabio',
    decisionId: 'dec-000000000001',
    signalId: 'sig-000000000001',
    traceId: '0af7651916cd43dd8448eb211c80319c',
    correlationId: 'corr-1',
    causationId: 'corr-1',
    ...record,
  };
  return {
    record: run,
    execution: run.execution,
    verification: run.verification,
    steps: [step(), inferenceStep()],
    checkResults: [] as readonly CheckResult[],
    endedAt: '2026-07-29T10:05:00.000Z',
    failure: null,
    ...overrides,
  };
}

function caseState(record: Partial<Case> = {}): CaseState {
  return {
    record: { ...SAMPLE_CASE, ...record },
    acceptance: 'accepted',
    lifecycle: record.lifecycle ?? 'open',
    runIds: ['run-000000000001'],
    decisionIds: ['dec-000000000001'],
    completion: null,
  };
}

function projectionWith(run: RunState): ProjectionState {
  return { ...emptyProjection, runs: new Map([[run.record.runId, run]]) };
}

/** The one `inference` step the agent Procedure declares. */
function inferenceDefinitionStep() {
  const declared = AGENT_PROCEDURE.steps.find((entry) => entry.executor === 'inference');
  if (!declared) throw new Error('the agent Procedure declares an inference step');
  return declared;
}

const CHECK_DIGESTS = new Map([
  ['official.citations-are-grounded@1.0.0', GROUNDING_DIGEST],
  ['official.declared-test-passes@1.0.0', TEST_CHECK_DIGEST],
]);

function planFor(
  run: RunState,
  definition: ProcedureDefinition = AGENT_PROCEDURE,
  digest = PROCEDURE_DIGEST,
  checkDigests: ReadonlyMap<string, string> = CHECK_DIGESTS,
) {
  return deriveResumePlan({ run, procedure: { definition, digest }, checkDigests });
}

/** Every refusal is a usage error: nothing ran, and nothing was recorded. */
function refusal(body: () => unknown): ContinuityError {
  try {
    body();
  } catch (error) {
    if (error instanceof ContinuityError) return error;
    throw error;
  }
  throw new Error('expected a refusal, and nothing was thrown');
}

describe('the executor allowlist', () => {
  /**
   * D-B: a step is resumable exactly when everything a later step needs from it
   * is on the record. The code says so as an allowlist rather than a list of
   * refused executors, so a future executor refuses **by default** rather than
   * by somebody remembering to add it.
   */
  it('is an allowlist of exactly the four names a resumption carries or redoes', () => {
    expect([...RESUMABLE_EXECUTORS]).toEqual(['command', 'check', 'inference', 'agent']);
  });
});

describe('the plan a resumption derives from the record', () => {
  it('replays every recorded inference answer, naming the Run and index it came from', () => {
    const plan = planFor(runState());
    expect(plan.resumesRunId).toBe('run-000000000001');
    expect(plan.caseId).toBe(SAMPLE_CASE.caseId);
    expect(plan.procedureId).toBe(AGENT_PROCEDURE.procedureId);
    expect(plan.procedureVersion).toBe(AGENT_PROCEDURE.version);
    expect([...plan.replayed.keys()]).toEqual(['name-verifying-tests']);

    const replayed = plan.replayed.get('name-verifying-tests');
    expect(replayed?.from).toEqual({ runId: 'run-000000000001', stepIndex: 2 });
    // The prior Run's execution object travels verbatim: the execution being
    // recorded IS the prior Run's execution, and inventing a new one would claim
    // a model was consulted.
    expect(replayed?.execution).toEqual(EXECUTION);
    expect(replayed?.answer).toEqual({ citedAssertions: ['orders outbox dispatches once'] });
    expect(replayed?.answerEvidence).toEqual(ANSWER_EVIDENCE);
  });

  /**
   * The command step is in the plan's Procedure and is deliberately **not** in
   * the plan: a command is re-run, always, because its report is git-ignored
   * local evidence and the tree it wrote is nowhere on the record.
   */
  it('carries no command step, no check step, and no Check result', () => {
    const plan = planFor(
      runState({
        steps: [
          step(),
          inferenceStep(),
          step({ stepId: 'evaluate-citations', stepIndex: 3, executor: 'check' }),
        ],
      }),
    );
    expect([...plan.replayed.keys()]).toEqual(['name-verifying-tests']);
    expect(JSON.stringify(plan)).not.toContain('checkResultId');
  });

  /**
   * A step the definition declares and the record never reached is simply not in
   * the plan: the resumed Run asks its declared source for it, exactly as an
   * ordinary Run does. It is not a refusal — it is the ordinary case, and it is
   * why a resumption is a continuation rather than a replay of everything.
   */
  it('leaves a declared step the record never reached out of the plan', () => {
    const twoAnswers: ProcedureDefinition = {
      ...AGENT_PROCEDURE,
      steps: [
        ...AGENT_PROCEDURE.steps,
        { ...inferenceDefinitionStep(), stepId: 'name-them-again' },
      ],
    };
    const plan = planFor(runState(), twoAnswers);
    // The record reached the first and never the second.
    expect([...plan.replayed.keys()]).toEqual(['name-verifying-tests']);
  });
});

describe('the eight refusals, each by name', () => {
  it('1. refuses a Run id the record does not carry', () => {
    const error = refusal(() => requireRunToResume(emptyProjection, 'run-ffffffffffff'));
    expect(error.exitCode).toBe(2);
    expect(error.message).toContain('run-ffffffffffff');
    expect(error.message).toContain('continuity list runs');
    // The fact that is true: a Run the record does carry is returned.
    const run = runState();
    expect(requireRunToResume(projectionWith(run), run.record.runId)).toBe(run);
  });

  it('2. refuses a Run that is not interrupted, in three distinct sentences', () => {
    const succeeded = refusal(() =>
      assertResumableNow(
        runState({ execution: 'succeeded' }, { execution: 'succeeded' }),
        caseState(),
      ),
    );
    expect(succeeded.message).toContain('succeeded');
    expect(succeeded.message).toContain('fresh attempt');

    const failed = refusal(() =>
      assertResumableNow(
        runState(
          {
            execution: 'failed',
            failure: {
              reasonCode: 'command-failed',
              message: 'The declared command exited 1.',
              stepId: 'run-declared-test',
            },
          },
          { execution: 'failed' },
        ),
        caseState(),
      ),
    );
    // A failed Run failed for a reason, and continuing it would skip the reason.
    expect(failed.message).toContain('command-failed');
    expect(failed.message).toContain('reason');

    const pending = refusal(() =>
      assertResumableNow(runState({ execution: 'pending' }, { execution: 'pending' }), caseState()),
    );
    expect(pending.message).toContain('still be executing');

    // The three sentences are three: no two of them are the same text.
    const messages = new Set([succeeded.message, failed.message, pending.message]);
    expect(messages.size).toBe(3);

    // The fact that is true: an interrupted Run of an open Case passes.
    expect(() => assertResumableNow(runState(), caseState())).not.toThrow();
  });

  it('3. refuses a Procedure declaring a step outside the allowlist, naming the step', () => {
    const delegating = refusal(() =>
      planFor(
        runState({}, { procedureId: DELEGATION_PROCEDURE.procedureId, procedureVersion: '1.0.0' }),
        DELEGATION_PROCEDURE,
      ),
    );
    expect(delegating.message).toContain('delegation');
    expect(delegating.message).toContain('"delegate"');
    expect(delegating.message).toContain('standalone clone');

    const publishing: ProcedureDefinition = {
      ...DELEGATION_PROCEDURE,
      steps: [
        ...DELEGATION_PROCEDURE.steps,
        { stepId: 'publish-candidate', title: 'Publish the candidate', executor: 'publish' },
      ],
    };
    const publishingRefusal = refusal(() =>
      planFor(runState({}, { procedureId: publishing.procedureId }), publishing),
    );
    // The delegation step comes first in the Procedure, and a publish step
    // structurally requires one before it — so the delegation refusal is what a
    // publishing Procedure earns, and the publish half is unreachable by
    // construction rather than by a second check.
    expect(publishingRefusal.message).toContain('delegation');

    const publishOnly: ProcedureDefinition = {
      ...OFFICIAL_PROCEDURE,
      steps: [
        ...OFFICIAL_PROCEDURE.steps.filter((declared) => declared.executor === 'command'),
        { stepId: 'publish-candidate', title: 'Publish the candidate', executor: 'publish' },
      ],
    };
    const publishRefusal = refusal(() => planFor(runState({ steps: [step()] }), publishOnly));
    expect(publishRefusal.message).toContain('publish');
    expect(publishRefusal.message).toContain('outside this machine');

    // The fact that is true: a Procedure of command, inference and check passes.
    expect(() => planFor(runState())).not.toThrow();
  });

  it('4. refuses definition drift, naming which definition and both digests', () => {
    const moved = `sha256:${'9'.repeat(64)}`;
    const procedureDrift = refusal(() => planFor(runState(), AGENT_PROCEDURE, moved));
    expect(procedureDrift.message).toContain(PROCEDURE_DIGEST);
    expect(procedureDrift.message).toContain(moved);
    expect(procedureDrift.message).toContain(AGENT_PROCEDURE.procedureId);

    const checkDrift = refusal(() =>
      planFor(
        runState(),
        AGENT_PROCEDURE,
        PROCEDURE_DIGEST,
        new Map([['official.citations-are-grounded@1.0.0', moved]]),
      ),
    );
    expect(checkDrift.message).toContain('official.citations-are-grounded');
    expect(checkDrift.message).toContain(GROUNDING_DIGEST);
    expect(checkDrift.message).toContain(moved);

    // A Check the Run pinned that no longer resolves at all is drift too, and
    // says so rather than passing silently.
    const absent = refusal(() => planFor(runState(), AGENT_PROCEDURE, PROCEDURE_DIGEST, new Map()));
    expect(absent.message).toContain('official.citations-are-grounded');

    // The fact that is true: identical digests pass.
    expect(() => planFor(runState())).not.toThrow();
  });

  it('5. refuses a replayed answer that does not match the declared shape', () => {
    const wrongRef = refusal(() =>
      planFor(
        runState({
          steps: [
            step(),
            inferenceStep({
              agentResult: {
                answerRef: 'something-else',
                answer: { citedAssertions: [] },
                answerEvidence: ANSWER_EVIDENCE,
              },
            }),
          ],
        }),
      ),
    );
    expect(wrongRef.message).toContain('cited-assertions');
    expect(wrongRef.message).toContain('name-verifying-tests');

    const wrongShape = refusal(() =>
      planFor(
        runState({
          steps: [
            step(),
            inferenceStep({
              agentResult: {
                answerRef: 'cited-assertions',
                answer: { citedAssertions: ['a', 'b', 'c', 'd', 'e', 'f'] },
                answerEvidence: ANSWER_EVIDENCE,
              },
            }),
          ],
        }),
      ),
    );
    expect(wrongShape.message).toContain('name-verifying-tests');

    // The refusal never echoes the answer back, exactly as the live path's does.
    expect(wrongShape.message).not.toContain('"a"');

    // The fact that is true: the recorded answer matches, and passes.
    expect(() => planFor(runState())).not.toThrow();
  });

  it('6. refuses a Case that is no longer open', () => {
    const completed = refusal(() =>
      assertResumableNow(runState(), caseState({ lifecycle: 'completed' })),
    );
    expect(completed.message).toContain(SAMPLE_CASE.caseId);
    expect(completed.message).toContain('new Case');

    // A Run whose Case is absent from the record is the same refusal's harder
    // form: there is nothing to continue work on.
    const missing = refusal(() => assertResumableNow(runState(), undefined));
    expect(missing.message).toContain(SAMPLE_CASE.caseId);

    expect(() => assertResumableNow(runState(), caseState())).not.toThrow();
  });

  it('7. refuses an ambiguous record rather than guessing which answer to carry', () => {
    const ambiguous = refusal(() =>
      planFor(
        runState({
          steps: [step(), inferenceStep(), inferenceStep({ stepIndex: 3 })],
        }),
      ),
    );
    expect(ambiguous.message).toContain('name-verifying-tests');
    expect(ambiguous.message).toContain('2');

    expect(() => planFor(runState())).not.toThrow();
  });

  it('8. refuses a Run with nothing a resumption can carry, printing the fresh-attempt line', () => {
    const nothing = refusal(() =>
      planFor(
        runState(
          { steps: [step()] },
          {
            procedureId: OFFICIAL_PROCEDURE.procedureId,
            procedureVersion: OFFICIAL_PROCEDURE.version,
            resolvedChecks: [
              {
                checkId: 'official.declared-test-passes',
                version: '1.0.0',
                digest: TEST_CHECK_DIGEST,
              },
            ],
          },
        ),
        OFFICIAL_PROCEDURE,
        PROCEDURE_DIGEST,
        new Map([['official.declared-test-passes@1.0.0', TEST_CHECK_DIGEST]]),
      ),
    );
    expect(nothing.message).toContain('Nothing on this Run’s record can be carried forward');
    expect(nothing.message).toContain('A fresh attempt is the same act, and it is the act.');
    expect(nothing.message).toContain(
      `continuity run start --case ${SAMPLE_CASE.caseId} --procedure ` +
        `${OFFICIAL_PROCEDURE.procedureId}@${OFFICIAL_PROCEDURE.version}`,
    );
    expect(nothing.exitCode).toBe(2);

    // The fact that is true: a Run whose record carries an answer does not refuse.
    expect(() => planFor(runState())).not.toThrow();
  });
});

describe('what a plan may never carry', () => {
  /**
   * D-A cuts 3 and 4, as a property rather than a promise. The plan's own shape
   * has nowhere to put a command's report or a Check's verdict, so carrying one
   * is not a mistake somebody could make — it is a field that does not exist.
   */
  it('has no field for a command report, a Check result, or a verification', () => {
    const plan = planFor(
      runState({
        steps: [
          step({
            commandResult: {
              exitCode: 0,
              signal: null,
              timedOut: false,
              stdout: ANSWER_EVIDENCE,
              stderr: ANSWER_EVIDENCE,
            },
          }),
          inferenceStep(),
          step({ stepId: 'evaluate-citations', stepIndex: 3, executor: 'check' }),
        ],
        checkResults: [
          {
            resultId: 'chk-000000000001',
            checkId: 'official.citations-are-grounded',
            version: '1.0.0',
            digest: GROUNDING_DIGEST,
            name: 'grounded',
            status: 'passed',
            completionConditionIds: ['declared-test'],
            params: {},
            proof: [ANSWER_EVIDENCE],
            durationMs: 1,
            reasonCode: 'check-passed',
            detail: 'every citation is in the report',
          },
        ],
      }),
    );
    const serialized = JSON.stringify(plan);
    expect(serialized).not.toContain('chk-000000000001');
    expect(serialized).not.toContain('commandResult');
    expect(serialized).not.toContain('check-passed');
    expect(serialized).not.toContain('verification');
  });
});
