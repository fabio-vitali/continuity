import type {
  AgentAnswer,
  Case,
  CheckDefinition,
  CheckResult,
  ComposedContext,
  Decision,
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
  isInferenceStep,
  SchemaValidationError,
  toRecord,
  validateRecord,
} from '@continuity/contracts/runtime';

import { utf8ByteLength } from '../bytes.js';
import {
  assessCompletion,
  caseAttention,
  completeRun,
  failRun,
  recordCheck,
  recordStep,
  startRun,
} from '../engine.js';
import { AgentUnavailableError, ModelMismatchError, UsageError } from '../errors.js';
import type {
  ApplicationPorts,
  CommandOutcome,
  ContextSlice,
  DelegatedWorkspace,
  LockHandle,
  PublicationTarget,
  ResolvedBrief,
  ResolvedDefinition,
} from '../ports.js';
import type { ProjectionState, RunState } from '../projection.js';
import { publishedCandidateUnder, readPublishGrant, type PublishGrant } from '../publication.js';
import {
  candidateBranch,
  candidateCommitMessage,
  candidateRef,
  pullRequestBody,
  pullRequestTitle,
} from '../publication-text.js';
import {
  readState,
  withWriteSession,
  type CommandEnvelope,
  type MutatingSession,
} from './context.js';
import { requireAcceptedProfile } from './read-session.js';
import {
  assertCommandRefsBound,
  assertDelegationEvidenceRules,
  assertPublishStepRules,
  assertWorkerRefsBound,
} from './procedures.js';
import { assertResumableNow, deriveResumePlan, requireRunToResume } from './resume-plan.js';

interface StartRunCommon {
  /**
   * A fresh file, outside the consumer repository, to receive the diff a
   * delegated run observed, before the clone is disposed (ADR-0025 D-K). Unset,
   * the diff evaporates with the clone, and that stays the default. It is not
   * an external effect of any kind: no branch, no push, no pull request. The
   * human applies the patch by hand or does not.
   */
  readonly diffOut?: string;
}

/** A fresh attempt: the human names the Case and the Procedure version. */
export interface StartFreshRunInput extends StartRunCommon {
  readonly caseId: string;
  readonly procedureId: string;
  readonly procedureVersion: string;
  readonly resumeRunId?: undefined;
}

/**
 * A continuation of an interrupted Run (ADR-0034 D-C, D-L).
 *
 * It names **only** the Run it continues. The Case and the Procedure version
 * come from that Run's own record, which *is* "what was reviewed is what runs":
 * asking a person to retype what the record already pins adds nothing and
 * invites a mismatch the product would then have to adjudicate.
 */
export interface ResumeRunInput extends StartRunCommon {
  readonly resumeRunId: string;
  readonly caseId?: undefined;
  readonly procedureId?: undefined;
  readonly procedureVersion?: undefined;
}

export type StartRunInput = StartFreshRunInput | ResumeRunInput;

export interface StartRunResult {
  readonly run: Run;
  /**
   * The two facts, never re-fused (ADR-0024 D-C). The exit contract reads them
   * together — 0 when execution succeeded and verification passed — and is
   * otherwise untouched: the codes and their meanings did not move.
   *
   * A Run this invocation executed ends `succeeded` or `failed`. The other two
   * values reach here only through {@link alreadyRunResult}, which reports what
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

const NO_EFFECT_SUMMARY = 'No effect: the Procedure declares no mutation.';
/** A granted publish step that acted on nothing. The permission stood; the subject did not. */
const NO_PUBLICATION_SUMMARY = 'No effect: nothing was published.';

/**
 * Everything a granted publish step needs, resolved before the first step runs
 * (ADR-0029 D-H).
 *
 * A Run that cannot publish must fail **before** an agent spends minutes doing
 * work, so every knowable refusal happens here: the grant, the container it
 * names, the base branch, the credential, and whether the candidate ref already
 * exists on the remote. Each refuses by name, records nothing, and exits 2 —
 * "the command could not be carried out; no state changed", which is exactly
 * true.
 */
interface PublishPreflight {
  readonly grant: PublishGrant;
  readonly target: PublicationTarget;
  readonly baseBranch: string;
  readonly ref: string;
  readonly branch: string;
  readonly decisionId: string;
}

/** The candidate commit a granted publish step will push, made when the diff was observed. */
interface Candidate {
  readonly commit: string;
  readonly diffDigest: string;
  readonly delegation: DelegationResult;
}

/**
 * Resolve and judge everything a publish step depends on. It runs **before any
 * lock is taken**, from a lockless read, so a refusal leaves the ledger
 * untouched and nothing waits on it.
 *
 * ADR-0029 recorded a cost here: "one `ls-remote` happens inside the writer
 * lock". C3 **repairs** that rather than moving it — the whole preflight, the
 * network read included, now happens outside the lock entirely (ADR-0030 D-E).
 */
async function preflightPublish(
  ports: ApplicationPorts,
  state: ProjectionState,
  decision: Decision | undefined,
  runId: string,
): Promise<PublishPreflight> {
  if (!decision) {
    throw new UsageError(
      'This Procedure publishes a candidate branch, and the Decision that authorises this Case ' +
        'could not be read. Nothing ran.',
    );
  }
  const grant = readPublishGrant(decision);
  if (!grant) {
    throw new UsageError(
      'This Procedure publishes a candidate branch and opens a pull request, and the Decision ' +
        `that authorises this Case (${decision.decisionId}) does not permit it. The permission is ` +
        'recorded before the Run and names the effect in words — it is never inferred from a ' +
        'Procedure, a flag, or a passing Check. Accept the Case again, granting it:\n' +
        '  continuity case accept <case-id> --reason <code> --may-publish\n' +
        'Nothing ran, and nothing was recorded.',
    );
  }

  // One human act, one published candidate (ADR-0030 D-H). Derived from the
  // ledger rather than stored: a publish step under this Decision that the
  // provider confirmed it holds. The hole this closes is narrow and real — a Run
  // that published and was then interrupted leaves the Case open, and a timer
  // would simply run it again.
  const spent = publishedCandidateUnder(state, decision.decisionId);
  if (spent) {
    throw new UsageError(
      `The permission this Case's Decision (${decision.decisionId}) carries has already been ` +
        `used: Run ${spent.runId} published ${spent.ref}, and the provider confirmed it. A grant ` +
        'authorises **one** published candidate, so that a schedule can fire as often as it ' +
        'likes and Continuity still publishes once per human act. Publishing again is a new ' +
        'decision:\n' +
        '  continuity case accept <case-id> --reason <code> --may-publish\n' +
        'Nothing ran, and nothing was recorded.',
    );
  }

  const target = await ports.publication.resolveTarget();
  if (target.container !== grant.container) {
    throw new UsageError(
      `The Decision that authorises this Case permits publishing to ${grant.container}, and this ` +
        `repository’s remote resolves to ${target.container}. A grant is not portable to a ` +
        'repository the approver never saw. Accept the Case again from the repository you mean ' +
        'to publish to. Nothing ran, and nothing was recorded.',
    );
  }
  if (target.baseBranch === null) {
    throw new UsageError(
      'This repository’s HEAD is detached, so there is no branch to open a candidate against. ' +
        'The base is the branch the work was based on and is not configurable: opening a ' +
        'candidate against anything else would silently retarget the change. Check out the ' +
        'branch you mean, then start the Run. Nothing ran, and nothing was recorded.',
    );
  }
  ports.publication.assertPublishCredential();

  const ref = candidateRef(runId);
  const existing = await ports.publication.remoteRefSha(target, ref);
  if (existing !== null) {
    throw new UsageError(
      `The candidate branch this Run would create already exists at ${target.host}/` +
        `${target.container} (${ref}). The ref is a pure function of the Run id, so this should ` +
        'be unreachable; Continuity never force-pushes and never replaces a branch it did not ' +
        'create. Nothing ran, and nothing was recorded.',
    );
  }

  return {
    grant,
    target,
    baseBranch: target.baseBranch,
    ref,
    branch: candidateBranch(runId),
    decisionId: decision.decisionId,
  };
}

/**
 * The Checks a Case declares, deduplicated by identity. The Run pins their
 * definition digests at start so it stays explainable after the definitions
 * evolve.
 */
function declaredChecks(caseRecord: Case): { checkId: string; version: string }[] {
  const seen = new Map<string, { checkId: string; version: string }>();
  for (const condition of caseRecord.completionConditions) {
    for (const check of condition.checks) {
      seen.set(`${check.checkId}@${check.version}`, {
        checkId: check.checkId,
        version: check.version,
      });
    }
  }
  return [...seen.values()];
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
  ports: ApplicationPorts,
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
function alreadyRunResult(
  state: ProjectionState,
  runId: string,
  procedure: ResolvedDefinition<ProcedureDefinition>,
): StartRunResult | null {
  const existing = state.runs.get(runId);
  if (!existing) return null;
  // A `pending` Run has not landed and has not been swept, so there is nothing
  // honest to report about it yet — and reporting one was the other half of the
  // defect. It is decided one step later instead: `withWriteSession` sweeps
  // before the body, so a dead Run is already `interrupted` when this is asked
  // again inside the session, and a live one refuses the run lock at exit 3 by
  // name. Neither answer is available from a lockless read.
  if (existing.execution === 'pending') return null;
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
 */
export async function startRunCommand(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  input: StartRunInput,
): Promise<StartRunResult> {
  const profile = await requireAcceptedProfile(ports);

  // Everything below is judged from a lockless read, **before any lock is
  // taken** (ADR-0030 D-E). ADR-0029 recorded "one `ls-remote` happens inside
  // the writer lock" as a cost; this is where it is repaired rather than moved.
  // A resumption's own judgments join it there, for the same reason: a refusal
  // that waits for a lock is a refusal that made somebody wait for nothing.
  const opening = await readState(ports);

  // Refusal 1, and the whole of what a resumption is bound to. A continuation
  // takes its Case and its Procedure version from the record of the Run it
  // continues; nothing about them is retyped, so nothing about them can drift
  // between what a person meant and what the record says (ADR-0034 D-E).
  let priorRun: RunState | null = null;
  let caseId: string;
  let procedureId: string;
  let procedureVersion: string;
  if (input.resumeRunId === undefined) {
    caseId = input.caseId;
    procedureId = input.procedureId;
    procedureVersion = input.procedureVersion;
  } else {
    priorRun = requireRunToResume(opening, input.resumeRunId);
    caseId = priorRun.record.caseId;
    procedureId = priorRun.record.procedureId;
    procedureVersion = priorRun.record.procedureVersion;
  }

  const procedure = await ports.definitions.loadProcedure(procedureId, procedureVersion);

  const openingCase = opening.cases.get(caseId);
  if (!openingCase) throw new UsageError(`Unknown Case: ${caseId}`, 'other');

  const checkDefinitions = new Map<string, ResolvedDefinition<CheckDefinition>>();
  for (const declared of declaredChecks(openingCase.record)) {
    checkDefinitions.set(
      `${declared.checkId}@${declared.version}`,
      await ports.definitions.loadCheck(declared.checkId, declared.version),
    );
  }

  // Refusals 3, 4, 7, 5 and 8, in that order, and the plan when none fires. It
  // is derived here — before the bound-command assertions, before any Brief is
  // resolved, and before anything is written — so that a Run whose Procedure
  // cannot be continued says so by name rather than by whatever else happens to
  // refuse first.
  const resumePlan = priorRun
    ? deriveResumePlan({
        run: priorRun,
        procedure: { definition: procedure.definition, digest: procedure.digest },
        checkDigests: new Map(
          [...checkDefinitions.values()].map((resolved) => [
            `${resolved.definition.checkId}@${resolved.definition.version}`,
            resolved.digest,
          ]),
        ),
      })
    : null;

  // Re-resolved at every Run, not only at acceptance: a later profile version
  // may have dropped a binding this Procedure still references.
  assertCommandRefsBound(procedure.definition, profile.commands, 'so the Run cannot start');
  assertWorkerRefsBound(procedure.definition, profile.commands, 'so the Run cannot start');
  // The publish step's own rules, re-checked here for the same reason: a later
  // Profile or a hand-edited file can move (ADR-0029 D-C). It covers a
  // product-shipped Procedure too, which the acceptance path never sees.
  assertPublishStepRules(procedure.definition, 'so the Run cannot start');

  // Every Brief a delegation step names is resolved here, before the Run
  // record exists: a Brief that was never accepted, or whose bytes no longer
  // hash to the digest the acceptance recorded, refuses by name exactly as a
  // drifted Procedure does — and it refuses before anything is written
  // (ADR-0025 D-B).
  const briefs = new Map<string, ResolvedBrief>();
  const delegates = procedure.definition.steps.some((step) => step.executor === 'delegation');
  const publishes = procedure.definition.steps.some((step) => step.executor === 'publish');
  for (const step of procedure.definition.steps) {
    if (step.executor !== 'delegation') continue;
    const key = `${step.briefRef.briefId}@${step.briefRef.version}`;
    if (briefs.has(key)) continue;
    briefs.set(key, await ports.briefs.loadBrief(step.briefRef.briefId, step.briefRef.version));
  }

  // The diff-capture target is judged before anything runs, so a refusal can
  // never arrive after a worker has already done its work.
  if (input.diffOut !== undefined) {
    if (!delegates) {
      throw new UsageError(
        `--diff-out names the file that receives the diff a delegated run observed, and ` +
          `${procedure.definition.procedureId}@${procedure.definition.version} has no delegation ` +
          'step. There is no diff to hand over.',
      );
    }
    await ports.workspace.assertCaptureTarget(input.diffOut);
  }

  assertProcedureChecksAreDeclared(procedure.definition, checkDefinitions);
  // The same rule the acceptance path applies, re-applied here for the same
  // reason every other definition rule is (ADR-0035 D-F). It covers a
  // product-shipped Procedure too, which the acceptance path never sees. The
  // Case declares every Check the Procedure evaluates — the assertion above is
  // what makes that true — so the resolved map is a complete lookup.
  assertDelegationEvidenceRules(
    procedure.definition,
    (checkId, version) => checkDefinitions.get(`${checkId}@${version}`)?.definition.evidenceSource,
    'so the Run cannot start',
  );

  // What this attempt runs against, read where every other child process now
  // runs: outside the lock.
  const sourceRevision = await ports.sourceRevision.read();

  const runId = ports.ids.next('run');
  const retry = alreadyRunResult(opening, runId, procedure);
  if (retry) return retry;

  const acceptanceDecisionId = openingCase.decisionIds.at(-1);
  const originSignalId = openingCase.record.signalIds[0];
  if (!acceptanceDecisionId || !originSignalId) {
    throw new UsageError(
      `Case ${caseId} has no acceptance Decision. Record one with ` +
        '`continuity case accept` before starting a Run.',
      'other',
    );
  }

  // Everything a granted publish step depends on, judged before the first step
  // executes, before `run.started`, and before any lock — so a Run that could
  // never publish fails having recorded nothing, and having waited for nothing.
  const publish = publishes
    ? await preflightPublish(ports, opening, opening.decisions.get(acceptanceDecisionId), runId)
    : null;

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
      const raced = alreadyRunResult(session.state, runId, procedure);
      if (raced) return { kind: 'already' as const, result: raced };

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
        sourceRevision,
        // One hop backwards, written at `run.started` — which is durable before
        // anything executes, so the record names what this attempt is doing
        // **before it does it**, the same discipline the publish intent follows.
        ...(resumePlan === null ? {} : { resumesRunId: resumePlan.resumesRunId }),
        startedAt: session.context.at,
        startedBy: envelope.actor,
        decisionId: acceptanceDecisionId,
        signalId: originSignalId,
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

    const run = started.run;
    // The Case record this Run started against. A Run may read its own facts and
    // this record from what it already holds; anything else — the publish grant
    // above all — is read fresh at the moment it is acted on (ADR-0030 D-E).
    const caseRecord = started.caseRecord;

    // Elapsed time comes from the injected clock, never from an ambient one, so
    // that a deterministic clock produces a byte-identical ledger.
    const runStartedAt = Date.parse(run.startedAt);
    let lastCommandOutcome: {
      ref: string;
      outcome: CommandOutcome;
      evidence: { stdout: EvidenceReference; stderr: EvidenceReference };
    } | null = null;
    let lastAgentAnswer: { answer: AgentAnswer; evidence: EvidenceReference } | null = null;
    /**
     * What the nearest preceding delegation step observed, for a scope Check to
     * judge (ADR-0035 D-D). Two things are kept and they play different parts:
     * the **change list**, which is what the Check decides from, and the
     * **patch's evidence reference**, which is what the result cites as Proof
     * and which nothing reads. Keeping them apart here is what keeps "cites"
     * and "reads" apart in the code as well as in the ADR.
     */
    let lastDelegation: {
      changedPaths: readonly string[];
      pathsTruncated: boolean;
      patch: EvidenceReference;
    } | null = null;
    // Recorded steps are numbered by a running counter, not by the Procedure's
    // step position: a check step expands to one recorded step per completion
    // condition, and `recordStep` requires each index to be exactly the next in
    // sequence.
    let recordedStepIndex = 0;
    /**
     * The delegated workspace, created by the first delegation step and
     * destroyed when the Run ends. Its existence is what makes every
     * *subsequent* `command` step run in the clone rather than in the
     * consumer's tree (ADR-0025 D-C): a command step before the delegation
     * step runs where it always did.
     */
    let workspace: DelegatedWorkspace | null = null;
    let diffCapturedTo: string | undefined;
    /**
     * The candidate commit, created in the clone at the moment the diff was
     * observed and only when the Procedure declares a publish step (ADR-0029
     * D-E). Committing there is what makes "what is published is what was
     * verified" structural: the declared suite runs in the same clone
     * afterwards, and nothing it writes can reach a commit that already exists.
     */
    let candidate: Candidate | null = null;
    /** What the publish step did, for the readout. The record already carries it. */
    let publication: PublicationResult | null = null;

    /** Fail the Run closed with a bounded reason, and report it as the outcome. */
    const failClosed = async (
      reasonCode: ReasonCode,
      message: string,
      stepId: string,
    ): Promise<StartRunResult> =>
      transition(async (session) => {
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
          ...(diffCapturedTo === undefined ? {} : { diffCapturedTo }),
        };
      });

    // The delegated workspace is Continuity's own directory in temporary
    // space, and it is destroyed however the Run ends — verified, failed,
    // refused, or thrown. Continuity mutates no working tree, and the one
    // directory it does write is one it made and one it takes away.
    try {
      for (const step of procedure.definition.steps) {
        const stepSpan = ports.telemetry.startSpan(`continuity.run.step.${step.executor}`, {
          ...parent,
          attributes: { 'continuity.run.id': runId, 'continuity.step.id': step.stepId },
        });
        const stepStartedAt = ports.clock.now();
        try {
          if (step.executor === 'command') {
            const spec = profile.commands[step.commandRef];
            // Unreachable: every command_ref was resolved against the profile
            // before the Run started.
            if (!spec) throw new UsageError(`Unbound command_ref: ${step.commandRef}`);
            // Where this step runs is not an optimization: it is what makes
            // "the declared Checks verified the agent's work" true rather than a
            // statement about the wrong tree.
            const outcome = await ports.commands.run(
              spec,
              workspace ? { cwd: workspace.path } : {},
            );
            const evidence = await storeCommandEvidence(
              ports,
              outcome,
              workspace ? 'runner' : undefined,
            );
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
                  type: 'none',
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
            continue;
          }

          if (step.executor === 'delegation') {
            const spec = profile.commands[step.workerRef];
            // Unreachable: every worker_ref was resolved against the profile
            // before the Run started.
            if (!spec) throw new UsageError(`Unbound worker_ref: ${step.workerRef}`);
            const brief = briefs.get(`${step.briefRef.briefId}@${step.briefRef.version}`);
            if (!brief) throw new UsageError(`Unresolved brief_ref on step "${step.stepId}"`);

            // The consumer's own tree, before and after. A diff of the clone
            // cannot see outside the clone, so this is the only observation that
            // can ever say a worker reached back into the repository it was
            // cloned from (ADR-0025 D-F).
            const before = await ports.workspace.observeSource();
            workspace = workspace ?? (await ports.workspace.create());

            // The Brief reaches the worker on stdin, bounded — never as an
            // interpolated argument, never as a file planted in the clone, never
            // through the environment. Whatever the worker prints back is
            // recorded and read by nothing.
            const outcome = await ports.commands.run(spec, {
              cwd: workspace.path,
              stdin: brief.text,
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

            const delegationResult: DelegationResult = {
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
            };

            // What a scope Check will judge, taken from the result that was just
            // built rather than from the worker: `changedPaths` is the runner's
            // own observation, and the patch reference is the artefact a person
            // would open to check the Check.
            lastDelegation = {
              changedPaths: delegationResult.diff.changedPaths,
              pathsTruncated: delegationResult.diff.pathsTruncated,
              patch,
            };

            // The candidate commit is made **here**, at the moment the diff was
            // observed, and only when the Procedure declares a publish step
            // (ADR-0029 D-E). The declared suite runs in this same clone next
            // and can write into it; committing now means the published tree is
            // exactly the tree the declared commands were executed against, by
            // construction rather than by a comparison somebody has to get
            // right. A worker that changed nothing produces no candidate.
            if (publish && boundaryHeld && diff.filesChanged > 0) {
              candidate = {
                commit: await ports.workspace.commitObserved(
                  workspace,
                  candidateCommitMessage({
                    runId,
                    caseId,
                    caseTitle: caseRecord.title,
                    delegation: delegationResult,
                  }),
                ),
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
                  type: 'none',
                  summary: NO_EFFECT_SUMMARY,
                  reversible: true,
                },
              ],
            };
            await transition(async (session) => {
              await session.apply(recordStep(session.state, session.context, { step: stepData }));
            });
            stepSpan.setAttributes({
              'continuity.reason_code': boundaryHeld
                ? 'check-passed'
                : 'workspace-boundary-crossed',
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

            // The one place an observed diff may leave, and only after the
            // boundary held: never hand the owner bytes from a broken boundary
            // (ADR-0022's capture discipline, reused verbatim).
            if (input.diffOut !== undefined) {
              await ports.workspace.captureDiff(input.diffOut, diff.patch);
              diffCapturedTo = input.diffOut;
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
            continue;
          }

          if (step.executor === 'publish') {
            // Unreachable: the preflight ran before `run.started`, and a
            // Procedure with a publish step cannot reach here without it.
            if (!publish) throw new UsageError('The publish step ran without its preflight.');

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
            const assessment = assessCompletion(
              caseRecord,
              atActing.runs.get(runId)?.checkResults ?? [],
            );
            if (!assessment.satisfied) {
              await record(
                'failed',
                'Publish nothing: the Case’s declared completion conditions are not satisfied by ' +
                  'this Run, so there is nothing verified to publish.',
                null,
              );
              continue;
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
              continue;
            }
            if (candidate === null) {
              await record(
                'passed',
                'Publish nothing: the delegated worker changed nothing, so there is no candidate.',
                null,
              );
              continue;
            }

            const intent = {
              decisionId: publish.decisionId,
              grant: publish.grant.entry,
              provider: 'github' as const,
              container: publish.target.container,
              host: publish.target.host,
              ref: publish.ref,
              baseBranch: publish.baseBranch,
              diffDigest: candidate.diffDigest,
              commit: candidate.commit,
            };

            const push = await ports.publication.pushCandidate({
              workspacePath: workspace?.path ?? '',
              target: publish.target,
              ref: publish.ref,
              commit: candidate.commit,
            });
            // `git push` exiting 0 is a claim. This is the observation, and it
            // is why the third fact exists at all (invariant 3).
            let remoteRefSha: string | null = null;
            try {
              remoteRefSha = await ports.publication.remoteRefSha(publish.target, publish.ref);
            } catch {
              remoteRefSha = null;
            }

            // The fourth provider read, and the one bounded local git question
            // beside it (ADR-0036 D-D). **The write surface does not move:**
            // exactly two operations still change anything at a provider, and
            // this pair changes nothing anywhere.
            //
            // It is read here, at the moment of publishing, because that is the
            // only moment the answer is about. `B` is the revision the clone was
            // made from — the candidate commit's own parent — and not the Run's
            // `source_revision`, which is a reading taken at a different moment.
            //
            // A read that could not be made records **nothing** rather than a
            // `null` sha: "the provider reported no such branch" and "Continuity
            // could not ask" are two different facts, and a record that blurred
            // them would make the surface say the wrong one.
            const baseRevision = candidate.delegation.workspace.baseRevision;
            let baseBranch: PublicationResult['observed']['baseBranch'];
            try {
              const sha = await ports.publication.baseBranchSha(publish.target);
              const relation =
                sha === null
                  ? { containsBaseRevision: null, commitsNotOnBaseBranch: null }
                  : await ports.publication.baseBranchRelation(sha, baseRevision);
              baseBranch = {
                sha,
                containsBaseRevision: relation.containsBaseRevision,
                commitsNotOnBaseBranch: relation.commitsNotOnBaseBranch,
              };
            } catch {
              baseBranch = undefined;
            }

            let pullRequestAct: PublicationResult['act']['pullRequest'] = { attempted: false };
            let observedPullRequest: PublicationResult['observed']['pullRequest'] = null;
            if (remoteRefSha !== null) {
              const opened = await ports.publication.openPullRequest({
                target: publish.target,
                head: publish.branch,
                base: publish.baseBranch,
                title: pullRequestTitle(caseRecord.title),
                body: pullRequestBody({
                  run,
                  caseTitle: caseRecord.title,
                  intendedOutcome: caseRecord.intendedOutcome,
                  delegation: candidate.delegation,
                  checkResults: atActing.runs.get(runId)?.checkResults ?? [],
                  checkLimits: checkLimits(checkDefinitions),
                  baseBranch: publish.baseBranch,
                  base: {
                    host: publish.target.host,
                    container: publish.target.container,
                    baseBranch: publish.baseBranch,
                    baseRevision,
                    observed: baseBranch ?? null,
                  },
                  decisionId: publish.decisionId,
                  grantEntry: publish.grant.entry,
                }),
              });
              pullRequestAct = {
                attempted: true,
                method: 'POST',
                host: opened.host,
                status: opened.status,
                durationMs: opened.durationMs,
                ...(opened.detail === undefined ? {} : { detail: opened.detail }),
              };
              observedPullRequest = opened.pullRequest;
            }

            const result: PublicationResult = {
              intent,
              act: {
                push: {
                  attempted: true,
                  host: push.host,
                  refspec: push.refspec,
                  reportedSuccess: push.reportedSuccess,
                  durationMs: push.durationMs,
                  ...(push.detail === undefined ? {} : { detail: push.detail }),
                },
                pullRequest: pullRequestAct,
              },
              observed: {
                remoteRefSha,
                pullRequest: observedPullRequest,
                ...(baseBranch === undefined ? {} : { baseBranch }),
              },
            };

            // A failed publish never fails the Run and never blocks completion:
            // if every declared Check passed with Proof, the Case is complete,
            // and an effect that could not be applied must not un-complete
            // verified work (ADR-0029 D-I). The step records what happened.
            const succeeded = remoteRefSha !== null && observedPullRequest !== null;
            await record(
              succeeded ? 'passed' : 'failed',
              remoteRefSha === null
                ? `Publish ${publish.ref} to ${publish.target.host}/${publish.target.container}: ` +
                    'the remote reports no such ref, so nothing was published.'
                : observedPullRequest === null
                  ? `Publish ${publish.ref} to ${publish.target.host}/` +
                    `${publish.target.container}: the branch is on the provider, and the pull ` +
                    'request was not opened.'
                  : `Publish ${publish.ref} to ${publish.target.host}/` +
                    `${publish.target.container} and open a pull request against ` +
                    `${publish.baseBranch}.`,
              result,
            );
            publication = result;
            continue;
          }

          if (isInferenceStep(step)) {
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
                    type: 'none',
                    summary: NO_EFFECT_SUMMARY,
                    reversible: true,
                  },
                ],
              };
              await transition(async (session) => {
                await session.apply(
                  recordStep(session.state, session.context, { step: replayedStep }),
                );
              });
              continue;
            }

            if (!lastCommandOutcome) {
              throw new UsageError(
                `Step "${step.stepId}" reads the preceding command's report, but it has no ` +
                  'preceding command step.',
                'other',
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
                  type: 'none',
                  summary: NO_EFFECT_SUMMARY,
                  reversible: true,
                },
              ],
            };
            await transition(async (session) => {
              await session.apply(recordStep(session.state, session.context, { step: stepData }));
            });
            continue;
          }

          if (step.executor !== 'check') continue;
          const resolved = checkDefinitions.get(`${step.checkId}@${step.checkVersion}`);
          if (!resolved) {
            throw new UsageError(
              `Procedure step "${step.stepId}" evaluates ${step.checkId}@${step.checkVersion}, ` +
                'which this Case does not declare as a completion Check.',
              'other',
            );
          }
          const readsAgentAnswer = resolved.definition.evidenceSource === 'preceding-agent-answer';
          // A scope Check reads a delegation step's recorded change list, so it
          // is the one Check whose evidence is not a command's report. What it
          // requires is stated by evidence source rather than assumed of every
          // Check alike (ADR-0035 D-D).
          const readsDelegationDiff =
            resolved.definition.evidenceSource === 'preceding-delegation-diff';
          if (!readsDelegationDiff && !lastCommandOutcome) {
            throw new UsageError(
              `Check ${resolved.definition.checkId} reads the preceding command's report, but ` +
                `step "${step.stepId}" has no preceding command step.`,
              'other',
            );
          }
          if (readsAgentAnswer && !lastAgentAnswer) {
            throw new UsageError(
              `Check ${resolved.definition.checkId} reads the preceding agent step's answer, but ` +
                `step "${step.stepId}" has no preceding agent step.`,
              'other',
            );
          }
          // Unreachable through the public surface: a Procedure declaring a
          // scope Check with no delegation step before it is refused when the
          // Procedure is accepted, and again before this Run started. It is kept
          // honest anyway, because "should be unreachable" is not a verdict.
          if (readsDelegationDiff && !lastDelegation) {
            throw new UsageError(
              `Check ${resolved.definition.checkId} judges the change list a delegation step ` +
                `recorded, but step "${step.stepId}" has no preceding delegation step in this ` +
                'Run. A Procedure that declares it must declare a delegation step before it, ' +
                'which is refused when the Procedure is accepted.',
              'other',
            );
          }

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
              ...(readsAgentAnswer && lastAgentAnswer
                ? { agentAnswer: lastAgentAnswer.answer }
                : {}),
              // The runner's own observation of its own clone, and only that: the
              // patch reference is deliberately not handed over, so a Check
              // structurally cannot decide from an evidence payload.
              ...(readsDelegationDiff && lastDelegation
                ? {
                    delegationDiff: {
                      changedPaths: lastDelegation.changedPaths,
                      pathsTruncated: lastDelegation.pathsTruncated,
                    },
                  }
                : {}),
            });
            const durationMs = Math.max(
              0,
              Date.parse(ports.clock.now()) - Date.parse(stepStartedAt),
            );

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
              proof: proofFor({
                readsAgentAnswer,
                readsDelegationDiff,
                command: lastCommandOutcome,
                answer: lastAgentAnswer,
                delegation: lastDelegation,
              }),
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
                  type: 'none',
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
          ...(diffCapturedTo === undefined ? {} : { diffCapturedTo }),
          ...(publication === null ? {} : { publication }),
        };
      });
    } finally {
      if (workspace) await ports.workspace.dispose(workspace);
    }
  } finally {
    // Released last, after the writer lock's final release, however the Run
    // ended — completed, failed, refused, or thrown.
    if (runLock.handle) await runLock.handle.release();
    runSpan.end();
  }
}

/**
 * What one Check result cites as Proof: whatever this Check actually read, and
 * nothing it did not.
 *
 * `proof` has `minItems: 1`, so every branch produces at least one reference.
 * The scope Check's is the observed patch — cited, never read (ADR-0035 D-D).
 */
function proofFor(input: {
  readsAgentAnswer: boolean;
  readsDelegationDiff: boolean;
  command: { evidence: { stdout: EvidenceReference } } | null;
  answer: { evidence: EvidenceReference } | null;
  delegation: { patch: EvidenceReference } | null;
}): EvidenceReference[] {
  if (input.readsDelegationDiff && input.delegation) return [input.delegation.patch];
  // Unreachable: every other evidence source requires a preceding command step,
  // which is asserted before the evaluation runs.
  if (!input.command) throw new UsageError('A Check was evaluated with no evidence to cite.');
  return input.readsAgentAnswer && input.answer
    ? [input.command.evidence.stdout, input.answer.evidence]
    : [input.command.evidence.stdout];
}

function assertProcedureChecksAreDeclared(
  procedure: ProcedureDefinition,
  resolved: ReadonlyMap<string, ResolvedDefinition<CheckDefinition>>,
): void {
  for (const step of procedure.steps) {
    if (step.executor !== 'check') continue;
    if (resolved.has(`${step.checkId}@${step.checkVersion}`)) continue;
    throw new UsageError(
      `Procedure ${procedure.procedureId}@${procedure.version} evaluates ` +
        `${step.checkId}@${step.checkVersion}, which this Case does not declare as a ` +
        'completion Check. A Run may only verify what the Case declares.',
      'other',
    );
  }
}
