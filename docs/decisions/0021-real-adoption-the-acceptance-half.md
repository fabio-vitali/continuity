# ADR-0021: Real Adoption, the Acceptance Half — the Consumer's Committed Profile and Ledger

- Status: **Proposed** (2026-07-26, awaiting the increment-13 completion report)
- Date: 2026-07-26
- Scope: increment 13 — real adoption in its acceptance half: Nestfolio
  commits, in its own tree and by its owner's standing authorization, the
  three product-written files its own `.continuity/.gitignore` has called
  portable truth since increment 2 — the accepted Project Profile, the
  acceptance ledger, and that courtesy ignore file itself; the opt-in
  runner retires the per-run acceptance acts and reads the consumer's
  committed acceptance from tracked bytes at HEAD, refusing loudly when
  the source does not carry it; the coexistence proof learns the
  append-only class for the committed ledger; the chain pins the
  corrupt-ledger fail-closed refusal at the packed-CLI surface for the
  first time; the fourth recorded opt-in real run proves the whole path on
  the consumer's own committed acceptance.
- Supersedes nothing. Extends ADR-0020 (real adoption, the declaration
  half — whose first increment-13 candidate this record resolves and whose
  acceptance-half review prompt this record closes).

## Context

To be completed at checkpoint 6. The increment executes the design
outcomes D-A through D-F resolved by the increment-13 design session
(`~/continuity-handoffs/inc13-implement.md`); this skeleton exists from
checkpoint 1 because the self-host facts read the increment from the
operating contract's phase heading and require this ADR present at
Proposed.

## Decision

### D-A. The acceptance commit: Nestfolio's tree carries its accepted profile and its acceptance ledger

To be completed at checkpoint 6; the design outcome is binding from
checkpoint 1: exactly three product-written files
(`.continuity/profile.json`, `.continuity/ledger/events.jsonl`,
`.continuity/.gitignore`), captured from a disposable tracked-bytes copy
where the product wrote them under the operator's review, committed by the
owner-authorized hand in one minimal consumer-plausible local commit on
top of `d35d609a`, never pushed. No evidence, no per-run history, no
recorded-answers file, no cryptographic event-chaining.

### D-B. The runner reads the committed acceptance and accepts nothing but the Case

To be completed at checkpoint 6; the design outcome is binding from
checkpoint 1: a fifth pre-copy read-only refusal mode (profile and ledger
at HEAD), `init --accept` / `procedure accept` / `REAL_TEST_SCRIPT`
deleted with no fallback, the rescan preview replaces the proposal
narration, the ledger moves to the append-only coexistence class via a
shared harness helper, the only modified tracked path in the copy is the
ledger, and the exit contract is untouched (ADR-0020 D-C: decided).

### D-C. The chain grows scenario k and demo L — and this time there is a product code path to pin

To be completed at checkpoint 6; the design outcome is binding from
checkpoint 1: the happy path is not a new product code path, but the
corrupt-ledger fail-closed refusal is a product code path the chain has
never exercised through the packed CLI, and the append-only continuation
proof is new machinery demonstrated hermetically before it judges a real
run.

### D-D. The fourth recorded real run — once, and what it proves that the twin cannot

To be completed at checkpoint 5, recorded verbatim the moment it happens,
whatever the outcome.

### D-E. The word surfaces after the run

To be completed at checkpoint 5/6: the README's ceiling statement moves to
its both-halves form after the recorded run, never before.

### D-F. Self-hosting: the same ten facts, the increment-13 Case

To be completed at checkpoint 6; the design outcome is binding from
checkpoint 1: no eleventh fact — committed-ledger integrity has been
published as the first fact since increment 2 (`records.test.ts` asserts
schema validity and strict seq monotonicity), weighed and declined as
duplicative, not defaulted.

## The acceptance commit (D-A, recorded verbatim)

Made on 2026-07-26 by this session acting as Nestfolio's authorized
contributor, under the owner's standing authorization (Fabio, live request,
2026-07-25; recorded in ADR-0019).

The capture act, first: the source was verified at HEAD
`d35d609ae783b4bc4c41650e53956edfbd648a76` (the adoption commit) with a
clean working tree; the publishable artifact was packed (continuity@0.1.0);
a disposable tracked-bytes copy was built with the same harness helpers the
runner uses (the source path came from the operator's shell at the moment
of use — the throwaway driver lived in the session scratchpad, never in
this repository); and through the packed CLI, driven by the operator, the
same review the runner used to perform per-run: the proposal was printed
(`continuity init --test-script test:continuity-level1:tap --format json`
— seven deterministic facts, bound command
`pnpm run --silent test:continuity-level1:tap`, mode observe), reviewed,
and accepted (`init --accept --reason reviewed-and-accepted` — profile
`prof-a61cd108f529`, Decision `dec-d5a399dfb77e`), and the committed
Procedure was accepted by its committed path
(`procedure accept … --reason reviewed-and-accepted` — Decision
`dec-a3d4e386d6ac`, digest pinned
`sha256:91a595ea0e78f620728d24a9e36008d65e5f97b05113ad472ffdbb5dce469ae4`,
matching the declaration ADR-0020 recorded). The three files' bytes and
digests were captured; the copy, the sidecar, and the pack directory were
disposed. The captured ledger holds exactly four events, `seq` 1–4: the
profile-change Decision, `profile.accepted`, the procedure-acceptance
Decision, and `procedure.accepted` — the acceptance events and nothing
else. The recorded actor derives from the OS user (`human:fabiovitali`) —
honest: the owner's machine and standing authorization; the timestamps are
the capture act's real clock.

Then the commit, by the owner-authorized hand, the captured bytes placed
byte-unmodified and exactly those three paths staged:

- Commit `8b9d045a40fe92ed490081887bf2ea312322d3c8`
  ("adopt the continuity acceptance: profile and ledger"), on top of
  `d35d609ae783b4bc4c41650e53956edfbd648a76`, with a two-sentence body
  naming both hands — the product wrote these bytes in a disposable copy
  under the operator's review; the owner's authorized hand commits them as
  the project's accepted state — and the co-author trailer (the
  increment-11/12 precedent).
- Diffstat: `3 files changed, 94 insertions(+)` —
  `.continuity/.gitignore` (6 lines), `.continuity/ledger/events.jsonl`
  (4 lines), `.continuity/profile.json` (84 lines). Nothing else in the
  tree; the working tree was clean before and after; nothing was pushed.
- The committed files' SHA-256 digests, matching the capture exactly:
  - `.continuity/.gitignore`
    `abbd6803a0a65b7cc1cfcb0bc4ddc6403e2bf72aa900deb0320b785847c383ba`
    (236 bytes — the product's write-if-absent courtesy file, byte-exactly
    as `init --accept` wrote it);
  - `.continuity/profile.json`
    `8f160b19c0fcbf964b2d8016113006526308d4e0497f61f36fb810dc8464265b`
    (2,088 bytes — Git-portable, no absolute path anywhere);
  - `.continuity/ledger/events.jsonl`
    `af5a6b47a20d00e9d07805a2e457b594ed43bf0c7a1eedbbbb03ac5ae5fd8fdd`
    (3,213 bytes).

Deliberately not committed: no evidence (none exists at the acceptance
moment; the prefix cites none), no per-run history, no recorded-answers
file. The committed ledger's integrity guarantee is schema + strict `seq` +
fail-closed replay + the consumer's own git history; **cryptographic
event-chaining is deliberately not added** — nothing needs it yet, and it
would be surface without a consumer.

## The real-run outcome (D-D, recorded verbatim)

To be recorded at checkpoint 5, the moment the run happens.

## Mechanical deviations from the implementation handoff

To be recorded as they occur.

## Consequences

To be completed at checkpoint 6.

## Review prompts

To be completed at checkpoint 6.

## What this increment does not demonstrate

Increment 13 invokes no model anywhere and spends nothing. The full
statement lands at checkpoint 6 with the rest of the record.

## The increment-14 candidates

To be named at checkpoint 6 from what this increment actually surfaced,
not invented.
