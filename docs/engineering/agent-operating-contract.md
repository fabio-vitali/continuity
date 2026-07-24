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

## Current phase: Runtime increment 5 — the consumer's own Procedure

**Replaced wholesale when a human opens the next phase.**

Increment 4 is complete on its branch and ADR-0012 is Accepted. It made both
answer paths real, but one of them only in principle: a consumer chooses the
live path "by publishing a Procedure version that names a live entry", and no
consumer could publish a Procedure at all, because only product-shipped
definitions loaded. This phase builds the missing rung.

The decision (recorded in ADR-0013): **project-provenance Procedure
definitions** — consumer-owned, committed under `.continuity/procedures/`,
reviewed through an explicit acceptance Decision, and digest-pinned like every
other definition. A definition file has no authority by presence: a file
arriving is like a Signal arriving, and arrival never grants authority. The
consumer runs `continuity procedure accept <path> --reason <code>`, which
validates, resolves every named model against the shipped catalog, refuses
anything but non-mutating `project.*` project-provenance definitions, and
records product truth — a `decision.recorded` plus a `procedure.accepted`
event, the same pair the profile acceptance writes. Afterwards the definition
loads only while the file's digest still equals the accepted digest; every
refusal is closed and names its exact reason.

Headline deliverables: (1) the project definition source and its load rules;
(2) the acceptance surface, with provenance labels wherever a Procedure is
named; (3) the additive schema evolution the acceptance event requires;
(4) the guard rework that follows the new directory; (5) demo scenario F and
the hermetic consumer proofs, including the live fail-closed proof;
(6) this repository's own project Procedure, accepted and answered through
the agent surface; (7) the reworked live test, which now proves the
_consumer-reachable_ live path once; (8) ADR-0013, the documentation it
requires, and the increment-6 design brief.

**This opens the live path to real consumers, and this repository still
publishes none.** A consumer may commit and accept a live-bound project
Procedure. No tracked file of this repository — including anything under
`.continuity/procedures/` — names a live catalog entry in a binding position,
and a guard enforces exactly that.

### Authorized in this phase

- project-provenance Procedure definitions: a consumer-owned committed file
  under `.continuity/procedures/`, loaded through the same
  `DefinitionSourcePort` as the product's own, and only when its digest equals
  the digest the ledger recorded at acceptance. Continuity never writes a
  definition file — not on accept, not ever; the only thing acceptance writes
  is the ledger. Re-accepting the same id@version with the same digest is a
  friendly no-op; with a different digest it is refused, because a changed
  definition is a new version and never a rewrite;
- the closed refusal set, each proven by a test that commits the violation
  deliberately: not accepted, drifted since acceptance, `mutating: true`,
  provenance other than `project`, an id outside the `project.` namespace, a
  model or advisory request the shipped catalog does not list;
- `continuity procedure accept <path> --reason <code>`, and provenance labels
  on the surfaces that name a Procedure — the agent brief, `inspect case`,
  `inspect run`, and the `--help` catalogue;
- additive schema evolution, under ADR-0011's D6 rule (every committed
  instance keeps its bytes, digest, and validity): a new `procedure.accepted`
  event, the envelope `type` enum gaining that value, and envelope
  `schema_version` widening to accept `0.3.0`. `procedure-definition` already
  declares `provenance: ["product", "project"]` and needs no change;
- what a project Procedure may contain: command steps against reviewed profile
  commands, agent steps naming any catalogued channel — including a live entry
  — and check steps referencing **product-shipped Checks only**;
- the guard rework: `.continuity/procedures/` joins the committed-records list,
  and guard 10 treats a project Procedure file as a Procedure definition, with
  the advisory `requested` subtree still exempt — each guard verified against a
  deliberate violation before being trusted;
- demo scenario F over Tiny Orders, hermetic and free, the demo script playing
  the external coding agent and saying so; the hermetic consumer proofs of the
  whole rung, including a live-bound project Procedure **generated at test
  time** whose Run without a key fails closed and falls back to nothing;
- one non-live project Procedure committed by this repository, accepted through
  the CLI, and one self-hosted Case answered through the public agent surface;
- `pnpm test:live`, reworked to prove the consumer-reachable path: a temp
  consumer with the packed CLI, a live-bound project Procedure generated at
  test time and accepted through the CLI, opt-in behind `ANTHROPIC_API_KEY` and
  `CONTINUITY_LIVE_TEST=1`, failing loudly without them, run exactly once, and
  aborting above $0.10;
- the three cleanups: `docs/review/screenshots/*.png` become untracked build
  output, the transiently failing Playwright scroll poll is stabilized or
  decoupled from the behavioral assertions, and the `est_tokens` label gains
  its honest caveat — it covers the composed slices only, and a provider's
  count of the full message runs higher;
- ADR-0013, the documentation it requires, and
  `~/continuity-handoffs/inc6-design.md`;
- local commits on the increment branch. Nothing is pushed, tagged, or opened
  as a pull request: the single push authorization was spent in increment 3,
  and a new one needs Fabio's explicit request.

### Not authorized in this phase

- **no unattended entry point — scheduler, watcher, or signal-driven auto-run
  — may be built before a spend budget exists.** The budget, when it becomes
  real, is reviewed configuration, denominated in calls or tokens and never in
  currency, enforced fail-closed before the call;
- **no agent-step output may cross out of the Run record** — into a Check
  parameter, a completion condition, a Signal, a profile fact, or a promotion
  — before a trust upgrade beyond quotation exists. Until then the grounding
  Check's narrowness is load-bearing and is labeled on every surface;
- project-provenance **Check** definitions: evaluator code is product-owned,
  and a project Check could only rebind existing evaluators;
- revocation of an accepted definition (a consumer stops using one by removing
  the file; the acceptance record stays in the immutable ledger);
- mutating Procedures and the mutation-approval gate; escalation, retry, and
  `prior_run_id`; any per-run or CLI override of model or effort — ADR-0011's
  D5 human floor holds;
- any monetary figure in product truth, the explanation, or any CLI surface;
- automatic fallback between answer paths, in either direction, ever;
- Context Packs, Context Recipes, Areas, or project-layer guidance;
- MCP server, HTTP API, or SSE — the CLI remains the agent surface, and MCP
  remains the named first-class future surface;
- Run resume; feedback Signal emission or FeedbackGuard; promotion or learning
  (ADR-0008); the SQLite read model; OTLP export; wiring Studio to the runtime;
- multi-writer concurrency, authentication, or Nestfolio; growing Tiny Orders
  beyond scenario F;
- any change to `run-explanation.schema.json`, and any change to the bytes of a
  file whose digest the committed ledger cites.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test`
7. `pnpm test:tap` — the reviewed TAP slice, within the profile's declared
   bounds
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer`
11. `pnpm guards` — including the committed `.continuity/` categories
12. `pnpm demo` — six scenarios from checkpoint 6 on, each ending as narrated
13. report the exact commands and results plus `git status --short`, the
    current branch, and the push state — at every checkpoint of this
    increment, that nothing was pushed, tagged, or opened as a pull request

Steps 2–12 are available as `pnpm verify`. The chain's hermeticity is
**reviewed configuration plus guards**, as increment 4 established: every
Procedure and fixture the chain touches names a non-live catalog entry, guards
enforce exactly that across product definitions and the new project directory,
and the live adapter fails closed without a key. `pnpm test:live` is never part
of this chain; it is the increment's one deliberate spender, run once at its
own checkpoint.

### Invariants this increment does not exercise

State this plainly in every report. Increment 5 makes exactly one live model
call, inside the opt-in live test; every other path replays and spends nothing.
It does not demonstrate the mutation-approval gate, the feedback loop and its
guards (invariant 7), Run resume, rescan and Project Profile diffs, semantic
scan suggestions, Context Packs or Areas, escalation or retry, promotion or
learning (ADR-0008), HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model,
OTLP export, or multi-writer concurrency. The grounding Check still verifies
quotation only — not relevance, selection quality, or correctness — and the
reported model of an externally supplied answer is a claim Continuity cannot
verify; trust in the answer comes from the grounding Check, not from
provenance. Both limits are stated on every surface that shows them. No
unattended consumer exists: every Signal and every Run in every ledger was
started by a human at a keyboard.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-6 design session, started with
`Run ~/continuity-handoffs/inc6-design.md`. That increment's implementation
session marks ADR-0013 Accepted in its first commit if Fabio's approval stands.
