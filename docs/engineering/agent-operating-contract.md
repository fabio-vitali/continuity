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

## Current phase: Runtime increment 25 — the Studio that acts

**Replaced wholesale when a human opens the next phase.**

Increment 24 is complete on its branch and ADR-0032 is Accepted. **§7 entry 11's
trigger fired on 2026-07-28, by Fabio's own live request — _"I want the Studio to
be able to act."_ — and this increment is that entry, in the minimal form §6
describes.** The design outcomes are in `~/continuity-handoffs/inc25-implement.md`
and are recorded in ADR-0033.

**The honest sentence for the whole increment**, said up front and repeated in
the closing report:

> **Increment 23 gave the record a second reader; this one gives it a second
> writer, and the whole design is about what the second writer may not do.** A
> person can now record the Decision that authorizes a Case from a browser — the
> human floor itself — and the floor did not move: they still name the target,
> still name why, and the act is still the same application command the CLI
> calls. What the browser may **never** do is start a Run, grant a publish,
> accept an artefact, or reach a provider. It records a judgment; it performs no
> work.

**The invariant statement: invariant 4 is exercised, in a form it has never been
exercised in — a second surface standing at the floor — and invariant 2 is
exercised structurally for the first time on a surface that has commands.**
Invariant 4 because the Decision that authorizes a Run may now be recorded from a
browser, while the Run itself may not be started from one, so the confirmation
stays a separate, deliberate act performed before the work. Invariant 2 because
the surface gains one command and gains no authority of its own: the only thing
it can send is the acceptance of a Case the record already shows as awaiting one,
and a sixteenth guard makes that a property of the code. Invariant 3 is the
source of every wording rule, and the two new ones exist because a **control** is
a claim compressed even harder than a badge. **Invariants 1, 5, 6, 7 and 8 are
untouched.**

**This increment performs no external act of any kind.**

### Authorized in this phase

The design outcomes D-A through D-R, resolved in
`~/continuity-handoffs/inc25-implement.md` and recorded in ADR-0033:

- **D-A, what is taken and what is cut**: taken are the transport and why it is a
  foreground server (D-C); the origin story, answered in words before any code
  (D-D); the headline — what replaces typing the Case id (D-E); what the browser
  may record and what it may never record (D-F); the native form post, which is
  why the browser bundle still calls nothing (D-G); the one endpoint, the one
  application command, and the locks (D-H); `--actor` on a surface that acts
  (D-I); guard 9's exact change and a **sixteenth** guard (D-J); the wording
  rules, amended and grown to **fourteen** (D-K); the Attention listing
  re-examined (D-L); entry 12's first clause, closed in part and honest about the
  rest (D-M); §4.2 and §4.8's sentences replaced rather than deleted (D-N); the
  budgets (D-O); the proof set, with consumer scenario **r** and demo **T**
  (D-P); self-hosting at **eleven** facts, with the increment-25 Case accepted
  **from the served page** (D-Q); and the measurement (D-R). **Cut, each with its
  reason recorded:** starting a Run from the browser (a Run is work, not a
  Decision, and a request that holds long work is what R7 §12.3 forbids in its
  own words); granting a publish from the browser (`--may-publish` authorizes an
  irreversible effect outside this machine, and at a terminal what stands behind
  it is possession of a shell); accepting a Procedure, a Brief or a Profile from
  the browser (each names a path, and none appears in the record as awaiting a
  person); recording a Signal from the browser (the page would construct a domain
  payload, which is what guard 15 exists to refuse); a versioned OpenAPI
  application API, a server-derived principal record, MCP surfaces of any kind,
  run-scoped MCP and capability envelopes — entry 11's machinery half; live
  updates of any kind; any second session, second browser, project switcher,
  `--port`, `--host`, LAN or non-loopback bind, or TLS profile; a daemon of any
  kind; the Attention destination and the seventeen-kind taxonomy, re-examined
  again and cut again; the SQLite read model (entry 18); the WCAG gate programme
  (entry 13), re-examined because the surface gains a form, and standing; a
  `surface` field on the Decision record; any external act; and any relaxation of
  guard 14, guard 15 or guard 1. Nothing is removed from the deferral ledger.
  **Entry 11 gains a state (landed, in its minimal form)**, entry 12's first
  clause gains an honest status, and entry 18's row gains a clause. **No
  trigger's wording is rewritten**;
- **D-C, the transport: a foreground loopback server.** `continuity studio
--serve` binds **127.0.0.1 on a random port**, serves the page and one act, and
  **writes no file at all**. It is a foreground process: it starts in a terminal,
  prints what it is doing there, and dies with it. **No new CLI verb** — `--serve`
  is a flag, and the three modes (default, `--format json`, `--serve`) are
  mutually exclusive. **Three exact routes** — `GET /?k=<token>`, `GET /`,
  `POST /decision/case-acceptance` — everything else is 404, and **no request
  value is ever joined to a path**;
- **D-D, the origin story.** The claim this increment may make and may not
  exceed: the machinery does not identify a person, and **the OS user boundary is
  still the security model**. What it does is stop a web page the operator visits
  from being a confused deputy. **Five independent refusals**: a one-shot
  bootstrap token in the URL, held in memory only; a `HttpOnly; SameSite=Strict`
  session cookie never written to disk; an exact `Origin` and an exact `Host`; a
  required `Sec-Fetch-Site: same-origin`; and a CSRF token in the page echoed in
  a hidden field. **Two absences**: no CORS header is ever emitted, and a
  restrictive hash-based Content-Security-Policy;
- **D-E, the headline.** A person still names the target and still names why;
  what changed is the input device, not the act. The target is **shown, not
  typed** — the Case's id, title, intended outcome and every completion condition
  with its Checks, on the screen when the choice is made. The reason is chosen
  with **no default and no pre-selection**, and the control that records does not
  exist until one is chosen. The control **names the act it records** — _"Record
  this Decision"_ — never the judgment it represents. And the structural bound
  worth more than all three: the browser can only send an act **the record itself
  already proposed**, and the server **re-derives that fact from a freshly
  replayed ledger** before recording anything;
- **D-F, what the browser may record**: exactly one act, `case accept <case-id>
--reason <code>`, **without a publish grant, ever**. May never record: a publish
  grant, a Run start, the acceptance of a Procedure, Brief or Profile, a Signal,
  and anything that reaches a provider. Where a cut act is still awaiting a
  person, the page keeps **printing the line to type** and says why it is not a
  control;
- **D-G, the write path is a native form post.** The browser bundle gains no
  `fetch`, no `XMLHttpRequest`, no `EventSource` and no socket. Post/Redirect/Get
  is also the entire refresh story, so **guard 9's claim about the bundle
  survives untouched** and there are still no live updates. A refused act does
  not redirect: the server answers the page carrying the product's own refusal
  sentence;
- **D-H, one endpoint, one application command.** `POST
/decision/case-acceptance` calls **`acceptCaseCommand`** — the same application
  command `continuity case accept` calls, with `mayPublish` **absent**. No new
  application command, no new query, and no domain logic in the server. The
  server holds no lock while idle, takes the writer lock only for the one
  transition, and **never takes the run lock**;
- **D-I, `--actor` on a surface that acts.** The browser cannot name an actor:
  the Decision records whatever `continuity studio --serve [--actor <name>]` was
  started with, which is strictly narrower than the CLI. It is not more
  authenticated for being narrower, and the served page says so beside the
  control;
- **D-J, the guard surface.** **Guard 9 changes, narrowly**: `node:http` gains an
  allowlist of **one** file under `apps/continuity/src/`; `node:https` and
  `node:net` stay at **zero**; `fetch(` stays at **three**; `apps/studio` stays
  at everything-banned. **Guard 16** — the served surface reaches nothing that
  runs, publishes, or accepts an artefact — with two clauses: the module's named
  imports from `@continuity/core` are a subset of an allowlist, and the module
  never names a publish grant. **Guards go to sixteen**, guard 1 stays at **zero
  exceptions**, guards 14 and 15 are untouched;
- **D-K, the wording rules: fourteen.** Rule 10 amended (the page says which
  **mode** it is), rule 13 added (a control names the act it records, never the
  judgment it represents), rule 14 added (an act this surface cannot perform is
  printed, not offered);
- **D-L, the Attention listing**, re-examined at exactly the convenient moment
  and **cut again**. What is earned is one derived fact rather than a view: the
  masthead states **how many things await a person**, computed from the same
  `StudioNextCommand` derivation the views already use;
- **D-M, entry 12's first clause: it does not close**, and the report says so in
  the same breath as the headline — a person who will not operate a CLI can now
  give the judgment Continuity asks them for, but they still cannot start the
  work;
- **D-N, the sentences that stop being true**: §4.8's no-HTTP-server sentence and
  §4.2's short-lived-CLI sentence, each **replaced with what is true instead**,
  never deleted. Plus §4.9, §6's Studio header note, §8's glossary line, §9,
  §7 entries 11, 12, 13 and 18, §16.2's re-read, the architecture document,
  `docs/product/review-guide.md`, the README and the CLI help;
- **D-O, the budgets**: **§3 stays at eight nouns plus the Brief.** No new event,
  record, Decision kind, Check, run state, reason code, executor or exit code.
  **No new CLI verb**, no new application command and no new application query.
  **No contract version moves**: envelope **0.7.0**, procedure-definition
  **0.4.0**, run-explanation **0.3.0**, semantic convention **0.3.0**. The
  snapshot DTO may gain fields and that is not a schema move; **the CSRF token is
  not in the snapshot**;
- **D-P, the proof set**: consumer scenario **r** at the packed CLI with every
  refusal asserted separately; `pnpm test:e2e` in **two suites**, with the
  file-mode config still carrying **no `webServer`**; component tests; unit tests
  on the server; and demo scenario **T**. **No input to any Studio test is
  hand-authored.** Hermeticity unchanged: **zero external network requests,
  loopback only**;
- **D-Q, self-hosting**: **eleven** facts, no twelfth. This repository's
  increment-25 Case, committed proposal with **eleven** conditions, opened with
  `case open --from`, **accepted from the served page by hand** — this
  increment's real act, performed deliberately, once, after the chain is green —
  and run **at a terminal**, which is the increment's own honest limit
  demonstrated on its own record. **Without any grant.** The ADR number derives
  as increment + 8 → **33**;
- **D-R, the measurement**: three points, on this repository at the packed
  bundle, three runs each, warm — `list runs --format json`, `studio --format
json`, and the new one, a served `GET /`. Entry 18's row gains one clause and no
  new number: a served page load is an ordinary-loop interaction and inherits the
  five-second threshold;
- **ADR-0033**, marking **ADR-0032 Accepted**, and
  `~/continuity-handoffs/inc26-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no external act of any kind**: no push, tag, pull request, issue, comment,
  review, label, or any other provider write, here, in Nestfolio, or anywhere.
  The standing publishing rule permits some of these on repositories Fabio owns;
  **this increment needs none of them**, and this repository may not be published
  in any case;
- **no act of any kind in Nestfolio.** Read-only for the whole increment;
- **no merge, close, or delete, ever, by any surface.** Guard 14 stands;
- **no Run started from the browser, no publish grant from the browser, no
  artefact acceptance from the browser, no Signal from the browser**;
- **no daemon, no detached process, no pid file for the server, no restart, no
  timer, no scheduler surface, no queue, no chooser**, and no policy-based
  auto-run. No timer is installed on any machine;
- **no SSE, no websocket, no polling, no watcher, no live updates of any kind**,
  and **no `fetch`, `XMLHttpRequest` or socket in the browser bundle**;
- **no `--port`, no `--host`, no non-loopback bind, no TLS profile, no LAN
  access, no second session, no project switcher, no search, no settings**;
- **no MCP surface, no versioned OpenAPI application API, no server-derived
  principal record, no capability envelope**;
- **no leases, fences, queues, heartbeats, cancellation states or `run cancel`**;
  no multi-writer concurrency, **no Run resume**, no widening of "one Run at a
  time";
- **no SQLite read model**, no Attention destination, no seventeen-kind taxonomy;
- **no `needs_reconciliation`, `unknown` or `inconclusive`**;
- **no second seam, no ledger conversion**, no rewriting of accepted history;
- **no new noun, event, record, Decision kind, Check, run state, reason code,
  executor or exit code**, **no new CLI verb**, and **no schema, envelope or
  contract version move**;
- **no reopening of the exit contract (0/1/2/3)** or the declared boundary (TAP
  only); no widening or removal of the frozen `agent` alias;
- **no new allowlist entry in guard 1, ever**; guard 9's `fetch(` allowlist stays
  at **three**, its `node:https` and `node:net` allowlists stay at **zero**, and
  its `node:http` allowlist is **one file under `apps/continuity/src/`** and no
  more; **guard 15 is not weakened**;
- **no change to the `.gitignore` Continuity writes** — the served mode writes no
  file at all;
- **no credential in any file, record, log, prompt, commit or chat message**, and
  **no session or bootstrap secret written to disk anywhere, ever**;
- **nothing else from the deferral ledger**, and nothing removed from it;
- **the wording guard is binding everywhere, and on a surface that acts most of
  all**: the fourteen rules in `packages/contracts/src/runtime/studio-wording.ts`
  apply to every pixel this increment adds, and no view may read as "merged",
  "reviewed", "approved", "shipped", "ready", "safe", "automatic", "autonomous",
  "done", or "Continuity verified this change" beyond exactly what the Checks
  said.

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
10. `pnpm test:consumer` — scenarios a–**r**; **a–q byte-untouched**
11. `pnpm test:runner-arc` — **six** branches, green, untouched
12. `pnpm guards` — **sixteen** guards, guard 1 at **zero** exceptions, guard 9's
    counts as D-J states them
13. `pnpm demo` — scenarios A–**T**, **twenty** endings
14. report the exact commands and results, plus `git status --short`, the branch,
    what was and was not pushed (**nothing**), and **Nestfolio's exact state and
    commit count, unchanged**

Steps 2–13 are `pnpm verify`. It stays hermetic in the sense that matters: **zero
external network requests, loopback only.** `test:live`, `test:real-consumer` and
`poll:real-tracker` are **not run** — this increment reaches no external service
at any point.

### Invariants this increment exercises, and what it does not

State this plainly in every report.

**Exercised: invariant 4, in a form it has never been exercised in — a second
surface standing at the human floor, without the floor moving — and invariant 2
structurally, on a surface that now has a command.** Invariant 3 is the source of
every wording rule. **Invariants 1, 5, 6, 7 and 8 are untouched.**

**Not demonstrated:** Run resume (invariant 5's word "resumable" is in the
durable list above and is **not implemented** — **settled after this increment's
report, on 2026-07-29: the invariant stands unchanged and the mechanism is
required**, recorded in `docs/engineering/development-loop.md` § "Standing
decisions" § 4 and in ADR-0033's "After the report"; it is increment 26's
destination, and no surface exposes a resume action until its semantics are
real), the feedback loop and its guards
(invariant 7), rescan (invariant 8 is untouched here), semantic scan suggestions,
Context Packs or Areas, escalation, retry, promotion or learning, MCP, the SQLite
read model, OTLP export, multi-writer concurrency. The grounding Check still
verifies quotation only.

**What this increment specifically does not prove.** **A session is not an
identity**: the machinery stops a web page from being a confused deputy, and
nothing more — anything running as the operator still has everything. **A person
who will not operate a CLI still cannot operate Continuity**: they can give the
judgment, they cannot start the work. **No Run has ever been started from a
browser, and none can be.** **No publish has ever been granted from a browser,
and none can be.** **No unattended consumer exists, and no timer has ever run.**

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-26 design session, started with
`Run ~/continuity-handoffs/inc26-design.md`.
