import type {
  CheckDefinition,
  CheckResult,
  EvidenceReference,
  ProcedureDefinition,
  ReasonCode,
  Run,
  RunStepCompletedData,
} from '@continuity/contracts/runtime';
import { boundedReasonCode } from '@continuity/contracts/runtime';

import { completeRun, failRun, recordCheck, recordStep, startRun } from '../engine.js';
import { UsageError } from '../errors.js';
import type { ApplicationPorts, CommandOutcome, ResolvedDefinition } from '../ports.js';
import type { CaseState } from '../projection.js';
import { requireAcceptedProfile, withWriteSession, type CommandEnvelope } from './context.js';

export interface StartRunInput {
  readonly caseId: string;
  readonly procedureId: string;
  readonly procedureVersion: string;
}

export interface StartRunResult {
  readonly run: Run;
  readonly outcome: 'verified' | 'blocked' | 'failed' | 'already-run';
  readonly checkResults: readonly CheckResult[];
  readonly steps: readonly RunStepCompletedData[];
  readonly summary: string;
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

/** Which completion conditions a Check verifies, and with which parameters. */
function conditionsVerifiedBy(caseState: CaseState, checkId: string, version: string) {
  const conditionIds: string[] = [];
  let params: Readonly<Record<string, unknown>> | null = null;
  for (const condition of caseState.record.completionConditions) {
    for (const check of condition.checks) {
      if (check.checkId !== checkId || check.version !== version) continue;
      conditionIds.push(condition.conditionId);
      params ??= check.params as Readonly<Record<string, unknown>>;
    }
  }
  return { conditionIds, params };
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
          outcome: 'already-run',
          checkResults: existing.checkResults,
          steps: existing.steps,
          summary: `Run ${runId} was already recorded; nothing was executed again.`,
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
      status: 'running',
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
      outcome: CommandOutcome;
      evidence: { stdout: EvidenceReference; stderr: EvidenceReference };
    } | null = null;

    for (const [index, step] of procedure.definition.steps.entries()) {
      const stepSpan = ports.telemetry.startSpan(`continuity.run.step.${step.executor}`, {
        attributes: { 'continuity.run.id': runId, 'continuity.step.id': step.stepId },
      });
      const stepStartedAt = ports.clock.now();
      try {
        if (step.executor === 'command') {
          const spec = profile.commands[step.commandRef];
          const outcome = await ports.commands.run(spec);
          const evidence = await storeCommandEvidence(ports, outcome);
          lastCommandOutcome = { outcome, evidence };

          const aborted = outcome.timedOut || outcome.exitCode === null;
          const stepData: RunStepCompletedData = {
            runId,
            caseId: input.caseId,
            stepId: step.stepId,
            stepIndex: index + 1,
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
              outcome: 'failed',
              checkResults: finished?.checkResults ?? [],
              steps: finished?.steps ?? [],
              summary: message,
            };
          }
          continue;
        }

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

        const { conditionIds, params } = conditionsVerifiedBy(
          caseState,
          resolved.definition.checkId,
          resolved.definition.version,
        );
        const evaluation = await ports.checks.evaluate({
          definition: resolved.definition,
          params: params ?? {},
          report: lastCommandOutcome.outcome.stdout,
          reportTruncated: lastCommandOutcome.outcome.stdoutTruncated,
        });
        const durationMs = Math.max(0, Date.parse(ports.clock.now()) - Date.parse(stepStartedAt));

        const result: CheckResult = {
          resultId: ports.ids.next('check-result'),
          checkId: resolved.definition.checkId,
          version: resolved.definition.version,
          digest: resolved.digest,
          name: resolved.definition.title,
          status: evaluation.status,
          completionConditionIds: conditionIds,
          params: params ?? {},
          proof: [lastCommandOutcome.evidence.stdout],
          durationMs,
          reasonCode: boundedReasonCode(evaluation.reasonCode),
          detail: evaluation.detail,
        };

        const stepData: RunStepCompletedData = {
          runId,
          caseId: input.caseId,
          stepId: step.stepId,
          stepIndex: index + 1,
          title: step.title,
          executor: 'check',
          status: evaluation.status === 'passed' ? 'passed' : 'failed',
          action: `Evaluate ${resolved.definition.checkId}@${resolved.definition.version}`,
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
        // completed. Both events are appended together, so no reader can observe
        // a step that completed without its result.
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
    const caseAfter = session.state.cases.get(input.caseId);
    const verified = caseAfter?.stage === 'complete';
    session.span.setAttributes({
      'continuity.run.status': finished?.status ?? 'complete',
      'continuity.reason_code': verified ? 'checks-passed' : 'check-failed',
    });

    return {
      run,
      outcome: verified ? 'verified' : 'blocked',
      checkResults: finished?.checkResults ?? [],
      steps: finished?.steps ?? [],
      summary:
        caseAfter?.outcome?.kind === 'blocked'
          ? caseAfter.outcome.summary
          : `Case ${input.caseId} is complete: every declared Check passed with Proof.`,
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
