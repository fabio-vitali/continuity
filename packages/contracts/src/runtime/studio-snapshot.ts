/**
 * The Studio snapshot: **one payload, two renderings** (ADR-0031 D-E).
 *
 * This is deliberately **not** a public JSON Schema and **not** a versioned
 * contract. Every part of it is assembled from records that already have
 * canonical schemas, and the envelope around them has exactly one consumer,
 * which ships in the same binary. If a second consumer ever appears — an MCP
 * resource, a second renderer, anything outside this repository reading it —
 * that is the moment it earns a schema and a version. Until then a schema would
 * be a contract with itself.
 *
 * The shape is `snake_case` because it is exchanged JSON: `continuity studio
 * --format json` prints exactly this document, and `continuity studio` inlines
 * exactly this document into the page it writes.
 *
 * **Three registers** run through it, and the field names say which
 * (ADR-0031 D-G). A fact is `recorded` (it is in the ledger), `observed`
 * (something outside the product said it), or `derived` (this query or the page
 * computed it from those two). Nothing on the page may flatten one into
 * another, which is why the distinction is carried in the payload rather than
 * left to a component.
 */

/** Which register a fact belongs to. Every claim on the page carries one. */
export type StudioRegister = 'recorded' | 'observed' | 'derived';

/**
 * What the snapshot is, said in the payload so the page cannot forget to say
 * it: a still picture of the record at one moment, refreshed only by running
 * the command again.
 */
export interface StudioSnapshotHeader {
  readonly generated_at: string;
  readonly continuity_version: string;
  /** Derived: how many accepted transitions this reading replayed. */
  readonly event_count: number;
  /** The line that produces a newer one. There is no other refresh. */
  readonly refresh_command: string;
  /** Rule 10, in the payload: nothing here may read as live. */
  readonly snapshot_note: string;
  /**
   * Rule 12, in the payload: `--actor` is a display claim Continuity does not
   * authenticate, and this sentence travels with every actor the page shows.
   */
  readonly actor_note: string;
}

export interface StudioFact {
  readonly fact_id: string;
  readonly kind: string;
  readonly value: string;
  readonly source: string;
  readonly confidence: number;
  readonly method: string;
}

/** A reviewed bound command, with the bounds a human approved. */
export interface StudioCommand {
  readonly name: string;
  readonly argv: readonly string[];
  readonly timeout_ms: number;
  readonly max_output_bytes: number;
  /**
   * The reviewed environment list. It names variables and never values:
   * Continuity reads none of them and records none of them.
   */
  readonly env_allowlist: readonly string[];
  /** `test` is the one role-named binding; everything else is a named binding. */
  readonly role: 'test' | 'bound';
}

/** A Procedure a Run of some Case was bound to, with where its authority came from. */
export interface StudioProcedure {
  readonly id: string;
  readonly version: string;
  readonly digest: string;
  readonly provenance: 'project' | 'product';
  readonly provenance_note: string;
  readonly accepted_at: string | null;
  readonly acceptance_decision_id: string | null;
}

/**
 * A Brief a human accepted, with what the acceptance pinned (ADR-0032 D-I).
 *
 * Accepting a Brief records that a person read these exact bytes and pinned
 * their digest; it says nothing about the work being reviewed, approved or done
 * (rule 11). The Brief loads at Run time only while the file still hashes to
 * `digest`, and an edit refuses by name exactly as a drifted Procedure does.
 */
export interface StudioBrief {
  readonly id: string;
  readonly version: string;
  readonly provenance: 'project';
  readonly provenance_note: string;
  readonly digest: string;
  readonly bytes: number;
  readonly accepted_at: string;
  readonly acceptance_decision_id: string;
}

export interface StudioProject {
  readonly project_name: string;
  readonly mode: string;
  readonly profile_id: string;
  readonly profile_digest: string;
  readonly accepted_at: string;
  readonly accepted_by: string;
  readonly decision_id: string;
  readonly facts: readonly StudioFact[];
  readonly commands: readonly StudioCommand[];
  readonly procedures: readonly StudioProcedure[];
  readonly briefs: readonly StudioBrief[];
}

/**
 * Where an observed Signal came from. `item_id` is the identity and the whole
 * fingerprint; `container` and `display_key` are mutable display values, and
 * the summary is the title **as observed**, never accepted scope (rule 9).
 */
export interface StudioExternalRef {
  readonly provider: string;
  readonly item_id: string;
  readonly container: string;
  readonly display_key: string;
  readonly url: string;
  readonly identity_note: string;
  readonly mutability_note: string;
  readonly authority_note: string;
}

export interface StudioSignal {
  readonly signal_id: string;
  readonly type: string;
  readonly source: string;
  readonly subject: string;
  /** Observed: the words the ask arrived with. */
  readonly summary: string;
  readonly received_at: string;
  readonly fingerprint: string;
  readonly external_ref: StudioExternalRef | null;
  /** Invariant 3, said where a reader is looking at an ask. */
  readonly authority_note: string;
  readonly deduplication_note: string;
}

export interface StudioCompletionCondition {
  readonly id: string;
  readonly statement: string;
  readonly check_ids: readonly string[];
}

/** Derived, never a Case state (rule 4). It names the Run it came from. */
export interface StudioAttention {
  readonly run_id: string;
  readonly at: string;
  readonly reason_code: string;
  readonly summary: string;
}

export interface StudioPublishGrant {
  readonly decision_id: string;
  readonly provider: string;
  readonly container: string;
  readonly scope_entry: string;
  readonly permits: string;
  /** Derived from the ledger: a grant authorises ONE published candidate. */
  readonly standing: 'standing' | 'spent';
  readonly standing_detail: string;
  readonly spent_by_run_id: string | null;
}

/**
 * A command line the page prints for a person to type (ADR-0031 D-H). The page
 * proposes; the person authorizes, at a terminal.
 *
 * `complete` is the F5 discipline made checkable: a line is only marked
 * complete when it reproduces **every** input that shaped what it acts on. A
 * line that still needs a human choice is marked incomplete and says which
 * choice, rather than being printed as if it were runnable.
 */
export interface StudioNextCommand {
  readonly what: string;
  readonly command: string;
  readonly complete: boolean;
  readonly note: string;
}

export interface StudioDecision {
  readonly decision_id: string;
  readonly kind: string;
  readonly status: string;
  readonly scope: readonly string[];
  readonly requested_by: string;
  readonly requested_at: string;
  /** A display claim. See {@link StudioSnapshotHeader.actor_note}. */
  readonly actor: string;
  readonly decided_at: string;
  readonly summary: string;
  readonly reason_code: string;
}

export interface StudioCase {
  readonly case_id: string;
  readonly title: string;
  readonly intended_outcome: string;
  /** Recorded, and two facts stay two (rule 1). */
  readonly acceptance: string;
  readonly lifecycle: string;
  readonly created_at: string;
  /** A display claim. See {@link StudioSnapshotHeader.actor_note}. */
  readonly created_by: string;
  readonly signal_ids: readonly string[];
  readonly run_ids: readonly string[];
  readonly decision_ids: readonly string[];
  readonly completion_conditions: readonly StudioCompletionCondition[];
  readonly completion: { readonly at: string; readonly verified_by: readonly string[] } | null;
  readonly attention: StudioAttention | null;
  readonly publish_grant: StudioPublishGrant | null;
  /** The Decisions this snapshot can show in full: those a Run cited. */
  readonly decisions: readonly StudioDecision[];
  readonly next_command: StudioNextCommand | null;
}

/**
 * Recorded and **not compared** (rule 3). No surface prints the "verified at X;
 * current tree differs" sentence yet, and Studio does not become the first.
 * `untracked` is the record's own explicit statement that the workspace was not
 * a git repository — never a silent absence.
 */
export interface StudioSourceRevision {
  readonly head: string | null;
  readonly dirty: boolean | null;
  readonly untracked: boolean;
  readonly note: string;
}

/**
 * A publish step's three facts, rendered as three (rule 6). The lines are the
 * runtime's own; `confirmed` is **derived from the Case's grant**, not parsed —
 * a grant is spent by an observation, so a Run that spent it is a Run whose
 * push the provider confirmed.
 */
export interface StudioPublishFacts {
  readonly intent: string;
  readonly act: string;
  readonly observed: string;
  readonly confirmed: boolean;
  readonly confirmation_note: string;
  readonly merge_note: string;
  readonly review_note: string;
}

export interface StudioStepExecution {
  readonly model_id: string;
  readonly model_label: string;
  readonly effort: string;
  readonly selected_by: string;
  readonly catalog_version: string | null;
  readonly justification: string;
  readonly objective: string;
  readonly rationale: string;
  readonly est_tokens: number;
  readonly contains_model_reasoning: false;
}

export interface StudioStep {
  readonly step_id: string;
  readonly title: string;
  readonly executor: string;
  /** Observed for a command or a delegation; never a verification (rule 5). */
  readonly status: string;
  readonly action: string;
  readonly duration_ms: number;
  readonly check_id: string | null;
  readonly bounded_output: string | null;
  readonly execution: StudioStepExecution | null;
  readonly publish: StudioPublishFacts | null;
  /** Rule 8: the whole sentence, never a chip reading "isolated". */
  readonly isolation_note: string | null;
}

export interface StudioProofReference {
  readonly id: string;
  readonly digest: string;
  readonly availability: string;
  readonly sanitized: boolean;
  readonly truncated: boolean;
}

/** The only thing that says "verified", and it names what it read (rule 2). */
export interface StudioCheck {
  readonly result_id: string;
  readonly check_id: string;
  readonly version: string;
  readonly name: string;
  readonly status: string;
  readonly completion_condition_ids: readonly string[];
  readonly proof: readonly StudioProofReference[];
  readonly duration_ms: number;
  readonly reason_code: string;
}

export interface StudioEffect {
  readonly effect_id: string;
  readonly type: string;
  readonly summary: string;
  readonly reversible: boolean;
}

export interface StudioFailure {
  readonly code: string;
  readonly category: string;
  readonly message: string;
  readonly retryable: boolean;
  readonly step_id: string;
}

export interface StudioTimelineEntry {
  readonly event_id: string;
  readonly at: string;
  readonly kind: string;
  readonly title: string;
  readonly detail: string;
  readonly step_id: string | null;
  readonly reason_code: string | null;
}

export interface StudioRunDiagnostics {
  readonly required_truth_record_count: number;
  readonly optional_telemetry_record_count: number;
  readonly redaction_count: number;
  readonly truncated_record_count: number;
  readonly verbosity_changes_truth: false;
}

export interface StudioRun {
  readonly run_id: string;
  readonly case_id: string;
  readonly signal_id: string;
  readonly case_title: string;
  readonly attempt: number;
  /** Recorded, and two facts stay two (rule 1). Never merged, ever. */
  readonly execution: string;
  readonly verification: string;
  readonly started_at: string;
  readonly procedure: { readonly id: string; readonly version: string };
  readonly source_revision: StudioSourceRevision | null;
  readonly decision: StudioDecision;
  readonly capture_policy: string;
  readonly trace_id: string;
  readonly completion_conditions: readonly StudioCompletionCondition[];
  readonly steps: readonly StudioStep[];
  readonly checks: readonly StudioCheck[];
  readonly effects: readonly StudioEffect[];
  readonly failures: readonly StudioFailure[];
  readonly timeline: readonly StudioTimelineEntry[];
  readonly diagnostics: StudioRunDiagnostics;
  readonly next_command: StudioNextCommand | null;
}

export interface StudioSnapshot {
  readonly snapshot: StudioSnapshotHeader;
  readonly project: StudioProject;
  readonly signals: readonly StudioSignal[];
  readonly cases: readonly StudioCase[];
  readonly runs: readonly StudioRun[];
}
