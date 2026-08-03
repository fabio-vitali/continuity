# Studio: a Case and its Runs can be reached from one another

You are changing **Continuity Studio**, the one page this repository renders
from its own record. This is a small, bounded change with a precise reason.

## What is asked

The owner's own standing direction names **navigation** first. This page has
four views and a nav bar between them, and inside those views it prints
**identifiers** — a Run's Case id, a Case's Run ids — as text a person copies
and searches for by hand.

That is the one relationship this page shows on nearly every panel and the only
one it cannot follow. On this repository's own record there are forty-two Cases
and forty-three Runs, so "which Case is this Run for" is a question a reader
asks constantly and answers with a browser find.

**Make a Run link to its Case, and a Case link to each of its Runs.**

## What a link needs, and this is the part that matters

A link needs **both ends**. An anchor whose target is derived from the record's
own id, and a panel carrying that id so the anchor lands on something. A page
with the anchor and no target is a link that goes nowhere, which is worse than
the text it replaced — so both halves are part of this change:

- **the anchors**: in the Runs view, the Case id becomes a link; in the Cases
  view, `run_ids` stops being one comma-joined string and becomes one link per
  Run the record names;
- **the targets**: each Case panel and each Run panel carries an id derived from
  the record's own id, so an anchor can land on it.

The ids come from the snapshot and are never composed here beyond the anchor
prefix: `case_id` and `run_id` are already on the payload, and turning one into
`#case-<id>` is a rendering.

**A completed Case and a finished Run are inside a closed disclosure**, and an
anchor that lands inside a closed `<details>` lands on nothing a person can
see. Handle that: the browser's own `hidden=until-found` behaviour, or opening
the group, or rendering the target where it is reachable — your choice, but do
not ship a link into a closed box.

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
and it is not sufficient — make the page actually navigate, because the
repository's own eight verification lanes will judge it afterwards, including a
browser suite that walks the page with a keyboard.

## Where you may write

**`apps/studio/src/` only.** Nothing outside it, at all — not the tests, not
the documentation, not the package manifest, not the server. A Check compares
where your change landed against that one declared prefix, and a single path
outside it fails the whole Run.

The files this work concerns are `apps/studio/src/views/RunsView.tsx`,
`apps/studio/src/views/CasesView.tsx`, and `apps/studio/src/components/ui.tsx`
— `Panel` takes no `id` today, and giving it one is the smallest way to put a
target on both panels. The nav bar in `apps/studio/src/App.tsx` is the shape to
follow for what an anchor on this page looks like.

## What a link may not say

A link is **navigation and never a claim**. It says "the record holds this
thing, and it is over there". It must not read as a status, a verdict, or a
relationship the record does not hold: no "view result", no "see outcome", no
count of anything a Check decided, and nothing that implies a Run verified its
Case. Where a Case has no Runs, say so in the words the page already uses —
`none` — rather than rendering an empty link.

Every existing note, chip and sentence on both views stays exactly as it is.
This change adds navigation and removes no qualification.

## The rules this page lives under

These are not style preferences. Each one is enforced somewhere, and breaking
one fails the repository's own verification after your Run.

- **Rendering only.** This page is a rendering of a snapshot the server
  composed. It must not fetch, poll, subscribe, or update itself; there are no
  live updates of any kind, in either mode. A boundary guard refuses domain
  logic in this bundle, and another refuses network access from it. An anchor
  to a fragment on the same page is a navigation the person causes, which is
  the only kind this page has.
- **No domain logic.** Do not compute, derive, or infer anything the snapshot
  did not already carry. `case_id` and `run_ids` are already there; linking
  them is a rendering, and anything more is not.
- **The write path stays a native form post.** The forms on these views record
  Decisions, open Cases and start Runs. Do not touch them, do not wrap them in
  an anchor, and do not change what they send.
- **Keyboard reachability, in every state.** The page targets WCAG 2.2 AA and
  has a skip link, heading structure and focus styles already — keep them
  working, and make every link you add reachable and operable from the
  keyboard, with a visible focus style like the ones already there.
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
