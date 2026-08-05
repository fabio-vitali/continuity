# A Signal id and a Run id are links exactly where the record can show them

## What is missing

A Case's **From Signals** and **Runs** key-values link **every** id
unconditionally — `#signal-<id>` and `#run-<id>` — while the Decision ids five
lines further down link only where this Case's own rendered Decisions carry the
id. The payload drops a Signal with no inspection beside it and a Run with no
explanation, on its own stated rule, so the page can render a link to an anchor
that is not on it.

A link is a claim that the record can show the thing. Some of these ids have a
destination on this page and some do not, and today they all read the same.

## What to build

One judgment, applied at the two places the previous slice did not reach, both
under `apps/studio/src/`:

1. **A Signal id in a Case's From Signals list is a link only when the rendered
   Signal listing carries that id** — when the payload's `signals` hold it.
   Every other id stays plain text. The Cases view does not receive the Signal
   listing today; give it the listing the page already renders, wired from the
   same snapshot every other view reads;
2. **A Run id in a Case's Runs list is a link only when the rendered Run
   listing carries that id** — when the payload's `runs` hold it. The Cases
   view already receives `runs`; the question was simply never asked.

## What must not change

- **a link is navigation and never a claim.** It states nothing about the
  Signal, the Run or the Case; it gets no colour, no icon, no badge and no
  count;
- **each list keeps exactly the ids it renders today, in the same order,
  reading the same words**, separated as they are now. Only what a reader can
  do with them moves;
- **nothing outside `apps/studio/src/`.** In particular not the declared suite
  that judges this change, which may be read and may not be edited;
- **no payload field is added.** The listings are already on the payload; the
  membership question reads what is already there.

## What done means

The declared assertion **"a source-level reading: a Signal id and a Run id are
links exactly where the record can show them"** passes. It reads four things in
`apps/studio/src/views/CasesView.tsx`: that `signal_ids` and `run_ids` are
still mapped individually, and that the rendering asks the Signal listing and
the Run listing whether they carry each id before making it a link.

**A page that linked all of them would send a reader to nothing and call it
navigation.** The Decision ids on the same view already make the honest split;
this applies their own rule at the two places it was not.
