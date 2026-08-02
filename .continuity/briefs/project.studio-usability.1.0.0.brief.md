# Studio usability: three minimal functional interventions on the served page

You are changing **Continuity Studio**, the one page this repository renders
from its own record. The ask is the repository owner's own, written on
2026-08-02. It is quoted below in his words, in Italian, because the record
keeps an ask in the words it arrived in.

## What is asked

Three interventions, and a bound that applies to all three.

1. **Navigation.** _"ora si sviluppano top-down e costringono a scrollare tutta
   la pagina"_ — the views run top to bottom, so reaching one means scrolling
   past everything above it. The page already renders a navigation naming every
   view; what it does not do is stay where a reader can use it.
2. **Filters.** _"ora sono presenti anche oggetti completati e fanno perdere il
   focus su oggetti 'hot'"_ — completed objects sit among the live ones and take
   the attention away from them. A default rendering should hold completed
   objects back from the ones still in play.
3. **Sorting.** _"tendenzialmente è preferibile un ordine cronologico inverso,
   dai più nuovi ai più vecchi"_ — newest first, oldest last.

The bound, in his words: _"senza occuparsi a fondo di UX/UI, solo interventi
minimi funzionali"_ — no deep UX or UI work, only minimal functional
interventions. Take that literally. Three small, plain changes are the whole of
what is wanted; a redesign is not.

## What decides whether this is done

**The repository's own declared suite:**
`tools/consumer-suite/usability.test.mjs`. It is three assertions, one per
intervention, and it is **red right now**. Read it before you write anything:
it says, precisely and in plain terms, what each intervention has to leave in
the source, and every failure message names exactly what it did not find.

**You may read that suite and you may not change it.** It is outside your
declared scope, and a change to it is refused by a Check that reads where your
change landed. Making the suite pass by editing the suite is the one failure
mode the scope Check exists to catch.

Each assertion is a **source-level reading**: it reads what the source
declares, not what a rendered page does. Satisfying the reading is necessary
and it is not sufficient — make the page actually work, because the
repository's own eight verification lanes will judge the rendering afterwards.

## Where you may write

**`apps/studio/src/` only.** Nothing outside it, at all — not the tests, not
the documentation, not the package manifest, not the server. A Check compares
where your change landed against that one declared prefix, and a single path
outside it fails the whole Run.

Inside it, the files this work concerns are the stylesheet
(`apps/studio/src/styles.css`), the three views
(`apps/studio/src/views/CasesView.tsx`, `RunsView.tsx`, `SignalsView.tsx`) and,
if you want one, the shared helpers in `apps/studio/src/lib/format.ts` and the
small components in `apps/studio/src/components/ui.tsx`.

## The rules this page lives under

These are not style preferences. Each one is enforced somewhere, and breaking
one fails the repository's own verification after your Run.

- **Rendering only.** This page is a rendering of a snapshot the server
  composed. It must not fetch, poll, subscribe, or update itself; there are no
  live updates of any kind, in either mode. A boundary guard refuses domain
  logic in this bundle, and another refuses network access from it.
- **No domain logic.** Do not compute, derive, or infer anything the snapshot
  did not already carry. Grouping and ordering the entries a snapshot already
  contains is rendering; deciding what an entry *means* is not.
- **Client state on the page is allowed.** The page already carries interactive
  state (a decision form's reason choice), and a collapsed section or a chosen
  filter is the same kind of thing. Prefer the platform: the page already uses
  native `<details>` through a `Disclosure` component, and that is a good way to
  hold something back while still offering it.
- **The write path stays a native form post.** Every control that records
  something is an ordinary HTML form that posts and redirects. Do not turn one
  into a fetch, and do not change what any form sends.
- **Hiding must be honest.** A default view that holds completed objects back
  must **say what it is holding back, and how many**, and must offer the whole
  record from the same place. Silently dropping entries from a record's own
  rendering is the one thing this ask must not become.
- **Newest-first is a rendering order.** It needs no new field: every view's
  entries already carry their own recorded time — a Case its `created_at`, a Run
  its `started_at`, a Signal its `received_at`. Sort what you were given; do not
  ask the record for anything new.
- **Keyboard reachability, in every state.** Every view, and everything inside a
  collapsed section, must stay reachable with the keyboard alone. The page
  targets WCAG 2.2 AA and has a skip link, heading structure and focus styles
  already — keep them working.
- **Anchors must survive the redirect.** Each view has an `id` and the
  navigation links to it. After a form posts, the server redirects back to the
  page; a link that worked before the post must still work after it.
- **English everywhere in the source.** Comments, identifiers and any text that
  reaches the screen. The owner's own words are quoted in this Brief in Italian
  because that is how they arrived; that exception is this document's, not
  yours.

## How you are run

You are a coding agent running in a **standalone clone** of this repository
that Continuity made and will destroy. Nothing is installed in it: no
`node_modules`, no build output. That is why the declared suite is
dependency-free `node --test` — you can run it, and you should:

```
node --test tools/consumer-suite/usability.test.mjs
```

Your exit code is an observation and decides nothing. The declared Checks
decide: the suite's three assertions, and where your change landed. Write your
change into the clone's working tree and stop; do not commit, do not push, do
not open anything. The runner observes what changed, and a human already
decided, before you started, whether any of it may leave this machine.
