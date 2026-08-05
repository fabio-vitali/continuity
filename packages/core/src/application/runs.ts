import type {
  AgentAnswer,
  Case,
  CheckDefinition,
  CheckResult,
  ComposedContext,
  DelegationResult,
  EvidenceReference,
  ProcedureAgentStep,
  ProcedureDefinition,
  PublicationResult,
  ReasonCode,
  Run,
  RunExecution,
  RunStepCompletedData,
  RunVerification,
  StepExecution,
} from '@continuity/contracts/runtime';
import {
  boundedReasonCode,
  canonicalJson,
  SchemaValidationError,
  toRecord,
  validateRecord,
} from '@continuity/contracts/runtime';

import { utf8ByteLength } from '../bytes.js';
import { CONTINUITY_WORKER_EFFORT, CONTINUITY_WORKER_MODEL } from '../credentials.js';
import {
  assessCompletion,
  caseAttention,
  completeRun,
  failRun,
  recordCheck,
  recordStep,
  startRun,
} from '../engine.js';
import {
  AgentUnavailableError,
  ContinuityError,
  ModelMismatchError,
  UsageError,
} from '../errors.js';
import type {
  CheckStepPorts,
  CommandStepPorts,
  DelegationStepPorts,
  InferenceStepPorts,
  PublishStepPorts,
  RunStartPorts,
} from '../capabilities.js';
import type {
  CommandOutcome,
  ContextSlice,
  DelegatedWorkspace,
  EvidenceStorePort,
  LockHandle,
  ResolvedDefinition,
  SpanHandle,
} from '../ports.js';
import type { RunState } from '../projection.js';
import { readPublishGrant, unsettledPublication } from '../publication.js';
import { candidateCommitMessage, pullRequestBody, pullRequestTitle } from '../publication-text.js';
import {
  readState,
  withWriteSession,
  type CommandEnvelope,
  type MutatingSession,
} from './context.js';
import type {
  CompiledCheckStep,
  CompiledCommandStep,
  CompiledDelegationStep,
  CompiledInferenceStep,
  CompiledPublishStep,
  StepProduct,
} from './procedure-plan.js';
import { unhandledExecutor } from './procedure-plan.js';
import { actOnPublication } from './publication-act.js';
import {
  assertRunAuthorityUnmoved,
  deriveRunAuthority,
  landedRun,
  resolveRunPlan,
  type ResolvedRunPlan,
  type StartRunInput,
} from './run-plan.js';
import { assertResumableNow } from './resume-plan.js';

export type { ResumeRunInput, StartFreshRunInput, StartRunInput } from './run-plan.js';

export interface StartRunResult {
  readonly run: Run;
  /**
   * The two facts, never re-fused (ADR-0024 D-C). The exit contract reads them
   * together — 0 when execution succeeded and verification passed — and is
   * otherwise untouched: the codes and their meanings did not move.
   *
   * A Run this invocation executed ends `succeeded` or `failed`. The other two
   * values reach here only through {@link landedRunResult}, which reports what
   * the record says about a Run that already exists — including `interrupted`,
   * which it used to report as a success (ADR-0034 D-K).
   */
  readonly execution: RunExecution;
  readonly verification: RunVerification;
  /** A retry of a Run that already exists: nothing was executed again. */
  readonly alreadyRun: boolean;
  readonly checkResults: readonly CheckResult[];
  readonly steps: readonly RunStepCompletedData[];
  readonly summary: string;
  /**
   * Where the Procedure came from: shipped with the product, or committed and
   * accepted by this consumer. It is rendered, never persisted — the Run record
   * already pins the definition digest, which is the stronger statement.
   */
  readonly procedureProvenance: 'product' | 'project';
  /**
   * Where the observed diff was handed over, when `--diff-out` asked for it and
   * the boundary observation held. Rendered, never persisted: the diff itself
   * is Proof, cited by digest in the record.
   */
  readonly diffCapturedTo?: string;
  /**
   * What the granted publish step did, when the Procedure had one and it acted.
   * Rendered and carried in `--format json`; the record already holds it on the
   * step's own event, which is the authoritative copy.
   */
  readonly publication?: PublicationResult;
}

/**
 * What a caller may observe of a Run it started, without owning its loop
 * (ADR-0057 D-C).
 */
export interface StartRunHooks {
  /**
   * Invoked once, after `run.started` is durable and before any step
   * executes. The served endpoint answers its 303 on it — the receipt is the
   * record, and the Run proceeds in the serving process — while the CLI
   * passes nothing and waits for the whole attempt exactly as it always has.
   * It observes; nothing it does can alter the Run.
   */
  readonly onStarted?: (run: Run) => void;
}

const NO_EFFECT_SUMMARY = 'No effect: the Procedure declares no mutation.';
/** A granted publish step that acted on nothing. The permission stood; the subject did not. */
const NO_PUBLICATION_SUMMARY = 'No effect: nothing was published.';

/** The candidate commit a granted publish step will push, made when the diff was observed. */
interface Candidate {
  readonly commit: string;
  readonly diffDigest: string;
  readonly delegation: DelegationResult;
}

/**
 * **What one executor arm answers with** (ADR-0049 D-F).
 *
 * Until `C10` the arms were blocks inside {@link startRunCommand} and said this
 * by `continue` and by `return await failClosed(…)` — control flow out of a
 * function they were lexically inside. Now they are functions, so they say it in
 * their type: carry on, or the Run ended and here is what it ended as.
 */
export type StepOutcome =
  { readonly kind: 'continue' } | { readonly kind: 'ended'; readonly result: StartRunResult };

const CONTINUE: StepOutcome = { kind: 'continue' };
const ended = (result: StartRunResult): StepOutcome => ({ kind: 'ended', result });

/**
 * What one arm produces that a later arm reads.
 *
 * Every field is a **product of a step**, and the compiled plan already names
 * the same dataflow at the definition level: a step that reads a product
 * compiles only when an earlier step produces it (ADR-0045 D-B). This is that
 * dataflow at run time, in one object, mutated in place — which is exactly what
 * the eight closure variables it replaces did, said out loud.
 *
 * An arm that changes one of these works in a local and hands it back on the way
 * out, in a `finally`, so a Run that throws still leaves its workspace where the
 * disposal can find it. The two an arm's *failure readout* reads —
 * `diffCapturedTo` and `publication` — are written straight through, because
 * `failClosed` reads them and a hand-back after the failure would be too late.
 */
interface CarriedProducts {
  recordedStepIndex: number;
  /**
   * The delegated workspace, created (or restored) by the first delegation step
   * and destroyed when the Run ends. Its existence is what makes every
   * *subsequent* `command` step run in the clone rather than in the consumer's
   * tree (ADR-0025 D-C): a command step before the delegation step runs where it
   * always did.
   */
  workspace: DelegatedWorkspace | null;
  diffCapturedTo: string | undefined;
  /**
   * The candidate commit, created in the clone at the moment the diff was
   * observed and only when the Procedure declares a publish step (ADR-0029
   * D-E). Committing there is what makes "what is published is what was
   * verified" structural: the declared suite runs in the same clone
   * afterwards, and nothing it writes can reach a commit that already exists.
   */
  candidate: Candidate | null;
  /** What the publish step did, for the readout. The record already carries it. */
  publication: PublicationResult | null;
  lastCommandOutcome: {
    ref: string;
    outcome: CommandOutcome;
    evidence: { stdout: EvidenceReference; stderr: EvidenceReference };
  } | null;
  lastAgentAnswer: { answer: AgentAnswer; evidence: EvidenceReference } | null;
  /**
   * What the nearest preceding delegation step observed, for a scope Check to
   * judge (ADR-0035 D-D). Two things are kept and they play different parts:
   * the **change list**, which is what the Check decides from, and the
   * **patch's evidence reference**, which is what the result cites as Proof
   * and which nothing reads. Keeping them apart here is what keeps "cites"
   * and "reads" apart in the code as well as in the ADR.
   */
  lastDelegation: {
    changedPaths: readonly string[];
    pathsTruncated: boolean;
    patch: EvidenceReference;
  } | null;
}

/**
 * Everything an executor arm reads that is not a port, and **nothing that is**.
 *
 * That second half is the whole point (ADR-0049 D-F): if this object carried
 * `ApplicationPorts`, moving the arms out of `startRunCommand` would have bought
 * nothing — a locator passed as a parameter is still a locator. What it carries
 * instead is the Run's own facts, its resolved definitions, and two **pre-bound
 * capabilities**: open one transition, and fail this Run closed. An arm can use
 * either and can construct neither.
 */
interface StepScope {
  readonly runId: string;
  readonly caseId: string;
  readonly run: Run;
  readonly caseRecord: Case;
  /** The first Run of this attempt's continuation chain (ADR-0039 D-G). */
  readonly originRunId: string;
  readonly publish: ResolvedRunPlan['publish'];
  readonly briefs: ResolvedRunPlan['briefs'];
  readonly checkDefinitions: ResolvedRunPlan['checkDefinitions'];
  readonly resume: ResolvedRunPlan['resume'];
  /** What each binding's reviewed worker declaration asked for (ADR-0058 D-C). */
  readonly workerModels: ResolvedRunPlan['workerModels'];
  /** Where `--diff-out` asked for the observed diff, when it did. */
  readonly diffOut: string | undefined;
  readonly transition: <T>(body: (session: MutatingSession) => Promise<T>) => Promise<T>;
  readonly failClosed: (
    reasonCode: ReasonCode,
    message: string,
    stepId: string,
  ) => Promise<StepOutcome>;
  readonly carried: CarriedProducts;
}

/** One step's own span and start instant, opened by the loop and ended by it. */
interface StepFrame {
  readonly span: SpanHandle;
  readonly startedAt: string;
}

/**
 * What each Check **does not read**, in the definition's own words, keyed by
 * identity (ADR-0036 D-G).
 *
 * Wording rule 16 says a Check's blind spots travel wherever it is *explained*,
 * and the pull-request body is the most explanatory surface this product has. It
 * carried one of them only because one Check's `detail` happened to. This is the
 * sourced route: the `description` field the definition itself carries, quoted
 * whole, never composed and never summarised. A definition with no description
 * contributes nothing rather than a sentence somebody invented for it.
 */
function checkLimits(
  definitions: ReadonlyMap<string, ResolvedDefinition<CheckDefinition>>,
): ReadonlyMap<string, string> {
  const limits = new Map<string, string>();
  for (const resolved of definitions.values()) {
    const { checkId, version, description } = resolved.definition;
    if (description !== undefined && description.length > 0) {
      limits.set(`${checkId}@${version}`, description);
    }
  }
  return limits;
}

/**
 * Every completion condition a Check verifies, paired with the parameters that
 * condition declared for it — one entry per (condition × declared occurrence).
 *
 * A single Check identity may be named by several conditions with *different*
 * parameters. Each pairing is its own evaluation: attributing one result to a
 * condition whose parameters it never read would mark that condition verified by
 * evidence nobody produced for it (ADR-0014, D2). The order follows the Case's
 * declared conditions, so the expansion into recorded steps is deterministic.
 */
function conditionEvaluations(
  caseRecord: Case,
  checkId: string,
  version: string,
): { conditionId: string; params: Readonly<Record<string, unknown>> }[] {
  const evaluations: { conditionId: string; params: Readonly<Record<string, unknown>> }[] = [];
  for (const condition of caseRecord.completionConditions) {
    for (const check of condition.checks) {
      if (check.checkId !== checkId || check.version !== version) continue;
      evaluations.push({
        conditionId: condition.conditionId,
        params: check.params as Readonly<Record<string, unknown>>,
      });
    }
  }
  return evaluations;
}

async function storeCommandEvidence(
  ports: { readonly evidence: EvidenceStorePort },
  outcome: CommandOutcome,
  /**
   * Stated explicitly on a delegated run, where a second possible producer
   * exists; absent otherwise, which is what it has always meant (ADR-0025 D-E).
   */
  producer?: 'runner',
): Promise<{ stdout: EvidenceReference; stderr: EvidenceReference }> {
  const stdout = await ports.evidence.put({
    kind: 'command-stdout',
    payload: outcome.stdout,
    truncated: outcome.stdoutTruncated,
    retentionReason: 'required-by-completion-rule',
    ...(producer ? { producer } : {}),
  });
  const stderr = await ports.evidence.put({
    kind: 'command-stderr',
    payload: outcome.stderr,
    truncated: outcome.stderrTruncated,
    retentionReason: 'explanation-context',
    ...(producer ? { producer } : {}),
  });
  return { stdout, stderr };
}

/**
 * A declared estimate, derived from the composed byte count alone and labelled
 * an estimate wherever it is shown. It is never multiplied by anything: this
 * version derives, displays, and persists no cost.
 *
 * It counts the composed slices and nothing else. A provider counts the whole
 * message it receives — the system framing, the answer-shape instruction, the
 * envelope — so a provider's input-token count runs higher, and every surface
 * that shows this number says so. Increment 4's one live call measured the
 * gap; the measured ratio is dated in ADR-0012 and deliberately kept out of
 * product text, where it would go stale like a price table.
 */
const estimateTokens = (bytes: number): number => Math.ceil(bytes / 4);

/**
 * The context one `agent` step is given.
 *
 * Only the assertion descriptions leave the Run. The report's diagnostic blocks
 * can carry source excerpts and local paths, and this is where the code splits
 * the report — not a policy applied afterwards.
 */
function composeAgentContext(
  step: ProcedureAgentStep,
  caseRecord: Case,
  assertionDescriptions: readonly string[],
): { slices: ContextSlice[]; composed: ComposedContext } {
  const slices: ContextSlice[] = [
    {
      type: 'case-outcome',
      label: "The Case's intended outcome",
      text: caseRecord.intendedOutcome,
    },
    {
      type: 'test-report-assertions',
      label: 'The assertion descriptions the declared test report published',
      text: assertionDescriptions.join('\n'),
    },
  ];
  const included = slices.map((slice) => ({
    type: slice.type,
    label: slice.label,
    bytes: utf8ByteLength(slice.text),
  }));
  return {
    slices,
    composed: {
      objective: step.objective,
      // Areas and Context Packs are deferred whole, so both stay empty and the
      // rationale says why rather than leaving a reader to infer it.
      scopeAreaIds: [],
      packs: [],
      included,
      excluded: [
        {
          label: "The declared test report's diagnostic blocks",
          reason:
            'They can contain source excerpts and local paths; source contents are excluded by ' +
            'default.',
        },
        {
          label: "The project's source files",
          reason:
            'Source contents are excluded by default; this version composes no Context Packs.',
        },
      ],
      estTokens: estimateTokens(included.reduce((total, slice) => total + slice.bytes, 0)),
      rationale:
        'No Context Pack exists in this version, so nothing was selected from one. The step was ' +
        'given the Case outcome a human wrote and the assertion descriptions the declared test ' +
        'report published, and nothing else.',
    },
  };
}

/**
 * A retry of a Run that already exists: nothing is executed again, and what is
 * reported is **what the record says** (ADR-0034 D-K).
 *
 * It read `existing.execution === 'failed' ? 'failed' : 'succeeded'` until
 * increment 26, so an **interrupted** Run was reported as a success and the CLI
 * exited 0 for a Run that had been killed — reachable by repeating `continuity
 * run start` with the same `--idempotency-key` after an interruption. The exit
 * contract is not reopened by the fix: 0 still means the attempt succeeded and
 * its verification passed, and "there was nothing to run again" still means a
 * Run that already **landed**. What changed is which facts feed it.
 */
function landedRunResult(
  existing: RunState,
  procedure: ResolvedDefinition<ProcedureDefinition>,
): StartRunResult {
  const runId = existing.record.runId;
  return {
    run: existing.record,
    execution: existing.execution,
    verification: existing.verification,
    alreadyRun: true,
    checkResults: existing.checkResults,
    steps: existing.steps,
    summary:
      existing.execution === 'interrupted'
        ? `Run ${runId} was already recorded, and its process exited before it ended; nothing ` +
          'was executed again.'
        : `Run ${runId} was already recorded; nothing was executed again.`,
    procedureProvenance: procedure.definition.provenance,
  };
}

/**
 * `continuity run start` — one durable attempt, executed synchronously inside
 * this invocation. A daemon, background execution, and progress streaming are
 * deferred, and nothing detaches.
 *
 * **Two locks, and neither spans a step (ADR-0030 D-B).** Each transition —
 * `run.started`, each `run.step.completed` with its `check.evaluated`,
 * `run.completed`, `run.failed` — happens in its own short write session, so no
 * child process, no network request and no model call runs while the writer lock
 * is held. What carries the Run instead is a **run lock**: the same PID-file
 * mechanism in a second instance, acquired before `run.started` and released
 * after the transition that ends the Run, however it ends. That lock is what
 * makes the interruption rule sound once the writer lock stopped spanning the
 * Run, and it is what keeps one Run at a time.
 *
 * **With `resumeRunId` it continues an interrupted Run** (ADR-0034). What that
 * means is one rule — *a step is resumable exactly when everything a later step
 * needs from it is on the record* — and everything it implies is decided in
 * `resume-plan.ts`, from the record alone, before any lock is taken. Here it
 * changes exactly three things: the Case and the Procedure version are read off
 * the prior Run rather than typed, the Run record carries `resumesRunId`, and an
 * `inference` step whose answer is on the record is **replayed instead of
 * asked**. Every command is re-run and every Check is re-evaluated, because an
 * observation cannot cross a process boundary without becoming a claim about a
 * moment that has passed.
 *
 * **Its ports narrowed in increment 34** (ADR-0057 D-C, `C10`'s recipe): a
 * Pick of what the plan resolution and the arms reach, with `publication` a
 * capability **or its stated absence** — the served page passes `null`, and a
 * plan that publishes is then refused by name before any lock, in
 * `resolveRunPlan`, with the sentence composed beside every other publish
 * sentence.
 */
export async function startRunCommand(
  ports: RunStartPorts,
  envelope: CommandEnvelope,
  input: StartRunInput,
  hooks: StartRunHooks = {},
): Promise<StartRunResult> {
  // **One reading, one plan** (ADR-0044 D-A). Everything a Run start is allowed
  // to start from is resolved here, before any lock is taken, from one look at
  // the record — a resumption's own judgments included, for the reason every
  // other refusal is here: a refusal that waits for a lock is a refusal that
  // made somebody wait for nothing (ADR-0030 D-E).
  const resolved = await resolveRunPlan(ports, input);
  if (resolved.kind === 'already') {
    // A Run at this id that already landed. Nothing is executed again, and what
    // is reported is what the record says (ADR-0034 D-K).
    return landedRunResult(resolved.landed, resolved.procedure);
  }
  const plan = resolved.plan;
  const { runId, caseId, procedure, checkDefinitions, briefs, profile, publish } = plan;
  const resumePlan = plan.resume;

  // One span, started once and outside every per-transition session, so the
  // Run's `trace_id` and every event it appends stay on **one** trace
  // (ADR-0030 D-E). Each transition opens its own span as this one's child.
  const runSpan = ports.telemetry.startSpan('continuity.run.start', {
    attributes: {
      'continuity.correlation.id': envelope.correlationId,
      'continuity.run.id': runId,
      'continuity.case.id': caseId,
      'continuity.procedure.id': procedure.definition.procedureId,
      'continuity.procedure.version': procedure.definition.version,
    },
  });
  const parent = { parentTraceparent: runSpan.traceparent };
  /** One transition, one short write session. The lock is held for nothing else. */
  const transition = <T>(body: (session: MutatingSession) => Promise<T>): Promise<T> =>
    withWriteSession(ports, envelope, 'continuity.run.start', parent, body);

  // The lock the Run itself holds, for its whole duration and nothing longer.
  // Boxed because it is taken inside a write session's callback and released in
  // this function's own `finally`.
  const runLock: { handle: LockHandle | null } = { handle: null };
  try {
    const started = await transition(async (session) => {
      // Re-read under the lock: another process may have recorded this exact
      // Run between the lockless read above and this session.
      const raced = landedRun(session.state, runId);
      if (raced) return { kind: 'already' as const, result: landedRunResult(raced, procedure) };

      // **The plan's authority, re-derived from the writer's own replay**
      // (ADR-0044 D-C). It costs no I/O: both values are in the projection this
      // session already built. It sits after the idempotency short-circuit —
      // a retry under one key is one act observed twice — and before the run
      // lock, because a stale plan is judged from a replay already in hand and
      // taking a second lock in order to refuse is the pattern ADR-0030 D-E
      // names. It is also before the engine, which would otherwise report a
      // Profile that moved to `observe` as a domain outcome at exit 1 when the
      // honest answer is a stale plan at exit 2.
      assertRunAuthorityUnmoved(plan.authority, deriveRunAuthority(session.state, caseId), caseId);

      const caseState = session.state.cases.get(caseId);
      if (!caseState) throw new UsageError(`Unknown Case: ${caseId}`, 'other');

      // One Run at a time, and it is no longer the writer lock that says so
      // (ADR-0030 D-D). `withWriteSession` has already swept any Run an earlier
      // process abandoned, which is why a crash followed by a restart heals
      // immediately rather than waiting for a bystander command.
      runLock.handle = await ports.runLock.acquire('continuity.run.start');

      // Refusals 2 and 6, judged **here** rather than above, because both can
      // change between the lockless read and this transition (ADR-0034 D-J).
      // The ordering that makes it work: `withWriteSession` swept before this
      // body ran, so a dead Run is already `interrupted` and a live one refused
      // the run lock on the line above, by name and at exit 3.
      if (resumePlan) {
        const priorNow = session.state.runs.get(resumePlan.resumesRunId);
        if (priorNow) assertResumableNow(priorNow, caseState);
      }

      const run: Run = {
        runId,
        caseId,
        attempt: caseState.runIds.length + 1,
        procedureId: procedure.definition.procedureId,
        procedureVersion: procedure.definition.version,
        procedureDigest: procedure.digest,
        resolvedChecks: [...checkDefinitions.values()].map((resolved) => ({
          checkId: resolved.definition.checkId,
          version: resolved.definition.version,
          digest: resolved.digest,
        })),
        execution: 'pending',
        verification: 'pending',
        // What this attempt ran against, recorded when it starts rather than
        // reconstructed later (ADR-0024 D-D). It states what was true then; no
        // surface compares it with a tree as it is now — and a continuation
        // records its own fresh reading rather than inheriting one, because a
        // resumed Run's verification is bound to the tree the resumed Run
        // actually ran on (ADR-0034 D-E).
        sourceRevision: plan.sourceRevision,
        // One hop backwards, written at `run.started` — which is durable before
        // anything executes, so the record names what this attempt is doing
        // **before it does it**, the same discipline the publish intent follows.
        ...(resumePlan === null ? {} : { resumesRunId: resumePlan.resumesRunId }),
        startedAt: session.context.at,
        startedBy: envelope.actor,
        decisionId: plan.authority.decisionId,
        signalId: plan.signalId,
        traceId: session.context.traceId,
        correlationId: session.context.correlationId,
        causationId: session.context.causationId,
      };

      await session.apply(
        startRun(session.state, session.context, {
          run,
          procedure: procedure.definition,
          mode: profile.mode,
          // Observe mode's one exception, and it is the grant that opens it: a
          // `mutating` Procedure runs only when its mutation is the publish step
          // and a human granted this Case's Decision the permission in words.
          authority: { publishGranted: publish !== null },
        }),
      );
      return { kind: 'started' as const, run, caseRecord: caseState.record };
    });
    if (started.kind === 'already') return started.result;
    // The one observation point a caller gets: `run.started` is durable, and
    // nothing has executed yet. The hook cannot reach into the Run.
    hooks.onStarted?.(started.run);

    const run = started.run;
    // The Case record this Run started against. A Run may read its own facts and
    // this record from what it already holds; anything else — the publish grant
    // above all — is read fresh at the moment it is acted on (ADR-0030 D-E).
    const caseRecord = started.caseRecord;

    // Elapsed time comes from the injected clock, never from an ambient one, so
    // that a deterministic clock produces a byte-identical ledger.
    const runStartedAt = Date.parse(run.startedAt);
    /**
     * What one arm leaves for a later one, in one object rather than eight
     * closure variables (ADR-0049 D-F).
     *
     * It is not a bag of ports and it is not a locator: every value here is a
     * **product of a step**, which is the same dataflow the compiled plan states
     * at the definition level (ADR-0045 D-B) — this is where it is carried at
     * run time. The arms are module-scope functions now, so what used to be
     * shared by lexical scope has to be shared by name, and naming it is the
     * improvement rather than the cost.
     */
    const carried: CarriedProducts = {
      // Recorded steps are numbered by a running counter, not by the Procedure's
      // step position: a check step expands to one recorded step per completion
      // condition, and `recordStep` requires each index to be exactly the next in
      // sequence.
      recordedStepIndex: 0,
      workspace: null,
      diffCapturedTo: undefined,
      candidate: null,
      publication: null,
      lastCommandOutcome: null,
      lastAgentAnswer: null,
      lastDelegation: null,
    };

    /** Fail the Run closed with a bounded reason, and report it as the outcome. */
    const failClosed = async (
      reasonCode: ReasonCode,
      message: string,
      stepId: string,
    ): Promise<StepOutcome> =>
      ended(
        await transition(async (session) => {
          await session.apply(
            failRun(session.state, session.context, { runId, reasonCode, message, stepId }),
          );
          const finished = session.state.runs.get(runId);
          return {
            run,
            execution: 'failed',
            verification: finished?.verification ?? 'pending',
            alreadyRun: false,
            checkResults: finished?.checkResults ?? [],
            steps: finished?.steps ?? [],
            summary: message,
            procedureProvenance: procedure.definition.provenance,
            ...(carried.diffCapturedTo === undefined
              ? {}
              : { diffCapturedTo: carried.diffCapturedTo }),
            // What the arm did, when it acted before the Run failed. The record
            // already carries it on the step's own event, which stays the
            // authoritative copy; a readout that dropped it would tell a person
            // their Run failed and not what it did to somebody else's server
            // first — which is exactly the state `publication-unsettled` names.
            ...(carried.publication === null ? {} : { publication: carried.publication }),
          };
        }),
      );

    /**
     * Everything an arm reads that is not a port, and not one thing that is.
     *
     * The two functions on it are **pre-bound capabilities** rather than a bag
     * somebody looks a capability up in: an arm can open a transition and can
     * fail its Run closed, and cannot construct either from what it holds.
     */
    const scope: StepScope = {
      runId,
      caseId,
      run,
      caseRecord,
      originRunId: plan.originRunId,
      publish,
      briefs,
      checkDefinitions,
      resume: resumePlan,
      workerModels: plan.workerModels,
      diffOut: input.diffOut,
      transition,
      failClosed,
      carried,
    };

    // The delegated workspace is Continuity's own directory in temporary
    // space, and it is destroyed however the Run ends — verified, failed,
    // refused, or thrown. Continuity mutates no working tree, and the one
    // directory it does write is one it made and one it takes away.
    try {
      // **The closed handler table** (ADR-0045 D-E). Five arms over the compiled
      // union, each narrowing it, and a last arm that takes `never` — so a sixth
      // executor kind fails to compile here rather than being silently skipped,
      // which is what this chain did while its last line read
      // `if (step.executor !== 'check') continue`.
      for (const compiled of plan.compiled.steps) {
        const stepSpan = ports.telemetry.startSpan(`continuity.run.step.${compiled.executor}`, {
          ...parent,
          attributes: { 'continuity.run.id': runId, 'continuity.step.id': compiled.stepId },
        });
        const frame: StepFrame = { span: stepSpan, startedAt: ports.clock.now() };
        // Read before the arms narrow `compiled` away, so the last arm can name
        // the step it could not handle.
        const compiledStepId = compiled.stepId;
        try {
          const outcome =
            compiled.executor === 'command'
              ? await runCommandStep(ports, scope, frame, compiled)
              : compiled.executor === 'delegation'
                ? await runDelegationStep(ports, scope, frame, compiled)
                : compiled.executor === 'publish'
                  ? // Unreachable with a `null` capability: a plan that
                    // publishes was refused before any lock (ADR-0057 D-C).
                    // It fails the Run closed all the same, because a started
                    // Run says how it ended (ADR-0045 D-F).
                    ports.publication === null
                    ? await failClosed(
                        'other',
                        `Step "${compiledStepId}" publishes, and this surface holds no ` +
                          'publication capability. The Run is failed rather than left without ' +
                          'an outcome.',
                        compiledStepId,
                      )
                    : await runPublishStep(
                        { ...ports, publication: ports.publication },
                        scope,
                        frame,
                        compiled,
                      )
                  : compiled.executor === 'inference'
                    ? await runInferenceStep(ports, scope, frame, compiled)
                    : compiled.executor === 'check'
                      ? await runCheckStep(ports, scope, frame, compiled)
                      : // **The last arm takes `never`** (ADR-0045 D-E). Every executor kind
                        // has narrowed `compiled` away by here, so a new one would fail to
                        // compile on this line. Reaching it at runtime is impossible; it fails
                        // the Run closed all the same, because a started Run says how it ended.
                        await failClosed('other', unhandledExecutor(compiled), compiledStepId);
          if (outcome.kind === 'ended') return outcome.result;
        } finally {
          stepSpan.end();
        }
      }

      return await transition(async (session) => {
        await session.apply(
          completeRun(session.state, session.context, {
            runId,
            durationMs: Math.max(0, Date.parse(session.context.at) - runStartedAt),
          }),
        );

        const finished = session.state.runs.get(runId);
        const verification = finished?.verification ?? 'pending';
        // The attention reason is derived, not read off a stage the engine wrote:
        // an open Case whose latest Run did not verify says why, and a Case that
        // completed has nothing to say (ADR-0024 D-C).
        const attention = caseAttention(session.state, caseId);
        runSpan.setAttributes({
          'continuity.run.execution': finished?.execution ?? 'succeeded',
          'continuity.run.verification': verification,
          'continuity.reason_code': verification === 'passed' ? 'checks-passed' : 'check-failed',
        });

        return {
          run,
          execution: 'succeeded',
          verification,
          alreadyRun: false,
          checkResults: finished?.checkResults ?? [],
          steps: finished?.steps ?? [],
          summary: attention
            ? attention.summary
            : `Case ${caseId} is complete: every declared Check passed with Proof.`,
          procedureProvenance: procedure.definition.provenance,
          ...(carried.diffCapturedTo === undefined
            ? {}
            : { diffCapturedTo: carried.diffCapturedTo }),
          ...(carried.publication === null ? {} : { publication: carried.publication }),
        };
      });
    } finally {
      if (carried.workspace) await ports.workspace.dispose(carried.workspace);
    }
  } finally {
    // Released last, after the writer lock's final release, however the Run
    // ended — completed, failed, refused, or thrown.
    if (runLock.handle) await runLock.handle.release();
    runSpan.end();
  }
}

// ------------------------------------------------------- the executor arms --

/**
 * **The `command` arm** — run one reviewed binding, store what it printed, and
 * record the step.
 *
 * Its capabilities are the runner, the evidence store its output becomes, and
 * the identifiers its recorded effect needs. It cannot reach a provider, a
 * model, a workspace or the tracker, because none of them is on
 * {@link CommandStepPorts} (ADR-0049 D-F).
 */
export async function runCommandStep(
  ports: CommandStepPorts,
  scope: StepScope,
  frame: StepFrame,
  compiled: CompiledCommandStep,
): Promise<StepOutcome> {
  const { runId, caseId, transition, failClosed, carried } = scope;
  const { workspace } = carried;
  const stepSpan = frame.span;
  const stepStartedAt = frame.startedAt;
  let { recordedStepIndex, lastCommandOutcome } = carried;
  try {
    const step = compiled.step;
    // The reviewed bounds, resolved once when the plan was compiled.
    const spec = compiled.spec;
    // Where this step runs is not an optimization: it is what makes
    // "the declared Checks verified the agent's work" true rather than a
    // statement about the wrong tree.
    const outcome = await ports.commands.run(spec, workspace ? { cwd: workspace.path } : {});
    const evidence = await storeCommandEvidence(ports, outcome, workspace ? 'runner' : undefined);
    lastCommandOutcome = { ref: step.commandRef, outcome, evidence };

    const aborted = outcome.timedOut || outcome.exitCode === null;
    recordedStepIndex += 1;
    const stepData: RunStepCompletedData = {
      runId,
      caseId,
      stepId: step.stepId,
      stepIndex: recordedStepIndex,
      title: step.title,
      executor: 'command',
      status: outcome.exitCode === 0 && !outcome.timedOut ? 'passed' : 'failed',
      action: spec.argv.join(' '),
      startedAt: stepStartedAt,
      durationMs: outcome.durationMs,
      workspace: workspace ? 'delegated-workspace' : 'consumer-root',
      commandResult: {
        exitCode: outcome.exitCode,
        signal: outcome.signal,
        timedOut: outcome.timedOut,
        stdout: evidence.stdout,
        stderr: evidence.stderr,
      },
      effects: [
        {
          effectId: ports.ids.next('effect'),
          // What this step may do outside Continuity's record, taken
          // from the compiled plan rather than restated per arm.
          type: compiled.effect,
          summary: NO_EFFECT_SUMMARY,
          reversible: true,
        },
      ],
    };
    await transition(async (session) => {
      await session.apply(recordStep(session.state, session.context, { step: stepData }));
    });

    // A non-zero exit does not abort: the declared Check still reads the
    // report, which is what makes "the command passed but the Check failed"
    // — and its converse — expressible. A timeout or a process that never
    // produced an exit code leaves no trustworthy report, so it does.
    if (aborted) {
      const reasonCode: ReasonCode = outcome.timedOut ? 'step-timeout' : 'command-failed';
      const message = outcome.timedOut
        ? `The declared command exceeded its ${spec.timeoutMs} ms timeout.`
        : `The declared command did not produce an exit code (signal ${outcome.signal ?? 'unknown'}).`;
      stepSpan.recordFailure(reasonCode, message);
      return await failClosed(reasonCode, message, step.stepId);
    }
    return CONTINUE;
  } finally {
    carried.recordedStepIndex = recordedStepIndex;
    carried.lastCommandOutcome = lastCommandOutcome;
  }
}

/**
 * **The `delegation` arm** — restore the candidate a continuation names, or run
 * the worker in a standalone clone and observe what it did.
 *
 * It holds {@link DelegationStepPorts}: the workspace port whole, because
 * creating, observing, diffing, committing, storing and restoring are all its
 * own work, and it is the only executor that holds it. It reaches no provider.
 */
export async function runDelegationStep(
  ports: DelegationStepPorts,
  scope: StepScope,
  frame: StepFrame,
  compiled: CompiledDelegationStep,
): Promise<StepOutcome> {
  const { runId, caseId, caseRecord, originRunId, publish, briefs, diffOut } = scope;
  const { transition, failClosed, carried, workerModels } = scope;
  const resumePlan = scope.resume;
  const stepSpan = frame.span;
  const stepStartedAt = frame.startedAt;
  let { recordedStepIndex, workspace, candidate, lastDelegation } = carried;
  try {
    const step = compiled.step;
    const spec = compiled.spec;

    // **The one thing a continuation restores** (ADR-0048 D-I). The
    // observation is on the record and the tree is in the artifact the
    // record names, so this step is rebuilt rather than performed again
    // — no worker is invoked, nothing is paid for a second time, and
    // the candidate the publish step is about is bit-for-bit the one
    // the interrupted Run verified.
    //
    // What is deliberately **not** restored with it: any verification.
    // Every Check below is re-evaluated against the tree this restore
    // produced and the reports this Run's own commands print.
    const restore = resumePlan?.restored.get(step.stepId);
    if (restore) {
      try {
        workspace =
          workspace ??
          (await ports.workspace.restoreCandidate({
            artifact: restore.candidate.artifact,
            commit: restore.candidate.commit,
            ref: restore.candidate.ref,
            baseRevision: restore.result.workspace.baseRevision,
          }));
      } catch (error) {
        // The plan is derived from the record alone and guard 17 forbids
        // it from naming a filesystem, so "is the artifact there, and are
        // its bytes the recorded ones" is a question it structurally
        // cannot ask. It is asked here, after `run.started`, and a
        // `UsageError` may not escape a started Run (ADR-0045 D-F) — so
        // the adapter's own reason code fails the Run closed.
        const failure =
          error instanceof ContinuityError
            ? { reasonCode: error.reasonCode, message: error.message }
            : { reasonCode: 'other' as const, message: String(error) };
        stepSpan.recordFailure(failure.reasonCode, failure.message);
        return await failClosed(
          boundedReasonCode(failure.reasonCode),
          failure.message,
          step.stepId,
        );
      }

      const observed = restore.result;
      lastDelegation = {
        changedPaths: observed.diff.changedPaths,
        pathsTruncated: observed.diff.pathsTruncated,
        patch: observed.diff.patch,
      };
      candidate = {
        commit: restore.candidate.commit,
        diffDigest: observed.diff.patch.digest,
        delegation: observed,
      };

      recordedStepIndex += 1;
      const restoredStep: RunStepCompletedData = {
        runId,
        caseId,
        stepId: step.stepId,
        stepIndex: recordedStepIndex,
        title: step.title,
        executor: 'delegation',
        status: 'passed',
        // System-authored, and it says what happened rather than what
        // the worker did: no worker ran here, and the record must never
        // let a restore read as a second delegation.
        action:
          `Restore the candidate Run ${restore.from.runId} recorded at step ` +
          `${restore.from.stepIndex} from its durable artifact ` +
          `(${restore.candidate.artifact.digest}). No worker was invoked.`,
        startedAt: stepStartedAt,
        durationMs: Math.max(0, Date.parse(ports.clock.now()) - Date.parse(stepStartedAt)),
        replayedFrom: { runId: restore.from.runId, stepIndex: restore.from.stepIndex },
        // Verbatim: what the runner observed **is** the prior Run's
        // observation, and re-deriving it would be a claim about a
        // moment that has passed.
        delegationResult: observed,
        effects: [
          {
            effectId: ports.ids.next('effect'),
            type: compiled.effect,
            summary: NO_EFFECT_SUMMARY,
            reversible: true,
          },
        ],
      };
      await transition(async (session) => {
        await session.apply(recordStep(session.state, session.context, { step: restoredStep }));
      });
      return CONTINUE;
    }

    const brief = briefs.get(`${step.briefRef.briefId}@${step.briefRef.version}`);
    // Unreachable: the Brief map is built from the compiled plan's own
    // delegation steps. It fails the Run **closed** rather than throwing,
    // because a `UsageError` may escape only before the Run record
    // exists (ADR-0045 D-F).
    if (!brief) {
      return await failClosed(
        'other',
        `Step "${step.stepId}" delegates against Brief ${step.briefRef.briefId}@` +
          `${step.briefRef.version}, which this Run did not resolve. The Run is failed ` +
          'rather than left without an outcome.',
        step.stepId,
      );
    }

    // The consumer's own tree, before and after. A diff of the clone
    // cannot see outside the clone, so this is the only observation that
    // can ever say a worker reached back into the repository it was
    // cloned from (ADR-0025 D-F).
    const before = await ports.workspace.observeSource();
    workspace = workspace ?? (await ports.workspace.create());

    // **What the reviewed binding asked for**, resolved with the plan and
    // supplied here (ADR-0058 D-C). Absent for a binding that declares
    // nothing, which is every binding any consumer had before this
    // version: nothing is then supplied and the environment is exactly
    // what it always was.
    //
    // Continuity composes **no argv** from it. The value goes into two
    // named variables and the mapping to a command line is the consumer's
    // own script, forever — which is what keeps the core from branching on
    // a catalog id and the product from depending on one vendor's CLI. And
    // nothing here is enforcement: the worker calls its own model on its
    // own account, may ignore the variables entirely, and reports nothing
    // back that anything reads.
    const requested = workerModels.get(step.workerRef);
    const supplied =
      requested === undefined
        ? undefined
        : {
            [CONTINUITY_WORKER_MODEL]: requested.wireModelId,
            [CONTINUITY_WORKER_EFFORT]: requested.effort,
          };

    // The Brief reaches the worker on stdin, bounded — never as an
    // interpolated argument, never as a file planted in the clone, never
    // through the environment. Whatever the worker prints back is
    // recorded and read by nothing. **That rule is about the Brief and
    // this increment does not relax it**: what the environment carries is
    // a tier a human reviewed, not the instructions.
    const outcome = await ports.commands.run(spec, {
      cwd: workspace.path,
      stdin: brief.text,
      ...(supplied === undefined ? {} : { supplied }),
    });
    const after = await ports.workspace.observeSource();
    const diff = await ports.workspace.diff(workspace, spec.maxOutputBytes);

    const stdout = await ports.evidence.put({
      kind: 'worker-stdout',
      payload: outcome.stdout,
      truncated: outcome.stdoutTruncated,
      retentionReason: 'explanation-context',
      producer: 'worker',
    });
    const stderr = await ports.evidence.put({
      kind: 'worker-stderr',
      payload: outcome.stderr,
      truncated: outcome.stderrTruncated,
      retentionReason: 'explanation-context',
      producer: 'worker',
    });
    const patch = await ports.evidence.put({
      kind: 'workspace-diff',
      payload: diff.patch,
      truncated: diff.patchTruncated,
      retentionReason: 'explanation-context',
      producer: 'runner',
    });

    const boundaryHeld =
      before.head === after.head &&
      JSON.stringify([...before.changedPaths].sort()) ===
        JSON.stringify([...after.changedPaths].sort());

    const observed: DelegationResult = {
      workerRef: step.workerRef,
      brief: {
        briefId: brief.briefId,
        version: brief.version,
        digest: brief.digest,
      },
      workspace: {
        kind: 'standalone-clone',
        isolation: 'workspace-isolation-not-a-security-boundary',
        baseRevision: workspace.baseRevision,
      },
      exitCode: outcome.exitCode,
      signal: outcome.signal,
      timedOut: outcome.timedOut,
      durationMs: outcome.durationMs,
      stdout,
      stderr,
      diff: {
        producer: 'runner',
        changedPaths: [...diff.changedPaths],
        pathsTruncated: diff.pathsTruncated,
        filesChanged: diff.filesChanged,
        insertions: diff.insertions,
        deletions: diff.deletions,
        patch,
      },
      boundary: {
        producer: 'runner',
        excludes: '.continuity/',
        before: {
          head: before.head,
          changedPaths: [...before.changedPaths],
          pathsTruncated: before.pathsTruncated,
        },
        after: {
          head: after.head,
          changedPaths: [...after.changedPaths],
          pathsTruncated: after.pathsTruncated,
        },
        unchanged: boundaryHeld,
      },
      // What was **asked for**, recorded beside every other observation and
      // unlike every other observation: nothing here was observed. The
      // runner put these two values in the worker's environment; whether
      // the worker read them, and what it ran on, is not in this record or
      // in any other (wording rule 19). Absent when the binding declared
      // nothing, and absence is the honest answer.
      ...(requested === undefined
        ? {}
        : {
            workerModel: {
              catalogId: requested.catalogId,
              effort: requested.effort,
              wireModelId: requested.wireModelId,
            },
          }),
    };

    // What a scope Check will judge, taken from the result that was just
    // built rather than from the worker: `changedPaths` is the runner's
    // own observation, and the patch reference is the artefact a person
    // would open to check the Check.
    lastDelegation = {
      changedPaths: observed.diff.changedPaths,
      pathsTruncated: observed.diff.pathsTruncated,
      patch,
    };

    // The candidate commit is made **here**, at the moment the diff was
    // observed, and only when the Procedure declares a publish step
    // (ADR-0029 D-E). The declared suite runs in this same clone next
    // and can write into it; committing now means the published tree is
    // exactly the tree the declared commands were executed against, by
    // construction rather than by a comparison somebody has to get
    // right. A worker that changed nothing produces no candidate.
    //
    // **And it is made durable here too** (ADR-0039 D-F, ADR-0046 D-I).
    // The order is forced rather than chosen: the commit message reads
    // the observation, so the observation is built first; the commit's
    // sha is part of the identity, so the commit precedes it; and the
    // artifact must exist before the event that claims it, so the bundle
    // precedes the append below. A process killed between them leaves an
    // orphan file, which is the recoverable direction — a ledger entry
    // naming an artifact that does not exist is not.
    let identity: DelegationResult['candidate'];
    let notStored: string | null = null;
    if (publish && boundaryHeld && diff.filesChanged > 0) {
      const commit = await ports.workspace.commitObserved(
        workspace,
        candidateCommitMessage({
          runId,
          caseId,
          caseTitle: caseRecord.title,
          delegation: observed,
        }),
      );
      try {
        identity = {
          producer: 'runner',
          // Anchored to the origin Run of the continuation chain, not to
          // this Run (ADR-0039 D-G). Today they are the same id.
          originRunId: originRunId,
          commit,
          ref: publish.ref,
          artifact: await ports.workspace.storeCandidate({
            workspace,
            commit,
            ref: publish.ref,
            stagingKey: `${runId}.${step.stepId}`,
          }),
        };
      } catch (error) {
        notStored = error instanceof Error ? error.message : String(error);
      }
    }

    // The observation, plus the identity when there is one. A delegation
    // that made no candidate carries no `candidate`, and so does one
    // whose artifact could not be written — the Run fails below, and the
    // record never names something that is not there.
    const delegationResult: DelegationResult =
      identity === undefined ? observed : { ...observed, candidate: identity };
    if (identity) {
      candidate = {
        commit: identity.commit,
        diffDigest: patch.digest,
        delegation: delegationResult,
      };
    }

    recordedStepIndex += 1;
    const stepData: RunStepCompletedData = {
      runId,
      caseId,
      stepId: step.stepId,
      stepIndex: recordedStepIndex,
      title: step.title,
      executor: 'delegation',
      // The same rule a `command` step follows, and for the same reason:
      // the step's status mirrors how the process ended, and the Run's
      // verdict is the declared Checks' alone (invariant 6).
      status: outcome.exitCode === 0 && !outcome.timedOut ? 'passed' : 'failed',
      action:
        `Delegate to the reviewed bound command "${step.workerRef}" in a standalone ` +
        `clone, against Brief ${brief.briefId}@${brief.version}`,
      startedAt: stepStartedAt,
      durationMs: outcome.durationMs,
      delegationResult,
      effects: [
        {
          effectId: ports.ids.next('effect'),
          type: compiled.effect,
          summary: NO_EFFECT_SUMMARY,
          reversible: true,
        },
      ],
    };
    await transition(async (session) => {
      await session.apply(recordStep(session.state, session.context, { step: stepData }));
    });
    stepSpan.setAttributes({
      'continuity.reason_code': boundaryHeld ? 'check-passed' : 'workspace-boundary-crossed',
    });

    // The boundary observation's failure is a failure of the Run, not a
    // warning: the worker changed something outside the workspace it was
    // given, and no verdict taken afterwards would mean anything.
    if (!boundaryHeld) {
      const message =
        `The worker changed the consumer's own repository while it ran, outside the ` +
        `workspace it was given. HEAD ${before.head === after.head ? 'did not move' : `moved from ${before.head} to ${after.head}`}; ` +
        `the working tree reported ${before.changedPaths.length} changed ` +
        `${before.changedPaths.length === 1 ? 'path' : 'paths'} before and ` +
        `${after.changedPaths.length} after (\`.continuity/\` excluded — the Run writes ` +
        'its own record there). Workspace isolation is a label, not a boundary: nothing ' +
        'prevented this, and the Run is failed because the observation is what makes it ' +
        'visible.';
      // `workspace-boundary-crossed`, not `boundary-violated`:
      // "violated" implies a boundary existed to violate, and this
      // product's whole claim is that there is none — only observation
      // after the fact. The code names what was observed (ADR-0026 D-J).
      stepSpan.recordFailure('workspace-boundary-crossed', message);
      return await failClosed('workspace-boundary-crossed', message, step.stepId);
    }

    // A candidate with no durable form fails the Run **closed**, and the
    // step above is recorded first (ADR-0046 D-I). Both halves are
    // deliberate: the observation is true and a person needs to see it,
    // and the Run must not carry on to a publish step with a candidate
    // that could never be continued from. The same shape the boundary
    // refusal above has, for the same reason — and never a `throw`,
    // because a `UsageError` may escape only before the Run record
    // exists (ADR-0045 D-F).
    if (notStored !== null) {
      stepSpan.recordFailure('candidate-artifact-not-stored', notStored);
      return await failClosed('candidate-artifact-not-stored', notStored, step.stepId);
    }

    // The one place an observed diff may leave, and only after the
    // boundary held: never hand the owner bytes from a broken boundary
    // (ADR-0022's capture discipline, reused verbatim).
    if (diffOut !== undefined) {
      await ports.workspace.captureDiff(diffOut, diff.patch);
      carried.diffCapturedTo = diffOut;
    }

    // A non-zero exit changes nothing — a worker that gave up produces an
    // empty diff and failing Checks, and a worker that exited non-zero
    // having fixed the problem is judged by the Checks like any other. A
    // timeout or a process that never produced an exit code leaves no
    // trustworthy observation, so it fails the step closed.
    if (outcome.timedOut || outcome.exitCode === null) {
      const reasonCode: ReasonCode = outcome.timedOut ? 'step-timeout' : 'command-failed';
      const message = outcome.timedOut
        ? `The worker exceeded its reviewed ${spec.timeoutMs} ms timeout and its process ` +
          'group was terminated. What it had written by then is in the observed diff; ' +
          'there is no trustworthy observation of a worker that was cut off, so the Run ' +
          'fails rather than judging one.'
        : `The worker did not produce an exit code (signal ${outcome.signal ?? 'unknown'}).`;
      stepSpan.recordFailure(reasonCode, message);
      return await failClosed(reasonCode, message, step.stepId);
    }
    return CONTINUE;
  } finally {
    carried.recordedStepIndex = recordedStepIndex;
    carried.workspace = workspace;
    carried.candidate = candidate;
    carried.lastDelegation = lastDelegation;
  }
}

/**
 * **The `publish` arm** — the one executor that may reach a provider, and the
 * only holder of {@link PublishStepPorts} in the product.
 *
 * It runs no command, touches no workspace and invokes no model: the tree it
 * publishes was committed when the diff was observed, and all it needs of the
 * clone is a path to push from. The ledger is here because the grant is re-read
 * at the moment of acting rather than trusted from `run.started` (ADR-0030 D-E).
 */
export async function runPublishStep(
  ports: PublishStepPorts,
  scope: StepScope,
  frame: StepFrame,
  compiled: CompiledPublishStep,
): Promise<StepOutcome> {
  const { runId, caseId, run, caseRecord, publish, checkDefinitions } = scope;
  const { transition, failClosed, carried } = scope;
  const { workspace, candidate } = carried;
  const stepSpan = frame.span;
  const stepStartedAt = frame.startedAt;
  let { recordedStepIndex } = carried;
  try {
    const step = compiled.step;
    // Unreachable: the preflight ran before `run.started`, and a
    // Procedure with a publish step cannot reach here without it. It
    // fails the Run **closed** rather than throwing, because a
    // `UsageError` may escape only before the Run record exists
    // (ADR-0045 D-F).
    if (!publish) {
      return await failClosed(
        'other',
        `Step "${step.stepId}" publishes a candidate, and this Run holds no publication ` +
          'preflight. The Run is failed rather than left without an outcome.',
        step.stepId,
      );
    }

    const record = async (
      status: 'passed' | 'failed',
      action: string,
      result: PublicationResult | null,
    ): Promise<void> => {
      recordedStepIndex += 1;
      const published = result?.observed.remoteRefSha != null;
      const stepData: RunStepCompletedData = {
        runId,
        caseId,
        stepId: step.stepId,
        stepIndex: recordedStepIndex,
        title: step.title,
        executor: 'publish',
        status,
        action,
        startedAt: stepStartedAt,
        durationMs: Math.max(0, Date.parse(ports.clock.now()) - Date.parse(stepStartedAt)),
        ...(result === null ? {} : { publicationResult: result }),
        effects: [
          {
            effectId: ports.ids.next('effect'),
            type: published ? 'external-publication' : 'none',
            summary: published
              ? `Pushed ${publish.ref} to ${publish.target.host}/` +
                `${publish.target.container}` +
                (result?.observed.pullRequest
                  ? ` and opened pull request #${result.observed.pullRequest.number}.`
                  : '; no pull request was opened.')
              : NO_PUBLICATION_SUMMARY,
            // A published branch is a permanent fact on somebody
            // else's server. Continuity does not delete a branch it
            // published, and cleanup is the human's.
            reversible: !published,
          },
        ],
      };
      await transition(async (session) => {
        await session.apply(recordStep(session.state, session.context, { step: stepData }));
      });
    };

    // **Read fresh, at the moment of acting** (ADR-0030 D-E). The world
    // can move between a Run's transitions now, and two of the things
    // this step depends on belong to somebody else: the Case's latest
    // acceptance, which a human may have superseded while the worker
    // ran, and this Run's own Check results.
    //
    // The read is lockless deliberately. Holding the writer lock across
    // it would not make it fresher — an acceptance can land one
    // microsecond after the lock is released — and holding it across the
    // *act* is exactly what C3 forbids. What matters is that the grant
    // is re-derived from a fresh replay rather than trusted from what
    // `run.started` saw.
    const atActing = await readState(ports);
    const authorising = atActing.cases.get(caseId)?.decisionIds.at(-1);
    const decision = authorising ? atActing.decisions.get(authorising) : undefined;
    const grantNow = decision ? readPublishGrant(decision) : null;

    // The gate at the moment of acting: the publish step acts if and
    // only if every completion condition of the Case is satisfied by
    // this Run's Check results — the same question `completeRun` asks,
    // asked with the same function. Not "the commands exited 0", and
    // not "no step failed" (invariant 6).
    const assessment = assessCompletion(caseRecord, atActing.runs.get(runId)?.checkResults ?? []);
    if (!assessment.satisfied) {
      await record(
        'failed',
        'Publish nothing: the Case’s declared completion conditions are not satisfied by ' +
          'this Run, so there is nothing verified to publish.',
        null,
      );
      return CONTINUE;
    }
    if (grantNow === null || grantNow.container !== publish.target.container) {
      await record(
        'failed',
        'Publish nothing: the permission this Run started under was withdrawn while it ' +
          'ran. A later acceptance of this Case supersedes the one that authorised the ' +
          'effect, and what a Run may do is what the latest Decision says — read at the ' +
          'moment of acting, not at the moment of starting. The verified work stands.',
        null,
      );
      return CONTINUE;
    }
    if (candidate === null) {
      await record(
        'passed',
        'Publish nothing: the delegated worker changed nothing, so there is no candidate.',
        null,
      );
      return CONTINUE;
    }

    // **The arm observes before it acts** (ADR-0047 D-D). Both provider
    // writes are conditional on what the provider already holds for this
    // identity, which is what makes one grant one branch across a crash:
    // a Run that pushed and died leaves a branch this identity can
    // recognise as its own, and finishing an interrupted act is not
    // repeating it. The write surface does not move — exactly two
    // operations still change anything at a provider.
    const made = candidate;
    const baseRevision = made.delegation.workspace.baseRevision;
    const acted = await actOnPublication(
      ports,
      {
        target: publish.target,
        ref: publish.ref,
        branch: publish.branch,
        baseBranch: publish.baseBranch,
        commit: made.commit,
        baseRevision,
        diffDigest: made.diffDigest,
        decisionId: publish.decisionId,
        grantEntry: publish.grant.entry,
      },
      workspace?.path ?? '',
      {
        title: pullRequestTitle(caseRecord.title),
        body: (observed) =>
          pullRequestBody({
            run,
            caseTitle: caseRecord.title,
            intendedOutcome: caseRecord.intendedOutcome,
            delegation: made.delegation,
            checkResults: atActing.runs.get(runId)?.checkResults ?? [],
            checkLimits: checkLimits(checkDefinitions),
            baseBranch: publish.baseBranch,
            base: {
              host: publish.target.host,
              container: publish.target.container,
              baseBranch: publish.baseBranch,
              baseRevision,
              observed: observed ?? null,
            },
            decisionId: publish.decisionId,
            grantEntry: publish.grant.entry,
          }),
      },
    );

    // A failed publish never fails the Run and never blocks completion:
    // if every declared Check passed with Proof, the Case is complete,
    // and an effect that could not be applied must not un-complete
    // verified work (ADR-0029 D-I). The step records what happened.
    await record(acted.settled ? 'passed' : 'failed', acted.action, acted.result);
    carried.publication = acted.result;

    // **The one exception ADR-0029 D-I never covered** (ADR-0047's dated
    // note of 2026-07-31, implemented by ADR-0048 D-F). D-I is right
    // about an effect that was **not** applied: nothing reached the
    // provider, the verified work stands, and publishing again is a new
    // human act. It is wrong about an effect that was **half** applied,
    // because completion is what makes the half-state permanent: a
    // completed Case refuses every future Run at the engine, so the act
    // the human authorised — one branch *and* one pull request — would
    // become unfinishable while the record read "done".
    //
    // So the Run fails closed, the Case stays open, and its attention
    // line is this message. The act that answers it is the continuation
    // named below, which re-enters this same arm under the same identity
    // and opens only the half that is missing.
    if (unsettledPublication(acted.result)) {
      const observed = acted.result.observed.remoteRefSha;
      const message =
        `Run ${runId} pushed the candidate branch and did not open a pull request for it, ` +
        `so the effect a human authorised is half applied and the Case is not complete. ` +
        `${publish.ref} at ${publish.target.host}/${publish.target.container} ` +
        (observed === null
          ? 'was pushed and could not be read back, so what the provider holds is unknown'
          : `holds ${observed.slice(0, 12)}`) +
        `; no pull request against ${publish.baseBranch} exists on the record. ` +
        'The verified work stands and nothing is redone: continue this Run, and it will ' +
        'observe what the provider already holds and open only the pull request.\n' +
        `  continuity run start --resume ${runId}\n` +
        'The permission is not spent twice by doing so: a grant authorises one published ' +
        'candidate, and this is that candidate being finished.';
      stepSpan.recordFailure('publication-unsettled', message);
      return await failClosed('publication-unsettled', message, step.stepId);
    }
    return CONTINUE;
  } finally {
    carried.recordedStepIndex = recordedStepIndex;
  }
}

/**
 * **The `inference` arm** — replay the answer a continuation carries, or ask the
 * declared channel once.
 *
 * {@link InferenceStepPorts} is the model channel, the report parser, and the
 * evidence the answer is stored as. No provider, no workspace, no command
 * runner.
 */
export async function runInferenceStep(
  ports: InferenceStepPorts,
  scope: StepScope,
  frame: StepFrame,
  compiled: CompiledInferenceStep,
): Promise<StepOutcome> {
  const { runId, caseId, caseRecord, transition, failClosed, carried } = scope;
  const resumePlan = scope.resume;
  const { lastCommandOutcome } = carried;
  const stepSpan = frame.span;
  const stepStartedAt = frame.startedAt;
  let { recordedStepIndex, lastAgentAnswer } = carried;
  try {
    const step = compiled.step;
    // **The one thing a continuation carries** (ADR-0034 D-D). The
    // answer is on the record, whole and schema-validated, so this step
    // is replayed rather than asked — always, and not only when the
    // declared source happens to be unavailable. That is what makes it
    // *resume* rather than a fallback.
    //
    // What is deliberately **not** carried with it: the grounding. The
    // replayed answer is checked against the **redone** command's
    // report, so if the report moved the Check fails and the Case is not
    // verified. A resumption can therefore end worse than a fresh
    // attempt, and it can never end better than the Checks say.
    const replay = resumePlan?.replayed.get(step.stepId);
    if (replay) {
      // Stored again by this Run, so its own Check has Proof to read:
      // evidence is content-addressed, so the same answer is the same
      // evidence, and storing it twice stores it once.
      const answerEvidence = await ports.evidence.put({
        kind: 'agent-answer',
        payload: canonicalJson(toRecord(replay.answer)),
        truncated: false,
        retentionReason: 'required-by-completion-rule',
      });
      lastAgentAnswer = { answer: replay.answer, evidence: answerEvidence };

      recordedStepIndex += 1;
      const replayedStep: RunStepCompletedData = {
        runId,
        caseId,
        stepId: step.stepId,
        stepIndex: recordedStepIndex,
        title: step.title,
        executor: 'inference',
        status: 'passed',
        // System-authored, and it says what happened rather than what
        // the answer was: no model was invoked here, and the record
        // must never let a replay read as a fresh consultation.
        action:
          `Replay the answer Run ${replay.from.runId} recorded at step ` +
          `${replay.from.stepIndex}. No model was invoked.`,
        startedAt: stepStartedAt,
        durationMs: Math.max(0, Date.parse(ports.clock.now()) - Date.parse(stepStartedAt)),
        replayedFrom: { runId: replay.from.runId, stepIndex: replay.from.stepIndex },
        // Verbatim: the execution being recorded **is** the prior Run's
        // execution, and minting a fresh one would claim a model was
        // consulted when none was.
        execution: replay.execution,
        agentResult: {
          answerRef: replay.answerRef,
          answer: replay.answer,
          answerEvidence,
        },
        effects: [
          {
            effectId: ports.ids.next('effect'),
            type: compiled.effect,
            summary: NO_EFFECT_SUMMARY,
            reversible: true,
          },
        ],
      };
      await transition(async (session) => {
        await session.apply(recordStep(session.state, session.context, { step: replayedStep }));
      });
      return CONTINUE;
    }

    // Unreachable: the compiler refuses an `inference` step whose
    // declared `evidence_ref` no earlier step produces, before
    // `run.started` (ADR-0045 D-B). Failed closed for the same reason
    // every other unreachable structural defect here is.
    if (!lastCommandOutcome) {
      return await failClosed(
        'other',
        `Step "${step.stepId}" reads the report a declared command printed, and this Run ` +
          'produced none. The Run is failed rather than left without an outcome.',
        step.stepId,
      );
    }

    const { slices, composed } = composeAgentContext(
      step,
      caseRecord,
      ports.reports.assertionDescriptions(lastCommandOutcome.outcome.stdout),
    );

    // The adapter composes whatever it needs and drops it. Only the
    // system-authored objective — versioned in the Procedure — is recorded.
    let returned: unknown;
    let provenance;
    let catalogVersion;
    try {
      const invocation = await ports.models.invoke({
        objective: step.objective,
        modelId: step.model.catalogId,
        effort: step.model.effort,
        answerRef: step.answerRef,
        caseId,
        evidence: slices,
      });
      returned = invocation.answer;
      provenance = invocation.provenance;
      catalogVersion = invocation.catalogVersion;
      // Actual usage is operational telemetry: a span attribute retained
      // only under a diagnostic capture policy, never product truth.
      if (invocation.usage) {
        stepSpan.setAttributes({
          'gen_ai.usage.input_tokens': String(invocation.usage.inputTokens),
          'gen_ai.usage.output_tokens': String(invocation.usage.outputTokens),
        });
      }
    } catch (error) {
      if (error instanceof ModelMismatchError) {
        stepSpan.recordFailure('model-mismatch', error.message);
        return await failClosed('model-mismatch', error.message, step.stepId);
      }
      if (!(error instanceof AgentUnavailableError)) throw error;
      stepSpan.recordFailure('agent-unavailable', error.message);
      return await failClosed('agent-unavailable', error.message, step.stepId);
    }

    // Validation happens before anything is recorded: an answer that does
    // not match the closed shape is never persisted, and the failure that
    // reports it never echoes the answer back.
    const answerRecord = toRecord<unknown>(returned);
    const validation = validateRecord('agent-answer.schema.json', answerRecord);
    if (!validation.valid) {
      const message =
        `The answer for step "${step.stepId}" does not match the declared ` +
        `"${step.answerRef}" shape, so it was not recorded. ` +
        new SchemaValidationError('agent-answer.schema.json', validation.errors).message;
      stepSpan.recordFailure('agent-answer-invalid', message);
      return await failClosed('agent-answer-invalid', message, step.stepId);
    }
    const answer = returned as AgentAnswer;

    const answerEvidence = await ports.evidence.put({
      kind: 'agent-answer',
      payload: canonicalJson(answerRecord),
      truncated: false,
      retentionReason: 'required-by-completion-rule',
    });
    lastAgentAnswer = { answer, evidence: answerEvidence };

    // Model and effort come from the versioned Procedure, so the selection
    // was made by publishing a reviewed definition, not by a per-run flag.
    // Provenance is the submitter's claim, recorded as such; the advisory
    // request is recorded so every surface can label it advisory.
    const execution: StepExecution = {
      modelId: step.model.catalogId,
      effort: step.model.effort,
      selectedBy: 'policy',
      justification: step.justification,
      composedContext: composed,
      ...(provenance ? { provenance } : {}),
      ...(step.requested ? { requested: step.requested } : {}),
      ...(catalogVersion ? { catalogVersion } : {}),
    };

    recordedStepIndex += 1;
    const stepData: RunStepCompletedData = {
      runId,
      caseId,
      stepId: step.stepId,
      stepIndex: recordedStepIndex,
      title: step.title,
      executor: 'inference',
      status: 'passed',
      // System-authored, naming the objective. Never model text.
      action: `Answer one objective from the evidence given: ${step.objective}`,
      startedAt: stepStartedAt,
      durationMs: Math.max(0, Date.parse(ports.clock.now()) - Date.parse(stepStartedAt)),
      execution,
      agentResult: {
        answerRef: step.answerRef,
        answer,
        answerEvidence,
      },
      effects: [
        {
          effectId: ports.ids.next('effect'),
          type: compiled.effect,
          summary: NO_EFFECT_SUMMARY,
          reversible: true,
        },
      ],
    };
    await transition(async (session) => {
      await session.apply(recordStep(session.state, session.context, { step: stepData }));
    });
    return CONTINUE;
  } finally {
    carried.recordedStepIndex = recordedStepIndex;
    carried.lastAgentAnswer = lastAgentAnswer;
  }
}

/**
 * **The `check` arm** — evaluate one declared Check once per completion
 * condition it verifies, and cite what it read.
 *
 * {@link CheckStepPorts} is the evaluator and nothing that produces evidence:
 * what this arm judges is what earlier arms carried to it, which is the same
 * separation of execution from verification the compiled plan already states.
 */
export async function runCheckStep(
  ports: CheckStepPorts,
  scope: StepScope,
  frame: StepFrame,
  compiled: CompiledCheckStep,
): Promise<StepOutcome> {
  const { runId, caseId, caseRecord, transition, failClosed, carried } = scope;
  const { lastCommandOutcome, lastAgentAnswer, lastDelegation } = carried;
  const stepSpan = frame.span;
  const stepStartedAt = frame.startedAt;
  let { recordedStepIndex } = carried;
  try {
    const step = compiled.step;
    const resolved = compiled.check;
    // Unreachable: the Run path asserts the Case declares every Check the
    // Procedure evaluates **before** it compiles, so a compiled Run plan
    // never carries an unresolved one. It fails the Run closed rather
    // than throwing, because a `UsageError` may escape only before the
    // Run record exists (ADR-0045 D-F).
    if (!resolved) {
      return await failClosed(
        'other',
        `Step "${step.stepId}" evaluates ${step.checkId}@${step.checkVersion}, which this ` +
          'Run did not resolve. The Run is failed rather than left without an outcome.',
        step.stepId,
      );
    }
    // What this Check reads was settled when the plan was compiled: a
    // step reads a product an earlier step produces, or the Procedure
    // does not compile (ADR-0045 D-B). A scope Check is the one whose
    // evidence is not a command's report (ADR-0035 D-D).
    //
    // It is carried as the compiler's own closed value rather than as two
    // booleans derived from it. Until `C12` it was the pair, computed here and
    // branched on again inside `proofFor` — a decision the compiler had already
    // made, re-derived downstream in a shape that admits a state the union does
    // not: both true (ADR-0051 D-A).
    const reads = compiled.reads?.product ?? null;

    // One check step, one evaluation per completion condition it verifies —
    // each reading that condition's own parameters and attributed to it
    // alone. A Case that declares this Check names at least one condition, or
    // the Procedure step would have been refused above.
    const evaluations = conditionEvaluations(
      caseRecord,
      resolved.definition.checkId,
      resolved.definition.version,
    );
    for (const target of evaluations) {
      const evaluation = await ports.checks.evaluate({
        definition: resolved.definition,
        params: target.params,
        report: lastCommandOutcome?.outcome.stdout ?? '',
        reportTruncated: lastCommandOutcome?.outcome.stdoutTruncated ?? false,
        // Which binding the preceding step ran, and how it exited — the
        // exit-code Check's whole evidence.
        ...(lastCommandOutcome
          ? {
              command: {
                ref: lastCommandOutcome.ref,
                exitCode: lastCommandOutcome.outcome.exitCode,
              },
            }
          : {}),
        // Grounding is a comparison, so the evaluator receives the answer and
        // the report it was composed from.
        ...(reads === 'agent-answer' && lastAgentAnswer
          ? { agentAnswer: lastAgentAnswer.answer }
          : {}),
        // The runner's own observation of its own clone, and only that: the
        // patch reference is deliberately not handed over, so a Check
        // structurally cannot decide from an evidence payload.
        ...(reads === 'delegation-diff' && lastDelegation
          ? {
              delegationDiff: {
                changedPaths: lastDelegation.changedPaths,
                pathsTruncated: lastDelegation.pathsTruncated,
              },
            }
          : {}),
      });
      const durationMs = Math.max(0, Date.parse(ports.clock.now()) - Date.parse(stepStartedAt));

      // The Proof this Check cites: whatever it actually read. `null`
      // means it read something this Run did not produce, which the
      // compiler refuses before `run.started` — so it is unreachable,
      // and it fails the Run closed rather than throwing (ADR-0045 D-F).
      const proof = proofFor({
        reads,
        command: lastCommandOutcome,
        answer: lastAgentAnswer,
        delegation: lastDelegation,
      });
      if (proof === null) {
        return await failClosed(
          'other',
          `Check ${resolved.definition.checkId} was evaluated with no evidence to cite. ` +
            'The Run is failed rather than left without an outcome.',
          step.stepId,
        );
      }

      const result: CheckResult = {
        resultId: ports.ids.next('check-result'),
        checkId: resolved.definition.checkId,
        version: resolved.definition.version,
        digest: resolved.digest,
        name: resolved.definition.title,
        status: evaluation.status,
        completionConditionIds: [target.conditionId],
        params: target.params,
        // The stored answer joins the command's stdout as Proof, so what the
        // Check compared is content-addressed on both sides. A scope Check
        // cites the observed patch instead: the artefact a person would
        // open to check the Check, cited by digest and read by nothing —
        // if it has been pruned the citation dangles and the verdict is
        // unchanged, because the verdict never read it.
        proof,
        durationMs,
        reasonCode: boundedReasonCode(evaluation.reasonCode),
        detail: evaluation.detail,
      };

      recordedStepIndex += 1;
      const stepData: RunStepCompletedData = {
        runId,
        caseId,
        stepId: step.stepId,
        stepIndex: recordedStepIndex,
        title: step.title,
        executor: 'check',
        status: evaluation.status === 'passed' ? 'passed' : 'failed',
        action:
          `Evaluate ${resolved.definition.checkId}@${resolved.definition.version} ` +
          `for completion condition "${target.conditionId}"`,
        startedAt: stepStartedAt,
        durationMs,
        checkResultId: result.resultId,
        effects: [
          {
            effectId: ports.ids.next('effect'),
            type: compiled.effect,
            summary: NO_EFFECT_SUMMARY,
            reversible: true,
          },
        ],
      };

      // One transition: the Check was evaluated and the step it belongs to
      // completed. Both events are appended together, so no reader can
      // observe a step that completed without its result.
      await transition(async (session) => {
        await session.apply([
          ...recordCheck(session.state, session.context, {
            runId,
            caseId,
            stepId: step.stepId,
            result,
          }),
          ...recordStep(session.state, session.context, { step: stepData }),
        ]);
      });
      stepSpan.setAttributes({
        'continuity.check.id': result.checkId,
        'continuity.check.version': result.version,
        'continuity.check.result.id': result.resultId,
        'continuity.check.status': result.status,
        'continuity.reason_code': result.reasonCode,
      });
    }
    return CONTINUE;
  } finally {
    carried.recordedStepIndex = recordedStepIndex;
  }
}

/**
 * What one Check result cites as Proof: whatever this Check actually read, and
 * nothing it did not.
 *
 * `proof` has `minItems: 1`, so every branch produces at least one reference.
 * The scope Check's is the observed patch — cited, never read (ADR-0035 D-D).
 *
 * It switches on the compiled plan's own `StepProduct`, which is the value the
 * compiler decided (ADR-0051 D-A). Two booleans said the same thing in a shape
 * that admitted a fourth, impossible state.
 */
function proofFor(input: {
  reads: StepProduct | null;
  command: { evidence: { stdout: EvidenceReference } } | null;
  answer: { evidence: EvidenceReference } | null;
  delegation: { patch: EvidenceReference } | null;
}): EvidenceReference[] | null {
  if (input.reads === 'delegation-diff' && input.delegation) return [input.delegation.patch];
  // Unreachable: every other evidence source requires a preceding command step,
  // and the compiler refuses a Procedure in which none precedes it. `null` says
  // so to the caller, which fails the Run closed rather than throwing from a
  // Run that has already started (ADR-0045 D-F).
  if (!input.command) return null;
  return input.reads === 'agent-answer' && input.answer
    ? [input.command.evidence.stdout, input.answer.evidence]
    : [input.command.evidence.stdout];
}
