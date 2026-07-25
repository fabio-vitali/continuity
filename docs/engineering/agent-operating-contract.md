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

The following repositories are read-only evidence:

- `~/WebstormProjects/continuity-lab`
- `~/WebstormProjects/nestfolio`

Do not modify them. Do not copy their governance, migration state, Skills,
consumer policy, or domain architecture into Continuity. Targeted fact checks
are permitted when the active task requires evidence.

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

## Current phase: Runtime increment 8 — rescan proposes diffs, and the widening it earns

**Replaced wholesale when a human opens the next phase.**

Increment 7 is complete on its branch and ADR-0015 is Accepted. Continuity met a
real-world project declaration for the first time: the discover → propose →
human-accepts → first rung-1 Case path is proven against Nestfolio's real
`package.json` and through the packed binary against a hermetic consumer in its
shape, with the honest limit stated on every surface. Increment 7 built one half
of invariant 8 for a fresh consumer.

This phase builds the other half: **"Rescans propose diffs; they never silently
rewrite accepted configuration" — and the widening that rescan earns.** The
truthful form of the endgame, which every document this phase writes uses:

> **Continuity becomes the authority on what must be true and whether it is
> true. The coding agent remains the thing that makes it true.**

The headline: `continuity init` on an onboarded project becomes the **rescan** —
the same deterministic scanner re-run, its fresh proposal compared to the
accepted profile by a pure diff function, rendered as a reviewable diff or an
honest "no change", writing nothing. A second acceptance is a **new profile
version with its own Decision**, never a rewrite; the ledger event carries the
succession. The profile gains the **drift refusal at load** Procedures have had
since increment 5, and the digest-aware comparison replaces the unconditional
"already accepted" swallow — the two defects the design session found, fixed
where invariant 8 lives. Because rescan and diff now exist, the recorded entry
condition of ADR-0015 D4 fires: `commands` and `command_ref` **widen** beyond
the single `test` binding (a second command enters only by human selection with
`--bind-command`, never by scanner invention), and the exit-code Check
`official.declared-command-succeeds@1.0.0` ships — honestly labelled strictly
weaker than `official.declared-test-passes` on a test command, earning its keep
on the second, non-test command.

**This increment invokes no model on any path and spends nothing.** Everything
is deterministic, hermetic, and free; `pnpm test:live` is not run.

### Authorized in this phase

- the **pure profile-diff function** in core (accepted profile + fresh proposal
  in, typed diff out), the accepted-selection derivation, and their unit tests,
  including the drifted-binding-becomes-a-diff-entry rule;
- the **profile drift refusal at load** (canonical digest compared to the
  latest `profile.accepted` event's `profile_digest`, failing closed and
  pointing at rescan-and-accept) and the **digest-aware acceptance comparison**
  (unchanged content → honest no-op; changed content → new version), with
  negative tests for both defects;
- the **second acceptance**: a fresh `profile_id`, a fresh `profile-change`
  Decision whose summary names what changed, a new `profile.accepted` event
  carrying an optional `supersedes_profile_id` the engine requires to match the
  current profile (and to be absent on a first acceptance), the profile file
  rewritten only after the Decision is persisted;
- the **rescan surface**: `init` with an accepted profile renders the proposal
  plus a diff block or says the rescan proposes no change; `--format json`
  emits the proposal plus the diff; `profile-diff.schema.json` is published
  because the CLI now produces the shape — the diff itself is never persisted;
- the **widening**: `project-profile.schema.json`, `profile-proposal.schema.json`,
  and `procedure-definition.schema.json` widen `commands`/`command_ref` from the
  single required `test` to `test` plus name-patterned entries, asserted
  byte-identical for every committed instance; a repeatable `--bind-command
<name>` that refuses undeclared scripts; a new fact kind for the reviewed
  binding; and the stranded-`command_ref` refusal at `procedure accept` and at
  Run time (the ADR-0012 D2 pattern applied to commands);
- the **exit-code Check** `official.declared-command-succeeds@1.0.0`: passes
  iff the preceding command step exited zero, names the command it judged,
  refuses a `command` parameter mismatch, and is not failed by truncation; the
  internal `CheckEvaluationRequest` widens to carry the exit code and command
  reference;
- the **grown-consumer proof** through the packed binary (consumer scenario
  after `g`, demo scenario I): onboard as scenario `g`/H does, the harness —
  playing the project's own development, labelled as such — adds
  `.node-version` and a hermetic gate stub, the rescan shows the diff,
  `--bind-command` binds the gate, a v2 acceptance records the succession, a
  project Procedure runs both commands with both Checks, a Case verifies
  green, and a broken-gate Case blocks by that condition's name;
- **self-hosting, the stability half**: this repository's rescan renders "no
  change against the accepted profile" and its profile is **not** re-accepted;
  `tools/self-host/` publishes **two new facts** (the committed profile still
  matches its acceptance digest; a fresh deterministic scan proposes no change),
  each a named TAP assertion with a fixture-proven fail-when-false test;
- this repository's own **increment-8 Case**, opened from a Signal `--from` a
  committed proposal with **ten completion conditions** (the eight carried
  facts, which read the ADR at `increment + 8` = ADR-0016, plus the two new
  facts), accepted, run on the already-accepted
  `project.increment-is-complete@1.0.0`, its `.continuity/` records committed;
- **ADR-0016** (the fork resolution, the two defects, the diff's shape, the
  supersession, the widening and the Check, the self-hosting stance, the
  correspondence table with two new rows, deviations, and the increment-9
  candidate), and `~/continuity-handoffs/inc9-design.md`;
- local commits on the increment branch.

### Not authorized in this phase

- **no push, tag, or pull request.** The single push authorization was spent in
  increment 3; a new one needs Fabio's explicit request, whatever this section
  says about local commits;
- **no rung 2, no checkpoint manifest, and no Check that reads a commit
  subject** (ADR-0015 D3; entry condition unchanged and not expected to arise);
- **no model catalog change of any kind** — no new entry, no version bump, no
  `capabilities` population, no `catalog_version` snapshot, no ADR-0007
  amendment, no ADR status edits (0001–0008 stay as they are). All of it is the
  named increment-9 candidate, built here not at all;
- **no absorption of the 2026-07-25 process findings** — no Decision revisit
  condition, no Decision supersession field (the succession field is on the
  `profile.accepted` event, not on Decisions), no unused-declaration guard, no
  staleness Signal;
- **no semantic scan suggestions.** The rescan is the same deterministic
  scanner re-run; every fact stays `method: "deterministic"`;
- **no model on any path, and nothing spent.** No agent step anywhere in this
  increment; `pnpm test:live` is not run;
- **no unattended entry point** before the ADR-0014 D10 seven-item list exists;
  **no agent-step output crossing out of the Run record** (ADR-0013 D7.1 — so
  no rung 3); **no mutation of the working tree by Continuity**, no mutating
  Procedure, and no mutation-approval gate;
- **no monetary figure** in product truth, the explanation, or any CLI surface;
- no MCP server, HTTP API, or SSE; no Context Packs, Recipes, or Areas; no Run
  resume, feedback Signal emission, promotion or learning, SQLite read model,
  OTLP export, or wiring Studio to the runtime; no multi-writer concurrency or
  authentication;
- **no modification of `~/WebstormProjects/nestfolio` or
  `~/WebstormProjects/continuity-lab`** — read-only evidence; temp-dir
  consumers only;
- **no change to the bytes of any file whose digest the committed ledger
  cites** —
  `.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json`
  and
  `.continuity/procedures/project.increment-is-complete.1.0.0.procedure.json` —
  and no change to the shipped check/procedure definition files at existing
  versions. The committed `.continuity/profile.json` is expected to stay
  byte-identical too: this repository's rescan proposes no change, so nothing
  may rewrite it.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test`
7. `pnpm test:tap` — the reviewed TAP slice, within the profile's declared
   bounds, now publishing ten facts
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — now including the rescan/second-command scenario
11. `pnpm guards` — including the committed `.continuity/` categories
12. `pnpm demo` — every scenario through I, each ending as narrated
13. report the exact commands and results plus `git status --short`, the current
    branch, and that nothing was pushed, tagged, or opened as a pull request

Steps 2–12 are `pnpm verify`. The chain is hermetic by reviewed configuration
plus guards; `pnpm test:live` is **not** part of it and is **not run** in this
increment. `pnpm guards` runs twice per chain — once as step 11 and once inside
`test:tap` as a named assertion; that is intended, not a mistake to optimize
away.

### Invariants this increment does not exercise

State this plainly in every report. Increment 8 invokes no model on any path
and spends nothing. It demonstrates invariant 8 in full for the first time —
deterministic scan, reviewed acceptance, rescan proposing diffs, never a silent
rewrite — but does **not** demonstrate: the mutation-approval gate, the
feedback loop and its guards (invariant 7), Run resume, semantic scan
suggestions, Context Packs or Areas, escalation or retry, promotion or learning
(ADR-0008), HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export,
or multi-writer concurrency. The grounding Check still verifies quotation only.
**No unattended consumer exists:** every Signal and every Run in every ledger
was started by a human at a keyboard. And this increment's own ceiling: the
second command is a hermetic stub on a fixture consumer — Nestfolio's real
suite, and a real second command a real Case names, remain later increments'
concerns and are named as out of scope on every surface that shows them.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-9 design session, started with
`Run ~/continuity-handoffs/inc9-design.md`.
