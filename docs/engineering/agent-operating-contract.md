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

## Current phase: Runtime increment 24 — the last mile: out of the laboratory

**Replaced wholesale when a human opens the next phase.**

Increment 23 is complete on its branch and ADR-0031 is Accepted. Increment 24 is
the first increment since 17 **chosen** rather than executed: §6's four steps and
the runtime-backed Studio have all landed, so there was no queued destination.
The choice was made on the product's honest weakest point, and that point is not
a missing capability. The design outcomes are in
`~/continuity-handoffs/inc24-implement.md` and are recorded in ADR-0032.

**The honest sentence for the whole increment**, said up front and repeated in
the closing report:

> **Everything Continuity has proven, it has proven in a laboratory. This
> increment moves the last step out of it.** Nestfolio's own committed
> declaration learns to publish; the proving harness that must never publish
> learns to refuse; the real path is walked for free as far as it goes — and then
> Continuity opens its first pull request on a real repository, under one human
> Decision that named the effect in words before the Run.

**The invariant statement: invariants 2, 3, 4 and 6 are exercised — and, for the
first time in twenty-four increments, outside a laboratory.** Invariant 2 by a
refusal that costs nothing (a Procedure that _declares_ a publish step gains no
permission by declaring it). Invariant 3 by the order (the candidate branch
exists only because Checks passed, never because a command exited 0). Invariant 4
in its strongest form yet (the effect is irreversible and outside this machine,
and the only thing that permits it is a human having typed `--may-publish` naming
the container, before the Run). Invariant 6 by the publish step acting only when
every completion condition is satisfied.

**This increment performs real acts**, and they are named and bounded below.

### Authorized in this phase

The design outcomes D-A through D-P, resolved in
`~/continuity-handoffs/inc24-implement.md` and recorded in ADR-0032:

- **D-A, what is taken and what is cut**: taken are the choice itself with its
  reading recorded (D-B); Nestfolio's own declaration learning to publish (D-C);
  the proving harness's **eighth refusal mode**, unconditional (D-D); the arc
  proof's **sixth branch** (D-E); a dress rehearsal of the real declaration
  against a loopback provider (D-F); the real path in two acts (D-G); the front
  door, opportunistically (D-H); the accepted-Brief rider (D-I); the record's
  weight, cut again with a number (D-J); the Studio write path and entry 11, cut
  with the reading recorded and the trigger's firing **recorded** (D-K); the
  documents, including two sentences that are false as shipped (D-L); the noun,
  version and guard budgets, none of which move (D-M); the proof set, with no new
  consumer scenario and no new demo scenario (D-N); self-hosting at eleven facts
  (D-O); and what is carried forward (D-P). Cut, each with its reason recorded:
  the Studio's write path, the local API, sessions, CSRF and origin checks —
  entry 11's whole apparatus, whose trigger **has fired** and which is increment
  25's whole subject; an opt-in gate that would let the proving harness publish;
  a new consumer scenario and a new demo scenario; any relaxation of the copy
  discipline in `run-real-consumer.mjs`; the SQLite read model (entry 18); any
  second published candidate; a real issue created to make the arc stronger;
  `pnpm test:real-consumer` and `pnpm test:live`; and the feedback loop, retry,
  promotion and resume. Nothing is removed from the deferral ledger. **Two
  entries gain a state** — entry 11 (fired) and entry 12 (landed, first clause
  still unsatisfied) — and **one new entry is added** with its trigger. No
  trigger's wording is rewritten;
- **D-B, why this increment**: the honest weakest point is that **every
  capability has only ever been exercised in a laboratory**. The owner's standing
  objective was read two ways and the recorded operative definition governs: the
  development loop defines the agreed vision as "the core spec's §6 — Flow 1, end
  to end — plus the runtime-backed Studio, plus the automation", and entry 12
  landed one increment ago;
- **D-C, Nestfolio's own declaration learns to publish**. Increment 12's fourth
  refusal mode is not weakened: a real publish requires Nestfolio's tree to carry
  a Procedure that declares a publish step, accepted by the owner's hand.
  **Authorized scope in Nestfolio, and nothing outside it:** one local commit
  adding a **second** Procedure (the existing delegation Procedure untouched, its
  digest unmoved), the Brief its delegation step is bound to, the acceptance
  events those artefacts produce in Nestfolio's committed ledger, and one Case
  proposal document; plus one later local commit carrying whatever the real acts
  record in that ledger; and — only under D-G — the candidate branch itself.
  **Nothing is installed into Nestfolio**: no `package.json` change, no
  dependency, no `node_modules`, no script. No path into either repository is
  encoded in any file in this repository;
- **D-D, the proving harness refuses to be the thing that publishes.**
  `tools/real-consumer/run-real-consumer.mjs` refuses a declared `publish` step
  **unconditionally**, pre-copy and read-only — **the eighth refusal mode**, in
  the family of the fourth through seventh, and **not** an opt-in gate. The
  reason is structural: that runner builds a disposable copy from tracked bytes
  at HEAD with its own **fresh git history**, so a candidate pushed from it would
  carry a history the consumer never had. This resolves ADR-0031 D-P item 1
  **differently from how it was filed**, and ADR-0032 says so;
- **D-E, the arc proof's sixth branch**: `pnpm test:runner-arc` goes from five
  branches to **six**, spawning the runner **unmodified** against a **third
  twin** whose committed declaration carries a publish step. **Red first**, with
  the failure recorded verbatim in ADR-0032;
- **D-F, the dress rehearsal**: before any command reaches `api.github.com`,
  Nestfolio's own committed publishing Procedure runs end to end against the
  loopback provider consumer scenario o already uses, from a disposable full
  clone, recorded verbatim. A **one-off act recorded in the ADR**, not a new
  chain script and not a new opt-in runner;
- **D-G, the real path, in two acts.** **Act one, free:** in Nestfolio's own
  tree, with the packed CLI, the Case is opened from the committed proposal and
  accepted **without** `--may-publish`, and the Run refuses **before the worker
  runs**, naming the missing grant. **Act two, the publish: authorized by Fabio,
  2026-07-28, in his own words, naming the container** — _"voglio che
  l'incremento 24 faccia davvero il push del candidate branch e apra la pull
  request su fabio-vitali/nestfolio"_. It authorizes **exactly one act, once**:
  one candidate branch and one pull request, on `fabio-vitali/nestfolio` and
  nowhere else. It is spent after the hermetic chain is green and after D-F and
  act one. Before performing it, the remote is read: an existing
  `continuity/candidate-*` ref means it has already happened. It does **not**
  lower the floor — the Case is still accepted by hand with `--may-publish`
  naming the container. The push carries **no Continuity credential at all**;
  only the pull request reads `CONTINUITY_GITHUB_PUBLISH_TOKEN`, from a file
  outside both repositories, mode 600, at the moment of use, never echoed and
  never written into any file in either repository;
- **D-H, the front door, opportunistically**: `continuity poll
fabio-vitali/nestfolio` in Nestfolio's own tree, once, before act one.
  **Creating an issue to force the stronger branch is publishing**, and is not
  done;
- **D-I, the accepted-Brief rider**: ADR-0031 deviation 5's gap is closed by
  **extending the snapshot's declared list of application-query inputs** with a
  query over accepted Briefs, on the same footing as the others, so the
  port-surface rule survives intact. The rendered rows obey the twelve wording
  rules; the gap sentence leaves the page. Consumer scenario **q** may gain
  assertions; **a–p stay byte-untouched**;
- **D-J, the record's own weight**: entry 18 is **cut again, with the number it
  would take** — it fires when any command a person runs in an ordinary loop
  exceeds **five seconds** on this repository's real history, or when `studio`
  exceeds **ten**. Re-measured at the end of this increment, recorded beside
  ADR-0031's pair;
- **D-K, the Studio write path — the trigger has FIRED.** Fabio, live,
  2026-07-28: _"I want the Studio to be able to act."_ That is the trigger
  ADR-0031 D-B filed. It is **recorded** here — in
  `docs/engineering/development-loop.md` § "Standing decisions" §3 and in §7's
  table — and **built in increment 25**. **No trigger's wording is rewritten**;
  a fired trigger keeps its words and gains a state. **None of entry 11's
  mechanism is built here**;
- **D-L, the documents, including two sentences that are false as shipped**:
  §6 step 3's claim that the merge and Continuity's own PR are "later observed by
  the next poll as Signals" (the issues source skips every entry carrying
  `pull_request`, by design); and invariant 7's status (never demonstrated, and
  as shipped the poll cannot demonstrate it — filed as a **new §7 entry** with
  its trigger). Invariant 5's "resumable" is recorded in ADR-0032 as a
  discrepancy between the durable invariant list and the product; **the durable
  list is not edited**. §16.2 is re-read for its two remaining rows. Plus §4.6,
  §4.7, §6's header note, §7 entries 7, 11, 12 and 18, §9, the architecture
  document and the README;
- **D-M, the budgets**: **§3 stays at eight nouns plus the Brief.** No new event,
  record, Decision kind, Check, run state, reason code, executor or exit code.
  **No new CLI verb.** One new application query (D-I) and one new refusal mode
  in a development harness that is not the product (D-D). **No contract version
  moves**: envelope **0.7.0**, procedure-definition **0.4.0**, run-explanation
  **0.3.0**, semantic convention **0.3.0**, all four asserted together. **Guards
  stay at fifteen**, guard 1 at **zero exceptions**, guard 9's allowlist at
  **three**, guard 14 untouched;
- **D-N, the proof set**: **no new consumer scenario and no new demo scenario**,
  each cut with its reason. Scenarios stay **a–q** with **a–p byte-untouched**;
  demos stay **A–S** at **nineteen** endings, byte-untouched but for any sentence
  this increment makes false. What carries the proof: the arc proof's sixth
  branch (red first), the dress rehearsal, the free refusal on the real path,
  and — under the authorization — the act itself. **Hermeticity is unchanged:
  `pnpm verify` makes zero external network requests, loopback only**;
- **D-O, self-hosting**: **eleven** facts, no twelfth, with the reason said — a
  real publish against a foreign consumer is not a fact about this repository's
  own records. **Fact eleven is untouched.** This repository's increment-24 Case:
  committed proposal `.continuity/cases/increment-24.case.json` with **eleven**
  conditions, opened with `case open --from`, accepted with the human-floor
  Decision **and without any grant** — this repository publishes nothing — and
  run on the already-accepted `project.increment-is-complete@1.0.0` with its
  bytes and digest untouched. The ADR number derives as increment + 8 → **32**;
- **D-P, what is carried forward**, each with a trigger: the Attention listing;
  the snapshot DTO's schema trigger; the ledger replay baseline, now with two
  measurements and a stated threshold; the two §16.2 rows; reading a real issue;
  the feedback loop, newly filed; and Run resume, recorded as a discrepancy for
  Fabio to settle;
- **ADR-0032**, marking **ADR-0031 Accepted**, and
  `~/continuity-handoffs/inc25-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

> **Superseded on the publishing clause, 2026-07-28, after this increment's work
> was complete.** The first bullet below was written for increment 24, whose
> single authorized act has been performed and is spent. Fabio then **revised the
> standing publishing rule** — see `docs/engineering/development-loop.md`
> § "Standing decisions" § 2, "Publishing, revised 2026-07-28" — which now
> authorizes, in advance and within stated bounds, a `continuity/` branch push, a
> pull request, and an issue on repositories he owns. **The durable rule governs;
> read it, not this bullet.** Everything else in this list stands as written.

- **no push, tag, pull request, issue, comment, review, label, assignee, status
  or check-run write against any real service**, here, in Nestfolio, or anywhere
  — **with exactly one exception, and it is narrow**: D-G act two, **once**,
  against `fabio-vitali/nestfolio`, performed by Continuity itself from inside a
  Run under a Decision that granted it. **The authorization covers one candidate
  branch and one pull request and nothing else** — not `main`, not a tag, not an
  issue, not a comment, not this repository, and not a second attempt;
- **no merge, close, or delete, ever, by any surface.** Guard 14 stands;
- **no act in Nestfolio outside the scope D-C names**: one adoption commit, one
  run-history commit if a Run is recorded, and the authorized candidate branch.
  No rewriting of its history, no touching its nine unpushed commits, no push of
  `main`;
- **no opt-in gate that lets `run-real-consumer.mjs` publish**, and no relaxation
  of its tracked-bytes copy discipline;
- **no HTTP server, socket, port, session, bootstrap token, SSE, websocket or
  poller**, no write path from the browser, no live updates. Entry 11's trigger
  is fired and its state is **recorded** here; **none of its mechanism is built
  here**, and increment 25 is where it lands;
- **no daemon, scheduler surface, installed timer unit, or chooser**, and no
  policy-based auto-run. No timer is installed on any machine;
- **no leases, fences, queues, heartbeats, cancellation states or `run cancel`**;
  no multi-writer concurrency, **no Run resume**, no widening of "one Run at a
  time";
- **no SQLite read model**, no Attention destination, no seventeen-kind taxonomy;
- **no `needs_reconciliation`, `unknown` or `inconclusive`**;
- **no second seam, no ledger conversion**, no rewriting of accepted history;
- **no new noun, event, record, Decision kind, Check, run state, reason code,
  executor or exit code**, and **no schema, envelope or contract version move**.
  No new CLI verb;
- **no reopening of the exit contract (0/1/2/3)** or the declared boundary (TAP
  only); no widening or removal of the frozen `agent` alias;
- **no new allowlist entry in guard 1, ever**, and guard 9's allowlist stays at
  **three**;
- **no change to the `.gitignore` Continuity writes**;
- **no credential in any file, record, log, prompt, commit or chat message**, in
  either repository, at any point;
- **nothing else from the deferral ledger**, and nothing removed from it;
- **the wording guard is binding everywhere, and on the visual surface most of
  all**: the twelve rules in `packages/contracts/src/runtime/studio-wording.ts`
  apply to anything D-I adds, and no view may read as "merged", "reviewed",
  "approved", "shipped", "ready", "safe", "automatic", "autonomous", "done", or
  "Continuity verified this change" beyond exactly what the Checks said.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test`
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — scenarios a–**q**; **a–p byte-untouched**
11. `pnpm test:runner-arc` — **six** branches, green
12. `pnpm guards` — **fifteen** guards, guard 1 at **zero** exceptions, guard 9's
    allowlist still three
13. `pnpm demo` — scenarios A–**S**, **nineteen** endings, byte-untouched
14. report the exact commands and results, plus `git status --short`, the branch,
    what was and was not pushed, and **Nestfolio's exact state and commit count**

Steps 2–13 are `pnpm verify`. It stays hermetic in the sense that matters: **zero
external network requests, loopback only.** `test:live` and `test:real-consumer`
are **not run**: the arc proof is the runner's chain coverage, and this
increment's real acts are more valuable than a repetition of increment 19's. The
acts that do reach a real service are D-H's poll, D-G act one (which reaches
nothing outside the machine), and D-G act two.

### Invariants this increment exercises, and what it does not

State this plainly in every report.

**Exercised: invariants 2, 3, 4 and 6 — and, for the first time in twenty-four
increments, outside a laboratory.** Invariant 2 by a refusal that costs nothing;
invariant 3 by the order in which the candidate comes to exist; invariant 4 in
its strongest form yet, because the effect is irreversible and outside this
machine; invariant 6 by the publish step acting only when every completion
condition is satisfied. Invariants 1, 5, 7 and 8 are untouched.

**Not demonstrated:** Run resume (invariant 5's word "resumable" is in the
durable list above and is **not implemented** — recorded as a discrepancy in
ADR-0032), the feedback loop and its guards (invariant 7 — and as shipped the
poll cannot close it), rescan (invariant 8 is untouched here), semantic scan
suggestions, Context Packs or Areas, escalation, retry, promotion or learning,
HTTP/SSE/MCP, the SQLite read model, OTLP export, multi-writer concurrency. The
grounding Check still verifies quotation only.

**What this increment specifically does not prove.** **A pull request is not a
merge**: what exists on the provider is a candidate a human may merge or close,
and Continuity records neither and can do neither. **No human review is
recorded.** **The feedback loop does not close** — Continuity's own pull request
will not be observed by the next poll, because the poll skips pull requests by
design. **One real act is one real act**: it proves this machine, this
credential, this clock, this provider, on this day. **A person who will not
operate a CLI still cannot operate Continuity** — entry 12's first clause is
still unsatisfied, and closing it is what increment 25 is for.

**No unattended consumer exists.** No timer has ever run.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-25 design session, started with
`Run ~/continuity-handoffs/inc25-design.md`.
