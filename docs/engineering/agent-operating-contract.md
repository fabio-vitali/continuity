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

## Current phase: Runtime increment 23 — the runtime-backed Studio

**Replaced wholesale when a human opens the next phase.**

Increment 22 is complete on its branch and ADR-0030 is Accepted. Increment 23 is
**§7 entry 12 — the runtime-backed Studio — in the minimal form §6's fourth
destination describes**. It is the last owner-fired trigger, and it is a
different kind of increment from the four before it: steps 1–4 each added one
capability to a CLI that already existed; this one adds **a second surface**. The
design outcomes are in `~/continuity-handoffs/inc23-implement.md` and are
recorded in ADR-0031.

**The honest sentence for the whole increment**, said up front and repeated in
the closing report:

> **This increment gives the record a second reader. It gives it no second
> writer.** Studio shows this project's real Signals, Cases, Runs, Decisions and
> Checks, from the real ledger, through the same application queries the CLI
> already uses. It decides nothing, it serves nothing, and it opens no socket —
> it is a page the product writes and a person opens.

**The invariant statement:** **no invariant is newly exercised, and that is the
point.** The claim under test is architectural — one application layer, two
surfaces (ADR-0003) — not behavioural. Two things are worth stating beside it:
**invariant 2**'s line is held **structurally** rather than narrated, because the
surface has no commands at all; and **invariant 3** is the rule every wording
decision derives from, because a badge is a claim compressed until its
qualifications are gone.

**This increment performs no real act of any kind**, and no act of any kind in
Nestfolio.

### Authorized in this phase

The design outcomes D-A through D-S, resolved in
`~/continuity-handoffs/inc23-implement.md` and recorded in ADR-0031:

- **D-A, what is taken and what is cut**: taken are read-only and no-server as
  **one decision** (D-B, D-C); entry 11's disposition, resolved explicitly
  (D-D); one snapshot query and two renderings (D-E); the `continuity studio`
  command and where its file goes (D-F); the wording rules for a visual surface
  (D-G); the printed command line, so the page proposes and the person acts
  (D-H); the retirement of the fixture Studio and of the whole Stage-0 fixture
  model (D-I); four views and what is deliberately not a view (D-J); the noun
  budget and the invariant statement (D-K); a **fifteenth** guard (D-L);
  consumer scenario **q**, the E2E rebuilt over a real ledger, and the rule that
  no Studio test input is hand-authored (D-M); demo scenario **S** (D-N);
  accessibility as practice, not as a gate programme (D-O); the three named
  candidates, each disposed (D-P); no real act (D-Q); self-hosting at eleven
  facts (D-R); and the documents (D-S). Cut, each with its reason recorded: a
  local HTTP server, a socket, a session, a bootstrap token, CSRF, origin
  checks, CSP and rate limits; any write path from the browser; live updates of
  any kind; R8's Attention queue as a destination and the seventeen-kind
  taxonomy; a Projects index, federation, cross-project views, system health,
  connector health and replication state; the WCAG gate programme; the SQLite
  read model; a saved-view manager, a command palette, global search, a
  verbosity selector and an icon library; a new public schema or contract
  version; any new noun, event, record, Decision kind, Check, run state, reason
  code, executor or exit code; a real act of any kind; and any act in Nestfolio.
  Nothing is removed from the deferral ledger and nothing is added to it;
- **D-B, read-only, and why that is one decision with the transport**: Studio
  shows this project's real records through the application queries the CLI
  already uses, and records nothing. A browser cannot record a Decision without
  something to send it to, so the write path **requires** the server; and a
  read-only surface has **no use** for the server, because a read-only socket
  and a read-only file answer identical questions. Beneath the machinery is the
  floor: invariant 4's human act is `case accept <case-id> --reason <code>`
  typed deliberately, and `--actor` is an unauthenticated display claim on
  either surface. **Filed with its trigger**: the write path arrives with entry
  11 in full and is the Studio's own next increment;
- **D-C, the transport: no server, and a page the product writes**.
  `continuity studio` builds a **self-contained HTML file** — every byte of
  markup, style, script and data inlined, no external reference of any kind —
  and writes it to disk. A person opens it over `file://`. Refresh means running
  the command again, and the page says so. Four reasons: it is what §2's scale
  argument chooses, because a loopback socket **creates** an attacker path that
  a file under the operator's own OS user does not; it keeps §4.8's sentence
  about there being no HTTP server true; **guard 9 already says so**, and a
  server would mean weakening a boundary guard in a UI increment; and nothing
  needs live updates. Four costs are stated rather than discovered, and go in §9
  and in ADR-0031;
- **D-D, entry 11 does not fire**, because what ships is not a surface that
  receives commands. Authentication is a question about who is asking, and **a
  generated file is asked nothing**. Entry 11's "simplest stand-in today" is
  still literally true. **No trigger's wording moves**, nothing leaves the
  deferral ledger, and nothing is added to it; §7 entry 11 gains a status note
  only. This is not "fired and deferred";
- **D-E, one query, two renderings**: one new application query,
  `buildStudioSnapshot`, a **pure function of the existing query results**, with
  a unit test asserting its only inputs are those results; a **typed snapshot
  DTO** in `packages/contracts` that is **not** a new public JSON Schema and
  **not** a versioned contract, with the second-consumer trigger recorded;
  **`continuity studio --format json`**, which prints the snapshot and writes no
  file; and **no domain logic in the browser** — `apps/studio/src/**` imports
  nothing from `@continuity/core`, `@continuity/storage`, `@continuity/runtime`
  or `@continuity/project`. Sanitization is **inherited, not re-implemented**;
- **D-F, the command**: `continuity studio [--out <path>] [--format json]`.
  Default output `.continuity/diagnostics/studio.html`, inside `.continuity/` as
  ADR-0030 D-G requires, in a category the frozen `.gitignore` template already
  ignores, so **no `.gitignore` byte changes**. `--out` names any path, a
  directory is a usage error, the write is **atomic**, and it is a **read
  command** that takes no lock and succeeds while a Run executes. Refusals: no
  `.continuity/` → exit **2**, writes nothing; any write failure → exit **2**,
  fail closed. **The exit contract (0/1/2/3) is not reopened.** The `</script`
  escaping trap is handled deliberately and tested;
- **D-G, what Studio may show and what it may never say**: three registers —
  **recorded**, **observed**, **derived** — and twelve wording rules, decided
  before any component exists, living in one module, and asserted over
  **rendered output**. In short: two fields stay two; "verified" names a Check
  result and never attaches to a Case, a Run or a change; the source revision is
  shown as recorded and **not compared**; an open Case with a failed Run is not
  a failed Case; execution success is never verification; a publish step renders
  three rows; a pull request is an observed external fact and no human review is
  recorded; a delegated step carries its isolation sentence whole; an external
  mutable field is never accepted scope; status never depends on colour alone
  and the page says it is a snapshot; the forbidden claims list is asserted; and
  `--actor` is rendered with its qualification;
- **D-H, the page proposes and the person acts**: wherever the record shows
  something awaiting a human, the page prints the CLI line that acts on it,
  verbatim and complete, as selectable text, never a button and never under the
  word "Approve". Increment 18's finding F5 is the known trap — a printed line
  must reproduce **every** input that shaped what it acts on — and consumer
  scenario **q** executes one;
- **D-I, the fixture Studio is retired, and the Stage-0 fixture model with it**:
  `packages/contracts/src/studio-fixture.ts`, `studio-fixture.test.ts`,
  `createFixtureRunExplanation`, the Stage-0 fixture types in `types.ts`, and
  the root `@continuity/contracts` entry point's fixture exports.
  `run-explanation.schema.json` **stays**. `lucide-react` is dropped; the visual
  design language survives where it earns its place. `docs/product/review-guide.md`
  is rewritten. **Scope-cut order: cut views before cutting the retirement**;
- **D-J, four views** — Cases, Runs, Signals, Project — each named by the
  question it answers. Views 3 and 4 may be merged if checkpoint 4 needs the
  room; views 1 and 2 are required. **No Attention destination**, no verbosity
  selector, no project switcher, no search, no settings. The Attention listing
  is **filed with a trigger**;
- **D-K, the noun budget: none added.** §3 stays at eight nouns plus the Brief.
  The snapshot is a **rendering** — disposable, never read back, in the same
  class as `--format json` output and `--diff-out`'s file. **One CLI verb** is
  added and it is the only one. **No contract version moves**: envelope
  **0.7.0**, procedure-definition **0.4.0**, run-explanation **0.3.0**, semantic
  convention **0.3.0**, all four asserted together;
- **D-L, the guard surface: fifteen.** **Guard 15 — the Studio bundle carries no
  domain logic.** Guard 9's allowlist **does not grow** and stays at three;
  guard 14 already covers `apps/studio`; guard 1 stays at **zero exceptions**;
- **D-M, the proof**: **no input to any Studio test is hand-authored.** Consumer
  scenario **q** at the packed CLI (a–p byte-untouched); `pnpm test:e2e`
  rebuilt over a page generated from **this repository's own `.continuity/`**,
  loaded over `file://`, with the config's `webServer` **deleted**; component
  tests whose inputs are snapshots built by the real application queries over
  ledgers the real engine produced; and `pnpm dev` rendering real records.
  Hermeticity is unchanged: **zero external network requests**, loopback only —
  and this increment removes one loopback server rather than adding any;
- **D-N, the demo**: demo scenario **S**, bringing the count to **nineteen**
  endings, with A–R **byte-untouched** unless this increment made a sentence in
  one of them false;
- **D-O, accessibility as practice**: WCAG 2.2 AA holds as the standing target —
  semantic HTML, keyboard reachability with a visible focus indicator, status
  never by colour alone, readable contrast, real table headers, unambiguous
  timestamps, no dialogs. **§7 entry 13 does not fire**;
- **D-P, the three named candidates**: the arc proof's sixth publish branch is
  **cut and resolved**, with its trigger named — it lands in the increment in
  which Fabio authorizes the first real publish; the ledger size bound is **cut
  with a measurement**, and ADR-0031 records the wall-clock replay time and the
  event count at that moment; **`--actor`'s sentence lands** in
  `continuity --help` and on the page, disposing of §16.2's `--actor` row;
- **D-Q, no real act, and Nestfolio untouched**, for the third increment
  running. `test:live`, `test:real-consumer` and `poll:real-tracker` are **not
  run**. Nestfolio stands at **nine unpushed commits with a clean tree**, HEAD
  `f952ac39`;
- **D-R, self-hosting**: **eleven** facts, no twelfth, with the reason said —
  Studio renders records and does not produce them. This repository's
  increment-23 Case: committed proposal
  `.continuity/cases/increment-23.case.json` with **eleven** conditions, opened
  with `case open --from`, accepted with the human-floor Decision **and without
  any grant**, and run on the already-accepted
  `project.increment-is-complete@1.0.0` with its bytes and digest untouched. The
  ADR number derives as increment + 8 → **31**. **Fact eleven is untouched**;
- **D-S, the documents this increment corrects**: core spec §4.8, §4.9, §5's
  standing-exception list, §6's fourth destination, §7 entries 11, 12 and 13,
  §8 and §9; the architecture document and the rest of `docs/product/`,
  including a rewritten `docs/product/review-guide.md`; the README's "Review the
  prototype" section; and the CLI help text;
- **ADR-0031**, marking **ADR-0030 Accepted**, and
  `~/continuity-handoffs/inc24-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, pull request, issue, or comment against any real service** —
  here, in Nestfolio, or anywhere — without Fabio's explicit request;
- **no act of any kind in Nestfolio**: no commit, no file written, no
  acceptance, no ledger capture;
- **no merge, close, delete, comment, review, label, assignee, status, or
  check-run write**, ever, by any surface — **Studio included**. Guard 14
  stands;
- **no HTTP server, socket, port, session, bootstrap token, SSE, websocket, or
  poller**, and therefore no firing of entry 11;
- **no write path from the browser**: no button, no form, no control that
  records anything;
- **no live updates** of any kind: no polling, no watcher, no auto-refresh;
- **no daemon, scheduler surface, installed timer unit, or chooser**, and **no
  policy-based auto-run**;
- **no leases, fences, queues, heartbeats, cancellation states, or `run cancel`**
  — entry 2's machinery half keeps its own observed trigger;
- **no multi-writer concurrency, no Run resume**, and no widening of "one Run at
  a time";
- **no SQLite read model** (entry 18), **no Attention destination**, and **no
  seventeen-kind taxonomy**;
- **no `needs_reconciliation`, `unknown`, or `inconclusive`** — §8's deletion
  list is not re-admitted;
- **no second seam, no ledger conversion**, no rewriting of accepted history;
- **no new noun, event, record, Decision kind, Check, run state, reason code,
  executor, or exit code**, and **no schema, envelope, or contract version
  move**. One CLI verb, and it is `studio`;
- **no reopening of the exit contract (0/1/2/3)** or the declared boundary (TAP
  only); no widening or removal of the frozen `agent` alias;
- **no new allowlist entry in guard 1, ever** — it stays at **zero exceptions**
  — and guard 9's allowlist stays at **three**;
- **no change to the `.gitignore` Continuity writes**, in the template or in any
  committed tree;
- **no model invoked by Continuity and nothing spent by Continuity**;
- **nothing else from the deferral ledger**, and nothing removed from it;
- **the wording guard is binding everywhere, and on a visual surface most of
  all**: no view may read as "merged", "reviewed", "approved", "shipped",
  "ready", "safe", "automatic", "autonomous", "done", or "Continuity verified
  this change" beyond exactly what the Checks said.

### Expected verification set for a complete checkpoint

1. `pnpm install` once (removing `lucide-react` changes the lockfile), then
   `pnpm install --frozen-lockfile` thereafter
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test` — increments 16–22's tests stay green **untouched**, except the
   Stage-0 fixture tests deleted with the fixture model
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build` — reports the CLI bundle size and the embedded Studio asset size
9. `pnpm test:e2e` — the runtime E2E over a real ledger, `webServer` deleted
10. `pnpm test:consumer` — scenarios a–**q**; a–p byte-untouched
11. `pnpm test:runner-arc` — **five** branches, green
12. `pnpm guards` — **fifteen** guards, guard 1 at **zero** exceptions, guard 9's
    allowlist still three
13. `pnpm demo` — scenarios A–**S**, A–R byte-untouched, each ending as narrated
14. report the exact commands and results, plus `git status --short`, the branch,
    that nothing was pushed, tagged, or opened as a pull request or an issue
    anywhere, and Nestfolio's exact state and commit count

Steps 2–13 are `pnpm verify`. It stays hermetic in the sense that matters:
**zero external network requests**, loopback only. `test:live`,
`test:real-consumer` and `poll:real-tracker` are **not run**.

### Invariants this increment exercises, and what it does not

State this plainly in every report.

**Exercised: none, newly, and that is the point.** The claim under test is
architectural — one application layer, two surfaces (ADR-0003) — not
behavioural. **Invariant 2**'s line is held **structurally** rather than
narrated: the surface has no commands, so there is nothing that could gain
mutation authority. **Invariant 3** is the source of every wording rule.
Invariants 1, 4, 5, 6, 7 and 8 are untouched.

**Not demonstrated:** Run resume, the feedback loop and its guards (invariant 7),
semantic scan suggestions, Context Packs or Areas, escalation, retry, promotion
or learning, HTTP/SSE/MCP, the SQLite read model, OTLP export, or multi-writer
concurrency. The grounding Check still verifies quotation only.

**What this increment specifically does not prove.** Studio decides nothing, so
**the first clause of entry 12's trigger is unsatisfied**: a person who will not
operate a CLI still cannot operate Continuity. The page is a **snapshot**, not a
live view. It is a file on disk readable by anything running as the operator —
the same exposure the ledger has always had, now in a second place. And a
rendering can mislead in ways a paragraph cannot; the mitigation is a rule set
and tests over rendered output, not a boundary.

**No unattended consumer exists.** Every Signal and every Run in every ledger was
started by a human at a keyboard, every commit in every tree was made by a human
hand, and nothing has been pushed anywhere.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-24 design session, started with
`Run ~/continuity-handoffs/inc24-design.md`.
