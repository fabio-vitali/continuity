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

## Current phase: Runtime increment 27 — verifying that the change was made

**Replaced wholesale when a human opens the next phase.**

Increment 26 is complete on its branch and ADR-0034 is Accepted. This increment
is **not** a build-order step: build-order step 8 — resuming a delegated Run —
stays queued and this increment records **why it is blocked** rather than
building it (see "Build-order step 8" below). The design outcomes are in
`~/continuity-handoffs/inc27-implement.md` and are recorded in ADR-0035.

**The honest sentence for the whole increment**, said up front and repeated in
the closing report:

> **Continuity has never verified that anything was done.** Every Case it has
> completed was already satisfied before its Run started, and the one real change
> it ever published was judged by a suite the Brief required the change **not**
> to affect — a suite the worker could have edited, in a clone it can write
> anywhere in, with nothing reading the answer. This increment gives a Case a way
> to state a condition about **the change itself** — the first Check that reads
> what the delegated worker actually changed, judged from the runner's own
> observation and never from the worker's account of its own work — and then uses
> it to answer one of the two real asks that have been sitting in Nestfolio's
> Inbox since the poll read them, end to end, from tracker issue to pull request,
> under a completion condition that **was failing when the Case opened**.

**And in the same breath, every time, because it is the honest half of the same
fact:** the new Check reads **where** a change landed, never **what** it says. A
worker that edits exactly the declared file with entirely the wrong content
passes it. Substance still comes from a declared condition that could have
failed, which is the human's to write; scope comes from the Check.

**Three blind spots, named wherever the Check is named.** It cannot see a change
to a **git-ignored** path — the diff is computed with `git add --all`, so a file
the worker _created_ is visible but a path the repository ignores is not, and the
`boundary` observation does not see it either because it compares the
**consumer's** tree and not the clone's; inside the clone, a git-ignored change is
seen by nothing. It sees at most **fifty** paths, and when the list was truncated
it **fails** rather than passing on evidence it never read. And it says nothing
about content.

### Authorized in this phase

The design outcomes D-A through D-Q, resolved in
`~/continuity-handoffs/inc27-implement.md` and recorded in ADR-0035:

- **D-A, what is taken and what is cut.** Taken are the build-order finding
  (D-B), the sentence this increment exists to make false (D-C), the Check
  (D-D), its params and its shape (D-E), where it is refused (D-F), what makes
  the demonstration honest (D-G), the real act (D-H), the Nestfolio scope (D-I),
  an **eighteenth** guard (D-J), a **sixteenth** wording rule (D-K), the budgets
  and the schema moves (D-L), the proof set (D-M), self-hosting (D-N), the
  sentences that stop being true (D-O), invariant 7 brought one step closer and
  still not demonstrated (D-P), and the trade §9 gains (D-Q). **Cut, each with
  the kind of cut it is:** build-order step 8 (**not taken and not dropped** —
  recorded as blocked, its wording untouched); a Check that reads the **content**
  of a change (**refused, no trigger**); requiring a scope condition on every
  publishing Procedure (**refused, no trigger**); a mechanism that notices a
  completion condition which could not have failed (**refused, no trigger, no
  ledger row** — named as a trade in §9 and nowhere else); splitting the Check in
  two (**refused as a shape** — one closed param object, two reason codes); a
  glob or pattern language in the params (**refused as a shape** — path
  **prefixes** only); verifying anything outside the clone (**untouched** — that
  is the `boundary` observation ADR-0025 D-F already records); making a delegated
  worker's tree durable in any form (**refused**, and it is the whole of D-B);
  invariant 7 and §7 entry 19 (**not taken** — its trigger has not fired and it
  is **not owner-fireable**); rescan's change half on a real consumer
  (**deliberately avoided**, so invariant 8 stays whole for a later increment); a
  timer, unattended operation, a daemon, a scheduler surface, a chooser
  (**untouched**, entry 2); resume of any kind (**untouched**); reaping a killed
  Run's orphaned command process group and the publish window §4.3 does not close
  (**both untouched, both still named**). **Nothing is removed from the deferral
  ledger, no trigger's wording is rewritten, and §7 gains no entry**;
- **D-B, build-order step 8 is recorded as blocked, not built.** A later step of
  a delegated Run needs the tree the worker produced, and there are exactly three
  places it could come from: the observed **patch** (an `evidence-reference`,
  refused permanently by ADR-0034 D-A cut 3 and held by guard 17); the **clone**
  kept and found again (`mkdtemp`, never persisted, destroyed with the Run);
  and a **durable git object** written into the consumer's own repository —
  the only source that would be product truth, and refused in the publication
  port's own words. **So step 8 is blocked on a decision Continuity has not
  taken, not on effort.** The finding is appended under step 8 in
  `docs/engineering/development-loop.md` § 3 and recorded in ADR-0035. **Step 8
  is not reworded, not deleted, and not moved.** The consequence, stated
  plainly: a delegated Run is **redone**, not continued, until one of those two
  refusals is reconsidered;
- **D-C, the sentence this increment exists to make false.** For a delegated Run,
  invariant 6's sentence — "Completion follows declared Checks and Proof, not
  command success alone" — is true of the letter and hollow in the part that
  matters. The declared suite runs **in the worker's own tree**; nothing reads
  whether the worker used its write access to that tree; and the conditions of
  the one Case that ever published **could not have failed**;
- **D-D, the Check: `official.change-matches-declared-scope@1.0.0`**, provenance
  `product`, `evidence_source` **`preceding-delegation-diff`** — a **third**
  value in the Check-definition enum. It reads the `changed_paths` the **nearest
  preceding `delegation` step** recorded, whose `producer` is `runner`; it cites
  the diff's own `workspace-diff` evidence reference as Proof and **never reads
  it to decide**; and it **never reads `worker-stdout`, `worker-stderr`, or
  anything the worker said about its own work** — guard 18 holds that. Two reason
  codes, because they are two different facts: **`change-missing`** (a declared
  path that had to change did not) and **`change-out-of-scope`** (a path changed
  that no declared entry admits — the code that fires when a worker edits the
  suite that judges it). A **truncated** change list fails with
  `change-out-of-scope`;
- **D-E, prefixes, not globs; one Check, not two.** `params_schema` is closed:
  **`must_change`** (each entry must match at least one changed path) and
  **`may_change`** (admitted, not required), at least one non-empty. An entry
  ending in `/` matches any path under it; an entry not ending in `/` matches
  that exact path. **No globs, no wildcards, no regex, no negation** — these
  params are reviewed by a human, and a pattern language is a language somebody
  has to learn before they can review what they are approving. The second list is
  an **allow-list** and not a deny-list, for the reason guards 9, 16 and 17 take
  the same shape: **a list refusing by default cannot admit something by
  omission**;
- **D-F, where it is refused: at acceptance, not at run time.** A `check` step
  naming a Check whose `evidence_source` is `preceding-delegation-diff`, in a
  Procedure with **no `delegation` step before it**, is refused when the Procedure
  is accepted, by name, in the shape `assertPublishStepRules` already takes. The
  run-time path stays honest anyway and a unit test says the situation is
  unreachable through the public surface;
- **D-G, what makes the demonstration honest.** The Case this increment opens
  carries at least one completion condition that **was failing at the moment it
  opened** — a declared TAP assertion, written into Nestfolio's existing declared
  suite, red when the Case opens — plus the scope condition, whose `may_change`
  names **not** the test file. A worker that makes the suite pass by editing the
  suite fails with `change-out-of-scope`, and because the publish step is gated on
  `assessCompletion`, **it publishes nothing**. The worker **may** read the
  failing test and **may not** change it;
- **D-H, the real act: one ask, one Case, one pull request.** A read-only tracker
  poll to re-read the issue, then one Case opened from a real tracker Signal, one
  `case accept --may-publish`, one Run through the consumer's own declared coding
  agent, one candidate branch under the `continuity/` namespace and one pull
  request on `fabio-vitali/nestfolio`. **No issue is created.** The completion
  conditions may **not** be weakened to manufacture a pass and the Brief may not
  be rewritten after seeing what the worker did; **one** re-run is permitted and
  needs a **new** `case accept --may-publish`; after two, the failure **is** the
  increment's result;
- **D-I, the Nestfolio scope, named exactly:** one declared TAP assertion added
  to the suite the Profile already binds; one Brief accepted; one Procedure
  accepted — `[delegation → command → check → check → publish]`, `mutating:
true`, publish last; one Case proposal, one Case, one Decision with the publish
  grant, one Run; and local commits in Nestfolio's own tree for those. **No
  declared fact and no command binding moves** — a rescan must propose **no
  change** — so invariant 8's change half stays whole for a later increment.
  Nothing else in Nestfolio is touched; nothing is pushed to its `main` and
  nothing is tagged;
- **D-J, guard 18**: a Check about a delegated change never reads the worker's
  account of it. Two clauses over the module that evaluates the scope Check, on
  guard 16's and guard 17's shape: a short **import allowlist**, and a source
  that names **no** `worker-stdout`, **no** `worker-stderr`, **no**
  `agent_result`, **no** filesystem, **no** path, **no** port surface, **no**
  command runner, **no** publication port and **no** model port. **Guards go to
  eighteen**, guard 1 stays at **zero exceptions**, and guards 9, 14, 15, 16 and
  17 are untouched and none is weakened;
- **D-K, wording rule 16**: a scope Check says **where** a change landed, and
  never that the ask was answered. **Fifteen become sixteen**; no rule is
  deleted, and a rule needing a clause to stay true is amended in place;
- **D-L, the budgets and the schema moves.** **Official Checks 3 → 4**, **reason
  codes 24 → 26**, **boundary guards 17 → 18**, **wording rules 15 → 16**.
  Check-definition schema **0.2.0 → 0.3.0** and semantic convention **0.3.0 →
  0.4.0**, both purely additive. **The event envelope does not move**, and that
  is decided by applying ADR-0025's documented rule as a check rather than
  arguing it: no **current** version-ranged envelope branch reaches
  `reason_code`, so nothing a version bump governs widens — which is also what
  the two previous reason-code additions did (ADR-0035 deviation 1). **No new
  noun, event type, record, Decision kind, run state, executor, exit code, CLI
  verb, application command or application query**;
- **D-M, the proof set**: consumer scenario **t** at the packed CLI with a
  stand-in worker, asserting the pass, the out-of-scope failure with **nothing
  published**, `change-missing`, the truncation rule, the acceptance-time
  refusal, and **the Check's own blindness** — wrong content passes, a
  git-ignored file passes — each with a sentence saying so; `pnpm
test:runner-arc` at **seven** branches; demo scenario **V** and a
  **twenty-second** ending; unit tests in `packages/runtime` and
  `packages/contracts`, at least one written **red first**; `pnpm guards` at
  **eighteen**; `pnpm test:tap` at **eleven** facts; both E2E suites. Scenarios
  a–s and demo scenarios A–U stay **byte-untouched**;
- **D-N, self-hosting: eleven facts, and no twelfth.** This repository's recipe
  is `project.increment-is-complete@1.0.0`, `[command → check]`, with **no
  delegation step**, so the headline capability of this increment **cannot be
  exercised on this repository** — and the product says so instead of inventing a
  Procedure to make it look like it can. A twelfth fact would be vacuously true,
  and an assertion that cannot bite is decoration;
- **D-O, the sentences that stop being true**, each **replaced with what is true
  instead** and none deleted: §6's closing sentence, §4.5's assurance paragraph,
  §6 step 1 and §7 entry 4 on what the workspace diff is for, §4.6's "both
  external writes were performed for real", and the development loop's step 8;
- **D-P, invariant 7 is brought one step closer and is still not demonstrated.**
  A human merging the pull request this increment opens is observed by
  **nothing**: the poll skips every entry carrying `pull_request` by design.
  Entry 19's wording is not touched and it is **not fired**;
- **D-Q, §9 gains one trade**: Continuity verifies the conditions a human
  declared and **cannot tell whether they could have failed** — narrowed where
  the ask is a change, and nowhere else;
- **ADR-0035**, marking **ADR-0034 Accepted**, and
  `~/continuity-handoffs/inc28-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no external act beyond D-H's exact scope**: the read-only tracker poll, one
  candidate branch under the `continuity/` namespace on
  `fabio-vitali/nestfolio`, and one pull request. **No issue is created**, here or
  anywhere;
- **no push of `main`** or any default or protected branch, anywhere; **no
  tagging**, anywhere; **no merge, close, delete, comment, review or label** —
  those are absent from the product and guard 14 keeps them so;
- **nothing on any repository Fabio does not own**, and **this repository is not
  published**: its increment branch keeps no upstream and no tag at its head, and
  a self-hosting fact checks it;
- **no act in Nestfolio beyond D-I's exact scope**, and **no change to any
  declared fact or command binding** — a rescan must propose no change;
- **no weakening of a completion condition to make a real run pass**, and no
  rewriting of the Brief after seeing what the worker did;
- **no Check that reads the content of a change**, no glob or regex in a Check's
  params, and no matching language of any kind;
- **no Check that reads `worker-stdout`, `worker-stderr`, or anything the worker
  said about its own work** — guard 18 is binding;
- **no requirement that a publishing Procedure declare a scope condition**;
- **nothing admitted from the deferral ledger**, **nothing removed from it**, and
  **no trigger's wording rewritten**. §7 gains no entry. Invariant 7 is not built
  and entry 19 is not fired;
- **no resume work of any kind**: no touching of `--resume`, the resume plan
  module, guard 17, or invariant 5's wording — which stands, with the word
  `resumable`;
- **no reconstruction of a delegated workspace**, no kept clone, no ref written
  into any consumer's repository, and **no promotion of an evidence payload to
  product truth**;
- **no new noun, event type, record, Decision kind, run state, executor or exit
  code**, and **no new CLI verb, application command or application query**;
- **no second seam, no ledger conversion, no rewriting of accepted history** —
  every schema move is purely additive and nothing may freeze;
- **no reopening of the exit contract (0/1/2/3)** or the declared boundary (TAP
  only); no widening or removal of the frozen `agent` alias;
- **no new allowlist entry in guard 1, ever**; guards 9, 14, 15, 16 and 17 are not
  weakened;
- **no daemon, no detached process, no timer, no scheduler surface, no chooser**,
  and no policy-based auto-run. **No timer is installed on any machine;**
- **no resume control and no Run started from a browser**; Studio gains no
  control in this increment;
- **no SQLite read model**, no Attention destination, no seventeen-kind taxonomy;
- **no credential in any file, record, log, prompt, commit or chat message.** The
  publish token is read from the environment at the moment of use, in a
  composition root, and never printed;
- **the wording guard is binding everywhere**: the sixteen rules in
  `packages/contracts/src/runtime/studio-wording.ts` apply to every pixel and
  every line this increment adds;
- **no report presenting an invariant as exercised** because the code looks close
  to it. Invariant 6 is exercised in a new form; the form it is **not** exercised
  in — the content of a change — is named every time.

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
10. `pnpm test:consumer` — scenarios a–**t**; **a–s byte-untouched**
11. `pnpm test:runner-arc` — **seven** branches
12. `pnpm guards` — **eighteen** guards, guard 1 at **zero** exceptions
13. `pnpm demo` — scenarios A–**V**, **twenty-two** endings
14. report the exact commands and results, plus `git status --short`, the branch,
    what was and was not pushed, and **Nestfolio's exact state and commit count**

Steps 2–13 are `pnpm verify`, and it stays hermetic in the sense that matters:
**zero external network requests, loopback only.** **Verify by exit code, never
by grepping output.**

`poll:real-tracker` and the real run in D-H are the **only** things in this
increment that reach an external service, they run **after** `pnpm verify` is
green, and they are recorded verbatim. `test:live` and `test:real-consumer` are
**not** run.

### Invariants this increment exercises, and what it does not

State this plainly in every report, and never report an invariant as demonstrated
because the code looks close to it.

**Exercised: invariant 6, in the form it has always claimed and never had for a
delegated Run.** Completion follows a declared Check over Proof about the change
itself, and a Case may now declare a condition a delegated worker cannot satisfy
by leaving things alone or by editing what judges it. Say in the same breath that
the Check reads **where**, never **what**.

**Exercised: invariant 3, for real and end to end for the first time.** A Signal
captured from a real tracker by a real poll, correlated propose-only, carried to a
Case by a human Decision, and never gaining authority anywhere along the way.

**Exercised: invariant 4**, in its ordinary form — the Brief, the Procedure and
the Case each accepted by a human at a terminal, and the publish grant entered
only by `case accept --may-publish`.

**Exercised: invariants 1 and 2**, in their ordinary forms.

**Untouched: invariant 5.** Nothing here touches resume, `--resume`, guard 17 or
the resume plan module. It remains exercised **in part**, and delegated and
publishing Procedures still refuse by name.

**Untouched and still never demonstrated: invariant 7.**

**Untouched: invariant 8**, deliberately: D-I keeps the declaration from moving so
that invariant 8's change half stays whole for a later increment.

**Not demonstrated:** resumption of a delegated or publishing Run (build-order
step 8, now blocked by name), the feedback loop and its guards, rescan's change
half on a real consumer, semantic scan suggestions, Context Packs or Areas,
escalation, retry, promotion or learning, MCP, the SQLite read model, OTLP export,
multi-writer concurrency, cancellation or pause of any kind, and any unattended
operation — **no timer has run on any machine**. The grounding Check still
verifies quotation only. **No Run has ever been started from a browser, and none
can be.**

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-28 design session, started with
`Run ~/continuity-handoffs/inc28-design.md`.
