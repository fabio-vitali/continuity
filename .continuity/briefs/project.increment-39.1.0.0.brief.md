# Increment 39 — what a page may say about a Run it did not watch

The design record is ADR-0062, and this Brief condenses it: what the increment
is for, what it must not do, and what done means.

## What it is for

**Two halves, and the first is a refusal** — the same shape as increment 38, for
a different reason.

1. **A live page is refused**, in three parts with three answers; and the premise
   that this cut "has its own trigger" is corrected on the record, because no
   such trigger was ever written (D-2, D-3).
2. **The state that refusal makes visible gets built.** The page said `"No Run is
   active right now"` and held Runs back as `"still active"` — a claim about
   **now**, in a document about **then**, in **both modes**, over a record that
   cannot tell a running process from a dead one (D-4).

The two halves are one subject: **what a page may say about a process it did not
watch.** Increment 38's page could not cure a binding and said so exactly. This
page cannot watch a Run, and it now says so exactly too — and then says the one
honest thing it can observe.

## The rule, in one sentence

**A snapshot may report what it observed at the moment it was produced, and may
never report a state that persists** (D-1).

It is rule 10's own subject — the page says what it is, a snapshot generated at a
moment — carried down to a single fact instead of to the document as a whole. It
is written down as a decision for two reasons: the page broke it in three
sentences that no rule, guard or test caught, and this increment adds the first
fact on the page that can change **with no event in between**.

## The three parts, and their three answers

**(a) A page that updates parts of itself — refused permanently, with no
trigger.** SSE, a websocket, a `fetch` poll, an `EventSource`, a watcher, a
partial re-render. Two independent refusals, either alone sufficient: ADR-0043's
one document from one reading is what makes the page reproducible from the
record, and it is what **every wording rule is asserted about** — a document
assembled from N readings is not a thing those assertions can be true of; and
guards 15 and 9 hold it structurally, the bundle calling nothing and its
`apps/studio/` network allowlist standing at zero. Neither guard moves, and both
are strengthened by the decision.

**(b) An automatic whole-page refresh — refused, and cut with a trigger.** A
`<meta http-equiv="refresh">`, or a timer that navigates. It is refused by
neither argument above and the record says so: each load would still be one
document from one reading, and neither guard would bite. What it breaks is rule
10's own sentence — _the only thing that produces a newer one is a navigation the
person caused_ — and it takes the reading out of the person's hands, re-replaying
the whole ledger on a schedule nobody asked for. The trigger, written for the
first time and **not fired**: _the first operator who starts a Run from the page
and has no terminal to watch it on._ It has not fired because the server is a
foreground process in a terminal a person can see, and it prints one line when a
page-started Run starts and one when it ends.

**(c) A served-mode-only fact about the serving process — refused a third time.**
The server knows whether **it** started a Run. Saying so would be the process
talking about itself rather than the document reporting what it read, and it
would make the two modes different documents — the one property ADR-0043 D-A and
ADR-0033 deviation 2 both exist to keep. Refused with no trigger, and named so a
later session does not propose it as new.

## The trigger ruling

**There is no live-updates trigger and there never was.** ADR-0031 D-A cut it
under a heading reading _"Cut, each with its **reason** recorded"_, D-C reason 4
is that reason, and it is **not** among ADR-0033's four carried-forward cut acts.
Five statements in three maintained files said otherwise and are corrected in
place; three ADRs repeat the shape and are not rewritten, with one dated note on
ADR-0055 naming the other two. Nothing enters or leaves the deferral ledger, and
entries stay twenty-one.

Reason 4's **first** clause — "a Run is synchronous and in the foreground of the
terminal that started it" — has been false since increment 34. Its second is
still the whole of the answer: the person reloads, and a short read command
succeeds while a Run executes.

## The defect, exactly, and not inflated

`execution === 'pending'` means `run.started` with no terminal event. It is the
same record whether the process is executing, was killed, or died — which is why
`recordInterruptedRuns` decides that question from the **run lock** and never
from the record, and why `unknown` and `inconclusive` stay off the record.

**One thing is different from increment 38 and no report may blur it.** There,
the CLI printed the fact in full and one surface dropped it. Here neither surface
said anything about a `pending` Run: the page did not drop a fact, it invented a
claim neither surface could support.

Nothing is wedged today — this record holds 47 Runs and zero pending. The harm is
that a `pending` Run whose process is gone stays `pending` on **every page load,
forever**, because a read never sweeps, while the page calls it active.

## What the page may honestly say

One `observed` fact, stated with its moment: **whether a process held this
project's run lock when the document was produced**, and where the lock file
named a holder, that holder's pid, host, recorded operation and moment. Three
states, because `LockPort.inspect` has three answers, and the third — a lock file
naming a process that is gone — is what a crashed Run leaves behind.

Five properties, each a bound as much as a feature: one `inspect()` inside the
one document build and no watcher; stated at **project** level and never
attributed to a Run; never a conclusion that a Run is running, because a live pid
is not proof a Run's own process survived; the page's reads record nothing and
sweep nothing, and the page says so; and there is **no act at all**, so the
awaiting count does not move and no line is printed.

## What must not happen

- **no live update of any kind on any browser surface** — no SSE, no websocket,
  no `fetch`, no `EventSource`, no watcher, no auto-refresh, no partial
  re-render. Building one would contradict this increment's own record;
- **no inference**: nothing that concludes a Run is running from a lock a process
  holds, and nothing that writes or implies `run.interrupted` from a reading;
- **no sweep verb, flag, control or printed line.** The page names no command
  that would cure the state, because naming one would invent an act the product
  does not have;
- **no binding selection on any browser surface**, and **no publish from the
  page, ever**;
- **no contract move.** `contracts:check` reports no move at all, and the
  contract-version table moves no row;
- **no twentieth guard and no twentieth wording rule.** Rule 10 is amended in
  place, with the amendment's reason inside the rule.

## What done means

The eight lanes pass, each on its own exit code; consumer assertions are
non-decreasing; the new scenario enters through the declarative engine; the
observation is proved end to end against a Run whose process was really killed;
and the page is loaded in a real browser while a Run executes, with what it said
recorded verbatim.
