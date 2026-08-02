# ADR-0040: One Scenario Engine Under Both Ladders

- Status: **Proposed** (2026-07-30, awaiting the C01 completion report)
- Date: 2026-07-30
- Scope: consolidation session `C01` — **apparatus only. No runtime schema,
  event, record, command, executor, exit code, reason code, official Check, CLI
  verb, flag, application command, application query or behaviour changes. No
  contract version moves.** What it produces is one declarative scenario
  mechanism under both validation ladders, the policy that replaces permanent
  byte immobility, and the rule that keeps the next scenario cheap.
- Supersedes nothing. Amends **ADR-0038**'s reporting convention (D-A below) and
  extends **ADR-0006** (the isolated consumer validation ladder). Depends on
  ADR-0039 D-A (the program is bounded) and the program document's `C01` entry.

## Context

`tools/consumer-test/run-consumer-test.mjs` (6,957 lines) and
`tools/demo/run-demo.mjs` (5,415) total **12,372 lines**, grown from 484 on
2026-07-22 — about 1,485 lines a day. Runtime increment 30 appended 761 of them
for an increment that added no product mechanism at all.

(The program document's `C01` entry says 6,950 and 12,365. Both were true at
`5920a27`, where the baseline inventory was taken; the seven-line difference is
`C00`'s own re-pointed comment, which landed after it. The numbers above are
measured at this session's baseline, `08f8b68`. Neither the program entry nor
the inventory is wrong, and neither is edited — they are dated snapshots.)

The growth is structural, not careless. Both files drive the same product
through the same installed binary over the same shared harness
(`tools/harness/consumer-harness.mjs`, 2,256 lines, 143 exports), and the
harness is the part that works: **43 bespoke scenario functions reuse it.** What
is duplicated is not behaviour — it is the _scaffolding around_ behaviour.
Every new scenario is written twice as a hand-cloned function that prepares a
fixture, initializes a git repository, installs the packed artifact, drives a
sequence of CLI verbs, parses their JSON, names the results, and disposes of the
fixture — before it says a single thing about the product.

The early scenarios `a`–`d` in both files already prove the declarative form
works: each is a table row, and one driver executes them. But there are **two**
drivers (`runScenario`, 226 lines; `playScenario`, 124 lines) and **two**
divergent tables for the same four scenarios, so the precedent was never
generalized — and every scenario from `e`/`F` onward went back to being written
by hand.

Both ladders run in full inside mandatory `pnpm verify`. They are the regression
net every later consolidation session stands on, which is why the program puts
this session first (ADR-0039, §1.1).

## D-A. Exact bytes are not the contract; observed behaviour is

**The convention being replaced, quoted rather than paraphrased.** ADR-0038's
verification report closes with this sentence
(`0038-the-pass-nobody-watched-start.md:1112-1113`):

> Consumer assertions rose **662 → 683**; scenarios `a`–`v` are byte-untouched.
> Demo scenarios `A`–`X` are byte-untouched.

Read as a report it is a fact about what increment 30 did. Read as a convention —
and every increment since has read it that way, which is why it is quoted here
rather than mentioned — it says a frozen scenario's **source bytes** are the
thing that must not move. That makes the apparatus **append-only by
construction**: a scenario can never be rewritten, so a shared mechanism can
never be extracted, so the only way to add a scenario is to clone a function.
The convention protected the right thing by the wrong measure.

**The decision, and it is one sentence.** _A frozen scenario's contract is its
**observed behaviour** — drive sequence, exit codes, ledger deltas, assertions,
and the narration a reader sees — and never its source bytes._

Four consequences, all of them narrower than they may look:

1. **Frozen-scenario semantics move only through output-equivalent porting.** A
   scenario may be rewritten only when a proof shows the rewrite produces the
   same observable output as the original, and the original is retained until
   that proof is green.
2. **Assertion counts stay non-decreasing, and never equal-by-deletion.** This is
   the program's rule (§4 of the consolidation program) and D-A does not touch
   it. Byte immobility was a proxy for it; the proxy is retired, the property is
   not.
3. **The equivalence proof is a migration proof, not a standing lane.** It exists
   to license one rewrite, it runs against both drivers at once, and it stops
   being runnable the moment the old driver is deleted — which is correct.
   Afterwards the standing regression net is the ladder itself: the assertion
   count, the narration, and `pnpm verify`.
4. **ADR-0038 is not rewritten.** Its sentence stays exactly where it is and
   still describes what increment 30 did. This record changes what a _later_
   session must infer from it, which is what an amending ADR is for.

**What this does not license.** It does not license deleting an assertion,
weakening one, replacing a specific assertion with a general one, or "tidying"
narration. Every one of those is a change in observed behaviour and the
equivalence proof refuses it.

## D-B. The declarative scenario format: setup, drive, narration — never verdict

**The decision.** A scenario is a plain data declaration with four parts and no
executable verdict:

| Part             | What it carries                                                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **identity**     | `id`, the consumer ladder's title, the demo ladder's headline                                                                                   |
| **setup**        | which example fixture, which overlay, the initial commit message                                                                                |
| **drive**        | an ordered list of typed steps from a **closed set**, each naming the observation it produces                                                   |
| **narration**    | the strings the demo ladder reads to tell the scenario — held with the scenario so the story and the drive cannot drift apart                   |
| **expectations** | **data only**: expected exit codes, expected and forbidden ledger event types, expected verification, expected reason codes, expected citations |

**One engine executes the drive in one of two output modes** — `assert` for the
consumer test, `narrate` for the demo — and produces one **Observation**: a
plain record of every step's argv, exit status, stdout, stderr and parsed JSON,
plus the ledger, the profile, the porcelain paths and the produced files. **The
engine judges nothing.** It has no access to a `check` or an `expect` function
and returns no verdict of any kind.

**A drive step may be restricted to one mode**, and that restriction is written
in the declaration. This is not a compromise — it is the honest form of a
difference that exists today and is currently invisible, spread across two
files. The consumer test inspects a Run, lists Cases twice and deletes the
evidence directory; the demo never does. The demo commits the definition of
done, corrects the fixture and opens a second Case; the consumer test never
does. Under the old shape a reader had to diff two 200-line functions to learn
that. Under this one it is a `modes` field on four steps.

**The closed step set** covers the product's own CLI surface and the fixture
mutations the shared harness already exports — `init`, `accept-profile`,
`submit-signal`, `open-case`, `accept-case`, `start-run`, `inspect`, `list`,
`write-case-proposal`, `copy-fixture-file`, `commit`, `porcelain`,
`read-ledger`, `read-profile`, `read-produced-files`, `drop-evidence`. It is
closed on purpose: an
unrestricted "run this argv" step would make the format a callback with extra
syntax, and the consolidation would be a rename. A scenario the closed set
cannot express is **not ported**, and D-E says what happens instead.

## D-C. Verdict logic is not shared, and a proof shows it cannot be

**The risk this session exists to avoid.** One engine under two ladders is one
program deciding twice. If the two ladders came to share a _judging_ function,
they would agree by construction, and the demo would stop being an independent
check on the consumer test. The program names this exactly: "Shared validation
creates a common-mode false pass → share observations and setup only; keep
consumer, demo, and property verdicts independent" (§7).

**The decision, and the line it draws.** Observations and driving mechanics are
shared. **Verdict logic is not, and lives in the ladder that owns it**:
`run-consumer-test.mjs` holds every `check(...)` and `run-demo.mjs` holds every
`expect(...)` and every `say(...)`. Neither imports a judging helper from the
other or from the engine. The shared declaration carries expected **values**;
each ladder decides for itself which of them it judges and how it compares them.
A shared constant is not an oracle — a shared comparison would be.

**Why that is enforceable rather than aspirational**, and this is the load-bearing
half: the two ladders **already judge different facts**, and after the port they
still do. For the same scenario the consumer test judges the ledger's event
types and the Check's `status`; the demo judges the Check's `reason_code` and
the declared command's exit code. Neither is a subset of the other.

**The proof.** A mutation harness corrupts one field of the shared Observation
and runs both verdict blocks over it. Two mutations are required to pass:

- corrupt the observed **ledger event list** → the consumer verdict fails, the
  demo verdict passes;
- corrupt the observed Check's **`reason_code`** → the demo verdict fails, the
  consumer verdict passes.

A single shared oracle cannot produce a two-way disagreement. If either
direction stops disagreeing, the ladders have converged and the proof goes red.

## D-D. Every new scenario enters through the engine, enforced by a ratchet guard

**The choice.** The program's work package allows a guard or a recorded review
rule. A recorded review rule is a sentence in a document that a later session
may or may not read — and this program exists because exactly such sentences
drifted for thirty increments. The rule is enforced by a **guard**.

**Why a lexical guard is the right instrument here, said against the program's
own guard-accretion watch** (`deferral-and-build-order-status.md` §4, which
records that eighteen guards have accumulated with no retirement path and that
until `C14` **nothing retires**).

1. **It does not add a rule that will later need retiring.** Its terminal state —
   _neither ladder defines a bespoke scenario driver_ — is a property worth
   holding forever, not scaffolding to be removed.
2. **It is a ratchet, not a prohibition.** The guard carries the list of bespoke
   scenario functions that still exist, and fails if the list grows or if a name
   on it has disappeared without the list being updated. The allowlist **is** the
   porting backlog, in code, checked at every `pnpm verify` — which is precisely
   what the eighteen documented-but-unwired obligations of this repository
   lacked.
3. **The property is lexical in the first place.** "A new scenario was written as
   a hand-cloned function" is a fact about the shape of two files. There is no
   type-level or structural proof of it to prefer, so the argument that keeps
   guards 13 and 16 provisional (`C10`) does not apply.

Guards go **18 → 19**. That is an increase, and it is the only one this session
makes.

## D-E. What is ported, and what the format does not carry

**Ported in `C01`: five scenarios**, chosen because their drive is expressible in
the closed step set and because between them they exercise every part of the
format.

| Scenario                | Retires                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| consumer `a` / demo `A` | `runScenario` and `playScenario`, the two hand-cloned drivers, and the two divergent `SCENARIOS` tables |
| consumer `b` / demo `B` | the same                                                                                                |
| consumer `c` / demo `C` | the same                                                                                                |
| consumer `d` / demo `D` | the same                                                                                                |
| consumer `f` / demo `G` | `runMultiConditionScenario` and `playScenarioG`                                                         |

`a`–`d` prove the format carries a drive **shared** between the ladders; `f`/`G`
proves it carries a drive that **legitimately differs** between them, through
`modes`.

**Not ported, and the honest reason.** The remaining bespoke scenarios drive
things the closed step set does not describe: concurrent processes and
rendezvous files (`p`/`R`, `q`/`S`, `r`/`T`), a loopback fixture tracker
(`n`/`P`, `w`/`Y`), synthetic git twins built on the spot (`i`–`l`/`J`–`M`),
delegated workers in standalone clones (`m`/`N`, `t`/`V`, `u`/`W`), and
acceptance-time refusal variants authored inline (`e`/`F`). **Porting continues
incrementally under later sessions' normal work**; the guard's allowlist is
where the remainder is tracked, and it may only shrink.

**This is not a premise failure.** The program's stop condition is a class of
scenario that cannot be carried _without a shared verdict oracle_. Nothing found
here needs one: what the unported scenarios need is more **drive** vocabulary,
which is a bounded, incremental cost, not a design flaw. No oracle was built and
none is proposed.

## Consequences

### What is true after this session

New scenarios `a`–`d` and `f`/`G` are **declared, not written**: one row each in
`tools/harness/scenarios.mjs`, driven by
`tools/harness/scenario-engine.mjs`, judged by
`tools/consumer-test/scenario-checks.mjs` and told by
`tools/demo/scenario-story.mjs`. Both hand-cloned drivers are gone, and so are
the two divergent tables that described the same four scenarios twice. Guard 19
makes the engine the only door a new scenario can come through.

**The three proofs, and what each one actually showed.**

1. **Output equivalence** (`prove-scenario-equivalence.mjs`, green at commit
   `38e8caf`). Each ported scenario ran through each ladder under the bespoke
   driver and under the engine; the two transcripts of the scenario's own
   section were compared line for line.

   | Scenario | Consumer section | Demo section     |
   | -------- | ---------------- | ---------------- |
   | `a`/`A`  | 36 lines, exit 0 | 25 lines, exit 0 |
   | `b`/`B`  | 36 lines, exit 0 | 25 lines, exit 0 |
   | `c`/`C`  | 46 lines, exit 0 | 40 lines, exit 0 |
   | `d`/`D`  | 48 lines, exit 0 | 36 lines, exit 0 |
   | `f`/`G`  | 13 lines, exit 0 | 28 lines, exit 0 |

   Only what differs between **two runs of the same driver** was normalized —
   digests, minted identifiers, temporary paths, ports, pids, timestamps — and
   the normalizer was checked rather than trusted: `--sound` required two
   bespoke runs to normalize identically, and for all ten pairs they did.

2. **The deliberately broken product.** The git-ignored bundle was patched so the
   declared-test Check stops noticing a `# SKIP` directive — the exact property
   scenario `b` exists to hold. Both ladders, under both drivers, failed
   identically and exited **1**. Judged by exit code, never by grepping output.
   No tracked file was touched and the bundle was rebuilt afterwards.

3. **Verdict independence**, and this one is **permanent**. It runs in a section
   of its own in the consumer ladder, over the real Observation scenario `a` has
   just produced: corrupting the observed ledger fails the consumer verdict and
   leaves the demo verdict green; corrupting the observed `reason_code` does the
   reverse. A shared oracle cannot disagree with itself, in either direction.

**And the whole-ladder result.** `pnpm test:consumer` **686/686** — the 683 of
the baseline, unchanged in wording and order, plus the three the independence
proof adds. `pnpm demo` twenty-five endings, exit 0. **Every demo narration
line is byte-identical to the baseline once per-run identifiers are normalized,
the five ported scenarios included**, and no consumer assertion description
moved.

### What remains false

**Thirty-six of the forty-one remaining scenarios are still bespoke**, and the
apparatus is only as cheap as its next scenario — a claim this session cannot
make good on, because it did not add one. What it can show is that the next
scenario of a shape the closed step set covers is a table row rather than a
function, and that guard 19 refuses the alternative.

**The engine's step vocabulary is narrow.** It covers the rung-1 walk and the
`case open --from` shape. Concurrency, rendezvous files, loopback fixture
trackers, synthetic git twins and delegated workers are all outside it, and
extending it is per-shape work a later session pays.

**No product finding is closed.** R1–R6 and V2–V4 are untouched; V1 is
_started_, not answered. This session changed no runtime schema, event, record,
command, executor, exit code, reason code, official Check, CLI verb, flag,
application command, application query, or behaviour, and **no contract version
moved**.

**No invariant is exercised.** `C01` is apparatus: it demonstrates nothing about
the product it did not already demonstrate, and saying so is the honest report
rather than an omission.

### Deviations from the design checkpoint

1. **The equivalence proof compares a scenario's own section, not the whole
   transcript.** D-A calls a scenario's observed behaviour the contract, so the
   comparison is scoped to the scenario. This was decided when the
   verdict-independence proof — which is an added assertion, not a changed
   scenario — first made the engine transcript longer. It is a sharpening: the
   proof now fails when a named section is absent, where a whole-transcript
   comparison would have matched two empty outputs.
2. **`read-produced-files` records contents, not paths.** A later drive step
   drops the evidence directory, so a path recorded earlier can be gone by the
   time the ladder judges it. The observation is what the product had written at
   that point in the drive, which is what the assertion always meant.
3. **The verdict-independence proof runs inside the consumer ladder** rather than
   as a separate lane, so that it uses a **real** Observation rather than a
   hand-authored one. It is why the assertion count rose by exactly three.
4. **Two migration variables and one `packArtifact` hook existed and are gone.**
   `CONTINUITY_SCENARIO_ONLY`, `CONTINUITY_SCENARIO_DRIVER` and
   `CONTINUITY_SKIP_BUILD` let the two drivers be compared and the broken-product
   proof patch a bundle without a rebuild over it. All three, and the proof
   harness itself, were removed with the bespoke drivers. The proof stays
   runnable in this branch's history at `38e8caf`, which is where a migration
   proof belongs.

### Complexity delta

Against the baseline inventory's §4:

- **`tools/` overall: 22,540 → 21,569 lines, −971.** Per file, with the parts
  that grew named: `run-consumer-test.mjs` 6,957 → 6,553 (−404);
  `run-demo.mjs` 5,415 → 5,125 (−290); `check-boundaries.mjs` 907 → 1,037
  (+130, guard 19); new `scenario-checks.mjs` +426, `scenarios.mjs` +254,
  `scenario-engine.mjs` +249, `scenario-story.mjs` +220; the equivalence harness
  +176 then −176; `consumer-harness.mjs` unchanged at 2,256.
- **Duplicated scenario drivers: 45 → 41.** Four retired; the count is now a
  checked list rather than a number in a document.
- **Lexical guards: 18 → 19**, and it is the only rule this session adds. Wording
  rules 18 → 18, deferral entries 20 → 20.
- **Consumer assertions: 683 → 686.** Non-decreasing, and not equal-by-deletion:
  every original assertion is present with its original wording and position.
- **Contract versions moved: 0. Schemas changed: 0. Events, commands, executors,
  exit codes, reason codes, Checks: 0.**
- **Product source lines changed: 0.** Every edit is under `tools/` or `docs/`.

The line fall is real but it is not the point, and the honest reading is the one
the handoff gave in advance: what had to fall is the **cost of the next
scenario**. A scenario of a covered shape now costs one table row and two verdict
blocks instead of two hand-written functions of two to four hundred lines each.

### What this session deliberately did not do

It did not open a Case for itself. `C01` changes no product behaviour, so there
is nothing for Continuity to decide about it, and the eleven self-hosting facts
stay the facts of the increment-30 Case. It ported no scenario the closed step
set could not carry, invented no shared verdict oracle, and deleted no
assertion.
