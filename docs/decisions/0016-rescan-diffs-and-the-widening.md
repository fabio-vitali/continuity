# ADR-0016: Rescans Propose Diffs — and the Widening They Earn

- Status: **Accepted** (2026-07-25, Fabio approved the increment-8 completion report by opening the increment-9 design session)
- Date: 2026-07-25
- Scope: increment 8 — the other half of invariant 8 for a fresh consumer:
  "Rescans propose diffs; they never silently rewrite accepted configuration."
  `continuity init` on an onboarded project becomes the rescan and renders a
  reviewable diff or an honest "no change"; a second acceptance is a new
  profile version with its own Decision, never a rewrite; the profile gains
  the drift refusal Procedures have had since increment 5; the recorded entry
  condition (ADR-0015 D4) fires, so `commands`/`command_ref` widen and the
  exit-code Check `official.declared-command-succeeds@1.0.0` ships beside the
  test Check; the grown-consumer proof runs hermetically through the packed
  binary; and this repository opens, accepts, runs, and commits its own
  ten-condition increment-8 Case.
- Supersedes nothing. Extends ADR-0014 (D8/D9/D12) and ADR-0015 (D3/D4), and
  applies ADR-0012 D2's fail-closed resolution pattern to bound commands.

## Context

Increment 7 proved discover → propose → human-accepts → first rung-1 Case
against Nestfolio's real declaration, and deferred the command widening and the
exit-code Check on a recorded entry condition (ADR-0015 D4, extending ADR-0014
D8/D9): they land "when a consumer Case genuinely names a second bound command,
**or when Project Profile rescan and diff exists — whichever comes first**."
Increment 8 builds rescan and diff, so the condition fires inside the
increment. The endgame sentence, unchanged:

> **Continuity becomes the authority on what must be true and whether it is
> true. The coding agent remains the thing that makes it true.**

## Decision

### D1. The fork is resolved: Fork B, and Fork A is cut

The design brief posed rescan/diff alone (A) against rescan/diff plus the
widening and the exit-code Check (B). **B is chosen**, for reasons a resuming
session inherits and does not re-litigate:

1. The recorded entry condition fires inside this increment; deferring the
   widening past its own recorded entry condition would need a new, weaker
   reason — exactly the deferral rot the 2026-07-25 process findings document.
2. The brief's decisive test passes: both new pieces have fail-when-false
   proofs, demonstrated in the same Case where
   `official.declared-test-passes` still guards the test condition, so the
   distinction is shown, not blurred (D6).
3. Increment 9 is spoken for (the model-catalog candidate, D9), so under Fork
   A the widening would sit "condition met, unbuilt" for at least two
   increments.
4. Nothing changes about cost: everything is deterministic, hermetic,
   model-free, and free.

### D2. Two defects sat exactly where invariant 8 lives, and fixing them was the increment's first half

1. **A changed proposal was swallowed as "already accepted".**
   `acceptProfileProposal` returned `alreadyAccepted: true` whenever a profile
   existed, without comparing the fresh proposal to the accepted content.
   Now the fork between the honest no-op and a new version is decided **by
   content**: the accepted file is digest-verified against the latest
   `profile.accepted` event first (a hand-edited file cannot serve as the
   comparison basis), then compared to the fresh proposal through the same
   pure diff the rescan renders.
2. **The profile had no drift refusal at load.** `requireAcceptedProfile`
   schema-validated `.continuity/profile.json` and never compared it to the
   recorded `profile_digest`, so a hand-edited, schema-valid profile was
   honoured. It now fails closed on drift — naming the drift and pointing at
   rescan-and-accept — the refusal shape accepted Procedures have had since
   increment 5. After this, the only way to change reviewed configuration is
   a reviewed rescan; negative tests prove the refusal on an edited profile
   and prove the untouched committed profile still loads.

### D3. The diff is a pure function and a published shape, never a persisted record

`diffProfile` in core takes the accepted profile and the fresh proposal and
returns a typed diff over the proposal-content fields only — `project_name`,
`mode`, `facts`, `commands`. Acceptance bookkeeping is never compared. Facts
pair by content (removals/additions; the render may present a same-kind pair
as a change); commands pair by name and compare specs. The shape is published
as `profile-diff.schema.json` because the CLI emits it (`--format json` emits
the proposal plus the diff), and it is **never persisted** — exactly as the
proposal is never persisted. The Decision summary and the ledger carry the
audit trail; the old profile's bytes live on in git history, provable by
digest.

The rescan compares like with like: the accepted test selection is derived
from the accepted bound command by `boundScriptName` — the single owner of the
scanner's script-as-final-argv-element convention — and every accepted binding
is re-applied by default; an explicit `--test-script`/`--bind-command`
overrides or adds, and the diff then shows the binding move. **A rescan never
throws where the declaration has drifted away from the profile — that
mismatch IS the diff**: the scanner's refusal is caught and reported as a
`scan_refusal` entry the human must resolve. Blame is assigned honestly: a
refusal of what the human just typed stays a usage error; only a re-applied
accepted selection that stops resolving becomes the drift diff.

### D4. The second acceptance is a new version whose event carries the succession

`continuity init --accept --reason <code>` on an onboarded project either
reports the honest no-op (unchanged content; nothing written) or records a
**new profile version**: a fresh `profile_id`, a fresh `profile-change`
Decision whose summary names what changed — the diff in words — a new
`profile.accepted` event, and the profile file rewritten only **after** the
Decision is persisted, the same ordering rule as the first acceptance.

`event-profile-accepted.schema.json` gains an optional
`supersedes_profile_id`. The engine requires it to name the currently accepted
profile when one exists and to be absent on a first acceptance — a first
acceptance cannot masquerade as a rescan, nor the reverse, and a supersession
naming any other profile is refused. The projection already replaces the
profile wholesale on `profile.accepted`, so replay of old ledgers is
untouched. There is no flag that skips the reason code; the two-step
print-then-accept flow remains the review.

### D5. The widening: `test` plus name-patterned entries, entered only by human selection

`project-profile.schema.json` and `profile-proposal.schema.json` widen
`commands` from the single required `test` to `test` plus additional entries
keyed by the script name verbatim (`propertyNames` pattern
`^[a-z][a-z0-9:._-]*$`); `procedure-definition.schema.json` widens
`command_ref` from `enum: ["test"]` to the same pattern. Both widenings were
pre-verified additive twice (ADR-0014 D9, ADR-0015 D4) and are now
**asserted**: the self-host records test proves every committed instance still
validates and still hashes to its accepted digest.

The scanner still proposes exactly one bound command. A second command enters
only by human selection: a repeatable `--bind-command <name>` names a script
`package.json` already declares; an undeclared name is refused with the same
refusal shape `--test-script` has, and rebinding `test` through it is refused.
Each binding is recorded as a sourced fact of the new `bound-command` kind
(an additive enum widening) and as a `commands` entry keyed by the script name
verbatim. `test` remains the one role-named key and the TAP-checked binding.
The flag works at first acceptance and at rescan alike — one surface, no
special case.

**A stranded `command_ref` fails closed, by name.** Resolution against the
profile happens at `procedure accept` and again at Run start — before any Run
record is created — refusing with the command's name and the way to bind it:
the ADR-0012 D2 pattern applied to commands.

### D6. The exit-code Check is distinct from the test Check, and says so itself

`official.declared-command-succeeds@1.0.0` ships as a new definition and
evaluator beside the existing files, whose bytes do not change. It **passes
iff the preceding command step exited zero**, and its result names the command
it judged. The `command` parameter pins the expected binding; a mismatch with
what actually ran fails the check. Truncated output does not fail it — the
exit code is complete evidence by itself, unlike a TAP report. The internal
`CheckEvaluationRequest` gains the preceding command's reference and exit code
(a port widening, not a public contract), and the bounded reason codes are
reused: `command-failed` for a non-zero exit, `check-failed` for a mismatch.

**The honesty rule (ADR-0014 D8) appears on every surface that shows this
Check** — the help text, the README, the demo narration, and the definition's
own new optional `description` field: it reads an exit code and nothing else;
it is strictly weaker than `official.declared-test-passes` on a test command —
a suite whose every test is skipped still exits zero — and it must never be
presented as covering what the test Check covers. It earns its keep on the
second, non-test command.

### D7. The proof on the fresh consumer: the project grows, hermetically

Consumer scenario `h` and demo scenario I extend the Nestfolio-shaped story
through the packed binary. The project is onboarded exactly as scenario `g`/H
proved; an unchanged rescan proposes no change. Then **the project grows — by
its own hand**: the harness, labelled as the project's own development, moves
the `.node-version` pin and declares a lint-shaped deterministic hermetic gate
stub. The rescan shows the fact move while the unbound script produces no
diff — the honest limit, stated in the narration; `--bind-command` shows the
added command; the second acceptance records profile v2 superseding v1, with
both acceptances in the ledger. The consumer publishes and accepts
`project.verify-test-and-gate@1.0.0` — bound test + test Check, bound gate +
exit-code Check — and a two-condition Case verifies green, each condition on
its own Check and parameters (the ADR-0014 D2 per-condition evaluation, now
across two different Checks). **The fail-when-false proof:** the gate broken
to exit 1, a second Case from the same proposal, and the Run blocks by that
condition's name while the test condition still passes.

### D8. Self-hosting demonstrates the stability half, and publishes two new facts

This repository does **not** re-accept its own profile, for the honest reason:
its declaration is unchanged since acceptance in every field the scanner
reads, so a rescan proposes no change, and the digest-aware no-op refuses
ceremony by design. The demo closes with the packed binary pointed at this
repository, rendering the first real rescan: no change, nothing written. The
change half of invariant 8 is proven on the fresh consumer (D7).

`tools/self-host/` publishes two new facts beside the existing eight, each a
named TAP assertion with a fixture-proven fail-when-false test:

- **"the committed Project Profile still matches its acceptance"** — the
  file's canonical digest equals the latest `profile.accepted` event's
  `profile_digest`: the profile-side twin of the Procedure drift fact;
- **"a fresh deterministic scan proposes no change to the accepted Project
  Profile"** — the scanner run in-process against this repository, compared
  through the same pure diff, proposes an empty diff. This is the
  declaration-staleness tripwire: if a later increment changes what the
  scanner reads without a reviewed rescan, the increment Case blocks by this
  condition's name.

Both read committed state and the declaration, never the current Run's
outcome — the circularity rule holds. The increment-8 Case carries **ten
completion conditions**: the eight facts that carry unchanged (they read the
phase heading and the ADR at `increment + 8` = ADR-0016) plus these two.

**The correspondence table (carried forward from ADR-0014 D5 / ADR-0015 D5,
with two new rows).**

| Fact about the increment                                 | Published assertion (`test:tap` description)                                                 | Fails when false, proven by                                                                                    |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| the committed records validate                           | `the committed self-hosting records validate against the published schemas`                  | `validateRecord` rejecting an invalid record — the contracts package's canonical-schema tests (increment 2)    |
| every committed project Procedure matches its acceptance | `every committed project Procedure is valid, non-mutating, and still matches its acceptance` | the drift refusal — the consumer test "an accepted definition that was edited stops loading" (ADR-0013 dev. 7) |
| every committed Case file matches the ledger             | `every committed Case proposal matches the Case the ledger opened from it`                   | `the Case-matches-ledger decision fails on a committed Case the ledger never opened`                           |
| the increment's ADR exists with the expected status      | `the increment ADR is present and at the status this increment expects`                      | `the ADR-status decision fails on a missing ADR and on the wrong status`                                       |
| the contract's phase section names the increment         | `the operating contract phase and the increment ADR name the same increment`                 | `the ADR-agreement decision fails when the ADR names a different increment`                                    |
| the boundary guards pass                                 | `the boundary guards pass over the committed repository`                                     | `the guard decision fails on a non-zero guard exit`, plus the guards' own deliberate-violation proofs          |
| nothing outside `.continuity/` is uncommitted            | `nothing outside .continuity is uncommitted in the working tree`                             | `the uncommitted decision fails outside .continuity and ignores changes within it`                             |
| nothing was pushed or tagged                             | `the increment branch has no upstream and no tag at its head`                                | `the not-published decision fails on an upstream and on a tag at head`                                         |
| the committed profile still matches its acceptance       | `the committed Project Profile still matches its acceptance`                                 | `the profile-acceptance decision fails on a drifted digest and on a missing acceptance`                        |
| a fresh scan proposes no change to the accepted profile  | `a fresh deterministic scan proposes no change to the accepted Project Profile`              | `the rescan decision fails on a non-empty diff, naming what the rescan proposes`                               |

### D9. The increment-9 candidate is named, and nothing of it is built here

Claude Opus 5 shipped 2026-07-25 and the shipped catalog still lists
`anthropic.claude-opus-4-8`; nothing is broken and no tracked Procedure binds
a live entry. The candidate for increment 9, filed by Fabio's decision of
2026-07-25 and built here not at all: the model-catalog refresh (target
lineup: Fable 5, Opus 5, Sonnet 5 offered, Haiku 4.5 kept catalogued because
the frozen accepted Procedure names it as advisory); the capability-tier
question (does an entry id name a tier or a generation?); `catalog_version`
Run snapshots, which likely stop being deferrable in the same increment that
first refreshes the catalog; the ADR-0007 amendment and status corrections
(the unread `capabilities` array, `modelDefault`-became-a-binding, the dead
`selected_by` values, the stale `target-architecture.md` line); and the four
process-findings gaps. **Escalation stays shut** (ADR-0013 D3); both re-open
conditions remain unmet.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this
session's. Worth recording:

1. **`profile-diff.schema.json` was published at checkpoint 1, not checkpoint 4.** The typed diff is generated from the canonical schema like every other
   record, so the schema is the type — one source of truth from the start.
2. **The `snake_case` boundary gained a verbatim-key rule for `commands`.**
   Bound-command names are data — script names from `package.json` — not
   contract fields, so `toDomain`/`toRecord` carry the keys under `commands`
   verbatim while converting the specs beneath them. Without this, a script
   named `lint_gate` would silently stop matching the declaration it names.
   The schemas' name pattern is correspondingly permissive.
3. **`check-definition.schema.json` gained an optional `description`**, so the
   exit-code Check's definition carries its own honesty rule; the existing
   check files' bytes are unchanged, and the reason codes are reused
   (`command-failed`, `check-failed`) rather than widening the bounded enum.
4. **The engine's old refusal ("rescans are deferred") became the supersession
   guard.** A profile-exists acceptance without a supersession still refuses;
   the refusal now names the rescan instead of a deferral.
5. **The fixture already pinned `.node-version` at 24.14.0** (mirroring the
   real Nestfolio), so the growth moves the pin to 24.15.0 rather than adding
   the file — the same realistic change, one step later in a project's life.
6. **Blame assignment in the rescan** (D3) is implemented as a probe scan with
   only the explicit inputs: it throws exactly when the human's own selection
   is at fault, keeping "a rescan never throws on drift" and "an undeclared
   `--bind-command` is refused" both true.
7. **ADR-0016 was created as a Proposed stub at checkpoint 0 and filled in at
   checkpoint 10** — the ADR-0014/ADR-0015 pattern — so the increment-8 Case's
   ADR assertions had something true to read throughout.

## Consequences

### Positive

- Invariant 8 is demonstrated in full for the first time — deterministic scan,
  reviewed acceptance, rescan proposing diffs, a superseding second
  acceptance, and never a silent rewrite — and both defects that contradicted
  it are fixed with negative tests.
- The two long-standing deferrals (the widening, the exit-code Check) are
  retired on their own recorded entry condition, each with a fail-when-false
  proof, and the honest limits travel with them on every surface.
- Reviewed configuration is now enforced end to end: profiles and Procedures
  alike stop loading when their bytes drift from what was accepted.

### Costs and risks

- The coding agent still writes the assertions that judge it (ADR-0014 D7.2),
  unchanged. The gate is a hermetic stub on a fixture consumer; what is proven
  is the rescan/widening machinery, not any real project's gate.
- The exit-code Check is deliberately weak evidence; its guard against misuse
  is wording and review, not structure. If a consumer binds it to a test
  command anyway, nothing mechanical stops them — the description and every
  surface say it must not be presented as covering the test Check.
- `previewProfile` runs the deterministic scanner twice when assigning blame
  for a refusal; harmless (read-only), but a second scan is a second read.

## Review prompts

- The rescan re-applies every accepted binding, and removal of a binding has
  no dedicated surface: today a binding disappears only by drifting (the
  scan-refusal diff) and rebinding. Is an explicit unbind flag worth its
  surface area in a later increment?
- The `command` parameter of the exit-code Check pins a binding by name. Should
  it also pin the argv it expects, or is name-plus-profile-resolution the
  right level of indirection?
- The two new self-host facts read `.continuity/` and the declaration. Is the
  in-process scanner use (rather than the packed binary) acceptable inside the
  reviewed TAP slice, given the no-spawn rule it inherits?

## What this increment does not demonstrate

Increment 8 invokes no model on any path and spends nothing. It demonstrates
invariant 8 in full for the first time, but does **not** demonstrate: the
mutation-approval gate, the feedback loop and its guards (invariant 7), Run
resume, semantic scan suggestions, Context Packs or Areas, escalation or
retry, promotion or learning (ADR-0008), HTTP/SSE/MCP/Studio-on-runtime, the
SQLite read model, OTLP export, or multi-writer concurrency. The grounding
Check still verifies quotation only. **No unattended consumer exists:** every
Signal and every Run in every ledger was started by a human at a keyboard. And
this increment's own ceiling: the second command is a hermetic stub on a
fixture consumer — Nestfolio's real suite, and a real second command a real
Case names, remain later increments' concerns and are named as out of scope on
every surface that shows them.

## Appended 2026-07-30 (increment 29, ADR-0037)

**Nothing above is deleted or reworded.** Two things this ADR said are narrowed
here by what happened later, in the same way ADR-0032 was appended to rather than
rewritten.

**1. Two claims were true of the machinery, and the bound they did not name is
where the real one now is.** D8 says _"the change half of invariant 8 is proven on
the fresh consumer (D7)"_, and the Consequences say increment 8 _"demonstrates
invariant 8 in full for the first time"_. Both are true **of a fixture consumer**:
D7's own words are "hermetically", and the harness played the project's hand. What
neither sentence said is that no **real** consumer's declaration had moved — and
none had, for twenty-one increments. Increments 26, 27 and 28 each recorded the
avoidance as deliberate. **Increment 29 did it for real** (ADR-0037 D-H): two
script keys renamed in `fabio-vitali/nestfolio`'s own `package.json` by its own
maintainer's hand, the scan refusing and the rescan reporting that refusal as the
diff — a path that had only ever run on fixtures — the diff reviewed, and the
Profile superseded by id. The machinery this ADR built needed **nothing**: no
contract version moved, no schema moved, and no guard was added.

**2. The unbind review prompt is answered: no, and it is now a row with a
trigger.** This ADR asked _"is an explicit unbind flag worth its surface area in a
later increment?"_ and nobody read the question again for twenty-one increments.
ADR-0037 D-M refuses the flag and files the mechanism as **§7 entry 20**, with the
facts behind it: `previewProfile` computes `bindCommands` as the **union** of every
accepted binding and anything typed, and the scanner refuses a name the manifest
does not declare, so once accepted a binding is removable only by the project
deleting its script. Two consequences are now on the record rather than implicit —
`diffCommands`'s `removed` branch is **unreachable through the public surface**
(kept anyway, so the future flag is not a schema change, and said in the code), and
there is a concrete dead end: a project that bound `lint` and later wants `lint` to
be its **test** binding is refused and cannot unbind it. **A review prompt is not a
trigger**, which is the process lesson worth recording here: it is a question with
no owner and no event that makes anybody read it.

**3. One sentence the machinery could not say, and now does.** This ADR built the
diff and left both halves of it looking identical on screen. Its `facts` are a
**record** of what a scan read; its `commands` are **authority**, resolved by
**name** when a Run starts. Accepting one changes a record; accepting the other
changes what an already-accepted Procedure will execute, with no Procedure
re-reviewed. Wording rule 18 now requires a Profile review to say which — and to
never say that a fact is stale, because re-reading the declaration **is** the
rescan.
