# Studio: a Profile proposal shows what accepting it would record

You are changing **Continuity Studio**, the one page this repository renders
from its own record. This is a small, bounded change with a precise reason.

## What is asked

The Project view renders bound commands **twice**. The **accepted** Profile's
bindings are shown whole — what each one runs, its timeout, its output bound,
the environment it hands over, and the worker model a Run would put in a coding
agent's environment. The **proposed** bindings, the ones a rescan is offering
for a person to accept, are shown with two of those missing: no environment
list, and no worker model.

That asymmetry is the defect. A Profile proposal is *the* review artifact for
invariant 8, and accepting a moved binding changes what **every accepted
Procedure that names it** will execute at the next Run, with no Procedure
re-accepted. What a person is accepting cannot be a detail they have to ask
for — the command-line surface settled exactly this question and shows all four
reviewed values at normal verbosity.

**Make the proposed-bindings table show what the accepted-bindings table shows.**

## What decides whether this is done

**The repository's own declared suite:**
`tools/consumer-suite/usability.test.mjs`. Two of its assertions are about this
ask and both are **red right now**. Read them before you write anything: each
one reads the table captioned "The proposed bindings" and says, in plain terms
and in its own failure message, exactly what it did not find there.

**You may read that suite and you may not change it.** It is outside your
declared scope, and a change to it is refused by a Check that reads where your
change landed. Making the suite pass by editing the suite is the one failure
mode that Check exists to catch.

Each assertion is a **source-level reading**: it reads what the source
declares, not what a rendered page does. Satisfying the reading is necessary
and it is not sufficient — make the table actually render, because the
repository's own eight verification lanes will judge it afterwards.

## Where you may write

**`apps/studio/src/` only.** Nothing outside it, at all — not the tests, not
the documentation, not the package manifest, not the server. A Check compares
where your change landed against that one declared prefix, and a single path
outside it fails the whole Run.

The file this work concerns is `apps/studio/src/views/ProjectView.tsx`. The
accepted-bindings table a few dozen lines above the proposal one is the shape
to follow.

## The one thing the new column may not say

The worker model is a **request**. Continuity puts the declared tier in the
worker's environment before the process starts; it is not the caller of that
model, receives no report of what ran, and verifies nothing.

So the column says the tier and the effort were **requested**. It never says
the worker used them, ran on them, or was that model, and it never labels them
"reported" — nothing reported anything. It never prints the Model Catalog
entry's own `label`, which describes a live call billed to an API account: a
delegated worker is billed to its own subscription and makes no such call, so
printing that label would make the page lie. The snapshot gives you the tier
id, the effort and the reason a person wrote, and those are what you have.

## The rules this page lives under

These are not style preferences. Each one is enforced somewhere, and breaking
one fails the repository's own verification after your Run.

- **Rendering only.** This page is a rendering of a snapshot the server
  composed. It must not fetch, poll, subscribe, or update itself; there are no
  live updates of any kind, in either mode. A boundary guard refuses domain
  logic in this bundle, and another refuses network access from it.
- **No domain logic.** Do not compute, derive, or infer anything the snapshot
  did not already carry. The snapshot's bound commands already carry
  `env_allowlist` and, when a binding declares one, `worker_model` — a nested
  object with `catalog_id`, `effort` and `justification`. Render what is there.
- **A binding that declares no worker model says so plainly**, and does not
  borrow its neighbour's. Absence is a fact about that binding.
- **The write path stays a native form post.** The proposal block carries a
  form that records the Decision accepting it. Do not turn it into a fetch, and
  do not change what it sends.
- **Keyboard reachability, in every state.** The page targets WCAG 2.2 AA and
  has a skip link, heading structure and focus styles already — keep them
  working, and keep the table's header cells scoped as the ones above are.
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
