# ADR-0020: Real Adoption, the Declaration Half — the Consumer's Committed Declaration, and the Runner's Exit-Code Contract

- Status: **Proposed** (2026-07-26, awaiting the increment-12 completion report)
- Date: 2026-07-26
- Scope: increment 12 — real adoption in its declaration half: Nestfolio
  commits, in its own tree and by its owner's standing authorization, the
  per-assertion Procedure and the 14-condition definition of done that two
  recorded runs already demonstrated; the opt-in runner retires the played
  project hand from the real side and reads the consumer's own committed
  declaration from tracked bytes at HEAD, refusing loudly when the source
  does not carry it; the runner's exit-code contract is decided as three
  documented values; the third recorded opt-in real run proves the whole
  path on the consumer's own committed bytes.
- Supersedes nothing. Extends ADR-0019 (the declared boundary — whose
  increment-12 candidates this record resolves) and ADR-0018 (the
  tracked-bytes copy and the honest slice — whose still-open exit-code
  review prompt this record closes).

> **Skeleton note (checkpoint 1).** The decisions of this record are named
> below and are binding as resolved in the increment-12 design session
> (`~/continuity-handoffs/inc12-implement.md`). The full record — reasons,
> the real-run outcome verbatim, the Nestfolio adoption-commit facts,
> mechanical deviations, consequences, review prompts, and the increment-13
> candidates — is filled in at checkpoint 4 and completed by the close. The
> real-run outcome section is written the moment it happens (the
> increment-10/11 precedent).

## Decisions (named; filled at checkpoint 4)

- **D-A.** Real adoption, the declaration half: Nestfolio commits exactly
  two files in its own tree — the TAP-arc Procedure (byte-identical to the
  hermetic twin's) and the per-assertion definition of done naming all 14
  declared tests of its real level-1 suite — one minimal local commit on
  top of `4949f2a7`, never pushed. Acceptance (profile and ledger) remains
  a per-run human act in the disposable copy.
- **D-B.** The runner reads the consumer's committed declaration and plays
  no hand: played-hand writes and pinned test names deleted with no
  fallback; a fourth, pre-copy, read-only refusal mode when the source at
  HEAD does not carry both declaration files; condition count and
  Procedure reference read from the committed files; no content authority
  over the consumer's declaration; `PLAYED_HAND_PATHS` deleted.
- **D-C.** The runner's exit-code contract, decided: 0 — machinery held
  and the Case is verified; 1 — refusal or machinery deviation; 2 —
  machinery held and the Run produced an honest non-verified verdict. The
  mapping lives in an import-safe module, unit-tested hermetically.
- **D-D.** The third recorded real run, once, opt-in, both variables set:
  the product reading a real consumer's own committed declaration with no
  played hand anywhere on the real path; outcome recorded verbatim below
  the moment it happens.
- **D-E.** The chain grows no scenario — the product exercises no new code
  path; the difference lives in the runner and is pinned by its hermetic
  coverage. The word surfaces after the run, not before.
- **D-F.** Self-hosting: the same ten facts, no eleventh; the
  increment-12 Case opened from the committed proposal, accepted with the
  human-floor Decision, run green on
  `project.increment-is-complete@1.0.0`.
