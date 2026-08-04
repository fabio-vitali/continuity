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

## D-11. What the acts did (implementation session, 2026-08-04)

### The sweep, and what two instruments measured independently

**The copy proof was red naming fourteen** on the untouched tree — the twelve
dispositions of D-5 expanded to their physical locations, because two of them are
one sentence at two files each — and **named none** after the wiring. It reads
the two contract modules' **own export lists**, so a constant added to either is
covered without the check being edited.

**The ratchet counted 216 prose units under `apps/studio/src` before and 202
after** — a fall of **exactly fourteen**. The two instruments were built for
different properties, derive their numbers by different methods, and agree to the
unit. That agreement is the closest this increment comes to a proof that its own
count is right.

**The page is byte-identical.** Every fixture the component suite holds, rendered
whole in **both modes** — 38 renders, 445,601 bytes — hashes to
`876f2949dc46f57a7c4982df4f585f27` before and after. **Not one word a reader sees
was chosen by this increment**, which is the claim D-9 makes and the only way to
prove it.

### The instance that had no reader and no door

`RUN_START_CONTROL_LABEL` was worse than D-5.1 knew. It had no reader **and no
door**: `runtime/index.ts` re-exported the other three control labels and not it,
so a test could not have read it without a change. It now has both, and the
assertion the other three have had since their own increments.

### The paperwork, through the product

The committed envelope recorded as Signal `sig-5c23ad5e5ac7` **from the served
page**; the Brief accepted from it under `dec-e2b12a5ed976`; Case
`case-be5d438d96e9` opened from that Signal and accepted under
`dec-4920ebbc2caf`, both **from the page**; and the Case's **first Run started
from the page**, because its committed proposal named
`project.increment-is-complete@1.1.0`.

`run-bbecdcb5d416`, **attempt 1: execution succeeded, verification passed** —
twelve Check results, eleven declared facts and the grounding Check over five
cited assertions. **No attempt failed**, and the reason is worth one line rather
than silence: increment 40's first page-started attempt refused with
`agent-unavailable` because the inference step's answer is consumer input nobody
had submitted, and this session submitted it at a terminal **before** starting
anything. The product refused nothing because there was nothing left to refuse.

The ledger-shape claims were **pre-stated once, not twice**, for the same reason.
The projection was exact: 54 Runs is what the pre-state named and what the Run
made true, so only the transition and event counts needed restoring at the end.

### The delegated, publishing Run

From `main`, after a local fast-forward to the increment head. The slice was
**verified missing at that head** before it was asked for: the Checks table
rendered a Check's `completion_condition_ids` as joined plain text, and the
Case's own completion-condition rows carried no id for a link to land on. It is
the **last unlinked pairing** on the page — a Run names its Case, a Case its
Runs, a Case the Signals it answers, a Signal the Case that answers it, and a Run
the ask it answers, five links each earned by its own Case.

`run-50c339a14f72`, **attempt 1, exit 0.** Two files, `+9 −2`, both under
`apps/studio/src/`. Both declared Checks passed: the source-level reading that
was red when the Case opened — `pnpm consumer-suite:tap` reported **13 passing
and 1 failing** at that head — and the scope Check, which read two changed paths
and judged where the change landed. Candidate
`continuity/candidate/run-50c339a14f72` pushed from the commit made when the diff
was observed, the provider reported that same revision back, and **pull request
#8** is open against `main`. **95 commits already in this repository travel with
the candidate and no Check judged any of them**, which the record says rather
than smooths. Nothing was merged.

**The adopted change adds no prose unit**, and the ratchet's counts did not move.
That is the right answer rather than a lucky one: a link is navigation, and
navigation states nothing.

### What the acts prove, and what they do not

They prove the sort on this repository's own page and the two instruments on its
own source. They prove **nothing** about invariant 7: **eight pull requests have
now been opened here** — ten `external-publication` effects, eight naming one —
the merge of each is the owner's, and whether any is open is a provider fact
nothing in Continuity observes.

## The correction slot (2026-08-04)

> Its own heading, beside the deviation list rather than inside it (ADR-0063
> D-8.11). A deviation is where a session departed from its instructions; a
> correction is where it closed a finding it was not sent to close.

**The slot was used once.** `studio-wording.ts`'s own module comment claimed that
`apps/studio/src` imports **only types** from `@continuity/contracts`. That
stopped being true on 2026-07-30, when consolidation session `C02` created
`studio-capability.ts` precisely so the page could import a sentence **as a
value** — and this increment made it more false by adding a second such module.

All four bounds hold. The finding is about this increment's own subject: it is a
statement of where the page's words come from, in the module the words moved out
of. It moves no contract version. It opened with its own proof — the copy proof
reads values the bundle imports, which the comment says the bundle does not
import. And it is reported here.

**It is the same defect one level in.** The bound narrowed, its statement did
not, and the statement lived in the very module that explains why the boundary
exists. Nothing could see it: no guard reads a comment, and the claims check
reads maintained documents rather than source prose.

## Mechanical deviations from the handoff (implementation session, 2026-08-04)

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **Checkpoints 2 and 3 landed in one commit.** The copy proof is red until the
   wiring it measures is complete, and the loop forbids leaving the branch red
   between commits. The fail-first readings were captured at each stage —
   fourteen, then none — and are in D-11.
2. **The fail-first is not the substitution proof the handoff specified.**
   Checkpoint 2 proposed changing a constant's value in the test's own fixture
   and asserting the page follows, as ADR-0063 D-4 did for `presentation_note`.
   That works for a **payload field**, which a test can alter, and not for a
   **module constant**: nothing in this repository mocks a module, and adding
   module mocking would be new apparatus in a session whose subject is apparatus
   growth. What was built instead is stronger for the property: **no source under
   `apps/studio/src` states any sentence the two bundle-safe modules declare**,
   paired with the assertions that the page renders those exact words. Together
   they prove the relation **by elimination** — the words reach the reader and
   the renderer does not contain them — and the second half generalises to every
   renderer rather than to one render path.
3. **Ten constants in the new module and one in `studio-capability.ts`**, not
   eleven in one. Checkpoint 2 says "eleven constants"; D-4 and the disposition
   list place the file-mode statement beside `SERVED_SURFACE_CAN` and
   `SERVED_SURFACE_CANNOT`, and that is what was done. Eleven constants over
   fourteen sites.
4. **The re-export is at `runtime/index.ts`, not in `studio-wording.ts`**, and
   the handoff's §4 said the latter. It cannot be: **two tools load
   `studio-wording.ts` directly, as a source file, under plain Node** — the
   consumer ladder and the demo, both for `FORBIDDEN_CLAIMS` — and Node's type
   stripping does not rewrite a `.js` specifier onto a `.ts` file. **Lane 4
   caught it**, which is the one lane no bundler covers. The property D-4 asked
   for is unchanged, and the module's comment now records that importing nothing
   is a constraint rather than an accident.
5. **`RUN_START_CONTROL_LABEL` had no door either**, which §3.1 did not know. See
   D-11.
6. **The ratchet reads the TypeScript syntax tree.** A lexical reading cannot
   tell a JSX text run from the code between two generic brackets —
   `useState<string | null>(null); const ref = useRef<` is text between a `>` and
   a `<` and reads as four prose words. `typescript` is already a pinned root
   devDependency, so this adds no dependency.
7. **The ratchet is the counting arm** (§6.5). The handoff conditioned the fuller
   instrument — a per-sentence disposition list with a `pending` entry per routed
   site — on a model tier this session did not run on, and named this arm as the
   substitute's scope. D-6 records it and D-9 records what it costs: §2's
   remainder travels to increment 42 in a handoff rather than in the repository.
8. **Fourteen sites, not twelve.** The handoff's disposition table has twelve
   rows and two of them are one sentence at two files each. Both numbers are
   true of different things, and D-8 says which.
9. **The increment-41 Signal is sourced `/continuity/wide-look-40`**, not
   `/continuity/owner`. The convention for an increment Signal has been the
   owner's source with an ask in his first-person voice; this ask came from the
   wide look's own cut, and writing it as his words would be the defect this
   increment is about. `/continuity/increment-35` is the precedent for a
   non-owner source.
10. **The delegated Signal is sourced `/continuity/studio-review`**, for the same
    reason. The standing direction to review the Studio surface is genuinely
    his; the sentence is not his words.
11. **The delegated Run needed a new Procedure version**,
    `project.delegate-verify-scope-publish@1.7.0` — the same definition as 1.6.0
    with the Brief its delegation step loads. A `brief_ref` names a Brief by id
    and version, so a new slice is a new version.
12. **The phase section's pull-request count was written at checkpoint 1 and
    corrected at close**, from seven to **eight** and from nine effects to
    **ten**, because this increment's own delegated Run moved both while the
    section sat written. That is the wide look's F8 mechanical half happening
    again, inside the second increment in a row that answers it, and the handoff
    predicted it by name.
13. **Two claims this session wrote were themselves copies, and its own
    adversarial pass caught both.** Neither was visible to any instrument.

    **The first is a wrong attribution.** The correction slot above, and the
    comment it corrects, both said `studio-capability.ts` was written in
    **increment 32**. It was written by consolidation session **`C02`** on
    2026-07-30 (ADR-0041 is `C02`'s record, not an increment's). The correction
    stands and its date moves; the defect it names is unchanged.

    **The second is a wrong count, and it is pinned.** The delegated Brief and
    the delegated Case both say _"this record already holds **two** Cases
    declaring `adr-present`"_, as the argument for keeping the Case id in the
    anchor. **The record holds thirty-eight.** The argument is not weakened by
    the correction — it is the same argument, nineteen times stronger — but the
    number was written from memory and never derived, which is the exact class
    of claim ADR-0063 D-8's rule and `doc-currency-inventory.md` §4 refuse.

    **The Brief and the Case are not edited.** A Brief's acceptance pins its
    digest and a delegation step loads it only while the bytes still match; a
    Case proposal must keep matching the Case the ledger opened from it. Both
    were already consumed by `run-50c339a14f72`. So the correction lands where
    the live text is — the declared assertion's own message, which now says
    thirty-eight — and the pinned bytes keep what they said, exactly as an ADR
    keeps its own. **A record is corrected where it is maintained and never
    where it is sealed.**

    This is the **third increment in a row** whose closing pass caught a claim
    the session itself had written (ADR-0063 deviation 15). That is the wide
    look's own §7 finding arriving from the other side — the instruments see
    additions and deletions, never re-interpretations — and it is now frequent
    enough to be a property of the process rather than an anecdote.
