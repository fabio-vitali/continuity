# Stage 0 Product Review Guide

> Status: **Review Draft**. This guide is for evaluating the diagrams and
> fixture-driven Studio prototype before any runtime foundation is implemented.

## What to review

View each of the four rendered diagrams at its normal reading size, then walk
through the Tiny Orders fixture scenario in Studio from the incoming test
failure to the verified or feedback outcome. Open the Run Inspector, change
presentation verbosity, preview the diagnostic bundle, and inspect a proposed
Project Profile diff. Also open a Run's per-step Execution panel (model, effort,
and composed context), read the derived cost shown before a mutation Decision, and
see the Model Catalog and reusable Context Packs in Automations and the consumer's
Areas and project-layer packs in Project.

Prototype behavior is illustrative fixture state. Review the mental model and
interaction contract, not backend completeness or performance.

## Exact questions for Fabio

Please answer each question by number. A short **yes/no + correction** is enough
where appropriate.

1. After the one-minute overview, how would you describe Continuity in one
   sentence? Is any essential idea missing from the diagram?
2. Do the six conceptual components feel like one coherent local product, or
   does any component look like an independent service or competing workflow?
3. Is **Case** clearly the primary work object? Are Backlog and Audit
   understandable as views/uses of the same lifecycle rather than separate
   systems?
4. At every point from Signal to Run, is it obvious who has authority and where
   a human Decision is required? Does any interaction imply that a trigger or
   feedback Signal can mutate the project automatically?
5. Can you follow the complete path from an integration/E2E failure through
   deduplication, Case acceptance, Procedure execution, Checks and Proof, then
   completion or feedback? Where does the path become ambiguous?
6. Does the Case view expose enough scope, completion conditions,
   relationships, Decisions, attempts, and feedback to let you decide what to
   do next without reconstructing context elsewhere?
7. Does onboarding make the difference clear between sourced facts, semantic
   suggestions, human review, the accepted Project Profile, and a later rescan
   diff? What additional provenance or confidence information would you need?
8. In the Run Inspector, can a human determine what input was considered, which
   Procedure and policy versions applied, why each Decision occurred, what
   actions and effects happened, what failed or retried, and what Proof supports
   the outcome? What is missing?
9. Would the same sanitized structured Run explanation be sufficient for a
   coding agent to diagnose or resume the work without transcript scraping? If
   not, which structured field or relationship is missing?
10. Do `quiet`, `normal`, `detailed`, and `diagnostic` presentation levels behave
    predictably? Is it clear that switching verbosity does not alter the Run,
    execution, capture policy, or durable product truth?
11. Does the diagnostic preview make redactions, excluded content, retention,
    expiry, and optional export clear enough to trust? Is any sensitive or
    internal material shown without a clear reason?
12. Is it clear how a failed Check becomes a correlated feedback Signal while
    deduplication, feedback-depth limits, rate limits, and a circuit breaker
    prevent recursive self-trigger storms?
13. Does the ownership/packaging view clearly separate product-owned runtime,
    the thin consumer `.continuity/` surface, native consumer assets, and
    model-specific generated shims? Does any boundary crossing look unsafe or
    unexplained?
14. Does any internal noun leak into the primary experience or compete with the
    public vocabulary: Signal, Case, Run, Procedure, Check, Decision, and
    Project Profile? Name each term that should be removed, renamed, or hidden.
15. Does the Tiny Orders -> self-hosting -> Nestfolio ladder feel like a credible
    progression of maturity without implying universal portability? What proof
    would you require before moving to the next target?
16. Which single diagram or Studio interaction should change first before the
    runtime foundation begins, and what decision should that change clarify?

## Additional prompts — per-step execution and composable context

These supporting records are new in this revision. They do not replace any
question above; answer any that apply.

- Is it clear that each `agent` step records the model, effort, and context it
  used, that this recorded choice is product truth, and that the cost shown is a
  relative estimate rather than a real charge?
- Does the cheapest-adequate rule read correctly across the two linked Runs — a
  cheap first attempt, then a new escalated Run once a judgment boundary is hit?
- Does the derived cost shown before a mutation Decision give enough visibility to
  weigh model power against spend?
- Are the layered Context Packs (`core`, `extension`, `project`) and the
  consumer's Areas legible, and is it clear that project packs and Areas are the
  consumer's own — reviewed like Facts, not product-fixed?
- Does the composed context make scoping obvious: what was included, what was
  excluded and why, and that an unreviewed project pack is left out?
- Is model neutrality preserved — does anything imply the product depends on a
  specific model rather than treating the catalog as replaceable?

## Decision requested

After answering, choose one outcome:

- **Revise Stage 0**: the mental model or control boundaries require another
  diagram/prototype iteration.
- **Approve the foundation direction**: incorporate the review notes and create
  a separate handoff for the first runtime increment.

Do not begin runtime implementation as part of this review.
