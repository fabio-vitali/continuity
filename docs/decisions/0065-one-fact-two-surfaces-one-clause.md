# ADR-0065: One Fact, Two Surfaces, One Clause

- Status: **Proposed** (2026-08-04, awaiting the increment-42 closing report)
- Date: 2026-08-04
- Scope: runtime increment 42 — ADR-0064's law, one step further. ADR-0063
  applied it to the **payload** and ADR-0064 to the **sentence inside one
  surface**. This increment applies it across the **boundary between two
  surfaces**, which is the boundary its own founding case is about: the module
  ADR-0064 stood on exists because one sentence was written twice, once for the
  page and once for the CLI, and **the same failure was still live in the same
  two files for seven neighbouring facts** — one of which had been **false in
  shipped product output since increment 25**. Seven facts, six new clauses,
  **twenty-one hand-written statements closed across four files**, **one payload
  field removed and none added**. No new act, command, route, verb, noun, event
  kind or reason code. **Zero contract moves.**
- Stands on **ADR-0041 D-G** (the founding case and the founding failure: one
  capability sentence, two surfaces, drifted by one word, each variant pinned by
  its own test), **ADR-0064 D-1** (the law this carries one step further),
  **ADR-0064 D-2** (the three-way sort, inherited unchanged), **ADR-0064 D-4**
  (the module argument and why the subpath is what keeps the forbidden-claim
  vocabulary out of the bundle) and **ADR-0064 D-9** (the cut that routes this
  increment here). **ADR-0063 D-7** decides the served counts from
  `STUDIO_ROUTES`, and D-5 below is bounded by how it reads them. None is
  re-opened.

## Context

`studio-capability.ts` has carried this increment's rule in its own comment
since consolidation session `C02` wrote it:

> It is a clause, not a sentence: each surface writes its own opening and its
> own closing, because one is read in a browser and the other in a terminal.

For three increments that was a **description of two constants** rather than a
**rule about a boundary**, and nothing generalised it. Increment 41 closed
fourteen sites where one claim was written twice inside the page, and never
looked one directory over — where the failure the module was built for was still
running.

**This is the third increment in a row whose finding is that the answer already
existed in the repository and had no name.**

## D-1. The law, one step further

ADR-0063 and ADR-0064 both applied:

> **A fact reaches exactly one statement, and a copy reaches none.**

Across a boundary between two surfaces, that becomes:

> **Where two surfaces state one fact, neither of them writes the sentence. Each
> writes its own opening and its own closing around one clause.**

**A clause supplies no subject and no closing punctuation of its own.** The
surface supplies both, because one is read in a browser and the other in a
terminal, and a shared _sentence_ would make both read like neither. That is not
a compromise between the surfaces: it is the shape that made
`SERVED_SURFACE_CAN` and `SERVED_SURFACE_CANNOT` work on both for three
increments.

### The evidence, and it is the honest headline

**A claim the product printed was false.** The refusal `args.ts` throws when
`--serve` and `--format json` are combined said that `--serve` _"serves the page
and **one act** until you stop it"_. The served surface had one act when that
sentence was written (ADR-0033 D-F, increment 25); increments 32, 33 and 34 took
it to **seven**, each on its own fired trigger, and the message did not move. It
was user-facing output, not a comment.

**Nothing could have caught it, and each reason was checked rather than
assumed.** `doc-claims.test.ts` builds its scan list from `.md` files, so the two
served-count assertions ADR-0063 D-7 added compare `STUDIO_ROUTES` against
**documents** and never against source. The payload proof reads payload fields.
The copy proof read the two contract modules' export lists against **one**
directory, and this was in the other. The ratchet counts prose under
`apps/studio/src`, and this is not there. And **no test named the string at
all**: `grep` across `apps/` and `packages/` outside `dist/` returned exactly its
own declaration.

**It is `RUN_START_CONTROL_LABEL`'s shape one surface over, and one degree
worse.** That constant had zero readers beside a hand-written copy of its value
(ADR-0064 D-5.1). This was a hand-written claim with zero readers and **no
constant**, and three widenings added members nobody related to it.

**The second instance of the same false count** was found by this session in
`tools/consumer-test/run-consumer-test.mjs`, in scenario r's own header comment:
_"serves the page and **one** act"_. Same fact, same staleness, same absence of
any reader — in a tool rather than in product output.

## D-2. The rule that chooses the words

> **The more qualified wording wins, reduced to a clause; each surface keeps its
> own opening and its own closing.**

Two properties make that a rule rather than a preference:

- **it never invents.** Every fact below already had two or three wordings
  written by somebody who was looking at that surface. Choosing is **comparing**,
  and the qualification one variant carried and another dropped is visible —
  _"at all"_, _"only"_, _"Nothing detaches, no timer is installed, and nothing
  survives it"_;
- **it keeps a browser reading like a browser and a terminal like a terminal**,
  which is `studio-capability.ts`'s own stated design and the reason its two
  original constants are clauses rather than sentences.

**Where two variants each carried a qualification the other dropped, the clause
keeps both, and every word still comes from an existing variant.** That case is
real rather than hypothetical — the page named the port the operating system
chose without the exclusivity, the banner named the exclusivity without the
port — and stating the refinement is the difference between applying a rule and
quietly widening it. **Where two variants name one thing two ways** — `127.0.0.1`
and _"the loopback interface"_ — that is one fact at two precisions, so it is
stated together, once, rather than treated as two qualifications.

**A surface that never stated a fact does not gain it.** The clause reaches the
sites that already spoke; it does not make every surface say everything. That
bound is what keeps D-1 from becoming a sweep with a rule attached.

### The proof that is not available here, and what replaces it

**The page does not read identically, and no report may claim it does.**
Increment 41's byte-identity proof was the strongest thing that increment could
say, and it was available precisely because that increment chose no words. This
one chooses seven.

**What replaces it:** the closing report shows, per fact, the before text of
every site and the after text, so a person can see exactly which surface's
wording won and what the other lost. **That is a weaker proof honestly labelled,
not a stronger one asserted.**

## D-3. The seven facts, their sites, and what each surface kept

`✓` reads a constant; `✗` was hand-written.

| #   | Fact                                                  | Sites before                                                        | Authority before        |
| --- | ----------------------------------------------------- | ------------------------------------------------------------------- | ----------------------- |
| 1   | What the served surface can record                    | page authority ¶ ✓, banner ✓, `--help` ✗, page footer ¶ ✗           | `SERVED_SURFACE_CAN`    |
| 2   | What it cannot do                                     | page authority ¶ ✓, banner ✓, `--help` ✗, page footer ¶ ✗           | `SERVED_SURFACE_CANNOT` |
| 3   | An act it cannot perform is printed, not offered      | page authority ¶ tail ✗, banner tail ✗, `--help` tail ✗             | **none**                |
| 4   | Served mode writes no file at all                     | page footer ¶1 ✗, banner ✗, `--help` ✗, `args.ts` `--out` refusal ✗ | **none**                |
| 5   | It listens on loopback, on a port the OS chose        | page footer ¶1 ✗, banner ✗, `--help` ✗                              | **none**                |
| 6   | It is a foreground process that ends with the command | page footer ¶1 ✗, banner ✗, `--help` ✗                              | **none**                |
| 7a  | The one-time key and the in-memory session            | banner ✗, `--help` ✗                                                | **none**                |
| 7b  | What the origin check is, and what it is not          | page footer ¶2 ✗, `--help` ✗                                        | **none**                |

**Facts 1 and 2 needed no new constant.** The constants existed and two sites
ignored them. **Neither site is deleted outright**, because each says something
the constants do not: the page footer names the **binding** refusal and the
reason it is not about reaching outside anything, and `--help` names `--actor`
and the publish grant. Those clauses stay; the restatements go. **Subtract the
copy, keep the increment.**

**Facts 4, 5 and 6 travel together in every site, and they are three clauses
rather than one.** The sites decided it, not taste: fact 4 has a **fourth** site,
`args.ts`'s `--serve`/`--out` refusal, which states it **alone** and for a
different reason — there is nothing for `--out` to name. A fused clause could not
have been used there. **The unit of a fact is what a site can state on its own.**

**Fact 7 is two clauses for the same reason**: the banner states the key half and
not the origin half, the page states the origin half and not the key half.

**Fact 3 is wording rule 14's own content, and the rule's text does not move.**
ADR-0064 D-4 ruled for the labels a rule quotes: the rule is the authority and
the constant is derived from it. That ruling holds here, and the reason is
structural rather than a matter of taste — **the module the rules live in cannot
enter the browser bundle at all**, because it declares `FORBIDDEN_CLAIMS` and
`studio-wording.ts` gives the reason in its own words, _a page that shipped the
list would match it_. **A renderer can therefore never read a rule.** The
constant is always a separate statement derived from the rule, and what relates
them is a citation in the constant's own doc comment — **a pointer for a person,
not an instrument**, and this record says so rather than implying more.

### The help text is the awkward site, and it was not skipped

The `studio --serve` block in `cli.ts` is a hand-column-aligned literal inside a
much larger help string, so interpolating clauses reflows it and the printed help
changes shape. It was wired anyway. It was **correct and complete by luck rather
than by structure** — three widenings went past it and somebody happened to look
each time — and `args.ts` is what happens when nobody does. The shape was already
available: the banner beside it already interpolates two constants through a
`wrapped()` helper.

## D-4. Where the clauses live

**`packages/contracts/src/studio-capability.ts`**, and not
`studio-surface-text.ts`, for the reason ADR-0064 D-4 gives for the split: that
module's subject is **the page's own sentences**, and the CLI renders none of
them. All seven facts here are stated by **both** surfaces, which is
`studio-capability.ts`'s stated subject exactly. Adding them is not a widening of
it — it _is_ it.

**The module still imports nothing, and that is now recorded as a constraint
rather than as an accident.** Two tools load this file directly, as a source
file, under plain Node, and Node's type stripping does not rewrite a `.js`
specifier onto a `.ts` file. A relative import added here fails **lane 4**, which
is the one lane no bundler covers (ADR-0064 deviation 4).

## D-5. The acts, stated once — and the assertion half is what was built

`STUDIO_ROUTES` declares nine routes; its seven `POST` entries are the seven
acts, and ADR-0063 D-7 made that the authority for both counts everywhere in the
documentation. `SERVED_SURFACE_CAN` enumerates **the same seven acts in the same
order, as prose**, and **nothing related the two.** An eighth act would leave the
sentence both surfaces read silently short while every instrument stayed green —
which is precisely what happened to `args.ts` when the count went from one to
seven.

**The enumeration already existed, and no second one was written.** The handoff
placed a new list of the seven acts in `studio-capability.ts`, beside the
sentence it is the decomposition of. `StudioActKind` in
`packages/contracts/src/runtime/studio-snapshot.ts` **already enumerated those
seven acts, by exactly those keys** — it is the payload's own act vocabulary,
what `next_command.act` carries and what every surface reads. **Writing a second
list beside the sentence would have been this increment committing the defect it
is about**, and the argument for that placement had in any case been weakened by
the cut below: with the prose left uncomposed, an enumeration carrying each act's
words would have restated `SERVED_SURFACE_CAN` inside the same module.

**So the union is derived from a value instead of declared beside one.**
`STUDIO_ACT_KINDS` is the list, `StudioActKind` is `(typeof
STUDIO_ACT_KINDS)[number]`, and one assertion in **lane 5** — beside the two that
already pin the route table at nine — relates the seven `POST` entries of
`STUDIO_ROUTES` to those seven keys, one to one. The table reads the route
constants the server exports rather than copying their paths. Adding either
without the other goes red, and the `Record<StudioActKind, string>` type takes
one half down at compile time before the assertion runs. **This is a mechanical
deviation from the handoff with the increment's own law as its reason.**

**`STUDIO_ROUTES` stays a literal array, and the reason is an instrument rather
than a preference.** `tools/self-host/doc-claims.test.ts` reads it **lexically**,
with a regex that requires `export const STUDIO_ROUTES = [ … ] as const;` holding
quoted string entries. **Deriving the route table would hand that instrument zero
routes and zero acts and turn every stated count in every maintained document
wrong.** The constraint was confirmed at the head this increment started from,
before anything was built on it.

**`SERVED_SURFACE_CAN` is not composed from the enumeration, and that is a
recorded cut rather than an omission.** The increment-42 handoff conditioned the
composition on the strongest tier and named the assertion half as the
substitute's scope; **the substitute was taken, so the assertion half is what was
built.** What is lost is that the prose and the enumeration are related by a
person's reading rather than by construction. What is kept is the property the
increment is about — **an act cannot enter the route table without entering the
enumeration, and cannot enter the enumeration without a route.**

**The cut costs more than polish, and saying so is the point.** With the sentence
uncomposed, the enumeration cannot also carry each act's own words: a clause per
act sitting beside an uncomposed `SERVED_SURFACE_CAN` would be the same fact
stated twice in one module. So the list is keys, the prose stays whole, and the
one relation nothing can check is the one between them.

**No guard, and no twentieth of anything.** Same argument as ADR-0063 D-6,
ADR-0064 D-6 and their four predecessors: the instrument that can decide the fact
is the one that gets it.

## D-6. The bound, and its reason

> **Increment 42 closes copies. It moves no original.**

The design brief counted about forty surface-claims in the renderers whose
authority does not exist yet, and warned that closing them together with these
would be roughly 190 sites — ADR-0063 D-10's refused sweep arriving by a
different door. **The bound is not a quota, and it is derivable:**

- **a copy has two candidate wordings and a rule for choosing between them**
  (D-2). Closing it removes a statement, and something is measurably better;
- **an original has neither.** Moving it from a renderer to a module changes
  nothing a reader sees, nothing an instrument can check, and nothing about the
  sentence's truth. It buys future protection against a copy that has not
  happened — and the ratchet **already makes the moment** that copy would be
  born: a sentence entering a view fails the pin until a person writes the new
  number down. The copy proof only adds reach where a copy would otherwise be
  invisible, which is **across a boundary** — which is exactly the seven facts
  above;
- **and inventing forty sentences in one increment is the sweep**, whatever it is
  called.

**So the remaining renderer paragraphs stay where they are, counted.** Each moves
when a second statement of it appears, because that is the moment there is
something to choose between. **Nothing enters the deferral ledger**, and this is
an ADR-level cut with its measurement, exactly as ADR-0063 D-10 and ADR-0064 D-9
are.

**The over-claim this increment must refuse, stated so a report cannot make it.**
Moving an original sentence into a module does not give it **authority**; it
gives it a **name**, and a name buys three things, all of them about the future:
the copy proof covers it, an assertion can cite it instead of copying it, and its
reasons can live beside it. Those are real and none of them is authority. **A
surface-claim's single statement is a decision somebody made, and no channel
changes that.**

## D-7. The instruments, and the exact bound of each

**Neither instrument found what D-1 records. A person reading two files did.**

### D-7.1 The copy proof reaches the CLI, and it is a vaccine rather than a diagnosis

`payload-reaches-a-rendering.test.ts` holds the copy proof: no source under the
scanned roots restates a sentence the two bundle-safe contract modules declare.
It reads the modules' **own export lists**, so a constant added to either is
covered without the check being touched. **Its scope gains
`apps/continuity/src`** — one directory in a glob, no new apparatus family, and
the module's own subject rather than a widening.

**Its bound, and it is the honest half.** It names a **verbatim** restatement and
nothing else. Run fail-first on this increment's own clauses, before any wiring,
it named **five sites over two constants**:

```text
apps/continuity/src/args.ts states SERVED_SURFACE_WRITES_NO_FILE
apps/continuity/src/cli.ts states SERVED_SURFACE_PRINTS_INSTEAD
apps/continuity/src/cli.ts states SERVED_SURFACE_WRITES_NO_FILE
apps/continuity/src/studio-server.test.ts states SERVED_SURFACE_WRITES_NO_FILE
apps/studio/src/App.tsx states SERVED_SURFACE_WRITES_NO_FILE
```

**Twenty-one statements were wired and the proof could see five**, and the gap is
structural rather than unlucky: every copy D-3 closes is a **paraphrase**, and
four of the six clauses were **fused from two variants each**, so they are
verbatim identical to no site that existed. **A clause the rule had to fuse can
never be found by this proof**, by construction. It was green through all of it
and would have stayed green.

**The method behind twenty-one**, so the number does not travel without one: one
count per (surface, fact) pair that hand-wrote a statement before this increment
— seven in `App.tsx` (the authority paragraph's tail, three in the first served
footer paragraph, one in the second, and two in the honest-limit paragraph), five
in the served banner, eight in the `studio --serve` help entry, and one in
`args.ts`'s `--out` refusal. **Facts 1 and 2 contribute four of them** and needed
no new constant: the constants existed and two sites ignored them.

**What it buys is that the next copy of a clause this increment created cannot be
written silently.** A closing report that credits it with finding anything in D-1
is false.

### D-7.2 The ratchet follows the sentences it counts

The ratchet pins the count of hand-written prose units per file under
`apps/studio/src`. **A sentence leaving a renderer for a bundle-safe module
leaves the counted region entirely**, so the number can improve while the product
hand-writes exactly as many sentences as before.

That is not hypothetical arithmetic — **it is what increment 41 did**, and the
whole-surface reading was never stated. Re-derived at increment 41's head by the
ratchet's own rule:

| Region (prose units, by the ratchet's own rule)    | `33f7e59` | `8c338ae` |
| -------------------------------------------------- | --------- | --------- |
| `apps/studio/src`                                  | 216       | 202       |
| `packages/contracts/src/studio-capability.ts`      | 2         | 3         |
| `packages/contracts/src/studio-surface-text.ts`    | 0         | 10        |
| `packages/contracts/src/runtime/studio-wording.ts` | 90        | 86        |
| **total**                                          | **308**   | **301**   |

The last row is **context and is not pinned**: the wording rules are prose by
nature, exactly as the CLI's help text is, and a pin over them would move
constantly for reasons no increment is about. **Increment 41 removed seven
statements and relocated seven**, which is exactly what its own law predicts —
the seven that fell are the seven that were second statements. **ADR-0064
over-claims nothing**: D-8 scopes its fourteen to `apps/studio/src` and says so.
The whole-surface number simply had no reader.

**The pinned map gains the two bundle-safe modules**, so the sum is what a person
reads. **That is not this increment's instrument — it is a correction to
increment 41's accounting**, made here because this is the first increment that
would otherwise have been flattered by the blind spot.

**The extension does not reach `apps/continuity/src`.** The CLI's help text is
prose by nature and pinning it would be a large number that moves for reasons an
increment is not about. The split is clean and each instrument gets what it can
decide: **the ratchet counts the words the page can show; the copy proof relates
both surfaces to the constants.**

**The prediction was stated in advance, it was falsifiable, and it predicted the
number getting worse.** Six new clauses enter `studio-capability.ts`, the act
enumeration trades one statement for seven, and most of what this increment
_removes_ is in `apps/continuity/src`, which the ratchet does not count and
should not. The measured move is in D-12.

## D-8. The ruling on what an assertion may copy

The design brief routed a second population here — literal prose needles in the
component suite and the two e2e specs — and asked for a **ruling** rather than a
sweep. **The ruling is that it is not a population, and no needle is converted by
this increment for being one.**

**Sort an assertion by the failure it exists to catch:**

1. **it asserts a relation** — that a constant's text reaches the reader, that a
   payload field reaches a rendering. **It reads the constant.** A literal here
   is a third statement that buys nothing: when the constant changes the test
   _should_ follow silently, because its subject is the relation and not the
   words;
2. **it asserts a property of the words** — that no forbidden claim appears, that
   the actor line carries its qualification, that "verified" never appears
   without its subject. **The literal is not a copy at all; it is the
   predicate.** It stays, always;
3. **it asserts a specific sentence that has no constant.** **The literal is the
   only pin that sentence has**, and deleting it deletes the only thing that
   notices when the sentence changes. It stays until the sentence gains a
   constant, at which point it becomes case 1.

**So needles are never converted; sentences are, and each conversion takes its
own needle with it.** The population shrinks as a consequence of work with a
reason, never as a sweep of its own.

**The number, and why it is not load-bearing.** The design brief's table — 117,
11 and 21, totalling 149 — **is not reproducible from the method the brief
states**. Re-derived by that method, made exact (a string-literal group handed to
`toContain`, `toHaveTextContent` or `getByText`, `+`-concatenations joined,
holding at least two whitespace-separated purely alphabetic words of two or more
letters): **126 in `studio-page.test.tsx`, 1 in `e2e/studio-page.spec.ts`, 27 in
`e2e/served-page.spec.ts` — 154.** The e2e specs mostly use Playwright's
`toContainText`, `toHaveText` and `getByRole({ name })`, which the stated method
does not include, and that is where the two readings part company. **Neither
number decides anything under the ruling above**; both are recorded with their
methods so that neither travels again without one.

## D-9. The three the design brief left open

1. **`StudioPublishFacts.confirmed` leaves the payload.** It is a real varying
   boolean that no rendering reads; `confirmation_note` is the sentence composed
   from it and _is_ rendered. ADR-0063 D-2 decided exactly this shape for
   `reversible` — it crosses as a sentence, not as a boolean — and here the
   sentence was already there. It passed the payload proof only because a test
   named it, which is ADR-0063 D-6's stated bound working as designed: **the
   proof reports, a person decides.** The test that named it now reads
   `confirmation_note`, which is a stronger assertion because it reads what a
   reader sees. **This is not a contract move**: the Studio payload has no schema
   and no version (ADR-0033 D-O), so `contracts:check` does not read it, and
   `current-architecture.md` §9 moves no row;
2. **`publication_result.observed.pull_request.state` stays on the record, and no
   surface renders it.** The brief's framing conflated two things worth keeping
   apart: it is a field on the **accepted-event schema**, not on the Studio
   payload, and the payload law does not reach it. **Product truth is not pruned
   to match what a surface shows** — that is the three planes. It is a genuine
   observation made at the moment of publishing, and rendering it would state a
   provider's **current** state from a stale reading, which rule 7 and invariant
   7 refuse. Removing it would be a real contract move, with historical decoding,
   for zero gain. **Decided as a named cut here, and nothing is built** — an
   exception list for record fields is apparatus this repository does not need
   and should not gain;
3. **The per-sentence disposition list is not built, and it is answered rather
   than carried forward.** ADR-0064 D-6 conditioned it on a tier increment 41 did
   not run on, and its purpose was to hold the routed remainder inside the
   repository. **D-6's bound dissolves that remainder**: an unmoved original is
   not pending work, so a `pending` entry per site would be apparatus asserting
   the existence of work nobody has decided to do — the "constant wearing a
   fact's clothes" shape one level up. **The conditional closes here.**

## D-10. Contract moves: zero

`contracts:check` reads JSON Schema versions and the contract-version table in
`current-architecture.md` §9. No JSON Schema moves; the Studio payload has no
schema and no version; a TypeScript module export is neither. **No move of any
kind, and no row moves.**

The Studio payload **loses exactly one field**, `confirmed`, and gains none.

## D-11. Invariants

**No invariant is exercised, in any form, and this record says so rather than
dressing one up.** Nothing observes anything new; no Decision moves; no act,
route or control is added. What the increment touches is **which surface writes
which words**, which is apparatus.

- **invariant 4 is unmoved.** Nothing new is granted, offered or spent from a
  browser; the served surface has exactly the **seven** acts and **nine** routes
  it had at `33f7e59`, and after this increment it says so from one place;
- **invariant 2 is unmoved.** Nothing observes anything new, and nothing records
  from a reading;
- **invariants 1 and 3** through the paperwork, exactly as every arc increment;
- **invariant 8 is not exercised** — no Profile moves;
- **invariants 5 and 6** are untouched: no Run mechanism and no Check moves;
- **invariant 7 is not exercised and has never been demonstrated; no report may
  present it as exercised.** Nothing in Continuity observes a merge, and §7 entry
  19's trigger is unfired and not owner-fireable.

## D-12. What the acts did (implementation session, 2026-08-04)

### The wiring, and the proof that replaces the one that is not available

**Twenty-one hand-written statements closed across four files**, by D-3's list and
D-7.1's method. **The page does not read identically**, and here is what changed
at every site — the before text, and the after:

| Fact | Before, per surface                                                                                                                                                                                                                                                        | After                                                                                                                                                                                                                                                                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3    | page: _"the line you would type is printed for you to type at a terminal"_; banner: _"Those stay lines you type here, and the page prints them for you to type"_; `--help`: _"where it may not, the page prints the line and says why it is a line rather than a control"_ | **`--help`'s wording won**, whole: _"the page prints the line and says why it is a line rather than a control"_. The page and the banner **gained the "why"**; each kept its own opening                                                                                                                                                       |
| 4    | page, `--help`, `args.ts`: _"writes no file at all"_; banner: _"It writes no file"_                                                                                                                                                                                        | _"writes no file at all"_. **The banner gained "at all"** — the two words ADR-0041 D-G's founding drift was exactly one word wide                                                                                                                                                                                                              |
| 5    | page: _"listens on the loopback interface, on a port the operating system chose"_; banner: _"listens on the loopback interface only"_; `--help`: _"on 127.0.0.1 at a port the operating system chooses"_                                                                   | _"listens on 127.0.0.1, the loopback interface only, at a port the operating system chooses"_. **No variant had all three**; the clause keeps every word any of them wrote. **The page gained `127.0.0.1`** and the banner gained the port                                                                                                     |
| 6    | page: _"It ends when that command ends"_; banner: _"This is a foreground process… ends when you stop it with Ctrl-C"_; `--help`: _"It is a FOREGROUND process… Nothing detaches, no timer is installed, and nothing survives it"_                                          | _"is a foreground process that ends when the command ends: nothing detaches, no timer is installed, and nothing survives it"_. **The page and the banner gained the three qualifications**; `--help` **lost its capitalised `FOREGROUND`**, which was its own emphasis and no other surface's, and `Ctrl-C` stayed in the banner's own closing |
| 7a   | banner: _"opening it exchanges the key for a session held in memory, and the link is then spent"_; `--help`: _"the session lives in memory and dies with this process"_                                                                                                    | _"carries a one-time key: opening it exchanges the key for a session held in memory, the link is then spent, and the session dies with this process"_. Each surface **gained what the other had**                                                                                                                                              |
| 7b   | page: _"It stops a web page you happened to visit… the operating system user boundary is still the security model, and anything already running as you can still read the record"_; `--help`: _"nothing here is a boundary against anything already running as you"_       | the page's wording, whole. **`--help` gained what the check actually stops.** The page's own opening — that the machinery does not identify a person — is stated on one surface, so it is not a copy and it stayed                                                                                                                             |
| 1, 2 | page footer and `--help` each restated `SERVED_SURFACE_CAN` and `SERVED_SURFACE_CANNOT` in their own words                                                                                                                                                                 | both read the constants. **Each site kept what only it said**: the footer keeps the binding refusal and its reason, `--help` keeps `--actor` and the publish grant                                                                                                                                                                             |

**One more site changed, and it is the headline.** `args.ts`'s `--serve` /
`--format json` refusal now reads _"serves the page and **the acts the record
proposes** until you stop it"_. **The count is not corrected; it is gone** — the
acts have exactly one statement, `STUDIO_ROUTES`, and a count in prose beside it
is a copy. The same false count in `run-consumer-test.mjs`'s scenario comment went
the same way.

**Two openings were adjusted for readability, both found by reading the rendered
page rather than by any instrument**, and both are in the deviation list.

### What the two instruments measured

**The copy proof, fail-first, named five sites over two constants** while
twenty-one were wired, and named **none** after the wiring. D-7.1 states why the
gap is structural, and the closing report repeats it: **it is a vaccine, not a
diagnosis, and it found nothing in D-1.**

**The ratchet moved as predicted, and the prediction was that it would get
worse.** The whole-surface reading:

| Region (prose units, by the ratchet's own rule)    | `8c338ae` | this head |
| -------------------------------------------------- | --------- | --------- |
| `apps/studio/src`                                  | 202       | 205       |
| `packages/contracts/src/studio-capability.ts`      | 3         | 9         |
| `packages/contracts/src/studio-surface-text.ts`    | 10        | 10        |
| **pinned total**                                   | **215**   | **224**   |
| `packages/contracts/src/runtime/studio-wording.ts` | 86        | 86        |
| **whole-surface total**                            | **301**   | **310**   |

**Plus nine, against a prediction of "roughly eight".** Six new clauses entered
`studio-capability.ts`; the page's three went **up** rather than down, and that is
a bound of the instrument this increment discovered rather than a defect in the
work: **interpolating a clause splits one JSX text run into several**, and the
ratchet counts runs. The page hand-writes fewer words and counts three more units.

**The act enumeration added no prose unit at all**, because `STUDIO_ACT_KINDS`
holds keys rather than words — which is D-5's cut visible as a number.

### The paperwork, through the product

The committed envelope recorded as Signal `sig-43c1ca905a39` **from the served
page**; Brief `project.increment-42@1.0.0` accepted from it under
`dec-539b6c3db939`; Case `case-70fd0a3a24bc` opened from that Signal and accepted
under `dec-9317102a3848`, both **from the page**; and the Case's **first Run
started from the page**, because its committed proposal named
`project.increment-is-complete@1.1.0`.

`run-4956907a0c00`, **attempt 1: execution succeeded, verification passed** —
twelve Check results, eleven declared facts and the grounding Check over five
cited assertions. **No attempt failed**, for the reason increment 41 recorded and
this session repeated: the inference step's answer is consumer input, and it was
submitted at a terminal **before** anything started.

The ledger-shape claims were pre-stated **once**, and the projection was exact:
50 Signals, 52 Cases and 56 Runs is what the pre-state named and what the Run made
true, so only the transition and event counts needed restoring at the end.

### The delegated, publishing Run

From `main`, after a local fast-forward to the increment head. **The slice was
verified missing at that head before it was asked for**: `pnpm consumer-suite:tap`
reported **15 assertions, 14 passing and 1 failing** with the declared assertion
red.

`run-681686dc89f3`, **attempt 1, exit 0.** One file, `+21 −4`, under
`apps/studio/src/`. Both declared Checks passed: the source-level reading, and the
scope Check, which read one changed path and judged where the change landed.
Candidate `continuity/candidate/run-681686dc89f3` pushed from the commit made when
the diff was observed, the provider reported that same revision back, and **pull
request #9** is open against `main`. **106 commits already in this repository
travel with the candidate and no Check judged any of them**, which the record says
rather than smooths. Nothing was merged.

**The adopted change adds no prose unit**, and `CasesView.tsx` stays at 31. That
is the right answer rather than a lucky one, and it is the second increment in a
row to get it: a link is navigation, and navigation states nothing.

### What the acts prove, and what they do not

They prove the rule on this repository's own two surfaces and the instruments on
its own source. They prove **nothing** about invariant 7: **nine pull requests
have now been opened here** — eleven `external-publication` effects, nine naming
one — the merge of each is the owner's, and whether any is open is a provider fact
nothing in Continuity observes.

## The correction slot (2026-08-04)

> Its own heading, beside the deviation list rather than inside it (ADR-0063
> D-8.11). A deviation is where a session departed from its instructions; a
> correction is where it closed a finding it was not sent to close.

**The slot was used once, and the correction is a subtraction rather than a
fix.** Currency register row 23 **stated its own site count twice and the two
disagreed**: _"stated in **six** places"_ in its subject column, and _"it fires
on all **four** sites at once"_ in its disposition. That is this increment's own
subject appearing inside the register that records this class of defect.

**Three of the four bounds hold and the fourth cannot be met by a correction, so
the number was removed instead.** The finding is about this increment's own
subject; it moves no contract version; and it is reported here. What it cannot
have is a **fail-first proof**, and the reason is structural rather than
laziness: `doc-currency-inventory.md` is the one maintained document the claims
check **exempts by name**, because it quotes the claims it inventories and a
check that read its own register's quotations would refuse the register for
recording the defect. **A corrected number would have gone to the queue. A
removed one needs no proof** — the list is now the only statement of its own
size, so nothing beside it can go stale.

**The row was short a site for the third time.** `cli.ts`'s `--help` stated the
same honest limit in its own words and had never been on the list, exactly as the
spec's §9 paragraph had not been when increment 38 corrected the row. It is moot
now — that entry reads the constants — and the site that replaces all of them on
the list is `studio-capability.ts`, where the sentence itself lives.

## Mechanical deviations from the handoff (implementation session, 2026-08-04)

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **The named substitute was taken.** The handoff recommended Fable 5 at xhigh
   effort and named Opus 5 at max effort as the substitute if that tier was
   scarce. The session ran on Opus 5, so §5's composition half was cut exactly as
   the header instructed — see D-5, which records what the cut costs.
2. **The act enumeration already existed, so no second one was written.** The
   handoff placed a new list of the seven acts in `studio-capability.ts`;
   `StudioActKind` already held those seven keys in `studio-snapshot.ts`. D-5
   records the reason: writing a second list would have been this increment
   committing the defect it is about. The union is now derived from
   `STUDIO_ACT_KINDS`, and `@continuity/contracts/runtime` gains **one value
   export** — which is worth saying plainly so that "no new noun" is not read as
   "nothing was added".
3. **Checkpoints 2 and 3 landed in one commit.** The copy proof is red until the
   wiring it measures is complete, and the loop forbids leaving the branch red
   between commits. The fail-first reading was captured first and is in D-7.1.
4. **`wrapped()` and `BANNER_WIDTH` moved above the help string.** `HELP` is a
   module-scope template literal that now interpolates clauses, so it evaluates
   the wrapping helper during module initialisation. A hoisted function
   declaration would have worked; a `const` read through a default parameter
   would not, and relying on which is which is not worth a reader's time.
5. **The help entry lost its capitalised `FOREGROUND`.** That emphasis was
   `--help`'s own and no other surface had it; the clause is lowercase, because a
   page shouting it would be worse than a terminal not. The three qualifications
   the emphasis was standing in for — nothing detaches, no timer is installed,
   nothing survives it — now reach all three surfaces instead of one.
6. **Three literals in `apps/continuity/src/studio-server.test.ts` converted**,
   not one: the needle **and two test titles**. The copy proof reads whole files,
   and a title restating a constant's sentence goes stale exactly as a needle
   does. This is D-8's "each conversion takes its own needle with it" applied
   literally rather than a sweep.
7. **`tools/consumer-test/run-consumer-test.mjs` was edited**, which is outside
   the handoff's named sites. It held the **second instance of the false act
   count** (D-1) and one needle for a sentence that gained a constant in this
   increment. Both are the increment's own subject; neither is a new population.
8. **The page's own openings were adjusted twice for readability**, and both were
   found by reading the rendered text rather than by any instrument. Wiring
   `SERVED_SURFACE_IS_FOREGROUND` into the footer left a colon-list followed by
   two more `and` clauses, and wiring `SERVED_SURFACE_CANNOT` into the
   honest-limit paragraph put _"outside this machine"_ twice in adjacent clauses.
   The first became its own sentence; the second became _"each of those is begun
   at a terminal instead"_, which is the original's own claim minus the repeated
   phrase and is true of all three of that constant's clauses.
9. **The scope line said "eleven wired sites" until the adversarial pass counted
   them.** It is **twenty-one**, and D-7.1 now carries the method. The number was
   written before the wiring and never re-derived — the exact class of claim
   ADR-0063 D-8's rule and `doc-currency-inventory.md` §4 refuse, in the record of
   the increment that is about it. **This is the fourth increment in a row whose
   closing pass caught a claim the session itself had written** (ADR-0064
   deviation 13, ADR-0063 deviation 15), and it is now frequent enough that the
   pass is load-bearing rather than a formality.
