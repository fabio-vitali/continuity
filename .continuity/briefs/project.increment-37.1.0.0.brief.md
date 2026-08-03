# Increment 37 — the Procedure a Case's first Run is meant to use

The design record is ADR-0060, and this Brief condenses it: what the increment
is for, what it must not do, and what done means.

## What it is for

**A Case's committed proposal may name the Procedure its first Run is meant to
use, and the served page may then start that first Run** (D-A). One optional,
human-authored field; no inference anywhere; no new act, command, route, verb or
port.

**The move is increment 33's, performed a second time.** ADR-0033 cut Signal
recording from the served page **structurally** — the page would be constructing
a domain payload — and increment 33 satisfied the cut rather than excepting it:
the ask went into a committed envelope file and the page sent only its identity.
ADR-0057 D-C bounded a Case's first Run for the same structural reason — _"a page
that offered a Procedure choice would originate the act's substance in the
browser"_ — and this increment satisfies that bound the same way. The choice goes
into a file a person authors and a person accepts, and the page still offers no
choice at all. **The reason for the bound is met, not waived.** D-C named this
exact cure and deferred it to "its own decision on its own day".

**The limit was met twice on the record before it was lifted.** ADR-0059
deviation 9 records increment 36's completing Run being started at a terminal
because the record could not propose a first one, and increment 35's for the same
reason before it. Two increments in a row touched the bound and refused to
manufacture a way around it.

## The field

`intended_procedure`, **optional**, on the Case proposal and on the Case: a
`procedure_id` and a `version`, both required when the object is present, reusing
the two `common.schema.json` definitions the completion conditions already reuse
(D-B). **No `id@version` string and no new string grammar.** **No digest field,
ever** — a digest would make it a pin, and the pin already lives on the Decision
that accepted the Procedure; two pins are two authorities that can disagree.

It sits beside `intended_outcome` and carries the same register: an intention a
person wrote down and a person accepted. A Case still has no Procedure.

## The rule, in one sentence

**The authored intention proposes the first attempt only until the record has a
fact of its own** (D-C). Every branch that has a Run keeps consulting the latest
Run and nothing else. So the field can never accumulate authority and can never
contradict what happened — a person who switches Procedures at a terminal is
never argued with by a file.

## When the line is complete, and the four states

Complete, with `act: 'run-start'`, exactly when all three hold (D-D): the Case
names an `intended_procedure`; that Procedure resolves at this revision **and**
is accepted at that exact version; and its definition declares **no publish
step**. Otherwise the template line stays printed under wording rule 14, and its
sentence says which of the four states it is in — none named, named but not in
this project at this revision, named and accepted by no Decision, or named and
publishes.

**None of the four may predict what somebody else's system would do**, and the
refusal proof pins the forbidden forms as absent rather than only checking the
required words.

## What the acceptance owes its reader

ADR-0055 D-E's rule applied to a new target (D-F): **the target is shown whole on
the screen when the choice is made.** The Case panel — and therefore the
acceptance form, which already opens the completion conditions under rule 13 —
shows the intended Procedure whole: id, version, whether it resolves, whether it
is accepted and by which Decision, `mutating`, and its steps by executor. The
proposal-awaiting-opening panel shows it too, because opening copies it into the
ledger and that panel's caption promises what opening copies.

**One sentence the form carries, and it is load-bearing:** accepting a Case that
names a publishing Procedure **grants no publish**.

## Which Decision authorises the choice

**The Case's acceptance Decision, and no other** (D-G). The floor moves in
neither direction; what changes is that the pairing is visible to the person
recording the second Decision. Today the page proposes a pairing derived from a
**fact** — the Procedure the latest Run happened to use — and this proposes one
derived from an **accepted intention**. The new source is the better-grounded of
the two.

## What it must not do

- **no publish from the page, ever.** A Run whose resolved plan publishes is
  refused from the served surface by name, before any lock, whatever the grant's
  standing;
- **no inference of any kind.** The field is written or it is absent. Nothing is
  defaulted, guessed from the Case's Checks, copied from a similar Case, or
  filled in because exactly one Procedure happens to exist;
- **no `--procedure` flag on the single-condition flag form.** The intention is
  authored in a reviewed, committed file or not at all;
- **no validation of the reference at open time beyond its shape.** Opening is
  authorship; the derivation is the gate, not the command;
- **no repair.** A reference that stops resolving is never rewritten and never
  becomes false, because what it records is an intention (D-H);
- **no third contract move.** Exactly two, both purely additive: event envelope
  `0.12.0 → 0.13.0` and case inspection `0.1.0 → 0.2.0` (D-I);
- **no new public noun, CLI verb, event kind, Decision kind, reason code, exit
  code, application command, application query, port method, or route**; guards
  stay nineteen and wording rules stay nineteen, with 13 and 14 amended in place
  (D-J).

## What done means

Every fact this increment can decide about itself holds, recorded with Proof in
the immutable ledger, and the closing claims are grounded in the declared
command's own report. The completion conditions the Case declares are what
decide it; this Brief decides nothing.
