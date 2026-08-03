# ADR-0060: The Procedure a Case's First Run Is Meant to Use

- Status: **Proposed** (2026-08-03, awaiting the increment-37 closing report)
- Date: 2026-08-03
- Scope: runtime increment 37 — **a Case's committed proposal may name the
  Procedure its first Run is meant to use, and the served page may then start
  that first Run.** One optional, human-authored field on two schemas; no
  inference anywhere; no new act, command, route, verb or port. Two contract
  moves, both purely additive: event envelope `0.12.0 → 0.13.0` and case
  inspection `0.1.0 → 0.2.0`.
- Stands on **ADR-0057 D-C** (the seventh served act, and the sentence that
  bounds a first Run — the bound this increment satisfies and does not waive),
  **ADR-0055 D-D and D-E** (the record proposes, the page echoes, the server
  re-derives; and the target shown whole on the screen when the choice is made),
  **ADR-0056 D-B** (increment 33 satisfying a structural cut rather than
  excepting it — the move this increment performs a second time), **ADR-0059
  deviation 9** (the limit met a second time and recorded rather than worked
  around), **ADR-0026 D-D** (what a human accepts cannot be a detail they have to
  ask for), and **ADR-0058 D-E** (the precedent that refuses a default). None is
  re-opened; **ADR-0057 D-E gains a dated note** (D-L).

## Context

The increment-37 design session of 2026-08-03 read the repository at the head of
the increment-36 branch and edited nothing, per its own brief; this record is
authored by the implementation session from that session's design outcomes, in
its first commit, together with the phase-section replacement.

**ADR-0057 D-C left a bound with its own cure written beside it**, and quoted in
full it is the whole starting point of this increment:

> **A first Run of a Case stays terminal, deliberately:** the record does not
> name which Procedure a first Run chooses — the line the snapshot derives for it
> is a template, `complete: false` — and the human's naming of the Procedure is
> §6 step 4's own human floor. A page that offered a Procedure choice would
> originate the act's substance in the browser. **Making a committed Case
> proposal name its intended Procedure would cure this honestly, and it is
> deliberately not admitted here** — it moves the case-proposal contract and
> changes what a person reviews when they open a Case, so it is its own decision
> on its own day, recorded here so it is not rediscovered as an oversight.

This is that day.

**The limit was met a second time, on the record, before it was lifted.**
ADR-0059 deviation 9 records increment 36's completing Run being started at a
terminal because the record could not propose a first one, and increment 35's
`run-ca394b31f522` for the same reason before it. Two increments in a row
touched the same bound and refused to manufacture a way around it. That is what
turns a limit into a decision rather than an irritation.

**And the design brief's premise is corrected here, on the record.**
`inc37-design.md` states that the honest sentence bounding a first Run "is not
written down anywhere". It is written down in four places, each of which is
currency work in this increment: `continuity-core-spec.md` §7 entry 12's row,
the spec's own "the honest limit" paragraph,
`deferral-and-build-order-status.md` entry 12's row, and the served page's own
footer in `apps/studio/src/App.tsx`. **The limit was named, in public, four
times** — which is precisely why lifting it is a decision and not a repair.

## D-A. The decision, and it is increment 33's move performed a second time

> **A Case's committed proposal may name the Procedure its first Run is meant to
> use.** The choice goes into a file a person authors and a person accepts; the
> page still offers no choice at all.

ADR-0033 cut Signal recording from the served page **structurally** — the page
would be constructing a domain payload — and increment 33 **satisfied the cut
rather than excepting it** (ADR-0056 D-B): the ask went into a committed envelope
file and the page sent only its identity. ADR-0057 D-C bounded a Case's first Run
for the same structural reason — _"a page that offered a Procedure choice would
originate the act's substance in the browser"_ — and this increment satisfies
that bound the same way.

**The reason for the bound is met, not waived.** After this increment the page
still originates nothing: it echoes an identity the record proposed, exactly as
it does for the other six acts. What changed is what the record can propose,
because a person wrote something down and another person accepted it.

## D-B. The field

`intended_procedure`, **optional**, on `case-proposal.schema.json` and on
`case.schema.json`:

```json
"intended_procedure": { "procedure_id": "project.increment-is-complete", "version": "1.2.0" }
```

Both sub-fields required when the object is present, `additionalProperties:
false`, `procedure_id` reusing `common.schema.json#/$defs/definition_id` and
`version` reusing `#/$defs/semantic_version`. **No `id@version` string and no new
string grammar** — the shape matches `completion_conditions[].checks[]`, which
already names a definition by id and version, and a product that already has one
way to name a definition does not acquire a second.

**No digest field, ever.** A digest would make this a pin, and it is not one: a
Procedure's digest is pinned by the Decision that accepted it, and pinning it
twice would create a second authority that could disagree with the first.

It sits beside `intended_outcome` and carries the same register: **an intention a
person wrote down and a person accepted.** A Case still has no Procedure; its
proposal carries the author's intended starting point.

## D-C. The rule the derivation follows, in one sentence

> **The authored intention proposes the first attempt only until the record has a
> fact of its own.**

`caseNextCommand`'s no-Run branch consults `intended_procedure`; every branch that
has a Run keeps consulting the latest Run and nothing else, exactly as before.

Two properties follow, and both are the reason the rule is stated this narrowly:
the field can never **accumulate** authority, and it can never **contradict** what
happened. A person who switches Procedures at a terminal is never argued with by a
file.

## D-D. When the line is complete, and the four states

The first-Run line is `complete: true` with `act: 'run-start'` exactly when **all
three** hold:

1. the Case names an `intended_procedure`;
2. that Procedure **resolves** at this revision **and is accepted at that exact
   version** in the freshly replayed ledger — the same `acceptedProcedures` the
   proposal derivations already read;
3. its definition declares **no `publish` step**.

Otherwise the template line stays printed under wording rule 14, and **its
sentence says which of the four states it is in**:

- **none named** — the sentence that already exists, kept: the record does not
  name which Procedure this Case's first Run chooses, so the line is a template;
- **named, does not resolve here** — the named Procedure is not in this project at
  this revision, so nothing can be bound to it. The register is
  `readStudioRunStart`'s existing "does not load here" refusal;
- **named, not accepted** — the Procedure exists and no Decision has accepted it at
  that version, so a Run bound to it would refuse; accepting it is a person's act;
- **named, publishes** — `runFromPageRefusal`'s existing sentence, unchanged and
  reused verbatim, composed in core beside every other publish sentence and never
  in the served module.

**None of the four may predict what somebody else's system would do.** The refusal
test pins the forbidden forms as absent exactly as ADR-0059 deviation 7 did: a test
that checks only the required words passes on a sentence that also predicts a
provider's answer.

## D-E. The server re-derives, and nothing new is added to do it

`readStudioRunStart`'s `fresh` branch: when the Case has **no** Run, the proposed
ref is the Case's own `intended_procedure`, and a request naming anything else is
refused with the existing "re-open the page and read the record as it is now"
sentence. The three conditions of D-D are re-asked freshly there, against a ledger
replayed at that moment.

**`startRunCommand` is unchanged.** No new parameter, no new capability member, no
new route, and no new field on `/run/start` — the four-field allowlist ADR-0057
deviation 3 records already carries `case_id` and `procedure_ref`, which is exactly
what a fresh attempt of a first Run needs. The endpoint that starts a Case's
seventh attempt and the endpoint that starts its first are the same endpoint,
receiving the same shape.

## D-F. What the acceptance owes its reader

ADR-0055 D-E's rule applied to a new target: **the target is shown whole on the
screen when the choice is made.**

The Case panel — and therefore the acceptance form, which already opens the
completion conditions under wording rule 13 — shows the intended Procedure whole:
id, version, whether it resolves, whether it is accepted and by which Decision,
`mutating`, and its **steps by executor**, reusing `StudioProposedProcedureStep`,
the shape the committed-Procedure panel already renders. The
**Case-proposal-awaiting-opening** panel shows it too, because opening copies it
into the ledger and that panel's own caption promises what opening copies.

**One sentence the form must carry, and it is load-bearing:** accepting a Case that
names a publishing Procedure **grants no publish**. The grant is still a separate,
deliberate `--may-publish` at a terminal, and nothing on this page can give one.
ADR-0026 D-D is the rule underneath it — what a human accepts cannot be a detail
they have to ask for — and the detail a reader would otherwise have to ask for here
is exactly the one that sounds like permission and is not.

## D-G. Which Decision authorises the choice

**The Case's acceptance Decision, and no other.** The floor does not move in
either direction: the Procedure was accepted by its own Decision, the Case by its
own, and what changes is that the **pairing is now visible to the person recording
the second one**.

The asymmetry is the design's best argument and is stated here plainly: today the
page proposes a pairing derived from a **fact** — the Procedure the latest Run
happened to use — and this proposes one derived from an **accepted intention**.
Increment 29's own distinction applies unchanged: a Profile's facts are a record
and its bindings are authority. **The new source is the better-grounded of the
two.**

**Are the author and the acceptor the same person?** The product does not know and
must not pretend to — the OS user boundary is the security model and `--actor` is a
display claim. It does not need to: it shows the acceptor everything the author
wrote before the Decision is recorded, which is the same answer it already gives
for the completion conditions, and those decide whether the Case is done at all — a
strictly larger authority than which Procedure runs first.

## D-H. What happens when the reference stops resolving

**Nothing is repaired, nothing is rewritten, and there is no migration.**

The Case record keeps what the author wrote, forever: it records an **intention**,
not a resolvable pointer, so it never becomes false. If the Procedure is deleted,
never accepted, or superseded, the derivation stops proposing, the printed
sentence says which of D-D's states it is in, and `startRunCommand` refuses if a
request somehow reaches it.

That is the price of not pinning, and it is the design's deliberate choice: a
pinned reference would have to be repaired, and repairing a record is the one thing
an append-only ledger may not do.

## D-I. Contract moves — exactly two, both purely additive

- **Event envelope `0.12.0 → 0.13.0`.** The new optional object is reachable from
  `envelope_case_opened`, which is version-ranged `0.4.0…0.12.0` — the same rule
  that fired at 0.7.0 through 0.12.0, for one branch this time. Nothing is retired
  or altered, so no shape freezes, `case-through-0-3` is untouched, every
  0.4.0–0.12.0 event stays valid and stays exactly what it was, and no ledger is
  converted;
- **Case inspection `0.1.0 → 0.2.0`.** Its `schema_version` is a `const`; the
  document's shape changes, so the const moves. Nothing decodes it back, so there
  is no decoder and no range.

`case-proposal.schema.json` carries no version and moves none.
`packages/contracts/src/runtime/studio-snapshot.ts` is a runtime type, not a
versioned contract, and changing it moves nothing — `pnpm contracts:check`
compares schemas to the generated module.

**`contracts:check` reports exactly these two moves, and the contract-version
table in `docs/architecture/current-architecture.md` §9 moves exactly two rows. A
third move of any kind is a design-level conflict and the session stops.**

## D-J. Budgets

- **No new public noun, CLI verb, event kind, Decision kind, reason code, exit
  code, application command, application query, port method, or route.**
- **Guards stay nineteen.** Nothing new is reached from the served surface — it has
  reached `startRunCommand` since increment 34 — so guard 16's claim sentence does
  **not** move and its import allowlist does not grow.
- **Wording rules stay nineteen.** Rules **13** and **14** are **amended in place**,
  each with the amendment's reason inside the rule (the standing precedent is rules
  7, 13 and 14 themselves): rule 13's "shown whole" list gains a Case's intended
  Procedure with its steps; rule 14's printed line survives exactly where the bound
  keeps it — a first Run in any of D-D's three refusing states, and any Run whose
  plan would publish.
- **Nothing enters or leaves the deferral ledger and no trigger's wording is
  rewritten.** What is lifted is a **deliberate bound** ADR-0057 D-C recorded with
  its own cure, not a deferred mechanism with a trigger. Entry 12's row gains a
  status sentence; entry 11's row does not move.
- Consumer assertions **non-decreasing** from the count lane 4 reports at the
  baseline; runner-arc branches **seven**, any move said and explained. New
  scenarios enter through the declarative engine (guard 19), whose bespoke list
  stays at **41** or shrinks.
- Demo endings move only if a scenario earns it, recorded either way.

## D-K. What the record gains, independent of any control

This is the answer to _"is this a control wearing a schema's clothes?"_.

A Case has always recorded **what done means**, **who asked**, and **what
happened**, and has never recorded **how its author meant it to be carried out**.
For any Case somebody other than its author will carry — a delegated worker, a
schedule, a colleague, a later session — that intention lives outside the product
today: in a handoff file, in a chat message, in somebody's head.

**The honest test the design applied:** the field would be worth writing on a
project that never opens Studio at all, because `continuity inspect case --format
json` would answer a question it cannot answer today. It passes that test. The
control is a consequence, not the point.

## D-L. One dated note, and one premise corrected

**ADR-0057 D-E gains a dated note and nothing in it is rewritten.** Its
honest-limit sentence — _"…open and accept every Case, and start and continue the
work — any Run whose plan performs no provider write"_ — omits the first-Run
clause that D-C, three sections above it, had just established. The spec's own
entry-12 row, written by the same session, carries the clause correctly. The note
records the omission and points at where the correct sentence lives. Same shape as
increment 36's note on ADR-0058 D-N.

**The design brief's premise is corrected in the Context section above**, on the
record rather than in passing: the honest limit was written down in four places,
not none.

## Cuts, by name

1. **No publish from the page, ever.** ADR-0057 D-C's refusal stands verbatim: a
   Run whose resolved plan publishes is refused from the served surface by name,
   before any lock, whatever the grant's standing. The publish-grant trigger is
   unfired and is not this increment's to fire.
2. **No inference of any kind.** The field is written or it is absent. Nothing is
   defaulted, guessed from the Case's Checks, copied from a similar Case, or
   filled in because exactly one Procedure happens to exist. ADR-0058 D-E is the
   precedent that refuses it: reading a choice out of surrounding evidence puts a
   guess into the authority register.
3. **No `--procedure` flag on `case open`'s single-condition flag form.** The
   intention is authored in a reviewed, committed file or not at all. Stated here
   as a bound rather than left to be discovered.
4. **No validation of the reference at open time beyond its shape.** Opening is
   authorship; a Procedure may be accepted after a Case is opened. The derivation
   is the gate, not the command.
5. **No base-branch work.** ADR-0059 is settled; ADR-0036 D-A cut 1 stays cut with
   no trigger.
6. **No binding selection, no publish grant from the page, no live updates** —
   each keeps its own trigger, unchanged.
7. **No digest on the field.** D-B's reason: a digest would make it a pin, and a
   second pin is a second authority.

## Invariants

**Invariant 4 is unmoved and is the one to be careful about.** The Case's
acceptance Decision is what authorises the pairing (D-G); the page grants nothing
and spends nothing; a publishing Run is still refused from that surface by name.
**Invariant 2** structurally on the endpoint: it can only echo an act the record
proposed. **Invariant 6** is unchanged and load-bearing — the declared Checks
decide, and a Case's intended Procedure decides nothing about them. **Invariants 1
and 3** through the paperwork. **Invariant 5** is exercised only if a real act
produces a continuation; the planned acts do not, so this record says so rather
than implying it. **Invariant 8 is not exercised** unless a Profile move proves
needed.

**Invariant 7 is not exercised and has never been demonstrated; no report may
present it as exercised.** Nothing in the product observes a merge, and entry 19's
trigger is unfired and not owner-fireable.

## D-M. What the acts did (implementation session, 2026-08-03)

**The paperwork, from a real browser against the served page**, each act
deliberate and once, with the built artefact serving this repository: Signal
`sig-a7f5fc8cbbd6` recorded from the committed envelope
`.continuity/signals/increment-37.signal.json` (no Decision — capture is not
judgment); Brief `project.increment-37@1.0.0` accepted (`dec-acd2e92f337c`);
Case `case-4a35c53f4e86` opened from that Signal with **eleven** completion
conditions (no Decision — opening is authorship) and accepted
(`dec-2e73d3517156`, reason `outcome-agreed`).

**The proposal panel showed the intended Procedure whole before the opening**,
which is D-F working on the real record:
`project.increment-is-complete@1.1.0`, loads here, committed in this project,
accepted by `dec-5bd9abcb2830`, does not mutate, plan performs no provider
write, four steps on the screen.

**Two refusals along the way, both the product working.** The page refused the
opening once — the proposal's digest had moved under it, because the file was
edited after that page was generated — and said so instead of acting on what it
had read. And the conditions the proposal was drafted from still named ADR-0059;
they were rewritten to name what this increment decides before anybody was asked
to accept them.

### The real act — a Case's first Run, started from the page

After the acceptance the page showed a **control**, not a template: _"Start the
fresh attempt the record proposes"_, with the sentence _"A first Run, bound to
`project.increment-is-complete@1.1.0` — the Procedure this Case's committed
proposal named, read as an intention its author wrote down and a person accepted
with the Case"_, and a button reading **"Start this Run"**.

One click started `run-dc47393157e9`, attempt 1. The 303 landed when
`run.started` was durable and the Run proceeded in the serving process. The
serving terminal printed two lines: the start, and _"Run run-dc47393157e9 ended:
execution succeeded, verification passed."_ **Eleven of eleven completion
conditions passed with Proof**, twelve Check results, and the grounding Check
read the five submitted citations verbatim in the declared report. The Case is
complete on the record. A later page load — a navigation a person caused —
showed 1154 recorded events, 43 Runs, and two things awaiting a person.

**Every increment before this one reached this point with a template and a line
to type.** ADR-0059 deviation 9 recorded the limit being met and refused to work
around it; increment 35's `run-ca394b31f522` met the same one before that. What
changed is not that the page gained a permission — it is that the record gained
a fact, put there by a person in a reviewed file.

### The delegated, publishing Run

**Attempt 1 failed on the boundary, and the boundary was this session**
(`run-4070225b5f71`, exit 1). The worker did the work; the runner then observed
that this repository's own working tree had changed while the Run was in flight
— 0 changed paths before, 1 after, `.continuity/` excluded — because the session
appended to this record while waiting. The product failed the Run on the
observation, which is right: workspace isolation is a label rather than a
boundary, nothing prevented the edit, and failing is what makes it visible.
Nothing was published, and the grant stayed standing and unspent.

**Attempt 2 published** (`run-76c8dead9c6c`, exit 0). The delegated ask is the
owner's standing direction applied to what the page prints where it could print
links: a Run's Case id and a Case's Run ids, as text a person copies and
searches for by hand. The worker's change is 3 files, +18 −5, all under
`apps/studio/src/`; both declared readings went to `ok`, and the scope Check
passed on the runner's own three-path list. The publish step pushed
`refs/heads/continuity/candidate/run-76c8dead9c6c` — `be7ae8bb161e`, read back
from the provider — and opened **pull request #4** against `main`. The Case is
complete: every declared Check passed with Proof.

**The base-branch observation, measured and not predicted.** The provider
reported `396244fc28b9` at `main`, that revision does not contain the candidate,
and **29 commits already in this repository travel with it — no Check judged any
of them.** Counting them is not verifying them.

**The honest close on that Run**, in the words this record must not soften: it
says `anthropic.claude-sonnet` at `high` effort was **requested**, and that
`claude-sonnet-5` is what the runner put in the worker's environment. It does
not say the worker ran on it. **Nothing anywhere says what ran.**

### What the acts prove, and what they do not

The control existed because three conditions held and the server re-derived all
three freshly before starting anything. What is **not** proven, and no report
may imply otherwise: that the page originates a Procedure choice. It does not,
and there is no field through which one could arrive.

## Mechanical deviations (implementation session, 2026-08-03)

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **The branch starts at `3ea4914`, not `2cbd869`.** The handoff named the head
   of the increment-36 branch and gave a revision; the head had moved by one
   commit before this session started — entry 21, filed on the owner's own
   explicit decision of 2026-08-03. Branching from the named revision would have
   dropped his decision, so the branch starts at the head the handoff described
   rather than the revision it quoted.
2. **Deferral entries are twenty-one, not twenty.** D-J's budget says the ledger
   does not move in this increment, and it did not. The count it inherited was
   already one higher for the same reason as deviation 1.
3. **`project.increment-is-complete` needed no new version, and got none.**
   Checkpoint 10 asked for `@1.2.0`, "byte-identical to `@1.1.0` apart from its
   `brief_ref`" — but that Procedure has no `brief_ref` and names no Brief. The
   reason quoted for it (a Procedure pins its Brief by id **and** version, so a
   new Brief cannot travel through an old Procedure) belongs to the **delegating**
   Procedure, and it fired there: `project.delegate-verify-scope-publish@1.3.0`.
   A version identical in every byte but its own number would have recorded no
   change.
4. **The page's sentence for "named, publishes" is `RUN_START_PUBLISHES_NOTE`,
   not `runFromPageRefusal`.** D-D names the latter; ADR-0057 deviation 4
   established the register split — a command's refusal in `publication.ts`, a
   page's printed note in `studio.ts`. Both are composed in core and never in the
   served module, which is the property D-D protects. `runFromPageRefusal` is
   reused verbatim where it belongs: at the endpoint.
5. **The endpoint answers "does not load here" for both non-resolving states.**
   The page distinguishes "committed here and accepted by nobody" from "not in
   this project at all" because it already gathers the committed artefacts; the
   endpoint does not gather them, and a refusal's job is to refuse rather than to
   advise. For a project Procedure the two collapse anyway: a definition loads
   only while a Decision has accepted its exact bytes.
6. **Two inputs became one each.** `acceptedProcedureKeys` (a list of keys)
   became `acceptedProcedures` (the acceptance facts), because a panel needs the
   Decision and a filter needs only the key; and `procedurePublishes` (a boolean
   per ref) became `procedureDefinitions` (the resolved definitions), because the
   shown-whole rule needs the steps and the publish answer is derived from them
   in one place. Neither is a contract.
7. **The delegated ask is not the one the handoff sketched, and the handoff was
   out of date — the second time in two increments.** It named the Runs view as
   "the one view the earlier passes did not reach"; verified at this revision,
   the Runs view already derives its active and finished groups and already sorts
   newest first. What it lacks, in both directions, is the **link**: a Run prints
   its Case id and a Case prints its Run ids, as text. That is the ask taken, and
   it is the same class as ADR-0059 deviation 4 — which the handoff itself warned
   about, in its own words.
8. **The served capability sentence was stale in a place no check reads.** The
   CLI's own `--serve` banner prints `SERVED_SURFACE_CANNOT`, which said the page
   cannot start a first Run "whose Procedure a person names at a terminal". Found
   by serving the page, not by a check. It now says what it always meant: the page
   cannot start a first Run whose Procedure **no committed Case proposal named**.
9. **A defect in this increment's own code, found on this repository's record.**
   The snapshot resolved definitions from two sources — every Run's Procedure and
   every **opened** Case's intention — and a committed proposal names one before
   any Case has been opened from it. So the panel whose whole job is to show the
   target reported "does not load at this revision" about a definition that loads
   perfectly, at exactly the moment a person is deciding whether to open the Case.
   Three sources are asked now, with a proof that was red without the fix.
10. **The first delegated publishing Run refused at exit 2, and it was increment
    36's own preflight.** Started from the increment branch, which this product
    may not push and the provider does not hold. The refusal is correct, the
    remedy is the loop's own ritual — fast-forward `main` locally and start the
    Run from there — and `inc38-design.md` carries the ritual as something for the
    next design session to rule on.
11. **Attempt 1 of the delegated Run failed on the boundary observation, and the
    boundary was this session.** The worker did the work; the runner then observed
    that this repository's working tree had changed while the Run was in flight —
    0 changed paths before, 1 after — because the session appended to the ADR
    while waiting. The product failed the Run on the observation, which is right:
    workspace isolation is a label rather than a boundary, nothing prevented the
    edit, and failing is what makes it visible. **A session may not touch the tree
    while a delegated Run is running**, and the observation covers the consumer's
    whole repository rather than the workspace the worker was given.
12. **The e2e screenshot was told where to look, a second time** (the correction
    slot, reported under its own heading in the closing report). The Signals
    region renders a committed envelope proposal **after** the held-back
    disclosure, so the moment this repository's tree held an unrecorded envelope,
    the top-level article count became non-zero while the first article in
    document order was still inside a closed `<details>`. Choosing by document
    order is what broke, in increment 36 and again here; the two locators are now
    the same locator.
