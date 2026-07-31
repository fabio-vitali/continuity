import type {
  CapturePolicy,
  DecodedRunExplanation,
  ProcedureDefinition,
  ProjectProfile,
  StudioActKind,
  StudioCase,
  StudioCheck,
  StudioCommand,
  StudioCompletionCondition,
  StudioDecision,
  StudioEffect,
  StudioExternalRef,
  StudioFact,
  StudioFailure,
  StudioNextCommand,
  StudioProcedure,
  StudioProject,
  StudioPublishFacts,
  StudioPublishGrant,
  StudioRun,
  StudioSignal,
  StudioSnapshot,
  StudioSourceRevision,
  StudioStep,
  StudioStepExecution,
  StudioTimelineEntry,
} from '@continuity/contracts/runtime';

import { DECISION_REASON_CODES, type DecisionReasonCode } from './context.js';
import type { QueryPorts } from '../capabilities.js';
import { renderDelegationDetails, renderPublicationRows } from '../explanation-text.js';
import { withReadSession, type ReadSession } from './read-session.js';
import { resumeReadiness, type ResumeReadiness } from './resume-plan.js';
import {
  explainRun,
  inspectCase,
  inspectSignal,
  listAcceptedBriefs,
  listCases,
  listRuns,
  listSignals,
  type ListedBrief,
  type ListedCase,
  type ListedRun,
  type ListedSignal,
} from './queries.js';

/**
 * The Studio snapshot query (ADR-0031 D-E): **one payload, two renderings**.
 *
 * It is deliberately built in two halves, because the honest claim about it is
 * a claim about its inputs:
 *
 * - {@link composeStudioSnapshot} is a **pure function**. Its signature is the
 *   list of existing query results, it has no ports in it at all, and it can
 *   therefore reach no file, no child process and no network by construction;
 * - {@link buildStudioSnapshot} calls the existing application queries —
 *   `listSignals`, `listCases`, `listRuns`, `listAcceptedBriefs`,
 *   `inspectSignal`, `inspectCase` and `explainRun` — over the one
 *   {@link ReadSession} its caller opened, and hands the results to the
 *   composer. It reads nothing else, and a test asserts that by observing which
 *   ports it touches: no command runner, no workspace, no tracker, no
 *   publication port, no model, no lock, and no append.
 *
 * `listAcceptedBriefs` is the one input this list gained after the first
 * increment (ADR-0032 D-I). ADR-0031 deviation 5 left the Project view listing
 * accepted Procedures but not accepted Briefs, and stated the gap on the page
 * rather than reaching past the declared list to close it. The honest close is
 * to **extend the declared list** with a query on the same footing as the
 * others, which is what happened: the rule that makes the snapshot's provenance
 * checkable is intact, and the port-surface test still passes unchanged, because
 * the new query reads the same projection the other three read.
 *
 * That is what makes "Studio shows the same facts the CLI shows, because it
 * asks the same questions" a property rather than a promise, and it is the
 * structural answer to ADR-0003's own stated risk: equivalent surfaces must not
 * evolve into independent implementations of the Case lifecycle.
 *
 * **Sanitization is inherited, not re-implemented.** The run explanation
 * already replaces the project root with `<project>`, bounds output, excludes
 * raw prompts and model reasoning, and counts its redactions. Because this is a
 * pure function of those results, every one of those properties holds here by
 * construction.
 */

// ------------------------------------------------------- reading JSON views --

type Json = Record<string, unknown>;

function isJson(value: unknown): value is Json {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function obj(source: Json, key: string): Json | null {
  const value = source[key];
  return isJson(value) ? value : null;
}

function str(source: Json, key: string, fallback = ''): string {
  const value = source[key];
  return typeof value === 'string' ? value : fallback;
}

function maybeStr(source: Json, key: string): string | null {
  const value = source[key];
  return typeof value === 'string' ? value : null;
}

function list(source: Json, key: string): Json[] {
  const value = source[key];
  return Array.isArray(value) ? value.filter(isJson) : [];
}

function strings(source: Json, key: string): string[] {
  const value = source[key];
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : [];
}

// ------------------------------------------------------------- the sentences --

/**
 * Every sentence the payload carries is written here rather than in a
 * component, so that the qualifications travel with the data and a renderer
 * cannot drop one by forgetting it (ADR-0031 D-G).
 */
const SNAPSHOT_NOTE =
  'A snapshot of the record at the moment it was generated, not a live view. Anything recorded ' +
  'afterwards is not on this page; running the command again produces a newer one.';

const ACTOR_NOTE =
  'An actor is a display claim Continuity does not authenticate. Anything that can run the ' +
  'command can type any name, and the OS user boundary is the security model.';

const SIGNAL_AUTHORITY_NOTE =
  'A Signal is an ask. It carries no mutation authority, names no Case, and authorises nothing.';

const SIGNAL_DEDUPLICATION_NOTE =
  'Deduplication is by fingerprint: the same ask observed again records no new Signal, and an ' +
  'edited tracker item is the same ask.';

const EXTERNAL_IDENTITY_NOTE =
  'The provider’s immutable id. This is the identity, and the whole fingerprint.';

const EXTERNAL_MUTABILITY_NOTE =
  'The container and the display key are mutable display values. A rename or a renumber changes ' +
  'them and changes nothing else.';

const EXTERNAL_AUTHORITY_NOTE =
  'No external field is ever accepted scope. What a person typed is the Case’s outcome and its ' +
  'completion conditions, shown apart from this.';

const SOURCE_REVISION_NOTE =
  'The revision this Run recorded. It is shown as recorded and is not compared with the tree as ' +
  'it is now — no surface computes that sentence yet.';

const ISOLATION_NOTE =
  'A standalone clone: workspace isolation, and not a security boundary. The worker ran under the ' +
  'operator’s own OS user.';

const PUBLISH_MERGE_NOTE =
  'Continuity may not merge and did not. There is no code in it that could, and a boundary guard ' +
  'refuses one being written.';

const PUBLISH_REVIEW_NOTE = 'No human review is recorded.';

const PUBLISH_CONFIRMED_NOTE =
  'The remote reported the ref back. A push exiting 0 is a claim; the read-back is the ' +
  'observation.';

const PUBLISH_UNCONFIRMED_NOTE =
  'The provider did not confirm it. A push exiting 0 is a claim, and this Run has no observation ' +
  'behind it.';

/**
 * Why a publication is shown as one block rather than as three rows: the record
 * was written before a publish step carried its facts as facts (ADR-0050 D-G).
 * It is a fact about the record, and it is never a parse that failed.
 */
const PUBLISH_PREDATES_TYPED_FACTS = (version: string): string =>
  `This explanation was written at ${version}, before a publish step carried its facts as ` +
  'facts. What that version recorded is shown whole, exactly as it was recorded: the three ' +
  'rows are not reconstructed from it, because reading them back out of a sentence is what ' +
  'this contract stopped doing.';

const PRODUCT_PROCEDURE_NOTE = 'Product-shipped: it came with this version of Continuity.';

const PROJECT_PROCEDURE_NOTE =
  'Consumer-owned: committed in this project and accepted by a human, who pinned its digest. It ' +
  'loads only while the file still matches.';

const PROJECT_BRIEF_NOTE =
  'Consumer-owned: committed in this project. A human read these exact bytes and pinned their ' +
  'digest, and the Brief loads only while the file still matches. What was accepted is the text a ' +
  'worker is given, and nothing about any work it describes.';

/**
 * The four reason codes, each in the product's own words (ADR-0033 D-E). They
 * travel in the payload because a surface that offers the choice must offer it
 * in those words, and because a component that invented them would be a second
 * product model. None is a default: the order is canonical, and a page that
 * pre-selected one would have removed the choice it pretends to offer.
 */
const DECISION_REASON_MEANINGS: Readonly<Record<DecisionReasonCode, string>> = {
  'reviewed-and-accepted': 'I read what this proposes, and I accept it as it stands.',
  'matches-observed-facts': 'What this proposes matches what I can see is true of the project.',
  'outcome-agreed': 'The outcome this names is the outcome I want, and the conditions are right.',
  'scope-confirmed': 'What this covers, and what it does not, is what I mean to authorise.',
};

const AWAITING_NOTE =
  'Derived from the record: how many Cases and Runs name an act that is a person’s. It is a ' +
  'count over the two views below, not a place of its own, and nothing here chooses what to do ' +
  'about any of it.';

/**
 * Rule 14 (ADR-0033 D-K, D-F): why a line is printed rather than offered.
 *
 * A Run is work, not a judgment. Starting one is synchronous, takes minutes, and
 * would mean a request that holds long work; a surface that records a judgment
 * performs none of it. The line stays printed, verbatim and complete, exactly as
 * it was before this surface had a control at all.
 */
/**
 * Rule 15: a replayed step is rendered as replayed, and a carried answer is
 * never rendered as re-verified.
 */
const REPLAYED_STEP_NOTE =
  'This step was not performed here: its answer was replayed from the Run named above, at the ' +
  'position it held there. No model was invoked for it. What checked the answer is this Run’s ' +
  'own Check, against the report this Run produced — a carried answer is never carried ' +
  'verification.';

const RUN_START_PRINTED_ONLY_NOTE =
  'This line is printed, never offered as a control. This surface records a judgment; it does ' +
  'not perform work, and it does not authorise an effect outside this machine. A Run is begun at ' +
  'a terminal.';

// ------------------------------------------------------------- the composer --

export interface StudioSnapshotInputs {
  readonly generatedAt: string;
  readonly continuityVersion: string;
  /**
   * How many accepted **events** the reading this document was composed from
   * replayed (ADR-0043 D-D). The accepted **transitions** that appended them are
   * a different and smaller number, which the session also carries and which no
   * surface renders — a count nothing shows would be a dormant field.
   */
  readonly eventCount: number;
  readonly profile: ProjectProfile;
  /** The digest the acceptance Decision pinned, as the ledger recorded it. */
  readonly profileDigest: string;
  readonly signals: readonly ListedSignal[];
  readonly cases: readonly ListedCase[];
  readonly runs: readonly ListedRun[];
  readonly acceptedBriefs: readonly ListedBrief[];
  /** `inspectSignal` results, in the order of `signals`. */
  readonly inspectedSignals: readonly Json[];
  /** `inspectCase` results, in the order of `cases`. */
  readonly inspectedCases: readonly Json[];
  /** `explainRun` results, in the order of `runs`. */
  readonly explainedRuns: readonly DecodedRunExplanation[];
  /**
   * **What a continuation would carry for each Run, or why there would be
   * nothing to continue** — keyed by Run id, and decided by `resume-plan.ts`
   * (ADR-0050 D-H).
   *
   * It replaces the two inputs increments 26 and `C09` added — a list of
   * declared executor **names**, and a set of Runs holding a restorable
   * candidate — because both were halves of a question this now answers whole.
   * Rule 15 forbids offering a resumption the command would refuse; the page and
   * the command run the same code, so it cannot.
   */
  readonly resumeReadiness: ReadonlyMap<string, ResumeReadiness>;
}

/**
 * The pure half. No ports, no clock, no filesystem: everything it knows, it was
 * handed. The same inputs produce the same document, which is what makes the
 * page reproducible from the record.
 */
export function composeStudioSnapshot(inputs: StudioSnapshotInputs): StudioSnapshot {
  const caseTitles = new Map(inputs.cases.map((entry) => [entry.caseId, entry.title]));
  const inspectedCaseById = new Map(
    inputs.inspectedCases.map((record) => [str(record, 'case_id'), record]),
  );

  // A grant is spent by an observation, so the Run that spent it is the Run
  // whose push the provider confirmed. That is structure, never a parse of the
  // rendered publish text (rule 6).
  const publishConfirmedRunIds = new Set<string>();
  for (const record of inputs.inspectedCases) {
    const grant = obj(record, 'publish_grant');
    const spent = grant ? maybeStr(grant, 'spent_by_run_id') : null;
    if (spent) publishConfirmedRunIds.add(spent);
  }

  const runs = inputs.runs.flatMap((listed, index) => {
    const explanation = inputs.explainedRuns[index];
    // A Run with no explanation beside it is a caller error, not a page state:
    // the two lists are built from one another. It is dropped rather than
    // rendered from an empty object, which is what the untyped composer did.
    if (!explanation) return [];
    return [
      composeRun(
        listed,
        explanation,
        caseTitles,
        publishConfirmedRunIds,
        inputs.resumeReadiness.get(listed.runId) ?? {
          can: false,
          why: 'This page did not resolve whether it can be continued.',
        },
      ),
    ];
  });
  const runsByCase = new Map<string, StudioRun[]>();
  for (const run of runs) {
    const bucket = runsByCase.get(run.case_id);
    if (bucket) bucket.push(run);
    else runsByCase.set(run.case_id, [run]);
  }

  const cases = inputs.cases.map((listed) =>
    composeCase(listed, inspectedCaseById.get(listed.caseId) ?? {}, runsByCase.get(listed.caseId)),
  );

  // One derived fact, from the derivation the views already use (D-L). A
  // surface that can act must not hide what it can act on; making it a
  // destination would be the first step of the catalog's information
  // architecture, and that stays cut with its trigger unchanged.
  const awaitingCount =
    cases.filter((entry) => entry.next_command !== null).length +
    runs.filter((run) => run.next_command !== null).length;

  return {
    snapshot: {
      generated_at: inputs.generatedAt,
      continuity_version: inputs.continuityVersion,
      event_count: inputs.eventCount,
      refresh_command: 'continuity studio',
      snapshot_note: SNAPSHOT_NOTE,
      actor_note: ACTOR_NOTE,
      awaiting_count: awaitingCount,
      awaiting_note: AWAITING_NOTE,
      decision_reasons: DECISION_REASON_CODES.map((code) => ({
        code,
        meaning: DECISION_REASON_MEANINGS[code],
      })),
    },
    project: composeProject(
      inputs.profile,
      inputs.profileDigest,
      inputs.inspectedCases,
      inputs.acceptedBriefs,
    ),
    signals: inputs.signals.map((listed, index) =>
      composeSignal(listed, inputs.inspectedSignals[index] ?? {}),
    ),
    cases,
    runs,
  };
}

function composeProject(
  profile: ProjectProfile,
  profileDigest: string,
  inspectedCases: readonly Json[],
  acceptedBriefs: readonly ListedBrief[],
): StudioProject {
  const commands: StudioCommand[] = Object.entries(profile.commands).map(([name, spec]) => ({
    name,
    argv: [...spec.argv],
    timeout_ms: spec.timeoutMs,
    max_output_bytes: spec.maxOutputBytes,
    env_allowlist: [...spec.envAllowlist],
    role: name === 'test' ? 'test' : 'bound',
  }));

  const facts: StudioFact[] = profile.facts.map((fact) => ({
    fact_id: fact.factId,
    kind: fact.kind,
    value: fact.value,
    source: fact.source,
    confidence: fact.confidence,
    method: fact.method,
  }));

  // Every Procedure a Run of some Case was bound to, with where its authority
  // came from. `inspectCase` already resolves provenance and the acceptance
  // Decision; this only unions them.
  const procedures = new Map<string, StudioProcedure>();
  for (const record of inspectedCases) {
    for (const entry of list(record, 'procedures')) {
      const id = str(entry, 'id');
      const version = str(entry, 'version');
      const provenance = str(entry, 'provenance') === 'project' ? 'project' : 'product';
      procedures.set(`${id}@${version}`, {
        id,
        version,
        digest: str(entry, 'digest'),
        provenance,
        provenance_note: provenance === 'project' ? PROJECT_PROCEDURE_NOTE : PRODUCT_PROCEDURE_NOTE,
        accepted_at: maybeStr(entry, 'accepted_at'),
        acceptance_decision_id: maybeStr(entry, 'acceptance_decision_id'),
      });
    }
  }

  return {
    project_name: profile.projectName,
    mode: profile.mode,
    profile_id: profile.profileId,
    profile_digest: profileDigest,
    accepted_at: profile.acceptedAt,
    accepted_by: profile.acceptedBy,
    decision_id: profile.decisionId,
    facts,
    commands,
    procedures: [...procedures.values()].sort((left, right) =>
      `${left.id}@${left.version}` < `${right.id}@${right.version}` ? -1 : 1,
    ),
    briefs: acceptedBriefs
      .map((brief) => ({
        id: brief.briefId,
        version: brief.version,
        provenance: brief.provenance,
        provenance_note: PROJECT_BRIEF_NOTE,
        digest: brief.digest,
        bytes: brief.bytes,
        accepted_at: brief.acceptedAt,
        acceptance_decision_id: brief.decisionId,
      }))
      .sort((left, right) =>
        `${left.id}@${left.version}` < `${right.id}@${right.version}` ? -1 : 1,
      ),
  };
}

function composeSignal(listed: ListedSignal, inspected: Json): StudioSignal {
  const reference = obj(inspected, 'external_ref');
  const external: StudioExternalRef | null = reference
    ? {
        provider: str(reference, 'provider'),
        item_id: str(reference, 'item_id'),
        container: str(reference, 'container'),
        display_key: str(reference, 'display_key'),
        url: str(reference, 'url'),
        identity_note: EXTERNAL_IDENTITY_NOTE,
        mutability_note: EXTERNAL_MUTABILITY_NOTE,
        authority_note: EXTERNAL_AUTHORITY_NOTE,
      }
    : null;

  return {
    signal_id: listed.signalId,
    type: listed.type,
    source: str(inspected, 'source'),
    subject: str(inspected, 'subject'),
    summary: listed.summary,
    received_at: listed.receivedAt,
    fingerprint: listed.fingerprint,
    external_ref: external,
    authority_note: SIGNAL_AUTHORITY_NOTE,
    deduplication_note: SIGNAL_DEDUPLICATION_NOTE,
  };
}

function composeCase(
  listed: ListedCase,
  inspected: Json,
  runs: readonly StudioRun[] | undefined,
): StudioCase {
  const conditions: StudioCompletionCondition[] = list(inspected, 'completion_conditions').map(
    (condition) => ({
      id: str(condition, 'condition_id'),
      statement: str(condition, 'statement'),
      check_ids: list(condition, 'checks').map((check) => str(check, 'check_id')),
    }),
  );

  const completionRecord = obj(inspected, 'completion');
  const attentionRecord = obj(inspected, 'attention');
  const grantRecord = obj(inspected, 'publish_grant');

  const grant: StudioPublishGrant | null = grantRecord
    ? {
        decision_id: str(grantRecord, 'decision_id'),
        provider: str(grantRecord, 'provider'),
        container: str(grantRecord, 'container'),
        scope_entry: str(grantRecord, 'scope_entry'),
        permits: str(grantRecord, 'permits'),
        standing: maybeStr(grantRecord, 'spent_by_run_id') === null ? 'standing' : 'spent',
        standing_detail: str(grantRecord, 'standing'),
        spent_by_run_id: maybeStr(grantRecord, 'spent_by_run_id'),
      }
    : null;

  // The Decisions this snapshot can show in full are those a Run cited: the
  // run explanation carries the whole Decision, and nothing else here does.
  const decisions = new Map<string, StudioDecision>();
  for (const run of runs ?? []) decisions.set(run.decision.decision_id, run.decision);

  return {
    case_id: listed.caseId,
    title: listed.title,
    intended_outcome: str(inspected, 'intended_outcome'),
    acceptance: listed.acceptance,
    lifecycle: listed.lifecycle,
    created_at: listed.createdAt,
    created_by: str(inspected, 'created_by'),
    signal_ids: strings(inspected, 'signal_ids'),
    run_ids: [...listed.runIds],
    decision_ids: strings(inspected, 'decision_ids'),
    completion_conditions: conditions,
    completion: completionRecord
      ? { at: str(completionRecord, 'at'), verified_by: strings(completionRecord, 'verified_by') }
      : null,
    attention: attentionRecord
      ? {
          run_id: str(attentionRecord, 'run_id'),
          at: str(attentionRecord, 'at'),
          reason_code: str(attentionRecord, 'reason_code'),
          summary: str(attentionRecord, 'summary'),
        }
      : null,
    publish_grant: grant,
    decisions: [...decisions.values()],
    next_command: caseNextCommand(listed, runs ?? []),
  };
}

/**
 * What a person would type next, if the record shows something awaiting them
 * (ADR-0031 D-H). The page proposes; the person authorizes, at a terminal.
 *
 * `complete` is increment 18's finding F5 made checkable: a line is marked
 * complete only when it reproduces **every** input that shaped what it acts on.
 * A Case accepted but never run does not name a Procedure anywhere in the
 * record, so the line that would start one is marked incomplete and says which
 * choice is missing — printing it as if it were runnable is exactly the defect
 * F5 named.
 *
 * `act` is the second half of the same discipline, added in increment 25
 * (ADR-0033 D-E, D-F). It names the one act a surface with controls may perform
 * for this line, and it is `null` everywhere else — so the write surface is
 * derived from the record rather than chosen by a renderer, and a browser can
 * only send an act the record itself already proposed.
 */
/**
 * **The one place an act is decided** (ADR-0043 D-B).
 *
 * The page's printed line and the served endpoint's own authority preflight
 * both read this function, so a surface cannot offer an act the endpoint would
 * refuse and the endpoint cannot refuse one the page offered. Before `C04` the
 * two agreed because two pieces of code tested the same field.
 *
 * A Case awaiting its acceptance is the only state that names one, and adding a
 * second act is a product decision with its own increment (ADR-0033 D-F).
 */
export function caseAct(listed: ListedCase): StudioActKind | null {
  return listed.acceptance === 'proposed' ? 'case-acceptance' : null;
}

function caseNextCommand(listed: ListedCase, runs: readonly StudioRun[]): StudioNextCommand | null {
  const act = caseAct(listed);
  if (act !== null) {
    return {
      what: 'This Case is open and has not been accepted. Nothing may run under it yet.',
      command: `continuity case accept ${listed.caseId} --reason outcome-agreed`,
      complete: true,
      note:
        'Accepting records the human-floor Decision that authorises work on this Case. The reason ' +
        'code is yours to choose from the four the CLI lists, and a publish grant is a separate, ' +
        'deliberate `--may-publish` you add yourself.',
      // The one act (D-F). It is a pure ledger append, it is instantaneous, and
      // its whole substance is a human judgment — which is exactly why the
      // Decision behind it may be recorded from a second surface without the
      // floor moving. A grant is never part of it, on any surface.
      act,
      printed_only_note: null,
    };
  }
  if (listed.lifecycle === 'completed') return null;

  const latest = runs.at(-1);
  if (!latest) {
    return {
      what: 'This Case is accepted and no Run has been started under it.',
      command: `continuity run start --case ${listed.caseId} --procedure <id@version>`,
      complete: false,
      note:
        'Starting a Run names a Procedure, and the record does not name which — no Run of this ' +
        'Case has chosen one yet. Choose it yourself; this line is a template, not a command to ' +
        'copy.',
      act: null,
      printed_only_note: RUN_START_PRINTED_ONLY_NOTE,
    };
  }
  return {
    what:
      latest.verification === 'passed'
        ? 'This Case is accepted, its latest Run verified, and it is still open.'
        : 'This Case is accepted and its latest Run did not verify it.',
    command: `continuity run start --case ${listed.caseId} --procedure ${latest.procedure.id}@${latest.procedure.version}`,
    complete: true,
    note:
      'A fresh attempt, bound to the Procedure the latest Run used. It runs under the Decision ' +
      'already recorded for this Case; nothing here grants anything new.',
    act: null,
    printed_only_note: RUN_START_PRINTED_ONLY_NOTE,
  };
}

function composeRun(
  listed: ListedRun,
  explanation: DecodedRunExplanation,
  caseTitles: ReadonlyMap<string, string>,
  publishConfirmedRunIds: ReadonlySet<string>,
  resumable: ResumeReadiness,
): StudioRun {
  const decision = explanation.decision;
  const revision = explanation.sourceRevision;

  const sourceRevision: StudioSourceRevision | null = revision
    ? {
        head: 'head' in revision ? revision.head : null,
        dirty: 'dirty' in revision ? revision.dirty : null,
        untracked: 'untracked' in revision ? revision.untracked : false,
        note: SOURCE_REVISION_NOTE,
      }
    : null;

  const confirmed = publishConfirmedRunIds.has(listed.runId);
  const steps = explanation.steps.map((step) =>
    composeStep(step, confirmed, explanation.schemaVersion),
  );

  return {
    run_id: listed.runId,
    case_id: listed.caseId,
    signal_id: explanation.signalId,
    case_title: caseTitles.get(listed.caseId) ?? listed.caseId,
    attempt: listed.attempt,
    // A resumed Run is a new Run that names the one it continues (rule 15). No
    // view may render it as the same Run.
    resumes_run_id: explanation.resumesRunId ?? null,
    execution: listed.execution,
    verification: listed.verification,
    started_at: listed.startedAt,
    procedure: { id: explanation.procedure.id, version: explanation.procedure.version },
    source_revision: sourceRevision,
    decision: {
      decision_id: decision.id,
      kind: decision.kind,
      status: decision.status,
      scope: [...decision.scope],
      requested_by: decision.requestedBy,
      requested_at: decision.requestedAt,
      actor: decision.actor ?? '',
      decided_at: decision.decidedAt ?? '',
      summary: decision.summary,
      reason_code: decision.reasonCode,
    },
    capture_policy: explanation.capturePolicy,
    trace_id: explanation.traceId,
    completion_conditions: explanation.completionConditions.map((condition) => ({
      id: condition.id,
      statement: condition.statement,
      check_ids: [...condition.checkIds],
    })),
    steps,
    checks: explanation.checks.map(composeCheck),
    effects: explanation.effects.map(composeEffect),
    failures: explanation.failures.map(composeFailure),
    timeline: explanation.timeline.map(composeTimelineEntry),
    diagnostics: {
      required_truth_record_count: explanation.diagnostics.requiredTruthRecordCount,
      optional_telemetry_record_count: explanation.diagnostics.optionalTelemetryRecordCount,
      redaction_count: explanation.diagnostics.redactionCount,
      truncated_record_count: explanation.diagnostics.truncatedRecordCount,
      verbosity_changes_truth: false,
    },
    next_command: runNextCommand(listed, explanation.procedure, resumable),
  };
}

/**
 * A Run recorded interrupted is the one Run state that names a next act — and
 * from increment 26 there are **two** acts it can name, decided by whether the
 * record holds anything a continuation could carry (rule 15, ADR-0034 D-L).
 *
 * Neither is a control, and the rule that keeps them printed is **not** "the
 * semantics are not real yet" — they are, from this increment. It is ADR-0033's
 * own cut, unchanged and with its own trigger: **a resumed Run is a Run, and a
 * Run is work rather than a Decision.** A future session reading "the semantics
 * are real" must not read it as permission.
 *
 * **What decides it is `resume-plan.ts` and nothing here** (ADR-0050 D-H). Until
 * 2026-07-31 this asked only whether the Run was recorded interrupted, which was
 * wrong in both directions: it offered nothing for a **failed** Run, although
 * since ADR-0048 D-E a publication that pushed and could not open its pull
 * request is exactly the failure a continuation answers; and it offered a
 * continuation for a Run whose Case a later Run had completed, which the command
 * refuses by name.
 */
function runNextCommand(
  listed: ListedRun,
  procedure: DecodedRunExplanation['procedure'],
  resumable: ResumeReadiness,
): StudioNextCommand | null {
  const freshAttempt = `continuity run start --case ${listed.caseId} --procedure ${procedure.id}@${procedure.version}`;
  if (!resumable.can) {
    if (listed.execution !== 'interrupted') return null;
    // Never silence, and never a disabled control: the line is the fresh
    // attempt, and the page says **why this Run cannot be resumed**.
    return {
      what:
        'The process that owned this Run exited. It cannot be continued, so a fresh attempt is ' +
        `the act. ${resumable.why}`,
      command: freshAttempt,
      complete: true,
      note:
        'A new attempt of the same Case, bound to the same Procedure version this Run recorded. ' +
        'The interrupted Run stays in the ledger exactly as it is, and a fresh attempt redoes ' +
        'every step it recorded.',
      act: null,
      printed_only_note: RUN_START_PRINTED_ONLY_NOTE,
    };
  }
  const answers =
    resumable.replays === 0
      ? ''
      : `${resumable.replays} recorded ${resumable.replays === 1 ? 'answer' : 'answers'}`;
  const candidate = resumable.restores
    ? 'the candidate its delegated worker produced, rebuilt from the durable artifact its record ' +
      'names'
    : '';
  const carried = [answers, candidate].filter((part) => part.length > 0).join(', and ');
  return {
    what:
      listed.execution === 'interrupted'
        ? 'The process that owned this Run exited, and its record holds something a continuation ' +
          'can carry.'
        : 'This Run failed with its publication unsettled — the branch is on the provider and the ' +
          'pull request is not. A continuation answers that reason rather than skipping it.',
    command: `continuity run start --resume ${listed.runId}`,
    complete: true,
    note:
      `This starts a NEW Run that names this one. It carries ${carried} and nothing else; every ` +
      'command is re-run and every Check is re-evaluated, so no verification is carried across. ' +
      'The Case and the Procedure version come from this Run’s own record, and it runs under the ' +
      'Case’s latest Decision. A fresh attempt is still available, and redoes everything:\n' +
      `  ${freshAttempt}`,
    act: null,
    printed_only_note: RUN_START_PRINTED_ONLY_NOTE,
  };
}

/**
 * One step, from its typed facts (ADR-0050).
 *
 * `details.kind` selects the rendering, not the free-string `executor` beside
 * it: until 2026-07-31 this compared `executor === 'publish'` and
 * `executor === 'delegation'`, which is behaviour inferred from a name the
 * contract has never constrained.
 */
function composeStep(
  step: DecodedRunExplanation['steps'][number],
  publishConfirmed: boolean,
  version: DecodedRunExplanation['schemaVersion'],
): StudioStep {
  const executionRecord = step.execution;
  const details = step.details;

  const execution: StudioStepExecution | null = executionRecord
    ? {
        model_id: executionRecord.model.id,
        model_label: executionRecord.model.label,
        effort: executionRecord.effort,
        selected_by: executionRecord.selectedBy ?? '',
        catalog_version: executionRecord.catalogVersion ?? null,
        justification: executionRecord.justification,
        objective: executionRecord.composedContext?.objective ?? '',
        rationale: executionRecord.composedContext?.rationale ?? '',
        est_tokens: executionRecord.composedContext?.estTokens ?? 0,
        contains_model_reasoning: false,
      }
    : null;

  return {
    step_id: step.stepId,
    title: step.title,
    executor: step.executor,
    status: step.status,
    action: step.action,
    duration_ms: step.durationMs ?? 0,
    check_id: step.checkId ?? null,
    bounded_output: step.boundedOutput ?? null,
    execution,
    replayed_from: step.replayedFrom
      ? {
          run_id: step.replayedFrom.runId,
          step_index: step.replayedFrom.stepIndex,
          note: REPLAYED_STEP_NOTE,
        }
      : null,
    publish: publishFacts(step, publishConfirmed, version),
    delegation:
      details?.kind === 'delegation'
        ? { observations: [...renderDelegationDetails(details)], isolation_note: ISOLATION_NOTE }
        : null,
    isolation_note: details?.kind === 'delegation' ? ISOLATION_NOTE : null,
  };
}

/**
 * A publish step's three facts, kept as three (rule 6).
 *
 * They are **rendered from the typed facts** the explanation carries, by the one
 * module that holds every sentence this product says about a publication. Until
 * 2026-07-31 they were read back out of the step's own rendering by their
 * labels, so a label nobody had declared decided whether two of the three facts
 * existed at all (ADR-0050).
 *
 * `confirmed` is **not** among them: it is derived from whether this Run spent
 * the Case's grant, which is itself derived from an observation the ledger
 * recorded. So the act's success can never read as the observation's, even when
 * the act row says "reported success".
 *
 * **The fallback survives, with its reason replaced** (ADR-0050 D-G). A publish
 * step from a document written before `0.6.0` carries no typed details, and its
 * recorded rendering is shown **whole** rather than silently emptied — an
 * unreadable record is a fact about the record, not a licence to invent one. It
 * now fires on the document's version rather than on a failed match, so it says
 * something true about *why*. `explainRun` always emits the current version, so
 * this path is proven by the historical fixtures and unreached in production.
 */
function publishFacts(
  step: DecodedRunExplanation['steps'][number],
  confirmed: boolean,
  version: DecodedRunExplanation['schemaVersion'],
): StudioPublishFacts | null {
  const details = step.details;
  if (details !== undefined && details.kind !== 'publish') return null;
  if (details === undefined && step.executor !== 'publish') return null;

  const rows =
    details === undefined
      ? {
          intent: step.boundedOutput ?? '',
          act: '',
          observed: '',
        }
      : renderPublicationRows(details);

  return {
    ...rows,
    confirmed,
    confirmation_note: confirmed ? PUBLISH_CONFIRMED_NOTE : PUBLISH_UNCONFIRMED_NOTE,
    merge_note: PUBLISH_MERGE_NOTE,
    review_note: PUBLISH_REVIEW_NOTE,
    // A fourth **note**, never a fourth row (ADR-0036 D-F). It is the runtime's
    // own sentence, read from the explanation rather than composed here, so
    // this page cannot say something the CLI and the pull request do not.
    base_note: step.publicationNote ?? null,
    // Why the rows are what they are, when the record predates typed facts.
    predates_typed_facts: details === undefined ? PUBLISH_PREDATES_TYPED_FACTS(version) : null,
  };
}

function composeCheck(check: DecodedRunExplanation['checks'][number]): StudioCheck {
  return {
    result_id: check.resultId,
    check_id: check.checkId,
    version: check.version,
    name: check.name,
    status: check.status,
    completion_condition_ids: [...check.completionConditionIds],
    proof: check.proof.map((proof) => ({
      id: proof.id,
      digest: proof.digest,
      availability: proof.availability,
      sanitized: proof.sanitized,
      truncated: proof.truncated,
    })),
    duration_ms: check.durationMs,
    reason_code: check.reasonCode,
  };
}

function composeEffect(effect: DecodedRunExplanation['effects'][number]): StudioEffect {
  return {
    effect_id: effect.effectId,
    type: effect.type,
    summary: effect.summary,
    reversible: effect.reversible,
  };
}

function composeFailure(failure: DecodedRunExplanation['failures'][number]): StudioFailure {
  return {
    code: failure.code,
    category: failure.category,
    message: failure.message,
    retryable: failure.retryable,
    step_id: failure.stepId,
  };
}

function composeTimelineEntry(
  entry: DecodedRunExplanation['timeline'][number],
): StudioTimelineEntry {
  return {
    event_id: entry.eventId,
    at: entry.at,
    kind: entry.kind,
    title: entry.title,
    detail: entry.detail,
    step_id: entry.stepId ?? null,
    reason_code: entry.reasonCode ?? null,
  };
}

// --------------------------------------------------------------- the query --

export interface StudioSnapshotOptions {
  readonly capturePolicy: CapturePolicy;
  /** Replaced with `<project>` by the run explanation, so no absolute path reaches the page. */
  readonly projectRoot: string;
  readonly continuityVersion: string;
}

/**
 * Build the snapshot from the existing queries, over **one** session. It reads
 * and does nothing else: no lock is taken, nothing is swept, and nothing is
 * appended, which is why it succeeds while a Run executes (ADR-0030's C3 is
 * what makes that true).
 *
 * Until 2026-07-30 it opened every query's own pair of replays: on this
 * repository's record that was 194 replays of a 790-event ledger for one page,
 * and no two of them were guaranteed to describe the same moment. It is now one
 * (ADR-0042). Making the resulting document **coherent** — and settling
 * `event_count` against the transition count the session now carries — is
 * `C04`'s work; this session gives it one reading to be coherent about.
 */
export async function buildStudioSnapshot(
  session: ReadSession,
  options: StudioSnapshotOptions,
): Promise<StudioSnapshot> {
  const ports = session.ports;
  const profile = session.profile;

  const signals = await listSignals(session);
  const cases = await listCases(session);
  const runs = await listRuns(session);
  const acceptedBriefs = await listAcceptedBriefs(session);

  const inspectedSignals: Json[] = [];
  for (const signal of signals) {
    inspectedSignals.push(await inspectSignal(session, signal.signalId));
  }
  const inspectedCases: Json[] = [];
  for (const entry of cases) {
    inspectedCases.push(await inspectCase(session, entry.caseId));
  }
  const explainedRuns: DecodedRunExplanation[] = [];
  for (const run of runs) {
    explainedRuns.push(
      await explainRun(session, run.runId, {
        capturePolicy: options.capturePolicy,
        projectRoot: options.projectRoot,
      }),
    );
  }

  // Each Run's Procedure as it loads now. A definition that no longer loads is
  // `null` rather than an error: this is a read-only page, and a drifted or
  // absent definition is a fact about the project it must be able to show rather
  // than a reason to refuse to render (ADR-0034 D-L).
  const definitions = new Map<string, ProcedureDefinition | null>();
  for (const run of runs) {
    if (definitions.has(run.procedure)) continue;
    const [id, version] = run.procedure.split('@');
    try {
      const resolved = await ports.definitions.loadProcedure(id ?? '', version ?? '');
      definitions.set(run.procedure, resolved.definition);
    } catch {
      definitions.set(run.procedure, null);
    }
  }

  // One answer per Run, **from the module the command decides from**, so a
  // printed line and a refusal cannot disagree (ADR-0050 D-H).
  const readiness = new Map<string, ResumeReadiness>();
  for (const run of runs) {
    const recorded = session.state.runs.get(run.runId);
    if (!recorded) continue;
    readiness.set(
      run.runId,
      resumeReadiness({
        run: recorded,
        owner: session.state.cases.get(recorded.record.caseId),
        procedure: definitions.get(run.procedure) ?? null,
      }),
    );
  }

  return composeStudioSnapshot({
    generatedAt: ports.clock.now(),
    continuityVersion: options.continuityVersion,
    // Both from the session rather than re-derived from the projection
    // (ADR-0043 D-E): the session states what it read, and it refused before a
    // body ran if there was no accepted Profile — so the optional chain that
    // stood here guarded a state this line cannot be reached in.
    eventCount: session.ledger.eventCount,
    profile,
    profileDigest: session.profileIdentity.digest,
    signals,
    cases,
    runs,
    acceptedBriefs,
    inspectedSignals,
    inspectedCases,
    explainedRuns,
    resumeReadiness: readiness,
  });
}

// ------------------------------------------------ the two composed entries --

/**
 * **One document, from one reading, for every mode** (ADR-0043 D-A).
 *
 * File mode and served mode ask the same question of the same application
 * layer, and until this existed they each opened their own session and composed
 * their own option object — two constructions that happened to agree. This is
 * the one construction; a mode differs from a mode in the {@link StudioSurface}
 * it renders the document with, which is transport rather than domain data, and
 * a test compares the two documents field for field.
 */
export async function readStudioSnapshot(
  ports: QueryPorts,
  options: StudioSnapshotOptions,
): Promise<StudioSnapshot> {
  return withReadSession(ports, (session) => buildStudioSnapshot(session, options));
}

/**
 * What the record proposes for **one** Case: the served endpoint's own
 * authority preflight, and the three answers it distinguishes.
 *
 * It is deliberately not a `StudioNextCommand`: the endpoint needs the act and
 * the absence of the Case, and giving it the rendered line would invite it to
 * read a sentence for a verdict.
 */
export type StudioCaseAct =
  | { readonly outcome: 'unknown-case' }
  | { readonly outcome: 'no-act' }
  | { readonly outcome: 'proposes'; readonly act: StudioActKind };

/**
 * Ask the record whether it proposes an act for **one** Case (ADR-0043 D-B).
 *
 * One reading, one list, and {@link caseAct} — the same function the page's own
 * printed line is derived by, so a surface cannot offer an act this would
 * refuse. Until 2026-07-30 the served endpoint answered this by building the
 * whole document — every Signal inspected, every Case inspected, every Run
 * explained, every Procedure definition loaded — and then performing one
 * `find`; the option object it needed for that went with it.
 *
 * **It is a reading, and a reading is never authority.** What it decides is
 * whether to refuse before the writer lock is taken, which is where refusal
 * precedence puts a lockless judgment (`invariant-matrix.md` §3). The act
 * itself re-derives the same fact under the lock, and ADR-0043 D-C says why.
 */
export async function readStudioCaseAct(ports: QueryPorts, caseId: string): Promise<StudioCaseAct> {
  return withReadSession(ports, async (session): Promise<StudioCaseAct> => {
    const listed = (await listCases(session)).find((entry) => entry.caseId === caseId);
    if (!listed) return { outcome: 'unknown-case' };
    const act = caseAct(listed);
    return act === null ? { outcome: 'no-act' } : { outcome: 'proposes', act };
  });
}
