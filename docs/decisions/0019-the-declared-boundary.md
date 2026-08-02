# ADR-0019: The Declared Boundary — TAP by Declaration, the Yielded Ignore File, and Guard 1 at Zero

- Status: **Accepted** (2026-07-26 — Fabio approved the increment-11 closing
  report by starting the increment-12 design session)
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

## Context

ADR-0018 closed by filing two candidates from what increment 10 actually
surfaced: the spec-format gap (its D3 — the first real onboarded project got
one completion condition on one exit code, because its real reporter is
spec-not-TAP and the shipped test Check reads TAP only) and the `.gitignore`
wart (its D4 — `initializeWorkspace` wrote `.continuity/.gitignore`
unconditionally, a silent clobber waiting for the first consumer that
carries its own). Its review prompts also left the guard-1 allowlist open:
one sanctioned exception, the runner's default source path. The increment-11
design session resolved all three, and one new authorization changed what is
reachable: Fabio (live request, 2026-07-25) authorized modifying Nestfolio —
his own single-author, experimental, never-deployed project — whenever a
change serves Continuity's development. This record documents the
resolutions, the durable boundary amendment that authorization required, and
what was built on them.

## Decision

### D-A. The report-format fork is resolved consumer-side: the product reads exactly one machine-readable test-report format, TAP

No spec-reporter Check is built, no 1.1.0 of the test Check, no format
auto-detection, ever. The reasons, on the record:

- Node's spec reporter is a human-facing format with **no stability
  contract** — glyphs, indentation, durations, and summary lines are
  cosmetics that may change across Node versions with no compatibility
  promise. A Check that parses it makes Run verdicts hostage to those
  cosmetics: a verdict flipping from verified to `report-unparseable`
  because a Node minor changed a glyph is exactly the flake surface the
  product's most load-bearing judgment must not have. TAP 13 is a specified
  format, and the shipped parser deliberately reads a small subset of it.
- Two grammars behind one meaning is the adapter-sprawl trap: a second Check
  (or a widened one) claiming the same semantics with different fragility is
  the first step toward a general report-parsing framework, and Check-count
  discipline is a product property — three Checks shipped, each earning its
  keep. The count stays three.
- The evidence digest pins captured bytes; what must not vary is their
  **interpretation**. A dual-grammar Check whose parse path depends on
  detecting which format arrived reintroduces exactly the auto-detection
  this resolution rules out.
- TAP is Node's own test runner's machine-readable reporter, one flag away
  (`--test-reporter=tap`) in every Node version the product supports.
  Declaring the evidence format is part of the consumer's declaration — the
  same authority model as everything else the product reads.

And the product says it out loud, so the next real consumer hits a signpost
instead of a wall — on five surfaces: this record; the README (D-F); the
test Check's sharpened refusal detail (D-F); the chain itself, where the new
twin arc demonstrates the one-line move end to end (D-B); and the real
consumer, where the move was actually made and recorded (D-C). Where a
declaration emits only spec, `official.declared-command-succeeds` remains
the honest judge (ADR-0018 D3, unchanged, still demonstrated by scenario i
and demo J).

### D-B. The twin demonstrates the wall and the move (consumer-test scenario j, demo scenario K)

A new arc on the existing twin, whose suite has three named tests, so a
per-assertion Case is visibly per-assertion. One per-assertion definition of
done (`project.verify-declared-level1-tests@1.0.0` plus a three-condition
proposal, one condition per named test) serves the whole arc:

1. **The wall.** Bound to the spec-emitting script and judged by
   `official.declared-test-passes@1.0.0`: the suite exits 0 and the Case is
   **blocked**, every condition `report-unparseable` — exit code zero is not
   completion when the declared evidence cannot be read. This is invariant 6
   in its sharpest form yet.
2. **The move, by the consumer's own hand.** The played project hand adds
   the one-line TAP variant
   (`"test:continuity-level1:tap": "node --test --test-reporter=tap tests/continuity-level-1.test.mjs"`)
   to its own `package.json` and commits it. The rescan shows **no diff** —
   a new script nobody binds produces no diff, already the product's honest
   rule — and a person rebinds with
   `continuity init --accept --test-script test:continuity-level1:tap`, a
   superseding acceptance with its own Decision.
3. **Per-assertion completion.** The same definition of done runs
   **verified**, one condition per named test, each with content-addressed
   Proof; the fail-when-false beat breaks the level-1 system by the
   project's own hand and the same definition of done is **blocked, naming
   that condition** (`counts-facts`, `test-failed`) while the others pass.

Shipped as a new scenario j and demo scenario K rather than growing i/J:
scenario i and demo J keep the one-condition exit-code arc — the product's
honest judge wherever a declaration emits only spec — and `TWIN_PROCEDURE`
and `TWIN_PROPOSAL` stay byte-identical, used by them verbatim.

### D-C. The real move, by the consumer's owner-authorized hand — and the second real run

Fabio's 2026-07-25 authorization made the consumer's move makeable: the
declaration is still the consumer's own act (D-A stands untouched as a
product decision), and this consumer's owner authorized making it. The scope
was deliberately the smallest change with real value — exactly the move the
signpost tells every real consumer to make: one line in Nestfolio's real
`package.json`, one minimal local commit, nothing else in its tree, never
pushed. Then the second opt-in real run, once, after the guard-1 change, so
the env-only happy path was proven for real in the same increment that
introduced it. The runner's real side moved to the per-assertion shape: the
twin's TAP-arc Procedure byte-identical, the definition of done naming all
14 declared tests of the real level-1 suite (read from the suite file as a
targeted fact check; running it was not one — its first execution on the new
selection was the recorded one). The outcome is recorded verbatim below, at
the moment it happened (increment 10's precedent).

What this bought that the twin cannot: per-assertion completion conditions —
the product's own preferred evidence shape — verified on the first real
onboarded project, and the signpost proven as a real consumer's actual
one-line move rather than only a hermetic rehearsal. Increment 10's
twin↔real byte-identity (its deviation 4) is deliberately departed from on
the proposal side: the real declaration changed, by its owner's hand, so the
real definition of done carries the real suite's own names; the Procedure
side keeps the byte-identity. The runner's honesty contract (ADR-0018 D7) is
unchanged: the verdict is the record, a blocked real Case is a valid
demonstration, and the runner exits non-zero only on machinery deviation.

### D-D. The `.gitignore` wart: write-if-absent, and the yield said out loud

`initializeWorkspace` writes `.continuity/.gitignore` **only when none
exists** (an atomic `wx` create). An existing file — the consumer's own or
this product's from an earlier acceptance — is left byte-untouched, and the
acceptance narration says so in one neutral sentence naming the three local
categories the consumer may want ignored (`evidence/`, `diagnostics/`,
`lock`). Neutral because "found, left untouched" is true whoever wrote it.
The sentence lives in the text narration only; the acceptance JSON record is
unchanged — the record schemas gain no field for a courtesy.

The rejected shapes: **merge** (the product editing a consumer-owned file's
content is a silent rewrite of consumer configuration — the exact class of
write invariant 8's last clause and Observe mode exist to rule out; merge
semantics for ignore files are murky besides) and **refuse** (the ignore
file is a courtesy, and a courtesy must not gate acceptance; failing a whole
onboarding because a nicety cannot be written is disproportionate).

The fix is pinned by the chain, not by trust: `buildTwinSource` plants a
consumer-owned `.continuity/.gitignore` with distinctive bytes that
deliberately ignore none of the product's local categories, and the
coexistence digest proof now fails on every chain run if anyone reverts to
the unconditional write. The honest consequence is told, not hidden: with
the product's ignore rules yielded, the evidence payloads are visible as
untracked files at known product paths in the copy's git status, and the
scenario assertions and demo narration account for them. Unit tests cover
both branches (absent → written; present → kept byte-identical). The opt-in
runner needed no change: its digest-every-foreign-file proof already covers
a future Nestfolio-owned `.gitignore` (the real Nestfolio carries none
today, so the real run took the written branch).

### D-E. Guard 1 returns to zero exceptions: the operator names the source at the moment of use

`CONTINUITY_REAL_CONSUMER_ROOT` is required. The runner's default path
literal is deleted, and with it the `EVIDENCE_REACH_ALLOWED_FILES` allowlist
in the boundary guard. Guard 1 claims again, truthfully and without
exceptions, that **nothing in this repository encodes a path into an
evidence repository** — and it scans the runner's own file. The runner still
refuses loudly, never skips: three refusal modes (gate variable unset, root
variable unset, root not a git repository), each exiting non-zero with a
message that names the variables and never a path into an evidence
repository (the in-file example is the generic `/path/to/the-real-consumer`),
proven by hermetic tests. Guard 1's `EVIDENCE_REPOSITORIES` list keeps
naming both repositories, Nestfolio included: Fabio's authorization governs
what a development session may do in his repository, never what Continuity's
own files may encode. Continuity stays portable and independent of any
consumer's location.

### D-F. The word surfaces

- The test Check's `report-unparseable` detail now names today's most common
  cause and the one-line fix: `node --test` emits the spec reporter by
  default when run non-interactively, and a `--test-reporter=tap` variant
  script is the consumer's own way to declare TAP evidence. **Ruling:
  reason codes and pass/fail semantics are pinned contract; detail prose is
  presentation within 1.0.0.** The definition JSON
  (`declared-test-passes.1.0.0.check.json`) is untouched — its bytes stay
  exactly as every committed record knows them — and no schema pins the
  detail string (verified before editing). The `citations-are-grounded`
  Check's unparseable message is a different context and stays untouched.
- The README states the one-format decision as a product decision, adds the
  scenario-K bullet, and moves the ceiling statement to its new honest form
  (after checkpoint 6, so no surface ever stated the claim before it was
  true): the real declared level-1 suite now has a per-assertion verified
  Case, after Nestfolio's owner declared the TAP variant by his own
  authorization — exactly the signposted move — run opt-in against a
  disposable tracked-bytes copy; the Nx fan-out and the dependency install
  remain out.
- The fixture README points at the same signpost at its exit-code-Check
  mention. `TWIN_PROPOSAL`'s `intended_outcome` stays byte-identical (D-B).

### D-G. Self-hosting: the same ten facts, the increment-11 Case

No eleventh fact — nothing in this increment adds a decidable fact worth
publishing; the wart fix and the twin arcs live on evidence surfaces the ten
facts do not read. The self-host tooling needed no constant change: it
derives the increment from the phase heading and the ADR as increment + 8,
which now resolve to increment 11 / ADR-0019. This repository's own
increment-11 Case was opened from the committed proposal
`.continuity/cases/increment-11.case.json` (`case open --from`, ten
conditions), accepted with the human-floor Decision, and run green on the
already-accepted `project.increment-is-complete@1.0.0` — every condition
verified with Proof (Run `run-5319c6cb87f2`), records committed.

### The boundary amendment (durable-contract change, by product decision)

The durable "Consumer and evidence boundaries" section of the operating
contract is amended deliberately — the layering rule requires exactly this
for a durable-section change, and this record is where it is recorded:
`~/WebstormProjects/nestfolio` moves from read-only evidence to
**owner-authorized testbed** (Fabio, live request, 2026-07-25 — his own
single-author, experimental, never-deployed project; it may be modified when
a change serves Continuity's development, with each increment's phase
section bounding the exact scope; this increment's scope was D-C only).
`~/WebstormProjects/continuity-lab` remains read-only evidence. Pushing,
tagging, or opening a pull request in Nestfolio still requires Fabio's
explicit request; the copy rules are unchanged (tracked bytes at HEAD only);
and the authorization is for a development session acting as Nestfolio's
authorized contributor — Continuity-the-product still never mutates any
working tree.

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

The handoff's design outcomes were binding; mechanical detail was this
session's. On the record:

1. **The yield sentence is narration only.** The handoff left it to the
   session whether the sentence also lands as a field in the acceptance JSON
   record; it does not. The narration is the contract here, and the record
   schemas gain no field for a courtesy — nothing machine-readable needs to
   know it yet (a review prompt below keeps the question alive).
2. **One definition of done serves the wall and the move.** Scenario j and
   demo K use a single per-assertion Procedure and proposal for the blocked
   arc and the verified arc, rather than separate definitions — the same
   file blocked on unreadable evidence and verified after the consumer's
   move is a sharper demonstration of invariant 6 than two files would be.
3. **The real runner reuses the twin's TAP-arc Procedure byte-identically**
   (`project.verify-declared-level1-tests@1.0.0`) and departs from
   byte-identity only on the proposal, which carries the real suite's own 14
   test names (D-C records the reason: the real declaration changed, by its
   owner's hand).
4. **The real test names are pinned in the runner** from a targeted fact
   check of the suite file, as the handoff permitted. A future Nestfolio
   HEAD that renames or removes tests will surface as `test-missing`
   conditions on the next opt-in run — an honest blocked Case, not a
   machinery failure.
5. **Scenario j also pins the sharpened refusal wording** (the signpost
   names the spec default and `--test-reporter=tap`), an assertion the
   handoff did not require; it keeps the D-F presentation from silently
   regressing while explicitly not being contract.
6. **Nestfolio's commit carries a two-sentence body and a co-author
   trailer** beyond the required subject-naming-its-purpose — minimal,
   consumer-plausible, and honest about how the line got there.

## Consequences

### Positive

- Invariant 6 has its sharpest demonstration to date, hermetically and for
  real: the same suite, the same exit code 0 — refused when the declared
  evidence cannot be read, verified per-assertion when the consumer declares
  readable evidence. Completion follows declared Checks and Proof, not
  command success, and now visibly not report-format luck either.
- Per-assertion completion conditions — the product's preferred evidence
  shape — are verified on the first real onboarded project, 14 of 14, where
  increment 10 had one condition on one exit code.
- The declared boundary is a decision with reasons, not a gap: the product's
  reading vocabulary stays one specified format and three Checks, and the
  verdict surface cannot be destabilized by cosmetic reporter changes.
- The signpost is proven end to end as an actual consumer move: named in the
  refusal detail, shown hermetically in the chain, and made for real by the
  consumer's owner as one line and one commit.
- Guard 1 is truthful again with zero exceptions, and the Observe-mode write
  boundary is corrected (write-if-absent) with the fix pinned by the
  coexistence digest proof on every chain run.

### Costs and risks

- The boundary shifts a small burden onto consumers: a project whose suite
  emits only spec gets exit-code evidence until it declares a TAP variant.
  The product accepts that cost deliberately, for verdict stability, and
  pays it back with the signpost.
- Real adoption has still not happened: the real Procedure and Case proposal
  were written into the disposable copy by this repository's harness,
  labelled as the played project hand. Nestfolio's own tree carries the
  variant script and nothing of ours.
- The runner's pinned real test names go stale if the real suite changes; the
  staleness surfaces only on the next opt-in run, as honest `test-missing`
  conditions rather than silently.
- The TAP variant lives only as a local Nestfolio commit. If its owner
  rebases or resets it away, the next opt-in run refuses at binding (the
  selected script no longer resolves) — loud, not silent, but a dependency
  on an unpushed commit all the same.
- A consumer whose own `.continuity/.gitignore` ignores nothing of the
  product's will see product locals as untracked noise in its git status;
  the acceptance narration names the three categories, and the rest is the
  consumer's own ignore policy.

## Review prompts

- Should a blocked real Case make the opt-in runner exit non-zero so
  automation can notice it without parsing the narration — or does that
  blur the machinery-vs-verdict split that keeps the runner honest?
  (Carried from ADR-0018, still open, deliberately.)
- Should the runner derive the real test names from the suite file at run
  time instead of pinning them in the runner — freshness against the
  reviewability of a pinned list?
- Should the ignore-file yield ever land as a field in the acceptance JSON
  record, once anything machine-readable needs to know it?

## What this increment does not demonstrate

Increment 11 invokes no model anywhere and spends nothing. It does not
demonstrate: the mutation-approval gate, the feedback loop and its guards
(invariant 7), Run resume, semantic scan suggestions, Context Packs or
Areas, escalation or retry, promotion or learning,
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation only.
**No unattended consumer exists:** every Signal and every Run in every
ledger was started by a human at a keyboard. Nestfolio was modified by
exactly one owner-authorized line and its commit — a declaration change,
made under Fabio's 2026-07-25 authorization, never pushed. Real adoption —
the consumer committing its own reviewed `.continuity/` — has still not
happened and is not claimed.

## The increment-12 candidates

Named from what this increment actually surfaced, not invented:

1. **Real adoption is now reachable.** With the owner's standing
   authorization, Nestfolio committing its own reviewed `.continuity/` —
   profile, Procedure, definition of done, reviewed and accepted in its own
   tree — is possible for the first time. A design session must decide if
   and how (what Nestfolio commits, who reviews, what the opt-in runner then
   stops writing as the played hand, and what "real adoption" honestly
   claims); it is not authorized by this increment.
2. **The runner's exit-code contract for automation** (ADR-0018's still-open
   review prompt, carried again): whether a blocked real Case should exit
   non-zero so automation notices without parsing narration, or whether the
   machinery-vs-verdict split is the more honest permanent shape.

A minor third, filed without weight: the pinned-versus-derived real test
names question (review prompt above) is small enough to fold into whichever
increment next touches the runner.
