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

`tools/real-consumer/run-real-consumer.mjs` gained one opt-in, harness-only
surface: a third environment variable,
`CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE`, operator-named at the moment of
use, holding a file path outside the source repository. When unset, the
runner's behavior is byte-for-byte the increment-13 runner's — evaporation
stays the default; the owner's choice is opt-in per run. The path is
validated pre-copy, refusing loudly (exit 1 via `EXIT_MACHINERY`, nothing
on stdout, no evidence-repository path and no echoed operator path in any
message), with two refusal modes in the family of the existing five: the
path must not resolve inside the source repository — the runner must never
gain a way to write into the consumer's tree; that is the line between the
product's hand and the owner's — and it must not already exist (never
overwrite; the operator names a fresh file per run, and the write itself
uses the exclusive flag so even a race cannot overwrite). Both are
hermetically tested in `refusal.test.ts` alongside the five modes.

The capture is the machinery's last act, gated on the machinery alone:
after the source-untouched checks, before disposal, and only when
`deviations.length === 0`. It writes the post-run ledger's bytes — exactly
the bytes `appendOnlyContinuation` just judged, the byte-exact continuation
of the committed prefix — and narrates the path, the byte count, the
committed-prefix event count, the appended event count, and the SHA-256
digest. **The verdict is not a gate**: a verified (exit 0) and an honestly
non-verified (exit 2) record are equally the owner's to keep; a machinery
deviation captures nothing (never hand the owner bytes from a broken
boundary), and a failure to write the capture file is itself a machinery
deviation. The committed-events narration generalized honestly ("N
committed events" — after D-C the prefix contains run history, not only
acceptance events); the header and closing summary absorbed the
owner's-choice story. The five standing refusal messages, the exit
contract (0/1/2 — ADR-0020 D-C stays decided), the rescan narration, the
coexistence machinery, and the executor's three-variable env allowlist and
command bounds are untouched: the capture variable is the runner's, never
the executor's.

**The across-commits question, resolved on the record:** what pins that
the committed prefix only ever grows is three layers, each at its own
seam — (1) per run, `appendOnlyContinuation` refuses any run that does not
extend HEAD's prefix; (2) at the commit seam, the captured bytes are by
construction the proven continuation, and the committing hand re-checks
prefix preservation before committing (D-C step 3; scenario l's movement 1
pins the same seam hermetically); (3) across commits, append-only is a
**git-history property and the consumer's own concern** — which this
repository, as its own consumer, audits on itself as the eleventh
self-hosting fact (D-F), a pattern any consumer may copy. Deliberately NOT
built: a runner audit of the consumer's git history (chaining-adjacent
surface nobody needs) and any cryptographic substitute (declined in
ADR-0021 until a consumer needs it).

### D-B. Scenario l and demo M: the moving prefix, hermetic before real

**No new product code path.** The ADR-0020 D-E discipline, with the
evidence: replay of a run-history ledger, fingerprint deduplication, and
fresh Case ids per open are all designed core behavior already recorded in
this repository's own committed ledger — it has carried run events since
increment 6 (278 events, 13 Cases at the design session),
`signal.deduplicated` appears three times in it with Cases opened after,
and `case open` mints a fresh Case id on every open. What IS new is
harness machinery, demonstrated hermetically before it touched a real
repository (the increment-10 precedent): the capture surface, the
moving-prefix judgment, and the commit-seam guard.

The shared helper `commitTwinRunHistory` in
`tools/harness/consumer-harness.mjs` plays the capture-then-commit shape
of run history on the twin: the post-run ledger's bytes, captured from a
disposable copy, placed byte-unmodified over the source's ledger, exactly
that one path staged, committed as the twin-owner's own hand. Like
`commitTwinAcceptance`, it asserts nothing itself; the scenario asserts
the commit-seam guard before that hand commits.

Scenario l, four movements: **the first run, remembered** (the acceptance
committed in the scenario-k shape; the per-run arc verified per assertion
in a disposable tracked-bytes copy; the post-run ledger's bytes captured;
the commit-seam guard asserted — the captured bytes begin byte-exactly
with the committed ledger, `seq` continuing, judged by the shared
helper — then the twin-owner's commit, verified to carry the captured
bytes byte-unmodified and only the ledger); **the second run, more
determined** (a fresh copy where the grown ledger arrives as tracked bytes
at HEAD; the rescan preview proposes no change; the repeated Signal
deduplicated — `signal.deduplicated` in the appended history, no second
`signal.accepted`, the original signal id yielded; the Case opened from
the same committed proposal with a fresh Case id; verified per assertion;
no acceptance act anywhere); **the coexistence proof with the moving
prefix** (`appendOnlyContinuation` with the grown committed ledger as the
prefix, `seq` continuing strictly from the grown count, every other
foreign file byte-identical, git status exactly one modified tracked
path); and **the remedy's recovered set grew** (`git restore` mid-suffix
brings back exactly the grown committed history — the first run's Case,
Run, and verdict included — and the next appending command continues
`seq` from it: what is lost is only what was never committed). No new
corruption movement — scenario k already pins the fail-closed refusal at
the public surface, and that proof was not forked or duplicated (ADR-0021
D-C stands). Demo M ("the record moves forward") narrates the same arc,
and the demo's closing summary gained its paragraph. Scenarios a–k, demo
scenarios A–L, both fixtures, and all existing twin constants stayed
byte-untouched; scenario l and demo M are additive only.

### D-C. The fifth recorded run, and the owner's run-history commit

After D-A and D-B were green, in order: the run with capture (all three
variables set explicitly at the keyboard, the capture file named fresh in
the session scratchpad, outside both repositories); the outcome recorded
verbatim below the moment it happened; the commit-seam check by a
throwaway driver in the session scratchpad (never in this repository);
then the owner-authorized hand placing the captured bytes byte-unmodified
over `.continuity/ledger/events.jsonl`, staging exactly that one path, and
making one minimal consumer-plausible commit on top of `8b9d045a`, never
pushed. **Deliberately not committed: evidence — and that is the design,
stated on the record** (see the recorded act below). This increment's
entire Nestfolio modification scope was exactly this: the one file, its
single local commit, and the read-only runs against the source.

### D-D. The sixth recorded run: the moving prefix read back, and the choice stays per-run

After D-C's commit existed: `pnpm test:real-consumer` once more, both
standard variables set, **the capture variable deliberately unset**. It
proves what run 5 cannot and no hermetic twin can on real bytes: the
product reading a real consumer's committed ledger that already contains
run history — 40 committed events replayed from tracked bytes at HEAD,
the rescan proposing no change, the Signal deduplicated against the
committed run-5 signal, a fresh per-run Case verified 14/14 on the real
suite, appended events continuing `seq` from the grown prefix, footprint
exactly one modified tracked path. Its suffix evaporated with the copy,
**deliberately**: the committed history made this run more determined (a
longer known prefix), and this run's non-commitment is itself the record
that the owner's choice is per-run and nothing auto-commits. The outcome —
including the first attempt's crash — is recorded verbatim below.
Nestfolio ends the increment at exactly four unpushed commits, tree clean.

### D-E. The word surfaces after the runs

The increment-11 timing rule held: no surface stated the claim before it
was true. After both recorded runs, the README's ceiling statement moved
to its new honest form — the real consumer's tree carries its standing
state, declaration and acceptance, **and its first run's history**,
committed by its owner's choice; per-run acts remain the opt-in runner
start and the Case Decision; runs remain opt-in and human-started — with
the wording guard, binding: a committed ledger records **what was
verified then, at those digests**; it is history, never a badge on the
tree's current state — no "this tree is verified" phrasing anywhere. The
opt-in-runner paragraph absorbed the capture surface, the structure
listing's runner line absorbed it in a clause, and the demo listing
gained scenario M. ADR-0021 is history: no edit beyond its Status line.
ADR-0020's candidate 2 (the declaration paths as product surface) **stays
filed** — its condition, a second real declaration, has still not
arrived. The ignore-file-yield review prompt is carried again below,
unchanged, still without weight.

### D-F. Self-hosting: an eleventh fact, this time earned

**Why an eleventh fact now, when ADR-0021 declined one:** ADR-0021
declined committed-ledger integrity as duplicative — schema validity and
strict `seq` on the **current bytes** have been fact one since increment 2. The across-commits property is a different fact: **no existing fact
reads git history.** The new fact in `tools/self-host/records.test.ts`
walks `git log --reverse` over this repository's own
`.continuity/ledger/events.jsonl` and asserts every committed revision is
a **byte-prefix of its successor** — 14 revisions green when the design
session verified it, 15 after this increment's own records commit. It is
implemented as a pure decision function (`ledgerRevisionsGrowAppendOnly`)
with its own falsifiability test (fails on a rewritten beginning, a
truncated successor, and an edited middle line at equal length). This is
exactly the property D-A assigns to the consumer's own concern, exercised
by this repository as its own consumer — the pattern a consumer may copy.

The self-host tooling derived the increment from the phase heading and
the ADR as increment + 8 → increment 14 / ADR-0022, no constant change.
`test:tap` publishes **eleven facts** from this checkpoint on. This
repository's own increment-14 Case: committed proposal
`.continuity/cases/increment-14.case.json` (eleven conditions, the same
eleven facts, reading ADR-0022 and the phase heading),
`case open --from`, accepted with the human-floor Decision, run green on
the already-accepted `project.increment-is-complete@1.0.0` — the
Procedure's bytes and digest untouched: conditions live in the proposal,
exactly as the fact count grew across increments 6→8. Records committed.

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

**The first attempt crashed, and the crash is part of this record.**
`CONTINUITY_REAL_CONSUMER=1 CONTINUITY_REAL_CONSUMER_ROOT=~/WebstormProjects/nestfolio
pnpm test:real-consumer` (capture deliberately unset), 2026-07-26, source at
HEAD `5f986a698842a8d274e9fd2b94c8fa87afdff8f9` (the run-history commit),
tree clean. The gates passed, the copy was built, the rescan preview
reported **the committed acceptance is current — the rescan proposes no
change** with the 40-event committed prefix narrated — and then the product
did exactly what the design predicted: it recognized the repeated Signal's
fingerprint in the committed run-5 history and **deduplicated it, exiting 0
with its documented dedup JSON** (`outcome: "deduplicated"`,
`duplicate_of_signal_id`). The runner's own arc code, written in increment
13 against a committed prefix that could not yet contain a Signal, had
never been taught that branch: it crashed unhandled at
`JSON.parse(submitted.stdout).signal.signal_id`
(`TypeError: Cannot read properties of undefined (reading 'signal_id')`),
pnpm reporting exit 1. This was not a product deviation — the product
behaved by design, and scenario l had already pinned the identical dedup
handling hermetically at checkpoint 2 — but a harness gap in the runner's
own narration arc, exposed the first time a real committed prefix carried
run history. The disposable copy was disposed by the runner's own cleanup;
the source was verified untouched (HEAD unchanged, tree clean). The
mechanical fix — the runner reads the documented dedup outcome, continues
the arc on the original signal id, and narrates the deduplication
visibly — is recorded in the deviations below; the run was then repeated.

**The sixth recorded run, after the fix:**
`CONTINUITY_REAL_CONSUMER=1 CONTINUITY_REAL_CONSUMER_ROOT=~/WebstormProjects/nestfolio
pnpm test:real-consumer`, run on 2026-07-26 — both standard variables set
explicitly at the keyboard, **the capture variable deliberately unset**. No
model was invoked and nothing was spent.

- Source at the run: HEAD `5f986a698842a8d274e9fd2b94c8fa87afdff8f9` (the
  run-history commit), working tree clean, 3,749 tracked files. The foreign
  `.continuity/` rode along as 41 files; the committed ledger's **40
  committed events** — acceptance plus the fifth run's history — were the
  prefix, replayed from tracked bytes at HEAD by every product command.
- The rescan preview reported: **the committed acceptance is current — the
  rescan proposes no change.**
- **The Signal was deduplicated against the committed run-5 signal** —
  invariant 3, visible on the real path for the first time: the Gateway
  recognized the fingerprint in the committed history and yielded the
  original id `sig-60edb057dfb1`, recording `signal.deduplicated`, granting
  no authority, and the arc continued on that id. No second
  `signal.accepted` exists.
- A **fresh per-run Case** opened from the same committed proposal,
  accepted with the per-run human-floor Decision; the real declared level-1
  suite exited 0 and the test Check judged **14 of 14** declared assertions
  passed. The Case is **verified**, per assertion. Run `run-9d82447a6178`,
  evidence digest `sha256:24043820ac030224…`.
- Coexistence with the moving prefix, on real bytes: **40/40 foreign files
  byte-identical**, the grown committed ledger **still the byte-exact
  prefix, 36 events appended, `seq` continuing without a gap from event
  40**, git status reporting exactly one modified tracked path — the
  ledger.
- Source after: HEAD unchanged, working tree exactly as it was; no
  deviation; **the runner exited 0**.
- **Its suffix evaporated with the copy, deliberately.** The committed
  history made this run more determined — a 40-event known prefix instead
  of 4 — and this run's non-commitment is itself the record that the
  owner's choice is per-run and nothing auto-commits. Nestfolio ends the
  increment at exactly four unpushed commits, tree clean.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this
session's. On the record:

1. **The two capture-path refusals sit in the operator-input family** —
   immediately after the not-a-git-repository gate and before the
   declaration and acceptance gates — so operator input is validated
   before the source's content is inspected. The handoff placed them "in
   the same family as the five existing refusal modes" without fixing an
   order; this order was the mechanical choice. Inside-source is checked
   before already-exists, so a path inside the source is refused for being
   inside it even when no file exists there yet. The refusals name the
   variable and the rule and never echo an operator path.
2. **The runner's arc learned the documented dedup outcome** — a harness
   fix the sixth run forced, recorded verbatim in the sixth-run section:
   the runner, written in increment 13 against a committed prefix that
   could not yet contain a Signal, read `signal.accepted` JSON
   unconditionally and crashed on the product's documented
   `outcome: "deduplicated"` shape the first time a real committed prefix
   carried run history. The fix reads the documented outcome, continues
   the arc on the original signal id, and narrates the deduplication
   visibly — exactly the handling scenario l had already pinned
   hermetically at checkpoint 2. `packages/` and `apps/` are untouched:
   the product behaved by design on both attempts.
3. **The sixth run's operator also fumbled twice before the runner ever
   started**: `pnpm test:real-consumer` was twice invoked from the wrong
   working directory (the consumer's, where no such script exists), and
   pnpm exited with "command not found" without starting the runner or
   touching anything. Recorded for completeness: the two recorded acts
   remain the two runs the runner actually performed to a verdict, and
   the source was verified untouched after every attempt.
4. **Checkpoint 7 landed as two green commits** — the eleventh fact and
   the completed ADR first, then the Case records — the increment-13
   precedent the handoff itself allows: the increment Case's own
   nothing-uncommitted-outside-`.continuity/` fact requires the ADR and
   the fact committed before the Run that judges them can go green.

## Consequences

### Positive

- The state contract's demonstration now extends **across time** on a real
  consumer: the committed ledger is authoritative standing state that
  grows only by the owner's committed appends, and the sixth recorded run
  replayed a real 40-event committed prefix — acceptance plus a whole
  recorded run — from tracked bytes at HEAD and became more determined by
  it: the repeated ask deduplicated against committed history, invariant 3
  visible on the real path for the first time.
- What ADR-0021 named as the honest cost is closed for the first run: a
  restore now recovers the fifth run's record — its Case, its Run, its 14
  verdicts — not only the acceptance. The consumer's tree remembers a
  verified run for the first time, and what is lost on any restore is
  only what was never committed.
- The hand-off is clean and the line held: the runner hands bytes to a
  file outside the source repository and nothing more; every commit in
  every tree was made by a human hand; the sixth run's evaporated suffix
  is the standing proof the default did not move.
- The append-only guarantee is now stated at all three seams — per run,
  at the commit seam, and across commits — with the third audited by this
  repository on itself as the eleventh fact, the first fact that reads
  git history: the exact pattern a consumer may copy instead of trusting
  a runner or a signature.

### Costs and risks

- Nestfolio now depends on **four** unpushed local commits (`4949f2a7`,
  `d35d609a`, `8b9d045a`, `5f986a69`). Every loss mode is loud, but a
  dependency on unpushed history all the same — and it grows by one per
  increment that commits state.
- The committed record cites Proof it does not carry: a fresh clone reads
  the run's evidence digests as `not-retained`. That is the state
  contract stated honestly, but a reader who wants the raw TAP bytes
  behind a committed verdict must have been there — retention remains
  condition-gated surface.
- The runner's per-run arc is proven by recorded acts, not hermetically:
  the sixth run's first attempt crashed on a branch scenario l had
  already pinned at the harness level, proving exactly that gap — the
  runner's own code between its refusals and its exit is exercised
  nowhere in the chain.
- A committed ledger that grows per committed run has no compaction
  story; nothing needs one yet, and none was built or promised.

## Review prompts

- The runner's arc code is exercised only by recorded acts (the crash in
  the sixth-run record is the proof). Should a later increment give the
  opt-in runner a hermetic full-arc twin drive — the same machinery
  scenario l uses, pointed at the runner script itself — or does the
  recorded-act discipline remain the honest proof for a surface whose
  whole point is the real repository?
- Should the runner's two declaration paths stay hard-coded product
  paths, or should the product grow a way for a consumer to name its
  definition-of-done files once a second real declaration exists?
  (Carried from ADR-0020, candidate 2, still filed.)
- Should the ignore-file yield ever land as a field in the acceptance
  JSON record, once anything machine-readable needs to know it? (Carried
  from ADR-0019/0020/0021, still open, still without weight.)

## What this increment does not demonstrate

Increment 14 invokes no model anywhere and spends nothing. It does not
demonstrate: the mutation-approval gate, the feedback loop and its guards
(invariant 7), Run resume, semantic scan suggestions, Context Packs or
Areas, escalation or retry, promotion or learning,
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation
only. **No unattended consumer exists:** every Signal and every Run in
every ledger was started by a human at a keyboard, and every commit in
every tree was made by a human hand. The consumer's tree now carries
declaration, acceptance, and its first run's committed history, never
pushed; later runs' history remains the owner's per-run choice, and the
sixth run's evaporated suffix is the standing proof that the default did
not move. Committed run history does not make the tree's current state
verified: the ledger records what was verified then, at those digests.

## The increment-15 candidates

Named from what this increment actually surfaced, not invented:

1. **A hermetic full-arc proof for the opt-in runner.** The sixth run's
   first attempt crashed in the runner's own arc code on designed product
   behavior the chain had already pinned at the harness level — proof
   that `run-real-consumer.mjs` between its refusals and its exit is
   exercised by nothing hermetic. The same twin machinery scenario l
   drives could drive the runner script itself against a synthetic
   consumer, pinning the arc, the capture write, and the exit mapping
   without a real repository. Whether that is worth harness surface — or
   whether recorded acts remain the honest proof for a surface whose
   whole point is the real repository — is the design question.
2. **The declaration paths as product surface** (carried from ADR-0020
   via ADR-0021): a consumer's way to name its own definition-of-done
   files, once a second real declaration makes the hard-coded pair
   visibly parochial. Its condition has still not arrived; it stays
   filed.
3. **Retained evidence, when a consumer needs it** (carried from
   ADR-0021's first review prompt, its second half): the committed record
   cites Proof whose payloads a fresh clone reads as `not-retained`.
   The retention/export surface stays condition-gated — a consumer that
   needs the raw bytes behind a committed verdict — and nothing this
   increment saw supplies that condition.
