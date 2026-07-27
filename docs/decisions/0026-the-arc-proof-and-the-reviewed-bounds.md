# ADR-0026: The Arc Proof and the Reviewed Bounds

- Status: **Proposed** (2026-07-27, awaiting the increment-18 completion report)
- Date: 2026-07-27
- Scope: increment 18 — the **hardening increment** that follows delegation. It
  builds no new capability. It makes the untested testable and the unreviewable
  reviewable: a hermetic full-arc proof for the opt-in real-consumer runner, and
  a review surface for the four values every reviewed command binding has
  carried since increment 1. It also disposes of two small debts increment 17
  filed deliberately — a reason code for the boundary observation, and the
  documentation consolidation ADR-0025 D-N deferred.
- Supersedes nothing. Extends ADR-0025 (delegation), whose candidate list this
  record disposes of, and marks it Accepted.

## Why this increment exists

Increment 17 delegated for the first time and the guarantees held. It also
surfaced two things it could not stop to fix, and both are about the parts of
this project nobody can see into.

**The opt-in real-consumer runner has never been tested by anything.** Its
trigger has now fired three times: increment 14's untaught deduplication branch,
increment 16's retired-vocabulary narration, and increment 17, whose real act
could not use the runner at all. It is the only machinery in this repository
that runs on the real path and is proven nowhere.

**A bound command carries four reviewed values and no surface prints three of
them.** The first real delegated run finished 508 ms inside a 120 s timeout
reviewed for a test suite, and needed a fourth environment variable that only
the consumer's own shell workaround could supply. The record was always right;
the review was never possible.

## Decision

_To be completed at checkpoint 8, as each checkpoint lands._

## Consequences

_To be completed at checkpoint 8._
