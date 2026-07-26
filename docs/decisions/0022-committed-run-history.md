# ADR-0022: Committed Run History, by the Owner's Choice

- Status: **Proposed** (2026-07-26, awaiting the increment-14 completion report)
- Date: 2026-07-26
- Scope: increment 14 — the consumer's committed run history, by its owner's
  per-run choice: the opt-in runner gains an opt-in capture surface that
  hands the operator the post-run ledger's bytes in a file outside the
  source repository; scenario l and demo M pin the moving committed prefix
  hermetically; Nestfolio's owner-authorized hand commits its first run's
  history after the fifth recorded run; the sixth recorded run reads the
  grown prefix back with the capture deliberately unset; and this
  repository earns an eleventh self-hosting fact — the across-commits
  append-only property of its own committed ledger, the first fact that
  reads git history.
- Supersedes nothing. Extends ADR-0021 (real adoption, the acceptance
  half — whose first increment-14 candidate this record resolves).

## Context

ADR-0021 surfaced the absence of committed run history twice on its own
record: the restore remedy recovers only the committed prefix (the per-run
suffix is what is lost), and all four recorded real Cases evaporated with
their copies — the consumer's tree remembers none of them. Its first
increment-14 candidate was exactly this increment. Four facts the design
session verified made it small: the product needs nothing (in genuine
adoption the ledger appends in place and committing it is plain `git add`
by the owner — the only reason a surface is needed at all is this
repository's evidence discipline, where the opt-in runner interposes a
disposable copy and today disposes the post-run ledger with it); the
moving prefix already moves (the runner and scenario k judge the post-run
ledger against whatever committed prefix HEAD carries, zero code change);
a HEAD ledger containing run history is not a new product code path (this
repository's own committed ledger has carried run events since increment
6, and repeated-Signal deduplication and fresh Case ids per open are
designed core behavior already recorded there); and the across-commits
property holds today where it can be checked (every committed revision of
this repository's own ledger is a byte-prefix of its successor — 14
revisions at the design session).

## Decision

### D-A. The capture surface: the runner hands the owner the record, and nothing else changes

_(To be completed at checkpoint 7; the binding design outcome is in the
increment-14 phase section and `~/continuity-handoffs/inc14-implement.md`.)_

### D-B. Scenario l and demo M: the moving prefix, hermetic before real

_(To be completed at checkpoint 7.)_

### D-C. The fifth recorded run, and the owner's run-history commit

_(To be completed at checkpoint 7; the recorded acts land below the moment
they happen.)_

### D-D. The sixth recorded run: the moving prefix read back, and the choice stays per-run

_(To be completed at checkpoint 7.)_

### D-E. The word surfaces after the runs

_(To be completed at checkpoint 7.)_

### D-F. Self-hosting: an eleventh fact, this time earned

_(To be completed at checkpoint 7.)_

## The fifth recorded run and the capture (D-C, recorded verbatim)

_(Recorded at checkpoint 5, the moment it happens, whatever the outcome.)_

## The run-history commit (D-C, recorded verbatim)

_(Recorded at checkpoint 5, after the commit-seam check.)_

## The sixth recorded run (D-D, recorded verbatim)

_(Recorded at checkpoint 6, the moment it happens, whatever the outcome.)_

## Mechanical deviations from the implementation handoff

_(Recorded as they are taken; completed at checkpoint 7.)_

## Consequences

_(To be completed at checkpoint 7.)_

## Review prompts

_(To be completed at checkpoint 7.)_

## What this increment does not demonstrate

_(To be completed at checkpoint 7.)_

## The increment-15 candidates

_(Named at checkpoint 7 from what this increment actually surfaced, not
invented.)_
