# Increment 38 — the selection a page may not make, and the drift it never showed

The design record is ADR-0061, and this Brief condenses it: what the increment
is for, what it must not do, and what done means.

## What it is for

**Two halves, and the first is a refusal.**

1. **A binding selection is refused from the served page** — permanently for the
   values a person would type, and with a named trigger for the ones that would
   be chosen from a closed set (D-2).
2. **The state that refusal makes visible gets built.** When the deterministic
   rescan **refuses**, the Studio showed nothing at all, in either mode (D-6).

The two halves are one subject: **what a page may say, and may not do, about a
binding.** The page's answer to a binding problem it may not cure is to say it
exactly.

## The rule, in one sentence

**The record proposes the act, and the page chooses within it from a set the
payload carried** (D-1). Both halves, or the page originates.

It is not new law: it is ADR-0055 D-D clauses 1 and 2 stated once, because three
increments have now re-derived it from the same paragraph — increment 32 for the
reason code, increment 33 for the Signal a Case answers, increment 37 for the
Procedure a first Run uses.

## The three parts, and their three answers

**(a) The values that would be typed — refused permanently, with no trigger.**
`--command-timeout`, `--command-output-bytes`, `--command-env` and
`--worker-model-justification` fail clause 1: no state of the record ever forces
a particular number, list or sentence. They fail clause 2 too: there is no set to
choose from. The near-miss is written down rather than left to be found — the
ledger really does hold every superseded Profile's own canonical bytes, so "the
timeout a previous acceptance held" is a closed set — and it is still refused,
because wanting an old value back is an intention nobody wrote down.

**(b) The closed-set selections — refused now, cut with a trigger that has not
fired.** `--test-script`, `--bind-command`, `--worker-model` and
`--worker-effort` satisfy clause 2 and fail clause 1: **nothing in the record
proposes a rebinding.** The one state in which clause 1 would hold is named:
_the first operator who must rebind a binding the project's declaration no
longer declares, without a terminal._ That is a cut inside an ADR, exactly as
ADR-0033's four were, and **not** a deferral-ledger entry.

**(c) The worker declaration, refused a third time for its own reason.** It is
all three or none, and the third is prose: **you cannot carry a reason across a
change of the thing it was a reason for.** ADR-0058 D-E and ADR-0060 cut 2 are
the two predecessors, and both are named.

## What is not split, and what is not invented

A Profile acceptance stays **one act** (D-3), for four reasons; the register
distinction is about what a person must **understand**, not about what a person
must separately **approve**. Two candidate files are refused by name (D-4) — a
committed selections file, and a Continuity block in the project's own
`package.json`: **a bound the bounded thing declares is not a bound.**

## The trigger ruling

There is **no** binding-selection trigger (D-5). It was cut structurally in
ADR-0055 D-D and is not among ADR-0033's four cut acts. Nothing enters or leaves
the deferral ledger, no trigger's wording is rewritten, and entries stay
twenty-one.

## The state the refusal made visible

`deriveProfileRescan` collapsed a **refused** scan into the same `null` that
means "no change", so the page showed the accepted Profile as though all were
well — while the CLI printed the refusal in full, `profile-diff.schema.json`
described the property in its own words, and the same file three lines below
carried the opposite rule for a Procedure (D-6).

The panel quotes the refusal verbatim and adds nothing; carries **no** rule-18
register sentence, because a refused scan has no diff to sort; and prints the
terminal line under rule 14 with a blank in it — **and the blank is exactly what
a browser may not fill** (D-7). No control, in either mode.

**The harm is stated exactly and not inflated:** the accepted `profile.json`
still loads, its bytes still hash to the digest its acceptance pinned, and what
has drifted is the project's own declaration.

## What it must not do

- **no binding selection on any browser surface, in any form** — no select, no
  number field, no free text, no "rebind" control. Building one would contradict
  this increment's own record;
- **no publish from the page, ever**, and no Run whose plan would publish;
- **no inference or defaulting of any kind**;
- **no contract move.** Zero, and any move at all is a design-level conflict
  (D-8): `scan_refusal` is a `ProfileDiff` property today, and the Studio
  snapshot has no schema;
- **no new public noun, CLI verb, event kind, Decision kind, reason code, exit
  code, application command, application query, port method, or route.** The
  increment adds no act;
- **no widening of the drift panel beyond the Profile.** A Procedure or a Brief
  that does not load already has its own handling;
- **no twentieth guard and no twentieth wording rule** (D-9). Rule 14 is amended
  in place, with the amendment's reason inside the rule;
- **no base-branch work** (D-10). What is written down is the loop's own ritual,
  and nothing in the product changes.

## What done means

Every fact this increment can decide about itself holds, recorded with Proof in
the immutable ledger, and the closing claims are grounded in the declared
command's own report. The completion conditions the Case declares are what
decide it; this Brief decides nothing.
