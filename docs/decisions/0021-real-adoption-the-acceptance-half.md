# ADR-0021: Real Adoption, the Acceptance Half — the Consumer's Committed Profile and Ledger

- Status: **Accepted** (2026-07-26 — Fabio approved the increment-13 closing
  report by starting the increment-14 design session)
- Date: 2026-07-26
- Scope: increment 13 — real adoption in its acceptance half: Nestfolio
  commits, in its own tree and by its owner's standing authorization, the
  three product-written files its own `.continuity/.gitignore` has called
  portable truth since increment 2 — the accepted Project Profile, the
  acceptance ledger, and that courtesy ignore file itself; the opt-in
  runner retires the per-run acceptance acts and reads the consumer's
  committed acceptance from tracked bytes at HEAD, refusing loudly when
  the source does not carry it; the coexistence proof learns the
  append-only class for the committed ledger; the chain pins the
  corrupt-ledger fail-closed refusal at the packed-CLI surface for the
  first time; the fourth recorded opt-in real run proves the whole path on
  the consumer's own committed acceptance.
- Supersedes nothing. Extends ADR-0020 (real adoption, the declaration
  half — whose first increment-13 candidate this record resolves and whose
  acceptance-half review prompt this record closes).

## Context

ADR-0020 closed by naming the asymmetry a reader had to hold: the
consumer's tree declared what done means, yet the profile that binds the
variant script and the ledger that records acceptance still lived and died
with each disposable copy — every opt-in run re-accepted everything from
scratch. Its first increment-13 candidate was exactly this increment. Two
facts the design session verified in the code made the increment small:
the product has signposted it since increment 2 — the `.gitignore` it
writes on `init --accept` says in its own committed bytes that portable
truth (the reviewed profile and the accepted-event ledger) is committed —
and the product already fails closed on a corrupt ledger and validates the
profile on read, so no new product code was expected or written. What was
missing was chain-level pinning (nothing had ever exercised the
corrupt-ledger refusal through the packed CLI) and the acceptance act
itself, performed once and committed.

## Decision

### D-A. The acceptance commit: Nestfolio's tree carries its accepted profile and its acceptance ledger

Nestfolio commits, in its own tree, exactly three product-written files:

1. `.continuity/profile.json` — the accepted Project Profile binding
   `test:continuity-level1:tap` (observe mode), exactly as the product
   writes it;
2. `.continuity/ledger/events.jsonl` — the entire ledger as of the
   acceptance moment: the four acceptance events and nothing else (the
   profile-change Decision, `profile.accepted`, the procedure-acceptance
   Decision, `procedure.accepted` — recorded as they actually happened,
   never hard-coded in machinery);
3. `.continuity/.gitignore` — the product's write-if-absent courtesy file,
   byte-exactly as `init --accept` wrote it. Committing it is
   consumer-plausible (its own header tells the consumer to commit the
   other two), and the product's existing "found, left untouched" behavior
   honors it on every later run.

Whose hand is whose — the capture-then-commit shape, labelled: the product
wrote these bytes in a **disposable tracked-bytes copy** of Nestfolio at
HEAD, driven by the operator at the keyboard through the packed CLI — the
same proposal review and the same two acceptance acts the third recorded
run performed per-run, now performed once, to be committed. The
owner-authorized hand then committed the captured bytes into Nestfolio's
own tree. Continuity-the-product never touched Nestfolio's working tree —
the contract's sentence stays literally true.

Deliberately not committed: no evidence (none exists at the acceptance
moment; the prefix cites none), no per-run history (per-run events live
and die with each disposable copy until Nestfolio's owner chooses to
commit run history — his later choice, not this increment's), no
recorded-answers file (no agent step exists on this path). The standing
acceptance Decisions — profile and Procedure — now live in the consumer's
committed ledger, made once by a human in a copy, committed by the owner's
hand; the per-run Case-acceptance Decision remains per-run, human-floor,
recorded in the disposable copy's ledger. Nothing pre-approves future
Cases; nothing here is promotion, policy, or an unattended step.

### D-B. The runner reads the committed acceptance and accepts nothing but the Case

`tools/real-consumer/run-real-consumer.mjs`:

- **A fifth refusal mode, pre-copy and read-only:** after the fourth mode
  (declaration missing, message untouched), the same `git ls-tree` against
  the source's HEAD tree only checks that `.continuity/profile.json` and
  `.continuity/ledger/events.jsonl` exist at HEAD. If not, the runner
  refuses loudly, exit 1 via `EXIT_MACHINERY`, naming the two relative
  product paths and the acceptance story, naming no path into an evidence
  repository, and writing nothing to stdout. The `.gitignore` is hygiene,
  not acceptance state: not required at HEAD. No fallback path exists in
  either mode.
- **`init --accept` and `procedure accept` are deleted from the runner,
  with no fallback** — and explicitly not kept as a "harmless no-op": on a
  drifted tree, `init --accept` would silently mint an unreviewed
  superseding v2 profile inside the copy, masking the consumer's staleness
  behind a script's acceptance. Retired, not kept in reserve — the same
  principle as ADR-0020 D-B. `REAL_TEST_SCRIPT` is **deleted**: the
  operator's selection now lives in the consumer's committed profile, and
  the runner reads, it does not select.
- **The rescan preview replaces the proposal narration:** the runner runs
  `init --format json` (no `--accept`, no `--test-script`) — on an
  onboarded project this is the rescan preview, re-applying the accepted
  selections — and narrates the proposal facts and the diff: "the
  committed acceptance is current — the rescan proposes no change" when
  the diff is empty, or the diff verbatim otherwise. A proposed diff is
  the **consumer's visible staleness, never a machinery deviation**;
  machinery asserts only that the command exits 0. The bound test command
  is narrated from the consumer's committed profile.
- **Per-run product acts reduce to:** `signal submit` (the operator's
  ask), `case open --from-signal --from` the committed proposal,
  `case accept` (**kept deliberately** — the per-run human-floor
  Decision), `run start` with the reference read from the committed
  Procedure file. The runner performs no content or byte check of the
  consumer's committed acceptance — the product's own gates hold (profile
  validated on read, ledger replay fail-closed, Procedure digest pinned at
  load).
- **The coexistence proof changes class for exactly one file:**
  `ledger/events.jsonl` moves from the byte-identity class to the
  **append-only class** — the committed ledger's bytes are captured before
  the first product command, and after the arc the post-run ledger must
  begin byte-exactly with the committed prefix, every appended line
  parsing as JSON with `seq` continuing strictly from the prefix's event
  count. The proof is the **shared harness helper**
  `appendOnlyContinuation` in `tools/harness/consumer-harness.mjs`, used
  by scenario k, demo L, and the runner — the chain pins the same proof
  the real runner applies. Every other foreign file keeps strict
  byte-identity (the committed profile, ignore file, and both declaration
  files sit inside that assertion). New machinery assertion: **the only
  modified tracked path in the copy is the ledger** (untracked additions
  at known product paths remain legitimate). The narration reports the
  run's entire visible footprint honestly: one appended file.
- The header and narration tell the new story: both halves of the
  consumer's standing state — declaration and acceptance — were read from
  its own tracked bytes at HEAD; this runner accepted nothing but the
  per-run Case Decision.
- **The exit contract is untouched** (ADR-0020 D-C: decided, not
  reopened): 0 / 1 / 2, the fifth refusal exits 1, `exit-codes.mjs`
  unchanged. The refusal suite grows to five hermetically-proven modes;
  the fifth-mode test builds a tiny throwaway repository whose HEAD
  carries both declaration files (dummy bytes — the gate is `ls-tree`
  existence, pre-copy) but no profile or ledger, and asserts exit 1, both
  product paths named, no stdout, and no path into an evidence repository.

### D-C. The chain grows scenario k and demo L — and this time there is a product code path to pin

Both halves, stated plainly:

- **The happy path is not a new product code path** — the same reasoning
  as ADR-0020 D-E: the product reads files from the tree it is given;
  whose commit put them there is invisible to it, and every scenario
  already re-reads existing profile and ledger state on each CLI
  invocation.
- **The corrupt-ledger fail-closed refusal IS a product code path the
  chain had never exercised** through the packed CLI (verified: no
  consumer scenario, demo, or CLI test touched it). A consumer-committed
  ledger invites exactly the hazards that path exists for — merge
  conflicts, rebases, hand edits — so the increment that makes the ledger
  a committed consumer file pins the refusal at the public surface. And
  the **proof machinery is new**: the append-only continuation assertion
  is demonstrated hermetically before it judges a real run (the
  increment-10 precedent).

Scenario k (the same synthetic twin, five movements): the acceptance made
once — the product writes it in a disposable capture copy, the
twin-owner's hand commits the three captured files (the shared
`commitTwinAcceptance` helper) — so the per-run arc runs in a fresh
tracked-bytes copy where the acceptance **arrived as tracked bytes at
HEAD**; the per-run arc (signal → `case open --from` the committed
proposal → the human-floor Case Decision → one Run → verified per
assertion) with no acceptance act anywhere, asserted down to the appended
event types; the sharpened coexistence — committed-prefix byte identity
plus `seq` continuation via the shared helper, every other foreign file
byte-identical, and git status reporting **exactly one modified tracked
path, the ledger** (the committed product ignore file keeps evidence and
lock invisible — the exact footprint, sharper than the runner's general
form); fail-closed at the public surface — a **middle committed line's**
`seq` rewritten (the botched-merge shape; never the trailing newline,
which is the designed crash-tail recovery), any appending command refusing
with the line named and the version-control remedy, the ledger's bytes
unchanged after the refusal — **refused loudly, never repaired**; and the
remedy — restoring the file from the copy's own git history recovers
exactly the committed history (the un-committed per-run suffix is what is
lost, which is why an owner may later choose to commit run history too),
and the next appending command continues `seq` from the committed prefix.

Demo L ("the tree that remembers") narrates the same arc, and the demo's
closing summary gains its paragraph. Scenarios a–j, demo scenarios A–K,
both fixtures, and all existing twin constants stay byte-untouched;
scenario k and demo L are additive only.

### D-D. The fourth recorded real run — once, and what it proves that the twin cannot

After D-A's commit existed in Nestfolio and D-B/D-C were green,
`pnpm test:real-consumer` ran exactly once, both environment variables set
explicitly at the keyboard. What this run proves that no hermetic twin
can: the product reading a **real consumer's committed acceptance** —
profile and ledger — from its own tree's tracked bytes at HEAD, appending
real per-run history after a real committed prefix, a per-assertion Case
verified on the real level-1 suite, the run's entire visible footprint in
the consumer's tree one appended file, and the per-run human acts reduced
to starting the runner and the Case Decision. The outcome is recorded
verbatim below, at the moment it happened (the increment-10/11/12
precedent). The fifth refusal was proven hermetically, never on the real
repository.

### D-E. The word surfaces after the run

The increment-11 timing rule held: no surface stated the claim before it
was true. After the recorded run, the README's ceiling statement moved to
its new honest form — the real consumer's tree carries **both halves** of
its standing state, the declaration and the acceptance, committed by its
owner's authorization; per-run acts are the opt-in runner start and the
Case Decision; runs remain opt-in and human-started — and the README's
demo listing gained scenario L while the structure listing and
opt-in-runner paragraph absorbed D-B in a sentence each. ADR-0020 is
history: no edit beyond its Status line. Of the increment-13 candidates
ADR-0020 filed, candidate 1 is this increment; candidate 2 (the
declaration paths as product surface) **stays filed** — its own condition,
a second real declaration, has not arrived. The ignore-file-yield review
prompt is carried again below, unchanged, still without weight.

### D-F. Self-hosting: the same ten facts, the increment-13 Case

**No eleventh fact, and the reason on the record:** the plausible
eleventh — committed-ledger integrity — has been published as the _first_
fact since increment 2: `tools/self-host/records.test.ts` asserts the
committed ledger's schema validity **and strict seq monotonicity**,
exactly the append-only property this increment demonstrates on a
consumer. Weighed and declined as duplicative, not defaulted.

The self-host tooling derives the increment from the phase heading and the
ADR as increment + 8 → increment 13 / ADR-0021, no constant change. This
repository's own increment-13 Case is opened from the committed proposal
`.continuity/cases/increment-13.case.json` (`case open --from`, ten
conditions — the same ten facts), accepted with the human-floor Decision,
and run green on the already-accepted
`project.increment-is-complete@1.0.0`, records committed.

## The acceptance commit (D-A, recorded verbatim)

Made on 2026-07-26 by this session acting as Nestfolio's authorized
contributor, under the owner's standing authorization (Fabio, live request,
2026-07-25; recorded in ADR-0019).

The capture act, first: the source was verified at HEAD
`d35d609ae783b4bc4c41650e53956edfbd648a76` (the adoption commit) with a
clean working tree; the publishable artifact was packed (continuity@0.1.0);
a disposable tracked-bytes copy was built with the same harness helpers the
runner uses (the source path came from the operator's shell at the moment
of use — the throwaway driver lived in the session scratchpad, never in
this repository); and through the packed CLI, driven by the operator, the
same review the runner used to perform per-run: the proposal was printed
(`continuity init --test-script test:continuity-level1:tap --format json`
— seven deterministic facts, bound command
`pnpm run --silent test:continuity-level1:tap`, mode observe), reviewed,
and accepted (`init --accept --reason reviewed-and-accepted` — profile
`prof-a61cd108f529`, Decision `dec-d5a399dfb77e`), and the committed
Procedure was accepted by its committed path
(`procedure accept … --reason reviewed-and-accepted` — Decision
`dec-a3d4e386d6ac`, digest pinned
`sha256:91a595ea0e78f620728d24a9e36008d65e5f97b05113ad472ffdbb5dce469ae4`,
matching the declaration ADR-0020 recorded). The three files' bytes and
digests were captured; the copy, the sidecar, and the pack directory were
disposed. The captured ledger holds exactly four events, `seq` 1–4: the
profile-change Decision, `profile.accepted`, the procedure-acceptance
Decision, and `procedure.accepted` — the acceptance events and nothing
else. The recorded actor derives from the OS user (`human:fabiovitali`) —
honest: the owner's machine and standing authorization; the timestamps are
the capture act's real clock.

Then the commit, by the owner-authorized hand, the captured bytes placed
byte-unmodified and exactly those three paths staged:

- Commit `8b9d045a40fe92ed490081887bf2ea312322d3c8`
  ("adopt the continuity acceptance: profile and ledger"), on top of
  `d35d609ae783b4bc4c41650e53956edfbd648a76`, with a two-sentence body
  naming both hands — the product wrote these bytes in a disposable copy
  under the operator's review; the owner's authorized hand commits them as
  the project's accepted state — and the co-author trailer (the
  increment-11/12 precedent).
- Diffstat: `3 files changed, 94 insertions(+)` —
  `.continuity/.gitignore` (6 lines), `.continuity/ledger/events.jsonl`
  (4 lines), `.continuity/profile.json` (84 lines). Nothing else in the
  tree; the working tree was clean before and after; nothing was pushed.
- The committed files' SHA-256 digests, matching the capture exactly:
  - `.continuity/.gitignore`
    `abbd6803a0a65b7cc1cfcb0bc4ddc6403e2bf72aa900deb0320b785847c383ba`
    (236 bytes — the product's write-if-absent courtesy file, byte-exactly
    as `init --accept` wrote it);
  - `.continuity/profile.json`
    `8f160b19c0fcbf964b2d8016113006526308d4e0497f61f36fb810dc8464265b`
    (2,088 bytes — Git-portable, no absolute path anywhere);
  - `.continuity/ledger/events.jsonl`
    `af5a6b47a20d00e9d07805a2e457b594ed43bf0c7a1eedbbbb03ac5ae5fd8fdd`
    (3,213 bytes).

Deliberately not committed: no evidence (none exists at the acceptance
moment; the prefix cites none), no per-run history, no recorded-answers
file. The committed ledger's integrity guarantee is schema + strict `seq` +
fail-closed replay + the consumer's own git history; **cryptographic
event-chaining is deliberately not added** — nothing needs it yet, and it
would be surface without a consumer.

## The real-run outcome (D-D, recorded verbatim)

`CONTINUITY_REAL_CONSUMER=1 CONTINUITY_REAL_CONSUMER_ROOT=~/WebstormProjects/nestfolio
pnpm test:real-consumer`, run once on 2026-07-26 — both variables set
explicitly at the keyboard, after D-A's commit existed and D-B/D-C were
green. No model was invoked and nothing was spent.

- Source at the run: HEAD `8b9d045a40fe92ed490081887bf2ea312322d3c8` (the
  acceptance commit), working tree clean, 3,749 tracked files, pnpm 10.30.3
  on PATH. The ignored `.env` was present at the source and structurally
  absent from the tracked-bytes copy. The sidecar install left no
  `node_modules` and no lockfile rewrite in the copy.
- The foreign `.continuity/` rode along in the tracked bytes as **41
  files** — the 38 of increment 12 plus the three committed acceptance
  files — all digested before Continuity ran, the committed ledger's four
  acceptance events captured as the prefix every per-run event must append
  after.
- **The runner performed no acceptance act and selected nothing.** The
  bound test command (`pnpm run --silent test:continuity-level1:tap`) was
  read from the consumer's committed profile. The rescan preview
  (`init --format json`, no `--accept`, no `--test-script`) re-applied the
  accepted selections and reported: **the committed acceptance is current —
  the rescan proposes no change.**
- The per-run product acts were exactly the reduced set: `signal submit`
  (the operator's ask), `case open --from-signal --from` the committed
  proposal, `case accept` (the per-run human-floor Decision — the only
  thing this runner accepted), and `run start` with the reference read from
  the committed Procedure file.
- **The real declared level-1 suite exited 0, and the test Check judged all
  14 declared assertions on the TAP evidence: 14 of 14 passed.** The Case
  is **verified**, per assertion. Run `run-c094e1e220c0`, evidence digest
  `sha256:4298a34f3b5dc684…`.
- Coexistence, proven in its new two-class form: **40/40 foreign files
  byte-identical** — every committed file except the ledger, the committed
  profile, ignore file, and both declaration files among them — and the
  committed ledger **still the byte-exact prefix of the post-run ledger,
  36 events appended, `seq` continuing without a gap from event 4**.
  Everything new sat at known product paths (two content-addressed
  evidence payloads); **git status in the copy reported exactly one
  modified tracked path: `.continuity/ledger/events.jsonl`** — the run's
  entire visible footprint, one appended file.
- Source after: HEAD unchanged, working tree exactly as it was. The copy,
  the sidecar, and the pack directory were disposed. The machinery reported
  no deviation; **the runner exited 0** — machinery held, verdict
  `verified`.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this
session's. On the record:

1. **`buildTwinSource` gained a `plantForeignIgnoreFile` option** (default
   true; scenarios i and j byte-unchanged in behavior). Scenario k's
   movement 3 requires the committed ignore file to keep evidence and lock
   invisible, which only the product's own write-if-absent file does — the
   twin's planted foreign ignore file deliberately yields nothing — so
   scenario k builds its twin without the planted file, the real
   consumer's shape exactly.
2. **The corrupt-ledger refusal exits 2**, the CLI's documented
   fail-closed persistence exit, not 1. The handoff asked for "non-zero";
   scenario k and demo L assert the exact documented value.
3. **Checkpoint 6 landed as two green commits** — the completed ADR first,
   then the Case records: the increment Case's own
   nothing-uncommitted-outside-`.continuity/` fact requires the ADR
   committed before the Run that judges it can go green.
4. **The stop-and-ask HEAD condition was read as "HEAD is where this
   increment's own acts left it":** at the capture act HEAD was
   `d35d609a` as written; at the recorded run HEAD was the acceptance
   commit `8b9d045a` — which D-D itself requires to exist before the run —
   on top of `d35d609a`, working tree clean at both moments.

## Consequences

### Positive

- The state contract's full first sentence is demonstrated on a real
  consumer for the first time: reviewed Git-portable configuration **and
  the immutable accepted-event ledger** are authoritative in the
  consumer's own tree, and the fourth recorded run read both halves from
  tracked bytes at HEAD and verified 14 of 14 assertions from exactly
  those bytes.
- The asymmetry ADR-0020 closed on is gone: per-run human acts are reduced
  to starting the runner and the Case Decision, and every standing
  Decision — profile and Procedure acceptance — is committed history in
  the consumer's tree, made once by a human.
- The run's footprint over a real repository is now provable and tiny: one
  appended file whose committed beginning never changes. The append-only
  class gives the coexistence proof teeth over history itself, not only
  over bytes.
- The corrupt-ledger fail-closed refusal is pinned at the public surface
  for the first time, with its version-control remedy demonstrated —
  exactly the hazards a consumer-committed ledger invites (botched merges,
  hand edits) now have a chain-pinned answer.

### Costs and risks

- Nestfolio now depends on **three** unpushed local commits (`4949f2a7`,
  `d35d609a`, `8b9d045a`). Every loss mode is loud (a refusal at the
  fourth or fifth gate, a digest mismatch at load), but a dependency on
  unpushed history all the same.
- The runner hard-codes four relative product paths (two declaration, two
  acceptance). The acceptance pair are the product's own fixed paths; the
  declaration pair remain the parochial ones ADR-0020 named, and stay
  filed as candidate 2.
- The committed acceptance can go stale against a moving declaration. The
  rescan preview narrates the staleness verbatim and the runner refuses to
  paper over it — but a person must then act in the consumer's tree;
  nothing here does it for them.
- The per-run suffix is unrecorded history: a restore after corruption
  recovers exactly the committed prefix, and everything since is gone.
  That is the honest cost of committing only the acceptance, and it is
  what the owner's later choice to commit run history exists to close.

## Review prompts

- When the owner chooses to commit run history (the filed candidate), the
  committed prefix grows with every committed run: does the append-only
  proof simply move its prefix, and do the content-addressed evidence
  payloads the run events cite join the committed set or stay local and
  restorable-by-absence?
- Should the runner's two declaration paths stay hard-coded product paths,
  or should the product grow a way for a consumer to name its
  definition-of-done files once a second real declaration exists? (Carried
  from ADR-0020, candidate 2, still filed.)
- Should the ignore-file yield ever land as a field in the acceptance JSON
  record, once anything machine-readable needs to know it? (Carried from
  ADR-0019 and ADR-0020, still open, still without weight.)

## What this increment does not demonstrate

Increment 13 invokes no model anywhere and spends nothing. It does not
demonstrate: the mutation-approval gate, the feedback loop and its guards
(invariant 7), Run resume, semantic scan suggestions, Context Packs or
Areas, escalation or retry, promotion or learning,
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation
only. **No unattended consumer exists:** every Signal and every Run in
every ledger was started by a human at a keyboard. Real adoption is now
demonstrated in both halves — declaration and acceptance — as committed
standing state in the consumer's own tree, never pushed; the per-run
Case-acceptance Decision remains a per-run human act in the disposable
copy, and per-run history still lives and dies with each copy.

## The increment-14 candidates

Named from what this increment actually surfaced, not invented:

1. **Committed run history, by the owner's choice.** This increment
   surfaced its absence twice on the record: the restore remedy recovers
   only the committed prefix (the per-run suffix is what is lost), and
   every run's verified Case still evaporates with its copy. The owner
   committing the post-run ledger — and deciding what the append-only
   proof and the evidence payloads become when the committed prefix grows
   per run — is the natural next honest piece.
2. **The declaration paths as product surface** (carried from ADR-0020):
   a consumer's way to name its own definition-of-done files, once a
   second real declaration makes the hard-coded pair visibly parochial.
   Its condition has not arrived; it stays filed.
