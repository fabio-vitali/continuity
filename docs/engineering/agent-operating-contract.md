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

## Current phase: Runtime increment 22 — continuous operation, and where C3 lands

**Replaced wholesale when a human opens the next phase.**

Increment 21 is complete on its branch and ADR-0029 is Accepted. Increment 22 is
**§6 step 4 — continuous operation — in the minimal form the core spec
describes**, and it is where **course correction C3 lands**. The design outcomes
are in `~/continuity-handoffs/inc22-implement.md` and are recorded in ADR-0030.

**The honest sentence for the whole increment**, said up front and repeated in
the closing report:

> **This increment makes the product safe to run unattended. It does not
> automate anything.** No scheduler, no daemon, no policy, no chooser. What
> ships is C3 — long work no longer holds the writer lock — the one bound that
> automation makes necessary, and the proof that both hold.

**The invariant statement:** this increment exercises **invariant 1** in a way it
never has been — for the first time two processes append to the same ledger
during one Run, so append-only atomicity is exercised under genuine interleaving
rather than in principle. **Invariant 4** is tightened where automation weakened
it: a mutating Run's human confirmation now authorizes **at most one** published
candidate. **Invariant 2** is exercised in the answer to "on a timer": a schedule
confers no authority, and the only thing safe to automate is the observation
half. **Invariant 5** — one durable attempt — keeps its record unchanged, but its
durability now rests on the run lock rather than on the writer lock's span.
Invariants 3, 6, 7 and 8 are untouched.

**Nothing is automated here.** The timer is `cron` or `launchd`, the line is one
the operator writes, and Continuity does not install it, read it, or know it
exists. This increment performs **no real act at all**.

### Authorized in this phase

The design outcomes D-A through D-R, resolved in
`~/continuity-handoffs/inc22-implement.md` and recorded in ADR-0030:

- **D-A, what is taken and what is cut**: taken are C3 in its correct form — the
  writer lock held per transition, and a Run's liveness carried by a lock of its
  own (D-B); the interruption rule's new premise, explicit where it used to be
  implicit (D-C); one Run at a time, preserved and moved off the writer lock
  (D-D); the freshness rule for what a Run reads between transitions, and one
  trace across it (D-E); the premise test, replaced and inverted, proven
  falsifiable (D-F); the honest answer to "on a timer" — no new product surface
  (D-G); the one bound automation makes necessary — a grant authorizes at most
  one published candidate (D-H); consumer scenario **p** and demo scenario **R**
  (D-L, D-M); and the documents (D-R). Cut, each with its reason recorded: a
  resident process or daemon (D-I); detached execution and `--detach`;
  `run cancel`, cancellation states and a cancellation channel; **leases,
  fences, queues and heartbeats** — entry 2's machinery half, which keeps its own
  observed trigger; any scheduler surface, installed crontab or launchd plist;
  any chooser; a fifteenth guard (D-N); Run resume; multi-writer concurrency; a
  second seam, any ledger conversion, any schema or envelope move, any new noun,
  event, reason code, run state, Check, executor or CLI verb; `unknown`,
  `inconclusive` and `needs_reconciliation`; the arc proof's publish branch and
  the opt-in runner's publish grant (D-O); a real act of any kind; and any act in
  Nestfolio. Nothing is removed from the deferral ledger and nothing is added to
  it;
- **D-B, C3 as it actually is**: `startRunCommand` no longer runs inside one
  `withWriteSession`. Each transition — `run.started`, each
  `run.step.completed` with its `check.evaluated`, `run.completed`, `run.failed`
  — happens in its own short write session, and **no step executes while the
  writer lock is held**: no child process, no network request, no model call. The
  Run holds a **lock of its own** for its whole duration, and it is the **same
  mechanism** as the writer lock — a PID file carrying pid, host and `startedAt`,
  probed with `kill(pid, 0)`, with the same host rule and the same stale-reclaim
  behaviour. `FileLock` is parameterized by path rather than reimplemented, and
  the run lock is exposed as a second `LockPort` (`ports.runLock`) composed in
  the composition root. **The file lives in `.continuity/lock/`, a directory**,
  because increment 11's `.gitignore` template must stay byte-unchanged and its
  existing `lock` pattern matches a file or a directory of that name. A legacy
  `.continuity/lock` **file** left by a crashed pre-C3 process is handled by the
  existing stale-lock rule rather than failing with a filesystem error;
- **D-C, the interruption rule's new premise**: a Run is recorded as interrupted
  when its execution is `pending` **and no live run lock exists**. A live Run is
  never recorded as interrupted, by any process, including itself; a crashed Run
  is recorded as interrupted by the next command that opens a write session, and
  the stale run lock is reclaimed with a warning; and the deliberate false
  negative is stated rather than discovered — while a Run executes, a
  _previously_ crashed Run is not swept, because the predicate asks "is any Run
  live". That is a **late sweep, never a corruption**, and `run start` records
  any Run abandoned by an earlier process **before** it acquires its own run
  lock, so a crash followed by a restart heals immediately. **No third state**:
  `unknown` and `inconclusive` are not re-admitted and are not needed;
- **D-D, one Run at a time survives, and it is not the writer lock that says
  so**: `run start` refuses while another Run's run lock is live, reusing
  `LockHeldError` and **exit 3** — same category, same contract, no new code and
  no new exit code. The message names a **Run**, not a command. Short commands
  are no longer excluded by it, and the message must not suggest they are;
- **D-E, what a Run may cache and what it must read fresh**: every transition is
  computed inside the write session that appends it, from the state that session
  replayed. Facts about this Run may be read from the projection the Run
  maintains; facts about anything else must be read fresh in the session that
  acts on them — concretely, **the publish grant is checked at preflight and
  checked again in the session that records the publish step**, because a human
  may record a superseding acceptance while the Run executes. **One trace, one
  correlation, across the whole Run**: the Run's span is started once, outside
  the per-transition sessions, and every event it appends carries the same trace
  id. **The preflight moves out of the write session** entirely, so ADR-0029's
  recorded cost — "one `ls-remote` happens inside the writer lock" — is
  **repaired**, not merely moved. One audit item is required and its answer
  stated: whether `run start` was the only command holding the writer lock across
  a child process or a network request;
- **D-F, the premise test, replaced and inverted**: increment 15's lock-premise
  test is **replaced in place**, in the same file, keeping its describe block's
  purpose and its witness machinery. It pins the new premise as sharply as it
  pinned the old — the writer lock is never held while a step executes; it is
  acquired and released once per transition, strictly more often than at
  `run.started`; the run lock is held across the whole Run, acquired exactly
  once and released last; one trace across the Run; and the interruption rule
  under the new premise, driven directly. **The new pin is proven falsifiable**,
  exactly as increment 15 proved the old one, with the failure recorded verbatim
  and the patch reverted immediately;
- **D-G, what "on a timer" is: nothing new in the product**. No
  `continuity schedule`, no `--once`, no `--interval`, no installed crontab or
  launchd plist, and no file the product writes outside `.continuity/`. What
  ships instead is C3, D-H's bound, a README section "Run it on a timer" carrying
  an example crontab line and an example launchd plist **inline as text** plus
  the sentence that Continuity installs neither, and the exit codes an unattended
  caller reads — **0** verified, **1** did not verify, **2** refused before
  acting, **3** another Continuity command or Run holds the project. **The exit
  contract is not reopened**; it is written down for a reader who is a script;
- **D-H, the human floor when nobody is typing**: a grant authorizes **at most
  one published candidate**, and the product says so. It is **derived, not
  stored** — a grant is spent when the ledger records a publish step whose
  `intent.decision_id` is this Decision and whose `observed.remote_ref_sha` is
  non-null. Observed, not attempted. **No new field, no new event, no new record,
  no noun.** It is refused at the preflight, by name, recording nothing, exit
  **2**, naming the Run that spent it. Two surfaces that print something which
  becomes false are corrected — the acceptance readout and the Case inspection —
  and so is the doc comment in `packages/core/src/publication.ts`. **ADR-0029's
  consequence is corrected in ADR-0030**, in the open, as a cost that was
  over-stated and a hole that was under-stated. What is deliberately _not_
  bounded: a timer may start the same Run again and again while its Case stays
  open, paying a worker each time. That is the operator's own binary on their own
  schedule with their own money, and §9 says so plainly;
- **D-I, no resident process**, and **D-J, ambient authority answered rather than
  dodged**: where a standing permission lives matters, but not enough on its own;
  what makes it not a dodge is that **the bound is inside the product**. A timer
  confers no Continuity authority, and the one irreversible thing — publication —
  is now spent by one use;
- **D-K, the noun budget: none added.** §3 stays at eight nouns plus the Brief.
  The run lock is a **mechanism**, in the same class as the writer lock, the
  ledger and the projection, named in §4.2 rather than §3. Grant consumption is a
  **derived fact** over events the ledger already carries. The timer is not in
  the product at all;
- **D-L, the proof in the chain**: **the observable that replaces the wall clock
  is concurrency, not time.** Consumer scenario **p**, at the packed CLI, in its
  own temporary project, with a **rendezvous** rather than sleeps or timing
  assumptions: a poll succeeds while a Run executes where increment 21 exited 3;
  the executing Run is not recorded as interrupted; a second `run start` refuses
  by name at exit 3; the Run finishes normally with the concurrent Signal's
  transition interleaved between its own; a killed Run is recorded as interrupted
  by the next command with the stale run lock reclaimed; and the bound — a
  further Run on the completed Case refuses. The harness gains one "start and do
  not wait" helper beside its `spawnSync` calls, and every existing call site is
  unchanged. Scenarios **a–o** stay byte-untouched, with one permitted exception:
  any assertion in scenario **o** narrating the grant as _not_ consumed by use
  has become false and is corrected. **The grant's one publication is proven
  adversarially, driven directly**, rather than through a scenario;
- **D-M, the demo**: demo scenario **R**, bringing the count to **eighteen**
  endings, with A–Q **byte-untouched**. It narrates the machine's two hands, what
  still refuses, the crash, the bound, and the timer line itself printed as text
  with the sentence that Continuity did not install it, does not read it, and
  does not know it exists;
- **D-N, the guard surface: fourteen, unchanged, with the reason.** No fifteenth
  guard: the property C3 asserts is a **runtime** fact about when a lock is held,
  and the witness test observes it at the actual moment of execution. Guard 1
  stays at **zero exceptions**; guard 14 stays and nothing goes near it;
- **D-O, the unrepaired limit stays filed**: the opt-in real-consumer runner does
  not know about the publish grant and the arc proof has no publish branch.
  Because C3 changes the runner's core path, **`pnpm test:runner-arc` must be
  re-run and stay green at five branches** — that green run is this increment's
  coverage of the runner, and it is enough. The item is carried into
  `inc23-design.md` as a named candidate;
- **D-P, no real act, and Nestfolio untouched**, for the second increment
  running. `test:live`, `test:real-consumer` and `poll:real-tracker` are **not
  run**. Nestfolio stands at **nine unpushed commits with a clean tree**, HEAD
  `f952ac39`;
- **D-Q, self-hosting**: **eleven** facts, no twelfth, with the reason said — C3
  changes when a lock is held, not what any record contains. This repository's
  increment-22 Case: committed proposal
  `.continuity/cases/increment-22.case.json` with **eleven** conditions, opened
  with `case open --from`, accepted with the human-floor Decision **and without
  any grant**, and run on the already-accepted
  `project.increment-is-complete@1.0.0` with its bytes and digest untouched. The
  ADR number derives as increment + 8 → **30**. **Fact eleven is untouched.** **No
  version moves anywhere**: envelope stays **0.7.0**, procedure-definition
  **0.4.0**, run-explanation **0.3.0**, the semantic convention **0.3.0**, each
  asserted in a test;
- **D-R, the documents this increment corrects**: core spec §4.2, §4.3, §4.6,
  §5's C3 entry, §6 step 4, §7 entry 2, §8 and §9; the catalog's §16.2 re-read
  and what it says recorded; the architecture document and the rest of
  `docs/product/`; the README's new "Run it on a timer" section and its publish
  section's correction; and the CLI help text;
- **ADR-0030**, marking **ADR-0029 Accepted**, and
  `~/continuity-handoffs/inc23-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, pull request, issue, or comment against any real service** —
  here, in Nestfolio, or anywhere — without Fabio's explicit request;
- **no act of any kind in Nestfolio**: no commit, no file written, no
  acceptance, no ledger capture;
- **no merge, close, delete, comment, review, label, assignee, status, or
  check-run write**, ever, by any surface. Guard 14 stands;
- **no daemon, resident process, scheduler surface, installed timer unit, or
  chooser** of any kind; **no policy-based auto-run**;
- **no leases, fences, queues, heartbeats, cancellation states, or
  `run cancel`** — entry 2's machinery half keeps its own observed trigger;
- **no detached execution, no `--detach`, no persisted pid on any record**;
- **no Run resume, no multi-writer concurrency**, and no widening of "one Run at
  a time";
- **no Effect Broker apparatus**, no outbox, no reconciliation, no capability
  grants, no effect lifecycle, no retry of an effect, no rollback, no cleanup of
  anything published;
- **no `needs_reconciliation`, `unknown`, or `inconclusive`** — §8's deletion
  list is not re-admitted;
- **no new noun, no new event, no new record, no new Decision kind, no new
  Check, no new run state, no new reason code, no new executor, no new CLI verb,
  no new exit code**, and **no schema, envelope, or contract version move**;
- **no second seam, no ledger conversion, no v1 read path**, no rewriting of
  accepted history in any form;
- **no reopening of the exit contract (0/1/2/3)** or the declared boundary (TAP
  only); no widening or removal of the frozen `agent` alias;
- **no change to `continuity poll`**, its adapter, its fingerprint, its
  correlation, or its credential resolution — beyond it now succeeding while a
  Run executes;
- **no enforced sandbox** (entry 5), and no change to the boundary observation;
- **no webhook, inbox, delivery receipt, or cursor machinery** (entry 8);
- **no non-CLI surface** — no HTTP, SSE, MCP, or runtime-backed Studio, and
  therefore no firing of entry 11 by consequence;
- **no worker catalog, worker profile, model selection, or per-run agent
  choice.** Continuity never names a coding agent, vendor, or model;
- **no new allowlist entry in guard 1, ever** — it stays at **zero exceptions**,
  and **no fifteenth guard**;
- **no change to the `.gitignore` Continuity writes**, in the template or in any
  committed tree;
- **no model invoked by Continuity and nothing spent by Continuity**;
- **nothing else from the deferral ledger**, and nothing removed from it;
- **the wording guard is binding everywhere**: no surface may read as "merged",
  "reviewed", "approved", "shipped", "ready", "safe", "automatic", "autonomous",
  or "Continuity verified this change" beyond exactly what the Checks said. In
  particular, **nothing in this increment may describe the product as running
  itself**.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test` — increments 16–21's tests stay green **untouched**, except
   increment 15's lock-premise test, which is **replaced** by D-F's and whose
   replacement was shown failing
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — scenarios a–**p**; a–o byte-untouched except any
    sentence in **o** that became false
11. `pnpm test:runner-arc` — **five** branches, green
12. `pnpm guards` — **fourteen** guards, guard 1 at **zero** exceptions
13. `pnpm demo` — scenarios A–**R**, A–Q **byte-untouched**, each ending as
    narrated
14. report the exact commands and results, plus `git status --short`, the branch,
    that nothing was pushed, tagged, or opened as a pull request or an issue
    anywhere, and Nestfolio's exact state and commit count

Steps 2–13 are `pnpm verify`. It stays hermetic in the sense that matters:
**zero external network requests**, loopback only. `test:live`,
`test:real-consumer` and `poll:real-tracker` are **not run**.

### Invariants this increment exercises, and what it does not

State this plainly in every report.

**Exercised:** **invariant 1** in a way it never has been — two processes
appending to the same ledger during one Run. **Invariant 4**, tightened where
automation weakened it. **Invariant 2**, in the answer to "on a timer".
**Invariant 5**, whose durability now rests on the run lock rather than on the
writer lock's span, with its record unchanged.

**Not demonstrated:** Run resume (still not built), the feedback loop and its
guards (invariant 7), semantic scan suggestions, Context Packs or Areas,
escalation, retry, promotion or learning, HTTP/SSE/MCP/Studio-on-runtime, the
SQLite read model, OTLP export, or multi-writer concurrency — which this
increment deliberately still refuses. The grounding Check still verifies
quotation only.

**What this increment specifically does not prove.** No timer has ever run: the
proof is concurrency, not wall-clock scheduling, and no cron or launchd entry was
installed anywhere. It has never published to a real provider. It does not prove
the pid probe under pid reuse, which is a stated trade rather than a solved
problem. And a Run whose process is killed while it holds the run lock is still
recorded as interrupted by a **bystander** command, not by anything watching it.

**No unattended consumer exists.** Every Signal and every Run in every ledger was
started by a human at a keyboard, every commit in every tree was made by a human
hand, and nothing has been pushed anywhere.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-23 design session, started with
`Run ~/continuity-handoffs/inc23-design.md`.
