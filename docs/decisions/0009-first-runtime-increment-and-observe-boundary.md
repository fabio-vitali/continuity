# ADR-0009: First Runtime Increment and the Observe Boundary

- Status: **Accepted** (2026-07-22, by product direction after the increment-1
  completion report and its demo evidence)
- Date: 2026-07-21
- Scope: the runtime boundary of increment 1 — what Observe mode means
  operationally, how state is persisted, what is distributed, how telemetry is
  bounded, and what is deliberately not built

This record documents the decisions taken while writing the first executable
product code. It was ratified on 2026-07-22, which opens the gate to
increment 2.

## Context

Stage 0 produced the mental model — concept model, target architecture, ADRs
0001–0008, diagrams, typed fixtures, and the Studio prototype — without any
runtime behavior. The first runtime increment has to turn one narrow slice of
that model into working code without quietly acquiring capabilities the model
says need human gates.

The risk is asymmetric. A missing feature is visible; an over-claimed safety
property is not. So this increment leads with a property that a test can prove
rather than with a feature set, and it records what it does **not** prove with
the same care it records what it does.

## Proposed decision

### 1. Observe mode has an operational definition

**Observe mode means: Continuity writes nothing outside `.continuity/`.**

This is asserted from inside an isolated consumer copy, after the complete path
from onboarding to a verified Case has run: `git status --porcelain` in the
consumer lists only `.continuity/` paths. The engine additionally refuses to
start a Run whose Procedure declares `mutating: true` while the reviewed profile
mode is `observe`, with the typed failure `mode-forbids-mutation`.

**Honesty note.** Continuity does **not** sandbox the consumer's own declared
command. The guarantee is about what _Continuity_ writes. The consumer test
additionally asserts that running the fixture's own test command leaves its
working tree unchanged, but that is an observation about this fixture, not a
containment guarantee about arbitrary consumer commands. A consumer whose test
command writes files will produce those writes; Continuity neither prevents nor
conceals them.

The modes `guide` and `execute` are valid schema values whose engine support
does not exist. A profile requesting one fails with an explicit "not supported
in this version" error rather than degrading silently into Observe.

### 2. Portable truth is an append-only JSONL ledger with an in-memory replay projection

Two Git-portable categories are authoritative, both under `.continuity/`:
`profile.json` (the reviewed Project Profile) and `ledger/events.jsonl` (the
append-only ledger of accepted domain events). Evidence payloads, the lock, and
diagnostic capture are local and git-ignored by a `.continuity/.gitignore` that
Continuity writes on `init --accept`.

The read model is an in-memory projection rebuilt by replaying the ledger at the
start of every command, produced by a pure reducer in `core`.

**Deviation from `target-architecture.md`.** That document names SQLite (with
`better-sqlite3`) as the initial local read model. **SQLite is deferred.** At
this scale replay is fast, and forcing the replay path to be real from the first
day is the invariant worth proving: if the projection is only ever built by
replay, it cannot silently diverge from portable truth. Snapshots are deferred
for the same reason. The storage port keeps SQLite addable later without a
domain change.

Ledger mechanics that follow from fail-closed persistence:

- every event is schema-validated before it is written;
- all events produced by one command are serialized into a single buffer and
  written with one append plus `fsync`, so partial application is impossible;
- `seq` is monotonic and assigned by the ledger;
- **atomicity is per accepted transition, not per CLI invocation.** All events of
  one transition are serialized into a single buffer and written with one append
  plus `fsync`, so a transition can never be partially applied. A `run start`
  spans several transitions on purpose: `run.started` has to be durable before
  the Run executes, or a process that dies mid-Run would leave nothing behind
  and the interruption rule could not detect it. Writing a whole invocation as
  one buffer would make "a Run left `running` with no live lock holder"
  unreachable, so the two rules are reconciled at the transition boundary;
- a single-writer exclusive lock guards every mutating command; a live holder is
  exit code 3;
- on replay, a trailing incomplete line at end of file is treated as a
  crash-truncated write, ignored with a warning, and truncated on the next
  append; an invalid line anywhere else is fatal — the engine fails closed and
  never repairs history silently.

### 3. One publishable artifact with private internals

All `packages/*` remain private. `apps/continuity` builds to a single bundled
ESM file published as the `continuity` package exposing the `continuity` bin,
shipping `dist` and `schemas` — the canonical schemas are a public contract. The
published manifest contains no `workspace:` specifier and no dependency on any
private package; the consumer test asserts this.

### 4. OpenTelemetry with no exporter, and an enforced semantic-convention allowlist

Continuity adopts `@opentelemetry/api` and `@opentelemetry/sdk-trace-node`,
registered in the composition root with **no exporter**. OTLP export stays out of
scope and off. The dependency is taken for real W3C trace and span identifiers
rather than hand-rolled `traceparent` generation.

Under `--capture diagnostic` a local span processor writes sanitized spans to a
local file carrying an explicit `expires_at`, which `inspect` reports. Under
`standard` and `minimal`, nothing is retained.

`continuity.semconv/0.1.0` is a typed allowlist in `packages/contracts`, derived
from the table in `docs/architecture/target-architecture.md` and exposed through
a helper that **throws on a non-allowlisted attribute key**. The allowlist is
contract-tested — names, types, bounded enum values, and the rule that no
identifier is used as a metric label — before telemetry is emitted.

The three planes are enforced by construction and proven by test: the ledger
produced by one command is byte-identical across all four `--verbosity` values
and across all three `--capture` values, and a disabled or failing telemetry
path changes neither the Run outcome nor the ledger.

### 5. No `agent` executor in the first runtime increment

Increment 1 contains no `executor: 'agent'` step and never invokes a model. The
human authors the Case: a Signal proposes attention, and a human states the
intended outcome and the completion condition. This makes invariant 3 structural
rather than merely policed.

**ADR-0007 schema-timing clarification.** ADR-0007 defers "the canonical JSON
Schema (Draft 2020-12) for the new contracts (execution, composed-context,
model-catalog, context-pack), which arrives with the runtime". Read literally
that would place those schemas in this increment. The intended reading, recorded
here rather than resolved silently, is that they arrive with **the increment
that introduces `agent` steps**, not with the first runtime increment. Writing
schemas for records nothing produces would advertise capability that does not
exist.

### 6. Feedback emission is deferred, and the explanation contract stops requiring a report about it

This increment emits no feedback Signal and implements no FeedbackGuard. A
failing Check ends in a blocked, explained Case. There is no self-observation,
so there is nothing to guard, and a partial guard would be worse than none.
**Invariant 7 is therefore not exercised and must not be claimed.**

`run-explanation.schema.json` previously **required** `feedback_safety` at the
root, including a rate limit and a circuit breaker. A runtime emitting those
values while no code enforces them would advertise a capability that does not
exist — precisely the failure mode the Stage 0 fixture rules forbid, now on a
real product surface. Therefore:

- `feedback_safety` becomes **optional**;
- the explanation `schema_version` moves from `0.1.0` to `0.2.0`;
- the runtime **omits the object entirely**;
- the Stage 0 fixture keeps emitting it and stays valid.

The change is a required-field removal, so it is a version bump under the rule in
§"Contract versioning" below. When the FeedbackGuard exists, the runtime starts
populating the field again without a further schema change.

### Contract versioning

JSON Schema is the source of truth; TypeScript types for persisted records are
**generated** from the schemas into a committed file, and `pnpm contracts:check`
fails the build when they drift. Hand-written types for persisted records are a
defect.

Every schema carries an explicit `schema_version` in its instances. Adding an
optional field is additive. Changing a field, removing one, or removing a
required constraint requires a version bump and a migration note in this record.

Migration notes so far:

- `run-explanation` `0.1.0` → `0.2.0`: `feedback_safety` is no longer required.
  Readers of `0.1.0` documents remain correct; writers must not assume the field
  is present.

## Consequences

### Positive

- The safety claim is falsifiable: one command reproduces it in an isolated
  copy, and the assertion is a `git status` rather than a paragraph.
- Deferring the `agent` executor removes the entire model-facing surface from
  the first increment, so nothing about model selection, context, or cost can be
  half-built.
- Replay-only projection keeps portable truth and the read model provably in
  step, and makes ledger corruption a loud failure instead of a silent one.
- Scenario B — a declared test that is skipped, so the command exits 0 while the
  Check fails — makes invariant 6 demonstrable rather than asserted.

### Costs and risks

- Replay on every command is O(ledger). It is fast at fixture scale and will
  need snapshots or the deferred SQLite read model before it is not.
- A single publishable bundle hides its internal structure from consumers, which
  is intended, but means a consumer-visible defect cannot be patched by
  overriding one internal package.
- The Observe guarantee covers Continuity's own writes only. That boundary is
  narrower than "Continuity is safe to run", and every surface that states it
  must state the limit with it.
- Making `feedback_safety` optional weakens a consumer's ability to assume the
  field exists. That is the honest trade: the alternative was emitting numbers no
  code enforces.

## Alternatives considered

- **Ship SQLite now, as the target architecture names it.** Rejected for this
  increment: it adds a native dependency and a second source of read truth before
  the replay path has ever been exercised. Deferring it keeps the invariant
  provable and the dependency count proportionate.
- **Emit `feedback_safety` with placeholder values.** Rejected: it would report a
  rate limit and circuit breaker that nothing enforces. Removing the requirement
  is a smaller lie than satisfying it falsely.
- **Include one trivial `agent` step to prove the executor shape.** Rejected: it
  would drag model resolution, context composition, cost, and their gates into an
  increment whose deliverable is a safety boundary.
- **Hand-roll `traceparent` generation instead of taking the OpenTelemetry
  dependency.** Rejected: correlation identifiers are a contract surface, and a
  hand-rolled implementation would be a second, divergent definition of W3C Trace
  Context.
- **Assert the Observe property with a filesystem watcher inside the product.**
  Rejected: a self-report is not evidence. An external `git status` in an
  isolated copy is.

## What this increment does not demonstrate

Reproduced verbatim in the completion report. Claiming any of these is a defect,
even if the code seems close.

Increment 1 does **not** demonstrate: the mutation-approval gate (no mutating Run
exists); the feedback loop and its guards (invariant 7); Run resume (interruption
is detected, not resumed); rescan and Project Profile diffs, so only the accept
branch of invariant 8 is exercised; semantic scan suggestions; any `agent` step,
model selection, context composition, or cost (ADR-0007); promotion or learning
at completion (ADR-0008); HTTP, SSE, MCP, or Studio-on-runtime; any Signal
adapter — ingress is CLI-only, so the Signal Gateway is a validated entry point
and nothing more; the SQLite read model; OTLP export; multi-writer concurrency.

## Review prompts

- Is "Continuity writes nothing outside `.continuity/`" the right operational
  definition of Observe mode, and is the un-sandboxed consumer command an
  acceptable stated limit?
- Is deferring SQLite in favour of replay-only projection the right trade at this
  stage, and what ledger size should trigger revisiting it?
- Is removing the `feedback_safety` requirement preferable to emitting
  unenforced values, and is a `schema_version` bump the right granularity?
- Does scenario B communicate invariant 6 clearly enough to a reviewer who has
  not read this record?
