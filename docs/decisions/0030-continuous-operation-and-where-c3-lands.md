# ADR-0030: Continuous Operation, and Where C3 Lands

- Status: **Proposed** (2026-07-28, awaiting the increment-22 completion report)
- Date: 2026-07-28
- Scope: increment 22 — **§6 step 4**, in the minimal form the core spec
  describes, and the increment where **course correction C3 lands**. The writer
  lock is held per transition; a Run's liveness is carried by a lock of its own,
  the same PID-file mechanism in a second instance; the interruption rule's
  premise becomes explicit; one Run at a time survives without the writer lock
  saying so; the publish grant authorizes **at most one published candidate**;
  and "on a timer" adds **no product surface at all**.
- Supersedes nothing. Extends ADR-0029 (the candidate branch and the pull
  request) and marks it **Accepted**. Corrects **one consequence** of ADR-0029 —
  see D-H. Discharges the discrepancy **ADR-0023 D-E** filed for the increment
  that lands C3 to inherit.

## Why this increment exists

> **This increment makes the product safe to run unattended. It does not
> automate anything.** No scheduler, no daemon, no policy, no chooser. What
> ships is C3 — long work no longer holds the writer lock — the one bound that
> automation makes necessary, and the proof that both hold.

§6's fourth step is "the same commands run on a timer". The honest reading is
literal: the timer is `cron` or `launchd`, the line is one the operator writes,
and Continuity does not install it, read it, or know it exists. What the product
owes an unattended caller is not a scheduler. It is that the commands the caller
runs behave correctly when they overlap, and that the one irreversible thing the
product can do stays bounded however often the line fires.

**Why C3 lands now, stated honestly and not over-claimed.** Entry 2's
_machinery_ trigger — "a user blocked by the lock during a real run" — has
**not** fired, and nothing has broken. Three things justify it anyway:

1. **A recorded cost is repaired on the shipped path.** ADR-0029 recorded "one
   `ls-remote` happens inside the writer lock". So did the push, the pull
   request, every model call, every declared command, and the delegated worker —
   the real delegated run of increment 19 held the writer lock for 112 seconds.
   Until this increment the operator could not record a Signal while their own
   Run executed.
2. **A timer makes that blocking ordinary rather than exotic.** A scheduled
   `continuity poll` that fires during a Run exited 3 in increment 21. That is
   "a user blocked by the lock during a real run" with the user replaced by a
   machine.
3. **§6 step 4 asserts C3 as its precondition** — "course-correction C3 already
   moves every long-running thing outside the writer lock" — a sentence ADR-0023
   D-E filed as a **known discrepancy for the increment that lands C3 to
   inherit**. This is that increment, and landing C3 is what makes the sentence
   true rather than aspirational.

## Decision

The design outcomes D-A through D-R, resolved by the increment-22 design session
and recorded here. Sections are filled in as each checkpoint lands.

### D-A. What increment 22 takes, and what it cuts

_Recorded at checkpoint 8._

### D-B. C3, as it actually is: the writer lock per transition, and a lock the Run holds

_Recorded at checkpoint 2._

### D-C. The interruption rule's new premise, and the sequence that used to corrupt

_Recorded at checkpoint 3._

### D-D. One Run at a time survives, and it is not the writer lock that says so

_Recorded at checkpoint 3._

### D-E. What a Run may cache, what it must read fresh, and the one trace

_Recorded at checkpoints 2 and 3._

### D-F. The premise test, replaced and inverted

_Recorded at checkpoint 2._

### D-G. What "on a timer" is: nothing new in the product

_Recorded at checkpoint 7._

### D-H. The human floor when nobody is typing

_Recorded at checkpoint 4._

### D-I. No resident process

_Recorded at checkpoint 8._

### D-J. Ambient authority, answered rather than dodged

_Recorded at checkpoint 8._

### D-K. The noun budget: none added

_Recorded at checkpoint 8._

### D-L. The proof in the chain: consumer scenario p

_Recorded at checkpoint 5._

### D-M. The demo: two things at once, and one of them was nobody

_Recorded at checkpoint 6._

### D-N. The guard surface: fourteen, unchanged, with the reason

_Recorded at checkpoint 7._

### D-O. The unrepaired limit stays filed

_Recorded at checkpoint 8._

### D-P. No real act, and Nestfolio untouched

_Recorded at checkpoint 8._

### D-Q. Self-hosting: eleven facts, and this increment's own Case

_Recorded at checkpoint 8._

### D-R. The documents this increment corrects

_Recorded at checkpoint 7._

## The red-first record

_Recorded at checkpoint 2._

## The interleaving, as this design produces it

_Recorded at checkpoint 3._

## Consequences

_Recorded at checkpoint 8._

## Deviations from the handoff

_Recorded at checkpoint 8._
