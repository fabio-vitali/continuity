# ADR-0027: The Widened Runner and the Second Real Run

- Status: **Proposed** (2026-07-28, awaiting the increment-19 completion report)
- Date: 2026-07-28
- Scope: increment 19 — the **short increment** that spends what increment 18
  deliberately left over. The opt-in real-consumer runner takes its two
  declaration paths from the environment and learns to narrate what a Run
  actually recorded, delegation included; a fifth arc-proof branch drives it
  against a delegation-shaped twin; and the second real delegated run is
  performed through that runner, once, against Nestfolio's reviewed worker bounds.
  **No product change is planned:** every line outside `docs/` and `.continuity/`
  is under `tools/real-consumer/`.
- Supersedes nothing. Extends ADR-0026 (the arc proof and the reviewed bounds),
  whose candidates 1 and 2 this record disposes of, and marks it Accepted.

## Why this increment exists

Increment 17 delegated for the first time and the guarantees held. Increment 18
hardened everything around it and deliberately widened nothing. Two facts were
left over, and they are the same fact seen from two sides.

**The one real delegated run needed a hand-written driver outside this
repository**, because the opt-in runner is hard-coded to one Procedure path and
one proposal path. That was the second increment in a row where the runner's
shape cost something (ADR-0025 deviation 11, ADR-0026 D-G).

**Nestfolio's reviewed worker bounds — fifteen minutes and an `env_allowlist`
naming `USER` — are recorded and have never run.** ADR-0026 D-I says so in those
words.

So this increment teaches the runner to drive the delegation Procedure a consumer
already committed, and then uses it, once, against the real one. The deliverable
is the evidence, and the tool that makes the evidence repeatable.

## Decision

_(Filled in as the increment lands. The design outcomes D-A through D-N are
recorded in `~/continuity-handoffs/inc19-implement.md` and are binding; this
record states what actually landed, every mechanical deviation, and the real
run's own words.)_
