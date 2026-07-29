# ADR-0035: Verifying That the Change Was Made — Where It Landed, and Never What It Says

- Status: **Accepted** (2026-07-29; Fabio approved the increment-27 completion
  report and started increment 28, which is his "go")
- Date: 2026-07-29
- Scope: increment 27 — **not a build-order step.** Step 8, resuming a delegated
  Run, stays queued and this increment records **why it is blocked** rather than
  building it. What it builds is the first Check that judges a delegated worker:
  `official.change-matches-declared-scope@1.0.0`, whose evidence is the change
  list the runner observed for itself after the worker exited. One official
  Check, one evidence source, **two** reason codes, an **eighteenth** boundary
  guard, a **sixteenth** wording rule, and **two** contract versions — and one
  the rule said not to move. Then one real act: a Case opened from a real tracker
  Signal, and a pull request on `fabio-vitali/nestfolio`.
- Supersedes nothing. Extends ADR-0034 (durable Run resumption) and marks it
  **Accepted**. Depends on ADR-0025 (the delegated clone, the runner-computed
  diff, and D-E on never believing the worker), ADR-0029 (the candidate branch
  and what gates a publish step), ADR-0032 (the first real publish), and
  ADR-0034 D-A cut 3 (evidence may never decide a Run) — which is the refusal
  this Check is designed around rather than against.

## Why this increment exists

> **Continuity has never verified that anything was done.** Every Case it has
> completed was already satisfied before its Run started, and the one real change
> it ever published was judged by a suite the Brief required the change **not** to
> affect — a suite the worker could have edited, in a clone it can write anywhere
> in, with nothing reading the answer. This increment gives a Case a way to state
> a condition about **the change itself** — the first Check that reads what the
> delegated worker actually changed, judged from the runner's own observation and
> never from the worker's account of its own work — and then uses it to answer one
> of the two real asks that have been sitting in Nestfolio's Inbox since the poll
> read them, end to end, from tracker issue to pull request, under a completion
> condition that **was failing when the Case opened**.

**And in the same breath, every time, because it is the honest half of the same
fact:** the new Check reads **where** a change landed, never **what** it says. A
worker that edits exactly the declared file with entirely the wrong content
passes it. Substance still comes from a declared condition that could have
failed, which is the human's to write; scope comes from the Check.

**The invariant statement.** **Invariant 6 is exercised in the form it has always
claimed and never had for a delegated Run**: completion follows a declared Check
over Proof about the change itself, and a Case may now declare a condition a
delegated worker cannot satisfy by leaving things alone or by editing what judges
it. **Invariant 3 is exercised for real and end to end for the first time**: a
Signal captured from a real tracker by a real poll, correlated propose-only,
carried to a Case by a human Decision, and never gaining authority anywhere along
the way. **Invariant 4** is exercised in its ordinary form — the Brief, the
Procedure and the Case each accepted by a human at a terminal, and the publish
grant entered only by `case accept --may-publish`. **Invariants 1 and 2** in
their ordinary forms. **Invariant 5 is untouched** and remains exercised in part.
**Invariant 7 is untouched and has still never been demonstrated.** **Invariant 8
is untouched deliberately**, because the Nestfolio scope was chosen so that no
declared fact and no command binding moves.

## Decision

The design outcomes D-A through D-Q, resolved by the increment-27 design session
and recorded here.

### D-A. What is taken, and what is cut

**Taken:** the build-order finding (D-B), the sentence this increment exists to
make false (D-C), the Check (D-D), its params and its shape (D-E), where it is
refused (D-F), what makes the demonstration honest (D-G), the real act (D-H), the
Nestfolio scope (D-I), an **eighteenth** guard (D-J), a **sixteenth** wording
rule (D-K), the budgets and the schema moves (D-L), the proof set (D-M),
self-hosting (D-N), the sentences that stop being true (D-O), invariant 7 brought
one step closer and still not demonstrated (D-P), and the trade §9 gains (D-Q).

**Cut, each with the kind of cut it is:**

1. **Build-order step 8 — resuming a delegated Run.** **Not taken, and not
   dropped:** it stays in the build order as step 8, with the finding appended
   underneath it. **No wording in step 8 is deleted or softened.** See D-B;
2. **A Check that reads the _content_ of a change** — the patch text, a regex, a
   string that must appear. **Refused, with no trigger.** A Check whose params are
   a matching language is a lint engine growing inside a verification product, and
   the reviewed params a human must read stop being readable. What judges content
   is a declared condition that could have failed, which is the consumer's to
   write;
3. **Requiring a scope condition on every publishing Procedure.** **Refused, no
   trigger.** The Case's completion conditions are the human's to declare and to
   review; a product that inserted one on their behalf would be deciding what
   "done" means. The consequence is stated plainly in §9 instead (D-Q);
4. **A mechanism that notices a completion condition which could not have
   failed.** **Refused, no trigger, and no new ledger row.** It would require
   knowing what a command would have printed had the work not been done, which is
   not a claim the product can make in general. Filing a row for a mechanism
   nobody can describe is the documentation debt §8 refuses. It is named as a
   trade in §9 and nowhere else;
5. **Splitting the Check in two** — one for "these paths changed", one for
   "nothing else did". **Refused as a shape.** Two Checks would double the
   official surface to say one sentence about one observation; one closed param
   object with two lists and **two distinct reason codes** keeps the two facts
   apart without keeping two definitions apart;
6. **A glob or pattern language in the params.** **Refused as a shape** — path
   **prefixes** only, and a glob is refused **by name** at evaluation rather than
   silently matching nothing. See D-E;
7. **Verifying anything outside the clone.** **Untouched** — that is the
   `boundary` observation ADR-0025 D-F already records, and its failure already
   fails the Run;
8. **Making the delegated worker's tree durable in any form** — a kept clone, a
   ref written into the consumer's repository, a patch promoted to product truth.
   **Refused here**, and it is the whole of D-B;
9. **Invariant 7, the feedback Signal (§7 entry 19).** **Not taken**, and the
   reason is the ledger's own rule rather than a preference: its trigger has
   **not** fired, and unlike entries 2, 4, 6, 7, 11 and 12 it is **not
   owner-fireable**. See D-P;
10. **Rescan's change half on a real consumer (invariant 8).** **Not taken, and
    deliberately avoided rather than merely skipped.** The Nestfolio scope in D-I
    is chosen so that no declared fact and no command binding moves;
11. **A timer, unattended operation, a daemon, a scheduler surface, a chooser.**
    **Untouched**, §7 entry 2's machinery half, trigger unchanged. **No timer is
    installed on any machine;**
12. **Resume of any kind, on any surface.** Untouched. Nothing here touches
    invariant 5, `--resume`, guard 17 or the resume plan module;
13. **Reaping a killed Run's orphaned command process group**, and **the publish
    window §4.3's derivation does not close.** Both **untouched, both still
    named**.

**Nothing is removed from the deferral ledger, and no trigger's wording is
rewritten.** §7 gains **no new entry**.

### D-B. Build-order step 8: blocked on a decision, not on effort

**This is recorded, not resolved.** Step 8 reads: _reconstruct the standalone
clone from the recorded base revision and the observed patch, so a worker's
minutes are not paid twice._ A later step of a delegated Run needs exactly one
thing from the delegation step: **the tree the worker produced.** There are three
places it could come from, and the product refuses all three:

1. **The observed patch.** `delegation_result.diff.patch` is an
   `evidence-reference` — git-ignored, local, disposable optional telemetry.
   ADR-0034 D-A cut 3 refuses **permanently and with no trigger** that any Run
   outcome depend on it, and **guard 17** holds the boundary. Rebuilding a tree
   from it to decide a Run is exactly the dependency that was refused;
2. **The clone itself, kept and found again.** It is `mkdtemp`, its path is never
   persisted, and it is destroyed when the Run ends. Making a Run outcome depend
   on temporary space the OS may reap is the same class of dependency as (1) and
   strictly worse: evidence at least carries a digest;
3. **A durable git object** — the worker's tree committed and written into the
   consumer's own repository under a ref derived from the Run id, the way the
   candidate ref already is. This is the **only** source that would be product
   truth of the same kind as `base_revision`, and the product refuses it in the
   publication port's own words: _"never to the clone's own `origin` — which is
   the operator's repository, and one Continuity only ever reads."_ Reversing
   that would make Continuity a **writer into a consumer's git repository**, and
   would put an untrusted worker's whole tree permanently into an object store a
   person can push by accident.

**So step 8 is blocked on a decision Continuity has not taken, and this session
may not take it for the product.** The finding is appended under step 8 in
`docs/engineering/development-loop.md` § 3, with step 8's own words untouched.

**One consequence, load-bearing and free:** the same finding narrows what "a
delegated Run's work is lost" means. It is not an implementation gap waiting for
an increment; it is the price of two refusals the product made on purpose, and
the honest reading is that a delegated Run is **redone**, not continued, until one
of those refusals is reconsidered.

### D-C. The sentence this increment exists to make false

Three facts, all checkable in the repository as it stood, and all of them the
same fact:

1. **The declared suite runs in the worker's own tree.** After a delegation step,
   a `command` step runs with `cwd` set to the clone — deliberately, and the code
   says why: _"what makes 'the declared Checks verified the agent's work' true
   rather than a statement about the wrong tree."_ The worker has write access to
   everything in that clone, **including the test file that judges it**;
2. **Nothing read whether it used that access.** The Brief that ran for real in
   increment 24 says, in prose, _"no renames, no signature changes … no edits to
   any other file."_ The runner records `changed_paths`, `files_changed`,
   `insertions`, `deletions` and a content-addressed patch — and
   `evidence_source` was a **two-value enum**. **No Check could read a diff.** The
   Brief's constraints were a request to an actor the product's own ADR says is
   never believed;
3. **The conditions could not have failed.** `case-a766da3fbe35`'s fourteen
   completion conditions are assertions of a suite the Brief required to _"still
   pass unchanged"_. They were green before the worker started. The Case
   completed, and a real pull request was opened, on Checks that would have passed
   had the worker done nothing at all — except that a worker changing nothing
   produces no candidate, which is the only thing that stood between that Run and
   a published branch full of nothing.

**Together: for a delegated Run, invariant 6's sentence — "Completion follows
declared Checks and Proof, not command success alone" — was true of the letter
and hollow in the part that matters.** The Checks are real, independent and
pinned; what they were Checks _of_ was chosen so that the change could not affect
it.

This increment does not fix that in general. **It gives a Case one condition it
can declare about the change itself, and then declares it, for real, on a real
ask.**

### D-D. The Check

**`official.change-matches-declared-scope@1.0.0`**, provenance `product`.

- **Title:** _The delegated change touched every declared path and nothing
  outside the declared scope._
- **`evidence_source`: `preceding-delegation-diff`** — a **third** value in the
  Check-definition enum, and the reason the Check-definition schema moves;
- **What it reads:** the `delegation_result.diff.changed_paths` recorded by the
  **nearest preceding `delegation` step in this Run**, whose `producer` is
  `runner`. Continuity's own observation, computed with bounded read-only git
  commands after the worker exited. **It never reads the worker's own output, its
  error stream, or an agent step's answer** — guard 18 holds that (D-J);
- **What it cites as Proof:** the diff's own `workspace-diff` evidence reference,
  which the runner already recorded. Its `detail` says, in words, that it judged
  the runner's recorded change list and names the paths it judged;
- **What it decides:** `passed` when every entry of `must_change` matched at least
  one changed path **and** no changed path fell outside the union of `must_change`
  and `may_change`; `failed` otherwise;
- **Reason codes on failure — two, and they are two different facts:**
  - **`change-missing`** — a declared path that had to change did not. The worker
    did not do part of the work;
  - **`change-out-of-scope`** — a path changed that no declared entry admits. The
    worker did more than the work, and this is the code that fires when a worker
    edits the suite that judges it.

**When both facts are true, the reason code is `change-out-of-scope` and the
detail names both.** That precedence is a decision, not an accident: doing more
than the work is the more serious of the two, and a detail that named only one of
them would send a reader looking for half the problem.

**Three honest limits, all carried by the Check definition's own `description`
field so every surface that shows the Check quotes them.** Each was checked
against the implementation and each is asserted in consumer scenario `t`:

1. **It reads where a change landed, never what it says.** A change that touches
   exactly the declared paths with entirely wrong content passes. Substance is
   judged by the other conditions a Case declares;
2. **It cannot see a change to a git-ignored path.** The diff is computed by `git
add --all` followed by `git diff --cached --name-only` against the base
   revision, so a file the worker **created** is visible — but a path the
   repository ignores is invisible to it, and invisible to the `boundary`
   observation too, which only compares the **consumer's** tree and not the
   clone's. **Inside the clone, a git-ignored change is seen by nothing;**
3. **It sees at most fifty paths.** `changed_paths` is capped at fifty and
   `paths_truncated` says when it was. When that flag is `true` the change list is
   incomplete, so the Check **fails** with `change-out-of-scope`, saying it cannot
   rule out a path it never saw. A Check that passed on a truncated list would be
   the exact over-claim this increment exists to remove.

### D-E. Prefixes, not globs; one Check, not two

**`params_schema`, closed:** `must_change` (each entry must match at least one
changed path) and `may_change` (admitted but not required), at least one of the
two non-empty, `additionalProperties: false`.

**Matching is a prefix test and nothing more:** an entry ending in `/` matches any
path under it; an entry not ending in `/` matches that exact path. **No globs, no
wildcards, no regex, no negation.** The reason is not simplicity for its own sake:
these params are **reviewed by a human** as part of the Case proposal and printed
back at acceptance, and a pattern language is a language somebody has to learn
before they can review what they are approving.

**One implementation decision the design left open, and it matters:** an entry
containing `*`, `?`, `[` or `]` is **refused by name** rather than tolerated.
Without that, a reviewer who wrote `src/**` would get a `must_change` that can
never match or a `may_change` that admits nothing, and would learn it from a
confusing verdict rather than from a sentence. Refusing makes "no globs"
structural instead of documented.

**Why one Check and not two.** Two Checks would double the official surface to
express one sentence about one observation, and a Case wanting both would carry
two conditions where it means one. The two facts stay apart where it matters — in
the **reason code** and in the **detail** — which is where a person reads them.

**Why the second list is `may_change` and not `must_not_change`.** A deny-list is
open at the top: a path nobody thought of is admitted by default, which is the
posture that lets a worker edit the suite that judges it. An allow-list is closed:
what is not named is refused. This is the same shape guards 9, 16 and 17 take, and
the same shape ADR-0034 D-B chose for the resume executor list, for the same
stated reason — **a list refusing by default cannot admit something by omission**.

### D-F. Where it is refused: at acceptance, not at run time

A `check` step naming a Check whose `evidence_source` is
`preceding-delegation-diff`, in a Procedure with **no `delegation` step before
it**, is **refused when the Procedure is accepted**, by name, in the shape
`assertPublishStepRules` already takes — one sentence naming the Procedure, the
step, and what is missing. It is re-checked before a Run starts, on the same
reasoning every other definition rule follows.

**Why acceptance and not run time.** A Procedure is reviewed by a human and pinned
by digest; a definition that cannot be evaluated is a defect in the thing being
reviewed, and finding it three minutes into a delegated run costs a worker's
minutes to learn something knowable from the file.

The run-time path is honest anyway: if the situation is somehow reached, the step
fails with `other` and a sentence naming what it expected. It is unreachable
through the public surface, and consumer scenario `t` says so at the packed CLI.

### D-G. What makes the demonstration honest

**The Case this increment opens carries at least one completion condition that was
failing at the moment it opened.** This is the property the record has never had:

- **the substance condition** is a declared TAP assertion, written into
  Nestfolio's **existing** declared suite before the Run, describing the ask, and
  **red** when the Case opens. It goes green only if the worker does the work;
- **the scope condition** is the new Check, with `must_change` naming the file the
  ask is about and `may_change` naming nothing else — in particular **not** the
  test file. A worker that makes the suite pass by editing the suite fails with
  `change-out-of-scope`, and because the publish step runs only when
  `assessCompletion` says every declared condition is satisfied by **this Run's**
  Check results, **it publishes nothing**.

**The worker may read the failing test. It may not change it.** That is not a
loophole — it is how a person works, and it is the reason the ask is expressible
at all. What the increment adds is that "may not change it" stops being prose.

**Writing the test is the human's job and it is not cheating.** The product's
model is that a human declares what done means and Continuity verifies it; a
session acting as Nestfolio's authorized contributor writing a failing test that
states a real maintainer's real ask is that model, performed.

### D-H and D-I. The real act, and the Nestfolio scope

Recorded in "The real act" below, verbatim, with what actually moved.

### D-J. Guard 18 — a Check about a delegated change never reads the worker's account of it

**Guards go to eighteen.** Two clauses over the module that evaluates the scope
Check, modelled on guard 16's and guard 17's shape:

1. it imports from a small **allowlist** — one entry, `@continuity/core`, which is
   the contracts it is typed by and the errors it raises;
2. its source names **no** worker output, **no** worker error stream, **no** agent
   result or answer, **no** filesystem, **no** path, **no** port surface, **no**
   command runner, **no** publication port and **no** model port.

**What the guard holds is ADR-0025 D-E's claim, extended to the one place it was
never tested:** the worker's account of its own work is recorded and never
believed. Until now nothing in the product _could_ believe it, because nothing
read it. This increment adds the first Check that judges a delegated worker, and
the guard is what keeps "judged by the runner's observation" structural rather
than careful.

**Both clauses were shown biting before they were trusted**, exactly as guard 17
was, and the module was then reverted **byte-identical** (sha256
`c279bbb147ca627a7ab92c97e38ec03e2e5ac90714895d1b935a32bb457c514b`):

```text
=== guard 18, clause 1 planted: an import outside the allowlist ===
  ✗ a Check about a delegated change never reads the worker's account of it
      packages/runtime/src/change-scope-check.ts imports node:fs
      packages/runtime/src/change-scope-check.ts names the filesystem

1 guard(s) failed.

=== guard 18, clause 2 planted: the verdict reads what the worker said ===
  ✓ the resume plan is derived from the record alone
  ✗ a Check about a delegated change never reads the worker's account of it
      packages/runtime/src/change-scope-check.ts names an agent step's answer

1 guard(s) failed.
```

**Guard 1 stays at zero exceptions. Guards 9, 14, 15, 16 and 17 are untouched and
none is weakened.**

### D-K. Wording rule 16

**Fifteen become sixteen**, and no rule is deleted:

> **16. A scope Check says where a change landed, and never that the ask was
> answered.** Every surface rendering `official.change-matches-declared-scope`
> states what it read — the paths the runner observed changing — and never renders
> a pass as "the change is correct", "the work is done", or "the ask was
> answered". Where it failed, the surface names which of the two facts failed: a
> declared path that did not change, or a path that changed and was not declared.
> A Case verified by a scope condition and nothing else is never rendered as
> verified work; the surface says what was checked, in the Check's own words. The
> Check's own blind spots travel with it wherever it is explained rather than
> merely shown.

**Rules 4, 7, 10, 13 and 14 were re-read.** Only **rule 7** needed a clause, and
it got one in place: _a candidate whose Case declared a scope condition is not
thereby a reviewed change._ That is where the new capability's likeliest
misreading lands — on the pull-request surface, where a reader is most inclined to
treat a list of passing Checks as a review. Rules 4, 10, 13 and 14 need nothing: a
Case with a failed scope condition is still an open Case with a failed Run, no new
control exists, and nothing about the snapshot or the printed lines moves.

**Rule 11's phrase list gains two** a renderer would have to invent and no record
can carry: `scope verified` and `the ask was answered`.

### D-L. The budgets, and the schema moves

| Budget              | Was           | Becomes       |
| ------------------- | ------------- | ------------- |
| Nouns (§3)          | 8 + the Brief | **unchanged** |
| Event types         | 17            | **unchanged** |
| **Official Checks** | 3             | **4**         |
| **Reason codes**    | 24            | **26**        |
| Executors           | 5             | **unchanged** |
| Exit codes          | 0/1/2/3       | **unchanged** |
| **Boundary guards** | 17            | **18**        |
| **Wording rules**   | 15            | **16**        |

| Contract                | Was   | Becomes   | Why                                            |
| ----------------------- | ----- | --------- | ---------------------------------------------- |
| Check definition schema | 0.2.0 | **0.3.0** | `evidence_source: "preceding-delegation-diff"` |
| Semantic convention     | 0.3.0 | **0.4.0** | two `reason_code` values                       |
| **Event envelope**      | 0.8.0 | **0.8.0** | **the rule does not fire — deviation 1**       |
| Run explanation         | 0.4.0 | 0.4.0     | nothing                                        |
| Procedure definition    | 0.4.0 | 0.4.0     | nothing                                        |

**Deviation 1, and it is the sharpest thing in this document.** The design brief
expected the envelope to move to **0.9.0** for the two reason codes, and its own
instruction was to decide it by **applying ADR-0025's documented rule as a check
rather than arguing it**. Applied, the rule says **no**. `reason_code` is `$ref`'d
from `common.schema.json`, and **no current version-ranged envelope branch reaches
it**: the branches that do — `decision.recorded`, `check.evaluated`, `run.failed`
— carry no `schema_version` constraint at all, so they accept every version
already and a bump widens nothing they govern. The one version-ranged branch that
reaches it, `envelope_case_blocked_through_0_3`, is a **frozen** shape whose range
stops at 0.3.0 and which the engine no longer emits. A bump would therefore have
been decoration: it would change what no validator decides.

**And that is exactly what the two previous reason-code additions did.**
`model-mismatch` entered in the commit that moved four other schemas and left the
envelope alone; `workspace-boundary-crossed` entered in a commit that touched
`common.schema.json` and not `event-envelope.schema.json`. The precedent was
already unanimous; this increment is the first to state it. The test
`decides the envelope version by the rule, and for two reason codes the rule says
no` proves all of it — the reachability walk, the frozen branch, and a
`run.failed` event carrying `change-out-of-scope` at 0.8.0.

**So: no shape freezes, every 0.4.0–0.8.0 event stays valid and stays exactly what
it was, no conversion is needed, no ledger is rewritten, and self-hosting fact
eleven's seam count stays at one. Both committed ledgers stay byte-identical.**

**The four-versions-together assertion became five**, and the Check-definition
schema joined it, so moving one is a decision somebody makes in one place.

**No new noun, no new event type, no new record, no new Decision kind, no new run
state, no new executor, no new exit code, no new CLI verb, no new application
command and no new application query.** The exit contract 0/1/2/3 is **not
reopened**; the declared boundary (TAP only) and the frozen `agent` alias are
untouched.

### D-M. The proof set, and what it does not prove

- **Consumer scenario `t`** at the packed CLI, in a hermetic fixture with a
  stand-in worker, against a fixture provider. Six delegated Runs, every input
  identical except **which files the worker touched**: the work passes and the
  candidate reaches the provider; the cheat — a worker that makes the suite pass
  by editing the suite — passes the substance Check, fails the scope Check with
  `change-out-of-scope`, and **publishes nothing**, asserted by the absence at the
  provider rather than by a message; a worker that changed nothing fails with
  `change-missing`; a change list truncated at fifty fails, even though every path
  it did see was admitted; a Procedure declaring the scope Check with no
  delegation step is refused at acceptance, by name; and **the Check's own
  blindness** — wrong content passes, a git-ignored file passes — each with a
  sentence saying so. Assertions rise from **585 to 605**. Scenarios a–s are
  **byte-untouched**;
- **`pnpm test:runner-arc` at seven branches**, assertions from **58 to 65**: a
  fourth twin whose Case declares a condition about the change and whose worker
  cheats, so the runner exits **2** on a suite that is green, and the scope
  condition fails by name in the real path's own narration.

  **Deviation 3.** The design asked this branch to prove "an out-of-scope change
  never reaches the provider". It cannot: the opt-in runner refuses a declared
  `publish` step **unconditionally and pre-copy** (branch 6, ADR-0032 D-D), so the
  publishing shape cannot travel through it at all. That composition fact is
  proved instead at the **packed CLI against a fixture provider** in scenario `t`,
  which is strictly stronger, because the arc has no provider. What the arc proves
  is the half only it can: the real-path narration reports a scope Check's verdict
  by name and by reason code;

- **Demo scenario `V`**, endings to **twenty-two**, narrating in plain words that
  the worker can write anywhere in the clone, that the suite that judges it lives
  in that clone, and that this is the Check that reads what it did — and, in the
  same breath, that it reads where and never what. Demo scenarios A–U are
  **byte-untouched**;
- **Unit tests** in `packages/runtime` (prefix matching at its edges, both reason
  codes, the truncation rule, the glob refusal, the `detail` wording, and the two
  blind spots asserted as passes) and in `packages/core` (the acceptance-time
  refusal in five shapes, and what the Check is handed versus what its result
  cites as Proof);
- **Contract tests** in the existing additive-widening style, plus the
  five-versions-together assertion;
- **`pnpm guards`** — eighteen, guard 1 at zero exceptions, guard 18 shown biting
  on both clauses and reverted byte-identical;
- **`pnpm test:tap`** — eleven facts; **`pnpm test:e2e`** — both suites;
- **the real act**, recorded verbatim below.

**Deviation 2, recorded because reporting faithfully beats staging a ritual.**
Checkpoint 2's red was genuine and is pasted below. Checkpoint 5's
acceptance-time refusal was written **before** its test rather than after; the
test passed first time, and no red was manufactured to make the sequence look
right.

The red that was observed, before `change-scope-check.ts` existed:

```text
 ❯ packages/runtime/src/change-scope-check.test.ts (0 test)

 FAIL  packages/runtime/src/change-scope-check.test.ts
Error: Cannot find module './change-scope-check.js' imported from
  /…/packages/runtime/src/change-scope-check.test.ts

 Test Files  1 failed (1)
      Tests  no tests
```

**What this increment does not prove, and every report says so:**

- **it does not prove a change is correct.** It proves where a change landed.
  Correctness comes from a declared condition that could have failed, which a
  human wrote;
- **it does not close the general vacuity problem.** A Case whose conditions could
  not have failed is still expressible, and the product still cannot notice one
  (D-Q);
- **it does not prove anything about a second consumer, a second machine, or a
  second day.** One ask, one repository, one credential;
- **invariant 7 is still not demonstrated** (D-P), invariant 8's change half is
  still fixture-only, and **build-order step 8 is still queued and now blocked by
  name** (D-B).

### D-N. Self-hosting: eleven facts, no twelfth

This repository's own increment-27 Case, opened with `case open --from` and
accepted at a terminal, verified by its own Run. **Eleven facts, and no twelfth**,
and the reason leads rather than trails: this repository's recipe is
`project.increment-is-complete@1.0.0`, `[command → check]`, with **no delegation
step**, so **the headline capability of this increment cannot be exercised on this
repository at all.** A twelfth fact asserting anything about a scope Check would
be vacuously true over this repository's ledger, and an assertion that cannot bite
is decoration. The product says so instead of manufacturing a Procedure to make it
look otherwise. **No new Procedure version was invented to stage a success.**

### D-O. The sentences that stop being true

Each was **replaced with what is true instead**, and **none was deleted**:

1. **Core spec §6, closing.** _"When steps 1–4 have landed, the product sentence
   is true end to end"_ was true of the **links** and never of a **Case**;
2. **Core spec §4.5.** The assurance paragraph described what a Check binds and
   never said what a Check may **read**. It now names all three sources, and the
   limit beside them: no Check reads the content of a change;
3. **Core spec §6 step 1 and §7 entry 4.** The workspace diff is now also evidence
   a Check can judge. The entry-5 clause is **not removed**, and is still its main
   job;
4. **Core spec §4.6.** "Both external writes were performed for real" gains one
   honest clause: the conditions that Case completed on were green before the
   worker started. **ADR-0032 is not rewritten;**
5. **`docs/engineering/development-loop.md` § 3 step 8.** The finding from D-B is
   appended. **Nothing is reworded or removed.**

**`docs/product/concept-model.md` and `docs/product/vision.md` were read and need
nothing.** The concept model's own sentence — _"A passing Check verifies **this**
Case's own completion conditions"_ — is exactly what this increment confirms
rather than contradicts, and editing correct prose to mention a new Check is the
opportunistic edit the contract refuses.

### D-P. Invariant 7, brought one step closer and still not demonstrated

This increment opens a pull request that answers a tracker issue. When a human
merges it, **nothing in the product observes that**: the poll skips every entry
carrying `pull_request` by design, and a merge is a human act a human may choose
to record by hand. **Invariant 7 has still never been demonstrated**, and §7 entry
19's trigger — _the first time a Run's own outcome must re-enter the Inbox without
a human retyping it_ — **has still not fired**. What changed is that the loop this
increment closed by hand is now a loop somebody can see the shape of.

**Entry 19's wording is not touched, and it is not fired.**

### D-Q. What §9 gains

One new trade, in its own paragraph:

> **Continuity verifies the conditions a human declared, and cannot tell whether
> they could have failed.** A Case whose completion conditions were already
> satisfied before its Run started completes honestly and proves nothing about the
> work, and the product has no way to notice — it would have to know what a command
> would have printed had the work not been done, which is not a claim it can make.
> Increment 27 narrows this where the ask is a **change**: a Case may now declare a
> condition about the paths a delegated worker touched, judged from the runner's
> own observation, and a publishing Run whose scope condition fails publishes
> nothing. It does not narrow it anywhere else. **A delegated Run whose Case
> declares no condition about the change still publishes whatever the worker
> changed, and the only defense is a human reading the recorded diff** — which is
> exactly the defense that stood alone until now.

The two blind spots (D-D) are recorded with it.

## The sharpest objections, and the answers

**1. "A list of paths is not verification. You replaced a Check that could not
fail with one a worker satisfies by editing the right file badly, and called it
verifying the change."** This is the sharpest objection and it is half right.
Three answers:

- **the increment never claims otherwise, in four places**: the Check's title, its
  `description` field, wording rule 16, and two consumer-scenario assertions that
  stage a pass on wrong content and on a git-ignored file and **say so**;
- **what it actually removes is a specific, named hole**, not a vague worry.
  **Before this increment a worker could make the declared suite pass by editing
  the declared suite, and nothing read the answer.** After it, a Case can declare
  that it may not, and because the publish step is gated on `assessCompletion`, a
  Run that did it **publishes nothing**. That is a structural guarantee about the
  one external effect this product has;
- **the difference is empirically visible, not rhetorical.** Scenario `t` stages
  two delegated Runs on identical inputs where one completes and publishes and the
  other does neither, and the only difference between them is which paths the
  worker touched.

**2. "You skipped the one queued build-order step."** No — D-B. It is recorded as
blocked, with the three sources of truth and the refusal each runs into, and **its
words are untouched**. If a future session finds a fourth source, step 8 is
unblocked exactly as written.

**3. "This is an errand with a Check bolted on."** Without the Check, the
demonstration would be a **fourth** Case whose completion conditions could not
have failed — the exact defect D-C exists to name. The mechanism is what makes the
act honest, and the act is what proves the mechanism bites on something real.

**4. "Two reason codes, a guard and a wording rule for one Check is scope
growth."** The two codes are two different facts and one code would blur "did none
of the work" with "did more than the work". The version moves are **forced by the
documented rule and applied as a check rather than argued** — which is how one of
them turned out not to be forced at all. The guard holds a claim ADR-0025 D-E
already made and nothing ever tested, because until now nothing read the worker's
account at all. The wording rule is what answers objection 1. **No noun, event,
record, executor, exit code, CLI verb, application command or application query
enters.**

**5. "The session writes the failing test and then grades the worker on it."**
That is the product's model performed, not evaded: a human declares what done
means, the worker does the work, the runner verifies. The worker **may** read the
test — that is how a person works — and the scope Check is precisely what stops it
from editing the test instead of satisfying it. If this were illegitimate, so is
every declared suite any consumer has ever bound.

**6. The contradiction a careful reader will raise.** ADR-0034 cut 3 refuses
**permanently** that any Run outcome depend on `.continuity/` evidence. This
Check's Proof is a `workspace-diff` **evidence reference**. Is that the same
dependency? **No, and the implementation keeps it that way on purpose:** the Check
**decides** from `changed_paths`, which is product truth on the step's own event,
and **cites** the patch as the artefact a person would read to check the Check.
The evaluator is never handed the patch — the request carries the change list and
the truncation flag and nothing else — so it structurally cannot read one. If the
payload has been pruned the citation is a dangling reference, exactly as every
existing Check's is, and **the verdict is unchanged, because the verdict never
read it.**

**7. Hidden scope growth refused during implementation:** a pattern language
creeping into the params (refused by name at evaluation); the Check learning to
read the patch "just for this one case" (the port never hands it one); a "could
this condition have failed?" analysis; a Studio control; making the scope Check
mandatory on publishing Procedures; a new §7 entry. **None entered.**

## The real act

**Performed once, on 2026-07-29, after `pnpm verify` was green by exit code
(`VERIFY EXIT CODE = 0`).** One ask, one Case, one Run, one candidate branch, one
pull request. No issue was created.

**1. The ask, re-read at the tracker.** `pnpm poll:real-tracker` against
`fabio-vitali/nestfolio`, exit 0, 0.6 s: one bounded authenticated GET, 2 items,
2 issues, 0 pull requests, more pages false. Both immutable ids reported as
`remembered`. The poll ran in its own throwaway project, so nothing it recorded
survives. The issue body was then read directly, and it asks for exactly one
thing: `apps/e2e-feature-tests/project.json`'s `test-e2e-features` target has no
`env` block, missing the `NODE_OPTIONS` convention that
`.claude/skills/audit-e2e-test/SKILL.md` lists as a hard-fail check.

**2. The choice.** `sig-a964be37c3e8` / issue **#42**, the default. Its ask meets
D-H's criterion in both halves: it is expressible as a declared TAP assertion that
fails before the Run, and its honest scope is one file a human can read at review.

**3. What was staged in Nestfolio** (D-I's scope, exactly, and nothing else):

- **one declared TAP assertion** added to `tests/continuity-level-1.test.mjs`, the
  suite the Profile already binds: _"the e2e-feature-tests test target declares
  the NODE_OPTIONS convention"_. **It was red when it was written** — `not ok 15`,
  `# pass 14 # fail 1`;
- **one Brief**, `project.fix-e2e-node-options@1.0.0`, 1027 bytes, pinned at
  `sha256:9405ab17…`;
- **one Procedure**, `project.delegate-verify-scope-publish@1.0.0`, pinned at
  `sha256:57d03d9d…`, steps `[delegation → command → check(declared-test-passes) →
check(change-matches-declared-scope) → publish]`, `mutating: true`;
- **one Case proposal**, `.continuity/cases/issue-42.case.json`, two conditions;
- **two local commits** in Nestfolio's own tree, `7458c23c` and `c54f2edf`.
  Nestfolio went from 4196 to **4198** commits.

**No declared fact and no command binding moved**, and the rescan afterwards says
so in its own words: _"no change — a fresh deterministic scan proposes exactly the
accepted content."_ Invariant 8's change half stays whole.

**4. The human floor, three acceptances at a terminal.** The Brief
(`dec-b95359a933f2`), the Procedure (`dec-4eebc5284149`), and the Case —
`case-87e72f1735f2`, opened from `sig-a964be37c3e8`, accepted with
`--may-publish` as `dec-dd62cb7fbbed`, whose readout named the effect in words
before the Run: _"A Run of this Case may publish a candidate branch to
github.com/fabio-vitali/nestfolio and open a pull request there; it may not
merge."_

**5. The Run.** `run-c1104274105a`, attempt 1, **exit code 0**, execution
`succeeded`, verification `passed`, Case completed.

The delegation step, `delegated-worker` = `claude -p --permission-mode
acceptEdits --model sonnet` on Fabio's Max subscription, which is the route the
development loop prefers:

```text
workspace      standalone-clone, workspace-isolation-not-a-security-boundary
base_revision  7458c23c3beefe517b70b9c7ed313b4188910a44
exit_code 0    signal null    timed_out false    duration 157564 ms
diff (producer runner)  1 file changed, +3 -0, paths_truncated false
                        changed_paths: ["apps/e2e-feature-tests/project.json"]
patch evidence          workspace-diff  sha256:5fe47d14…  499 bytes
boundary (producer runner, excludes ".continuity/")
                        before HEAD 7458c23c, 0 changed paths
                        after  HEAD 7458c23c, 0 changed paths
                        unchanged: true
```

The two Check results, verbatim:

```text
official.declared-test-passes@1.0.0 -> passed / check-passed
  condition: ["answers-issue-42"]
  params:    {"test_name": "the e2e-feature-tests test target declares the
              NODE_OPTIONS convention"}
  proof:     ["command-stdout"]  producer runner
  detail:    The assertion "…" reported "ok" with no directive.

official.change-matches-declared-scope@1.0.0 -> passed / check-passed
  condition: ["declared-scope"]
  params:    {"must_change": ["apps/e2e-feature-tests/project.json"],
              "may_change": []}
  proof:     ["workspace-diff"]  producer runner
  detail:    The runner observed 1 changed path in its own clone —
             "apps/e2e-feature-tests/project.json". Every declared path changed
             and nothing outside the declared scope did; the declared scope is
             "apps/e2e-feature-tests/project.json" required to change, nothing
             else admitted. This Check judged that recorded list and cites the
             recorded patch as Proof without reading it: it judges where the
             change landed, not what it says.
```

**The change itself**, which no Check read and which a human can:

```diff
         "command": "node tools/run-jest.mjs apps/e2e-feature-tests/jest.config.js --runInBand",
+        "env": {
+          "NODE_OPTIONS": "--experimental-vm-modules"
+        },
         "color": true
```

**6. The three publish rows**, kept apart as rule 6 requires:

```text
intent    dec-dd62cb7fbbed, grant publish:github:fabio-vitali/nestfolio,
          ref refs/heads/continuity/candidate/run-c1104274105a, base main,
          diff sha256:5fe47d14…, commit 7954db17501de63c7fe1e1ed16ac0ac85cee9daf
act       push     attempted, github.com, reported_success true, 1863 ms
          pull req attempted, POST api.github.com, status 201, 1172 ms
observed  remote_ref_sha 7954db17501de63c7fe1e1ed16ac0ac85cee9daf
          pull request #44, https://github.com/fabio-vitali/nestfolio/pull/44,
          state open
```

**7. What it cost.** One `claude -p --model sonnet` invocation of 157.6 s on the
Max subscription, and no direct provider API call. Nothing else was spent: no
model was invoked by Continuity itself at any point, here or in the chain.

### The finding this act produced, and it is not decoration

**The pull request shows six changed files. The Check judged one, and both are
correct.** The scope Check bounds what the **worker** changed in the clone,
measured against the clone's `base_revision`. A pull request is a diff against
whatever the **provider's base branch** holds, and the two are the same only when
the local base revision is what was pushed. Here they were not: Nestfolio's
`origin/main` sits at `c18c6e2e`, two owner commits behind the local `HEAD` the
clone was made from, so the candidate carries those two commits' files as well —
the Brief, the Case, the Procedure, the test assertion, and the ledger the
Signal-recording commit wrote.

Nothing about this makes the Check wrong: it says where the delegated change
landed, and the delegated change landed in one file. But it means **a reviewer
opening the pull request sees more than the Check judged**, and no surface says
so. That is a real gap between "what was verified" and "what a person is asked to
review", it was invisible until an act produced it, and it is exactly the kind of
gap this product exists to name rather than to leave for somebody to discover.
**It is a candidate for increment 28** and it is not fixed here.

### What this act proves, and what it does not

**It proves** that one Case travelled from a real tracker issue to a real pull
request on real inputs, under a completion condition that was **failing when the
Case opened** — which no Case in this product's history had ever done. Both
halves of §6's product sentence are now true of a single Case, not merely of the
links.

**It does not prove** anything about a second consumer, a second machine, or a
second day; nor that the change is good, which is a human's judgment on a pull
request nothing in this product can merge. **Invariant 7 is still not
demonstrated**: when a human merges #44, nothing in the product will observe it.

## Consequences

**What is now true that was not.** A Case can declare a condition about the change
a delegated worker made, judged from Continuity's own observation of its own
clone. A publishing Run whose scope condition fails publishes nothing, and that is
structural rather than careful: the publish step is gated on `assessCompletion`,
which asks whether every declared condition is satisfied by **this Run's** Check
results.

**What is still true and uncomfortable.** The Check reads where, never what. A
git-ignored change inside the clone is seen by nothing. A change list longer than
fifty paths is a failure rather than a pass, which is right and is also a ceiling.
A Case whose conditions could not have failed is still expressible, and the
product cannot notice one. A delegated Run whose Case declares no scope condition
still publishes whatever the worker changed.

**What is queued.** Build-order step 8, blocked by name. Invariant 7 and §7 entry
19, whose trigger has not fired and which is not owner-fireable. Invariant 8's
change half on a real consumer, kept whole on purpose. The machinery halves of
entries 2 and 6, unchanged.
