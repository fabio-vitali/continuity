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

## Current phase: Runtime increment 10 — Nestfolio, for real

**Replaced wholesale when a human opens the next phase.**

Increment 9 is complete on its branch and ADR-0017 is Accepted. The filed
increment-10 candidate is unchanged since increment 7:
Nestfolio's real declaration was onboarded, and its real suite has never been
installed or run — every demo and consumer scenario since then states that
ceiling explicitly. This phase onboards **the real Nestfolio repository for
real**: a disposable copy built exclusively from git-tracked bytes at HEAD,
the packed CLI installed into a sidecar (never the consumer's tree), the real
declared level-1 suite (`test:continuity-level1`) selected at acceptance and
executed once through the executor's unchanged reviewed bounds, judged by the
exit-code Check, with coexistence beside Nestfolio's own foreign
`.continuity/` proven rather than assumed.

**The invariant statement:** invariant 8's deterministic-scan-and-reviewed-
acceptance half is exercised for the first time against a real project's
declaration (in a disposable copy). The rescan/diff half is unchanged and
still demonstrated by consumer scenario h and demo scenario I.

**This increment invokes no model on any path, makes no live call, and spends
nothing.** Every Procedure in it is command + check only. There is no gated
exception to ask about.

### Authorized in this phase

The design outcomes D-A through D-I, resolved in
`~/continuity-handoffs/inc10-implement.md` and recorded in ADR-0018:

- **D-A, the boundary resolution**: read-only evidence means the _source_ is
  never modified and only its tracked bytes are ever consumed as evidence.
  Running a disposable tracked-bytes copy (`git archive HEAD` into a
  `mkdtemp` directory with its own fresh git history, disposed at the end) is
  authorized; modifying the source never is. Secrets are excluded
  structurally: `.env` is git-ignored there and so absent from the archive,
  and the executor's `PATH`/`HOME`/`LANG` allowlist closes the environment
  side;
- **D-B, the honest slice**: the bound command is Nestfolio's real declared
  `test:continuity-level1` (`node --test tests/continuity-level-1.test.mjs`),
  selected at acceptance with `--test-script` — real tests, bare Node, no
  dependency install. The declared `test` (`nx run-many -t test`) stays a
  scanned fact and is never run;
- **D-C, the judge**: `official.declared-command-succeeds@1.0.0` — the real
  script emits the spec reporter (not TAP) when spawned non-interactively, so
  the TAP-reading Check would refuse it as unparseable. One completion
  condition; `params.command` equals the step's `command_ref`, which for a
  `--test-script` binding is `test`. The spec-format gap is named in
  ADR-0018, not built;
- **D-D, coexistence proven**: every foreign `.continuity/` file
  byte-identical before and after (digest proof), everything the product
  wrote at known product paths — in the hermetic twin and in the real run
  both. The `initializeWorkspace` unconditional `.gitignore` write is
  surfaced in ADR-0018 as a judgment note, not fixed now;
- **D-E, the sidecar install**: the packed tarball installed by real npm into
  a dedicated sidecar installer directory; the harness invokes
  `<sidecar>/node_modules/.bin/continuity` with cwd = the copy. Onboarding
  requires the consumer's declaration, never the consumer's `node_modules`;
- **D-F, the hermetic twin**: consumer-test scenario i and demo scenario J —
  a synthetic git-repository project (npm-detected, a planted foreign
  `.continuity/` file, a spec-emitting `node --test` script) driven through
  the same new path: archive copy, sidecar install, scan, acceptance,
  one-condition Case judged by the exit-code Check, coexistence proof,
  fail-when-false variant, disposal;
- **D-G, the opt-in runner**: `tools/real-consumer/`, npm script
  `test:real-consumer`, never part of `verify`/`test`/`test:consumer`/`demo`,
  refusing loudly unless `CONTINUITY_REAL_CONSUMER=1` is set and the source
  repository exists. Checkpoint 5 runs it once for real; a genuine failure of
  the real suite is a valid demonstration and is recorded, not masked —
  an honest record, not a pass, is the success criterion;
- **D-H, the ceiling statements move**: the README and fixture-README
  wording updates to the new honest ceiling — the real declared level-1
  suite has now been run for real, opt-in, against a disposable
  tracked-bytes copy; the Nx fan-out and the dependency install remain out;
- **D-I, self-hosting**: the same ten facts, no eleventh; this repository's
  own increment-10 Case opened from a committed proposal (`case open
--from`), ten conditions reading ADR-0018 and the phase heading, run green
  on the already-accepted `project.increment-is-complete@1.0.0`, records
  committed;
- **ADR-0018** and `~/continuity-handoffs/inc11-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, or pull request** — ever, without Fabio's explicit request;
- **no modification of `~/WebstormProjects/nestfolio` or
  `~/WebstormProjects/continuity-lab`.** The only commands ever run against
  the Nestfolio repository are read-only (`git rev-parse`, `git status`,
  `git archive`, `git ls-files`). Nothing beyond git-tracked bytes at HEAD is
  ever read or copied out of it: `.env` and every other ignored or untracked
  file never enter the copy, structurally, because the copy is a `git
archive` extraction and never `cp -R` of the working tree;
- **no model invoked on any path, no live call, no spend**;
- **no widening of the scanner's hardcoded command bounds** (120 s timeout,
  1 MiB output cap, `PATH`/`HOME`/`LANG` env allowlist). If the real run
  trips one, the honest report of that outcome is the demonstration;
  widening is a reviewed profile-shape change for a future design session;
- **no new Check** (the spec-format gap is named in ADR-0018, not built), no
  escalation or failover (ADR-0013 D3 unchanged), no rung 2 or rung 3, no
  checkpoint manifest, no commit-subject Check, no unattended entry point
  (ADR-0014 D10 list still absent), no mutation of any working tree by
  Continuity, no mutating Procedure, no monetary figure on any product
  surface, no MCP/HTTP/SSE/Studio-on-runtime, Context Packs, Recipes, Areas,
  Run resume, feedback Signal emission, promotion or learning, SQLite read
  model, OTLP export, or multi-writer concurrency;
- **the four 2026-07-25 process-findings gaps stay cut** (each reason is in
  ADR-0017 D8);
- **no change to the bytes of any ledger-cited file** (the two committed
  `.continuity/procedures/*.procedure.json`) and no change to
  `.continuity/profile.json` — a fresh deterministic scan proposes no change;
- **do not pre-verify Nestfolio's suite.** The first execution of the real
  level-1 suite in this increment is the recorded one, inside the runner.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test`
7. `pnpm test:tap` — still publishing the same ten facts
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — now including scenario i
11. `pnpm guards`
12. `pnpm demo` — scenarios A–J, each ending as narrated
13. report the exact commands and results plus `git status --short`, the
    branch, and that nothing was pushed, tagged, or opened as a pull request

Steps 2–12 are `pnpm verify`, hermetic — `test:real-consumer` is **not** in
the chain and stays opt-in (env-gated), exactly as `test:live` does; neither
runs in this increment's chain (`test:live` stays untouched and unneeded — no
model, no spend, anywhere).

### Invariants this increment does not exercise

State this plainly in every report. Increment 10 invokes no model anywhere
and spends nothing. It does not demonstrate: the mutation-approval gate, the
feedback loop and its guards (invariant 7), Run resume, semantic scan
suggestions, Context Packs or Areas, escalation or retry, promotion or
learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export,
or multi-writer concurrency. The grounding Check still verifies quotation
only. **No unattended consumer exists:** every Signal and every Run in every
ledger was started by a human at a keyboard. The rescan/diff half of
invariant 8 is unchanged and not this increment's subject; its
deterministic-scan-and-reviewed-acceptance half is exercised for the first
time against a real project's declaration, in a disposable copy.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report, the
next operation is the increment-11 design session, started with
`Run ~/continuity-handoffs/inc11-design.md`.
