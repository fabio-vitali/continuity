# ADR-0048: A Delegated Run Is Continued, Because the Candidate and Its Identity Are Both on the Record

- Status: **Proposed** (2026-07-31, awaiting the C09 completion report)
- Date: 2026-07-31
- Scope: consolidation session `C09` — **invariant 5 becomes true for the
  principal delegated-and-publishing flow.** A continuation is still a new Run
  naming the one it continues; what changes is that a `delegation` step is now
  **restored from its durable artifact** instead of refused, and a `publish` step
  is **reconciled** instead of refused.
- Implements the continuation half of **ADR-0039 D-F/D-G**, over the artifact
  **ADR-0046** made and the arm **ADR-0047** built. Neither identity is
  re-opened.
- Extends **ADR-0034** in exactly two places — D-B's allowlist and D-F's publish
  sentence — and leaves D-C (a continuation is a new Run), D-D (what is redone),
  D-E (what it is bound to), D-G, D-H, D-M (guard 17) and D-N (wording rule 15)
  standing. ADR-0034 is **not** rewritten; this is the new ADR that records the
  change, as §4.1 requires.
- Takes **ADR-0047's dated note of 2026-07-31** — the half-failure decision — and
  implements all three of its parts together.
- **Closes review finding R3**, whose artifact half `C07` closed.

## Context

`C07` put the candidate on the record and in a file; `C08` made the publish arm
observe before it acts. Both stopped at the same door, and both said so in their
own words: ADR-0046's `restoreCandidate` is _"proven and wired to nothing"_, and
ADR-0047 D-H says the arm's `matching` branches are _"built, proven, and not yet
reached in production"_, because the only way to re-enter the arm carrying the
**origin's** identity is a continuation, and `resume-plan.ts`'s allowlist refuses
a publishing Procedure by name.

This session is that door.

**The premise held.** The design checkpoint looked for the forbidden mechanism
the program warned about — a supervisor, a lease, an execution epoch, a
cancellation state machine — and needs **none of them**. The reason is that
`C07` and `C08` between them already moved every fact a continuation needs onto
the record: the tree (as a content-addressed artifact named by the delegation
step), the diff observation, the candidate's commit and ref, and the base
revision. What is left is a plan derivation and a restore, and both are things
this product already does.

## D-A. What was reconstructed, before anything was designed

Three readings, against the code and not against the matrix.

**1. The refusal that exists today, and where it is.**
`assertEveryExecutorIsResumable` (`resume-plan.ts`) walks the **definition's**
steps and throws when one names an executor outside
`RESUMABLE_EXECUTORS = ['command', 'check', 'inference', 'agent']`. Two of the
five get their own sentence. The `delegation` sentence reads _"the standalone
clone … is destroyed when the Run ends — so nothing on the record can rebuild
it"_; the `publish` sentence reads _"nothing on the record can say whether a
continuation would spend it a second time"_. **Both sentences became false on
2026-07-31**, the first by ADR-0046 and the second by ADR-0047, and neither was
corrected because neither session was allowed to move the allowlist.

**2. What a later step actually needs from a delegation step**, which is D-B's
rule applied rather than restated:

| What a later step needs                         | Where it is                                       | On the record? |
| ----------------------------------------------- | ------------------------------------------------- | -------------- |
| the **tree** every later `command` step runs in | `delegation_result.candidate.artifact` + `commit` | **yes**        |
| the **change list** a scope Check judges        | `delegation_result.diff.changed_paths`            | **yes**        |
| the **patch reference** a Check cites as Proof  | `delegation_result.diff.patch`                    | **yes**        |
| the **candidate** the publish step is about     | `delegation_result.candidate`                     | **yes**        |

All four, and there is no fifth. That is the whole argument for admitting the
executor, and it is the same rule that refused it — the rule did not change, the
record did.

**3. Where the ref and the reservation already anticipate this.**
`preflightPublish` computes `candidateRef(originRun)`, and `originRunId` walks
`resumes_run_id` back. Today the walk never takes a hop, and both C07 and C08
recorded that it exists **for this session**. Nothing about the identity needs
inventing: the continuation's publish step is the origin's publish step, tried
again.

## D-B. The rule does not move. The table it produces does

ADR-0034 D-B's sentence is unchanged and is still the whole design:

> **A step is resumable exactly when everything a later step needs from it is on
> the record.**

Applied to the record as it is on 2026-07-31 rather than as it was on
2026-07-29, it produces a different table for two of the five rows:

| Executor     | What a later step needs from it | On the record?                                               | Verdict (0034) | Verdict (here)   |
| ------------ | ------------------------------- | ------------------------------------------------------------ | -------------- | ---------------- |
| `command`    | its stdout, and any tree        | no                                                           | re-run         | **re-run**       |
| `check`      | its result                      | recorded; carrying it negates 6                              | re-evaluated   | **re-evaluated** |
| `inference`  | its answer                      | yes                                                          | replayed       | **replayed**     |
| `delegation` | the clone the rest runs in      | **yes, since ADR-0046** — as an artifact                     | refused        | **restored**     |
| `publish`    | —                               | **yes, since ADR-0047** — the arm is idempotent per identity | refused        | **reconciled**   |

**`command` stays re-run even though the tree is now recorded**, and the reason
is not an oversight: what a later step needs from a `command` step is its
**stdout**, which is git-ignored local evidence and is not on the record. The
artifact records the tree the _delegation_ step left, not the tree any command
left afterwards, and a `command` step's report is a verification input. ADR-0034
D-D stands word for word.

**And no verification crosses.** A restored delegation carries an
**observation** — what the runner saw the worker change — and never a verdict.
Every Check is re-evaluated by the continuation against the tree it restored and
the reports its own commands produced. A restored delegation can therefore end
worse than a fresh one, and can never end better than the Checks say, which is
ADR-0034 D-D's consequence sentence holding for a second executor.

## D-C. The allowlist becomes a total function, which is a stronger refusal than a list

ADR-0034 D-B chose a list over a rule for one stated reason: _"a list of
resumable executors would admit a future executor by omission."_ That reason
survives, and this session strengthens it rather than spending it.

`RESUMABLE_EXECUTORS` is replaced by `CONTINUATION_OF`, a
`Readonly<Record<ProcedureStep['executor'], ContinuationDisposition>>`. Because
the key type is the closed union the Procedure schema declares, a **sixth
executor kind fails to compile** in this module until somebody decides what a
continuation does with it. An allowlist refuses an unknown executor at runtime;
a total function refuses it at build time, and that is the same shape ADR-0045
D-E gave the executor loop.

`ContinuationDisposition` gains two values — `restored` and `reconciled` — so it
is now `redone | replayed | restored | reconciled`. It is an internal type read
by the compiler, this module, and the proofs; it is not a public noun, it is not
persisted, and no surface renders it. Handoff observation 4 asked whether the
allowlist should become a question the compiler answers: **it does**, and the
`continuation` field on a compiled step now carries a value the compiler
computed from the same table rather than from a membership test.

## D-D. What refuses instead, and it is a fact about the record

Refusal 3 does not disappear. It stops being a fact about the **definition** and
becomes a fact about the **record**, which is where D-B always said it belonged,
and it gains three sentences because three different absences produce it:

1. **The Run never reached its delegation step.** No recorded delegation step at
   all: the worker did not run, or ran and was killed before the transition
   landed. Nothing to restore; the work is redone by a fresh attempt.
2. **The delegation step recorded no candidate.** Either the Procedure declares
   no publish step — ADR-0046 D-I stores an artifact only when one is declared,
   and this session does not widen that — or the worker changed nothing, so
   there was nothing to commit. Both are facts about the record and both refuse.
3. **The Procedure declares more than one delegation step.** The artifact carries
   the tree as the **last** delegation step left it; the tree an _intermediate_
   delegation step left is on no record. So the steps between them would run
   against a tree they never saw. This refuses rather than guessing, and it is
   the same derivation as everything else here: the intermediate tree is not on
   the record, so the step is not resumable.

Plus the ambiguity refusal `inference` already has, in the same shape: **more
than one recorded delegation step under one step id** does not say which
candidate a continuation would restore, and a record-derived plan may never
guess (ADR-0034's refusal 7, applied to a second executor).

**The publish step needs no condition of its own.** `assertPublishStepRules`
already requires a delegation step before it, so a publishing Procedure whose
delegation step recorded a candidate is exactly a publishing Procedure a
continuation can carry. One condition, and the publish step inherits it.

**Refusal 3 keeps its number and its exit code.** It is judged from the lockless
read, records nothing, exits 2, names the act to take instead, and prints the
fresh-attempt line — exactly as ADR-0034 D-J fixed for all eight.

## D-E. Refusal 2 gains exactly one exception, and it is the half-failure's

ADR-0047's dated note decided that a publish which pushed and could not open its
pull request must **fail the Run closed** rather than complete its Case. Part 3
of that decision says the settle path is a continuation. Those two sentences
collide with ADR-0034's refusal 2, which refuses a **failed** Run because
_"continuing it would skip that reason rather than answer it"_.

The collision is real and it is resolved by reading refusal 2's own argument.
The rule is not "a failed Run is never continued"; the rule is **a continuation
must not skip the reason a Run failed**. For every reason this product has, a
continuation would skip it. For exactly one — a publication that is half
applied — the continuation **is** the answer to the reason: it re-enters the arm
with the origin's identity, observes the branch it left, and opens the pull
request it could not.

So refusal 2 becomes: a failed Run is continued only when the reason it failed
for is one a continuation answers, and that set is a **closed list of one**,
keyed by reason code. Every other failure refuses with the sentence it has
today. A list of one refuses by default, which is the property that matters.

## D-F. The half-failure, in one predicate used three times

ADR-0047's note names three parts that "are one piece". They are one piece
because they are **one predicate**, and stating it once is what makes them one
change rather than three that must be kept in step:

> **A recorded publication is _unsettled_ when it pushed, or may have pushed, and
> no pull request was observed.**
>
> `(act.push.attempted || observed.remote_ref_sha !== null) && observed.pull_request == null`

The three uses:

1. **The Run fails closed.** A publish step whose result is unsettled records its
   step exactly as it does today — the observation is true and a person needs to
   see it — and then fails the Run with the reason code `publication-unsettled`.
   The Case stays open, and `caseAttention` already renders a failed Run's
   message, so the attention line names the Run, the ref, the observed sha, the
   missing half, and the act.
2. **The reservation catches it.** `unreconciledCandidatesUnder` currently
   returns Runs with a candidate and **no publish step at all**. It now also
   returns Runs whose publish step is unsettled — "recorded and unsettled" and
   "never recorded" are the same state as far as the provider is concerned, and
   the provider is the authority on which. The preflight probes each and refuses
   by name.
3. **The continuation settles it.** The publish arm is re-entered with the
   origin's identity, observes `matching`/`absent`, and opens **only** the pull
   request. That is ADR-0047 D-D's W3 row, reached in production at last.

**One extension of the decided rule, named rather than smuggled.** The note's
words are "pushed and could not open the pull request — branch on the provider".
The predicate above also covers _push attempted, branch unconfirmed_ — the case
where `remoteRefSha` could not be read back after a push. That is the same
defect: the Case would complete while an authorized effect may be dangling, and
the note's own argument ("a product whose subject is trustworthy records must not
say 'done' about a Case whose authorized effect is dangling") covers it verbatim.
Making the two one predicate is also what keeps parts 1 and 2 from disagreeing:
if the Run failed on a state the reservation did not catch, a fresh Run could
push a second branch, which is R2 re-opened. **One predicate, three uses, no
seam.**

**What is _not_ unsettled**, so that the reservation stays cheap and a Case does
not become unstartable: a publish step that recorded no `publication_result` at
all (the conditions were not satisfied, the grant was withdrawn, or there was no
candidate), and a publish step whose arm refused **before** pushing (an
unreadable provider, or a conflicting branch that was never ours). Neither put
anything of this product's at the ref, and neither is probed.

## D-G. The publication identity is inherited, and the preflight stops refusing itself

The candidate ref is `candidateRef(originRunId)` and always has been. The
continuation's origin is the interrupted Run, so the ref is the same string —
which is the point, and which is what makes the three refusals in
`preflightPublish` need one change each. **The change in every case is the same
change**: the refusal asks whether the thing it found belongs to _this
continuation chain_, and the test is the **ref**, because a ref is a pure
function of an origin and therefore names a chain exactly.

| Refusal                           | Today                                        | Here                                                                                               |
| --------------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| the grant is already spent        | any recorded publication under this Decision | …**whose ref is not this attempt's**. Settling one's own candidate is never a second spend (D-F.2) |
| an unreconciled candidate is held | every candidate of the Case                  | …**except this chain's own**, which is the reservation this attempt exists to settle               |
| the candidate ref already exists  | any existing ref refuses                     | …**unless it carries the recorded candidate's commit**, which is this chain's own branch           |

For a **fresh** Run none of the three exceptions can fire, because a fresh Run's
ref is a function of an id nothing has ever used. So the fresh-Run behaviour is
byte-identical to `C08`'s, and R2 stays closed under the new rule — a proof
asserts the fresh-Run refusal after each of the three, not just the continuation.

**A grant is spent by one candidate.** That is what ADR-0030 D-H always meant and
what ADR-0047's note said explicitly. The ref is the candidate's name, so
"spent by one candidate" and "spent under one ref" are the same sentence.

## D-H. The restore, and where it can fail

`restoreCandidate` takes a **recorded identity** and verifies the bytes against
it (ADR-0046 D-F). This session is its consumer and adds **no** second path:
nothing scans the candidates directory, nothing takes a digest from anywhere but
`delegation_result.candidate.artifact`, and the four refusals the adapter already
has are the four this session inherits.

**Where it runs.** In the `delegation` arm of the executor loop, in place of
`create()` and the worker. The restored workspace is the one every later
`command` step runs in, and it is disposed in the same `finally` that disposes a
created one — one lifetime, one owner, one line.

**Where a refusal lands, and why it cannot be earlier.** The plan is derived from
the record alone and guard 17 forbids this module from naming a filesystem, so
"is the artifact there, and are its bytes the recorded ones" is a question the
plan structurally cannot ask. It is asked at the restore, after `run.started`.
A `UsageError` may not escape a started Run (ADR-0045 D-F), so the arm catches it
and **fails the Run closed** with the adapter's own reason code —
`candidate-artifact-missing`, `-altered`, `-unverifiable`, or
`candidate-base-revision-missing`. The Run says how it ended, exit 1, and the
message names the fresh attempt. That is the matrix's carrier row.

## D-I. What a restored delegation step records

One `run.step.completed`, in exactly the shape a replayed `inference` step has
had since ADR-0034 D-H:

- `executor: 'delegation'`, `status: 'passed'`;
- `replayed_from: { run_id, step_index }` — the immediate predecessor and the
  position the step held there;
- `delegation_result`: the recorded object, **verbatim**. Carrying the
  observation is the whole point; re-deriving it would be a claim about a moment
  that has passed, and minting a new one would say a worker ran when none did;
- `action`: system-authored, and it says what happened — that the candidate was
  restored from a named Run's recorded artifact, and **no worker was invoked**;
- `started_at` and `duration_ms`: this Run's own.

**No new event, no new record, no new field, no new noun.** `replayed_from` is on
`run.step.completed` for every executor already; only its _description_ claimed
otherwise, and D-K corrects that.

Carrying `delegation_result` verbatim carries `candidate.origin_run_id` with it,
which is why the continuation's own record answers `unreconciledCandidatesUnder`
and `originRunId` correctly without a special case. A reader of the ledger sees
what ADR-0034 D-H promised: **what ran twice is every step without
`replayed_from` in a Run that has a predecessor**, and a restored delegation is
visibly not one of them.

## D-J. Retention gains no second clause, and this session is the one that had to check

ADR-0046 D-H reserved a spot for a second clause and ADR-0047 D-I declined to
write one. The `C09` handoff says this session is _"the one most likely to create
one — a continuation that may run long after its predecessor."_ It does not, and
here is the check rather than the assurance.

The predicate is _"an artifact is needed while the Case that owns its origin Run
is open"_. For it to need a second clause there must be a state in which a
**completed** Case still needs an artifact. Four states were enumerated:

- a continuation is refused unless its Case is **open** (ADR-0034's refusal 6,
  judged inside the write session). A completed Case has no continuation to
  serve, so it needs no artifact;
- the half-failure state — the one this session creates — leaves the Run
  **failed** and therefore the Case **open**. The artifact is retained by the
  existing clause, and this session's change makes the predicate _more_ true
  rather than less: before it, a half-failed publication completed its Case and
  released an artifact its own settlement would have wanted;
- a continuation that restores and then fails leaves the Case open;
- a continuation that settles completes the Case, and nothing needs the bytes.

The grace period does the rest: an artifact is unlinked only when nothing needs
it **and** it is older than the cutoff, so a Case that completes does not make a
record point at nothing. `candidateRetention` is untouched, and ADR-0046 D-H's
reserved spot stays empty with a second argument behind it.

## D-K. The contract effects, and there is no version move

- **`common.schema.json` gains one `reason_code`:** `publication-unsettled`. That
  enum is not version-ranged and extending it is not an envelope move — ADR-0046
  D-J settled that and increment 27 set the precedent. Handoff observation 10
  records that `C08` added none; this session adds exactly one, and D-F is why.
- **`event-run-step-completed.schema.json`'s `replayed_from` description is
  corrected.** It says today: _"Only an `inference` step can carry it … a
  delegated clone cannot be rebuilt from any record."_ Both halves are false as
  of ADR-0046. The **shape does not move** — the constraint was prose and was
  never enforced structurally — so no version moves, and the correction is the
  same kind of repair `C08`'s checkpoint 7 made to the same file.
- **No other schema changes.** No new event, no new field, no new record, no new
  public noun, no new CLI verb, no new flag, no new executor kind, no new
  application command, no new query, no new guard. Guards stay **nineteen**.

`pnpm contracts:check` must therefore report **no version moves**, and if it
reports one this session has done something it did not design.

## D-L. The surfaces, and what still refuses on them

- **CLI.** `run start --resume <run-id>` is unchanged, and there is still no
  `run resume` verb. Two sentences move: the `--diff-out` refusal, which says
  today that _"a delegated Procedure cannot be resumed at all"_, becomes the true
  reason — a continuation **replays** the delegation observation and does not
  re-observe a diff, so there is no fresh patch to hand over, and the origin
  Run's patch is Proof on its record. The help text says what a continuation now
  carries.
- **Studio.** **No resume control, and the rule that keeps it off the page is
  unchanged**: ADR-0033's own cut — the browser may not start a Run, because a
  Run is work and not a Decision. `C09` is not permission, exactly as ADR-0034
  D-L warned a future session not to read it. What moves is the printed line:
  `resumeReadiness` stops refusing every delegating Procedure and asks the one
  question the record answers — does this Run's record hold a delegation step
  carrying a candidate? The page must never offer a resumption the command would
  refuse (rule 15), so the same predicate decides both, exported from the one
  deciding module.
- **Wording rule 15 is unchanged and needs nothing.** It already says a resumed
  attempt renders every replayed step as replayed, naming the Run and the
  position it came from. A restored delegation step is a replayed step and
  renders as one. **No wording rule is added; the count stays fifteen.**

## D-M. The §6 matrix, and the row this session adds

**Seven rows. Counted in this session, from the document.** The handoff does not
state a number for `C09`; it says to count them and say the number, because
`C07` found its own count misstated and `C08` found a line citation stale. Seven
it is, and ADR-0047's dated note directs one more — the half-failure — so this
session's set is **eight**. No row is removed.

| #   | Row (§6, then the added one)                                              | Where it is proven        |
| --- | ------------------------------------------------------------------------- | ------------------------- |
| 1   | interrupt after delegation, delete the clone, continue in a fresh process | filled in at checkpoint 6 |
| 2   | a command result changes so a passing Check now fails                     | "                         |
| 3   | the artifact is missing or corrupt                                        | "                         |
| 4   | the Procedure, Brief or Check digest changes                              | "                         |
| 5   | the Case's latest Decision changes                                        | "                         |
| 6   | a publishing Run is continued: the ref is inherited                       | "                         |
| 7   | old verification is never carried                                         | "                         |
| 8   | **added** — a publication that pushed and could not open its pull request | "                         |

## Explicit non-goals

Unchanged from the program's `C09` cuts, restated because a session that drifts
does it here: no Studio resume control, no automatic retry scheduler, no process
supervisor, no orphan-process reaper, no cancellation state machine, no execution
epoch, no lease, no fence, no multi-Run concurrency, no narrowing of
`ApplicationPorts` (`C10`), no typed explanations (`C11`), no new executor kind,
no SQLite, daemon, queue, heartbeat, scheduler, MCP, plugin or provider
generalization, and **no scenario porting** — the backlog is guard 19's list and
it does not move. **No real provider act**: every proof runs against the fixture
provider or a hermetic double.

## Consequences

Filled in at the closing checkpoint, from observed results.
