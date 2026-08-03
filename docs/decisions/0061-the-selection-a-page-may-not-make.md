# ADR-0061: The Selection a Page May Not Make, and the Drift It Never Showed

- Status: **Proposed** (2026-08-03, awaiting the increment-38 closing report)
- Date: 2026-08-03
- Scope: runtime increment 38 — **a binding selection is refused from the served
  page**, permanently for the values a person would type and with a named
  trigger for the ones that would be chosen from a closed set; and **the state
  that refusal makes visible gets built** — a deterministic rescan that
  **refuses** is a diff, and the Studio was showing none of it. **Zero contract
  moves.** No new act, command, route, verb, port, noun or reason code.
- Stands on **ADR-0055 D-D** (the record proposes, the page echoes, the server
  re-derives — clauses 1 and 2 are what decide the refusal), **ADR-0033** (the
  four cut acts and their triggers — binding selection is not among them, which
  is D-5's finding), **ADR-0029 D-A** and **spec §4.3** (a Profile's facts are a
  record and its bindings are authority), **ADR-0058 D-E** and **ADR-0060 cut 2**
  (the two earlier refusals of the shape this record makes a third time),
  **ADR-0036** (observe and say so) and **ADR-0059** (refuse and name),
  **ADR-0034 D-L** (a definition that does not load here is a fact about the
  project, not an error — the treatment the Procedure got and the Profile did
  not), and **ADR-0037 D-D** (wording rule 18, and why a refused scan has no
  register to sort). None is re-opened.

## Context

The increment-38 design session of 2026-08-03 read the repository at the head of
the increment-37 branch and edited nothing, per its own brief; this record is
authored by the implementation session from that session's design outcomes, in
its first commit, together with the phase-section replacement.

**The question this increment was handed** was whether a reviewed selection — a
test script, a bound command, a timeout, an environment allowlist, a delegated
worker's tier and effort — can be made on a surface that has no keyboard for it.
The answer is **no**, three times over and for three different reasons, and the
argument is D-1 through D-5.

**Refusing it produced the increment's code.** Asking what the page _may_ say
about a binding it may not cure turned up a state where it says nothing at all:
when the deterministic rescan **refuses**, `deriveProfileRescan` collapses the
refusal into the same `null` that means "no change", and the Studio — in both
modes — shows the accepted Profile as though all were well. The CLI says it in
full, the contract's own schema describes the property, and three lines below
the silent `null` the same file carries the opposite rule for a Procedure. That
is D-6 and D-7.

The two halves are one subject: **what a page may say, and may not do, about a
binding.** The page's answer to a binding problem it may not cure is to say it
exactly — which is what it did not do.

## D-1. The rule, in one sentence

> **The record proposes the act, and the page chooses within it from a set the
> payload carried.** Both halves, or the page originates.

This is not new law. It is ADR-0055 D-D clauses 1 and 2 stated as one sentence,
written here as a numbered decision because **three increments have now needed
it and each re-derived it from the same paragraph** — increment 32 for the
reason code, increment 33 for the Signal a Case answers, increment 37 for the
Procedure a first Run uses.

Clause 1 is the one that decides this increment: the reason code was always a
choice _within_ a proposed act, and so is the Signal a Case answers — _"chosen
from the record's own open Signals and **never typed**"_ (D-D clause 2, shipped
since increment 32). A control with no proposed act behind it is the page
inventing the intention, whatever its input widget looks like.

## D-2. The three parts, and their three answers

The parts do not have the same answer, and collapsing them into one refusal
would hide which argument is load-bearing where.

### (a) The values that would be typed — refused permanently, with no trigger

`--command-timeout`, `--command-output-bytes`, `--command-env`, and
`--worker-model-justification`.

They fail **clause 1**: no state of the record ever forces a _particular_
number, a _particular_ variable list, or a _particular_ sentence, so the act is
never proposed, and a control offering one would be the page inventing the
intention. They fail **clause 2** as well: there is no set to choose from.

**One near-miss, stated so a later session does not think it found a loophole.**
The ledger **does** hold every superseded Profile's own canonical bytes
(ADR-0024 D-F), so _"the timeout a previous acceptance held"_ **is** a closed set
the record carries, and a select over it would satisfy clause 2 honestly. It is
still refused, and the reason is **clause 1 rather than clause 2**: wanting an
old value back is an intention nobody wrote down. An argument that only works
because nobody thought of the counter-example is not an argument.

### (b) The selections that would be chosen from a closed set — refused now, cut with a trigger

`--test-script` and `--bind-command` name scripts the project's own
`package.json` declares; `--worker-model` and `--worker-effort` name a tier and
an effort the shipped Model Catalog declares.

All four **satisfy clause 2**: the set is real, it is read server-side, and the
browser would send one identity. All four **fail clause 1 today**: nothing in the
record proposes a rebinding. A rescan that proposes no change proposes no
change; offering a "rebind" control beside it is the derivation inventing work,
which ADR-0055 D-D clause 1 forbids in as many words.

There is exactly **one** state in which clause 1 would hold, and it is named here
rather than left to be rediscovered: **the accepted binding stops resolving** —
the project deletes the script the accepted Profile binds, the scanner refuses,
and the record then proposes exactly one class of cure, with an enumerable
candidate set. That state is the trigger:

> **the first operator who must rebind a binding the project's declaration no
> longer declares, without a terminal.**

It has **not fired.** No repository has reached the drift state — not this one,
not the testbed — and the spec's own anti-ratchet rule gives no credit for
adding a mechanism before it has been needed.

**This is a cut with a trigger inside an ADR, exactly as ADR-0033's four were.
It is not a deferral-ledger entry, and the ledger stays at twenty-one.** A
session that counts entries after reading this record counts twenty-one.

### (c) The worker declaration is refused a third time, for its own reason

A tier is a closed set and an effort is a closed set, so (b)'s argument would
seem to be the whole story. It is not.

**A worker declaration is all three or none, and the third is prose.** A page
that re-tiered a binding while carrying the accepted justification forward would
record a reason **written about a different tier** — a false record, of exactly
the kind wording rule 19 exists to prevent.

> **You cannot carry a reason across a change of the thing it was a reason for.**

That is the third refusal of a shape this repository has now made three times:
**ADR-0058 D-E** refused inferring a model from a script string (_"firing that
here would put a guess into the authority register — the one register that must
never carry one"_), and **ADR-0060 cut 2** refused defaulting an intention
(_"reading a choice out of surrounding evidence puts a guess into the authority
register"_). The design brief predicted a third and asked that it be stated
rather than assumed. It is stated, and both predecessors are named.

## D-3. The two halves of a Profile acceptance are one act

A Profile holds facts (a **record**) and bindings (**authority**), and the two
carry different consequences (ADR-0029 D-A, spec §4.3, wording rule 18). The
design brief asked whether that difference makes a Profile acceptance **two**
acts. **It does not**, and the reasons are four:

1. **A Profile is one deterministic scan's output, under one digest.** Accepting
   half a diff would write a document no scan ever produced, and the honest
   no-op — `!diff.changed`, decided by content — would become unreachable: the
   unaccepted half would be proposed forever.
2. **A Decision names a target**, and the target is the Profile. Two Decisions
   over one document is the `CaseSpecRevision` shape §7 entry 3 keeps cut.
3. **The page already accepts binding diffs, and has since increment 32.** A
   project that edits its `test` script's argv moves a binding with nobody typing
   anything, and the served page accepts it under rule 18's sentence. Splitting
   the act would **remove** a shipped capability, not add one.
4. **The register difference is already carried where it belongs** — in what the
   review _says_ (`PROFILE_REGISTER_NOTE`, wording rule 18), not in how many
   Decisions are recorded.

> **The register distinction is about what a person must understand, not about
> what a person must separately approve.**

## D-4. Two files refused by name

Increments 33 and 37 each satisfied a structural cut by moving a human intention
into a **committed file the product already read** — a Signal envelope, a Case
proposal. The design brief asked whether the same move is available here, so the
page could echo an identity rather than originate a value. **It is not**, and
two candidates are refused by name so that a later session does not propose
either as new:

- **a committed selections file** (`.continuity/scan-options.json`, or any
  equivalent). It would be a **second authority over what a Run executes**,
  parallel to `profile.json` and pinned to no Decision. The move increments 33
  and 37 made was into a file the product **already read**; here there is no such
  file, and inventing one is the thing the design brief warned against — the
  cure would be a new authority rather than a new input device;
- **a Continuity block in the project's own `package.json`.** It reads as the
  natural home — the argv already comes from there — and it is the **worse** of
  the two. **A bound the bounded thing declares is not a bound.** The timeout and
  the environment allowlist exist to constrain the project's own declared script;
  a delegated worker whose Run may edit `package.json` would be proposing the
  bounds on itself. Human review still stands between, and that is not the point:
  the **asymmetry the bound exists for** would be gone.

Both refused with no trigger.

## D-5. The trigger ruling, and one premise corrected

The design brief said entry 11's binding-selection cut "has its own trigger" and
asked this session to rule on firing it. **There is no such trigger, nothing is
fired, and the brief's premise is corrected here, on the record.**

- **ADR-0033's carried-forward list names four cut acts with their triggers** —
  starting a Run, granting a publish, accepting an artefact, and recording a
  Signal (that one cut _structurally_, with no trigger). **Binding selection is
  not among them.**
- It was cut in **ADR-0055 D-D**, structurally, in that record's own words:
  _"A form that composes a Profile is a page constructing a domain payload, and
  that is the cut, not the transport."_
- The status index's entry-12 row already carries the correct hedge — the four
  remaining terminal things stand "each on its own unfired trigger **or**
  deliberate bound" — and **binding selection is on the bound side.**

So: **nothing enters or leaves the deferral ledger, no trigger's wording is
rewritten, and deferral entries stay twenty-one.**

The correction is recorded rather than quietly fixed because of where the claim
came from: the brief was written by the **increment-37 implementation session**,
and its claim was not checked against ADR-0033. That is the same class of drift
the currency register exists to catch — a citation drifting from its source
(`deferral-and-build-order-status.md` §3 item 2, the entry-6 truncation) — and it
is the second time a design brief's premise has been corrected by the session it
briefed (ADR-0060's context is the first).

## D-6. The state the refusal makes visible — and it is a real defect

`packages/core/src/application/studio.ts`, `deriveProfileRescan`, before this
increment:

```ts
if (preview.proposal === null || preview.diff === null || !preview.diff.changed) return null;
```

`preview.proposal === null` happens on exactly one condition: **the
deterministic scan refused**, because the project's declaration has drifted away
from the accepted Profile. On that condition the Studio snapshot carried
**nothing**, and the page — in both modes — showed the accepted Profile as though
all were well.

**Three independent records say that is wrong:**

- **the CLI already says it in full.** `render.ts`'s
  `proposal === null || diff.scanRefusal !== undefined` branch prints the
  refusal, the sentence _"this mismatch is the diff"_, and the cure;
- **the contract says it.** `profile-diff.schema.json`'s `scan_refusal`
  description: _"The refusal is quoted as the diff the human must resolve; a
  rescan never throws where the declaration has drifted away from the profile."_
  A property the schema describes was rendered by one surface and dropped by the
  other;
- **the file itself says it, three lines below.** `resolveProcedures` carries the
  opposite rule for a Procedure: _"keeping 'does not load here' as an answer
  rather than an error (ADR-0034 D-L): this is a read-only page, and a drifted or
  absent definition is a fact about the project it must be able to show."_ **The
  Profile did not get the treatment the Procedure got.**

**The harm, exactly, and not inflated.** The accepted `profile.json` still
loads — its bytes still match the digest its acceptance pinned. What has drifted
is the **project's own declaration**, so `continuity init` refuses, and a Run of
any Procedure naming that binding runs a script the project no longer declares.
The page said none of it. It is **not** true that the Profile fails to load, and
no surface and no record may say so.

**Invariant 8 is what this exercises**, in the half increment 35 did not touch.
Increment 35 exercised the **change** half on this repository for the first time
(ADR-0058: a binding gained a worker declaration, accepted through a
`profile-change` Decision). This increment exercises the **propose** half —
_"Rescans propose diffs; they never silently rewrite accepted configuration"_ —
because **a refusal is a diff**, and one of the two surfaces was not showing it.

## D-7. What the panel says, and the blank in the line

Three properties, each with its own fail-first proof.

1. **It exists exactly when the deterministic rescan refused.** A third state
   beside the two that existed: "no change" (silent, and correct — the derivation
   invents no work) and "a rescan proposes changes" (the existing panel, with its
   acceptance control). `deriveProfileRescan`'s return type stops being
   `T | null` and becomes a small internal union; **nothing public moves**, and
   no schema exists to move.
2. **It quotes the scanner's refusal verbatim** from `ProfileDiff.scan_refusal`
   and adds nothing to it. It does **not** carry rule 18's register sentence,
   because `profileRegisterLines` already returns `[]` on a refusal for a stated
   reason — _"a refused scan has no diff to sort into registers: the mismatch
   itself is what the render reports"_ — and the page must not invent one. That
   function's decision is reused, not restated.
3. **It prints the terminal line under rule 14, with the reason, and the line
   has a blank in it.** `continuity init --accept --reason <reason-code>
--test-script <name>` — and **the blank is exactly what a browser may not
   fill.** It is labelled a template and not a command to copy, on the same
   `complete: false` footing the existing `CommandLine` component already
   renders; the precedent is `CASE_PROPOSAL_NO_SIGNAL_NOTE`, which does exactly
   this for the same reason. **No control, in either mode.**

That third property is the increment's own proof of its own refusal, on its own
page: **the one thing the page cannot do about a binding is the one thing this
panel needs a person for, and it says so in the shape of the line it prints.**

**One property that comes free and is worth asserting: this is the first panel
that is identical in both modes by construction**, because it offers nothing.
Lane 5's standing rule — the file-mode page has no form for any act the served
mode offers — is untouched, and the reason it is untouched is that no form is
added anywhere.

**Not extended to a Procedure or a Brief that does not load.** Those already have
their own handling (`resolveProcedures`), and widening is scope growth.

## D-8. Contract moves: zero

Everything this increment needs is already on the record:

- `scan_refusal` is a `ProfileDiff` property today, at `0.2.0`, with a
  description that already says what it is for;
- the **Studio snapshot has no schema** — its trigger (a second consumer outside
  this repository) stands unfired, decided in ADR-0033 and unchanged — so the
  panel's shape is an internal TypeScript interface and moves no version;
- no event, Project Profile, case-inspection, signal-inspection or
  run-explanation shape moves.

`pnpm contracts:check` reports **no move**, and the contract-version table in
`docs/architecture/current-architecture.md` §9 moves **no row**. Any move of any
kind would have been a design-level conflict.

## D-9. Budgets

- **guards stay nineteen.** Nothing new is reached from the served surface: no
  new act, no new endpoint, no new field on any endpoint's allowlist, no new
  import in the served module. Guard 16's claim sentence does not move and its
  allowlist does not grow. Guard 15's claim — the bundle constructs no domain
  payload — is _strengthened_ by this increment and moves not at all;
- **wording rules stay nineteen**, with **rule 14 amended in place**: its body
  enumerated the two families whose lines stay printed — a publish grant and a
  Run start — and a Profile rebinding is a third. The amendment's reason is
  inside the rule, exactly as increments 34 and 37 wrote theirs. **No twentieth
  rule**, and the reason is argued by name rather than assumed: rule 14's own
  last sentence (_"An incomplete line never becomes a control, whatever else is
  true of it"_) already holds the template property, and rule 18 already governs
  what a Profile review may say — including, in `profileRegisterLines`' own
  decision, what it must **not** say when there is no diff to sort. ADR-0058 D-H
  and ADR-0059 D-F are the precedents for finding that a rule already covers a
  new surface and recording the finding rather than the addition;
- **no new public noun, CLI verb, event kind, Decision kind, reason code, exit
  code, application command, application query, port method, or route**;
- **nothing enters or leaves the deferral ledger** (D-5), and no trigger's
  wording is rewritten;
- **consumer assertions non-decreasing**, and `pnpm test:runner-arc`'s branch
  count reported;
- **the new scenario enters through the declarative engine** (guard 19), so the
  bespoke backlog does not move;
- **the apparatus-cost line** is in the closing report
  (`development-loop.md` §"Standing decisions" 5.4).

## D-10. The base branch: the loop's ritual, not the product's business

**Decided, and recorded either way, as the design brief asked.**

Every delegated publishing Run of the last five increments has been started from
`main` after a local fast-forward, because the base branch is the branch HEAD is
on and the provider does not hold the increment branch. Increment 37 hit the
increment-36 preflight refusal for real and recorded it.

**Nothing in the product changes.** The refusal is correct; the constraint is
this repository's own, not a consumer's. A consumer working on a feature branch
pushes that branch and the preflight passes. This repository's increment branch
is **deliberately never pushed** — one of the eleven self-hosting facts asserts
it has no upstream and no tag at its head — so `main` is the only base the
provider holds, and the fast-forward is how a session gets there. **That is a
self-hosting ritual, not a product gap.**

- **ADR-0059 cut 1** (a configurable base branch, refused permanently with no
  trigger) **stays cut**;
- **ADR-0036 D-A cut 1** (the base branch being _behind_) **stays cut**;
- no new flag, no new observation, no new refusal, no new sentence on any
  surface.

What this increment does is **write the ritual down where the ritual lives**: two
sentences in `docs/engineering/development-loop.md`'s "Implementation sessions"
section, so the next session performs it deliberately instead of rediscovering
the refusal.

## D-11. Invariant 7, and the question that was not answered

**Fabio has not answered the closing question increment 37 put to him.** His only
input to the increment-38 design session was the line that started it. The design
brief's conditional therefore did not fire, the brief stood as written, and **the
question is not asked again.**

Invariant 7 is **not exercised and has never been demonstrated.** §7 entry 19's
trigger is unfired and **not owner-fireable**; a deferral entry retires only on
his explicit decision (`development-loop.md` §"Standing decisions" 5.3). No
report may present invariant 7 as exercised.

## D-12. Cuts, by name

1. **A binding selection on any browser surface, in any form** — no select, no
   number field, no free text, no "rebind" control. Refused **permanently and
   with no trigger** for the typed values (D-2a) and for the worker declaration
   (D-2c); **cut with the trigger D-2(b) words** for the closed-set selections,
   which has not fired.
2. **The forced-rebinding cure itself.** Cut with that same trigger. Building it
   in this increment would have contradicted this record.
3. **A committed selections file, and a Continuity block in the project's own
   `package.json`.** Both refused by name, with no trigger (D-4).
4. **Splitting a Profile acceptance into two acts.** Refused, with four reasons
   (D-3).
5. **The publish grant from the page.** Its trigger — entry 11's authentication
   story gaining a factor the OS user boundary does not already provide — is
   unfired and is not this increment's to fire.
6. **Any Run that publishes, from any browser.** ADR-0057 D-C stands verbatim.
7. **A configurable base branch** (D-10), and refusing on the base branch being
   behind. Both stay cut, with no trigger.
8. **Inference or defaulting of any kind.**
9. **Any widening of the drift panel beyond the Profile** (D-7).
10. **A twentieth guard and a twentieth wording rule.** Both refused with the
    reason recorded rather than assumed (D-9).

## Invariants

**Invariant 8 is the one this increment exercises**, in its **propose** half: a
rescan that **refuses** is a diff, and one surface was not showing it. Its
**change** half was last exercised in increment 35 (ADR-0058) and is not
exercised here — no Profile moves, and `rescan-proposes-no-change` stays green.

**Invariant 4 is unmoved**, and it is the one to be careful about. Nothing new is
granted, offered or spent from a browser; the increment's whole first half is a
refusal to widen it. **Invariant 2** structurally on the endpoints, unchanged:
the server can only echo an act the record proposed, and this increment adds no
act. **Invariants 1 and 3** through the paperwork. **Invariant 6** is unchanged:
the declared Checks decide. **Invariant 5** is exercised only if a real act
produces a continuation; the planned acts do not.

**Invariant 7 is not exercised and has never been demonstrated; no report may
present it as exercised** (D-11).
