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
deferral triggers (§7 entries 2, 4, 6, 7, 11 and 12) are **fired**, with the
destination and build order recorded there. **Publishing is authorized in
advance within stated bounds** (revised 2026-07-28): on repositories Fabio owns,
a session may push a branch under the `continuity/` namespace, open a pull
request, and create an issue carrying an ask that is genuinely his. Pushing
`main`, tagging, any provider write beyond those two, anything on a repository
he does not own, and **publishing this repository** each still require his
explicit request every time. The product's own human floor is untouched by any of
it. (Adopted 2026-07-28 by product decision; publishing clause revised the same
day.)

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

## Current phase: Runtime increment 26 — durable Run resumption

**Replaced wholesale when a human opens the next phase.**

Increment 25 is complete on its branch and ADR-0033 is Accepted. This increment
is **§6's seventh build-order step**, recorded in
`docs/engineering/development-loop.md` § "Standing decisions" § 4: invariant 5
says a Run is "one durable, **resumable** attempt", and the mechanism was
missing. Fabio settled it on 2026-07-29 — the invariant stands, and the gap is
closed by implementing. The design outcomes are in
`~/continuity-handoffs/inc26-implement.md` and are recorded in ADR-0034.

**One trap, named up front, because two numbering systems collide here.** The
durable **invariant 5** above is _"A Run is one durable, resumable attempt bound
to exact Procedure and policy versions"_ — that is the one this increment is
about. The core spec §1's **rule 5** is a different sentence — _"Failure is
recorded, never erased"_ — and several code comments cite "invariant 5" meaning
the second. Never conflate them in a report.

**The honest sentence for the whole increment**, said up front and repeated in
the closing report:

> **Increment 25 gave the record a second writer; this one gives an interrupted
> Run a way to be continued — and the whole design is about what a continuation
> may not carry.** A resumed attempt is a **new Run that names the one it
> continues**, bound to the same Case, the same Procedure version and the same
> Check digests, and authorized by the Case's **latest** Decision read fresh. It
> replays exactly those steps whose entire contribution to what follows is
> already on the record — which today means a recorded inference answer, and
> nothing else. **Every command is re-run and every Check is re-evaluated**,
> because an observation cannot cross a process boundary without becoming a
> claim about a moment that has passed. And a Run whose Procedure delegates or
> publishes is **not resumable at all**, and says so by name.

**The invariant statement: invariant 5 is exercised for the first time, and in
part.** The **resumable** half arrives for Procedures whose every step is
`command`, `check` or `inference`; the **bound** half is enforced harder than
before, across a continuation, against the digests the prior Run pinned. It is
**not implemented for delegated or publishing Procedures**, which refuse by name
— and that is said in the same breath as the headline, every time. **Invariant 6
is exercised in a new form**: a resumed Run completes a Case only through Checks
it ran itself, and no verification is ever carried. **Invariant 4 is exercised in
a narrow new form**: a resumed Run cites the Case's **latest** Decision, which
may not be the one it continues. **Invariants 1, 2, 3, 7 and 8 are untouched** —
invariant 2 is upheld and not newly exercised, because the plan derivation is a
pure read that appends nothing.

**This increment performs no external act of any kind.**

### Authorized in this phase

The design outcomes D-A through D-S, resolved in
`~/continuity-handoffs/inc26-implement.md` and recorded in ADR-0034:

- **D-A, what is taken and what is cut.** Taken are the definition (D-B), the
  identity of a resumed Run (D-C), what is redone and what is never redone
  (D-D), what a resumed attempt is bound to (D-E), what authorizes it (D-F), how
  the product knows a Run is resumable rather than merely dead (D-G), the record
  afterwards (D-H), the third re-examination of the deleted status vocabulary
  (D-I), the smallest honest first increment and its **eight** refusals (D-J),
  the correction this increment owes (D-K), the surface (D-L), a **seventeenth**
  guard (D-M), a **fifteenth** wording rule (D-N), the budgets and the schema
  move (D-O), the proof set (D-P), self-hosting (D-Q), the sentences that stop
  being true (D-R), and the absence of any external act (D-S). **Cut, each with
  the kind of cut it is:** resuming a **delegated** Run (**build-order step 8**,
  entered in the development loop § 3); resuming a **publishing** Run and the
  candidate-ref inheritance that would make it safe (rides step 8 — a publish
  step structurally requires a delegation step before it; **state the rule, build
  none of it**); carrying a `command` step's report out of
  `.continuity/evidence/` (**refusal, no trigger**); carrying a **Check result**
  forward (**refusal, no trigger** — it is invariant 6 negated); continuing under
  the same `run_id` (**entry 2's machinery half**, trigger unchanged); a resume
  control on Studio (**deferral, keeping ADR-0033's own trigger unchanged**);
  automatic resumption of anything by anything (**refusal, no trigger**); a
  `continuity run resume` verb (**refused as a shape** — `--resume` is a flag);
  a resumed attempt that carries nothing (**refused**, D-J refusal 8); an
  attempt-chain noun, a `RunChain` record or a `run list --chain` query
  (**refused**); `unknown` / `inconclusive` / `needs_reconciliation`
  (**re-examined a third time and deleted again**); `run cancel`, pause,
  cancellation states, a daemon, a timer, a queue (**untouched**, entry 2);
  reaping a killed Run's orphaned command process group (**deferral, entry 2**,
  named honestly rather than left out); and cleaning `prior_run_id`'s
  never-emitted neighbours `retry` and `escalated` (**observed, not touched**).
  **Nothing is removed from the deferral ledger, and no trigger's wording is
  rewritten**;
- **D-B, the definition, and it is one rule**: _a step is resumable exactly when
  everything a later step needs from it is on the record._ It sorts all five
  executors without a special case, and the code says so as an **allowlist** —
  `command`, `check`, `inference`, `agent` — because a list of resumable
  executors would admit a future executor by omission;
- **D-C, a resumed Run is a new Run that names the one it continues.** Its own
  `run_id`, `attempt`, `started_at`, `started_by`, `source_revision`, `trace_id`,
  `correlation_id` and `decision_id`, plus one new field, `resumes_run_id`.
  `run.interrupted` **stays terminal**, and every existing record stays exactly
  as true as it was. **One hop, never a walk**;
- **D-D, what is redone**: `command` **re-run, always**; `check` **re-evaluated,
  always**; `inference` **replayed from the record, always** — carrying the prior
  Run's recorded `execution` verbatim, with a system-authored `action` saying no
  model was invoked; `delegation` and `publish` **refused**. A replayed answer is
  checked against the **redone** command's report, so **resume can end worse than
  a fresh attempt and never better than the Checks say**;
- **D-E, what a resumed attempt is bound to**: the Run it continues, and nothing
  that merely loads now. The Procedure digest and every resolved Check digest are
  compared against what the prior Run pinned, and any difference **refuses by
  name before anything runs**. The **source revision is recorded, never
  compared**, and wording rule 3 stands;
- **D-F, what authorizes it**: the Case's **latest** Decision, read fresh —
  deliberately not the one the interrupted Run cited. The publish grant is
  inherited **not at all**, and in this increment the question is answered
  **structurally**. The interrupted-after-push-before-record window is **recorded,
  not built**: entry 6's broker apparatus already carries its trigger, and **its
  wording is not rewritten**;
- **D-G, how the product knows a Run is resumable rather than merely dead**: C1,
  and the transition as the persisted unit. There is **no half-recorded step,
  ever**. The liveness rule is unchanged. The orphaned command process group is
  **named, not built**, and it is a hazard resume neither creates nor fixes;
- **D-H, the record afterwards**: **two optional fields, and no new event, record
  or noun** — `resumes_run_id` on the Run, `replayed_from: { run_id, step_index }`
  on `run.step.completed`. **§3 stays at eight nouns plus the Brief**;
- **D-I**, `unknown` / `inconclusive` / `needs_reconciliation` re-examined a third
  time and **deleted again**; §8's deletion list gains one sentence recording it;
- **D-J, the smallest honest first increment**: the executor allowlist, the pure
  plan derivation in **its own module**, and **eight refusals**, each naming what
  happened and the act to take instead, recording nothing, exiting **2**.
  Everything that cannot change is judged from the **lockless read**; everything
  that can is judged **inside the session that appends `run.started`**;
- **D-K, the correction this increment owes**: `alreadyRunResult` reported an
  **interrupted** Run as succeeded, and the CLI exited 0. **Fixed, red first.**
  The exit contract is **not reopened**;
- **D-L, the surface**: `continuity run start --resume <run-id>`, mutually
  exclusive with `--case` and `--procedure`, refusing `--diff-out` by name; help,
  a readout naming replayed and re-run counts, `--format json` carrying both new
  fields, and `inspect run` showing the chain. **`list runs` is left alone.**
  **Studio gains no control**, and the rule keeping it off the page is
  **ADR-0033's own cut**, not the absence of semantics;
- **D-M, guard 17**: the resume plan is derived from the record alone — no
  evidence payload, no filesystem, no path, no workspace, no commands, no
  provider, no model. **Guards go to seventeen**, guard 1 stays at **zero
  exceptions**, guards 9, 14, 15 and 16 are untouched;
- **D-N, wording rule 15**: a resumed attempt says what it carried and what it
  re-ran, and "resume" is never shown where it is not possible. **Fourteen become
  fifteen**; no rule is deleted, and a rule needing a clause to stay true is
  amended in place;
- **D-O, the budgets and the schema move**: envelope **0.7.0 → 0.8.0** and run
  explanation **0.3.0 → 0.4.0**, both **purely additive**, so **no shape freezes,
  no ledger is converted, and both committed ledgers stay byte-identical**.
  Procedure definition stays **0.4.0**; the semantic convention stays **0.3.0**.
  Run explanation 0.4.0 replaces the never-emitted `prior_run_id` with
  `resumes_run_id`. **No new noun, event, record, Decision kind, Check, run state,
  reason code, executor, exit code, CLI verb, application command or application
  query**;
- **D-P, the proof set**: consumer scenario **s** at the packed CLI against a
  **real SIGKILL**, with each of the eight refusals asserted by name; demo
  scenario **U** and a **twenty-first** ending; unit tests in `packages/core`;
  contract tests in the existing additive-widening style; `pnpm guards` at
  **seventeen**; both E2E suites; `pnpm test:tap` at **eleven** facts; and
  `pnpm test:runner-arc` untouched at **six** branches and **58** assertions.
  Scenarios a–r and demo scenarios A–T stay **byte-untouched**;
- **D-Q, self-hosting**: **eleven** facts, no twelfth, because a twelfth would be
  vacuously true. This repository's increment-26 Case, opened with `case open
--from` and accepted at the terminal; its **first Run deliberately
  interrupted** — this repository's first `run.interrupted` in 25 Runs, and its
  first Run at **attempt 2**; the resume refusal **captured verbatim**, because
  this repository's own Procedure has nothing a resumption can carry; and a fresh
  attempt verifying the Case. **No new Procedure version is invented to
  manufacture a success**;
- **D-R, the sentences that stop being true**, each **replaced with what is true
  instead** and never deleted;
- **ADR-0034**, marking **ADR-0033 Accepted**, and
  `~/continuity-handoffs/inc27-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no external act of any kind**: no push, tag, pull request, issue, comment,
  review, label or provider write, here, in Nestfolio, or anywhere. The standing
  publishing rule permits some of these on repositories Fabio owns; **this
  increment needs none**, and this repository may not be published in any case;
- **no act of any kind in Nestfolio.** Read-only for the whole increment;
- **no weakening of invariant 5**, no softening of it, and no proposal to soften
  it. That question is settled;
- **no resume control on any surface**, and **no Run started or resumed from a
  browser**;
- **no continuation under an existing `run_id`**, no reopening of
  `run.interrupted`, **no execution epochs, leases, fences, queues, heartbeats,
  supervisor, cancellation states or `run cancel`**;
- **no resumption of a delegated or publishing Run**, and no reconstruction of a
  delegated workspace;
- **no reading of an evidence payload on any resume path**, ever;
- **no carrying of a Check result, a command report, or any verification across a
  continuation**;
- **no `needs_reconciliation`, `unknown` or `inconclusive`**;
- **no new noun, event, record, Decision kind, Check, run state, reason code,
  executor or exit code**, and **no new CLI verb**;
- **no second seam, no ledger conversion, no rewriting of accepted history** —
  the envelope move is purely additive and nothing may freeze;
- **no reopening of the exit contract (0/1/2/3)** or the declared boundary (TAP
  only); no widening or removal of the frozen `agent` alias;
- **no new allowlist entry in guard 1, ever**; guard 9's counts are unchanged;
  guards 14, 15 and 16 are not weakened;
- **no merge, close, or delete, ever, by any surface.** Guard 14 stands;
- **no daemon, no detached process, no timer, no scheduler surface, no chooser**,
  and no policy-based auto-run. No timer is installed on any machine;
- **no SQLite read model**, no Attention destination, no seventeen-kind taxonomy;
- **no credential in any file, record, log, prompt, commit or chat message**;
- **nothing else from the deferral ledger**, and **nothing removed from it**;
  **no trigger's wording rewritten**;
- **the wording guard is binding everywhere**: the fifteen rules in
  `packages/contracts/src/runtime/studio-wording.ts` apply to every pixel and
  every line this increment adds;
- **no report presenting an invariant as exercised** because the code looks close
  to it — invariant 5 is exercised **in part**, and the part it is not exercised
  in is named every time.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test`
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build`
9. `pnpm test:e2e` — both suites; the file-mode config still has **no `webServer`**
10. `pnpm test:consumer` — scenarios a–**s**; **a–r byte-untouched**
11. `pnpm test:runner-arc` — **six** branches, **58** assertions, untouched
12. `pnpm guards` — **seventeen** guards, guard 1 at **zero** exceptions
13. `pnpm demo` — scenarios A–**U**, **twenty-one** endings
14. report the exact commands and results, plus `git status --short`, the branch,
    what was and was not pushed (**nothing**), and **Nestfolio's exact state and
    commit count, unchanged**

Steps 2–13 are `pnpm verify`. It stays hermetic in the sense that matters: **zero
external network requests, loopback only.** `test:live`, `test:real-consumer` and
`poll:real-tracker` are **not run** — this increment reaches no external service
at any point.

### Invariants this increment exercises, and what it does not

State this plainly in every report, and never report an invariant as demonstrated
because the code looks close to it.

**Exercised: invariant 5, for the first time and in part.** The **resumable**
half arrives for Procedures whose steps are `command`, `check` and `inference`;
the **bound** half is enforced across a continuation, against the digests the
prior Run pinned. It is **not implemented for delegated or publishing
Procedures**, which refuse by name — say that in the same breath as the headline,
every time.

**Exercised: invariant 6, in a new form.** A resumed Run completes a Case only
through Checks it ran itself. No verification is ever carried.

**Exercised in a narrow new form: invariant 4.** A resumed Run cites the Case's
**latest** Decision, which may not be the one it continues.

**Untouched: invariants 1, 2, 3, 7 and 8.** Invariant 2 is upheld and not newly
exercised: the plan derivation is a pure read and appends nothing; the Case
Engine remains the sole transition authority.

**Not demonstrated:** resumption of a delegated or publishing Run (build-order
step 8), the feedback loop and its guards (invariant 7, §7 entry 19), rescan,
semantic scan suggestions, Context Packs or Areas, escalation, retry, promotion
or learning, MCP, the SQLite read model, OTLP export, multi-writer concurrency,
cancellation or pause of any kind. The grounding Check still verifies quotation
only. **No Run has ever been started or resumed from a browser, and none can be.**

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-27 design session, started with
`Run ~/continuity-handoffs/inc27-design.md`.
