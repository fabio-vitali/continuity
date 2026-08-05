# ADR-0066: A Count in Source Reads the Value or Leaves

- Status: **Proposed** (2026-08-05, awaiting the increment-43 closing report)
- Date: 2026-08-05
- Scope: runtime increment 43 — ADR-0065's law, applied to the population its
  founding evidence names. Increment 42 found one false count in shipped output
  and removed it by instinct; this increment asks the question that leaves open —
  **which numbers about this repository are stated in source and read by
  nothing?** — surveys the answer twice, rules every unread site under one
  question, measures two refusals instead of asserting them, and closes the one
  composition ADR-0065 D-5 cut. **Twenty-six sites ruled, one anchored row
  removed and none added, zero contract moves, no new instrument of any kind.**
- Stands on **ADR-0065 D-1** (the founding evidence: `args.ts`'s false act
  count), **ADR-0065 D-5** (the cut composition this record closes), **ADR-0065
  D-7.1** (the copy proof's verbatim bound, kept), **ADR-0065 D-8** (the
  three-way sort every disposition below inherits, restated for counts) and
  **ADR-0063 D-7** (the anchored-claim mechanism this record rules on). None is
  re-opened.

## Context

ADR-0063 D-7 built the instrument for stale counts in **documents**: two
assertions derive the served-act and served-route counts from `STUDIO_ROUTES`
and compare them against anchored sites. `args.ts` was not among the sites,
because `args.ts` is not a document — and increment 42's headline was exactly
that file printing _"one act"_ about a surface that had seven.

The obvious next move was to widen the instrument until it reaches source. This
record's finding is that **the obvious move is wrong twice over** — measured in
D-6 — and that what source needs is not a wider check but a shorter rule: source
can do the one thing a document cannot, which is read the value.

## D-1. The question

> **Which numbers about this repository are stated in source — in a message, a
> comment, a test name — and read by nothing?**

"About this repository" is load-bearing, and the sort that decides it is
ADR-0065 D-8's, restated for counts (D-3 below). A number in source is usually
beside the thing it counts and is doing no work for the reader; the survey
exists to find the minority that state a repository-wide population, because
those are the ones that go stale the way `args.ts` did — silently, while every
instrument stays green.

## D-2. The law, one step further

> **A document anchors a count because a document cannot read a value. Source
> can. So a count in source either reads its authority or leaves — and an
> anchored row over a source file is a document mechanism pointed at code, which
> buys a second hand-maintained statement of where the claim lives.**

That is not a preference for one mechanism over another; it is the asymmetry
between the two media. `current-architecture.md` cannot interpolate
`STUDIO_ROUTES.length`, so the best available relation between its sentence and
the value is a hand-maintained anchor. A printed string in `studio-server.ts`
**can** interpolate it, at which point an anchor over that string is strictly
worse than the derivation: it is a second statement of where the claim lives,
maintained by hand, that still fails when the sentence's words drift from the
pattern (D-5's site 3 is the measured case).

## D-3. The survey, performed twice on purpose

**A handoff is a copy like any other**, so this session re-derived the survey at
`bb4d57a` before touching a site, with its own method stated beside it:

1. `git ls-files '*.ts' '*.tsx' '*.mjs' '*.js'` minus `docs/` — **211 files**;
2. prose regions per file, extracted with the TypeScript scanner: block
   comments, line comments, string and template literals of twelve characters or
   more, and JSX text runs, each joined with the source line after it;
3. a count shape: digits, a word from the claims check's own `NUMBER_WORDS`, or
   a hyphenated compound, followed within at most two modifier tokens by a
   plural noun — or by a singular non-function-word when the number is _one_ —
   with a function-word stoplist over the noun position;
4. that reads **6,462** count phrases, **2,035** with a number of two or more;
5. sorted by hand into ADR-0065 D-8's three kinds, restated for counts: **a
   count of a population this repository derives from a single authority, in the
   present tense** (the population); a count of something in the sentence's own
   scope (true historical or local statements — a check that read them would
   call a true sentence false); a number that is a value, not a claim.

The design session's reading by its own stated shape was 2,597 phrases, 620 with
a number of two or more. **Neither pair of numbers decides anything** — the
shapes differ in how they join regions and what they admit as a noun, and both
are recorded with their methods so neither travels without one (ADR-0065 D-8's
precedent). What must converge, and did, is the **sort's output**: the same
eleven populations.

### The population, at `bb4d57a`

`✓` is read by an instrument, `▣` is pinned by an assertion or an enumeration in
the same block, `▢` sits beside such a pin in the same file, `✗` is read by
nothing. Sites marked **＋** were added by this session's re-derivation; the
design session's table had forty sites, and its own blind-spot paragraph said a
session that finds more has produced a result.

| Population (authority)                                             | Real        | Sites                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **served acts** (`POST` entries of `STUDIO_ROUTES`)                | 7           | ✓ `studio-server.ts:34`, `:170`, `:1146`; ✓ `capability-boundaries.test.ts:93`, `:351`; ✗ `studio-server.ts:406` **false**; ＋✗ `capabilities.ts:121` **false**; ＋✗ `studio-server.test.ts:710` **false**; ＋✗ `run-consumer-test.mjs:4582` **false**; ＋✗ `ui.tsx:18` **false**; ＋✗ `application/studio.ts:1429` true |
| **served routes** (`STUDIO_ROUTES`)                                | 9           | ✓ `studio-server.ts:69`; ▣ `studio-server.test.ts:437`; ✗ `studio-server.ts:1086`, ✗ `:1145` — _"nine addresses"_, twice, in two 404 bodies                                                                                                                                                                              |
| **executor kinds** (the Procedure schema)                          | 5           | ✓ `packages/runtime/src/index.ts:2`; ▣ `procedure-compiler.test.ts:439`; ✗ `runs.ts:758`, `:817`; ✗ `capabilities.ts:138`; ✗ `procedure-plan.ts:97`; ✗ `resume-plan.ts:29`                                                                                                                                               |
| **verification lanes** (`LANES`)                                   | 8           | ▣ `lane-assignment.test.ts:91` (pinned at `:93`); ▢ `:21`; ✗ `lanes.mjs:4`; ✗ `usability.test.mjs:5`; ✗ `chain-fence.test.ts:60`                                                                                                                                                                                         |
| **guards** (`GUARDS`)                                              | 19          | ▣ `guard-fixtures.test.ts:361`; ▢ `:86`, `:150`, `:368`                                                                                                                                                                                                                                                                  |
| **views** (files under `apps/studio/src/views/`)                   | 4           | ▣ `e2e/studio-page.spec.ts:88`, `:103`; ▣ `studio-page.test.tsx:1100`; ✗ `App.tsx:21`                                                                                                                                                                                                                                    |
| **control labels** (`studio-surface-text.ts`'s exports)            | 4           | ✗ `runtime/index.ts:34`; ✗ `studio-surface-text.ts:35`; ＋✗ `studio-wording.ts:442`                                                                                                                                                                                                                                      |
| **contract versions** (`current-architecture.md` §9 + the schemas) | 10          | ▣ `canonical-schemas.test.ts:767`; ▢ `:762`; ✗ `:697` **false**; ✗ `:703` **false**                                                                                                                                                                                                                                      |
| **product-owned definitions** (`OfficialDefinitionSource`)         | 3/4/6       | ▣ `runtime.test.ts:170`                                                                                                                                                                                                                                                                                                  |
| **bespoke scenario drivers** (`BESPOKE_SCENARIO_DRIVERS`)          | 41          | ✗ `guards.mjs:535`; ＋✗ `guards.mjs:497`                                                                                                                                                                                                                                                                                 |
| **ledger shape** (a replay)                                        | 1007 / 1477 | ✗ `studio-snapshot.test.ts:46` **false**; ✗ `studio-page.test.tsx:669` **false tense**                                                                                                                                                                                                                                   |

**Forty-seven sites. Seven read, nine pinned, five beside a pin, twenty-six
read by nothing — and nine of the twenty-six false at `bb4d57a`.**

### What the re-derivation found, and why the first pass missed it

The seven added sites split three and four. Three are **true today** and belong
for the same reason the other fourteen true copies do: _"the forty-one that
remain from becoming forty-two"_ (`guards.mjs:497`, in the same file as the
site the design session did find), _"the other six acts"_
(`application/studio.ts:1429`), _"The four labels themselves live in…"_
(`studio-wording.ts:442`).

**Four are false right now, and all four are the same number**: _"one act"_,
written between increments 25 and 31 when the served surface had one, and never
moved when increments 32–34 took it to seven —

1. `packages/core/src/capabilities.ts:121` — _"Accepting a Case — the one act
   the served surface may send (ADR-0033 D-J)."_ Present tense, and false since
   increment 32;
2. `apps/continuity/src/studio-server.test.ts:710` —
   `describe('the one act: what it records')`, a suite title over the Decision
   act on a surface that records seven;
3. `tools/consumer-test/run-consumer-test.mjs:4582` — a ladder assertion titled
   _"the banner names the one act it can record"_ whose own body asserts the
   banner contains `SERVED_SURFACE_CAN` — a sentence that names seven acts. The
   assertion reads the constant; the title contradicts it;
4. `apps/studio/src/components/ui.tsx:18` — _"the one control this page has …
   is `DecisionForm`, which exists once, records one act"_ — the page has had
   five form components since increment 34.

So the false population is not five; it is **nine, dominated by one number's
history**. The design session's shape caught the phrase — _one act_ beside a
singular noun is exactly its rule — and its sort filed the family under the
commonest reading, because per-act statements ("one act observed twice", "one
transition the one act records") are everywhere in this codebase and almost all
of them are kind 2. **The blind spot was the sort, not the shape**, which is
one more reason no report may call this survey complete: this session's sort
has the same failure mode, and nothing mechanical can decide the kind (the 250
mismatches in D-6 are the measurement of what pretending otherwise costs).

## D-4. The ruling, and it is one question

> **Delete the number and read the sentence again. If it still says what it was
> for, the number was a copy and it leaves. If it now says nothing, the number
> was the subject — and then it reads its authority where the site is code, and
> gets an anchored row only where the site is a comment.**

Four outcomes, in cost order, and every site takes the cheapest that holds:

1. **Subtract.** The number leaves. No instrument, nothing to go stale, and it
   is what increment 42 did by instinct to `args.ts`;
2. **Derive at the site.** The sentence interpolates the authority. Available in
   code and never in a comment, which is the whole of D-2's asymmetry. Preferred
   exactly where the number is genuinely for the reader — in practice, printed
   output;
3. **Re-tense.** The sentence records something that was true then; put it in
   its own tense and it stops being a claim about now. Not a softer subtraction:
   it is the correct answer when deleting the number would delete the
   observation;
4. **Anchor.** A row in a `SERVED_ACT_CLAIMS`-shaped list. **Last, and this
   increment adds none and removes one** (D-8) — said here so a reader does not
   assume nobody thought of it.

**Why anchoring is last, measured rather than felt.** ADR-0063 D-7 anchors by a
distinctive phrase, so the list does not fail to reach a _file_ — it fails to
reach a _word_. At `bb4d57a`, `studio-server.ts` held **four statements of the
act count**: three anchored and correct the whole time, and one unanchored and
false, because it said _endpoints_ where every pattern says _acts_. The same
file stated the route count three times and one row covered one of them, because
the other two say _addresses_. **Adding rows fixes the sites somebody thought
of; it does not touch the class** — and each row is itself a second
hand-maintained statement of where a claim lives, the currency register's own
shape one level down.

## D-5. The twenty-six dispositions

The nineteen sites the handoff enumerated were ruled by the design session;
this session re-derived each **as a comparison** and confirmed every
disposition, including the one the handoff flagged as non-obvious (site 7,
below). The seven added sites were ruled here, under the same question. **No
behaviour changes at any site except 2 and 3**, which are two 404 bodies.

| #    | Site                                      | Was                                                             | Disposition                                                                                                                                                                                                                    |
| ---- | ----------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | `studio-server.ts:406`                    | _"One implementation, six endpoints"_                           | **subtract** — the subject is _one implementation_; the false count leaves rather than being corrected                                                                                                                         |
| 2    | `studio-server.ts:1086`                   | 404 body, _"nine addresses"_                                    | **derive** — shipped output; reads `STUDIO_ROUTES.length`                                                                                                                                                                      |
| 3    | `studio-server.ts:1145`–`:1146`           | the other 404 body: _"nine addresses … seven acts"_             | **derive both** — one printed sentence states both counts, and deriving one while hand-writing the other would be this increment committing its own defect. The anchored row over the act half leaves in the same commit (D-8) |
| 4    | `application/runs.ts:758`                 | _"Five executor kinds have narrowed `compiled` away"_           | **subtract** — the subject is that the union is exhausted                                                                                                                                                                      |
| 5    | `application/runs.ts:817`                 | _"the five executor arms"_ (section rule)                       | **subtract**                                                                                                                                                                                                                   |
| 6    | `capabilities.ts:138`                     | _"the five executor arms"_                                      | **subtract**                                                                                                                                                                                                                   |
| 7    | `application/procedure-plan.ts:97`        | _"five executor kinds rather than four and a predicate"_        | **subtract, and the contrast survives**: the sentence's point is kinds-versus-a-predicate, not five-versus-four, so the clause becomes _"switches on executor kinds and never on a predicate over the spelling"_               |
| 8    | `application/resume-plan.ts:29`           | _"It sorts all five executors without a special case"_          | **subtract** — the subject is _all … without a special case_, and a five-row table follows                                                                                                                                     |
| 9    | `tools/lanes/lanes.mjs:4`                 | _"§4.6 names eight lanes"_                                      | **subtract** — the subject is the authority                                                                                                                                                                                    |
| 10   | `consumer-suite/usability.test.mjs:5`     | _"it owns eight verification lanes"_                            | **subtract** — the subject is _exactly one of them_                                                                                                                                                                            |
| 11   | `real-consumer/chain-fence.test.ts:60`    | _"the chain is eight lanes rather than a flat list"_            | **subtract** — the subject is _rather than a flat list_                                                                                                                                                                        |
| 12   | `apps/studio/src/App.tsx:21`              | _"one document, four views"_                                    | **subtract** — comment only; the ratchet pin must not move                                                                                                                                                                     |
| 13   | `contracts/src/runtime/index.ts:34`       | _"The four control labels the page must import as values"_      | **subtract**                                                                                                                                                                                                                   |
| 14   | `contracts/src/studio-surface-text.ts:35` | _"The four control labels moved here"_                          | **subtract** — comment only; the pin at 10 must not move                                                                                                                                                                       |
| 15   | `canonical-schemas.test.ts:697`           | _"The four contract versions, asserted together"_               | **subtract** — false; the count leaves                                                                                                                                                                                         |
| 16   | the same comment, `:703`                  | _"the single place the current four are stated"_                | **subtract** — false; the count leaves                                                                                                                                                                                         |
| 17   | `tools/guards/guards.mjs:535`             | _"The forty-one bespoke scenario drivers"_                      | **subtract** — the list is the only honest statement of its own size, the guard derives it, and the list may only shrink                                                                                                       |
| 18   | `studio-snapshot.test.ts:46`              | _"Rendering, 595 transitions / 790 events"_                     | **subtract** — false; the row identifies a behaviour, not a ledger size                                                                                                                                                        |
| 19   | `studio-page.test.tsx:669`                | _"whose ledger holds 790 and 595"_                              | **re-tense** — the observation is worth keeping and its verb is not                                                                                                                                                            |
| 20＋ | `tools/guards/guards.mjs:497`             | _"stops the forty-one that remain from becoming forty-two"_     | **subtract** — the subject is that the list only shrinks                                                                                                                                                                       |
| 21＋ | `application/studio.ts:1429`              | _"exactly as it does for the other six acts"_                   | **subtract** — the subject is the echo, not the count                                                                                                                                                                          |
| 22＋ | `runtime/studio-wording.ts:442`           | _"The four labels themselves live in `studio-surface-text.ts`"_ | **subtract** — comment; the rules' own text does not move                                                                                                                                                                      |
| 23＋ | `capabilities.ts:121`                     | _"the one act the served surface may send"_                     | **re-tense** — false; subtraction leaves _"the act"_, which still claims uniqueness, so the number was the subject and the sentence becomes what was true: the first act the surface gained                                    |
| 24＋ | `run-consumer-test.mjs:4582`              | _"the banner names the one act it can record"_                  | **subtract** — false; the assertion reads the constant and its title stops counting it                                                                                                                                         |
| 25＋ | `studio-server.test.ts:710`               | `describe('the one act: what it records')`                      | **subtract** — false; the suite is named by which act it covers, not by a count                                                                                                                                                |
| 26＋ | `components/ui.tsx:18`                    | _"the one control this page has … records one act"_             | **subtract** — false twice; the sentence's subject — a control is never a primitive — survives without either count                                                                                                            |

**Sites 1, 15, 16, 18 and the four added false ones remove a false statement
rather than correct it, and that is deliberate.** ADR-0065's correction slot
ruled the shape: a corrected number needs a fail-first proof; a removed one
needs none, because nothing beside it can go stale. A reader who sees "nine
false statements found and none of them corrected" has just read the reason.

**Two things this list is not.** It is not a sweep — ADR-0065 D-6's bound
stands verbatim: every site above duplicates a value this repository derives or
restates a population with an authority, no original moves, and the renderer
paragraphs stay where increment 42 counted them. And it is not a correction
pass: seventeen of the twenty-six are **true today**, in the list because a
true copy is a copy — each of the nine false ones was true when it was written.

## D-6. The two refusals, each with its measurement

Neither is a scope cut for time. Each is a decision with a number behind it,
recorded so a session re-opening it starts from evidence. Both experiments were
re-run by this session at `bb4d57a`.

### D-6.1 The claims check's free-text half is not pointed at source

The four free-text decision functions (`statedExecutorTallies`,
`statedTypeFixtureCounts`, `statedSelfHostingFactCounts`,
`statedSemconvVersions`) already scan **five source files** —
`maintainedDocuments()` includes each package's `src/index.ts`, which no record
had ever said — so widening to the rest looks like a glob. Applied verbatim
(the functions cut from the check's own bytes and evaluated, not
re-implemented) to all 211 source files:

- **twenty findings, zero true**;
- **ten are subset claims** — _"two executors"_ said of a pair, in six files,
  every one a correct sentence about its own scope;
- **ten are the check's own negative fixtures** — the assertions that prove
  each decision function can fail. **A check that scanned `tools/` would refuse
  the fixtures that prove it works.** That is `doc-currency-inventory.md`'s
  exemption one level down, stated in a record for the first time: the register
  is exempt because it quotes the claims it inventories, and a check is exempt
  because it quotes the claims it refuses;
- a naive truth-scan over the eleven populations — every count phrase whose
  noun names one, compared against the real value — reports **250 mismatches
  against 33 agreements** by this session's shape (the design session's own
  shape read 426; both are recorded with their methods, and both say the same
  thing: essentially every mismatch is a kind-2 sentence a check would wrongly
  refuse).

**So no glob widens and no assertion is added.** What replaces the instrument
is D-4's ruling, and neither of its outcomes needs a check at all.

### D-6.2 The copy proof's bound stands, and nothing closes it

ADR-0065 D-7.1 records the bound: the proof names a **verbatim** restatement
and nothing else. The candidate for closing it is a normalised token-overlap
reading — the fifteen exported constants of four words or more, lowercase word
tokens, stopwords dropped, any four-line window of a scanned source holding
half a constant's tokens. Measured at `bb4d57a`:

- over the copy proof's own `SURFACE_ROOTS`, **twenty-nine (file, constant)
  pairs are reported** — against **zero** verbatim restatements, which is what
  the proof itself sees at this head, and must, because it is a green
  assertion. (The design session's handoff carried "thirteen … against the two
  the copy proof itself sees"; neither number reproduces at `bb4d57a` by the
  stated method, which is this increment's own subject arriving in its own
  handoff — both readings are recorded with their methods, and the working one
  is this session's);
- **the two loudest findings are correctly wired sites** scoring 1.00 — a
  window that interpolates a constant contains that constant's tokens;
- most of the rest are doc comments describing the same subject, which the copy
  proof strips **on a stated reason** (ADR-0063 D-15), plus composition sites
  and sentences that are simply about the same thing. **A person must open
  every one to tell which is which, every build**;
- widened to `packages/contracts/src` it reports **fifty-eight**, the new
  twenty-nine dominated by the contract modules restating their own exports and
  by machine-generated schema descriptions. A check whose loudest finding is
  generated output is a check that gets muted;
- and it would have caught **none** of increments 40, 41, 42 or 43's founding
  defects, because all were **counts**, and a count is not a paraphrase of a
  constant that does not exist.

**The honest default is ADR-0065's, kept: nothing closes the gap, and the
bound is stated.** What this record adds is that the gap the proof cannot close
is not the gap that hurt — the defects were counts, and a count is decidable,
which is what D-4 rules on.

## D-7. The composition ADR-0065 D-5 cut, closed with no new words

`SERVED_SURFACE_CAN` enumerated the seven acts as prose and nothing related it
to `STUDIO_ACT_KINDS`; the lane-5 correspondence said so in its own comment.
**It is now composed from its own four fragments** — four rather than seven,
because the four Decision acceptances share one verb, and seven clauses would
say it four times, which would be this increment writing more sentences rather
than fewer.

- **The fragments are the sentence's own bytes.** They were cut out of the
  constant rather than retyped — the sentence carries a typographic apostrophe
  and two em dashes, and a straight quote typed by hand would break the
  identity while looking right — and the join
  `1 + ', ' + 2 + ', ' + 3 + ', and ' + 4` was verified **byte-identical** to
  the constant at `bb4d57a`, by comparison, before and after the change. That
  identity is this checkpoint's proof, and it is momentary by construction:
  once the composition is the authority there is no second statement left to
  compare against;
- **the fragments and the composition live in `studio-capability.ts`**, which
  still imports nothing — two tools load it directly as a source file under
  plain Node, so a relative import fails lane 4, the one lane no bundler
  covers. The fragments are declared **above** the composition, because a
  module-scope `const` evaluated before its declaration is the trap increment
  42 hit (ADR-0065 deviation 4);
- **the seven-to-four map lives in the lane-5 test beside `ROUTE_PER_ACT`**, in
  the same idiom — `Readonly<Record<StudioActKind, …>>` naming which fragment
  states each act, so the compiler demands an answer for an eighth act before
  any assertion runs — plus an assertion that **no fragment is orphaned**, so a
  clause cannot quietly stop describing anything. The map cannot live beside
  the fragments: `StudioActKind` is in a module `studio-capability.ts` may not
  import;
- **the correspondence comment's "what it does not decide" paragraph is
  replaced** with what it now does. Leaving it would be a false statement of
  the same kind this increment removes.

**What the composition buys and what it does not.** It buys that an act cannot
enter `STUDIO_ACT_KINDS` without somebody deciding which words state it. It
does **not** buy that the words are right: a lazy session can map an eighth act
onto the run-start fragment and go green. That is true of every total-map pin,
and the value is ADR-0065 D-6's — it makes the moment a person must decide.

**The ratchet, predicted before it was run.** `studio-capability.ts` is pinned
at **9**; the composed sentence's own literal leaves the count and four
fragment literals enter, the composition expression contributes no unit because
its only literals are separators, so the prediction is **12**, with
`studio-surface-text.ts` unmoved at 10. The measurement is in the acts section
below, whichever way it went.

## D-8. The anchored lists: one row leaves, none is added

`SERVED_ACT_CLAIMS` had nine rows and ends at **eight**; `SERVED_ROUTE_CLAIMS`
stays at **six**. The row that leaves is _"the banner the server prints"_ — the
one anchored row whose site is a **printed string** rather than a doc comment.
Site 3 derives that string from `STUDIO_ROUTES`, so there is no longer a
literal to go stale, and a pattern over an interpolation would report a missing
anchor as a failure. **Removing the row is not weakening a proof; the site
moved to a strictly stronger mechanism.** The five anchored source rows that
stay are doc comments, which cannot interpolate; re-opening ADR-0063 D-7 for
them is not this increment's work. The currency register's row 24, which names
the anchored sites together, follows the removal in the same commit — an anchor
list that quietly shrinks is the same defect one level up.

## D-9. What does not move

- **contract moves: zero.** `contracts:check` reads JSON Schema versions and
  `current-architecture.md` §9; no schema moves, no row moves, and a TypeScript
  module export is neither;
- **the Studio payload does not change by one field**;
- **no new public noun, CLI verb, event kind, Decision kind, reason code, exit
  code, application command, application query, route, or served act** — the
  served surface keeps the seven acts and nine routes it has at `bb4d57a`, and
  the two 404 bodies now say so by reading the route table;
- **guards stay nineteen, wording rules stay nineteen, deferral entries stay
  twenty-one**; rule 13's own text — _"the three controls that record no
  Decision"_ — is the rule stating its own content, and it does not move;
- **no assertion deleted, no proof weakened**; assertion counts non-decreasing;
- **no new instrument of any kind**: no twentieth guard, no twentieth wording
  rule, no new deferral entry, no new anchored row, no new claims-check
  decision function. Two of this increment's three findings are reasons to
  build nothing, and that is the result rather than a shortfall.

## D-10. Invariants

**No invariant is exercised, in any form, and this record says so rather than
dressing one up.** Nothing observes anything new; no Decision moves; no act,
route or control is added; the payload does not change. What moves is which
sentence states a number, which is apparatus and is filed as such.

- **invariant 4 is unmoved**: nothing new is granted, offered or spent from a
  browser, and the increment adds no control anywhere;
- **invariant 2 is unmoved**: nothing observes anything new, and nothing
  records from a reading;
- **invariants 1 and 3** through the paperwork, exactly as every arc increment;
- **invariant 8 is not exercised** — no Profile moves;
- **invariants 5 and 6** are untouched: no Run mechanism and no Check moves;
- **invariant 7 is not exercised and has never been demonstrated; no report may
  present it as exercised.** The pull-request count is re-read at close,
  because this increment's own delegated Run moves it while the phase section
  sits written.
