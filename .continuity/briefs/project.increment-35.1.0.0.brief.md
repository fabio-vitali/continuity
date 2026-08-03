# Increment 35 — the worker's model enters the record

The design record is ADR-0058, and this Brief condenses it: what the increment
is for, what it must not do, and what done means.

## What it is for

A delegated worker's **model and effort become a reviewed binding**, so the
declaration a consumer's own script buried in a string enters the register that
is authority — and nothing verifies what ran.

**The declaration is a binding** (D-A). It lands on the `CommandSpec` inside
`commands.<name>` in the accepted Project Profile: not as a fact, not as a
top-level map, not on the delegation step. That placement is the decision,
because a Profile review must say that accepting it changes what every accepted
Procedure naming that binding will execute at the next Run, and that no
Procedure is re-accepted — which is the sentence **wording rule 18 already
carries**. Rule 18 gains nothing, and finding that a rule already covers a new
surface is a result. The shape reuses `model_selection` unchanged plus a
justification the person who binds the command writes and a review reads.
**Every word of ADR-0025 D-A survives**: a Procedure still names no model, no
vendor and no agent for delegated work.

**The invocation** (D-C). The runner supplies the declared selection through two
named environment variables — `CONTINUITY_WORKER_MODEL` and
`CONTINUITY_WORKER_EFFORT` — and through nothing else. Continuity composes no
argv, learns no vendor's flag spelling, and never branches on a catalog id: the
mapping from a supplied value to a command line is the consumer's own script,
forever. A binding that declares nothing has nothing supplied to it, a
`command` step supplies nothing, and a continuation supplies nothing and keeps
the origin Run's declaration verbatim. The Brief still travels on stdin.

**Six refusals** (D-D). A declaration on the role-named `test` binding; a
`catalog_id` the shipped catalog does not list; an effort the entry does not
support; a `command_ref` naming a binding that declares one; an entry that
resolves to no concrete model; and a reviewed `env_allowlist` naming either
supplied variable — because the ambient environment must never masquerade as
the reviewed declaration.

**The scanner infers nothing** (D-E). It does not read a model out of the
script text the `bound-command` fact records. That is a semantic inference, and
firing it here would put a guess into the one register that must never carry
one; the deferral stays unfired and `project-fact` does not move.

**What the record carries** (D-F, D-G). The tier, the effort, and the concrete
model id the runner supplied — recorded rather than re-derived, so reading the
record never depends on which catalog a later build ships. Not the
justification, which belongs to the Profile where it was reviewed; not a
`StepExecution`, because a delegation step executes no model. **Wording rule
19** is the nineteenth: a surface says what was **requested**, never what ran,
and never prints the catalog entry's own label, which describes an answer
channel that is not in play.

## What it must not do

No enforcement of any kind, and no verification of what ran — the first is
refused permanently for ADR-0012's structural reason, the second would breach
ADR-0025 D-B. No per-Run or CLI override. No new catalog entry, channel, or
listing surface. No semantic scanner suggestion. No argv composition. No third
supplied variable. No budget and no cost display. Nestfolio untouched: the
property is proven on this repository's own accepted Profile and its own real
delegated Run, and a second consumer would add a repetition rather than a fact.
Nothing enters or leaves the deferral ledger, and no trigger's wording is
rewritten. Five contract versions move, all purely additive; a sixth stops the
session.

## What done means

The eleven completion conditions of the committed Case proposal, verified by a
Run with Proof — started from the served page, as every arc increment's
completing Run now may be.
