# Active decision index

> **Status: maintained index.** Created by consolidation session `C00`
> (2026-07-30). Every session that adds an ADR or changes one's standing updates
> this file in the same commit; `C14` audits it against the files.

**ADR files are immutable.** A decision is never rewritten to match what
happened later: it is superseded, amended, or appended to with a dated note. That
rule is what makes the record trustworthy, and it is also why a reader cannot
learn the _current_ state by opening thirty-nine files. **This index carries the
state; the files carry the decisions.**

Where to look first for what exists today:
[`../architecture/current-architecture.md`](../architecture/current-architecture.md).
What is deferred and what fired:
[`../engineering/deferral-and-build-order-status.md`](../engineering/deferral-and-build-order-status.md).

## Conventions

- **Runtime ADRs run eight ahead of their increment**: runtime increment `N` is
  ADR-`N + 8`. ADR-0001–0008 are Stage 0 records with no increment.
  `tools/self-host/increment-facts.test.ts` encodes that offset. **It stops
  computing when the consolidation program ends** — consolidation ADRs take
  numbers from the same sequence — and `C14` owns re-pointing it (ADR-0039 D-C).
- **Status vocabulary.** `Accepted` — the owner approved the closing report that
  carried it. `Proposed` — recorded, not yet approved. `Review Draft (Proposed)`
  — a Stage 0 direction never implemented. `Amended by` — a later ADR changed
  part of it without superseding it.

## The index

| ADR                                                          | Subject                                                               | Increment | Status                                 | Standing                                                                                            |
| ------------------------------------------------------------ | --------------------------------------------------------------------- | --------- | -------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [0001](0001-repository-and-product-ownership.md)             | Repository and product ownership; the consumer/evidence boundary      | Stage 0   | Accepted                               | active                                                                                              |
| [0002](0002-pnpm-nx-modular-monolith.md)                     | pnpm/Nx monorepo and modular monolith                                 | Stage 0   | Accepted                               | active                                                                                              |
| [0003](0003-public-contracts-and-agent-surfaces.md)          | Public contracts and agent surfaces                                   | Stage 0   | Accepted                               | active; the MCP surface it anticipates does not exist                                               |
| [0004](0004-portable-state-and-derived-read-model.md)        | Portable state authority and derived read model                       | Stage 0   | Accepted                               | active                                                                                              |
| [0005](0005-observability-diagnostics-and-verbosity.md)      | Observability, diagnostics, verbosity/capture independence            | Stage 0   | Accepted                               | active; OTLP export not built (entry 16)                                                            |
| [0006](0006-isolated-consumer-validation-ladder.md)          | Isolated consumer validation and the adoption ladder                  | Stage 0   | Accepted                               | active                                                                                              |
| [0007](0007-per-step-execution-and-composable-context.md)    | Per-step execution and composable context                             | Stage 0   | Accepted, **amended by 0012 and 0017** | active as amended                                                                                   |
| [0008](0008-learning-at-completion-as-reviewed-promotion.md) | Learning at completion as reviewed promotion                          | Stage 0   | **Review Draft (Proposed)**            | **not implemented**; no promotion mechanism exists                                                  |
| [0009](0009-first-runtime-increment-and-observe-boundary.md) | The first runtime increment and the Observe boundary                  | 1         | Accepted                               | active                                                                                              |
| [0010](0010-self-hosting-observe-and-the-demo.md)            | Self-hosting Observe and the one-command demo                         | 2         | Accepted                               | active                                                                                              |
| [0011](0011-the-first-agent-step.md)                         | The first `agent` step and the grounding Check                        | 3         | Accepted                               | active; `agent` is now the frozen alias of `inference`                                              |
| [0012](0012-the-agent-surface-and-the-live-path.md)          | Who answers an agent step: the surface and the live path              | 4         | Accepted                               | active                                                                                              |
| [0013](0013-project-provenance-procedures.md)                | Project-owned Procedures and the acceptance Decision                  | 5         | Accepted                               | active                                                                                              |
| [0014](0014-the-increments-own-definition-of-done.md)        | The increment's own definition of done                                | 6         | Accepted                               | active                                                                                              |
| [0015](0015-the-first-real-consumer-declaration.md)          | The first real consumer declaration (Nestfolio, hermetic)             | 7         | Accepted                               | active; also the Nestfolio testbed authorization                                                    |
| [0016](0016-rescan-diffs-and-the-widening.md)                | Rescans propose diffs; superseding acceptance                         | 8         | Accepted                               | active; its open review prompt was answered by 0037 (entry 20)                                      |
| [0017](0017-model-catalog-tiers-snapshots-and-the-record.md) | Catalog ids name a tier, not a generation                             | 9         | Accepted                               | active                                                                                              |
| [0018](0018-nestfolio-for-real.md)                           | Nestfolio for real: tracked-bytes copy and sidecar                    | 10        | Accepted                               | active                                                                                              |
| [0019](0019-the-declared-boundary.md)                        | The declared boundary — TAP only, resolved consumer-side              | 11        | Accepted                               | active                                                                                              |
| [0020](0020-real-adoption-the-committed-declaration.md)      | Real adoption, declaration half; the runner's exit contract           | 12        | Accepted                               | active; D-C endorses the runner's separate exit vocabulary without binding either                   |
| [0021](0021-real-adoption-the-acceptance-half.md)            | Real adoption, acceptance half                                        | 13        | Accepted                               | active                                                                                              |
| [0022](0022-committed-run-history.md)                        | Committed Run history and the byte-prefix chain                       | 14        | Accepted                               | active                                                                                              |
| [0023](0023-the-first-corrections.md)                        | The first corrections to the product's own code                       | 15        | Accepted                               | active; its warning about two overlapping target documents is answered by `current-architecture.md` |
| [0024](0024-the-format-revision.md)                          | The ledger format revision (format 2)                                 | 16        | Accepted, **amended by 0026**          | active as amended                                                                                   |
| [0025](0025-delegation-flow-1-step-1.md)                     | Delegation — Flow 1 step 1                                            | 17        | Accepted                               | active; **D-N** splits jurisdiction between the two architecture documents                          |
| [0026](0026-the-arc-proof-and-the-reviewed-bounds.md)        | The arc proof and the reviewed command bounds                         | 18        | Accepted                               | active                                                                                              |
| [0027](0027-the-widened-runner-and-the-second-real-run.md)   | The widened runner and the second real delegated run                  | 19        | Accepted                               | active                                                                                              |
| [0028](0028-the-front-door.md)                               | `continuity poll` — GitHub intake, polling only                       | 20        | Accepted                               | active                                                                                              |
| [0029](0029-the-candidate-branch-and-the-pull-request.md)    | The candidate branch and the pull request                             | 21        | Accepted                               | active; quotes entry 6's trigger **in full** at `:75-76`                                            |
| [0030](0030-continuous-operation-and-where-c3-lands.md)      | Continuous operation, C3, the run lock, one published candidate       | 22        | Accepted                               | active; **appended to** by a dated note from increment 30                                           |
| [0031](0031-the-runtime-backed-studio.md)                    | The runtime-backed Studio (read-only)                                 | 23        | Accepted                               | active                                                                                              |
| [0032](0032-the-last-mile-out-of-the-laboratory.md)          | The last mile — the first real publish                                | 24        | Accepted                               | active                                                                                              |
| [0033](0033-the-studio-that-acts.md)                         | The Studio that acts — one act, and what it may not do                | 25        | Accepted                               | active; **errata below**                                                                            |
| [0034](0034-durable-run-resumption.md)                       | Durable Run resumption — what a continuation may not carry            | 26        | Accepted                               | active; **errata below**                                                                            |
| [0035](0035-verifying-that-the-change-was-made.md)           | The scope Check; build-order step 8's three refused sources (**D-B**) | 27        | Accepted                               | active                                                                                              |
| [0036](0036-what-a-person-is-asked-to-review.md)             | The base-branch gap, observed; the fifty-path cap (**D-L**)           | 28        | Accepted                               | active                                                                                              |
| [0037](0037-the-declaration-moved.md)                        | A Profile's facts are a record, its bindings are authority            | 29        | Accepted                               | active                                                                                              |
| [0038](0038-the-pass-nobody-watched-start.md)                | The pass nobody watched start — the first unattended dispatch         | 30        | **Proposed**                           | active; **stays `Proposed` for the whole consolidation program** (ADR-0039 D-C)                     |
| [0039](0039-the-consolidation-program.md)                    | The consolidation program: cadence, entry-6 adjudication, the carrier | `C00`     | **Proposed**                           | active                                                                                              |

## Errata in immutable records

Facts that are wrong in a record that may not be edited. Each is corrected where
the live document lives; the ADR keeps its bytes.

| Record                                   | What is wrong                                                                                                                          | Where the correction lives                                                                                                                                               |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `0034-durable-run-resumption.md:294-295` | Quotes deferral entry 6's trigger as "_the first effect whose outcome was lost or double-applied_", dropping "or unattended dispatch". | `continuity-core-spec.md:1138` carries the full wording; the spec's own truncated citation at `:1421-1422` was corrected by `C00`. ADR-0039 D-D adjudicates the trigger. |
| `0033-the-studio-that-acts.md:605`       | Repeats the `event_count` error — the Studio's accepted-event count presented as a transition count.                                   | `current-architecture.md` §8 records the defect; `C04` fixes the rendering and the label.                                                                                |

## Decisions that are recorded but not built

Read this list before assuming a decision describes running code.

| Decision                                                  | State                                                                                                                                                                                                    |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ADR-0008 — learning at completion as a reviewed promotion | Review Draft; no promotion, escalation, retry or learning mechanism exists.                                                                                                                              |
| ADR-0034's invariant-5 completion                         | Exercised **in part**: delegated and publishing Procedures refuse continuation by name. The gap is build-order step 8, **blocked** (ADR-0035 D-B), designed in ADR-0039 D-F, implemented in `C07`/`C09`. |
| ADR-0029's publication recovery                           | The crash window between the provider's acceptance and the local append is named in `continuity-core-spec.md:1414-1418` and is not closed. `C08`.                                                        |
| ADR-0032 D-L / entry 19 — the feedback Signal             | Invariant 7 has never been demonstrated; there is no producer of feedback Signals at all.                                                                                                                |
