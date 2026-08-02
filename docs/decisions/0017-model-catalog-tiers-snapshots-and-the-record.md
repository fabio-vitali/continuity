# ADR-0017: The Catalog Meets Model Churn — Tiers, Snapshots, and the Record

- Status: **Accepted** (2026-07-25, Fabio approved the increment-9 completion report by opening the increment-10 design session)
- Date: 2026-07-25
- Scope: increment 9 — does a Model Catalog entry id name a capability tier or
  a model generation? Ships the refresh (Opus 5, Sonnet 5, Fable 5 offered;
  Haiku 4.5 kept, not offered), the `catalog_version` Run-record snapshot, the
  retirement of the unread `capabilities` array, the `offered` field, the
  ADR-0007 amendment written into ADR-0007 itself, the executed ADR status
  changes (ADR-0001–0006 Accepted, ADR-0008 stays Review Draft), and the
  disposition of the four 2026-07-25 process-findings gaps.
- Supersedes nothing. Amends ADR-0007 (the `modelDefault`/`capabilities`
  shape, written into ADR-0007's own text). Extends ADR-0012 D2
  (`answered_via`/binding-vs-advisory) and ADR-0016 D9 (the increment-9
  candidate this increment answers).

## Context

ADR-0016 D9 named the increment-9 candidate: Claude Opus 5 shipped
2026-07-25, the shipped catalog still listed `anthropic.claude-opus-4-8`,
nothing was broken, but the first real model-generation change turned the
Model Catalog from a quiet resource into a real design seam. The same day, a
process-findings review (`~/continuity-handoffs/process-findings-2026-07-25.md`)
found four concrete defects clustered in that seam — a required-but-unused
schema field, an unmarked decision supersession, a stale architecture line,
and an ADR left a Stage 0 draft five increments after the runtime consumed it
— plus a broader pattern: "where a decision became an executable check, it
held; where it stayed prose, it drifted." This increment answers the tier
question the catalog refresh forces, and closes the four concrete defects
where they actually live.

## Decision

### D1. An entry id names a capability tier, not a model generation

The tier names are the vendor's own product lines — Opus, Sonnet, Fable,
Haiku — not an invented strength ranking. The concrete generation lives only
in `label` and `answered_via.wire_model_id`: the schema already carried this
split (ADR-0012 D2 built it for routing, not for this reason), so nothing new
had to be invented — naming discipline going forward was the only change.

Four ids: three stay tier-named (`anthropic.claude-sonnet`,
`anthropic.claude-opus`, `anthropic.claude-fable`, all new), one stays
generation-named (`anthropic.claude-haiku-4-5`, unchanged bytes and id) because
a frozen accepted Procedure
(`.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json`)
cites it as its advisory `requested` field and Haiku 4.5 has not itself had a
generation change. `anthropic.claude-opus-4-8` is removed —
`grep -rn "claude-opus-4-8" .continuity/` (re-run at checkpoint 4, matching
ADR-0016 D9's own search) found it nowhere as a `catalog_id`/`model_id`
binding, only as a free-text `reported_model_id` self-report in the ledger and
in `recorded-answers.json`, both untouched.

**The migration rule for the future, written down rather than built as
machinery:** when a tiered entry's generation next churns (Opus 6), bump the
catalog version and update that entry's `label`/`wire_model_id` in place — the
`id` never moves, so every Procedure binding `anthropic.claude-opus` keeps
resolving, now to the newer generation, visible via the new `catalog_version`
snapshot (D2) on every execution recorded after the bump. When a legacy
generation-named entry's generation churns (Haiku 5), mint a new tier id for
future work and leave the old dated id resolvable, `offered: false` (D4),
removed only once nothing cites it — the same test this increment just ran
for `anthropic.claude-opus-4-8`.

**This does not overturn ADR-0007's rejection of "abstract tiers only."** That
alternative was rejected because "a design-time default needs to name a
concrete, replaceable model to be actionable" — no concrete resolvable
referent. Every tier id here still resolves, through `wire_model_id`, to one
concrete wire model, exactly as a generation-named id always has. What moved
is narrower than it looks: _where_ the generation detail lives, not whether a
concrete referent exists. Say this explicitly in the ADR-0007 amendment
(D6) — it is not a reversal.

**This does not smuggle in escalation.** Tiers make "bind the next tier up"
mechanically trivial to write, and this increment deliberately does not write
it. ADR-0013 D3's gate is unchanged: a Procedure still names one exact catalog
id, chosen by a human publishing a reviewed definition. Neither re-open
condition (a second agent step with genuinely varying difficulty; one observed
failure a human judged a stronger model would have answered) is met.

### D2. `catalog_version` is a Run-record snapshot, captured at the actual routed invoke

An optional `catalog_version` (semantic version string) on
`step-execution.schema.json`, sibling to `model_id`/`effort`/`selected_by` — a
pure additive widening. It is captured inside `CatalogRoutedAnswerSource.invoke`,
after the catalog read that decides the channel, and attached to the
`ModelInvocationResult` regardless of which channel answers (replay,
submission, or live) — not at Procedure load-time validation, which reads the
same shipped file today but is a distinct, earlier read; the code comment at
the capture site says so explicitly, because the two reads agreeing today is
not a guarantee they always will.

It surfaces on `run-explanation.schema.json`'s embedded execution shape
(optional, beside `selected_by`) and on `inspect case`'s per-answer view,
labeled plainly: `"Resolved from Model Catalog v1.2.0 at the time this step
ran."` — the same style already used there for provenance and the advisory
request. `inspect run`'s output is, and was already, a raw JSON dump of the
explanation regardless of `--format`; no separate text renderer exists to add
a label to, and building one is new CLI surface this increment does not
authorize, so the field's presence in that JSON _is_ the surfacing there.

Replay proof: every execution recorded before this increment lacks the field
entirely, and three tests prove this stays true — a dedicated schema test
(`step-execution.schema.json` validates an execution object with no
`catalog_version` at all), the pre-existing "projects the execution into the
unchanged explanation contract" test (which never sets the field and still
passes unmodified), and the Studio fixture's own Ajv validation of
`run-explanation.schema.json` (which also never sets it). Absence is never
treated as an error or as "version unknown."

This is **product truth**, per ADR-0007's three-planes rule (the recorded
choice of model, effort, and context is product truth), because it is part of
what determined the recorded choice — not diagnostics.

### D3. `capabilities` is retired — required-but-unused became a defect nowhere, not optional-but-unused

The 2026-07-25 process-findings review is right that making an unused field
optional is the same defect wearing a lighter disguise. `capabilities` is
removed from every reader and writer: `queries.ts`'s catalog-entry projection
(both branches, including the "Unknown model..." fallback), the Studio-only
`AvailableModel` type and its fixture/render code (`studio-fixture.ts`,
`AutomationsView.tsx`'s "Capabilities" card row), and every test fixture or
assertion that supplied or expected it.

**Mechanical deviation from the handoff.** The handoff said "drop
`capabilities` from `required` and drop its property definition" for
`model-catalog.schema.json`, and separately said "0.1.0 and 0.2.0 stay in the
enum and stay validatable exactly as today (their fixtures still carry
`capabilities: []`, which the schema does not need to forbid)." Those two
instructions are in tension under `additionalProperties: false`: dropping the
property definition entirely would make a fixture that still supplies
`capabilities: []` fail validation as an unknown property, which directly
contradicts "does not need to forbid." This implementation keeps the
`capabilities` property definition in `model-catalog.schema.json` (unchanged
type, an array of non-empty strings) but removes it from `required` — so a
0.1.0/0.2.0 catalog that still carries `capabilities: []` validates exactly as
before, and a 0.3.0 catalog that omits it entirely also validates. Nothing
reads it either way. For `run-explanation.schema.json`'s embedded execution
shape there is no such tension — that document is generated fresh on every
inspection, never a stored historical artifact — so `capabilities` is dropped
from both `required` and `properties` there, completely.

`schema_version` gains `"0.3.0"` in the enum; `"0.1.0"` and `"0.2.0"` stay
accepted. The both-versions-accepted contract test extends to
0.1.0/0.2.0/0.3.0 accepted, 0.4.0 refused, plus a dedicated test proving an
entry without `capabilities` validates under 0.3.0 while an entry that still
carries it validates under 0.1.0/0.2.0 — the retirement proven both ways, not
just asserted.

What `capabilities` was meant to answer (ADR-0007: "a neutral capability
requirement travels beside a concrete default") is now answered by the tier id
itself: a Procedure names a tier, and the tier's `supported_efforts` and
channel are the only capability signal any real code reads (the router, the
adapter). This is finding #1 of the process-findings review, fixed by direct
removal rather than a new reader.

### D4. `offered` separates what the catalog can resolve from what a human is offered

An additive optional boolean on each `model-catalog.schema.json` entry.
Absent means `true` — every entry offered, which is what every prior catalog
meant. Set to `false` only on `anthropic.claude-haiku-4-5`; absent (true)
everywhere else, including the two non-model channels. Presentation-only: it
gates no Procedure authoring and no Run execution — a human may still
explicitly bind a non-offered id, which is exactly why the frozen Procedure's
advisory `requested` field keeps working unchanged. No listing/wizard surface
exists yet to render it, and none is built to justify the field; it ships
correctly now because it costs nothing to be correct now.

### D5. The refresh: `model-catalog.1.2.0.json`, sourced numbers, no code change to the adapter

New file `packages/runtime/models/model-catalog.1.2.0.json`
(`schema_version: "0.3.0"`, `version: "1.2.0"`), replacing `1.1.0.json`
wholesale — the same one-file-at-a-time convention every prior refresh used;
old version files are not kept around.

| id                           | `wire_model_id`      | `cost_relative` | `supported_efforts` | `offered`     |
| ---------------------------- | -------------------- | --------------- | ------------------- | ------------- |
| `recorded.no-model-invoked`  | — (replay)           | 0               | `["low"]`           | true (absent) |
| `external.agent-supplied`    | — (agent-submission) | 0               | `["low"]`           | true (absent) |
| `anthropic.claude-haiku-4-5` | `claude-haiku-4-5`   | 1               | `["low"]`           | **false**     |
| `anthropic.claude-sonnet`    | `claude-sonnet-5`    | **2**           | all five            | true (absent) |
| `anthropic.claude-opus`      | `claude-opus-5`      | **5**           | all five            | true (absent) |
| `anthropic.claude-fable`     | `claude-fable-5`     | **10**          | all five            | true (absent) |
| `anthropic.claude-opus-4-8`  | —                    | —               | —                   | **removed**   |

`cost_relative` restated explicitly (closing the "two readings" the
process-findings review flagged): `1` is the cost of the cheapest
model-backed (`anthropic-messages`) entry; the two non-model channels are
structurally free at `0`, a different thing from "cheap," and not what `1` is
relative to. Numbers are sourced, not invented, from Anthropic's own published
pricing (`platform.claude.com/docs/en/about-claude/pricing`, fetched
2026-07-25): Claude Sonnet 5 $2/MTok input (introductory pricing, in effect
through 2026-08-31; $3 standard pricing takes effect after), Claude Opus 5
$5/MTok, Claude Fable 5 $10/MTok, against Claude Haiku 4.5's $1/MTok baseline
— the same input-price-ratio-to-Haiku methodology the existing
`anthropic.claude-opus-4-8` entry already used (`cost_relative: 5`, which
matches Opus 4.8's real $5/MTok price, confirming the convention rather than
inventing one). Haiku 4.5 verified still the cheapest live entry.

`supported_efforts` is likewise sourced, not assumed from Opus 4.8's prior
behavior: Anthropic's effort documentation
(`platform.claude.com/docs/en/build-with-claude/effort`, fetched 2026-07-25)
states plainly "Claude Opus 5 supports all five effort levels," and lists
Claude Sonnet 5 and Claude Fable 5 in both the `xhigh`- and `max`-capable
model lists — all three tiers take `["low", "medium", "high", "xhigh",
"max"]`. Claude Haiku 4.5 does not appear in the effort-parameter-capable
model list at all, confirming the existing single-effort entry is still
correct and untouched.

**The adapter needed no code change**, confirmed by reading
`anthropic-messages-source.ts` rather than assumed from the handoff: it
already resolves `wireModelId` generically from the catalog entry, already
maps effort/thinking purely from `supportedEfforts.length > 1`, and already
accepts a dated-snapshot echo of any declared id (`startsWith(wireModelId-)`).
Proof: a new hermetic test in `anthropic-messages-source.test.ts` dispatches
all three new tier ids through the real adapter code with a fake `fetchImpl`
and checks the correct `wireModelId` and effort mapping, plus a second test
proving the dated-snapshot echo rule for all three.

`tools/guards/check-boundaries.mjs`'s hardcoded catalog filename constant was
updated to `model-catalog.1.2.0.json`; `pnpm guards` re-verified the "no
tracked Procedure... is answered by a live catalog entry" check still names
the correct six-entry set with four live (`anthropic-messages`) entries.

### D6. The ADR-0007 amendment, written into ADR-0007 itself

Per the process-findings review ("the amendment must be written into ADR-0007
itself, not left implicit"), ADR-0007's status becomes **Accepted, amended by
ADR-0012 and ADR-0017**, and a new "Amendment (2026-07-25...)" section
records, in one place: `modelDefault` was superseded by ADR-0012 D2's
binding/advisory `model` shape (a Procedure names one exact catalog id, never
a replaceable default); the "coarse capabilities" line is retired by this ADR
(D3), answered instead by the tier id itself; the "abstract tiers only"
rejection gets the narrow clarification from D1 (what moved, what didn't —
not a reversal); the `catalogVersion` snapshot this record deferred now ships
(D2); and the `selectedBy` dead-value judgment note (D7).
`docs/architecture/target-architecture.md:241`'s stale
`modelDefault`-plus-neutral-capability-requirement line is corrected to
describe the tier/wire-id and binding/advisory shape instead, and
`docs/product/concept-model.md`'s Model Catalog entry description drops
"coarse capabilities" for the same reason.

### D7. The executed ADR status changes, and the `selectedBy` judgment note

Per the 2026-07-25 process-findings decision (Fabio delegated the call):
ADR-0001 through ADR-0006 become **Accepted**, dated by the increment that
consumed each; ADR-0008 stays **Review Draft (Proposed)** — promotion and
learning are genuinely unbuilt. The source material
(`~/continuity-handoffs/process-findings-2026-07-25.md` §3b) states the rule
("status follows what the runtime has consumed... acceptance date = the
increment that consumed them") but does not name a specific increment per
ADR, so this implementation session determined the mapping directly from the
repository's own record and states it plainly rather than treating it as
already decided:

| ADR                                        | Consumed by | Evidence                                                                                                                                                                                   |
| ------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0001 (repository/product ownership)        | increment 1 | package/app layout established there; ADR-0009's own scope names "the runtime boundary... operationally"                                                                                   |
| 0002 (pnpm/Nx monorepo)                    | increment 1 | ADR-0009 scope names "what is distributed"                                                                                                                                                 |
| 0003 (public contracts and agent surfaces) | increment 4 | canonical contracts existed since increment 1, but the "agent model" section (coding agent as external actor, live channel) is what ADR-0012 ("the agent surface and the live path") built |
| 0004 (portable state/read model)           | increment 1 | ADR-0009 scope names "how state is persisted"                                                                                                                                              |
| 0005 (observability/verbosity)             | increment 1 | ADR-0009 scope names "how telemetry is bounded"; verbosity levels shipped there                                                                                                            |
| 0006 (isolated consumer validation ladder) | increment 2 | ADR-0010 explicitly says it "now holds the ADR-0006 machinery" (pack/isolate/install)                                                                                                      |

Each of these six records' status line and its immediately-following stale
Stage-0 disclaimer paragraph were both updated (leaving the disclaimer
unedited while the status said "Accepted" would have been the exact
kind of self-contradiction this whole review is about).

**The `selectedBy` dead-value judgment note.** `runs.ts` writes `'policy'` on
every execution because model and effort selection is always made by
publishing a reviewed Procedure, never by a per-run flag or agent autonomy
(the comment already at `packages/core/src/application/runs.ts` says so).
`'human'` and `'agent-proposed'` are reserved, not dead: `'human'` awaits a
per-run override flag (not planned anywhere on this repository's roadmap);
`'agent-proposed'` awaits rung 3 — agent-step output crossing out of the Run
record — which the standing tripwire (ADR-0013 D7.1, ADR-0014 D10) keeps
shut. This is the retrospective loop's third bin: a judgment note with an
owner (this ADR) and a date, because a guard cannot mechanically distinguish
"intentionally reserved" from "actually dead" from the code alone.

### D8. The four process-findings gaps, cut again, each with its own reason

ADR-0016 D9 tentatively suggested folding gaps #1 and #2 into this increment
"since it is already amending ADR-0007 and will itself need a supersession
record." That premise did not hold, and this record reverses it on the
record rather than silently dropping it:

- **#1 (Decision revisit condition) and #2 (Decision supersession field):** no
  new domain `Decision` object was created anywhere in this increment's
  actual work. The Model Catalog is a product-owned, code-reviewed artifact —
  like an official Check or Procedure definition — not project-level
  reviewed configuration that goes through a `Decision`. (Contrast the
  Project Profile, which is project-owned and needed `supersedes_profile_id`
  on its acceptance event in increment 8.) Refreshing the catalog is reviewed
  by ADR + code review, the same human floor official Procedures already use,
  so it creates no `Decision` instance needing either field. Both gaps remain
  real and unforced; cut again.
- **#3 (unused-declaration guard):** genuinely valuable but open-ended — "is
  every schema-required field read by some code path" is a real
  static-analysis problem, disproportionate to this increment. The one
  concrete instance (`capabilities`) is fixed directly by removal (D3)
  instead of by a general detector. Cut.
- **#4 (external staleness Signal):** blocked by the same reason ADR-0013 D3
  keeps escalation shut and ADR-0014 D10 keeps unattended entry points closed
  — a Signal-emitting mechanism needs an emitter, and nothing in this
  repository watches the outside world yet. A human noticing model churn and
  opening a design session — exactly what happened here, 2026-07-25 — is the
  manual form, the same shape escalation's manual form already takes. Cut.

None of the four is built. All four cuts are named here plainly, as the
handoff required, rather than silently dropped a second time.

### D9. Self-hosting: the same ten facts, no eleventh

The catalog refresh touches none of the ten facts' evidence surfaces —
`.continuity/profile.json`, the committed Procedures, the ledger, the ADR, the
operating contract's phase section, `pnpm guards`, and git working-tree
state. `pnpm guards`'s existing "no tracked Procedure definition or fixture is
answered by a live catalog entry" check already derives its live-entry list
dynamically from whichever catalog file is shipped — updating the guard's
hardcoded filename constant (D5) is a mechanical fix, not a new fact.
**Decision: no eleventh fact this increment.** The increment-9 Case carries
ten conditions, reading ADR-0017 (this record) and the phase heading, both
naming increment 9.

### D10. The live smoke test, run under explicit authorization

Fabio authorized the live call this session, order-of-magnitude a few
thousandths of a dollar, before anything ran. A new sibling file
`tools/live-test/tier-smoke.livetest.ts` (the handoff explicitly permitted a
sibling rather than extending `live-call.livetest.ts`, since that file proves
full packed-CLI pipeline integrity for one entry and this test's job is
narrower: adapter-to-provider reach for three) — gated by the same double
check (`ANTHROPIC_API_KEY` and `CONTINUITY_LIVE_TEST=1`, loud failure
otherwise), constructs the same `CatalogRoutedAnswerSource` +
`AnthropicMessagesSource` the composition root wires and calls each of the
three new tier ids directly, with the replay/submission channels stubbed to
throw if ever consulted (proving no fallback).

All three calls succeeded. Each recorded `catalog_version: "1.2.0"`. Each
answer satisfied the closed shape. The dated-snapshot echo rule held for all
three generations with no code change to the adapter. **Derived cost:
$0.008143 total** across the three calls (Sonnet 5 $0.000958, Opus 5
$0.002395, Fable 5 $0.004790 — Anthropic first-party API pricing, checked
2026-07-25), each individually under the $0.05 per-call ceiling this test
enforces. This file stays outside `test`, `test:tap`, and `verify`, exactly
like its sibling; the default-path proof for a session that declines or runs
unattended remains the hermetic dispatch test (D5).

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this
session's. Worth recording beyond D3 and D10 above:

1. **The `capabilities` property definition was kept (not dropped) in
   `model-catalog.schema.json`**, only removed from `required` — see D3 for
   why "drop the property definition" and "do not forbid it on 0.1.0/0.2.0
   data" were in tension under `additionalProperties: false`, and how this
   session resolved it.
2. **The ADR-0001–0006 acceptance-date-per-increment mapping was determined
   by this session**, not read from an already-decided table — see D7.
3. **Two hermetic tests were added to `anthropic-messages-source.test.ts`**
   (per-tier dispatch, per-tier dated-snapshot echo) rather than one, since
   the handoff's own checkpoint-7 "default" wording asked for both properties
   proven, not just one.
4. **`docs/product/concept-model.md`'s Model Catalog entry description was
   also corrected** (D6) — not named by the handoff, but directly stale for
   the same reason `target-architecture.md:241` was, and cheap to fix in the
   same edit.
5. **The credential-read guard needed one line added.** The new sibling live
   test (D10) reads `ANTHROPIC_API_KEY` directly, exactly as its sibling
   `live-call.livetest.ts` does and for the same reason (it is the
   composition root of its own isolated fixture) — `tools/guards/
check-boundaries.mjs`'s `ENV_KEY_ALLOWED_FILES` allowlist gained the new
   file's path alongside the existing one.

## Consequences

### Positive

- The catalog now tracks Anthropic's own generation churn without a
  generation-numbered id ever needing to move, closing the exact gap that
  made increment 9 necessary in the first place.
- `capabilities` no longer sits in the schema as a defect wearing a lighter
  disguise; `catalog_version` closes a deferral ADR-0007 itself predicted
  would stop being deferrable at exactly this moment.
- ADR-0007 stops contradicting the runtime it was supposed to describe, and
  five other Stage 0 ADRs stop being drafts five increments after they were
  implemented — the status-inversion defect the process-findings review
  named is fixed, not just diagnosed.
- Real pricing and effort-support data replace what would otherwise have been
  invented numbers, sourced and dated so a later reader can tell they were
  checked, not guessed.

### Costs and risks

- The ADR-0001–0006 increment-consumed-by mapping (D7) is this session's own
  determination from indirect evidence (scope wording, cross-references), not
  a table handed down from the process-findings review; a later reader who
  disagrees with a specific date should treat it as revisable, not load-bearing
  history.
- `cost_relative` for Sonnet 5 reflects introductory pricing in effect only
  through 2026-08-31; nothing in this repository re-checks or updates it
  automatically when standard pricing takes effect, and no staleness Signal
  exists to flag that (D8 #4, cut, same as every external-fact gap here).
- The tier/generation split makes it easier to bind "the next tier up," and
  nothing but review discipline stops a future session from building
  escalation on top of it without the gate ADR-0013 D3 requires.

## Review prompts

- Should the ADR-0001–0006 acceptance dates (D7) be revisited by whoever
  reviews this ADR, given they were determined here rather than handed down?
- Is keeping `capabilities` as an unread, optional, typed property in
  `model-catalog.schema.json` (D3) the right way to reconcile "retire it" with
  "don't break old data," or should a schema-version-conditional shape (0.3.0
  forbids it, 0.1.0/0.2.0 permit it) replace this simpler but slightly looser
  compromise in a later increment?
- Sonnet 5's `cost_relative: 2` reflects introductory pricing that expires
  2026-08-31. Is a manual re-check the right mechanism, or does this become
  the first real instance process-findings gap #4 (external staleness
  Signal) should eventually cover?

## What this increment does not demonstrate

Increment 9 invokes no model on any default path and spends nothing by
default; the one gated exception (D10) was explicitly authorized and spent
$0.008143. It does not demonstrate: the mutation-approval gate, the feedback
loop and its guards (invariant 7), Run resume, semantic scan suggestions,
Context Packs or Areas, escalation or retry, promotion or learning,
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation only.
**No unattended consumer exists:** every Signal and every Run in every ledger
was started by a human at a keyboard. This increment touches no Project
Profile, no consumer, and no rescan/diff path at all — invariant 8 is neither
exercised nor regressed; it simply is not this increment's subject.

## The increment-10 candidate

This increment's actual work was schema, catalog, and ADR housekeeping —
no consumer surface, no new command, no Project Profile change. It surfaces
no genuinely new consumer-facing question of its own. The real open item on
the roadmap is unchanged from before this increment and is named honestly
rather than invented: **Nestfolio's real declaration was onboarded in
increment 7 and its real suite has never been installed or run** — every
demo and consumer scenario since then states this ceiling explicitly. Moving
from "Nestfolio-shaped" (a fixture whose scripts and structure mirror
Nestfolio's real `package.json`) to Nestfolio itself, with its real test
command actually executed through the packed CLI, is the next real question
this repository's own testbed policy (self-host, then Nestfolio) has been
pointing at since increment 7 and remains it now.
