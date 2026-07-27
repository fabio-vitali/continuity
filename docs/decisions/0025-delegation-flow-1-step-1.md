# ADR-0025: Delegation — Flow 1, step 1

- Status: **Proposed** (2026-07-27, awaiting the increment-17 completion report)
- Date: 2026-07-27
- Scope: increment 17 — **delegation**, the core spec's §6 step 1, in its
  minimal form. A coding agent the consumer declares runs in a standalone clone
  Continuity makes and destroys, against a digest-pinned Brief a human accepted;
  Continuity observes the workspace diff itself rather than asking; the
  consumer's declared tests then run **in that clone**; and the declared Checks
  are the only thing that decides. Exit is an observation. Nothing is applied,
  pushed, or merged.
- Supersedes nothing. Extends ADR-0024 (the format revision), whose reserved
  `delegation` executor this record defines, and marks it Accepted.

## Why this increment exists, and what fired it

The core spec's deferral ledger (§7) says entry 4's trigger is **owner-fireable
— a product decision, not an external event**, and ADR-0024's own candidate list
said in as many words that "Flow 1 starts when the owner starts it, in those
words". On 2026-07-27 Fabio said it: _"you can start the delegated-run loop."_
The increment-17 design session had been briefed to build the runner's hermetic
arc proof; that brief was superseded by the owner's decision, and the arc proof
is re-filed as increment 18's first candidate with its full design preserved.

This is the first time Continuity runs work it did not specify line by line.
Every guarantee that makes that tolerable was already built — versioned
Procedures, accepted artifacts pinned by digest, the human-floor Decision,
Checks as the only verdict, the source revision a Run names, process-group
control — and this increment assembles them rather than inventing new ones.

## Decision

### D-A. The worker is a reviewed bound command

_To be completed at checkpoint 3._

### D-B. The Brief: the ninth noun

_To be completed at checkpoint 2._

### D-C. The workspace, and where the tests run

_To be completed at checkpoint 3._

### D-D. Exit is an observation; the Checks are the only verdict

_To be completed at checkpoint 3._

### D-E. The diff is Continuity's observation, and producer identity

_To be completed at checkpoint 3._

### D-F. The boundary observation

_To be completed at checkpoint 3._

### D-G. Cancel basics

_To be completed at checkpoint 3._

### D-H. C3 stays cut, with a sharpened trigger

_To be completed at checkpoint 7._

### D-I. The proof in the chain

_To be completed at checkpoint 5._

### D-J. The first real delegated run — gated

_To be completed at checkpoint 6._

### D-K. Handing the diff to the owner

_To be completed at checkpoint 4._

### D-L. `mutating` stays false, and the surfaces stop being coy about it

_To be completed at checkpoint 7._

### D-M. Self-hosting: eleven facts, and why no twelfth

_To be completed at checkpoint 7._

### D-N. The two Review Drafts, each given a jurisdiction

_Landed at checkpoint 1; recorded in full at checkpoint 7._

## The enumerated expectation diffs

_To be completed at checkpoint 5._

## Mechanical deviations from the implementation handoff

_To be completed at checkpoint 7._

## Consequences

_To be completed at checkpoint 7._

## What this increment does not demonstrate

_To be completed at checkpoint 7._

## The increment-18 candidates

_To be completed at checkpoint 7._
