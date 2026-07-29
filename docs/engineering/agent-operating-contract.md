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

## Current phase: Runtime increment 28 — what a person is asked to review

**Replaced wholesale when a human opens the next phase.**

Increment 27 is complete on its branch and ADR-0035 records it. This increment
is **not** a build-order step: build-order step 8 — resuming a delegated Run —
stays **blocked** by name, its wording untouched. The design outcomes are in
`~/continuity-handoffs/inc28-implement.md` and are recorded in ADR-0036.

**The honest sentence for the whole increment**, said up front and repeated in
the closing report:

> **Continuity's pull request tells a reviewer one thing and shows them
> another.** The body Continuity wrote for pull request #44 says _"1 file, +3
> −0"_. The page it is printed on says **6 files changed**, across **3 commits**.
> Both numbers are correct and they measure different things: the scope Check
> bounds what the delegated **worker** changed inside Continuity's own clone,
> measured against the revision that clone was made from; a pull request is a
> diff against whatever the **provider's base branch** holds. They are the same
> object only when the base branch already contains that revision — and **using
> Continuity is what makes them differ**, because every Signal recorded, every
> Brief, Procedure and Case accepted and every Run captured is a commit in the
> consumer's own tree, and pushing `main` is the one thing this product refuses
> to do for you. The gap does not shrink with time; it grows with use. This
> increment makes the product say, at the moment it publishes and on the page it
> publishes to, **how much of what a person is being asked to review was
> actually verified** — and it makes the branch it publishes carry exactly one
> commit, so a worker's own account of its own work never travels to a provider
> under Continuity's name.

**And in the same breath, every time, because it is the honest half of the same
fact:** saying so verifies nothing new. The carried commits are still
unverified, Continuity still does not read them, and it still publishes anyway.
**This increment adds an observation, never an enforcement.** A reviewer who
reads the sentence and merges the whole thing is doing exactly what they were
doing before, with one fewer surprise. The only cure for the gap is the
operator's own `git push` of their own base branch, which the product will not
perform for them and now says so.

### Authorized in this phase

The design outcomes D-A through D-Q, resolved in
`~/continuity-handoffs/inc28-implement.md` and recorded in ADR-0036:

- **D-A, what is taken and what is cut.** Taken are the finding stated exactly
  (D-B), the answer and the three refusals (D-C), what is observed and recorded
  (D-D), the candidate branch reduced to one commit (D-E), where it is said
  (D-F), what else the pull request says (D-G), a **seventeenth** wording rule
  with rule 3 amended in place (D-H), the budgets and the two schema moves (D-I),
  the real act on issue #43 (D-J), the Nestfolio scope (D-K), the fifty-path
  ceiling named and not moved (D-L), the proof set (D-M), self-hosting (D-N), the
  sentences that stop being true (D-O), what stays queued (D-P), and the trades
  §9 gains (D-Q). **Cut, each with the kind of cut it is:** refusing to publish
  when the base branch does not contain the base revision (**refused, no
  trigger** — it would fire on the product's own normal operation); a fifth
  official Check about the candidate (**refused, no trigger** — a Check reads
  recorded evidence and decides a Case's completion, and the relationship between
  two git revisions is not something anybody declares as done); rebuilding the
  candidate on the provider's base branch (**refused permanently, no trigger** —
  a cleaner diff bought with an unverified tree is the wrong trade); saying
  anything about whether the base branch has moved on since (**cut as a shape** —
  that is wording rule 3's territory); naming the carried commits' subjects in
  the pull-request body (**cut** — `publication-text.ts` is system-authored from
  the record, and a commit subject is the operator's prose); raising the
  fifty-path observation cap (**refused, no trigger** — D-L); a nineteenth
  boundary guard (**not taken, and the reason is recorded** — the claim at risk
  is unchanged and guard 14 already holds it); build-order step 8 (**not taken
  and not dropped** — still blocked, its wording untouched); invariant 7 and §7
  entry 19 (**not taken, and not fired**); rescan's change half on a real
  consumer (**deliberately avoided**, for the third time, and `inc29-design.md`
  opens with it); a timer, unattended operation, a daemon, a scheduler surface, a
  chooser (**untouched**, entry 2); resume of any kind (**untouched**); any
  Studio control (**untouched** — Studio gains rendering and no control).
  **Nothing is removed from the deferral ledger, no trigger's wording is
  rewritten, and §7 gains no entry**;
- **D-B, the finding, stated exactly.** Let `B` be the Run's recorded
  `delegation.workspace.baseRevision` and `R` the sha the provider reports at the
  base branch **at the moment of publishing**. Continuity states three things and
  no fourth: the candidate is built on `B`; the base branch held `R` when the
  candidate was pushed; and `R` **does** or **does not** contain `B` — and when
  it does not, **N** commits already in the repository travel with the candidate
  and **no Check judged any of them**. When `R` is not an object the repository
  holds, **`N` is unknowable and the product says so instead of guessing.** What
  it must **not** say is what a provider's page will show: measured on #44,
  advancing the base branch changed what a live comparison reported and did
  **not** change what the pull request showed, because a pull request pins its
  own comparison point. Modelling a provider's rendering rules is claiming more
  than was observed;
- **D-C, the answer: observe it, and say so.** Continuity reads one more thing,
  records what it read, and says it in words on every surface that shows a
  published candidate. It refuses nothing, retargets nothing, and rewrites
  nothing. The readout names the one thing a person can do about it — pushing
  their own base branch before starting the Run — phrased as what they may do and
  never as a refusal or an instruction;
- **D-D, what is observed and recorded.** **One additional provider read**: the
  sha the provider reports at the base branch the target already resolved, on the
  same port, **and the port's write surface does not move — exactly two
  operations still change anything at a provider.** The read is bounded at its
  only entry point by an assertion admitting exactly the `refs/heads/` form of
  the `baseBranch` the passed `PublicationTarget` itself resolved, refusing
  anything else by name, and `pushCandidate` keeps the strict candidate-only
  assertion it has. **One bounded read-only local git question**, answered in the
  **consumer repository** and never in the clone: does `R` contain `B`, and if
  not, how many commits does `B` have that `R` does not. What is recorded, on the
  publish step's existing `publication_result` under `observed`: the base
  branch's sha as the provider reported it or `null`; whether it contains the
  base revision, `true`, `false` or `null`; and the count of carried commits, a
  number, `0`, or `null` when unknown. **The derived sentence is never
  recorded** — the record carries the facts and every surface derives the
  sentence. **No new noun, no new event type, no new record, no new Decision
  kind, no new run state, no new executor, no new exit code, no new CLI verb, no
  new application command and no new application query**;
- **D-E, the candidate branch becomes one commit on the verified base.** The
  candidate commit is built with the observed index tree and `base_revision` as
  its **only** parent, always, whatever the worker did to the clone's HEAD. The
  published branch then carries **exactly one commit that its base revision does
  not**, by construction, and "what is published is what was verified" becomes
  true of the branch's **history** and not only of its tip tree. ADR-0029 D-E is
  **strengthened, never weakened**. What is lost is named rather than hidden: a
  worker's own commit messages never reach the provider. Nothing about what
  changed is lost — only the worker's narration of it;
- **D-F, where it is said.** Four surfaces, all fed from the same recorded facts:
  the **pull-request body**; the **three publish rows**, where the provider's
  base sha joins the **observed** row and the derived sentence is **a note**
  beside the existing confirmation, merge and review notes — **not a fourth
  row**, because rule 6 says three rows and it stays three; **Studio**, which
  renders `step.publish` and therefore inherits both, with no new control and no
  new act; and the **CLI run explanation**, which is the same query;
- **D-G, what else the pull request says.** Four changes and no more: _"What
  changed, as Continuity observed it"_ names its tree and its measuring stick,
  names the count of carried commits, says **no Check here judged them**, and
  ends with the limit — how the provider displays this page is its own business,
  and it may list more files than the ones named above; **the Checks' blind spots
  travel**, quoted from each Check definition's own `description`, sourced and
  never composed; **one clause about the clone**, saying it carries the committed
  content of that revision and that nothing untracked or ignored could reach it;
  and **one line saying the branch carries exactly one commit**. **Everything
  else in that body stays** — the "What this is not" section is not a footer to
  be trimmed;
- **D-H, wording rule 17, and rule 3 amended in place.** **Sixteen become
  seventeen**, and no rule is deleted: a published candidate says how much of what
  it carries was verified, and **never predicts what a provider will show**. Rule
  3 gains one clause so it stays true: naming what a published diff **contains**
  is a statement about what a reader is being shown, never a claim that a
  verification has gone stale. **Rule 11's phrase list gains four**: `up to
date`, `out of date`, `needs rebase`, `in sync`. **Rules 2, 6, 7 and 16 were
  re-read and need nothing**;
- **D-I, the budgets and the two schema moves.** Nouns, event types, official
  Checks, reason codes, executors, exit codes and **boundary guards (eighteen)**
  are **unchanged**. **Wording rules 16 → 17.** Provider **write** operations
  stay **two, and every report says so**; provider **read** operations **3 → 4**.
  **Event envelope 0.8.0 → 0.9.0** and **run explanation 0.4.0 → 0.5.0**, both
  purely additive, decided by applying ADR-0025's documented rule **as a check**
  and recording what it said. The Check-definition schema, the semantic
  convention and the Procedure definition do not move. No shape freezes, every
  0.4.0–0.8.0 event stays valid, no ledger is rewritten, and self-hosting fact
  eleven's seam count stays at **one**;
- **D-J, the real act: issue #43, bounded.** One ask, one Case, one Run, one
  candidate branch, one pull request. **No issue is created.**
  `sig-60ff6f0ab714` / issue **#43** is a **multi-file** change, which tests
  whether the prefix language stays readable when `must_change` carries several
  entries. Two facts belong in the record because they are results: **the issue's
  own enumeration is incomplete**, so a `must_change` written from its prose
  would be wrong and a human has to look; and **the full ask does not fit the
  mechanism**, because the docs sweep exceeds the fifty-path observation cap. So
  the Case is **bounded**, and every report says which part of the ask it answers
  and why. The substance condition **must be failing when the Case opens**; the
  completion conditions may **not** be weakened to manufacture a pass and
  `may_change` may not be widened after seeing the diff; **one** re-run is
  permitted, for an operational failure only, and needs a **new** `case accept
--may-publish`; after two, the failure **is** the result;
- **D-K, the Nestfolio scope, named exactly:** one declared TAP assertion added
  to `tests/continuity-level-1.test.mjs`, red when written; one Brief; **no new
  Procedure** — `project.delegate-verify-scope-publish@1.0.0` is already accepted
  and is reused, which is the point of pinning one; one Case proposal, one Case,
  one Decision with the publish grant, one Run; local commits in Nestfolio's own
  tree; **no declared fact and no command binding moves** — a rescan must propose
  **no change**; and **nothing is pushed to Nestfolio's `main`, nothing is
  tagged, no issue is created, and no pull request is merged, closed, commented
  on or labelled**;
- **D-L, fifty paths is a ceiling and it does not move.** A bigger number just
  moves the wall; the declared params already scale by prefix and the observation
  does not; and the honest fix is a way to report observed scope over prefixes
  that nobody can yet describe. **§7 gains no entry, and no trigger fires** — it
  is named as a trade in §9 and nowhere else;
- **D-M, the proof set:** consumer scenario **u** at the packed CLI against the
  fixture provider, in five parts — the base branch contains the base revision;
  it is behind by N commits and **the candidate is still published**; its sha is
  not an object the repository holds, so no number is printed; a stand-in worker
  that makes its own commits, whose commits **do not reach the provider**; and
  the base-ref read refusing any other ref by name. Assertions rise from **605**;
  scenarios **a–t stay byte-untouched**. `pnpm test:runner-arc` stays at **seven**
  branches and 65 assertions, and the reason is recorded: the arc has no
  provider. **Demo scenario `W`**, endings to **twenty-three**; demo scenarios
  **A–V stay byte-untouched**. Unit tests for the relation at every edge, the
  candidate commit's parent, the ref assertion, the body's new sentences and the
  publish rows. Contract tests for envelope 0.9.0 and run explanation 0.5.0 plus
  the five-versions-together assertion. **`pnpm guards`** — eighteen, guard 1 at
  zero exceptions, **guard 14 re-run and unweakened**. **`pnpm test:tap`** —
  eleven facts. **`pnpm test:e2e`** — both suites, with the Studio rendering of
  the new note asserted. And **the real act**, recorded verbatim, with the
  provider's own `compare` output beside Continuity's readout;
- **D-N, self-hosting: eleven facts, and no twelfth.** This repository's recipe
  is `project.increment-is-complete@1.0.0`, `[command → check]`, with **no
  delegation step and no publish step**, and this repository has never been
  published and has no upstream. Nothing this increment builds can bite on this
  repository's own ledger, and an assertion that cannot bite is decoration. **No
  Procedure is invented to stage a success;**
- **D-O, the sentences that stop being true**, each **replaced with what is true
  instead** and none deleted: §4.6's count and day of the real publishes, and
  what it gains about what is published versus what a provider shows; §6 step 3's
  "what is published is what was verified, by construction"; §6's closing
  paragraph; §4.5 and wording rule 3; a **dated appended note** under ADR-0032's
  "After the report" item 2, which claimed something that did not hold and
  structurally cannot — **ADR-0032 is not rewritten**; and §9's paragraphs;
- **D-P, what stays queued:** build-order step 8, **blocked** and not merely
  queued; invariant 7 / §7 entry 19, whose trigger has **not** fired and which is
  **not owner-fireable**; invariant 8's change half on a real consumer, kept
  whole on purpose for the third time; the timer and unattended operation; and
  every Studio control beyond the one ADR-0033 landed;
- **D-Q, §9 gains three trades**: a pull request is not the change that was
  verified and Continuity can only say what it published; the gap grows with use;
  and fifty paths is a ceiling on what a scope condition can bound;
- **ADR-0036**, marking **ADR-0035 Accepted**, and
  `~/continuity-handoffs/inc29-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no external act beyond D-J's exact scope**: one candidate branch under the
  `continuity/` namespace on `fabio-vitali/nestfolio`, and one pull request, plus
  read-only reads of the tracker and of the provider's `compare`. **No issue is
  created**, here or anywhere;
- **no push of `main`** or any default or protected branch, anywhere; **no
  tagging**, anywhere; **no merge, close, delete, comment, review or label** —
  those are absent from the product and guard 14 keeps them so;
- **nothing on any repository Fabio does not own**, and **this repository is not
  published**: its increment branch keeps no upstream and no tag at its head, and
  a self-hosting fact checks it;
- **no act in Nestfolio beyond D-K's exact scope**, and **no change to any
  declared fact or command binding** — a rescan must propose no change;
- **no weakening of a completion condition to make a real run pass**, no widening
  of `may_change` after seeing the observed diff, and no rewriting of the Brief
  after seeing what the worker did;
- **no refusal to publish on the base-branch relationship**, at preflight or
  anywhere else, and **no rebasing, retargeting or rebuilding of a candidate**;
- **no fifth official Check**, and no Check that reads the content of a change,
  no glob or regex in a Check's params, and no matching language of any kind;
- **no staleness claim, no mergeability read, and no comparison of a recorded
  revision to a current tree** — wording rule 3 stands, with its new clause;
- **no raising of the fifty-path cap**;
- **no new noun, event type, record, Decision kind, run state, executor or exit
  code**, and **no new CLI verb, application command or application query**;
- **no third provider write operation.** The publication port keeps exactly two,
  and guard 14 is re-run and not weakened;
- **nothing admitted from the deferral ledger**, **nothing removed from it**, and
  **no trigger's wording rewritten**. §7 gains no entry. Invariant 7 is not built
  and entry 19 is not fired;
- **no resume work of any kind**: no touching of `--resume`, the resume plan
  module, guard 17, or invariant 5's wording — which stands, with the word
  `resumable`;
- **no reconstruction of a delegated workspace**, no kept clone, no ref written
  into any consumer's repository beyond the candidate namespace, and **no
  promotion of an evidence payload to product truth**;
- **no second seam, no ledger conversion, no rewriting of accepted history** —
  both schema moves are purely additive and nothing may freeze;
- **no rewriting of ADR-0032.** Its "After the report" section is **appended
  to**, and nothing in it is deleted or reworded;
- **no reopening of the exit contract (0/1/2/3)** or the declared boundary (TAP
  only); no widening or removal of the frozen `agent` alias;
- **no new allowlist entry in guard 1, ever**; guards 9, 14, 15, 16, 17 and 18
  are not weakened;
- **no daemon, no detached process, no timer, no scheduler surface, no chooser**,
  and no policy-based auto-run. **No timer is installed on any machine;**
- **no resume control and no Run started from a browser**; Studio gains rendering
  and **no control**;
- **no SQLite read model**, no Attention destination, no seventeen-kind taxonomy;
- **no credential in any file, record, log, prompt, commit or chat message.** The
  publish token is read from the environment at the moment of use, in a
  composition root, and never printed;
- **the wording guard is binding everywhere**: the seventeen rules in
  `packages/contracts/src/runtime/studio-wording.ts` apply to every pixel and
  every line this increment adds;
- **no report presenting an invariant as exercised** because the code looks close
  to it. What this increment adds is an **observation**; it verifies nothing new,
  and every report says so in the same breath as the headline.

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
10. `pnpm test:consumer` — scenarios a–**u**; **a–t byte-untouched**
11. `pnpm test:runner-arc` — **seven** branches, unchanged
12. `pnpm guards` — **eighteen** guards, guard 1 at **zero** exceptions
13. `pnpm demo` — scenarios A–**W**, **twenty-three** endings
14. report the exact commands and results, plus `git status --short`, the branch,
    what was and was not pushed, and **Nestfolio's exact state and commit count**

Steps 2–13 are `pnpm verify`, and it stays hermetic in the sense that matters:
**zero external network requests, loopback only.** **Verify by exit code, never
by grepping output.**

The real act in D-J is the **only** thing in this increment that reaches an
external service. It runs **after** `pnpm verify` is green and is recorded
verbatim. `test:live` and `test:real-consumer` are **not** run. A read-only `gh`
query to re-read issue #43 and to read the provider's `compare` output is
permitted and is not an act.

### Invariants this increment exercises, and what it does not

State this plainly in every report, and never report an invariant as demonstrated
because the code looks close to it.

**Exercised: invariant 3, for the second time end to end.** A Signal captured
from a real tracker by a real poll, correlated propose-only, carried to a Case by
a human Decision, and never gaining authority anywhere along the way.

**Exercised: invariant 6**, in the form increment 27 gave it, on a **multi-file**
change: a scope condition whose `must_change` carries several entries, beside a
substance condition that was **red when the Case opened**. Say in the same breath
that the scope Check reads **where**, never **what**.

**Exercised: invariant 4**, in its ordinary form — the Brief and the Case
accepted by a human at a terminal, the Procedure already accepted and reused, and
the publish grant entered only by `case accept --may-publish`.

**Exercised: invariants 1 and 2**, in their ordinary forms.

**Untouched: invariant 5.** Nothing here touches resume, `--resume`, guard 17 or
the resume plan module. It remains exercised **in part**, and delegated and
publishing Procedures still refuse by name.

**Untouched and still never demonstrated: invariant 7.**

**Untouched: invariant 8**, deliberately, for the third time — and
`inc29-design.md` opens with it.

**Not demonstrated:** resumption of a delegated or publishing Run (build-order
step 8, blocked by name), the feedback loop and its guards, rescan's change half
on a real consumer, semantic scan suggestions, Context Packs or Areas,
escalation, retry, promotion or learning, MCP, the SQLite read model, OTLP
export, multi-writer concurrency, cancellation or pause of any kind, and any
unattended operation — **no timer has run on any machine**. The grounding Check
still verifies quotation only. **No Run has ever been started from a browser, and
none can be.**

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-29 design session, started with
`Run ~/continuity-handoffs/inc29-design.md`.
