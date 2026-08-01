# The closing audit — consolidation session `C14`

> **Status: the audit's own record, dated 2026-07-31.** Written by consolidation
> session `C14` on branch `consolidation/14-close`, from baseline
> `d4f1fe9d01c9a4d5bcf32deff78eae2d8267c02c` (the tip of `consolidation/13-validation`,
> confirmed by `git log --oneline -3` before branching).
>
> This document is the **traceable inventory** the program's §4.4 requires of a
> documentation session: every gate is demonstrated against a file, a symbol, or
> an executed command and its exit code, **before** anything is concluded. It is
> a dated snapshot and is not maintained afterwards. What survives it lives in
> ADR-0053 and in the five maintained records.

**Read `git log --oneline -3` first, and say which commit you started from.** The
answer: `d4f1fe9`, `3a3c4f3`, `72d9527`. `C13`'s closing report added no commit
after `d4f1fe9`, so the handoff's baseline stands unchanged. `git worktree list`
showed only the repository itself, and `git status --short` was empty.

**§6 of the consolidation program has no `C14` matrix.** Checked, not assumed:
the matrices cover `C03`–`C09`, the seven sessions that touch a concurrency or a
crash boundary. `C14` touches neither. §6 is read anyway, because it is the
inventory that decides which files fill lane 3, and auditing that assignment is
part of this session's work package.

---

## 1. The reconstruction

The instruction is to reconstruct the implemented architecture **from repository
documents alone**, then to say every place it disagrees with the code. So the
first pass read only [`current-architecture.md`](../architecture/current-architecture.md),
[`invariant-matrix.md`](../architecture/invariant-matrix.md),
[`decisions/README.md`](../decisions/README.md),
[`deferral-and-build-order-status.md`](../engineering/deferral-and-build-order-status.md)
and [`consolidation-program.md`](../engineering/consolidation-program.md); the
second pass checked each statement against a symbol.

### 1.1 What the documents say, and what the code answers

| Claim, from the documents                                                                                                | Checked against                                                                                                                                                            | Verdict                   |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Seven packages and apps; dependencies point inward; apps are the only roots                                              | `packages/{contracts,core,storage,runtime,project}`, `apps/{continuity,studio}`                                                                                            | **holds**                 |
| 48 JSON Schemas, 23 of them event payloads                                                                               | `ls packages/contracts/schemas/*.json` → 48; `event-*.schema.json` → 23                                                                                                    | **holds**                 |
| Five typed executors, a closed set                                                                                       | `procedure-definition.schema.json` `$defs` with an `executor` property → `command`, `check`, `delegation`, `publish`, `agent_step` (`inference` with its frozen alias) = 5 | **holds**                 |
| Four product-owned Checks, in one registry pairing definition with evaluator                                             | `OFFICIAL_CHECKS` in `packages/runtime/src/official-checks.ts` — four rows, each `{document, evaluator}`                                                                   | **holds**                 |
| Exit codes 0/1/2/3 and nothing else                                                                                      | `packages/core/src/errors.ts` — `exitCode: 1 \| 2 \| 3` at five construction sites                                                                                         | **holds**                 |
| `.continuity/` is the whole of the state; evidence, diagnostics and lock ignored                                         | `.continuity/.gitignore` names `evidence/`, `diagnostics/`, `lock`                                                                                                         | **holds**                 |
| Ledger format 2, one line per transition, behind a digest-carrying header                                                | header line carries `{"ledger_format":2,"converted_from":{...,"events":338}}`                                                                                              | **holds**                 |
| **On this repository: 595 transition lines, 790 events, `seq` 1..790 contiguous**                                        | replay: **596** transitions, **792** events, `seq` 1..792 contiguous                                                                                                       | **FALSE — finding F1**    |
| One command, one replay; a `ReadSession` per command, never retained                                                     | `packages/core/src/application/read-session.ts`; `read-session.test.ts` replay counter                                                                                     | **holds**                 |
| Two locks; the writer lock never held across a step                                                                      | `packages/storage/src/lock.ts`; `withWriteSession` at `application/context.ts`                                                                                             | **holds**                 |
| One resolved plan per Run; two inputs revalidated under the writer session                                               | `application/run-plan.ts`, `assertRunAuthorityUnmoved` in `application/runs.ts`                                                                                            | **holds**                 |
| One compiler, both Procedure kinds, closed handler table whose last arm is `never`                                       | `application/procedure-plan.ts`; `procedure-compiler.test.ts`                                                                                                              | **holds**                 |
| A continuation is a new Run; `CONTINUATION_OF` is a total function                                                       | `application/resume-plan.ts:85`; the only readers are `procedure-plan.ts` and `application/studio.ts`                                                                      | **holds**                 |
| **Exactly two provider writes**                                                                                          | `PublicationPort.pushCandidate`, `PublicationPort.openPullRequest`; no third write anywhere                                                                                | **holds**                 |
| **Four provider reads: the tracker's issue page, and the publication path's repository, base-ref and `ls-remote` reads** | four reads exist, and they are **not these four**: `resolveTarget` is local `git config`, and the pull-request observation `C08` added is missing from the list            | **FALSE — finding F2**    |
| CLI verbs include `verify-history`                                                                                       | `apps/continuity/src/args.ts` `Command` union — sixteen kinds, exactly §7's list                                                                                           | **holds**                 |
| Contract versions: envelope 0.11.0, explanation 0.6.0, Procedure 0.4.0, …                                                | asserted by `doc-claims.test.ts` against each schema's own writable version; lane 6 green                                                                                  | **holds, and is checked** |
| Studio's browser bundle imports **one value** from anywhere                                                              | `@continuity/contracts/studio-capability`; guard 15                                                                                                                        | **holds**                 |
| Nx orchestrates build, lint, typecheck and `nx e2e studio`, and no unit tests                                            | `lane-assignment.test.ts` — no project declares a `test` target; `nx.json` has no `test` default                                                                           | **holds**                 |

### 1.2 What could not be reconstructed from the documents alone

Two things, and both are honest gaps rather than defects:

- **the lane manifest is the architecture of the verification set, and no
  architecture document names it.** `current-architecture.md` describes the
  product; §4.6 of the program names eight lanes in prose; only
  `tools/lanes/lanes.mjs` says which file is in which. A contributor
  reconstructing "how is this verified?" from documents alone gets eight
  sentences and no roster. This is recorded rather than repaired: the manifest is
  itself a maintained authority with an owner sentence per lane, and pointing at
  it is what `current-architecture.md` §11 is for.
- **replays per command** are named as a standing metric (§4.7) and measured
  nowhere durable. `C03` measured them once, in ADR-0042; the executable
  counters live in `read-session.test.ts` and `studio-snapshot.test.ts` and
  assert **one**, which is the fact that matters. §6 below measures the rest.

---

## 2. The nineteen audit gates

Every behavioural gate is decided by an **executed command and its exit code**,
never by a reading of the code. Every structural gate names a file and a symbol.
All eight lanes were run individually at this baseline, and `pnpm verify` was run
as a chain; §5 carries the exit codes.

| #   | Gate                                                                                                                                    | Evidence                                                                                                                                                                                                                                                                                                                                                                              | Verdict                                      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| 1   | One Profile resolution and one projection serve each command                                                                            | `read-session.test.ts` — _replays once for one query_, _replays once for a command that asks four questions_, _replays once for a whole Studio snapshot_, each judged by an instrumented replay counter. `pnpm lane:3-faults` exit **0**                                                                                                                                              | **passes**                                   |
| 2   | Read-only queries append no events and write no files, at read/write granularity                                                        | `read-session.test.ts` — five assertions over every materialization state, each judged by ledger delta and by the file's presence; `studio-snapshot.test.ts` — _touches only read methods, on only the ports the queries need_ and _reports a write through an allowed port as a violation, so the proof can fail_. Lane 3 exit **0**                                                 | **passes**                                   |
| 3   | Studio derives one document from one immutable read session                                                                             | `studio-snapshot.test.ts` — _is the document it would have been without the barrier_, _replays once_, _builds the same document in both modes_. Lane 3 exit **0**; `studio-server.test.ts` — _serves the same document file mode writes, through the one construction_, lane 5 exit **0**                                                                                             | **passes**                                   |
| 4   | One documented Run authority rule governs every start                                                                                   | `ResolvedRunPlan` in `application/run-plan.ts`; ADR-0044 D-B classifies every input once; `run-authority.test.ts` — _constructs exactly one projection before the writer lock is taken_. Lane 3 exit **0**                                                                                                                                                                            | **passes**                                   |
| 5   | Authority cannot silently supersede a prepared plan across `run.started`                                                                | `run-authority.test.ts` — _refuses a plan prepared under a Profile that no longer governs_, _…under a Decision the Case has since superseded_, _starts when the Profile was re-accepted with the same bytes_, plus exit-3 and completed-Case rows. The Procedure-bytes row is answered by ADR-0044 D-F **with a recorded reason**, as §6 requires                                     | **passes**                                   |
| 6   | Invalid dataflow refused before `run.started`; no structural refusal leaves a started Run without an outcome                            | `procedure-compiler.test.ts` — three unrunnable dataflows refused before the Run record exists; _fails the Run closed when a definition changes under the compiled plan_; _names exactly the five executor kinds the product ships_. Lane 3 exit **0**                                                                                                                                | **passes**                                   |
| 7   | The exact delegated candidate survives a fresh process and total workspace loss                                                         | `candidate-artifact.test.ts` — _rebuilds the identical commit and the identical tree, the clone gone_ and _needs nothing from this process: another one rebuilds it from the record alone_, judged by the commit sha; four named refusals; four creation-failure rows. Lane 3 exit **0**                                                                                              | **passes**                                   |
| 8   | Every publication crash boundary has a durable state; one grant cannot yield two branches                                               | `publication-recovery.test.ts` — W1–W5 crash points, the three observe-before-act arms, two conflict arms, and _three fresh attempts after a crash add no provider write_, judged by the fixture provider's own branch, pull-request and write counts. Lane 3 exit **0**                                                                                                              | **passes**                                   |
| 9   | Delegated and publishing continuation creates a new linked Run, reruns commands, re-evaluates Checks                                    | `delegated-continuation.test.ts` — _is a new Run naming the interrupted one, restoring the workspace from the artifact_, judged by `resumes_run_id` and fresh `check.evaluated` events. Consumer scenario `o` runs the whole of it at the packed CLI. Lanes 3 and 4 exit **0**                                                                                                        | **passes**                                   |
| 10  | No continuation inherits old verification or duplicates publication                                                                     | `delegated-continuation.test.ts` — _a Check that now fails fails the continuation, and nothing further is published_; _publishes under the origin's ref, so one grant is still one branch_; _W3 — it opens ONLY the pull request_. Lane 3 exit **0**                                                                                                                                  | **passes**                                   |
| 11  | Surface capability claims match type-level reachability                                                                                 | `packages/core/src/capabilities.ts` — eleven `Pick`s over `ApplicationPorts`; **37** `@ts-expect-error` fixtures across `packages/core/src/capability-boundaries.test.ts` (29) and `apps/continuity/src/capability-boundaries.test.ts` (8), each executed by `pnpm typecheck`, which exits **0**. Sites taking the aggregate whole: 31 → **13**, of which three are composition roots | **passes**, and see finding F3               |
| 12  | No fact is converted to prose and parsed back; exactly one module decides continuation disposition                                      | Repository-wide search for `startsWith('act: ')` and label-prefix parsing in production sources: **zero**; the only surviving mention is a comment in `typed-explanation.test.ts` recording what was deleted. `CONTINUATION_OF` is defined once, in `application/resume-plan.ts`, and `application/studio.ts` imports `resumeReadiness` from it. Lane 7 exit **0**                    | **passes**                                   |
| 13  | Public contract changes are additive; all historical accepted records decode                                                            | `pnpm contracts:check` (lane 2's first step) reports no drift; the four `*-through-0-3` companion schemas and `run-explanation-through-0-2.schema.json` are decoded by `canonical-schemas.test.ts` and `run-explanation.test.ts`. Lane 2 exit **0**                                                                                                                                   | **passes**                                   |
| 14  | Engine, ledger, projection, vocabulary, human floor and closed executor set intact                                                      | One `engine.ts` returning events; one append path (`withWriteSession`); the read model is replay with no second store; 17 writable event kinds and 8 public nouns unchanged; `--may-publish` still the only door to a grant; five executor kinds, last arm `never`. Lanes 1 and 3 exit **0**                                                                                          | **passes**, with the gap at F6               |
| 15  | No deferred mechanism entered incidentally                                                                                              | Production sources scanned for `sqlite`, `daemon`, `supervisor`, `heartbeat`, `outbox`, `dispatcher`, `lease`, `fencing`, `mcp`, `plugin`, `cron`, `websocket`: **every hit is prose denying the mechanism, or a fixture string.** `packages/storage/src/lock.ts` — _"neither is a lease: there is no renewal"_; `official-checks.ts` — _"a closed list, not a plugin bus"_           | **passes**                                   |
| 16  | New scenarios enter only through the `C01` engine; ladder growth priced per increment                                                   | Guard 19 is a ratchet carrying the backlog as a list that may only shrink; it reports **41 bespoke drivers left**. Ladder growth per session is in §6.3 — **+172 lines across fourteen sessions**                                                                                                                                                                                     | **passes**                                   |
| 17  | The checkable-claims guard is green                                                                                                     | `tools/self-host/doc-claims.test.ts`, eight claims plus the attribute table; `pnpm lane:6-self-host` exit **0**                                                                                                                                                                                                                                                                       | **passes**                                   |
| 18  | Install, lint, typecheck, every suite, and full `pnpm verify` green                                                                     | Eight lane exit codes and the chain's, in §5. All **0**                                                                                                                                                                                                                                                                                                                               | **passes**                                   |
| 19  | Current architecture, invariant matrix, ADR index, deferral status, build order, contract versions and complexity deltas match the code | **Three maintained records carry statements the code does not support**: F1, F2, F3, plus the stale citation F4                                                                                                                                                                                                                                                                       | **FAILS as found; repaired in this session** |

### 2.1 Gate 19, in the detail the handoff asks for

`C13`'s own five records were checked one by one:

| Record                                                        | What was checked                                                                                           | Verdict   |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------- |
| `current-architecture.md` §7                                  | the CLI verb list includes `verify-history`, and it is the newest verb                                     | **holds** |
| `current-architecture.md` §8                                  | the V4 row is present and closed, attributed to `C13` (ADR-0052 D-G)                                       | **holds** |
| `invariant-matrix.md`, invariant 2's **Executable proof** row | names the property tests encoding through the product's own codec                                          | **holds** |
| `decisions/README.md`, the ADR-0052 row                       | present, `Proposed`, and describes the lanes, the property repair, the guard fixtures and `verify-history` | **holds** |
| `deferral-and-build-order-status.md`, entry 17                | records `C13`'s guard fixtures as the existing mechanism made falsifiable, trigger unfired                 | **holds** |

What did **not** hold is above: F1, F2, F3 and F4.

---

## 3. The two inherited obligations

### 3.1 The ADR-numbering convention — and it is worse than the program predicted

ADR-0039 D-C predicted that once the phase heading names runtime increment 31,
`increment + 8` "points at a consolidation ADR rather than increment 31's". It
does. **What it does not do is go red**, and that is the finding:

```text
runtimeAdrNumber(31)                       = 39
docs/decisions/0039-the-consolidation-program.md exists
  status                                   = "Proposed"          → adrAtExpectedStatus passes
  /increment[- ]31\b/i                     = true                → adrNamesIncrement passes
```

Both facts **pass**, naming the consolidation program's own ADR as though it were
runtime increment 31's. The regex matches ADR-0039's own sentence _"Runtime
increment 31 returns to the normal loop"_. A lane that silently agrees is worse
than a lane that fails, and this is the characterization the re-point is made
against.

**The re-point, and why it takes this shape.** Two constraints bind it:

1. **The assertion descriptions may not change.** `.continuity/cases/increment-30.case.json`
   names two of them verbatim — _"the increment ADR is present and at the status
   this increment expects"_ and _"the operating contract phase and the increment
   ADR name the same increment"_ — and `doc-claims.test.ts` asserts that every
   name the Case declares is an assertion the lane publishes. The committed Case
   is a record and is not edited to suit the code.
2. **Increment 31's own ADR does not exist yet**, and cannot: it is written by the
   session that opens the increment, and this session does not open it.

So the arithmetic is replaced by a **recorded mapping the fact reads**: the phase
section names the ADR that records the current phase, on one line, and the fact
resolves it there. Three things then hold instead of two, and the third is what
stops the naming from being a session's convenience:

- the named ADR exists and is at status `Proposed`;
- the named ADR names the increment the phase heading names;
- **the named ADR is the highest-numbered ADR in `docs/decisions/`, and the
  active index carries a row for it** — a derivation, not a declaration.

`runtimeAdrNumber` is deleted. The offset it encoded stays recorded in
`decisions/README.md` as the convention that held for runtime increments 1–30 and
stopped when consolidation ADRs took numbers from the same sequence.

### 3.2 ADR-0038's disposition, and whether increment 30's report was accepted

**It was never accepted.** ADR-0039 D-C records it in the same breath as the
reason: _"the owner's reply to increment 30's closing report commissioned this
program, and no 'go' is on record."_ There is no acceptance anywhere in the
repository, and the phase section has said so since `C00`.

So ADR-0038 cannot become `Accepted` by the route its own convention describes —
the owner never approved the report that carried it. Its disposition is recorded
in `decisions/README.md` and is three sentences:

- increment 30's closing report was **never accepted**, and ADR-0038 therefore
  never took the `Accepted` route;
- the consolidation program **held** it at `Proposed` by rule (ADR-0039 D-C,
  program §4.6), and **that hold ends here** — no rule now pins its status;
- **nothing in the product depends on it.** Increment 30 changed no product code
  (ADR-0038 D-A admits nothing from the deferral ledger and adds no mechanism);
  what it records is a real act's evidence. Its remaining status question rides
  with the owner's acceptance of this closing report, exactly as ADR-0039–ADR-0053
  do.

The file's bytes are untouched, as the immutability rule requires.

---

## 4. The adversarial lane audit

The instruction: _if a file is in a lane whose owner sentence does not describe
what its failure would mean, that is a finding, and this is exactly the kind of
thing a session grades itself generously on._

Every one of the 65 owned files was read against its lane's owner sentence.
**Sixty-three are placed correctly**, including the two the rule makes
non-obvious and `C13` argued in advance: `packages/core/src/studio-snapshot.test.ts`
is lane 3 because what it injects is an append at a barrier, and
`packages/core/src/studio.test.ts` is lane 5 because what it decides is what a
document contains. The `ledger-history` pair splits the same way for the same
reason — the pure byte-prefix rule over historical revisions is lane 2's, and the
git port that reads them is lane 1's.

Two findings, both bounded:

- **F5 — the lane check's scope is narrower than ADR-0052 D-B's claim.** D-B
  says _"every `*.test.ts`, `*.test.tsx` and `*.spec.ts` file in the repository
  belongs to exactly one lane, and a check fails when a file belongs to two or to
  none."_ `lane-assignment.test.ts` walks `packages`, `apps` and `tools` only.
  Three test files under `examples/tiny-orders/` belong to no lane and the check
  cannot see them. They are **fixture content** — the demo project's own tests,
  which Continuity _runs_ as a subject — so no lane should own them; but the
  exemption is a directory the walk never visits rather than a decision anybody
  wrote down, which is the failure mode the manifest's own header warns about,
  seen from the other side.
- **F6 — "one owner per matrix" is true of files, not of rows.** Two of the six
  rows of §6's `C04` matrix are decided in lane 5, by `studio-server.test.ts`:
  _refuses when the Case is accepted between the preflight and the lock_ (the
  served-accept row) and _names the count it prints for what it is: accepted
  events_ (the rendering row). Nothing is unproven and both run inside `verify`;
  what is inexact is D-C's sentence.

---

## 5. Gate 18 — the lanes, individually and as a chain

Run on a clean tree, each lane on its own and then the whole chain — **twice**:
once at the baseline before anything was touched, and once at this session's
head. **Reporting one aggregate green would throw away exactly what `C13`
bought.**

| Command                  | Baseline `d4f1fe9` | Head              |
| ------------------------ | ------------------ | ----------------- |
| `pnpm lane:1-product`    | **0** — 14 s       | **0** — 15 s      |
| `pnpm lane:2-contracts`  | **0** — 1 s        | **0** — 2 s       |
| `pnpm lane:3-faults`     | **0** — 9 s        | **0** — 9 s       |
| `pnpm lane:4-consumer`   | **0** — 162 s      | **0** — 163 s     |
| `pnpm lane:5-studio`     | **0** — 23 s       | **0** — 23 s      |
| `pnpm lane:6-self-host`  | **0** — 2 s        | **0** — 2 s       |
| `pnpm lane:7-compliance` | **0** — 1 s        | **0** — 1 s       |
| `pnpm lane:8-demo`       | **0** — 86 s       | **0** — 87 s      |
| `pnpm format:check`      | **0** — 6 s        | **0** — 6 s       |
| `pnpm lint`              | **0** — 1 s        | **0** — 1 s       |
| `pnpm typecheck`         | **0** — 1 s        | **0** — 1 s       |
| `pnpm build`             | **0** — 0 s        | **0** — 0 s       |
| **`pnpm verify`**        | **0** — **308 s**  | **0** — **309 s** |

Per-lane test totals at the head: lane 1 — 28 files, 587 tests; lane 2 — 10
files, 108; lane 3 — 8 files, 93; lane 4 — 2 files, 61, plus the two ladders;
lane 5 — 1 root-config file, 43, plus the browser suite; lane 6 — 4 files; lane 7
— 7 files, 49.

**Three honesty notes.** `lint`, `typecheck` and `build` report their Nx cache,
not their work — they had already run inside the lanes above, which is why their
seconds are meaningless and are shown anyway. The eight lanes total 300 s against
the chain's 309 s, which is the same sequencing cost ADR-0052 D-J reported and
did not hide. And **one lane went red in between**: the head run's first pass
failed `lane:6-self-host`, because the audit note this session added to the
active index quoted the false claim it was recording and the new claim read the
quotation as a claim. That is the reason the currency register is exempt from the
same check, arriving from the other direction; the note was reworded and the lane
is green above.

Named counts, all at the floor or above it: **`pnpm test:consumer` — 708
assertions** (the floor, non-decreasing, `C13`'s own number); **`pnpm
test:runner-arc` — 7 branches, 65 assertions**; **`pnpm guards` — nineteen**;
**`pnpm contracts:check` — no move**; **`pnpm demo` — twenty-five endings, A
through Y**, confirmed by name in the capture.

**The demo diff.** The normalizer was validated first, as `C06` through `C13` all
did: `pnpm demo` was run twice at the baseline and the two captures normalize to
**identical bytes** (1,570 lines each). Both traps `C13` named were hit and
answered — the `pnpm` banner's working directory, and an abbreviated object id,
which in this repository is **sixteen** hex digits and an ellipsis in the
narration, not the twelve the handoff predicted and not the forty a naive rule
catches.

**The result: the head's normalized capture is byte-identical to the baseline's**
— 1,570 lines, `diff` empty, **zero passages moved**, and all twenty-five
scenarios A through Y present by name. That is what a session which changed no
production source should produce, and it is checked rather than assumed.

### 5.1 The repairs are red first, and here is them being red

An audit that corrects a number and moves on has fixed the number, not the check.
`C13`'s own lesson (ADR-0052 D-H) is that a number nobody derives drifts again,
so F1 and F3 become **claims** in the lane that owns document currency — and each
was executed against the **untouched baseline text**, read out of git, before the
document was edited:

```text
$ node … git show d4f1fe9:docs/architecture/current-architecture.md
BASELINE §2 stated: { transitions: 595, events: 790 }
  — the ledger holds { transitions: 596, events: 792 }                    → RED

$ node … git show d4f1fe9:docs/engineering/consolidation-program.md
BASELINE consolidation-program.md states type-level fixtures: [ 30 ]
BASELINE decisions/README.md      states type-level fixtures: [ 30 ]
  — the two capability-boundary files carry 37 directives                 → RED
```

F5 was demonstrated the same way, by measurement rather than by reading: 68
tracked test files, **65** claimed by lanes, three unclaimed — all three under
`examples/tiny-orders/`, and all three invisible to a check whose walk began at
`packages`, `apps` and `tools`.

**One of the two new claims needed the parser widened, and that is a finding
about the check.** `statedNumber` read `thirty` and not `thirty-seven`, so
correcting the number upward would have made the claim **unreadable and
silent** — the check would have stopped checking exactly when its subject was
fixed. Compound number words are now read, with `well-known`, `seven-thirty` and
`twenty-zero` refused as negative controls.

**And the ADR index was outside the claims check entirely.** `maintainedDocuments()`
excluded all of `docs/decisions/`, correctly for the immutable ADRs and wrongly
for `README.md`, which is the one **maintained** file among them and the one that
carried the false number. It is scanned by name now, and the exemption of its
neighbours is asserted rather than assumed.

---

## 6. The complexity deltas (§4.7)

Read against the baseline inventory's §4, measured at `5920a27`.

### 6.1 The metrics §4.7 names

| Metric                                               | Baseline `5920a27`   | Now `d4f1fe9`                     | Note                                                                                                                                                      |
| ---------------------------------------------------- | -------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full ledger replays per read-only query              | 2                    | **1**                             | executed counter, `read-session.test.ts`                                                                                                                  |
| Full ledger replays per Studio snapshot              | ~164                 | **1**                             | executed counter, `studio-snapshot.test.ts`                                                                                                               |
| `ApplicationPorts` members                           | 23                   | **24**                            | `ledgerHistory`, added by `C13` for `verify-history`                                                                                                      |
| Declaration sites taking the aggregate whole         | 31                   | **13**                            | of which three are composition roots and one a Studio test helper                                                                                         |
| `Pick`/`Omit` narrowings of those ports              | 0                    | **11**                            | all in `packages/core/src/capabilities.ts`                                                                                                                |
| Executor-kind switch sites                           | —                    | one closed table                  | last arm takes `never` (ADR-0045 D-E)                                                                                                                     |
| Active architecture and status sources               | 0 accepted           | **5 maintained records**          | created by `C00`, audited here                                                                                                                            |
| Boundary guards                                      | 18                   | **19**                            | guard 19, the scenario ratchet; each now has a negative fixture                                                                                           |
| Wording rules                                        | 18                   | **18**                            | unmoved                                                                                                                                                   |
| Deferral-ledger entries                              | 20                   | **20**                            | unmoved; one state change (entry 6's machinery half)                                                                                                      |
| Duplicated scenario drivers                          | ~43                  | **41**                            | guard 19's backlog; V1 stays **started**                                                                                                                  |
| Ladder lines (`run-demo` + `run-consumer-test`)      | 12,365               | **12,034**                        | −331                                                                                                                                                      |
| Ladder lines **plus** the `C01` engine and its table | 12,365               | **12,537**                        | +172 across fourteen sessions                                                                                                                             |
| Checkable documentation claims failing the guard     | 8                    | **0**                             | the guard gained claims in `C02` and `C13`. **It is green and it was not enough**: F1–F3 are false statements in maintained records that no claim covered |
| Public nouns                                         | 8                    | **8**                             | unmoved                                                                                                                                                   |
| Writable event kinds                                 | 17                   | **17**                            | unmoved                                                                                                                                                   |
| Reason codes                                         | 26                   | **32**                            | five for the durable candidate (`C07`) and `publication-unsettled` (`C09`); none removed; one, `duplicate-fingerprint`, still has no emitter              |
| JSON Schemas / event payload schemas                 | 47 / 23              | **48 / 23**                       | `run-explanation-through-0-2.schema.json` (`C11`)                                                                                                         |
| ADRs                                                 | 38                   | **52** (53 with this one)         | one per session                                                                                                                                           |
| Ledger: transitions / events                         | 595 / 790            | **596 / 792**                     | one transition — the Profile re-acceptance `C13` recorded                                                                                                 |
| Verification: file executions per `verify`           | 105                  | **65**                            | ADR-0052 D-J                                                                                                                                              |
| Verification: test executions per `verify`           | 1,652                | **1,024**                         | ADR-0052 D-J                                                                                                                                              |
| Verification: wall clock                             | ~34 s (two commands) | **~298 s of lanes / 308 s chain** | the lanes now include the consumer ladder, the demo and the browser suite, which the two commands never did                                               |

### 6.2 Three increases, each with the gap it closes

- **`ApplicationPorts` grew by one member.** `ledgerHistory` is the port
  `verify-history` reads git through, and V4 is what it closes. It is bounded: one
  read, no write, and `packages/core` still imports no node builtin (guard 4).
- **Reason codes grew by one.** `publication-unsettled` names the state a
  publication that pushed and could not open its pull request leaves behind. It
  closes the half-failure ADR-0047 named and ADR-0048 implemented.
- **Schemas grew by one.** `run-explanation-through-0-2.schema.json` is a
  _companion decoder_ for the retired fused-status shape: it exists so that a
  record this product wrote in 2026 still decodes in 2027.

### 6.3 Ladder growth, priced per increment — gate 16's own question

The review's charge was that the apparatus grew by hand-cloned function at about
1,485 lines/day, and that increment 30 alone appended 761 lines for an increment
that added no product mechanism. Measured at each accepted commit:

| Session     | `run-demo.mjs` | `run-consumer-test.mjs` | ladders  | + engine + table | Δ apparatus |
| ----------- | -------------- | ----------------------- | -------- | ---------------- | ----------- |
| baseline    | 5,415          | 6,950                   | 12,365   | 12,365           | —           |
| `C00`       | 5,415          | 6,957                   | 12,372   | 12,372           | **+7**      |
| `C01`       | 5,125          | 6,553                   | 11,678   | 12,181           | **−191**    |
| `C02`       | 5,125          | 6,564                   | 11,689   | 12,192           | **+11**     |
| `C03`–`C06` | 5,125          | 6,564                   | 11,689   | 12,192           | **0** each  |
| `C07`       | 5,125          | 6,689                   | 11,814   | 12,317           | **+125**    |
| `C08`       | 5,125          | 6,723                   | 11,848   | 12,351           | **+34**     |
| `C09`       | 5,137          | 6,826                   | 11,963   | 12,466           | **+115**    |
| `C10`       | 5,137          | 6,826                   | 11,963   | 12,466           | **0**       |
| `C11`       | 5,137          | 6,841                   | 11,978   | 12,481           | **+15**     |
| `C12`       | 5,137          | 6,841                   | 11,978   | 12,481           | **0**       |
| `C13`       | 5,137          | 6,897                   | 12,034   | 12,537           | **+56**     |
| **total**   |                |                         | **−331** | **+172**         |             |

**Fourteen sessions added 172 lines of apparatus between them** — twelve a
session — where one prior increment added 761. Five sessions added none at all.
Consumer assertions went 683 → 708 over the same span, so the apparatus bought
more per line than it cost. That is the answer to gate 16's pricing clause, and
it is the one number in this audit that most directly answers the review's
process finding.

### 6.4 What the program did **not** move, and it is on the record

Named because a closing report that listed only improvements would be the failure
mode this audit exists to find:

- **`MutatingSession.apply` still re-projects the entire event list on every
  append** — `state = project([...state.events, ...appended])`, O(events) per
  transition. Verified present at HEAD, unmoved by any session.
- **The definitions adapter still replays the ledger once per project-artifact
  load** — `acceptedProcedures` and `acceptedBriefs` are each
  `project(await ledger.read())` in `composition.ts`, so a command touching both
  pays two.
- **The served accept costs three replays** across the POST and its redirect: the
  lockless preflight, the write session, and the fresh snapshot the redirect
  renders. Each is deliberate; none is cached.
- **Wall-clock verification is slower**, and ADR-0052 D-J says so rather than
  tuning it away. Sequencing is what makes `verify` stop at the lane that failed;
  this audit agrees with the trade and records the agreement rather than
  quietly parallelising.
- **`duplicate-fingerprint` is a reason code with no emitter**, open since `C02`.
  Its only appearances are `common.schema.json` and the semconv allowlist.
- **`inspectSignal` and `inspectCase` still return `Record<string, unknown>`**,
  decoded in `application/studio.ts` by **44** defaulting accessor call sites
  (`str` 28, `obj` 5, `maybeStr` 5, `list` 3, `strings` 3). ADR-0050's figure of
  41 reproduces exactly when the three `list` calls are excluded; the file-wide
  count is 44, and `studio.ts` has not changed since `C11`.
- **`CompiledStep.continuation` still has no production reader.** Four sessions
  declined to invent one; this audit makes it five, and disposes of it in
  ADR-0053 rather than leaving it to a sixth.

---

## 7. Findings

| Id     | Finding                                                                                                                                                                                                | Severity                                             |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| **F0** | The ADR-numbering fact **passes for the wrong ADR** once the heading moves: `increment + 8` = 39, and ADR-0039 is `Proposed` and names increment 31                                                    | the inherited obligation, discharged in this session |
| **F1** | `current-architecture.md` §2 states 595 transition lines and 790 events; the ledger holds **596 and 792**                                                                                              | gate 19, repaired here                               |
| **F2** | `current-architecture.md` §6's four provider reads name a **local** git-config read and omit the pull-request observation `C08` added                                                                  | gate 19, repaired here                               |
| **F3** | "Thirty type-level fixtures" is stated in two maintained records, appears **nowhere in ADR-0049**, and matches no count the files support (17 fixture functions, **37** `@ts-expect-error` directives) | gate 19, repaired here                               |
| **F4** | `invariant-matrix.md` cites `application/context.ts:250` for `withWriteSession`, which is at line **302**                                                                                              | gate 19, repaired here                               |
| **F5** | The lane-assignment check walks `packages`, `apps` and `tools`; three `examples/` test files are exempt by omission rather than by decision                                                            | lane audit, repaired here                            |
| **F6** | ADR-0052 D-C's "one owner per matrix" holds of files, not of rows: two `C04` rows are decided in lane 5                                                                                                | lane audit, recorded                                 |
| **F7** | The program's own `C14` entry cites `increment-facts.test.ts:67`; the arithmetic is at line **69**                                                                                                     | recorded; the citation rule is why                   |

**F1–F5 are repaired in this session** — they are corrections to the five
maintained records this phase authorizes, and to one proof's stated scope. **F6
and F7 are recorded**, because rewriting a program document's evidence sentence
after the fact would be the drift it warns about; both are true statements about
where a reader should look.

**No gate failed on the code.** Every one of the nineteen that is about
behaviour, contract or mechanism passes against an executed command. The one
that failed, gate 19, failed on **documents** — which is exactly the finding class
the program was convened to answer, arriving one last time in the session whose
job is to catch it.

---

## 8. What remains false, whatever this session found

Stated in the same breath as the verdict, and unchanged by it:

- **V1 is still only started.** 41 bespoke scenario drivers remain and no session
  in this program ported one. Guard 19's list did not move.
- **Invariant 7 is still never demonstrated.** There is no producer of feedback
  Signals at all. No report may present it as exercised, and this one does not.
- **A ledger hash chain is not built**, and remains its own recorded decision.
- **P1, P2 and P3 are not adopted.** They are put to the owner in ADR-0053 with a
  concrete form each; a closing report mentioning them adopts nothing.
- **Every consolidation ADR, ADR-0039 through ADR-0053, is `Proposed`**, and so is
  ADR-0038. The program is complete when the audit passes **and** the owner
  accepts — passing sessions is necessary and not sufficient (§8).
- **This session authorized no push, no pull request, no issue mutation and no
  provider write of any kind.** It published nothing, selected no product
  feature, and armed no schedule.

---

## 9. The acceptance, delegated and executed

**Added 2026-07-31, after §1–§8 were committed.** The owner read the closing
report and **delegated the acceptance decision**, in his own words and in
Italian, with the test he wanted applied:

> _"accetta o rifiuta tu verificando che la diff tra la versione attuale e
> quella prima di iniziare il refactoring soddisfi tutti i requisiti richiesti
> dal prompt con cui ho iniziato il refactoring"_
>
> — accept or refuse it yourself, verifying that the diff between the current
> version and the one before the refactoring started satisfies every requirement
> the prompt I started the refactoring with asked for.

So the subject changed from "did each session pass its own gate?" to **"does
`5920a27..17e811c` satisfy the commissioning prompt?"** — a different question,
answered here against the diff rather than against the sessions' reports.

**The diff.** `5920a27` is an ancestor of `17e811c`; 101 commits, 172 files,
+33,800 / −5,711.

### 9.1 The prompt's own requirements

The commissioning instruction survives verbatim in ADR-0039 D-B; the question
behind it is recorded in the consolidated review's §1.

| Requirement, from the prompt                                                                      | Verdict against the diff                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| _"elaborate a detailed multi-step operational plan (already defined at a high level in the doc)"_ | **Met.** `docs/engineering/consolidation-program.md`, in the repository rather than beside it: fifteen sessions, dependency order, per-session work package, exit gate and explicit cuts, plus §6's seven fault matrices |
| _"each increment is encapsulated in one session … executed with Claude Code or Codex"_            | **Met.** Fifteen sessions, fifteen branches, fifteen ADRs (0039–0053), one accepted commit each; every handoff named one surface, one model, one effort, one baseline and one successor                                  |
| _"Every other implementation session … will be deferred until the refactoring is complete"_       | **Met.** No runtime increment ran. `~/continuity-handoffs/inc31-design.md` still hashes to `2cc7291a…a3c62bff` — never executed, never edited                                                                            |
| The question behind it: _did isolated session-by-session development fragment the architecture?_  | **Answered on both fronts, in the diff.** The static core had not fragmented and is untouched below; the dynamic seams had, and R1–R6 are closed by code with executed proofs                                            |

### 9.2 The plan's seven promises for "when the program closes" (§1)

Each is a sentence he approved when he said _procedi_, so each is a requirement.

| Promise                                                                                    | Verdict                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| one command reads one coherent state                                                       | **Met.** One `ReadSession` per command; replays per query 2 → **1**, per Studio snapshot ~164 → **1**, by executed counter (`C03`, `C04`)                                            |
| one Run start has one revalidated authority rule                                           | **Met.** One `ResolvedRunPlan`, every input classified once, two re-derived under the writer session before `run.started` (`C05`)                                                    |
| delegated work survives the loss of a temporary workspace                                  | **Met.** A fresh process rebuilds the identical commit sha from the durable bundle, the clone gone (`C07`)                                                                           |
| publication is reconcilable across every known crash boundary                              | **Met.** Ten matrix rows, five crash points, judged by the fixture provider's own branch, pull-request and write counts (`C08`, `C09`)                                               |
| surfaces reach only the capabilities their role requires                                   | **Met, with its exceptions named rather than hidden.** Eleven `Pick`s, 37 type fixtures executed by `pnpm typecheck`; two clauses a type cannot hold stay lexical (`C10` D-H)        |
| the validation apparatus grows by declarative scenario rather than by hand-cloned function | **Met as worded** — guard 19 is a two-directional ratchet on _new_ scenarios. **Not met as one might hope**: 41 existing bespoke drivers remain, which `C01`'s explicit cuts allowed |
| no repository document makes a checkably false claim about the repository                  | **Met at the head, and it took this session to make it true.** `C02` built the mechanism; `C14` found four claims it did not cover, corrected them, and made two checkable           |

### 9.3 The nine things the plan promised to preserve unchanged (§1)

Checked against the diff, not against the reports.

| Preserved                                          | Evidence in the diff                                                                                                                     |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| the Case Engine as sole transition authority       | Two `ledger.append` sites in the whole product, both inside `withWriteSession` — its sweep and its `apply`. No parallel write path       |
| the append-only JSONL ledger                       | **The baseline's 912,586 bytes are a byte-prefix of the head's 916,180.** The entire program appended one transition and rewrote nothing |
| projection and replay as the read model            | No second store, no cache, no SQLite; every hit for those words is prose denying them                                                    |
| the small public vocabulary                        | Eight nouns; **seventeen** writable event kinds at baseline and at head                                                                  |
| explicit Decisions and the human floor             | `--may-publish` still the only door to a grant; no policy, no auto-run, no promotion                                                     |
| version-bound Procedures, Briefs, Checks, Profiles | Digest pinning intact and now shared by one function; `pnpm contracts:check` reports no drift                                            |
| the closed set of typed executors                  | Five `$defs` carry an `executor` at baseline and at head, the same five                                                                  |
| the separation of execution from verification      | `assessCompletion` still reachable only through Check results; no verification crosses a continuation                                    |
| the two-operation publication boundary             | `pushCandidate` and `openPullRequest`, two at baseline and two at head; no third write anywhere                                          |

### 9.4 The "does not claim" list (§1)

Exactly-once network effects, multi-user safety, multi-Run concurrency,
machine-loss recovery, autonomous scheduling, a new storage architecture:
**none is claimed and none is built.** The diff's only occurrences of
"exactly-once" are the sentences refusing it.

### 9.5 The verdict, and what it does not cover

**Accepted.** Every requirement the commissioning prompt made is met by the
diff; every promise the approved plan made for the program's close is met, one
of them in the narrower sense its own words used; and every one of the nine
preservation guarantees holds, the ledger's by byte-prefix.

**Four residues the acceptance does not wash away**, named because an acceptance
that listed only what passed would be the failure mode this audit exists to
find:

1. **41 bespoke scenario drivers remain unported.** V1 is `started` and no
   session in the program ported one.
2. **`submitAgentAnswer` takes the writer lock without `withWriteSession`**, so
   it sweeps no abandoned Run and collects nothing. Surfaced by `C03`, declined
   by four sessions with reasons, and still open — a correctness gap, and the
   first named item for runtime increment 31.
3. **Invariant 7 has never been demonstrated**, and nothing in the program moved
   it.
4. **`duplicate-fingerprint` is still a reason code with no emitter**, and the
   delegation candidate's identity is still on the record and on no surface.

**What the acceptance means for statuses.** ADR-0039 through ADR-0052 become
`Accepted`. **ADR-0053 stays `Proposed`**, and not as a hedge: this repository's
convention is that a phase's own record carries `Proposed` while the phase runs
and is marked `Accepted` by the session that replaces the phase section —
ADR-0037 was marked `Accepted` by increment 30's session, not by increment 29's.
The phase ADR-0053 records is the one running now, and increment 31's design
session closes it in the same commit as it opens the next.

**ADR-0038 is untouched by this acceptance and stays `Proposed`.** Increment 30
is before this diff, its closing report was never accepted, and the owner's
delegation was scoped to the refactoring's own diff. Inventing an approval he
did not give would be the opposite of what this record is for.

---

## 10. The verdict against the original observation

**Added 2026-08-01.** The owner re-grounded the acceptance one more time: not
the program's plan, not the meta-review brief, but the observation that started
everything — the fear that fragmented sessions had accumulated complexity at the
expense of **consistency** and **simplicity**, favouring point fixes where a
systemic view would have given **more generic answers** and kept complexity from
exploding. He asked for the pre/post comparison to be made against exactly those
three axes, by the delegate. Here it is, measured on `5920a27..HEAD`.

**First, the fear itself was correct**, and that should be said before grading
the cure: the consolidated review confirmed it on both fronts it predicted. The
statically-disciplined core had not fragmented; the dynamic seams and everything
no trigger forced open had — which is his sentence, verified.

### 10.1 Consistency — the unambiguous win

Every site the review found where one question had two answers is closed, and
each closure is checkable:

| One question, formerly two answers                                                                     | Now                                                 |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Can this Run be continued? (command allowlist vs Studio denylist)                                      | one module, `resume-plan.ts`, both surfaces         |
| What may a Procedure be? (schema, acceptance, runtime, resume…)                                        | one compiler, both Procedure kinds, both paths      |
| What does this acceptance rule mean? (written out 8×)                                                  | one function, `acceptReviewedArtifact`              |
| Which Checks exist? (two unrelated lists)                                                              | one registry pairing definition with evaluator      |
| What may the served page do? (two hand-written sentences, one word apart, each pinned by its own test) | one exported constant                               |
| What are the development permissions? (4 contradicting sites)                                          | stated once, three sites corrected with dated notes |
| What state does one command see? (per-query re-reads)                                                  | one `ReadSession`, one replay, proven by counter    |
| Checkably false statements in maintained documents                                                     | 8 → **0**, and the claims check keeps the count     |

### 10.2 Genericity — real, and restrained in both directions

His phrase was "risposte più generiche" that make point fixes unnecessary. The
program delivered that shape repeatedly — one compiler where dataflow refusals
were scattered per-site (some firing only after `run.started`); one **total
function** over the executor set for continuation, where a sixth executor kind
now fails to compile instead of being handled by whichever list remembered it;
one scenario engine where 43 bespoke functions grew by copy-paste; one lane
manifest where test membership was whatever a glob caught.

And the other half of his sentence — "evitando di fare esplodere la
complessità" — was honoured as **restraint**: where a generic framework was the
tempting answer it was refused by name. No transactional outbox (a derived
reservation instead); no blob store (one artifact kind, fail-closed); no plugin
bus (a closed registry); no supervisor (the existing writer lock). The deferral
ledger gained no entry and lost none.

### 10.3 Simplicity — honest, not flattering

**In lines, the system is bigger.** Production source in `packages/` and `apps/`
went 21,804 → 26,743 (+23%); proofs went 19,495 → 26,487; documentation went 57
files → 81. Anyone told "the refactoring made it simpler" deserves those numbers
first.

**What the growth bought is not optional weight.** The largest additions are the
mechanisms the invariants had promised and the code did not have — the durable
candidate, publication reconciliation, continuation — plus the proofs that hold
every closed seam shut. **What shrank is what the fear was about**: duplicated
mechanisms (13 deleted in `C12` alone, two `readBoundedJson`, two git spawners,
five credential lists, 96 untyped Studio reads, 44 twice-run test files); and
above all the **growth rate** — ~1,500 apparatus lines/day unwatched became 12
lines/session watched, and document drift became a checked claim instead of a
discovery.

**Verdict: accepted on all three axes**, with simplicity accepted as "simpler in
structure and rate, larger in lines", stated in that order. The three process
adoptions of 2026-08-01 (ADR-0053's dated note) exist to keep the rate half
true.
