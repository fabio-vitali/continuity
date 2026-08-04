# The Checks table says how long each Check took

## What to change

`apps/studio/src/views/RunsView.tsx` gives the Checks table one more column —
**Took** — rendering `check.duration_ms` through the same `duration()` helper the
step panel already uses for `step.duration_ms`. Nothing else changes.

## Why

Every step on a Run panel says how long it took. No Check result does, although
the payload has carried `StudioCheck.duration_ms` since the snapshot existed and
the CLI's explanation records it for every Check a Run evaluated.

It is worth a column for a reason a reader can act on: a step's duration and its
Check's duration answer different questions. A publish step taking 5.4 s and a
Check taking 0 ms is the ordinary shape — the work was done, and the judging read
what the work left. A **Check** whose duration is unlike its neighbours is the
one worth looking at, and today the page gives a reader no way to notice.

There is a second reason, and it is this increment's own subject. The proof that
now says _every field the payload declares is read by a rendering_ passes on
`duration_ms` — not because a Check's duration is rendered, but because a
**step's** is, and the two fields share a name. The proof's own record says it
catches a field no rendering **names**, that it cannot prove a field is rendered
meaningfully, and that a field whose name collides with another passes. This is
the first worked instance of that bound, and closing it is how a stated bound
stops being a paragraph.

## What it must not become

- **a duration is an observation, never a verdict** (wording rule 5). It gets no
  colour, no checkmark, no threshold and no comparison. A Check that took longer
  is not a Check that did more;
- **nothing derived.** The number comes from the payload in milliseconds and is
  formatted by the helper that is already there. No total, no average, no sum
  across Checks — a sum would be a new fact the record never stated;
- **no new payload field and no new note.** The fact is already carried, and the
  header is a caption rather than a claim;
- **the declared suite is read and never edited.** The assertion that judges this
  work lives in `tools/consumer-suite/usability.test.mjs`, and a change there is
  a change to the judge rather than to the work.

## What done means

`tools/consumer-suite/usability.test.mjs`'s assertion _"a source-level reading:
the Checks table says how long each Check took"_ passes, and the change lands
under `apps/studio/src/` and nowhere else.
