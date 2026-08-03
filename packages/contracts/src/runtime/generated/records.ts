// GENERATED FILE — do not edit by hand.
// Source of truth: packages/contracts/schemas/*.schema.json
// Regenerate with `pnpm contracts:generate`; `pnpm contracts:check` fails on drift.
/* eslint-disable @typescript-eslint/no-empty-object-type */

/**
 * One accepted domain event. The ledger persists one transition per line — the complete list of envelopes one append accepted — and `seq` is assigned by the ledger and is monotonic across transitions (ADR-0024 D-B). The vocabulary is scoped by version: an event validates against the shape its own epoch wrote, so historical events stay valid forever without the current vocabulary having to admit retired names. The rule that decides whether a shape is frozen or widened (ADR-0025): a change that retires or alters an existing field freezes the old shape as its own `-through-<version>` schema; a purely additive change widens the current shape's version range instead, because nothing becomes unreadable and nothing retired becomes writable. 0.5.0 is additive throughout — `brief.accepted`, the `delegation` executor, and the fields a delegated run records. 0.6.0 is additive too, and is one field: the optional `external_ref` a polled Signal carries (ADR-0028 D-D). By the rule above it moves the version because `envelope_signal_captured` is version-ranged and reaches it; because nothing is retired or altered, no shape freezes and every writable range simply widens. 0.7.0 is additive again and is the minimal external effect (ADR-0029 D-F): a `publish` executor value, the optional `publication_result` carrying an effect's three facts, and one further `effects[].type` value, all reachable from `envelope_run_step_completed`, whose `schema_version` is version-ranged. The same rule fires, the same way: nothing is retired or altered, so no shape freezes and every writable range widens once more. 0.8.0 is additive again and is durable Run resumption (ADR-0034 D-O): the optional `resumes_run_id` a Run record may carry, reachable from `envelope_run_started`, and the optional `replayed_from` a replayed step carries, reachable from `envelope_run_step_completed` — both of those branches are version-ranged, so the rule says the version moves, and it moved. Purely additive once more: no shape freezes, every 0.4.0–0.7.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. 0.9.0 is additive again and is one optional object (ADR-0036 D-D): `publication_result.observed.base_branch`, what the provider reported at the base branch at the moment of publishing and what this repository could say about the relationship between that revision and the one the candidate was built on. It is reachable from `envelope_run_step_completed`, whose `schema_version` is version-ranged, so the rule fires exactly as it did at 0.7.0 and for the same branch. Purely additive once more: no shape freezes, every 0.4.0–0.8.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. 0.10.0 is additive again and is one optional object (ADR-0039 D-F and D-G, implemented by ADR-0046): `delegation_result.candidate`, the identity of the candidate a delegation produced and of the durable artifact it survives in. It is reachable from `envelope_run_step_completed`, whose `schema_version` is version-ranged, so the rule fires exactly as it did at 0.7.0, 0.8.0 and 0.9.0 and for the same branch. Purely additive once more: no shape freezes, every 0.4.0–0.9.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. 0.11.0 is additive again and is publication reconciliation (ADR-0047 D-D and D-J): the optional `publication_result.observed.already_held`, what the provider already held for this candidate identity before the act began, and one relaxation — `act.push` now requires only `attempted`, because an act that finds its branch already there pushes nothing and therefore has no host, refspec, claim or duration to report. Both are reachable from `envelope_run_step_completed`, whose `schema_version` is version-ranged, so the rule fires exactly as it did at 0.7.0, 0.8.0, 0.9.0 and 0.10.0 and for the same branch. Purely additive once more — a relaxed `required` list admits new records without invalidating one old one: no shape freezes, every 0.4.0–0.10.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. 0.12.0 is additive again and is the worker declaration entering the record (ADR-0058 D-A, D-F): the optional `delegation_result.worker_model`, the tier and effort a human reviewed for the binding together with the concrete model id the runner put in the worker's environment, and the Project Profile's own move to 0.2.0, which the acceptance event embeds. **Two** version-ranged branches reach the change this time rather than one — `envelope_run_step_completed` and `envelope_profile_accepted` — so the rule fires exactly as it did at 0.7.0 through 0.11.0, for two branches at once. Purely additive once more: no shape freezes, every 0.4.0–0.11.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. What the new object records is what was **asked for**: the runner supplied a value to a process it does not call the model for, and nothing in this record, or anywhere else, says the worker ran on it. 0.13.0 is additive again and is one optional object (ADR-0060 D-B, D-I): `intended_procedure` on the Case record — the Procedure a Case's author means its first Run to use, named by id and version and never pinned by digest. It is reachable from `envelope_case_opened`, whose `schema_version` is version-ranged, so the rule fires exactly as it did at 0.7.0 through 0.12.0, for one branch this time. Purely additive once more: no shape freezes, `case-through-0-3` is untouched, every 0.4.0–0.12.0 event stays valid and stays exactly what it was, no ledger is converted, and the one existing seam stays one. What the new object records is an **intention** rather than a binding: no Run is bound by it, and every Run that has happened keeps naming its own Procedure.
 */
export type EventEnvelope = {
  schema_version:
    | '0.1.0'
    | '0.2.0'
    | '0.3.0'
    | '0.4.0'
    | '0.5.0'
    | '0.6.0'
    | '0.7.0'
    | '0.8.0'
    | '0.9.0'
    | '0.10.0'
    | '0.11.0'
    | '0.12.0'
    | '0.13.0';
  seq: number;
  event_id: string;
  at: string;
  type:
    | 'decision.recorded'
    | 'profile.accepted'
    | 'procedure.accepted'
    | 'brief.accepted'
    | 'signal.accepted'
    | 'signal.captured'
    | 'signal.deduplicated'
    | 'case.opened'
    | 'case.accepted'
    | 'run.started'
    | 'run.step.completed'
    | 'check.evaluated'
    | 'run.completed'
    | 'run.failed'
    | 'run.interrupted'
    | 'case.completed'
    | 'case.blocked';
  actor: string;
  correlation_id: string;
  causation_id: string;
  trace_id: string;
  data: {};
} & (
  | EnvelopeDecisionRecorded
  | EnvelopeProfileAcceptedThrough_0_3
  | EnvelopeProfileAccepted
  | EnvelopeProcedureAccepted
  | EnvelopeBriefAccepted
  | EnvelopeSignalAcceptedThrough_0_3
  | EnvelopeSignalCaptured
  | EnvelopeSignalDeduplicated
  | EnvelopeCaseOpenedThrough_0_3
  | EnvelopeCaseOpened
  | EnvelopeCaseAccepted
  | EnvelopeRunStartedThrough_0_3
  | EnvelopeRunStarted
  | EnvelopeRunStepCompletedThrough_0_3
  | EnvelopeRunStepCompleted
  | EnvelopeCheckEvaluated
  | EnvelopeRunCompletedThrough_0_3
  | EnvelopeRunCompleted
  | EnvelopeRunFailed
  | EnvelopeRunInterrupted
  | EnvelopeCaseCompleted
  | EnvelopeCaseBlockedThrough_0_3
);
/**
 * The state of the tree this Run targeted (ADR-0024 D-D). Optional on the record only because the in-memory Run spans both epochs and the first epoch recorded none; the envelope requires it on every Run started at 0.4.0, so a new Run can never omit it silently.
 */
export type SourceRevision =
  | {
      /**
       * A git object id, in either hash the repository was created with: 40 hex characters under the default sha1 object format, 64 under --object-format=sha256. Gating on 40 alone reported a plainly existing sha256 repository as untracked (ADR-0026 D-C, F1).
       */
      head: string;
      /**
       * Whether the working tree differed from HEAD when the Run started.
       */
      dirty: boolean;
    }
  | {
      /**
       * The workspace is not a git repository. Stated explicitly, never a silent absence.
       */
      untracked: true;
    };
/**
 * What the Run ran against, when the record names it (ADR-0024 D-D). Absent on Runs the first epoch recorded, which named none. It states what was true then; no surface compares it with a tree as it is now.
 */
export type SourceRevision1 =
  | {
      /**
       * A git object id, in either hash the repository was created with: 40 hex characters under the default sha1 object format, 64 under --object-format=sha256 (ADR-0026 D-C, F1).
       */
      head: string;
      /**
       * Whether the working tree differed from HEAD when the Run started.
       */
      dirty: boolean;
    }
  | {
      /**
       * The workspace is not a git repository. Stated explicitly, never a silent absence.
       */
      untracked: true;
    };
/**
 * This step's own facts, discriminated on `kind` (ADR-0050). Added at 0.6.0 and OPTIONAL: absent means the document was written before typed details existed, which is a fact about the document and never a gap to fill by parsing its prose.
 *
 * `kind` is the discriminant, and `executor` beside it is not: `executor` is a free string this contract has never constrained, and a surface that switched on it was inferring behaviour from a name. The five variants are the five kinds the compiled plan has (ADR-0045); the frozen `agent` alias reads as `inference` here for the same reason the projection upcasts it — the read model speaks one spelling.
 *
 * Everything here is derived from the record and is bounded by construction: no field carries a payload, an unbounded list, a raw prompt, a credential, or a byte a worker or a model wrote. The bounded EXTERNAL bytes a step produced stay where they have always been, in `bounded_output`, which is an evidence payload and nothing else.
 */
export type RunExplanationStepDetails =
  | RunExplanationCommandDetails
  | RunExplanationDelegationDetails
  | RunExplanationInferenceDetails
  | RunExplanationCheckDetails
  | RunExplanationPublishDetails;

export interface ContinuityRecordBundle {
  EventEnvelope: EventEnvelope;
  Case: Case;
  CaseProposal: CaseProposal;
  Run: Run;
  Decision: Decision;
  SignalRecord: SignalRecord;
  ProjectProfile: ProjectProfile1;
  ProfileProposal: ProjectProfileProposal;
  ProfileDiff: ProfileDiff;
  ProjectFact: ProjectFact;
  CommandSpec: CommandSpec;
  CheckResult: CheckResult;
  CheckDefinition: CheckDefinition;
  EvidenceReference: EvidenceReference;
  ProcedureDefinition: ProcedureDefinition;
  AgentAnswer: AgentAnswer;
  ComposedContext: ComposedContext;
  StepExecution: StepExecution;
  ModelCatalog: ModelCatalog;
  RecordedAnswers: RecordedAnswers;
  RunExplanation: RunExplanation;
  RunExplanationThrough02: RunExplanationThrough02;
  SignalInspection: SignalInspection;
  CaseInspection: CaseInspection;
}
export interface EnvelopeDecisionRecorded {
  type: 'decision.recorded';
  data: DecisionRecordedData;
}
export interface DecisionRecordedData {
  decision: Decision;
}
/**
 * A durable statement of human authority. Only approved Decisions are recorded in this version; rejection is deferred.
 */
export interface Decision {
  decision_id: string;
  kind: 'profile-change' | 'case-acceptance' | 'procedure-acceptance' | 'brief-acceptance';
  status: 'approved';
  target: {
    type: 'project-profile' | 'case' | 'procedure-definition' | 'brief';
    id: string;
  };
  basis: {
    id: 'human-review';
    version: string;
  };
  /**
   * @minItems 1
   */
  scope: [string, ...string[]];
  requested_by: string;
  requested_at: string;
  actor: string;
  decided_at: string;
  summary: string;
  reason_code:
    | 'reviewed-and-accepted'
    | 'matches-observed-facts'
    | 'outcome-agreed'
    | 'scope-confirmed'
    | 'check-passed'
    | 'test-failed'
    | 'test-skipped'
    | 'test-missing'
    | 'report-unparseable'
    | 'output-truncated'
    | 'checks-passed'
    | 'check-failed'
    | 'command-failed'
    | 'step-timeout'
    | 'process-exit-detected'
    | 'mode-forbids-mutation'
    | 'duplicate-fingerprint'
    | 'citations-empty'
    | 'citation-ungrounded'
    | 'agent-unavailable'
    | 'agent-answer-invalid'
    | 'model-mismatch'
    | 'workspace-boundary-crossed'
    | 'change-missing'
    | 'change-out-of-scope'
    | 'candidate-artifact-not-stored'
    | 'candidate-artifact-missing'
    | 'candidate-artifact-altered'
    | 'candidate-artifact-unverifiable'
    | 'candidate-base-revision-missing'
    | 'publication-unsettled'
    | 'other';
}
export interface EnvelopeProfileAcceptedThrough_0_3 {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0';
  type: 'profile.accepted';
  data: ProfileAcceptedDataThrough03;
}
/**
 * The acceptance as the first epoch recorded it: the accepted Profile’s digest and never the Profile, so what was accepted was detectable but not reconstructible. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.
 */
export interface ProfileAcceptedDataThrough03 {
  profile_id: string;
  project_name: string;
  decision_id: string;
  mode: 'observe' | 'guide' | 'execute';
  profile_digest: string;
  accepted_at: string;
  /**
   * The profile this acceptance replaces — present on every rescan acceptance and absent on a first acceptance, so neither can masquerade as the other. The engine requires it to name the currently accepted profile.
   */
  supersedes_profile_id?: string;
}
export interface EnvelopeProfileAccepted {
  schema_version:
    | '0.4.0'
    | '0.5.0'
    | '0.6.0'
    | '0.7.0'
    | '0.8.0'
    | '0.9.0'
    | '0.10.0'
    | '0.11.0'
    | '0.12.0'
    | '0.13.0';
  type: 'profile.accepted';
  data: ProfileAcceptedData;
}
/**
 * A reviewed Project Profile was accepted. From envelope 0.4.0 the event carries the accepted Profile itself alongside its digest (ADR-0024 D-F), so the acceptance is self-contained in product truth: what was accepted is *in* the record, not merely detectable against it. That is what lets an interrupted acceptance be finished from the record that authorized it.
 */
export interface ProfileAcceptedData {
  profile_id: string;
  project_name: string;
  decision_id: string;
  mode: 'observe' | 'guide' | 'execute';
  profile_digest: string;
  profile: ProjectProfile;
  accepted_at: string;
  /**
   * The profile this acceptance replaces — present on every rescan acceptance and absent on a first acceptance, so neither can masquerade as the other. The engine requires it to name the currently accepted profile.
   */
  supersedes_profile_id?: string;
}
/**
 * The accepted Profile, whose canonical JSON hashes to `profile_digest` beside it — asserted at append. A Profile is small, and recording it is what makes the accepted artifact reconstructible rather than merely detectable.
 */
export interface ProjectProfile {
  /**
   * What this schema ACCEPTS; `CURRENT_PROJECT_PROFILE_VERSION` states what this runtime WRITES — the same separation `event-envelope.schema.json` has always had. 0.2.0 is purely additive and is one optional object on a bound command: the model tier and effort a human reviewed for a binding used as a delegated worker (ADR-0058 D-A). It is an enum rather than a `const` because a Profile is DECODED BACK: every `profile.accepted` event carries the Profile it accepted (ADR-0024 D-F), so a shape that stopped accepting 0.1.0 would take the ledger with it. Nothing froze, no Profile was converted, and an accepted 0.1.0 file still loads at the digest its acceptance pinned.
   */
  schema_version: '0.1.0' | '0.2.0';
  profile_id: string;
  project_name: string;
  mode: 'observe' | 'guide' | 'execute';
  /**
   * @minItems 1
   */
  facts: [ProjectFact, ...ProjectFact[]];
  /**
   * The reviewed bound commands, keyed by the script name verbatim. `test` is the one role-named key and remains the TAP-checked binding; every other entry is a human-selected binding to a script the project already declares — the scanner still proposes exactly one bound command and never invents a second.
   */
  commands: {
    test: CommandSpec;
    [k: string]: CommandSpec;
  };
  accepted_at: string;
  accepted_by: string;
  decision_id: string;
}
/**
 * A sourced, confidence-rated onboarding observation. Facts are proposed, never applied.
 */
export interface ProjectFact {
  fact_id: string;
  kind:
    | 'project-name'
    | 'package-manager'
    | 'test-command'
    | 'module-system'
    | 'language'
    | 'node-version'
    | 'version-control'
    | 'bound-command';
  value: string;
  /**
   * Where the value was observed, as a project-relative locator.
   */
  source: string;
  confidence: number;
  /**
   * Only deterministic discovery exists in this version. Semantic suggestions are deferred and would carry their own labelled method.
   */
  method: 'deterministic';
}
/**
 * A declared consumer command, executed as an argv array and never as a shell string.
 */
export interface CommandSpec {
  /**
   * @minItems 1
   */
  argv: [string, ...string[]];
  timeout_ms: number;
  max_output_bytes: number;
  env_allowlist: string[];
  /**
   * The model tier and effort a human reviewed for this binding when it is used as a delegated worker, and the reason they wrote for choosing it (ADR-0058 D-A). OPTIONAL, and absence is the ordinary case: a binding that declares none has nothing supplied to it, and its environment is exactly what it always was.
   *
   * It is a BINDING and not a fact. A fact says what the project's declaration held when a person read it, and no Run consults one; this is resolved against the accepted Profile at the moment a Run starts, so accepting it changes what every accepted Procedure naming this binding will execute at the next Run, and no Procedure is re-accepted (wording rule 18, which needed nothing new to say it).
   *
   * WHAT IT IS NOT. It is not enforcement: Continuity spawns the consumer's declared command and is never the caller of the model, and enforcing a per-step model and billing to the answering agent's own subscription are mutually exclusive (ADR-0012). It is not a report: nothing the worker prints is ever read back, so unlike an externally answered inference step there is not even a self-reported model id to label. THE RECORD SAYS WHAT WAS ASKED FOR, AND NOTHING AT ALL SAYS WHAT RAN.
   *
   * How it reaches the worker: through two named environment variables and nothing else. Continuity composes no argv, learns no vendor's flag spelling, and never branches on a catalog id — the mapping from a supplied value to a command line is the consumer's own script, forever, which is what keeps the product from becoming dependent on one vendor's CLI.
   *
   * The role-named `test` binding may never carry one, for ADR-0025 refusal 2's reason: it is the TAP-checked binding, reviewed for running a suite. Neither may a binding any accepted Procedure names as a `command_ref`.
   */
  worker_model?: {
    selection: ModelSelection;
    /**
     * One line: why this is the cheapest tier adequate to the work (ADR-0007). It is REQUIRED whenever a selection is present, because a selection with no named reason is exactly what that rule refuses. Unlike an agent step's justification, which the product authors and versions with a Procedure, this one is written by the person who binds the command and is reviewed with it. It stays in the Profile and never enters a Run record: it is a reason for a binding rather than an observation of a Run, and a second copy could disagree with the accepted one.
     */
    justification: string;
  };
}
/**
 * The catalog tier and the effort, in the shape an agent step's selection already uses — reused unchanged, so the two cannot drift into two shapes. The `catalog_id` names a TIER and not a generation (ADR-0017 D1); the entry it resolves to is read for exactly two things, its identity and its `answered_via.wire_model_id`, and never for its channel: a channel says how an inference step is answered, and a delegated worker answers none. An entry that declares no `wire_model_id` resolves to no concrete model and is refused by name.
 */
export interface ModelSelection {
  catalog_id: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
}
export interface EnvelopeProcedureAccepted {
  type: 'procedure.accepted';
  data: ProcedureAcceptedData;
}
/**
 * A consumer-owned Procedure definition reviewed and accepted by a human. The digest pins the exact bytes that were reviewed: the definition loads afterwards only while the file still hashes to it. Continuity never writes the definition file — acceptance writes this record and nothing else.
 */
export interface ProcedureAcceptedData {
  procedure_id: string;
  version: string;
  /**
   * Only `project` is accepted through this path: product definitions ship with the build and are not accepted by a consumer.
   */
  provenance: 'project';
  procedure_digest: string;
  decision_id: string;
  accepted_at: string;
}
export interface EnvelopeBriefAccepted {
  type: 'brief.accepted';
  data: BriefAcceptedData;
}
/**
 * A consumer-owned Brief — the Markdown a delegated worker is given — reviewed and accepted by a human. The digest pins the exact bytes that were reviewed: the Brief loads afterwards only while the file still hashes to it, and an edit refuses by name. Continuity never writes a Brief; acceptance writes this record and nothing else. The Brief is the only free text that reaches a worker, and it is system-input: nothing a worker prints ever becomes an instruction, a parameter, or a change to what Continuity does next.
 */
export interface BriefAcceptedData {
  brief_id: string;
  version: string;
  /**
   * Only `project` exists: a Brief is always the consumer's, committed in the consumer's own tree. The product ships none.
   */
  provenance: 'project';
  brief_digest: string;
  /**
   * The size of the reviewed bytes. The Brief's text is deliberately not carried here: unlike the Profile (ADR-0024 D-F), which is small and whose reconstruction the acceptance-completion rule needs, a Brief is free text a consumer commits in git and can carry kilobytes per acceptance. The digest is what binds it.
   */
  bytes: number;
  decision_id: string;
  accepted_at: string;
}
export interface EnvelopeSignalAcceptedThrough_0_3 {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0';
  type: 'signal.accepted';
  data: SignalAcceptedData;
}
/**
 * A Signal was captured, under the name the first epoch used. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0. New captures are recorded as `signal.captured`.
 */
export interface SignalAcceptedData {
  signal: SignalRecord;
}
/**
 * An accepted Signal. It carries bounded facts and a digest of its envelope; it never carries mutation authority. Since 0.6.0 it may also carry the immutable external reference a poll observed (ADR-0028 D-D) — optional, because a Signal a human typed has no origin outside this machine, and because every Signal written before polling existed is exactly this shape without it.
 */
export interface SignalRecord {
  signal_id: string;
  /**
   * The id carried by the submitted envelope, kept as provenance.
   */
  envelope_id: string;
  envelope_digest: string;
  type: string;
  source: string;
  subject: string;
  summary: string;
  fingerprint: string;
  mutation_authority: false;
  received_at: string;
  correlation_id: string;
  causation_id: string;
  trace_id: string;
  evidence_refs: string[];
  external_ref?: ExternalRef;
}
/**
 * Where an observed Signal came from, in a provider's own terms (ADR-0028 D-D). It is an origin and nothing else: it confers no authority, names no Case, and is never accepted scope. Two of its fields are immutable and two are not, and the difference is the whole point — `item_id` is the provider's own immutable object identity and is what a fingerprint is built from, while `container` and `display_key` are mutable display values a rename or a renumber may change. Every field is required and the object is closed, so what the catalog defers (a connection identity, a tenant, a role vocabulary, a provider revision token) has nowhere to land.
 */
export interface ExternalRef {
  /**
   * One value. A second provider is an explicit later decision, never an accident.
   */
  provider: 'github';
  /**
   * The repository the human named, as `<owner>/<repo>`. Display, and mutable: a rename changes it and changes nothing else.
   */
  container: string;
  /**
   * The provider's immutable node id. This is the identity: the fingerprint is built from it alone, so an edit, a rename, or a renumber is still the same ask.
   */
  item_id: string;
  /**
   * The issue number as a string. Mutable and labelled as such on every surface that shows it.
   */
  display_key: string;
  /**
   * Display and navigation only. Nothing resolves it, and nothing reads it back.
   */
  url: string;
  /**
   * A digest over the material fields the provider reported (title and body), canonically joined. It makes a content change detectable without the content ever being stored: the body never leaves the adapter, and the tracker owns the current text.
   */
  observed_content_digest: string;
}
export interface EnvelopeSignalCaptured {
  schema_version:
    | '0.4.0'
    | '0.5.0'
    | '0.6.0'
    | '0.7.0'
    | '0.8.0'
    | '0.9.0'
    | '0.10.0'
    | '0.11.0'
    | '0.12.0'
    | '0.13.0';
  type: 'signal.captured';
  data: SignalCapturedData;
}
/**
 * A Signal was captured. Capture is what actually happens: observation, never permission (invariant 2). It replaces `signal.accepted`, whose name contradicted the vocabulary it belonged to — nothing about a Signal is accepted (ADR-0024 D-E). The payload is unchanged.
 */
export interface SignalCapturedData {
  signal: SignalRecord;
}
export interface EnvelopeSignalDeduplicated {
  type: 'signal.deduplicated';
  data: SignalDeduplicatedData;
}
export interface SignalDeduplicatedData {
  fingerprint: string;
  duplicate_of_signal_id: string;
  envelope_id: string;
  envelope_digest: string;
  received_at: string;
}
export interface EnvelopeCaseOpenedThrough_0_3 {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0';
  type: 'case.opened';
  data: CaseOpenedDataThrough03;
}
/**
 * Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.
 */
export interface CaseOpenedDataThrough03 {
  case: CaseThrough03;
}
/**
 * The Case as the first epoch recorded it: one fused `stage` enum. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.
 */
export interface CaseThrough03 {
  case_id: string;
  title: string;
  intended_outcome: string;
  stage: 'proposed' | 'ready' | 'running' | 'complete' | 'blocked';
  /**
   * @minItems 1
   */
  signal_ids: [string, ...string[]];
  /**
   * @minItems 1
   */
  completion_conditions: [
    {
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    },
    ...{
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    }[],
  ];
  created_at: string;
  created_by: string;
  acceptance_decision_id?: string;
}
export interface EnvelopeCaseOpened {
  schema_version:
    | '0.4.0'
    | '0.5.0'
    | '0.6.0'
    | '0.7.0'
    | '0.8.0'
    | '0.9.0'
    | '0.10.0'
    | '0.11.0'
    | '0.12.0'
    | '0.13.0';
  type: 'case.opened';
  data: CaseOpenedData;
}
export interface CaseOpenedData {
  case: Case;
}
/**
 * The primary unit of reviewable work. Every completion condition names the Checks that verify it: an unverifiable completion condition is a validation error. The Case carries two facts, acceptance and lifecycle, and never a fused status word (ADR-0024 D-C).
 */
export interface Case {
  case_id: string;
  title: string;
  intended_outcome: string;
  /**
   * Whether a human has accepted this Case. One of the two facts the fused stage mixed (ADR-0024 D-C). `rejected` and `cancelled` are deliberately absent: no shipped transition can produce either, and a value no event can set is dead vocabulary.
   */
  acceptance: 'proposed' | 'accepted';
  /**
   * Whether the Case is still open or has completed. A Run whose verification failed leaves the Case `open` by construction — invariant 5 made structural. Attention is derived in projection from the latest Run, never persisted as a stage.
   */
  lifecycle: 'open' | 'completed';
  /**
   * @minItems 1
   */
  signal_ids: [string, ...string[]];
  /**
   * @minItems 1
   */
  completion_conditions: [
    {
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    },
    ...{
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    }[],
  ];
  created_at: string;
  created_by: string;
  acceptance_decision_id?: string;
  /**
   * The Procedure this Case's author meant its first Run to use, copied verbatim from the committed proposal at case.opened (ADR-0060 D-B). Optional, and absent on every Case opened before increment 37 and on every Case opened from the single-condition flag form. It is an intention, in the same register as `intended_outcome`, and never a binding: the Case has no Procedure, and once any Run of this Case has bound one, that Run is what names the Procedure a next attempt uses (D-C). Not digest-pinned, deliberately — the pin lives on the Decision that accepted the Procedure, and a second pin would be a second authority.
   */
  intended_procedure?: {
    procedure_id: string;
    version: string;
  };
}
export interface EnvelopeCaseAccepted {
  type: 'case.accepted';
  data: CaseAcceptedData;
}
export interface CaseAcceptedData {
  case_id: string;
  decision_id: string;
  accepted_at: string;
}
export interface EnvelopeRunStartedThrough_0_3 {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0';
  type: 'run.started';
  data: RunStartedDataThrough03;
}
/**
 * Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.
 */
export interface RunStartedDataThrough03 {
  run: RunThrough03;
}
/**
 * The Run as the first epoch recorded it: one fused `status` enum, and no record of the tree it ran against. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.
 */
export interface RunThrough03 {
  run_id: string;
  case_id: string;
  attempt: number;
  procedure_id: string;
  procedure_version: string;
  procedure_digest: string;
  /**
   * @minItems 1
   */
  resolved_checks: [
    {
      check_id: string;
      version: string;
      digest: string;
    },
    ...{
      check_id: string;
      version: string;
      digest: string;
    }[],
  ];
  status: 'running' | 'complete' | 'failed' | 'interrupted';
  started_at: string;
  started_by: string;
  decision_id: string;
  signal_id: string;
  trace_id: string;
  correlation_id: string;
  causation_id: string;
}
export interface EnvelopeRunStarted {
  schema_version:
    | '0.4.0'
    | '0.5.0'
    | '0.6.0'
    | '0.7.0'
    | '0.8.0'
    | '0.9.0'
    | '0.10.0'
    | '0.11.0'
    | '0.12.0'
    | '0.13.0';
  type: 'run.started';
  data: RunStartedData;
}
/**
 * A Run began. Every Run started at envelope 0.4.0 names the source revision it ran against (ADR-0024 D-D); the field is optional on the record only because the in-memory Run spans both epochs and the first epoch recorded none, and the Case Engine refuses to start a Run without it.
 */
export interface RunStartedData {
  run: Run;
}
/**
 * One durable execution attempt bound to exact Procedure and Check definition digests, carrying its execution outcome and its verification outcome as two facts. Presentation verbosity and capture policy are deliberately absent: neither may enter product truth. From envelope 0.8.0 a Run may name the interrupted Run it continues (`resumes_run_id`, ADR-0034 D-C); it stays one attempt either way, because a continuation is a new Run rather than a reopening of an old one.
 */
export interface Run {
  run_id: string;
  case_id: string;
  attempt: number;
  procedure_id: string;
  procedure_version: string;
  procedure_digest: string;
  /**
   * @minItems 1
   */
  resolved_checks: [
    {
      check_id: string;
      version: string;
      digest: string;
    },
    ...{
      check_id: string;
      version: string;
      digest: string;
    }[],
  ];
  /**
   * How this execution attempt ended: `pending` while it runs. One of the two facts the fused status mixed (ADR-0024 D-C). The `unknown`/`inconclusive`/reconciliation vocabulary stays deleted.
   */
  execution: 'pending' | 'succeeded' | 'failed' | 'interrupted';
  /**
   * What this Run’s declared Checks said: `pending` until they run, and honestly `pending` forever when they never ran. A Run whose command failed ends execution `failed` and verification `pending` — verification did not happen, rather than having failed.
   */
  verification: 'pending' | 'passed' | 'failed';
  source_revision?: SourceRevision;
  /**
   * The interrupted Run this attempt continues (ADR-0034 D-C). A resumed attempt is a NEW Run with its own id, its own attempt number, its own `started_at`, `started_by`, `source_revision`, `trace_id`, `correlation_id` and `decision_id` — this one field is what makes it a continuation rather than a fresh attempt, and it is written at `run.started`, before anything executes. Absent means this Run began from nothing, which is what every Run written before this field existed means. It names the IMMEDIATE predecessor and never a chain: a reader walks backwards hop by hop, and each record is locally true.
   */
  resumes_run_id?: string;
  started_at: string;
  started_by: string;
  decision_id: string;
  signal_id: string;
  trace_id: string;
  correlation_id: string;
  causation_id: string;
}
export interface EnvelopeRunStepCompletedThrough_0_3 {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0';
  type: 'run.step.completed';
  data: RunStepCompletedDataThrough03;
}
/**
 * The step event as the first epoch recorded it, naming the retired `agent` executor. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.
 */
export interface RunStepCompletedDataThrough03 {
  run_id: string;
  case_id: string;
  step_id: string;
  step_index: number;
  title: string;
  executor: 'command' | 'check' | 'agent';
  status: 'passed' | 'failed';
  action: string;
  started_at: string;
  duration_ms: number;
  command_result?: {
    exit_code: number | null;
    signal: string | null;
    timed_out: boolean;
    stdout: EvidenceReference;
    stderr: EvidenceReference;
  };
  check_result_id?: string;
  execution?: StepExecution;
  /**
   * What an `agent` step returned: the closed answer shape it was asked for, the answer itself, and a content-addressed reference to the stored answer. There is deliberately no prompt, no raw response, and no reasoning channel.
   */
  agent_result?: {
    answer_ref: 'cited-assertions';
    answer: AgentAnswer;
    answer_evidence: EvidenceReference;
  };
  effects: {
    effect_id: string;
    type: 'none';
    summary: string;
    reversible: boolean;
  }[];
}
/**
 * A bounded, content-addressed reference to Proof. The payload is never embedded in a portable record.
 */
export interface EvidenceReference {
  evidence_id: string;
  digest: string;
  kind:
    | 'command-stdout'
    | 'command-stderr'
    | 'agent-answer'
    | 'worker-stdout'
    | 'worker-stderr'
    | 'workspace-diff';
  /**
   * Who produced this observation: the `runner` — Continuity's own evaluator, which computed or captured it — or the `worker`, a delegated coding agent whose output is recorded and never believed (ADR-0025 D-E). Absent means `runner`, which is what it always meant: until delegation arrived there was no second possible producer, so no field was needed. It is stated explicitly on every observation a delegated run records, which is what makes an unenforced boundary observable.
   */
  producer?: 'runner' | 'worker';
  bytes: number;
  truncated: boolean;
  sanitized: boolean;
  availability: 'retained' | 'not-retained';
  retention_reason: string;
}
/**
 * What one `agent` step was executed with. The model id is opaque: the domain never branches on it. No escalation, no prior Run, no retry, and no cost of any kind is recorded; actual token usage is operational telemetry and never appears here.
 */
export interface StepExecution {
  model_id: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  selected_by: 'human' | 'policy' | 'agent-proposed';
  justification: string;
  composed_context: ComposedContext;
  provenance?: AnswerProvenance;
  requested?: ModelSelection1;
  /**
   * The Model Catalog version that resolved this execution's channel, captured at the actual routed invoke rather than at Procedure load-time validation. Absent on every execution recorded before this field existed; absence is not an error and is never treated as 'version unknown'.
   */
  catalog_version?: string;
}
/**
 * The immutable record of exactly what one `agent` step was given: the slices by label and byte count, the exclusions with their reasons, and a declared token estimate. It records what was composed, never the bytes themselves.
 */
export interface ComposedContext {
  objective: string;
  /**
   * Areas are deferred, so this is always empty in this version.
   */
  scope_area_ids: string[];
  /**
   * Context Packs are deferred, so this is always empty in this version.
   */
  packs: {
    id: string;
    layer: 'core' | 'extension' | 'project';
  }[];
  included: {
    type: string;
    label: string;
    bytes: number;
  }[];
  excluded: {
    label: string;
    reason: string;
  }[];
  /**
   * A declared estimate derived from the included byte count. It is labelled an estimate wherever it is shown and is never multiplied by anything. It covers the composed slices only: a provider counts the whole message it receives and reports a higher input-token count.
   */
  est_tokens: number;
  rationale: string;
}
/**
 * Present when the answer was supplied by an external agent through the submission surface. The reported model id inside is the submitter's claim, shown as 'reported, not verified' on every surface; trust in the answer comes from the grounding Check.
 */
export interface AnswerProvenance {
  submitted_by: string;
  reported_model_id: string;
  submitted_at: string;
}
/**
 * The Procedure's advisory model request for an externally answered step: recorded and shown, never enforced.
 */
export interface ModelSelection1 {
  catalog_id: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
}
/**
 * The closed, prose-free shape an `agent` step may return. There is no summary field, no explanation field, and no free text of any kind: every string here is a selection from the evidence the step was given, and the grounding Check is what verifies that. An empty selection is a valid answer and a blocking one.
 */
export interface AgentAnswer {
  /**
   * @minItems 0
   * @maxItems 5
   */
  cited_assertions:
    | []
    | [string]
    | [string, string]
    | [string, string, string]
    | [string, string, string, string]
    | [string, string, string, string, string];
}
export interface EnvelopeRunStepCompleted {
  schema_version:
    | '0.4.0'
    | '0.5.0'
    | '0.6.0'
    | '0.7.0'
    | '0.8.0'
    | '0.9.0'
    | '0.10.0'
    | '0.11.0'
    | '0.12.0'
    | '0.13.0';
  type: 'run.step.completed';
  data: RunStepCompletedData;
}
export interface RunStepCompletedData {
  run_id: string;
  case_id: string;
  step_id: string;
  step_index: number;
  title: string;
  /**
   * The typed executor that ran. `inference` is the canonical name of the one bounded model-answered executor; the first epoch recorded it as `agent`, a name that described what it was not yet (ADR-0024 D-E). `delegation` is the coding-worker executor the delegated-run loop added at 0.5.0 (ADR-0025) — a different risk profile, and deliberately a different name. `publish` is the minimal external effect added at 0.7.0 (ADR-0029): the runner, never the agent, pushing a candidate branch and opening a pull request under a Decision that named the effect in words before the Run started.
   */
  executor: 'command' | 'check' | 'inference' | 'delegation' | 'publish';
  /**
   * Where a `command` step executed. `consumer-root` is the default and was the only possibility before delegation existed. `delegated-workspace` means it ran in the standalone clone a delegation step earlier in the same Run created — which is what makes “the declared Checks judged the agent’s work” true rather than a claim about the wrong tree (ADR-0025 D-C). Absent on a step for which the question does not arise.
   */
  workspace?: 'consumer-root' | 'delegated-workspace';
  status: 'passed' | 'failed';
  action: string;
  started_at: string;
  duration_ms: number;
  /**
   * This step was NOT performed here: it was carried from a named Run's record (ADR-0034 D-H). Present only on a carried step, and absent on every step that actually ran — so "what ran twice" is every step without this field in a Run that has a predecessor, readable from the ledger alone and with no query. Two executors can carry it, and the rule that decides which is one sentence: a step is resumable exactly when everything a later step needs from it is on the record. An `inference` step carries its **answer**, whole and schema-validated. A `delegation` step carries its **observation** and its **candidate**, and the workspace a later step runs in is rebuilt from the durable artifact that candidate names (ADR-0046, wired by ADR-0048 D-I) — until 2026-07-31 this field's description said a delegated clone could not be rebuilt from any record, which was true when it was written and stopped being true when the artifact existed. A `command`'s report stays git-ignored local evidence and a `check` result is a verification, so neither is ever carried; a `publish` step is re-entered rather than carried, and records no `replayed_from`. `step_id` is deliberately not repeated — the carried step keeps the same one.
   */
  replayed_from?: {
    /**
     * The Run this step's answer came from — the immediate predecessor, never a chain.
     */
    run_id: string;
    /**
     * The position that step held in the predecessor's own recorded sequence.
     */
    step_index: number;
  };
  command_result?: {
    exit_code: number | null;
    signal: string | null;
    timed_out: boolean;
    stdout: EvidenceReference;
    stderr: EvidenceReference;
  };
  check_result_id?: string;
  execution?: StepExecution;
  /**
   * What an `agent` step returned: the closed answer shape it was asked for, the answer itself, and a content-addressed reference to the stored answer. There is deliberately no prompt, no raw response, and no reasoning channel.
   */
  agent_result?: {
    answer_ref: 'cited-assertions';
    answer: AgentAnswer;
    answer_evidence: EvidenceReference;
  };
  /**
   * What a delegated run observed. Every field here is an OBSERVATION and none of it is a verdict: the worker’s exit code, signal and output are recorded and change nothing, exactly as a command’s do, and the declared Checks are the only thing that decides (invariant 6). Nothing the worker printed is ever read as an instruction, a parameter, or a claim about what it changed — the diff is Continuity’s own, computed with bounded read-only git commands in the clone.
   */
  delegation_result?: {
    /**
     * The reviewed bound command the consumer declared as its worker. Continuity chooses no agent, no vendor and no model; the reviewed binding may declare a model tier that a human accepted and the runner supplied, and nothing verifies what ran. (Until 2026-08-03 this sentence read "Continuity named no agent, vendor, or model", which was true of every delegation recorded before then and stopped being the whole truth when a binding could carry a declaration — ADR-0058 D-F.)
     */
    worker_ref: string;
    /**
     * The accepted Brief the worker was given on stdin, pinned by the digest its acceptance recorded.
     */
    brief: {
      brief_id: string;
      version: string;
      digest: string;
    };
    /**
     * The disposable clone the worker ran in: a directory Continuity created in temporary space and destroyed at the end of the Run. `isolation` is a label, not a boundary — the agent ran under the owner’s OS user and could read whatever that user can read.
     */
    workspace: {
      kind: 'standalone-clone';
      isolation: 'workspace-isolation-not-a-security-boundary';
      /**
       * The commit the clone started from — the Run’s own source revision, which is what the diff below is taken against.
       */
      base_revision: string;
    };
    exit_code: number | null;
    signal: string | null;
    timed_out: boolean;
    duration_ms: number;
    stdout: EvidenceReference;
    stderr: EvidenceReference;
    /**
     * Continuity’s own observation of what changed in the clone, computed after the worker exited with bounded read-only git commands. The worker was never asked what it changed and its account of its own work is never parsed.
     */
    diff: {
      producer: 'runner';
      changed_paths: string[];
      paths_truncated: boolean;
      files_changed: number;
      insertions: number;
      deletions: number;
      patch: EvidenceReference;
    };
    /**
     * The consumer repository’s own HEAD and working-tree status, read immediately before and immediately after the worker ran (ADR-0025 D-F). A diff of the clone cannot see outside the clone, so this is the only thing that can make deferral entry 5’s trigger — “an agent run mutates something outside its workspace” — fire on evidence rather than on worry. Its failure fails the Run.
     */
    boundary: {
      producer: 'runner';
      /**
       * The one directory whose change is not the worker’s: the Run is writing its own record there. Everything else in the consumer’s tree is compared.
       */
      excludes: '.continuity/';
      before: SourceObservation;
      after: SourceObservation;
      unchanged: boolean;
    };
    /**
     * The model tier and effort the reviewed binding declared, and the concrete model id the runner put in this worker's environment (ADR-0058 D-F). Added at envelope 0.12.0 and OPTIONAL: absent means this binding declared no model — which is the ordinary case and the only case before this version existed. Absence travels, and is the honest answer rather than a gap a decoder fills.
     *
     * IT IS WHAT WAS ASKED FOR, AND NOTHING HERE SAYS WHAT RAN. Continuity spawned the consumer's own declared command and is not the caller of any model; the process called its own model on its own account. The consumer's script decides whether to read the supplied value at all, and a script that ignores it is not a defect Continuity can see. This is weaker than the inference path and the difference is worth naming: an externally answered inference step at least carries a self-reported model id, labelled "reported, not verified"; a delegated worker reports nothing, because nothing it prints is ever read back (ADR-0025 D-B).
     *
     * The reason the person wrote for the binding is deliberately NOT here. It is a reviewed reason for a binding rather than an observation of a Run, it lives in the Profile where it was accepted, and a second copy in the ledger could disagree with the accepted one. Nor is there a `StepExecution`, a `selected_by`, a usage figure, a catalog snapshot or a cost: a delegation step executes no model, so Continuity selected nothing and invoked nothing, and every one of those absences is a decision rather than an omission.
     *
     * A continuation carries this object VERBATIM from the Run it continues, never re-derived from whatever the Profile says now: the restore invokes no worker, so re-deriving would be a claim about a moment that has passed.
     */
    worker_model?: {
      /**
       * The catalog TIER a human reviewed and accepted on the binding — a tier, never a generation (ADR-0017 D1).
       */
      catalog_id: string;
      /**
       * The effort that binding declared, supplied beside the model id.
       */
      effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
      /**
       * The concrete model id the runner put in `CONTINUITY_WORKER_MODEL`, read from the tier's `answered_via.wire_model_id` at the moment of the invocation. It is RECORDED rather than re-derived so that reading this record never depends on which catalog a later build ships.
       */
      wire_model_id: string;
    };
    /**
     * The candidate this delegation produced, and the durable artifact it survives in (ADR-0039 D-F, D-G; ADR-0046). Added at envelope 0.10.0 and OPTIONAL: absent means this delegation made no candidate — because the Procedure declares no publish step, or the worker changed nothing — or that it ran before this field existed. Both are facts about the record rather than about the work.
     *
     * It is the identity `C08` reserves against and `C09` inherits, recorded HERE, on the delegation step, at the moment the commit is made — not on the publish step, where the sha used to first appear. A Run interrupted between the two used to leave no trace of the candidate at all.
     *
     * The artifact GRANTS NOTHING. This object is the only thing that says an artifact belongs to a Run: a file no `candidate` names is an ORPHAN — collectable, never authorized, never restored from. And no Run outcome depends on the artifact's presence: a missing or corrupt one refuses a continuation by name and the delegated work is redone, which is exactly what happens today, every time.
     *
     * The bytes never enter the record, no surface prints them, and the artifact is never uploaded, exported or placed in an explanation, a log, a prompt or an agent's environment.
     */
    candidate?: {
      /**
       * Continuity committed the observed tree and built the artifact. The worker was not asked to, and could not have been believed if it had been.
       */
      producer: 'runner';
      /**
       * The FIRST Run of this attempt's continuation chain, found by following `resumes_run_id` back (ADR-0039 D-G). A Run that began from nothing is its own origin; a Run that continues another inherits that other's origin, and with it the candidate ref, which is a pure function of it. That anchoring is what makes one human grant one branch across an interruption: a continuation cannot compute a SECOND ref and push a second branch (ADR-0048 D-G). Until 2026-07-31 this description said every Run was its own origin because a delegated Procedure refused continuation by name — true when it was written, and false from the moment the allowlist moved.
       */
      origin_run_id: string;
      /**
       * The candidate commit: the observed tree, with `workspace.base_revision` as its ONLY parent, authored by the clone's own `.invalid` identity. Restoring from the artifact reproduces this exact sha — a bundle carries the object, it does not re-derive it.
       */
      commit: string;
      /**
       * The reserved ref this candidate is published under, a pure function of `origin_run_id`. It is also the one ref INSIDE the artifact, so `git bundle list-heads` prints both halves of the identity without the ledger.
       */
      ref: string;
      /**
       * Where the candidate durably lives. A single-commit git bundle at `.continuity/candidates/<sha256-hex>.bundle`, mode 0600, git-ignored, with the base revision as its only prerequisite — so it carries exactly the one commit the base does not have. It is NOT the observed patch (evidence is optional and disposable by design and this is not), NOT the clone (temporary space the OS may reap), and NOT an object in the consumer's own repository (nothing enters their git history). ADR-0035 D-B refused those three; this is the fourth source.
       */
      artifact: {
        kind: 'git-bundle';
        /**
         * SHA-256 of the artifact's bytes, which is also its file name. Verified before every use: this is the integrity answer, and `git bundle verify` is not — that command reads the header and asks whether a repository holds the prerequisites, and a truncated bundle passes it (ADR-0046 D-F).
         */
        digest: string;
        /**
         * The artifact's size. Bounded by a product constant — 64 MiB per artifact, 256 MiB per directory — and exceeding either fails the delegation step closed rather than producing a Run that cannot be continued.
         */
        bytes: number;
      };
    };
  };
  /**
   * An effect's three facts — intent, act, observed result — recorded on the one step that has an effect (ADR-0029 D-F). It is present only when something was actually attempted at the provider; a publish step that published nothing (the Case's completion conditions were not satisfied, or the worker changed nothing) says so in its `action` and carries no result here.
   *
   * Why three facts and not three events. An outbox exists to make the intent durable before the act. Here it already is, before the Run started and without one line of machinery: the reviewed Procedure declares the step, the Decision records the grant, `run.started` records the Run id — and the ref name is a pure function of the Run id. So a crash between the push and the record leaves the ledger already saying what this Run was authorized to do and under what name. The marker a recovery would search for is the branch name, and the ledger already contains it. There is no outbox and no dispatch state.
   *
   * That argument stands, and since 2026-07-31 its own premise is stronger than when it was written (ADR-0047 D-B): the ledger contains the branch name AND the candidate's commit, because `delegation_result.candidate` is appended one step before any provider write. A recovery that knows only a name can ask whether a branch is there. One that knows the commit too can tell its OWN branch from somebody else's — which is what makes a conflict decidable rather than merely detectable.
   *
   * So the last clause of the original argument no longer holds, and the reason is not that the argument was wrong: THERE IS NOW RECONCILIATION, and it needed no outbox to build. The publish arm observes what the provider already holds before it acts, both writes are conditional on that observation, and `observed.already_held` records it. The crash window is closed rather than named.
   */
  publication_result?: {
    /**
     * What was authorized and resolved, before anything was attempted. Every value here is computed or read: none of it comes from the Procedure, a flag, or a Profile field.
     */
    intent: {
      /**
       * The per-run Case Decision this effect acts under — the same one that authorized the Run.
       */
      decision_id: string;
      /**
       * The `publish:` entry in that Decision's `scope`, verbatim. The array is what binds; this is the record citing exactly what it read.
       */
      grant: string;
      provider: 'github';
      container: string;
      /**
       * The host the push reached. Named here so no publication is ambiguous about where it went.
       */
      host: string;
      /**
       * Computed, in one reserved namespace, unique per Run by construction — so the default branch, a protected branch and an existing branch are unreachable rather than defended against.
       */
      ref: string;
      /**
       * The branch the consumer repository's HEAD was on. Not configurable: opening a candidate against anything else would silently retarget the change.
       */
      base_branch: string;
      /**
       * The digest of the diff the declared Checks ran against — the same evidence reference the delegation step recorded. It is what lets a reader ask “was what you pushed what your Checks read?” and get an answer from the record alone.
       */
      diff_digest: string;
      /**
       * The candidate commit, created in Continuity's own disposable clone at the moment the diff was observed, under the clone's own `.invalid` identity. Continuity never authors a commit under the operator's name.
       */
      commit: string;
    };
    /**
     * What was attempted, and how each half ended. Bounded and sanitized; no credential appears anywhere, at any depth.
     */
    act: {
      push: {
        /**
         * False when the provider ALREADY HELD this candidate at this ref — the arm observes before it acts, so a branch that is already there is not pushed a second time (ADR-0047 D-D). The remaining fields describe an attempt, so an unattempted push carries none of them, exactly as `pull_request` has always done. Every publication recorded before 0.11.0 attempted its push and carries them all.
         */
        attempted: boolean;
        host?: string;
        /**
         * One explicit refspec, one ref. Never forced, never `--all`, never `--tags`.
         */
        refspec?: string;
        /**
         * What git's exit code claimed. It is a claim; `observed.remote_ref_sha` is the observation.
         */
        reported_success?: boolean;
        duration_ms?: number;
        /**
         * The provider's or git's own message, sanitized and bounded.
         */
        detail?: string;
      };
      pull_request: {
        /**
         * False when the push did not succeed, or when the provider ALREADY HELD a matching pull request for this head: one attempt at each half, in order, and nothing is retried (ADR-0047 D-D).
         */
        attempted: boolean;
        method?: 'POST';
        host?: string;
        status?: number;
        duration_ms?: number;
        detail?: string;
      };
    };
    /**
     * What the provider ANSWERED, read back rather than inferred. `git push` exiting 0 is a claim; `ls-remote` is the observation — invariant 3, execution success is not verification, applied to this product's first external write.
     */
    observed: {
      /**
       * What the provider already held for this candidate identity BEFORE this act began, read once per half (ADR-0047 D-D). Added at 0.11.0 and OPTIONAL: absent means this publication ran before the arm observed before acting.
       *
       * This is the whole of the reconciliation, made readable. The publish arm looks first and acts only on what is missing, so a crash between the push and the record leaves a state a later attempt can finish rather than repeat: `absent` is acted on, `matching` is left alone, and `conflicting` is refused without any provider write at all. Together with `act.push.attempted` and `act.pull_request.attempted` it says exactly which of the two operations this act performed and why, in a closed set of values rather than in a sentence a later surface has to parse.
       *
       * It is DERIVED, never stored: nothing reserves anything locally, and every value here was answered by the provider at the moment of acting. That is why a failed final append loses nothing — the next attempt asks again.
       */
      already_held?: {
        /**
         * `absent` — the provider reports no such ref, so this act pushes. `matching` — the ref is there AND carries this candidate's own commit, so a previous attempt of this identity already pushed it and this act does not push again. `conflicting` — the ref is there carrying a DIFFERENT commit: this product's reserved name holding bytes it did not put there. Nothing is forced, nothing is replaced, and the step fails closed.
         *
         * Telling `matching` from `conflicting` needs the candidate's commit on the record before the push, which is exactly what `delegation_result.candidate` made true at 0.10.0. A recovery that knew only the branch name could not have decided this row.
         */
        branch: 'absent' | 'matching' | 'conflicting';
        /**
         * `absent` — no pull request for this head, so this act opens one. `matching` — one is already open for this head against this base, so this act opens nothing and records what it saw. `conflicting` — one exists for this head against a DIFFERENT base; retargeting it would silently move somebody's review, so the step fails closed instead. `unobserved` — the branch is not on the provider, so there was nothing to ask about.
         */
        pull_request: 'absent' | 'matching' | 'conflicting' | 'unobserved';
      };
      /**
       * The sha the remote reports at the candidate ref, read after the push. `null` means the remote did not report one, whatever git's exit code claimed.
       */
      remote_ref_sha: string | null;
      /**
       * What the provider reported at the base branch AT THE MOMENT OF PUBLISHING, and what this repository could say about it (ADR-0036 D-D). Added at 0.9.0 and optional: every publication recorded before it carries none, and absence is a fact about the record rather than a zero.
       *
       * It exists because the scope Check and a pull request measure different things. The Check bounds what the delegated worker changed inside Continuity's own clone, against the revision that clone was made from; a pull request is a diff against whatever the provider's base branch holds. They are the same object only when the base branch already contains that revision — and using Continuity is what makes them differ, because every Signal recorded and every artefact accepted is a commit in the consumer's own tree, and pushing the base branch is the one thing this product refuses to do for the operator.
       *
       * The three facts are kept in their own registers and nothing derived is stored: the sha is OBSERVED from the provider, the relationship is DERIVED by one bounded read-only git question asked in the consumer's own repository, and the sentence every surface prints is derived again from these. Nothing here is a claim about what a provider will display: a pull request pins its own comparison point and renders on its own rules.
       */
      base_branch?: {
        /**
         * The sha the provider reported at the base branch when the candidate was pushed. `null` means the provider reported no such ref.
         */
        sha: string | null;
        /**
         * Whether that revision contains the one the candidate was built on, answered by a bounded read-only git question in the consumer's own repository. `null` when it could not be determined — because the provider reported no ref, or because this repository does not hold the revision the provider named. Unknown is a recorded value and never a `false`.
         */
        contains_base_revision: boolean | null;
        /**
         * How many commits already in the consumer's repository travel with the candidate because the base branch does not hold them — `git rev-list --count <base branch sha>..<base revision>`. `0` when the base branch contains the base revision, and `null` when it could not be determined. No Check ever judged any of them; counting them is not verifying them.
         */
        commits_not_on_base_branch: number | null;
      };
      /**
       * The pull request as the provider's own response body reported it, structurally discarded to these three fields. `null` means none was opened — the push may still have succeeded, and the record says both facts.
       */
      pull_request: {
        number: number;
        url: string;
        state: string;
      } | null;
    };
  };
  effects: {
    effect_id: string;
    /**
     * `none` is what every step of every Run recorded for twenty increments. `external-publication` is the one value added at 0.7.0 (ADR-0029 D-F), so the one step that has an effect stops saying it has none. It is never reversible: Continuity does not delete a branch it published, and cleanup is the human's.
     */
    type: 'none' | 'external-publication';
    summary: string;
    reversible: boolean;
  }[];
}
/**
 * One bounded, read-only reading of the consumer repository: its HEAD and the paths its working tree reports as changed, with `.continuity/` excluded.
 */
export interface SourceObservation {
  head: string;
  changed_paths: string[];
  paths_truncated: boolean;
}
export interface EnvelopeCheckEvaluated {
  type: 'check.evaluated';
  data: CheckEvaluatedData;
}
export interface CheckEvaluatedData {
  run_id: string;
  case_id: string;
  step_id: string;
  result: CheckResult;
}
/**
 * The evaluated result of one Check, with its Proof references and bounded reason code.
 */
export interface CheckResult {
  result_id: string;
  check_id: string;
  version: string;
  digest: string;
  name: string;
  status: 'passed' | 'failed';
  /**
   * @minItems 1
   */
  completion_condition_ids: [string, ...string[]];
  params: {};
  /**
   * @minItems 1
   */
  proof: [EvidenceReference, ...EvidenceReference[]];
  duration_ms: number;
  reason_code:
    | 'reviewed-and-accepted'
    | 'matches-observed-facts'
    | 'outcome-agreed'
    | 'scope-confirmed'
    | 'check-passed'
    | 'test-failed'
    | 'test-skipped'
    | 'test-missing'
    | 'report-unparseable'
    | 'output-truncated'
    | 'checks-passed'
    | 'check-failed'
    | 'command-failed'
    | 'step-timeout'
    | 'process-exit-detected'
    | 'mode-forbids-mutation'
    | 'duplicate-fingerprint'
    | 'citations-empty'
    | 'citation-ungrounded'
    | 'agent-unavailable'
    | 'agent-answer-invalid'
    | 'model-mismatch'
    | 'workspace-boundary-crossed'
    | 'change-missing'
    | 'change-out-of-scope'
    | 'candidate-artifact-not-stored'
    | 'candidate-artifact-missing'
    | 'candidate-artifact-altered'
    | 'candidate-artifact-unverifiable'
    | 'candidate-base-revision-missing'
    | 'publication-unsettled'
    | 'other';
  detail: string;
}
export interface EnvelopeRunCompletedThrough_0_3 {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0';
  type: 'run.completed';
  data: RunCompletedDataThrough03;
}
/**
 * The completion event as the first epoch recorded it: a fused `checks_passed` boolean. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0.
 */
export interface RunCompletedDataThrough03 {
  run_id: string;
  case_id: string;
  completed_at: string;
  duration_ms: number;
  checks_passed: boolean;
}
export interface EnvelopeRunCompleted {
  schema_version:
    | '0.4.0'
    | '0.5.0'
    | '0.6.0'
    | '0.7.0'
    | '0.8.0'
    | '0.9.0'
    | '0.10.0'
    | '0.11.0'
    | '0.12.0'
    | '0.13.0';
  type: 'run.completed';
  data: RunCompletedData;
}
export interface RunCompletedData {
  run_id: string;
  case_id: string;
  completed_at: string;
  duration_ms: number;
  /**
   * The verification outcome the completing transition recorded: `passed` only when every declared Check passed with Proof, `failed` when one did not, `pending` when none ran. It replaces the first epoch’s `checks_passed` boolean, which could not say `pending` (ADR-0024 D-C).
   */
  verification: 'passed' | 'failed' | 'pending';
}
export interface EnvelopeRunFailed {
  type: 'run.failed';
  data: RunFailedData;
}
export interface RunFailedData {
  run_id: string;
  case_id: string;
  failed_at: string;
  reason_code:
    | 'reviewed-and-accepted'
    | 'matches-observed-facts'
    | 'outcome-agreed'
    | 'scope-confirmed'
    | 'check-passed'
    | 'test-failed'
    | 'test-skipped'
    | 'test-missing'
    | 'report-unparseable'
    | 'output-truncated'
    | 'checks-passed'
    | 'check-failed'
    | 'command-failed'
    | 'step-timeout'
    | 'process-exit-detected'
    | 'mode-forbids-mutation'
    | 'duplicate-fingerprint'
    | 'citations-empty'
    | 'citation-ungrounded'
    | 'agent-unavailable'
    | 'agent-answer-invalid'
    | 'model-mismatch'
    | 'workspace-boundary-crossed'
    | 'change-missing'
    | 'change-out-of-scope'
    | 'candidate-artifact-not-stored'
    | 'candidate-artifact-missing'
    | 'candidate-artifact-altered'
    | 'candidate-artifact-unverifiable'
    | 'candidate-base-revision-missing'
    | 'publication-unsettled'
    | 'other';
  message: string;
  step_id?: string;
}
export interface EnvelopeRunInterrupted {
  type: 'run.interrupted';
  data: RunInterruptedData;
}
export interface RunInterruptedData {
  run_id: string;
  case_id: string;
  detected_at: string;
  reason_code: 'process-exit-detected';
}
export interface EnvelopeCaseCompleted {
  type: 'case.completed';
  data: CaseCompletedData;
}
export interface CaseCompletedData {
  case_id: string;
  run_id: string;
  completed_at: string;
  /**
   * @minItems 1
   */
  verified_by: [string, ...string[]];
}
export interface EnvelopeCaseBlockedThrough_0_3 {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0';
  type: 'case.blocked';
  data: CaseBlockedData;
}
/**
 * A Case was blocked, under the vocabulary the first epoch used. Frozen. The first three envelope versions wrote this shape and their events keep it forever: historical events are never rewritten (ADR-0024 D-A). Referenced only by the envelope branches that validate events at schema_version 0.1.0-0.3.0. The engine no longer emits it: a Run whose verification failed leaves its Case open, and attention is derived in projection (ADR-0024 D-C).
 */
export interface CaseBlockedData {
  case_id: string;
  run_id: string;
  blocked_at: string;
  reason_code:
    | 'reviewed-and-accepted'
    | 'matches-observed-facts'
    | 'outcome-agreed'
    | 'scope-confirmed'
    | 'check-passed'
    | 'test-failed'
    | 'test-skipped'
    | 'test-missing'
    | 'report-unparseable'
    | 'output-truncated'
    | 'checks-passed'
    | 'check-failed'
    | 'command-failed'
    | 'step-timeout'
    | 'process-exit-detected'
    | 'mode-forbids-mutation'
    | 'duplicate-fingerprint'
    | 'citations-empty'
    | 'citation-ungrounded'
    | 'agent-unavailable'
    | 'agent-answer-invalid'
    | 'model-mismatch'
    | 'workspace-boundary-crossed'
    | 'change-missing'
    | 'change-out-of-scope'
    | 'candidate-artifact-not-stored'
    | 'candidate-artifact-missing'
    | 'candidate-artifact-altered'
    | 'candidate-artifact-unverifiable'
    | 'candidate-base-revision-missing'
    | 'publication-unsettled'
    | 'other';
  summary: string;
}
/**
 * A consumer-authored Case document: the intended outcome and the completion conditions that define done, each naming the Checks that decide it. `continuity case open --from` validates it, resolves every named Check and its parameters against the Check definition, and opens a Case from it. Unlike a Procedure definition it is not digest-pinned: it is copied into the ledger once at case.opened, and the ledger record is authoritative from that moment. The lifecycle fields a Case also has — its id, stage, originating Signal, and authorship — are supplied by the command, not by this document.
 */
export interface CaseProposal {
  title: string;
  intended_outcome: string;
  /**
   * The Procedure this Case's author means its first Run to use (ADR-0060 D-B). Optional, and absent is the ordinary case. It is an intention a person wrote down and a person accepted, in the same register as `intended_outcome` beside it — never a binding: a Case has no Procedure, every Run binds its own, and a Run that has happened is the only thing that ever names one afterwards (D-C). It is deliberately **not** digest-pinned. A digest here would make it a pin, and the pin already exists on the Decision that accepted the Procedure; two pins are two authorities that can disagree. Nothing validates that this resolves at open time — opening is authorship, and a Procedure may be accepted after a Case is opened — so a reference that stops resolving is never repaired and never becomes false, because what it records is an intention (D-H).
   */
  intended_procedure?: {
    procedure_id: string;
    version: string;
  };
  /**
   * @minItems 1
   */
  completion_conditions: [
    {
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    },
    ...{
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    }[],
  ];
}
/**
 * The reviewed binding between Continuity and one consumer project.
 */
export interface ProjectProfile1 {
  /**
   * What this schema ACCEPTS; `CURRENT_PROJECT_PROFILE_VERSION` states what this runtime WRITES — the same separation `event-envelope.schema.json` has always had. 0.2.0 is purely additive and is one optional object on a bound command: the model tier and effort a human reviewed for a binding used as a delegated worker (ADR-0058 D-A). It is an enum rather than a `const` because a Profile is DECODED BACK: every `profile.accepted` event carries the Profile it accepted (ADR-0024 D-F), so a shape that stopped accepting 0.1.0 would take the ledger with it. Nothing froze, no Profile was converted, and an accepted 0.1.0 file still loads at the digest its acceptance pinned.
   */
  schema_version: '0.1.0' | '0.2.0';
  profile_id: string;
  project_name: string;
  mode: 'observe' | 'guide' | 'execute';
  /**
   * @minItems 1
   */
  facts: [ProjectFact, ...ProjectFact[]];
  /**
   * The reviewed bound commands, keyed by the script name verbatim. `test` is the one role-named key and remains the TAP-checked binding; every other entry is a human-selected binding to a script the project already declares — the scanner still proposes exactly one bound command and never invents a second.
   */
  commands: {
    test: CommandSpec;
    [k: string]: CommandSpec;
  };
  accepted_at: string;
  accepted_by: string;
  decision_id: string;
}
/**
 * The proposed binding printed by `continuity init`. It is never persisted: only an accepted proposal becomes a reviewed Project Profile.
 */
export interface ProjectProfileProposal {
  /**
   * A `const` rather than an enum, because a proposal is never persisted and never decoded back: it is derived fresh on every scan, exactly as the two inspection documents are. It moves to 0.2.0 with the Project Profile it proposes, because it carries the same `CommandSpec` and that is where the worker declaration lives (ADR-0058 D-K).
   */
  schema_version: '0.2.0';
  project_name: string;
  mode: 'observe' | 'guide' | 'execute';
  /**
   * @minItems 1
   */
  facts: [ProjectFact, ...ProjectFact[]];
  /**
   * The reviewed bound commands, keyed by the script name verbatim. `test` is the one role-named key and remains the TAP-checked binding; every other entry is a human-selected binding to a script the project already declares — the scanner still proposes exactly one bound command and never invents a second.
   */
  commands: {
    test: CommandSpec;
    [k: string]: CommandSpec;
  };
}
/**
 * What a rescan proposes against the accepted Project Profile. Computed and rendered, never persisted: the Decision summary and the ledger carry the audit trail, and the old profile's bytes live on in git history, provable by digest. Only proposal content is compared; acceptance bookkeeping is never part of the diff.
 */
export interface ProfileDiff {
  /**
   * A `const` rather than an enum, for the reason this document's own title says: a diff is computed and rendered and never persisted, so there is no historical shape to accept. It moves to 0.2.0 with the Project Profile, because the specs it pairs carry the worker declaration and a moved declaration is reported the way a moved timeout is (ADR-0058 D-A, D-K).
   */
  schema_version: '0.2.0';
  changed: boolean;
  project_name?: {
    accepted: string;
    proposed: string;
  };
  mode?: {
    accepted: 'observe' | 'guide' | 'execute';
    proposed: 'observe' | 'guide' | 'execute';
  };
  /**
   * Facts pair by content: an entry only in the accepted profile is a removal, one only in the fresh proposal is an addition. A render may present a same-kind removal plus addition as a change.
   */
  facts: {
    added: ProjectFact[];
    removed: ProjectFact[];
  };
  /**
   * Bound commands pair by name; specs are compared field by field.
   */
  commands: {
    name: string;
    change: 'added' | 'removed' | 'changed';
    accepted?: CommandSpec;
    proposed?: CommandSpec;
  }[];
  /**
   * Present when the declaration has drifted so far that the deterministic scanner refused to produce a proposal at all — for example, the accepted bound script no longer exists. The refusal is quoted as the diff the human must resolve; a rescan never throws where the declaration has drifted away from the profile.
   */
  scan_refusal?: string;
}
/**
 * A versioned verification rule, immutable by id and version.
 */
export interface CheckDefinition {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0';
  check_id: string;
  version: string;
  title: string;
  provenance: 'product' | 'project';
  /**
   * What the Check reads. `preceding-command-stdout` is a bounded report a declared command printed; `preceding-agent-answer` is a validated answer an inference step recorded; `preceding-delegation-diff` is the change list the nearest preceding delegation step recorded, computed by the runner with bounded read-only git commands after the worker exited — never anything the worker said about its own work. 0.3.0 adds the third value and nothing else (ADR-0035 D-D).
   */
  evidence_source:
    'preceding-command-stdout' | 'preceding-agent-answer' | 'preceding-delegation-diff';
  params_schema: {};
  /**
   * What the Check reads and what it does not — the honest limit, carried by the definition itself so every surface that shows the Check can quote it.
   */
  description?: string;
}
/**
 * A reusable, versioned way to perform work through a small set of typed executors. Immutable by id and version.
 */
export interface ProcedureDefinition {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0' | '0.4.0';
  procedure_id: string;
  version: string;
  title: string;
  provenance: 'product' | 'project';
  mutating: boolean;
  /**
   * @minItems 1
   */
  steps: [
    (
      | ProcedureCommandStep
      | ProcedureCheckStep
      | ProcedureAgentStep
      | ProcedureDelegationStep
      | ProcedurePublishStep
    ),
    ...(
      | ProcedureCommandStep
      | ProcedureCheckStep
      | ProcedureAgentStep
      | ProcedureDelegationStep
      | ProcedurePublishStep
    )[],
  ];
}
export interface ProcedureCommandStep {
  step_id: string;
  title: string;
  executor: 'command';
  /**
   * The name of a reviewed bound command in the Project Profile, verbatim. Resolution against the profile happens at `procedure accept` and again at Run time; a name the current profile does not bind refuses by name.
   */
  command_ref: string;
}
export interface ProcedureCheckStep {
  step_id: string;
  title: string;
  executor: 'check';
  check_id: string;
  check_version: string;
}
/**
 * A step answered from outside the product. Everything it may be given and everything it may return is declared here and nowhere else: the objective is system-authored and versioned with the Procedure, the model and effort come from this definition rather than from any per-run flag, and the answer shape is closed. The executor is named `inference`: one bounded, structured model answer. `agent` is a frozen deprecated alias for exactly the same executor, dispatched identically, and it exists for one reason only — so a Procedure whose digest a committed ledger already pins keeps loading byte-identical (ADR-0024 D-E). No newly authored definition uses it. `delegation` is now defined — the delegated-run loop arrived in increment 17 — and the two executors can never be silently conflated, which is what the rename was for.
 */
export interface ProcedureAgentStep {
  step_id: string;
  title: string;
  executor: 'inference' | 'agent';
  /**
   * One system-authored sentence. It is the only free text the step contributes to any record.
   */
  objective: string;
  /**
   * Who answers this step: a catalog entry id and an effort. When the entry names an answer channel rather than a model, the effort is nominal and the optional `requested` field may carry the advisory request.
   */
  model: {
    catalog_id: string;
    effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  };
  requested?: ModelSelection2;
  /**
   * One system-authored line satisfying ADR-0007's cheapest-adequate rule.
   */
  justification: string;
  answer_ref: 'cited-assertions';
  /**
   * What the step reads, mirroring the Check's `evidence_source` so that the step declares its own input.
   */
  evidence_ref: 'preceding-command-stdout';
}
/**
 * An advisory model request for an externally answered step: a catalog model id and effort the answering agent sees and may honor. It is recorded and shown, never enforced — enforcing a per-step model and billing to the answering agent's own subscription are mutually exclusive — and it is labeled advisory on every surface.
 */
export interface ModelSelection2 {
  catalog_id: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
}
/**
 * A step performed by a coding agent the CONSUMER declared — the delegated-run loop, §6 step 1 (ADR-0025). It names two things and nothing else: a `worker_ref`, the name of a reviewed bound command in the accepted Project Profile, exactly as a `command` step names a `command_ref`; and a `brief_ref`, an accepted Brief pinned by digest. There is no worker catalog, no worker profile, no model selection, and no per-run choice of agent: Continuity never names a coding agent, a vendor, or a model for delegated work. The worker runs in a standalone clone Continuity makes and destroys, reads the Brief on stdin, and writes only there — that is **workspace isolation, not a security boundary**: the agent runs under the owner's OS user, and the product claims no containment it does not enforce. Its exit code is an observation and decides nothing; the declared Checks decide.
 */
export interface ProcedureDelegationStep {
  step_id: string;
  title: string;
  executor: 'delegation';
  /**
   * The name of a reviewed bound command in the Project Profile, verbatim. Resolution happens at `procedure accept` and again at Run time; a name the current profile does not bind refuses by name. It may never be the role-named `test` binding, and a `command` step may never reference a name a delegation step uses as its worker — the two executors keep their own reviewed bounds.
   */
  worker_ref: string;
  /**
   * The accepted Brief the worker is given, by id and version. At Run time it loads only while its bytes still hash to the digest its acceptance recorded; an edit refuses by name, exactly as a drifted Procedure does.
   */
  brief_ref: {
    brief_id: string;
    version: string;
  };
}
/**
 * The minimal external effect, §6 step 3 (ADR-0029). After verification the RUNNER — never the agent — pushes the candidate branch and opens the pull request, under the same per-run Decision that authorized the Run and named the effect in words before it started. It MAY NOT MERGE, and cannot: the publication port declares exactly two operations that change anything at the provider, and a boundary guard refuses a third in any tracked source.
 *
 * The step carries `step_id`, `title`, `executor` and NOTHING ELSE, and that is the decision rather than an omission: every input the effect needs is computed from the Run, the Case, the Decision and the repository. There is no remote, no ref, no branch, no base, no title, no body, no force and no draft, here or anywhere else, so the effect is not configurable by the recipe, by a flag, or by a Profile field.
 *
 * Three rules, enforced at `procedure accept` and again at Run time: a publish step requires a DELEGATION step earlier in the same Procedure (there is nothing else a candidate could be made of); it must be the LAST step (a step after it would run with an effect already applied); and there is AT MOST ONE (two would be two effects under one grant). A Procedure declares `mutating: true` if and only if it has one.
 *
 * Two independent human acts are required and neither is sufficient: a human accepted a Procedure that publishes, and a human granted this Case's Decision the permission with `continuity case accept --may-publish`.
 */
export interface ProcedurePublishStep {
  step_id: string;
  title: string;
  executor: 'publish';
}
/**
 * The product-shipped, versioned catalog an `agent` step's model reference resolves against. Each entry declares how it is answered; who answers a step is routed on that declaration alone, never inferred from the entry id, from key presence, or from answer absence, and nothing falls back from one channel to another. Environment resolution and catalog-version snapshots are deferred.
 */
export interface ModelCatalog {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0';
  catalog_id: string;
  version: string;
  /**
   * @minItems 1
   */
  models: [
    {
      id: string;
      label: string;
      /**
       * A catalog price tag, never a charge. Nothing derives, displays, or persists a cost in this version.
       */
      cost_relative: number;
      /**
       * @minItems 1
       */
      supported_efforts: [
        'low' | 'medium' | 'high' | 'xhigh' | 'max',
        ...('low' | 'medium' | 'high' | 'xhigh' | 'max')[],
      ];
      capabilities?: string[];
      /**
       * Presentation-only: whether a future listing/wizard surface should suggest this entry by default. Absent means true, which is what every entry meant before this field existed. Gates no Procedure authoring or Run execution — a human may still explicitly bind a non-offered id.
       */
      offered?: boolean;
      /**
       * How this entry is answered. `replay` reads the objective-keyed answers a human wrote into the recorded-answers file; `agent-submission` reads a Case-bound submission an external coding agent made through the Continuity CLI, and requires its provenance; `anthropic-messages` makes one live call to the Anthropic Messages API with the stated wire model id. Absent means `replay`, which is what every 0.1.0 catalog meant.
       */
      answered_via?:
        | {
            channel: 'replay' | 'agent-submission';
          }
        | {
            channel: 'anthropic-messages';
            wire_model_id: string;
          };
    },
    ...{
      id: string;
      label: string;
      /**
       * A catalog price tag, never a charge. Nothing derives, displays, or persists a cost in this version.
       */
      cost_relative: number;
      /**
       * @minItems 1
       */
      supported_efforts: [
        'low' | 'medium' | 'high' | 'xhigh' | 'max',
        ...('low' | 'medium' | 'high' | 'xhigh' | 'max')[],
      ];
      capabilities?: string[];
      /**
       * Presentation-only: whether a future listing/wizard surface should suggest this entry by default. Absent means true, which is what every entry meant before this field existed. Gates no Procedure authoring or Run execution — a human may still explicitly bind a non-offered id.
       */
      offered?: boolean;
      /**
       * How this entry is answered. `replay` reads the objective-keyed answers a human wrote into the recorded-answers file; `agent-submission` reads a Case-bound submission an external coding agent made through the Continuity CLI, and requires its provenance; `anthropic-messages` makes one live call to the Anthropic Messages API with the stated wire model id. Absent means `replay`, which is what every 0.1.0 catalog meant.
       */
      answered_via?:
        | {
            channel: 'replay' | 'agent-submission';
          }
        | {
            channel: 'anthropic-messages';
            wire_model_id: string;
          };
    }[],
  ];
}
/**
 * A consumer-owned file of answers for `agent` steps. `answers` is keyed by the step's declared objective, written by hand by a human, and replayed by the recorded channel — which is why the catalog entry that replays it is named `recorded.no-model-invoked`. `submissions` is written by `continuity agent submit`, the one Continuity-owned command that writes this file, on behalf of an external coding agent: Case-bound, carrying provenance, and never overwritten silently. A submission is consumer input, not product truth — it emits no ledger event; the Run that consumes it records what was used.
 */
export interface RecordedAnswers {
  schema_version: '0.1.0' | '0.2.0';
  answers: {
    [k: string]: AgentAnswer;
  };
  /**
   * Answers submitted by an external coding agent, keyed by the Case id they are bound to and then by the step's declared objective. A Run consumes a submission only for the Case it was bound to: two Cases running the same Procedure share one objective string, and an answer selected for one must never silently serve the other.
   */
  submissions?: {
    [k: string]: {
      [k: string]: {
        answer: AgentAnswer;
        provenance: AnswerProvenance1;
      };
    };
  };
}
/**
 * Who supplied an externally answered step's answer. The reported model id is the submitter's own claim: Continuity cannot verify what model an external agent ran, and every surface that shows it says 'reported, not verified'. Trust in the answer comes from the grounding Check, not from this block.
 */
export interface AnswerProvenance1 {
  submitted_by: string;
  reported_model_id: string;
  submitted_at: string;
}
/**
 * Review-draft shared structured explanation for Studio, CLI, and read-only MCP inspection. 0.4.0 carries durable Run resumption (ADR-0034 D-O): `resumes_run_id` names the interrupted Run this attempt continues, and a step may carry `replayed_from` saying it was not performed here. Both are optional and purely additive; the never-emitted, undescribed Stage-0 `prior_run_id` is replaced by the first of them. 0.5.0 adds one optional string to a step, `publication_note` (ADR-0036 D-F): how much of what a person is being asked to review was verified, derived from the record for every surface that renders a published candidate. It is a note beside the three rows and never a fourth row — a publish step renders three facts, and it still renders three. 0.6.0 adds one optional object to a step, `details` (ADR-0050): the step's own facts, discriminated on `kind`, one variant per executor kind. Until it existed those facts travelled as sentences and one surface read them back out by their labels; a fact now travels as a fact, and prose is what a renderer makes of it. It is purely additive, so every 0.3.0, 0.4.0 and 0.5.0 document is still exactly what it was and still validates here.
 *
 * WHY `schema_version` IS AN ENUM. From 0.6.0 this schema states what it ACCEPTS, and `CURRENT_RUN_EXPLANATION_VERSION` states what this runtime WRITES — the same separation `event-envelope.schema.json` has always had. Those two sentences were one until 2026-07-31, expressed as a `const`, which meant every version this product had ever emitted became unreadable the moment the next one shipped. The retired shape — one fused `status`, before ADR-0024 D-C split it into two facts — is `run-explanation-through-0-2.schema.json`: decoded, never written.
 *
 * 0.7.0 adds one optional object to a delegation step's details, `candidate` (ADR-0057 D-D): the identity of the candidate the delegation recorded, which the envelope has carried since 0.10.0 and no surface had said. 0.8.0 adds one more, `worker_model` (ADR-0058 D-I): the tier and the effort the reviewed binding declared and the runner supplied. It is stated in the recorded register and under wording rule 19 — a surface names what was **requested**, never what ran, and never prints the catalog entry's own label, which describes an answer channel that is not in play. Both are purely additive, and absence travels: a document written before either existed carries neither, which is the honest answer rather than a gap a decoder fills.
 */
export interface RunExplanation {
  schema_version: '0.3.0' | '0.4.0' | '0.5.0' | '0.6.0' | '0.7.0' | '0.8.0';
  signal_id: string;
  case_id: string;
  run_id: string;
  /**
   * How the attempt ended. Two facts are reported as two: nothing here re-fuses them into a single status word (ADR-0024 D-C).
   */
  execution: 'pending' | 'succeeded' | 'failed' | 'interrupted';
  /**
   * What the declared Checks said, `pending` when they never ran.
   */
  verification: 'pending' | 'passed' | 'failed';
  source_revision?: SourceRevision1;
  attempt: number;
  /**
   * The interrupted Run this attempt continues (ADR-0034 D-C, D-O). It replaces the Stage-0 `prior_run_id`, which nothing had ever emitted and which carried no description at all — leaving two fields that almost mean the same thing is precisely what this contract refuses. Absent means this Run began from nothing.
   */
  resumes_run_id?: string;
  decision: {
    id: string;
    kind: string;
    status: string;
    target: {
      type: string;
      id: string;
    };
    basis: {
      id: string;
      version: string;
    };
    /**
     * @minItems 1
     */
    scope: [string, ...string[]];
    requested_by: string;
    requested_at: string;
    actor?: string;
    decided_at?: string;
    summary: string;
    reason_code: string;
  };
  procedure: {
    id: string;
    version: string;
  };
  trace_id: string;
  correlation_id: string;
  causation_id: string;
  capture_policy: 'minimal' | 'standard' | 'diagnostic';
  completion_conditions: {
    id: string;
    statement: string;
    check_ids: string[];
  }[];
  timeline: {
    event_id: string;
    at: string;
    kind: string;
    title: string;
    detail: string;
    signal_id: string;
    case_id: string;
    run_id: string;
    procedure_id: string;
    procedure_version: string;
    decision_id: string;
    step_id?: string;
    check_id?: string;
    trace_id: string;
    correlation_id: string;
    causation_id: string;
    reason_code?: string;
  }[];
  steps: {
    step_id: string;
    title: string;
    executor: string;
    status: string;
    action: string;
    duration_ms?: number;
    retry?: number;
    /**
     * This step was not performed by this Run: its answer was replayed from the named Run's record, at the position it held there (ADR-0034 D-H). Absent on every step this Run actually ran. A carried answer is never a carried verification — every Check is re-evaluated by the Run that reports it.
     */
    replayed_from?: {
      run_id: string;
      step_index: number;
    };
    check_id?: string;
    bounded_output?: string;
    /**
     * How much of what a person is being asked to review was actually verified (ADR-0036 D-F). Present only on a publish step whose effect was recorded; derived from `publication_result.observed`, stored nowhere, and identical in wording to the paragraph the pull-request body carries. It answers one question — is the diff a reader is shown the change that was verified? — and never states what a provider's page will list, because a pull request pins its own comparison point and renders on its own rules.
     */
    publication_note?: string;
    details?: RunExplanationStepDetails;
    effect_ids: string[];
    execution?: {
      model: {
        id: string;
        label: string;
        cost_relative: number;
      };
      effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
      selected_by?: 'human' | 'policy' | 'agent-proposed';
      /**
       * The Model Catalog version that resolved this execution's channel. Absent on every execution recorded before this field existed; absence is not an error.
       */
      catalog_version?: string;
      escalated?: boolean;
      justification: string;
      composed_context?: {
        recipe_of?: string;
        objective: string;
        scope_area_ids: string[];
        packs: {
          id: string;
          layer: 'core' | 'extension' | 'project';
          summary?: string;
        }[];
        included: {
          type: string;
          label: string;
          bytes: number;
          area_id?: string;
        }[];
        excluded: {
          label: string;
          reason: string;
        }[];
        est_tokens: number;
        rationale: string;
      };
      redaction: {
        sanitized: true;
        contains_model_reasoning: false;
        authored_text: {
          field: string;
          authored_by: 'human' | 'system';
        }[];
      };
    };
  }[];
  checks: {
    result_id: string;
    check_id: string;
    version: string;
    name: string;
    status: string;
    completion_condition_ids: string[];
    proof: {
      id: string;
      digest: string;
      availability: string;
      sanitized: boolean;
      truncated: boolean;
    }[];
    duration_ms: number;
    reason_code: string;
    feedback_signal_id?: string;
  }[];
  effects: {
    effect_id: string;
    type: string;
    summary: string;
    reversible: boolean;
    files?: string[];
  }[];
  failures: {
    code: string;
    category: string;
    message: string;
    retryable: boolean;
    step_id: string;
  }[];
  reason_codes: string[];
  /**
   * Optional since 0.2.0. A surface that implements no FeedbackGuard omits this object entirely rather than reporting limits nothing enforces (ADR-0009).
   */
  feedback_safety?: {
    origin_run_id: string;
    feedback_depth: number;
    maximum_depth: number;
    deduplication_window: string;
    rate_limit: string;
    circuit_breaker: 'closed' | 'open';
    mutation_authority: false;
  };
  diagnostics: {
    bundle_available: boolean;
    required_truth_record_count: number;
    optional_telemetry_record_count: number;
    expires_at: string | null;
    redaction_count: number;
    truncated_record_count: number;
    payload_limit_bytes: number;
    verbosity_changes_truth: false;
  };
}
/**
 * What the reviewed bound command did. `status` beside it says whether the step passed; these say why, and until 0.6.0 the exit code reached a reader only inside a sentence in `failures[]`.
 */
export interface RunExplanationCommandDetails {
  kind: 'command';
  /**
   * What the process exited with. `null` when it was killed by a signal or never produced one — an absence stated rather than a zero invented.
   */
  exit_code?: number | null;
  /**
   * Whether the reviewed timeout for this binding was exceeded. Reviewed bounds are a Profile fact; this is what happened against them.
   */
  timed_out: boolean;
  /**
   * Whether the evidence store still holds this step's output. Computed from the store as it is now, never rewritten into history: in a fresh clone the payload is absent, and `bounded_output` is then absent too while the recorded Check result stands unchanged.
   */
  output_retained: boolean;
  /**
   * Which tree it ran in. Absent means the consumer's own, which is the ordinary case; `delegated-workspace` means the clone a delegation step left behind.
   */
  workspace?: 'delegated-workspace';
}
/**
 * What the runner OBSERVED of a delegated worker, and none of it is what the worker said about itself. The Brief is system-input and never system-output (ADR-0025 D-B); the worker's own stdout is Proof and is read by nothing. Until 0.6.0 every field here was a sentence in `bounded_output` above the patch, which is exactly the shape that invites a later surface to read it back.
 */
export interface RunExplanationDelegationDetails {
  kind: 'delegation';
  /**
   * The reviewed bound command the worker ran as. A human accepted the binding and its bounds; nothing here is a path or a command line.
   */
  worker_ref: string;
  /**
   * The Brief the worker was given, by identity and by the digest the acceptance pinned. Its text is not here: what was accepted is bytes a person read, and the digest is what binds them.
   */
  brief: {
    brief_id: string;
    version: string;
    digest: string;
  };
  /**
   * What the worker exited with. An observation, which decided nothing: a Check decides.
   */
  exit_code?: number | null;
  timed_out: boolean;
  /**
   * Whether the evidence store still holds the observed diff. Computed from the store as it is now, never rewritten into history: in a fresh clone the payload is absent, `bounded_output` is absent with it, and this is what says so. Until 0.6.0 the absence was a sentence inside the rendering, which is exactly the kind of fact that falls out of a readout when the rendering changes.
   */
  patch_retained: boolean;
  /**
   * The standalone clone the worker ran in, and the one thing this product refuses to overstate about it.
   */
  workspace: {
    /**
     * The revision the clone was made from, and the candidate commit's only parent.
     */
    base_revision: string;
    /**
     * Workspace isolation, and not a security boundary: the worker ran under the operator's own OS user and nothing confined it. A closed value rather than a sentence, so a renderer states the whole qualification and cannot compress it into a chip.
     */
    isolation: 'workspace-not-security';
  };
  /**
   * The shape of the change, as the RUNNER measured it against the revision the clone was made from. The worker was never asked what it changed. The patch itself is the evidence payload in `bounded_output`.
   */
  diff: {
    files_changed: number;
    insertions: number;
    deletions: number;
    /**
     * Whether the changed-path list the record carries hit its bound. Stated, so a reader never mistakes a bounded list for a complete one.
     */
    paths_truncated: boolean;
  };
  /**
   * Whether the consumer's own repository was unchanged while the worker ran, and how many paths the observation excluded. Runner-observed, and the Run is failed on it when it is false.
   */
  boundary: {
    unchanged: boolean;
    excludes: number;
  };
  /**
   * What the reviewed binding ASKED FOR, and what the runner supplied (ADR-0058 D-I). It mirrors `delegation_result.worker_model`, on the envelope since 0.12.0 and the authoritative copy; this is the explanation's reading of it, added at 0.8.0 and derived from nothing else. OPTIONAL, and the absence travels: a binding that declared no model carries none, and a document written before 0.8.0 carries none.
   *
   * Wording rule 19 governs every surface that renders it. It says the tier and the effort were **requested**; it never says the worker used them, ran on them, or was that model, and it never labels them "reported" — nothing reported anything. It never prints the catalog entry's own `label`, which describes an answer channel — a live call billed to an API account — that is not in play: a delegated worker is billed to its own subscription and makes no such call, so printing the label would make the product lie.
   *
   * The reason the person wrote for the binding is not here, for the same reason it is not in the record: it belongs to the Profile, where it was reviewed.
   */
  worker_model?: {
    /**
     * The tier a human accepted on the binding — a tier, never a generation.
     */
    catalog_id: string;
    effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
    /**
     * The concrete model id the runner put in the worker's environment, read from the record rather than re-derived from whichever catalog this build ships.
     */
    wire_model_id: string;
  };
  /**
   * The candidate identity this delegation recorded, when it made one (ADR-0057 D-D). It mirrors `delegation_result.candidate`, on the envelope since 0.10.0 and the authoritative copy; this is the explanation's reading of it, added at 0.7.0 and derived from nothing else. OPTIONAL, and the absence travels: a delegation that made no candidate carries none, and a document written before 0.7.0 carries none — absence is the honest answer, never a gap a decoder fills. The identity is shown as a FACT in the recorded register; it is never a second place a surface derives a continuation offer from, because resumability is decided by one module (ADR-0050 D-H). The artifact's bytes never appear anywhere; the digest is what names them.
   */
  candidate?: {
    /**
     * The first Run of this attempt's continuation chain, whose identity the candidate ref is a pure function of (ADR-0039 D-G).
     */
    origin_run_id: string;
    /**
     * The candidate commit: the observed tree, with the clone's base revision as its only parent.
     */
    commit: string;
    /**
     * The reserved ref this candidate is published under, a pure function of `origin_run_id`.
     */
    ref: string;
    /**
     * SHA-256 of the durable artifact's bytes, which is also its file name under `.continuity/candidates/`.
     */
    artifact_digest: string;
  };
}
/**
 * What shape the answer was asked for, and whether the answer itself is still retained. The answer is the evidence payload in `bounded_output`; no prompt, no reasoning channel and no model text reaches this object, because none is ever requested or stored.
 */
export interface RunExplanationInferenceDetails {
  kind: 'inference';
  /**
   * The declared answer shape this step was bound to. A recorded answer that no longer matches it is what refuses a continuation by name, and until 0.6.0 no surface said what the shape was.
   */
  answer_ref: string;
  answer_retained: boolean;
}
/**
 * The recorded Check result this step produced. The step's `check_id` names WHICH Check; this names WHICH RESULT, and the result is the entry in `checks[]` that carries the Proof.
 */
export interface RunExplanationCheckDetails {
  kind: 'check';
  result_id: string;
}
/**
 * An effect's three facts, kept as three and kept structural (ADR-0029 D-F): what was authorized, what was attempted, and what the provider ANSWERED. It mirrors `event-run-step-completed.schema.json`'s `publication_result`, which is the authoritative copy; this is the explanation's reading of it and is derived from nothing else.
 *
 * Two differences from the record, both deliberate. The per-half DURATIONS are not here: a timing is operational telemetry and this plane is explanation, and the step's own `duration_ms` is the one timing an explanation carries. And a publish step carries no `bounded_output` at all — there was never an evidence payload under it, which is precisely why the version before this one used that field to transport these facts as three labelled lines.
 */
export interface RunExplanationPublishDetails {
  kind: 'publish';
  /**
   * What was authorized and resolved, before anything was attempted.
   */
  intent: {
    decision_id: string;
    grant: string;
    provider: string;
    container: string;
    host: string;
    ref: string;
    base_branch: string;
    diff_digest: string;
    commit: string;
  };
  /**
   * What was attempted, and how each half ended. An unattempted half carries none of the fields that describe an attempt.
   */
  act: {
    push: {
      attempted: boolean;
      refspec?: string;
      /**
       * What git's exit code claimed. It is a claim; `observed.remote_ref_sha` is the observation.
       */
      reported_success?: boolean;
      detail?: string;
    };
    pull_request: {
      attempted: boolean;
      status?: number;
      detail?: string;
    };
  };
  /**
   * What the provider ANSWERED, read back rather than inferred.
   */
  observed: {
    /**
     * What the provider already held for this candidate identity BEFORE the act began (ADR-0047 D-D). Absent on a publication recorded before the arm observed before acting.
     */
    already_held?: {
      branch: 'absent' | 'matching' | 'conflicting';
      pull_request: 'absent' | 'matching' | 'conflicting' | 'unobserved';
    };
    remote_ref_sha: string | null;
    pull_request: {
      number: number;
      state: string;
      url: string;
    } | null;
    /**
     * What the base branch held when the candidate was pushed. Absent on a record written before the observation existed, and an absence is never a zero.
     */
    base_branch?: {
      sha: string | null;
      contains_base_revision: boolean | null;
      commits_not_on_base_branch: number | null;
    };
  };
}
/**
 * The retired explanation shape, DECODED AND NEVER WRITTEN — the same standing `case-through-0-3.schema.json` and `run-through-0-3.schema.json` have (ADR-0024 D-C). It carries one fused `status` where every version from 0.3.0 carries two facts, `execution` and `verification`, because "how the attempt ended" and "what the declared Checks said" are different questions and one word could not answer both.
 *
 * It is the bytes as they shipped, taken from this repository's own history rather than re-derived: 0.1.0 required a `feedback_safety` report from a runtime that implemented no FeedbackGuard, and 0.2.0 made it optional (ADR-0009). `prior_run_id` is declared here because it was declared then; nothing ever emitted it, which is why the current schema could drop it without making a single real document unreadable (ADR-0034 D-O).
 *
 * WHY THIS FILE EXISTS AT ALL. An explanation is derived at read time and persisted nowhere, so unlike an event there are no old bytes of it on this machine. There may be old bytes on somebody else's: this is the contract Studio, the CLI and read-only inspection share, and a third party may still hold a document it wrote. Making that document unreadable is what `consolidation-program.md` §7 forbids, and this is the file that stops it.
 */
export interface RunExplanationThrough02 {
  schema_version: '0.1.0' | '0.2.0';
  signal_id: string;
  case_id: string;
  run_id: string;
  /**
   * The fused Run status of the first epoch: `running`, `complete`, `failed` or `interrupted`. Decoded into `execution` and `verification` by the same mapping `projection.ts` applies to a first-epoch Run record — `complete` meant the attempt succeeded AND the declared Checks passed, and it is read as both.
   */
  status: string;
  attempt: number;
  prior_run_id?: string;
  decision: {
    id: string;
    kind: string;
    status: string;
    target: {
      type: string;
      id: string;
    };
    basis: {
      id: string;
      version: string;
    };
    /**
     * @minItems 1
     */
    scope: [string, ...string[]];
    requested_by: string;
    requested_at: string;
    actor?: string;
    decided_at?: string;
    summary: string;
    reason_code: string;
  };
  procedure: {
    id: string;
    version: string;
  };
  trace_id: string;
  correlation_id: string;
  causation_id: string;
  capture_policy: 'minimal' | 'standard' | 'diagnostic';
  completion_conditions: {
    id: string;
    statement: string;
    check_ids: string[];
  }[];
  timeline: {
    event_id: string;
    at: string;
    kind: string;
    title: string;
    detail: string;
    signal_id: string;
    case_id: string;
    run_id: string;
    procedure_id: string;
    procedure_version: string;
    decision_id: string;
    step_id?: string;
    check_id?: string;
    trace_id: string;
    correlation_id: string;
    causation_id: string;
    reason_code?: string;
  }[];
  steps: {
    step_id: string;
    title: string;
    executor: string;
    status: string;
    action: string;
    duration_ms?: number;
    retry?: number;
    check_id?: string;
    bounded_output?: string;
    effect_ids: string[];
    execution?: {
      model: {
        id: string;
        label: string;
        cost_relative: number;
      };
      effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
      selected_by?: 'human' | 'policy' | 'agent-proposed';
      /**
       * The Model Catalog version that resolved this execution's channel. Absent on every execution recorded before this field existed; absence is not an error.
       */
      catalog_version?: string;
      escalated?: boolean;
      justification: string;
      composed_context?: {
        recipe_of?: string;
        objective: string;
        scope_area_ids: string[];
        packs: {
          id: string;
          layer: 'core' | 'extension' | 'project';
          summary?: string;
        }[];
        included: {
          type: string;
          label: string;
          bytes: number;
          area_id?: string;
        }[];
        excluded: {
          label: string;
          reason: string;
        }[];
        est_tokens: number;
        rationale: string;
      };
      redaction: {
        sanitized: true;
        contains_model_reasoning: false;
        authored_text: {
          field: string;
          authored_by: 'human' | 'system';
        }[];
      };
    };
  }[];
  checks: {
    result_id: string;
    check_id: string;
    version: string;
    name: string;
    status: string;
    completion_condition_ids: string[];
    proof: {
      id: string;
      digest: string;
      availability: string;
      sanitized: boolean;
      truncated: boolean;
    }[];
    duration_ms: number;
    reason_code: string;
    feedback_signal_id?: string;
  }[];
  effects: {
    effect_id: string;
    type: string;
    summary: string;
    reversible: boolean;
    files?: string[];
  }[];
  failures: {
    code: string;
    category: string;
    message: string;
    retryable: boolean;
    step_id: string;
  }[];
  reason_codes: string[];
  /**
   * Optional since 0.2.0. A surface that implements no FeedbackGuard omits this object entirely rather than reporting limits nothing enforces (ADR-0009).
   */
  feedback_safety?: {
    origin_run_id: string;
    feedback_depth: number;
    maximum_depth: number;
    deduplication_window: string;
    rate_limit: string;
    circuit_breaker: 'closed' | 'open';
    mutation_authority: false;
  };
  diagnostics: {
    bundle_available: boolean;
    required_truth_record_count: number;
    optional_telemetry_record_count: number;
    expires_at: string | null;
    redaction_count: number;
    truncated_record_count: number;
    payload_limit_bytes: number;
    verbosity_changes_truth: false;
  };
}
/**
 * The document `continuity inspect signal --format json` prints and the Studio snapshot composes from (ADR-0055 D-B). Derived at read time from the accepted Signal record and persisted nowhere: it is the record's fields plus the labels every surface owes an external reference (ADR-0028 D-J). Born versioned at 0.1.0; nothing ever re-reads this document, so there is no historical shape to accept and `schema_version` is a const.
 */
export interface SignalInspection {
  /**
   * One version, the one this runtime writes. A derived document nothing decodes back needs no version range and no decoder (ADR-0055 D-B).
   */
  schema_version: '0.1.0';
  signal_id: string;
  /**
   * The id carried by the submitted envelope, kept as provenance.
   */
  envelope_id: string;
  envelope_digest: string;
  type: string;
  source: string;
  subject: string;
  summary: string;
  fingerprint: string;
  mutation_authority: false;
  received_at: string;
  correlation_id: string;
  causation_id: string;
  trace_id: string;
  evidence_refs: string[];
  external_ref?: ExternalRef;
  /**
   * The labels every surface owes an external reference (ADR-0028 D-J): which field is the identity, which are mutable display values, and that a title is observed rather than accepted scope. Present exactly when `external_ref` is; the labels travel with the data so no reader can mistake a tracker's current words for what a person agreed to.
   */
  external_ref_note?: {
    item_id: string;
    container: string;
    display_key: string;
    summary: string;
    authority: string;
  };
}
/**
 * The document `continuity inspect case --format json` prints and the Studio snapshot composes from (ADR-0055 D-B). Derived at read time from the ledger and persisted nowhere: the Case record with its two current facts, the Runs and Decisions that name it, what the latest acceptance permits, every Procedure its Runs were bound to with where its authority came from, and each recorded agent answer with its provenance labels. Born versioned at 0.1.0; nothing ever re-reads this document, so there is no historical shape to accept and `schema_version` is a const. 0.2.0 adds `intended_procedure` (ADR-0060 D-B, D-I): the Procedure this Case's author meant its first Run to use, as the ledger recorded it at case.opened. The const moves because the document's shape does; there is still no decoder and no range, and this is the field's whole answer to "is this a control wearing a schema's clothes?" — a project that never opens Studio can ask this document a question it could not ask before (D-K).
 */
export interface CaseInspection {
  /**
   * One version, the one this runtime writes. A derived document nothing decodes back needs no version range and no decoder (ADR-0055 D-B).
   */
  schema_version: '0.2.0';
  case_id: string;
  title: string;
  intended_outcome: string;
  /**
   * Whether a human has accepted this Case, as the projection holds it now.
   */
  acceptance: 'proposed' | 'accepted';
  /**
   * Whether the Case is still open, as the projection holds it now.
   */
  lifecycle: 'open' | 'completed';
  /**
   * @minItems 1
   */
  signal_ids: [string, ...string[]];
  /**
   * @minItems 1
   */
  completion_conditions: [
    {
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    },
    ...{
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    }[],
  ];
  created_at: string;
  created_by: string;
  acceptance_decision_id?: string;
  /**
   * The Procedure this Case's author meant its first Run to use, as the ledger recorded it at case.opened (ADR-0060 D-B). Absent means the Case names none, which is the ordinary case and every Case opened before increment 37. It is an intention and never a binding: it decides nothing about the Checks that complete this Case, and once any Run has bound a Procedure that Run is what names the one a next attempt uses (D-C). Not digest-pinned, deliberately.
   */
  intended_procedure?: {
    procedure_id: string;
    version: string;
  };
  run_ids: string[];
  decision_ids: string[];
  /**
   * Set only by `case.completed`; `null` while the Case is open. Attention is derived, never stored.
   */
  completion: {
    at: string;
    verified_by: string[];
  } | null;
  /**
   * Derived from the latest Run and deliberately not a third state: it is a reason, and it names the Run it came from so a reader can go and look (ADR-0024 D-C).
   */
  attention: {
    run_id: string;
    at: string;
    /**
     * The reason the latest ended Run left this Case needing a person. Recorded reason codes are constrained by the event envelope; this document reports what the projection derived, verbatim.
     */
    reason_code: string;
    summary: string;
  } | null;
  /**
   * What the latest acceptance permits, in the words it was granted with (ADR-0029 D-B), and whether a Run has used it — derived from the ledger, never stored (ADR-0030 D-H). `null` when the latest acceptance carries no grant, which is the ordinary case.
   */
  publish_grant: {
    decision_id: string;
    provider: 'github';
    container: string;
    scope_entry: string;
    permits: string;
    standing: string;
    spent_by_run_id: string | null;
  } | null;
  /**
   * Every Procedure a Run of this Case was bound to, with where its authority came from. A consumer-owned definition names its acceptance, because a project Procedure runs on the authority of a Decision a human recorded on a day.
   */
  procedures: {
    id: string;
    version: string;
    digest: string;
    provenance: 'project' | 'product';
    provenance_note: string;
    accepted_at: string | null;
    acceptance_decision_id: string | null;
  }[];
  /**
   * Provenance display for every recorded inference answer (ADR-0017): who answered as the current catalog describes it, what the submitting agent reported unverified, what was requested advisorily, and which catalog version resolved it. The labels travel with the data, so no surface can show a reported model as a verified one.
   */
  agent_answers: {
    run_id: string;
    step_id: string;
    answered_by: {
      id: string;
      label: string;
    };
    provenance: {
      submitted_by: string;
      reported_model_id: string;
      reported_model_note: string;
      submitted_at: string;
    } | null;
    requested: {
      catalog_id: string;
      effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
      note: string;
    } | null;
    catalog_version: {
      version: string;
      note: string;
    } | null;
  }[];
}
