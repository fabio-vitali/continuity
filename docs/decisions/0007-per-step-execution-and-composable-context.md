# ADR-0007: Per-Step Execution and Composable Context

- Status: **Review Draft (Proposed)**
- Date: 2026-07-20
- Scope: Run-step model/effort selection, layered Context Packs, and the context
  composed for an agent step

This record proposes concepts and their Stage 0 shape. Stage 0 models them in the
concept model, typed fixtures, and Studio only. No runtime composes context,
resolves a model, or estimates real cost.

## Context

A Run executes typed steps. For an `agent` step, two decisions materially affect
both cost and quality:

1. **How much power to spend.** A single fixed model and effort for a whole Run
   either overpays on simple steps or underpowers hard ones. Being able to choose
   model and effort per step is what enables cost savings — a cheap model reads
   bounded evidence, a stronger model resolves a contested change.
2. **What context to feed.** Passing the whole corpus to every step is expensive
   and noisy. The context for an intervention should carry only what is relevant
   to its scope and Area.

These choices must stay explainable and reproducible without leaking model
internals, and they must not weaken the product's model neutrality: the product
cannot become dependent on one vendor's model behavior.

**Provenance.** The layered-pack taxonomy, the recipe/instance split, and the
"cheapest-adequate model and effort, escalate when output lands on an immutable
record" rule are concept adaptations from earlier internal exploration. Only the
concepts are borrowed; no governance, migration machinery, guarantee levels,
kernel lifecycle, or namespaces are copied into Continuity.

## Proposed decision

Model per-step execution and context in three levels, distinguishing reusable
templates from immutable instances.

### 1. Model Catalog (environment resource)

An `AvailableModel` has a concrete id, label, relative cost (`1` = cheapest in the
catalog), supported efforts, and coarse capabilities. The catalog is
environment-resolved and replaceable. The core treats the id as **opaque** and
never branches on it. Vendor neutrality is preserved: changing a model changes the
(versioned) Procedure's configuration, not product logic.

### 2. Context Pack → Context Recipe (reusable templates)

A `ContextPack` is a reusable, versioned, layered guidance library:

- `core` — product-shipped;
- `extension` — organization-owned;
- `project` — consumer-specific, tagged by **Area**.

Project-layer packs are the consumer's per-Area best-practices. Areas and project
packs are discovered from the consumer project's own structure and documentation;
they vary per project and are never a product-fixed set. Project packs carry
`source`, `confidence`, and `reviewed`, and are reviewed like Facts (invariant 8):
an unreviewed project pack is excluded from composition.

A `project` or `extension` pack is typically a **pinned reference to native content**
(`sourceRef` = `path@digest`) — an architecture doc, a generated Skill, or an exemplary
code region — not rewritten content. This keeps integration cost low: scan discovers the
existing material (deterministic file discovery, then labeled semantic Area-mapping under
human review), and the human confirms the mapping rather than authoring packs. Code
exemplars are often the most effective guidance — an agent replicates a validated
implementation instead of inferring it from prose — but carry the worst silent-drift risk,
because a stale exemplar is copied faithfully into new work. Digest-pinning makes drift
detectable and a rescan proposes a diff to re-confirm or retire the reference; tying an
exemplar's validity to a passing Check (so a drifted exemplar auto-demotes) is deferred.

A `ContextRecipe` is the reusable "how to compose" template: the expected pack ids
and the expected scope Areas. A Procedure template step references a recipe and a
replaceable `modelDefault` (a concrete default beside a neutral capability
requirement).

### 3. Composed Context → Execution (immutable instances)

A `ComposedContext` is the immutable context assembled for one `agent` step: the
pinned packs (locked by digest), the included source slices with size, the
exclusions with reason, an estimated token size, and a rationale. A `StepExecution`
records the concrete `modelId`, `effort`, a one-line cheapest-adequate
`justification`, who selected it (`selectedBy`), whether it was `escalated`, and
the `ComposedContext`.

### Cheapest-adequate rule and escalation

Start with the least costly model and effort that can perform the step; escalate
only when needed, especially when the output lands on an immutable record. A
**retry** re-executes with the same Execution and context; **escalation** to more
power is a **new Run** linked by `priorRunId` (consistent with invariant 5, "a
distinct attempt creates a new Run"). This keeps exactly one clean Execution per
step rather than an `executions[]` history.

### Three planes

- The recorded choice of model, effort, and context is **product truth**, like the
  Procedure version.
- The derived cost (`costRelative × f(effort, estTokens)`) is
  **explanation/diagnostics** — a relative estimate, shown before a mutation
  Decision and never persisted.
- Actual token and cost figures are future **operational telemetry**.

Presentation verbosity changes none of these planes.

### Human floor and authority

Model, effort, and context of a mutating Run stay behind the existing `Decision`.
`selectedBy` records the actor; an `agent-proposed` choice is a proposal until a
Decision confirms it. A Signal gains no execution fields — authority is never
acquired through a trigger or feedback.

## Deferred to the runtime

All additive; adding them later does not break the Stage 0 shape:

- a per-instance context lock/digest with authorization-by-digest;
- actual-vs-planned accounting (`actualTokens`, `stopReason`, outcome per step);
- a `catalogVersion` / resolved-model snapshot;
- per-slice digest, locator, and availability;
- verification-backed exemplars: a code region is a valid exemplar only while its Checks
  pass, so a drifted exemplar auto-demotes;
- `TypedFailure.attributedTo` (model | context | input | policy | flake);
- `selection.candidates` (alternatives considered);
- persisted `Decision.costEstimate` / `Run.plannedCost`;
- the canonical JSON Schema (Draft 2020-12) for the new contracts (execution,
  composed-context, model-catalog, context-pack), which arrives with the runtime.
  The shared Run-explanation schema is extended now only so the existing explanation
  contract stays valid.

## Consequences

### Positive

- Per-step power selection makes cost a visible, controllable dimension.
- Context scoped by Area reduces spend and noise while staying explainable.
- Reproducibility holds: packs are pinned by digest, recipes carry ids, and the
  instance records exactly what was composed.
- Neutrality holds: the catalog is replaceable and the core never branches on a
  model id.

### Costs and risks

- More supporting records to keep coherent (catalog, packs, recipes, executions).
- The cheapest-adequate rule needs a clear escalation signal so cost saving does
  not silently degrade quality; Stage 0 illustrates this with two linked Runs.
- Relative cost is only an estimate until runtime telemetry exists; it must be
  labeled as such wherever it is shown.

## Alternatives considered

- **Single Run-level model/effort configuration.** Rejected: it cannot express the
  per-step cost/quality trade-off that motivates the change, and it hides where
  spend actually goes.
- **Abstract tiers only (no concrete model id).** Rejected: a design-time default
  needs to name a concrete, replaceable model to be actionable, while a neutral
  capability requirement travels beside it. Tiers alone under-specify the choice.
- **Inline recipe on each step (no catalogued recipe).** Rejected: it duplicates
  composition intent across steps and loses the reusable template that a recipe id
  provides. The recipe/instance split keeps reuse and provenance distinct.
- **An `executions[]` history per step.** Rejected in favor of escalation-as-a-new-
  Run, which keeps one clean Execution per step and reuses the existing attempt
  chain.

## Stage 0 boundary

Stage 0 adds these as supporting records under progressive disclosure. It does not
implement a resolver, a composer, a model runtime, or any real cost accounting.
Fixtures are visibly demo-labeled; pack digests are demo fingerprints; the cost is
a derived estimate. The primary vocabulary — Signal, Case, Run, Procedure, Check,
Decision, Project Profile, and supporting Proof — does not change.

## Review prompts

- Is per-step model/effort the right unit for controlling cost, or should the unit
  be the Procedure or the Run?
- Is the `core`/`extension`/`project` pack layering the right taxonomy, and is the
  Area-scoped project layer clearly the consumer's own?
- Does escalation-as-a-new-Run read more clearly than an execution history on the
  step?
- Is the relative cost estimate useful before a mutation Decision, or does it risk
  being read as a real charge?
