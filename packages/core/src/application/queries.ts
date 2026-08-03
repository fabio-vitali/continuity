import type {
  CapturePolicy,
  CaseInspection,
  ModelCatalog,
  PublicationResult,
  RunExplanation,
  RunExplanationPublishDetails,
  RunExplanationStep,
  RunExplanationStepDetails,
  SignalInspection,
  StepExecution,
} from '@continuity/contracts/runtime';
import {
  canonicalJson,
  CURRENT_CASE_INSPECTION_VERSION,
  CURRENT_RUN_EXPLANATION_VERSION,
  CURRENT_SIGNAL_INSPECTION_VERSION,
  sanitizeText,
  toRecord,
} from '@continuity/contracts/runtime';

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

/**
 * The Signal inspection document, typed from birth (ADR-0055 D-B): the accepted
 * record's fields, plus the labels every surface owes an external reference
 * (ADR-0028 D-J) — which field is the identity, which two are mutable display
 * values a rename or a renumber may change, and that a title is **observed**
 * rather than accepted scope. The labels travel with the data, so no reader can
 * mistake a tracker's current words for what a person agreed to. The CLI
 * converts once at the edge with `toRecord`; Studio reads fields.
 */
export async function inspectSignal(
  session: ReadSession,
  signalId: string,
): Promise<SignalInspection> {
  const state = session.state;
  const signal = state.signals.get(signalId);
  if (!signal) throw new UsageError(`Unknown Signal: ${signalId}`, 'other');
  return {
    schemaVersion: CURRENT_SIGNAL_INSPECTION_VERSION,
    signalId: signal.signalId,
    envelopeId: signal.envelopeId,
    envelopeDigest: signal.envelopeDigest,
    type: signal.type,
    source: signal.source,
    subject: signal.subject,
    summary: signal.summary,
    fingerprint: signal.fingerprint,
    mutationAuthority: false,
    receivedAt: signal.receivedAt,
    correlationId: signal.correlationId,
    causationId: signal.causationId,
    traceId: signal.traceId,
    evidenceRefs: [...signal.evidenceRefs],
    ...(signal.externalRef === undefined
      ? {}
      : {
          externalRef: signal.externalRef,
          externalRefNote: {
            itemId: 'The immutable provider id. This is the identity, and the whole fingerprint.',
            container: 'Mutable display. A rename changes it and changes nothing else.',
            displayKey: 'Mutable display: the issue number, which the tracker may change.',
            summary:
              'The title as observed when this Signal was recorded. The tracker owns the ' +
              'current text; the record keeps the ask as first observed, forever, append-only.',
            authority: 'None. A Signal is an ask, and no external field is ever accepted scope.',
          },
        }),
  };
}

/**
 * The Case inspection document, typed from birth (ADR-0055 D-B): the Case
 * record with its two current facts, the Runs and Decisions that name it, what
 * the latest acceptance permits, every Procedure its Runs were bound to, and
 * each recorded agent answer with its provenance labels. The CLI converts once
 * at the edge with `toRecord`; Studio reads fields.
 */
export async function inspectCase(session: ReadSession, caseId: string): Promise<CaseInspection> {
  const state = session.state;
  const entry = state.cases.get(caseId);
  if (!entry) throw new UsageError(`Unknown Case: ${caseId}`, 'other');

  // Provenance display lives here, reading the ledger: the run-explanation
  // contract cannot carry it and does not change. The labels travel with the
  // data, so no surface can show a reported model as a verified one.
  const catalog = (await session.ports.definitions.loadModelCatalog()).definition;
  const agentAnswers: CaseInspection['agentAnswers'] = entry.runIds.flatMap((runId) => {
    const run = state.runs.get(runId);
    if (!run) return [];
    return run.steps.flatMap((step) => {
      if (step.executor !== 'inference') return [];
      const execution = step.execution;
      if (!execution) return [];
      const entryNow = catalog.models.find((model) => model.id === execution.modelId);
      return [
        {
          runId,
          stepId: step.stepId,
          answeredBy: {
            id: execution.modelId,
            label: entryNow?.label ?? "Unknown model (not in this version's catalog)",
          },
          provenance: execution.provenance
            ? {
                submittedBy: execution.provenance.submittedBy,
                reportedModelId: execution.provenance.reportedModelId,
                reportedModelNote:
                  'Reported by the submitting agent, not verified by Continuity. Trust in the ' +
                  'answer comes from the grounding Check, not from this claim.',
                submittedAt: execution.provenance.submittedAt,
              }
            : null,
          requested: execution.requested
            ? {
                catalogId: execution.requested.catalogId,
                effort: execution.requested.effort,
                note: 'Advisory: the answering agent sees it and may honor it; nothing enforces it.',
              }
            : null,
          catalogVersion: execution.catalogVersion
            ? {
                version: execution.catalogVersion,
                note: `Resolved from Model Catalog v${execution.catalogVersion} at the time this step ran.`,
              }
            : null,
        },
      ];
    });
  });

  // Every Procedure this Case's Runs used, with where it came from. A
  // consumer-owned definition names the acceptance date, because a project
  // Procedure runs on the authority of a Decision a human recorded on a day,
  // and that is worth being able to read back.
  const procedures: CaseInspection['procedures'] = [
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
              provenance: accepted ? ('project' as const) : ('product' as const),
              provenanceNote: accepted
                ? 'Consumer-owned: committed in this project and accepted by a human, who pinned ' +
                  'the digest above. It loads only while the file still matches.'
                : 'Product-shipped: it came with this version of Continuity.',
              acceptedAt: accepted?.acceptedAt ?? null,
              acceptanceDecisionId: accepted?.decisionId ?? null,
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
  const record = entry.record;
  return {
    schemaVersion: CURRENT_CASE_INSPECTION_VERSION,
    caseId: record.caseId,
    title: record.title,
    intendedOutcome: record.intendedOutcome,
    acceptance: entry.acceptance,
    lifecycle: entry.lifecycle,
    signalIds: record.signalIds,
    completionConditions: record.completionConditions,
    createdAt: record.createdAt,
    createdBy: record.createdBy,
    ...(record.acceptanceDecisionId === undefined
      ? {}
      : { acceptanceDecisionId: record.acceptanceDecisionId }),
    // The author's intention, as the ledger recorded it (ADR-0060 D-B). Absent
    // means the Case names none, which is every Case opened before increment 37
    // and every Case opened from the flag form. Nothing here resolves it: this
    // document reports what was recorded.
    ...(record.intendedProcedure === undefined
      ? {}
      : { intendedProcedure: record.intendedProcedure }),
    runIds: [...entry.runIds],
    decisionIds: [...entry.decisionIds],
    completion: entry.completion
      ? { at: entry.completion.at, verifiedBy: [...entry.completion.verifiedBy] }
      : null,
    attention: attention
      ? {
          runId: attention.runId,
          at: attention.at,
          reasonCode: attention.reasonCode,
          summary: attention.summary,
        }
      : null,
    publishGrant:
      grant === null || authorizing === undefined
        ? null
        : {
            decisionId: authorizing,
            provider: grant.provider,
            container: grant.container,
            scopeEntry: grant.entry,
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
            spentByRunId: spent?.runId ?? null,
          },
    procedures,
    agentAnswers,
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
      costRelative: 0,
    };
  }
  return {
    id: model.id,
    label: model.label,
    // A catalog price tag, never a charge: nothing here is multiplied by
    // anything, and no Run in this version cost money.
    costRelative: model.costRelative,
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
function stepExecutionExplanation(
  execution: StepExecution,
  catalog: ModelCatalog,
): NonNullable<RunExplanationStep['execution']> {
  const composed = execution.composedContext;
  return {
    model: describeModel(catalog, execution.modelId),
    effort: execution.effort,
    selectedBy: execution.selectedBy,
    ...(execution.catalogVersion ? { catalogVersion: execution.catalogVersion } : {}),
    justification: execution.justification,
    composedContext: {
      objective: composed.objective,
      scopeAreaIds: [...composed.scopeAreaIds],
      packs: composed.packs.map((pack) => ({ id: pack.id, layer: pack.layer })),
      included: composed.included.map((slice) => ({
        type: slice.type,
        label: slice.label,
        bytes: slice.bytes,
      })),
      excluded: composed.excluded.map((entry) => ({ label: entry.label, reason: entry.reason })),
      estTokens: composed.estTokens,
      rationale: composed.rationale,
    },
    redaction: {
      sanitized: true as const,
      containsModelReasoning: false as const,
      authoredText: [
        { field: 'justification', authoredBy: 'system' },
        { field: 'composed_context.objective', authoredBy: 'system' },
        { field: 'composed_context.rationale', authoredBy: 'system' },
        ...composed.included.map((_slice, index) => ({
          field: `composed_context.included[${index}].label`,
          authoredBy: 'system' as const,
        })),
      ],
    },
  };
}

/**
 * A recorded executor no explanation claims.
 *
 * It takes `never`, so a sixth kind added to the event schema's executor enum
 * stops the step loop compiling — the same closed-table property `CompiledStep`
 * has on the execution side, and the same reason (ADR-0045 D-F). At runtime it
 * is unreachable, and it refuses rather than returning a step whose facts were
 * quietly left off.
 */
function unexplainedExecutor(executor: never, stepId: string): string {
  return (
    `Step "${stepId}" recorded executor "${String(executor)}", which no explanation claims. The ` +
    'executor set is closed and this is unreachable; the explanation refuses rather than ' +
    'reporting a step whose own facts it left out.'
  );
}

/**
 * The publication facts as the explanation carries them (ADR-0050 D-C).
 *
 * The record is the authoritative copy and this reads it; the two differences
 * are deliberate and stated in the schema. Per-half **durations** are dropped,
 * because a timing is operational telemetry and this plane is explanation. And
 * both `detail` strings — the provider's or git's own message, the only bytes
 * here that came from outside — pass through `sanitize`, so no absolute path
 * and no credential reaches a public explanation whatever a provider said.
 */
function publicationDetails(
  facts: PublicationResult,
  sanitize: (text: string) => string,
): RunExplanationPublishDetails {
  const { push, pullRequest } = facts.act;
  const observed = facts.observed;
  return {
    kind: 'publish',
    intent: {
      decisionId: facts.intent.decisionId,
      grant: facts.intent.grant,
      provider: facts.intent.provider,
      container: facts.intent.container,
      host: facts.intent.host,
      ref: facts.intent.ref,
      baseBranch: facts.intent.baseBranch,
      diffDigest: facts.intent.diffDigest,
      commit: facts.intent.commit,
    },
    act: {
      push: {
        attempted: push.attempted,
        ...(push.refspec === undefined ? {} : { refspec: push.refspec }),
        ...(push.reportedSuccess === undefined ? {} : { reportedSuccess: push.reportedSuccess }),
        ...(push.detail === undefined ? {} : { detail: sanitize(push.detail) }),
      },
      pullRequest: {
        attempted: pullRequest.attempted,
        ...(pullRequest.status === undefined ? {} : { status: pullRequest.status }),
        ...(pullRequest.detail === undefined ? {} : { detail: sanitize(pullRequest.detail) }),
      },
    },
    observed: {
      ...(observed.alreadyHeld === undefined
        ? {}
        : {
            alreadyHeld: {
              branch: observed.alreadyHeld.branch,
              pullRequest: observed.alreadyHeld.pullRequest,
            },
          }),
      remoteRefSha: observed.remoteRefSha,
      pullRequest: observed.pullRequest
        ? {
            number: observed.pullRequest.number,
            state: observed.pullRequest.state,
            url: observed.pullRequest.url,
          }
        : null,
      ...(observed.baseBranch === undefined
        ? {}
        : {
            baseBranch: {
              sha: observed.baseBranch.sha,
              containsBaseRevision: observed.baseBranch.containsBaseRevision,
              commitsNotOnBaseBranch: observed.baseBranch.commitsNotOnBaseBranch,
            },
          }),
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
): Promise<RunExplanation> {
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

  /**
   * Read one bounded, sanitized evidence payload, or report that the store no
   * longer holds it. **This is the whole of what `bounded_output` is** (ADR-0050
   * D-D): bytes that came from outside Continuity and are kept as evidence.
   * Everything Continuity itself knows travels on `details`.
   */
  const boundedEvidence = async (digest: string): Promise<string | undefined> => {
    const payload = await ports.evidence.read(digest);
    if (payload === null) return undefined;
    const sanitized = sanitizeText(payload, {
      replacements,
      maxLength: options.boundedOutputChars ?? 2000,
    });
    redactionCount += sanitized.redactionCount;
    return sanitized.text;
  };

  const steps: RunExplanationStep[] = [];
  /** The revision the clone was made from, carried forward to the publish step. */
  let baseRevision: string | null = null;
  for (const step of run.steps) {
    let boundedOutput: string | undefined;
    let publicationNote: string | undefined;
    let details: RunExplanationStepDetails | undefined;

    // **Discriminated on the recorded executor, and closed.** The event schema
    // declares exactly five kinds, so the `never` arm below is unreachable and
    // a sixth would fail to compile here rather than silently produce a step
    // with no details — the same property `CompiledStep`'s handler table has on
    // the execution side (ADR-0045).
    switch (step.executor) {
      case 'command': {
        const result = step.commandResult;
        if (result) {
          boundedOutput = await boundedEvidence(result.stdout.digest);
          details = {
            kind: 'command',
            exitCode: result.exitCode,
            timedOut: result.timedOut,
            outputRetained: boundedOutput !== undefined,
            ...(step.workspace === 'delegated-workspace' ? { workspace: step.workspace } : {}),
          };
        }
        break;
      }
      // A delegation step's facts are **Continuity's own observation**, never
      // the worker's account of its own work; its bounded output is the observed
      // patch and nothing else. The worker's own stdout is Proof in the record
      // and is deliberately not surfaced here — nothing it printed is read, and
      // putting it where a reader looks for facts would invite it to be
      // (ADR-0025 D-E).
      case 'delegation': {
        const delegation = step.delegationResult;
        if (delegation) {
          baseRevision = delegation.workspace.baseRevision;
          boundedOutput = await boundedEvidence(delegation.diff.patch.digest);
          details = {
            kind: 'delegation',
            workerRef: delegation.workerRef,
            brief: {
              briefId: delegation.brief.briefId,
              version: delegation.brief.version,
              digest: delegation.brief.digest,
            },
            ...(delegation.exitCode === undefined ? {} : { exitCode: delegation.exitCode }),
            timedOut: delegation.timedOut,
            // Stated, never implied by an absent `bounded_output`: until 0.6.0
            // this was a sentence inside the rendering, and a fact inside a
            // rendering is a fact that leaves when the rendering does.
            patchRetained: boundedOutput !== undefined,
            workspace: {
              baseRevision: delegation.workspace.baseRevision,
              isolation: 'workspace-not-security',
            },
            diff: {
              filesChanged: delegation.diff.filesChanged,
              insertions: delegation.diff.insertions,
              deletions: delegation.diff.deletions,
              pathsTruncated: delegation.diff.pathsTruncated ?? false,
            },
            boundary: {
              unchanged: delegation.boundary.unchanged,
              excludes: delegation.boundary.excludes.length,
            },
            // The candidate identity, when this delegation recorded one
            // (ADR-0057 D-D). On the envelope since 0.10.0 and on no surface
            // until explanation 0.7.0; a delegation that made none carries
            // none, and the absence travels rather than being filled.
            ...(delegation.candidate === undefined
              ? {}
              : {
                  candidate: {
                    originRunId: delegation.candidate.originRunId,
                    commit: delegation.candidate.commit,
                    ref: delegation.candidate.ref,
                    artifactDigest: delegation.candidate.artifact.digest,
                  },
                }),
            // What the reviewed binding **asked for** (ADR-0058 D-I), read
            // from the record and derived from nothing else — never from the
            // Profile as it stands now, and never from the catalog this build
            // happens to ship. A delegation whose binding declared nothing
            // carries none, and so does one recorded before the field existed.
            ...(delegation.workerModel === undefined
              ? {}
              : { workerModel: { ...delegation.workerModel } }),
          };
        }
        break;
      }
      // The answer takes the same bounded, redacted path as command output: it
      // came from outside the product and is treated that way.
      case 'inference': {
        const answered = step.agentResult;
        if (answered) {
          const sanitized = sanitizeText(canonicalJson(toRecord(answered.answer)), {
            replacements,
            maxLength: options.boundedOutputChars ?? 2000,
          });
          redactionCount += sanitized.redactionCount;
          boundedOutput = sanitized.text;
          details = {
            kind: 'inference',
            answerRef: answered.answerRef,
            answerRetained: await ports.evidence.has(answered.answerEvidence.digest),
          };
        }
        break;
      }
      case 'check': {
        if (step.checkResultId) details = { kind: 'check', resultId: step.checkResultId };
        break;
      }
      // A publish step's facts are the effect's three, kept as three and kept
      // structural (ADR-0029 D-F): what was authorized, what was attempted, and
      // what the provider **answered**. The record on the step's own event is
      // the authoritative copy and this is the explanation's reading of it.
      // Until 0.6.0 they travelled as three labelled lines in `bounded_output`,
      // and one surface read them back out by those labels (ADR-0050).
      case 'publish': {
        const facts = step.publicationResult;
        if (facts) {
          // The base branch's sha joins the **observed** row, because that is
          // what the provider said, and the sentence derived from it is a
          // **note** beside the row rather than a fourth row (ADR-0036 D-F).
          // Wording rule 6 says a publish step renders three facts, and it
          // still renders three.
          publicationNote = baseBranchRelationLines({
            host: facts.intent.host,
            container: facts.intent.container,
            baseBranch: facts.intent.baseBranch,
            // The revision the clone was made from, read off the delegation
            // step this Run already recorded — never the Run's
            // `source_revision`, which is a reading taken at a different
            // moment (ADR-0036 D-B).
            baseRevision: baseRevision ?? facts.intent.commit,
            observed: facts.observed.baseBranch ?? null,
          }).join(' ');
          details = publicationDetails(facts, (text) => {
            const sanitized = sanitizeText(text, { replacements, maxLength: 400 });
            redactionCount += sanitized.redactionCount;
            return sanitized.text;
          });
        }
        break;
      }
      default:
        throw new UsageError(unexplainedExecutor(step.executor, step.stepId));
    }
    const action = sanitizeText(step.action, { replacements, maxLength: 400 });
    redactionCount += action.redactionCount;
    // Which Check this step evaluated, resolved through the result it recorded.
    // `details.check` names the result; this names the definition.
    const checkId = step.checkResultId
      ? run.checkResults.find((result) => result.resultId === step.checkResultId)?.checkId
      : undefined;

    steps.push({
      stepId: step.stepId,
      title: step.title,
      executor: step.executor,
      status: step.status,
      action:
        step.workspace === 'delegated-workspace'
          ? `${action.text} (in the delegated workspace)`
          : action.text,
      durationMs: step.durationMs,
      // The step was not performed by this Run: its answer came from the named
      // Run's record, at the position it held there (ADR-0034 D-H). Absent on
      // every step this Run actually ran, which is what makes "what ran twice"
      // readable without knowing the resume rules.
      ...(step.replayedFrom
        ? {
            replayedFrom: {
              runId: step.replayedFrom.runId,
              stepIndex: step.replayedFrom.stepIndex,
            },
          }
        : {}),
      effectIds: step.effects.map((effect) => effect.effectId),
      ...(checkId === undefined ? {} : { checkId }),
      ...(step.execution ? { execution: stepExecutionExplanation(step.execution, catalog) } : {}),
      ...(boundedOutput === undefined ? {} : { boundedOutput }),
      // A note beside the three rows, never a fourth row (ADR-0036 D-F). Every
      // surface that renders a published candidate reads it from here, so the
      // CLI, Studio and the pull request cannot drift into three claims.
      ...(publicationNote === undefined ? {} : { publicationNote }),
      ...(details === undefined ? {} : { details }),
    });
  }

  // Availability is computed from the store as it is now, never rewritten into
  // history: in a fresh clone the payload is absent, so `inspect` says so while
  // the recorded Check result stands unchanged.
  const checks: RunExplanation['checks'] = [];
  let truncatedRecordCount = 0;
  for (const result of run.checkResults) {
    const proof: RunExplanation['checks'][number]['proof'] = [];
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
      resultId: result.resultId,
      checkId: result.checkId,
      version: result.version,
      name: result.name,
      status: result.status,
      completionConditionIds: [...result.completionConditionIds],
      proof,
      durationMs: result.durationMs,
      reasonCode: result.reasonCode,
    });
  }

  const failures: RunExplanation['failures'] = [];
  if (run.failure) {
    failures.push({
      code: run.failure.reasonCode,
      category: 'executor',
      message: sanitizeText(run.failure.message, { replacements, maxLength: 400 }).text,
      retryable: run.failure.reasonCode === 'step-timeout',
      stepId: run.failure.stepId ?? '',
    });
  }
  for (const step of run.steps) {
    if (step.executor !== 'command' || step.status !== 'failed') continue;
    failures.push({
      code: 'command-failed',
      category: 'executor',
      message: `The declared command exited with code ${step.commandResult?.exitCode ?? 'unknown'}.`,
      retryable: true,
      stepId: step.stepId,
    });
  }

  // `run.started` carries its identity inside the Run record; every later event
  // carries it at the top level. Both belong to this Run's required truth.
  const runEvents = state.events.filter((event) =>
    event.type === 'run.started'
      ? event.data.run.runId === runId
      : 'runId' in event.data && event.data.runId === runId,
  );
  const timeline: RunExplanation['timeline'] = runEvents.map((event) => {
    const stepId = 'stepId' in event.data ? event.data.stepId : undefined;
    const reasonCode =
      event.type === 'check.evaluated'
        ? event.data.result.reasonCode
        : 'reasonCode' in event.data
          ? event.data.reasonCode
          : undefined;
    return {
      eventId: event.eventId,
      at: event.at,
      kind: event.type,
      title: TIMELINE_TITLES[event.type] ?? event.type,
      detail: describeEvent(event.type, stepId),
      signalId: record.signalId,
      caseId: record.caseId,
      runId,
      procedureId: record.procedureId,
      procedureVersion: record.procedureVersion,
      decisionId: record.decisionId,
      traceId: event.traceId,
      correlationId: event.correlationId,
      causationId: event.causationId,
      ...(stepId === undefined ? {} : { stepId }),
      ...(reasonCode === undefined ? {} : { reasonCode }),
    };
  });

  const reasonCodes = new Set<string>([decision.reasonCode]);
  for (const result of run.checkResults) reasonCodes.add(result.reasonCode);
  for (const failure of failures) reasonCodes.add(failure.code);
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
    // review was verified (ADR-0036 D-F). 0.6.0 gives every step its own typed
    // facts, so that no executor or publication fact travels as a sentence and
    // is read back out of one (ADR-0050).
    schemaVersion: CURRENT_RUN_EXPLANATION_VERSION,
    signalId: record.signalId,
    caseId: record.caseId,
    runId,
    execution: run.execution,
    verification: run.verification,
    ...(record.sourceRevision ? { sourceRevision: record.sourceRevision } : {}),
    attempt: record.attempt,
    // The one hop backwards. A Run without it began from nothing; a reader
    // follows it to the Run this attempt continues, and no further (ADR-0034
    // D-C). It replaces the never-emitted Stage-0 `prior_run_id`.
    ...(record.resumesRunId === undefined ? {} : { resumesRunId: record.resumesRunId }),
    decision: {
      id: decision.decisionId,
      kind: decision.kind,
      status: decision.status,
      target: { type: decision.target.type, id: decision.target.id },
      basis: { id: decision.basis.id, version: decision.basis.version },
      scope: [...decision.scope],
      requestedBy: decision.requestedBy,
      requestedAt: decision.requestedAt,
      ...(decision.actor === undefined ? {} : { actor: decision.actor }),
      ...(decision.decidedAt === undefined ? {} : { decidedAt: decision.decidedAt }),
      summary: decision.summary,
      reasonCode: decision.reasonCode,
    },
    procedure: { id: record.procedureId, version: record.procedureVersion },
    traceId: record.traceId,
    correlationId: record.correlationId,
    causationId: record.causationId,
    capturePolicy: options.capturePolicy,
    completionConditions: owner.record.completionConditions.map((condition) => ({
      id: condition.conditionId,
      statement: condition.statement,
      checkIds: condition.checks.map((check) => check.checkId),
    })),
    timeline,
    steps,
    checks,
    effects: run.steps.flatMap((step) =>
      step.effects.map((effect) => ({
        effectId: effect.effectId,
        type: effect.type,
        summary: effect.summary,
        reversible: effect.reversible,
      })),
    ),
    failures,
    reasonCodes: [...reasonCodes],
    diagnostics: {
      bundleAvailable: false,
      requiredTruthRecordCount: runEvents.length,
      optionalTelemetryRecordCount: diagnostics.retainedSpanCount,
      expiresAt: diagnostics.expiresAt,
      redactionCount,
      truncatedRecordCount,
      payloadLimitBytes: profile.commands.test.maxOutputBytes,
      verbosityChangesTruth: false,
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
