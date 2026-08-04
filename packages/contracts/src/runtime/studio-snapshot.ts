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
 * **Re-decided on 2026-08-04 rather than repeated, and it stays unfired**
 * (ADR-0063 D-8.10, from the first scheduled wide look's F11). The reason above
 * still holds: the local server is not a second consumer, it is the same
 * consumer over a different transport. And there is a **second reason, stronger
 * than the consumer count and carried in no record until now**: most of what
 * this payload holds is not data but **sentences composed in core** (ADR-0031
 * D-G) — `pending_note`, `none_pending`, `isolation_note`, `no_grant_note`,
 * `actor_note`, `presentation_note`, `reversibility_note`. The wording rules
 * that govern those sentences are **amended in place**, by design and by
 * repeated precedent: rule 7 in increment 40, rule 10 in 39, rules 13 and 14 in
 * 32, 33, 34, 37 and 38. **Versioning a payload whose fields are sentences would
 * put the wording rules under a compatibility contract**, which is the opposite
 * of how they are maintained and would make each amendment a breaking change.
 *
 * The **cost** is recorded honestly beside the reason rather than assumed away:
 * this file has essentially only grown, and increment 40 is the cheaper answer
 * to that growth — eleven fields and one type left it, because a field that
 * reaches no rendering is not a fact the page carries, and a proof in lane 5
 * now says so field by field.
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
  /**
   * Derived: how many accepted **events** this reading replayed.
   *
   * The accepted **transitions** that appended them are a different and smaller
   * number — one `append`, one line in the JSONL ledger — and no surface renders
   * it. This field carried the event count under the transitions' name until
   * `C04` (ADR-0043 D-D); the name, the type and the value are what they were,
   * and the word beside them on every surface is what changed.
   */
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
  /**
   * Derived (ADR-0033 D-L): how many things in this record await a person,
   * counted from the same {@link StudioNextCommand} derivation the views use.
   *
   * It is **one derived fact, not a destination**: the Attention listing stays
   * cut, with its trigger unchanged. A surface that can act must not hide what
   * it can act on, and that is the whole of what this number buys.
   */
  readonly awaiting_count: number;
  readonly awaiting_note: string;
  /**
   * The words the Runs view groups by (ADR-0062 D-4).
   *
   * They are in the payload rather than in the component because one of them is
   * a **qualification** and not a label: what `pending` is, and what it is not.
   * The sentences that stood in the component said the opposite — that a
   * `pending` Run was "active right now" and that the finished ones were held
   * back "from the ones still active" — and no rule, guard or test caught it,
   * because a claim invented in a renderer travels with nothing that could.
   */
  readonly run_grouping: StudioRunGrouping;
  /**
   * **Observed** (ADR-0062 D-5): whether a process held this project's run lock
   * at the moment this document was produced.
   *
   * It is the first fact on the page that can change **without the record
   * changing at all**, which is why rule 10's amendment exists and why it
   * carries its own moment rather than borrowing {@link generated_at}. One
   * `inspect()` inside the one document build: no timer, no watcher, no second
   * reading.
   *
   * **What it is not, and the payload's own sentences say all of it.** It is a
   * fact about the **project**, never about a Run — the run lock names a pid, a
   * moment, a host and a command, and no Run id — so pairing it with any
   * particular Run would be inference. A live pid is not proof a Run's own
   * process survived: pid reuse after a crash is the residual the product
   * already names. And reading this page records nothing and reclaims nothing.
   */
  readonly run_lock: StudioRunLock;
  /**
   * The four reason codes a Decision may carry, each with its meaning in words
   * (ADR-0033 D-E).
   *
   * They travel in the payload for the same reason every other sentence does:
   * a surface that offers a choice must offer it in the product's own words,
   * and a component that invented them would be a second product model with a
   * smaller vocabulary. The order is the canonical one; **none is a default**,
   * and a surface that pre-selected one would have removed the choice it is
   * pretending to offer.
   */
  readonly decision_reasons: readonly StudioDecisionReason[];
}

export interface StudioDecisionReason {
  readonly code: string;
  readonly meaning: string;
}

/**
 * How the Runs view separates what the record shows an ending for from what it
 * does not — in the record's own terms, and in nobody's terms about **now**
 * (ADR-0062 D-4).
 *
 * **Only `pending_note` is a claim; the other three are labels.** That split is
 * deliberate: a label with a claim inside it is the shape the defect had, and a
 * count beside a bare noun cannot acquire one.
 */
export interface StudioRunGrouping {
  /** Derived: the heading over the Runs whose record carries no terminal event. */
  readonly pending_label: string;
  /**
   * What `pending` is and what it is not. It travels with the data for the
   * reason every other qualification does: a renderer cannot drop it by
   * forgetting it, and cannot replace it with a guess about what is executing.
   */
  readonly pending_note: string;
  /** Derived: the heading over the Runs whose record carries one. */
  readonly finished_label: string;
  /** What the page says when the record shows an ending for every Run it holds. */
  readonly none_pending: string;
}

/** What the run lock's own file recorded about whoever wrote it. */
export interface StudioRunLockHolder {
  readonly pid: number;
  /** When that process took the lock, as the lock file records it. */
  readonly taken_at: string;
  /** The operation it named. It is never a Run id, and never resolves to one. */
  readonly command: string;
  readonly host: string;
}

/**
 * One reading of this project's run lock, with the moment it was taken
 * (ADR-0062 D-5).
 *
 * **Three states, because the port has three answers.** `LockPort.inspect`
 * returns nothing, a holder whose process is alive, or a holder whose process
 * is gone — and the third is not the first: a lock file naming a process that
 * no longer exists is what a crashed Run leaves behind, and reporting it as
 * "nothing held it" would throw away the one fact that makes that state
 * visible.
 */
export interface StudioRunLock {
  /**
   * `none` — no lock file was there; `held` — one was, and its process was
   * running; `stale` — one was, and its process was not.
   */
  readonly state: 'none' | 'held' | 'stale';
  /** Absent exactly when {@link state} is `none`. */
  readonly holder: StudioRunLockHolder | null;
  /**
   * When the reading was taken. Rule 10, amended: an observation of something
   * outside the record carries its own moment, because it can change without
   * the record changing and a page that stated it bare would be stating a live
   * fact in a document about a moment that has passed.
   */
  readonly observed_at: string;
  /** What was read, in words, with its moment in the sentence. */
  readonly what: string;
  /**
   * What it does not mean: it names no Run, concludes nothing about what is
   * executing, and nothing about reading this page changes it.
   */
  readonly note: string;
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
  /**
   * The model tier and effort a human reviewed for this binding as a delegated
   * worker, and the reason they wrote (ADR-0058 D-I). Absent is the ordinary
   * case, and the `test` binding may never carry one.
   *
   * **Wording rule 19 governs how a page renders it**: the tier was
   * **requested** — Continuity puts it in the worker's environment and is not
   * the caller of the model — and no surface may say the worker used it, label
   * it "reported", or print the catalog entry's own label, which describes an
   * answer channel that is not in play.
   */
  readonly worker_model?: {
    readonly catalog_id: string;
    readonly effort: string;
    readonly justification: string;
  };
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
  /**
   * The act a surface that has controls may perform for this line, or `null`
   * when the line is **printed and never offered** (rule 14, ADR-0033 D-F).
   *
   * This is the whole write surface, and it is derived from the record rather
   * than chosen by a renderer: a browser can only send an act the record itself
   * already proposed. The served endpoint does not take the page's word for it
   * — it re-derives this same field from a freshly replayed ledger before
   * recording anything (D-E).
   *
   * An incomplete line is never an act, whatever this says: `complete` is
   * increment 18's finding F5, and a control that dropped one of its inputs
   * would be worse than a printed line that did.
   */
  readonly act: StudioActKind | null;
  /** Why this line is printed rather than offered, when {@link act} is null. */
  readonly printed_only_note: string | null;
  /**
   * The act's identity when {@link act} is `run-start` (ADR-0057 D-C): exactly
   * what the form echoes and nothing else. A fresh attempt names the Case and
   * the Procedure ref the record proposed; a continuation names the Run it
   * continues. The page constructs neither — both come from this derivation —
   * and the server re-derives the same fact freshly before starting anything.
   */
  readonly run_start?:
    | { readonly case_id: string; readonly procedure_ref: string; readonly resume_run_id: null }
    | { readonly case_id: null; readonly procedure_ref: null; readonly resume_run_id: string };
}

/**
 * The acts a surface with controls may perform (ADR-0055 D-C, ADR-0056 D-B,
 * ADR-0057 D-C). Increment 25 admitted one; increment 32 admitted four more on
 * the owner's recorded decision of 2026-08-01 — the three artefact
 * acceptances, whose cut trigger was fired by that selection, and Case
 * opening, which was never cut with one. Increment 33 admits Signal recording
 * structurally: the ask lives in a committed envelope file, and the page sends
 * only the act's identity. Increment 34 admits Run start on its fired trigger
 * — "the increment in which a resident process exists" — for exactly the
 * lines the record proposes whole and whose plan performs no provider write:
 * a Run that would publish stays a printed line, and so does a first Run,
 * whose Procedure a person names.
 *
 * **What is still not here, and why each is not here** — corrected in place on
 * 2026-08-04 (ADR-0062 D-3), because the sentence that stood here said all
 * three "keep their own trigger" and **two of the three never had one**:
 *
 * - **the publish grant** keeps its own trigger, unfired: entry 11's
 *   authentication story gaining a factor the OS user boundary does not already
 *   provide (ADR-0033);
 * - **binding selection** was cut **structurally** in ADR-0055 D-D and is a
 *   deliberate bound, not an unfired trigger (ADR-0061 D-5). Increment 38 ruled
 *   that and corrected the spec; it missed this sentence;
 * - **live updates of any kind** were cut **with a reason** in ADR-0031 D-A and
 *   are refused in three parts by ADR-0062 D-2. Only one of the three carries a
 *   trigger — an automatic whole-page refresh, cut with words written there for
 *   the first time and **not fired**; a page that updates parts of itself and a
 *   served-mode-only fact about the serving process are refused with none.
 */
export const STUDIO_ACT_KINDS = [
  'case-acceptance',
  'procedure-acceptance',
  'brief-acceptance',
  'profile-acceptance',
  'case-opening',
  'signal-recording',
  'run-start',
] as const;

/**
 * **The list above was a type, and a type cannot be counted** (ADR-0065 D-5).
 *
 * The acts were enumerated here and enumerated again, as prose, inside
 * `SERVED_SURFACE_CAN` — and a third time, as the `POST` half of
 * `STUDIO_ROUTES`, which ADR-0063 D-7 made the authority for both served counts
 * in every maintained document. **Nothing related any two of the three.** An
 * eighth act would have left the sentence both surfaces read silently short
 * while every instrument stayed green, which is exactly what happened to
 * `args.ts` when the count went from one to seven.
 *
 * So the union is **derived from a value** rather than declared beside one, and
 * an assertion in lane 5 relates that value to `STUDIO_ROUTES`'s `POST` entries
 * one to one. **`STUDIO_ROUTES` stays a literal array**: `doc-claims.test.ts`
 * reads it lexically, and deriving it would hand that instrument zero routes and
 * zero acts and turn every stated count in every document wrong.
 *
 * **The prose is not composed from this list, and that is a recorded cut**
 * (ADR-0065 D-5). What is kept is that an act cannot enter the route table
 * without entering this list, and cannot enter this list without a route.
 */
export type StudioActKind = (typeof STUDIO_ACT_KINDS)[number];

/**
 * A recorded Decision, as the page shows it.
 *
 * Until increment 40 it carried the request beside the decision — `requested_by`
 * and `requested_at` — and in all 73 Decisions this repository holds, each was
 * **byte-identical** to the field below it (ADR-0063 D-3). The one that is
 * rendered is rendered **with** the does-not-authenticate sentence rule 12
 * requires, and a second, unqualified actor claim beside a qualified one is
 * exactly what that rule exists to prevent.
 */
export interface StudioDecision {
  readonly decision_id: string;
  readonly kind: string;
  readonly status: string;
  readonly scope: readonly string[];
  /** A display claim. See {@link StudioSnapshotHeader.actor_note}. */
  readonly actor: string;
  readonly decided_at: string;
  readonly summary: string;
  readonly reason_code: string;
}

/**
 * The Procedure a Case's author meant its first Run to use, **shown whole**
 * (ADR-0060 D-F).
 *
 * ADR-0055 D-E's rule applied to a new target: the target is on the screen when
 * the choice is made. A person recording a Case's acceptance sees the id, the
 * version, whether the definition loads here, whether a Decision accepted it
 * and which, whether it mutates, and its steps by executor — the same shape the
 * committed-Procedure panel already renders, because it is the same question.
 *
 * Three of the fields are `null` or empty exactly when the definition does not
 * load: a page that guessed at a shape it could not read would be inventing the
 * thing a person is about to authorise.
 */
export interface StudioIntendedProcedure {
  readonly id: string;
  readonly version: string;
  /** Whether the definition loads at this revision. Recorded intention, observed resolution. */
  readonly resolves: boolean;
  /** Whether the project's own tree commits a definition at that exact id and version. */
  readonly committed: boolean;
  /** The Decision that accepted it at this exact version, or `null`. */
  readonly acceptance_decision_id: string | null;
  readonly accepted_at: string | null;
  /** `null` when the definition does not load here — never a guess. */
  readonly mutating: boolean | null;
  /** `null` when the definition does not load here. */
  readonly publishes: boolean | null;
  /** The definition's steps, whole; empty when it does not load. */
  readonly steps: readonly StudioProposedProcedureStep[];
  /** The register: an intention its author wrote down, and never a binding. */
  readonly note: string;
  /**
   * Load-bearing, and it travels with the data so a renderer cannot drop it:
   * accepting a Case that names a publishing Procedure **grants no publish**.
   */
  readonly no_grant_note: string;
}

export interface StudioCase {
  readonly case_id: string;
  readonly title: string;
  readonly intended_outcome: string;
  /**
   * What this Case's committed proposal named as the Procedure its first Run
   * should use, or `null` when it named none (ADR-0060 D-B). It is an
   * intention and never a binding: the Case has no Procedure, and once a Run
   * has bound one, that Run is what names the Procedure a next attempt uses.
   */
  readonly intended_procedure: StudioIntendedProcedure | null;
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
 * runtime's own.
 *
 * **The boolean this used to carry crossed as a sentence instead** (ADR-0065
 * D-9). `confirmed` was **derived from the Case's grant**, not parsed — a grant
 * is spent by an observation, so a Run that spent it is a Run whose push the
 * provider confirmed — and it was a real varying fact that **no rendering read**.
 * What is rendered is {@link confirmation_note}, the sentence composed from it,
 * which is the shape ADR-0063 D-2 decided for `reversible` on this same
 * interface. It passed the payload proof only because a test named it, which is
 * that proof's own stated bound working as designed: **the proof reports, and a
 * person decides.**
 */
export interface StudioPublishFacts {
  readonly intent: string;
  readonly act: string;
  readonly observed: string;
  /**
   * Whether the provider confirmed this push, **as a sentence** — the one
   * statement of a fact that used to be stated twice, once as a boolean nothing
   * read and once here.
   */
  readonly confirmation_note: string;
  readonly merge_note: string;
  readonly review_note: string;
  /**
   * Rule 17: how much of what a person is being asked to review was actually
   * verified. It is a **note beside the three rows and never a fourth row** —
   * rule 6 says three, and it stays three. `null` on a publication recorded
   * before the observation existed, which is a fact about the record and not a
   * zero. It never states what a provider's page will show.
   */
  readonly base_note: string | null;
  /**
   * Why the three rows are one block: the explanation was written before a
   * publish step carried its facts as facts (ADR-0050 D-G). `null` on every
   * record this product writes now. It is a statement about the record's
   * **version**, never about a parse that failed — nothing parses.
   */
  readonly predates_typed_facts: string | null;
  /**
   * Rule 7, amended: **whether the record marks this step's effect reversible**,
   * as a sentence (ADR-0063 D-2). Another **note beside the three rows and never
   * a fourth row** — rule 6 says three, and it stays three.
   *
   * It is here because nothing else said it. **Every `external-publication`
   * effect this repository's record holds carries `reversible: false`** — the
   * claim is the biconditional rather than a count, because a count in a comment
   * is the copy this increment exists to stop carrying. The page rendered a
   * published candidate's three facts
   * and never said the effect could not be undone, and neither did the CLI,
   * which reaches `effects` at all.
   *
   * **It is not `confirmed` in different words**, and the difference is why this
   * is a sentence rather than a boolean somewhere else. `confirmed` answers a
   * question about the **Case's latest grant** — a grant is spent by an
   * observation, and the grant is re-derived from the Decision that authorises
   * the Case now. This answers a question about **this step's own recorded
   * effect**. Accept the Case again after a publishing Run and the first goes
   * false while the second does not move, because the branch has not moved.
   *
   * `null` when the step's record names no effect, which is a fact about the
   * record and never a claim that there was nothing to undo — the same shape
   * {@link base_note} uses for a publication recorded before its observation
   * existed.
   */
  readonly reversibility_note: string | null;
}

/**
 * What the runner observed of a delegated worker, as sentences composed from the
 * step's typed facts (ADR-0050 D-D).
 *
 * Until 2026-07-31 these lines were a header the query prepended to the observed
 * patch inside `bounded_output`, so a page showed them by printing a text blob
 * it had not composed. They are facts now, and this is a rendering of them.
 */
export interface StudioDelegationFacts {
  /** Each an observation, and each says so. None of them is a verdict. */
  readonly observations: readonly string[];
  /** Rule 8: the whole sentence, never a chip reading "isolated". */
  readonly isolation_note: string;
}

/**
 * What answered a step, as the record holds it.
 *
 * Until increment 40 this carried a tenth member typed `false`, asserting that
 * no reasoning channel is in the payload. It was a **promise encoded as data no
 * rendering reads**, which means no wording rule could be asserted over it —
 * wording rules are asserted over rendered output (ADR-0031 D-G) — and the
 * boundary it named lives where it is a contract: the run explanation's own
 * `redaction`, whose schema pins it `const: false`. What holds it here is that
 * this shape has no member a reasoning channel could arrive on (ADR-0063 D-3).
 */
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
  /**
   * Rule 15: this step was **not performed here**. It names the Run and the
   * position its answer came from, and it is `null` on every step this Run ran
   * itself. A carried answer is never rendered as re-verified — the Check that
   * read it is this Run's own.
   */
  readonly replayed_from: StudioReplayedFrom | null;
  readonly publish: StudioPublishFacts | null;
  /** What the runner observed of a delegated worker. `null` on every other step. */
  readonly delegation: StudioDelegationFacts | null;
  /** Rule 8: the whole sentence, never a chip reading "isolated". */
  readonly isolation_note: string | null;
}

/** Where a replayed step's answer came from: one hop, never a chain. */
export interface StudioReplayedFrom {
  readonly run_id: string;
  readonly step_index: number;
  /** The whole sentence, so a renderer cannot compress it into a chip. */
  readonly note: string;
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

/**
 * A typed failure, as the two things a person can act on: what went wrong, and
 * the step it went wrong in.
 *
 * Until increment 40 this carried two more members and neither was a fact
 * (ADR-0063 D-3). `category` was the literal `'executor'` in **both** branches
 * that construct a failure, and a constant is not a fact. `retryable` was
 * derived from one reason code, beside a {@link StudioNextCommand} that is the
 * authority on what a person may do next (rule 15) — a second opinion that can
 * disagree with the first, and two answers is worse than one.
 */
export interface StudioFailure {
  readonly code: string;
  readonly message: string;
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

/**
 * The three planes the operating contract keeps distinct, counted — and the one
 * sentence that says what none of the counts can (ADR-0063 D-2, D-4).
 *
 * **Required product truth** is `required_truth_record_count`. **Operational
 * telemetry** is `optional_telemetry_record_count`, whose failure to be retained
 * never changes a Run outcome. **Explanation and diagnostics** is what the other
 * two count: how much this rendering redacted, and how much of it a person is
 * seeing cut short.
 */
export interface StudioRunDiagnostics {
  readonly required_truth_record_count: number;
  readonly optional_telemetry_record_count: number;
  readonly redaction_count: number;
  /** A fact about the **rendering's own fidelity**, which is what a reader is owed. */
  readonly truncated_record_count: number;
  /**
   * That presentation changes nothing about what was recorded, **as a sentence**
   * (ADR-0063 D-4).
   *
   * Until increment 40 this was `verbosity_changes_truth: false` — a fact that
   * travelled while a **hand-written** sentence in the Runs view said the same
   * thing in its own words, with nothing relating the two. It is the exact
   * inverse of ADR-0050's rule, _a fact now travels as a fact, and prose is what
   * a renderer makes of it_: if the field had ever become `true`, the renderer's
   * sentence would still have read "never". The sentence is composed in core
   * now, so a renderer cannot reintroduce a different one by forgetting.
   */
  readonly presentation_note: string;
}

export interface StudioRun {
  readonly run_id: string;
  readonly case_id: string;
  readonly signal_id: string;
  readonly case_title: string;
  readonly attempt: number;
  /**
   * The interrupted Run this attempt continues, or `null` when it began from
   * nothing (rule 15, ADR-0034 D-L). A resumed Run is a **new** Run: no surface
   * may render it as the same Run, or as a Run "still running".
   */
  readonly resumes_run_id: string | null;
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
  /**
   * The recorded effects left this payload in increment 40, and the one fact
   * worth keeping arrived as a **sentence** instead — see
   * {@link StudioPublishFacts.reversibility_note} (ADR-0063 D-3).
   *
   * Each of the four members had something already saying it: the summary
   * restated the three publish rows a rule says are three; the type is the same
   * bit as the reversibility the sentence now carries, and `'none'` on 481 of
   * this ledger's 489 entries, where the step's own `executor` says more; the id
   * identified an array nothing read. **No boolean crossed**: what the page was
   * missing was never a datum, it was a statement.
   */
  readonly failures: readonly StudioFailure[];
  readonly timeline: readonly StudioTimelineEntry[];
  readonly diagnostics: StudioRunDiagnostics;
  readonly next_command: StudioNextCommand | null;
}

/**
 * What the record proposes (ADR-0055 D-D clause 1): complete
 * {@link StudioNextCommand} lines derived from the record and the project's own
 * tree — a committed Procedure at a version the ledger has not accepted, a
 * committed Brief the ledger has not accepted, a pending Profile proposal the
 * deterministic rescan derives, a committed Case proposal the ledger has not
 * opened. **No derivation invents work**: each reads a file a person committed
 * or a record the runtime wrote, deterministically. Each proposal carries its
 * target whole (D-E), because the target must be on the screen when the choice
 * is made — which is more than the terminal shows.
 */
export interface StudioProposals {
  readonly procedures: readonly StudioProcedureProposal[];
  readonly briefs: readonly StudioBriefProposal[];
  readonly profile: StudioProfileProposal | null;
  /**
   * **The rescan that refused** (ADR-0061 D-6): present exactly when the
   * deterministic scan could not produce a proposal at all, because the
   * project's own declaration has drifted away from the accepted Profile.
   *
   * It sits beside {@link profile} because it is the other outcome of the same
   * derivation, and the two are mutually exclusive: a refusal produces no
   * proposal, and a proposal means the scan succeeded. It is **not** a proposed
   * act — this is the one member of this document that proposes nothing, and
   * says so in the shape of the line it carries.
   */
  readonly profile_drift: StudioProfileDrift | null;
  readonly cases: readonly StudioCaseProposal[];
  /**
   * Committed Signal envelopes whose fingerprint the replayed ledger has not
   * captured (ADR-0056 D-B). Recording one records no Decision — capture is
   * not judgment — and the Signal enters validated, deduplicated, and with no
   * authority, exactly as from the CLI.
   */
  readonly signals: readonly StudioSignalEnvelopeProposal[];
  /**
   * The record's own open Signals — recorded, and not yet named by any Case.
   * A Case opening chooses the Signal it answers from this list and never
   * types one (ADR-0055 D-D clause 2).
   */
  readonly open_signals: readonly StudioOpenSignal[];
}

/** A committed project Procedure at a version the ledger has not accepted. */
export interface StudioProcedureProposal {
  readonly id: string;
  readonly version: string;
  /** The canonical digest an acceptance would pin, derived from the committed bytes. */
  readonly digest: string;
  readonly location: string;
  readonly title: string;
  readonly mutating: boolean;
  /** The definition's steps, whole: what a person reads before deciding. */
  readonly steps: readonly StudioProposedProcedureStep[];
  readonly next_command: StudioNextCommand;
}

export interface StudioProposedProcedureStep {
  readonly step_id: string;
  readonly title: string;
  readonly executor: string;
  /** The Check a check step evaluates, as `id@version`; `null` on every other step. */
  readonly check_ref: string | null;
}

/** A committed Brief the ledger has not accepted, its bytes shown whole. */
export interface StudioBriefProposal {
  readonly id: string;
  readonly version: string;
  readonly digest: string;
  readonly bytes: number;
  readonly location: string;
  /** The Brief's own text, verbatim: exactly what an acceptance pins. */
  readonly text: string;
  readonly next_command: StudioNextCommand;
}

/**
 * A pending Profile proposal, derived by the same deterministic rescan the CLI
 * previews: the accepted selections re-applied, the fresh proposal compared to
 * the accepted content. Present only while the comparison reports a change.
 * The served act accepts it **as proposed** (ADR-0055 D-D): the selections the
 * CLI offers at acceptance stay terminal work.
 */
export interface StudioProfileProposal {
  /** Digest of the proposed document: the identity an act echoes, never content. */
  readonly proposal_digest: string;
  /** What moved, in the rescan's own words — the same summary a Decision records. */
  readonly change_summary: string;
  /** Rule 18: which register moved, and what accepting it does. */
  readonly register_note: string;
  readonly facts: readonly StudioFact[];
  readonly commands: readonly StudioCommand[];
  readonly next_command: StudioNextCommand;
}

/**
 * **A deterministic rescan that refused** (ADR-0061 D-7). The refusal *is* the
 * diff — `profile-diff.schema.json` says so in its own words — and until
 * increment 38 this surface dropped it while the CLI printed it in full.
 *
 * Three properties, and each is deliberate:
 *
 * - it **quotes the scanner** and adds nothing. The refusal names the script the
 *   project no longer declares and lists what it does declare, which is the
 *   whole of what anybody knows;
 * - it carries **no register sentence**. Wording rule 18 sorts a diff into what
 *   moved in the record and what moved in the project's authority; a refused
 *   scan produced no diff to sort, and `profileRegisterLines` already returns
 *   nothing for exactly that reason. Inventing one here would be the page
 *   saying something the derivation did not derive;
 * - its line is a **template with a blank in it**, and the blank is exactly what
 *   a browser may not fill. Naming the script to rebind to is a selection this
 *   page never originates (D-1, D-2), so the line stays printed under rule 14
 *   and there is no control here in either mode.
 *
 * **What it may never say**: that the accepted Profile is stale, out of date, or
 * no longer loading. It still loads — its bytes still hash to the digest its
 * acceptance pinned. What drifted is the project's own declaration.
 */
export interface StudioProfileDrift {
  /** The scanner's own refusal, verbatim from `ProfileDiff.scan_refusal`. */
  readonly refusal: string;
  readonly next_command: StudioNextCommand;
}

/** A committed Case proposal the ledger has not opened, its conditions whole. */
export interface StudioCaseProposal {
  /** Digest of the file's exact bytes: the identity an act echoes, never a path. */
  readonly digest: string;
  readonly location: string;
  readonly title: string;
  readonly intended_outcome: string;
  /**
   * The Procedure this proposal names for its first Run, or `null` (ADR-0060
   * D-F). It is shown here for the same reason the completion conditions are:
   * **opening copies it into the ledger**, and this panel's own caption
   * promises what opening copies.
   */
  readonly intended_procedure: StudioIntendedProcedure | null;
  readonly completion_conditions: readonly StudioCompletionCondition[];
  readonly next_command: StudioNextCommand;
}

/**
 * A committed Signal envelope the ledger has not captured (ADR-0056 D-B), the
 * envelope shown whole — summary, source, subject, type, fingerprint —
 * because the target must be on the screen when the choice is made. The page
 * sends only the act's identity: the digest of the file's exact bytes.
 */
export interface StudioSignalEnvelopeProposal {
  /** Digest of the file's exact bytes: the identity an act echoes, never a path. */
  readonly digest: string;
  readonly location: string;
  readonly summary: string;
  readonly source: string;
  readonly subject: string;
  readonly type: string;
  readonly fingerprint: string;
  readonly next_command: StudioNextCommand;
}

/** An open Signal a Case opening may answer. */
export interface StudioOpenSignal {
  readonly signal_id: string;
  readonly summary: string;
  readonly received_at: string;
}

export interface StudioSnapshot {
  readonly snapshot: StudioSnapshotHeader;
  readonly project: StudioProject;
  readonly signals: readonly StudioSignal[];
  readonly cases: readonly StudioCase[];
  readonly runs: readonly StudioRun[];
  readonly proposals: StudioProposals;
}

/**
 * **Transport, and deliberately not the snapshot** (ADR-0033 D-O).
 *
 * How the page in front of the reader was reached, and — in served mode — the
 * CSRF token its one form echoes. It travels in its own inlined element beside
 * the snapshot, and it is **never** part of the payload `continuity studio
 * --format json` prints, because a session secret in a printable document is a
 * session secret on somebody's disk.
 *
 * Keeping it separate buys a second property worth more than tidiness: the
 * snapshot is **byte-identical in both modes**, so "one payload, two renderings"
 * stays literally true after the page learned to act.
 */
export interface StudioSurface {
  /** Rule 10, amended: the page says which mode it is. */
  readonly mode: 'file' | 'served';
  readonly mode_note: string;
  /**
   * Present only in served mode. Bound to the session, compared in constant
   * time, and never written to disk anywhere.
   */
  readonly csrf_token?: string;
  /**
   * Who a Decision recorded here would name (ADR-0033 D-I). It is the actor the
   * **command** was started with — the browser cannot name one, which is
   * strictly narrower than the CLI, and not more authenticated for being
   * narrower. Rule 12's qualification travels with it wherever it is shown.
   */
  readonly actor?: string;
  /**
   * A refused act, rendered beside the Case it refused rather than redirected
   * away from (D-G). Present only after a refusal.
   */
  readonly refusal?: StudioSurfaceRefusal;
}

export interface StudioSurfaceRefusal {
  /** The Case the refusal belongs beside, when the request named a real one. */
  readonly case_id: string | null;
  /**
   * The proposal the refusal belongs beside — an artefact `id@version` or a
   * document digest — when the refused act named one (ADR-0055 D-D).
   */
  readonly proposal_ref: string | null;
  /** The form field the error is associated with, when one is at fault. */
  readonly field: string | null;
  /** The product's own sentence, in the product's own register. */
  readonly message: string;
}
