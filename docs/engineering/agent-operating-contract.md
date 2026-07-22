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

- `/Users/fabiovitali/WebstormProjects/continuity-lab`
- `/Users/fabiovitali/WebstormProjects/nestfolio`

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

## Current phase: Runtime increment 1 — Observe mode, Signal to verified Case

**Replaced wholesale when a human opens the next phase.**

Stage 0 is complete, reviewed twice, and committed as the repository baseline.
This phase opens the first executable runtime increment. Its headline
deliverable is a safety property, not a feature set: **Observe mode has an
operational definition that a test can prove — Continuity writes nothing
outside `.continuity/`**, asserted from inside an isolated consumer copy.

Because no `agent` step and no model invocation exist in this increment, every
ADR-0007 runtime concern is deferred by construction rather than by omission.

### Authorized in this phase

- deterministic project mapper: scan to sourced, confidence-rated Facts, to a
  proposed Project Profile, to human acceptance, to a reviewed
  `.continuity/profile.json`;
- the Case Engine as the sole transition authority, with a pure projection over
  an append-only ledger, fail-closed persistence, and Observe-mode policy;
- two typed executors, `command` and `check`, plus one product-owned Procedure
  and one product-owned Check, versioned and immutable by id;
- portable state: append-only JSONL ledger, reviewed configuration,
  single-writer lock, content-addressed evidence store;
- the `continuity` CLI with documented exit codes and structured explanation
  through the existing `run-explanation` contract;
- canonical JSON Schemas for every persisted record, with TypeScript types
  generated from them;
- OpenTelemetry API and Node SDK with **no exporter**, and the
  `continuity.semconv/0.1.0` allowlist enforced in code and contract-tested;
- `examples/tiny-orders` with one scenario overlay, and `tools/consumer-test`,
  the ADR-0006 isolated pack/install/run harness;
- ADR-0009, and the documentation updates it requires;
- **local commits on the current branch**. Pushing, tagging, and opening pull
  requests still require an explicit request from the human.

### Not authorized in this phase

- any `agent` executor, model catalog resolution, context composition,
  Execution record, or cost accounting (ADR-0007 runtime);
- any promotion, learning Signal, or consolidation at completion (ADR-0008
  runtime);
- feedback Signal emission and the FeedbackGuard;
- Run resume — an interrupted Run is detected and explained, not resumed;
- rescan and Project Profile diffs; semantic, non-deterministic scan
  suggestions;
- the SQLite read model, OTLP export, metrics, or log export;
- HTTP API, SSE, MCP server, hooks, or Git/CI/work-system adapters;
- wiring Studio to the runtime — Studio remains a Stage 0 fixture prototype and
  ends this increment behaving exactly as it started it;
- Guide or Execute mode, any mutating Procedure, multi-writer concurrency,
  authentication, self-hosting, or Nestfolio;
- growing Tiny Orders beyond a zero-dependency fixture: no Fastify, no SQLite,
  no UI, no CI in this increment.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`, including Nx module boundaries and the rule that `core` imports
   no `node:*` builtin
4. `pnpm typecheck`
5. `pnpm contracts:check` — generated types in sync with the canonical schemas
6. `pnpm test` — unit, contract, and property-based tests across all packages
7. `pnpm build`
8. `pnpm test:e2e` — the Studio Playwright guided replay
9. `pnpm test:consumer` — the ADR-0006 isolated ladder, scenarios A and B
10. guards: no import or path reaching an evidence repository, no `workspace:`
    specifier in the packed manifest, `.idea/` untouched
11. report the exact commands and results plus `git status --short`, the current
    branch, and confirmation that nothing was pushed, tagged, or opened as a
    pull request

Steps 2–9 plus the step-10 guards are available as `pnpm verify`.

### Invariants this increment does not exercise

State this plainly in every report. Increment 1 does not demonstrate the
mutation-approval gate, the feedback loop and its guards (invariant 7), Run
resume, rescan and Project Profile diffs (only the accept branch of invariant 8
is exercised), semantic scan suggestions, any `agent` step, promotion or
learning at completion, HTTP/SSE/MCP/Studio-on-runtime, any Signal adapter
beyond CLI ingress, the SQLite read model, OTLP export, or multi-writer
concurrency.

### Recommended next operation

Increment 1 is implemented and verified on this branch, and ADR-0009 is
Accepted. Development now follows the two-session loop in
`docs/engineering/development-loop.md`. The next operation is the increment-2
design session, started with `Run ~/continuity-handoffs/inc2-design.md`.
