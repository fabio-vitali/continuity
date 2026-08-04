# The completion condition a Check decided is a link a reader can follow

## What is missing

A Run's Checks table has a **Conditions** column. It renders the condition ids a
Check decided — `records-validate`, `adr-present` — as plain text. The statement
those ids stand for lives in the Case, in its completion-conditions table, and a
reader who wants to know what a Check actually decided has to leave the Run,
find the Case, open its disclosure and read down a column.

**Every other pairing on this page is already a link.** A Run names its Case, a
Case names its Runs, a Case names the Signals it answers, a Signal names the Case
that answers it, and a Run names the ask it answers. This is the one that is not,
and the reason is mechanical rather than considered: the Case's condition rows
carry no anchor for a link to land on.

## What to build

Two changes, both under `apps/studio/src/`:

1. **`views/CasesView.tsx`** — give each completion-condition row an `id` derived
   from the Case id and the condition id, so a link has something to land on. It
   must carry **both**: a condition id is only unique inside its Case, and two
   Cases in this record already declare `adr-present`. The Case panel's own id is
   `case-<case_id>`, and the Run panel's is `run-<run_id>`; follow that shape.
2. **`views/RunsView.tsx`** — render each entry of a Check's
   `completion_condition_ids` as a link to that anchor, instead of joining the
   ids into one string. A Run knows its own `case_id`, so the target is
   derivable; nothing new is needed from the payload.

## What it must not do

- **no payload field.** The two facts are already carried: the Case's conditions
  and the Check's `completion_condition_ids`. If this seems to need a new field,
  the change is wrong;
- **no new sentence, and no claim.** A link is navigation. It states nothing
  about the Check, the condition or the Case, and it gets no colour, no icon and
  no count;
- **nothing outside `apps/studio/src/`.** In particular not the declared suite
  that judges this work: you may read it, and you may not change it;
- **do not change what the Conditions column contains.** The same ids, in the
  same order, reading the same words. Only what a reader can do with them moves;
- **a link to nothing is worse than no link.** Every id the Checks table renders
  belongs to a condition the same Case declares, so the anchor exists in the same
  document — keep it that way rather than adding a fallback.

## How it is judged

One declared assertion, `a source-level reading: the completion condition a Check
decided is a link a reader can follow`, plus the scope Check that reads where the
change landed and never whether the ask was answered. The assertion is **red at
the revision this Case opened against**, and that is what a Case that opens
honestly looks like.
