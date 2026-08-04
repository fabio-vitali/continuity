# ADR-0063: What a Record Says Twice, and What It Says Nowhere

- Status: **Proposed** (2026-08-04, awaiting the increment-40 closing report)
- Date: 2026-08-04
- Scope: runtime increment 40 — **one law, applied in two directions**: a fact
  reaches exactly one statement, and a copy reaches none. The **code** is the
  second direction — every field the Studio payload carries reaches a rendering
  or is not on the payload — and it is **mostly subtraction**: eleven fields and
  one type leave, four facts reach a rendering, and one hand-written claim moves
  out of a renderer into core. The corrections are the same law on the
  documentation and proof side. **Zero contract moves.** No new act, command,
  route, verb, noun, event kind or reason code.
- Stands on **ADR-0031 D-E and D-G** (one payload, two renderings; every
  sentence composed in core so a renderer cannot drop a qualification by
  forgetting it — the rule this increment applies in the direction nobody had
  applied it), **ADR-0033 D-O** (the Studio snapshot is an internal typed DTO
  with no schema and no version, and the trigger that would earn it one),
  **ADR-0050** (a fact travels as a fact, and prose is what a renderer makes of
  it — §D-4 is its exact inverse, found and closed), **ADR-0036 D-F** (a note
  beside the three rows and never a fourth row, which is the discipline the
  reversibility sentence follows), **ADR-0041 D-A and D-B** (the checkable-claims
  rule: a document that states a number either derives it or is listed),
  **ADR-0049 D-H** (what a type-level proof can and cannot hold — F4 is a
  widening that took no proof down), and **ADR-0053** (the drift controls, whose
  first scheduled wide look produced this increment's evidence). None is
  re-opened.

## Context

This increment's evidence is
[`../review/2026-08-04-wide-look-40.md`](../review/2026-08-04-wide-look-40.md),
the **first scheduled wide look** (`development-loop.md` §"Standing decisions"
5.1, adopted in ADR-0053). It was written by the increment-40 design session of
2026-08-04, reading `247965c`, and it changed no file: it is a dated findings
list, and findings are closed by the increments they are routed to rather than by
editing it. It is committed here, in this increment's first commit, because a
review nobody keeps is a review nobody can be held to.

The look asked one question of every kind of statement in the repository:

> **Where does this repository state a fact whose authority lives somewhere else,
> with nothing relating the copy to the original?**

Twelve findings, in two families. **A claim that is a copy**: a cut's kind
restated where the authority says otherwise (F1, F2); two counts restated in six
present-tense statements where the authority is a pinned constant (F3); a reason
written on a compiled proof that the types stopped supporting (F4); a wrong count
inside the newest ADR (F6). **A fact that reaches no statement**: fifteen fields
the Studio payload declares that nothing under `apps/studio/` names (F7).

**The finding that made this an increment rather than a sweep** is that most of
those fifteen are not dropped facts. Some are constants wearing a fact's clothes.
Two are byte-identical copies of the field beside them, across the whole record.
One is a boolean pinned to `false` sitting next to a hand-written sentence
asserting the same thing, with nothing relating the two. The honest outcome is
therefore smaller than the finding: **the payload gets smaller and the page says
more.**

## D-1. The law, in one sentence

> **A fact reaches exactly one statement, and a copy reaches none.**

The repository already had this law for one kind of statement — _a document that
states a number about this repository either derives it or is listed_ (ADR-0041
D-B). **Every failure since it was written has been a non-number**: a kind, a
quotation, a list, a comment, a field. The systemic answer is not a new
apparatus; it is the existing rule, applied to the other kinds of copy that
actually occur. That is what D-6 and D-7 do, and it is why neither is a
twentieth guard.

Applied to the Studio payload, the law has one test and the test is a question,
not a preference: **what already states this fact?** Where the answer is a
sentence, a row, a field or a rule that a reader already sees, the field is a
copy and leaves. Where the answer is nothing, the field reaches a rendering.

## D-2. What reaches a rendering, and why nothing else says it

Four, each with the answer that decided it.

**`effects[].reversible` — the centerpiece.** At `247965c` this repository's
record held **eight** `external-publication` effects, one per real push and pull
request, and **every one carried `reversible: false`** — the claim that matters
is the biconditional and not the count, which this increment's own delegated Run
has since moved to nine. The page renders a published
candidate's three facts — intent, act, observed — and has never said that the
effect cannot be undone. **Neither does the CLI**: `effects`, `reversible`,
`retryable` and `category` reach no surface at all. So this is not increment 38's
shape, where one surface dropped a fact the other printed, and not increment 39's,
where a surface invented a claim neither could support. It is the third shape:
**the record holds it, both contracts carry it, and nothing says it.**

It is **not derivable from the payload**, and the near-miss is worth writing
down because it is what makes the field load-bearing rather than merely absent:
`StudioPublishFacts` is non-null on **every** publish step, published or not —
`publishFacts` returns `null` only for a step that is not a publish step — and
`confirmed` means _the remote reported the ref back_. A push that exited 0 with
no read-back is `confirmed: false` **and still irreversible**. `confirmed`
answers "was it read back"; this answers "did anything reach the provider at
all". And `reversible: !published` genuinely varies: a publish step that
published nothing is reversible, and the sentence says so.

**It crosses as a sentence and not as a boolean**, composed in core beside every
other sentence the payload carries (ADR-0031 D-G), and rendered as a **note
beside the three rows and never a fourth row** — the exact discipline `base_note`
already follows for rule 17, and rule 6's three rows stay three. `StudioPublishFacts`
gains **one** field. The note says what the record holds and what the product
will not do; it never advertises an act, never names a command, and never
predicts what a provider's page will show.

**`proof[].sanitized`** — one cell beside `truncated`, which is rendered three
characters away on the same line. A real per-proof value read from the evidence
store.

**`diagnostics.optional_telemetry_record_count`** — the diagnostics note renders
two of the five counts. This is the **operational-telemetry** plane's own number,
and the operating contract keeps the three planes distinct.

**`diagnostics.truncated_record_count`** — a fact about the **rendering's own
fidelity**, which is exactly what a person reading a page is owed.

The last three are why this increment exercises the observability contract's
**three planes** on a surface for the first time: required-truth counts, the
telemetry count beside them, the rendering's own truncation, and a Proof
reference that says whether it was sanitized.

## D-3. What leaves the payload, field by field, with what already states it

**Eleven fields across nine judgments, and one type.** `StudioRun.effects` and
`StudioEffect` leave **entirely** — the array field, its four members and the
type — and the one fact worth keeping arrives at D-2 as a sentence. **No boolean
crosses**: what the page was missing was never a datum, it was a statement.

| Field                                 | What already states it                                                                                                                                                                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `effects[].summary`                   | The three publish rows. Rule 6 says three and it stays three; a summary beside them is a fourth claim of the same facts. For a publish step that published nothing, the step's own `action` says so — the envelope schema's own words                            |
| `effects[].type`                      | On a publish step it is `published ? 'external-publication' : 'none'` — **the same bit as `reversible`**, which D-2's sentence now carries. Everywhere else it is `'none'`: **481 of this ledger's 489 effect entries**, and the step's own `executor` says more |
| `effects[].effect_id`                 | Leaves with the array it identifies                                                                                                                                                                                                                              |
| `effects[].reversible`                | Leaves as a **boolean**; arrives at D-2 as a **sentence**                                                                                                                                                                                                        |
| `StudioRun.effects`                   | The array itself, and the `StudioEffect` type with it                                                                                                                                                                                                            |
| `failures[].category`                 | **Nothing** — it is the literal `'executor'` in **both** branches that construct it (`queries.ts:829`, `:839`). A constant is not a fact                                                                                                                         |
| `failures[].retryable`                | `next_command`, which is the authority on what a person may do next (rule 15). A boolean derived from one reason code is a second opinion that can disagree with it, and two answers is worse than one                                                           |
| `decision.requested_by`               | `decision.actor`, **byte-identical in all 73 Decisions** this repository holds, and rendered **with** the does-not-authenticate sentence rule 12 requires. A second, unqualified actor claim beside a qualified one is what that rule exists to prevent          |
| `decision.requested_at`               | `decision.decided_at`, **equal in all 73 Decisions**                                                                                                                                                                                                             |
| `diagnostics.verbosity_changes_truth` | Its own sentence, which moves into core — see D-4                                                                                                                                                                                                                |
| `execution.contains_model_reasoning`  | Typed `false`, and `queries.ts` says why: _"true by construction: the port has no concept of a reasoning channel, so there is nothing to strip."_ A promise, not an observation                                                                                  |

**The two `false`-typed fields are the sharpest instance in the whole finding.**
Each is a boundary the product **asserts**, encoded as data no rendering reads —
which means **no wording rule can be asserted over it**, because wording rules
are asserted over rendered output (ADR-0031 D-G). A promise that reaches no
surface is a promise nothing can check.

**None of this touches the record.** The run-explanation schema and the event
envelope keep every one of these fields, at exactly their versions — see D-9.
The ledger's facts are not the page's vocabulary, and that distinction is what
makes zero contract moves achievable rather than a compromise.

## D-4. The one claim moved out of a renderer, and it is the worked precedent

`apps/studio/src/views/RunsView.tsx` rendered a **hand-written** sentence:

> Presentation never changes what was recorded.

while `diagnostics.verbosity_changes_truth: false` sat on the payload, unread.
**The fact travels and the prose is not made of it** — the exact inverse of
ADR-0050's rule, _a fact now travels as a fact, and prose is what a renderer
makes of it_. If the field ever became `true`, the renderer's sentence would
still read "never".

**Decision: the sentence moves into core as a composed note, and the boolean
leaves.** Net zero on the field count, and the property gained is ADR-0031 D-G's:
a renderer cannot reintroduce a different one by forgetting. An assertion checks
that the rendered sentence is the payload's.

**It is one instance of a finding this increment does not otherwise touch**, and
that cut is D-10.

## D-5. The exception list, and the reason that had to change

Three fields are real recorded values and **do not reach a rendering in this
increment**. An entry on the list is a decision with a reason, and a session that
writes "unused" has not made one. Rendering one of them is the increment doing
the thing it decided against.

- **`execution.rationale`** — a complete system-authored sentence saying what the
  step was given and what it was not;
- **`execution.est_tokens`** — a real number;
- **`execution.catalog_version`** — `"1.2.0"` on 9 of the 12 executions this
  record holds, and absent on the other three.

**The reason the handoff carried was false, and finding that out is this
increment's own law biting the document that states it.** The wide look reported
_"46 executions, all naming `recorded.no-model-invoked`"_, and the handoff built
the exception list's reason on it: a token estimate beside a step whose model was
never invoked reads as a call that did not happen. **The record holds twelve
executions, and eleven of them name `external.agent-supplied`** — the catalog
entry for an answer a real external coding agent supplied through the CLI, billed
to its own subscription. Exactly one names `recorded.no-model-invoked`. The
handoff's §10 told this session to read the record before trusting the paragraph,
because **a handoff is a copy like any other**; it was right, and this is the
instance.

**The reason, as it actually stands:**

> `est_tokens` is the composer's **estimate of the context it assembled**, and
> nothing in the record ever reconciles it against what any answerer read.
> Eleven of the twelve executions were answered by an external agent through the
> CLI, so a number labelled "tokens" beside such a step reads as what that agent
> was billed for — which Continuity does not know, does not observe and never
> receives. That is rule 19's exact neighbourhood: what was **asked for**, never
> what ran, one register over. `rationale` is the sentence that explains the
> estimate and belongs beside it; `catalog_version` is absent on three of the
> twelve, so rendering it needs its own sentence about a record that predates the
> field. Deciding how a page says all three is its own wording decision, and it
> is a later increment's.

## D-6. The instrument: one proof, in lane 5, and its claim is bounded

**Every field the Studio payload declares is read by a rendering, or is named on
the exception list with a reason.** It reads the field names
`packages/contracts/src/runtime/studio-snapshot.ts` declares and the sources
under `apps/studio/`, and it fails naming every field neither reached nor
excused. On the untouched tree it is **red, naming fifteen**; with the exception
list it names **twelve**; after the sweep it names none.

**It is not a twentieth guard.** Guards accrete and the retirement path is one
session old. The property is about the **payload-to-rendering relation**, so it
lives in **lane 5**, which owns Studio, beside the wording rules it protects.
This is the same argument ADR-0058 D-H, ADR-0059 D-F, ADR-0061 D-9 and ADR-0062
D-7 each made for their own no-twentieth, and it is ADR-0041 D-A's argument for
the claims check one level over: the instrument that can decide the fact is the
one that gets it.

**Its claim is bounded and must not be exceeded.** It catches a field **no
rendering names**. It cannot prove a field is rendered _meaningfully_, and **a
field whose name collides with an unrelated identifier passes** — which is not a
hypothetical: `effects[].summary` and `effects[].type` are two of the eleven
fields D-3 removes, and neither is among the fifteen the proof names, because
`summary` and `type` are also the names of fields on a Signal and on a proposal.
Saying so is not a caveat bolted on; an over-claim here would be this increment
committing the defect it is about.

**The exception list carries a reason per entry**, and the proof fails on an
entry with an empty one.

## D-7. Two claims-check assertions, for the countable half

The claims check's own rule is _a document that states a number about this
repository either derives it or is listed_ — and neither the **served-act count**
nor the **served-route count** was listed, though both have moved four times in
eight increments and both have an authority in the code: `STUDIO_ROUTES`, already
pinned at nine by two assertions in `studio-server.test.ts`. Six present-tense
statements were stale against them (D-8.4).

Both counts are derived from that one authority — the routes are its entries, the
acts are its `POST` entries — read out of the module's source the way the
wording-rule population is read out of `studio-wording.ts`. Assertion 6's
difficulty applies unchanged and is not new: _"three of the guards do X"_ is not
_"there are three guards"_, so both claims are read at **anchored sites**, by
name, and a missing anchor fails rather than passing silently. The sites join
`doc-currency-inventory.md` §3 as a row, so the list exists rather than being
remembered.

## D-8. The corrections, and none of them is remembered

Each is a finding in the wide look with its evidence. **Maintained documents are
corrected in place — replaced with what is true, never deleted. ADRs get dated
notes and are never rewritten.**

1. **`continuity-core-spec.md` §7 entry 11** (F1) — the status sentence said
   _"Run start, the publish grant and **Signal recording** each keep their own
   trigger, unmoved"_. **Signal recording never had a trigger**: ADR-0033's own
   parenthesis says **cut structurally**, and ADR-0056 D-B ruled on it as
   structural and satisfied. This is the sentence increment 39's correction pass
   edited, leaving the same error about a different subject one clause earlier,
   and the same row already gave no parenthesised trigger for it two sentences
   above — so the row contradicted itself;
2. **`review-guide.md` §"Decision requested"** (F2) — said starting a Run and
   recording a Signal were still cut, while the same file said otherwise at two
   other places; framed the list as _"Each one still cut has its own trigger"_ and
   then named one as cut structurally; and omitted binding selection, the newest
   of them;
3. **`review-guide.md` §"Questions worth answering" item 5** (F2) — enumerated
   four of the seven acts and then said everything else is a terminal line;
4. **The six stale counts** (F3) — `target-architecture.md:415` "one act" and
   `:419` "three exact routes"; `continuity-core-spec.md:841` "three exact
   routes"; `studio-server.ts:170` "the six acts";
   `capability-boundaries.test.ts:92` "the served surface's one act" and `:327`
   "the six acts … so **a Run** … refused by capability" — a **publishing** Run;
5. **`servedCannotStartARun`** (F4) — its stated reason, _"a page holds none of
   what a Run executes with"_, has been false since increment 34:
   `StudioSurfacePorts` includes `Omit<RunStartPorts,'publication'>`, so the page
   holds every member but one. **The directive still errors, on the missing
   publication member, so the typecheck stayed green and the fixture count never
   moved.** The reason and the **name** are corrected: what it proves is
   `servedCannotStartAPublishingRun`, which is ADR-0057 D-C's actual bound and is
   worth proving. It now bites on the same member as `servedCannotPublish`, and
   the record says so rather than letting two fixtures read as independent
   boundaries;
6. **`actPreflightHoldsNoLock`** (F4) — claimed _"the **two** act preflights"_ and
   compiled one. ADR-0062 D-6's stronger sentence — _"**Every** surface that
   decides whether an act may proceed is structurally unable to observe process
   liveness"_ — was true and proved for two of three;
7. **`apps/continuity/src/capability-boundaries.test.ts:10`** — quoted guard 16's
   claim in its increment-25 wording, **two narrowings out of date**, in the
   present tense;
8. **Two dated notes on ADR-0062** (F6, F1) — deviation 9 says the type-level
   count moved 34 → 37 and it moved 34 → **38**; and D-3's restatement of
   ADR-0033's list as _"four cut acts with their triggers"_ over-counts the
   triggers by one;
9. **`deferral-and-build-order-status.md` entry 18** (F10) — carried only `C03`'s
   2026-07-30 measurement. It gains increment 39's retake, and the record that
   ADR-0033 D-R's _"five seconds somewhere around fifty Runs"_ was **falsified at
   the Run count it named**, in the safe direction, because `C03` changed the
   shape it was a slope of. Re-derived with its assumptions stated: five seconds
   is at ≥14× today's record, and the non-negligible intercept puts it further
   out rather than nearer. **It is a horizon, not a number.** The trigger has not
   fired;
10. **The Studio snapshot's schema trigger** (F11) — **re-decided rather than
    repeated, and it stays unfired.** The original reason holds: the local server
    is the same consumer over a different transport, shipping in the same binary.
    The **second reason** is stronger and appears in no record until now: most of
    this payload is **sentences composed in core**, and the wording rules
    governing them are **amended in place** by design and by repeated precedent —
    rule 10 in increment 39, rules 13 and 14 in 32, 33, 34, 37 and 38.
    **Versioning a payload whose fields are sentences would put the wording rules
    under a compatibility contract**, which is the opposite of how they are
    maintained and would make each amendment a breaking change. The cost is
    recorded honestly beside it, and this increment is the cheaper answer to it;
11. **The correction slot gets a durable home** (F9) — see the heading below the
    deviation list;
12. **The phase section's pull-request count** (F8) — the heading this phase
    replaces, and ADR-0062 D-11, both said _"#1 through #5"_ while ADR-0062
    **D-12 in the same file** records opening **#6**. Both were written in the
    increment's first commit, before the acts they describe. **The count is
    stated the way the record states it**: at `247965c`, six pull requests
    **opened** — eight `external-publication` effects, six naming a pull request —
    and whether any is still open is a provider fact **nothing in Continuity
    observes**. **This increment's own acts moved it to seven and nine, and the
    phase section was corrected at close** — which is F8's mechanical half
    happening once more inside the increment that answers it, and it is recorded
    rather than smoothed. That is
    invariant 7's whole content.

## D-9. Contract moves: zero

Only the Studio snapshot is swept, and **it has no schema**, so its fields are
internal typed DTO fields (ADR-0033 D-O). **The run-explanation schema and the
event envelope keep every field this increment removes from the Studio payload**
— `effects`, `reversible`, `retryable`, `category`, `contains_model_reasoning`,
`verbosity_changes_truth` and `sanitized` stay exactly as they are, at exactly
their versions. `pnpm contracts:check` reports **no move at all**, and
`current-architecture.md` §9 moves **no row**.

## D-10. Cuts, by name

- **The 77 hand-written prose sentences under `apps/studio/src` are not swept**,
  beyond the single instance at D-4. Some of them are product claims that belong
  in core: `RunsView.tsx`'s _"Two facts, and they stay two…"_ is rule 1's own
  content, `ProjectView.tsx`'s worker-model paragraph is rule 19's, and `App.tsx`'s
  footer is the honest limit of the served surface, which
  `doc-currency-inventory.md` row 23 already names as one of its six sites. It is
  **the structural reason increment 39's defect was possible**: the `"No Run is
active right now"` sentence lived in a view, where nothing related it to a
  register, a moment, or a rule.

  **Three reasons it is not this increment's work**, decided rather than deferred
  by default. Moving 77 sentences into core would add 77 payload fields, which
  contradicts this increment's own result — the payload must get smaller. The
  property is not "no prose in a renderer" but **"no claim in a renderer"**, and
  the difference between a claim and a caption ("Skip to the Cases view",
  "Recorded Decision ids:") is a judgment **nothing mechanical can make** — so it
  cannot become a check, which makes it a bounded, decided sweep rather than an
  instrument, and a different kind of increment. And D-4 is its **worked
  precedent**: one claim moved, properly, so the next session has a pattern
  rather than a plan.

  **This is an ADR-level cut with its measurement and no trigger**, exactly as
  ADR-0033's four, ADR-0061 D-2(b) and ADR-0062 D-2(b) are. **Nothing enters or
  leaves the deferral ledger.**

- **F5 — an exact-key assertion pinning each capability type's member set — is
  not built here**, and the wide look proposed it without deciding it. It is a
  genuine addition to the `C10` apparatus and a real gap: all 38 type-level
  directives are **named negatives**, so they assert the absence of members
  somebody thought to name, and a widening adds a member nobody named. It is out
  because it is a different subject — the capability lattice, not the
  payload-to-rendering relation — and folding it in would make this increment two
  increments. **Routed to the queue with the wide look's own paragraph as its
  statement**, which is exactly the disposition F5 names for that outcome.

- **No rendering of the three exception-list fields** (D-5).

- **Everything increments 38 and 39 refused stays refused, verbatim**: no live
  update of any kind on any browser surface (ADR-0062 D-2, D-10), no binding
  selection on any browser surface (ADR-0061 D-12), no publish from the page ever
  (ADR-0057 D-C), no inference of any kind, no sweep verb or control, the
  Attention listing is not a destination (ADR-0031 D-J, ADR-0033 D-L), and no
  base-branch work (ADR-0059 cut 1, ADR-0036 D-A cut 1).

## D-11. The wording rules: rule 7 amended in place, and no twentieth

**Wording rules stay nineteen.** The reversibility sentence lands on **rule 7** —
_a pull request is an observed external fact; the page says Continuity may not
merge and did not_ — whose subject is already **what Continuity cannot do about
an external fact it created**. The amendment is in place, with its reason inside
the rule, which is the pattern rules 7, 10, 13 and 14 established.

The addition was argued out by name rather than assumed. **Rule 6 was the
alternative and it is the wrong site**: its subject is that the three rows stay
three, and hanging a fourth claim on it would be the rule licensing what it
exists to refuse. **Rule 17 was the other and it stays verbatim**: its subject is
what a candidate carries and what a provider will show, and irreversibility is
neither. A twentieth rule was refused for the reason every no-twentieth since
ADR-0058 D-H has given: rule 7's subject already covers it, and a rule added for
a sentence its neighbour already governs is a population growing to match a diff.

**Guards stay nineteen.** No new act, no new endpoint, no new field on any
endpoint's allowlist, no new import in the served module. Guard 16's claim
sentence does not move and its allowlist does not grow; guards 9 and 15 are
untouched. The payload proof is lane 5's, for D-6's reason.

**Deferral entries stay twenty-one.** Nothing enters or leaves the ledger, and no
existing trigger's wording is rewritten.

## D-12. What this increment does to the assertions it inherits

**No assertion is deleted and no proof is weakened.** Deleting a payload field
takes assertions with it, and they are **replaced, never removed** — an assertion
that a field is rendered becomes an assertion that the sentence which replaced it
is rendered, or that the surface says nothing where a copy used to be.

The sort is the one the handoff's §10 named and it is reported rather than
assumed: an assertion that `failures[].category` is `'executor'` is a test of a
constant and goes with the constant; an assertion that a failed Run says
_something_ about why is a property worth keeping and lands on what replaced it.

## D-13. Invariants

**No invariant is exercised in a new form, and this record says so rather than
dressing one up.**

What this increment does exercise is the observability contract's **three
planes** — required product truth, operational telemetry, and
explanation/diagnostics — which the operating contract states as a durable rule
and which no increment has made visible on a surface before (D-2).

- **invariant 4 is unmoved**, and it is the one to be careful about. Nothing new
  is granted, offered or spent from a browser; the served surface has exactly the
  **seven** acts and **nine** routes it had at `247965c`, and this increment adds
  no control anywhere;
- **invariant 2 is unmoved.** Nothing observes anything new, and nothing records
  from a reading;
- **invariant 5** is touched only in what a surface _says_ about an attempt:
  `next_command` stays the authority on what a person may do next, which is why
  `retryable` leaves;
- **invariant 6 is unchanged**: the declared Checks decide. Rendering whether a
  Proof was sanitized says more about what a Check read and changes nothing about
  what decides;
- **invariants 1 and 3** through the paperwork;
- **invariant 8 is not exercised** — no Profile moves, and
  `rescan-proposes-no-change` stays green;
- **invariant 7 is not exercised and has never been demonstrated; no report may
  present it as exercised.** §7 entry 19's trigger is unfired and not
  owner-fireable, and nothing in the product observes a merge. **Six pull
  requests have been opened on this repository**, the merge of each is the
  owner's, and whether any is open now is a provider fact the product cannot
  state.

## D-14. The owner's closing-protocol change, and the fix that makes it honest

> **Owner-requested 2026-08-04, and the disposition delegated in his own words:**
> _"riguardo le categorie e le percentuali lascio a te la scelta. procedi pure"_
> — after asking whether the idea was simple and feasible and being told,
> honestly, that half of it was and half of it needed a fix. It is the same shape
> as the drift controls (ADR-0053): he named what he wanted to see, and delegated
> the form.

**What he asked for:** at the end of every **implementation** session, two more
things — three rough completion percentages against the final vision (Studio,
self-hosting, product), and the category of the intervention.

**The fix, and it is the whole design.** A percentage against a vision is a
number nobody derives, nobody can falsify and nothing keeps true — the exact
class of claim this increment's evidence spent its whole length removing, and the
class `doc-currency-inventory.md` §4's rule already refuses. So **the percentages
are counted, never felt**: each track has an enumerated denominator in
`deferral-and-build-order-status.md`, the numerator is a count of reached rows,
and the percentage is the division. Five rules follow, and they are not
decoration:

1. **A permanent refusal is not an unreached destination.** It is a decided
   non-destination and stays **out** of the denominator, named, so no later
   session quietly counts it as missing. Live updates are not 0% built; they are
   refused. This is ADR-0062 D-3's and ADR-0061 D-5's distinction, reused;
2. **The number may go down, and unchanged is information.** An increment that
   deletes may lower a track, and an increment whose tracks do not move —
   increment 30 built no product at all and was right — reports them unmoved
   rather than inventing motion;
3. **Every door is weighted equally, which is wrong, and saying so is the price
   of it being stable.** Entry 11's machinery half is not the same size as the
   Attention listing, and a count treats them alike. Stable-and-known-wrong beats
   unstable-and-unfalsifiable, so the report states a ratio (`7 of 13`) with the
   percentage after it, and a reader sees the coarseness;
4. **The section states no count that lives elsewhere.** Where a total is already
   maintained — the ledger's twenty-one, the guards' nineteen — it is **pointed
   at, never restated**. A new section that copied a maintained number would be
   this increment's own defect, committed while fixing it;
5. **No claims-check assertion in this version.** The line is reported for three
   or four increments, and whether the denominators hold is then a decision with
   evidence. Building the check before knowing the shape is what the deferral
   ledger exists to prevent.

**Two edits and no mechanism:** a fifth item in `development-loop.md` §"Closing a
session", inserted as item 3 so the bare model/effort line stays last, and the
three enumerated tracks as a new section of the status index — beside §1–§4, and
**not** a change to any deferral entry. The six categories are exhaustive over
increments 1–40, which is the test they were chosen by, and the sixth —
**apparatus & consistency** — exists so that guard, rule, lane and instrument work
cannot be filed as product runtime, which is how the growth `C14` measured became
invisible in the first place.

**It is not part of this increment's subject.** It is carried here because
increment 40's own closing report is its first instance.

## D-15. What the acts did (implementation session, 2026-08-04)

### The sweep, and what it measured

The payload proof was **red naming fifteen** on the untouched tree, **twelve**
once the exception list carried its three reasoned entries, and **none** after
the sweep. `studio-snapshot.ts` went from **204 distinct field names to 197**
while gaining two — a sentence about reversibility and a sentence about
presentation — and lost the `StudioEffect` type with the array it identified.

**The instrument caught its own weakness on the day it was written**, and it is
recorded here rather than smoothed. The comments explaining the proof named
`effects` and `reversible`, and the check read the explanation as the thing being
explained: two of the fifteen went quiet. It reads **code and not prose** now,
which is this increment's own law applied to its own instrument — a comment that
names a field is a copy of the field, not a reading of it. What it still cannot
see is a field name that is also an ordinary word: `reversible` appears inside an
assertion's own sentence, and `summary` and `type` are field names on three
different types. D-6's bound is not decoration.

### The centerpiece, proved four ways

Four assertions over rendered output, in **both modes**, red first. The fourth is
the one that makes the sentence necessary rather than convenient: a fixture where
the push landed, the pull request was refused, and the Case was accepted again
without the grant. `confirmed` goes false and the payload carries **no grant at
all**; the step's own recorded effect does not move, because the branch has not
moved. Two questions, and that is where they come apart.

The **reversible** sentence says less than the handoff's own paragraph did, and
the correction makes it stronger. That paragraph read _"a push that exited 0
without a read-back is `confirmed: false` and still irreversible"_. In the record
it is the opposite: no read-back means `reversible: true`, because `published` is
`observed.remoteRefSha != null`. What is true is that the **world** may disagree
with the record there — that is the unsettled state a Run fails closed on — so
the sentence is a statement about **this record** and refuses to become one about
a provider, in its own words.

### The paperwork, through the product

The committed envelope recorded as Signal `sig-1319af4d8e47` **from the served
page**; the Brief accepted from it under `dec-d3f985896a2e`; Case
`case-d0ce0152c28f` opened from that Signal and accepted under `dec-b54d6c84d87a`,
both **from the page**; and the first Run started from the page, because the
Case's committed proposal named `project.increment-is-complete@1.1.0`.

**The first attempt failed honestly and it is worth the line.**
`run-a0dd75bdd815`, attempt 1: the declared command ran, **eleven declared facts
passed their Checks**, and the inference step refused with `agent-unavailable`
because its answer is consumer input a person submits at a terminal and none had
been. The product refused rather than inventing, and the failed Run is in the
ledger exactly as it happened. `run-0df180775200`, attempt 2, started the same
way: **execution succeeded, verification passed** — twelve Check results, eleven
declared facts and the grounding Check over five cited assertions, two of which
are this increment's own new claims-check arms. The Case completed.

### The demonstration, in a real browser

The served page was loaded in Chrome against this repository's own record, and
the increment's sentence is on it: the increment-39 publish step that opened pull
request #6 renders its three rows, kept as three, and then — beside the
confirmation note and the base note, before the merge note — _"The record marks
this effect irreversible. A ref the provider reported back is a fact on somebody
else's server: Continuity does not delete a branch it published, there is no code
in it that could, and undoing it is the owner's."_ It reached **all eight**
`external-publication` effects the record held at that moment, and no other step;
this increment's own delegated Run has since made it nine.

The diagnostics line reads the three planes in the contract's own order:
_"Required truth: 29 records. Optional telemetry retained: 0 records. Redactions
applied while rendering: 0. Records shown truncated: 0."_ — and then the
payload's own sentence about presentation, which the renderer no longer writes.

### The delegated, publishing Run

From `main`, after a local fast-forward to the increment head. **The slice the
handoff named — render `proof[].sanitized` — was already built by checkpoint 5**,
so it was not missing and could not honestly be asked for. The handoff told this
session to verify that before declaring it, and the check earned its place. What
was asked instead was verified missing at that head: **a Check result says how
long it took**, where every step beside it already does.

It is the first worked instance of D-6's bound. The payload proof passes on
`duration_ms` — not because a Check's duration is rendered, but because a
**step's** is and the two share a name. Closing one instance is how a stated
bound stops being a paragraph.

`run-a433e41ef5b4`, attempt 1, was **interrupted by this session**: a ten-minute
tool timeout killed the process after both Checks had passed and before the
publish step. `run-b4f74e3afd92`, attempt 2, continued it — restoring the
candidate from the durable artifact its record names, re-running every command,
re-evaluating every Check, and **inheriting the candidate ref of the Run it
continues**. That is ADR-0048's rule for resuming a **publishing** Run, and it is
why the worker was paid once.

**It is not a new form of invariant 5, and the first draft of this section said
it was.** The commit that recorded the Run calls it the rule "exercised here for
real rather than described"; the record does not support that. This repository's
ledger holds **three** continuations of a publishing Run — `run-993689d8a218`,
`run-d3704c201acc` and this one — and consumer scenario `o` runs the whole of it
against a real git server and a real HTTP endpoint on every lane-4 pass. The
mechanism was proved and had been used here twice. What was new is only that this
use was **unplanned**: it recovered a Run this session's own tool timeout killed.
The over-claim was caught by this session's adversarial pass over its own
changes, which makes it the **third** time this increment's law bit this
increment's own report — after the exception list's reason and the phase
section's effect count — and the commit message stays as written, because history
is not edited to match what a later reading found.

Exit 0. One file, `+2 −0`. Both declared Checks passed: the source-level reading
that was red when the Case opened, and the scope Check, which read one changed
path and judged where the change landed. Candidate
`continuity/candidate/run-a433e41ef5b4` pushed from the commit made when the diff
was observed, the provider reported that same revision back, and **pull request
#7** is open against `main`. **80 commits already in this repository travel with
the candidate and no Check judged any of them**, which the record says rather than
smooths. Nothing was merged.

### What the acts prove, and what they do not

They prove the sweep on this repository's own records and the sentence on its own
page. They prove nothing about invariant 7: **seven pull requests have now been
opened here** — nine `external-publication` effects, seven naming one — the merge of each is the owner's, and whether any is open is a
provider fact nothing in Continuity observes.

## The correction slot (2026-08-04)

> Its own heading, beside the deviation list rather than inside it — which is
> D-8.11, and the first thing this increment did about F9. A deviation is where a
> session departed from its instructions; a correction is where it closed a
> finding it was not sent to close. Filing the second among the first is what
> made increment 39's use of the slot hard to find afterwards.

**The slot was not used.** Every finding this session met was already routed to
this increment by the wide look, so there was nothing to close early. The heading
stands anyway, empty and dated, because a heading that appears only when it is
used is a heading nobody looks for.

## Mechanical deviations from the handoff (implementation session, 2026-08-04)

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **Checkpoints 2, 4, 5 and 6 landed in one commit, and checkpoint 3 in its
   own.** The payload proof is **red until the sweep it measures is complete**,
   and the loop forbids leaving the branch red between commits. The fail-first
   evidence was captured at each stage — fifteen, then twelve, then none — and is
   in D-15. The centerpiece kept its own commit because it is the headline.
2. **The exception list's reason is not the handoff's, because the handoff's was
   false.** §2.4 built it on _"46 executions, all naming
   `recorded.no-model-invoked`"_. The record holds **twelve**, and **eleven name
   `external.agent-supplied`** — a real external agent answering through the CLI.
   §10 told this session to read the record before trusting the paragraph; it was
   right, and D-5 carries the reason that actually stands.
3. **The reversible sentence contradicts the handoff's near-miss paragraph**, and
   D-15 says why the contradiction makes it stronger.
4. **A third publish fixture was added** — `supersededGrantPublishSnapshot` —
   because "not derivable from the payload" was an argument and is now a
   demonstration. The first shape tried, accepting the Case again after a
   **successful** publishing Run, is refused by the engine: a completed Case has
   nothing left to authorise. The half-failure ADR-0048 D-E names is the state
   that reaches it.
5. **The payload proof strips comments.** It absorbed two of its own fifteen
   fields through the comments explaining it, on the day it was written.
6. **`walkedProject` gained a Procedure parameter.** The assertion replacing
   `contains_model_reasoning` needs a step with execution facts, and the
   declared-test Procedure has none.
7. **The claims-check arms are anchored at eight sites for acts and six for
   routes**, not at the six stale ones. Two of the correct sites are
   **historical** — `development-loop.md` and the spec's §6 narrative say "three
   exact routes" and "one act" about **increment 25**, correctly — so a scan would
   have to call a true sentence false. That is assertion 6's difficulty with a
   second edge, and it is recorded in D-7 and in the currency register.
8. **One type-level directive was added, not zero**: the third preflight
   `readStudioRunStart`, which ADR-0062 D-6 claimed and no fixture compiled.
   Type-level fixtures **38 → 39**, in both documents that state the number.
   `actPreflightHoldsNoLock` became `caseActPreflightHoldsNoLock`.
9. **No engine scenario was earned, and the reasoning is recorded rather than
   the absence.** The candidate was a publish step's irreversibility on the
   packed artifact. It adds no ending: the consumer ladder's scenario `o` already
   proves on the packed artifact that the effect is `external-publication` and
   `reversible: false`, and what would be new is that a **sentence** made from
   that fact appears — which lane 5 asserts four times over rendered output, in
   both modes. The engine's closed step set has **no publish step at all**, so a
   scenario would mean a new step kind and a provider stub to prove something
   already proved. Endings stay where they are.
10. **The delegated slice is not the one the handoff named**, because that one was
    already built by checkpoint 5. See D-15.
11. **The delegated Run needed a new Procedure version**,
    `project.delegate-verify-scope-publish@1.6.0` — the same definition as 1.5.0
    with the Brief its delegation step loads. A `brief_ref` names a Brief by id
    and version, so a new slice is a new version.
12. **The publish credential is its own variable.** `CONTINUITY_GITHUB_TOKEN` is
    the tracker's; the publication port refuses it by name and demands
    `CONTINUITY_GITHUB_PUBLISH_TOKEN`. One invocation was refused before anything
    was spent, and nothing was published by it.
13. **This session interrupted its own delegated Run**, with a ten-minute tool
    timeout, after both Checks had passed and before the publish step. The
    continuation is what recovered it, and the recovery is the increment's one
    unplanned demonstration of ADR-0048.
14. **The ledger-shape claims were pre-stated three times, not twice**, because
    the first page-started attempt failed and its successor read a different
    shape.
15. **Three claims this session wrote were themselves copies, and its own
    adversarial pass caught all three.** The exception list's reason (deviation
    2); the phase section's effect and pull-request counts, which this
    increment's own delegated Run moved while the section sat written
    (D-8.12 — F8's mechanical half, repeating inside the increment that answers
    it); and a sentence calling a continuation "exercised for real rather than
    described" when the ledger already held two (D-15). None was visible to any
    instrument. That is the wide look's own §7 finding — the instruments see
    additions and deletions, never re-interpretations — arriving from the other
    side.

## Dated note, 2026-08-04 (increment 41, ADR-0064 D-8)

One number in this record carries no derivation. **Nothing above is rewritten**:
an ADR is appended to, and this note is the correction.

**D-10's "77 hand-written prose sentences under `apps/studio/src`" states no
method**, and neither the increment-41 design session nor the increment-41
implementation session could reproduce it — the design session tried four
readings and got none of them to 77. The number is load-bearing for nothing:
D-10's cut stands on its three reasons and not on its count, and the phase
section that carried it forward is replaced.

It is the same shape as **deviation 2 of this record**, where the handoff's "46
executions" was twelve — a count travelling between documents with nothing
behind it — and it is this increment's own law arriving one document further
back. Increment 41 states its own count **with** its method, which is the half
that was missing: **202 prose units under `apps/studio/src`**, by the rule in
`apps/studio/test-support/payload-reaches-a-rendering.test.ts`, which is also
the check that keeps the number true per file rather than remembered.
