import type {
  AgentAnswer,
  Case,
  CheckDefinition,
  CheckResult,
  ComposedContext,
  EvidenceReference,
  ProcedureAgentStep,
  ProcedureDefinition,
  ReasonCode,
  Run,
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

import {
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
  ResolvedDefinition,
} from '../ports.js';
import type { CaseState } from '../projection.js';
import { requireAcceptedProfile, withWriteSession, type CommandEnvelope } from './context.js';
import { assertCommandRefsBound } from './procedures.js';

export interface StartRunInput {
  readonly caseId: string;
  readonly procedureId: string;
  readonly procedureVersion: string;
}

export interface StartRunResult {
  readonly run: Run;
  /**
   * The two facts, never re-fused (ADR-0024 D-C). The exit contract reads
   * them together — 0 when execution succeeded and verification passed, or
   * when there was nothing to run again — and is otherwise untouched: the
   * codes and their meanings did not move, only the words naming them.
   */
  readonly execution: 'succeeded' | 'failed';
  readonly verification: RunVerification;
  /** A retry of a Run that already landed: nothing was executed again. */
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
}

const NO_EFFECT_SUMMARY = 'No effect: the Procedure declares no mutation.';

/**
 * The Checks a Case declares, deduplicated by identity. The Run pins their
 * definition digests at start so it stays explainable after the definitions
 * evolve.
 */
function declaredChecks(caseState: CaseState): { checkId: string; version: string }[] {
  const seen = new Map<string, { checkId: string; version: string }>();
  for (const condition of caseState.record.completionConditions) {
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
  caseState: CaseState,
  checkId: string,
  version: string,
): { conditionId: string; params: Readonly<Record<string, unknown>> }[] {
  const evaluations: { conditionId: string; params: Readonly<Record<string, unknown>> }[] = [];
  for (const condition of caseState.record.completionConditions) {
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
): Promise<{ stdout: EvidenceReference; stderr: EvidenceReference }> {
  const stdout = await ports.evidence.put({
    kind: 'command-stdout',
    payload: outcome.stdout,
    truncated: outcome.stdoutTruncated,
    retentionReason: 'required-by-completion-rule',
  });
  const stderr = await ports.evidence.put({
    kind: 'command-stderr',
    payload: outcome.stderr,
    truncated: outcome.stderrTruncated,
    retentionReason: 'explanation-context',
  });
  return { stdout, stderr };
}

/**
 * UTF-8 byte length, counted from the code points themselves. The domain has no
 * `Buffer` and no `TextEncoder`, and a byte count that varied with the host
 * would make the composed-context record depend on where a Run happened to run.
 */
function byteLength(text: string): number {
  let bytes = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code < 0x10000) bytes += 3;
    else bytes += 4;
  }
  return bytes;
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
    bytes: byteLength(slice.text),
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
 * `continuity run start` — one durable attempt, executed synchronously inside
 * this invocation and under the single-writer lock. A daemon, background
 * execution, and progress streaming are deferred.
 */
export async function startRunCommand(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  input: StartRunInput,
): Promise<StartRunResult> {
  const profile = await requireAcceptedProfile(ports);
  const procedure = await ports.definitions.loadProcedure(
    input.procedureId,
    input.procedureVersion,
  );
  // Re-resolved at every Run, not only at acceptance: a later profile version
  // may have dropped a binding this Procedure still references.
  assertCommandRefsBound(procedure.definition, profile.commands, 'so the Run cannot start');

  return withWriteSession(ports, envelope, 'continuity.run.start', undefined, async (session) => {
    const caseState = session.state.cases.get(input.caseId);
    if (!caseState) throw new UsageError(`Unknown Case: ${input.caseId}`, 'other');

    const checkDefinitions = new Map<string, ResolvedDefinition<CheckDefinition>>();
    for (const declared of declaredChecks(caseState)) {
      checkDefinitions.set(
        `${declared.checkId}@${declared.version}`,
        await ports.definitions.loadCheck(declared.checkId, declared.version),
      );
    }
    assertProcedureChecksAreDeclared(procedure.definition, checkDefinitions);

    const runId = ports.ids.next('run');
    if (session.state.runs.has(runId)) {
      const existing = session.state.runs.get(runId);
      if (existing) {
        return {
          run: existing.record,
          execution: existing.execution === 'failed' ? 'failed' : 'succeeded',
          verification: existing.verification,
          alreadyRun: true,
          checkResults: existing.checkResults,
          steps: existing.steps,
          summary: `Run ${runId} was already recorded; nothing was executed again.`,
          procedureProvenance: procedure.definition.provenance,
        };
      }
    }

    const acceptanceDecisionId = caseState.decisionIds.at(-1);
    const originSignalId = caseState.record.signalIds[0];
    if (!acceptanceDecisionId || !originSignalId) {
      throw new UsageError(
        `Case ${input.caseId} has no acceptance Decision. Record one with ` +
          '`continuity case accept` before starting a Run.',
        'other',
      );
    }

    const run: Run = {
      runId,
      caseId: input.caseId,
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
      // surface compares it with a tree as it is now.
      sourceRevision: await ports.sourceRevision.read(),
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
      }),
    );
    session.span.setAttributes({
      'continuity.run.id': runId,
      'continuity.case.id': input.caseId,
      'continuity.procedure.id': run.procedureId,
      'continuity.procedure.version': run.procedureVersion,
    });

    // Elapsed time comes from the injected clock, never from an ambient one, so
    // that a deterministic clock produces a byte-identical ledger.
    const runStartedAt = Date.parse(session.context.at);
    let lastCommandOutcome: {
      ref: string;
      outcome: CommandOutcome;
      evidence: { stdout: EvidenceReference; stderr: EvidenceReference };
    } | null = null;
    let lastAgentAnswer: { answer: AgentAnswer; evidence: EvidenceReference } | null = null;
    // Recorded steps are numbered by a running counter, not by the Procedure's
    // step position: a check step expands to one recorded step per completion
    // condition, and `recordStep` requires each index to be exactly the next in
    // sequence.
    let recordedStepIndex = 0;

    /** Fail the Run closed with a bounded reason, and report it as the outcome. */
    const failClosed = async (
      reasonCode: ReasonCode,
      message: string,
      stepId: string,
    ): Promise<StartRunResult> => {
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
      };
    };

    for (const step of procedure.definition.steps) {
      const stepSpan = ports.telemetry.startSpan(`continuity.run.step.${step.executor}`, {
        attributes: { 'continuity.run.id': runId, 'continuity.step.id': step.stepId },
      });
      const stepStartedAt = ports.clock.now();
      try {
        if (step.executor === 'command') {
          const spec = profile.commands[step.commandRef];
          // Unreachable: every command_ref was resolved against the profile
          // before the Run started.
          if (!spec) throw new UsageError(`Unbound command_ref: ${step.commandRef}`);
          const outcome = await ports.commands.run(spec);
          const evidence = await storeCommandEvidence(ports, outcome);
          lastCommandOutcome = { ref: step.commandRef, outcome, evidence };

          const aborted = outcome.timedOut || outcome.exitCode === null;
          recordedStepIndex += 1;
          const stepData: RunStepCompletedData = {
            runId,
            caseId: input.caseId,
            stepId: step.stepId,
            stepIndex: recordedStepIndex,
            title: step.title,
            executor: 'command',
            status: outcome.exitCode === 0 && !outcome.timedOut ? 'passed' : 'failed',
            action: spec.argv.join(' '),
            startedAt: stepStartedAt,
            durationMs: outcome.durationMs,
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
          await session.apply(recordStep(session.state, session.context, { step: stepData }));

          // A non-zero exit does not abort: the declared Check still reads the
          // report, which is what makes "the command passed but the Check failed"
          // — and its converse — expressible. A timeout or a process that never
          // produced an exit code leaves no trustworthy report, so it does.
          if (aborted) {
            const reasonCode: ReasonCode = outcome.timedOut ? 'step-timeout' : 'command-failed';
            const message = outcome.timedOut
              ? `The declared command exceeded its ${spec.timeoutMs} ms timeout.`
              : `The declared command did not produce an exit code (signal ${outcome.signal ?? 'unknown'}).`;
            await session.apply(
              failRun(session.state, session.context, {
                runId,
                reasonCode,
                message,
                stepId: step.stepId,
              }),
            );
            stepSpan.recordFailure(reasonCode, message);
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
            };
          }
          continue;
        }

        if (step.executor === 'inference' || step.executor === 'agent') {
          if (!lastCommandOutcome) {
            throw new UsageError(
              `Step "${step.stepId}" reads the preceding command's report, but it has no ` +
                'preceding command step.',
              'other',
            );
          }

          const { slices, composed } = composeAgentContext(
            step,
            caseState.record,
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
              caseId: input.caseId,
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
            caseId: input.caseId,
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
          await session.apply(recordStep(session.state, session.context, { step: stepData }));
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
        if (!lastCommandOutcome) {
          throw new UsageError(
            `Check ${resolved.definition.checkId} reads the preceding command's report, but ` +
              `step "${step.stepId}" has no preceding command step.`,
            'other',
          );
        }
        const readsAgentAnswer = resolved.definition.evidenceSource === 'preceding-agent-answer';
        if (readsAgentAnswer && !lastAgentAnswer) {
          throw new UsageError(
            `Check ${resolved.definition.checkId} reads the preceding agent step's answer, but ` +
              `step "${step.stepId}" has no preceding agent step.`,
            'other',
          );
        }

        // One check step, one evaluation per completion condition it verifies —
        // each reading that condition's own parameters and attributed to it
        // alone. A Case that declares this Check names at least one condition, or
        // the Procedure step would have been refused above.
        const evaluations = conditionEvaluations(
          caseState,
          resolved.definition.checkId,
          resolved.definition.version,
        );
        for (const target of evaluations) {
          const evaluation = await ports.checks.evaluate({
            definition: resolved.definition,
            params: target.params,
            report: lastCommandOutcome.outcome.stdout,
            reportTruncated: lastCommandOutcome.outcome.stdoutTruncated,
            // Which binding the preceding step ran, and how it exited — the
            // exit-code Check's whole evidence.
            command: {
              ref: lastCommandOutcome.ref,
              exitCode: lastCommandOutcome.outcome.exitCode,
            },
            // Grounding is a comparison, so the evaluator receives the answer and
            // the report it was composed from.
            ...(readsAgentAnswer && lastAgentAnswer ? { agentAnswer: lastAgentAnswer.answer } : {}),
          });
          const durationMs = Math.max(0, Date.parse(ports.clock.now()) - Date.parse(stepStartedAt));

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
            // Check compared is content-addressed on both sides.
            proof:
              readsAgentAnswer && lastAgentAnswer
                ? [lastCommandOutcome.evidence.stdout, lastAgentAnswer.evidence]
                : [lastCommandOutcome.evidence.stdout],
            durationMs,
            reasonCode: boundedReasonCode(evaluation.reasonCode),
            detail: evaluation.detail,
          };

          recordedStepIndex += 1;
          const stepData: RunStepCompletedData = {
            runId,
            caseId: input.caseId,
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
          await session.apply([
            ...recordCheck(session.state, session.context, {
              runId,
              caseId: input.caseId,
              stepId: step.stepId,
              result,
            }),
            ...recordStep(session.state, session.context, { step: stepData }),
          ]);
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

    const closingContext = { ...session.context, at: ports.clock.now() };
    await session.apply(
      completeRun(session.state, closingContext, {
        runId,
        durationMs: Math.max(0, Date.parse(closingContext.at) - runStartedAt),
      }),
    );

    const finished = session.state.runs.get(runId);
    const verification = finished?.verification ?? 'pending';
    // The attention reason is derived, not read off a stage the engine wrote:
    // an open Case whose latest Run did not verify says why, and a Case that
    // completed has nothing to say (ADR-0024 D-C).
    const attention = caseAttention(session.state, input.caseId);
    session.span.setAttributes({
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
        : `Case ${input.caseId} is complete: every declared Check passed with Proof.`,
      procedureProvenance: procedure.definition.provenance,
    };
  });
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
