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
those three, and anything on a repository he does not own each still require
his explicit request every time. The product's own human floor is untouched by
any of it. (Adopted 2026-07-28 by product decision; publishing clause revised
the same day. Until 2026-08-01 this sentence also reserved **publishing this
repository** as a whole; the owner extended the grant that day, and this
repository is now covered by the same bounds as any repository he owns — the
authority is `development-loop.md` §2, which carries the dated revision, and
the record is ADR-0054 D-D.)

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
current phase section authorizes it. **Tagging, releasing, and pushing a default
or protected branch are outside that grant and always require an explicit human
request**, whatever the phase section says about local commits. (Until
2026-07-30 this paragraph made the same demand of every push and every pull
request. That sentence predated the 2026-07-28 revision and had become dead
text a literal-minded session could still obey; the grant is stated once,
above. Until 2026-08-01 it also placed "publishing this repository" outside the
grant; the owner's extension of that day — recorded in `development-loop.md`
§2 and ADR-0054 D-D — brought this repository inside the same bounds.)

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

## Current phase: Runtime increment 39 — what a page may say about a Run it did not watch

**Replaced wholesale when a human opens the next phase.**

**Phase decision record: ADR-0062.** That line is machine-read: the self-hosting
facts resolve the ADR that records this phase from it, and require that ADR to be
present, at status `Proposed`, to name the increment this heading names, to be the
**newest** ADR in `docs/decisions/`, and to have a row in the active index. It
replaced an arithmetic that had stopped failing (ADR-0053 D-B). A session that
opens the next phase moves this line with the heading, or the lane goes red.

### What this increment is

**Two halves, and the first is a refusal** (ADR-0062) — the same shape as
increment 38, for a different reason.

1. **A live page is refused**, in three parts with three answers; and the premise
   that this cut "has its own trigger" is **corrected on the record**, because no
   such trigger has ever been written and five maintained sites said there was
   one.
2. **The state that refusal makes visible gets built.** The page said `"No Run is
active right now"` and held Runs back as `"still active"` — a claim about
   **now**, in a document about **then**, in **both modes**, over a record that
   cannot tell a running process from a dead one. That is the increment's code.

The two halves are one subject: **what a page may say about a process it did not
watch.** Increment 38's page could not cure a binding and said so exactly. This
page cannot watch a Run and says so exactly too — and then says the one honest
thing it can observe.

**The rule, in one sentence** (D-1): _a snapshot may report what it observed at
the moment it was produced, and may never report a state that persists._ The
observation carries its moment or it is a live claim wearing a fact's clothes.

**The three parts, and their three answers** (D-2). **A page that updates parts
of itself** — SSE, a websocket, a `fetch` poll, an `EventSource`, a watcher, a
partial re-render — is refused **permanently, with no trigger**, on two
independent grounds: ADR-0043's one document from one reading, over which every
wording rule is asserted, and guards 15 and 9, which hold it structurally. **An
automatic whole-page refresh** is refused by neither of those and gets its own
answer: it makes rule 10's own sentence false and takes the reading out of the
person's hands. It is cut with a trigger, written for the first time and **not
fired**: _the first operator who starts a Run from the page and has no terminal
to watch it on._ **A served-mode-only fact about the serving process** is refused
a third time: it is the process talking about itself rather than the document
reporting what it read, and it would make the two modes different documents.

**The trigger ruling** (D-3): there has never been a live-updates trigger.
ADR-0031 D-A cut it **with a reason**, and it is not among ADR-0033's four cut
acts. Five maintained sites said otherwise and are corrected in place; two ADRs
that repeat the shape are named in one dated note on ADR-0055. **Nothing enters
or leaves the deferral ledger; entries stay twenty-one.**

**The defect** (D-4). `pending` means `run.started` with no terminal event. It is
the same record whether the process is executing, was killed, or died — which is
why `recordInterruptedRuns` decides that question from the **run lock** and never
from the record. The page called it "active right now" in both modes, and, unlike
increment 38, **no surface carried the fact the page dropped**: the page invented
a claim neither surface could support.

**What the page may honestly say** (D-5, D-6): one `observed` fact — whether a
process held this project's run lock at the moment the document was produced, and
where one did, the holder's pid and when it took the lock. It is one `inspect()`
inside the one document build, stated at **project** level, **never attributed to
a Run**, never a conclusion that a Run is running, and it records and sweeps
nothing. The bound is held by a type: the observation reaches
`buildStudioSnapshot` as `Pick<LockPort, 'inspect'>`, and the two act preflights
take `QueryPorts`, which has no lock port at all.

**The increment's own paperwork travels through Continuity**, as every arc
increment's does: one Signal from a committed envelope, fingerprint
`continuity:increment:39`, carrying `traceparent`, recorded from the served page;
the Brief accepted; the Case opened and accepted **from the served page**, its
proposal naming the Procedure its first Run is meant to use; the ledger-shape
claims pre-stated before each Run and restored after each.

**The real acts, in order.** The increment-39 Case's **first Run, started from
the served page**, with the page loaded in a real browser **while that Run
executes**; then a local fast-forward of `main`, then one delegated, publishing
Run carrying a minimal Studio slice from the owner's own standing direction.

### What does not move — and any contract move stops the session

- **contract moves: zero** (D-8). The Studio snapshot has **no schema**, and its
  trigger — a second consumer outside this repository — stands unfired, so the
  new header field is an internal typed DTO field (ADR-0033 D-O). `pnpm
contracts:check` reports **no move at all**, and the contract-version table in
  `docs/architecture/current-architecture.md` §9 moves **no row**. **Any move of
  any kind is a design-level conflict and the session stops**;
- **no new public noun, CLI verb, event kind, Decision kind, reason code, exit
  code, application command, application query, route, or served act.** The
  served surface has exactly the seven acts it had at `54249e2`;
- **guards stay nineteen.** No new act, no new endpoint, no new field on any
  endpoint's allowlist, and no new import in the served module — the port
  narrowing happens in core and the composition root already hands the aggregate.
  Guard 16's claim sentence does not move and its allowlist does not grow; guard
  9 is untouched; **guard 15's claim is strengthened** by D-2(a) and moves not at
  all;
- **wording rules stay nineteen.** Rule **10** is amended **in place**, with the
  amendment's reason inside the rule: an observation of something outside the
  record that can change without the record changing is stated **with the moment
  it was observed**, never as a state that persists;
- **nothing enters or leaves the deferral ledger, and no existing trigger's
  wording is rewritten** (D-3). One trigger's words are **written for the first
  time**, inside ADR-0062, which is where an ADR-level cut's words live.

### Authorized in this phase

- **the increment-39 implementation session**, under the two-session loop, per
  `~/continuity-handoffs/inc39-implement.md`: ADR-0062; the trigger ruling and
  its sites; the grouping and the observation with fail-first proofs; the
  capability narrowing; rule 10's amendment; the engine scenario; the
  documentation currency; the paperwork and the real acts;
- **two provider writes, and only these**: one candidate branch under
  `continuity/` and one pull request, on this repository;
- **a local fast-forward of `main`** to the increment head before the delegated
  Run, so the pull request has a base the provider holds. It publishes nothing;
- **reading, reviewing and reporting**: reproducing any measurement, re-running
  any lane;
- **local commits** on
  `runtime/increment-39-what-a-page-may-say-about-a-run-it-did-not-watch`.

### Not authorized in this phase

- **no live update of any kind on any browser surface** — no SSE, no websocket,
  no `fetch`, no `EventSource`, no watcher, no auto-refresh, no partial
  re-render. That is the increment's own decision, and building it would
  contradict its own ADR;
- **no binding selection on any browser surface**, in any form (ADR-0061 D-12);
- **no publish from the page, ever.** ADR-0057 D-C's refusal stands verbatim: a
  Run whose resolved plan publishes is refused from the served surface by name,
  before any lock, whatever the grant's standing;
- **no inference of any kind**, and nothing on any surface that concludes a Run
  is running from a lock a process holds;
- **no contract move.** Any move stops the session;
- **no provider write beyond the two named above.** Pushing the increment branch
  or `main`, tagging, merging, commenting, labelling, deleting a branch, and any
  repository Fabio does not own each need his explicit request every time. The
  merge of any pull request is his;
- **the increment branch and `main` are never pushed.** The branch keeps no
  upstream and no tag at its head, and a self-hosting fact checks it;
- **no base-branch work.** ADR-0059 cut 1 and ADR-0036 D-A cut 1 both stay cut,
  with no trigger;
- **Nestfolio is not touched.** This increment names no modification scope there,
  so the repository is read-only evidence;
- **no unattended schedule**, and no timer installed anywhere;
- **no ADR rewritten.** ADRs are appended to with dated notes; status lives in
  [`../decisions/README.md`](../decisions/README.md);
- **no assertion deleted and no proof weakened.** Assertion counts are
  non-decreasing; a new scenario enters through the declarative engine (guard 19);
- **no report presenting an invariant as exercised** because the code looks close
  to it.

### Expected verification set for a complete checkpoint

`pnpm verify` is `format:check → lint → typecheck → build → test`, and `test` is
**the eight lanes, in order, composed with `&&`** so the chain stops at the lane
that failed and names it. Each lane is one `package.json` script, each has an
owner sentence in [`tools/lanes/lanes.mjs`](../../tools/lanes/lanes.mjs), and each
runs exactly the test files that manifest gives it (ADR-0052).

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck` — it executes the type-level fixtures too: a
   `@ts-expect-error` that stops erroring fails here
5. `pnpm build`
6. `pnpm lane:1-product` — product correctness
7. `pnpm lane:2-contracts` — public contract compatibility and historical
   decoding; **`pnpm contracts:check` is its first step**, and it must report
   **no move at all**. Any move is a design-level conflict
8. `pnpm lane:3-faults` — deterministic concurrency and crash behaviour
9. `pnpm lane:4-consumer` — packed-consumer behaviour; `pnpm test:consumer`
   assertion count **non-decreasing**, and `pnpm test:runner-arc`'s branch count
   reported, with any move from seven said and explained
10. `pnpm lane:5-studio` — Studio and browser; the file-mode Playwright config
    still has **no `webServer`**, and the file-mode page still has **no form for
    any act the served mode offers**
11. `pnpm lane:6-self-host` — self-host record integrity; the facts count is the
    number of completion conditions the increment-39 Case declares, and if a
    session declares a different number from increment 38's eleven the lane's
    count is the number it declared. **Commit before running it**: one fact is
    "nothing outside `.continuity` is uncommitted in the working tree"
12. `pnpm lane:7-compliance` — process and branch compliance; `pnpm guards` —
    **nineteen** guards, guard 1 at **zero** exceptions
13. `pnpm lane:8-demo` — demo narration; endings move only if a scenario earns
    it, recorded either way
14. report the exact commands and their **exit codes**, each lane's on its own,
    plus `git status --short`, the branch, and what was and was not pushed

Steps 2–13 are `pnpm verify`, and it stays hermetic in the sense that matters:
zero external network requests, loopback only. **Verify by exit code, never by
grepping output.** `test:live`, `test:real-consumer` and `poll:real-tracker` are
not part of it.

**A closing report that gives one aggregate green has thrown away what the lanes
are for.** Report each lane separately, and when a lane is slower or noisier than
it was, say so.

**Two standing self-host facts every session keeps true**, both asserted by
`tools/self-host/increment-facts.test.ts`: this heading still matches
`## Current phase: Runtime increment <N>` and the phase decision record above
resolves to the newest, indexed, `Proposed` ADR naming that same `N`; and nothing
outside `.continuity/` is uncommitted when the lane runs.

### Invariants this phase exercises, and what it does not

State this plainly in every report.

**Invariant 2 is the one this increment exercises**, in its read half and in a
form it has not been exercised in: _observation is not authority_. The page now
observes something outside the record and **records nothing from it, infers
nothing from it, and offers nothing because of it** — and the boundary is held by
a type rather than by a promise (D-6).

**Invariant 4 is unmoved**, and it is the one to be careful about. Nothing new is
granted, offered or spent from a browser; the served surface has exactly the seven
acts it had before. **Invariant 5** is touched only in what a surface _says_ about
an attempt: `run.interrupted` stays terminal, stays written by a write session,
and stays never inferred. **Invariants 1 and 3** through the paperwork.
**Invariant 6** is unchanged: the declared Checks decide. **Invariant 8** is not
exercised — no Profile moves, and `rescan-proposes-no-change` stays green.

**Invariant 7 is not exercised and has never been demonstrated; no report may
present it as exercised.** Nothing in the product observes a merge, and §7 entry
19's trigger is unfired and not owner-fireable. Pull requests **#1 through #5**
are open on this repository and the merge of each is the owner's.

### Recommended next operation

The design is recorded and this session owns every repository mutation of the
increment, per the handoff:

```text
Run ~/continuity-handoffs/inc39-implement.md
```

The same line is safe to paste again if a session dies; the handoff carries the
resume rule.
