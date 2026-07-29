# ADR-0034: Durable Run Resumption — What a Continuation May Not Carry

- Status: **Proposed** (2026-07-29, awaiting the increment-26 completion report)
- Date: 2026-07-29
- Scope: increment 26 — **§6's seventh build-order step**, the implementation gap
  Fabio named on 2026-07-29 when he kept invariant 5 and required the mechanism.
  `continuity run start --resume <run-id>` continues an interrupted Run as a
  **new Run that names the one it continues**, replaying exactly those steps
  whose whole contribution to what follows is already on the record. One new flag,
  two optional fields, **eight** refusals, a **seventeenth** boundary guard, a
  **fifteenth** wording rule, and the first schema move since increment 16 — both
  halves of it purely additive. **No resume of a delegated or publishing Run, no
  resume control on any surface, and no external act of any kind.**
- Supersedes nothing. Extends ADR-0033 (the Studio that acts) and marks it
  **Accepted**. Depends on ADR-0024's format revision (the two facts a Run
  carries), ADR-0030's C3 and run lock (which is what makes "interrupted" an
  observation rather than an inference), and ADR-0025's additive-widening rule
  (which is what decides the envelope move).

## Why this increment exists

> **Increment 25 gave the record a second writer; this one gives an interrupted
> Run a way to be continued — and the whole design is about what a continuation
> may not carry.** A resumed attempt is a **new Run that names the one it
> continues**, bound to the same Case, the same Procedure version and the same
> Check digests, and authorized by the Case's **latest** Decision read fresh. It
> replays exactly those steps whose entire contribution to what follows is
> already on the record — which today means a recorded inference answer, and
> nothing else. **Every command is re-run and every Check is re-evaluated**,
> because an observation cannot cross a process boundary without becoming a claim
> about a moment that has passed. And a Run whose Procedure delegates or
> publishes is **not resumable at all**, and says so by name.

**One trap, named up front, because two numbering systems collide here.** The
operating contract's **invariant 5** is _"A Run is one durable, resumable attempt
bound to exact Procedure and policy versions"_ — that is the one this increment
is about. The core spec §1's **rule 5** is a different sentence — _"Failure is
recorded, never erased. A failed run stays in history; you plan a new one"_ — and
several code comments cite "invariant 5" meaning the second. They are never
conflated in this document.

**The invariant statement: invariant 5 is exercised for the first time, and in
part.** The **resumable** half arrives for Procedures whose every step is
`command`, `check` or `inference`; the **bound** half is enforced harder than
before, across a continuation, against the digests the prior Run pinned. It is
**not implemented for delegated or publishing Procedures**, which refuse by name.
**Invariant 6 is exercised in a new form**: a resumed Run completes a Case only
through Checks it ran itself. **Invariant 4 is exercised in a narrow new form**: a
resumed Run cites the Case's **latest** Decision, which may not be the one it
continues. **Invariants 1, 2, 3, 7 and 8 are untouched** — invariant 2 is upheld
and not newly exercised, because the plan derivation is a pure read that appends
nothing.

## Decision

The design outcomes D-A through D-S, resolved by the increment-26 design session
and recorded here. Sections are filled in as each checkpoint lands.

### D-O. The budgets, and the schema move

**The first schema move since increment 16, and it is nothing like increment
16's.** Two contracts move, both **purely additively**:

| Contract             | Was   | Becomes   | What enters                                                              |
| -------------------- | ----- | --------- | ------------------------------------------------------------------------ |
| Event envelope       | 0.7.0 | **0.8.0** | optional `resumes_run_id` on the Run; optional `replayed_from` on a step |
| Run explanation      | 0.3.0 | **0.4.0** | `resumes_run_id`; per-step `replayed_from`                               |
| Procedure definition | 0.4.0 | 0.4.0     | nothing                                                                  |
| Semantic convention  | 0.3.0 | 0.3.0     | nothing                                                                  |

**What the envelope move costs, and why the answer is nothing.** Both additions
are purely additive, and the documented rule (ADR-0025, asserted in
`canonical-schemas.test.ts`) then decides everything: a change that retires or
alters a field freezes the old shape as `-through-<version>`; a purely additive
change **widens the current shape's version range**. So **no shape freezes**,
every 0.4.0–0.7.0 event stays valid and stays exactly what it was, **no
conversion is needed, no ledger is rewritten, and self-hosting fact eleven's seam
count stays at one**. Both committed ledgers stay byte-identical. This is what
increments 20 and 21 did; it is emphatically **not** what increment 16 did.

The rule is applied as a **check** rather than argued again: the existing
"decides the envelope version by the rule" test gains this increment's addition,
computing which version-ranged branches carry each new field. Both do — a Run
record is reached from `envelope_run_started` and a step from
`envelope_run_step_completed` — so the rule fires, and it fires twice.

**Run explanation 0.4.0 disposes of one vestige.** The Stage-0 schema carried a
never-emitted, undescribed optional `prior_run_id`. It is **replaced by
`resumes_run_id`**, described. Nothing had ever emitted it, so nothing can break,
and leaving two fields that almost mean the same thing is precisely what this
repository refuses. Its neighbours `retry` and `escalated` are **observed and not
touched**: the contract says avoid opportunistic refactors, they were already
false before this increment, and correcting them is a separate act.

**Unchanged:** §3's **eight nouns plus the Brief**. No new event type (17
stands), record, Decision kind, Check, run state, reason code, executor or exit
code. **No new CLI verb, no new application command, no new application query** —
`startRunCommand` gains an input field. The exit contract 0/1/2/3 is **not
reopened**. The declared boundary (TAP only) and the frozen `agent` alias are
untouched. **Guards 16 → 17. Wording rules 14 → 15.**

**Three assertions were amended in place rather than deleted**, the treatment
ADR-0033 gave wording rule 7. Increments 20's and 21's "this increment moves
nothing else" tests each pinned the run explanation at `0.3.0`; what they pin is
unchanged — that a poll and a publish step add no field there — and the literal
now reads `0.4.0`, with a clause in each naming when and why it moved. Increment
22's four-versions-together assertion becomes the single place the current four
are stated, so moving one is a decision somebody makes there rather than a side
effect somebody notices later.

## Mechanical deviations from the handoff

Recorded as they happen, per the development loop's rule that a mechanical
deviation is allowed and a design-level conflict stops the session.

## Consequences

Filled in when the increment closes.
