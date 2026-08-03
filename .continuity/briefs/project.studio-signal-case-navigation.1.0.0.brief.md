# Studio: a Signal and the Case that answers it can be reached from one another

You are changing **Continuity Studio**, the one page this repository renders
from its own record. This is a small, bounded change with a precise reason.

## What is asked

The owner's standing direction names **navigation** first. An earlier pass built
two legs of a triangle: a Run's panel links to its Case, and a Case's panel
links to each of its Runs. The third leg was left as text.

A Case names the Signals it answers in `signal_ids`, and the page prints them as
**one comma-joined string**. The Signals view gives no Signal panel an `id` at
all, so nothing could link to one even if something wanted to. On this record
that is one Signal per increment and a Case answering each of them, and a reader
who wants to see the ask behind a Case copies an identifier and searches the
page for it by hand.

Two links, and each needs both ends:

1. **A Case names each Signal it answers as a link.** One link per Signal rather
   than one comma-joined string, and each `href` targets an anchor derived from
   the Signal's own id.
2. **An answered Signal names the Case that answers it as a link.** The Signals
   view already derives which Signals are answered, and it derives it from the
   Cases the record holds — it has the pairing in hand and prints none of it.

**Both panels need the anchor the other end links to.** The Case panels already
carry `id={`case-${...case_id}`}`; the Signal panels carry nothing, and must.

## What decides it

Two source-level assertions in `tools/consumer-suite/usability.test.mjs`, both
**red at the revision this Case opened against**. They read what
`apps/studio/src/views/` declares — an anchor whose target is derived from an id
the record carries, and a panel carrying that id. You may **read** that file and
you may **not** change it: a scope Check reads where the change landed, and a
worker that edits the suite judging it has answered nothing.

## The bounds

- **The ids come from the snapshot, and nothing is derived beyond the anchor
  prefix.** `signal_ids` is already on the Case payload and `signal_id` is
  already on the Signal payload; turning one into a fragment is a rendering.
  Anything more would be domain logic in a bundle a boundary guard keeps free of
  it. In particular: do not compute which Case answers a Signal by any new
  reading — the Signals view already computes `answeredSignalIds` from the Cases
  it is handed, and the Case that answers a Signal comes from the same pairing.
- **A link is navigation and never a claim.** It says the record holds this
  thing and it is over there. No status, no verdict, no count a Check decided,
  and nothing that implies a Signal authorised its Case or that a Case answered
  its ask. A Signal carries **no mutation authority**, and every sentence that
  says so stays exactly as it is.
- **Nothing is removed.** Every existing note, chip, register label and sentence
  on both views stays. This change adds navigation and removes no qualification.
- **A Signal nobody answered has no link**, because there is nothing to link to.
  It keeps exactly the panel it has today.
- **The change lands under `apps/studio/src/` and nowhere else.**

## What the record will say about the worker

The change is delegated to this repository's own declared worker, which runs on
the model tier its binding declares. What the record will say about that is what
was **requested**, and nothing anywhere will say what the agent ran on.
