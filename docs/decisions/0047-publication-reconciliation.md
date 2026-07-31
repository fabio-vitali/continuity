# ADR-0047: Publication Reconciles, Because the Record Already Names the Candidate

- Status: **Proposed** (2026-07-31, awaiting the C08 completion report)
- Date: 2026-07-31
- Scope: consolidation session `C08` — **every publication crash boundary has one
  durable local state and one deterministic recovery action, and one human grant
  cannot yield two provider branches.** The reservation is **derived, not
  persisted**: no new event, no new record, no outbox, no dispatch state.
- Implements **ADR-0039 D-D** (deferral entry 6's machinery half, admitted in the
  bounded publication-specific form and in `C08` alone) over the identity fixed by
  **ADR-0039 D-G** and recorded by **ADR-0046 D-C**. Neither identity is re-opened;
  this ADR adds the four parts D-G reserved for it and invents no fifth.
- Depends on ADR-0046 D-C (the candidate identity is on the record before the
  publish step runs) and D-H (retention, and the predicate whose second clause
  this session was told to write); ADR-0044 D-C (why the spent grant was _not_ put
  in `RunAuthority`, and why that left this window open); ADR-0030 D-E (the whole
  publication preflight runs outside the writer lock) and D-H (one grant, one
  published candidate, derived rather than stored); ADR-0029 D-F (three facts —
  intent, act, observed), D-I (a failed publish never un-completes verified work)
  and D-L (two provider writes, and the guard that keeps it two); ADR-0036 D-D
  (the fourth provider read, and the precedent for adding one).
- **Answers review finding R2.**

## Context

**What the crash window loses is not the intent. It is the observation, and the
grant's consumption.** ADR-0039 D-D accepted that framing as fact, and this
session's reconstruction confirms it against the code rather than restating it.

The publish arm (`runs.ts:1010-1146`) is one straight line with two provider
writes in it and exactly **one** ledger append at the end:

```text
intent (in memory)
  → pushCandidate            [PROVIDER WRITE 1]
  → remoteRefSha             (read: the observation)
  → baseBranchSha            (read)
  → baseBranchRelation       (local git read)
  → openPullRequest          [PROVIDER WRITE 2]
  → record(...)              [the single run.step.completed]
```

A process that dies after `pushCandidate` and before `record` leaves a branch on
somebody else's server and a ledger that says nothing about it. Then
`publishedCandidateUnder` — which reads recorded publish steps and only those —
answers `null`, so the grant reads **standing**. A fresh Run under the same grant
gets a fresh Run id, `candidateRef` is a pure function of that id, the
`ls-remote` preflight asks about the **new** ref, finds nothing, and proceeds.
**One human act, two branches.** That is R2, and it is reachable without killing
anything: the publication port's methods are not wrapped, so a throwing
`openPullRequest` propagates out of the executor loop, which has a `finally` and
no `catch`, and leaves the Run abandoned for the next write session to sweep. The
durable state after a thrown port call and after `kill -9` is byte-identical, and
that is the deterministic seam this session's proofs use.

## D-A. What was reconstructed, before anything was designed

Five crash points, each named by where it sits in the line above, and each
paired with the state it actually leaves. This table was built by reading the
code, not by reading the matrix.

| #   | Crash point                                         | Ledger afterwards                                       | Provider afterwards                                 |
| --- | --------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------- |
| W1  | before the reservation point                        | `run.started`, the delegation step with its `candidate` | nothing                                             |
| W2  | after the reservation, before the push              | the same                                                | nothing                                             |
| W3  | after the push, before the append                   | the same                                                | branch at `candidate.ref`, sha = `candidate.commit` |
| W4  | after the pull request, before the append           | the same                                                | branch **and** pull request                         |
| W5  | after a local transition in the reconciliation path | see D-G                                                 | unchanged by the crash                              |

**Every row's durable local state is the same object**, and that is the finding
this session turns on: `delegation_result.candidate`, which `C07` put on the
record on 2026-07-31, one step _before_ the publish step runs. It carries
`origin_run_id`, `commit`, `ref` and `artifact.digest`. At the instant of the
first provider write, the ledger already names the exact ref that write targets
and the exact commit it will put there.

**W1 and W2 are the same window today**, because there is no reservation point
to sit between them. Under this session's design they stay the same window, and
D-B is why that is the right answer rather than a gap.

## D-B. The decision: the reservation is **derived**, and the no-outbox argument is stronger than when it was written

The program's item 3 offered two forms. This session adopts **(b), a derived
reservation**, and records the argument the program required.

**The no-outbox argument, verbatim as it stood when this session opened**
(`event-run-step-completed.schema.json`, the `publication_result` description —
the handoff cites it at `:271`, and it had already moved to `:317`, because
`C07`'s own `candidate` block displaced it. **Cite schema prose by name and
quote, never by line.**):

> Why three facts and not three events. An outbox exists to make the intent
> durable before the act. Here it already is, before the Run started and without
> one line of machinery: the reviewed Procedure declares the step, the Decision
> records the grant, `run.started` records the Run id — and the ref name is a
> pure function of the Run id. So a crash between the push and the record leaves
> the ledger already saying what this Run was authorized to do and under what
> name. **The marker a recovery would search for is the branch name, and the
> ledger already contains it.** There is no outbox, no dispatch state and no
> reconciliation, and the crash window is named rather than hidden.

**It still holds, and `C07` moved one of its premises in its favour.** The
sentence in bold says the ledger contains the _name_. Since 2026-07-31 the ledger
also contains the **commit** and the **artifact digest**, recorded before the
publish step runs. A name alone can answer two questions — is there a branch
here, or not. A name plus a commit answers **three**:

| The provider says        | The record says    | The answer                                                                 |
| ------------------------ | ------------------ | -------------------------------------------------------------------------- |
| no such ref              | `candidate.commit` | **absent** — nothing happened; act                                         |
| sha = `candidate.commit` | the same           | **matching** — this is my branch; do not push it again                     |
| sha ≠ `candidate.commit` | the same           | **conflicting** — my reserved name, bytes I did not put there; fail closed |

**And the argument's own last clause is now false, so this session corrected it.**
It ended "there is no outbox, no dispatch state and no reconciliation". The first
two are still true and this session added neither; the third stopped being true
the moment the arm started observing before it acted. Leaving a schema saying
"there is no reconciliation" in a product whose subject is trustworthy records is
exactly the defect D1 named, so the description now carries the argument, the
premise `C07` strengthened, and what changed — and this ADR's quotation above is
labelled as the text this session engaged with rather than the text that is there
now.

The third row is the conflict case the §6 matrix requires, and **before `C07` it
could not have been decided at all** — a recovery that knows only a branch name
cannot tell its own push from somebody else's. So the correct reading is not that
`C07` weakened the no-outbox argument. It is that `C07` supplied the one thing
that argument was missing, and a _derived_ reconciliation is now strictly more
capable than the one the schema's author declined to build.

**What a persisted claim would have added, enumerated rather than dismissed.** A
claim appended before the first provider write would record: the decision, the
grant, the target container, the base branch, the ref, the commit, the step. Of
those, six are already on the record or derived deterministically from the
consumer's own remote and HEAD, and the seventh — the step id — is in the
Procedure the ledger already pins by digest. The single bit a claim would add is
_"a push was about to be attempted"_, and that bit answers a question — did the
push happen? — that the **provider can be asked**, cheaply, by a read the
preflight already performs.

**So the argument against (a) is not that it is forbidden. It is that it would be
a locally stored guess about remote state, standing next to the authority on
that state.** A stored claim can be wrong in both directions: written and the
push never attempted, or lost and the push completed. An observation cannot: the
provider answers about itself. Choosing (a) would mean writing an event whose
only content is a prediction, and then still having to ask the provider whether
the prediction came true.

**One property falls out of (b) that (a) has to work for.** The matrix's last
row asks that a failed final append not lose the observation. Under a derived
reservation this is true **by construction**, because nothing is ever held: the
next reconciliation re-observes from the provider. There is no state to lose.

Entry 6's "what stayed cut" list stays cut, and this session releases none of
it. What is admitted is what D-D admitted: a publication-specific reconciliation
lifecycle. It has no queue, no dispatcher, no lease, no fence, no retry state, no
effect lifecycle enum, and no vocabulary — because it has no state at all.

## D-C. The publication identity: `C07`'s five parts, plus the four D-G reserved

ADR-0039 D-G fixed five parts and said what `C08` adds: _"target repository, base
branch, the step, and the grant"_. Those four, and no fifth:

| Part                                                | Where it comes from                                              |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| `origin_run_id`, `commit`, `ref`, `artifact.digest` | `delegation_result.candidate` (ADR-0046 D-C)                     |
| `base_revision`                                     | `delegation_result.workspace.base_revision`                      |
| target repository                                   | `resolveTarget()`, from the consumer's own remote                |
| base branch                                         | the same target, from the consumer's own HEAD                    |
| the step                                            | the publish step of the origin Run's Procedure, pinned by digest |
| the grant                                           | the `publish:` entry of the Case's latest Decision               |

Every one of the four additions is **resolved, never stored**: the target and the
base branch are read from the consumer repository, the step from the pinned
Procedure, the grant from the Decision. That is what makes this an identity the
reconciler can rebuild in a fresh process from the record alone, which is the
whole requirement.

## D-D. The publish arm becomes observe-then-act, and that is the entire mechanism

One function, and both the first publication and every reconciliation go through
it. It is not a second path beside the publish arm; it **is** the publish arm.

```text
observe the branch:  remoteRefSha(target, ref)
  conflicting → record the observation, act on nothing, fail the step closed
  absent      → pushCandidate                      [WRITE 1, conditional]
  matching    → do not push; it is already there
observe the pull request:  pullRequestForHead(target, ref)   ← the fifth read
  conflicting → record the observation, act on nothing, fail the step closed
  absent      → openPullRequest                    [WRITE 2, conditional]
  matching    → do not open; it is already there
record one run.step.completed
```

This satisfies work-package item 5's four cases exactly — neither exists → push
then open; matching branch and no pull request → open only; both exist → record
observations only; anything conflicting → fail closed and explain — and it makes
the arm **idempotent per identity**: running it a second time against the same
identity performs **zero** provider writes.

**The write surface does not move.** Two operations still change anything at a
provider, both are still conditional on an observation, and neither gains a
sibling. `FORBIDDEN_EFFECTS` in `check-boundaries.mjs` is untouched and stays at
ten needles.

**One local transition, and it stays one.** The arm appends once, at the end,
exactly as today. This session adds no intermediate append, and the reason is
D-B: an intermediate append would be state to lose, and a derived reservation
has nothing to gain from it. So W5 — _"after every local transition in the
reconciliation path, one at a time"_ — has exactly **one** point, and it is W4's.
That is the honest count, stated rather than padded, and D-G's table gives it.

## D-E. The fifth provider read, and why a write would have been worse

Reconciling a pull request requires reading pull requests, and the port cannot:
its four reads are `resolveTarget`, `remoteRefSha`, `baseBranchSha` and
`baseBranchRelation`. So one read is added — pull requests whose head is the
candidate ref — and it is the **fifth**, on the precedent ADR-0036 D-D set when
it added the fourth and said in the same breath that the write surface still had
exactly two operations.

**The alternative was to attempt the write and read the refusal.** GitHub answers
422 for a pull request that already exists, so the arm could have called
`openPullRequest` unconditionally and parsed the failure. That is worse on three
counts, and each is a rule this program already holds: it performs a provider
write on a path whose matrix row says _"records observations only"_ and whose
verdict is the provider's **request count**; it makes product truth depend on
parsing a provider's prose, which is what `C11` exists to stop; and it cannot
distinguish "already open, and it is mine" from "already open, with a different
base", which is a conflict row.

The guard is not widened and does not need to be: a `GET` on the pulls
collection trips none of its ten needles, and the needles are exactly the
operations that change something.

## D-F. The reservation, in the preflight, derived from the record and one read each

`publishedCandidateUnder` answers _"which Run spent this grant"_ from recorded
publish steps. It is correct and it stays; what it cannot see is a Run that
pushed and never got to record. So the preflight gains a second question, and it
is pure until its last step:

1. **From the record** (no I/O): every Run of this Case whose delegation step
   recorded a `candidate` and which recorded **no publish step at all**. On every
   normal path this set is **empty** — a Run that reached the publish arm
   recorded it, whatever the arm decided. It is non-empty exactly after a crash
   in W1–W4.
2. **From the provider**, one `remoteRefSha` per member, short-circuiting on the
   first hit: absent → that Run pushed nothing, carry on; matching → the grant is
   spent by that Run; conflicting → fail closed.

**Bounded, and the bound is stated.** The scan performs at most
`MAX_RESERVATION_PROBES` provider reads and refuses closed by name when the set
is larger, because a Case carrying more than that many unreconciled candidates is
a state a human must look at and not one a preflight should grind through. The
set grows only by a human starting another Run after a crash, so on any path this
product has ever taken it is zero or one.

**Where it sits, and why there.** After the pure refusals and after
`resolveTarget`, `assertPublishCredential` and the container and HEAD checks —
because it is a provider read and those are cheaper — and **before** the existing
"your own ref already exists" read, because a reservation held by a named prior
Run is a more specific and more useful answer than a collision on a ref that is a
pure function of an id this Run has never used. Refusal precedence by layer
(ADR-0039 D-H) is preserved: nothing pure moves after anything that does I/O.

**This closes the double-spend in production, today.** It is reached by every
`run start` on a Case whose Procedure publishes, and it does not wait for `C09`.

## D-G. The crash table: one durable state, one recovery action, per point

| #   | Durable local state           | Provider state                   | Recovery action                                                                           |
| --- | ----------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------- |
| W1  | `delegation_result.candidate` | nothing                          | reconciliation observes **absent**, pushes, opens                                         |
| W2  | the same                      | nothing                          | the same                                                                                  |
| W3  | the same                      | branch, sha = `candidate.commit` | observes **matching** branch and **absent** pull request; opens **only** the pull request |
| W4  | the same                      | branch and pull request          | observes **matching** and **matching**; records observations, writes nothing              |
| W5  | the step record, appended     | unchanged                        | re-observing converges: the second pass observes matching/matching and writes nothing     |

And for a _fresh Run under the same grant_, at any of W1–W4: the preflight's
reservation observes the prior candidate's ref, and refuses by name, naming the
Run, the ref and the commit. **Never a second branch.**

## D-H. Where reconciliation runs in production today, and where it does not

This is the session's honest limit, and it is stated here rather than in a
closing sentence somebody has to find.

- **The reservation is production-reachable now.** Every `run start` on a
  publishing Case performs it. Matrix row 6 — a crashed publish, then a fresh Run
  under the same grant — is answered in production, by refusal, which the row
  admits in its own words (_"refused or reconciled"_).
- **The observe-before-push half is production-reachable now**, on every
  publication, and its `absent` arm is the normal path.
- **The `matching` arms are built, proven, and not yet reached in production.**
  The only way to re-enter the publish arm carrying the _origin's_ identity is a
  continuation, and `resume-plan.ts`'s allowlist still refuses a publishing
  Procedure by name. **That allowlist does not move in this session** — the
  handoff forbids it and `C09` owns it. So `C08` builds and proves the
  reconciliation; `C09`'s work-package item 8 — _"preserve or reconcile the prior
  publication claim or reservation as `C08` decided"_ — is what wires it.

The proofs therefore drive reconciliation at the identity seam, which is exactly
where `C09` will drive it: a Run carrying `resumes_run_id`, whose `originRunId`
walk (ADR-0046 D-C, already implemented and today always a no-op) resolves to the
crashed Run and whose publish arm inherits its ref and commit. Nothing in the
proof reaches past the allowlist; it constructs the record the allowlist will one
day let the planner construct.

Saying this plainly is the point. A report that claimed W3's row was closed
end to end in production would be false, and this program exists partly because
such claims were made before.

## D-I. Retention gains no second clause, and here is the argument

ADR-0046 D-H reserved the spot: _"`C08` introduces reconciliation state, and this
predicate is the one place its second clause goes."_ This session's answer is
that **it introduces none**, and `candidateRetention` is left exactly as it is.

The predicate is _"an artifact is needed while the Case that owns its origin Run
is open"_. For it to need a second clause, `C08` would have to create a state in
which a **completed** Case still needs its artifact. It does not:

- A crash in W1–W4 leaves `case.completed` unwritten and the Case open, so the
  artifact is retained. Unchanged by this session.
- A publication that recorded its step — whatever the step decided — allows the
  Case to complete, and the act is finished or failed, never pending. There is
  nothing left to reconcile, and nothing needs the bytes.
- **Reconciliation wants the identity, not the tree.** Opening a pull request for
  a branch the provider already holds needs a ref and a commit, both of which are
  on the record. Only the _push_ needs objects, and a push happens only from a
  workspace the Run already has. Restoring a workspace from the artifact is
  `C09`'s item 5, and `restoreCandidate` — proven by `C07` and wired to nothing —
  stays wired to nothing here. The handoff named this as the signal that a
  session had wandered into `C09`'s work; it did not fire.

## D-J. What the record gains, and how the version question is answered

The arm must record _what it observed before it acted_, structurally — the
handoff's warning on item 5 is that "explains" means a typed reason and a bounded
observation, not prose a later surface has to unpick. The `act` half is already
typed: `push.attempted` and `pull_request.attempted` are booleans that already
say what was and was not done. What is missing is the **pre-act observation**, so
`publication_result.observed` gains one bounded object recording what the
provider already held, in a closed set of values per half.

The version consequence is **computed, not argued**: the rule is that the
envelope moves if and only if an addition changes a shape whose `schema_version`
is version-ranged, and `canonical-schemas.test.ts` decides it with a fixture that
requires every historical version to still decode.

**It answered yes, and the envelope moved 0.10.0 → 0.11.0.** `publication_result`
is reachable from `envelope_run_step_completed`, whose `schema_version` is
version-ranged — the same branch that fired at 0.7.0, 0.9.0 and 0.10.0. Two
changes travelled through it:

- **`observed.already_held`**, a new optional object: `branch` in
  `absent | matching | conflicting`, `pull_request` in
  `absent | matching | conflicting | unobserved`. Both closed enums, so every row
  of the matrix is decidable from the record rather than from a sentence.
- **`act.push` requires only `attempted`**, mirroring the shape `act.pull_request`
  has always had. An act whose branch is already there pushes nothing, and so has
  no host, refspec, claim or duration to report. **A relaxed `required` list is
  additive**: every publication ever written attempted its push and carries all
  five fields, so no historical instance stops validating, and a test asserts
  that at 0.7.0, 0.8.0, 0.9.0 and 0.10.0 rather than asserting it in prose.

Five literals moved with it, each amended in place under ADR-0034 D-R rather than
deleted: four version pins in `canonical-schemas.test.ts`, one in `cli.test.ts`,
and `current-architecture.md` §9's table — which the **claims check caught**
before a human did. That is D1's mechanism doing exactly what `C02` built it for.

## The §6 matrix, row by row

**Ten rows. Counted in this session, from the document** — five crash points,
then five cases that are not crashes. The handoff said ten and the count agrees.

| Row                                                     | Where it is proven                                         | Verdict                                                                                                            |
| ------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Before the reservation point                            | `publication-recovery.test.ts` W1/W2                       | Provider empty, `publishedCandidateUnder` null, and a fresh Run publishes normally — one branch, one pull request  |
| After the claim, before the push                        | the same row                                               | There is no claim to sit after, so W1 and W2 are one window (D-A). Stated rather than padded                       |
| After the push, before the local append                 | W3                                                         | Provider holds one branch and no pull request; a fresh Run under the same grant leaves the branch count at **1**   |
| After the pull request, before the local append         | W4                                                         | One branch, one pull request, and a fresh Run adds neither                                                         |
| After every local transition in the reconciliation path | W5                                                         | The path has **exactly one** local transition (D-D), and this is it: the append fails, the provider is asked again |
| Grant, across a crash                                   | W3, W4, and the idempotence row                            | The preflight refuses by name, naming the Run, the ref and the commit. Branch count stays 1                        |
| Conflicting branch                                      | "a conflicting branch fails closed"                        | Zero pushes, zero pull requests, step failed. Nothing forced, nothing replaced                                     |
| Conflicting pull request                                | "a conflicting pull request fails closed"                  | Zero writes. Nothing retargeted                                                                                    |
| Idempotence                                             | "three fresh attempts after a crash add no provider write" | Push count and pull-request count identical to their post-crash values                                             |
| Append failure                                          | W5                                                         | The next attempt re-observes from the provider and refuses at exit 2                                               |

No row was removed, and one was added that the matrix does not require: the
packed-CLI assertion that the arm observed before it acted **against a real git
server and a real HTTP endpoint** (scenario `o`), where the fifth read is made
once and the pulls collection is written once.

## Fail-first proofs, in order

All nine were red before one line of production code moved, and each for the
reason it names. Recorded at commit `5839949`, whose tree fails
`packages/core/src/publication-recovery.test.ts` and passes everything else.

1. **W1/W2** — green from the start, and correctly so: nothing reached the
   provider, so there was nothing for this session to fix. An honest green inside
   a fail-first set is worth more than a manufactured red.
2. **W3** — `expected 2 branches to have a length of 1`. **This is R2**, and it is
   reproduced without killing a process: a publication port that throws after the
   push leaves the byte-identical durable state a `kill -9` does, because the
   executor loop has a `finally` and no `catch`.
3. **W4** — the same, with a pull request beside it.
4. **W5** — `expected a refusal`: after a failed final append the grant read
   standing and the fresh Run sailed through.
5. **matching branch, no pull request** — one push, where the answer is zero.
6. **matching branch and matching pull request** — one push and one pull request,
   where the answer is zero of each.
7. **conflicting branch** — it pushed over a name it had never looked at.
8. **conflicting pull request** — the same.
9. **idempotence** — two pushes after a crash that should have produced none.

## Explicit non-goals

No generic Effect Broker, transactional outbox framework, dispatcher, retry
queue, lease, fence, capability-grant vocabulary, revocation subsystem, effect
lifecycle enum, provider plugin layer, or third provider write operation. No
continuation work: `resume-plan.ts`'s allowlist does not move, and a publishing
Procedure still refuses continuation by name when this session closes. No
narrowing of `ApplicationPorts` (`C10`). No typed explanations (`C11`). No new
executor kind. No scenario porting. **No real provider act** — every proof runs
against the fixture provider or a hermetic double.

## Consequences

**What is true now.** Every publication crash boundary has one durable local
state — `delegation_result.candidate`, which `C07` had already put there — and
one deterministic recovery action. One human grant cannot yield two provider
branches, across a crash and a fresh Run, and the provider's own branch count is
what says so. A known matching outcome is observed rather than repeated: the arm
performs **zero** provider writes against a provider that already holds what the
identity asked for. A conflict fails closed with a closed-enum observation on the
record and no overwrite, force-push, retarget, merge, comment, close or delete.
The product claims **reconciliation and idempotent identity**, never exactly-once
delivery — it cannot control a provider's atomicity and does not pretend to.

**What is false, and stated rather than left to be discovered.**

- **The `matching` arms are proven and not reached in production.** D-H is the
  whole argument. `resume-plan.ts`'s allowlist did not move, so the only way to
  re-enter the arm with the origin's identity is `C09`'s continuation. `C08`
  builds and proves; `C09`'s item 8 wires.
- **Invariant 5 is still exercised only in part**, and R3 stays half-answered.
- **`restoreCandidate` is still wired to nothing.** This session did not need it,
  which D-I argues was the signal that it stayed inside its own scope.
- R5 untouched, R6 half-answered until `C11`, V1 still only started — **41
  bespoke scenario drivers remain**. P1, P2 and P3 stay proposed until `C14`.

**Complexity delta.** One provider read added (four → five); the write surface
unmoved at two, and `FORBIDDEN_EFFECTS` unchanged at ten needles. One new
application module, `publication-act.ts`, which the publish arm was inlined into
before — `runs.ts` is **82 lines shorter** (45 inserted, 127 deleted). One pure function added to
`publication.ts`. One contract version moved. **No new event, no new record, no
new reason code, no new public noun, no new CLI verb, no new executor kind, no
new guard** — guards stay nineteen. Consumer assertions 693 → **696**. Demo
narration byte-identical across twenty-five endings, under a normalizer validated
by two baseline runs before it judged anything.

**One thing this session found and did not fix**, recorded for whoever wants it:
a publish that pushes and then cannot open the pull request records its step,
completes the Case, and is therefore never reconcilable — the branch stays on the
provider with no pull request, forever. It is not a crash and no matrix row names
it; fixing it would mean leaving a Case open on a _recorded_ half-failure, which
is a product decision about ADR-0029 D-I and not this session's to take.

---

## Dated note, 2026-07-31 — the half-failure decision, taken

The Consequences above recorded one found defect and deferred it as "a product
decision about ADR-0029 D-I and not this session's to take". The owner's answer,
the same day, was that inside this program the decision belongs to the session
that found it. So it is taken here, on the record — appended rather than
rewritten, as the program requires.

**The decision.** A publication that observed its push and could not open the
pull request — branch on the provider, `observed.pull_request` null — **must not
complete its Case.**

ADR-0029 D-I stays correct for the effect that was **not** applied: nothing
reached the provider, the verified work completes, the effect simply failed, and
publishing again is a new human act. It is wrong for the effect that was **half**
applied, and the reason is that completion is what makes the half-state
permanent: a completed Case refuses every future Run at the engine, so the act
the human authorized — one candidate branch _and_ one pull request — becomes
unfinishable by the product, forever, while the record reads "done". A product
whose subject is trustworthy records must not say "done" about a Case whose
authorized effect is dangling.

**The behavior decided**, in three parts that are one piece:

1. A publish step that pushed and could not open the pull request **fails the
   Run closed with a typed reason** — `publication-unsettled`, or whatever name
   `C11`'s vocabulary later gives it — instead of allowing completion. The Case
   stays open, and its attention line says exactly what dangles: the Run, the
   ref, the observed sha, and the missing half.
2. The spent-grant derivation says what ADR-0030 D-H always meant: a grant is
   spent by one **candidate**. Settling the first candidate's pull request is
   never a second spend; a second candidate stays refused, because the
   reservation learns to catch a recorded-unsettled publication exactly as it
   catches an unrecorded one — so no fresh Run can push a second branch, and R2
   stays closed under the new rule.
3. The settle path is the continuation: re-enter `actOnPublication` with the
   **origin** identity, observe `matching`/`absent`, open only the pull request.
   That is the arm this session built and proved, doing the one thing it was
   built for.

**Why it lands whole in `C09` and not here.** Part 1 without part 3 ships a Case
no Run can finish — every fresh Run is refused by part 2, and no continuation
exists yet — which would trade a false "done" for a permanent "stuck", and stuck
is not better. The three parts are one behavior and land together, red-first, in
the session whose subject is continuation; `C09`'s handoff carries this note as a
directed work item, not an observation. Until then the state stays reachable only
through a real provider half-failure, and this program performs no real provider
act — so no shipped path carries the defect while the fix waits one session.
