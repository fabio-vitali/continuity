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

To be recorded at checkpoint 4, the moment the act happens.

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
