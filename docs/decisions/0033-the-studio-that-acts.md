# ADR-0033: The Studio That Acts — A Second Writer, and What It May Not Do

- Status: **Proposed** (2026-07-29, awaiting the increment-25 completion report)
- Date: 2026-07-29
- Scope: increment 25 — **§7 entry 11**, in the minimal form §6's sixth
  destination describes. `continuity studio --serve` binds a loopback socket on
  a random port, serves the page and **one** act, and records the human-floor
  Decision that authorizes a Case. One flag, three routes, one endpoint, one
  existing application command, five independent origin refusals, a **sixteenth**
  boundary guard, guard 9's first and only narrowing, and the wording rules grown
  from twelve to **fourteen**. **No Run from the browser, no publish grant from
  the browser, no artefact acceptance from the browser, no live updates, and no
  external act of any kind.**
- Supersedes nothing. Extends ADR-0032 (the last mile) and marks it **Accepted**.
  Builds the second half of a sentence **ADR-0003** wrote in Stage 0, and answers
  the three problems **ADR-0031 D-B** filed when it refused to build this.

## Why this increment exists

> **Increment 23 gave the record a second reader; this one gives it a second
> writer, and the whole design is about what the second writer may not do.** A
> person can now record the Decision that authorizes a Case from a browser — the
> human floor itself — and the floor did not move: they still name the target,
> still name why, and the act is still the same application command the CLI
> calls. What the browser may **never** do is start a Run, grant a publish,
> accept an artefact, or reach a provider. It records a judgment; it performs no
> work.

**And the limit, said in the same breath as the headline, because it is the
honest half of the same fact:** a person who will not operate a CLI can now give
the judgment Continuity asks them for. They still cannot start the work. A Run is
begun at a terminal, and so is every acceptance of a Procedure, a Brief or a
Profile.

**The invariant statement: invariant 4 is exercised, in a form it has never been
exercised in — a second surface standing at the floor — and invariant 2 is
exercised structurally for the first time on a surface that has commands.**

- **Invariant 4** (a mutating Run requires human confirmation): the Decision that
  authorizes a Run may now be recorded from a browser. **The Run itself may not
  be started from one** (D-F), so the confirmation stays a separate, deliberate
  act performed before the work, exactly where it was.
- **Invariant 2** (observation is not authority): the surface gains one command
  and gains no authority of its own. It cannot invent an act — the only thing it
  can send is the acceptance of a Case the record already shows as awaiting one —
  and a sixteenth guard makes that a property of the code rather than a promise
  (D-J).
- **Invariant 3** is, as in ADR-0031, the source of every wording rule; the two
  new rules (D-K) exist because a **control** is a claim compressed even harder
  than a badge.
- **Invariants 1, 5, 6, 7 and 8 are untouched.**

**Not demonstrated, and said plainly:** Run resume (the discrepancy ADR-0032 D-L
item 3 recorded is carried unchanged, for Fabio to settle), the feedback loop and
its guards (invariant 7, §7 entry 19), rescan, semantic scan suggestions, Context
Packs or Areas, escalation, retry, promotion or learning, MCP, the SQLite read
model, OTLP export, multi-writer concurrency. The grounding Check still verifies
quotation only.

## Decision

The design outcomes D-A through D-R, resolved by the increment-25 design session
and recorded here. Sections are filled in as each checkpoint lands.
