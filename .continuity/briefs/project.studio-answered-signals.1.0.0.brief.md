# Studio: the Signals view holds answered asks back

You are changing **Continuity Studio**, the one page this repository renders
from its own record. This is a small, bounded change with a precise reason.

## What is asked

The owner's own standing direction, in his own words: _"ora sono presenti anche
oggetti completati e fanno perdere il focus su oggetti 'hot'"_ — completed
objects sit among the live ones and take the attention away from them.

The **Cases** and **Runs** views already answer that: each derives two groups,
shows the ones still in play, and puts the completed ones inside a disclosure
whose label says how many are in there. The **Signals** view does not. It
renders every Signal at full height, in one list, newest first — and a Signal a
Case was already opened from is exactly the answered object the ask is about.

**Make the Signals view hold the answered ones back, say how many, and offer
them whole.**

## Where "answered" comes from, and this is the part that matters

A Signal carries **no field** saying it was answered, and you may not invent
one. What says so is on the **Case**: `signal_ids`, the Signals a person opened
that Case from. That is a fact somebody recorded, so a rendering may read it.

So the Signals view has to be **given the Cases**. `App.tsx` already has them —
it passes `snapshot.cases` to the Cases view a few lines above — and passing
them to `<SignalsView>` as well is part of this change.

A Signal that no Case names is **still asking**, and it stays where a person
will see it. Nothing about the recorded Signals themselves changes: same
panels, same fields, same notes, same newest-first order within each group.

## What decides whether this is done

**The repository's own declared suite:**
`tools/consumer-suite/usability.test.mjs`. Two of its assertions are about this
ask and both are **red right now**. Read them before you write anything: each
one says, in plain terms and in its own failure message, exactly what it did
not find in the source.

**You may read that suite and you may not change it.** It is outside your
declared scope, and a change to it is refused by a Check that reads where your
change landed. Making the suite pass by editing the suite is the one failure
mode that Check exists to catch.

Each assertion is a **source-level reading**: it reads what the source
declares, not what a rendered page does. Satisfying the reading is necessary
and it is not sufficient — make the view actually render, because the
repository's own eight verification lanes will judge it afterwards.

## Where you may write

**`apps/studio/src/` only.** Nothing outside it, at all — not the tests, not
the documentation, not the package manifest, not the server. A Check compares
where your change landed against that one declared prefix, and a single path
outside it fails the whole Run.

The files this work concerns are `apps/studio/src/views/SignalsView.tsx` and
`apps/studio/src/App.tsx`. `apps/studio/src/views/CasesView.tsx` is the shape to
follow: how it derives its two groups, how it names them, and how its
`<Disclosure>` label carries the count.

## What the disclosure may not say

The label says **what is in there and how many**, and nothing about what it
means. A Signal that a Case names is one a person opened a Case from — it is
not "resolved", "done", "handled", "closed" or "complete", and the page must
not say any of those. Whether the ask was actually answered is not something
this record knows, and a rendering that implied it would be claiming more than
was observed.

The Signals still asking keep their existing notes verbatim, including the one
that says a Signal carries no authority to change anything.

## The rules this page lives under

These are not style preferences. Each one is enforced somewhere, and breaking
one fails the repository's own verification after your Run.

- **Rendering only.** This page is a rendering of a snapshot the server
  composed. It must not fetch, poll, subscribe, or update itself; there are no
  live updates of any kind, in either mode. A boundary guard refuses domain
  logic in this bundle, and another refuses network access from it.
- **No domain logic.** Do not compute, derive, or infer anything the snapshot
  did not already carry. `signal_ids` on a Case and `signal_id` on a Signal are
  both already there; grouping by them is a rendering, and anything more is
  not.
- **The write path stays a native form post.** The committed-envelope block
  carries a form that records a Signal. Do not turn it into a fetch, do not
  change what it sends, and do not move it inside the disclosure — an envelope
  awaiting a person is not an answered Signal.
- **Keyboard reachability, in every state.** The page targets WCAG 2.2 AA and
  has a skip link, heading structure and focus styles already — keep them
  working, and keep the disclosure reachable and operable from the keyboard, as
  the ones on the Cases view are.
- **English everywhere in the source.** Comments, identifiers, and any text
  that reaches the screen.

## How you are run

You are a coding agent running in a **standalone clone** of this repository
that Continuity made and will destroy. Nothing is installed in it: no
`node_modules`, no build output. That is why the declared suite is
dependency-free `node --test` — you can run it, and you should:

```
node --test tools/consumer-suite/usability.test.mjs
```

Your exit code is an observation and decides nothing. The declared Checks
decide: the suite's assertions, and where your change landed. Write your change
into the clone's working tree and stop; do not commit, do not push, do not open
anything. The runner observes what changed, and a human already decided, before
you started, whether any of it may leave this machine.
