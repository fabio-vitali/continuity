# Continuity Concept Model

> Status: **Review Draft** for Stage 0. Names, relationships, and invariants are
> proposed product contracts for review, not frozen implementation governance.

## Purpose

This model defines the few concepts that should remain stable across Studio,
CLI, HTTP, MCP, portable records, and explanations. It separates product nouns
from supporting implementation records so the main experience does not expose
architecture unnecessarily.

**Product stance (Review Draft).** Continuity is a local foundation that proposes
**maturation of the project's own reviewed guardrails** for human review.
Maturation is the accumulation of human-ratified, neutral, digest-pinned,
Git-portable configuration — the conventions, Areas, and Context Packs within which
humans and coding agents work — and cross-session, cross-agent consistency derives
from those portable reviewed artifacts, not from model state. The system proposes;
a human ratifies. There is no autonomous learning and no model memory.

## Public concepts

| Concept         | Meaning                                                                                                                                                                            | Key relationships                                                                                                                                                                |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signal          | A typed observation with origin, time, provenance, and correlation.                                                                                                                | Zero or more Signals may be deduplicated or correlated into a Case proposal. A completed or failed attempt may produce a learning Signal.                                        |
| Case            | The primary unit of reviewable work. It contains an intended outcome, scope, completion conditions, priority, relationships, current stage, Runs, Checks, Decisions, and feedback. | A Case is proposed from one or more Signals or created explicitly. It owns the durable history of attempts toward its outcome.                                                   |
| Run             | One durable, resumable execution attempt toward a Case outcome.                                                                                                                    | A Run belongs to one Case and uses a specific Procedure version. It contains steps, effects, Check results, Decisions, and evidence references.                                  |
| Procedure       | A reusable, versioned way to perform work through a small set of typed executors.                                                                                                  | A Run binds to one immutable Procedure version; product-owned and project-owned Procedures have explicit provenance.                                                             |
| Check           | A versioned verification rule and an evaluated result.                                                                                                                             | Checks evaluate completion conditions and attach Proof. A failed Check may cause feedback, retry, or a sub-case according to an explicit Decision or policy.                     |
| Decision        | A durable statement of human or evaluated policy authority, with actor, target, reason code, and applicable scope.                                                                 | It may confirm, reject, grant an exception, change scope, approve an unsafe action, or cross a promotion boundary. It does not perform the action itself.                        |
| Project Profile | The reviewed binding between Continuity and one consumer project.                                                                                                                  | It is produced from sourced facts and review, then changed only through accepted diffs. It identifies commands, project structure, supported adapters, and project-owned policy. |

**Proof** is the evidence supporting a Check result: for example a bounded test
result, diff, artifact digest, or content-addressed evidence reference. It is an
important supporting object, but not an additional top-level workflow.

**The typed executors, named** — because this document says "a small set" and a
reader should not have to find out where. Five ship, and the set is closed:
`command`, `inference`, `check`, `delegation`, and `publish`. **`agent` is the
frozen alias of `inference`**: it is the name the executor kind was born with,
the Procedure schema still admits it so that every historical record decodes, and
it is dispatched identically. This document used `agent` as the executor's own
name for fourteen increments after the rename, which is why the vocabulary now
carries a trigger of its own: **any increment that adds, renames, freezes or
retires an executor kind opens this file** (`doc-currency-inventory.md` row 5).
No check enforces that, and the reason is stated rather than left implicit — a
regex over this prose would have to fight the alias, which is legitimately named
here.

## Supporting records, not primary navigation

- A **Fact** is a sourced, confidence-rated onboarding observation. Facts feed a
  reviewed Project Profile; they are not silently promoted to configuration.
- A **Step** is a named unit inside a Procedure and Run.
- An **Effect** is a declared, recorded change or externally visible action.
- A **Policy evaluation** records the policy version, structured inputs,
  outcome, and reason code used at a gate.
- An **event** records accepted product truth about a transition or outcome.
- An **evidence reference** identifies bounded local or retained proof without
  requiring its payload to be embedded in portable records.
- A **trace** explains operational execution and correlation; it is not domain
  authority.
- An **Area** is a first-class part of the consumer's own taxonomy (a label and
  optional paths). Areas are discovered from the consumer project's structure and
  documentation; they vary per project and are not a product-fixed set.
- A **Model Catalog** entry is an environment-resolved, replaceable model: an
  id naming a capability tier (the vendor's own product line, not a model
  generation), a label, relative cost, and supported efforts. Each entry also
  declares how it is answered — a replayed recording, an external coding
  agent's Case-bound submission, or a live provider call, naming the concrete
  generation it resolves to — and who answers a step is routed on that
  declaration alone, never inferred and never switched by a fallback. The core
  treats the id as opaque and never branches on it.
- A per-step **Execution** record captures the model, effort, and a one-line
  cheapest-adequate justification actually used for an `inference` step, plus who
  selected it. A retry reuses the same Execution; escalation to more power is a
  new Run linked to its predecessor.
- A **Context Pack** is a reusable, versioned, layered guidance library:
  `core` (product-shipped), `extension` (org), and `project` (consumer-specific,
  tagged by Area). Project- and org-layer packs are typically **pinned references to
  existing native content** — an architecture doc, a generated Skill, or an exemplary
  code region — discovered by scan and reviewed like Facts, not rewritten. A code
  exemplar is often the most effective guidance (an agent replicates a validated
  implementation rather than inferring it from prose); it also drifts fastest, so its
  digest pin and a rescan diff keep it honest.
- A **Composed Context** is the immutable context assembled for one `inference`
  step: the pinned Context Packs, the included source slices with size, the
  exclusions with reason, an estimated token size, and a rationale.

These terms may appear under progressive disclosure in inspection surfaces,
but should not compete with Signal, Case, Run, Procedure, Check, Decision, and
Project Profile in primary navigation.

## Core relationships

### From observation to authorized work

1. A Signal is accepted into the Inbox with origin and provenance.
2. Correlation and deduplication may attach it to an existing candidate or
   propose a new Case.
3. A human or permitted policy records a Decision about the proposal and its
   scope.
4. An approved Case may receive a Run; a mutating Run has its own applicable
   authority gate.

Automation through step 2 does not confer permission for step 4.

### From attempt to verified outcome

1. A Run binds to the exact Procedure version and captures its structured
   inputs.
2. Procedure steps invoke typed executors and record boundaries, effects,
   retries, timings, and typed failures.
3. Checks evaluate the Case's completion conditions and link to Proof.
4. Passing conditions permit completion. Otherwise an explicit transition may
   retry, pause, request a Decision, create a sub-case, or emit a feedback
   Signal.

**Resuming an interrupted attempt creates a new Run that names the one it
continues** (increment 26, ADR-0034 D-C). This paragraph read "resuming an
interrupted attempt preserves its `run_id`" until the mechanism was built, and
the built mechanism decided otherwise, for reasons the ADR states: the Run record
names the `started_by`, `trace_id`, `correlation_id` and `source_revision` of the
**first** process, and `run.interrupted` already recorded when that attempt
ended — so a second process appending under one id would put a different actor's
work under the first actor's name, and would make one record name two revisions.
Preserving the id is admissible only under an execution epoch, a fencing epoch,
leases and a supervisor, which are deferred whole. The relationship to prior
attempts is preserved either way, and here it is preserved explicitly: the new
Run carries `resumes_run_id`, one hop backwards, and every record already written
stays exactly as true as it was. Detailed retry semantics remain an engine design
decision for a later stage.

Each `inference` step records, as structured inputs, the model and effort chosen for
it and the context composed for it. The choice follows a cheapest-adequate rule:
start with the least costly model and effort that can do the step, and escalate
only when needed — in particular when the output lands on an immutable record.
Because escalation to more power begins a new Run, one clean Execution remains per
step. The context fed to a step is scoped to the intervention's Area rather than
the whole corpus. These recorded choices are product truth, like the Procedure
version; a derived cost estimate is explanation/diagnostics; and actual token and
cost figures are future runtime telemetry. Presentation verbosity changes none of
these planes.

The same cheapest-adequate rule reaches one place outside an `inference` step: a
**bound command** used as a delegated worker may carry a reviewed model tier, an
effort, and the one-line reason a person chose them. It is a value on the
binding rather than on any step, so it is reviewed with the binding and accepted
by the same Decision — and the difference from a step's own selection is the
whole of what a surface may say about it. Continuity **is** the caller of an
inference step's model and can enforce what it asked for; it is **not** the
caller of a delegated worker's, which runs as a process calling its own model on
its own account. So the declaration is supplied to the invocation and never
enforced, the record says what was **requested**, and nothing anywhere records
what ran — not even a self-report, because nothing a delegated worker prints is
ever read back.

### From learning to maintenance

Feedback Signals retain origin, causation, and correlation. Self-observation is
bounded by deduplication, rate limits, maximum feedback depth, and a circuit
breaker. Feedback may propose work, but it never inherits mutation authority
from the work that produced it.

**Status, as of increment 24 (2026-07-28): none of this paragraph is built, and
saying so is the point of writing it down** (ADR-0032 D-L; core spec §7 entry
19). There is no producer of feedback Signals at all — a Run's outcome is
recorded as Run facts and read by a person, and the tracker poll skips every pull
request by design, so Continuity's own published candidate is never observed back
and neither is a merge. Invariant 7 is therefore a rule about a mechanism that
does not yet exist. Its trigger is the first time a Run's own outcome must
re-enter the Inbox without a human retyping it; what enters then is this
paragraph in full, because a loop that can feed itself is the one place where
"propose-only" stops being sufficient on its own.

Project maintenance follows a parallel review principle: a rescan creates
sourced facts and a proposed Project Profile diff; only an accepted diff changes
the reviewed binding.

A **verified Case is a second producer** of proposed changes to the reviewed
binding, generalizing the same parallel-review principle. When a Case completes,
its validated patterns may propose **promotions** — candidate improvements to the
project's own reviewed guardrails (project Context Packs, Area boundaries, the
Project Profile) — surfaced as a diff and applied only through an accepted
promotion Decision. The producer determines the Decision kind: scan-sourced drift
is reviewed under a `profile-change` Decision; a verified-Case promotion under a
`promotion` Decision.

**Evidence limit.** A passing Check verifies _this_ Case's own completion
conditions; it does not establish that a pattern is a generalizable exemplar for
future work. A promotion is a human judgment the system only _proposes_: a Proof
pointer is provenance ("this change rode a verified Case"), never validation of
exemplariness, and a promotion's confidence is a labeled semantic suggestion,
never a deterministic assertion. Detecting that a pinned exemplar has drifted is
deterministic — the referenced file changed, so the pin is stale — but deciding
that the new implementation deserves to become the canonical exemplar is the
judgment, and only the judgment needs the human floor. In Stage 0 the promotion is
authored and accepted
by humans; the engine that would rank which patterns are promotion-worthy is
deferred. There is no autonomous learning and no model memory.

## Lifecycle constraints

Exact enum names for Case and Run stages are intentionally not frozen in Stage 0. The UI may use candidate labels, but the future contract must preserve these
constraints:

- proposal and acceptance are distinguishable;
- waiting for authority is distinguishable from execution;
- pause, interruption, and resume are durable and visible;
- execution success is distinguishable from verified completion;
- rejection, cancellation, typed failure, and stale state are explainable;
- completion preserves the Checks and Proof that justified it;
- feedback and sub-case relationships remain navigable from the source Case; and
- a completed Case may propose a consolidation, but that proposal is post-terminal
  and non-blocking: it never gates completion, never changes the completed Case's
  terminal state, and is not a required domain event, so its absence never fails
  completion closed.

Only the Case Engine may accept lifecycle transitions. UI, CLI, hooks, adapters,
executors, and telemetry request or report transitions; none writes state around
the engine.

## Authority invariants

1. No Signal source or trigger directly grants mutation authority.
2. Mutating Runs require human confirmation by default.
3. Any later policy-based auto-run is explicit, scoped, reviewable, and
   revocable.
4. Procedure and policy promotion always retain a human approval floor.
5. Scope changes and unsafe actions require an applicable Decision.
6. A Decision identifies its actor, target, policy or basis, reason code, scope,
   and time.
7. Failure to persist a required domain event fails the transition closed.

## Truth, telemetry, and explanation

The model preserves three related but non-interchangeable planes:

- **Product truth**: accepted events, Decisions, transitions, effects, Checks,
  and Proof. It is required for correctness.
- **Operational telemetry**: traces, structured logs, metrics, durations,
  retries, boundaries, and typed failures. It explains health and performance;
  export failure cannot change a Run outcome.
- **Explanation and diagnostics**: a sanitized account of inputs considered,
  versions applied, declared reasons, actions, evidence, and correlations for a
  human or agent.

Presentation verbosity (`quiet`, `normal`, `detailed`, `diagnostic`) controls
rendering. Capture policy (`minimal`, `standard`, or time-bounded `diagnostic`)
controls optional telemetry retention. Neither changes required product truth
or execution behavior.

Hidden chain-of-thought is never requested or stored. Raw prompts, model
responses, secrets, PII, and source contents are excluded by default. Any
diagnostic exception must be explicit, bounded, redacted, expiring, and
previewable before export.

## Identity and correlation

Records carry the identifiers applicable to their role:
`signal_id`, `case_id`, `run_id`, `step_id`, `procedure_id` and version,
`check_id`, `decision_id`, `trace_id`, plus causation and correlation IDs.
Propagation is compatible with W3C Trace Context. A small Continuity semantic
convention will define stable names instead of ad hoc telemetry attributes.

Not every record contains every identifier. Missing context must be intentional
and explainable; identifiers must never be fabricated merely to fill a field.

## State and portability invariants

- Reviewed Git-portable project configuration and the immutable accepted-event
  ledger are authoritative.
- SQLite is a disposable, rebuildable read model behind a storage port.
- Raw logs and content-addressed evidence may remain ignored and local until a
  retention or export action explicitly includes them.
- A Procedure version, Check version, policy version, and evidence digest used
  by a Run remain identifiable after current definitions change.
- The recorded model, effort, and composed context of a Run step are portable
  product truth alongside those versions; Context Packs are pinned by digest so a
  Run remains reproducible after the libraries evolve.
- Local inspection cannot depend on a remote collector or cloud service.

Additive concerns are deferred to the runtime and do not change this Stage 0
shape: a per-instance context digest with authorization-by-digest, actual-vs-
planned token/cost per step, a catalog-version snapshot, and per-slice locators.

## Vocabulary guardrails

- **Backlog** is a filtered Case view, not an object or engine.
- **Audit** names Procedures and Checks, not a separate lifecycle.
- **Automation** configures proposed or authorized use of Procedures and policy;
  it does not bypass Decisions.
- **Inbox** is the Signal review surface, not an independent source of truth.
- **History** is a projection over durable records, not a second ledger.
- Executor, adapter, cache, ledger, trace, and shim are implementation terms and
  belong behind progressive disclosure.

The review question is not whether every internal record has a name. It is
whether a user can reason about intent, authority, execution, and proof using
the small public vocabulary alone.
