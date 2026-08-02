# ADR-0036: What a Person Is Asked to Review — the Base Branch, Observed

- Status: **Accepted** (2026-07-30; Fabio approved the increment-28 completion
  report and started increment 29, which is his "go")
- Date: 2026-07-29
- Scope: increment 28 — **not a build-order step.** Step 8, resuming a delegated
  Run, stays **blocked** by name and its wording is untouched. What it builds is
  the answer to the finding increment 27's real act produced: Continuity's pull
  request told a reviewer one thing and showed them another. One additional
  provider **read**, one bounded read-only local git question, one optional object
  on the record, a **seventeenth** wording rule, and a structural narrowing of
  what gets published. **Two contract versions move, both purely additive.** No
  new noun, event type, record, Decision kind, run state, executor, exit code, CLI
  verb, application command or application query; **no fifth official Check, no
  nineteenth guard, and no refusal of any kind.** Then one real act: a bounded
  Case answering Nestfolio issue #43, and a pull request.
- Supersedes nothing. Extends ADR-0035 (verifying that the change was made) and
  marks it **Accepted**. Depends on ADR-0029 (the candidate branch, D-E on what is
  published being what was verified, D-F on the three facts, D-K on
  `publication-text.ts`), ADR-0032 (the first real publish — **appended to, and
  not rewritten**), ADR-0025 (the standalone clone, the runner-computed diff, and
  the additive-widening rule that decides a version move), and ADR-0034 D-A cut 3
  (evidence may never decide a Run).

## Why this increment exists

> **Continuity's pull request tells a reviewer one thing and shows them
> another.** The body Continuity wrote for pull request #44 says _"1 file, +3
> −0"_. The page it is printed on says **6 files changed**, across **3 commits**.
> Both numbers are correct and they measure different things: the scope Check
> bounds what the delegated **worker** changed inside Continuity's own clone,
> measured against the revision that clone was made from; a pull request is a diff
> against whatever the **provider's base branch** holds. They are the same object
> only when the base branch already contains that revision — and **using
> Continuity is what makes them differ**, because every Signal recorded, every
> Brief, Procedure and Case accepted and every Run captured is a commit in the
> consumer's own tree, and pushing `main` is the one thing this product refuses to
> do for you. The gap does not shrink with time; it grows with use. This increment
> makes the product say, at the moment it publishes and on the page it publishes
> to, **how much of what a person is being asked to review was actually
> verified** — and it makes the branch it publishes carry exactly one commit, so a
> worker's own account of its own work never travels to a provider under
> Continuity's name.

**And in the same breath, every time, because it is the honest half of the same
fact:** saying so verifies nothing new. The carried commits are still unverified,
Continuity still does not read them, and it still publishes anyway. **This
increment adds an observation, never an enforcement.** A reviewer who reads the
sentence and merges the whole thing is doing exactly what they were doing before,
with one fewer surprise. The only cure for the gap is the operator's own `git
push` of their own base branch, which the product will not perform for them and
now says so.

**The invariant statement.** **Invariant 3 is exercised for the second time end to
end**: a Signal captured from a real tracker by a real poll, correlated
propose-only, carried to a Case by a human Decision, and never gaining authority
anywhere along the way. **Invariant 6 is exercised in the form increment 27 gave
it, on a multi-file change**: a scope condition whose `must_change` carries
several entries, beside a substance condition that was **red when the Case
opened** — and the scope Check still reads **where**, never **what**. **Invariant
4** is exercised in its ordinary form, with the Procedure **reused** rather than
re-authored. **Invariants 1 and 2** in their ordinary forms. **Invariant 5 is
untouched** and remains exercised in part. **Invariant 7 is untouched and has
still never been demonstrated.** **Invariant 8 is untouched deliberately, for the
third time** — and `inc29-design.md` opens with its change half as its default
subject.

## Decision

The design outcomes D-A through D-Q, resolved by the increment-28 design session
and recorded here.

### D-A. What is taken, and what is cut

**Taken:** the finding stated exactly (D-B), the answer and the three refusals
(D-C), what is observed and recorded (D-D), the candidate branch reduced to one
commit (D-E), where it is said (D-F), what else the pull request says (D-G), a
**seventeenth** wording rule with rule 3 amended in place (D-H), the budgets and
the two schema moves (D-I), the real act on issue #43 (D-J), the Nestfolio scope
(D-K), the fifty-path ceiling named and not moved (D-L), the proof set (D-M),
self-hosting (D-N), the sentences that stop being true (D-O), what stays queued
(D-P), and the trades §9 gains (D-Q).

**Cut, each with the kind of cut it is:**

1. **Refusing to publish when the base branch does not contain the base
   revision.** **Refused, with no trigger.** It would have refused increment 27's
   real act, which was legitimate and succeeded; it tells the operator to push
   `main`, which is the one provider write this product refuses to perform; and —
   decisively — it would fire on the product's **normal operation**, because the
   product's own recording discipline is what puts the local tree ahead. A refusal
   that fires on every ordinary use is not a safety property, it is a wall across
   the only road;
2. **A fifth official Check about the candidate.** **Refused, no trigger.** A
   Check reads recorded evidence and decides a Case's completion; this question
   needs a network read at the moment of publishing, and a Case's completion
   conditions are what a **human declared done means** — the relationship between
   two git revisions is not something anybody declares as done. It would also be
   refusal (cut 1) wearing a different hat, since a failed condition gates the
   publish step;
3. **Rebuilding the candidate on the provider's base branch.** **Refused,
   permanently, with no trigger, and this is the trap worth naming.** It trades
   the strongest guarantee this product has — _the published tree is the tree the
   declared commands were executed against_ (ADR-0029 D-E) — for a presentational
   one. The suite ran against `base_revision` plus the change; a tree rebuilt on
   the provider's base is a tree nothing tested, and it may not even apply. **A
   cleaner diff bought with an unverified tree is the wrong trade.** D-E does the
   opposite and keeps `base_revision` as the parent;
4. **Saying anything about whether the base branch has moved on since.** **Cut as
   a shape.** The readout answers exactly one question — _is the diff you are
   shown the change that was verified?_ — and says nothing about staleness,
   mergeability or whether the change still applies. That is wording rule 3's
   territory and it stays there (D-H);
5. **Naming the carried commits' subjects** in the pull-request body. **Cut, and
   the reason is `publication-text.ts`'s own rule:** that module is
   **system-authored from the record**, and a commit subject is the operator's
   prose, which is not in the record. A bounded count plus the paths a Check
   actually judged answers the reader's question; the subjects are one click away
   in the provider's own Commits tab;
6. **Raising the fifty-path observation cap.** **Refused, no trigger.** See D-L;
7. **A nineteenth boundary guard.** **Not taken, and the reason is recorded rather
   than assumed** (D-I). Guards hold claims that code could otherwise quietly
   break. The claim at risk here — _Continuity writes exactly two things at a
   provider_ — is **unchanged**, and guard 14 already holds it; what is added is a
   **read**, bounded at its only entry point by an assertion and asserted by test.
   A source-grep guard would add ceremony without adding a boundary;
8. **Build-order step 8.** **Not taken and not dropped** — still **blocked** by
   ADR-0035 D-B's three refusals. Its wording is not touched, not reworded, not
   moved;
9. **Invariant 7 and §7 entry 19.** **Not taken, and not fired.** Its trigger has
   not fired and it is **not owner-fireable**. §7 gains no entry;
10. **Rescan's change half on a real consumer (invariant 8).** **Not taken, and
    deliberately avoided rather than skipped** — D-K keeps Nestfolio's declaration
    from moving so it stays whole. **This is the third increment in a row to keep
    it whole**, and `inc29-design.md` opens with it as its default subject;
11. **A timer, unattended operation, a daemon, a scheduler surface, a chooser.**
    **Untouched**, §7 entry 2's machinery half, trigger unchanged. **No timer is
    installed on any machine;**
12. **Resume of any kind.** Untouched. Nothing here touches invariant 5,
    `--resume`, guard 17 or the resume plan module;
13. **Any Studio control.** Untouched. Studio gains **rendering** and no control.

**Nothing is removed from the deferral ledger, no trigger's wording is rewritten,
and §7 gains no entry.**

### D-B. The finding, stated exactly

**The facts, and the line beyond which Continuity must not speak.** Let `B` be the
Run's recorded `delegation.workspace.baseRevision` — the revision Continuity's
clone was made from, and the parent of the candidate commit. Let `R` be the sha
the provider reports at `refs/heads/<base branch>` **at the moment of
publishing**. Continuity states, and records, exactly three things:

> the candidate is built on `B`; the base branch held `R` when the candidate was
> pushed; and `R` **does** or **does not** contain `B` — and when it does not,
> **N** commits already in this repository travel with the candidate and **no
> Check judged any of them**, where `N` is `git rev-list --count R..B`.

When `R` is not an object the repository holds, **`N` is unknowable and the
product says so instead of guessing.**

**What Continuity must NOT say, and this is a correction the design session made
against itself.** The obvious next sentence — _"therefore the pull request's diff
is exactly the change that was verified if and only if `R` contains `B`"_ — is a
prediction about how somebody else's server draws a page, and **it is false.**
Measured on #44: after `main` advanced to contain `B`, the `compare` endpoint
reported one file, and **the pull request went on reporting six**, because a pull
request pins `base.sha` when it is opened and renders against that. A product
whose whole subject is "do not claim more than you observed" may not model a
provider's rendering rules and call the model a fact.

**So the sentence is about what was published, never about what will be
rendered**, and it ends with the limit rather than hiding it: _how your provider
displays this is its own business, and it may show more than this._ That is
narrower than the first draft, it is true, and it is the product's own voice.

**And it makes the pull-request body the primary deliverable rather than a
secondary one** (D-G). If a reader is shown six files and no push can change that
page, then the **only** thing that can tell them which of the six a Check judged
is Continuity's own text inside the body.

**`B`, not the Run's `source_revision.head`.** They are usually equal and `B` is
the one that is exactly right, because `B` is the candidate commit's actual parent
while `source_revision` is a reading taken at a different moment. Every surface
reads `B` off the delegation step this Run already recorded.

**The structural cause, which is the part nobody had named.** This is not a
one-off that a tidy operator avoids. Every act the product records in a consumer
is a **commit in that consumer's own tree** — the Signals a poll captured, the
Brief, the Procedure and the Case a human accepted, the run history a capture
committed — and **pushing the base branch is precisely what the product refuses to
do for the operator**. So a consumer that uses Continuity drifts ahead of its own
pushed base branch **as a consequence of using Continuity**, and the drift grows
monotonically until a human pushes by hand. Nestfolio was one commit ahead on the
day ADR-0032 wrote _"Every future candidate is one commit against a base the
remote already holds, rather than eleven"_ — a sentence that was already untrue
when it was written and cannot be made true by this product (D-O item 6).

**Why the sharpest objection fails.** The objection is that the product already
tells the truth — the Check's `detail` names exactly what it judged — and that a
reader confusing a pull request's diff with a Check's subject is a reader's
problem. It fails on the evidence: **Continuity's own system-authored body prints
"1 file, +3 −0" on a page whose own header says "6 files changed"**, and the body
never named the tree it measured or the revision it measured against. That is not
a gap in a reader's head. It is two numbers on one page, one of which Continuity
wrote, and the product owns the one it wrote.

### D-C. The answer: observe it, and say so

**Continuity reads one more thing, records what it read, and says it in words on
every surface that shows a published candidate. It refuses nothing, retargets
nothing, and rewrites nothing.** That is the product's standing posture — observe,
never enforce — applied to a fact that was invisible until a real act produced it.
The three alternatives are refused in D-A cuts 1, 2 and 3, each with its reason.

**The readout also names the one thing a person can do about it**, phrased as what
they may do and never as a refusal or an instruction: _pushing your own base
branch before you start a Run is what avoids this; it does not change a pull
request that is already open._ That is the same shape as the credential message,
which names the variable it needs without pretending it can set it.

### D-D. What is observed, exactly, and what is recorded

**One additional provider read.** The sha the provider reports at the base branch
the target already resolved. It is the same kind of bounded read-only question the
preflight already asks, on the same port, and **the port's write surface does not
move: exactly two operations still change anything at a provider.**

**The read is bounded by an assertion at its only entry point.** `remoteRefSha`
refuses every ref outside the candidate namespace by name, so the base branch
could not be read through it as it stood — the increment-27 design session's "no
new port method" expectation was wrong about the code. It is resolved **without
weakening the write-side assertion**: `pushCandidate` keeps the strict
candidate-only assertion it has, `remoteRefSha` keeps its own, and the base-branch
read is **a second method on the port** with an assertion of its own.

**Deviation 1, recorded because the design left the choice open and asked for the
reason.** The design said the choice between "a second assertion on the existing
method" and "a second method on the port" was the implementation session's, and
the session chose the **second method** — for a reason the design's own budget
table states rather than a preference: it counts provider **read** operations
`3 → 4`, so a fourth read is what was authorised. The shape also keeps the two
assertions apart, which is what makes the write-side one unweakened **by
construction** rather than by inspection: `remoteRefSha` still admits exactly the
candidate namespace and nothing else, and `baseBranchSha` admits exactly
`refs/heads/` plus the `baseBranch` on the `PublicationTarget` it was handed —
which the adapter itself resolved from the consumer repository's own HEAD, and
which no caller can name. A detached HEAD, an empty name, a name containing `..`,
and anything that is not an ordinary branch name are refused **by name, before any
read is issued**. `assertCandidateRef`'s docstring, which claimed every ref this
adapter touches is a candidate ref, is corrected in place and says which one is
not and under which assertion.

**One bounded read-only local git question**, answered in the **consumer
repository** and not in the clone: does `R` contain `B` — `git merge-base
--is-ancestor B R` — and if not, `git rev-list --count R..B`. The consumer's
repository is where the operator's own knowledge of their remote lives and no
worker ever touched it. If `R` is not an object the repository holds
(`git cat-file -e R^{commit}` refuses), the answer is **unknown in both fields**,
and unknown is a recorded value, never a zero.

**What is recorded**, on the publish step's existing `publication_result`, under
`observed.base_branch`, because the provider is where `R` came from:

- `sha` — the base branch's sha as the provider reported it, or `null` when the
  provider has no such ref;
- `contains_base_revision` — `true`, `false`, or `null` when it could not be
  determined;
- `commits_not_on_base_branch` — a number when determinable, `0` when it contains,
  `null` when unknown.

**A read that could not be made at all records nothing** rather than a `null`
sha: "the provider reported no such branch" and "Continuity could not ask" are two
different facts, and a record that blurred them would make the surface say the
wrong one. **No new noun, no new event type, no new record, no new Decision kind,
no new run state, no new executor, no new exit code, no new CLI verb, no new
application command and no new application query.** The three facts of a
publication stay three.

**The derived sentence is never recorded.** The record carries the facts; every
surface derives the sentence from one function. That is the registers rule
(recorded / observed / derived) applied rather than quoted.

### D-E. The candidate branch becomes one commit on the verified base

**A second finding, produced by reading the code for D-B and confirmed at a
provider.** `commitObserved` ran `git commit` in the clone, so the candidate
commit's parent was **whatever the clone's HEAD happened to be**. In increment
27's real act the worker made no commits and the parent was exactly
`base_revision`. **A worker that commits gets its commits pushed to the operator's
provider under Continuity's own branch** — messages, and author names it may set
itself with `--author`. That is the worker's own account of its own work,
published, by a product whose stated posture is that a worker's account is
recorded and never believed (ADR-0025 D-E, guard 18).

**So: the candidate commit is built with the observed index tree and
`base_revision` as its only parent**, always, whatever the worker did to the
clone's HEAD. Mechanically: `git write-tree` over the index `diff` already staged
with `git add --all`, then `git commit-tree <tree> -p <base_revision>`. The
published branch then carries **exactly one commit that its base revision does
not**, by construction, and "what is published is what was verified" becomes true
of the branch's **history** and not only of its tip tree. ADR-0029 D-E is
**strengthened, never weakened**.

Three constraints, all met: the tree is **byte-identical** to the one the observed
diff described (asserted by taking `git diff --name-only base..candidate` and
comparing it with the recorded change list); the commit exists as an object before
the push, because the push already names a sha; and the declared suite still runs
afterwards in the clone with nothing it writes able to reach a commit that already
exists — **HEAD is deliberately not moved**, which is what makes the last of those
structural rather than careful.

**What is lost, and it is named rather than hidden:** a worker's own commit
messages never reach the provider. The observed patch is still retained locally as
evidence, and the record still names the Brief the worker was given. **Nothing
about what changed is lost — only the worker's narration of it.**

### D-F. Where it is said

Four surfaces, all fed from the same recorded facts through **one function** in
`publication-text.ts` — which is where it lives because it is the same kind of
thing as the body: system-authored from the record, in the product's own voice,
and never composed from anything a worker wrote. Four surfaces quoting one
function is what keeps them from drifting into four slightly different claims.

1. **the pull-request body**, in the section that stated the wrong-looking number
   (D-G);
2. **the three publish rows.** The provider's base sha joins the **observed** row,
   because that is what the provider said. The derived sentence is **a note**,
   beside the existing confirmation, merge and review notes — **not a fourth
   row.** Wording rule 6 says three rows and it stays three;
3. **Studio**, which renders `step.publish` with its three rows and its notes and
   therefore inherits both, with no new control and no new act;
4. **the CLI run explanation**, which is the same query — one optional
   `publication_note` on the publish step, which is the whole of the run
   explanation's move.

### D-G. What else the pull request says

Four changes, and no more:

1. **"## What changed, as Continuity observed it" names its tree and its measuring
   stick.** It says the count is the runner's own reading of **Continuity's own
   clone**, measured against the recorded base revision — and then, because a
   reader is looking at a file list that may be longer, it names the count of
   carried commits, says **no Check here judged them**, and ends with the limit:
   how the provider displays this is its own business, and it may show more than
   this. It never asserts what this pull request's diff contains. Where the
   relationship could not be determined, it says so and names the one read-only
   command a person can run. **This is the increment's primary deliverable**: it
   is the only surface that can reach the person actually being asked to review;
2. **the Checks' blind spots travel.** Wording rule 16 already says the Check's
   blind spots travel wherever it is **explained**, and the pull-request body is
   the most explanatory surface this product has. It carried one of the three
   limits, because the Check's own `detail` happened to carry it. **Rule 16 needed
   no clause; the surface needed fixing** — an implementation gap, closed by
   implementing. The body now carries, for each Check that passed, that Check
   **definition's** own `description` — quoted whole, sourced, never composed, and
   never summarised. A Check whose definition carries no description contributes
   none rather than a sentence somebody invented for it;
3. **one clause about the clone**, because #44's body said the working tree was
   dirty and a stranger could not tell whether the dirt travelled: the clone
   carries the committed content of that revision, and nothing untracked or
   ignored could reach it;
4. **one line saying the branch carries exactly one commit**, which D-E makes
   true.

**Everything else in that body stays.** The "What this is not" section is not a
footer to be trimmed, and no line left it.

### D-H. Wording rule 17, and rule 3 amended in place

**Sixteen become seventeen**, and no rule is deleted. Rule 17, in the module's own
voice:

> **17. A published candidate says how much of what it carries was verified, and
> never predicts what a provider will show.** Every surface rendering a published
> candidate states the relationship between the revision the candidate was built
> on and the branch it was opened against, each fact in its own register: the
> branch's sha as **observed** from the provider at the moment of publishing, the
> count of commits carried with the candidate as **derived**, and the paths a
> Check judged as **recorded**. Where the base branch did not contain that
> revision, the surface names how many commits came along that **no Check
> judged**. It never states what a pull request's diff shows, how many files it
> lists, or that it "shows only the verified change" — a provider pins its own
> comparison point and renders on its own rules, and modelling those rules is
> claiming more than was observed. It never renders the difference as "out of
> date", "stale", "needs rebase", "conflicts", or as any claim about whether the
> change still applies; and it never renders the containing case as "verified",
> "up to date", or as a statement that the pull request is reviewed or approved.
> Where the relationship cannot be determined, the surface says so and names the
> one read-only command a person can run — never a number it guessed.

**Rule 3 is amended in place**, because it is the rule that would otherwise forbid
this and it needs one clause to stay true: naming what a published diff
**contains** is a statement about what a reader is being shown, never a claim that
a verification has gone stale, and no surface may turn it into one. §4.5's
"verified at X; current tree differs" sentence is still not printed by anything.

**Rule 11's phrase list gains four** a renderer would have to invent and no record
can carry: `up to date`, `out of date`, `needs rebase`, `in sync`.

**Rules 2, 6, 7 and 16 were re-read and need nothing.** Rule 6's three rows are
unchanged; rule 7 already carries increment 27's clause and its subject is
unchanged; rule 16 is met by fixing the surface (D-G item 2). Said here rather
than amended for symmetry.

### D-I. The budgets, and the two schema moves

| Budget                        | Was       | Becomes                            |
| ----------------------------- | --------- | ---------------------------------- |
| Nouns (§3)                    | 8 + Brief | **unchanged**                      |
| Event types                   | 17        | **unchanged**                      |
| Official Checks               | 4         | **unchanged**                      |
| Reason codes                  | 26        | **unchanged**                      |
| Executors                     | 5         | **unchanged**                      |
| Exit codes                    | 0/1/2/3   | **unchanged**                      |
| Boundary guards               | 18        | **unchanged** (D-A cut 7)          |
| **Wording rules**             | 16        | **17**                             |
| Provider **write** operations | 2         | **unchanged, and said every time** |
| Provider **read** operations  | 3         | **4**                              |

| Contract                | Was   | Becomes   | Why                                                     |
| ----------------------- | ----- | --------- | ------------------------------------------------------- |
| **Event envelope**      | 0.8.0 | **0.9.0** | one optional object under `publication_result.observed` |
| **Run explanation**     | 0.4.0 | **0.5.0** | one optional note on the publish rendering              |
| Check definition schema | 0.3.0 | 0.3.0     | nothing                                                 |
| Semantic convention     | 0.4.0 | 0.4.0     | nothing — this is product truth, not telemetry          |
| Procedure definition    | 0.4.0 | 0.4.0     | nothing                                                 |

**The envelope move was decided by applying ADR-0025's documented rule as a check,
not by arguing it** — the same instruction increment 27 was given, where the rule
answered **no**. Here it answers **yes**, and for the reason the schema's own
description already states: 0.7.0 moved because `publication_result` is reachable
from `envelope_run_step_completed`, whose `schema_version` **is** version-ranged.
`observed.base_branch` sits under that same object, so it is the same branch and
the same fire. The test
`decides the envelope version by the rule, for what the base branch held` does the
walk, finds `envelope_run_step_completed` **by name rather than by assertion**,
proves that branch admits the current version, and proves the three states the
record can hold plus the shapes it refuses — including `ahead_by` and `mergeable`,
which are exactly the fields a later session would reach for.

**Purely additive, both of them.** No shape freezes, every 0.4.0–0.8.0 event stays
valid and stays exactly what it was, no conversion is needed, no ledger is
rewritten, and self-hosting fact eleven's seam count stays at **one**. Both
committed ledgers stay byte-identical.

**The five-versions-together assertion is updated in the one place it lives**
(`packages/contracts/src/runtime/canonical-schemas.test.ts`), so moving a version
stays a decision somebody makes in one place.

### D-J and D-K. The real act, and the Nestfolio scope

Recorded in "The real act" below, verbatim, with what actually moved.

### D-L. Fifty paths is a ceiling; it does not move

The scope Check fails on a truncated change list, which is right. Issue #43's full
ask would truncate. **The cap is not raised, and this is a decision with a reason
rather than an omission:**

- **a bigger number just moves the wall.** There is no honest value at which
  "every path was seen" becomes true in general;
- **the params already scale and the observation does not.** `may_change:
["docs/"]` admits ninety-seven files in one reviewable line — the prefix language
  works perfectly for #43. What breaks is the fifty-path **observation**, and
  raising it would let the Check pass on a list of a hundred paths that **a person
  cannot read at review**, which is the exact thing prefixes exist to prevent;
- **the honest fix is not a number.** It would be a way to report observed scope
  over prefixes rather than over paths, and nobody can yet describe how such a
  report says "nothing outside `docs/` changed" when it never saw the list.
  **Filing a §7 row for a mechanism nobody can describe is the documentation debt
  §8 refuses**, so it is named as a trade in §9 (D-Q) and nowhere else.

**§7 gains no entry, and no trigger fires.**

### D-M. The proof set, and what it does not prove

- **Consumer scenario `u`** at the packed CLI, in a hermetic fixture, against the
  fixture provider that serves git smart HTTP and the pulls endpoint on loopback.
  Delegated Runs whose only difference is **the state of the base branch at the
  provider**, so if the readout were decoration they would be indistinguishable.
  Every fact is read from the **ledger**, and the prose is read from the Run's own
  readout, because half of what this scenario asserts is what a person actually
  reads:
  1. the base branch **contains** the base revision → the readout, the pull
     request and the run explanation's note all say the candidate carries nothing
     the base branch does not, and **none of them claims anything about what the
     provider's own page will list** — asserted as an absence, because it is the
     mistake the design session actually made;
  2. the base branch is **behind by 2 commits**, produced by the product's own
     recording discipline (a Run's record committed, an ask read and committed) →
     all three name **2**, name that no Check judged them, name what a person may
     do about it — and **the candidate is still published**, asserted at the
     provider, because observation-never-enforcement is the claim. The count is
     then checked against the **provider's own arithmetic** rather than only
     Continuity's;
  3. the base branch's sha is **not an object the repository holds** — a second
     clone pushes `main` and this consumer never fetches → both surfaces say the
     relationship could not be determined, name the one read-only command, and
     **print no number**;
  4. **D-E:** a stand-in worker that makes **three** commits of its own, under an
     author it chose → the pushed branch carries **exactly one commit** its base
     revision does not, that commit's parent is the base revision, **none of the
     worker's commits and none of its messages reach the provider** — all asserted
     at the provider — and the published tree still carries the worker's final
     content, because what is lost is the narration and never the change;
  5. the base-ref read reports **the branch the target resolved** and not a second
     branch the provider also holds. The refusal itself is **unreachable through
     the public surface** — a detached HEAD is refused by the preflight first — and
     is asserted in `github-publication.test.ts` instead, which is where the
     honest place for it is.

  Assertions rise from **605 to 625**. Scenarios **a–t** are untouched but for one
  shared literal — see deviation 2;

- **`pnpm test:runner-arc` stays at seven branches and 65 assertions, and the
  reason is recorded rather than left as a silence:** the opt-in runner refuses a
  declared `publish` step unconditionally and pre-copy (branch 6, ADR-0032 D-D),
  so the publishing shape cannot travel through the arc at all, and **the arc has
  no provider**. This increment's whole subject is a provider read. Proving it at
  the packed CLI against the fixture provider is strictly stronger and is where it
  goes;
- **Demo scenario `W`**, endings to **twenty-three**, narrating in plain words that
  a pull request is a comparison against a branch, that the check judged a private
  copy, that the two are the same thing only sometimes, and that using Continuity
  is what pulls them apart. Demo scenarios **A–V stay byte-untouched**;
- **Unit tests**: the derived sentence in all of its states, including that it
  prints no number where it cannot tell and says "did not observe" on a record
  written before the observation existed; the relation against **real git** at
  every edge (equal, base branch ahead, base branch behind, diverged, `R` absent
  locally, `B` absent locally, no such ref at the provider); the base-ref
  assertion, including that it refuses **before** any read is issued; and the
  candidate commit's parent both when the worker committed and when it did not;
- **Contract tests** in the existing additive-widening style for envelope 0.9.0
  and run explanation 0.5.0, plus the five-versions-together assertion;
- **`pnpm guards`** — eighteen, guard 1 at zero exceptions, **guard 14 re-run and
  unweakened**;
- **`pnpm test:tap`** — eleven facts; **`pnpm test:e2e`** — both suites, with the
  Studio rendering of the new note asserted in both of its states and rule 11
  re-run over three publish snapshots rather than one;
- **the real act**, recorded verbatim below, with the provider's own `compare`
  output beside Continuity's readout.

**Deviation 2, recorded rather than glossed.** Consumer scenarios `a`–`t` are
byte-untouched **except for one literal in shared machinery**: the assertion
`the explanation is at schema_version 0.4.0` became `0.5.0`. It lives in
`runScenario`, not in a scenario, and what it pins is the contract's current
version rather than any scenario's behaviour — the same amendment-in-place
ADR-0034 D-R made for the same reason. Four scenarios read it.

**Deviation 3.** Checkpoint 2's red was genuine and is pasted below. It was
observed under a different constraint than usual: the session's tool sandbox lost
its command channel shortly afterwards and could run nothing for roughly an hour,
so several checkpoints were written before any of them could be run. Two real
defects were found in that window by **reading** rather than by running — a `git
commit` with nothing to commit in both new scenarios, and an assertion that
expected prose from `inspect run`, which emits JSON — and both were fixed before
the first run. That is recorded because "found by reading" is a weaker claim than
"found by a test", and the difference belongs on the record.

The red that was observed, before `baseBranchRelationLines` existed:

```text
 ❯ packages/core/src/publication-text.test.ts (6 tests | 6 failed) 4ms
     × says nothing travelled when the base branch already contained the base revision
     × names the number of commits that came along, and that no Check judged them
     × says one commit, singular, when exactly one came along
     × prints no number when this repository does not hold what the provider reported
     × says the provider reported no such branch when it reported none
     × says it did not observe it, rather than nothing, on a record written before it existed

 FAIL  packages/core/src/publication-text.test.ts
TypeError: baseBranchRelationLines is not a function

 Test Files  1 failed (1)
      Tests  6 failed (6)
```

**What this increment does not prove, and every report says so:**

- **it does not verify the carried commits.** It counts them. They are still
  unverified, they are still published, and a reviewer still has to read them;
- **it does not close the gap.** The cure is the operator's own push, which the
  product will not perform;
- **it proves nothing about a provider other than GitHub**, a second consumer, a
  second machine, or a second day;
- **invariant 7 is still not demonstrated**, invariant 8's change half is still
  fixture-only, and **build-order step 8 is still queued and still blocked by
  name**.

### D-N. Self-hosting: eleven facts, no twelfth

This repository's own increment-28 Case, opened with `case open --from` and
accepted at a terminal, verified by its own Run. **Eleven facts, and no twelfth**,
and the reason leads rather than trails: this repository's recipe is
`project.increment-is-complete@1.0.0`, `[command → check]`, with **no delegation
step and no publish step**, and this repository **has never been published and has
no upstream** — a fact one of the eleven already asserts. Nothing this increment
builds can bite on this repository's own ledger, and an assertion that cannot bite
is decoration. **No Procedure was invented to stage a success.**

### D-O. The sentences that stop being true

Each is **replaced with what is true instead**, and **none is deleted**:

1. **Core spec §4.6.** _"Both external writes were performed for real, once, on
   2026-07-28"_ and _"one candidate branch and one pull request … on one day"_.
   **Two real publishes have now happened, on two days** (#41 on 2026-07-28 UTC,
   #44 on 2026-07-29). The count and the day are corrected and the bound is kept:
   still one repository, one machine, one credential;
2. **Core spec §4.6**, the same section, gains what this increment makes true:
   what Continuity **publishes** is a branch whose only commit carries the verified
   tree on the verified base; what a provider **shows** is a diff against a base
   branch, and the two coincide only when the base branch already contains that
   revision — which Continuity now reads, records, and says;
3. **Core spec §6 step 3.** _"What is published is what was verified, by
   construction"_ gains its clause: **true of the branch, and not of the diff a
   provider renders against a base branch it chose.** D-E makes the first half
   stronger and D-D makes the second half visible;
4. **Core spec §6's closing.** Increment 27 added the paragraph naming this gap and
   saying it was not fixed there. It now says what was done about it, what was
   not, and what the product learned it must never claim;
5. **Core spec §4.5 / wording rule 3.** The clause from D-H, with the four new
   forbidden phrases named;
6. **`docs/decisions/0032-the-last-mile-out-of-the-laboratory.md`, "After the
   report" item 2.** _"Every future candidate is one commit against a base the
   remote already holds, rather than eleven."_ **That did not hold and structurally
   cannot** (D-B). **ADR-0032 is not rewritten** — a dated note is appended under
   that item, deleting nothing, saying the claim did not hold, why it cannot, and
   where the truth is now recorded. The same note corrects that section's blanket
   date for item 1: **pull request #41 was merged 2026-07-29T09:14:57Z**, not on
   the 28th;
7. **Core spec §9.** D-Q's three paragraphs.

**`docs/product/concept-model.md` and `docs/product/vision.md` were read and need
nothing.** The review guide's _"a published candidate is three facts"_ bullet was
still exactly right and gained only the new observation's name and the note beside
it; editing correct prose to mention new work is the opportunistic edit the
contract refuses.

### D-P. What stays queued, and why

- **build-order step 8** (resuming a delegated Run) is **blocked**, not merely
  queued — ADR-0035 D-B's three refused sources. **Its wording is not touched.** A
  delegated Run is redone, not continued;
- **invariant 7 / §7 entry 19** (the feedback Signal) has never been demonstrated,
  its trigger has **not** fired, and it is **not owner-fireable**;
- **invariant 8's change half on a real consumer** is still fixture-only, kept
  whole on purpose for the third time, and **`inc29-design.md` opens with it**;
- **the timer and unattended operation** (§7 entry 2's machinery half) is
  untouched. **No timer has ever run on any machine;**
- **every Studio control** beyond the one ADR-0033 landed keeps its own trigger.

### D-Q. What §9 gains

Three trades, each in its own paragraph in §9: **a pull request is not the change
that was verified, and Continuity can only say what it published**; **the gap grows
with use**; and **fifty paths is a ceiling on what a scope condition can bound**.

## The real act

**Performed once, on 2026-07-29, after `pnpm verify` was green by exit code
(`VERIFY EXIT CODE = 0`).** One ask, one Case, one Run, one candidate branch, one
pull request. No issue was created.

**1. The ask, and the two facts reading the repository produced.** `sig-60ff6f0ab714`
/ issue **#43** — _"Rename `NESTFOLIO_INTEG_PREFIX` env var to `PREFIX`"_ — the
last ask in Nestfolio's Inbox with no Case. Both facts the design predicted were
confirmed by reading the repository rather than the prose, and both are results:

- **the issue's own enumeration is incomplete.** It names four code refs. The
  repository has **six** non-documentation files, and the two it does not name —
  `.github/workflows/nestfolio-e2e.yml` and `.github/workflows/pr-deploy.yml` —
  **set** the variable rather than reading it. That is the sharpest form of the
  finding: a `must_change` written from the issue's prose would have renamed the
  four readers and left CI exporting a name nothing reads, so every test would
  have silently fallen back to the `'dev'` default, and only in CI. **The
  product's own doctrine bit for the first time:** Continuity does not author a
  definition of done from an issue's prose, and here prose alone would have
  produced a wrong one;
- **the full ask does not fit the mechanism.** The issue asks for the docs to be
  swept in the same pull request, and **97** markdown files mention the variable.
  ~103 paths exceeds the fifty-path observation cap, and the scope Check fails on
  a truncated list by design (D-L). So the Case is **bounded**, its own intended
  outcome says which part of the ask it answers and why, and every report says so.

**2. What was staged in Nestfolio** (D-K's scope, and one deviation):

- **one declared TAP assertion** added to `tests/continuity-level-1.test.mjs`, the
  suite the Profile already binds: _"the integration prefix is read as PREFIX in
  every code and configuration file"_. **It was red when it was written** —
  `not ok 16`, `# pass 14 # fail 2`. It reads the six paths **by path**, and
  assembles the old variable name from fragments, so it never scans its own
  source;
- **one Brief**, `project.rename-integ-prefix@1.0.0`, 2273 bytes, pinned at
  `sha256:9eeb90c8…`, accepted as `dec-4b167f79a495`. It names the six paths, says
  which two **set** rather than read and why that matters, and forbids `tests/`,
  the documentation, and `.continuity/` by name;
- **one Procedure version** — **deviation 4, and the design outcome it departs
  from is D-K's "no new Procedure".** D-K said to reuse
  `project.delegate-verify-scope-publish@1.0.0`, on the ground that a reviewed
  Procedure serving a second Case is the point of pinning one. That is not
  possible, and the reason is the product's own §6-step-1 design rather than an
  oversight: a delegation step's `brief_ref` is **required and pinned by digest**
  (ADR-0025), and 1.0.0 pins the Brief for issue #42's change. Reusing it verbatim
  would have handed the worker instructions for the wrong work. So **1.1.0** was
  accepted — byte-identical in shape, differing in exactly the one line that names
  the Brief — as `dec-8e0385e19835`, pinned at `sha256:7ea373dc…`. What is reused
  is the **shape** a human already reviewed, and what they re-read is the one line
  that moved;
- **one Case proposal**, `.continuity/cases/issue-43.case.json`, two conditions;
- **two local commits** in Nestfolio's own tree, `6076741f` and the run record.
  Nestfolio went from 4198 to **4200** commits.

**No declared fact and no command binding moved**, and the rescan afterwards says
so in its own words: _"no change — a fresh deterministic scan proposes exactly the
accepted content."_ Invariant 8's change half stays whole for the third time.

**3. The human floor, three acceptances at a terminal.** The Brief, the Procedure
version, and the Case — `case-94fac967a8a8`, opened from `sig-60ff6f0ab714`,
accepted with `--may-publish` as `dec-8791c1258c5b`, whose readout named the effect
in words before the Run.

**4. The Run.** `run-ee6f8fad18fd`, attempt 1, **exit code 0**, Case completed. The
worker was `claude -p --permission-mode acceptEdits --model sonnet` on Fabio's Max
subscription, which is the route the development loop prefers; it exited 0 and
changed **6 files, +17 −17**, exactly the six declared paths.

**The two Check results, verbatim:**

```text
official.declared-test-passes@1.0.0 -> passed / check-passed
  The assertion "the integration prefix is read as PREFIX in every code and
  configuration file" reported "ok" with no directive.

official.change-matches-declared-scope@1.0.0 -> passed / check-passed
  The runner observed 6 changed paths in its own clone — ".github/workflows/
  nestfolio-e2e.yml", ".github/workflows/pr-deploy.yml", "apps/e2e-feature-tests/
  jest.global-teardown.ts", "apps/nestfolio-e2e/playwright.config.ts",
  "libs/test-support/src/context.ts", "libs/test-support/test/context.test.ts".
  Every declared path changed and nothing outside the declared scope did … it
  judges where the change landed, not what it says.
```

**And one thing this Run reported that no previous one had, which is invariant 6
and course-correction C2 both showing on a real act rather than in a fixture:**

```text
  step 2 run-level1-suite [command] failed (in the delegated workspace)
    exit 1
  step 3 evaluate-declared-tests [check] passed
```

The declared suite **exited 1** and the Run **verified**. Both are true and they
are different facts. The suite carries increment 27's assertion about the
`NODE_OPTIONS` convention, which is still red in Nestfolio's own tree because that
change lives on **pull request #44, which nobody has merged** — so the clone
inherited it. This Case declared nothing about it, the Brief told the worker it was
not theirs to fix, and the worker did not touch it. A product that fused the two
outcomes into one word would have had to call this Run either a success it was not
or a failure it was not.

**5. The three publish rows, and the note beside them** — the new readout, firing
for real, with **N = 1**:

```text
intent    dec-8791c1258c5b, grant publish:github:fabio-vitali/nestfolio,
          ref refs/heads/continuity/candidate/run-ee6f8fad18fd, base main,
          diff sha256:19d69591…, commit a5d8bb6ee7e81df116c2ade6e3f02eb3e0bba85f
act       push     attempted, github.com, reported_success true
          pull req attempted, POST api.github.com, status 201
observed  remote_ref_sha a5d8bb6ee7e81df116c2ade6e3f02eb3e0bba85f
          pull request #45, https://github.com/fabio-vitali/nestfolio/pull/45,
          state open
          main held c54f2edf136bba494ceb0414d0e767b9fb7c0b08 when the candidate
          was pushed; contains_base_revision false; commits_not_on_base_branch 1

note      The candidate is built on 6076741f3a1b, and it is the only commit on
          this branch that revision does not already have.
          github.com/fabio-vitali/nestfolio reported c54f2edf136b at main when the
          candidate was pushed, and that revision does not contain it: 1 commit
          already in this repository travels with the candidate, and no Check here
          judged any of them. Counting them is not verifying them.
          Pushing your own base branch before you start a Run is what avoids this;
          it does not change a pull request that is already open.
          How your provider displays this is its own business, and it may show
          more than this.
```

**6. The provider's own arithmetic, beside Continuity's readout — and they agree.**

```text
gh api …/compare/main...continuity/candidate/run-ee6f8fad18fd
  ahead_by 2, behind_by 0, commits 2, files 10, merge_base c54f2edf
gh pr view 45
  base main, changed_files 10, commits 2, mergeable MERGEABLE, state OPEN

the two commits the page shows:
  6076741f3a1b  stage issue #43: a failing assertion, a Brief, a recipe version…   (fabio-vitali)
  a5d8bb6ee7e8  Candidate for case-94fac967a8a8: …                                (Continuity delegated worker)

the candidate commit's parents: ["6076741f3a1b"]
```

**Continuity said 6 files changed by the worker and 1 commit carried that the base
branch does not hold. The provider's page shows 2 commits and 10 files.** Both are
right, and for the first time the product's own text on that page explains the
difference: 10 = the worker's 6 plus the 4 in the one carried commit, and 2 = the
candidate plus that one. **The gap increment 27 found is still there, and it is no
longer silent.**

**7. D-E, asserted at the provider rather than argued.** The candidate commit's
**only parent is `6076741f3a1b`** — the recorded `base_revision` — and its author
is `Continuity delegated worker`. The branch carries exactly one commit that
revision does not.

**8. The defect this act produced, and it is not decoration.** The readout above
reads _"1 commit … travels with the candidate, and no Check here judged **any of
them**"_ — a sentence about one thing, written for several. One is the ordinary
case and it was the very first real one. **The published body of #45 carries the
plural pronoun and cannot be edited: Continuity cannot comment on or amend a pull
request, which is the whole point of the port.** The fix is in the code, with the
singular asserted, and the next publication carries it. Recorded here rather than
quietly corrected, because a product about not over-claiming should say when its
own words came out wrong.

**9. What it cost.** One `claude -p --model sonnet` invocation on the Max
subscription, and no direct provider API call. No model was invoked by Continuity
itself at any point.

### What this act proves, and what it does not

**It proves** that the finding increment 27 produced is now visible where it
matters — on the page a stranger reads — measured against the provider's own
arithmetic and agreeing with it; that the published branch carries exactly one
commit by construction; and that a bounded part of a real, multi-file ask travelled
from tracker issue to pull request under a condition that was **red when the Case
opened**, with a `must_change` a human had to determine by reading the repository
because the issue's own list was wrong.

**It does not prove** that anything about the carried commit was verified — it was
counted, and it was published. It does not close the gap; the cure is Fabio's own
push. It says nothing about a second consumer, a second machine, a second day, or a
provider other than GitHub. It does not answer the whole of issue #43: the
documentation sweep is outside what a scope condition can bound today (D-L). And
**invariant 7 is still not demonstrated**: when a human merges #45, nothing in the
product will observe it.

## Consequences

**What is now true that was not.** A published candidate says how much of what it
carries was verified — on the pull request, in the three publish rows, on the
Studio page, and in the CLI run explanation — from three recorded facts and one
derived sentence, in the product's own voice. And the branch it publishes carries
exactly **one** commit its base revision does not, by construction, so a worker's
own account of its own work cannot travel to a provider under Continuity's name.

**What is still true and uncomfortable.** Counting the carried commits is not
checking them: they are unverified, they were published, and a reviewer still has
to read them. The cure is the operator's own push, which the product refuses to
perform. Continuity cannot say what a provider's page will show and does not try.
A change list longer than fifty paths is still a failure rather than a pass, which
is right and is also a ceiling. And the drift that causes all of it **grows with
use**, because the product's own recording discipline is what produces it.

**What is queued.** Build-order step 8, blocked by name. Invariant 7 and §7 entry
19, whose trigger has not fired and which is not owner-fireable. Invariant 8's
change half on a real consumer, kept whole on purpose for the third time and the
default subject of the next design session. The machinery halves of entries 2 and
6, unchanged.
