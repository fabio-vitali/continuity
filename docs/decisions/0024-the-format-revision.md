# ADR-0024: The Format Revision

- Status: **Proposed** (2026-07-27, awaiting the increment-16 completion report)
- Date: 2026-07-27
- Scope: increment 16 — the format revision: C1, C2, C4, C5, C6b and C8, as one
  increment. The ledger's persisted unit becomes the transition; the Case and
  Run records each split into two facts; a Run names the source revision it ran
  against; `signal.captured` and `inference` replace the two wrong names; the
  acceptance event carries the accepted Profile; and both committed ledgers are
  converted once, by the owner's hand, with self-hosting fact eleven taught the
  one seam.
- Supersedes nothing. Extends ADR-0023 (the first corrections), whose
  increment-16 candidate list this record disposes of.

## The conversion is not a rewrite (D-A)

This distinction is the spine of this record. The product refuses history
rewriting: `ledger.ts` fails closed on a corrupt line and says "restore the
file from version control", because a rewrite changes or erases accepted facts.
The conversion this increment performs does neither. Every accepted event in
both committed ledgers survives **value-identical** — same type, same
`schema_version`, same `seq`, same `event_id`, same `at`, same data. Historical
events are not renamed, re-versioned, upgraded, or rewritten; the precedent is
this repository's own committed ledger, where three schema versions coexist
(12 events at 0.1.0, 33 at 0.2.0, 293 at 0.3.0) because historical events keep
their version and only new events write the current one. What changes is the
file's **container** — the line format the same events are carried in — and the
conversion proves value-identity before either converted file is committed. The
v1 bytes remain in git history forever, one `git show` away.

**What the append-only guarantee is scoped to, stated plainly:** the accepted
event **content**, always; the byte encoding, **within a format epoch**, with
every seam digest-linked and proven value-preserving. This epoch ended because
the first format's atomic unit was the line while the product's promise is the
transition, and the only moment a container can be replaced cheaply is while
every committed ledger is owned and unpushed — which was re-verified true on
2026-07-27 and stops being true the day a consumer we do not own commits a
ledger.

## Context

_To be completed at checkpoint 7._

## Decision

### D-B. C1: the persisted unit is the transition

_To be completed at checkpoint 2: the format-2 header and transition line, the
targeted first-format refusal, the red-first torn-transition record verbatim,
and what C1 does not claim._

### D-C. C2: the split — acceptance and lifecycle, execution and verification

_To be completed at checkpoint 3: the split records, the demotion of `blocked`,
the deliberate narrowing (`rejected`, `cancelled` do not enter), the upcast
table, and where the increment stops._

### D-D. C4: a Run names the source revision it ran against

_To be completed at checkpoint 3: the field shape, the honesty notes, schema
truth with a reader deferred._

### D-E. C5: the two renames, without touching a pinned byte

_To be completed at checkpoint 3: `signal.captured`, `inference`, the frozen
`agent` alias and its only reason to exist, `delegation` reserved not defined._

### D-F. C6b: the acceptance is reconstructible, and the window closes

_To be completed at checkpoint 4: the Profile carried in the acceptance event,
the completion rule, the red-first record verbatim, the still-refuses
assertion._

### D-G. C8: the conversion, by the owner's hand, proven before committed

_To be completed at checkpoints 2 and 5: the tool, this repository's
conversion report, fact eleven taught its seam._

### D-H. The eighth recorded run

_To be completed at checkpoint 6: Nestfolio's conversion report and the run,
recorded verbatim the moment it happens._

### D-I. Self-hosting: eleven facts, the increment's own Case

_To be completed at checkpoint 7._

## The re-verified evidence

_To be completed at checkpoint 7 from the checkpoint-0 re-verification._

## The red-first records

_To be completed at checkpoints 2 and 4._

## The conversion reports

_To be completed at checkpoints 5 and 6._

## The enumerated expectation diffs

_To be completed at checkpoint 3: every scenario, demo, and test expectation
the revised vocabulary changed, enumerated; anything not on the list is
byte-untouched._

## Mechanical deviations from the implementation handoff

_To be completed as they occur._

## Consequences

_To be completed at checkpoint 7._

## Review prompts

_To be completed at checkpoint 7._

## What this increment does not demonstrate

_To be completed at checkpoint 7._

## The increment-17 candidates

_To be completed at checkpoint 7, from what this increment actually surfaced._
