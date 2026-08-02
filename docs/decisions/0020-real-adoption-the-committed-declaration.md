# ADR-0020: Real Adoption, the Declaration Half — the Consumer's Committed Declaration, and the Runner's Exit-Code Contract

- Status: **Accepted** (2026-07-26 — Fabio approved the increment-12 closing
  report by starting the increment-13 design session)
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

## Context

ADR-0019 closed by filing two candidates from what increment 11 actually
surfaced: real adoption is now reachable (its D-C made the owner's standing
authorization concrete, and every surface had said honestly that the real
Procedure and Case proposal were still written into the disposable copy by
this repository's harness as the played project hand) and the runner's
exit-code contract for automation (ADR-0018's review prompt, carried once
already: a blocked real Case exited 0, so automation could not notice a
non-verified verdict without parsing narration). A minor third rode along:
whether the runner's pinned real test names should be derived instead. The
increment-12 design session resolved all three; this record documents the
resolutions and what was built and recorded on them.

## Decision

### D-A. Real adoption, the declaration half: Nestfolio commits its own reviewed definition of done

Nestfolio commits, in its own tree, exactly two files:

1. `.continuity/procedures/project.verify-declared-level1-tests.1.0.0.procedure.json`
   — byte-identical to the hermetic twin's TAP-arc Procedure, exactly as the
   increment-11 runner wrote it into the copy;
2. `.continuity/cases/level1.case.json` — the per-assertion definition of
   done exactly as the increment-11 runner built it: 14 completion
   conditions, one per named test of the real level-1 suite, each judged by
   `official.declared-test-passes@1.0.0` on its own `test_name`.

One minimal, consumer-plausible local commit on top of `4949f2a7`, never
pushed. The files' content is exactly what two recorded runs already
demonstrated and ADR-0019 reviewed, so the review is the owner's standing
authorization plus Fabio's go on this increment's closing report. The
acceptance Decisions stay where they have always been: per-run, human-floor,
made by the operator in the disposable copy.

What "real adoption" honestly claims afterwards, and does not: the first
real onboarded project now carries, in its own tree, its reviewed
per-assertion definition of done and the Procedure that runs it — and
everything the recorded run reads as a declaration is the consumer's own
committed bytes. It does **not** claim: that Nestfolio carries accepted
state (no committed `profile.json`, no committed ledger), that any Case runs
in Nestfolio's own tree, or that anything is unattended. The acceptance half
of adoption is increment 13's candidate, not smuggled into this one.

### D-B. The runner reads the consumer's committed declaration and plays no hand

`tools/real-consumer/run-real-consumer.mjs` stops writing anything as the
played project hand:

- `REAL_TEST_NAMES`, `REAL_PROPOSAL`, both played-hand writes
  (`writeProjectProcedure` / `writeCaseProposal`), and the played-hand
  commit in the copy are **deleted, with no fallback path** — the played
  hand is retired from the real side, not kept in reserve. If the consumer's
  declaration is missing, the runner refuses; it never quietly writes it
  again.
- **A fourth refusal mode, pre-copy and read-only:** before building the
  copy, the runner checks — against the source's HEAD tree only, with the
  same read-only git commands it already uses (`git ls-tree`), never the
  index or the working tree — that both declaration files exist at HEAD. If
  not, it refuses loudly, exit 1, naming the two relative product paths and
  the story, and — as every refusal — naming no path into an evidence
  repository. Proven hermetically on a tiny throwaway repository with one
  commit and no declaration; the existing "never names a path into an
  evidence repository in any refusal" proof covers the new mode too.
- **The runner reads, it does not know:** the completion-condition count
  comes from the committed proposal read out of the copy, and the Procedure
  reference passed to `run start` comes from the committed Procedure file's
  own `procedure_id`/`version`. This retires the pinned 14-name list,
  resolving ADR-0019's pinned-versus-derived review prompt a third way: the
  names live in the consumer's own committed declaration — the same
  authority model as everything else the product reads. If the real suite
  drifts from the committed declaration, the next opt-in run blocks honestly
  (`test-missing`), which is now the **consumer's** staleness, visible in
  its own tree. The runner keeps `REAL_TEST_SCRIPT` — the operator's
  acceptance selection is the runner's own recorded act, and a script name
  encodes no path — and keeps the Signal it submits, which was always the
  operator's ask.
- **No new content authority:** the runner performs no byte-identity or
  content check of the consumer's files against the twin's. The product's
  own validation (schema at `procedure accept` and `case open --from`)
  already gates; the runner making the twin the authority over the
  consumer's declaration would invert whose declaration it is. That the
  committed Procedure is byte-identical to the twin's is a fact recorded
  below, never a machinery gate.
- **The coexistence proof sharpens:** the two declaration files ride along
  in the tracked bytes, so they sit in `foreignBefore` and the byte-identity
  assertion covers them — the product must read them and leave them
  byte-untouched. `PLAYED_HAND_PATHS` is deleted: everything new under
  `.continuity/` must sit at a known product path (`PRODUCT_PATHS`), nothing
  else.
- The narration and the header comment tell the new story honestly: the
  files were read from the consumer's own tracked bytes at HEAD, committed
  by its owner-authorized hand, and this runner wrote no declaration and
  played no hand.

### D-C. The runner's exit-code contract, decided: three documented values

Carried from ADR-0018, kept open in ADR-0019, decided now — not carried a
third time.

- **0** — the machinery held **and** the Case outcome is `verified`.
- **1** — a refusal or a machinery deviation (unchanged meaning: the
  boundary, never the verdict). A run that produces no verdict at all
  remains a machinery deviation, as today.
- **2** — the machinery held and the Run produced an honest verdict that is
  not `verified` (a blocked Case). Exit 2 is **not** a failure of the
  runner: the verdict is the record, and a blocked real Case is a valid
  demonstration.

The reasons, on the record: the product's own CLI already refuses to blur
this — `run start` exits non-zero on a blocked Run (consumer scenario j
asserts exactly that: the wall Run exits 1 while the suite exits 0) — so the
runner flattening every honest verdict to exit 0 made the harness surface
_less_ honest than the product it drives. Automation can now notice a
non-verified verdict without parsing narration, and the
machinery-versus-verdict split is not blurred but sharpened: two distinct,
documented codes, each meaning one thing. Invariant 6 is about never
treating a consumer command's exit code as completion; it does not forbid
the runner from _emitting_ a documented status. Refusals and machinery
deviations stay merged at 1 deliberately: both mean "the machinery did not
complete cleanly", and splitting them further adds surface no consumer
needs.

Mechanically: the verdict-to-exit mapping lives in a small import-safe
module beside the runner (`tools/real-consumer/exit-codes.mjs` — the runner
script gates at import, so it cannot itself be imported by a test),
unit-tested hermetically; the runner imports it. The contract is documented
in the runner's header comment and the README's opt-in-runner paragraph.
The four refusal-mode tests keep asserting exit 1.

### D-D. The third recorded real run — once, and what it proves that the twin cannot

After D-A's commit existed in Nestfolio and D-B/D-C were green,
`pnpm test:real-consumer` ran exactly once, both environment variables set
explicitly. What this run proves that no hermetic twin can: the product
reading a **real consumer's own committed declaration** from tracked bytes
at HEAD, with no played hand anywhere on the real path — a per-assertion
Case on the real level-1 suite, the two declaration files inside the foreign
digest proof, and the new exit contract observed on a real run. The outcome
is recorded verbatim below, at the moment it happened (the increment-10/11
precedent).

### D-E. The chain grows no scenario — and the reasons are stated, not assumed

The hermetic chain does **not** gain a twin-of-adoption scenario, because
the product exercises no new code path: `procedure accept <file>` and
`case open --from <file>` read tracked bytes from the tree they are given,
and scenario j already accepts and opens from files committed in the copy's
own git history before the product reads them. Whose hand committed them is
invisible to the product — that difference lives entirely in this
repository's runner, and the runner's hermetic coverage is where it is
pinned: the fourth refusal mode (D-B) and the exit-mapping unit tests (D-C).
Consumer scenarios a–j, demo scenarios A–K, `TWIN_PROCEDURE`,
`TWIN_PROPOSAL`, `TWIN_TAP_PROCEDURE`, `TWIN_TAP_PROPOSAL`, and both
fixtures stay byte-untouched; `writeProjectProcedure`/`writeCaseProposal`
stay in the harness (scenario j and others still use them).

The word surfaces after the run and not before (the increment-11 timing
rule: no surface states a claim before it is true): the README's ceiling
statement moves to its new honest form — the declaration the recorded run
reads is now the consumer's own committed `.continuity/` files, the
declaration half of real adoption, by the owner's authorization; acceptance
remains per-run in the disposable copy; the runs stay opt-in — and the
README's structure listing and opt-in-runner paragraph absorb D-B/D-C in a
sentence each. ADR-0019 is history and is not edited beyond its Status
line.

### D-F. Self-hosting: the same ten facts, the increment-12 Case

No eleventh fact: the adoption act lives in Nestfolio's tree, and this
repository's facts must never read across that boundary (guard 1 — nothing
here encodes a path into an evidence repository). The self-host tooling
derives the increment from the phase heading and the ADR as increment + 8,
which resolve to increment 12 / ADR-0020 with no constant change. This
repository's own increment-12 Case is opened from the committed proposal
`.continuity/cases/increment-12.case.json` (`case open --from`, ten
conditions), accepted with the human-floor Decision, and run green on the
already-accepted `project.increment-is-complete@1.0.0`, records committed.

## The adoption commit (D-A, recorded verbatim)

Made on 2026-07-26 by this session acting as Nestfolio's authorized
contributor, under the owner's standing authorization (Fabio, live request,
2026-07-25; recorded in ADR-0019):

- Commit `d35d609ae783b4bc4c41650e53956edfbd648a76`
  ("adopt the continuity level-1 definition of done"), on top of
  `4949f2a76c6ca4484a22f5166f59105f5be53d7c`, with a two-sentence body
  naming what the files declare and under whose authorization, and a
  co-author trailer (the increment-11 precedent).
- Diffstat: `2 files changed, 211 insertions(+)` —
  `.continuity/cases/level1.case.json` (188 lines) and
  `.continuity/procedures/project.verify-declared-level1-tests.1.0.0.procedure.json`
  (23 lines). Nothing else in the tree; the working tree was clean before
  and after; nothing was pushed.
- Both files' bytes were captured from the increment-11 runner's own
  constants **before** D-B deleted them — the Procedure serialized from the
  harness's `TWIN_TAP_PROCEDURE`, the proposal by evaluating the runner's
  own `REAL_TEST_NAMES`/`REAL_PROPOSAL` construction verbatim from its
  source text, never retyped — and the committed files' SHA-256 digests
  match that capture exactly (`fbcd34b2e5cacc18…` for the Procedure,
  `055867148628f44e…` for the proposal). The committed Procedure is
  byte-identical to the hermetic twin's TAP-arc Procedure — a fact of this
  narration, not a machinery gate (D-B).

## The real-run outcome (D-D, recorded verbatim)

`CONTINUITY_REAL_CONSUMER=1 CONTINUITY_REAL_CONSUMER_ROOT=~/WebstormProjects/nestfolio
pnpm test:real-consumer`, run once on 2026-07-26 — both variables set
explicitly. No model was invoked and nothing was spent.

- Source at the run: HEAD `d35d609ae783b4bc4c41650e53956edfbd648a76` (the
  adoption commit), working tree clean, 3,746 tracked files, pnpm 10.30.3
  on PATH. The ignored `.env` was present at the source and structurally
  absent from the tracked-bytes copy. The sidecar install left no
  `node_modules` and no lockfile rewrite in the copy.
- The foreign `.continuity/` rode along in the tracked bytes as **38 files**
  — the 36 of increments 10 and 11 plus the two committed declaration files
  — all digested before Continuity ran.
- The real scan proposed the same facts as increment 11, the declared TAP
  variant among them; a person selected `test:continuity-level1:tap` and
  accepted. Bound command: `pnpm run --silent test:continuity-level1:tap`.
- **The runner wrote no declaration and played no hand.** It read the
  per-assertion Procedure (`project.verify-declared-level1-tests@1.0.0`,
  reference taken from the committed file's own `procedure_id`/`version`)
  and the 14-condition definition of done from the consumer's own committed
  bytes in the copy, accepted the Procedure by its committed path, and
  opened the Case with `case open --from` on the committed proposal.
- **The real declared level-1 suite exited 0, and the test Check judged all
  14 declared assertions on the TAP evidence: 14 of 14 passed.** The Case is
  **verified**, per assertion. Run `run-fcc25bf12e0f`, evidence digest
  `sha256:d7b8b60d20c188ed…`.
- Coexistence, proven on the grown foreign `.continuity/`: **38/38 foreign
  files byte-identical** after the whole path ran — the consumer's two
  declaration files among them, read and left byte-untouched. Everything
  the product wrote sat at known product paths (`.gitignore` — written, not
  found — `profile.json`, `ledger/events.jsonl`, `evidence/*`); no
  played-hand category exists any more.
- Source after: HEAD unchanged, working tree exactly as it was. The copy,
  the sidecar, and the pack directory were disposed. The machinery reported
  no deviation; **the runner exited 0 under the new contract** — machinery
  held, verdict `verified` — the exit contract's first real observation. No
  executor bound was tripped.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this
session's. On the record:

1. **The ADR-0020 skeleton was created at checkpoint 1**, not checkpoint 4
   — the increment-11 precedent: the self-host facts read the increment
   from the phase heading and require its ADR present at Proposed, so the
   phase cannot open green without the skeleton. The full record landed at
   checkpoint 4 as the handoff placed it.
2. **The gate refusals now exit through the named `EXIT_MACHINERY`
   constant** — the same value 1 the refusal tests keep asserting;
   presentation of the same contract, not a change to it.
3. **The closing narration gained one sentence reporting the exit-status
   contract** ("this runner reports it as its documented exit status …
   without changing it") beyond the two documentation sentences the handoff
   named — exiting 2 without a word would have made the status less honest
   than the narration around it.
4. **The fourth refusal mode sits after the three gate checks and before
   any stdout narration**, so the existing proof that a refusal writes
   nothing to stdout holds for all four modes unchanged.

## Consequences

### Positive

- The state contract's first clause is demonstrated on a real consumer for
  the first time: everything the recorded run reads as a declaration —
  Procedure and definition of done — is reviewed, Git-committed consumer
  configuration, in the consumer's own tree, and the run verified 14 of 14
  assertions from exactly those bytes.
- The played hand is retired from the real side entirely, with a loud
  refusal in its place. The honesty gap every surface has had to narrate
  ("the harness writes the declaration, labelled as the played hand") is
  closed for the declaration half, and the pinned-name staleness risk moved
  from this repository's runner into the consumer's own tree, where its
  owner can see it.
- The runner's exit status now means something an automation can read: 0
  verified, 1 machinery, 2 honest non-verified verdict — sharper, not
  blurrier, than the flattened 0 it replaces, and observed for real on its
  first run.
- The coexistence proof grew teeth over the declaration itself: the two
  committed files sit inside the 38-file byte-identity assertion, so the
  product provably reads and never rewrites the consumer's declaration.

### Costs and risks

- Nestfolio now depends on **two** unpushed local commits (`4949f2a7`,
  `d35d609a`). If its owner rebases or resets them away, the next opt-in
  run refuses at the fourth mode or at binding — loud, not silent, but a
  dependency on unpushed history all the same.
- The runner hard-codes the two relative declaration paths. They are
  product-shaped paths (`.continuity/procedures/…`, `.continuity/cases/…`),
  not consumer-specific ones, but a consumer that legitimately renames its
  definition-of-done file will hit the fourth refusal until the runner (or
  a future product surface) learns the new name.
- The declaration half without the acceptance half leaves an asymmetry a
  reader must hold: the consumer's tree declares what done means, yet the
  profile that binds the variant script and the ledger that records
  acceptance still live and die with each disposable copy. Increment 13's
  candidate exists precisely to close this.

## Review prompts

- Should the runner's two declaration paths stay hard-coded product paths,
  or should the product itself grow a way for a consumer to name its
  definition-of-done files (a `.continuity/` index, a convention scan) once
  a second real declaration exists?
- Should the ignore-file yield ever land as a field in the acceptance JSON
  record, once anything machine-readable needs to know it? (Carried from
  ADR-0019, still open.)
- When the acceptance half of adoption arrives (increment 13's candidate),
  where do the per-run human-floor Decisions live — in the consumer's own
  committed ledger, and what does the append-only machinery in the
  coexistence proof then have to hold?

## What this increment does not demonstrate

Increment 12 invokes no model anywhere and spends nothing. It does not
demonstrate: the mutation-approval gate, the feedback loop and its guards
(invariant 7), Run resume, semantic scan suggestions, Context Packs or
Areas, escalation or retry, promotion or learning,
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation
only. **No unattended consumer exists:** every Signal and every Run in
every ledger was started by a human at a keyboard — the exit-code contract
is a status a human-started run reports, not an unattended entry point.
Real adoption is demonstrated in its declaration half only: Nestfolio's own
tree carries its reviewed definition of done and Procedure, committed by
its owner-authorized hand and never pushed; acceptance (profile and ledger)
remains a per-run human act in the disposable copy, and no accepted state
lives in the consumer's tree.

## The increment-13 candidates

Named from what this increment actually surfaced, not invented:

1. **The acceptance half of real adoption.** The consumer's tree carrying
   its accepted profile and its own ledger — which needs the append-only
   ledger machinery inside the coexistence proof and a decision about
   where the per-run acceptance Decisions then live. With the declaration
   half committed, this is the natural next honest piece.
2. **The declaration paths as product surface** (review prompt above): a
   consumer's way to name its own definition-of-done files, once a second
   real declaration makes the hard-coded pair visibly parochial.
