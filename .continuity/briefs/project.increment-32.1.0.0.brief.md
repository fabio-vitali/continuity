# Increment 32 — the arc opens: typed inspection, then the acceptance surface

The design record is ADR-0055, and this Brief condenses it: what the increment
is for, what it must not do, and what done means.

## What it is for

The Studio-completion arc's first increment, toward the owner's recorded
target — every act except the publish grant (ADR-0054 D-A, D-E). Two halves in
one increment, in a bound order.

First the typing job (ADR-0053 D-F item 1, by C11's recipe): `inspectSignal`
and `inspectCase` stop returning untyped records. Two public contracts are
born — `signal-inspection` and `case-inspection`, versioned from birth at
0.1.0, joining the canonical schemas — and the 44 defaulting accessor reads
over those two documents become field accesses the type checker judges: zero
remain. This lands and goes green before any acceptance-surface work begins,
so no new surface ever adds a defaulting accessor site over these documents.

Then the arc's first admitted acts: accepting a Procedure, a Brief or a
Profile, and opening a Case, from the served page — through the same four
application commands the CLI calls. The acceptance trigger was fired by the
owner's selection of 2026-08-01; Case opening was never cut with a trigger and
enters on the same recorded decision. The binding rule is ADR-0055 D-D: the
record proposes, the page echoes, the server re-derives. The page constructs
no domain payload; no request value is ever joined to a path; the artefact's
bytes come from the project's own tree behind ports; the Profile is accepted
as proposed, with the CLI's selections staying terminal work; Case opening
records no Decision, because opening is authorship and not acceptance.

## What it must not do

No new public noun, no new CLI verb, no new event kind, no new Decision kind,
no new reason code, no new exit code, no new application command. No contract
move beyond the two births. No provider write of any kind; this repository is
not pushed; no unattended schedule. Not admitted, each trigger unmoved: Run
start, the publish grant, Signal recording, live updates, and entry 11's
machinery half. Guard 16 narrows deliberately — the served surface reaches
nothing that runs or publishes — and its count stays nineteen; wording rules
stay eighteen, with rule 13 amended in place for the one control that records
no Decision. Consumer assertions are non-decreasing from 708.

## What done means

The typing job is green with its fail-first evidence in the history. The four
acts work from a real browser, every refusal proven red-first, the
byte-identical-transition proof extended to each acceptance. The increment's
own paperwork travels through Continuity via the packed artifact: its ask a
Signal, this Brief accepted, its Case opened from the ask, its verification
and closing claims a Run through its declared Checks — with the Brief's
acceptance, the Case's opening and the Case's acceptance each performed from
the served page, deliberately, once, recorded verbatim. Every lane exits 0,
reported individually.
