import type {
  AgentAnswer,
  EvidenceReference,
  ProcedureDefinition,
  Run,
  RunStepCompletedData,
  StepExecution,
} from '@continuity/contracts/runtime';
import {
  isInferenceStep,
  SchemaValidationError,
  toRecord,
  validateRecord,
} from '@continuity/contracts/runtime';

import { UsageError } from '../errors.js';
import type { CaseState, ProjectionState, RunState } from '../projection.js';

/**
 * What a resumption carries, decided from the record and from nothing else.
 *
 * **The rule, and everything here is derived from it (ADR-0034 D-B):**
 *
 * > A step is resumable exactly when everything a later step needs from it is
 * > on the record.
 *
 * It sorts all five executors without a special case:
 *
 * | Executor    | What a later step needs   | On the record?                       | Verdict     |
 * | ----------- | ------------------------- | ------------------------------------ | ----------- |
 * | `command`   | its stdout, and any tree  | no — evidence is local and disposable | re-run      |
 * | `check`     | its result                | recorded, but carrying it negates 6   | re-evaluated|
 * | `inference` | its answer                | **yes**, whole and schema-validated   | **replayed**|
 * | `delegation`| the clone the rest runs in| no — the clone is destroyed           | refused     |
 * | `publish`   | —                         | an effect outside this machine        | refused     |
 *
 * **Why a rule and not a list.** A list of resumable executors would admit a
 * future executor by omission. The rule refuses one by default, and this module
 * says so as an {@link RESUMABLE_EXECUTORS} allowlist — the shape guards 9 and
 * 16 already take.
 *
 * **Why this is its own module.** Guard 17 holds its boundary: it may import
 * only the contracts, this package's errors, and the projection, and it may name
 * no filesystem, no path, no evidence payload, no command, no provider and no
 * model. That is the load-bearing claim of the whole design — **a resumption is
 * decided by product truth and by nothing that could be missing, pruned, or on
 * another machine.**
 *
 * Everything below is **pure**. It reads a projection and returns a plan or
 * throws a refusal; it appends nothing, and the Case Engine remains the sole
 * transition authority (invariant 2, upheld and not newly exercised).
 */

/**
 * The executors a resumption admits. `agent` is the frozen alias of `inference`
 * and is dispatched identically; both are here for the same reason the Procedure
 * schema still admits both.
 */
export const RESUMABLE_EXECUTORS = ['command', 'check', 'inference', 'agent'] as const;

/** What an `inference` step recorded: the shape it was asked for, and the answer. */
type RecordedAnswer = NonNullable<RunStepCompletedData['agentResult']>;

/** One recorded answer a resumed Run will replay instead of asking for again. */
export interface ReplayedStep {
  readonly stepId: string;
  readonly answerRef: RecordedAnswer['answerRef'];
  readonly answer: AgentAnswer;
  readonly answerEvidence: EvidenceReference;
  /**
   * The prior Run's recorded execution, carried **verbatim** — model, effort,
   * `selectedBy`, justification, composed context, provenance. The execution
   * being recorded *is* the prior Run's execution; minting a new one would claim
   * a model was consulted when none was.
   */
  readonly execution: StepExecution;
  /** The immediate predecessor and the position this step held there. */
  readonly from: { readonly runId: string; readonly stepIndex: number };
}

/**
 * What a resumed attempt will do, derived from the record before anything runs.
 *
 * It carries recorded **answers** and nothing else. There is deliberately no
 * field for a command's report, a Check result, a verification, or a workspace:
 * carrying any of those is refused permanently rather than deferred (D-A cuts 3
 * and 4), and the absence of a field is what makes that structural.
 */
export interface ResumePlan {
  /** The Run this attempt continues — one hop backwards, never a walk. */
  readonly resumesRunId: string;
  readonly caseId: string;
  readonly procedureId: string;
  readonly procedureVersion: string;
  /**
   * Keyed by step id, because that is what a definition step is matched on. It
   * is never empty: a continuation that would replay nothing refuses instead
   * (refusal 8), so holding a plan is already knowing that something is carried.
   */
  readonly replayed: ReadonlyMap<string, ReplayedStep>;
}

export interface ResumePlanInputs {
  readonly run: RunState;
  /** The Procedure as it loads now, with the digest it loads at. */
  readonly procedure: {
    readonly definition: ProcedureDefinition;
    readonly digest: string;
  };
  /** `${checkId}@${version}` → the digest that Check definition loads at now. */
  readonly checkDigests: ReadonlyMap<string, string>;
}

/** The line a person types instead, whenever a resumption refuses. */
function freshAttemptLine(run: Run): string {
  return (
    `  continuity run start --case ${run.caseId} --procedure ` +
    `${run.procedureId}@${run.procedureVersion}`
  );
}

const NOTHING_HAPPENED = 'Nothing ran, and nothing was recorded.';

/**
 * **Refusal 1 — unknown Run.** Judged from the lockless read: a Run id the
 * record does not carry cannot start carrying it later.
 */
export function requireRunToResume(state: ProjectionState, resumeRunId: string): RunState {
  const run = state.runs.get(resumeRunId);
  if (run) return run;
  throw new UsageError(
    `No Run with id ${resumeRunId} is on this project’s record, so there is nothing to ` +
      'continue. `continuity list runs` shows every Run this project has recorded, with the ' +
      `attempt number and the outcome of each. ${NOTHING_HAPPENED}`,
    'other',
    { runId: resumeRunId },
  );
}

/**
 * **Refusals 2 and 6**, judged **inside the write session** that appends
 * `run.started` (D-J), because both can change between a lockless read and the
 * transition.
 *
 * The ordering that makes this work: `withWriteSession` sweeps abandoned Runs
 * **before** the body, so by the time the body judges, a dead Run is already
 * `interrupted` and a live one has refused the run lock at exit 3 by name.
 */
export function assertResumableNow(run: RunState, owner: CaseState | undefined): void {
  const record = run.record;
  if (run.execution !== 'interrupted') {
    throw new UsageError(notInterruptedMessage(run), 'other', {
      runId: record.runId,
      execution: run.execution,
    });
  }
  // Refusal 6. The Case a continuation would work on must still be open: a
  // later Run may have verified every condition it declares, and re-doing work
  // on a completed Case is authorising nothing.
  if (!owner || owner.lifecycle !== 'open') {
    throw new UsageError(
      `Case ${record.caseId} ${owner ? 'is completed' : 'is not on this project’s record'}, so ` +
        'there is nothing left to continue. Run ' +
        `${record.runId} stays in the ledger exactly as it is; a new goal is a new Case. ` +
        NOTHING_HAPPENED,
      'other',
      { caseId: record.caseId, runId: record.runId },
    );
  }
}

/** Refusal 2's three sentences. They are three because the three states differ in kind. */
function notInterruptedMessage(run: RunState): string {
  const record = run.record;
  if (run.execution === 'succeeded') {
    return (
      `Run ${record.runId} succeeded, so there is nothing to continue: a resumption continues a ` +
      'Run whose process died part-way through, and this one finished. If the same work should ' +
      'happen again, that is a fresh attempt:\n' +
      `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`
    );
  }
  if (run.execution === 'failed') {
    return (
      `Run ${record.runId} failed, and it failed for a reason: ${run.failure?.reasonCode ?? 'unknown'}. ` +
      'Continuing it would skip that reason rather than answer it, so a failed Run is never ' +
      `resumed. Read what happened with \`continuity inspect run ${record.runId}\`, address it, ` +
      'and start a fresh attempt:\n' +
      `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`
    );
  }
  return (
    `Run ${record.runId} is pending, so it may still be executing — and a Run that is executing ` +
    'is continued by waiting for it, never by starting a second one. If its process is gone, the ' +
    'next command that writes will record it as interrupted, and it can be continued then. ' +
    NOTHING_HAPPENED
  );
}

/**
 * The whole lockless half: **refusals 3, 4, 7, 5 and 8**, in that order, and the
 * plan when none of them fires.
 *
 * Every one of these is judged before any lock is taken, exactly as
 * `preflightPublish` is (ADR-0030 D-E), so a refusal waits for nothing and
 * leaves the ledger untouched.
 */
export function deriveResumePlan(inputs: ResumePlanInputs): ResumePlan {
  const record = inputs.run.record;
  assertEveryExecutorIsResumable(record, inputs.procedure.definition);
  assertDefinitionsUnchanged(record, inputs.procedure.digest, inputs.checkDigests);

  const replayed = new Map<string, ReplayedStep>();
  for (const step of inputs.procedure.definition.steps) {
    if (!isInferenceStep(step)) continue;
    const recorded = inputs.run.steps.filter(
      (candidate) => candidate.stepId === step.stepId && carriesAnswer(candidate),
    );
    // Refusal 7. More than one recorded answer under one step id is a record
    // that does not say which answer a continuation would carry, and guessing
    // is the one thing a record-derived plan may never do.
    if (recorded.length > 1) {
      throw new UsageError(
        `Run ${record.runId} recorded ${recorded.length} inference steps carrying the step id ` +
          `"${step.stepId}". A resumption replays exactly one recorded answer per step, and this ` +
          'record does not say which — so it refuses rather than guessing. Start a fresh ' +
          `attempt:\n${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
        'other',
        { runId: record.runId, stepId: step.stepId },
      );
    }
    // None is not a refusal: the resumed Run asks the declared source for it,
    // exactly as an ordinary Run does.
    const only = recorded[0];
    if (!only) continue;
    const result = only.agentResult;
    if (!result) continue;

    // Refusal 5. The record and the definition must agree about what shape the
    // answer has, and the refusal never echoes the answer back.
    // Compared as strings, deliberately. Both fields are typed as the one
    // closed shape this product declares, and the record is **bytes** — a
    // record that says something else is exactly what this refuses, and a
    // comparison the type system calls impossible is the wrong reason to stop
    // making it.
    if (String(result.answerRef) !== String(step.answerRef)) {
      throw new UsageError(
        `Run ${record.runId} recorded an answer for step "${step.stepId}" under the shape ` +
          `"${result.answerRef}", and ${record.procedureId}@${record.procedureVersion} declares ` +
          `"${step.answerRef}" for it. The record and the definition disagree, which is a fact ` +
          `worth refusing on rather than resolving. Start a fresh attempt:\n` +
          `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
        // The recorded answer is not the answer this Procedure declares, which
        // is what `agent-answer-invalid` already names when the same fact is
        // observed live (`runs.ts`). One fact, one code (ADR-0041 D-I).
        'agent-answer-invalid',
        { runId: record.runId, stepId: step.stepId },
      );
    }
    const validation = validateRecord('agent-answer.schema.json', toRecord<unknown>(result.answer));
    if (!validation.valid) {
      throw new UsageError(
        `Run ${record.runId} recorded an answer for step "${step.stepId}" that no longer matches ` +
          `the declared "${step.answerRef}" shape, so it was not carried. ` +
          new SchemaValidationError('agent-answer.schema.json', validation.errors).message +
          `\nStart a fresh attempt:\n${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
        'agent-answer-invalid',
        { runId: record.runId, stepId: step.stepId },
      );
    }

    replayed.set(step.stepId, {
      stepId: step.stepId,
      answerRef: result.answerRef,
      answer: result.answer,
      answerEvidence: result.answerEvidence,
      execution: only.execution ?? missingExecution(record, step.stepId),
      from: { runId: record.runId, stepIndex: only.stepIndex },
    });
  }

  // Refusal 8. A continuation that replays no step is a fresh attempt wearing a
  // better word, and putting `resumes_run_id` on its record would be a claim the
  // record does not earn.
  if (replayed.size === 0) {
    throw new UsageError(
      'Nothing on this Run’s record can be carried forward: every step it recorded is one a ' +
        'resumed attempt would redo. A fresh attempt is the same act, and it is the act.\n' +
        `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
      'other',
      { runId: record.runId },
    );
  }

  return {
    resumesRunId: record.runId,
    caseId: record.caseId,
    procedureId: record.procedureId,
    procedureVersion: record.procedureVersion,
    replayed,
  };
}

/**
 * A recorded step whose whole contribution to what follows is on the record.
 *
 * It does **not** test the frozen `agent` alias, and the cast that used to be
 * needed to write that test was the evidence it was dead (ADR-0041 D-H): this
 * reads a step off the **record**, and `projection.ts` upcasts `agent` to
 * `inference` on the way in, so a recorded executor is always the current
 * spelling. The alias is live on the **definition** side, where
 * {@link isInferenceStep} decides it.
 */
function carriesAnswer(step: RunStepCompletedData): boolean {
  return step.executor === 'inference' && step.agentResult !== undefined;
}

/**
 * Unreachable in practice — an `inference` step records its execution in the
 * same transition as its answer, and C1 makes a half-recorded step impossible.
 * It is a refusal rather than an invention all the same: a replayed step whose
 * execution the record does not carry cannot be rendered honestly.
 */
function missingExecution(record: Run, stepId: string): never {
  throw new UsageError(
    `Run ${record.runId} recorded an answer for step "${stepId}" with no execution beside it, so ` +
      'a continuation could not say how the answer was obtained. Start a fresh attempt:\n' +
      `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
    'other',
    { runId: record.runId, stepId },
  );
}

/**
 * **Refusal 3.** The allowlist, applied to the Procedure the prior Run was bound
 * to. Two of the five executors get their own sentence, because the reason each
 * is impossible is different and a reader deserves the actual one.
 */
function assertEveryExecutorIsResumable(record: Run, definition: ProcedureDefinition): void {
  for (const step of definition.steps) {
    if ((RESUMABLE_EXECUTORS as readonly string[]).includes(step.executor)) continue;
    const procedure = `${record.procedureId}@${record.procedureVersion}`;
    const why =
      step.executor === 'delegation'
        ? 'The standalone clone a delegated Run works in is created in temporary space, its path ' +
          'is never persisted, and it is destroyed when the Run ends — so nothing on the record ' +
          'can rebuild it, and a continuation would have to redo the delegation. That is a fresh ' +
          'attempt wearing a better word.'
        : step.executor === 'publish'
          ? 'Publishing is an irreversible effect outside this machine, under a permission a ' +
            'human granted once and that an observation spends. Nothing on the record can say ' +
            'whether a continuation would spend it a second time, so a publishing Run is never ' +
            'resumed.'
          : `A step is resumable exactly when everything a later step needs from it is on the ` +
            `record, and that is decided by an allowlist — ` +
            `${RESUMABLE_EXECUTORS.join(', ')} — so an executor this product has not judged ` +
            'refuses by default rather than by omission.';
    throw new UsageError(
      `Run ${record.runId} cannot be continued: its Procedure ${procedure} declares a ` +
        `${step.executor} step ("${step.stepId}"). ${why} Start a fresh attempt:\n` +
        `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
      'other',
      { runId: record.runId, stepId: step.stepId, executor: step.executor },
    );
  }
}

/**
 * **Refusal 4.** Invariant 4 — what was reviewed is what runs — enforced
 * *across* a continuation, which is new and strictly stronger than before.
 *
 * The case it catches is real rather than theoretical. A *project* Procedure
 * that was edited already refuses at load, against its acceptance digest. What
 * this comparison catches is the other one: a **product-shipped** Procedure or
 * Check whose bytes changed because the `continuity` binary was upgraded between
 * the interruption and the resumption. Nothing else in the product would notice.
 */
function assertDefinitionsUnchanged(
  record: Run,
  procedureDigest: string,
  checkDigests: ReadonlyMap<string, string>,
): void {
  if (procedureDigest !== record.procedureDigest) {
    throw new UsageError(
      `Run ${record.runId} pinned ${record.procedureId}@${record.procedureVersion} at digest ` +
        `${record.procedureDigest}, and it now loads at ${procedureDigest}. What was reviewed is ` +
        'what runs, and that holds across a continuation too: a resumed attempt is bound to the ' +
        'definitions the Run it continues pinned, not to whatever loads today. Start a fresh ' +
        `attempt, which binds to the definitions as they are now:\n` +
        `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
      'other',
      { runId: record.runId, pinned: record.procedureDigest, loaded: procedureDigest },
    );
  }
  for (const pinned of record.resolvedChecks) {
    const key = `${pinned.checkId}@${pinned.version}`;
    const loaded = checkDigests.get(key);
    if (loaded === pinned.digest) continue;
    throw new UsageError(
      `Run ${record.runId} pinned Check ${key} at digest ${pinned.digest}, and it now ` +
        `${loaded === undefined ? 'does not resolve at all' : `loads at ${loaded}`}. What was ` +
        'reviewed is what runs, and that holds across a continuation too. Start a fresh attempt, ' +
        `which binds to the definitions as they are now:\n` +
        `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
      'other',
      { runId: record.runId, checkId: key, pinned: pinned.digest, ...(loaded ? { loaded } : {}) },
    );
  }
}
