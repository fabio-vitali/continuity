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

**Decided by Fabio, live, 2026-07-26**, overriding the design session's first
recommendation to leave both documents outside the repository. His objection is
on the record and was correct: the corrections were agreed across several
sessions, and a document that governs nothing from a scratch directory is a note,
not a proposal. The repository already answers the question —
`docs/product/vision.md`, `docs/product/concept-model.md` and
`docs/architecture/target-architecture.md` have all been Review Drafts in `docs/`
since Stage 0, and the operating contract defines that status precisely.

What landed:

- **`docs/product/continuity-core-spec.md`** — the direction document. Its
  deferral ledger (eighteen mechanisms, each behind a named observable trigger)
  is now citable by every future increment, which is the point: nothing deferred
  is forgotten, and nothing deferred returns without its trigger firing.
- **`docs/reference/continuity-refactor-spec.md`** — the reference catalog it was
  demoted to. It travels because the ledger cites it eighteen times by section
  number; left outside, every one of those citations would dangle the day a
  trigger fired. Its header says in its first lines that it is **not** the plan of
  record.

Content was carried across unchanged except for the status headers, the §5
correction below, and the two cross-reference notes. `docs/reference/` is a new
directory. Both files were reformatted by `pnpm format` on entry (`.prettierignore`
does not exclude `docs/`); no ledger cites either file's digest, so the byte change
is harmless, and it is part of the entry commit so the diff is one move.

**The §5 correction, recorded so the edit is a decision and not a quiet rewrite.**
§5's statement of C3 — "keep the transitions exactly as they are, release the lock
between them" — is wrong as written, for the reason D-C establishes in the code.
Three edits were made, all inside §5:

1. the C3 paragraph itself was replaced with one that states the interruption
   rule's dependency on the lock, explains why releasing it corrupts the record of
   a live Run, and files C3 with **entry 4** (the delegated-run loop) rather than
   entry 2 (the supervisor);
2. §5's opening sentence, which listed C3 among "a fix to something the shipped
   code gets wrong today", now names C6a and C7 there and points C3 at its own
   entry;
3. §5's closing sequencing sentence, which said C3 "can land first, on their own",
   now says C7 and C6's first half landed first in increment 15 and that C3 was
   cut there and filed.

Nothing else in either document was corrected. In particular **§6 step 4 of the
core spec still reads as though C3 had landed** ("course-correction C3 already
moves every long-running thing outside the writer lock"). That sentence is in §6,
outside the authorized correction, and it stands as written — proposed. It is
named here so the increment that lands C3 inherits the discrepancy rather than
rediscovering it.

**The two cross-reference notes.** `docs/architecture/target-architecture.md`
gained one status note at the top naming the core spec as the later read of the
same target after fourteen increments; the core spec's header gained the matching
line naming what it does and does not supersede (nothing; `vision.md`'s product
position is unchanged and the core spec restates it; §6's "Flow 1" is not
adopted). `target-architecture.md` was **not** rewritten and nothing below its
note changed.

**Differences between the two, filed rather than resolved.** Reading both in full
before entry surfaced four, none of them load-bearing:

1. **The CloudEvents Signal envelope.** `target-architecture.md` says "Signal
   ingress uses a CloudEvents 1.0-compatible envelope", the operating contract's
   durable section restates it, and ADR-0003 decided it — and it is **shipped**
   (`packages/contracts/schemas/signal.schema.json`, read by
   `packages/core/src/application/signals.ts`, validated in the fixture suite).
   The core spec's §8 deletion list deletes "CloudEvents observation envelope
   (§11.4)". The citation is precise and the two do not collide: catalog §11.4
   proposes a _second_, connector-delivery observation envelope that does not
   exist; the shipped Signal envelope is untouched and remains what ADR-0003, the
   contract, and `target-architecture.md` name. The deletion's rationale sentence
   reads more broadly than its citation, which is why it is recorded here.
2. **SQLite.** `target-architecture.md` names SQLite as the local read model; the
   core spec's entry 18 defers it behind an observed trigger (replay time becomes
   noticeable on real history). This is not a new conflict: ADR-0009 already
   recorded the deviation, and both documents agree SQLite is never authority.
3. **HTTP/SSE/MCP and a runtime-backed Studio.** `target-architecture.md`
   describes them as target surfaces; the core spec's entries 11 and 12 defer them
   behind named triggers. A deferral with a trigger is not a deletion of a target.
4. **Where accepted state lives.** The core spec (§4.1) and
   `target-architecture.md` **agree**: the append-only ledger in the consumer's
   `.continuity/` is authoritative portable truth. It is the _catalog_ (R1, §6)
   that proposes replacing it with a private bare-Git state channel — which is
   exactly why the catalog enters as a reference behind entry 1's trigger and not
   as the plan of record.

**One observation about the core spec's own prose, recorded rather than edited.**
§4.2 says a long run "may execute as a detached process that reports its outcome
back through a normal command", and entry 2's stand-in column repeats it. No
detached execution exists today, and none is authorized: every Run executes
synchronously inside `withWriteSession`. The sentence is permissive rather than a
report, and it sits in a document that is Proposed direction, so it was not
edited — but it is the closest either document comes to describing runtime
behaviour that does not exist, and a reader should not take it as a report.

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
