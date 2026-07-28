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

## Current phase: Runtime increment 20 — the front door

**Replaced wholesale when a human opens the next phase.**

Increment 19 is complete on its branch and ADR-0027 is Accepted. Increment 20 is
**§6 step 2 — `continuity poll` — in the minimal form the core spec describes**,
decided by the increment-20 design session (design outcomes in
`~/continuity-handoffs/inc20-implement.md`, recorded in ADR-0028).

A `continuity poll <owner>/<repo>` command reads a tracker's open issues by
immutable node id, records each as a Signal through the same Signal Gateway
`continuity signal submit` uses, and deterministically proposes — propose-only,
exactly as invariant 2 requires. **This is the product's front door:** the
sentence "trackers coordinate what teams want to do" is empty until Continuity
can see a tracker. No webhook, inbox, or cursor machinery (entry 8 stands); a
poll is a command a human types.

**The invariant statement:** this increment exercises **invariant 2** — Signals
may be captured, validated, deduplicated, correlated and proposed
**automatically**, and never gain mutation authority — and it is the first
increment in which the word "automatically" is true of anything: until now every
Signal in every ledger was typed by a human at a keyboard. Invariant 3's
deduplication is exercised across polls of the same tracker. Invariants 4 and 6
are untouched by the poll itself and are still exercised, unchanged, by the
demo's closing arc. **Invariant 8 is not touched at all: the scanner's proposal
is byte-identical to what it produces today.**

### Authorized in this phase

The design outcomes D-A through D-P, resolved in
`~/continuity-handoffs/inc20-implement.md` and recorded in ADR-0028:

- **D-A, what is taken and what is cut**: taken are the tracker observation port
  and one named GitHub adapter (D-C), the immutable `external_ref` on the Signal
  record (D-D), the `continuity poll` command with its deterministic
  propose-only correlation (D-B, D-E), the credential rules and the guard
  surface that enforces them (D-G, D-H), the fake-tracker hermetic proof —
  consumer scenario **n** and demo scenario **P** (D-K) — and one authorized
  real poll against a real GitHub repository (D-L). Cut, each with its reason
  recorded: a tracker connection in the accepted Profile (the container is an
  **argument the human names**, and a Profile field would turn this repository's
  own self-hosting fact 10 red), a cursor/high-water mark/inbox/delivery
  receipt/webhook (entry 8 stands), pagination beyond one bounded page,
  `role`/`connection_id`/`account_or_site_id`/`observed_revision` from the
  catalog's `ExternalWorkItemRef`, an external reference on a Case, closed
  issues and comments and labels and assignees and milestones and Projects, and
  Jira or any second provider. Nothing is removed from the deferral ledger and
  nothing is added to it;
- **D-B, the command**: `continuity poll <owner>/<repo>`, one positional
  argument in the provider's own name shape, no flags beyond the globals. It
  requires an accepted Profile, makes **one bounded read of the provider before
  any write lock is taken**, submits each observed issue through **`submitSignal`
  — the same Signal Gateway `continuity signal submit` uses**, renders the
  deterministic correlation, and exits 0 including when the tracker had zero
  open issues. **A poll is not atomic, and that is the decision**: each Signal is
  its own transition, and a re-poll is idempotent by fingerprint. Order is
  ascending immutable-id order. **Propose-only is structural, not policed**: the
  poll's implementation has no access to `openCaseCommand`, `acceptCaseCommand`,
  or `startRunCommand`, and a test asserts that a poll's entire ledger footprint
  is signal events and nothing else;
- **D-C, the port and the one named adapter**: a tracker observation port in
  `packages/core/src/ports.ts` with one method, and one adapter in
  `packages/runtime/src/github-issues-source.ts` built to
  `anthropic-messages-source.ts`'s pattern — REST not GraphQL, pull requests
  filtered out and named, one bounded page with a named body cap and a request
  timeout, no retries and no backoff, structural discard with the issue body
  leaving only as a digest, an opaque credential, sanitized bounded titles, and
  injected-`fetchImpl` unit tests. **The API base comes from the environment**
  (`CONTINUITY_GITHUB_API_BASE`), bounded to `https://` or loopback `http://`,
  and the readout **always names the host it reached**;
- **D-D, the immutable external reference**: `signal-record.schema.json` gains
  one optional, closed `external_ref` object, defined once in
  `common.schema.json#/$defs` and `$ref`d from both the record and the ingress
  envelope's `data`. The change is **purely additive**, so under ADR-0025's own
  rule nothing freezes and the ranges widen: `CURRENT_EVENT_SCHEMA_VERSION`
  becomes **0.6.0**. Procedure-definition stays **0.4.0**, run-explanation stays
  **0.3.0**, the semantic convention stays **0.3.0**. No new noun, no new event
  type, no new Decision kind, no new Check, no new executor, no new run state;
- **D-E, the fingerprint and the correlation**: the fingerprint is
  `github:issue:<node_id>` — the immutable node id alone, deliberately without
  the mutable container. **An edited issue is the same ask**, so a later poll
  records `signal.deduplicated` and makes no second proposal; the poll compares
  the freshly observed content digest with the one the remembered Signal recorded
  and says which it is, without saying what changed. The correlation proposes a
  `case open --from-signal … --from …` line for an uncited Signal, names the Case
  for exactly one, and reports ambiguity for more than one — never resolving it.
  **The poll has no privileged ingress**: `--format json` carries the envelope
  that was submitted, and scenario n pipes one back into `continuity signal
submit -`;
- **D-F, the scanner is untouched**: no tracker field enters
  `ProjectProfileProposal`, `ProjectProfile`, `profile-diff`, or the scanner's
  discovery. A default scan's output does not move by one byte;
- **D-G, where the credential lives**: Continuity **stores** no credential ever;
  it is read from the environment **at the moment of use, in the composition root
  only** — `CONTINUITY_GITHUB_TOKEN`, then `GITHUB_TOKEN`. Absence is a refusal,
  not an anonymous read. The record says nothing about authentication. The
  refusal names the least privilege the command needs. §4.6's clause "never
  enter … any agent's environment" becomes a rule a consumer cannot break by
  review;
- **D-H, the guard surface**: guard 8 learns the provider's token shapes; guard 9
  goes from **one** allowed file to **two**, each named; guard 11 covers both
  credential variables; and a **new guard** plus a **product refusal** in
  `#reviewedEnvAllowlist` keep a credential variable out of every reviewed
  environment list;
- **D-I, the poll's refusals, by name**: no credential; a container that is not
  `<owner>/<repo>`; an API base that is neither `https://` nor loopback
  `http://`; a non-2xx provider answer; a body that is not the required shape or
  exceeds its cap; no accepted Profile. And the standing one, structural rather
  than checked: **the poll opens, accepts, and authorizes nothing**;
- **D-J, what the readout says**: the host reached and the container read with
  the credential sentence; the page's counts including pull requests skipped and
  **whether more exist**; per issue the mutable display key, the immutable id, the
  **observed** title, the url, the outcome; then the correlation; then the closing
  sentence that nothing was opened, accepted, or authorized. **It may never read
  as** "the issue is tracked", "the Case is linked", "this is now scope", or
  "verified";
- **D-K, the proof in the chain**: a bounded loopback HTTP fixture tracker in
  `tools/`, consumer scenario **n**, and demo scenario **P**. `pnpm verify` now
  makes real HTTP requests **to loopback only** and still makes **zero** external
  requests. Scenarios **a–m** and demos **A–O** stay **byte-untouched**;
- **D-L, the one authorized real act**: one real poll of a real GitHub
  repository, **decided not asked**, performed **once** after the whole hermetic
  chain is green, in a fresh temporary project the script creates and destroys —
  **no consumer repository is involved at all**. Opt-in and env-gated
  (`CONTINUITY_REAL_TRACKER=1`), home `tools/real-consumer/`, not wired into
  `pnpm verify`. **Nothing is written to GitHub**: one bounded authenticated
  `GET`, and no issue, comment, label, or any other artifact is created;
- **D-M, a defect the real act surfaces is in scope**: fixed **red-first**, with
  the failure's own words in ADR-0028, kept a **repair** and never a new
  capability, with the full hermetic chain re-run afterwards;
- **D-N, Nestfolio: no act at all**, for the second increment running. It is
  read-only evidence and stays at **nine unpushed commits with a clean tree**;
- **D-O, self-hosting**: **eleven** facts, no twelfth, with the reason said. This
  repository's increment-20 Case: committed proposal
  `.continuity/cases/increment-20.case.json`, the same eleven conditions, opened
  with `case open --from`, accepted with the human-floor Decision, and run on the
  already-accepted `project.increment-is-complete@1.0.0` — bytes and digest
  untouched. The ADR number derives as increment + 8 → **28**. **Fact eleven is
  untouched**: no ledger is converted and the one seam stays the only one;
- **D-P, the documents this increment corrects**: core spec §4.6, §4.7, §6, §7
  entry 7's row and §9; the CLI help text; and the README's new "connect your
  tracker" section — the consumer's own onboarding, and the first product surface
  a third party reads;
- **ADR-0028**, marking **ADR-0027 Accepted**, and
  `~/continuity-handoffs/inc21-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, pull request, issue, or comment** — anywhere, in this
  repository, in Nestfolio, or on any external service — without Fabio's explicit
  request. **Creating a GitHub issue, comment, or any other outward-facing
  artifact counts as publishing and is not performed by this increment**;
- **no act of any kind in Nestfolio** (D-N): no commit, no file written, no
  acceptance, no ledger capture. It is read-only evidence for this increment;
- **no §6 step 3 or step 4 mechanism.** No branch, no push, no pull request, no
  Effect Broker, no outbox, no reconciliation, no capability grants, no outbound
  projection, no comment written back to any tracker; no daemon, timer, cron,
  launchd, scheduler, or unattended entry point. **A poll is a command a human
  types**;
- **no webhook, inbox, delivery receipt, or cursor machinery** — entry 8 stands
  with its own observed trigger; **no pagination beyond one bounded page**, which
  the readout names rather than hiding;
- **no Case opened, accepted, or authorized without a human**, and no Run started
  by a poll. Correlation **proposes**;
- **no tracker connection in the accepted Profile**, no `connection_id`, no
  credential store, no `login` command, and no container encoded in any file
  here;
- **no C3**: no lock release between transitions, no liveness marker, lease,
  fence, queue, heartbeat, or cancellation channel; no `run cancel`. Increment
  15's lock-premise test stays **green and untouched, byte for byte**. C3 lands
  in §6 step 4;
- **no enforced sandbox** (entry 5). Its trigger can fire on evidence and has
  not;
- **no worker catalog, worker profile, model selection, or per-run agent
  choice.** Continuity never names a coding agent, vendor, or model;
- **no ceiling moves**, and no reviewed bound widened in reaction to anything;
- **no applying a diff, ever, by any product surface. No mutation of any working
  tree by Continuity**, and nothing written to any external service;
- **no second seam, no ledger conversion, no v1 read path, no cryptographic
  chaining or signing, no rewriting of accepted history in any form**;
- **no `rejected`, `cancelled`, `unknown`, or `inconclusive`**; no widening or
  removal of the frozen `agent` alias; no reopening of the exit contract (0/1/2)
  or the declared boundary (TAP only);
- **no new Check** — the count stays three. No new executor. No new noun;
- **no change to the opt-in real-consumer runner, its seven refusal modes, or the
  five-branch arc proof**;
- **no new allowlist entry in guard 1, ever** — it stays at **zero exceptions**;
- **no Run resume**, no SQLite read model, no OTLP export, no
  MCP/HTTP/SSE/Studio-on-runtime, no Context Packs, Recipes, or Areas, no
  feedback Signal emission, no promotion or learning, no multi-writer
  concurrency, no monetary figure on any product surface;
- **no model invoked by Continuity and nothing spent by Continuity.** The one
  authorized real act is a bounded authenticated `GET`;
- **nothing else from the deferral ledger**, and nothing removed from it;
- **the wording guard is binding everywhere**, the poll's readout included: no
  surface may read as "the issue is tracked", "the Case is linked", "this is now
  scope", "verified", or anything that presents an external mutable field as
  accepted scope.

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
10. `pnpm test:consumer` — scenarios a–**n**; a–m **byte-untouched**
11. `pnpm test:runner-arc` — **five** branches, **untouched**
12. `pnpm guards` — guard 1 still at **zero** exceptions; guard 9 now names
    **two** allowed files; the new guard passes
13. `pnpm demo` — scenarios A–**P**, A–O **byte-untouched**, each ending as
    narrated
14. report the exact commands and results, plus `git status --short`, the branch,
    that nothing was pushed, tagged, or opened as a pull request or an issue
    anywhere, and Nestfolio's exact state and commit count

Steps 2–13 are `pnpm verify`. It is hermetic in the sense that matters: **zero
external network requests**, loopback only. `test:live` is **not run**.
`test:real-consumer` is **not run**. The real tracker act stays opt-in and
env-gated and is run **exactly once**, under D-L, after the whole chain is green.

### Invariants this increment exercises, and what it does not

State this plainly in every report.

**Exercised:** invariant 2 — Signals may be captured, deduplicated, correlated
and proposed automatically and never gain authority — **for the first time from
an external source**, on the hermetic path and once on the real one. Invariant
3's deduplication across polls of the same tracker. Invariants 4 and 6,
unchanged, in the demo's closing arc.

**Not demonstrated:** the feedback loop and its guards (invariant 7), Run resume,
semantic scan suggestions, Context Packs or Areas, escalation, retry, promotion
or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export,
or multi-writer concurrency. The grounding Check still verifies quotation only.

**What this increment specifically does not prove.** It does not prove Continuity
can act on a tracker: it reads, and step 3 owns writing. It does not author a
definition of done and never will. It does not follow a second page, see a
closed issue, notice a deletion, or tell you what an edit changed. Its opt-in
real act is one poll, one provider, one container, and is not covered by the arc
proof. And the fake tracker is built by the same repository that builds the
adapter — the arc proof's sharpest standing limit, in a new place.

**No unattended consumer exists:** every Signal and every Run in every ledger was
started by a human at a keyboard, and every commit in every tree was made by a
human hand. **A poll is a command a human typed**, and what it produced was an
ask with no authority.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-21 design session, started with
`Run ~/continuity-handoffs/inc21-design.md`.
