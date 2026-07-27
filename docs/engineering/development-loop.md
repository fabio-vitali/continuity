# Development loop

> Adopted 2026-07-22 by product decision. This document governs how Continuity
> is developed until Continuity itself can carry that work (self-hosting
> through Cases and Runs). It is model-independent: any capable model, in a
> fresh harness, must be able to run any session from its handoff file alone.

## Why this loop exists

1. **Fabio reviews the product, not the internals.** He sees a plain-language
   summary and a demo; he is never handed verification steps or implementation
   detail.
2. **Model and token independence.** Fabio regularly exhausts one model's token
   budget and switches to another. Sessions are therefore stateless between
   each other: everything a session needs is in one handoff file.
3. **Interruption is normal.** A session may die or run out of budget at any
   point. The loop is designed so the same starting prompt can simply be
   pasted again.

## The cadence

Each increment is two session types, chained by files in
`~/continuity-handoffs/`:

```text
inc<N>-design.md          the design brief, written by the previous
    │                     implementation session
    ▼
[design session]          decides what to build and what to cut
    │
    ▼
inc<N>-implement.md       the full implementation handoff
    │
    ▼
[implementation session]  builds, verifies, demos; may span several
    │                     sessions (see the resume rule)
    ▼
code on a branch  +  inc<N+1>-design.md
```

## Design sessions

- **Input:** `inc<N>-design.md`. **Output:** exactly one file,
  `inc<N>-implement.md`. A design session edits nothing in the repository;
  every repository mutation happens in an implementation session.
- Read the operating contract and the documents the brief names, resolve the
  design questions it lists, and attack the design before finishing: look for
  the contradiction, the over-claim, and the hidden scope growth.
- Design outcomes, invariants, and scope cuts — not code. Over-specified
  mechanics are this loop's known failure mode (increment 1 hit one); the
  implementation session owns mechanical detail and records deviations in the
  increment's ADR.
- At most one or two questions to Fabio, in plain words, in the closing
  message. Anything below product level is decided, not asked.
- Recommended model: the strongest available, at high or extra-high effort.

## Implementation sessions

- **Input:** `inc<N>-implement.md`. **Output:** working code on the branch, a
  green verification chain, a demo, and `inc<N+1>-design.md`.
- All repository mutations happen here, including the phase-section
  replacement (first commit) and any ADR status change the loop requires.
- Commit after every green checkpoint; never leave the branch red between
  commits. Local commits only — pushing, tagging, and pull requests always
  require an explicit request from Fabio.
- **Resume rule:** every implementation handoff carries an "If you are
  resuming" section. A fresh session pastes the same `Run …` line, inspects
  `git log` and the checkpoint list, runs the verification chain, and
  continues from the first unfinished item. The starting prompt is idempotent.
- Verification is the session's own job: the full chain from the handoff plus
  an adversarial pass over its own changes. Fabio is never asked to verify.
- Mechanical deviations from the handoff are allowed and are recorded in the
  increment's ADR; a design-level conflict stops the session and goes to
  Fabio.

## Handoff files

- Live in `~/continuity-handoffs/`, named `inc<N>-design.md` and
  `inc<N>-implement.md`.
- Self-contained: repository path, toolchain, language rule (everything in
  English), authority of the document, stop-and-ask conditions, prohibitions
  stated once, and a recommended model and effort in the header. A weaker
  model follows the file more literally and stops to ask sooner.
- Implementation handoffs additionally carry the checkpoint order and the
  "If you are resuming" section.

## Closing a session

Every session closes with, in order. **All four items are required; none of them
is optional, and none may be folded into another.**

1. **A plain-language summary.** Short sentences, everyday words. What was
   asked, what is done, what is not, whether it works. Implementation
   sessions paste the demo output into the chat.
2. **At most one or two questions**, only if a genuine product fork exists.
3. **One line to paste:** exactly `Run ~/continuity-handoffs/<next-file>.md`,
   with a reminder that the same line is safe to paste again if the session
   dies.
4. **A bare model/effort line for the next session:** on a line of its own, with
   no explanation and no surrounding prose — **exactly one named model and
   exactly one named effort**.

Item 4 exists because of point 2 of "Why this loop exists": Fabio switches
models between sessions, and the recommendation is what he acts on when he
starts the next one. It must be the last thing he reads, not a clause inside a
paragraph. **It is the item sessions drop most often**, and a closing message
without it is incomplete even when the work is correct.

Its two failure modes are equally wrong and equally common. A **range**
("high or extra-high") and a **class** ("the strongest available") are not
recommendations; neither is a **choice of two models**. Name the model and name
the effort. The same single call goes in the next handoff's own "Recommended
model" header, so the two never disagree.

A dense or jargon-heavy closing is a defect even when the work is correct.

## Fabio's role

Paste one line into a new session (on whatever model has budget), read the
summary, look at the demo, answer "go" or "change X".

- **"go" is approval** of what the closing summary reports, including the
  increment's ADR: the next repository-touching session marks it Accepted.
- An objection is one sentence in reply. The live session amends its output;
  if the session is gone, a fresh one is started with the same `Run …` line
  plus that sentence.

## Endgame

This loop is scaffolding. As self-hosting matures (ADR-0006, rung 2),
increments themselves become Signals, Cases, and Runs in this repository's own
`.continuity/`, and the loop's paperwork retires piece by piece in favour of
the product.
