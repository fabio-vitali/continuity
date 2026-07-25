# ADR-0019: The Declared Boundary — TAP by Declaration, the Yielded Ignore File, and Guard 1 at Zero

- Status: **Proposed** (2026-07-25, awaiting the increment-11 completion report)
- Date: 2026-07-25
- Scope: increment 11 — the report-format fork resolved consumer-side (the
  product reads exactly one machine-readable test-report format, TAP, and the
  declaration of evidence format belongs to the consumer's own declaration);
  the `.gitignore` wart fixed as write-if-absent with a loud yield; boundary
  guard 1 returned to zero exceptions (env-only source root); the twin's new
  wall-and-move arc (consumer-test scenario j, demo scenario K); the real
  move made in Nestfolio by its owner's authorization, and the second
  recorded opt-in real run opening a per-assertion Case on the real declared
  level-1 suite. Also records the durable-contract boundary amendment:
  Nestfolio moves from read-only evidence to owner-authorized testbed.
- Supersedes nothing. Extends ADR-0018 (the tracked-bytes copy, the sidecar,
  and the honest slice — whose D3 spec-format gap and D4 `.gitignore` wart
  this increment resolves) and ADR-0016 (the exit-code Check, which remains
  the honest judge for declarations that emit only spec).

> **Skeleton note (checkpoint 1).** The decisions of this record are named
> below and are binding as resolved in the increment-11 design session
> (`~/continuity-handoffs/inc11-implement.md`). The full record — reasons,
> the real-run outcome verbatim, mechanical deviations, consequences, review
> prompts, and the increment-12 candidates — is filled in at checkpoint 9.
> The real-run outcome section is written at checkpoint 6, the moment it
> happens (increment 10's precedent).

## Decisions (named; filled at checkpoint 9)

- **D-A.** The report-format fork is resolved consumer-side: the product
  reads exactly one machine-readable test-report format, TAP. No
  spec-reporter Check, no 1.1.0 of the test Check, no format auto-detection,
  ever.
- **D-B.** The twin demonstrates the wall and the move: new consumer-test
  scenario j and demo scenario K; `TWIN_PROCEDURE`/`TWIN_PROPOSAL` stay
  byte-identical for scenario i and demo J.
- **D-C.** The real move, by the consumer's owner-authorized hand: one
  TAP-emitting variant script committed in Nestfolio, and the second
  recorded opt-in real run with a per-assertion Case.
- **D-D.** The `.gitignore` wart: `initializeWorkspace` becomes
  write-if-absent, with the yield said out loud in the acceptance narration.
- **D-E.** Guard 1 returns to zero exceptions: the runner takes the source
  repository path from the environment only.
- **D-F.** The word surfaces: the sharpened `report-unparseable` detail
  (presentation within 1.0.0), the README signpost and scenario-K bullet,
  the moved ceiling statement, the fixture README sentence.
- **D-G.** Self-hosting: the same ten facts, the increment-11 Case.
- **The boundary amendment.** The durable "Consumer and evidence boundaries"
  section of the operating contract is amended deliberately: Nestfolio moves
  from read-only evidence to owner-authorized testbed (Fabio, live request,
  2026-07-25), with each increment's phase section bounding the exact scope.

## The real-run outcome (checkpoint 6, recorded verbatim)

`CONTINUITY_REAL_CONSUMER=1 CONTINUITY_REAL_CONSUMER_ROOT=~/WebstormProjects/nestfolio
pnpm test:real-consumer`, run once on 2026-07-25 — both variables set
explicitly, so the env-only happy path (D-E) was proven for real in the same
increment that introduced it. No model was invoked and nothing was spent.

- **The move, first, in the source repository:** Nestfolio's owner-authorized
  hand added exactly one line to its real `package.json` —
  `"test:continuity-level1:tap": "node --test --test-reporter=tap
tests/continuity-level-1.test.mjs"` — committed locally as
  `4949f2a76c6ca4484a22f5166f59105f5be53d7c`
  ("declare a TAP-reporter variant of test:continuity-level1", diffstat
  `package.json | 3 ++-`: the one line plus the preceding line's trailing
  comma), on top of the increment-10 HEAD `cf45ef38a003…`. Nothing else in
  its tree was touched; nothing was pushed. The suite was not run in the
  source: its first execution on the new selection was the recorded one,
  inside the runner.
- Source at the run: HEAD `4949f2a76c6ca4484a22f5166f59105f5be53d7c`,
  working tree clean, 3,744 tracked files, pnpm 10.30.3 on PATH. The ignored
  `.env` was present at the source and structurally absent from the
  tracked-bytes copy. The sidecar install left no `node_modules` and no
  lockfile rewrite in the copy.
- The real scan proposed the same facts as increment 10 plus the new
  declared variant: `test-command "node --test --test-reporter=tap
tests/continuity-level-1.test.mjs"`
  (`package.json#scripts.test:continuity-level1:tap`, confidence 1) beside
  the declared `test-command "nx run-many -t test"` fact, which stays a fact
  and is never run. Bound command:
  `pnpm run --silent test:continuity-level1:tap`.
- The played project hand committed the per-assertion Procedure —
  `project.verify-declared-level1-tests@1.0.0`, **byte-identical to the
  hermetic twin's TAP-arc Procedure** — and a definition of done naming
  every one of the suite's 14 declared tests, one completion condition per
  named test, each judged by `official.declared-test-passes@1.0.0` on its
  own `test_name`.
- **The real declared level-1 suite exited 0, and the test Check judged all
  14 declared assertions on the TAP evidence: 14 of 14 passed.** The Case is
  **verified**, per assertion — the product's preferred evidence shape, on
  the first real onboarded project. Run `run-9ccedbad3908`, evidence digest
  `sha256:6ac7b989a21c4310…`.
- Coexistence, proven again on the real foreign `.continuity/`: **36/36
  foreign files byte-identical** after the whole path ran; everything the
  product wrote sat at known product paths (`.gitignore` — written, not
  found: the real Nestfolio carries none of its own — `profile.json`,
  `ledger/events.jsonl`, `evidence/*`) beside the played project hand's own
  commits (`procedures/`, `cases/`).
- Source after: HEAD unchanged, working tree exactly as it was. The copy,
  the sidecar, and the pack directory were disposed. The machinery reported
  no deviation; the runner exited 0. No executor bound was tripped: the
  14-test suite and its TAP report finished well inside the 120 s timeout
  and the 1 MiB output cap.

## Mechanical deviations from the implementation handoff

_To be filled at checkpoint 9._

## Consequences

_To be filled at checkpoint 9._

## Review prompts

_To be filled at checkpoint 9._

## What this increment does not demonstrate

_To be filled at checkpoint 9._

## The increment-12 candidates

_To be filled at checkpoint 9._
