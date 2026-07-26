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

## Current phase: Runtime increment 15 — the first corrections to the product's own code

**Replaced wholesale when a human opens the next phase.**

Increment 14 is complete on its branch and ADR-0022 is Accepted. This
increment is the first **correction** increment, resolved by the
increment-15 design session (design outcomes in
`~/continuity-handoffs/inc15-implement.md`, recorded in ADR-0023). Product
code has not changed since increment 11 — three increments of harness,
consumer and record work have left `packages/` and `apps/` alone. Two
places in the shipped code make the record say more than happened, both
reachable today, on one machine, by one user, with no adversary anywhere:
a timeout signals the direct child only, so grandchildren keep running
while the Run record says the command was terminated; and the accepted
Project Profile is written with a plain `writeFile`, so a crash between
the acceptance event and the file leaves an accepted digest that no
artifact ever matched and the next command refuses with a drift message
blaming an edit nobody made. This increment repairs exactly those two,
pins the premise of a third (the interruption rule's dependence on the
writer lock) rather than breaking it, proves the first on the real
Nestfolio path with one read-only recorded run, and admits two
specification documents into `docs/` as **Review Drafts** — adopted as
direction, authorizing no implementation. It builds nothing else.

**The invariant statement:** increment 15 exercises no invariant newly, and
says so plainly. It repairs two places where the shipped code's record of
what happened could be untrue — a timeout that leaves grandchildren running
while the record says the command was terminated, and an acceptance whose
configuration file may never have reached disk, making the next command
blame the user for an edit nobody made. Invariant 8's enforcement (reviewed
configuration takes its authority from the recorded Decision; drift is
refused) becomes durable rather than best-effort, and the state contract's
ordering — product truth before the configuration it authorizes — is
preserved and now survives a crash. Invariant 6 continues through the
per-assertion Case on the real declared suite in the one recorded run.

**This increment invokes no model on any path, makes no live call, and
spends nothing.** Every Procedure in it is command + check only, the one
recorded act is command + check only, and there is no gated exception to
ask about.

### Authorized in this phase

The design outcomes D-A through D-G, resolved in
`~/continuity-handoffs/inc15-implement.md` and recorded in ADR-0023:

- **D-A, a timeout terminates the process tree, not the process**: when a
  declared command overruns its timeout, the whole process tree it started
  is terminated — not only the direct child — and the executor's promise
  resolves rather than waiting on a grandchild that still holds the piped
  stdio open. The escalation shape is unchanged: a grace period, then a
  hard kill; `killGraceMs` and its default stay. **The bounds are
  untouched** — 120 s timeout, 1 MiB output cap, three-variable env
  allowlist: this changes _how_ a bound is enforced, never the bound
  itself. No JSON schema change, no new persisted field, no new
  dependency, no change to argv handling, the env allowlist, the output
  cap, or the `shell: false` rule. If the process tree cannot be signalled
  as a unit on the host platform, the executor falls back to today's
  behaviour and the record claims no more than happened; the limitation is
  stated in the ADR rather than given a new outcome vocabulary. Proven by
  a hermetic test in `packages/runtime/src/runtime.test.ts` that was run
  **red against the unmodified executor first and recorded red** in
  ADR-0023: a command spawning a grandchild designed to outlive its parent
  overruns its timeout, and the test asserts both that `run()` resolved
  with `timedOut: true` inside a bounded time and that the grandchild is
  gone, falsifiably, by an observable it would have produced after the
  deadline had it survived. No new consumer scenario and no new demo
  scenario: C7 changes the behaviour of an existing seam and adds no
  public surface;
- **D-B, the accepted Project Profile reaches disk durably**: writing the
  reviewed Project Profile (`packages/storage/src/profile.ts`) is atomic
  and durable — no reader ever observes a partial or absent profile at the
  target path during a rewrite, the bytes are on disk before the write
  returns, and a write that fails leaves the previously accepted bytes
  intact and still matching their accepted digest. The temporary artifact
  lives in the target's own directory and is never left behind, on success
  or failure. **The ordering is unchanged and is right**: product truth
  (`profile.accepted`) is persisted before the configuration it
  authorizes, and the two do not become a single transaction. Deliberately
  out of scope and stated on the record: evidence payloads
  (`evidence.ts` — optional/local by the state contract, never
  authoritative), the consumer answers file (`workspace.ts` — an explicit,
  consumer-invoked write), and the write-if-absent `.gitignore` (its `wx`
  flag is pinned by the chain since increment 11). The ledger already
  appends and `fsync`s and is untouched. Not taken: recording the
  Profile's canonical bytes in the acceptance event — a schema change that
  rides the filed format revision (D-D), and the half that actually closes
  the window. Proven by two tests in `packages/storage/src/storage.test.ts`
  (atomicity under a sampling reader; a failed write leaving the previous
  acceptance intact and still matching its digest), both **red against the
  unmodified store first and recorded red** in ADR-0023;
- **D-C, C3 is cut, and its premise is pinned instead**: "keep the
  transitions exactly as they are, release the lock between them" is wrong
  as stated. `recordInterruptedRuns` treats status `running` as proof that
  a process is gone, and that inference is sound only because the lock is
  held for the whole Run; releasing it between transitions lets a second
  invocation record a genuinely executing Run as interrupted — corrupting
  the record of a live Run, which is worse than the constraint it removes.
  C3 is **not adopted in any form this increment**, and is filed with
  deferral entry 4 (the delegated-run loop), not entry 2 (the supervisor).
  What lands instead is the premise, pinned: one falsifiable test
  asserting the writer lock is held across the **entire** Run — from the
  transition that records `run.started` to the transition that completes
  or fails it — so that whoever later lands C3 trips a red test instead of
  silently corrupting a live Run's record. A test, not a guard script; no
  product code change;
- **D-D, the format revision does not start here, and fact eleven stays
  absolute**: C1, C2, C4, C5, C6b and C8 are one format revision to an
  append-only file and are filed together as one later increment, with the
  deadline stated honestly — they are cheap only while both committed
  ledgers are owned and unpushed. Self-hosting fact eleven stays
  **absolute**: no epoch-awareness, because there is no second epoch for
  the clause to have an effect on and adding it strictly weakens the
  strongest fact this repository has;
- **D-E, both specification documents enter the repository at Review
  Draft** (decided by Fabio, live, 2026-07-26):
  `continuity-core-spec.md` → `docs/product/` as the **direction**
  document, whose deferral ledger (eighteen mechanisms, each behind a
  named observable trigger) becomes citable by every future increment;
  `continuity-refactor-spec.md` → `docs/reference/` as the reference
  **catalog** it was demoted to, because the ledger cites it eighteen
  times by section number. Content is carried across **unchanged** except
  for the status headers, §5's C3 paragraph corrected in place per D-C
  (recorded in ADR-0023 so the edit is a decision, not a quiet rewrite),
  and two cross-reference notes — one at the top of
  `docs/architecture/target-architecture.md` naming the core spec as the
  later read of the same target after fourteen increments, and one line in
  the core spec's header naming what it does and does not supersede. **No
  rewrite of `target-architecture.md`**; any substantive conflict between
  them is filed in ADR-0023, not resolved here. The documents are adopted
  **as direction** — they govern planning and authorize **no
  implementation whatsoever**; the only things adopted **as runtime
  behaviour** are D-A and D-B;
- **D-F, the seventh recorded run**: after D-A and D-B are green,
  `pnpm test:real-consumer` once, both standard variables set explicitly
  at the keyboard, **the capture variable deliberately unset**. C7 changes
  how every consumer command is spawned, and Nestfolio's declared command
  is a real package script that spawns its own children — the kill half is
  proven hermetically in D-A, the spawn half is proven here. Its suffix
  evaporates, deliberately: nothing needs committing, and a non-committing
  run is the standing proof the default did not move. The outcome is
  recorded verbatim in ADR-0023 the moment it happens, whatever it is.
  **Nestfolio ends this increment at exactly four unpushed commits, tree
  clean, not one byte changed**;
- **D-G, self-hosting**: eleven facts, unchanged, derived from the phase
  heading and the ADR at increment + 8 → increment 15 / ADR-0023, no
  constant change anywhere in `tools/self-host/`. A twelfth fact is
  **deliberately declined**, and the reason is recorded: this increment's
  changes are behavioural corrections to product code, proven by
  falsifiable tests at the seams they fix, and none of them is a decidable
  property of this repository's committed records. This repository's own
  increment-15 Case: committed proposal
  `.continuity/cases/increment-15.case.json` (eleven conditions, the same
  eleven facts, reading ADR-0023 and the phase heading),
  `case open --from`, accepted with the human-floor Decision, run green on
  the already-accepted `project.increment-is-complete@1.0.0` — the
  Procedure's bytes and digest untouched. Records committed;
- **ADR-0023** and `~/continuity-handoffs/inc16-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, or pull request** — in this repository **and in
  Nestfolio** — ever, without Fabio's explicit request;
- **no Nestfolio modification of any kind**: one read-only recorded run,
  capture unset; not one byte of its tree changes; it ends at exactly four
  unpushed commits. `~/WebstormProjects/continuity-lab` remains read-only
  evidence, untouched;
- **no format revision and no schema change**: C1, C2, C4, C5, C6b and C8
  are filed as one later increment. No new persisted field, no ledger
  format change, no change to any JSON schema, no change to the bytes of
  any official definition JSON or the model catalog, and no change to the
  bytes of any file whose digest a committed ledger cites — this
  repository's two committed Procedures, and Nestfolio's committed
  Procedure and profile. No change to either repository's
  `.continuity/profile.json` (both rescans propose no change);
- **no epoch-awareness in self-hosting fact eleven**, and no change to any
  existing fact;
- **no C3 in any form**: no lock release between transitions, no liveness
  marker on a Run, no lease, fence, epoch, queue, heartbeat, or
  cancellation state machine. Whatever C3 becomes, it does not become the
  supervisor, and it does not become it through this increment's back
  door;
- **no Flow 1 work of any kind**, whatever the newly-entered documents
  describe: no delegation executor, no standalone-clone worker, no `poll`
  command or connector, **no external write by any product surface** (no
  push, no branch, no pull request performed by Continuity), no credential
  handling, no Brief artifact. The documents enter as **direction**;
  entering them authorizes no implementation, and adopting C7 is not
  adopting a destination;
- **no editing of either entering document beyond D-E's two named
  corrections** (§5's C3 paragraph, the status headers and the two
  cross-reference notes) and prettier formatting. They enter as written;
  everything else in them stands, proposed. **No rewrite of
  `docs/architecture/target-architecture.md`** — one status note, nothing
  more — and no change to `docs/product/vision.md` or
  `docs/product/concept-model.md`;
- **nothing from the deferral ledger is built, and nothing is removed from
  it**: a deferred mechanism returns only when its named trigger fires,
  and no trigger has fired;
- **no new consumer scenario, no new demo scenario, no new Check** (the
  count stays three), no spec-reporter Check, no 1.1.0 of the test Check,
  no report-format auto-detection (ADR-0019 D-A is a resolution, not a
  deferral);
- **no widening of the executor's command bounds** (120 s timeout, 1 MiB
  output cap, three-variable env allowlist), no new allowlist in guard 1,
  ever (ADR-0019 D-E), no reopening of the exit-code contract (ADR-0020
  D-C: 0/1/2, decided), no reopening of the declared boundary (ADR-0019
  D-A: TAP only), the capture surface's shape (ADR-0022 D-A), the
  three-seam across-commits resolution, or evidence non-retention;
- **no runner-commits surface, ever, in any form**; no runner audit of the
  consumer's git history; no cryptographic chaining, signing, or new
  integrity field on the ledger;
- **no model invoked on any path, no live call, no spend**;
- no rung 2, no rung 3, no checkpoint manifest, no commit-subject Check,
  no escalation or failover (ADR-0013 D3), no unattended entry point
  before the ADR-0014 D10 seven-item list, no mutation of any working tree
  by Continuity, no mutating Procedure, no mutation-approval gate, no
  monetary figure on any product surface, no
  MCP/HTTP/SSE/Studio-on-runtime, Context Packs, Recipes, Areas, Run
  resume, feedback Signal emission, promotion or learning, SQLite read
  model, OTLP export, or multi-writer concurrency;
- **the four 2026-07-25 process-findings gaps stay cut** (each reason is
  in ADR-0017 D8);
- **the wording guard is binding everywhere** (ADR-0022 D-E): a committed
  ledger records what was verified _then_, at those digests — no surface
  may read as "this tree is verified".

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check` — from checkpoint 1b this covers the two entered
   documents; `.prettierignore` does not exclude `docs/`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test` — plus the process-tree test from checkpoint 2, the two
   Profile-durability tests from checkpoint 3, and the lock-premise test
   from checkpoint 4; the refusal suite (seven modes) and the exit-mapping
   tests unchanged
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — scenarios a–l, **byte-untouched and green**
11. `pnpm guards` — guard 1 still at zero exceptions
12. `pnpm demo` — scenarios A–M, **byte-untouched**, each ending as
    narrated
13. report the exact commands and results plus `git status --short`, the
    branch, that nothing was pushed, tagged, or opened as a pull request
    anywhere, and (from checkpoint 5 on) that Nestfolio's HEAD is still
    `5f986a69` with a clean tree and not one byte changed

Steps 2–12 are `pnpm verify`, hermetic. `test:live` stays opt-in,
env-gated, untouched, and not run. `test:real-consumer` stays outside every
chain script; this increment runs it **exactly once, deliberately** —
checkpoint 5 — one recorded act, never a chain step.

That scenarios a–l and demos A–M stay byte-untouched and green is not an
absence of work: it is this increment's regression proof that two internal
corrections changed no public behaviour.

### Invariants this increment does not exercise

State this plainly in every report. Increment 15 invokes no model anywhere
and spends nothing. **It exercises no invariant newly**; it repairs two
places where the shipped code could record what did not happen. It does not
demonstrate: the mutation-approval gate, the feedback loop and its guards
(invariant 7), Run resume, semantic scan suggestions, Context Packs or
Areas, escalation or retry, promotion or learning,
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation
only. **No unattended consumer exists:** every Signal and every Run in
every ledger was started by a human at a keyboard, and every commit in
every tree was made by a human hand. The consumer's tree carries
declaration, acceptance, and its first run's committed history, never
pushed; this increment adds nothing to it, and the seventh run's evaporated
suffix is one more standing proof that the default did not move.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report,
the next operation is the increment-16 design session, started with
`Run ~/continuity-handoffs/inc16-design.md`.
