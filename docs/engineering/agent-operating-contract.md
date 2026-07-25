# Agent Operating Contract

This is the canonical, model-independent operating contract for coding agents
working in the `continuity` repository. Root entry files may point here but must
not duplicate or override substantive instructions.

## How this document is layered

Everything above "Current phase" is **durable**: it holds while the product
exists and changes only through a deliberate product decision.

"Current phase" is **phase-scoped**: it holds only for the active increment and
is **replaced wholesale**, in its own commit, when a human opens the next phase.
Read it before planning any change.

Keep the two layers apart. Phase-specific scope, verification sets, and
next-step recommendations belong in the phase section, never in the durable
sections — mixing them is what makes this document contradict itself at every
transition.

## Instruction and document status

- Follow the current human request and applicable execution-environment safety
  rules first.
- Follow this contract for repository work unless the human explicitly changes
  it.
- Product and architecture documents marked **Review Draft** describe proposed
  direction. Preserve their scope controls, but do not present an ADR as
  accepted or silently turn a proposal into runtime behavior.
- If a requested change conflicts with a documented invariant, identify the
  conflict and ask for or record the intended decision rather than hiding it.

## Repository identity

- Product name: **Continuity**.
- Repository, package command, and CLI name: **`continuity`**.
- This repository owns product implementation and public product contracts.
- Consumer repositories remain native projects and contain only a thin
  `.continuity/` integration surface.

Everything is written in English: replies to Fabio, repository files, source,
schemas, fixtures, diagrams, ADRs, test names, and commit subjects. Fabio may
write in Italian; answer in English regardless.

## Product invariants

Preserve these rules in docs, fixtures, UI language, and code:

1. A **Case** is the primary product object. Backlog is a Case view; Audit is a
   family of Procedures and Checks over the same lifecycle.
2. Only the Case Engine accepts state transitions.
3. Signals and triggers may be captured, validated, deduplicated, correlated,
   and proposed automatically, but they never gain mutation authority.
4. A mutating Run requires human confirmation by default. Later policy-based
   auto-run is explicit and opt-in. Procedure and policy promotion retain a
   human floor.
5. A Run is one durable, resumable attempt bound to exact Procedure and policy
   versions.
6. Completion follows declared Checks and Proof, not command success alone.
7. Feedback Signals re-enter the Inbox without inherited authority and require
   origin/causation tracking, deduplication, rate limits, maximum depth, and a
   circuit breaker.
8. Project scans begin deterministically, label semantic suggestions, expose
   source and confidence, and produce a reviewed Project Profile. Rescans
   propose diffs; they never silently rewrite accepted configuration.

Use the small public vocabulary consistently: Signal, Case, Run, Procedure,
Check, Decision, Project Profile, and supporting Proof. Keep adapter, executor,
ledger, projection, trace, and shim terminology behind progressive disclosure.

An increment that does not exercise an invariant must say so plainly. Never
report an invariant as demonstrated because the code looks close to it.

## Architecture boundaries

- Treat Continuity as one local modular product, not a set of microservices.
- Every UI, CLI, HTTP, and later MCP surface invokes the same application
  commands and queries.
- Keep the physical package design coarse. Add a package only when it contains
  working code needed by the current increment.
- Point dependencies inward toward contracts and domain ports. Apps are
  composition roots; packages never import apps.
- Use versioned Procedures and Checks with a small set of typed executors. Do
  not introduce a general arbitrary plugin bus.
- Nx is development/build orchestration only and must not be required by a
  consumer.
- Never vendor the Continuity runtime into a consumer or implement product
  behavior in model-specific shims.

The coding agent is an external actor. MCP is the model-neutral first-class
agent surface; CLI and local HTTP/OpenAPI are equivalent stable surfaces.
Model-specific Skills and hooks remain generated, replaceable invocation shims.

## Contracts and implementation direction

- Use pnpm workspaces and Nx, Node.js 24 LTS, strict TypeScript, and ESM.
- Pin dependency versions in the lockfile; keep dependencies and package count
  proportionate to the current increment.
- JSON Schema Draft 2020-12 is canonical for public data contracts. Generated
  TypeScript types are not the source of truth.
- Persisted and exchanged JSON uses `snake_case`; in-memory TypeScript uses
  camelCase. Do not introduce a second JSON style.
- Use OpenAPI 3.1 for the local HTTP contract, a CloudEvents 1.0-compatible
  Signal envelope, and Ajv for runtime validation.
- Use React and Vite for Studio and target WCAG 2.2 AA.
- Use Vitest for unit/contract tests and Playwright for browser/E2E tests.
- Add property-based transition tests once the Case Engine is implemented.
- Start distribution with a versioned npm package exposing `continuity`; a
  self-contained executable is a later concern.

Do not scaffold empty target packages, speculative adapters, or placeholders
that suggest unsupported runtime capability.

## State and observability contract

Reviewed Git-portable configuration and an immutable accepted-event ledger are
authoritative. The local read model is rebuildable and disposable behind a
storage port. Raw logs and content-addressed evidence remain optional/local
until explicitly retained or exported.

Keep three planes distinct:

- product truth: required accepted events, Decisions, transitions, effects,
  Checks, and Proof;
- operational telemetry: correlated traces, logs, metrics, timings, retries,
  boundaries, and typed failures; and
- explanation/diagnostics: sanitized structured reasons, inputs, versions,
  actions, effects, evidence, and correlations.

Failure to persist required product truth fails a transition closed. Failure to
retain or export optional telemetry never changes a Run outcome.

Presentation verbosity (`quiet`, `normal`, `detailed`, `diagnostic`) and capture
policy (`minimal`, `standard`, time-bounded `diagnostic`) are independent.
Neither changes required truth; verbosity never changes execution or capture.

Use OpenTelemetry APIs/semantic conventions and W3C Trace Context-compatible
propagation when runtime instrumentation begins. Define a small allowlisted
Continuity semantic convention rather than ad hoc attributes. Remote OTLP export
is optional and disabled by default; local inspection must be complete without
a Collector.

Never request or store hidden chain-of-thought. Raw prompts/responses, secrets,
PII, and source contents are excluded by default. Diagnostic exceptions require
explicit allowlists, redaction, bounded payloads, retention and expiry, plus a
sanitized preview before export.

## Consumer and evidence boundaries

The following repositories are read-only evidence:

- `~/WebstormProjects/continuity-lab`
- `~/WebstormProjects/nestfolio`

Do not modify them. Do not copy their governance, migration state, Skills,
consumer policy, or domain architecture into Continuity. Targeted fact checks
are permitted when the active task requires evidence.

Preserve the existing untracked `.idea/` directory. Keep it ignored and never
delete or modify it.

Consumer integration tests must copy a fixture into a dedicated temporary
directory, initialize a separate Git repository, and install packed public
Continuity artifacts. Consumers must not import private workspace packages,
depend on Nx, or reach into monorepo paths.

## Working method

Until self-hosting can carry this work, development follows the two-session
loop defined in `docs/engineering/development-loop.md`: design sessions
produce implementation handoffs under `~/continuity-handoffs/`, and
implementation sessions own every repository mutation. (Adopted 2026-07-22 by
product decision.)

Before editing:

1. Read this contract and the directly relevant product/architecture drafts in
   full.
2. Inspect repository status and existing files. Treat unrelated changes as
   user-owned and preserve them.
3. Confirm the active phase from the phase section and make the smallest plan
   that completes the requested outcome.
4. Resolve target paths explicitly before any destructive action.

While editing:

- keep changes focused and avoid opportunistic refactors;
- prefer existing scripts, conventions, fixtures, and components;
- keep public language aligned with the concept model;
- label fixture/demo behavior visibly;
- do not expose secrets or private reasoning in source, fixtures, screenshots,
  logs, or command output; and
- update relevant review documentation when a product-facing assumption changes.

Do not delete, overwrite, or rewrite user work to make validation pass. Never
use destructive repository commands such as `git reset --hard`.

Do not create a commit, tag, release, pull request, or push unless the human
explicitly requests that change or the current phase section authorizes it.
Pushing, tagging, and opening pull requests always require an explicit human
request, whatever the phase section says about local commits.

## Verification and reporting

Run checks proportional to the change; the current phase section defines the
expected set for a complete checkpoint.

If a check cannot run, report the exact reason and distinguish it from a passing
result. Do not weaken checks, silence failures, or claim fresh-install behavior
without performing it.

At handoff, summarize changed files, noteworthy decisions, remaining review
questions, the state of any external change (commit, tag, push), and exactly one
recommended next operation.

---

## Current phase: Runtime increment 9 — the catalog meets model churn: tiers, snapshots, and the record

**Replaced wholesale when a human opens the next phase.**

Increment 8 is complete on its branch and ADR-0016 is Accepted. Invariant 8 is
demonstrated in full for the first time — deterministic scan, reviewed
acceptance, rescan proposing diffs, a superseding second acceptance, never a
silent rewrite — and the widening/exit-code Check retired their recorded
deferral. Increment 8 also named, and built none of, the increment-9
candidate (ADR-0016 D9): Claude Opus 5 shipped 2026-07-25, the shipped catalog
still lists `anthropic.claude-opus-4-8`, and the first real model-generation
change turns the Model Catalog from a quiet resource into a real design seam.

This phase answers one question wearing several hats: **does a Model Catalog
entry id name a capability tier, or a model generation?** — and ships the
refresh, the `catalog_version` snapshot the answer requires, the retirement of
the unread `capabilities` array, and the ADR-0007 documentation debt the
2026-07-25 process-findings review found.

**An entry id names a capability tier; the concrete generation lives only in
`label` and `answered_via.wire_model_id`** — the tier names are the vendor's
own product lines (Opus, Sonnet, Fable, Haiku), not an invented strength
ranking. Three tier ids are new (`anthropic.claude-opus`,
`anthropic.claude-sonnet`, `anthropic.claude-fable`); `anthropic.claude-haiku-4-5`
stays generation-named because a frozen accepted Procedure cites it and it has
not itself had a generation change; `anthropic.claude-opus-4-8` is removed,
confirmed unreferenced by any committed `.continuity/` bytes. This does not
overturn ADR-0007's rejection of "abstract tiers only" — every tier id here
still resolves, through `wire_model_id`, to one concrete wire model.

`catalog_version` becomes an optional field on `StepExecution`, captured at the
actual routed invoke, surfaced on the run explanation and on `inspect
run`/`inspect case`. `capabilities` is removed entirely from both schemas and
from `queries.ts` — an optional-but-unused field is the same defect as a
required-but-unused one. `offered` is added (additive, default true) to tell a
future listing surface which entries to suggest by default;
`anthropic.claude-haiku-4-5` is the only entry set to `false`. ADR-0007 is
amended in place (status becomes Accepted, amended by ADR-0012 and ADR-0017),
and the executed 2026-07-25 status decision runs alongside it: ADR-0001–0006
become Accepted, dated by the increment that consumed each; ADR-0008 stays
Review Draft.

The four 2026-07-25 process-findings gaps (Decision revisit condition,
Decision supersession field, unused-declaration guard, external staleness
Signal) are cut again, each with its own reason — the tentative fold-in ADR-
0016 D9 suggested does not hold, since no new domain `Decision` object is
created anywhere in this increment's actual work.

**This increment invokes no model on any default path.** One narrow, gated
exception exists (the live smoke test) and requires Fabio's explicit
authorization before it spends anything; the default is a hermetic dispatch
test instead.

### Authorized in this phase

- **the tier refresh**: new file `packages/runtime/models/model-catalog.1.2.0.json`
  (`schema_version: "0.3.0"`, `version: "1.2.0"`), replacing `1.1.0.json`;
  `anthropic.claude-opus`, `anthropic.claude-sonnet`, `anthropic.claude-fable`
  as new tier entries with sourced (not invented) `cost_relative` and
  `supported_efforts`; `anthropic.claude-haiku-4-5` kept, `capabilities`
  dropped, `offered: false` added; `anthropic.claude-opus-4-8` removed after a
  confirming grep sweep; `recorded.no-model-invoked` and
  `external.agent-supplied` otherwise byte-identical;
- **`capabilities` retirement**: dropped from `model-catalog.schema.json` and
  from `run-explanation.schema.json`'s embedded execution shape;
  `schema_version` enum gains `"0.3.0"` while `"0.1.0"`/`"0.2.0"` stay
  accepted; `queries.ts`'s catalog-entry projection drops the field; the
  both-versions-accepted contract test extends to 0.1.0/0.2.0/0.3.0 accepted,
  0.4.0 refused; a grep sweep accounts for every remaining reference;
- **the `offered` field**: additive optional boolean on catalog entries,
  presentation-only, gates no Procedure authoring or Run execution;
- **the `catalog_version` snapshot**: optional field on
  `step-execution.schema.json`, captured at the router's actual invoke (not at
  Procedure load-time validation), surfaced on `run-explanation.schema.json`
  and on `inspect run`/`inspect case`; a replay test proving every
  pre-increment-9 execution (lacking the field) still validates and renders;
- **`tools/guards/check-boundaries.mjs`'s hardcoded catalog filename**, updated
  to the refreshed file, re-verified against the new four-entry live set;
- **the ADR-0007 amendment written into ADR-0007 itself**: status becomes
  Accepted, amended by ADR-0012 and ADR-0017; an amendment section records the
  `modelDefault` supersession (ADR-0012 D2), the `capabilities` retirement,
  the tier clarification (what moved, what didn't), and the `selected_by`
  dead-value judgment note; `docs/architecture/target-architecture.md:241` is
  corrected to describe the tier/wire-id shape;
- **the executed ADR status changes**: ADR-0001 through ADR-0006 marked
  Accepted, dated by the increment that consumed each; ADR-0008 stays Review
  Draft (Proposed);
- **self-hosting, unchanged**: the same ten facts, confirmed still passing —
  no eleventh fact, since this increment touches none of their evidence
  surfaces;
- this repository's own **increment-9 Case**, opened from a Signal `--from` a
  committed proposal, ten conditions reading ADR-0017, accepted, run green on
  the already-accepted `project.increment-is-complete@1.0.0`, records
  committed;
- **the live smoke test, gated**: asked-and-decided one way or the other —
  either run under Fabio's explicit authorization (extending
  `tools/live-test/live-call.livetest.ts`, one trivial call per new tier), or
  skipped in favor of the default hermetic dispatch test (fake `fetchImpl`,
  proving the router resolves each new tier id to the correct `wireModelId`
  and effort mapping without a network call);
- **ADR-0017** (the tier decision, the refresh table, the `catalog_version`
  and `offered` additions, the ADR-0007 amendment summary, the `selected_by`
  note, the four process-findings gaps cut with their reasons, the ten-fact
  self-hosting decision, deviations, and the increment-10 candidate), and
  `~/continuity-handoffs/inc10-design.md`;
- local commits on the increment branch.

### Not authorized in this phase

- **no escalation logic of any kind**, even though tiers make "bind the next
  tier up" mechanically trivial to write. ADR-0013 D3's gate is unchanged;
- **no automatic model or tier selection, retry-across-tiers, or
  failure-driven escalation.** A Procedure still names one exact catalog id,
  chosen by a human publishing a reviewed definition;
- **no Decision revisit condition, no Decision supersession field, no
  unused-declaration guard, no staleness Signal** — all four process-findings
  gaps, cut again, each with its own reason;
- **no new consumer scenario and no new demo scenario.** No new command, no
  new consumer-visible surface; demo scenarios A–I are unchanged and still end
  as narrated;
- **no listing/wizard surface built solely to display `offered`.** The field
  ships correctly now; a surface to render it is not owed by this increment;
- **no rung 2, no checkpoint manifest, and no Check that reads a commit
  subject** (ADR-0015 D3, ADR-0014 D12; unchanged, not expected to arise);
- **no unattended entry point** before the ADR-0014 D10 seven-item list
  exists; **no agent-step output crossing out of the Run record** (so no rung
  3); **no mutation of the working tree by Continuity**, no mutating
  Procedure, no mutation-approval gate;
- **no monetary figure** in product truth, the explanation, or any CLI
  surface;
- no MCP, HTTP/SSE, Studio-on-runtime, Context Packs, Recipes, Areas, Run
  resume, feedback Signal emission, promotion or learning, SQLite read model,
  OTLP export, or multi-writer concurrency;
- **no modification of `~/WebstormProjects/nestfolio` or
  `~/WebstormProjects/continuity-lab`.** Read-only evidence; nothing in this
  increment touches a consumer at all;
- **no push, tag, or pull request** — ever, without Fabio's explicit request;
- **no change to the bytes of the ledger-cited Procedure files**
  (`.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json`,
  `.continuity/procedures/project.increment-is-complete.1.0.0.procedure.json`)
  or any existing shipped check/procedure definition file. The committed
  `.continuity/profile.json` stays byte-identical — nothing in this increment
  touches the Project Profile at all.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check` — now validating `model-catalog.schema.json` 0.3.0
   and the widened `run-explanation`/`step-execution` shapes
6. `pnpm test`
7. `pnpm test:tap` — the reviewed TAP slice, still publishing ten facts
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — unchanged; this increment touches no consumer
11. `pnpm guards` — including the boundary guard re-pointed at the refreshed
    catalog file
12. `pnpm demo` — scenarios A–I, unchanged, each still ending as narrated
13. report the exact commands and results plus `git status --short`, the
    current branch, and that nothing was pushed, tagged, or opened as a pull
    request

Steps 2–12 are `pnpm verify`. The chain is hermetic by reviewed configuration
plus guards; `pnpm test:live` is **not** part of it and stays opt-in, requiring
Fabio's explicit authorization before it runs at all in this increment.
`pnpm guards` runs twice per chain (step 11 and inside `test:tap`); that is
intended.

### Invariants this increment does not exercise

State this plainly in every report. Increment 9 invokes no model on any
default path and spends nothing by default (the one gated exception is the
live smoke test, explicitly authorized or explicitly skipped). It does not
demonstrate: the mutation-approval gate, the feedback loop and its guards
(invariant 7), Run resume, semantic scan suggestions, Context Packs or Areas,
escalation or retry, promotion or learning, HTTP/SSE/MCP/Studio-on-runtime,
the SQLite read model, OTLP export, or multi-writer concurrency. The grounding
Check still verifies quotation only. **No unattended consumer exists:** every
Signal and every Run in every ledger was started by a human at a keyboard.
This increment touches no Project Profile, no consumer, and no rescan/diff
path at all — invariant 8 is neither exercised nor regressed; it simply is not
this increment's subject.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-10 design session, started with
`Run ~/continuity-handoffs/inc10-design.md`.
