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
consumer-plausible, committed locally in Nestfolio's own tree; pushing,
tagging, or opening a pull request there requires Fabio's explicit request,
exactly as it does here. The same copy rules hold either way: nothing beyond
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
deferral triggers (§7 entries 2, 4, 6, 7 and 12) are **fired**, with the
destination and build order recorded there. Publishing — push, tag, pull
request — still requires his explicit request every time, and the product's own
human floor is untouched by any of it. (Adopted 2026-07-28 by product
decision.)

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

## Current phase: Runtime increment 18 — the arc proof and the reviewed bounds

**Replaced wholesale when a human opens the next phase.**

Increment 17 is complete on its branch and ADR-0025 is Accepted. Increment
18 is the **hardening increment** that follows it, decided by the
increment-18 design session (design outcomes in
`~/continuity-handoffs/inc18-implement.md`, recorded in ADR-0026). It
builds **no new capability**. It makes the untested testable and the
unreviewable reviewable, and it disposes of two small debts increment 17
filed deliberately.

Both are about the parts of this project nobody can see into. The opt-in
real-consumer runner has never been tested by anything, and its trigger has
now fired three times. A bound command carries four reviewed values and no
surface prints three of them: the first real delegated run finished 508 ms
inside a 120 s timeout reviewed for a test suite, and needed a fourth
environment variable only the consumer's own shell workaround could supply.
The record was always right; the review was never possible.

**The invariant statement:** invariant 8 — a reviewed Project Profile,
rescans that propose diffs and never silently rewrite accepted
configuration — is exercised in the form that actually matters: a human can
now **see** what they are accepting, and a rescan cannot quietly revert a
reviewed value to a scanner default. Invariant 4's human floor is unchanged
in count and reinforced in substance: the bounds a Decision approves are
the bounds that run. **No model is invoked and nothing is spent:** this
increment's whole chain is deterministic.

### Authorized in this phase

The design outcomes D-A through D-N, resolved in
`~/continuity-handoffs/inc18-implement.md` and recorded in ADR-0026:

- **D-A, what is taken and what is cut**: taken are the hermetic full-arc
  proof for the opt-in runner, reviewed bounds for every command binding,
  the documentation consolidation ADR-0025 D-N filed, and a reason code for
  the boundary observation. Cut, each with its reason recorded: candidate 5
  (the declaration paths as product surface — the remedy it describes is a
  product surface, what increment 17 hit is a development tool), candidate
  6 (retained evidence — condition-gated, condition unsupplied), and
  candidate 7 (the ignore-file yield — still open, still without weight);
- **D-B, the arc proof for the opt-in runner**: spawn
  `tools/real-consumer/run-real-consumer.mjs` **unmodified** against a
  hermetic twin built at test time, **four invocations against one twin**,
  each adding one branch — the verified run with capture at exit 0; the
  deduplicated Signal and the moving prefix, capture unset; the rescan
  proposing a change (the consumer's visible staleness); and an honest
  non-verified verdict with the machinery holding at **exit 2**, a branch
  no recorded act has ever exercised. **Red-first against a real oracle:**
  it must fail against `git show a7188ff:…`'s pre-fix bytes, with the
  eighth recorded act's own words, before it is allowed to pass. Home:
  `tools/real-consumer/prove-arc.mjs`, a `.mjs` script deliberately outside
  the test glob; a new chain script **`test:runner-arc`** enters `verify`
  after `test:consumer`, with a fence asserting no chain script invokes
  `test:real-consumer`. The **six limits a twin cannot overcome** are
  stated wherever the proof is described;
- **D-C, F1–F5, the standing corrections**: F1 the sha256 object-format
  gate in `source-revision.ts`, fixed red-first; F2 the `{head, dirty}`
  wording, sharpened as an amendment note in place and pinned with a test;
  F3 `requireAcceptedProfile` outside the write session, written down and
  pinned — **never "fixed" by refusing on read paths**; F4 the projection's
  replay budget, measured once and recorded, **not** made a test; F5 the
  printed accept line, which omits `--bind-command`, fixed red-first;
- **D-D, the reviewed bounds — the review surface, not the record**. The
  record is already right and **no schema field is added anywhere**.
  Half one: print the complete reviewed spec for **every** bound command,
  `test` included, at **normal** verbosity — argv, timeout, output cap, and
  the environment variable **names**. Values are never read, printed, or
  logged. Half two: one flag family on `continuity init`, keyed by the
  binding name, never worker-specific. The binding rules: every flag names
  its binding; the flags are **scan inputs**, so `init` and `init --accept`
  see the identical proposal; **`argv` is never settable**; **no ceiling
  moves**; an environment list **replaces** rather than appends; a flag
  naming a binding the scan does not produce is refused **by name**; and
  the printed accept line reproduces every flag that shaped the proposal;
- **D-E, the rescan carries reviewed bounds forward**: the accepted bounds
  are re-applied to the fresh proposal by default, exactly as the accepted
  test selection is, so an unchanged rescan cannot propose reverting a
  reviewed value to a scanner default. An explicit flag at rescan time
  overrides them and the diff shows the bound moving, in words. Landed
  **red-first**, with one test standing for the whole design;
- **D-F, the environment is a handover list, not a boundary**: wherever the
  reviewed environment appears, one plain sentence says the allowlist
  bounds what **Continuity hands over**; it never was a boundary, and a
  script that runs can compute anything the owner's user can compute. **The
  wording guard extends by one clause:** no surface may read as "the
  worker's environment is restricted", "the worker is sandboxed", or "the
  worker is confined";
- **D-G, the runner is proven, not widened**: filed for increment 19 with
  its condition recorded as **already met** — the runner takes its
  declaration pair from the environment and learns to drive a delegation
  Procedure;
- **D-H, no second real delegated run**, decided rather than asked. If
  Fabio asks for one in reply to the closing report, it is added as a gated
  item in ADR-0025 D-J's shape; otherwise the increment closes without one
  and **says so in those words**;
- **D-I, Nestfolio's one act**: a superseding accepted Profile whose
  `delegated-worker` binding carries reviewed bounds — a timeout justified
  by the observation, **not the ceiling** — and an `env_allowlist` naming
  `USER` explicitly; plus the worker script dropping its `USER=$(id -un)`
  prefix. Captured from a **disposable tracked-bytes copy**, seam checked
  before the hand commits, committed locally in Nestfolio's own tree. The
  combination is **unexercised on the real path**, and ADR-0026 says so;
- **D-J, one reason code**: **`workspace-boundary-crossed`**, in
  `common.schema.json`'s `reason_code` enum and `REASON_CODE_VALUES`, and
  at the boundary-observation failure sites in `runs.ts`. The envelope
  version question is decided by the rule ADR-0025 wrote into the
  envelope's own description, applied as a test and recorded with its
  reason. No shape is frozen, no ledger converted, no second seam, and
  self-hosting fact eleven is untouched;
- **D-K, the documentation consolidation**, in
  `docs/architecture/target-architecture.md` only, under one rule: a
  passage leaves when the core spec states the same thing **and** no ADR or
  document cites the architecture document for it; a passage that is cited
  stays and gains a **pointer** instead of a restatement. Every citation of
  the document is checked before the commit and every removal is enumerated
  in ADR-0026;
- **D-L, C3 stays cut, said in words**: its trigger is **the first
  delegated run that outlives the invocation that started it**. This
  increment adds no detached-beyond-invocation execution and §6 step 4 has
  not been fired. Increment 15's lock-premise test stays **green and
  untouched**;
- **D-M, the proof in the chain**: hermetic, `$0`, no model, and **no new
  consumer scenario letter**. Scenario **h** is extended with D-E's
  property on the real chain; scenario **m** is extended to assert a worker
  binding's reviewed bounds appear in the record and in the render, with a
  red-first unit test proving a reviewed value reaches the executor; demo
  scenario **O** narrates the review in plain words and carries D-F's
  sentence; "All fourteen endings" becomes "All fifteen endings"; every
  changed expectation is enumerated in ADR-0026;
- **D-N, self-hosting**: **eleven** facts, no twelfth, with the reason
  said. This repository's increment-18 Case: committed proposal
  `.continuity/cases/increment-18.case.json`, the same eleven conditions,
  opened with `case open --from`, accepted with the human-floor Decision,
  and run on the already-accepted `project.increment-is-complete@1.0.0` —
  bytes and digest untouched. The ADR number derives as increment + 8 → 26;
- **ADR-0026**, marking **ADR-0025 Accepted**, and
  `~/continuity-handoffs/inc19-design.md`;
- **Nestfolio, exactly this and nothing else** (D-I), committed locally in
  its own tree, nothing pushed or tagged. Everything else there is
  read-only evidence;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, or pull request** — in this repository **and in
  Nestfolio** — ever, without Fabio's explicit request;
- **no widening of the opt-in runner** (D-G): not its declaration paths,
  not a Procedure selector, not delegation narration, not the diff handoff.
  Filed for increment 19;
- **no new noun, no new record, no new schema field for the reviewed
  bounds.** No worker profile, no worker catalog, no model selection, no
  per-run agent choice. Continuity never names a coding agent, vendor, or
  model;
- **no ceiling moves.** `command-spec`'s existing maxima are the maxima;
- **no §6 step 2, 3 or 4**: no `poll`, no tracker, no external reference,
  no branch, no push, no pull request, no credential handling by any
  product surface, no Effect Broker, no daemon, timer, cron, launchd,
  scheduler, or unattended entry point;
- **no enforced sandbox** (entry 5): workspace isolation only, labelled as
  such on every surface that shows it;
- **no C3** (D-L): no lock release between transitions, no liveness marker,
  lease, fence, queue, heartbeat, or cancellation channel; no `run cancel`.
  The lock-premise test stays green untouched;
- **no applying a diff, ever**, by any product surface. **No mutation of
  any working tree by Continuity.** No mutating Procedure, no
  mutation-approval gate;
- **no second seam, no ledger conversion, no v1 read path, no cryptographic
  chaining or signing, no rewriting of accepted history in any form**;
- **no `rejected`, `cancelled`, `unknown`, or `inconclusive`**, and no enum
  value beyond `workspace-boundary-crossed`; no widening or removal of the
  frozen `agent` alias; no reopening of the exit contract (0/1/2) or the
  declared boundary (TAP only);
- **no new Check** — the count stays three;
- **no new allowlist entry in guard 1, ever**;
- **no Run resume**, no SQLite read model, no OTLP export, no
  MCP/HTTP/SSE/Studio-on-runtime, no Context Packs, Recipes, or Areas, no
  feedback Signal emission, no promotion or learning, no multi-writer
  concurrency, no monetary figure on any product surface;
- **no model invoked and nothing spent**;
- **nothing else from the deferral ledger**, and nothing removed from it;
- **the wording guard is binding everywhere**, with D-F's new clause: no
  surface may read as "this tree is verified", "the agent's work is safe",
  "the change is applied", "the worker's environment is restricted", "the
  worker is sandboxed", or "the worker is confined".

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test` — plus this increment's new tests. Increment 15's four
   tests, increment 16's two red-first tests and increment 17's delegation
   tests stay green **untouched**, **including the lock-premise test that
   guards C3's cut**
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — scenarios a–m, with every changed expectation
    enumerated in ADR-0026
11. `pnpm test:runner-arc` — **new**, and part of `pnpm verify`
12. `pnpm guards` — guard 1 still at **zero** exceptions
13. `pnpm demo` — scenarios A–**O**, each ending as narrated
14. report the exact commands and results, plus `git status --short`, the
    branch, that nothing was pushed, tagged, or opened as a pull request
    anywhere, and Nestfolio's exact state and commit count

Steps 2–13 are `pnpm verify`, hermetic. `test:live` and
`test:real-consumer` stay opt-in, env-gated, and are **not run** in this
increment.

### Invariants this increment exercises, and what it does not

State this plainly in every report.

**Exercised:** invariant 8, in the form that actually matters — a human can
see what they are accepting, and a rescan cannot quietly revert a reviewed
value to a scanner default. Invariant 4's human floor is unchanged in count
and reinforced in substance.

**Newly demonstrated about this project rather than the product:** the
opt-in real-consumer runner's four branches, including the honest
non-verified verdict at exit 2, which no recorded act has ever taken.

**Not demonstrated:** the feedback loop and its guards (invariant 7), Run
resume, semantic scan suggestions, Context Packs or Areas, escalation,
retry, promotion or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite
read model, OTLP export, or multi-writer concurrency. The grounding Check
still verifies quotation only.

**Three things this increment specifically does not prove.** The arc proof
is a **twin**, and D-B's six limits are the honest list of what a twin
cannot say — above all that the twin and the runner are built by the same
repository, so a shared assumption is invisible to both. The reviewed
bounds are proven **hermetically only**: Nestfolio's new reviewed timeout
and environment are recorded and **unexercised on the real path**. And
delegation itself gains nothing here — one agent, one Brief, one consumer,
one run remains the whole of the real evidence.

**No unattended consumer exists:** every Signal and every Run in every
ledger was started by a human at a keyboard, and every commit in every tree
was made by a human hand. Nothing in this increment changes that.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report,
the next operation is the increment-19 design session, started with
`Run ~/continuity-handoffs/inc19-design.md`.
