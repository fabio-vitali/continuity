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

## Current phase: Runtime increment 30 — the pass nobody watched start

**Replaced wholesale when a human opens the next phase.**

Increment 29 is complete on its branch and ADR-0037 records it. This increment is
**not** a build-order step and it is **not a new destination**: it is §6 step 4 —
landed in increment 22 — **used for the first time**. Build-order step 8 —
resuming a delegated Run — stays **blocked** by name, its wording untouched, its
three refused sources recorded in ADR-0035 D-B. The design outcomes are in
`~/continuity-handoffs/inc30-implement.md` and are recorded in ADR-0038.

**The honest sentence for the whole increment**, said up front and repeated in the
closing report:

> **Every command in Continuity was built to be called when nobody is there, and
> nobody has ever called one that way.** The mechanism has been finished since
> increment 22: the writer lock held per transition, a run lock carrying a Run's
> liveness, an interruption rule that rests on evidence, and a publish grant
> bounded to one published candidate so that a schedule can fire as often as it
> likes. All of it was built for a caller that did not exist. This increment
> produces the caller: a line in the operator's own `launchd`, on a real
> repository, firing four times — a poll that sees a real ask, a delegated Run
> that verifies and opens a pull request, the same line again while that Run is
> still executing, and the same line again after the Case has closed. **Nobody
> types any of them, and nobody is watching when they fire.**

**And in the same breath, every time, because it is the honest half of the same
fact:** being unattended changes **nothing** about what Continuity may do, and
that is the entire point — so this increment adds **no field, no surface, no
refusal and no mechanism** to the product. The human floor happens **before** the
line: a person read a Case, accepted it, and granted **one** publication, and then
went away. The scheduler starts work that was already authorized. Continuity still
cannot tell whether anybody was watching, still records `started_by` as whatever
the caller typed, and still says nothing at all about presence — because it cannot
know, and a guess would be a claim. What this increment produces is **observations
and sentences**: three refusals seen on a real machine instead of in a fixture, one
measurement of what a line costs the record, and the paragraphs in §9 that were
written for a caller who had never existed — now confirmed where they were right
and **corrected where they were incomplete**.

**The correction, said plainly because it is the increment's own finding:** §9 says
a timer's _runs_ are bounded by the operator's line and only its _publications_ are
bounded by the product. That is true and it is not the whole truth. **A timer's
writes are the operator's business too.** A poll that finds nothing new is not a
no-op: it appends one `signal.deduplicated` event per open ask, every time it
fires, into a file with no size bound. Nobody had said so.

### Authorized in this phase

The design outcomes D-A through D-S, resolved in
`~/continuity-handoffs/inc30-implement.md` and recorded in ADR-0038:

- **D-A, what is taken and what is cut.** Taken are what the unattended pass is and
  where the human floor sits (D-B), what the record says about a Run nobody watched
  start and the proof that it needs nothing new (D-C), the second firing observed
  rather than argued (D-D), the finding that a line which finds nothing still writes
  and its measurement (D-E), what the operator is told and why no verb is
  unavoidable (D-F), the refusal to design against examined and answered more
  sharply than "no" (D-G), invariant 7's shape unchanged (D-H), why §7 entry 2's
  machinery half does **not** fire (D-I), the budgets and the contracts that do not
  move (D-J), the real act (D-K), the Nestfolio scope and the operator's own files
  (D-L), increment 29's open finding answered (D-M), build-order step 8's fourth
  source looked for (D-N), the proof set (D-O), self-hosting (D-P), the sentences
  that stop being true (D-Q), what stays queued (D-R), and the three trades §9 gains
  (D-S). **Cut, each with the kind of cut it is:** any field, flag, readout or badge
  saying a Run was unattended, automatic, or that nobody was present (**refused,
  with no trigger** — Continuity cannot see whether a person is present, ADR-0030
  D-H refused every proxy by name, and a caller-supplied field would be a second
  unauthenticated claim wearing the shape of a fact); a new CLI verb of any kind,
  including a `doctor`-style readiness check (**refused, with no trigger** — it
  would assert things about the operator's machine Continuity cannot see, and the
  product does not know a schedule exists); a resident process, a daemon, detached
  execution, a queue, a lease, a fence, a heartbeat, any scheduler surface, a
  chooser, and `run cancel` (**untouched** — §7 entry 2's machinery half, whose
  trigger did **not** fire); any file the product installs, reads, or knows about
  outside `.continuity/` (**untouched** — the plist and the wrapper are the
  operator's, outside both repositories); suppressing the `signal.deduplicated`
  event when a poll finds nothing new (**examined and refused as wrong** — the event
  is a fact, and a record silent about an observation is the opposite of this
  product; it becomes a trade in §9); a §7 entry for the ledger's growth under a
  schedule (**not taken, and the reason is recorded** — entries 1 and 18 already
  carry it, with numbers); a re-entrancy refusal stopping a declared command from
  invoking `continuity` (**refused, with no trigger** — defeated by `unset`, and it
  would break a project whose script honestly calls `continuity list`; a trade in
  §9); a rule about how a Case is written, enforced where Cases are authored
  (**refused, with no trigger** — a Case's `intended_outcome` is the human's own
  words); a nineteenth wording rule and any change to `FORBIDDEN_CLAIMS`'s contents
  (**not taken, and the reason is recorded** — the list already carries `runs
itself`, `fully automatic`, `autonomous` and `autonomously`); running this
  repository's own increment-30 Case on the schedule (**cut as a shape** — its
  Procedure has no delegation step and no publish step); any schema move (**refused
  as unnecessary**, and a result rather than an omission); a nineteenth boundary
  guard and a twelfth self-hosting fact (**not taken, each with the reason
  recorded**); build-order step 8 (**not taken and not dropped** — still blocked);
  invariant 7 and §7 entry 19 (**not taken, and not fired**); any Studio control,
  including starting a Run from a browser (**untouched**); any resume work
  (**untouched**); and any refusal, warning or hint that a Profile or a fact in it
  may be out of date (**untouched**). **Nothing is admitted from the deferral
  ledger, nothing is removed from it, no trigger's wording is rewritten, and §7
  gains no entry**;
- **D-B, what the unattended pass is, and where the human floor sits.** Exactly one
  part of Flow 1 cannot be unattended, and it is not a defect: invariant 4's per-run
  Decision and the `--may-publish` grant are human acts, and they happen **before**
  the line fires. A timer confers no Continuity authority. `continuity poll` exits
  **0** whenever the read succeeded, including when it found nothing new; `continuity
run start` needs a Case and a Procedure and **nothing in this product chooses
  them**. One precision that matters: "the refusal appended nothing" is **false as
  usually stated** — `withWriteSession` sweeps abandoned Runs **before** the body,
  so every ledger-delta assertion says **nothing beyond the sweep it was owed**;
- **D-C, what the record says about a Run no human watched start — and the proof.**
  **No new field, and no new surface**, proven by walking the schemas: `run.schema.json`
  has **one** field about who — `started_by`, a free string — and is
  `additionalProperties: false`; `decision.schema.json` has `actor` and
  `requested_by`; the envelope carries `actor`; the CLI's default is
  `human:${username}` and `--actor` replaces it; and **wording rule 12 already
  renders it with its qualification**. A presence field could only be derived from a
  proxy (ADR-0030 D-H refused every one by name) or supplied by the caller (a second
  unauthenticated claim in the shape of a fact). What the increment says instead is a
  sentence in the README, not a field;
- **D-D, the second firing, observed rather than argued.** Three refusals, each
  judged by **exit code** and **ledger delta** and never by reading text: a second
  `run start` while a Run is live → the **run lock**, exit **3**, nothing beyond the
  sweep; a `run start` after the Case completed → `startRun`'s `lifecycle !== 'open'`
  refusal, exit **2**, nothing beyond the sweep; a `run start` whose grant is spent →
  `preflightPublish`, exit **2**, nothing at all. The third may not be reachable on
  the real schedule, and **that is not a licence to stage it**;
- **D-E, a line that finds nothing still writes.** `pollTracker` calls
  `submitSignal` once per observed issue, and `captureSignal` returns a
  `signal.deduplicated` **event** for a fingerprint the ledger already holds. So a
  poll of an unchanged tracker with _N_ open issues appends **_N_ events in _N_
  transitions**, replays the ledger _N_ times, and reports "recorded 0, remembered
  N", every time it fires, into a file with **no size bound**. **Nothing is changed
  about it** — the event is a fact and it is what makes deduplication auditable — and
  the measurement is taken and recorded against §7 entries **1** and **18**. **§7
  gains no entry**: finding that an entry already covers a new pressure is a result;
- **D-F, what the operator is told before they write the line.** A documentation
  gap, filled on surfaces that already exist. README § "Run it on a timer" gains: the
  Run half of the line, with what it prints forever after the Case closes and that
  **the operator deletes their own line**; the credential under a scheduler, which
  has no shell; what each command does when it finds nothing, including that a poll
  **writes**; and `--actor`, with rule 12's qualification in the same sentence. **No
  new verb**, and the proof that none is unavoidable;
- **D-G, the refusal to design against, examined.** Four things are structural and
  the ADR proves each by pointing at the code: the publish grant enters only by a
  human typing `case accept --may-publish`; no executor accepts an artefact; the
  poll's module cannot reach anything that opens, accepts or authorizes; Studio's one
  act carries no grant. **And then the part that is not "no":** a `command` step runs
  the project's own script **by name**, its body is unreviewed, its environment holds
  `PATH` and `HOME`, and since **C3** the writer lock is free while a step executes —
  so a declared script calling `continuity case accept … --may-publish` would
  **succeed**. It grants **nothing that was not already available** to a process
  running as the operator; what the timer removes is the only thing that was ever
  watching it. **No mechanism is built**, because a marker a script can `unset` is
  theatre. It goes into §9 as a trade, and **§7 gains no entry**;
- **D-H, invariant 7's shape does not change.** There is **no producer of feedback
  Signals at all**; the issues source skips every entry carrying `pull_request`; a
  merge is a human act nothing observes. §7 entry 19's trigger has **not** fired and
  is **not owner-fireable**. No report may present invariant 7 as exercised;
- **D-I, §7 entry 2's machinery half does not fire.** Its trigger, verbatim and
  unchanged: _a user blocked by the lock during a real run, or two runs genuinely
  needing to execute concurrently._ Firing 2b is a scheduled `run start` refused by
  the **run lock**, and **nobody was blocked from doing anything they needed** —
  ordinary commands were not blocked, which is what C3 bought. **The observation is
  recorded as evidence _against_ firing.** Entry 2's row gains a **status** sentence
  only; no trigger's wording moves;
- **D-J, the budgets, and the contracts that do not move.** Nouns, event types,
  official Checks, reason codes, executors, exit codes, **boundary guards
  (eighteen)**, **wording rules (eighteen)**, **§7 entries (twenty)**, CLI verbs,
  flags, application commands and application queries are all **unchanged**. Provider
  **write** operations stay **2** and **both are performed**; provider **read**
  operations stay **4** and are performed. **Every contract version stays exactly
  where it is**: event envelope 0.9.0, run explanation 0.5.0, profile diff 0.1.0,
  project profile 0.1.0, profile proposal 0.1.0, Check definition 0.3.0, semantic
  convention 0.4.0, Procedure definition 0.4.0. **`pnpm contracts:check` with no
  version moved is itself the assertion**;
- **D-K, the real act: Flow 1, unattended, in four firings.** Performed once,
  deliberately, after `pnpm verify` is green by exit code, and recorded verbatim. The
  ask is filed from Nestfolio's own `docs/backlog/` under five selection bounds, or —
  if none satisfies all five — from the bounded remainder of issue #43. The
  operator's own scheduler is a `launchd` user LaunchAgent, a wrapper script and a
  durably installed packed artefact, **all three outside both repositories**. The
  ladder: firing 1, the poll; the human-floor artefacts accepted at a terminal;
  firings 2 and 2b; firing 3; teardown and proof of absence. **Every break is
  recorded verbatim, the wrapper is fixed and never the product, and no attended run
  is ever described as unattended;**
- **D-L, the Nestfolio scope, named exactly:** one issue created; one TAP assertion
  added to `tests/continuity-level-1.test.mjs`, red when written; one Brief; one
  Procedure version naming it; one Case proposal; the ledger the four firings write;
  the files the worker changed; one candidate branch and one pull request; local
  commits in Nestfolio's own tree. Explicitly **not** in scope: the increment-27 red
  assertion, PRs #44 and #45, issues #42 and #43, any provider write beyond the
  branch, the pull request and the one issue, and `docs/superpowers/`. **No path into
  either repository reaches a tracked file of this repository**, in ADR-0038 or in
  any recorded log — placeholders, as the README already uses;
- **D-M, increment 29's open finding, answered.** `FORBIDDEN_CLAIMS`'s claimed
  property — that no record can contain one of its phrases — is **false**, and this
  increment would repeat it. Taken in the minimal form: the module's comment states
  the **true** property (the rules constrain a surface's **own words**, and asserting
  the list over a whole artefact is legitimate exactly when every word in it is the
  product's own); one test beside the list pins the truth from this repository's own
  committed Case proposals; and `packages/core/src/studio.test.ts`'s whole-snapshot
  assertion keeps its shape and gains one sentence saying why it is legitimate there.
  **No nineteenth wording rule, no change to the list's contents, and no new guard**;
- **D-N, build-order step 8's fourth source: looked for, not found.** Two near-misses
  named rather than left implied — a durable object store outside the consumer's
  repository, which **is §7 entry 1** with its trigger unfired, and the candidate the
  Run already pushed, which exists only after the last step. `--diff-out`'s file
  collapses into the first refused source. **Step 8's wording is untouched, it stays
  blocked, and a delegated Run is redone rather than continued;**
- **D-O, the proof set.** **Consumer scenario `w`** — "the line that finds nothing" —
  at the packed CLI, hermetic, in six parts: a poll of an unchanged tracker exits 0,
  reports `recorded 0`, and appends exactly one `signal.deduplicated` per open issue;
  a second `run start` while a Run is live exits 3 with nothing beyond the sweep; a
  `run start` on a completed Case exits 2; a `run start` whose grant is spent exits 2
  at the preflight with the provider written to not at all; `--actor schedule:launchd`
  is carried **verbatim** and every surface showing it carries rule 12's
  qualification; and the consumer's tree holds **nothing but `.continuity/`**.
  Scenarios `a`–`v` stay **byte-untouched** and assertions rise from **662**. **Demo
  scenario `Y`** — "nobody was there" — endings to **twenty-five**, with **A–X
  byte-untouched**. **Unit tests** for D-M's corrected property. **`pnpm
contracts:check`** with **no version moved**. **`pnpm guards`** — eighteen, guard
  1 at **zero** exceptions. **`pnpm test:tap`** — **eleven** facts. **`pnpm
test:runner-arc`** stays at seven branches and 65 assertions, and the reason is
  recorded rather than left as a silence. And **the real act**, recorded verbatim.
  **What it does not prove**, said in every report: one machine, one operator, one
  scheduler, one repository, one day — and **invariant 7 not at all**;
- **D-P, self-hosting: eleven facts, no twelfth.** This repository's own increment-30
  Case, opened with `case open --from`, accepted **at a terminal** by a human, and
  run on `project.increment-is-complete@1.0.0`, `[command → check]`, bytes and digest
  untouched. Nothing this increment adds is a fact Continuity can decide about
  **this** repository, and D-M's property is pinned **where the list lives**. **This
  repository's own Case is run at a terminal, deliberately** — its Procedure has no
  delegation step and no publish step — and the report says so in the same breath as
  the headline;
- **D-Q, the sentences that stop being true**, each **replaced with what is true
  instead** and **none deleted**: "no timer has ever run on any machine", in the phase
  section and in a **dated appended note** under ADR-0030's Consequences; §4.6's
  unattended-caller clause; §4.7's poll paragraph, which gains D-E's fact; §6 step
  4's bullet; §6's closing paragraphs; §7 entry 2's row, a **status** sentence only;
  §9's three trades; **§4.2, re-read and needing nothing**, which is a result; the
  README section; `studio-wording.ts`; and **two dated appended notes on ADR-0037**,
  which is **not rewritten**;
- **D-R, what stays queued:** build-order step 8, **blocked**; invariant 7 / §7 entry
  19, **not fired** and **not owner-fireable**; §7 entry 2's machinery half, whose
  trigger did not fire and against which this pass is evidence; §7 entries 1 and 18,
  measured and **neither fired**; §7 entry 20; every Studio control beyond the one
  ADR-0033 landed, including starting a Run from a browser — **this increment is not
  that increment**; and semantic scan suggestions;
- **D-S, §9 gains three trades**: a timer's **writes** are the operator's business
  too; **a declared command is not Continuity**, and since C3 the door it walks
  through is open — granting nothing a process running as the operator did not
  already have, and removing the only thing that ever watched it; and **an unattended
  Run says everything to nobody**, because the record is complete and the prose that
  qualified it was written for a reader who was not there;
- **ADR-0038**, marking **ADR-0037 Accepted**, and
  `~/continuity-handoffs/inc31-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no act in Nestfolio beyond D-L's exact scope**, and **no act on any repository
  Fabio does not own**;
- **no push of `main`** or any default or protected branch, anywhere; **no tag**;
  **no merge, close, delete, comment, review or label**, which are absent from the
  product and which guard 14 keeps absent; **no provider write beyond the two the
  port declares plus the one issue** the development loop authorises;
- **this repository is not published.** Its increment branch keeps no upstream and no
  tag at its head, and a self-hosting fact checks it;
- **no change to Continuity in order to make a scheduler work.** That is a
  design-level conflict and stops the session;
- **no file the product installs, writes or reads outside `.continuity/`**, ever. The
  plist, the wrapper, the install directory and the log are the **operator's**, live
  outside both repositories, and are removed at teardown;
- **no path into either repository written into any tracked file of this
  repository**, including in ADR-0038. Placeholders, as the README already uses;
- **no credential in the plist, the crontab, the wrapper's source, the ledger, a
  Profile, a log, a prompt, an agent's environment, or any tracked file.** Read at the
  moment of use, from `~/.config/continuity/`, and nowhere else;
- **no schema move of any kind.** Every contract version stays where it is. A session
  that believes one is needed has a **design-level conflict** and stops;
- **no new noun, event type, record, Decision kind, run state, executor, exit code,
  reason code or official Check**, and **no new CLI verb, flag, application command or
  application query**;
- **no field, flag, badge or sentence claiming a Run was unattended, automatic, or
  that nobody was present**, on any surface, at any verbosity;
- **no daemon, no resident process, no detached execution, no queue, no lease, no
  fence, no heartbeat, no scheduler surface, no chooser, and no `run cancel`.** §7
  entry 2's machinery half keeps its observed trigger, **unchanged and unfired**;
- **no policy-based auto-run, and no weakening of invariant 4.** A mutating Run still
  requires the human confirmation that happened before the line fired;
- **no Studio control of any kind**, and **no starting a Run from a browser** — its
  trigger is _"the increment in which a resident process exists"_ and this increment
  must not become that increment by accident;
- **no resume work of any kind**: build-order step 8 stays blocked, its wording
  untouched, and invariant 5 keeps the word `resumable`;
- **no refusal, warning or hint that a Profile or a fact in it may be out of date**,
  on any surface;
- **no weakening of a completion condition** to make a real run pass, **no widening of
  `may_change` after seeing a diff**, and **no rewriting of a Brief after seeing what a
  worker did**;
- **no editing of Nestfolio's increment-27 red assertion**, and no touching of PRs #44
  and #45;
- **no raising of the fifty-path cap** (ADR-0036 D-L), and no scope condition declared
  over a list nobody can read;
- **no nineteenth boundary guard, no nineteenth wording rule, and no change to
  `FORBIDDEN_CLAIMS`'s contents**. **No new allowlist entry in guard 1, ever**;
- **nothing admitted from the deferral ledger, nothing removed from it, and no
  existing trigger's wording rewritten.** §7 gains no entry;
- **no rewriting of ADR-0030 or ADR-0037** or any other ADR. Both are **appended to**,
  with dated notes, and nothing in either is deleted or reworded;
- **no reopening of the exit contract (0/1/2/3)** or the declared boundary (TAP only);
  no widening or removal of the frozen `agent` alias;
- **no SQLite read model**, no Attention destination, no seventeen-kind taxonomy;
- **the wording guard is binding everywhere**: the **eighteen** rules in
  `packages/contracts/src/runtime/studio-wording.ts` apply to every pixel and every
  line this increment adds — and `runs itself`, `fully automatic`, `autonomous` and
  `autonomously` are on the list for exactly this increment's subject;
- **no report presenting an invariant as exercised** because the code looks close to
  it, and **no report describing an attended run as unattended**. If the pass had to
  be helped by a human hand at any point, the report says where and how.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check` — **no version moved**, which is itself an assertion
6. `pnpm test`
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build`
9. `pnpm test:e2e` — both suites; the file-mode config still has **no `webServer`**
10. `pnpm test:consumer` — scenarios a–**w**; **a–v byte-untouched**
11. `pnpm test:runner-arc` — **seven** branches, unchanged
12. `pnpm guards` — **eighteen** guards, guard 1 at **zero** exceptions
13. `pnpm demo` — scenarios A–**Y**, **twenty-five** endings
14. report the exact commands and their **exit codes**, plus `git status --short`, the
    branch, what was and was not pushed, and **Nestfolio's exact state and commit
    count**

Steps 2–13 are `pnpm verify`, and **it stays hermetic in the sense that matters:
zero external network requests, loopback only.** The real act in D-K is deliberately
outside it and does reach the provider. **Verify by exit code, never by grepping
output.**

`test:live`, `test:real-consumer` and `poll:real-tracker` are **not** run: the poll in
this increment is a scheduled line, not a harness, and running the harness version
would blur the one thing the increment is trying to show.

### Invariants this increment exercises, and what it does not

State this plainly in every report, and never report an invariant as demonstrated
because the code looks close to it.

**Exercised: invariant 4**, in the form that is the whole point here — a mutating Run
required human confirmation, and it **got it before the line fired**. A person
accepted the Case, granted **one** publication in words, and then was absent while the
work happened. The floor did not move; it moved **earlier**, which is where it always
was.

**Exercised: invariants 1, 2, 3 and 6**, in their ordinary forms, in the consumer: a
Case is the object, only the Case Engine accepts transitions, a polled Signal carried
no authority and proposed only, and completion followed the declared Checks rather
than command success.

**Exercised: invariant 8's stability half**, on both repositories, as it is on every
run.

**Untouched: invariant 5.** Nothing here touches resume, `--resume`, guard 17 or the
resume plan module. It remains exercised **in part**; delegated and publishing
Procedures still refuse by name, and build-order step 8 is still blocked.

**Untouched and still never demonstrated: invariant 7.** §7 entry 19's trigger has not
fired and is not owner-fireable.

**Not demonstrated:** resumption of a delegated or publishing Run; the feedback loop
and its guards; semantic scan suggestions; Context Packs or Areas; escalation, retry,
promotion or learning; MCP; the SQLite read model; OTLP export; multi-writer
concurrency; cancellation or pause of any kind; **two Runs executing at once**; and
anything at all about a provider other than GitHub, a second consumer, a second
machine or a second day. **No Run has ever been started from a browser, and none
can be.** The grounding Check still verifies quotation only.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the next
operation is the increment-31 design session, started with
`Run ~/continuity-handoffs/inc31-design.md`.
