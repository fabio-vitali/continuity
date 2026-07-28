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

## Current phase: Runtime increment 21 — the candidate branch and the pull request

**Replaced wholesale when a human opens the next phase.**

Increment 20 is complete on its branch and ADR-0028 is Accepted. Increment 21 is
**§6 step 3 — minimal external effects — in the minimal form the core spec
describes**, decided by the increment-21 design session (design outcomes in
`~/continuity-handoffs/inc21-implement.md`, recorded in ADR-0029).

After verification the **runner — never the agent — pushes the candidate branch
and opens the pull request**, under the **same per-run Decision that authorized
the Run**, which said so in words before anything ran: _may publish a candidate
branch and open a pull request; may not merge_. **The merge stays human, on the
provider, always.** This is the product's first external write in twenty-one
increments.

**The invariant statement:** this increment exercises **invariant 4** — a
mutating Run requires human confirmation by default — **for the first time in
this product's history**. For twenty increments no Run has been mutating;
`mutating: true` was refused outright because there was no gate to confirm it at.
Now one Run in one shape is mutating, its confirmation is the per-run Decision
**recorded before the Run and naming the effect in words**, and **no
mutation-approval gate is added** — the standing prohibition on one is untouched,
because a gate after the fact is exactly what §6 refuses. **Invariant 6** is
exercised as the effect's precondition: the publish acts on the declared Checks'
verdict and on nothing else. Invariants 1, 2, 3, 5, 7 and 8 are untouched.

**The capability is built; it is not used.** Teaching the product to push a
branch and open a pull request is authorized. That is not authorization for a
session to push, tag, or open anything anywhere. This increment performs **no
real act at all**.

### Authorized in this phase

The design outcomes D-A through D-Q, resolved in
`~/continuity-handoffs/inc21-implement.md` and recorded in ADR-0029:

- **D-A, what is taken and what is cut**: taken are the publish grant on the
  per-run Decision and the surfaces that show it (D-B), one `publish` step
  declared in a reviewed Procedure (D-C), the push from Continuity's own clone
  to the consumer's own remote (D-D), the guarantee that what is published is
  what was verified (D-E), the effect's three facts on the record (D-F), the
  second credential and the two powers named apart (D-G), the whole preflight
  before the worker runs (D-H), the refusals and the half-failure answer (D-I),
  `mutating` as a derived fact (D-J), the system-authored pull-request text
  (D-K), the guard surface (D-L), and the loopback provider with consumer
  scenario **o** and demo scenario **Q** (D-M). Cut, each with its reason
  recorded: the whole Effect Broker apparatus (outbox, dispatch claim, fencing
  token, delivery-attempt table, reconciliation, capability grants, an effect
  lifecycle enum, revocation, expiry — entry 6's machinery half keeps its own
  observed trigger); merge of any kind; `needs_reconciliation`/`unknown`/
  `inconclusive`; any retry of an effect; a `continuity publish` command, a
  publication id, query or lifecycle; any configurability of the effect; a
  tracker write-back; a second provider; the enforced sandbox; C3; any widening
  of the poll; a real act; and any act in Nestfolio. Nothing is removed from the
  deferral ledger and nothing is added to it;
- **D-B, the authority**: the grant rides the Decision's existing `scope` array
  as a second entry, `publish:github:<owner>/<repo>`. No new field, no new
  schema, no envelope move. It enters only by a human typing `continuity case
accept <case-id> --reason <code> --may-publish`; it names **where**, resolved
  from the consumer repository's own remote through a port; the runner reads the
  array, so a publish step with no grant **refuses before anything runs**; the
  words are printed at acceptance and again before every Run that may publish;
  and a later acceptance supersedes an earlier one, so a grant can be withdrawn
  by recording a fact rather than editing one. **Deferral entry 3 is not fired**:
  its trigger is about re-deriving _what the approver saw_, and that is unchanged;
- **D-C, the publish step**: a fifth executor value, `publish`, and a closed
  `publish_step` carrying **`step_id`, `title`, `executor` and nothing else** —
  every input is computed. It requires a delegation step earlier in the same
  Procedure, it must be the last step, and there may be at most one, enforced at
  `procedure accept` **and again at Run time**. Two independent human acts are
  required and neither is sufficient: a human accepted a Procedure that
  publishes, and a human granted this Case's Decision the permission;
- **D-D, where the push comes from and goes**: from the delegated clone before
  disposal, to the **consumer repository's own remote** — never to the clone's
  `origin`, which is the operator's own repository. The remote is resolved by
  one bounded read-only git command through a port, at acceptance and again at
  preflight. The ref is computed and reserved:
  `refs/heads/continuity/candidate/<run_id>`, unique per Run by construction.
  **Never force, never `--all`, never `--tags`.** The base is the branch the
  consumer repository's HEAD is on, read read-only and not configurable.
  Continuity never authors a commit under the operator's name — the candidate
  commit uses the clone's own `.invalid` identity. **The working-tree rule is
  untouched**: what changes is §4.6's "the product performs no external writes",
  which is precisely what §6 step 3 is;
- **D-E, what is published is what was verified**: the published tree is bound
  by digest to the diff the declared Checks ran against, proven rather than
  asserted. An empty diff publishes nothing and the Run completes normally;
- **D-F, the effect's three facts**: **one closed object on the publish step's
  `run.step.completed` event**, beside `delegation_result` — `intent` (what was
  authorized and resolved), `act` (what was attempted and how each half ended),
  `observed` (what the provider **answered**, read back with `ls-remote` and
  from the provider's own response body, structurally discarded). `git push`
  exiting 0 is a claim; `ls-remote` is the observation — invariant 3 applied to
  this product's first external write. The vestigial `effects` array gains one
  enum value. All additive, so by ADR-0025's rule nothing freezes and the ranges
  widen: **`CURRENT_EVENT_SCHEMA_VERSION` becomes 0.7.0**. Procedure-definition
  stays **0.4.0**, run-explanation stays **0.3.0**, the semantic convention
  stays **0.3.0**, each stated in a test. **No new noun, no new Decision kind,
  no new Check, no new run state, no new reason code, no ledger conversion**;
- **D-G, the credential**: the push carries **no Continuity credential at all**
  — git authenticates the way the operator already pushes, with
  `GIT_TERMINAL_PROMPT=0` so a missing credential fails closed instead of
  hanging. The pull request reads **`CONTINUITY_GITHUB_PUBLISH_TOKEN` and
  nothing else**: no `GITHUB_TOKEN` fallback (inside GitHub Actions that is an
  ambient write token), and no `CONTINUITY_GITHUB_TOKEN` either, so the
  read-only poll and the write path can hold different credentials. Read in the
  composition root only, at the moment of use, and placed only in the request's
  Authorization header. The publication port declares **exactly two operations
  that change anything at the provider**;
- **D-H, the preflight**: before the first step executes, a Run whose Procedure
  publishes checks the grant, the resolved container against the granted one,
  that HEAD is on a branch, that the publish credential is present, and that the
  candidate ref does not already exist on the remote. Every one refuses by name,
  records nothing, and exits **2**. And the gate at the moment of acting: the
  step publishes **if and only if** every completion condition of the Case is
  satisfied by this Run's Check results — the same question `completeRun` asks;
- **D-I, refusals and the half-failure**: a failed publish **never fails the Run
  and never blocks completion** — an effect that could not be applied must not
  un-complete verified work. The step records `status: failed` with its three
  facts, the readout says loudly that nothing was published and why, and **the
  exit contract 0/1/2 is not reopened**: a Run that verified but could not
  publish exits **0**, a recorded cost. Push succeeded but pull request failed
  is recorded as exactly that, with the compare URL handed over; nothing is
  retried, nothing is rolled back, and **Continuity never deletes a branch it
  published**. A second attempt is a **new Run**;
- **D-J, `mutating` becomes a derived fact**: a Procedure declares
  `mutating: true` **if and only if** it has a publish step, enforced at
  acceptance and at load. Observe mode learns **one** exception — a `mutating`
  Procedure may run when its only declared mutation is the publish step and the
  authorizing Decision carries the grant — and `mode-forbids-mutation` is
  otherwise unchanged. **No mode is added, renamed, or implemented**, and **no
  mutation-approval gate is added**. ADR-0025 D-L is superseded in exactly one
  clause;
- **D-K, the pull request's text**: system-authored from the record, naming the
  Case, the Run, the Procedure and Brief digests, the worker binding, the source
  revision, the diff's shape, and each declared Check that passed. It says
  plainly that **no human has reviewed this change**, that the isolation is a
  label, and that Continuity did not decide what done means. **Nothing a worker
  or a model wrote appears in it.** Not opened as a draft: the honesty belongs
  in the body, which is always there;
- **D-L, the guard surface**: guards go from **thirteen to fourteen**. Guard 9
  prints **3** allowed live files; guard 11 gains a third needle; guard 12 and
  the product's own `#reviewedEnvAllowlist` refusal learn the new variable name;
  and **guard 14 is new — the product cannot merge, close, delete, or comment**,
  and carries no force-push flag or `+`-prefixed refspec. Each new or changed
  guard behaviour is shown failing. **Guard 1 stays at zero exceptions**;
- **D-M, the proof in the chain**: one fake provider on loopback serving both
  halves — git smart HTTP via `git http-backend`, and
  `POST /repos/{owner}/{repo}/pulls` — consumer scenario **o** and demo scenario
  **Q**, seventeen endings. Scenarios **a–n** and demos **A–P** stay
  **byte-untouched**. `pnpm verify` still makes **zero external network
  requests**, loopback only — now including a `git push` to loopback;
- **D-N, no real act**: the hermetic proof is the whole of it, and the closing
  report says so plainly. Publishing for real needs Fabio's word, every time;
- **D-O, Nestfolio: no act at all**, for the third increment running. Read-only
  evidence, **nine unpushed commits with a clean tree**;
- **D-P, self-hosting**: **eleven** facts, no twelfth, with the reason said —
  this repository publishes nothing. This repository's increment-21 Case:
  committed proposal `.continuity/cases/increment-21.case.json`, the same eleven
  conditions, opened with `case open --from`, accepted with the human-floor
  Decision **and without any grant**, and run on the already-accepted
  `project.increment-is-complete@1.0.0` — bytes and digest untouched. The ADR
  number derives as increment + 8 → **29**. **Fact eleven is untouched**;
- **D-Q, the documents this increment corrects**: core spec §4.1, §4.3, §4.6,
  §6, §7 entry 6's row and §9; the architecture document and the rest of
  `docs/product/`; the CLI help text; and the README's new "Publish a candidate"
  section;
- **ADR-0029**, marking **ADR-0028 Accepted**, and
  `~/continuity-handoffs/inc22-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, pull request, issue, or comment against any real service** —
  here, in Nestfolio, or anywhere — without Fabio's explicit request. The
  capability is built; **it is not used**;
- **no act of any kind in Nestfolio**: no commit, no file written, no
  acceptance, no ledger capture;
- **no merge, close, delete, comment, review, label, assignee, status, or
  check-run write**, ever, by any surface. Structural, and guarded;
- **no force push, no push outside `refs/heads/continuity/candidate/`, no
  `--all`, no `--tags`, no push to the clone's `origin`**;
- **no Effect Broker apparatus**: no outbox, dispatch claim, fencing token,
  delivery-attempt record, reconciliation, capability grant, effect lifecycle
  enum, revocation, or expiry;
- **no `needs_reconciliation`, `unknown`, or `inconclusive`** — §8's deletion
  list is not re-admitted;
- **no automatic retry of an effect**, no rollback, and no cleanup of anything
  published;
- **no new noun**, no `continuity publish` command, no publication id, query or
  lifecycle;
- **no configurable effect**: no Profile field, no Procedure field, no flag that
  moves the remote, the ref, the base, the title, or the body;
- **no tracker write-back and no outbound projection** (entry 8 stands with its
  own observed trigger);
- **no second provider**, no CI request, no deployment;
- **no new mode**, no `guide`, no `execute`, no policy-based auto-run, and **no
  mutation-approval gate**;
- **no C3**: no lock release between transitions, no liveness marker, lease,
  fence, queue, heartbeat, or cancellation channel; no `run cancel`. Increment
  15's lock-premise test stays **green and untouched, byte for byte**;
- **no enforced sandbox** (entry 5), and no change to the boundary observation,
  its `.continuity/` exclusion, or its failure behaviour;
- **no worker catalog, worker profile, model selection, or per-run agent
  choice.** Continuity never names a coding agent, vendor, or model;
- **no ceiling moves**, and no reviewed bound widened in reaction to anything;
- **no applying a diff to any working tree, ever.** `--diff-out` is unchanged;
- **no second seam, no ledger conversion, no v1 read path, no cryptographic
  chaining or signing, no rewriting of accepted history in any form**;
- **no reopening of the exit contract (0/1/2)** or the declared boundary (TAP
  only); **no widening or removal of the frozen `agent` alias**;
- **no new Check** — the count stays three. **No new executor beyond `publish`**;
- **no change to `continuity poll`**, its adapter, its fingerprint, its
  correlation, or its credential resolution;
- **no new allowlist entry in guard 1, ever** — it stays at **zero exceptions**;
- **no Run resume**, no SQLite read model, no OTLP export, no
  MCP/HTTP/SSE/Studio-on-runtime, no Context Packs, Recipes, or Areas, no
  feedback Signal emission, no promotion or learning, no multi-writer
  concurrency, no monetary figure on any product surface;
- **no model invoked by Continuity and nothing spent by Continuity**;
- **nothing else from the deferral ledger**, and nothing removed from it;
- **the wording guard is binding everywhere**, the pull-request body most of
  all: no surface may read as "merged", "reviewed", "approved", "shipped",
  "ready", "safe", or "Continuity verified this change" beyond exactly what the
  Checks said.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test` — increments 15–17's tests stay green **untouched**, **including
   the lock-premise test that guards C3's cut**
7. `pnpm test:tap` — **eleven** facts throughout
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — scenarios a–**o**; a–n **byte-untouched**
11. `pnpm test:runner-arc` — five branches, or six if the optional arc-proof
    publish branch landed
12. `pnpm guards` — guard 1 at **zero** exceptions; guard 9 now prints **3**;
    guard 14 passes and was shown to fail
13. `pnpm demo` — scenarios A–**Q**, A–P **byte-untouched**, each ending as
    narrated
14. report the exact commands and results, plus `git status --short`, the branch,
    that nothing was pushed, tagged, or opened as a pull request or an issue
    anywhere, and Nestfolio's exact state and commit count

Steps 2–13 are `pnpm verify`. It stays hermetic in the sense that matters:
**zero external network requests**, loopback only — now including a `git push`
to loopback, which is a new sentence and is said out loud. `test:live` is **not
run**. `test:real-consumer` is **not run**. `poll:real-tracker` is **not run**.

### Invariants this increment exercises, and what it does not

State this plainly in every report.

**Exercised:** invariant 4 — a mutating Run requires human confirmation by
default — **for the first time**, with the confirmation recorded **before** the
Run and naming the effect in words, and **no gate added**. Invariant 6 as the
effect's precondition: the publish acts on the declared Checks' verdict and on
nothing else. Invariants 1, 2, 3, 5, 7 and 8 are untouched.

**Not demonstrated:** the feedback loop and its guards (invariant 7), Run resume,
semantic scan suggestions, Context Packs or Areas, escalation, retry, promotion
or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export,
or multi-writer concurrency. The grounding Check still verifies quotation only.

**What this increment specifically does not prove.** It has never published to a
real provider: one fixture, on loopback, built by the same repository that builds
the adapter. It does not prove a real provider accepts what it sends, nor that a
real credential has the power the refusal describes. It does not merge and never
will. It does not clean up after itself. And a Run that verified but could not
publish exits 0.

**No unattended consumer exists:** every Signal and every Run in every ledger was
started by a human at a keyboard, every commit in every tree was made by a human
hand, and **nothing has been pushed anywhere**.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-22 design session, started with
`Run ~/continuity-handoffs/inc22-design.md`.
