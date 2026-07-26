# ADR-0023: The First Corrections to the Product's Own Code

- Status: **Proposed** (2026-07-26, awaiting the increment-15 completion report)
- Date: 2026-07-26
- Scope: increment 15 — the first correction increment. Two places in the
  shipped code where the record could say more than happened are repaired
  (a timeout that signals only the direct child; an accepted Project
  Profile written without atomicity or durability), the premise of a third
  proposed correction is pinned by a test rather than broken, the seventh
  recorded run proves the first correction on the real Nestfolio path, and
  two specification documents enter the repository as Review Drafts.
- Supersedes nothing. Extends ADR-0022 (committed run history), whose
  increment-15 candidate list this record disposes of.

## What is adopted as runtime behaviour, and what is adopted as direction

This distinction is the spine of this record, and blurring it would be the
single easiest way to make this increment dishonest:

- **Adopted as runtime behaviour: C7 and C6a, and nothing else.** Two
  functions changed — `ChildProcessCommandRunner.run` in
  `packages/runtime/src/command-executor.ts` and `JsonProfileStore.write`
  in `packages/storage/src/profile.ts`.
- **Adopted as direction:** the core spec (`docs/product/continuity-core-spec.md`)
  as this repository's Review Draft direction document, and the refactor
  spec (`docs/reference/continuity-refactor-spec.md`) as its reference
  catalog. This governs **planning** — which mechanism is consulted, and
  when — and authorizes **no implementation whatsoever**.
- **Not adopted, and needing its own product decision before one line is
  built toward it:** the core spec's §6 destination, "Flow 1", whose step 3
  has **Continuity itself pushing a candidate branch and opening a pull
  request**. That is a change to what the product does with the world, not
  to how it records things. It must arrive as its own increment and its own
  ADR. It is the single largest thing in the entered documents, and nothing
  in this increment authorizes any part of it.

## Context

_(completed at checkpoint 6)_

## Decision

### D-A. C7: a timeout terminates the process tree, not the process

_(completed at checkpoint 2)_

### D-B. C6a: the accepted Profile reaches disk durably

_(completed at checkpoint 3)_

### D-C. C3 is cut, and its premise is pinned instead

_(completed at checkpoint 4)_

### D-D. The format revision does not start here, and fact eleven stays absolute

_(completed at checkpoint 6)_

### D-E. Both documents enter the repository, at Review Draft

_(completed at checkpoint 1b)_

### D-F. The seventh recorded run: C7 meets a real package script

_(completed at checkpoint 5)_

### D-G. Self-hosting: eleven facts, a twelfth deliberately declined

_(completed at checkpoint 6)_

## The re-verified evidence

_(completed at checkpoint 6)_

## The red-first records

_(completed at checkpoints 2 and 3)_

## The seventh recorded run (D-F, recorded verbatim)

_(completed at checkpoint 5)_

## Mechanical deviations from the implementation handoff

_(completed at checkpoint 6)_

## Consequences

_(completed at checkpoint 6)_

## Review prompts

_(completed at checkpoint 6)_

## What this increment does not demonstrate

_(completed at checkpoint 6)_

## The increment-16 candidates

_(completed at checkpoint 6)_
