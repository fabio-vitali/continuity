import type {
  AgentAnswer,
  DelegationResult,
  EvidenceReference,
  ProcedureDefinition,
  ProcedureStep,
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
 * | Executor    | What a later step needs   | On the record?                        | Verdict      |
 * | ----------- | ------------------------- | ------------------------------------- | ------------ |
 * | `command`   | its stdout, and any tree  | no — evidence is local and disposable | re-run       |
 * | `check`     | its result                | recorded, but carrying it negates 6   | re-evaluated |
 * | `inference` | its answer                | **yes**, whole and schema-validated   | **replayed** |
 * | `delegation`| the clone the rest runs in| **yes**, since ADR-0046 — an artifact | **restored** |
 * | `publish`   | —                         | **yes**, since ADR-0047 — an identity | **reconciled** |
 *
 * The last two rows moved on 2026-07-31 (ADR-0048 D-B), and **the rule did not
 * move — the record did.** `C07` made the candidate a content-addressed artifact
 * the delegation step names, and `C08` made the publish arm observe before it
 * acts and therefore idempotent per identity. Both facts are now on the record,
 * so the same sentence that refused those executors admits them.
 *
 * **Why a rule and not a list.** A list of resumable executors would admit a
 * future executor by omission. {@link CONTINUATION_OF} is that rule as a **total
 * function** over the executor set the Procedure schema declares, so a sixth
 * kind does not compile until somebody decides what a continuation does with it
 * — a strictly stronger form of the refusal guards 9 and 16 take.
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
 * What a continuation does with a step, one value per executor kind.
 *
 * `redone` — performed again, because what a later step needs from it is not on
 * the record. `replayed` — the recorded answer is carried and no model is
 * invoked. `restored` — the recorded observation is carried and the workspace is
 * rebuilt from the durable artifact the record names; no worker is invoked.
 * `reconciled` — the act is re-entered under the **origin's** identity, which
 * observes before it acts and performs zero provider writes against a provider
 * that already holds what the identity asked for.
 */
export type ContinuationDisposition = 'redone' | 'replayed' | 'restored' | 'reconciled';

/**
 * The rule of ADR-0034 D-B, as a total function over the executor set.
 *
 * It is keyed by the **declared** executor union, so `agent` — the frozen alias
 * of `inference` (ADR-0024 D-E) — carries the same disposition for the same
 * reason the Procedure schema still admits both spellings. Because the key type
 * is closed, a sixth executor kind fails to compile here rather than being
 * admitted or refused by omission.
 */
export const CONTINUATION_OF: Readonly<Record<ProcedureStep['executor'], ContinuationDisposition>> =
  {
    command: 'redone',
    check: 'redone',
    inference: 'replayed',
    agent: 'replayed',
    delegation: 'restored',
    publish: 'reconciled',
  };

/**
 * Why a continuation is refused, in a closed set (ADR-0050 D-H).
 *
 * Every refusal this module raises carries one, by construction: {@link refuse}
 * takes it as an argument, so a refusal cannot be added without deciding what a
 * reader is told. The **command** renders it as the long message with the
 * fresh-attempt line; a **page** renders it as one sentence. One decision, two
 * renderings, and no page can offer a continuation the command would refuse.
 */
export type ResumeRefusal =
  | 'unknown-run'
  | 'not-interrupted'
  | 'case-not-open'
  | 'definitions-moved'
  | 'two-delegation-steps'
  | 'delegation-not-reached'
  | 'ambiguous-delegation'
  | 'no-durable-candidate'
  | 'ambiguous-answer'
  | 'answer-shape-drifted'
  | 'execution-missing'
  | 'nothing-to-carry';

/**
 * The sentence a **page** shows for each refusal — a total function over the
 * set, so a new refusal does not compile until somebody writes one.
 *
 * They are page sentences and not the command's: a printed line proposes, and
 * the command re-judges against a freshly replayed ledger at the moment of
 * acting. Neither says anything the other does not.
 */
export const RESUME_REFUSAL_SENTENCES: Readonly<Record<ResumeRefusal, string>> = {
  'unknown-run': 'It is not on this project’s record.',
  'not-interrupted':
    'It is not an interrupted Run, and the one failure a continuation answers rather than skips ' +
    'is a publication that pushed and could not open its pull request.',
  'case-not-open':
    'Its Case is completed, so there is nothing left to continue. A new goal is a new Case.',
  'definitions-moved':
    'The definitions it pinned no longer load at the digests it recorded. What was reviewed is ' +
    'what runs, and that holds across a continuation too.',
  'two-delegation-steps':
    'Its Procedure declares two delegation steps, and a continuation restores the tree as the ' +
    'last one left it — so the steps between them would run against a tree they never saw.',
  'delegation-not-reached':
    'It did not reach its delegation step, so there is no candidate on its record and no ' +
    'workspace to restore.',
  'ambiguous-delegation':
    'Its record holds more than one delegation step under one step id, and it does not say which ' +
    'candidate to restore.',
  'no-durable-candidate':
    'Its delegation step left no durable candidate on the record, so there is nothing to restore ' +
    'the workspace from and the delegated work would have to be done again. A candidate is made ' +
    'durable only when the Procedure publishes and the worker changed something.',
  'ambiguous-answer':
    'Its record holds more than one recorded answer under one step id, and it does not say which ' +
    'a continuation would carry.',
  'answer-shape-drifted':
    'A recorded answer no longer matches the shape its Procedure declares for that step.',
  'execution-missing':
    'A recorded answer has no execution beside it, so a continuation could not say how it was ' +
    'obtained.',
  'nothing-to-carry':
    'Nothing on its record can be carried forward: every step it recorded is one a resumed ' +
    'attempt would redo, so a fresh attempt is the same act.',
};

/** The key each refusal carries in its `details`, so the two renderings share one decision. */
const REFUSAL_DETAIL = 'resumeRefusal';

/** Raise a refusal that names, in a closed value, why a continuation is impossible. */
function refuse(
  code: ResumeRefusal,
  message: string,
  reasonCode: string,
  details: Readonly<Record<string, string>> = {},
): UsageError {
  return new UsageError(message, reasonCode, { ...details, [REFUSAL_DETAIL]: code });
}

/** The closed code a caught refusal carries, or `null` if it came from somewhere else. */
function refusalOf(error: unknown): ResumeRefusal | null {
  if (!(error instanceof UsageError)) return null;
  const code = error.details[REFUSAL_DETAIL];
  return code !== undefined && code in RESUME_REFUSAL_SENTENCES ? (code as ResumeRefusal) : null;
}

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

/** The candidate a delegation step recorded: the whole of what it left behind. */
type RecordedCandidate = NonNullable<DelegationResult['candidate']>;

/**
 * One recorded delegation a resumed Run will restore instead of performing
 * again (ADR-0048 D-I).
 *
 * The **observation** travels verbatim, exactly as a replayed answer's execution
 * does: what the runner saw the worker change is a fact about a moment that has
 * passed, and re-deriving it would be a claim about a different one. The
 * **tree** is not here and could not be: it is rebuilt by the adapter from
 * {@link candidate}'s artifact, which is the only path there is and the only
 * path there may be (ADR-0046 D-G).
 */
export interface RestoredDelegation {
  readonly stepId: string;
  /** The recorded `delegation_result`, carried whole. */
  readonly result: DelegationResult;
  /** Its `candidate`, hoisted because its presence is what made this resumable. */
  readonly candidate: RecordedCandidate;
  /** The immediate predecessor and the position this step held there. */
  readonly from: { readonly runId: string; readonly stepIndex: number };
}

/**
 * What a resumed attempt will do, derived from the record before anything runs.
 *
 * It carries recorded **answers** and recorded **observations**, and nothing
 * else. There is deliberately no field for a command's report, a Check result or
 * a verification: carrying any of those is refused permanently rather than
 * deferred (ADR-0034 D-A cuts 3 and 4), and the absence of a field is what makes
 * that structural. There is no field for a workspace either — a restored
 * delegation carries the artifact's **identity**, and the bytes are the
 * adapter's business.
 */
export interface ResumePlan {
  /** The Run this attempt continues — one hop backwards, never a walk. */
  readonly resumesRunId: string;
  readonly caseId: string;
  readonly procedureId: string;
  readonly procedureVersion: string;
  /**
   * Keyed by step id, because that is what a definition step is matched on.
   */
  readonly replayed: ReadonlyMap<string, ReplayedStep>;
  /**
   * Keyed by step id, and at most one entry: a Procedure declaring two
   * delegation steps cannot be continued at all, because the tree an
   * intermediate one left is on no record (ADR-0048 D-D).
   */
  readonly restored: ReadonlyMap<string, RestoredDelegation>;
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
  throw refuse(
    'unknown-run',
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
  if (run.execution !== 'interrupted' && !answeredByContinuation(run)) {
    throw refuse('not-interrupted', notInterruptedMessage(run), 'other', {
      runId: record.runId,
      execution: run.execution,
    });
  }
  // Refusal 6. The Case a continuation would work on must still be open: a
  // later Run may have verified every condition it declares, and re-doing work
  // on a completed Case is authorising nothing.
  if (!owner || owner.lifecycle !== 'open') {
    throw refuse(
      'case-not-open',
      `Case ${record.caseId} ${owner ? 'is completed' : 'is not on this project’s record'}, so ` +
        'there is nothing left to continue. Run ' +
        `${record.runId} stays in the ledger exactly as it is; a new goal is a new Case. ` +
        NOTHING_HAPPENED,
      'other',
      { caseId: record.caseId, runId: record.runId },
    );
  }
}

/**
 * The reasons a **failed** Run is continued rather than refused — and it is a
 * list of one (ADR-0048 D-E).
 *
 * Refusal 2's rule is not "a failed Run is never continued"; it is **a
 * continuation must not skip the reason a Run failed**. For every reason this
 * product has, a continuation would skip it. For exactly one — a publication
 * that pushed and could not open its pull request — the continuation *is* the
 * answer to the reason: it re-enters the arm with the origin's identity,
 * observes the branch it left, and opens the pull request it could not. A list
 * refuses everything else by default, which is the property that matters.
 */
const ANSWERED_BY_CONTINUATION: readonly string[] = ['publication-unsettled'];

function answeredByContinuation(run: RunState): boolean {
  return (
    run.execution === 'failed' &&
    run.failure != null &&
    ANSWERED_BY_CONTINUATION.includes(run.failure.reasonCode)
  );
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
  const restored = resolveRestoredDelegation(inputs.run, inputs.procedure.definition);
  assertDefinitionsUnchanged(record, inputs.procedure.digest, inputs.checkDigests);
  const replayed = resolveReplayedAnswers(inputs.run, inputs.procedure.definition);
  assertSomethingToCarry(record, replayed, restored);

  return {
    resumesRunId: record.runId,
    caseId: record.caseId,
    procedureId: record.procedureId,
    procedureVersion: record.procedureVersion,
    replayed,
    restored,
  };
}

/**
 * **Refusals 7 and 5, and the answers a continuation would replay.**
 *
 * Lifted out of {@link deriveResumePlan} unchanged (ADR-0050 D-H) so that the
 * page and the command run the same code rather than two implementations of one
 * sentence. No refusal's message, reason code or order moved with it.
 */
function resolveReplayedAnswers(
  run: RunState,
  definition: ProcedureDefinition,
): ReadonlyMap<string, ReplayedStep> {
  const record = run.record;
  const replayed = new Map<string, ReplayedStep>();
  for (const step of definition.steps) {
    // **Classified by the rule, not by the name.** `CONTINUATION_OF` is what
    // decides that an `inference` step — under either spelling — is the one a
    // continuation replays, so a sixth executor kind is sorted here by the
    // disposition somebody had to give it rather than by a filter that would
    // have silently omitted it (ADR-0050 D-H).
    if (CONTINUATION_OF[step.executor] !== 'replayed') continue;
    if (!isInferenceStep(step)) continue;
    const recorded = run.steps.filter(
      (candidate) => candidate.stepId === step.stepId && carriesAnswer(candidate),
    );
    // Refusal 7. More than one recorded answer under one step id is a record
    // that does not say which answer a continuation would carry, and guessing
    // is the one thing a record-derived plan may never do.
    if (recorded.length > 1) {
      throw refuse(
        'ambiguous-answer',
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
      throw refuse(
        'answer-shape-drifted',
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
      throw refuse(
        'answer-shape-drifted',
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

  return replayed;
}

/**
 * **Refusal 8.** A continuation that carries nothing is a fresh attempt wearing
 * a better word, and putting `resumes_run_id` on its record would be a claim the
 * record does not earn.
 */
function assertSomethingToCarry(
  record: Run,
  replayed: ReadonlyMap<string, ReplayedStep>,
  restored: ReadonlyMap<string, RestoredDelegation>,
): void {
  if (replayed.size > 0 || restored.size > 0) return;
  throw refuse(
    'nothing-to-carry',
    'Nothing on this Run’s record can be carried forward: every step it recorded is one a ' +
      'resumed attempt would redo. A fresh attempt is the same act, and it is the act.\n' +
      `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
    'other',
    { runId: record.runId },
  );
}

/**
 * What a continuation would carry, or why there would be nothing to continue —
 * **the same question the command answers, answered by the same code**
 * (ADR-0050 D-H).
 *
 * A read-only surface may not throw a refusal at a reader, so this returns one.
 * What it does **not** do is decide anything itself: it runs the command's own
 * refusals and reports the closed code the caught one carries. Until this
 * existed, `studio.ts` counted recorded steps with an `execution` and called
 * that "what a continuation carries", which is not what the command carries —
 * a record with two answers under one step id, or one whose answer no longer
 * matches its declared shape, was counted here and refused there.
 *
 * **One refusal is deliberately not evaluated**: the digest-drift refusal
 * (refusal 4) compares the definitions **as they load now**, and a page is a
 * snapshot of a moment that has already passed. The command re-judges it under
 * the lock, which is where a judgment about the present belongs, and the page's
 * own text says the act re-judges.
 */
export type ResumeReadiness =
  | {
      readonly can: true;
      /** How many recorded answers a continuation would replay. */
      readonly replays: number;
      /** Whether it would also restore a delegated candidate from its artifact. */
      readonly restores: boolean;
    }
  | { readonly can: false; readonly why: string };

/** The Procedure does not load here, so nothing can be bound to the version this Run pinned. */
const PROCEDURE_DOES_NOT_LOAD =
  'Its Procedure does not load here, so nothing can be bound to the version this Run pinned.';

/**
 * A refusal this module raised without a closed code, which
 * {@link refuse} makes unreachable. It is stated rather than swallowed: a page
 * that could not say why would otherwise quietly offer the act anyway.
 */
const REFUSED_FOR_A_REASON_THIS_PAGE_CANNOT_RESTATE =
  'The command refuses to continue it, for a reason this page cannot restate. Run it to see the ' +
  'refusal in full.';

export function resumeReadiness(inputs: {
  readonly run: RunState;
  readonly owner: CaseState | undefined;
  /** The Procedure as it loads now, or `null` where the definition does not load here. */
  readonly procedure: ProcedureDefinition | null;
}): ResumeReadiness {
  const { run, owner, procedure } = inputs;
  if (procedure === null) return { can: false, why: PROCEDURE_DOES_NOT_LOAD };
  try {
    assertResumableNow(run, owner);
    const restored = resolveRestoredDelegation(run, procedure);
    const replayed = resolveReplayedAnswers(run, procedure);
    assertSomethingToCarry(run.record, replayed, restored);
    return { can: true, replays: replayed.size, restores: restored.size > 0 };
  } catch (error) {
    const code = refusalOf(error);
    return {
      can: false,
      why:
        code === null
          ? REFUSED_FOR_A_REASON_THIS_PAGE_CANNOT_RESTATE
          : RESUME_REFUSAL_SENTENCES[code],
    };
  }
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
  throw refuse(
    'execution-missing',
    `Run ${record.runId} recorded an answer for step "${stepId}" with no execution beside it, so ` +
      'a continuation could not say how the answer was obtained. Start a fresh attempt:\n' +
      `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
    'other',
    { runId: record.runId, stepId },
  );
}

/**
 * The recorded delegation step a continuation could restore from, or `null`.
 *
 * **Pure, and shared.** `deriveResumePlan` asks it to build a plan; the Studio
 * snapshot asks it so that a page never offers a resumption the command would
 * refuse (rule 15). One deciding place, two readers.
 *
 * A step qualifies when it recorded a `candidate` — the identity ADR-0046 D-C
 * fixed, naming the artifact, the commit and the ref. Without one there is
 * nothing to rebuild the tree from, and this session adds no other path
 * (ADR-0046 D-G).
 */
export function restorableDelegation(run: RunState): RunStepCompletedData | null {
  const recorded = run.steps.filter(
    (step) => step.executor === 'delegation' && step.delegationResult?.candidate !== undefined,
  );
  // More than one is a record that does not say which candidate to restore, and
  // a record-derived plan may never guess. `null` is the honest answer for a
  // reader; `deriveResumePlan` refuses on the same fact, by name.
  return recorded.length === 1 ? (recorded[0] ?? null) : null;
}

/**
 * **Refusal 3, restated** (ADR-0048 D-D). It was a fact about the *definition*
 * until 2026-07-31 — "this Procedure declares an executor the allowlist does not
 * carry" — and it is now a fact about the **record**, which is where the rule
 * always said it belonged: a delegation step is resumable exactly when what a
 * later step needs from it is recorded, and what a later step needs is the tree,
 * and the tree is on the record only when a `candidate` names its artifact.
 *
 * Three absences produce it, and each gets its own sentence because a reader
 * deserves the actual one. The publish step needs no condition of its own:
 * `assertPublishStepRules` already requires a delegation step before it, so a
 * publishing Procedure whose delegation step recorded a candidate is exactly a
 * publishing Procedure a continuation can carry.
 */
function resolveRestoredDelegation(
  run: RunState,
  definition: ProcedureDefinition,
): ReadonlyMap<string, RestoredDelegation> {
  const record = run.record;
  // Classified by the rule rather than by the executor's name, exactly as the
  // replay derivation above is: `restored` is what a continuation does with a
  // delegation step, and the table is where that is decided (ADR-0050 D-H).
  const declared = definition.steps.filter((step) => CONTINUATION_OF[step.executor] === 'restored');
  const restored = new Map<string, RestoredDelegation>();
  if (declared.length === 0) return restored;

  const refusal = (
    code: ResumeRefusal,
    why: string,
    details: Record<string, string> = {},
  ): UsageError =>
    refuse(
      code,
      `Run ${record.runId} cannot be continued. ${why} Start a fresh attempt:\n` +
        `${freshAttemptLine(record)}\n${NOTHING_HAPPENED}`,
      'other',
      { runId: record.runId, ...details },
    );

  if (declared.length > 1) {
    throw refusal(
      'two-delegation-steps',
      `Its Procedure ${record.procedureId}@${record.procedureVersion} declares ` +
        `${declared.length} delegation steps, and a continuation restores the tree as the **last** ` +
        'one left it. The tree an earlier delegation step left is on no record, so the steps ' +
        'between them would run against a tree they never saw — which is a guess, and a ' +
        'continuation never guesses.',
    );
  }
  const step = declared[0];
  if (!step) return restored;

  const recorded = run.steps.filter(
    (candidate) => candidate.stepId === step.stepId && candidate.executor === 'delegation',
  );
  if (recorded.length === 0) {
    throw refusal(
      'delegation-not-reached',
      `It did not reach its delegation step ("${step.stepId}"), so there is no candidate on its ` +
        'record and no workspace to restore. A continuation would have to delegate the work ' +
        'again, and that is a fresh attempt wearing a better word.',
      { stepId: step.stepId },
    );
  }
  if (recorded.length > 1) {
    throw refusal(
      'ambiguous-delegation',
      `It recorded ${recorded.length} delegation steps carrying the step id "${step.stepId}". A ` +
        'continuation restores exactly one recorded candidate, and this record does not say ' +
        'which — so it refuses rather than guessing.',
      { stepId: step.stepId },
    );
  }

  const only = recorded[0];
  const candidate = only?.delegationResult?.candidate;
  if (!only || !only.delegationResult || !candidate) {
    throw refusal(
      'no-durable-candidate',
      `Its delegation step ("${step.stepId}") recorded no durable candidate, so there is nothing ` +
        'to restore the workspace from. A candidate is made — and made durable — only when the ' +
        'Procedure declares a publish step and the delegated worker changed something; either ' +
        'this Procedure publishes nothing, or the worker changed nothing. The delegated work is ' +
        'redone.',
      { stepId: step.stepId },
    );
  }

  restored.set(step.stepId, {
    stepId: step.stepId,
    result: only.delegationResult,
    candidate,
    from: { runId: record.runId, stepIndex: only.stepIndex },
  });
  return restored;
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
    throw refuse(
      'definitions-moved',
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
    throw refuse(
      'definitions-moved',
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
