# Increment 34 — the resident process, and Run start from the page

The design record is ADR-0057, and this Brief condenses it: what the increment
is for, what it must not do, and what done means.

## What it is for

The Studio-completion arc's third increment, and the one that reaches the
owner's recorded destination — every act except the publish grant (ADR-0054
D-A item 1). In a bound order, because the first is the second's trigger:

**The resident process, minimal form** (D-A). One flag on the existing intake
verb — `continuity poll --every <seconds>` — firing the same poll in the
foreground once per interval, each firing printing its own outcome under the
same exit contract, until the person stops the process. Nothing detaches,
nothing is installed, nothing survives it, nothing chooses work. The process
and its one flag are argued out of ADR-0030's cut list by name; every
scheduler surface beyond them stays cut, and scheduling `run start` is
deliberately not packaged — the crontab stays the honest home for a line the
human writes.

**Run start's trigger fires** (D-B). The trigger, quoted in full and unmoved:
"the increment in which a resident process exists". It fires here because the
thing it names happens here, recorded in the three places at once, and the
resident-process checkpoints go green before the first Run-start checkpoint
begins — the observation precedes the admission.

**Run start from the served page** (D-C). The seventh act, under ADR-0055
D-D's three clauses unchanged. The record proposes exactly the complete
run-start lines the snapshot already derives; a first Run stays terminal,
its Procedure a person's to name; the page echoes only the act's identity;
the server re-derives freshly, then `startRunCommand` — the same application
command the CLI calls. The heart of the design is what a page-started Run may
never carry: no publication, structurally — the served run capability has no
publication member, a plan that publishes is refused by name before any lock,
and the refusal's sentence is composed in core beside every other publish
sentence; no path; no actor, no Procedure choice, no reason code. The 303
lands when `run.started` is durable and the Run proceeds in the serving
process — the residence the trigger anticipated.

**The candidate-identity sentence** (D-D). The run explanation moves
`0.6.0 → 0.7.0`, purely additive, the increment's only contract move: one
optional object on the delegation details carrying the identity the envelope
has recorded since `0.10.0`. Absence is the honest answer on every earlier
document, and resumability stays derived by `resume-plan.ts` alone.

## What it must not do

No provider write of any kind — provider reads only, for the resident poll's
real demonstration. No unattended schedule. No contract move beyond the one.
No new public noun, CLI verb, event kind, Decision kind, reason code, exit
code, application command, or application query. Nestfolio untouched. Nothing
enters or leaves the deferral ledger, and no trigger's wording is rewritten.

## What done means

The eleven completion conditions of the committed Case proposal, verified by
a Run with Proof — attempt 2 of which is started from the served page, the
increment's own real act.
