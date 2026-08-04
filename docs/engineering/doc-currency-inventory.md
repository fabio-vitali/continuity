# Documentation currency inventory

> **Status: the standing register. Every disposition is executed.** Written by
> consolidation session `C00` (2026-07-30); executed by `C02` the same day
> (ADR-0041). A document that states something checkable about this repository
> is listed here with the mechanism that keeps it true, or it does not state it.
>
> **Two columns read differently now.** "What is wrong" is a **dated record of
> what `C00` found**, kept so that a later reader can see what the disposition
> answered; it is not a description of the present. "Disposition" and "Kept true
> by" are **live**, and a session that adds a checkable claim adds a row here.
>
> **This file is the one maintained document the claims check exempts**, and the
> reason is in §6: it quotes the claims it inventories, so a check that read its
> own register would refuse the register for recording the defect.

## 1. Why this exists

Documentation currency in this repository was governed by **loop-wiring, not
importance**. A surface an increment had to open stayed accurate to the day; a
surface no trigger names rotted at a rate of about one increment per increment.
The result is a repository whose product is trustworthy records making false
statements about its own ledger. Eight surfaces are verified with file and line
in
[`../review/2026-07-30-consolidation-baseline-inventory.md` §3](../review/2026-07-30-consolidation-baseline-inventory.md);
**two more were found while writing this inventory** — `vision.md`'s increment
count and `packages/project`'s entry-point header. Of the ten, **seven state a
number or a version a check can falsify**; the other three — the concept model's
executor vocabulary, the diagrams, and the six-component frame — are stale or
unreconciled in ways no check can see, which is why §4 says plainly what the
claims check does not cover.

## 2. The three dispositions

Every surface gets **exactly one**.

- **Update** — the claim is worth making and worth keeping true. It is corrected,
  and something keeps it correct: either the claims check (§4) or a named
  trigger.
- **Wire to a trigger** — the surface is accurate now, and a named event forces
  it open before it can rot. The trigger is written in this table, and in the
  surface itself where it has a status header.
- **Demote to a dated snapshot** — the surface has value as a record of a moment
  and none as a description of the present. It gains a status header naming its
  date, its commit, and what has changed since. It is not corrected, and it is
  not silently kept.

**A fourth option that is not available: leave it.** A surface that is neither
current, wired, nor dated is the defect this inventory exists to remove.

## 3. The inventory

| #   | Surface                                                                                                                                                                                                                                                                                                                              | What is wrong (or what must stay right)                                                                                                                                                                                                                                                                                                  | Disposition                                                                                                                                                         | Kept true by                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `README.md:574` — "records eight Signals, eight human-authored Cases, and eight authorized Runs"                                                                                                                                                                                                                                     | False: 30 distinct Signal identities, 32 Cases, 30 Runs                                                                                                                                                                                                                                                                                  | **Update**                                                                                                                                                          | The claims check (§4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2   | `README.md:601-602` — "The reviewed TAP slice publishes **ten facts**"                                                                                                                                                                                                                                                               | False: eleven                                                                                                                                                                                                                                                                                                                            | **Update**                                                                                                                                                          | The claims check (§4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 3   | `README.md` §"Continuity watching Continuity", the narrative at `:575-595`                                                                                                                                                                                                                                                           | Enumerates "the first / the second / the third" Case as of increment 8; fourteen increments of record are invisible                                                                                                                                                                                                                      | **Update** — one paragraph describing the record as it is; the frozen enumeration goes                                                                              | The claims check for its counts; otherwise trigger 3 below                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 4   | `docs/architecture/target-architecture.md:117-121` — semconv "0.2.0" under a heading reading "0.1 review draft"                                                                                                                                                                                                                      | False and internally inconsistent: shipped is `continuity.semconv/0.4.0`                                                                                                                                                                                                                                                                 | **Update** — one version, read from `semconv.ts`                                                                                                                    | The claims check (§4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 5   | `docs/product/concept-model.md` — `` `agent` `` as the executor kind (`:62`, `:73`, `:121`); zero occurrences of "inference"                                                                                                                                                                                                         | Stale vocabulary fourteen increments after the rename; `agent` is the frozen alias                                                                                                                                                                                                                                                       | **Update**                                                                                                                                                          | **Trigger:** any increment that adds, renames, freezes or retires an executor kind opens this file. Not machine-checked — a regex over prose would fight the alias, which is legitimately named here                                                                                                                                                                                                                                                                                                                                            |
| 6   | `docs/diagrams/` — four diagrams: overview, onboarding, runtime loop, ownership                                                                                                                                                                                                                                                      | Must keep depicting the implemented architecture: the real surfaces (CLI, Studio page, served mode), five executors, replay as the read model, the two provider writes, the durable candidate, the continuation                                                                                                                          | **Update** — redrawn 2026-08-01 over `current-architecture.md`; where a diagram and that document disagree, the document governs and the diagram is redrawn         | **Trigger:** any increment that changes an executor kind, a public surface, an external effect, or a boundary a diagram shows opens this directory; `render-manifest.json` pins each source to its render                                                                                                                                                                                                                                                                                                                                       |
| 7   | `docs/product/vision.md:116-125` and `docs/architecture/target-architecture.md:62-64` — "six conceptual components" against the core spec's eight nouns                                                                                                                                                                              | Two frames, neither superseding the other, nothing saying how they relate                                                                                                                                                                                                                                                                | **Reconcile by scoping** — see §5                                                                                                                                   | The maintenance obligation in `current-architecture.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 8   | `docs/product/vision.md:178-179` — "twenty-three increments have shipped since"                                                                                                                                                                                                                                                      | False: thirty                                                                                                                                                                                                                                                                                                                            | **Update, and retire the number** — replace with a pointer to `docs/decisions/README.md`, which is maintained. A running count in prose is a claim nobody will keep | Removal                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 9   | `packages/runtime/src/index.ts:2` — "three typed executors"                                                                                                                                                                                                                                                                          | False: five ship                                                                                                                                                                                                                                                                                                                         | **Update**                                                                                                                                                          | The claims check (§4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 10  | `packages/contracts/README.md:7` — `@continuity/contracts` is "the Stage 0 **fixture** model"                                                                                                                                                                                                                                        | False: its own entry point says the fixture was retired in increment 23 and it now exports types only                                                                                                                                                                                                                                    | **Update**                                                                                                                                                          | Trigger 5's shape: any increment that changes a package entry point opens its README                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 11  | `packages/project/src/index.ts:2-4` — "Rescans and Project Profile diffs are deferred, so only the accept branch of invariant 8 exists here"                                                                                                                                                                                         | False since increment 8: rescans, diffs and superseding acceptance ship, and this package's scanner is what the rescan runs. **Found by `C00`; not in the review's list**                                                                                                                                                                | **Update**                                                                                                                                                          | Trigger 5's shape                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 12  | `docs/product/continuity-core-spec.md`                                                                                                                                                                                                                                                                                               | Current. Every increment opens it                                                                                                                                                                                                                                                                                                        | **Wire to a trigger** (already effectively wired)                                                                                                                   | Every increment; §7 status sentences are recorded in `deferral-and-build-order-status.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 13  | `docs/engineering/agent-operating-contract.md`, `development-loop.md`                                                                                                                                                                                                                                                                | Current as of `C00`, which reconciled the publishing contradiction. The banned model-recommendation forms survived that reading for eleven days — an eyeball trigger misses what two sentences say seventy lines apart                                                                                                                   | **Wire to a trigger**                                                                                                                                               | Every session reads both; the phase section is replaced wholesale per phase; the claims check reads the banned model-recommendation forms (§4, claim 11)                                                                                                                                                                                                                                                                                                                                                                                        |
| 14  | `docs/product/review-guide.md`                                                                                                                                                                                                                                                                                                       | Current; revised at increments 23, 25, 26                                                                                                                                                                                                                                                                                                | **Wire to a trigger**                                                                                                                                               | Any increment that changes a Studio surface or what a person is asked to review                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 15  | `docs/reference/continuity-refactor-spec.md`                                                                                                                                                                                                                                                                                         | Makes no claim about this repository; it is a comparison catalog                                                                                                                                                                                                                                                                         | **Wire to a trigger**                                                                                                                                               | Consulted only for the section a fired trigger names. **Never swept for currency** — it is deliberately a description of something else                                                                                                                                                                                                                                                                                                                                                                                                         |
| 16  | `docs/evidence/increment-7-nestfolio-fact-check.md`                                                                                                                                                                                                                                                                                  | A dated fact check from increment 7                                                                                                                                                                                                                                                                                                      | **Already a dated snapshot**                                                                                                                                        | Nothing; it is not updated by design                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 17  | `docs/review/*` (the consolidated review, the baseline inventory)                                                                                                                                                                                                                                                                    | Dated evidence snapshots with status headers                                                                                                                                                                                                                                                                                             | **Already dated snapshots**                                                                                                                                         | Nothing; findings are closed in the program status table, not by editing them                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 18  | `docs/architecture/current-architecture.md`, `docs/architecture/invariant-matrix.md`, `docs/decisions/README.md`, `docs/engineering/deferral-and-build-order-status.md`, `docs/engineering/consolidation-program.md`                                                                                                                 | New in `C00`; each states its own maintenance obligation                                                                                                                                                                                                                                                                                 | **Wire to a trigger**                                                                                                                                               | The obligation in each header, and `C14`'s audit gate 19                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 19  | `docs/engineering/deferral-and-build-order-status.md`, entry 18's four timings                                                                                                                                                                                                                                                       | Correct when taken: 4.3 s and 0.31 s for `continuity studio`, 0.24 s and 0.21 s for `continuity list cases`, on 2026-07-30 at `0371e75` and at `consolidation/03-read-session`                                                                                                                                                           | **Already a dated snapshot** — the row says so in its own words, because a wall-clock measurement on one machine is not a claim a check can keep true               | Nothing keeps a past measurement true. What is kept true is the **shape**: `read-session.test.ts` asserts one command constructs exactly one projection (ADR-0042)                                                                                                                                                                                                                                                                                                                                                                              |
| 20  | `docs/architecture/current-architecture.md` §2 — "On this repository: N transition lines, N events"                                                                                                                                                                                                                                  | False when `C14` measured it: it said 595 and 790, and `C13`'s Profile re-acceptance had made it 596 and 792. **Nothing was watching the sentence** — the claims check covered README's counts and not this pair                                                                                                                         | **Update**                                                                                                                                                          | The claims check (§4, claim 9)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 21  | `docs/engineering/consolidation-program.md` §1.2 and `docs/decisions/README.md` — "thirty type-level fixtures"                                                                                                                                                                                                                       | False: thirty-seven. And the number appears **nowhere in ADR-0049**, which both cite — a figure restated from a record that never carried it                                                                                                                                                                                             | **Update**                                                                                                                                                          | The claims check (§4, claim 10)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 22  | `docs/architecture/invariant-matrix.md` — three source citations by line                                                                                                                                                                                                                                                             | One was false: `context.ts:250` for `withWriteSession`, which `C03` moved to `:302`. A line citation goes stale inside one session (ADR-0052 D-K.9)                                                                                                                                                                                      | **Update, and retire the form** — the three become name citations                                                                                                   | Removal. No check can keep a line number true, and naming a symbol needs none                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 23  | The **honest limit of the served surface**, stated in **six** places: `docs/product/continuity-core-spec.md` §7 entry 12, its §4.8 paragraph **and its §9 paragraph**, `docs/engineering/deferral-and-build-order-status.md` entry 12, `docs/product/review-guide.md`, and the served page's own footer in `apps/studio/src/App.tsx` | Not wrong when found, and **incomplete once**: ADR-0057 D-E's copy of it omitted the first-Run clause D-C had set three sections above it, while the spec's entry-12 row carried the clause correctly. The design brief that opened increment 37 then said the sentence was "not written down anywhere" — it was written down four times | **Wire to a trigger** — the trigger is any increment that changes what the served surface may do, and it fires on all four sites at once, never on one              | No check can read this sentence, and one that pinned its words would refuse the next increment that legitimately narrows it. What keeps it true is that the sites are named **here**, together, so a session lifting or narrowing the limit has a list rather than a memory (ADR-0060 D-L). **Corrected 2026-08-03 by increment 38**: this row said "four places" and listed five, and the spec's §9 paragraph — a sixth — was not on the list at all, so the list this row exists to be was already short by two when a session came to use it |

| 24 | The **served-act count**, stated at four sites: `docs/product/review-guide.md` §"What the page can do", `docs/architecture/current-architecture.md` §6, `docs/architecture/target-architecture.md`'s increment-25 paragraph, `docs/engineering/deferral-and-build-order-status.md` entry 12, and three comments in `apps/continuity/src/studio-server.ts` plus two in `packages/core/src/capability-boundaries.test.ts` | Stale in **four** of those places when the wide look of 2026-08-04 read them, at 1 or 6 against 7. The number has moved four times in eight increments — 1 → 5 → 6 → 7 — and nothing derived it anywhere | **Derive it** — one claims-check assertion, from `STUDIO_ROUTES`'s `POST` entries | The sites are named here **together**, because the check reads them at anchored phrases and a free-text scan cannot: `development-loop.md` and the spec's §6 narrative both say "one act" about **increment 25**, correctly, and a scan would have to call a true historical sentence false. A session that lands an eighth act corrects this list, and the check names the site it missed (ADR-0063 D-7) |
| 25 | The **served-route count**, stated at five sites: `docs/architecture/current-architecture.md` §1 and §6, `docs/product/continuity-core-spec.md` §4.8 and §9, `docs/architecture/target-architecture.md`'s increment-25 paragraph, and the route list's own comment in `apps/continuity/src/studio-server.ts` | Stale in **two** of those places at 3 against 9, and the authority was already pinned at nine by two assertions in `studio-server.test.ts` — which is what makes the drift instructive: the number was checked in the code and copied into prose nothing read | **Derive it** — one claims-check assertion, from `STUDIO_ROUTES`'s own length | Same anchoring rule and same reason as row 24. Both counts come from **one** list, so a route added without an act, or the reverse, is caught by whichever claim it falsifies (ADR-0063 D-7) |
| 26 | The **hand-written prose under `apps/studio/src`** — every sentence, label, heading, caption and control the page states in its own source rather than reading from the record or from a constant | Nothing had ever counted it, and the one number any record gave was **ADR-0063 D-10's "77"**, which states no method and which two later sessions could not reproduce under four readings. Four of those sentences were **written twice**, one was a promise increment 40 left behind when it removed the boolean beside it, and one control label was a core constant with **no reader anywhere in this repository** sitting beside a hand-written copy of its value | **Derive it, per file** — one assertion in lane 5, in `apps/studio/test-support/payload-reaches-a-rendering.test.ts`. **216 units before increment 41, 202 after** | The ratchet (ADR-0064 D-6). It is not the claims check's, because the fact is about **source** rather than about a document's sentence, and lane 5 owns Studio. **Its bounds are its own and are stated in the file**: it decides presence and count and **never the sort** — swapping one sentence for another passes, and a one-word caption is below its unit rule. What it buys is that a sentence entering a view stops being invisible until somebody reads for shape |

## 4. Where the claims check lands, and what it checks

**Decision: a test, not a nineteenth boundary guard.** `C02` landed it as
`tools/self-host/doc-claims.test.ts`, inside `pnpm test:tap`. (Guards were
eighteen when this was written and are nineteen now — `C01` added one, ADR-0040
D-D. The argument below was never about the number; it is about which instrument
can decide the fact.)

**Why a test and not a guard.** The boundary guards are a lexical scanner over
tracked sources: they answer "does this string appear where it must not?" and
they deliberately import nothing. Every claim worth checking here is a
**measurement** — replay the ledger, count the Cases, read `SEMCONV_VERSION`,
count the executor consts in the schema — which needs the real modules. Putting
it in the guard script would mean either re-implementing a ledger reader in a
scanner or weakening the claims to string matches. The self-host lane already
owns "facts this repository decides about itself", and this is one more of them.
It also keeps the guard count at eighteen, which matters: guards accrete and
never retire (see `deferral-and-build-order-status.md` §4).

**What it checks**, each as a named assertion so a failure says which document
lies:

1. `README.md`'s Signal, Case and Run counts equal the ledger's;
2. `README.md`'s self-hosting fact count equals the self-hosted Case's
   completion-condition count;
3. every semantic-convention version string in `docs/` equals `SEMCONV_VERSION`;
4. every executor tally stated in a package entry point or in `docs/` equals the
   number of executor kinds the Procedure schema declares;
5. every contract version in `current-architecture.md` §9 equals the constant or
   schema that defines it;
6. the guard count, wording-rule count and deferral-entry count stated in any
   document equal the real ones;
7. **every maintained document's self-hosting fact count** equals the same
   completion-condition count, not only `README.md`'s (`C13`, ADR-0052 D-H);
8. **every `test_name` the increment Case declares is an assertion the self-host
   lane publishes** — the number and the names, not just the number (`C13`);
9. **`current-architecture.md` §2's transition and event counts** equal the
   ledger's, read by replay (`C14`, ADR-0053 D-A). It said 595 and 790 while the
   ledger held 596 and 792;
10. **every stated type-level-fixture count** equals the number of
    `@ts-expect-error` directives the two capability-boundary files carry
    (`C14`). Two maintained records said thirty, citing an ADR that says no such
    thing, against thirty-seven;
11. **`development-loop.md` states no banned model-recommendation form outside
    the two sections that quote them** (added 2026-08-02 at the owner's
    request). The closing protocol banned a range and a class on 2026-07-28
    while the design-session bullet carried both, verbatim, for eleven days —
    an anchored form claim, not a number, and the one place this check reads a
    wording rather than a measurement. The mirror — a well-formed pair equal to
    the writing session's own model — is refused by the reason clause
    §"Choosing the model and effort" requires, not by any scan;
12. **every stated served-route count** equals the number of entries
    `STUDIO_ROUTES` declares (added 2026-08-04, rows 24–25, ADR-0063 D-7). Two
    of six sites said three against nine;
13. **every stated served-act count** equals the number of `POST` entries in
    that same list. Four of eight sites said one or six against seven. Both
    counts move together because one list decides both, and both are read at
    **anchored** sites for assertion 6's reason plus a second one this pair
    added: two maintained documents state "three exact routes" and "one act"
    about **increment 25**, correctly, and a scan would have to call a true
    historical sentence false.

**Two changes to the scan itself, both `C14`'s and both about the check rather
than a document.** `docs/decisions/README.md` — the active index — is scanned by
name: it was excluded with the immutable ADRs it indexes, and it is the one
maintained file among them, and it is where claim 10's false number lived. And
the number parser reads **compound number words**, because a parser that reads
`thirty` and not `thirty-seven` goes silent exactly when somebody corrects the
number upward.

**The rule this creates**, and it is the point of the whole exercise: **a document
that states a number about this repository either derives it or is listed above.**
A session adding a countable claim adds a row and an assertion, or does not make
the claim.

**Row 26 is a row here and not a claim above, and the difference is worth
stating** (added 2026-08-04, ADR-0064 D-6). Its number — the hand-written prose
units under `apps/studio/src` — is derived, per file, by an assertion in **lane
5** rather than by this check, because the fact is about **source** and not about
a document's sentence, and lane 5 is what owns Studio. The rule above is met
either way: the number is derived, and the register carries the row so that the
next session has a list rather than a memory. The count that motivated it —
ADR-0063 D-10's "77" — was a document's number with no derivation at all, which
is the exact failure this section was written for, arriving in a record rather
than in a maintained document.

**What it deliberately does not check**: prose accuracy, vocabulary drift, and
whether a diagram still depicts the system. Those are trigger work, not guard
work, and pretending otherwise would produce a check that passes while the
document is wrong.

### 4.1 What `C02` found while implementing it

Recorded here rather than left as a silence, because both are places where the
specification above could not be held to its letter.

**Assertion 6 is anchored, not scanned.** "Stated in **any** document" cannot be
decided lexically: four sentences in this repository state a **subset** count and
are correct — "two guards say so" (`README.md`), "Three boundary guards keep the
other halves" (`continuity-core-spec.md:441`), "Four deferral entries are…"
(`:877`), "twelve wording rules in one…" (`:1309`). Nothing distinguishes "three
of the guards do X" from "there are three guards". So the check reads the two
sentences that state the **populations** — `deferral-and-build-order-status.md`
§4's accumulation sentence, and the operating contract's `pnpm guards`
verification item — **by name**, and fails loudly if either is edited away.

**The scanned set is wider than `docs/`.** Assertions 3 and 4 say "in `docs/`",
and two of the ten false claims were in `packages/*/README.md` and
`packages/*/src/index.ts`. Those are scanned too. `docs/decisions/`,
`docs/review/`, `docs/evidence/`, `.continuity/` and **this file** are exempt,
each for a reason ADR-0041 D-B states.

## 5. The six-component frame, reconciled

`vision.md:116` and `target-architecture.md:62` name **six conceptual
components**; `continuity-core-spec.md` §3 names **eight nouns**; the code is
**seven** packages and apps. Three lists, no statement of how they relate — which
is what makes a reader suspect one of them is stale.

**Decision: reconcile by scoping, and retire nothing.** They are three different
kinds of statement and each is correct within its kind:

- the **eight nouns** are the public vocabulary — what a user and a coding agent
  say. They are the only one of the three that is a product contract;
- the **six components** are logical responsibilities — what the product must
  do. They are not packages and not nouns, and they never were;
- the **package layout** is where the code lives, and it is coarse on purpose.

`C02` adds one scoping sentence to each of the two documents that carry the
six-component list, saying exactly that, and one mapping table in
`current-architecture.md` §1 from each component to the packages that implement
it. When the package layout changes, the mapping row changes with it — that is
already `current-architecture.md`'s standing maintenance obligation, so this
costs no new rule.

**Why not retire the frame.** It carries information the noun list does not: what
the product is responsible for, independent of how the code is arranged. Retiring
it would leave both documents with a hole and would not make anything truer.
**Why not retire the nouns**: they are the public contract. **Why not renumber
the packages to six**: the package layout is deliberately coarse and answers to
"what contains working code needed by the current increment", not to a diagram.

## 6. Why this file is exempt from the check it specifies

The §3 table **quotes the claims it inventories**: "three typed executors",
"ten facts", "the Stage 0 **fixture** model". Those quotations are the record of
what was wrong, and they are what makes a disposition readable a year later. A
check that scanned this file would refuse the register for recording the defect
the register exists to record.

So `doc-claims.test.ts` exempts this one path by name, and the exemption has
teeth in the other direction: **a claim that is only true inside this file is not
kept true by anything.** Nothing here may be the sole statement of a live fact.
Every row's "Kept true by" column names a mechanism that lives elsewhere — the
check, a trigger, or removal — and where it says "Nothing", the surface is a
dated snapshot that is deliberately not maintained.

## 7. Two dispositions that moved when they were executed

Both are recorded in ADR-0041; they are repeated here because this table is
where a reader looks.

**Row 6, the diagrams: the header is in `README.md` only, not in each `.mmd`.**
The disposition asked for both. `render-manifest.json` pins each source's
SHA-256 to the SHA-256 of the SVG rendered from it, so editing a source without
re-rendering makes that manifest false — one true record traded for another. Re-
rendering needs the pinned external Mermaid CLI, which a hermetic session does
not fetch. The directory's `README.md` carries the full dated header, including
what has changed since `1000d7f`.

**Row 8, `vision.md`'s increment count: removed rather than corrected.** The
disposition already said so, and this is the note that it happened: the sentence
now points at `docs/decisions/README.md` and states no number, so there is
nothing left to keep true.
