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

`~/WebstormProjects/continuity-lab` is **read-only evidence**. Do not modify
it. Do not copy its governance, migration state, Skills, consumer policy, or
domain architecture into Continuity. Targeted fact checks are permitted when
the active task requires evidence.

`~/WebstormProjects/nestfolio` is an **owner-authorized testbed** (Fabio,
live request, 2026-07-25; recorded in ADR-0019). It is his own single-author,
experimental, never-deployed project, and it may be modified when a change
serves Continuity's development. The bounds: each increment's phase section
names the exact scope of any modification, and outside that scope the
repository is treated exactly as read-only evidence; changes are minimal and
consumer-plausible, committed locally in Nestfolio's own tree; and publishing
there follows the same standing grant and the same reserved acts as everywhere
else — see "Working method" below, which is the one place that rule is stated.
(Until 2026-07-30 this sentence said that pushing, tagging, or opening a pull
request there required Fabio's explicit request "exactly as it does here". The
second half was right and the first was two days out of date: the grant was
revised on 2026-07-28 and increment 30 acted on it.) The same copy rules hold
either way: nothing beyond
git-tracked bytes at HEAD is ever consumed as evidence, and no path into
either repository is ever encoded in this repository's files. This
authorization is for a development session acting as Nestfolio's authorized
contributor — Continuity-the-product still never mutates any working tree.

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

That document's **"Standing decisions"** section is binding and is read with
this contract, not after it. In short: ask Fabio only about a feature or an
architectural choice that changes what the product does; spending is
authorized in advance and is never asked for again; the owner-fireable
deferral triggers (§7 entries 2, 4, 6, 7, 11 and 12) are **fired**, with the
destination and build order recorded there. **Publishing is authorized in
advance within stated bounds** (revised 2026-07-28): on repositories Fabio owns,
a session may push a branch under the `continuity/` namespace, open a pull
request, and create an issue carrying an ask that is genuinely his. Pushing
`main` or any default or protected branch, tagging, any provider write beyond
those three, anything on a repository he does not own, and **publishing this
repository** each still require his explicit request every time. The product's
own human floor is untouched by any of it. (Adopted 2026-07-28 by product
decision; publishing clause revised the same day.)

**This paragraph is the only statement of that rule in this contract**, and the
authority behind it is `development-loop.md` §2's "Publishing, revised
2026-07-28", which carries the owner's own words. Two sentences elsewhere in this
file contradicted it until 2026-07-30 and were corrected then, without changing
the grant: a stale clause in the Nestfolio paragraph above, and an unconditional
prohibition below. A **phase section may narrow this grant and never widen it** —
the consolidation program narrows it to nothing, which is a scope choice and not
a revision.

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

Do not create a commit, tag, release, pull request, or push unless the standing
publishing grant above covers it, the human explicitly requests it, or the
current phase section authorizes it. **Tagging, releasing, pushing a default or
protected branch, and publishing this repository are outside that grant and
always require an explicit human request**, whatever the phase section says about
local commits. (Until 2026-07-30 this paragraph made the same demand of every
push and every pull request. That sentence predated the 2026-07-28 revision and
had become dead text a literal-minded session could still obey; the grant is
stated once, above.)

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

## Current phase: Runtime increment 30 — closed, and the consolidation program is what is running

**Replaced wholesale when a human opens the next phase.**

Runtime increment 30 is complete on its branch and ADR-0038 records it. **It is not
accepted**: the owner's reply to its closing report commissioned a consolidated
architectural review instead, so ADR-0038 stays `Proposed` for the whole program and
`C14` disposes of it (ADR-0039 D-C). This heading still names increment 30 because
the consolidation program is **not** a runtime increment, and inventing one would
consume increment 31 — which the freeze forbids.

**The active work is the consolidation program `C00`–`C14`**, adopted 2026-07-30 by
product decision, recorded in **ADR-0039**, and specified in
[`docs/engineering/consolidation-program.md`](consolidation-program.md). Every
consolidation session reads that document in full before editing. **This section
does not restate it.** Maintaining each increment's design in triplicate — handoff,
phase section, and ADR — is one of the defects the program exists to remove, and
this section is the first place it stops.

### The honest sentence for the whole program

> **Where this repository's discipline was pointed, it held; the program is about
> everywhere it was never pointed.** Guards, digest pins, executable version rules
> and retired concepts kept the static core coherent for thirty increments. What no
> increment ever named drifted the whole time: cross-command consistency rules,
> crash windows that were described rather than closed, a validation apparatus that
> grew by twelve thousand hand-written lines, and documents that make checkably
> false claims about a product whose whole subject is trustworthy records. **Nothing
> here is a rewrite.** Fifteen sessions, each one bounded, each one opening with a
> proof that fails for the reason it names.

**And the honest half, said in the same breath:** this program changes what
Continuity _is_ in exactly one respect — a delegated Run will survive an
interruption, which invariant 5 has always claimed and never had. Everything else it
touches is a seam, a document, or an index. **`C00` in particular changes no runtime
schema, event, record, command, executor, exit code, reason code, official Check, CLI
verb, flag, application command, application query or behaviour, and no contract
version moves.** A consolidation session that finds itself adding a product feature
has left the program.

### Authorized in this phase

- **exactly one consolidation session at a time**, on its own branch
  `consolidation/CC-slug`, starting from the commit its predecessor accepted, in the
  order the program document's dependency chain fixes;
- **both phases inside that one session**: a reconstruction and design checkpoint
  recorded **before** production edits, then an implementation and proof checkpoint
  that opens with a failing deterministic proof;
- **local commits on the session's branch**, one per green checkpoint;
- **one new ADR per session**, taking the next number in the sequence;
- **updates to the five maintained records**, in the same commit as the work they
  describe: `docs/engineering/consolidation-program.md` (program status),
  `docs/architecture/current-architecture.md`,
  `docs/architecture/invariant-matrix.md`, `docs/decisions/README.md`, and
  `docs/engineering/deferral-and-build-order-status.md`;
- **entry 6's machinery half, in the bounded publication-specific form only**
  (ADR-0039 D-D), and in `C08` alone;
- **the durable candidate carrier** designed in ADR-0039 D-F, in `C07`, used
  immediately rather than landed dormant;
- **one handoff written per session**, `~/continuity-handoffs/consolidation-CC-slug.md`,
  naming one surface, one model, one effort, one baseline commit, one branch, one
  predecessor and one successor.

### Not authorized in this phase

- **no provider write of any kind** — no push, no pull request, no issue creation or
  mutation, no merge, no tag, no release, no comment, review, label or delete. The
  standing publishing grant in "Working method" is **not withdrawn**; this program
  simply does not exercise it, and a session that needs to must carry the owner's
  explicit authorization in its own handoff;
- **this repository is not published.** Its branch keeps no upstream and no tag at
  its head, and a self-hosting fact checks it;
- **no runtime increment work.** The queue is frozen until `C14` passes and the
  owner accepts the closing report. `~/continuity-handoffs/inc31-design.md`
  (SHA-256 `2cc7291a…a3c62bff`) is pre-consolidation evidence: it is **not**
  executed, **not** edited in place, and **not** used as the post-consolidation
  brief;
- **no unattended schedule.** None is armed, `C00` verified it, and no session arms
  one while the program runs;
- **nothing further admitted from the deferral ledger, nothing removed from it, and
  no trigger's wording rewritten.** §7 gains no entry. Entry 6's machinery half is
  the single state change, and its "what stayed cut" list stays cut: no generic
  Effect Broker, transactional outbox framework, dispatcher, retry queue, lease,
  fence, capability-grant vocabulary, revocation subsystem, provider plugin layer,
  or third provider write operation;
- **no SQLite, daemon, supervisor, resident process, detached execution, queue,
  heartbeat, scheduler surface, cancellation state, multi-Run execution, second
  provider, MCP surface, plugin or extension bus, feedback loop, or Studio
  redesign** — each keeps its own recorded trigger, and none has fired;
- **no new public noun and no generic framework** without a demonstrated net
  simplification against an existing mechanism;
- **no weakening of invariant 5**, and no resume control exposed on any surface
  before `C09` closes;
- **no policy-based auto-run, and no weakening of invariant 4.** The human floor is
  untouched by every session in this program;
- **no ADR rewritten.** ADRs are appended to with dated notes; status lives in
  `docs/decisions/README.md`. **ADR-0038 stays `Proposed`**;
- **no assertion deleted and no proof weakened to make a session pass.** Assertion
  counts are non-decreasing; a scenario's semantics move only through
  output-equivalent porting;
- **no report presenting an invariant as exercised** because the code looks close to
  it. Invariant 7 is not demonstrated, and invariant 5 is exercised **in part** until
  `C09`.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check` — **no version moves** unless the session's ADR says which
   one and why
6. `pnpm test`
7. `pnpm test:tap` — **eleven** self-hosting facts
8. `pnpm build`
9. `pnpm test:e2e` — both suites; the file-mode config still has **no `webServer`**
10. `pnpm test:consumer` — scenarios `a`–`w`, assertion count **non-decreasing**
11. `pnpm test:runner-arc` — seven branches
12. `pnpm guards` — **nineteen** guards, guard 1 at **zero** exceptions (eighteen
    until 2026-07-30; `C01` added guard 19 and ADR-0040 D-D says why)
13. `pnpm demo` — scenarios A–Y
14. report the exact commands and their **exit codes**, plus `git status --short`,
    the branch, and what was and was not pushed

Steps 2–13 are `pnpm verify`, and it stays hermetic in the sense that matters: zero
external network requests, loopback only. **Verify by exit code, never by grepping
output.** `test:live`, `test:real-consumer` and `poll:real-tracker` are not run by
this program.

**Two lane-7 facts every session keeps true**, both asserted by
`tools/self-host/increment-facts.test.ts`: this heading still matches
`## Current phase: Runtime increment <N>` with `N` = 30 and ADR-0038 at status
`Proposed`; and nothing outside `.continuity/` is uncommitted when the lane runs.

### Invariants this phase exercises, and what it does not

State this plainly in every report.

**`C00` exercises none of them.** It is documentation and governance: it changes no
behaviour, so it demonstrates no invariant. Saying so is the honest report, not an
omission.

**Later sessions exercise what their own work packages name**, and no more: `C03`
and `C04` invariant 2's read side, `C05` invariant 4's authority rule, `C06`
invariant 6's structural refusals, `C07` and `C09` **invariant 5 in the half it has
never held**, `C08` the publication boundary invariant 4 authorizes.

**Untouched and still never demonstrated: invariant 7.** No producer of feedback
Signals exists, deferral entry 19's trigger has not fired, and it is not
owner-fireable.

### Recommended next operation

The consolidation program's dependency chain fixes it. After `C00` is complete and
its report is approved, the next operation is

```text
Run ~/continuity-handoffs/consolidation-01-scenario-engine.md
```
