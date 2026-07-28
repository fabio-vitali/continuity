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

## Current phase: Runtime increment 19 — the widened runner and the second real run

**Replaced wholesale when a human opens the next phase.**

Increment 18 is complete on its branch and ADR-0026 is Accepted. Increment 19 is
the short increment that spends what increment 18 deliberately left over,
decided by the increment-19 design session (design outcomes in
`~/continuity-handoffs/inc19-implement.md`, recorded in ADR-0027).

Two facts were left over, and they are the same fact seen from two sides. The
one real delegated run needed a **hand-written driver outside this repository**,
because the opt-in runner is hard-coded to one Procedure path and one proposal
path — the second increment in a row where the runner's shape cost something
(ADR-0025 deviation 11, ADR-0026 D-G). And **Nestfolio's reviewed worker bounds
— fifteen minutes and an `env_allowlist` naming `USER` — are recorded and have
never run** (ADR-0026 D-I). So this increment teaches the runner to drive the
delegation Procedure a consumer already committed, and then uses it, once,
against the real one.

**This increment plans no product change at all** (D-I): not a schema field, not
an enum value, not a version, not a CLI flag. Every line it writes outside
`docs/` and `.continuity/` is under `tools/real-consumer/`. The product surface
for delegation landed in increment 17 and was hardened in increment 18; what was
missing is that the only real evidence for it was one run driven by hand from
outside. **The deliverable is the evidence, and the tool that makes the evidence
repeatable.**

**The invariant statement:** invariant 6 — completion follows declared Checks
and Proof, not command success — is exercised on the **real path for a second
time**, against work Continuity did not specify line by line, and this time by
machinery that is itself proven in the chain. Invariant 4's human floor is
unchanged in count across four accepted artifacts (Profile, Procedure, Brief,
per-run Decision). Invariant 2 is visible again in the runner's own narration: a
Signal is an ask and gains no authority, remembered or not. **Continuity invokes
no model and spends nothing:** the one real act runs the consumer's own declared
coding agent, billed where Fabio's own agent is billed.

### Authorized in this phase

The design outcomes D-A through D-N, resolved in
`~/continuity-handoffs/inc19-implement.md` and recorded in ADR-0027:

- **D-A, what is taken and what is cut**: taken are the opt-in runner's
  widening (D-B, D-C, D-D), an extended arc proof (D-F), and the second real
  delegated run against Nestfolio's reviewed bounds (D-G) — ADR-0026's
  candidates 1 and 2. Cut, each with its reason recorded: candidate 3 (the
  declaration paths as product surface — the product already finds a consumer's
  Procedures by convention, and `case open --from <path>` is an argument rather
  than a failed lookup), candidate 4 (retained evidence — condition-gated,
  condition unsupplied, and its stand-in got stronger), candidate 5 (the
  ignore-file yield — still open, still without weight), and candidate 6 (F3's
  lockless write — a filing with entry 2, pinned by a test increment 18 wrote).
  Nothing is removed from the deferral ledger and nothing is added to it;
- **D-B, the widening is record-shaped, not moded**: the two declaration paths
  come from the **environment**, with today's constants as the defaults, exactly
  as the runner already takes its source root and its capture path. Three path
  rules, each a refusal by name: a path is **relative to the consumer's own
  root** (an absolute path, or one that climbs out with `..`, is refused before
  anything is built); both paths are still checked against the source's HEAD
  tree with the existing read-only `git ls-tree`, in the fourth refusal mode's
  own shape; and the refusals **name the rule and may echo the path the operator
  typed**, because a declaration path is the operator's own input about their own
  repository. **There is no mode selector and no Procedure classification** — a
  classification the product does not have and must not acquire. The runner
  narrates **what the Run recorded**, in the record's own order, each step in its
  own executor's words, and asserts only properties conditional on what the
  record contains. **The delegation readout** is printed from
  `delegation_result`: the worker binding the consumer named, the Brief pinned by
  digest, the workspace with its isolation label in plain words, exit/signal/
  timed-out/duration with the sentence that the exit decided nothing,
  Continuity's own observed diff, and the boundary readout with its
  `.continuity/` exclusion and verdict. **One new machinery rule:** when a Run
  has a delegation step, **every later `command` step must record `workspace:
delegated-workspace`**. A boundary breach, the schema `const`s (producer
  identity, workspace kind, isolation label) and the clone's disposal
  deliberately get **no** new rule, each for a reason recorded in ADR-0027;
- **D-C, the diff handoff**: a third environment variable passes `--diff-out`
  through to the Run. Its pre-flight rules are the ledger capture's, through the
  same helper — it must not resolve inside the source repository (checked in both
  resolved and realpath forms), must not already exist, is judged **before
  anything is built**, and its refusals **never echo a path**. One rule it adds,
  mirroring `--diff-out`'s own: requesting it against a Procedure with no
  delegation step is **refused outright**, never silently ignored. The
  asymmetry is named rather than smoothed: the ledger capture is the runner's own
  act and is gated on the runner's machinery; the diff capture is the
  **product's** act, gated by the product's own rule, and the runner does not
  second-guess it. Unset, the diff evaporates with the clone;
- **D-D, the seventh refusal mode**: a Procedure whose steps include an
  `inference` executor is **refused, pre-copy and read-only**, in the same family
  as the other six — the runner spends nothing and invokes no model, and the
  moment the Procedure path is an operator input that claim becomes falsifiable
  by accident. Any other executor is narrated, with a plain one-line fallback for
  one that does not exist yet. Home: `tools/real-consumer/refusal.test.ts`;
- **D-E, the Signal stays exactly as it is**, and its limit is written down in
  the runner with the condition that would fire it. A Signal is the **ask**; a
  Procedure is the **method**. Nestfolio's two committed Procedures answer the
  same definition of done, so deduplicating the second ask against the first is
  **correct behaviour**. The fingerprint has to follow the proposal the day one
  consumer carries **two genuinely different definitions of done**; nothing here
  reaches that;
- **D-F, the arc proof grows a fifth branch, red-first**:
  `tools/real-consumer/prove-arc.mjs` gains a fifth invocation of the runner,
  **still unmodified, still spawned as a process**, against a
  **delegation-shaped twin** built from the fixtures scenario m already carries.
  The twin is a **separate source** from the four-branch one, deliberately. It
  asserts the declaration paths it was **told**, the delegation narration, the
  boundary readout, D-B's one new rule, the per-assertion verdicts, the diff at
  the file the operator named, exit 0, and a twin left clean with every commit
  the owner's hand. **Red-first against two real oracles from the record**: the
  pre-widening bytes refusing at the fourth refusal mode, and the pre-widening
  bytes given the paths narrating nothing of the delegation. Both restored
  immediately, with `git status` confirmed clean. **The six limits are restated
  and limit 4 narrows**: the proof now covers two consumer shapes; the other five
  stand, above all that the twin and the runner are built by the same
  repository;
- **D-G, the second real delegated run** — **decided, not asked** (ADR-0026
  candidate 2; Fabio's "procedi pure", 2026-07-28). Performed **after the whole
  hermetic chain is green**, **once**, driven by `pnpm test:real-consumer`
  itself with no hand-written driver, against Nestfolio's committed
  `project.delegate-then-verify-level1@1.0.0` and the default proposal path. The
  **ledger capture stays unset** — committing run history is the owner's per-run
  choice and evaporation is the default. The **diff capture is set**, to a fresh
  file outside both repositories. Recorded verbatim in ADR-0027 in ADR-0025
  D-J's shape. What it actually tests is **authentication under the reviewed
  `env_allowlist`**; the fifteen-minute timeout is exercised as **headroom**, not
  tested. **A failure to authenticate is a recorded finding** — no bound is
  widened, no workaround restored, no surface added in reaction;
- **D-H, a defect the real run surfaces is in scope**: fixed **red-first** with
  the failure's own words in ADR-0027, kept a **repair** and never a new
  capability, with the full hermetic chain re-run afterwards;
- **D-I, no product change is planned**: envelope **0.5.0**,
  procedure-definition **0.4.0**, run-explanation **0.3.0**, semantic convention
  **0.3.0**, ledger format 2 with **one seam**. A repair D-H demands is the only
  way a product change enters, and it is recorded as a deviation with its red
  output;
- **D-J, the proof in the chain**: hermetic, `$0`, no model, and **no new
  consumer scenario letter and no new demo scenario letter**. Consumer scenarios
  **a–m** (367 assertions) and demo scenarios **A–O** are **byte-untouched**. The
  widening's proof belongs where the runner's proof already lives —
  `pnpm test:runner-arc` and `refusal.test.ts`;
- **D-K, C3 stays cut, said in words**: its trigger is **the first delegated run
  that outlives the invocation that started it**. This increment adds no
  detached-beyond-invocation execution — the real run is one synchronous
  `continuity run start` with the writer lock held throughout — and §6 step 4 has
  not been fired as a mechanism. Increment 15's lock-premise test stays **green
  and untouched**, byte for byte;
- **D-L, self-hosting**: **eleven** facts, no twelfth, with the reason said. This
  repository's increment-19 Case: committed proposal
  `.continuity/cases/increment-19.case.json`, the same eleven conditions, opened
  with `case open --from`, accepted with the human-floor Decision, and run on the
  already-accepted `project.increment-is-complete@1.0.0` — bytes and digest
  untouched. The ADR number derives as increment + 8 → **27**. **Fact eleven is
  untouched**;
- **D-M, Nestfolio: no act at all** — the first increment since 12 with zero
  Nestfolio acts, and that is the point. In this phase Nestfolio is **read-only
  evidence**: its tracked bytes at HEAD are read, nothing is written, nothing is
  committed, and it stays at **nine unpushed commits with a clean tree**;
- **D-N, increment 20 is §6 step 2 — decided, not asked.** The four
  owner-fireable §7 triggers (entries 2, 6, 7 and 12) are **fired** as of
  2026-07-28 per `docs/engineering/development-loop.md` § "Standing decisions",
  and this increment records that **status** in the product record — one line in
  core spec §6's header and the state of §7's table rows for those entries. It is
  a **status change, not a re-reading**: no trigger's wording moves, nothing is
  removed from the ledger, and both machinery halves keep their own observed
  triggers. Increment 20 is `continuity poll` in §6's minimal form; this
  increment builds none of it and only briefs it;
- **ADR-0027**, marking **ADR-0026 Accepted**, and
  `~/continuity-handoffs/inc20-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, or pull request** — in this repository **and in Nestfolio** —
  ever, without Fabio's explicit request;
- **no act of any kind in Nestfolio** (D-M): no commit, no file written, no
  acceptance, no ledger capture. It is read-only evidence for this increment;
- **no product change as a planned item** (D-I): no schema file, no enum value,
  no CLI flag, no rename, no version move anywhere. A repair the real run
  demands is the only exception, recorded as a deviation with its red output;
- **no new noun, no new record.** No worker profile, no worker catalog, no model
  selection, no per-run agent choice. Continuity never names a coding agent,
  vendor, or model;
- **no mode selector in the runner** (D-B), no Procedure classification, and no
  path into any consumer repository encoded in any file here — guard 1 stays at
  **zero exceptions**;
- **no ceiling moves.** `command-spec`'s existing maxima are the maxima, and a
  reviewed bound is never widened in reaction to a failed run;
- **no §6 step 2, 3 or 4 in this increment**: no `poll`, no tracker, no external
  reference, no branch, no push, no pull request, no credential handling by any
  product surface, no Effect Broker, no daemon, timer, cron, launchd, scheduler,
  or unattended entry point. Their triggers are now **fired** (D-N) and step 2 is
  **increment 20's whole subject** — which is exactly why none of it starts here.
  Recording the fired status in §6/§7 is a status change and admits no mechanism;
- **no enforced sandbox** (entry 5): workspace isolation only, labelled as such
  on every surface that shows it. Its trigger _can_ fire now, on evidence, and it
  has not;
- **no C3** (D-K): no lock release between transitions, no liveness marker,
  lease, fence, queue, heartbeat, or cancellation channel; no `run cancel`. The
  lock-premise test stays green untouched;
- **no applying a diff, ever**, by any product surface or by this runner. **No
  mutation of any working tree by Continuity.** No mutating Procedure, no
  mutation-approval gate;
- **no second seam, no ledger conversion, no v1 read path, no cryptographic
  chaining or signing, no rewriting of accepted history in any form**;
- **no `rejected`, `cancelled`, `unknown`, or `inconclusive`**; no widening or
  removal of the frozen `agent` alias; no reopening of the exit contract (0/1/2)
  or the declared boundary (TAP only);
- **no new Check** — the count stays three;
- **no new consumer scenario letter and no new demo scenario letter** (D-J);
- **no Run resume**, no SQLite read model, no OTLP export, no
  MCP/HTTP/SSE/Studio-on-runtime, no Context Packs, Recipes, or Areas, no
  feedback Signal emission, no promotion or learning, no multi-writer
  concurrency, no monetary figure on any product surface;
- **no model invoked by Continuity and nothing spent by Continuity.** The one
  authorized exception is D-G's real run, where the consumer's own declared agent
  spends on Fabio's own subscription;
- **nothing else from the deferral ledger**, and nothing removed from it;
- **the wording guard is binding everywhere**, including the runner's new
  narration: no surface may read as "this tree is verified", "the agent's work is
  safe", "the change is applied", "the worker's environment is restricted", "the
  worker is sandboxed", or "the worker is confined".

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test` — increment 15's four tests, increment 16's two red-first tests
   and increment 17's delegation tests stay green **untouched**, **including the
   lock-premise test that guards C3's cut**
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — scenarios a–m, **367 assertions, byte-untouched**
11. `pnpm test:runner-arc` — now **five** branches
12. `pnpm guards` — guard 1 still at **zero** exceptions
13. `pnpm demo` — scenarios A–**O**, **byte-untouched**, each ending as narrated
14. report the exact commands and results, plus `git status --short`, the branch,
    that nothing was pushed, tagged, or opened as a pull request anywhere, and
    Nestfolio's exact state and commit count

Steps 2–13 are `pnpm verify`, hermetic. `test:live` is **not run**.
`test:real-consumer` stays opt-in and env-gated, and is run **exactly once**,
under D-G, after the whole hermetic chain is green.

### Invariants this increment exercises, and what it does not

State this plainly in every report.

**Exercised:** invariant 6 — completion follows declared Checks and Proof, not
command success — on the **real path, for a second time**, against work
Continuity did not specify line by line. Invariant 4's human floor across four
accepted artifacts, unchanged in count. Invariant 2, visible again in the
runner's own narration: the Signal is an ask and gains no authority, remembered
or not.

**Newly demonstrated about this project rather than the product:** a real
delegated run driven from inside this repository, by machinery that is itself
proven in the chain — the first time the real act and the tested tool are the
same thing.

**Not demonstrated:** the feedback loop and its guards (invariant 7), Run
resume, semantic scan suggestions, Context Packs or Areas, escalation, retry,
promotion or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model,
OTLP export, or multi-writer concurrency. The grounding Check still verifies
quotation only.

**Four things this increment specifically does not prove.** The arc proof is
still a **twin**, and five of its six limits stand — above all that the twin and
the runner are built by the same repository. **Two** agents' worth of real
evidence is still one agent, one Brief, one consumer. The branches where a
worker's exit is non-zero or its boundary observation fails remain **hermetic
only** — provoking either on the real path would mean deliberately making
Nestfolio misbehave. And the reviewed fifteen-minute timeout is exercised as
**headroom**, not tested.

**No unattended consumer exists:** every Signal and every Run in every ledger
was started by a human at a keyboard, and every commit in every tree was made by
a human hand. This increment's real run started because a person typed a command,
against a Brief a person accepted, and its record evaporates with its copy
because nobody asked to keep it.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-20 design session, started with
`Run ~/continuity-handoffs/inc20-design.md`.
