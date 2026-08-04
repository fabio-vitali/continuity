# The Studio page links a Run to the ask it answers

## What to change

`apps/studio/src/views/RunsView.tsx` renders `run.signal_id` as a link to
`#signal-<id>`, in the register the fact belongs to, beside the Case link that is
already there. Nothing else changes.

## Why

Three of the four relationships this record holds are already links a reader can
follow: a Run names its Case, a Case names each of its Runs, a Case names each
Signal it answers, and an answered Signal names the Case that answers it. The
fourth is the shortest question a person asks of a Run — **which ask is this Run
answering?** — and it is the only one that is not a link.

The field is already on the payload. `StudioRun.signal_id` is populated on every
Run, because a Run's plan requires its Case's origin Signal, and it is rendered
nowhere. Today a reader follows the Case link, finds the Signal list on the Case
panel, and follows that. The Signal panels already carry the anchor a link needs,
so this is one rendering and no derivation at all.

## What it must not become

- **it is navigation, never a claim.** A link says the record holds this thing
  and it is over there. It carries no status, no verdict, and nothing implying
  that a Signal authorised the Run or that the Run answered the ask. A Signal is
  an ask: it carries no mutation authority, names no Case, and authorises
  nothing — and every sentence on the page saying so stays exactly as it is;
- **no derivation in the bundle.** The id comes from the payload and the anchor
  prefix is the only thing computed. Anything more would be domain logic in a
  bundle a guard keeps free of it;
- **no new field, no new note, no new register.** The fact already has one, and
  it is the one the neighbouring rows carry;
- **the declared suite is read and never edited.** The assertion that judges this
  work lives in `tools/consumer-suite/usability.test.mjs`, and a change there is
  a change to the judge rather than to the work.

## What done means

`tools/consumer-suite/usability.test.mjs`'s assertion _"a source-level reading: a
Run names the ask it answers as a link a reader can follow"_ passes, and the
change lands under `apps/studio/src/` and nowhere else.
