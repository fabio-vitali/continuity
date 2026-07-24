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
run.

Onboarding a project's **declaration** is not running its **suite**. Continuity
**discovered and proposed** what this declaration says and a **human accepted**
the profile and the definition of done — nothing was invented.

The `continuity-suite/onboarding.test.mjs` assertions —

- `an empty portfolio is worth zero`
- `a portfolio sums its holdings`
- `a portfolio rejects a negative holding`

— are the completion conditions of the rung-1 Case this fixture is onboarded
against, each decided on its own `test_name` by `official.declared-test-passes`.
