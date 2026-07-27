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

## Current phase: Runtime increment 16 — the format revision

**Replaced wholesale when a human opens the next phase.**

Increment 15 is complete on its branch and ADR-0023 is Accepted. This
increment is the format revision — C1, C2, C4, C5, C6b and C8, as one
increment, resolved by the increment-16 design session (design outcomes in
`~/continuity-handoffs/inc16-implement.md`, recorded in ADR-0024). It is
the largest thing increment 15 filed and the only one with a deadline: the
revision is cheap only while both committed ledgers are owned and
unpushed, and that was re-verified open on 2026-07-27 — exactly two
committed ledgers exist anywhere, this repository's (338 events) and
Nestfolio's (40 events), both owned, neither pushed. The increment
performs the one deliberately irreversible act this product has taken: it
converts two committed append-only ledgers once, by the owner's hand,
proves every accepted event survives value-identical before either
conversion is committed, and re-scopes the strongest fact this repository
has — fact eleven — to name the one seam. The second epoch opens with the
corrected vocabulary from its first line.

**The invariant statement:** increment 16 exercises no invariant newly at
runtime. It makes invariant 5 structural — a failed run leaves its Case
open by schema construction rather than by engine behaviour — and it
re-states invariant 1's scope honestly: the accepted record is append-only
in its content always, and in its bytes within a format epoch, with the
one seam digest-linked and proven value-preserving. Invariant 4 is
exercised across the seam: every digest-pinned artifact accepted before
the conversion loads unchanged after it. The wording guard gains its
referent (C4) and no surface yet speaks it.

**This increment invokes no model on any path, makes no live call, and
spends nothing.** Every Procedure in it is command + check only, the one
recorded act is command + check only, and there is no gated exception to
ask about.

### Authorized in this phase

The design outcomes D-A through D-I, resolved in
`~/continuity-handoffs/inc16-implement.md` and recorded in ADR-0024:

- **D-A, the whole revision, one increment — and what "conversion"
  means**: C1 + C2 + C4 + C5 + C6b landed together, with C8 as how it
  lands. The conversion changes the container, never the content: every
  accepted event in both committed ledgers survives value-identical —
  same type, same `schema_version`, same `seq`, same `event_id`, same
  `at`, same data. Historical events are not renamed, re-versioned,
  upgraded, or rewritten; the three-versions-coexisting precedent
  governs. ADR-0024 states in its own words how this differs from the
  history-rewriting the product refuses, and what the append-only
  guarantee is scoped to: the accepted event content, always; the byte
  encoding, within a format epoch, with every seam digest-linked and
  value-preserving;
- **D-B, C1 — the persisted unit is the transition**: the second-format
  ledger file is self-describing — a format header first, then exactly
  one transition per line, each envelope preserved whole with its own
  `seq`, `event_id`, and `at`. Replay validates the header, checks `seq`
  contiguity across transitions, and drops only an incomplete final line
  — a whole transition, so tail truncation is transition-atomic by
  construction. A converted file's header names its provenance (the
  SHA-256 and event count of the final first-epoch revision's exact
  bytes); a new ledger's header has none. Historical events convert one
  per transition — the first format recorded no transition boundaries and
  the conversion invents none. Reading the first format is refused by
  name, not misreported as corruption; the conversion tool owns the only
  v1 parser. The header is the seam's one-time record, not a chaining
  mechanism. Proven red-first by a torn-transition test recorded verbatim
  in ADR-0024. C1 makes tail truncation transition-atomic; it does not
  make the tail durable between owner commits, and no surface, test
  name, or ADR sentence may claim the torn-write window is closed;
- **D-C, C2 — the split**: the Case carries acceptance
  (`proposed | accepted`) and lifecycle (`open | completed`) as two
  facts; `blocked` is demoted to a derived attention reason, computed in
  projection, never persisted and never re-fused into a single status
  word. `case.blocked` leaves the current-version vocabulary; a failed
  verification leaves the Case open by schema construction. The Run
  carries an execution outcome (`pending | succeeded | failed |
interrupted`) and a verification outcome (`pending | passed | failed`);
  lifecycle is derived. `rejected` and `cancelled` do not enter the enums
  — no shipped transition can produce them; the narrowing is recorded in
  ADR-0024. Historical events are never rewritten; the projection upcasts
  them per the table bound in the handoff and recorded in ADR-0024.
  Existing surfaces speak the new facts as two facts; no new query,
  command, listing, or surface; the exit contract 0/1/2 is untouched in
  substance — only the words naming the middle state change;
- **D-D, C4 — a Run names the source revision it ran against**:
  `run.started` records the HEAD commit plus a dirty flag where the
  workspace is a git repository, and an explicit `untracked` marker where
  it is not — never a silent absence. Check results inherit the subject
  through the Run; no new field on `check-result`. Harness copies record
  the copy's own HEAD — the record claims no more. Scenario assertions
  assert shape, not stable SHAs. No surface computes or prints "current
  tree differs" this increment: C4 lands the referent; the comparison
  sentence waits for a surface that needs it;
- **D-E, C5 — the two renames, without touching a pinned byte**: new
  capture events are written as `signal.captured` at the new envelope
  version; `signal.accepted` remains valid only at the historical
  versions, and the projection treats both as captures. The canonical
  executor name is `inference`; `agent` remains schema-valid as a frozen
  deprecated alias, dispatched identically, solely so the committed
  digest-pinned `project.name-verifying-tests.1.0.0` artifact loads
  byte-identical — a contracts-level test pins that no in-repo authored
  definition uses it. `delegation` is reserved, not defined. The official
  `name-verifying-tests` copies move to `inference` (no committed record
  pins their bytes);
- **D-F, C6b — the acceptance is reconstructible, and the window
  closes**: the `profile.accepted` event carries the accepted Profile
  itself, whose canonical JSON hashes to the `profile_digest` beside it,
  asserted at append. On a profile-digest mismatch, if the on-disk bytes
  are exactly a previously accepted revision and the newest acceptance
  event carries a reconstructible Profile matching its recorded digest,
  the store completes its own interrupted projection through the atomic
  writer, reports that it did so, and proceeds; any other mismatch still
  refuses with drift exactly as today. Proven red-first, recorded
  verbatim in ADR-0024. Historical acceptances carry no Profile; the
  completion rule never applies to them; no backfill;
- **D-G, C8 — the conversion, by the owner's hand, proven before
  committed**: a versioned, tested program under `tools/` — never a
  product command, never in a consumer path or chain script — owns the
  only first-format parser, refuses any anomaly rather than guessing,
  writes the format-2 file, and verifies value-identity, header digest
  and count, and a green replay before reporting success. This
  repository's ledger (338 events) converts at checkpoint 5 with the
  self-host fact readers taught the second format in the same
  checkpoint; the conversion commit carries the converted ledger exactly
  — no appended suffix. Nestfolio's ledger (40 events) converts at
  checkpoint 6 as one file in one commit, its fifth unpushed. Fact
  eleven is taught its seam in this increment, by the thing that needed
  it: byte-prefix within a format epoch, exactly one seam, the
  successor's header naming the SHA-256 and event count of the
  predecessor's exact final bytes, unwrapped events value-identical; the
  falsifiability twin grows to prove the taught fact still bites;
- **D-H, the eighth recorded run**: after both conversions and a green
  chain, `pnpm test:real-consumer` once, both standard variables set
  explicitly at the keyboard, the capture variable deliberately unset.
  The revision changes how every event is persisted and read; this run
  proves it on the real consumer's converted committed history. The
  outcome is recorded verbatim in ADR-0024 the moment it happens. Its
  suffix evaporates, deliberately. Nestfolio ends this increment at
  exactly five unpushed commits, tree clean;
- **D-I, self-hosting**: eleven facts — no twelfth; fact eleven's
  statement changes form and that is this increment's whole self-hosting
  story; the fact count is not a score. This repository's increment-16
  Case: committed proposal `.continuity/cases/increment-16.case.json`,
  opened with `case open --from` on the converted ledger, accepted with
  the human-floor Decision, run green on the already-accepted
  `project.increment-is-complete@1.0.0` — bytes and digest untouched,
  loading across the seam exactly as before. The core spec's §5
  sequencing sentences and landed entries gain short
  landed-in-increment-16 notes, recorded in ADR-0024 as decisions; §6
  step 4's sentence stands as written, inherited by the C3 increment;
- **ADR-0024** and `~/continuity-handoffs/inc17-design.md`;
- local commits on the increment branch, one per green checkpoint.

### Not authorized in this phase

- **no push, tag, or pull request** — in this repository **and in
  Nestfolio** — ever, without Fabio's explicit request;
- **Nestfolio: one file, one commit, one recorded run** — exactly
  `.continuity/ledger/events.jsonl`, converted by the verified tool,
  committed locally as its fifth unpushed commit, then one read-only
  recorded run with capture unset. Nothing else changes in its tree;
  `~/WebstormProjects/continuity-lab` remains read-only evidence,
  untouched;
- **no rewriting of accepted history, anywhere, in any form**: the
  conversion preserves every committed event value-identical or it
  stops. No renaming, re-versioning, backfilling, or "improving" of any
  historical event; no invented transition grouping; no touching the
  bytes of any committed digest-pinned artifact (this repository's two
  committed Procedures and Nestfolio's committed Procedure and Profile);
  no change to either repository's `.continuity/profile.json`;
- **no second seam**: one conversion per repository, once. If a
  conversion commits and later proves wrong, that is a stop-and-ask, not
  a re-conversion;
- **no migration programme**: no seal record, no forward-write barrier,
  no rollback window, no stale-clone quarantine, no `migrate` product
  command, no v1 read path in the runtime. The tool is the only v1
  parser and lives in `tools/`;
- **no cryptographic chaining, signing, or per-event integrity field on
  the ledger** — the seam header's one-time provenance digest is the
  stated exception and its boundary;
- **no new surface for C2/C4**: no new query, no new command, no
  attention listing, no "current tree differs" computation or wording
  anywhere; no re-fused single status word on any surface;
- **no `rejected`, `cancelled`, `unknown`, or `inconclusive`** enum
  values; no `delegation` executor definition; no producer-identity
  field;
- **no C3 in any form**; no lock release between transitions, no
  liveness marker, lease, fence, queue, heartbeat, or cancellation
  machinery. The lock-premise test stays green untouched;
- **no Flow 1 work of any kind**: no delegation executor, no
  standalone-clone worker, no `poll`, no external write by any product
  surface, no credential handling, no Brief artifact;
- **nothing else from the deferral ledger**, and nothing removed from
  it;
- **no new Check** (the count stays three), no new consumer or demo
  scenario files (expectation edits under the enumeration rule are not
  new scenarios), no report-format auto-detection, no widening of the
  executor's command bounds (120 s, 1 MiB, three-variable allowlist), no
  new allowlist in guard 1, ever, no reopening of the exit-code contract
  (0/1/2 — the words may change, the codes and their meanings may not),
  the declared boundary (TAP only), the capture surface's shape, the
  three-seam across-commits resolution, or evidence non-retention;
- **no runner-commits surface, ever**; no runner audit of the consumer's
  git history;
- **no model invoked on any path, no live call, no spend**;
- no rung 2, no rung 3, no unattended entry point before the ADR-0014
  D10 seven-item list, no mutation of any working tree by Continuity, no
  mutating Procedure, no monetary figure on any product surface, no
  MCP/HTTP/SSE/Studio-on-runtime, Context Packs, Recipes, Areas, Run
  resume, feedback Signal emission, promotion or learning, SQLite read
  model, OTLP export, or multi-writer concurrency;
- **the four 2026-07-25 process-findings gaps stay cut** (ADR-0017 D8);
- **the wording guard is binding everywhere** (ADR-0022 D-E): a
  committed ledger records what was verified _then_, at those digests —
  no surface may read as "this tree is verified". C4 gives "then" a tree
  referent and changes nothing about this rule.

### Expected verification set for a complete checkpoint

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm contracts:check`
6. `pnpm test` — plus the torn-transition test (checkpoint 2), the
   completion-rule tests (checkpoint 4), and the conversion tool's
   tests; the refusal suite grows the targeted first-format refusal; the
   exit-mapping tests keep their codes with the revised words; increment
   15's four tests stay green untouched
7. `pnpm test:tap` — **eleven** facts throughout; fact eleven in its
   taught form from checkpoint 5 on
8. `pnpm build`
9. `pnpm test:e2e`
10. `pnpm test:consumer` — scenarios a–l green; expectations change only
    where the revised vocabulary surfaces, and every changed expectation
    is enumerated in ADR-0024
11. `pnpm guards` — guard 1 still at zero exceptions
12. `pnpm demo` — scenarios A–M, each ending as narrated; same
    enumeration rule
13. report the exact commands and results plus `git status --short`, the
    branch, that nothing was pushed, tagged, or opened as a pull request
    anywhere, and (from checkpoint 6 on) Nestfolio's exact state: five
    unpushed commits, tree clean, exactly one file changed relative to
    `5f986a69`

Steps 2–12 are `pnpm verify`, hermetic. `test:live` stays opt-in,
env-gated, untouched, not run. `test:real-consumer` stays outside every
chain script; this increment runs it **exactly once, deliberately** —
checkpoint 6 — one recorded act, never a chain step.

Unlike increment 15, this increment cannot claim scenarios and demos
byte-untouched — a vocabulary revision surfaces. The honest equivalent is
the enumeration: every changed expectation listed in ADR-0024, and
anything not on that list byte-untouched.

### Invariants this increment does not exercise

State this plainly in every report. Increment 16 invokes no model
anywhere and spends nothing. It exercises no invariant newly at runtime;
it makes invariant 5 structural, re-states invariant 1's scope honestly
at the one seam, and proves invariant 4 across that seam (every pinned
artifact loads unchanged). It does not demonstrate: the mutation-approval
gate, the feedback loop and its guards (invariant 7), Run resume,
semantic scan suggestions, Context Packs or Areas, escalation or retry,
promotion or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read
model, OTLP export, or multi-writer concurrency. The grounding Check
still verifies quotation only. **No unattended consumer exists:** every
Signal and every Run in every ledger was started by a human at a
keyboard, and every commit in every tree was made by a human hand. The
eighth run's evaporated suffix is one more standing proof the default did
not move. Two things this increment specifically does not prove about its
own revision: no test pulls the plug (fsync is not power-loss proof), and
the conversion is proven on macOS only.

### Recommended next operation

When this increment is complete and Fabio has approved its closing
report, the next operation is the increment-17 design session, started
with `Run ~/continuity-handoffs/inc17-design.md`.
