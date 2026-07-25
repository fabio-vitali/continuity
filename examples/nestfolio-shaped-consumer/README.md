# nestfolio-shaped-consumer — a fixture, not Nestfolio

This is a **fixture**. It is a consumer whose `package.json` mirrors the _shape_
of Nestfolio's real declaration — many non-test scripts the scanner must ignore
(`build`, `lint`, `deploy`, `cf-smoke`, `check:typed-fixtures`), an Nx-based
`test` script, and several `test`-prefixed scripts — so that Continuity's
onboarding path can be proven against a realistic multi-script declaration,
hermetically and for free.

**It is not Nestfolio, and it does not run Nestfolio's suite.** The only script
that is ever executed is the bound test, `test:continuity-level1`, which is a
**deterministic hermetic stub** (`continuity-suite/onboarding.test.mjs`) over a
tiny self-contained portfolio domain. The `test` script (`nx run-many -t test`)
and every other script here are **declarations only**: the scanner reads
`scripts.test` as a fact, a human selects the hermetic stub with `--test-script`,
and Nestfolio's real Nx fan-out and its AWS/Angular suite are never installed or
run — not by this fixture, and not by the verification chain.

Since increment 10 the ceiling this fixture used to state has moved, outside
this fixture: Nestfolio's **real declared level-1 suite** runs opt-in
(`pnpm test:real-consumer`, gated behind `CONTINUITY_REAL_CONSUMER=1` and an
explicit `CONTINUITY_REAL_CONSUMER_ROOT`), against a disposable copy built
from the real repository's git-tracked bytes at HEAD. Increment 10's run was
judged by the exit-code Check because the suite's default reporter is spec,
not TAP (ADR-0018); in increment 11 Nestfolio's owner declared a
`--test-reporter=tap` variant script — the one-line move Continuity's
signpost names, since the product reads exactly one machine-readable
test-report format, TAP (ADR-0019) — and the real suite's per-assertion Case
verified. This fixture stays hermetic and unchanged: its stub still stands
in for the suite here, and the Nx fan-out and the dependency install remain
out everywhere.

Onboarding a project's **declaration** is not running its **suite**. Continuity
**discovered and proposed** what this declaration says and a **human accepted**
the profile and the definition of done — nothing was invented.

The `continuity-suite/onboarding.test.mjs` assertions —

- `an empty portfolio is worth zero`
- `a portfolio sums its holdings`
- `a portfolio rejects a negative holding`

— are the completion conditions of the rung-1 Case this fixture is onboarded
against, each decided on its own `test_name` by `official.declared-test-passes`.
