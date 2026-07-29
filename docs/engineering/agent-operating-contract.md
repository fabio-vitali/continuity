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

## Current phase: Runtime increment 29 — the declaration moved

**Replaced wholesale when a human opens the next phase.**

Increment 28 is complete on its branch and ADR-0036 records it. This increment is
**not** a build-order step: build-order step 8 — resuming a delegated Run — stays
**blocked** by name, its wording untouched, its three refused sources recorded in
ADR-0035 D-B. What this increment is: the invariant that four increments in a row
deliberately kept whole, finally exercised. The design outcomes are in
`~/continuity-handoffs/inc29-implement.md` and are recorded in ADR-0037.

**The honest sentence for the whole increment**, said up front and repeated in the
closing report:

> **Continuity's picture of a project is a record, not a gate — and the product
> has never said which.** A Project Profile holds two kinds of thing that look
> identical on screen. Its **facts** are what a deterministic scan read in the
> project's own declaration at the moment a person accepted them: they are a
> **record**, and by the time a rescan shows one moving, the project has already
> changed. Its **bound commands** are **authority**: they are what a Run executes,
> resolved **by name** at the moment the Run starts, under Procedures a human
> accepted earlier and will not be asked about again. So accepting a rescan diff
> means two different things depending on which moved — and the review a person
> accepts on says neither. This increment makes it say both, and it makes
> **invariant 8's change half happen on a real consumer for the first time in
> twenty-nine increments**: `fabio-vitali/nestfolio`'s own declaration moves, the
> rescan proposes the diff, a human reads it and accepts it, and the accepted
> Profile is now different.

**And in the same breath, every time, because it is the honest half of the same
fact:** nothing here notices. A Profile's facts go stale the moment a project
edits a script, and Continuity keeps running that script **by name**, under the
old acceptance, without a refusal and without a word — because the bound command
is a name, and what that name does is the project's own business. The rescan is
the only thing that ever looks, and only when a human types `continuity init`.
**This increment adds no watcher, no timer, no refusal and no gate.** It adds two
sentences to a review and does the thing for real once. A person who accepts a
fact diff has authorized nothing; a person who accepts a binding diff has changed
what four already-accepted Procedures will run. **Saying so verifies nothing
new.**

### Authorized in this phase

The design outcomes D-A through D-R, resolved in
`~/continuity-handoffs/inc29-implement.md` and recorded in ADR-0037:

- **D-A, what is taken and what is cut.** Taken are the finding stated exactly
  (D-B), the second finding the design made by reading the spec (D-C), what the
  review says and the one function that says it (D-D), where it is said (D-E), an
  **eighteenth** wording rule with no rule amended (D-F), the budgets and the
  contracts that **do not move** (D-G), the real act (D-H), the Nestfolio scope
  (D-I), where the refusal is structural (D-J), whether a rescan may run inside a
  Run (D-K), the proof that a superseding acceptance needs **no new surface**
  (D-L), §7's twentieth entry and the flag that is not built (D-M), the proof set
  (D-N), self-hosting (D-O), the sentences that stop being true (D-P), what stays
  queued (D-Q), and the trades §9 gains (D-R). **Cut, each with the kind of cut it
  is:** a refusal, a warning, or any surface saying a Profile's facts may be out of
  date (**refused, with no trigger** — Continuity cannot know whether a declaration
  moved without re-reading it, and re-reading it **is** the rescan); a
  `--unbind-command` flag (**refused, and filed with a trigger** — §7 entry 20);
  naming, in the review, which accepted Procedures reference a moved binding (**cut
  as a shape** — a list would be wrong the moment a Procedure is accepted after the
  review, and building it would make the recovery path depend on artefacts it is
  not reviewing); changing how `diffLines` pairs facts (**examined and refused as
  unfounded** — the paired line prints both sources, and requiring the same source
  would make the real act's own diff read as an unrelated removal plus addition); a
  Run in Nestfolio after the acceptance (**cut as a shape** — it would open a Case
  to demonstrate a mechanism, the exact shape ADR-0035 D-O criticised); an
  `--expect-digest`-style flag closing the review→accept window (**refused, no
  trigger** — named as a trade in §9); a gate requiring that a person ran `init`
  before `init --accept` (**refused, no trigger** — it is theatre); any schema move
  (**refused as unnecessary**, and a result rather than an omission — everything
  added is derived); a twelfth self-hosting fact (**not taken, and the reason is
  recorded** — D-O); a nineteenth boundary guard (**not taken, and the reason is
  recorded** — D-G); build-order step 8 (**not taken and not dropped** — still
  blocked, its wording untouched); invariant 7 and §7 entry 19 (**not taken, and
  not fired**); a timer, unattended operation, a daemon, a scheduler surface, a
  chooser (**untouched**, entry 2); resume of any kind (**untouched**); any Studio
  control (**untouched** — Studio gains one static note and no control).
  **Nothing is removed from the deferral ledger, no trigger's wording is
  rewritten, and §7 gains exactly one entry**;
- **D-B, the finding, stated exactly.** A `ProfileDiff` carries two registers that
  answer different questions. **`facts`** are what the deterministic scanner
  **read**, and nothing at Run time ever reads one: a fact is a **record** of what
  the declaration held when a person accepted it. **`commands`** are what a Run
  **executes**: `startRunCommand` resolves every `command_ref` and `worker_ref`
  against the **currently accepted** Profile at the moment the Run starts, so a
  binding is **authority**. The asymmetry nobody had named: a fact moves because
  the **project** moved; a binding moves because a **person asked**, or because the
  project changed the package manager it declares — the one tree change that
  reaches an `argv`, because `argv` is `[...packageManagerRunPrefix, scriptName]`
  and nothing else in the tree is in it. **The load-bearing consequence:** a
  project can change what its declared test command actually **does**, arbitrarily,
  and Continuity will run the new thing under the old acceptance — `profile.json`'s
  bytes did not move, `assertCommandRefsBound` checks **names**, and the executor
  runs `spec.argv`. **And a third thing follows:** accepting a **binding** diff
  changes what an already-accepted Procedure will execute **without that Procedure
  being re-reviewed**. What Continuity must **not** say is that anything is stale:
  rule 11's phrase list already forbids the four phrases such a claim compresses
  into. **Invariant 8's words are true today and stay exactly as they are**;
- **D-C, the second finding: there are three approvals, and the spec lists two.**
  Core spec §4.3 opens _"Two approvals exist, both already shipped"_. **There are
  three.** Accepting a Project Profile is a recorded approval with its own Decision
  kind (`profile-change`), its own validated reason code, its own
  supersession-by-id, and its own binding mechanism — the digest recomputed at
  every load, and since ADR-0024 D-F the acceptance event carrying the Profile's
  own canonical bytes, so **every superseded version stays reconstructible
  forever**. The document that says what this product's approvals are does not list
  the approval invariant 8 is about, which is a plausible structural reason its
  change half stayed unexercised for four increments. The correction is additive:
  §4.3 names three approvals and nothing is deleted;
- **D-D, what the review says, and the one function that says it.** **One
  function**, in `packages/core/src/profile-diff.ts`, beside `summarizeProfileDiff`
  and `describeBoundChanges`, taking a `ProfileDiff` and returning the lines; two
  surfaces call it. Per register, and only for the registers that moved: **facts
  moved** → accepting changes **the record** and does not change what Continuity
  runs, which is run by **name**; **bindings moved** → accepting changes what
  **every accepted Procedure that names them** will execute at the next Run, and
  **no Procedure is re-accepted, and none has to be**; **a binding was removed** →
  any Procedure naming it refuses to start, by name, before anything runs — and
  this branch is **unreachable through the public surface today**, said in the code
  with the reason and covered by a unit test; **nothing moved** → nothing.
  `RESCAN_HONEST_LIMIT` gains its converse clause. **The sentences are derived and
  never recorded** — ADR-0036 D-D's rule applies unchanged, and no prose is added
  to the Decision summary;
- **D-E, where it is said.** Three surfaces. The **rescan review**
  (`renderRescan`'s changed branch, after `diffLines` and before the accept line);
  the **accept readout** (`cli.ts` case `'init'`, the superseding branch, same
  function, same words, past tense, **never a second phrasing**); and **Studio's
  Project page** — **one static note**, which must be static because Studio renders
  the **accepted** Profile and never a diff, and because `apps/studio/src` imports
  only types, which erase. **`renderProposal` gains nothing**, and that is a
  decision: a first acceptance changes nothing;
- **D-F, wording rule 18, and the rules that need nothing.** **Seventeen become
  eighteen**, and no rule is deleted or amended: a Profile review says which
  register moved and what accepting it does, never that a Profile or a fact in it is
  stale, never which Procedures those are, and never that a bound command's script
  still does what a fact says. **Rules 2, 3, 6, 7, 10, 11, 16 and 17 were re-read
  and need nothing** — rule 11's phrase list already carries `up to date`, `out of
date`, `needs rebase` and `in sync`, added by increment 28, and they are exactly
  the four words a Profile renderer would reach for, so the list gains **nothing**.
  Finding that a rule already covers a new surface is a result;
- **D-G, the budgets, and the contracts that do not move.** Nouns, event types,
  official Checks, reason codes, executors, exit codes, **boundary guards
  (eighteen)**, CLI verbs, flags, application commands and application queries are
  all **unchanged**. **Wording rules 17 → 18.** **§7 entries 19 → 20.** Provider
  **write** operations stay **2** and provider **read** operations stay **4**, and
  **none of either is performed**. **Every contract version stays exactly where it
  is**: event envelope 0.9.0, run explanation 0.5.0, profile diff 0.1.0, project
  profile 0.1.0, profile proposal 0.1.0, Check definition 0.3.0, semantic
  convention 0.4.0, Procedure definition 0.4.0. No ledger is touched, no seam is
  added, self-hosting fact eleven's seam count stays at **one**. That is the
  increment's quiet evidence: a surface that needed a schema move to tell the truth
  about a diff would have meant the diff was recording the wrong things;
- **D-H, the real act: Nestfolio's declaration moves.** One tree change, one
  review, one acceptance. **No Signal, no Case, no Run, no Brief, no Procedure, no
  push, no pull request, no issue, no tag — and no network request of any kind.**
  The CLI is the packed artefact installed as a sidecar in temporary space and
  invoked against Nestfolio's tree from outside it. Two script keys are renamed in
  `package.json` — `test:continuity-level1` → `test:continuity` and
  `test:continuity-level1:tap` → `test:continuity:tap` — because the suite they
  name now carries two assertions that are not about level 1, which is motivation
  **observed in the repository, not invented**. The recorded sequence, verbatim in
  the ADR: baseline `init` (_"no change"_); the rename, committed in Nestfolio's own
  tree (**commit 1**); the **scanner refusal reported as the diff it is**, on a real
  consumer for the first time, writing nothing; the diff under
  `--test-script test:continuity:tap`, carrying **both registers in one review**; the
  acceptance under `--reason reviewed-and-accepted`, superseding
  **`prof-b8cc6c97b28d`**, ledger **93 → 95** events; `init` again (_"no change"_);
  and the acceptance committed (**commit 2**). Nestfolio goes **4200 → 4202**
  commits. **Two commits, not one**, and the split is the honesty;
- **D-I, the Nestfolio scope, named exactly:** two script keys renamed in
  `package.json`; `.continuity/profile.json` rewritten by the acceptance;
  `.continuity/ledger/events.jsonl` appended by the acceptance (two events); **two
  local commits** in Nestfolio's own tree. Explicitly **not** in scope: any other
  file; the test file's name or contents; **the increment-27 red assertion, which is
  not touched**; any Signal, Case, Brief, Procedure, Decision or Run; `continuity
poll`; any push, tag, pull request, issue, merge, comment, review, label or
  branch; and **any read of any provider**;
- **D-J, the refusal to design against, and where it is structural.** "Propose,
  never apply" is structural rather than careful, and the ADR proves each by
  pointing at the code: `previewProfile` has **no write path at all**; the only
  writer is `acceptProfileProposal`, reachable only from `init --accept`, which
  refuses without a validated reason code; `acceptProfile` refuses three things;
  the comparison basis must itself be the accepted content; an unchanged proposal
  is an honest no-op decided by **content**; and Studio cannot accept a Profile,
  the refusal being **filed** under §7 entry 11 with its wording untouched. **And
  one honest exception, named rather than hidden**: `requireAcceptedProfile`'s
  interrupted-acceptance completion rewrites `profile.json` **without the writer
  lock** (ADR-0026 D-C, F3), bounded to bytes an acceptance event already pinned;
- **D-K, whether a rescan may run inside a Run — no, and what that costs.** Three
  independent things say so: no executor accepts an artefact; nothing in this
  product spawns `continuity`; and an acceptance is invariant 8's _reviewed_. **The
  cost, stated plainly: nothing in the product ever notices that a declaration
  moved.** And one thing already free, which is why §7 gains nothing for it: a
  rescan writes nothing, so an operator's own `cron` line running `continuity init`
  is already a drift monitor that cannot act;
- **D-L, what happens to everything the old acceptance pinned — the proof.** **No
  new surface**, proven rather than expected: no Run cites a Profile (`run.schema.json`
  has no profile field and never had one); every command step records the `argv` it
  ran; every superseded Profile is reconstructible whole; no Decision is
  invalidated; no Check result binds a Profile. **Therefore nothing in the record
  becomes false when a Profile is superseded, and there is nothing for a surface to
  say.** The trade this produces goes in §9: no surface can answer "which Profile
  version was in force when Run X ran", and **nothing derives it, deliberately**;
- **D-M, revoking a binding: §7 gains entry 20, and no flag is built.** ADR-0016's
  own review prompt — unanswered for twenty-one increments — is answered **no**, and
  stops being a review prompt: `previewProfile` computes `bindCommands` as the
  **union** of every accepted binding and anything typed, and the scanner refuses a
  name the manifest does not declare, so once accepted a binding can be removed
  only by the project deleting the script. Two consequences: `diffCommands`'s
  `removed` branch is **unreachable through the public surface**, and there is a
  concrete dead end — a project that bound `lint` and later wants `lint` to be its
  **test** binding is refused and cannot unbind it. Entry 20's trigger: the first
  operator who wants Continuity to stop being able to run a command whose script
  the project is keeping; **or** the first project that must make an already-bound
  script its test binding. The `removed` shape stays exactly as it is, and the code
  says the branch is unreachable and why;
- **D-N, the proof set:** **consumer scenario `v`** — "the body moved, and the
  binding did not" — at the packed CLI, hermetic, in seven parts: onboard and verify
  green; **the project changes what the bound script does** and nothing refuses, the
  recorded `action` byte-identical and the Case blocking on the named Check; the
  rescan proposing a **fact** diff and **no command diff**, asserted as an absence;
  the review saying which register moved and **not** saying the Profile is stale,
  asserted against rule 11's phrase list; a superseding acceptance whose new
  Profile's `commands` are **byte-identical** to the previous one's; then the other
  register, a reviewed bound moving and a Run's recorded step carrying the new
  bound; and **the real act's exact path, hermetically** — the bound script renamed,
  the refusal reported as the diff, `--test-script` rebinding, a command change
  beside a `test-command` fact whose value is unchanged and whose **source** moved.
  Assertions rise from **625**, and **scenarios `a`–`u` stay byte-untouched**.
  **`pnpm test:runner-arc` stays at seven branches and 65 assertions**, and the
  reason is recorded rather than left as a silence. **Demo scenario `X`**, endings
  to **twenty-four**; demo scenarios **A–W stay byte-untouched**. **Unit tests** for
  the new function in every state including the unreachable `removed` branch, the
  honest limit's new clause, and rule 18 over both renders with every forbidden
  phrase asserted absent. **Component and end-to-end tests** for Studio's note, with
  rule 11 re-run over the page. **`pnpm guards`** — eighteen, guard 1 at zero
  exceptions. **`pnpm test:tap`** — eleven facts. **`pnpm contracts:check`** with
  **no version moved**, which is itself the assertion. And **the real act**, recorded
  verbatim;
- **D-O, self-hosting: eleven facts, and no twelfth.** This repository's own
  increment-29 Case, opened with `case open --from`, accepted at a terminal, and
  verified by `project.increment-is-complete@1.0.0`, `[command → check]`. The
  **stability** half of invariant 8 is already asserted here on every run by one of
  the eleven; the **change** half cannot be asserted here without moving this
  repository's declaration for no reason, which is staging a change to manufacture
  an assertion and is refused by name (ADR-0036 D-N). **No Procedure is invented,
  no script is edited, and no fact is added;**
- **D-P, the sentences that stop being true**, each **replaced with what is true
  instead** and **none deleted**: §4.3's first line and the register statement it
  gains; §4.9's increment-8 clause; §9's three trades; §7's entry **20** and the
  paragraph above the table; and a **dated appended note** under ADR-0016's D7 and
  its "Review prompts" — **ADR-0016 is not rewritten**, exactly as ADR-0032 was not;
- **D-Q, what stays queued:** build-order step 8, **blocked** and not merely queued,
  its wording untouched; invariant 7 / §7 entry 19, whose trigger has **not** fired
  and which is **not owner-fireable**; revoking a reviewed binding, new §7 entry 20;
  the timer and unattended operation; every Studio control beyond the one ADR-0033
  landed, including accepting a Profile from a browser; and semantic scan
  suggestions, which stay honest by construction because the scanner has no way to
  produce anything but `method: 'deterministic'`;
- **D-R, §9 gains three trades**: a Profile records what a declared command said and
  runs it by **name**, so a project can change what Continuity executes without any
  Continuity review at all; **no surface can say which Profile version a Run ran
  under**, and none should; and a Profile is accepted on the **second** scan, not
  the one that was read;
- **ADR-0037**, marking **ADR-0036 Accepted**, and
  `~/continuity-handoffs/inc30-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no act in Nestfolio beyond D-I's exact scope**, and **no Run, Case, Signal,
  Brief or Procedure there at all**;
- **no network request of any kind, to any host, from anything this increment
  runs.** No push, no tag, no pull request, no issue, no merge, close, delete,
  comment, review or label; no provider read; no `gh` query; no poll; no model
  invocation by Continuity or by this session's own tooling for the act. **This
  repository is not published**: its increment branch keeps no upstream and no tag
  at its head, and a self-hosting fact checks it;
- **no schema move of any kind.** Every contract version stays where it is. A
  session that believes one is needed has a **design-level conflict** and stops;
- **no new noun, event type, record, Decision kind, run state, executor, exit
  code, reason code or official Check**, and **no new CLI verb, flag, application
  command or application query**. `--unbind-command` is refused by name (D-M);
- **no refusal, warning, badge or hint that a Profile or a fact in it may be out of
  date**, on any surface, at any verbosity. **No watcher, no timer, no rescan
  inside a Run, and no gate before an acceptance**;
- **no prose added to the `profile-change` Decision summary.** The consequence
  sentences are derived and are never recorded;
- **no change to how `diffLines` pairs facts**, and no change to
  `summarizeProfileDiff`'s existing words;
- **no Studio control of any kind.** Studio gains one static note and nothing else;
  no payload field, no snapshot input, no route, no act. §7 entry 11's
  Profile-acceptance cut keeps its trigger and does not fire;
- **no editing of Nestfolio's increment-27 red assertion**, and no weakening of any
  completion condition anywhere;
- **no nineteenth boundary guard**, and guards 1, 9, 14, 15, 16, 17 and 18 are not
  weakened. **No new allowlist entry in guard 1, ever**;
- **no resume work of any kind**: no touching of `--resume`, the resume plan
  module, guard 17, or invariant 5's wording — which stands, with the word
  `resumable`;
- **nothing else admitted from the deferral ledger**, **nothing removed from it**,
  and **no existing trigger's wording rewritten**. §7 gains exactly one entry.
  Invariant 7 is not built and entry 19 is not fired;
- **no rewriting of ADR-0016** or any other ADR. ADR-0016 is **appended to**, with a
  dated note, and nothing in it is deleted or reworded;
- **no reopening of the exit contract (0/1/2/3)** or the declared boundary (TAP
  only); no widening or removal of the frozen `agent` alias;
- **no SQLite read model**, no Attention destination, no seventeen-kind taxonomy;
- **no credential read anywhere**, by anything, at any point in this increment;
- **the wording guard is binding everywhere**: the **eighteen** rules in
  `packages/contracts/src/runtime/studio-wording.ts` apply to every pixel and every
  line this increment adds;
- **no report presenting an invariant as exercised** because the code looks close
  to it. What this increment adds to the product is **two derived sentences**; it
  verifies nothing, and every report says so in the same breath as the headline.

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
10. `pnpm test:consumer` — scenarios a–**v**; **a–u byte-untouched**
11. `pnpm test:runner-arc` — **seven** branches, unchanged
12. `pnpm guards` — **eighteen** guards, guard 1 at **zero** exceptions
13. `pnpm demo` — scenarios A–**X**, **twenty-four** endings
14. report the exact commands and results, plus `git status --short`, the branch,
    what was and was not pushed, and **Nestfolio's exact state and commit count**

Steps 2–13 are `pnpm verify`, and it stays hermetic in the sense that matters:
**zero external network requests, loopback only.** **Verify by exit code, never by
grepping output.**

The real act in D-H runs **after** `pnpm verify` is green and is recorded
verbatim. It performs **no network request of any kind**. `test:live`,
`test:real-consumer` and `poll-real-tracker` are **not** run, and no `gh` query is
needed or permitted — there is nothing at a provider to read.

### Invariants this increment exercises, and what it does not

State this plainly in every report, and never report an invariant as demonstrated
because the code looks close to it.

**Exercised: invariant 8, in full, on a real consumer, for the first time.** Both
halves on the same repository on the same day: the **stability** half — a rescan of
an unchanged declaration proposes exactly the accepted content, printed before and
after — and the **change** half — a real declaration moved, the rescan proposed the
diff, a human read it and accepted it, and the accepted Profile is now different,
superseding the previous one by id and rewriting nothing.

**Exercised: invariant 4**, in the form it takes here: a Profile version is accepted
by a human at a terminal, under a validated reason code, with the review render as
the artefact they accepted on. **The product's human floor is untouched.**

**Exercised: invariants 1 and 2**, in their ordinary forms, through this
repository's own self-hosted increment-29 Case.

**Exercised: invariant 6**, in its ordinary form, in **this** repository's Case
only. **No Run starts in Nestfolio.**

**Untouched: invariant 3.** No Signal is captured, recorded or correlated anywhere
in this increment.

**Untouched: invariant 5.** Nothing here touches resume, `--resume`, guard 17 or
the resume plan module. It remains exercised **in part**, and delegated and
publishing Procedures still refuse by name.

**Untouched and still never demonstrated: invariant 7.**

**Not demonstrated:** resumption of a delegated or publishing Run (build-order
step 8, blocked by name), the feedback loop and its guards, semantic scan
suggestions, delegation, publishing or any external effect — **this increment
performs none and reaches no provider** — Context Packs or Areas, escalation,
retry, promotion or learning, MCP, the SQLite read model, OTLP export,
multi-writer concurrency, cancellation or pause of any kind, and any unattended
operation. **No timer has run on any machine.** The grounding Check still verifies
quotation only. **No Run has ever been started from a browser, and none can be.**

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-30 design session, started with
`Run ~/continuity-handoffs/inc30-design.md`.
