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

## Current phase: Runtime increment 13 — real adoption, the acceptance half: the consumer's committed profile and ledger

**Replaced wholesale when a human opens the next phase.**

Increment 12 is complete on its branch and ADR-0020 is Accepted. The first
candidate it filed is this increment, resolved by the increment-13 design
session (design outcomes in `~/continuity-handoffs/inc13-implement.md`,
recorded in ADR-0021): real adoption completes in its **acceptance half** —
Nestfolio commits, in its own tree and by its owner's standing
authorization, exactly the three product-written files its own
`.continuity/.gitignore` has called portable truth since increment 2: the
accepted Project Profile binding the TAP variant script, the acceptance
ledger (the acceptance events and nothing else), and that courtesy ignore
file itself — and the opt-in runner retires the per-run acceptance acts,
reading the consumer's committed acceptance from tracked bytes at HEAD,
refusing loudly (a fifth pre-copy refusal mode) when the source does not
carry it, and accepting nothing per run but the human-floor Case Decision.
The coexistence proof changes class for exactly one file: the committed
ledger is asserted append-only — the post-run ledger begins byte-exactly
with the committed prefix and every appended line continues `seq` strictly
— while every other foreign file keeps strict byte-identity. The chain
grows scenario k and demo L, which also pin, for the first time through the
packed CLI, the product's corrupt-ledger fail-closed refusal and its
version-control remedy.

**The invariant statement:** this increment demonstrates, for the first
time on a real consumer, the state contract's full first sentence —
reviewed Git-portable configuration **and the immutable accepted-event
ledger** are authoritative in the consumer's own tree — and continues
invariant 6 through the same per-assertion Case on the real declared
level-1 suite. Invariant 8's rescan surface is exercised as the runner's
staleness narration: a proposed diff is the consumer's visible staleness,
never a machinery deviation.

**This increment invokes no model on any path, makes no live call, and
spends nothing.** Every Procedure in it is command + check only, both
recorded acts are command + check only, and there is no gated exception to
ask about.

### Authorized in this phase

The design outcomes D-A through D-F, resolved in
`~/continuity-handoffs/inc13-implement.md` and recorded in ADR-0021:

- **D-A, the acceptance commit**: Nestfolio commits, in its own tree,
  exactly three product-written files — `.continuity/profile.json` (the
  accepted Project Profile binding `test:continuity-level1:tap`, observe
  mode), `.continuity/ledger/events.jsonl` (the entire ledger as of the
  acceptance moment: the acceptance events and nothing else), and
  `.continuity/.gitignore` (the product's write-if-absent courtesy file,
  byte-exactly as `init --accept` wrote it) — captured from a disposable
  tracked-bytes copy where the product wrote them under the operator's
  review, then committed by the owner-authorized hand in one minimal,
  consumer-plausible local commit on top of `d35d609a`, never pushed.
  Deliberately not committed: no evidence, no per-run history, no
  recorded-answers file. No cryptographic event-chaining is added. **This
  increment's entire Nestfolio modification scope is D-A: the three files,
  their single local commit, and the read-only capture against the
  source.** The act — hash, diffstat, the three digests, HEAD-before — is
  recorded verbatim in ADR-0021;
- **D-B, the runner reads the committed acceptance and accepts nothing but
  the Case**: `tools/real-consumer/run-real-consumer.mjs` gains a fifth,
  pre-copy, read-only refusal mode (the source at HEAD does not carry
  `.continuity/profile.json` and `.continuity/ledger/events.jsonl` — exit
  1 via `EXIT_MACHINERY`, naming the two relative product paths and never
  a path into an evidence repository, covered hermetically); deletes
  `init --accept`, `procedure accept`, and `REAL_TEST_SCRIPT` with no
  fallback; narrates the rescan preview (`init --format json`) in place of
  the proposal narration — a proposed diff is the consumer's visible
  staleness, never a machinery deviation; keeps `case accept` as the
  per-run human-floor Decision; moves `ledger/events.jsonl` to the
  append-only coexistence class via a shared harness helper while every
  other foreign file keeps byte-identity; asserts the only modified
  tracked path in the copy is the ledger; and rewrites its header and
  narration honestly. The exit contract is untouched (ADR-0020 D-C:
  decided);
- **D-C, scenario k and demo L**: the shared append-only-continuation
  helper in `tools/harness/consumer-harness.mjs`; scenario k's five
  movements (the acceptance committed in the twin's history, the per-run
  arc from tracked bytes at HEAD, the sharpened coexistence with exactly
  one modified tracked path, the corrupt-ledger fail-closed refusal at the
  packed-CLI surface — a middle committed line, refused loudly and never
  repaired — and the version-control remedy recovering exactly the
  committed history); demo L ("the tree that remembers") mirroring it with
  narration. Scenarios a–j, demo scenarios A–K, both fixtures, and all
  twin constants stay byte-untouched;
- **D-D, the fourth recorded real run**: after D-A's commit exists and
  D-B/D-C are green, `pnpm test:real-consumer` exactly once, both
  environment variables set explicitly. It proves what no hermetic twin
  can: the product reading a real consumer's committed acceptance —
  profile and ledger — from its own tree's tracked bytes at HEAD,
  appending real per-run history after a real committed prefix,
  per-assertion Case verified on the real level-1 suite, the run's entire
  visible footprint in the consumer's tree one appended file. The outcome
  is recorded verbatim in ADR-0021 the moment it happens, whatever it is;
- **D-E, the word surfaces after the run**: the README's ceiling statement
  moves to its new honest form — the real consumer's tree carries both
  halves of its standing state, declaration and acceptance, committed by
  its owner's authorization; per-run acts are the opt-in runner start and
  the Case Decision; runs remain opt-in and human-started — and the
  README's structure listing and opt-in-runner paragraph absorb D-B in a
  sentence each. ADR-0020 is history: no edit beyond its Status line.
  ADR-0020's candidate 2 (the declaration paths as product surface) stays
  filed, disposed on the record in ADR-0021;
- **D-F, self-hosting**: the same ten facts, no eleventh (committed-ledger
  integrity has been published as the first fact since increment 2 —
  weighed and declined as duplicative, on the record); this repository's
  own increment-13 Case opened from the committed proposal
  `.continuity/cases/increment-13.case.json` (`case open --from`, ten
  conditions reading ADR-0021 and the phase heading), accepted with the
  human-floor Decision, run green on the already-accepted
  `project.increment-is-complete@1.0.0`, records committed;
- **ADR-0021** and `~/continuity-handoffs/inc14-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, or pull request** — in this repository **and in
  Nestfolio** — ever, without Fabio's explicit request;
- **Nestfolio modification beyond D-A**: exactly the three files and their
  single local commit on top of `d35d609a`; the capture act read-only
  against the source; nothing else in its tree, no history rewrite, no
  `.env` read or write, no dependency install in the source, no suite run
  in the source. `~/WebstormProjects/continuity-lab` remains read-only
  evidence. `test:real-consumer` runs exactly once, at checkpoint 5;
- **no committed run history, evidence, or recorded-answers in
  Nestfolio** — the acceptance prefix only; committing run history is the
  owner's later choice, not this increment's stretch goal;
- **no cryptographic chaining, signing, or new integrity field on the
  ledger** — schema + seq + fail-closed replay + git history, stated
  honestly, is this increment's guarantee;
- **no model invoked on any path, no live call, no spend**;
- **no new Check** (the count stays three), no spec-reporter Check, no
  1.1.0 of the test Check, no report-format auto-detection (ADR-0019 D-A
  is a resolution, not a deferral). No change to the bytes of any official
  definition JSON or the model catalog. No change to the bytes of any file
  whose digest a committed ledger cites (this repository's two committed
  Procedures; Nestfolio's committed Procedure and profile once D-A lands),
  and no change to either repository's `.continuity/profile.json` outside
  D-A — this repository's rescan proposes no change;
- **no reopening the exit-code contract** (ADR-0020 D-C: decided) — no
  fourth value, no split of refusal from deviation;
- **no declaration-paths product surface** (ADR-0020's candidate 2 stays
  filed) — the runner's committed-state paths remain the product's own
  fixed relative paths, named in the runner only;
- **no new allowlist in guard 1, ever** (ADR-0019 D-E), and no widening of
  the executor's command bounds (120 s timeout, 1 MiB output cap,
  three-variable env allowlist);
- no rung 2, no rung 3, no checkpoint manifest, no commit-subject Check,
  no escalation or failover (ADR-0013 D3), no unattended entry point
  before the ADR-0014 D10 seven-item list — committed acceptance is
  standing state a human-started run reads, not an invitation to wire the
  runner into anything, and the per-run Case Decision stays a per-run
  human act — no mutation of any working tree by Continuity, no mutating
  Procedure, no mutation-approval gate, no monetary figure on any product
  surface, no MCP/HTTP/SSE/Studio-on-runtime, Context Packs, Recipes,
  Areas, Run resume, feedback Signal emission, promotion or learning,
  SQLite read model, OTLP export, or multi-writer concurrency;
- **the four 2026-07-25 process-findings gaps stay cut** (each reason is
  in ADR-0017 D8).

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test` — the refusal suite five modes from checkpoint 3, the
   exit-mapping tests unchanged
7. `pnpm test:tap` — still publishing the same ten facts
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — scenarios a–j unchanged, plus k from
    checkpoint 2
11. `pnpm guards` — guard 1 still at zero exceptions
12. `pnpm demo` — scenarios A–K unchanged, plus L from checkpoint 2, each
    ending as narrated
13. report the exact commands and results plus `git status --short`, the
    branch, that nothing was pushed, tagged, or opened as a pull request
    anywhere, and (from checkpoint 4 on) the Nestfolio commit hash, its
    diffstat, and that Nestfolio was not pushed

Steps 2–12 are `pnpm verify`, hermetic. `test:live` stays opt-in,
env-gated, untouched, and not run. `test:real-consumer` stays outside
every chain script; checkpoint 5 runs it exactly once, deliberately — a
recorded act, not a chain step.

### Invariants this increment does not exercise

State this plainly in every report. Increment 13 invokes no model anywhere
and spends nothing. It does not demonstrate: the mutation-approval gate,
the feedback loop and its guards (invariant 7), Run resume, semantic scan
suggestions, Context Packs or Areas, escalation or retry, promotion or
learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP
export, or multi-writer concurrency. The grounding Check still verifies
quotation only. **No unattended consumer exists:** every Signal and every
Run in every ledger was started by a human at a keyboard. Real adoption is
now demonstrated in both halves — declaration and acceptance — as
committed standing state in the consumer's own tree, never pushed; the
per-run Case-acceptance Decision remains a per-run human act in the
disposable copy, and per-run history still lives and dies with each copy.

### Recommended next operation

When this increment is complete and Fabio has approved its closing report,
the next operation is the increment-14 design session, started with
`Run ~/continuity-handoffs/inc14-design.md`.
