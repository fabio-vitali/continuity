# A Decision id is a link exactly where the record can show the Decision

## What is missing

A Case's **Decisions** disclosure prints the Case's `decision_ids` as one joined
run of plain text, and the note beside them already says the honest thing: a
Decision is shown in full below **when a Run of this Case cited it — the run
explanation is what carries it.**

So some of those ids have a destination on this page and some do not, and today
they all read the same. A reader with an id in front of them cannot tell whether
scrolling will find it.

## What to build

Two changes, both under `apps/studio/src/`, and one of them is a judgment rather
than a repetition:

1. **Give each rendered Decision panel an anchor** built from the Case it is
   shown under and the Decision id — `decision-<case_id>-<decision_id>`. The
   anchor names **where the Decision is shown**, not the Decision: the same
   Decision may appear under more than one Case's disclosure when another Case's
   Run cited it, and a reader should land on the copy in the Case they are
   reading.
2. **Render each id in the list separately**, and make it a link **only when this
   Case's own rendered Decisions carry that id**. Every other id stays exactly
   what it is today: plain text.

## What must not change

- **a link is navigation and never a claim.** It states nothing about the
  Decision, the Case or the Run; it gets no colour, no icon, no badge and no
  count;
- **the list keeps exactly the ids it renders today, in the same order, reading
  the same words**, separated as they are now. Only what a reader can do with
  them moves;
- **the note beside the list keeps its own words.** It is what makes the split
  honest, and it was already there;
- **nothing outside `apps/studio/src/`.** In particular not the declared suite
  that judges this change, which may be read and may not be edited;
- **no payload field is added.** Both facts are already on the payload: the Case
  carries its `decision_ids`, and it carries the `decisions` a Run of it cited.

## What done means

The declared assertion **"a source-level reading: a Decision id is a link exactly
where the record can show the Decision"** passes. It reads four things in
`apps/studio/src/views/CasesView.tsx`: that the ids are no longer joined into one
string, that they are mapped individually, that a rendered Decision panel carries
an anchor built from the Case id, and that the rendering asks whether this Case's
own Decisions carry the id before making it a link.

**A page that linked all of them would send a reader to nothing and call it
navigation.** That is the difference between this and the pairing the previous
increment linked, where every id had a row waiting for it.
