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

## Current phase: Runtime increment 11 — the declared boundary

**Replaced wholesale when a human opens the next phase.**

Increment 10 is complete on its branch and ADR-0018 is Accepted. The two
candidates it filed are both resolved by the increment-11 design session
(design outcomes in `~/continuity-handoffs/inc11-implement.md`, recorded in
ADR-0019): the report-format fork is resolved **consumer-side** — the product
reads exactly one machine-readable test-report format, TAP, and declaring the
evidence format is part of the consumer's own declaration — and the
`.gitignore` wart becomes write-if-absent with a loud yield. The phase also
returns boundary guard 1 to zero exceptions (the runner takes the source root
from the environment only), and makes the signposted move for real:
Nestfolio's owner declares a TAP-emitting variant script under his own
authorization, and a second recorded opt-in real run opens a per-assertion
Case on the real declared level-1 suite.

**The invariant statement:** this increment exercises invariant 6 —
completion follows declared Checks and Proof, not command success alone — in
its sharpest form yet: the same suite, the same exit code 0, refused with
`report-unparseable` when the declared evidence cannot be read, and verified
per-assertion when the consumer declares readable evidence. The `.gitignore`
fix is an Observe-mode write-boundary correction, stated as such, not an
invariant demonstration.

**This increment invokes no model on any path, makes no live call, and
spends nothing.** Every Procedure in it is command + check only. There is no
gated exception to ask about.

### Authorized in this phase

The design outcomes D-A through D-G, resolved in
`~/continuity-handoffs/inc11-implement.md` and recorded in ADR-0019:

- **D-A, the report-format resolution**: the product reads exactly one
  machine-readable test-report format — TAP. No spec-reporter Check, no
  1.1.0 of the test Check, no format auto-detection, ever. The boundary
  belongs to the consumer's declaration: Node's own test runner emits TAP
  one flag away (`--test-reporter=tap`), and a variant script is the
  consumer's one-line move. The product says this out loud on five surfaces
  (ADR-0019, the README, the test Check's refusal detail, the chain's new
  twin arc, and the real consumer's actual move);
- **D-B, the twin demonstrates the wall and the move**: new consumer-test
  scenario j and demo scenario K on the existing twin — the spec-emitting
  bound script judged by `official.declared-test-passes@1.0.0` is **blocked**
  with `report-unparseable` (exit code zero is not completion when the
  declared evidence cannot be read); the twin's played project hand adds the
  one-line TAP variant to its own `package.json` and commits it; the rescan
  shows no diff (a new script nobody binds); a person rebinds with a
  superseding acceptance; a per-assertion Case (one condition per named
  test) runs **verified**, and the fail-when-false beat blocks it by name.
  Scenario i and demo J keep the one-condition exit-code arc verbatim —
  `TWIN_PROCEDURE` and `TWIN_PROPOSAL` stay byte-identical;
- **D-C, the real move, by the consumer's owner-authorized hand**: exactly
  one line in Nestfolio — a TAP-emitting variant script in its real
  `package.json`, one minimal local commit, nothing else in its tree, never
  pushed. This increment's Nestfolio modification scope is D-C and nothing
  more. Then the second opt-in real run, once, with both environment
  variables set: the runner binds the variant script at acceptance and opens
  a per-assertion Case on the real level-1 suite's named tests, judged by
  the test Check; the outcome is recorded verbatim in ADR-0019 the moment it
  happens, whatever it is;
- **D-D, the `.gitignore` yield**: `initializeWorkspace` becomes
  write-if-absent — an existing `.continuity/.gitignore` is left
  byte-untouched, whoever wrote it, and the acceptance narration says so in
  one neutral sentence naming the three local categories. The twin plants a
  foreign ignore file so the coexistence digest proof pins the fix on every
  chain run; unit tests cover both branches;
- **D-E, guard 1 at zero exceptions**: `CONTINUITY_REAL_CONSUMER_ROOT` is
  required, the runner's default path literal and the guard's
  `EVIDENCE_REACH_ALLOWED_FILES` allowlist are deleted, and guard 1 claims
  again, truthfully and without exceptions, that nothing in this repository
  encodes a path into an evidence repository. The runner still refuses
  loudly — never skips — naming the variables and never a real path;
  hermetic tests cover the three refusal modes;
- **D-F, the word surfaces**: the test Check's `report-unparseable` detail
  is sharpened to name the spec-default cause and the one-line fix —
  presentation within 1.0.0; the reason code, the pass/fail semantics, and
  the definition JSON bytes do not change. The README gains the signpost and
  the scenario-K bullet, the ceiling statement moves to its new honest form
  after the real run, and the fixture README points at the same signpost;
- **D-G, self-hosting**: the same ten facts, no eleventh; this repository's
  own increment-11 Case opened from the committed proposal
  `.continuity/cases/increment-11.case.json` (`case open --from`, ten
  conditions reading ADR-0019 and the phase heading), accepted with the
  human-floor Decision, run green on the already-accepted
  `project.increment-is-complete@1.0.0`, records committed;
- **ADR-0019** and `~/continuity-handoffs/inc12-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, or pull request** — in this repository **and in
  Nestfolio** — ever, without Fabio's explicit request. The authorization
  covers changing Nestfolio, not publishing it;
- **Nestfolio modification beyond D-C**: exactly the one-line variant script
  and its single local commit, nothing else in its tree, no history rewrite,
  no `.env` read or write, no dependency install in the source, no running
  its suites in the source (the recorded run happens in the disposable
  copy). `~/WebstormProjects/continuity-lab` remains read-only evidence.
  `test:real-consumer` runs exactly once, at checkpoint 6;
- **no model invoked on any path, no live call, no spend**;
- **no spec-reporter Check, no 1.1.0 of the test Check, no report-format
  auto-detection** — D-A is the resolution, not a deferral. No new Check of
  any kind: the Check count stays three. No change to the bytes of any
  official definition JSON (`*.check.json`, `*.procedure.json` under
  `packages/runtime/procedures/official/`) or the model catalog;
- **no change to the bytes of any ledger-cited file** (the two committed
  `.continuity/procedures/*.procedure.json`) and no change to
  `.continuity/profile.json` — the self rescan proposes no change;
- **no widening of the executor's command bounds** (120 s timeout, 1 MiB
  output cap, three-variable env allowlist) — no trip has ever forced one;
- no rung 2, no rung 3, no checkpoint manifest, no commit-subject Check, no
  escalation or failover (ADR-0013 D3), no unattended entry point before the
  ADR-0014 D10 seven-item list, no mutation of any working tree by
  Continuity, no mutating Procedure, no monetary figure on any product
  surface, no MCP/HTTP/SSE/Studio-on-runtime, Context Packs, Recipes, Areas,
  Run resume, feedback Signal emission, promotion or learning, SQLite read
  model, OTLP export, or multi-writer concurrency;
- **the four 2026-07-25 process-findings gaps stay cut** (each reason is in
  ADR-0017 D8).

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
10. `pnpm test:consumer` — now including scenario j
11. `pnpm guards` — guard 1 now with zero exceptions
12. `pnpm demo` — scenarios A–K, each ending as narrated
13. report the exact commands and results plus `git status --short`, the
    branch, that nothing was pushed, tagged, or opened as a pull request
    anywhere, and (from checkpoint 6 on) the Nestfolio commit hash, its
    one-line diffstat, and that Nestfolio was not pushed

Steps 2–12 are `pnpm verify`, hermetic. `test:live` stays opt-in, env-gated,
untouched, and not run. `test:real-consumer` stays outside every chain
script; checkpoint 6 runs it exactly once, deliberately, with both env
variables set — that run is a recorded act, not a chain step.

### Invariants this increment does not exercise

State this plainly in every report. Increment 11 invokes no model anywhere
and spends nothing. It does not demonstrate: the mutation-approval gate, the
feedback loop and its guards (invariant 7), Run resume, semantic scan
suggestions, Context Packs or Areas, escalation or retry, promotion or
learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP
export, or multi-writer concurrency. The grounding Check still verifies
quotation only. **No unattended consumer exists:** every Signal and every
Run in every ledger was started by a human at a keyboard. Nestfolio was
modified by exactly one owner-authorized line and its commit — a declaration
change, made under Fabio's 2026-07-25 authorization. Real adoption — the
consumer committing its own reviewed `.continuity/` — has still not happened
and is not claimed: the Procedure and Case proposal are still written into
the disposable copy by this repository's harness, labelled as the played
project hand.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report,
the next operation is the increment-12 design session, started with
`Run ~/continuity-handoffs/inc12-design.md`.
