# Continuity Target Architecture

> Status: **Review Draft** for the Stage 0 checkpoint. It documents the target
> direction and scope boundaries; it is not an implementation claim or
> immutable governance. The decision records in `docs/decisions/` remain
> proposed until product review is incorporated.
>
> Status note added at increment 15 (ADR-0023 D-E): this document is the Stage 0
> read of the target. `docs/product/continuity-core-spec.md` is the **later read
> of the same target**, written after fourteen increments, and entered as a
> Review Draft alongside it. Neither supersedes the other; both are proposals.
> Where they differ — chiefly on what is deferred behind a named trigger rather
> than on what is authoritative — the difference is filed in ADR-0023 rather than
> resolved, and nothing below is rewritten to match.
>
> **Jurisdiction, decided at increment 17 (ADR-0025 D-N).** Neither document is
> retired or merged, and each owns a part of the target. This document owns the
> **structural read**: runtime topology, the application boundary, target source
> organization, telemetry conventions, the consumer boundary, and the
> safety/privacy boundaries. The core spec owns **product direction**, the
> deferral ledger, and the destination. Where the two overlap, **the core spec
> governs and this document stops restating it.**
>
> **The consolidation landed at increment 18 (ADR-0026 D-K).** Four passages
> whose ground the core spec now owns were removed and replaced with pointers:
> the two primary-flow step lists, the "Stage 0 versus later increments" section
> with its "Runtime increment 1 (implemented)" subsection, the "Open review
> points" list, and this section's own Stage-0 status sentence. Every removal is
> enumerated in ADR-0026. Nothing an ADR cites this document for was touched.

## Scope of this document

This document describes the smallest coherent architecture capable of growing
into the accepted Continuity product. What is implemented and what is deferred
is not this document's answer to give — see the core spec's §6 and §7, and
`docs/decisions/` for what each increment landed.

Continuity is a **local-first modular monolith**, not a collection of
microservices. One local runtime can host application commands, the `continuity`
CLI, a loopback HTTP/OpenAPI API, SSE updates, and the built Studio UI. The same
commands sit behind every surface.

## Architectural principles

1. **One lifecycle authority.** Only the Case Engine accepts domain state
   transitions.
2. **Authority is explicit.** Signals propose; applicable Decisions authorize;
   executors perform; Checks verify.
3. **Portable truth, rebuildable projections.** Reviewed configuration and
   accepted events are authoritative. SQLite is a cache/read model.
4. **Public contracts before adapters.** JSON Schema contracts and application
   commands define the boundary; UI, CLI, HTTP, MCP, and shims adapt to it.
5. **A thin consumer boundary.** Product implementation is distributed, never
   vendored into a consumer.
6. **Local inspection is complete.** A collector, cloud account, or model
   transcript is never required to understand a Run.
7. **Observation cannot change truth.** Operational telemetry export and
   presentation settings cannot affect domain outcomes.
8. **Few extension mechanisms.** Versioned Procedures and Checks use a small set
   of typed executors; there is no general arbitrary plugin bus.

## Conceptual components

The six components below are logical responsibilities inside one product. They
do not imply six deployables or six independently owned data stores.

**How this list relates to the other two** (`C02`, ADR-0041 D-C). Three lists in
this repository count different things, and each is correct within its kind: the
**eight nouns** of [`continuity-core-spec.md`](../product/continuity-core-spec.md)
§3 are the public vocabulary, and the only one of the three that is a product
contract; the **six components** here are logical responsibilities — what the
product must do, independent of how the code is arranged; the **package layout**
is where the code lives, and it is coarse on purpose. None supersedes another.
[`current-architecture.md`](current-architecture.md) §1 maps each component to
the packages that implement it today.

| Component                       | Responsibilities                                                                                                                                                                                 | Explicit boundary                                                                                                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Project Mapper and Setup Wizard | Deterministic discovery, sourced/confidence-rated facts, semantic suggestions, human review, Project Profile creation, maintenance rescans, proposed diffs.                                      | A scan cannot silently rewrite an accepted Project Profile. Semantic inference cannot obscure source or confidence.                          |
| Signal Gateway and Inbox        | Validate typed Signals from UI/CLI, agent adapters, Git, tests, CI, audits, schedulers, and work systems; spool offline hook events atomically; deduplicate and correlate; present proposals.    | Hooks and sources emit Signals. They cannot execute mutations or write lifecycle state directly.                                             |
| Case Engine                     | Correlation decisions, policy evaluation, Case and Run lifecycle, resume and idempotency, stale detection, Decisions, Check orchestration, completion, feedback, and accepted state transitions. | This is the sole transition authority. It calls ports; it does not depend on UI, a specific database, or model vendors.                      |
| Procedure and Check Runtime     | Resolve immutable versions; execute product- or project-owned Procedures and Checks through typed executors; report steps, effects, outputs, and typed failures.                                 | Executors report facts and effects, then request transitions through the engine. Procedure code does not bypass policy or ledger acceptance. |
| Local API, CLI, and Studio UI   | Invoke the same application commands and queries; provide first-class review, control, inspection, and progressive disclosure; stream local updates.                                             | No surface owns alternate business logic. MCP and generated shims adapt to these stable capabilities.                                        |
| State and evidence              | Persist reviewed project configuration and immutable accepted events; maintain locks and evidence references; build SQLite projections; manage local logs, evidence, retention, and exports.     | Portable truth is distinct from derived views and optional payload retention. Read-model loss must be recoverable by replay/rebuild.         |

## Cross-cutting observation

Observability crosses every component and is a correctness concern from the
first runtime increment. It is not a seventh component or a competing workflow.

### Three planes

| Plane                       | Contains                                                                                                                                   | Failure semantics                                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product truth               | Immutable accepted domain events, Decisions, transitions, declared effects, Checks, and Proof references.                                  | Required for correctness. Failure to persist a required event fails the transition closed.                                                                  |
| Operational telemetry       | Correlated traces, structured logs, metrics, durations, retries, executor/tool/command boundaries, and typed failures.                     | Explains runtime health and performance. Retention or export failure does not change a Run outcome.                                                         |
| Explanation and diagnostics | Sanitized structured inputs, applied rule/policy/Procedure versions, reason codes, actions, effects, evidence, causation, and correlation. | Must be understandable locally by humans and coding agents. Optional diagnostic material follows explicit capture, redaction, retention, and expiry policy. |

No plane asks for or stores hidden chain-of-thought. Raw prompts, raw model
responses, secrets, PII, and source contents are excluded by default. An
explicit diagnostic policy may retain bounded and redacted material for a
limited time, with a sanitized preview before export.

### Verbosity and capture are independent

- Presentation verbosity: `quiet`, `normal` (default), `detailed`, or
  `diagnostic`.
- Optional telemetry capture: `minimal`, `standard` (default), or time-bounded
  `diagnostic`.

Presentation changes rendering only. Capture policy changes optional retained
telemetry only. Required product truth and execution behavior are invariant.

### Correlation contract

Records carry applicable `signal_id`, `case_id`, `run_id`, `step_id`,
`procedure_id` and version, `check_id`, `decision_id`, `trace_id`, and
causation/correlation identifiers. Propagation is compatible with W3C Trace
Context. OpenTelemetry APIs and semantic conventions are the instrumentation
boundary for traces, metrics, and structured-log correlation.

The review draft below defines the initial allowlisted names, cardinality
limits, and handling classes; it must be accepted before runtime
instrumentation is added. Local structured storage and inspection work without
a Collector. OTLP export is optional, disabled by default, and sanitized.

#### The Continuity semantic convention

The custom namespace is `continuity.*`, and the version that **ships** is the one
`packages/contracts/src/runtime/semconv.ts` declares in `SEMCONV_VERSION`:
`continuity.semconv/0.4.0`. It is stated here once, and a self-host assertion
fails this document when it stops matching the constant — the heading and the
body of this section disagreed by two revisions until `C02` (ADR-0041 D-B).

The table below is this convention's **source**: `semconv.test.ts` compares the
shipped allowlist against these rows in both directions, so an attribute enters
by being written here. OpenTelemetry semantic-convention attributes take
precedence whenever they already describe a value; Continuity does not create
aliases for standard trace, HTTP, process, or exception attributes — which is
why actual token usage is recorded under OpenTelemetry's own `gen_ai.*` names
rather than a `continuity.*` synonym.

| Attribute                                                                              | Type        | Allowed surfaces                          | Cardinality and handling                                                      |
| -------------------------------------------------------------------------------------- | ----------- | ----------------------------------------- | ----------------------------------------------------------------------------- |
| `continuity.signal.id`                                                                 | string      | events, spans, structured logs            | Opaque identifier; never a metric label                                       |
| `continuity.case.id`                                                                   | string      | events, spans, structured logs            | Opaque identifier; never a metric label                                       |
| `continuity.run.id`                                                                    | string      | events, spans, structured logs            | Opaque identifier; never a metric label                                       |
| `continuity.step.id`                                                                   | string      | step spans/events/logs                    | Omit when not applicable; never a metric label                                |
| `continuity.procedure.id` / `.version`                                                 | string      | procedure spans/events/logs               | Allowlisted identifier and semantic version; not source content               |
| `continuity.check.id` / `.version` / `.result.id`                                      | string      | Check spans/events/logs                   | Definition and result identities remain distinct; never metric labels         |
| `continuity.decision.id`                                                               | string      | decision events and correlated spans/logs | Opaque identifier; Decision scope stays in product truth, not span attributes |
| `continuity.correlation.id` / `.causation.id`                                          | string      | events, spans, structured logs            | Opaque identifiers; W3C trace context remains the trace propagation mechanism |
| `continuity.reason_code`                                                               | string enum | events, spans, logs; selected metrics     | Versioned, bounded allowlist; unknown codes map to `other` in metrics         |
| `continuity.run.execution` / `continuity.run.verification` / `continuity.check.status` | string enum | events, spans, logs, metrics              | Low-cardinality allowlists only                                               |
| `gen_ai.usage.input_tokens`                                                            | string      | spans                                     | Actual usage of one live invocation; telemetry only, never ledger truth       |
| `gen_ai.usage.output_tokens`                                                           | string      | spans                                     | Actual usage of one live invocation; telemetry only, never ledger truth       |

Identifiers are diagnostic-safe only after local-path, user-data, and secret
review; they remain excluded from metric dimensions. Free text, prompts,
bounded outputs, file paths, diffs, and evidence payloads are not semantic
attributes. They are referenced from sanitized explanation records under their
own capture and retention policy. A runtime increment must version any change
to names, types, or allowed values and contract-test the allowlist before
emitting telemetry.

## Runtime topology

The initial runtime is a single local Node.js process bound to loopback. It may:

- execute application commands used by the CLI;
- expose a localhost HTTP API described by OpenAPI 3.1;
- publish state updates over SSE;
- serve the prebuilt Studio assets; and
- compose storage, runtime, project, and adapter implementations behind ports.

The CLI should be able to start or connect to this local runtime without
creating a second domain implementation. Exact process-lifetime behavior is a
later operational decision.

The coding agent remains an external actor. MCP is the model-neutral,
first-class tool/resource surface. CLI and local HTTP/OpenAPI expose equivalent
stable capabilities. Claude Code and Codex Skills/hooks are generated thin
shims that discover or invoke product-owned Procedures; they contain no Case,
backlog, audit, scheduling, policy, transition, or recovery implementation.

## Application boundary

All ingress is normalized into application commands or queries:

- commands request a state transition or effect and carry actor, idempotency,
  causation, correlation, and expected-version context;
- queries read projections or immutable accepted records and never mutate;
- subscription events notify surfaces that fresh query data is available;
- adapters translate external envelopes but do not invent domain authority.

Commands are validated at ingress and again where trust boundaries require it.
The Case Engine evaluates current state, applicable policy and Decisions, then
persists required truth before acknowledging an accepted transition.

## Contracts and public surfaces

- JSON Schema Draft 2020-12 is canonical for public persisted and exchanged
  data. Generated TypeScript types are conveniences, not the source of truth.
- Signal ingress uses a CloudEvents 1.0-compatible envelope with
  Continuity-specific data schemas.
- OpenAPI 3.1 describes the localhost HTTP surface and references the canonical
  schemas where practical.
- Ajv performs runtime schema validation.
- Contract versions and compatibility rules are explicit; adapters never infer
  compatibility from TypeScript assignability.
- `continuity inspect run <run-id> --format json`, the Studio Runs view, and
  read-only MCP resources/tools expose equivalent structured explanation. The
  first two shipped: the Studio snapshot is a pure function of that same run
  explanation and of the other read queries (ADR-0031 D-E).
- Diagnostic bundle export is explicit, previewable, sanitized, bounded, and
  includes retention/expiry metadata and a redaction manifest.

## State, evidence, and rebuild

### Authoritative portable state

Two Git-portable categories are authoritative:

1. reviewed project configuration, including the Project Profile and
   project-owned Procedures, Checks, and policy; and
2. an append-only ledger of immutable accepted domain events.

Portable records include schema versions and stable identities. Corrections are
new records, never in-place history edits. Concurrency and lock semantics must
be designed before multiple writers are supported.

### Derived local state

SQLite is an initial local read model and cache behind a storage port. It is
rebuildable from accepted portable state and may be deleted without losing
product truth. The implementation should initially use a mature driver such as
`better-sqlite3`; the Node built-in driver should be reconsidered only when its
stability and operational fit are sufficient.

### Evidence payloads

Portable accepted records contain bounded facts, hashes, and references. Raw
logs and content-addressed evidence may remain ignored/local until an explicit
retention or export action includes them. A missing optional payload is visible
but cannot rewrite the historical Check result. Evidence required by a
completion rule must be durably available under that rule's retention contract.

## Primary flows

The two flows this document used to enumerate step by step — onboarding and
maintenance, and the universal Case — are **product direction**, and the core
spec owns them: `docs/product/continuity-core-spec.md` §4 for how the core
works today and §6 for where it is going. Their restatement here was removed at
increment 18 (ADR-0026 D-K) rather than kept in sync, because a second answer
that drifts is worse than no second answer. What stays below is the structural
read this document owns: the boundaries a flow crosses, and the records it
writes.

Self-observation and Check feedback are constrained by origin tracking,
deduplication, rate limits, maximum feedback depth, and a circuit breaker. A
feedback Signal never inherits the authority of its originating Run.

Each `agent` step of a Run additionally records an **Execution** — the model and
effort chosen under a cheapest-adequate rule — and a **Composed Context** assembled
from layered, versioned **Context Packs** (`core`, `extension`, `project`) scoped
to the intervention's Area. The **Model Catalog** is an environment-resolved,
replaceable resource whose entry id names a capability **tier** (the vendor's own
product line — Opus, Sonnet, Fable, Haiku), never a model generation; the concrete
generation lives only in the entry's `label` and its `answered_via.wire_model_id`,
so a generation bump moves those two fields, not the id a Procedure binds. The
core treats model ids as opaque, preserving vendor neutrality. A Procedure's
`agent` step names one exact catalog id: **binding** when the entry routes to a
live call Continuity itself makes, **advisory** (a `requested` catalog id/effort)
when it routes to an external agent's own submission — never a replaceable
default (ADR-0012 D2, ADR-0007 amended). The recorded choice, including the
`catalog_version` snapshot captured at the routed invoke, is product truth; a
derived relative cost is diagnostics; actual token cost is telemetry. Context
composition, a per-instance context digest with authorization-by-digest, and
actual-vs-planned accounting are runtime-deferred. Stage 0 models only the typed
fixtures and Studio surfaces for context composition (see ADR-0007); it composes
and costs nothing for real.

## Target source organization

Keep the physical design coarse and create a package only when it contains
working code for the current increment:

```text
apps/
  studio/                 # first-class local UI
  continuity/             # later: CLI + local API + UI host
packages/
  contracts/              # canonical schemas and generated types
  core/                   # domain model, commands, Case Engine
  project/                # mapper, onboarding, Project Profile
  runtime/                # Procedures, Checks, typed executors
  storage/                # portable ledger and derived read model
  adapters/               # MCP, agents, Git, tests, CI
procedures/
  official/               # product-owned reusable Procedures and Checks
examples/
  tiny-orders/            # later: external-style consumer source fixture
tools/
  integration/            # later: pack/install/isolate consumer tests
docs/
  product/
  architecture/
  decisions/
```

Intended dependency direction is inward toward contracts and core ports:

- `contracts` has no dependency on application or adapter packages;
- `core` depends on contracts and declared ports, not infrastructure;
- `project` and `runtime` implement domain capabilities through explicit ports;
- `storage` and `adapters` provide infrastructure implementations;
- apps are composition roots and may depend on public package entry points; and
- no package imports an app or consumer source.

Nx tags and lint rules will enforce the final direction when those packages
exist. Empty packages are not created to simulate architecture.

## Toolchain and distribution direction

- One Git monorepo using pnpm workspaces and Nx for development/build
  orchestration only.
- Node.js 24 LTS, strict TypeScript, and ESM.
- React and Vite for the responsive, desktop-first Studio, targeting WCAG 2.2
  AA.
- Exact dependency versions pinned in the lockfile.
- Vitest for unit and contract tests; Playwright for browser and end-to-end
  tests; property-based transition tests when the engine exists.
- Initial distribution as a versioned npm package exposing `continuity`.
- A self-contained executable is a later packaging concern.

Nx and `workspace:*` dependencies must never be required inside a consumer.

## Consumer boundary and progressive validation

A consumer owns native source, tests, documentation, CI, backlog integrations,
and build commands. Its `.continuity/` surface contains only the reviewed
Project Profile, project-owned Procedures/Checks/policy, accepted portable
ledger records, locks, and generated adapter shims as required. Product runtime
code is installed from a packed or published versioned artifact.

Validation advances in order:

1. **Example Consumer: Tiny Orders.** Integration tests copy its source fixture
   into a temporary directory, initialize a separate Git repository, install
   packed Continuity artifacts, and exercise public surfaces only. It must not
   import private workspace packages, depend on Nx, or reach into monorepo
   paths.
2. **Continuity self-hosting.** Begin only after onboarding and one complete
   Signal-to-verified-Case path succeeds against Tiny Orders. Advance through
   Observe, Guide, then controlled execution.
3. **Nestfolio.** Integrate last, through the same public distribution and thin
   consumer surface, without vendored runtime or Skill ownership.

This ladder measures increasing maturity, not universal portability. Add small
scanner/adapter fixtures for at least one non-Node repository before making a
language-neutral claim.

## Safety and privacy boundaries

- Mutating Runs require human confirmation by default.
- Unsafe actions, scope changes, and Procedure/policy promotion cross explicit
  human gates.
- External payloads and repository content are untrusted inputs.
- Telemetry attributes are allowlisted, bounded, classified, and redacted.
- Diagnostic capture is explicit and expires; export is off by default and
  previewable.
- Loopback binding is the initial network boundary. Stage 0 introduces no
  authentication, cloud sync, or multi-user design.
- Effects are idempotent where feasible and carry idempotency context; stale
  preconditions fail safely and visibly.

## What is adopted, and what is deferred

**This document does not answer that**, and its attempt to was removed at
increment 18 (ADR-0026 D-K). It carried a "Stage 0 versus later increments"
section, with a "Runtime increment 1 (implemented)" subsection and a list of
things "still not implemented, and not to be claimed", that had gone sixteen
increments stale: it listed rescan and Project Profile diffs (shipped in
increment 8) and any `agent` step (shipped in increments 3–4) as unimplemented.
A stale second answer is worse than none.

The authority is `docs/product/continuity-core-spec.md`: §6 for the destination
and its build order, §7 for the deferral ledger and the trigger that re-admits
each deferred mechanism. What has actually landed, increment by increment, is in
`docs/decisions/`; ADR-0009 still holds the two Stage-0 deviations this document
recorded (the in-memory projection instead of SQLite, and `run-explanation` at
`0.2.0`), and they are read there rather than restated here.

The one rule from that section that was not a status claim survives, because it
is a boundary and this document owns boundaries: **fixture state is labelled
clearly, everywhere it appears.** Increment 23 discharged it the strongest way
available: there is no fixture state left to label. The Stage-0 fixture Studio
and its whole domain model were deleted, and Studio renders real records
(ADR-0031 D-I).

**Status note added at increment 23 (ADR-0031), revised at increment 25
(ADR-0033).** The topology above is still the target and is not rewritten here.
What shipped is narrower and deliberately so.

Increment 23 shipped a Studio that was **not served**: `continuity studio` writes
one self-contained HTML file and a person opens it over `file://`. That mode is
unchanged and is still what the default command does. The application boundary
below is what the surface actually rests on, and that increment was the first time
the claim was testable: Studio consumes one snapshot assembled from the same
application queries the CLI uses, and a fifteenth guard refuses a domain import in
its bundle.

**Increment 25 opened a socket, so the parts of this section that were dormant are
now partly live — and only partly.** `continuity studio --serve` binds **loopback
on a random port** and serves the page and **seven** acts. Read the differences
from the topology above as deliberate rather than pending:

- **there is no OpenAPI application API and no versioned query/command surface.**
  There are **nine exact routes** with one client shipping in the same binary,
  and no version prefix on any of them. Their trigger for earning a schema and a
  version is the same one the snapshot DTO carries: a second client outside this
  repository;
- **there are no SSE updates and no live updates of any kind.** The write path is
  a native HTML form post answered with a redirect, so the browser bundle gains no
  `fetch`, no `XMLHttpRequest`, no `EventSource` and no socket. The only thing
  that produces a newer page is a navigation a person caused. **This is a
  refusal in three parts and only one of them carries a trigger** (ADR-0062 D-2,
  2026-08-04): a page that updates parts of itself is refused permanently and
  with none, because ADR-0043's one document from one reading is the thing every
  wording rule is asserted **about** and because guards 15 and 9 hold it
  structurally; an automatic whole-page refresh is refused by neither of those
  arguments and is cut with a trigger written in ADR-0062 for the first time and
  **not fired** — _the first operator who starts a Run from the page and has no
  terminal to watch it on_; a served-mode-only fact about the serving process is
  refused a third time, because it is the process talking about itself rather
  than the document reporting what it read, and would end the property that both
  modes carry the same document. **What the page does carry from outside the
  record is one reading, with its moment**: whether a process held this
  project's run lock when the document was produced, at project level, never
  attributed to a Run;
- **no prebuilt assets are served.** The page is assembled in memory from a
  template and a freshly built snapshot; there is no static file tree and **no
  request value is ever joined to a path**;
- **the process is a foreground command, not a runtime the CLI connects to.** It
  starts in a terminal, prints what it is doing there, writes no file, and dies
  with that terminal. Nothing detaches;
- **the guard boundary moved exactly one notch.** Guard 9 still refuses
  `node:https`, `node:net` and `fetch(` under `packages/` and `apps/` with the
  same allowlists it had; `node:http` gains an allowlist of **one** file, under
  `apps/continuity/src/`, so no library can open a socket. A **sixteenth** guard
  holds the served surface's own boundary: its imports from the application layer
  are an allowlist, and it never names a permission to publish.

**§7 entry 11 has therefore fired and landed in its minimal form; its machinery
half — MCP surfaces, run-scoped MCP, capability envelopes, a server-derived
principal record — keeps its own trigger.** And the security model is unchanged
in substance: the OS user boundary is still it. What the socket adds is one path
that did not exist, and what answers that path is five independent refusals and
two absences (core spec §4.8, §9).

## Review questions, and where they were answered

This document used to close with five open review points and an instruction to
"resolve these through the four diagrams and Studio prototype before beginning
the first runtime increment". Eighteen runtime increments have begun since. The
questions were not dropped; they were answered elsewhere, and the pointer
replaces the restatement (ADR-0026 D-K):

- whether the components and public vocabulary match the user's mental model —
  answered differently: the sixteen-term glossary was displaced by the eight
  nouns (core spec §3, §8);
- whether authority gates are visible at the right moments — the human floor,
  now across four accepted artifacts per delegated run (ADR-0025);
- whether the Project Profile review/diff experience exposes enough provenance —
  answered "not yet" and then fixed: rescan diffs (ADR-0016) and the reviewed
  bounds every binding always carried (ADR-0026 D-D);
- whether the Run explanation serves a human and a coding agent equally — the
  shared `run-explanation` contract (ADR-0005, ADR-0009, ADR-0024 D-C);
- whether diagnostic controls communicate invariance, privacy, and expiry
  clearly — the three planes, verbosity and capture independence (ADR-0005).
