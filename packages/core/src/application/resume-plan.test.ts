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
  CONTINUATION_OF,
  assertResumableNow,
  deriveResumePlan,
  requireRunToResume,
  restorableDelegation,
} from './resume-plan.js';
import { compileProcedure } from './procedure-plan.js';
import {
  AGENT_PROCEDURE,
  DELEGATION_PROCEDURE,
  OFFICIAL_PROCEDURE,
  PROPOSAL,
  WORKER_COMMAND,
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

/** The durable artifact a delegation step names once it has made a candidate. */
const CANDIDATE_ARTIFACT = {
  kind: 'git-bundle' as const,
  digest: `sha256:${'7'.repeat(64)}`,
  bytes: 512,
};

const PATCH_EVIDENCE: EvidenceReference = {
  evidenceId: 'ev-0123456789ac',
  digest: `sha256:${'8'.repeat(64)}`,
  kind: 'workspace-diff',
  bytes: 64,
  truncated: false,
  sanitized: false,
  availability: 'retained',
  retentionReason: 'explanation-context',
  producer: 'runner',
};

/** What a delegation step records once it has committed and stored a candidate. */
const DELEGATION_WITH_CANDIDATE = {
  workerRef: 'worker',
  brief: { briefId: 'project.stand-in', version: '1.0.0', digest: `sha256:${'3'.repeat(64)}` },
  workspace: {
    kind: 'standalone-clone',
    isolation: 'workspace-isolation-not-a-security-boundary',
    baseRevision: 'a'.repeat(40),
  },
  exitCode: 0,
  signal: null,
  timedOut: false,
  durationMs: 5,
  stdout: { ...PATCH_EVIDENCE, evidenceId: 'ev-0123456789ad', kind: 'worker-stdout' },
  stderr: { ...PATCH_EVIDENCE, evidenceId: 'ev-0123456789ae', kind: 'worker-stderr' },
  diff: {
    producer: 'runner',
    changedPaths: ['src/outbox.ts'],
    pathsTruncated: false,
    filesChanged: 1,
    insertions: 3,
    deletions: 1,
    patch: PATCH_EVIDENCE,
  },
  boundary: {
    producer: 'runner',
    excludes: '.continuity/',
    before: { head: 'a'.repeat(40), changedPaths: [], pathsTruncated: false },
    after: { head: 'a'.repeat(40), changedPaths: [], pathsTruncated: false },
    unchanged: true,
  },
  candidate: {
    producer: 'runner',
    originRunId: 'run-000000000001',
    commit: 'c'.repeat(40),
    ref: 'refs/heads/continuity/candidate/run-000000000001',
    artifact: CANDIDATE_ARTIFACT,
  },
} as unknown as NonNullable<RunStepCompletedData['delegationResult']>;

function delegationStep(overrides: Record<string, unknown> = {}): RunStepCompletedData {
  return step({
    stepId: 'delegate',
    stepIndex: 1,
    title: 'Delegate to the declared worker',
    executor: 'delegation',
    action: 'Delegate to the reviewed bound command "worker"',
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

describe('the continuation disposition table', () => {
  /**
   * ADR-0034 D-B: a step is resumable exactly when everything a later step needs
   * from it is on the record. Until 2026-07-31 the code said so as an allowlist
   * of four names; ADR-0048 D-C makes it a **total function** over the executor
   * set the Procedure schema declares, so a sixth kind fails to compile rather
   * than being admitted or refused by omission. The rule did not move — the
   * record did (`C07`'s artifact, `C08`'s idempotent arm).
   */
  it('gives every declared executor exactly one disposition, and the alias the same one', () => {
    expect(CONTINUATION_OF).toEqual({
      command: 'redone',
      check: 'redone',
      inference: 'replayed',
      agent: 'replayed',
      delegation: 'restored',
      publish: 'reconciled',
    });
    // The frozen alias is dispatched identically, here as everywhere else.
    expect(CONTINUATION_OF.agent).toBe(CONTINUATION_OF.inference);
  });

  /**
   * **The compiler carries the same rule this module decides by** (ADR-0050
   * D-H).
   *
   * `CompiledStep.continuation` is assigned from this table on the execution
   * side, and from `C11` this module classifies what a continuation restores and
   * replays by the same table rather than by an executor's name. Asserting they
   * agree is what stops the field and the rule from drifting into two answers —
   * and it is, honestly, the field's **only** reader: a resumption is decided
   * from a definition, because a read-only page cannot compile a plan.
   */
  it('carries onto the compiled step exactly what this table says', () => {
    // Every executor kind that can appear in one plan, so the assertion covers
    // the table rather than one row of it.
    for (const definition of [OFFICIAL_PROCEDURE, AGENT_PROCEDURE, DELEGATION_PROCEDURE]) {
      const compiled = compileProcedure({
        definition,
        commands: { ...PROPOSAL.commands, worker: WORKER_COMMAND },
        checks: () => undefined,
        consequence: 'so the Run cannot start',
      });
      expect(compiled.steps.length, definition.procedureId).toBeGreaterThan(0);
      for (const [index, step] of compiled.steps.entries()) {
        const declared = definition.steps[index];
        if (!declared) throw new Error('the compiled plan has a step the definition does not');
        expect(step.continuation, step.stepId).toBe(CONTINUATION_OF[declared.executor]);
      }
    }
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

  it('3. refuses a delegation the record cannot restore, with a sentence per absence', () => {
    // (a) The Run never reached its delegation step, so no candidate is on the
    //     record at all and a continuation would have to delegate again.
    const neverReached = refusal(() =>
      planFor(
        runState(
          { steps: [] },
          { procedureId: DELEGATION_PROCEDURE.procedureId, procedureVersion: '1.0.0' },
        ),
        DELEGATION_PROCEDURE,
      ),
    );
    expect(neverReached.message).toContain('did not reach');
    expect(neverReached.message).toContain('"delegate"');

    // (b) It reached it and recorded no candidate — because the Procedure
    //     publishes nothing, or because the worker changed nothing.
    const noCandidate = refusal(() =>
      planFor(
        runState(
          { steps: [delegationStep()] },
          { procedureId: DELEGATION_PROCEDURE.procedureId, procedureVersion: '1.0.0' },
        ),
        DELEGATION_PROCEDURE,
      ),
    );
    expect(noCandidate.message).toContain('no durable candidate');

    // (c) Two delegation steps: the tree an intermediate one left is on no
    //     record, so the steps between them would run against a tree they never
    //     saw (ADR-0048 D-D).
    const twice: ProcedureDefinition = {
      ...DELEGATION_PROCEDURE,
      steps: [
        DELEGATION_PROCEDURE.steps[0] as ProcedureDefinition['steps'][number],
        { ...(DELEGATION_PROCEDURE.steps[0] as { stepId: string }), stepId: 'delegate-again' },
        ...DELEGATION_PROCEDURE.steps.slice(1),
      ] as ProcedureDefinition['steps'],
    };
    const twiceRefusal = refusal(() =>
      planFor(
        runState(
          { steps: [delegationStep({ delegationResult: DELEGATION_WITH_CANDIDATE })] },
          { procedureId: twice.procedureId, procedureVersion: '1.0.0' },
        ),
        twice,
      ),
    );
    expect(twiceRefusal.message).toContain('2 delegation steps');

    // (d) An ambiguous record: two recorded steps under one declared step id.
    const ambiguous = refusal(() =>
      planFor(
        runState(
          {
            steps: [
              delegationStep({ delegationResult: DELEGATION_WITH_CANDIDATE }),
              delegationStep({ stepIndex: 2, delegationResult: DELEGATION_WITH_CANDIDATE }),
            ],
          },
          { procedureId: DELEGATION_PROCEDURE.procedureId, procedureVersion: '1.0.0' },
        ),
        DELEGATION_PROCEDURE,
      ),
    );
    expect(ambiguous.message).toContain('2 delegation steps carrying the step id');

    // The fact that is true, twice over: a Procedure of command, inference and
    // check carries its answers, and a delegation whose record names a candidate
    // is restored rather than refused.
    expect(() => planFor(runState())).not.toThrow();
    const restored = planFor(
      runState(
        { steps: [delegationStep({ delegationResult: DELEGATION_WITH_CANDIDATE })] },
        { procedureId: DELEGATION_PROCEDURE.procedureId, procedureVersion: '1.0.0' },
      ),
      DELEGATION_PROCEDURE,
    ).restored.get('delegate');
    expect(restored?.candidate.artifact.digest).toBe(CANDIDATE_ARTIFACT.digest);
    expect(restored?.from).toEqual({ runId: 'run-000000000001', stepIndex: 1 });
  });

  it('3b. offers the same verdict to a reader, so no page proposes what the command refuses', () => {
    // Rule 15's mechanism: one deciding function, two readers (ADR-0048 D-L).
    expect(
      restorableDelegation(
        runState({ steps: [delegationStep({ delegationResult: DELEGATION_WITH_CANDIDATE })] }),
      )?.stepId,
    ).toBe('delegate');
    expect(restorableDelegation(runState({ steps: [delegationStep()] }))).toBeNull();
    expect(restorableDelegation(runState({ steps: [] }))).toBeNull();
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
