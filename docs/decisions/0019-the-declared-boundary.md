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

_To be written at checkpoint 6, the moment it happens._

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
