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

## Current phase: Runtime increment 6 — the increment's own definition of done

**Replaced wholesale when a human opens the next phase.**

Increment 5 is complete on its branch and ADR-0013 is Accepted. A consumer can
now commit Procedure definitions of its own under `.continuity/procedures/`,
reviewed through `continuity procedure accept` and digest-pinned to the exact
bytes a human read. The live path is reachable by a real consumer, and this
repository still publishes none.

This phase makes an increment's **definition of done** stop being prose in a
handoff file and become a committed, reviewable **Case**: several completion
conditions, each naming the Check that decides it, verified by a Procedure this
repository publishes and accepts. The truthful form of the endgame, which every
document this phase writes uses:

> **Continuity becomes the authority on what must be true and whether it is
> true. The coding agent remains the thing that makes it true.**

Continuity decides the facts it can decide, records them with Proof in the
immutable ledger, and blocks the Case by name when one is false. It does **not**
decide that the verification chain is green, that the code is good, that the
design outcomes were honoured, or that the closing summary is honest — those
remain the session's word and Fabio's "go" (ADR-0014, D7). Continuity mutating
the working tree is out of scope for this increment.

Headline deliverables (ADR-0014): (1) a completion condition is verified only by
an evaluation that read its own parameters — a latent defect that rung 1 makes
reachable, fixed first, with a regression test that fails against the old
behaviour; (2) `case-proposal.schema.json` and `continuity case open --from`, so
a definition of done with many conditions is authorable and reviewable; (3)
`.continuity/cases/` joining the committed records the guards scan; (4) the
increment's facts published as named TAP assertions under `tools/self-host/`,
each shipping a proof that it fails when the fact is false; (5) the rung-1
project Procedure `project.increment-is-complete@1.0.0`, accepted through the
CLI; (6) demo scenario G and the hermetic consumer proof of the rung through the
packed binary; (7) ADR-0014, its correspondence table, and the documents it
requires; (8) this repository's own increment-6 Case — opened, accepted, run,
and committed — and the increment-7 design brief.

**This increment invokes no model on any path and spends nothing.** No agent step
is added; rung 3 is not attempted. `pnpm test:live` is not run.

### Authorized in this phase

- the per-condition Check evaluation fix: a Check evaluation is per (completion
  condition × Check identity), each `CheckResult` attributed to exactly the one
  completion condition it evaluated, carried on a running monotonic step index,
  with a regression test that fails against the old behaviour. No public contract
  changes;
- a new public contract `case-proposal.schema.json` — a consumer-authored Case
  document (title, intended outcome, and an array of completion conditions, each
  with its statement and the Checks and parameters that decide it) — and
  `continuity case open --from <path> --from-signal <id>`, which validates it,
  resolves every named Check and its parameters exactly as the current path does,
  and opens the Case. The existing `--condition`/`--check`/`--param` flag form
  stays and keeps working. A Case is copied into the ledger once at `case.opened`
  and is **not** digest-pinned: the ledger record is authoritative from that
  moment, and D5's correspondence assertion — not a digest — keeps the committed
  file honest;
- `.continuity/cases/` as committed reviewed configuration, joining the
  committed-records list the boundary guards scan, under the same three content
  rules increment 5 applied to `.continuity/procedures/`: no evidence-repository
  path, no absolute workspace path, no key-shaped string. Each reworked or new
  guard is proven against a deliberate violation before it is trusted;
- new named TAP assertions under `tools/self-host/`, publishing the facts this
  increment can decide: every committed Case file corresponds to a Case the
  ledger opened, with identical content; the increment's ADR and the contract's
  phase section agree with each other and with the increment under way; every
  boundary guard passes; nothing outside `.continuity/` is uncommitted; the
  branch has no upstream and no tag points at it. Every assertion ships with a
  negative test over a fixture proving it fails when the fact is false. The
  assertions read and never write, and never spawn a `continuity` command — they
  run inside a Run holding the single-writer lock; spawning `node` or `git` is
  fine;
- this repository's second project Procedure, `project.increment-is-complete@1.0.0`,
  committed under `.continuity/procedures/` and accepted through `continuity
procedure accept`. It is non-mutating: it runs the declared command, then
  evaluates `official.declared-test-passes@1.0.0`. It contains no agent step;
- demo scenario G over Tiny Orders, hermetic and free: a Case whose file names
  several things that must be true, a Run in which one of them is not, the
  product naming which one and why, the fixture corrected, and the Run verifying;
  and the hermetic consumer proof of the same rung through the packed binary,
  including that a second completion condition with different parameters is
  genuinely evaluated and not inherited;
- this repository's own increment-6 Case, opened from a Signal, accepted, run,
  and its `.continuity/` records committed; and `~/continuity-handoffs/inc7-design.md`;
- local commits on the increment branch.

### Not authorized in this phase

- **no push, tag, or pull request.** The single push authorization was spent in
  increment 3; a new one needs Fabio's explicit request, whatever this section
  says about local commits;
- **no mutation of the working tree by Continuity**, no mutating Procedure, and
  no mutation-approval gate;
- **no unattended entry point** — scheduler, watcher, or signal-driven auto-run —
  before the D10 list exists: a spend budget, a failure policy, a stop control, a
  non-human actor identity, rate limits and a circuit breaker, an auditable
  trigger, and a structural statement of what it may not do;
- **no agent-step output crossing out of the Run record** (ADR-0013 D7.1) — into
  a Check parameter, a completion condition, a Signal, a profile fact, or a
  promotion — before a trust upgrade beyond quotation exists;
- **no new Check.** The grounding Check and the declared-test Check remain the
  only two; a report of named assertions is a general fact channel. The next
  Check, `official.declared-command-succeeds`, becomes worth having only when the
  Project Profile can bind more than one command;
- **no widening of `commands` or `command_ref`, and no Project Profile rescan,
  diff, or re-acceptance.** The one-command limit is not lifted: for this
  repository the widening is blocked by `acceptProfile` refusing a second
  acceptance, so it belongs with Nestfolio onboarding, not with self-hosting;
- **no project-provenance Check definitions**, no revocation of an accepted
  definition, no escalation, retry, or `prior_run_id`, and no per-run or CLI
  override of model or effort — ADR-0011's D5 human floor holds;
- **no monetary figure** in product truth, the explanation, or any CLI surface;
- **no automatic fallback** between answer paths, in either direction, ever;
- no MCP server, HTTP API, or SSE; no Context Packs, Recipes, or Areas; no Run
  resume, feedback Signal emission, promotion or learning, SQLite read model,
  OTLP export, or wiring Studio to the runtime; no multi-writer concurrency,
  authentication, or Nestfolio;
- **no change to the bytes of any file whose digest the committed ledger cites** —
  the profile and
  `.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json`.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test`
7. `pnpm test:tap` — the reviewed TAP slice, within the profile's declared bounds
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer`
11. `pnpm guards` — including the committed `.continuity/` categories
12. `pnpm demo` — seven scenarios from checkpoint 6 on, each ending as narrated
13. report the exact commands and results plus `git status --short`, the current
    branch, and that nothing was pushed, tagged, or opened as a pull request

Steps 2–12 are `pnpm verify`. The chain's hermeticity is reviewed configuration
plus guards: every Procedure and fixture the chain touches names a non-live
catalog entry, guards enforce that across product definitions and the committed
project directories, and the live adapter fails closed without a key.
`pnpm test:live` is not part of this chain and **is not run in this increment**.
`pnpm guards` now runs twice per chain — once as step 11 and once inside
`test:tap` as a named assertion; that is intended, not a mistake to optimize
away.

### Invariants this increment does not exercise

State this plainly in every report. Increment 6 invokes no model on any path and
spends nothing. It does not demonstrate the mutation-approval gate, the feedback
loop and its guards (invariant 7), Run resume, rescan and Project Profile diffs,
semantic scan suggestions, Context Packs or Areas, escalation or retry,
promotion or learning (ADR-0008), HTTP/SSE/MCP/Studio-on-runtime, the SQLite read
model, OTLP export, or multi-writer concurrency. The grounding Check still
verifies quotation only — not relevance, selection quality, or correctness — and
the reported model of an externally supplied answer is a claim Continuity cannot
verify. **No unattended consumer exists:** every Signal and every Run in every
ledger was started by a human at a keyboard.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-7 design session, started with
`Run ~/continuity-handoffs/inc7-design.md`.
