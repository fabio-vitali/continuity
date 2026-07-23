# Tiny Orders

A deliberately small external-style consumer fixture. It is the ADR-0006 first
rung of the adoption ladder: product integration tests copy it into a temporary
directory, initialize a separate Git repository, install packed Continuity
artefacts, and exercise only the public CLI.

It has **zero dependencies**. The sources are TypeScript executed directly by
Node 24's native type stripping and tested with `node --test`, which keeps the
isolated install limited to the single Continuity tarball and the harness
hermetic and fast.

```
npm test    # node --test --test-reporter=tap "src/**/*.test.ts"
```

The `tsconfig.json` is for editors and type checking only; nothing builds.

## The declared assertion

`orders outbox dispatches once` is the assertion Continuity's Check names. The
outbox dispatches a message exactly once and reports `already-dispatched` on a
second attempt — the kind of behaviour a project wants pinned down.

## Scenarios

`scenarios/` holds overlay files that the harness copies over a fresh copy of
this fixture. They are overlays, not duplicated trees.

- `skipped-declared-test` — the declared assertion becomes `# SKIP`, so the
  suite still exits 0 while nothing verifies it. The `command` step passes, the
  Check fails, and the Case does not complete.
- `grounded-agent-answer` — a committed `.continuity/recorded-answers.json`
  whose citations are real assertion descriptions, replayed for the `agent`
  step; the grounding Check passes.
- `invented-agent-answer` — the same file, with one citation naming a test
  that does not exist; the grounding Check blocks the Case.

Demo scenario E uses no overlay: the demo script plays the external coding
agent and submits a Case-bound answer through the public
`continuity agent submit` surface, with provenance, before the Run starts.

## Boundaries

This fixture must not import private workspace packages, depend on Nx, or reach
into Continuity's repository paths. Tests must never mutate it: the harness
digests this tree before and after a run and fails if anything changed.
