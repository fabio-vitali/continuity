# ADR-0007: Per-Step Execution and Composable Context

- Status: **Accepted, amended by ADR-0012 and ADR-0017** (status corrected
  2026-07-25: five increments implemented this record in reduced form —
  increment 3 opened the `agent` executor, increment 4 shipped the live path
  — and leaving it a Stage 0 draft that whole time is one of the defects the
  2026-07-25 process-findings review found. See the **Amendment** section for
  what changed since Stage 0.)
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

## Amendment (2026-07-25, by ADR-0012 and ADR-0017)

The 2026-07-25 process-findings review found that this record kept describing
its Stage 0 shape after the runtime superseded parts of it in reduced form,
without ever saying so. This section records what changed, where, and why —
written into ADR-0007 itself rather than left implicit, per that review.

**`modelDefault` was superseded by ADR-0012 D2's binding `model:
{catalog_id, effort}` shape.** This record's §1 gave a Procedure template step
"a replaceable `modelDefault` (a concrete default beside a neutral capability
requirement)". The runtime never built a template/instance split for this
field: `procedure-definition.schema.json`'s `agent` step ships one `model`
field, naming who answers, and ADR-0012 D2 gave it two meanings depending on
the channel the named catalog entry declares — **binding** when the entry
routes to a live call Continuity itself makes (Path A: the Procedure's
model/effort are enforced, because enforcement requires being the caller),
**advisory** when it routes to an external agent's own submission (Path B: a
`requested` catalog id/effort the agent sees and may honor, never enforced).
Neither meaning is a "default" a later layer can override — a Procedure names
one exact catalog id, full stop. `docs/architecture/target-architecture.md:241`
described the stale `modelDefault`-plus-neutral-capability-requirement shape
and is corrected by ADR-0017 to describe this binding/advisory split instead.

**The "coarse capabilities" line is retired by ADR-0017.** This record's §1
gave every `AvailableModel` "coarse capabilities" answering the rejected
"abstract tiers only" alternative below — "a neutral capability requirement
travels beside a concrete default". The shipped `capabilities` array was
required on every catalog entry, `[]` on all of them, and read by no code
anywhere in the runtime (2026-07-25 process-findings review, finding #1).
ADR-0017 removes the property entirely. What the field was meant to answer is
now answered by the **tier id itself**: a Procedure names a tier
(`anthropic.claude-opus`, not a bare capability list), and the tier's
`supported_efforts` and channel are the capability signal real code (the
router, the adapter) actually reads.

**The "abstract tiers only" alternative-considered entry needs a narrow
clarification, not a reversal.** This record rejected that alternative because
"a design-time default needs to name a concrete, replaceable model to be
actionable... Tiers alone under-specify the choice." ADR-0017 introduces tier
ids (`anthropic.claude-opus` etc.) for the Model Catalog — this does **not**
reverse that rejection. The objection was to a tier with no concrete
resolvable referent; every ADR-0017 tier id still resolves, through
`answered_via.wire_model_id`, to exactly one concrete wire model, the same
structure a generation-named id always had. What moved is narrower than it
looks: _where_ the generation detail lives (`label` and `wire_model_id`
instead of the id itself), not whether a concrete referent exists.

**A `catalogVersion` / resolved-model snapshot, deferred above, shipped in
ADR-0017.** It is an optional field on `StepExecution`, captured at the actual
routed invoke, surfacing on the Run explanation and on `inspect run`/`inspect
case` — exactly the form this record's "Deferred to the runtime" list
predicted, arriving in the same increment that first refreshed the catalog
across a model generation, as ADR-0016 D9 anticipated.

**The `selectedBy` dead-value judgment note.** This record's §3 gives
`selectedBy` three meanings — human, policy, agent-proposed — but every
execution recorded through increment 9 writes `'policy'`: model and effort
selection is always made by publishing a reviewed Procedure, never by a
per-run flag or agent autonomy. `'human'` and `'agent-proposed'` are not dead
code to remove; they are reserved values with real, distinct, currently-unmet
entry conditions: `'human'` awaits a per-run override flag (not planned
anywhere on this repository's roadmap); `'agent-proposed'` awaits rung 3 —
agent-step output crossing out of the Run record — which the standing
tripwire (ADR-0013 D7.1, ADR-0014 D10) keeps shut. A schema enum costs nothing
idle; this note exists so a future reader does not mistake "unwritten" for
"dead."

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
