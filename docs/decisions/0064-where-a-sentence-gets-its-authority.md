# ADR-0064: Where a Sentence Gets Its Authority

- Status: **Proposed** (2026-08-04, awaiting the increment-41 closing report)
- Date: 2026-08-04
- Scope: runtime increment 41 — ADR-0063's law, one direction further. ADR-0063
  applied it to the **payload**: every field the Studio snapshot carries reaches
  a rendering, or it is not on the payload. This increment applies it to the
  **sentence**, and the finding that makes it an increment rather than a sweep is
  that **this repository already had two channels that give a sentence
  authority, was already using both for a minority of its sentences, and had
  never written the rule down.** Twelve sites, eleven constants, **zero payload
  fields**, and **not one word a reader sees is chosen by this increment**. No
  new act, command, route, verb, noun, event kind or reason code. **Zero contract
  moves.**
- Stands on **ADR-0031 D-G** (every sentence composed in core, so a renderer
  cannot drop a qualification by forgetting it), **ADR-0041 D-G** (the one
  sentence both the page and the CLI state, in a module the bundle may import as
  a value — `studio-capability.ts`, which exists because of exactly this
  failure), **ADR-0050** (a fact travels as a fact, and prose is what a renderer
  makes of it), **ADR-0063 D-4** (the worked precedent: one claim moved out of a
  renderer, properly) and **ADR-0063 D-10** (the cut that routes this increment
  here, and D-3, which left the defect §D-5.3 closes). None is re-opened.

## Context

ADR-0063 D-10 cut the renderer-sentence sweep with a measurement and no trigger,
and gave three reasons. Two of them are answered here rather than argued with,
and answering them is what this increment is:

> Moving 77 sentences into core would add 77 payload fields, which contradicts
> this increment's own result — the payload must get smaller.

**The payload does not move at all.** That reason assumed one channel, and there
are two.

> The property is not "no prose in a renderer" but "no claim in a renderer", and
> the difference between a claim and a caption is a judgment **nothing mechanical
> can make**.

**That is right, and the two-way cut it names is not the useful one.** The sort
is three-way and it is decidable per sentence, by a person, once — see D-2.

## D-1. The law, one direction further

> **A fact reaches exactly one statement, and a copy reaches none.**

Applied to the sentence:

> **A hand-written sentence in a renderer has no authority.** Where the same
> claim is stated anywhere else — in a wording rule, in a sibling component, in
> core — the two are copies with nothing relating them, and the ladders defend
> the drift instead of catching it.

The two channels that give a sentence authority, both with a worked precedent,
both already in use, neither written down until now:

| Channel                                             | For a claim whose truth varies with | Precedent                            |
| --------------------------------------------------- | ----------------------------------- | ------------------------------------ |
| **the payload**, composed in core                   | **the record**                      | ADR-0031 D-G, every `*_note`         |
| **a constant module the bundle imports as a value** | **the product**                     | ADR-0041 D-G, `studio-capability.ts` |

`studio-capability.ts` states the failure in its own words, and it is this
increment's whole subject one directory over:

> It was written twice — once in `App.tsx` for the page and once in `cli.ts` for
> the banner the server prints — and the two had drifted by one word, with each
> variant pinned by its own test. The ladders were defending the drift instead of
> catching it.

## D-2. The sort is three-way, and it is decided by one question

> **What would have to change for this sentence to become false?**

| Answer                               | Kind              | Where it belongs                         |
| ------------------------------------ | ----------------- | ---------------------------------------- |
| a different **record**               | **record-claim**  | composed in core, on the payload         |
| a different **product**              | **surface-claim** | a named constant in a bundle-safe module |
| nothing — it names what is beside it | **caption**       | it stays where it is                     |

**It is not a rule about prose, and a rule that read for form would get both
edges wrong.** _"Skip to the Cases view"_ is a full clause with a verb and it is
a caption. _"no mutation authority"_ is a three-word chip and it is a claim —
invariant 3's own words, compressed, with the payload's `authority_note` stating
the same thing two lines below it.

**The boundary that keeps the payload from growing to match the diff.** A great
deal of what a renderer writes is a **value rendered into words**:
`' · sanitized'` / `' · not sanitized'`, `'not a git repository'`, `yes` / `no`.
Treating those as record-claims would mean a payload sentence per boolean, which
is the failure this increment must not become.

> **A rendering of a value cannot go out of sync with the value, because it is
> computed from it. A claim beside a value can.**

That is ADR-0063 D-4's own diagnosis in one line — _"If the field ever became
`true`, the renderer's sentence would still read 'never'."_ `verbosity_changes_truth`
was not rendered; a sentence sat **next to** it asserting the same thing, and
nothing computed one from the other. Ask of any hand-written words: **is this
expression reading the fact, or asserting the fact a second time?** Reading it is
a caption. Asserting it again is a claim.

## D-3. Why a surface-claim must not go on the payload

A claim true of the product is the same string in every snapshot forever. Putting
it on a per-record payload makes it **a constant wearing a fact's clothes** —
ADR-0063 D-3's own diagnosis of `failures[].category` and
`contains_model_reasoning`, one level up — and the payload proof would pass it,
because a rendering names it. That is how the payload reached 204 distinct field
names before ADR-0063 took it to 197.

**The channel is chosen by what the claim varies with, never by what is
convenient.**

## D-4. The module, and the direction of its dependencies

**`packages/contracts/src/studio-surface-text.ts`**, exported at subpath
`./studio-surface-text`.

- **it imports nothing**, exactly as `studio-capability.ts` does not, so the
  bundle gains strings and not a module graph;
- **the four control labels move into it**, and `studio-wording.ts` imports and
  re-exports them, so `@continuity/contracts/runtime` keeps every export it had
  and nothing that reads them today breaks. One statement, two doors — and the
  direction is right: the module the **page** may reach imports nothing, and the
  module the **rule** lives in imports from it;
- **it is not `studio-capability.ts`.** That module's stated subject is the one
  capability sentence **both** the page and the CLI state. These are the page's
  own sentences and the CLI renders none of them. Putting them together would be
  the widening this increment is about. D-5.4's constant is the one exception and
  it belongs there for the opposite reason: it **is** that subject, stated of the
  other surface.

**Why the subpath is load-bearing, and it is worth saying because no guard says
it.** The bundle may not import `@continuity/contracts/runtime` as a **value**:
that barrel re-exports `FORBIDDEN_CLAIMS`, and `studio-wording.ts` gives the
reason in its own words — _the list is the vocabulary an assertion looks for, and
a page that shipped the list would match it_. Guard 15's forbidden list is four
**packages** — `@continuity/core`, `@continuity/storage`, `@continuity/runtime`,
`@continuity/project` — and `@continuity/contracts` is on none of them, at any
subpath. **What keeps the vocabulary out of the bundle is the subpath, not the
guard**, and a session that reached for `@continuity/contracts/runtime` would
pass every guard in this repository.

**Rule 13's quotation of its four labels stays exactly as it is.** A wording rule
quoting the label it governs is the rule stating its own content: the rule is the
**authority** and the constant is derived from it, not the reverse.

## D-5. The four instances, and each closes to a deletion or a reference

### D-5.1 Four control labels are core constants, and every renderer hand-writes them

`studio-wording.ts` declares `RECORDING_CONTROL_LABEL`, `OPENING_CONTROL_LABEL`,
`SIGNAL_CONTROL_LABEL` and `RUN_START_CONTROL_LABEL`; rule 13's own text quotes
all four; and the renderers wrote all **five** occurrences by hand. Three
statements per label — the rule, the constant, the renderer — with
`studio-page.test.tsx` relating three of the four.

**`RUN_START_CONTROL_LABEL` was referenced nowhere in this repository** — not by
a renderer, not by a test, not by a guard. `grep -rn` outside `dist/` returned
exactly its own declaration. It is increment 34's, the newest of the four, and it
was **a constant with zero readers sitting beside a hand-written copy of its
value**. That is the wide look's F5 shape — _a widening adds a member nobody
named_ — in a second population, and it is the cleanest single instance in the
increment.

### D-5.2 Two sentences were byte-identical across two component files

Rule 13's own content, written twice, with nothing relating the copies:
_"Why are you recording it? Choose one; there is no default."_ and _"Choose a
reason above. Until you do there is no control here…"_, in both
`DecisionForm.tsx` and `ProposalForms.tsx`. **This is `studio-capability.ts`'s
founding failure, still live, one directory over.**

Their two siblings — the Signal-choice legend and its pending note — are not
duplicates; each was written once, and each is the same clause of the same rule.
They are in scope, because leaving them would close rule 13's no-default clause
at two sites out of four.

### D-5.3 ADR-0063 removed a boolean and left its promise hand-written

ADR-0063 D-3 removed `execution.contains_model_reasoning` from the payload
because it was _"a promise, not an observation"_. `RunsView.tsx` still rendered
that promise, by hand: _"No reasoning channel is recorded or shown: the port has
no concept of one, so there is nothing to strip…"_.

**D-4 moved a sentence out of a renderer and took its boolean with it; D-3 took a
boolean out and left its sentence in.** Same increment, same law, opposite
directions — and the second is what ADR-0031 D-G exists to refuse. It is the
**fourth** time ADR-0063's law bit ADR-0063's own paperwork, after the exception
list's reason, the phase section's counts and the continuation over-claim
(ADR-0063 deviation 15). **It was visible to no instrument**, and the payload
proof could not see it, because the field it would have named had left.

Its sibling in the same ternary — the replayed-execution sentence, rule 15's own
content — travels with it: moving one and leaving the other creates a new
asymmetry inside one expression.

### D-5.4 One ternary read core in one branch and invented in the other

`App.tsx`'s authority paragraph interpolated `SERVED_SURFACE_CAN` and
`SERVED_SURFACE_CANNOT` in the served branch and **hand-wrote the same claim
about the other surface** in the file branch. The asymmetry was reproduced in the
test ten lines apart — a literal needle for one branch, a constant reference for
the other — and `e2e/studio-page.spec.ts` carried the same needle a third time.

The file-mode statement becomes a constant **in `studio-capability.ts`**, beside
the two it is the counterpart of. Both branches then read core, and both
assertions become relations.

**Currency register row 23 is not edited, and it was re-read before that was
decided.** Row 23 names _"the served page's own **footer** in
`apps/studio/src/App.tsx`"_ as one of six sites stating the honest limit of the
served surface. The footer is a different element from the authority paragraph
this instance touches, and the footer's honest-limit paragraph is untouched here
— it is D-9's routed remainder, and it moves with the row or not at all.

## D-6. The instrument: a ratchet in lane 5, cut to its counting arm

ADR-0063 D-10 says the sort cannot become a check. **That is true of the sort and
not of everything near it.**

**The property, and it is decidable:** the number of hand-written prose units in
each source file under `apps/studio/src` is pinned. A sentence entering a view,
or leaving one, fails the check until a person writes the new number down.

**What it decides, and what it must never be read as deciding.** It decides
**presence and count**. It **never decides the sort**: it cannot tell a claim
from a caption and does not try. It is a **ratchet, not a judge**.

**Its bounds, stated rather than discovered** — an over-claim here would be this
increment committing the defect it is about, which is exactly what the payload
proof did on the day it was written (ADR-0063 D-15):

- **swapping one sentence for another passes.** A file whose unit count does not
  move is unchanged as far as this check is concerned. It sees a sentence
  **added** or **removed** and nothing else;
- **a one-word caption is below its unit rule and is not counted** — `yes`, `no`,
  `' · sanitized'`. The rule needs two alphabetic words to see a unit at all,
  because the alternative is counting every class name and every route path;
- **it reads code and not prose**, on the same reasoning ADR-0063 D-15 recorded:
  a comment that names a sentence is a copy of the sentence, not a rendering of
  it. It reuses the payload proof's own `withoutComments`, as a reference rather
  than as a second implementation.

**Where it lives, and why it is not a twentieth guard.** **Lane 5**, in
`payload-reaches-a-rendering.test.ts`, beside the proof it mirrors — the same
argument ADR-0063 D-6, ADR-0058 D-H, ADR-0059 D-F, ADR-0061 D-9 and ADR-0062 D-7
each made. **Guards stay nineteen. Wording rules stay nineteen. Deferral entries
stay twenty-one.**

**It is the counting arm and not the list, and the reason is recorded rather than
smoothed.** The increment-41 handoff specified a fuller instrument — a
per-sentence disposition list, with a fourth `pending` disposition carrying each
routed site's destination and reason, so D-9's remainder would live in the
repository rather than in a file under `~/`. The handoff conditioned that on the
strongest tier and named the counting arm as the substitute's scope; **the
substitute was taken, so the counting arm is what was built.** What is lost is
named in D-9: the routed remainder is carried into the increment-42 design brief,
as it would have been before this instrument existed.

**What it must not become** (ADR-0062 D-10 item 6, verbatim): no sweep verb, no
flag, no printed line, no control anywhere. It is one assertion in one test file
and it produces **no product surface at all**.

## D-7. Contract moves: zero

`contracts:check` reads JSON Schema versions and the contract-version table in
`current-architecture.md` §9; a TypeScript module export is neither. **No move of
any kind, and no row moves.** The Studio payload is untouched — it gains no
field and loses none.

## D-8. The count, with its method

**ADR-0063 D-10's "77" carries no derivation**, and neither the increment-41
design session nor this one could reproduce it. It is **not corrected** — an ADR
is appended to, never rewritten — and the number is load-bearing for nothing. A
dated note on ADR-0063 records that it states no method, and this increment
states its own count **with** its method, which is what the missing half was.
It is the same shape as ADR-0063 deviation 2, where the handoff's "46 executions"
was twelve: a count travelling between documents with no derivation behind it.

**The method, stated so it can be re-derived**, and it is the ratchet's own rule
rather than a second one: after comments are stripped, a **prose unit** is a JSX
text run, or a string-literal group — adjacent `+`-concatenated literals, and a
template literal's own chunks, each counting once — whose normalized text holds
at least two whitespace-separated, purely alphabetic words of two or more
letters.

**The count. 216 prose units under `apps/studio/src` before this increment, and
202 after** — a fall of **exactly fourteen**, which is the number of physical
sites the copy proof named on the untouched tree, derived independently by the
other instrument and agreeing to the unit. The per-file table lives **in the
check** and not in this record: a number this document copied would be the defect
it is about, and the check is what keeps it true.

**Fourteen sites, twelve dispositions, eleven constants**, and the three numbers
differ for a reason worth stating rather than reconciling away. A disposition is
one decision; two of them — the reason legend and its pending note — are one
sentence at **two** files each, which is what made them the clearest instance;
and one constant, `RECORDING_CONTROL_LABEL`, serves two of the sites on its own.

## D-9. Cuts, by name

- **The surface-claims whose authority does not exist yet are not closed here.**
  Closing one means writing a constant **and deciding its words**, which is a
  wording decision per sentence rather than a reference. That is what separates
  the twelve sites of D-5 from the rest: **increment 41 writes no new sentence.**
  Every one of the twelve moves text that already exists, verbatim, from a
  renderer to a constant, or replaces a renderer's copy with a constant that
  already holds it. **Routed to the increment-42 design brief with its count**;
- **the test-needle half is not closed here, and its size is stated rather than
  omitted.** The literal prose needles in `studio-page.test.tsx` and in the two
  e2e specs are each a **third** statement of a sentence whose authority is core
  or a renderer. A needle is a pin rather than a silent copy — it goes red when
  the sentence moves — so it is a weaker instance of the same defect. But it is
  the **larger** population, and closing the source half without saying so would
  make the count look better than the repository is. It is also a different
  subject: what an assertion may copy, not what a renderer may say. **Routed to
  the queue.** Nothing enters the deferral ledger;
- **no rendering of the three exception-list fields** (ADR-0063 D-5);
- **everything increments 38, 39 and 40 refused stays refused, verbatim**: no
  live update of any kind on any browser surface, no binding selection from one,
  no publish from the page ever, no inference of any kind, no sweep control, the
  Attention listing is not a destination, and no base-branch work.

## D-10. Invariants

**No invariant is exercised, in any form, and this record says so rather than
dressing one up.** Nothing observes anything new; no Decision moves; no act,
route or control is added; the payload is untouched; and **every word a reader
sees is byte-identical before and after.** What the increment touches is where
the product's own words are kept, which is apparatus.

- **invariant 4 is unmoved.** Nothing new is granted, offered or spent from a
  browser; the served surface has exactly the **seven** acts and **nine** routes
  it had at `33f7e59`;
- **invariant 2 is unmoved.** Nothing observes anything new, and nothing records
  from a reading;
- **invariants 1 and 3** through the paperwork, exactly as every arc increment;
- **invariant 8 is not exercised** — no Profile moves;
- **invariant 7 is not exercised and has never been demonstrated; no report may
  present it as exercised.** Nothing in Continuity observes a merge, and §7 entry
  19's trigger is unfired and not owner-fireable.
