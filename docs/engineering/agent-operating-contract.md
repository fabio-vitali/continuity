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

## Current phase: Runtime increment 7 — the first real-world consumer declaration

**Replaced wholesale when a human opens the next phase.**

Increment 6 is complete on its branch and ADR-0014 is Accepted. An increment's
definition of done is now a committed, reviewable **Case**:
`case-proposal.schema.json`, `continuity case open --from`, the per-condition
Check fix, `.continuity/cases/` under the guards, eight self-hosted facts, and
the rung-1 project Procedure `project.increment-is-complete@1.0.0`, accepted
through the CLI. This repository stands on that rung and still publishes no live
path of its own.

This phase takes the first honest step toward the **named next consumer,
Nestfolio**: Continuity meets a _real-world_ project declaration for the first
time. The truthful form of the endgame, which every document this phase writes
uses:

> **Continuity becomes the authority on what must be true and whether it is
> true. The coding agent remains the thing that makes it true.**

The headline is to **prove the discover → propose → human-accepts → first
rung-1 Case path against Nestfolio's real declaration, hermetically, through the
packed binary — and to state plainly that onboarding a _declaration_ is not
running Nestfolio's _suite_.** Continuity discovers and proposes what a project's
`package.json` declares, never inventing; a human accepts; and the coding agent
still writes the assertions that judge it (ADR-0014 D7, unchanged).

Headline deliverables (ADR-0015): (1) a read-only fact-check of `continuity init`
against a throwaway copy of the real Nestfolio, its outcome quoted as evidence;
(2) a hermetic onboarding consumer whose `package.json` mirrors Nestfolio's
multi-script shape — many non-test scripts the scanner must ignore, several
`test`-prefixed scripts, and a bound test that is a deterministic hermetic stub —
proving the whole rung through the packed binary: `init` proposes and writes
nothing, the human selects the hermetic test via `--test-script`,
`init --accept --reason <code>` writes the profile and records the Decision, a
first rung-1 Case is opened from a reviewed proposal, and a Run on the shipped
`official.verify-declared-test@1.0.0` verifies green; (3) demo scenario H and a
consumer-test scenario covering that onboarding, each hermetic and free; (4) the
honest limits on every surface that shows this onboarding; (5) this repository's
own increment-7 Case and ADR-0015, and the increment-8 design brief.

**This increment invokes no model on any path and spends nothing.** The
onboarding rung uses the command-and-check Procedure with no agent step;
`pnpm test:live` is not run. Nestfolio's real `nx run-many -t test` fan-out and
its AWS/Angular suite are never installed or run.

### Authorized in this phase

- a **read-only fact-check** against the real Nestfolio: `continuity init` in its
  non-writing form, run against a **throwaway copy** of
  `~/WebstormProjects/nestfolio` (never the real directory in place), capturing
  what the scanner proposes from its real `package.json` — the facts discovered,
  the `test`-prefixed candidates, and the single bound command it defaults to.
  This is permitted evidence use; it must not modify
  `~/WebstormProjects/nestfolio` and must not run Nestfolio's tests. If the
  scanner refuses or mis-proposes against the real declaration, that is a
  design-level finding: **stop and ask Fabio**; do not teach the scanner to
  invent;
- a **hermetic onboarding consumer** in the shape the consumer test and demo
  already use — copy a fixture into a temp dir, `git init`, install the packed
  Continuity tarball, drive `continuity` — whose `package.json` mirrors a
  realistic, multi-script declaration in Nestfolio's shape, with a bound test
  that is a deterministic hermetic stub. Prove end to end: `init` proposes and
  writes nothing → the human selects the hermetic test via `--test-script` →
  `init --accept --reason <code>` writes the profile and records the Decision → a
  first rung-1 Case opened from a reviewed proposal → a Run on
  `official.verify-declared-test@1.0.0` verifies green. Whether the fixture is
  committed under `examples/` or assembled in a temp dir by the harness is the
  implementation session's call; label all fixture/stub behaviour visibly;
- **demo scenario H** and a **consumer-test scenario** covering the onboarding
  above, each hermetic and free, and scenario H ending as narrated like A–G;
- the **honest limits, stated on every surface that shows this onboarding**
  (README and the demo/scenario narration): onboarding Nestfolio's
  **declaration** is not running Nestfolio's **suite**; its real tests are out of
  scope and are never run; Continuity **discovered and proposed** what the
  declaration says and a **human accepted** — nothing was invented; and the
  rung-1 limits from ADR-0014 D7 are unchanged;
- this repository's own **increment-7 Case**, opened from a Signal using the
  **same eight facts** increment 6 published (they read the ADR at
  `increment + 8` = ADR-0015, the phase heading, the guards, the committed
  records, the uncommitted-outside-`.continuity` fact, and the not-published
  fact, so they carry to increment 7 unchanged with no new assertion), accepted,
  run on the already-accepted `project.increment-is-complete@1.0.0`, and its
  `.continuity/` records committed;
- **ADR-0015** (the increment's ADR, its correspondence table carried forward,
  the rung-2 cut and the widening deferral recorded), and
  `~/continuity-handoffs/inc8-design.md`;
- local commits on the increment branch.

### Not authorized in this phase

- **no push, tag, or pull request.** The single push authorization was spent in
  increment 3; a new one needs Fabio's explicit request, whatever this section
  says about local commits;
- **no rung 2, no checkpoint manifest, and no Check that reads a commit subject.**
  ADR-0014 D12's entry condition — a per-checkpoint decidable fact stronger than a
  commit subject and not simply a subset of the increment's final Case — is not
  met and rung 2 is cut, not built;
- **no widening of `commands` or `command_ref`, no new Check, and no Project
  Profile rescan, diff, or re-acceptance.** The scanner proposes exactly one
  bound command from Nestfolio's declaration; an exit-code Check with one bound
  command is strictly weaker than `official.declared-test-passes` (ADR-0014 D8).
  The widening lands only when a consumer Case genuinely names a second bound
  command, or when Project Profile rescan and diff exists — whichever comes
  first;
- **no modification of `~/WebstormProjects/nestfolio` or
  `~/WebstormProjects/continuity-lab`**, and no copying of their governance,
  Skills, consumer policy, or their home-grown `continuity:*` surface into this
  product. Read-only evidence only; work against a throwaway copy or temp-dir
  consumer;
- **no model on any path, and nothing spent.** `pnpm test:live` is not run: this
  increment touches neither the adapter nor the live path;
- **no mutation of the working tree by Continuity**, no mutating Procedure, and
  no mutation-approval gate;
- **no unattended entry point** — scheduler, watcher, or signal-driven auto-run —
  before the ADR-0014 D10 list exists: a spend budget, a failure policy, a stop
  control, a non-human actor identity, rate limits and a circuit breaker, an
  auditable trigger, and a structural statement of what it may not do;
- **no agent-step output crossing out of the Run record** (ADR-0013 D7.1) — into
  a Check parameter, a completion condition, a Signal, a profile fact, or a
  promotion — before a trust upgrade beyond quotation exists;
- **no monetary figure** in product truth, the explanation, or any CLI surface;
- no MCP server, HTTP API, or SSE; no Context Packs, Recipes, or Areas; no Run
  resume, feedback Signal emission, promotion or learning, SQLite read model,
  OTLP export, or wiring Studio to the runtime; no multi-writer concurrency or
  authentication;
- **no change to the bytes of any file whose digest the committed ledger cites** —
  `.continuity/profile.json`,
  `.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json`, and
  `.continuity/procedures/project.increment-is-complete.1.0.0.procedure.json`.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test`
7. `pnpm test:tap` — the reviewed TAP slice, within the profile's declared bounds
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — now including the Nestfolio-shape onboarding scenario
11. `pnpm guards` — including the committed `.continuity/` categories
12. `pnpm demo` — every scenario through H, each ending as narrated
13. report the exact commands and results plus `git status --short`, the current
    branch, and that nothing was pushed, tagged, or opened as a pull request

Steps 2–12 are `pnpm verify`. The chain is hermetic by reviewed configuration
plus guards; `pnpm test:live` is **not** part of it and is **not run** in this
increment. `pnpm guards` runs twice per chain — once as step 11 and once inside
`test:tap` as a named assertion; that is intended, not a mistake to optimize
away.

### Invariants this increment does not exercise

State this plainly in every report. Increment 7 invokes no model on any path and
spends nothing. It does not demonstrate the mutation-approval gate, the feedback
loop and its guards (invariant 7), Run resume, **Project Profile rescan and
diffs** (a fresh consumer accepts once; this repository's profile is not
re-accepted), semantic scan suggestions, Context Packs or Areas, escalation or
retry, promotion or learning (ADR-0008), HTTP/SSE/MCP/Studio-on-runtime, the
SQLite read model, OTLP export, or multi-writer concurrency. The grounding Check
still verifies quotation only. **No unattended consumer exists:** every Signal
and every Run in every ledger was started by a human at a keyboard. And the
honest ceiling of this increment specifically: **it onboards Nestfolio's
declaration, not Nestfolio** — its real suite is never installed or run.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-8 design session, started with
`Run ~/continuity-handoffs/inc8-design.md`.
