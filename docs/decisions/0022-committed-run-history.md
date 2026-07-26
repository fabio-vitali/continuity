# ADR-0022: Committed Run History, by the Owner's Choice

- Status: **Proposed** (2026-07-26, awaiting the increment-14 completion report)
- Date: 2026-07-26
- Scope: increment 14 — the consumer's committed run history, by its owner's
  per-run choice: the opt-in runner gains an opt-in capture surface that
  hands the operator the post-run ledger's bytes in a file outside the
  source repository; scenario l and demo M pin the moving committed prefix
  hermetically; Nestfolio's owner-authorized hand commits its first run's
  history after the fifth recorded run; the sixth recorded run reads the
  grown prefix back with the capture deliberately unset; and this
  repository earns an eleventh self-hosting fact — the across-commits
  append-only property of its own committed ledger, the first fact that
  reads git history.
- Supersedes nothing. Extends ADR-0021 (real adoption, the acceptance
  half — whose first increment-14 candidate this record resolves).

## Context

ADR-0021 surfaced the absence of committed run history twice on its own
record: the restore remedy recovers only the committed prefix (the per-run
suffix is what is lost), and all four recorded real Cases evaporated with
their copies — the consumer's tree remembers none of them. Its first
increment-14 candidate was exactly this increment. Four facts the design
session verified made it small: the product needs nothing (in genuine
adoption the ledger appends in place and committing it is plain `git add`
by the owner — the only reason a surface is needed at all is this
repository's evidence discipline, where the opt-in runner interposes a
disposable copy and today disposes the post-run ledger with it); the
moving prefix already moves (the runner and scenario k judge the post-run
ledger against whatever committed prefix HEAD carries, zero code change);
a HEAD ledger containing run history is not a new product code path (this
repository's own committed ledger has carried run events since increment
6, and repeated-Signal deduplication and fresh Case ids per open are
designed core behavior already recorded there); and the across-commits
property holds today where it can be checked (every committed revision of
this repository's own ledger is a byte-prefix of its successor — 14
revisions at the design session).

## Decision

### D-A. The capture surface: the runner hands the owner the record, and nothing else changes

_(To be completed at checkpoint 7; the binding design outcome is in the
increment-14 phase section and `~/continuity-handoffs/inc14-implement.md`.)_

### D-B. Scenario l and demo M: the moving prefix, hermetic before real

_(To be completed at checkpoint 7.)_

### D-C. The fifth recorded run, and the owner's run-history commit

_(To be completed at checkpoint 7; the recorded acts land below the moment
they happen.)_

### D-D. The sixth recorded run: the moving prefix read back, and the choice stays per-run

_(To be completed at checkpoint 7.)_

### D-E. The word surfaces after the runs

_(To be completed at checkpoint 7.)_

### D-F. Self-hosting: an eleventh fact, this time earned

_(To be completed at checkpoint 7.)_

## The fifth recorded run and the capture (D-C, recorded verbatim)

`CONTINUITY_REAL_CONSUMER=1 CONTINUITY_REAL_CONSUMER_ROOT=~/WebstormProjects/nestfolio
CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE=<a fresh file in the session scratchpad>
pnpm test:real-consumer`, run once on 2026-07-26 — all three variables set
explicitly at the keyboard, the capture file named fresh in the session
scratchpad, outside both repositories, after D-A and D-B were green
(checkpoints 2–4). No model was invoked and nothing was spent.

- Source at the run: HEAD `8b9d045a40fe92ed490081887bf2ea312322d3c8` (the
  acceptance commit), working tree clean, 3,749 tracked files, pnpm 10.30.3
  on PATH. The ignored `.env` was present at the source and structurally
  absent from the tracked-bytes copy. The sidecar install left no
  `node_modules` and no lockfile rewrite in the copy.
- The foreign `.continuity/` rode along in the tracked bytes as 41 files,
  all digested before Continuity ran; the committed ledger's **4 committed
  events** were captured as the prefix every per-run event must append
  after.
- **The runner performed no acceptance act and selected nothing.** The
  bound test command (`pnpm run --silent test:continuity-level1:tap`) was
  read from the consumer's committed profile. The rescan preview reported:
  **the committed acceptance is current — the rescan proposes no change.**
- The real declared level-1 suite exited 0, and the test Check judged all
  14 declared assertions on the TAP evidence: **14 of 14 passed. The Case
  is verified**, per assertion. Run `run-4039a27a12f7`, evidence digest
  `sha256:93159670b093a6fb…`.
- Coexistence, in its two-class form: **40/40 foreign files
  byte-identical**, and the committed ledger **still the byte-exact prefix
  of the post-run ledger, 36 events appended, `seq` continuing without a
  gap from event 4**. Git status in the copy reported exactly one modified
  tracked path: `.continuity/ledger/events.jsonl`.
- Source after: HEAD unchanged, working tree exactly as it was. The
  machinery reported no deviation; **the runner exited 0**.
- **The capture, the machinery's last act:** the post-run ledger's bytes
  were written to the operator-named scratchpad file — **42,736 bytes, 4
  committed events, 36 appended by this run, SHA-256
  `ab6a9b002056009e2e52c4f1a35eae6660a409fccbcd617f63e9495bb6d693c2`** —
  and the runner said what they are: the byte-exact continuation of the
  committed prefix this run just proved, the owner's to commit or to let
  expire.

## The run-history commit (D-C, recorded verbatim)

Made on 2026-07-26 by this session acting as Nestfolio's authorized
contributor, under the owner's standing authorization (Fabio, live request,
2026-07-25; recorded in ADR-0019), immediately after the fifth recorded
run.

The commit-seam check, first: a throwaway driver in the session scratchpad
(never in this repository, read-only against the source) verified that the
captured bytes **begin byte-exactly with Nestfolio's committed ledger at
HEAD** (`8b9d045a40fe92ed490081887bf2ea312322d3c8`) and that every appended
line parses as JSON with `seq` continuing strictly from the committed
prefix's count. Its output, verbatim: committed prefix events 4, appended
events 36, capture bytes 42,736, capture SHA-256
`ab6a9b002056009e2e52c4f1a35eae6660a409fccbcd617f63e9495bb6d693c2` —
**SEAM CHECK PASSED**.

Then the commit, by the owner-authorized hand: the captured bytes were
placed byte-unmodified over `.continuity/ledger/events.jsonl` (the placed
file hashed to the capture's exact digest before staging), exactly that one
path staged, one minimal consumer-plausible commit:

- Commit `5f986a698842a8d274e9fd2b94c8fa87afdff8f9`
  ("record the first verified continuity run"), on top of
  `8b9d045a40fe92ed490081887bf2ea312322d3c8`, with a two-sentence body
  naming both hands — the product wrote these 36 run events in a disposable
  tracked-bytes copy during an operator-started run, appending after the
  four committed acceptance events; the owner's authorized hand commits the
  captured bytes, byte-unmodified, as the project's own record of its first
  verified run — and the co-author trailer (the increment-11/12/13
  precedent).
- Diffstat: `1 file changed, 36 insertions(+)` — the ledger and nothing
  else. The working tree was clean before and after; nothing was pushed.
- Nestfolio's committed ledger now holds **40 events**: the four
  acceptance events, then the fifth recorded run's 36 events — Signal,
  Case, the per-run Decision, the Run, its steps, its Check verdicts, its
  completion — `seq` 1–40 without a gap.

**Deliberately not committed: evidence — and that is the design.** The
committed run events cite content-addressed Proof; the payloads stay local
and expiring under the committed ignore file, and a fresh clone reads them
honestly as `not-retained` (the state contract: evidence remains
optional/local until explicitly retained or exported). The committed record
says what was verified, when, at which digests; it does not carry the raw
bytes that proved it. Revisit only when a consumer needs retained
evidence — the same discipline as chaining. No ignore-file change; no
recorded-answers file.

## The sixth recorded run (D-D, recorded verbatim)

_(Recorded at checkpoint 6, the moment it happens, whatever the outcome.)_

## Mechanical deviations from the implementation handoff

_(Recorded as they are taken; completed at checkpoint 7.)_

## Consequences

_(To be completed at checkpoint 7.)_

## Review prompts

_(To be completed at checkpoint 7.)_

## What this increment does not demonstrate

_(To be completed at checkpoint 7.)_

## The increment-15 candidates

_(Named at checkpoint 7 from what this increment actually surfaced, not
invented.)_
