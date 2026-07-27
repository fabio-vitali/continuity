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

## Current phase: Runtime increment 17 — delegation, Flow 1 step 1

**Replaced wholesale when a human opens the next phase.**

Increment 16 is complete on its branch and ADR-0024 is Accepted. On
2026-07-27 Fabio said, in as many words, "you can start the delegated-run
loop": deferral entry 4's trigger is owner-fireable and has fired, so the
core spec's §6 step 1 — **delegation** — is this increment, decided by the
increment-17 design session (design outcomes in
`~/continuity-handoffs/inc17-implement.md`, recorded in ADR-0025). It is
the first time Continuity runs work it did not specify line by line.

A coding agent, chosen and declared by the consumer, runs in a standalone
clone Continuity makes and destroys, against a digest-pinned Brief a human
accepted; Continuity observes what changed rather than asking; the
consumer's declared tests then run **in that clone**; and the declared
Checks are the only thing that decides. Exit is an observation. Nothing is
applied, pushed, or merged.

**The invariant statement:** invariant 6 — completion follows declared
Checks and Proof, not command success — is exercised against work the
product did not specify, which is the strongest form it has ever taken.
Invariant 4's human floor is exercised across **four** accepted artifacts
(the Profile binding the worker, the Procedure, the Brief, and the per-run
Decision) rather than three; invariant 5's binding grows to include the
Brief's digest. **This increment's own model path is not used:**
delegation invokes no model API, the hermetic chain uses a deterministic
stand-in worker and spends nothing, and the one real delegated run is
gated behind explicit authorization at the moment of use.

### Authorized in this phase

The design outcomes D-A through D-N, resolved in
`~/continuity-handoffs/inc17-implement.md` and recorded in ADR-0025:

- **D-A, the worker is a reviewed bound command**: a `delegation` step
  names a `worker_ref` — the name of a bound command in the accepted
  Project Profile, exactly as a `command` step names a `command_ref` — and
  nothing else. There is no worker catalog, no worker profile, no model
  selection, and no per-run choice of agent; Continuity never names a
  coding agent, a vendor, or a model for delegated work. The bounds are the
  existing reviewed ones (`timeout_ms` ≤ 1 h, `max_output_bytes` ≤ 64 MiB,
  a declared `env_allowlist`); **no bound is widened anywhere** and the
  `test` binding's 120 s / 1 MiB / three variables are untouched. A
  delegation step may never resolve a `worker_ref` to the `test` binding,
  and a `command` step may never resolve a `command_ref` to a worker
  binding; both refuse by name. Credentials reach the worker only through
  the reviewed `env_allowlist`; Continuity neither supplies, stores, nor
  logs them, and the honesty label stands wherever the worker is described
  — the agent runs under the owner's OS user with **workspace isolation
  only, not a security boundary**. The Brief reaches the worker on
  **stdin**, bounded: never an interpolated argument, never a file planted
  in the clone, never the environment;
- **D-B, the Brief — the ninth noun**: a Markdown artifact the consumer
  commits under `.continuity/briefs/<id>.<version>.brief.md`, accepted by a
  human with `continuity brief accept <path> --reason <code>`, which
  records a Decision and a `brief.accepted` event pinning its digest — the
  identical mechanism `procedure accept` has used since increment 5. A
  delegation step references it by id and version; at Run time it loads
  only while its bytes still hash to the pinned digest, and an edit refuses
  by name. Continuity never writes a Brief. It is the only free text that
  reaches the worker, and it is system-input, never system-output: nothing
  the worker prints becomes an instruction, a parameter, or a change to
  what Continuity does next. The name collision is resolved rather than
  tolerated: `continuity agent brief` is renamed **`continuity inference
brief`**, with every call site enumerated in ADR-0025 and no alias;
- **D-C, the workspace**: a local `git clone` of the consumer repository at
  HEAD into Continuity's own temporary directory, so ignored and untracked
  files structurally cannot reach it. The consumer repository is read and
  never written. **Every subsequent `command` step in a Run that has a
  delegation step executes in the delegated workspace**, so the declared
  tests judge the agent's work rather than the wrong tree; the Run record
  says which workspace each step ran in. The clone is disposed at the end
  of the Run, and its baseline is the Run's own `source_revision` (C4);
- **D-D, exit is an observation**: the worker's exit code, signal,
  duration, and bounded stdout/stderr are recorded on the delegation step
  and change nothing. A non-zero exit does not fail the Run, exactly as a
  non-zero `command` exit does not. Only a timeout or a worker that
  produced no exit code at all fails the step closed — there is no
  trustworthy observation in that case. No surface may imply the worker's
  exit code decided anything;
- **D-E, the diff is Continuity's observation, never the agent's claim**:
  after the worker exits, Continuity computes the workspace diff itself,
  with bounded read-only git commands in the clone. It never asks the
  worker what it changed and never parses the worker's account of its own
  work. **Producer identity** enters here: every observation a delegated
  run records carries who produced it — `runner` or `worker` — as one field
  on evidence references. The diff is stored as Proof, bounded and
  content-addressed, and evidence non-retention is unchanged;
- **D-F, the boundary observation**: the delegated run records the consumer
  repository's own HEAD and porcelain status immediately before and
  immediately after the worker runs, so that a worker which reached back
  into the consumer's tree is a recorded fact rather than an unfalsifiable
  worry — which is what makes deferral entry 5's trigger able to fire. It
  is `runner`-produced, recorded on every delegated run, and **its failure
  is a failure of the Run**, not a warning;
- **D-G, cancel basics**: a worker that overruns its reviewed `timeout_ms`
  has its **process group** terminated — C7's discipline, reused rather
  than reinvented, and shared with the command executor so the two cannot
  drift; SIGINT to the CLI terminates the worker's process group before the
  process exits. **A `continuity run cancel` command is cut** and filed
  with deferral entry 2;
- **D-H, C3 stays cut, with a sharpened trigger**: this increment's
  delegated run is **synchronous** — one `continuity run start` spawns the
  worker detached (a process-group leader), waits for it, computes the
  observations, runs the remaining steps, and returns, with the lock held
  throughout. C3 lands with **the first delegated run that outlives the
  invocation that started it**, not merely with entry 4. Increment 15's
  lock-premise test stays green, untouched. The honest cost: a delegated
  run blocks every other write in that project for its whole duration;
- **D-I, the proof in the chain**: consumer scenario **m** and demo
  scenario **N**, hermetic, `$0`, no model — a fixture consumer declares
  its own worker script (a deterministic stand-in that is a _real_ detached
  process really editing code in the clone, labelled as a stand-in),
  commits a Brief and a delegation Procedure, a human accepts each, and a
  Run walks the whole arc. The refusals are proven beside it: an edited
  Brief refuses by drift, an unbound `worker_ref` refuses by name, a
  delegation step naming the `test` binding refuses, and a worker that
  writes into the consumer's tree fails the Run on the boundary
  observation. Scenarios a–l and demos A–M stay byte-untouched except
  where the `inference brief` rename surfaces, and every changed
  expectation is enumerated in ADR-0025;
- **D-J, the first real delegated run — gated**: at most one, against
  Nestfolio, after the whole chain is green, and only on Fabio's explicit
  authorization asked for once at the moment. If he declines or does not
  answer, the increment closes complete without it, says so plainly, and
  files the real act as increment 18's first item. **The diff is never
  applied by this session or by the product**; applying it is the owner's
  hand, and this increment builds no way for Continuity to do it;
- **D-K, handing the diff to the owner**: `continuity run start` gains one
  optional flag naming a fresh file, outside the consumer repository, to
  receive the observed diff before the clone is disposed. It reuses
  ADR-0022's capture rules verbatim — the path must not resolve inside the
  source repository, must not already exist, is never overwritten, and the
  refusals name the rule and never echo a path. Unset, the diff evaporates
  with the clone, and that stays the default. This is **not** §6 step 3: no
  branch, no push, no pull request, no credential, no external effect of
  any kind;
- **D-L, `mutating` stays false**: the flag means _this Run changes
  something outside Continuity's record that a human owns_ — the consumer's
  tree, a remote, a tracker. A delegated Run changes none of those, so a
  delegation Procedure is `mutating: false`; project Procedures still may
  not declare `true`, and the standing prohibitions on mutating Procedures
  and on a mutation-approval gate are untouched. Every surface that shows a
  delegation step says the counterpart plainly: the worker writes, in a
  workspace Continuity made and will destroy, with workspace isolation and
  no enforced sandbox;
- **D-M, self-hosting**: **eleven** facts — no twelfth, because this
  increment's new artifacts do not enter _this repository's_ committed
  record; a twelfth ("every committed Brief still hashes to the digest its
  acceptance recorded") is filed as earned the day this repository
  delegates on itself. This repository's increment-17 Case: committed
  proposal `.continuity/cases/increment-17.case.json`, the same eleven
  conditions, opened with `case open --from`, accepted with the human-floor
  Decision, run on the already-accepted
  `project.increment-is-complete@1.0.0`. **No ledger conversion, no second
  seam, no fixture conversion**: the new values are append-cheap additions
  to version-scoped vocabulary and fact eleven is untouched;
- **D-N, the two Review Drafts**: neither is retired or merged, and each is
  given a stated jurisdiction — the core spec owns product direction, the
  deferral ledger, and the destination; the architecture document owns the
  structural read. Where they overlap, the core spec governs and the
  architecture document stops restating it. The substantive consolidation
  is filed as increment 18's first small item;
- **ADR-0025**, marking **ADR-0024 Accepted**, and
  `~/continuity-handoffs/inc18-design.md`;
- **Nestfolio, exactly this and nothing else**, each change
  consumer-plausible and committed locally in its own tree: one declared
  worker script in its `package.json`; a committed Brief under
  `.continuity/briefs/`; a committed delegation Procedure under
  `.continuity/procedures/`; a superseding accepted Profile binding the
  worker plus its acceptance events, captured from a disposable copy and
  committed by the owner's hand; and — **only if D-J is authorized** — the
  one real delegated run, whose ledger suffix is committed only if Fabio
  asks for it;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, or pull request** — in this repository **and in
  Nestfolio** — ever, without Fabio's explicit request;
- **no §6 step 2 or 3**: no `poll`, no GitHub or tracker of any kind, no
  external reference, no branch, no push, no pull request, no credential
  handling by any product surface, no Effect Broker, outbox, or capability
  grant. A delegated run's output reaches a human as a patch file or not at
  all;
- **no §6 step 4**: no daemon, timer, cron, launchd, resident process,
  scheduler, or unattended entry point;
- **no enforced sandbox** (entry 5): workspace isolation only, labelled as
  such on every surface that shows it. Do not imply containment the product
  does not provide;
- **no C3** (D-H): no lock release between transitions, no liveness marker,
  lease, fence, queue, heartbeat, or cancellation channel. No `run cancel`
  command. The lock-premise test stays green untouched;
- **no applying the diff, ever**, by any product surface. **No mutation of
  any working tree by Continuity.** No mutating Procedure, no
  mutation-approval gate;
- **no worker catalog, worker profile, model selection, or per-run agent
  choice**; Continuity never names a coding agent, vendor, or model for
  delegated work. No structured handoff protocol, checkpoints, or
  resumption beyond the Brief in and the observed diff out;
- **no widening of any reviewed command binding's bounds** — the `test`
  binding's 120 s / 1 MiB / three variables are untouched — and **no new
  allowlist in guard 1, ever**;
- **no new Check** (the count stays three); a delegated run is judged by
  the Checks the Case already declares over the command step's report;
- **no second seam, no ledger conversion, no v1 read path, no cryptographic
  chaining or signing, no rewriting of accepted history in any form**;
- **no `rejected`, `cancelled`, `unknown`, or `inconclusive`** enum values,
  and no other enum value beyond `delegation`; no widening or removal of
  the frozen `agent` alias; no reopening of the exit contract (0/1/2) or
  the declared boundary (TAP only);
- **the two hard-coded real-consumer declaration paths stay hard-coded**;
- **no Run resume**, no SQLite read model, no OTLP export, no
  MCP/HTTP/SSE/Studio-on-runtime, no Context Packs, Recipes, or Areas, no
  feedback Signal emission, no promotion or learning, no multi-writer
  concurrency, no monetary figure on any product surface;
- **nothing else from the deferral ledger**, and nothing removed from it.
  The four 2026-07-25 process-findings gaps stay cut (ADR-0017 D8);
- **the wording guard is binding everywhere**: no surface may read as "this
  tree is verified", and none may read as "the agent's work is safe" or
  "the change is applied".

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test` — plus the Brief's tests, the delegation executor's tests,
   the process-tree test, and the boundary-observation test; increment 15's
   four tests and increment 16's two red-first tests stay green untouched,
   **including the lock-premise test that guards C3's cut**
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — scenarios a–**m**; a–l byte-untouched but for the
    enumerated rename
11. `pnpm guards` — guard 1 still at **zero** exceptions
12. `pnpm demo` — scenarios A–**N**, each ending as narrated
13. report the exact commands and results plus `git status --short`, the
    branch, that nothing was pushed, tagged, or opened as a pull request
    anywhere, and Nestfolio's exact state and commit count

Steps 2–12 are `pnpm verify`, hermetic. `test:live` and
`test:real-consumer` stay opt-in, env-gated, and are **not run** in this
increment.

### Invariants this increment exercises, and what it does not

State this plainly in every report. Newly exercised: invariant 6 against
work the product did not specify; invariant 4's human floor across four
accepted artifacts; invariant 5's binding extended to the Brief's digest.
Not demonstrated: the feedback loop and its guards (invariant 7), Run
resume, semantic scan suggestions, Context Packs or Areas, escalation,
retry, promotion or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite
read model, OTLP export, or multi-writer concurrency. The grounding Check
still verifies quotation only.

Four things this increment specifically does **not** prove. It does **not**
prove the worker cannot escape its workspace — there is no sandbox; what it
adds is the ability to _observe_ an escape (D-F). It does **not** deliver a
change: nothing is applied, pushed, or merged, and a delegated run produces
a **verified observation, not a delivered change**. It does **not** prove
the loop against more than one agent, one Brief, and one consumer. And if
D-J is not authorized, it does **not** prove the loop on any real path at
all, which must be said in those words rather than implied away.

**No unattended consumer exists:** every Signal and every Run in every
ledger was started by a human at a keyboard, and every commit in every tree
was made by a human hand. Delegation does not change that — a delegated run
still starts because a person typed a command, against a Brief a person
accepted.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report,
the next operation is the increment-18 design session, started with
`Run ~/continuity-handoffs/inc18-design.md`.
