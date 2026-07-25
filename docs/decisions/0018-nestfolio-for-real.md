# ADR-0018: Nestfolio, for Real — the Tracked-Bytes Copy, the Sidecar, and the Honest Slice

- Status: **Proposed** (2026-07-25, awaiting the increment-10 completion report)
- Date: 2026-07-25
- Scope: increment 10 — onboarding the real Nestfolio repository for real: a
  disposable copy built exclusively from git-tracked bytes at HEAD, the packed
  CLI installed into a sidecar, the real declared level-1 suite
  (`test:continuity-level1`) selected at acceptance and executed once through
  the executor's unchanged reviewed bounds, judged by the exit-code Check,
  with coexistence beside Nestfolio's own foreign `.continuity/` proven
  rather than assumed. Ships the hermetic twin (consumer-test scenario i,
  demo scenario J), the opt-in gated runner, the ceiling-statement updates,
  and this repository's own increment-10 Case.
- Supersedes nothing. Extends ADR-0015 (the first real consumer declaration —
  the fixture era this increment moves past) and ADR-0016 (the exit-code
  Check, getting its first real consumer use). Records a
  deviation-with-reason from the fixture-era install-in-consumer shape
  (ADR-0006's intent is preserved).

> **Stub.** This file is created at checkpoint 1 at status Proposed so the
> increment-10 Case's ADR assertions have something true to read (the ADR is
> present, at the expected status, and names increment 10). The full decision
> record — the boundary resolution, the honest slice and its reason, the
> judge and the named spec-format gap, the sidecar statement, the coexistence
> note and the `.gitignore` wart, the mechanical deviations, and the
> increment-11 candidate — is written at checkpoint 8. The real-run outcome
> below was recorded at checkpoint 5, the moment it happened.

## The real-run outcome (checkpoint 5, recorded verbatim)

`CONTINUITY_REAL_CONSUMER=1 pnpm test:real-consumer`, run once on
2026-07-25. No model was invoked and nothing was spent.

- Source: `~/WebstormProjects/nestfolio`, HEAD
  `cf45ef38a003001c1e91c805a56f908a6bc7e963`, working tree clean, 3,744
  tracked files, pnpm 10.30.3 on PATH (matching the `packageManager` pin).
- The ignored `.env` was present at the source and structurally absent from
  the tracked-bytes copy.
- The sidecar install left no `node_modules` and no lockfile rewrite in the
  copy.
- The real scan proposed exactly the facts the design session predicted:
  `project-name @nestfolio/source` (confidence 1), `package-manager pnpm`
  (`package.json#packageManager`, confidence 1), the declared
  `test-command "nx run-many -t test"` kept as a fact beside the selected
  `test-command "node --test tests/continuity-level-1.test.mjs"`,
  `node-version 24` (`.node-version`, confidence 1), `version-control git`,
  `module-system commonjs` (absent `type`, Node default, confidence 0.8),
  and **no `language` fact** — the real repository has no root
  `tsconfig.json`. Bound command:
  `pnpm run --silent test:continuity-level1`.
- **The real declared level-1 suite exited 0.** The exit-code Check passed
  (`The bound command "test" exited 0.`), the one-condition Case is
  **verified**, Run `run-5fb9db2850c0`, evidence digest
  `sha256:6ab7e0ea0ea5fb64…`.
- Coexistence, proven on the real foreign `.continuity/`: **36/36 foreign
  files byte-identical** after the whole path ran; everything the product
  wrote sat at known product paths (`.gitignore`, `profile.json`,
  `ledger/events.jsonl`, `evidence/*`) beside the played project hand's own
  commits (`procedures/`, `cases/`).
- Source after: HEAD unchanged, working tree exactly as it was. The copy,
  the sidecar, and the pack directory were disposed.
- The machinery reported no deviation; the runner exited 0.
