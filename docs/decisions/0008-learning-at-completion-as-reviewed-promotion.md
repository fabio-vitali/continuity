# ADR-0008: Learning at Completion as a Reviewed Promotion

- Status: **Review Draft (Proposed)**
- Date: 2026-07-21
- Scope: what a verified Case produces on completion, and how the product's
  identity may be framed around it

This record proposes a concept and its Stage 0 shape. Stage 0 models it in the
concept model, one diagram, a typed fixture, and the Studio only. No engine
computes promotions and nothing is applied without a human Decision.

## Context

Completion follows declared Checks and Proof (invariant 6). The concept model
already allows that "a completed or failed attempt may produce a learning
Signal," yet the runtime diagram drew the learning/feedback path only on the
FAILURE branch and terminated a successful Case at "Case complete." The Stage 0
review concluded that the product's genuine learning step — turning what a
verified Case proved into better project guardrails — was missing on success, and
that a reframe toward a "living foundation that matures the project's guardrails"
was worth considering but at real risk of over-building and over-promising
autonomous, self-improving behavior the product does not (and should not) have.

An adversarial design panel (three candidate designs, nine independent critics on
human-floor, YAGNI/duplication, and honesty lenses, then synthesis) converged on
the smallest, safety-first shape and rejected every added structure.

## Proposed decision

### Consolidation as a reviewed promotion (reuse-only)

A **verified Case is a second producer** of proposed changes to the reviewed
binding, exactly parallel to a maintenance rescan. On completion — strictly
post-terminal and non-blocking — a Case may emit an authority-free learning
Signal and **propose one or more promotions**: candidate improvements to the
project's own reviewed guardrails (project Context Packs, Area boundaries, the
Project Profile). A promotion is reviewed like a rescan diff and applied only
through a human-floor `Decision(kind:'promotion')`.

The whole flow reuses records that already exist; **no new noun, record, Case
field, or Signal type is added**:

- the learning Signal reuses `Signal.type 'run.feedback'` with
  `mutationAuthority:false`, bounded by the same `FeedbackGuard`
  (deduplication, rate limit, maximum depth, circuit breaker) as failure
  feedback, and is wired via `Case.signalIds` + a `feedback-from` relationship;
- the pending review is a `Decision(kind:'promotion')` in `Case.decisionIds`,
  whose `scope` names the reviewed-config target;
- producers are disambiguated by Decision kind with zero new structure:
  scan-sourced drift → `Decision(kind:'profile-change')`; verified-Case
  promotion → `Decision(kind:'promotion')` — isomorphic to the existing rescan
  lane (`SIG-1045 → DEC-PROFILE-92`).

### Evidence limit (safety property)

A passing Check verifies _this_ Case's own completion conditions; it does **not**
establish that a pattern is a generalizable exemplar. A promotion is a human
judgment the system only proposes: a Proof pointer is provenance ("this change
rode a verified Case"), never validation of exemplariness, and a promotion's
confidence is a labeled semantic suggestion, never a deterministic assertion.

### Non-blocking and human-gated

Consolidation never gates completion, never changes a completed Case's terminal
state, and is not a required domain event, so its absence never fails completion
closed (invariants 6 and 7 hold). Nothing auto-promotes; the human floor and
digest-pinning + rescan remain the safety backstop (invariants 2, 3, 8).

### Identity framing (Review Draft question)

The panel confirms the reframe is admissible **only** in its safety-true reading.
Approved wording, adopted as the product's primary identity in this Review Draft:
_"Continuity proposes maturation of the project's own reviewed guardrails for
human review; maturation is the accumulation of human-ratified, neutral,
digest-pinned, Git-portable configuration, and cross-session / cross-agent
consistency derives from those portable reviewed artifacts, not from model state.
No autonomous learning, no model memory."_ Unqualified claims such as "a living
foundation that matures its own guardrails" or "learns on success" are banned on
every reviewer-facing surface, including diagram node labels.

**Open review question:** adopt guardrail-maturation as the primary identity (as
worded above), or keep "verified, human-approved attempts" primary and treat
maturation as a supporting capability?

## Deferred to the runtime (see ADR-0007)

- the engine that ranks which validated patterns are promotion-worthy (Stage 0
  hand-authors a single demo proposal);
- verification-backed exemplars and auto-demotion of a drifted exemplar (already
  deferred in ADR-0007); interim safety rests on the human floor + digest-pin +
  rescan;
- the runtime that actually applies an accepted promotion (re-pinning a pack,
  rewriting Area paths) and auto-demotion of a drifted exemplar. Stage 0
  demonstrates the exemplar **re-pin as a proposal only**, using one additive
  `Decision.target.type` value (`context-pack`) so the Decision can name its
  target honestly;
- any auto-promotion / policy-based application of a promotion;
- granular promotion diff rows in a dedicated container, plus a distinct
  `Signal.type` value with separate feedback budgeting for the success channel;
- real digest computation, rescan, and the canonical JSON Schema for any new
  promotion contract.

## Consequences

### Positive

- The success branch finally has a modeled payoff, drawn rather than asserted.
- Zero vocabulary growth: the flow is fully expressible with existing Signal +
  Decision(kind:'promotion') + relationships + Decision.scope.
- Safety is provable: post-terminal, non-blocking, human-gated, authority-free,
  bounded by the same feedback guards.

### Costs and risks

- In Stage 0 the "learning" is entirely a human authoring a diff and a human
  accepting it; the value depends on a deferred engine, so the deferred-engine
  note must appear wherever the success branch is shown, or the reframe reads as
  vaporware.
- The success channel observes the Run's **own** output, unlike a rescan which
  observes independent repository ground truth; this self-observation is a
  self-reinforcement risk, and with auto-demotion deferred the only interim guard
  against institutionalizing a subtly flawed self-written pattern is the human
  floor + digest-pin + rescan.
- Reusing `run.feedback` for a success promotion slightly blurs failure-feedback
  vs success-promotion semantics until a distinguishing value is added.
- Demonstrating the exemplar re-pin required one additive `Decision.target.type`
  value (`context-pack`): the contract grows by a single union member for a demo
  whose applying runtime is still deferred. The alternative — an Area-boundary
  confirmation needing no contract change — was rejected as too pale to convey the
  concept under review.
- Drift detection and the re-pin judgment must stay visibly separate, or the demo
  re-introduces exactly the determinism-laundering the panel rejected.

## Alternatives considered

- **A `Promotion` record / `StudioFixture.promotions[]` container.** Rejected: a
  promotion is fully expressible as a `Decision(kind:'promotion')` over reviewed
  config; the container is speculative machinery.
- **Optional `Case.proposedPromotions` / `Case.promotionDecisionId` fields.**
  Rejected: navigability is already provided by `Case.signalIds` /
  `decisionIds` / `relationships`, and per-entry governance by `Decision.scope`;
  two usually-empty fields on the primary noun for a deferred engine is anti-YAGNI.
- **`ProfileDiffEntry.basis` / `proofIds`, and a confidence-1 exemplar re-pin.**
  Rejected as determinism-laundering: only drift _detection_ is deterministic, not
  the judgment that a changed file is exemplary; stamping it `confidence:1` would
  dress a human judgment as a deterministic fact.
- **Routing the success promotion through Case-acceptance
  (`Inbox → Proposed Case → accept Case?`).** Rejected: a config-diff promotion is
  not a Case proposal; it belongs in the promotion/diff-review lane, mirroring the
  rescan lane, never the Case-acceptance gate.

## Stage 0 boundary

Stage 0 adds: the concept-model additions above; a dashed, non-gating
success-branch edge into a human-floor promotion gate in `runtime-loop.mmd`; one
demo-labeled completed+verified Case that proposes a single pending promotion
Decision — re-pinning a project pack's drifted exemplar, confidence < 1; and a Studio
promotion-review surface that reuses the Project-Profile diff/Decision affordance
under progressive disclosure, alongside a deterministic "pinned exemplar drifted"
indicator computed from the completed Run's declared effects. It implements no
engine, computes no promotion, and applies nothing.

## Review prompts

- Is guardrail-maturation the right primary identity, in the safety-true wording?
- Is "a verified Case is a second producer of reviewed-config changes" a clear and
  safe generalization of the rescan principle?
- Does the demo separate deterministic drift detection from the judgment to
  re-pin clearly enough, and is `context-pack` the right target-type name?
- Is the self-reinforcement risk of self-observation acceptable under the human
  floor until auto-demotion exists?
