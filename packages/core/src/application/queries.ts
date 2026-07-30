import type { CapturePolicy, ModelCatalog, StepExecution } from '@continuity/contracts/runtime';
import { canonicalJson, sanitizeText, toRecord } from '@continuity/contracts/runtime';

import { caseAttention } from '../engine.js';
import { UsageError } from '../errors.js';
import type { CaseState, ProjectionState, RunState } from '../projection.js';
import { baseBranchRelationLines } from '../publication-text.js';
import { publishedCandidateUnder, readPublishGrant } from '../publication.js';
import type { ReadSession } from './read-session.js';

/**
 * Queries read projections and immutable accepted records; none of them
 * mutates. `inspect run --format json` emits the shared `run-explanation`
 * contract, so a human, the Studio Run Inspector, and a coding agent all read
 * the same explanation.
 *
 * **Every one of them takes a {@link ReadSession}** (ADR-0042). Until
 * 2026-07-30 each began by validating the Project Profile — one replay — and
 * then replayed again to answer, so a command asking four questions replayed
 * eight times and nothing said which moment its answer described. The session
 * is that moment: one replay, one resolved Profile, opened by the command and
 * dropped when it ends.
 */

export interface ListedSignal {
  readonly signalId: string;
  readonly type: string;
  readonly summary: string;
  readonly receivedAt: string;
  readonly fingerprint: string;
}

export interface ListedCase {
  readonly caseId: string;
  readonly title: string;
  /** Two facts, listed as two: nothing here re-fuses them into one word. */
  readonly acceptance: string;
  readonly lifecycle: string;
  readonly runIds: readonly string[];
  readonly createdAt: string;
}

export interface ListedRun {
  readonly runId: string;
  readonly caseId: string;
  readonly attempt: number;
  readonly execution: string;
  readonly verification: string;
  readonly procedure: string;
  readonly startedAt: string;
}

/**
 * A Brief a human accepted, with what the acceptance pinned (ADR-0032 D-I).
 *
 * It is the same shape the accepted-Procedure listing has and is read the same
 * way — from the projection, which is to say from the ledger. A Brief is **not**
 * reviewed, approved or done by being accepted: what is recorded is that a
 * person read these exact bytes and pinned their digest, and that the Brief
 * loads only while the file still hashes to it.
 */
export interface ListedBrief {
  readonly briefId: string;
  readonly version: string;
  readonly provenance: 'project';
  readonly digest: string;
  readonly bytes: number;
  readonly decisionId: string;
  readonly acceptedAt: string;
}

export async function listSignals(session: ReadSession): Promise<ListedSignal[]> {
  const state = session.state;
  return [...state.signals.values()].map((signal) => ({
    signalId: signal.signalId,
    type: signal.type,
    summary: signal.summary,
    receivedAt: signal.receivedAt,
    fingerprint: signal.fingerprint,
  }));
}

export async function listCases(session: ReadSession): Promise<ListedCase[]> {
  const state = session.state;
  return [...state.cases.values()].map((entry) => ({
    caseId: entry.record.caseId,
    title: entry.record.title,
    acceptance: entry.acceptance,
    lifecycle: entry.lifecycle,
    runIds: entry.runIds,
    createdAt: entry.record.createdAt,
  }));
}

export async function listRuns(session: ReadSession): Promise<ListedRun[]> {
  const state = session.state;
  return [...state.runs.values()].map((entry) => ({
    runId: entry.record.runId,
    caseId: entry.record.caseId,
    attempt: entry.record.attempt,
    execution: entry.execution,
    verification: entry.verification,
    procedure: `${entry.record.procedureId}@${entry.record.procedureVersion}`,
    startedAt: entry.record.startedAt,
  }));
}

/**
 * Every Brief this project has accepted, in the order the ledger recorded them
 * (ADR-0032 D-I). It reads the projection and nothing else, exactly as the three
 * listings above do, so a surface that shows accepted Briefs is asking the same
 * question the CLI asks rather than reaching past the application layer.
 */
export async function listAcceptedBriefs(session: ReadSession): Promise<ListedBrief[]> {
  const state = session.state;
  return [...state.acceptedBriefs.values()].map((brief) => ({
    briefId: brief.briefId,
    version: brief.version,
    provenance: brief.provenance,
    digest: brief.digest,
    bytes: brief.bytes,
    decisionId: brief.decisionId,
    acceptedAt: brief.acceptedAt,
  }));
}

export async function inspectSignal(session: ReadSession, signalId: string) {
  const state = session.state;
  const signal = state.signals.get(signalId);
  if (!signal) throw new UsageError(`Unknown Signal: ${signalId}`, 'other');
  const record = toRecord<Record<string, unknown>>(signal);
  // The external reference is shown with the labels every surface owes it
  // (ADR-0028 D-J): which field is the identity, which two are mutable display
  // values a rename or a renumber may change, and that a title is **observed**
  // rather than accepted scope. The labels travel with the data, so no reader
  // can mistake a tracker's current words for what a person agreed to.
  if (signal.externalRef !== undefined) {
    record['external_ref_note'] = {
      item_id: 'The immutable provider id. This is the identity, and the whole fingerprint.',
      container: 'Mutable display. A rename changes it and changes nothing else.',
      display_key: 'Mutable display: the issue number, which the tracker may change.',
      summary:
        'The title as observed when this Signal was recorded. The tracker owns the current ' +
        'text; the record keeps the ask as first observed, forever, append-only.',
      authority: 'None. A Signal is an ask, and no external field is ever accepted scope.',
    };
  }
  return record;
}

export async function inspectCase(session: ReadSession, caseId: string) {
  const state = session.state;
  const entry = state.cases.get(caseId);
  if (!entry) throw new UsageError(`Unknown Case: ${caseId}`, 'other');

  // Provenance display lives here, reading the ledger: the run-explanation
  // contract cannot carry it and does not change. The labels travel with the
  // data, so no surface can show a reported model as a verified one.
  const catalog = (await session.ports.definitions.loadModelCatalog()).definition;
  const agentAnswers = entry.runIds.flatMap((runId) => {
    const run = state.runs.get(runId);
    if (!run) return [];
    return run.steps
      .filter((step) => step.executor === 'inference' && step.execution)
      .map((step) => {
        const execution = step.execution;
        if (!execution) return {};
        const entryNow = catalog.models.find((model) => model.id === execution.modelId);
        return {
          run_id: runId,
          step_id: step.stepId,
          answered_by: {
            id: execution.modelId,
            label: entryNow?.label ?? "Unknown model (not in this version's catalog)",
          },
          provenance: execution.provenance
            ? {
                submitted_by: execution.provenance.submittedBy,
                reported_model_id: execution.provenance.reportedModelId,
                reported_model_note:
                  'Reported by the submitting agent, not verified by Continuity. Trust in the ' +
                  'answer comes from the grounding Check, not from this claim.',
                submitted_at: execution.provenance.submittedAt,
              }
            : null,
          requested: execution.requested
            ? {
                catalog_id: execution.requested.catalogId,
                effort: execution.requested.effort,
                note: 'Advisory: the answering agent sees it and may honor it; nothing enforces it.',
              }
            : null,
          catalog_version: execution.catalogVersion
            ? {
                version: execution.catalogVersion,
                note: `Resolved from Model Catalog v${execution.catalogVersion} at the time this step ran.`,
              }
            : null,
        };
      });
  });

  // Every Procedure this Case's Runs used, with where it came from. A
  // consumer-owned definition names the acceptance date, because a project
  // Procedure runs on the authority of a Decision a human recorded on a day,
  // and that is worth being able to read back.
  const procedures = [
    ...new Map(
      entry.runIds.flatMap((runId) => {
        const run = state.runs.get(runId);
        if (!run) return [];
        const key = `${run.record.procedureId}@${run.record.procedureVersion}`;
        const accepted = state.acceptedProcedures.get(key);
        return [
          [
            key,
            {
              id: run.record.procedureId,
              version: run.record.procedureVersion,
              digest: run.record.procedureDigest,
              provenance: accepted ? 'project' : 'product',
              provenance_note: accepted
                ? 'Consumer-owned: committed in this project and accepted by a human, who pinned ' +
                  'the digest above. It loads only while the file still matches.'
                : 'Product-shipped: it came with this version of Continuity.',
              accepted_at: accepted?.acceptedAt ?? null,
              acceptance_decision_id: accepted?.decisionId ?? null,
            },
          ] as const,
        ];
      }),
    ).values(),
  ];

  // What the latest acceptance permits, in the words it was granted with
  // (ADR-0029 D-B). `run start` reads `decisionIds.at(-1)`, so the same
  // acceptance the runner would act under is the one shown here — a superseded
  // grant is visible in the ledger and is not what binds.
  const authorizing = entry.decisionIds.at(-1);
  const authorizingDecision = authorizing ? state.decisions.get(authorizing) : undefined;
  const grant = authorizingDecision ? readPublishGrant(authorizingDecision) : null;
  // Whether it has been used. A grant authorises **one** published candidate,
  // and that is derived from the ledger rather than stored (ADR-0030 D-H).
  const spent = authorizing ? publishedCandidateUnder(state, authorizing) : null;

  // Two facts, rendered as two. `attention` is derived from the latest Run and
  // is deliberately not a third state: it is a reason, and it names the Run it
  // came from so a reader can go and look (ADR-0024 D-C).
  const attention = caseAttention(state, caseId);
  return {
    ...toRecord<Record<string, unknown>>({
      ...entry.record,
      acceptance: entry.acceptance,
      lifecycle: entry.lifecycle,
    }),
    run_ids: entry.runIds,
    decision_ids: entry.decisionIds,
    completion: entry.completion ? toRecord<Record<string, unknown>>(entry.completion) : null,
    attention: attention ? toRecord<Record<string, unknown>>(attention) : null,
    publish_grant:
      grant === null
        ? null
        : {
            decision_id: authorizing,
            provider: grant.provider,
            container: grant.container,
            scope_entry: grant.entry,
            permits:
              'A Run of this Case may publish a candidate branch and open a pull request; it may ' +
              'not merge.',
            standing:
              spent === null
                ? 'It authorises ONE published candidate. No Run has used it yet. It is withdrawn ' +
                  'by accepting the Case again without --may-publish, and a further publish after ' +
                  'one lands needs a new acceptance with the flag.'
                : `It authorised ONE published candidate, and Run ${spent.runId} used it by ` +
                  `publishing ${spent.ref}. A further publish needs a new acceptance with ` +
                  '--may-publish.',
            spent_by_run_id: spent?.runId ?? null,
          },
    procedures,
    agent_answers: agentAnswers,
  };
}

const TIMELINE_TITLES: Readonly<Record<string, string>> = {
  'run.started': 'Run started',
  'run.step.completed': 'Step completed',
  'check.evaluated': 'Check evaluated',
  'run.completed': 'Run execution completed',
  'run.failed': 'Run failed',
  'run.interrupted': 'Run interrupted',
  'case.completed': 'Case completed',
  // First-epoch only. It still appears in a timeline replayed from history
  // this runtime no longer writes (ADR-0024 D-C).
  'case.blocked': 'Case blocked',
};

export interface RunExplanationOptions {
  readonly capturePolicy: CapturePolicy;
  /** Replaced with `<project>` so no absolute path reaches the explanation. */
  readonly projectRoot: string;
  readonly boundedOutputChars?: number;
}

/**
 * The model as the catalog describes it **now**.
 *
 * A recorded id that the catalog no longer lists is said to be unknown rather
 * than invented, mirroring the `availability: "not-retained"` pattern: the
 * explanation reports what can be resolved today without rewriting what was
 * recorded then.
 */
function describeModel(catalog: ModelCatalog, modelId: string) {
  const model = catalog.models.find((entry) => entry.id === modelId);
  if (!model) {
    return {
      id: modelId,
      label: "Unknown model (not in this version's catalog)",
      cost_relative: 0,
    };
  }
  return {
    id: model.id,
    label: model.label,
    // A catalog price tag, never a charge: nothing here is multiplied by
    // anything, and no Run in this version cost money.
    cost_relative: model.costRelative,
  };
}

/**
 * Every piece of free text inside `execution` is system-authored: the objective
 * and the justification are versioned in the Procedure, the rationale and the
 * slice labels are written by this code.
 *
 * The citations are deliberately **not** listed here. They are quotations from
 * the project's own test report, and what guarantees that is the grounding
 * Check, not a provenance label. `contains_model_reasoning: false` is true by
 * construction: the port has no concept of a reasoning channel, so there is
 * nothing to strip.
 */
function stepExecutionExplanation(execution: StepExecution, catalog: ModelCatalog) {
  const composed = execution.composedContext;
  return {
    model: describeModel(catalog, execution.modelId),
    effort: execution.effort,
    selected_by: execution.selectedBy,
    ...(execution.catalogVersion ? { catalog_version: execution.catalogVersion } : {}),
    justification: execution.justification,
    composed_context: {
      objective: composed.objective,
      scope_area_ids: [...composed.scopeAreaIds],
      packs: composed.packs.map((pack) => ({ id: pack.id, layer: pack.layer })),
      included: composed.included.map((slice) => ({
        type: slice.type,
        label: slice.label,
        bytes: slice.bytes,
      })),
      excluded: composed.excluded.map((entry) => ({ label: entry.label, reason: entry.reason })),
      est_tokens: composed.estTokens,
      rationale: composed.rationale,
    },
    redaction: {
      sanitized: true as const,
      contains_model_reasoning: false as const,
      authored_text: [
        { field: 'justification', authored_by: 'system' },
        { field: 'composed_context.objective', authored_by: 'system' },
        { field: 'composed_context.rationale', authored_by: 'system' },
        ...composed.included.map((_slice, index) => ({
          field: `composed_context.included[${index}].label`,
          authored_by: 'system',
        })),
      ],
    },
  };
}

function resolveRun(state: ProjectionState, runId: string): { run: RunState; owner: CaseState } {
  const run = state.runs.get(runId);
  if (!run) throw new UsageError(`Unknown Run: ${runId}`, 'other');
  const owner = state.cases.get(run.record.caseId);
  if (!owner) throw new UsageError(`Run ${runId} references an unknown Case.`, 'other');
  return { run, owner };
}

/**
 * Build the shared structured explanation. Presentation verbosity is not an
 * input here: it changes rendering, never this document, which is what the
 * `verbosity_changes_truth: false` claim rests on.
 */
export async function explainRun(
  session: ReadSession,
  runId: string,
  options: RunExplanationOptions,
): Promise<Record<string, unknown>> {
  const ports = session.ports;
  const state = session.state;
  const { run, owner } = resolveRun(state, runId);
  const record = run.record;

  const decision = state.decisions.get(record.decisionId);
  if (!decision) {
    throw new UsageError(`Run ${runId} cites Decision ${record.decisionId}, which is absent.`);
  }

  const replacements = [{ literal: options.projectRoot, placeholder: '<project>' }];
  let redactionCount = 0;

  // The catalog is read as it is now, so an id it no longer lists is reported
  // as unknown rather than resolved into something plausible.
  const catalog = (await ports.definitions.loadModelCatalog()).definition;

  const steps: Record<string, unknown>[] = [];
  /** The revision the clone was made from, carried forward to the publish step. */
  let baseRevision: string | null = null;
  for (const step of run.steps) {
    let boundedOutput: string | undefined;
    let publicationNote: string | undefined;
    if (step.commandResult) {
      const payload = await ports.evidence.read(step.commandResult.stdout.digest);
      if (payload !== null) {
        const sanitized = sanitizeText(payload, {
          replacements,
          maxLength: options.boundedOutputChars ?? 2000,
        });
        redactionCount += sanitized.redactionCount;
        boundedOutput = sanitized.text;
      }
    }
    // A delegation step's bounded output is **Continuity's own observation**,
    // never the worker's account of its own work: a system-authored header
    // naming the boundary verdict and the diff's shape, then the observed patch
    // itself, redacted and bounded exactly as command output is. The worker's
    // own stdout is Proof in the record and is deliberately not surfaced here —
    // nothing it printed is read, and putting it where a reader looks for facts
    // would invite it to be (ADR-0025 D-E).
    if (step.delegationResult) {
      const delegation = step.delegationResult;
      baseRevision = delegation.workspace.baseRevision;
      const header =
        `worker "${delegation.workerRef}" against Brief ${delegation.brief.briefId}@` +
        `${delegation.brief.version} (${delegation.brief.digest}); exited ` +
        `${delegation.exitCode ?? 'without an exit code'}` +
        `${delegation.timedOut ? ', timed out' : ''} — an observation, which decided nothing.\n` +
        `workspace: standalone clone of ${delegation.workspace.baseRevision}, ` +
        'workspace isolation and not a security boundary.\n' +
        `runner-observed diff: ${delegation.diff.filesChanged} file(s), ` +
        `+${delegation.diff.insertions} -${delegation.diff.deletions}` +
        `${delegation.diff.pathsTruncated ? ' (paths bounded)' : ''}.\n` +
        `boundary (runner-observed, ${delegation.boundary.excludes} excluded): the consumer ` +
        `repository was ${delegation.boundary.unchanged ? 'unchanged' : 'CHANGED'} while the ` +
        `worker ran.\n`;
      const patch = await ports.evidence.read(delegation.diff.patch.digest);
      const sanitized = sanitizeText(header + (patch ?? '<the observed diff is not retained>'), {
        replacements,
        maxLength: options.boundedOutputChars ?? 2000,
      });
      redactionCount += sanitized.redactionCount;
      boundedOutput = sanitized.text;
    }
    // A publish step's bounded output is the effect's three facts, in one
    // reading (ADR-0029 D-F): what was authorized, what was attempted, and what
    // the provider **answered**. The record on the step's own event is the
    // authoritative copy; this is the rendering, inside the unchanged 0.3.0
    // contract, whose `executor` is a free string and whose steps speak through
    // `action` and `bounded_output` exactly as a delegation step does.
    if (step.publicationResult) {
      const facts = step.publicationResult;
      // The base branch's sha joins the **observed** row, because that is what
      // the provider said, and the sentence derived from it is a **note**
      // beside the row rather than a fourth row (ADR-0036 D-F). Wording rule 6
      // says a publish step renders three facts, and it still renders three.
      publicationNote = baseBranchRelationLines({
        host: facts.intent.host,
        container: facts.intent.container,
        baseBranch: facts.intent.baseBranch,
        // The revision the clone was made from, read off the delegation step
        // this Run already recorded — never the Run's `source_revision`, which
        // is a reading taken at a different moment (ADR-0036 D-B).
        baseRevision: baseRevision ?? facts.intent.commit,
        observed: facts.observed.baseBranch ?? null,
      }).join(' ');
      const summary =
        `intent: ${facts.intent.ref} at ${facts.intent.host}/${facts.intent.container}, ` +
        `base ${facts.intent.baseBranch}, from commit ${facts.intent.commit} of the diff ` +
        `${facts.intent.diffDigest}, under Decision ${facts.intent.decisionId} ` +
        `(${facts.intent.grant}).\n` +
        `act: push ${facts.act.push.reportedSuccess ? 'reported success' : 'reported failure'} ` +
        `(${facts.act.push.refspec})` +
        `${facts.act.push.detail ? ` — ${facts.act.push.detail}` : ''}; pull request ` +
        `${
          facts.act.pullRequest.attempted
            ? `POST → ${facts.act.pullRequest.status ?? 'no status'}${
                facts.act.pullRequest.detail ? ` — ${facts.act.pullRequest.detail}` : ''
              }`
            : 'not attempted'
        }.\n` +
        `observed: the remote reports ${facts.observed.remoteRefSha ?? 'no such ref'}; ` +
        `${
          facts.observed.pullRequest
            ? `pull request #${facts.observed.pullRequest.number} (${facts.observed.pullRequest.state}) ` +
              `at ${facts.observed.pullRequest.url}`
            : 'no pull request'
        }; ` +
        `${facts.intent.baseBranch} held ${
          facts.observed.baseBranch === undefined
            ? 'nothing this record observed'
            : (facts.observed.baseBranch.sha ?? 'no such ref')
        } when the candidate was pushed.\n` +
        'A push exiting 0 is a claim; the read-back is the observation. Nothing was merged, ' +
        'and Continuity has no way to merge it.';
      const sanitized = sanitizeText(summary, { replacements, maxLength: 2000 });
      redactionCount += sanitized.redactionCount;
      boundedOutput = sanitized.text;
    }
    // The answer takes the same bounded, redacted path as command output: it
    // came from outside the product and is treated that way.
    if (step.agentResult) {
      const sanitized = sanitizeText(canonicalJson(toRecord(step.agentResult.answer)), {
        replacements,
        maxLength: options.boundedOutputChars ?? 2000,
      });
      redactionCount += sanitized.redactionCount;
      boundedOutput = sanitized.text;
    }
    const action = sanitizeText(step.action, { replacements, maxLength: 400 });
    redactionCount += action.redactionCount;

    steps.push({
      step_id: step.stepId,
      title: step.title,
      executor: step.executor,
      status: step.status,
      action:
        step.workspace === 'delegated-workspace'
          ? `${action.text} (in the delegated workspace)`
          : action.text,
      duration_ms: step.durationMs,
      // The step was not performed by this Run: its answer came from the named
      // Run's record, at the position it held there (ADR-0034 D-H). Absent on
      // every step this Run actually ran, which is what makes "what ran twice"
      // readable without knowing the resume rules.
      ...(step.replayedFrom
        ? {
            replayed_from: {
              run_id: step.replayedFrom.runId,
              step_index: step.replayedFrom.stepIndex,
            },
          }
        : {}),
      effect_ids: step.effects.map((effect) => effect.effectId),
      ...(step.checkResultId
        ? {
            check_id: run.checkResults.find((result) => result.resultId === step.checkResultId)
              ?.checkId,
          }
        : {}),
      ...(step.execution ? { execution: stepExecutionExplanation(step.execution, catalog) } : {}),
      ...(boundedOutput === undefined ? {} : { bounded_output: boundedOutput }),
      // A note beside the three rows, never a fourth row (ADR-0036 D-F). Every
      // surface that renders a published candidate reads it from here, so the
      // CLI, Studio and the pull request cannot drift into three claims.
      ...(publicationNote === undefined ? {} : { publication_note: publicationNote }),
    });
  }

  // Availability is computed from the store as it is now, never rewritten into
  // history: in a fresh clone the payload is absent, so `inspect` says so while
  // the recorded Check result stands unchanged.
  const checks: Record<string, unknown>[] = [];
  let truncatedRecordCount = 0;
  for (const result of run.checkResults) {
    const proof: Record<string, unknown>[] = [];
    for (const evidence of result.proof) {
      const retained = await ports.evidence.has(evidence.digest);
      if (evidence.truncated) truncatedRecordCount += 1;
      proof.push({
        id: evidence.evidenceId,
        digest: evidence.digest,
        availability: retained ? 'retained' : 'not-retained',
        sanitized: evidence.sanitized,
        truncated: evidence.truncated,
      });
    }
    checks.push({
      result_id: result.resultId,
      check_id: result.checkId,
      version: result.version,
      name: result.name,
      status: result.status,
      completion_condition_ids: result.completionConditionIds,
      proof,
      duration_ms: result.durationMs,
      reason_code: result.reasonCode,
    });
  }

  const failures: Record<string, unknown>[] = [];
  if (run.failure) {
    failures.push({
      code: run.failure.reasonCode,
      category: 'executor',
      message: sanitizeText(run.failure.message, { replacements, maxLength: 400 }).text,
      retryable: run.failure.reasonCode === 'step-timeout',
      step_id: run.failure.stepId ?? '',
    });
  }
  for (const step of run.steps) {
    if (step.executor !== 'command' || step.status !== 'failed') continue;
    failures.push({
      code: 'command-failed',
      category: 'executor',
      message: `The declared command exited with code ${step.commandResult?.exitCode ?? 'unknown'}.`,
      retryable: true,
      step_id: step.stepId,
    });
  }

  // `run.started` carries its identity inside the Run record; every later event
  // carries it at the top level. Both belong to this Run's required truth.
  const runEvents = state.events.filter((event) =>
    event.type === 'run.started'
      ? event.data.run.runId === runId
      : 'runId' in event.data && event.data.runId === runId,
  );
  const timeline = runEvents.map((event) => {
    const stepId = 'stepId' in event.data ? event.data.stepId : undefined;
    const reasonCode =
      event.type === 'check.evaluated'
        ? event.data.result.reasonCode
        : 'reasonCode' in event.data
          ? event.data.reasonCode
          : undefined;
    return {
      event_id: event.eventId,
      at: event.at,
      kind: event.type,
      title: TIMELINE_TITLES[event.type] ?? event.type,
      detail: describeEvent(event.type, stepId),
      signal_id: record.signalId,
      case_id: record.caseId,
      run_id: runId,
      procedure_id: record.procedureId,
      procedure_version: record.procedureVersion,
      decision_id: record.decisionId,
      trace_id: event.traceId,
      correlation_id: event.correlationId,
      causation_id: event.causationId,
      ...(stepId === undefined ? {} : { step_id: stepId }),
      ...(reasonCode === undefined ? {} : { reason_code: reasonCode }),
    };
  });

  const reasonCodes = new Set<string>([decision.reasonCode]);
  for (const result of run.checkResults) reasonCodes.add(result.reasonCode);
  for (const failure of failures) reasonCodes.add(String(failure['code']));
  const attention = caseAttention(state, owner.record.caseId);
  if (attention) reasonCodes.add(attention.reasonCode);
  if (owner.completion) reasonCodes.add('checks-passed');

  const diagnostics = await ports.diagnostics.summarize(runId);
  // The bound that governs is the one the session resolved. Until 2026-07-30
  // this read the file a second time, which under an interrupted
  // materialization is a Profile this command never validated (ADR-0042 D-G).
  const profile = session.profile;

  return {
    // 0.2.0 made `feedback_safety` optional — this runtime implements no
    // FeedbackGuard, so it omits the object rather than reporting a rate limit
    // and a circuit breaker that no code enforces (ADR-0009). 0.3.0 splits the
    // fused run status into the two facts the Run now carries (ADR-0024 D-C).
    // 0.4.0 carries the chain: which Run this attempt continues, and which of
    // its steps were replayed rather than performed (ADR-0034 D-O). 0.5.0 adds
    // one note to a publish step: how much of what a person is being asked to
    // review was verified (ADR-0036 D-F).
    schema_version: '0.5.0',
    signal_id: record.signalId,
    case_id: record.caseId,
    run_id: runId,
    execution: run.execution,
    verification: run.verification,
    ...(record.sourceRevision
      ? { source_revision: toRecord<Record<string, unknown>>(record.sourceRevision) }
      : {}),
    attempt: record.attempt,
    // The one hop backwards. A Run without it began from nothing; a reader
    // follows it to the Run this attempt continues, and no further (ADR-0034
    // D-C). It replaces the never-emitted Stage-0 `prior_run_id`.
    ...(record.resumesRunId === undefined ? {} : { resumes_run_id: record.resumesRunId }),
    decision: {
      id: decision.decisionId,
      kind: decision.kind,
      status: decision.status,
      target: toRecord<Record<string, unknown>>(decision.target),
      basis: toRecord<Record<string, unknown>>(decision.basis),
      scope: decision.scope,
      requested_by: decision.requestedBy,
      requested_at: decision.requestedAt,
      actor: decision.actor,
      decided_at: decision.decidedAt,
      summary: decision.summary,
      reason_code: decision.reasonCode,
    },
    procedure: { id: record.procedureId, version: record.procedureVersion },
    trace_id: record.traceId,
    correlation_id: record.correlationId,
    causation_id: record.causationId,
    capture_policy: options.capturePolicy,
    completion_conditions: owner.record.completionConditions.map((condition) => ({
      id: condition.conditionId,
      statement: condition.statement,
      check_ids: condition.checks.map((check) => check.checkId),
    })),
    timeline,
    steps,
    checks,
    effects: run.steps.flatMap((step) =>
      step.effects.map((effect) => ({
        effect_id: effect.effectId,
        type: effect.type,
        summary: effect.summary,
        reversible: effect.reversible,
      })),
    ),
    failures,
    reason_codes: [...reasonCodes],
    diagnostics: {
      bundle_available: false,
      required_truth_record_count: runEvents.length,
      optional_telemetry_record_count: diagnostics.retainedSpanCount,
      expires_at: diagnostics.expiresAt,
      redaction_count: redactionCount,
      truncated_record_count: truncatedRecordCount,
      payload_limit_bytes: profile.commands.test.maxOutputBytes,
      verbosity_changes_truth: false,
    },
  };
}

function describeEvent(type: string, stepId: string | undefined): string {
  switch (type) {
    case 'run.started':
      return 'The Run was bound to its Procedure and Check definition digests.';
    case 'run.step.completed':
      return `Step "${stepId ?? 'unknown'}" completed and recorded its declared effects.`;
    case 'check.evaluated':
      return 'A declared Check was evaluated against bounded evidence.';
    case 'run.completed':
      return 'Execution finished. Whether the Case completes follows the declared Checks.';
    case 'run.failed':
      return 'Execution could not continue and produced no verifiable report.';
    case 'run.interrupted':
      return (
        'The process that owned this Run exited. This record is terminal: a continuation is ' +
        'a new Run that names this one, and never an append to it.'
      );
    case 'case.completed':
      return 'Every declared completion condition was verified with Proof.';
    case 'case.blocked':
      return 'A declared completion condition was not verified.';
    default:
      return type;
  }
}
