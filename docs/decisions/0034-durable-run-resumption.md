# ADR-0034: Durable Run Resumption — What a Continuation May Not Carry

- Status: **Accepted** (2026-07-29; Fabio approved the increment-26 completion
  report and started increment 27, which is his "go")
- Date: 2026-07-29
- Scope: increment 26 — **§6's seventh build-order step**, the implementation gap
  Fabio named on 2026-07-29 when he kept invariant 5 and required the mechanism.
  `continuity run start --resume <run-id>` continues an interrupted Run as a
  **new Run that names the one it continues**, replaying exactly those steps
  whose whole contribution to what follows is already on the record. One new flag,
  two optional fields, **eight** refusals, a **seventeenth** boundary guard, a
  **fifteenth** wording rule, and the first schema move since increment 16 — both
  halves of it purely additive. **No resume of a delegated or publishing Run, no
  resume control on any surface, and no external act of any kind.**
- Supersedes nothing. Extends ADR-0033 (the Studio that acts) and marks it
  **Accepted**. Depends on ADR-0024's format revision (the two facts a Run
  carries), ADR-0030's C3 and run lock (which is what makes "interrupted" an
  observation rather than an inference), and ADR-0025's additive-widening rule
  (which is what decides the envelope move).

## Why this increment exists

> **Increment 25 gave the record a second writer; this one gives an interrupted
> Run a way to be continued — and the whole design is about what a continuation
> may not carry.** A resumed attempt is a **new Run that names the one it
> continues**, bound to the same Case, the same Procedure version and the same
> Check digests, and authorized by the Case's **latest** Decision read fresh. It
> replays exactly those steps whose entire contribution to what follows is
> already on the record — which today means a recorded inference answer, and
> nothing else. **Every command is re-run and every Check is re-evaluated**,
> because an observation cannot cross a process boundary without becoming a claim
> about a moment that has passed. And a Run whose Procedure delegates or
> publishes is **not resumable at all**, and says so by name.

**One trap, named up front, because two numbering systems collide here.** The
operating contract's **invariant 5** is _"A Run is one durable, resumable attempt
bound to exact Procedure and policy versions"_ — that is the one this increment
is about. The core spec §1's **rule 5** is a different sentence — _"Failure is
recorded, never erased. A failed run stays in history; you plan a new one"_ — and
several code comments cite "invariant 5" meaning the second. They are never
conflated in this document.

**The invariant statement: invariant 5 is exercised for the first time, and in
part.** The **resumable** half arrives for Procedures whose every step is
`command`, `check` or `inference`; the **bound** half is enforced harder than
before, across a continuation, against the digests the prior Run pinned. It is
**not implemented for delegated or publishing Procedures**, which refuse by name.
**Invariant 6 is exercised in a new form**: a resumed Run completes a Case only
through Checks it ran itself. **Invariant 4 is exercised in a narrow new form**: a
resumed Run cites the Case's **latest** Decision, which may not be the one it
continues. **Invariants 1, 2, 3, 7 and 8 are untouched** — invariant 2 is upheld
and not newly exercised, because the plan derivation is a pure read that appends
nothing.

## Decision

The design outcomes D-A through D-S, resolved by the increment-26 design session
and recorded here.

### D-A. What is taken, and what is cut

**Taken:** everything below. **Cut, each with the kind of cut it is:**

1. **Resuming a delegated Run** — reconstructing the standalone clone from the
   recorded base revision and the observed patch. **Build-order step 8**, entered
   in `docs/engineering/development-loop.md` § 3, for the same reason resume
   itself is not a §7 entry: invariant 5 is not fully implemented until delegated
   Runs resume, and a destination the product has committed to does not belong in
   a ledger of things it decided not to build;
2. **Resuming a publishing Run**, and the rule that would make it safe — **a
   resumed attempt of a publishing Run inherits the candidate ref of the Run it
   continues**, so the existing `ls-remote` preflight refuses instead of pushing a
   second branch under one grant. It **rides step 8**, because a publish step
   structurally requires a delegation step before it (`assertPublishStepRules`),
   so this cut is entailed by cut 1 rather than chosen beside it. **The rule is
   stated; none of it is built;**
3. **Carrying a `command` step's report forward out of `.continuity/evidence/`.**
   A **refusal, with no trigger.** Evidence is git-ignored, local, disposable
   optional telemetry; the operating contract says failure to retain it never
   changes a Run outcome, and the converse binds just as hard — **no Run outcome
   may ever depend on it**;
4. **Carrying a Check result forward.** A **refusal, with no trigger.** It is
   invariant 6 negated: a Case would complete on evidence read by a process that
   died. This is the single most dangerous thing resume could do, and it is
   refused permanently rather than deferred;
5. **Continuing under the same `run_id`** — reopening `run.interrupted`, execution
   epochs, fencing, leases, heartbeats, a supervisor. **§7 entry 2's machinery
   half, trigger unchanged.** See D-C for why the chain is not the smaller choice
   but the truer one;
6. **A resume control on Studio.** **Deferral, keeping ADR-0033's own trigger
   unchanged** — see D-L for which rule keeps it off the page, because it is not
   the one a reader will expect;
7. **Automatic resumption of anything, by anything.** A **refusal, no trigger.**
   Nothing in this product chooses work: §6 step 4 cut every chooser and invariant
   4 defers policy-based auto-run explicitly. A resumed Run is started by a human
   typing a line, exactly as a fresh attempt is;
8. **A `continuity run resume` verb.** **Refused as a shape**: `--resume` is a
   flag on `run start`, exactly as `--serve`, `--may-publish` and `--diff-out` are
   flags. Typing `run resume` says so;
9. **A resumed attempt that carries nothing.** **Refused** — refusal 8. A
   continuation that replays no step is a fresh attempt wearing a better word, and
   putting `resumes_run_id` on its record would be a claim the record does not
   earn;
10. **An attempt-chain noun, a `RunChain` record, a `run list --chain` query.**
    **Refused.** §3 stays at eight nouns plus the Brief;
11. **`unknown` / `inconclusive` / `needs_reconciliation`.** Re-examined a third
    time at exactly the convenient moment, and **deleted again** (D-I);
12. **`run cancel`, pause, cancellation states, detached execution, a daemon, a
    timer, a queue.** Untouched; entry 2's machinery half, trigger unchanged;
13. **Reaping a killed Run's orphaned command process group.** **Deferral, entry
    2**, whose apparatus is what it would need. Named honestly in D-G and in §9's
    trades instead of quietly left out;
14. **Cleaning `prior_run_id`'s neighbours in the run-explanation contract** — the
    never-emitted Stage-0 `retry` and `escalated` fields. **Observed, not
    touched**: the contract says avoid opportunistic refactors, and these were
    already false before this increment. (`prior_run_id` itself **is** touched —
    see D-O.)

**Nothing was removed from the deferral ledger, and no trigger's wording was
rewritten.** Entry 2's machinery half, entry 6's broker apparatus, entry 15's
retention profiles and ADR-0033's four cut acts all keep their words exactly.

### D-B. The definition, and it is one rule

Everything in this increment is derived from one sentence:

> **A step is resumable exactly when everything a later step needs from it is on
> the record.**

It sorts all five executors without a special case:

| Executor                  | What a later step needs from it                 | On the record?                                                     | Verdict                      |
| ------------------------- | ----------------------------------------------- | ------------------------------------------------------------------ | ---------------------------- |
| `command`                 | its **stdout**, and after a delegation the tree | no — stdout is git-ignored local evidence, and no tree is recorded | **re-run, always**           |
| `check`                   | its **result**, which is a verification         | recorded, but carrying it is invariant 6 negated                   | **re-evaluated, always**     |
| `inference` (and `agent`) | its **answer**                                  | **yes** — whole and schema-validated, in `run.step.completed`      | **replayed from the record** |
| `delegation`              | the **clone** the following steps run in        | no — `mkdtemp`, path never persisted, destroyed when the Run ends  | **refused by name**          |
| `publish`                 | —                                               | an irreversible effect outside this machine, under a spent grant   | **refused, and unreachable** |

**Why a rule and not a list.** A list of resumable executors would admit a future
executor by omission. The rule refuses one by default, and the code says so as an
**allowlist** — `command`, `check`, `inference`, `agent` — exactly the shape
guards 9 and 16 already take.

**What follows, and it is the sentence to lead with:** the only thing this
product can carry across a process boundary is a **recorded answer**. Everything
else it does is an **observation**, and an observation carried forward becomes a
claim about a moment that has passed.

### D-C. A resumed Run is a new Run that names the one it continues

A resumed attempt opens a **new Run** with its own `run_id`, its own `attempt`
number, its own `started_at`, `started_by`, `source_revision`, `trace_id`,
`correlation_id` and `decision_id`, carrying one new field: **`resumes_run_id`**.
`run.interrupted` **stays terminal**, the projection's shape is unchanged, and
every existing record stays exactly as true as it was.

**Why not the same `run_id`**, in ascending order of weight:

1. the engine refuses a step on a Run that is not `pending` (`requireRunningRun`),
   and the projection sets `ended_at` on interruption. Continuing the same record
   means unwinding an ending the product already recorded;
2. the Run record names `started_by`, `trace_id` and `correlation_id` — facts
   about the **first** process. A second process appending under them would put a
   different actor's work under the first actor's name;
3. **C4.** `source_revision` is recorded at `run.started` so that "verified" is
   bound to a revision and not only to a moment. A continuation may start against
   a tree that has moved; one record cannot honestly name two;
4. **the apparatus.** The catalog's same-`run_id` answer is admissible only under
   a plan digest, a durable checkpoint, a reconciled workspace, an execution
   epoch and a fencing epoch — leases, fences, heartbeats, a supervisor. That is
   §7 entry 2's machinery half and its trigger has not fired. The catalog's own
   fallback is a new Run linked to its predecessor. **Taking the chain is not
   taking the smaller thing; it is refusing to smuggle in the apparatus.**

**What it costs, said plainly, because it is the sharpest objection this design
will face.** Someone will say: _invariant 5 says a **Run** is resumable, and you
have made the **chain** resumable while leaving the Run exactly as unresumable as
before._ Three answers:

- invariant 5's subject is what a Run is **bound to** and what it **guarantees**:
  durable (its facts outlive its process — already true), **resumable** (its
  recorded work is continued rather than discarded — true from this increment for
  the named step kinds), and **bound to exact Procedure and policy versions** (now
  enforced _across_ a continuation, which is new and strictly stronger);
- on an append-only ledger, "continued" cannot mean "the record grows after it
  ended" without the record lying about when the attempt ended, who ran it, and
  what tree it ran against. The chain is the only representation in which every
  existing record stays true — and **invariant 1 outranks a preference about
  representation**;
- the difference is **empirically visible, not rhetorical**. Consumer scenario `s`
  stages a case where a **fresh attempt fails** and a **resumed attempt succeeds**,
  on identical inputs. If resume were a rename, the two would be
  indistinguishable. They are not.

**One hop, never a walk.** A resumed Run derives its plan from **exactly one**
predecessor, and re-records what it replayed as its own step — so its record is
complete and a second continuation needs to read no further back. `replayed_from`
names the **immediate** predecessor, so each record is locally true and a reader
walks the chain hop by hop.

### D-D. What is redone, what is never redone

- **`command`: re-run, always.** Its report is not product truth and the tree it
  wrote is nowhere on the record. Two things make this safe rather than lazy: a
  **fresh attempt redoes it too**, so a resumed Run never redoes more than the act
  the product already offers — **resume introduces no hazard that interruption did
  not already carry** — and Continuity cannot know whether a consumer's command is
  idempotent, so the only honest default is the one that matches what a person
  would do by hand;
- **`check`: re-evaluated, always. No verification is ever carried across a
  resume.** A resumed Run completes a Case only through Checks it ran itself,
  against the report it holds. This is invariant 6, and it is the reason the
  mechanism is safe at all;
- **`inference`: replayed from the record — always, not only when the source is
  unavailable.** That is what makes it _resume_ rather than a fallback. The
  replayed step carries the prior Run's recorded `execution` object **verbatim**;
  its own `started_at`, `duration_ms` and `status` are the resumed Run's; and
  `action` is system-authored and says what happened — that the answer was
  replayed from a named Run's record and **no model was invoked**;
- **`delegation`: refused.** The clone is gone and the record cannot rebuild it;
- **`publish`: refused, and unreachable.** The allowlist refuses the Procedure
  before the delegation refusal even applies.

**The consequence, and it is the design working rather than a defect:** a replayed
answer is checked against the **redone** command's report. If the report moved,
`official.citations-are-grounded@1.0.0` fails with `citation-ungrounded`, the Case
is not verified, and the honest next act is a fresh attempt. **A resumption can
end worse than a fresh attempt would, and it can never end better than the Checks
say.** Carrying an answer forward does not carry its grounding forward.

### D-E. What a resumed attempt is bound to

**The Run it continues, and nothing that merely loads now.**

- the **Case** and the **Procedure id and version** come from the resumed Run's
  own record. The human does not retype them, so nothing about them can drift
  between what a person meant and what the record says;
- the loaded Procedure's digest is compared against the prior Run's recorded
  `procedure_digest`, and each resolved Check's digest against the matching entry
  in `resolved_checks`. **Any difference refuses by name, before anything runs;**
- **the case this catches is real and not theoretical.** A _project_ Procedure that
  was edited already refuses at load, against its acceptance digest. What the
  comparison catches is the other one: a **product-shipped** Procedure or Check
  whose bytes changed because the `continuity` binary was upgraded between the
  crash and the resumption. Nothing else in the product would notice;
- the **answer shape** is re-validated before the Run starts. A mismatch means the
  record and the definition disagree, which is a fact worth refusing on.

**The source revision is recorded, never compared.** The resumed Run reads its own
`source_revision` fresh and records it; the prior Run's stays what it was.
**Revision drift does not refuse**, and the reason is not convenience: every
consequence of it passes through a Check — a replayed answer matters only through
a Check that reads it, and every Check is re-evaluated against the tree the
resumed Run actually ran on. C4 is satisfied, because the resumed Run's
verification is bound to the resumed Run's own recorded revision. **Wording rule 3
stands: no surface prints the "verified at X; current tree differs" comparison.**

### D-F. What authorizes a resumed Run

**The Case's latest Decision, read fresh at the moment of starting** — exactly
what `run start` already does (`decisionIds.at(-1)`), and deliberately not the
Decision the interrupted Run cited.

**Why that is not authority leaking across time.** A Case Decision authorizes
_work on this Case_, not one Run: `run start` has always started any number of
Runs under one acceptance. Citing the **prior** Run's Decision would be the leak —
an acceptance a human has since superseded would keep authorizing work, and
withdrawing a grant by superseding acceptance would stop working. So a resumed Run
may cite a **different** Decision from the one it continues, and the record shows
both. **That visible difference is invariant 4 in a form it has not been exercised
in**, and consumer scenario `s` asserts it.

**The publish grant.** Nothing is inherited. In this increment the question is
answered **structurally**: a Procedure with a publish step declares a delegation
step before it, so the executor allowlist refuses it before anything runs. **No
resumed Run in increment 26 can reach a publish step, and no publish grant can be
spent twice by one.**

**The interrupted-after-push-before-record window, worked out because it is real.**
The grant is spent when the ledger records a publish step under that Decision whose
_observed_ remote ref sha is non-null. If the process died in the milliseconds
between the provider confirming the push and the transition being appended, **the
ledger records no publish step, the grant reads standing, and a branch exists on
the provider**. Three things recorded, and none built:

1. §4.3's and ADR-0030 D-H's claim is **narrower than it reads**. What the
   derivation closes is the interleaving where the publish step _was_ recorded and
   the Run was then interrupted. The window above is not closed;
2. what closes it is the rule in D-A cut 2 — a resumed attempt of a publishing Run
   inherits the prior Run's candidate ref, so the existing `ls-remote` preflight
   refuses and names the branch;
3. it needs **no new deferral entry**: §7 entry 6's broker apparatus already
   carries the trigger — _"the first effect whose outcome was lost or
   double-applied"_ — and this is exactly that. **Entry 6's wording is not
   rewritten.**

### D-G. How the product knows a Run is resumable rather than merely dead

**The evidence is C1, and it is the thing C1 bought.** The persisted unit is the
**transition**: one line, one transition, one append, one fsync, and recovery drops
only an incomplete final line — which is a whole transition. **There is no
half-recorded step, ever.** So a Run's recorded prefix is trustworthy by
construction, and "what was running when it died" is a question the product never
has to answer: every step whose transition is missing is redone, and every step
kind that is redone is one a fresh attempt redoes anyway.

**The liveness rule is unchanged and needs no strengthening.** A resume candidate
is always a Run the product itself recorded `interrupted`, under the writer lock,
having probed the run lock. A pid reused after a crash leaves a Run honestly
`pending` and unswept — late, never wrong — and a `pending` Run is never offered
for resumption. A genuinely live Run refuses the run lock at exit 3 first, by name.

**One hazard resume does not create and does not fix.** When a Run's process is
killed, **its declared command's process group survives it** — C7 spawns detached
precisely so a timeout can take the tree, and consumer scenarios `p` and `s` both
reap the orphan by hand. So a resumption started promptly can put a second copy of
that command beside one still running, and Continuity can see neither. **This is
true of a fresh attempt today, word for word**; resume changes only how quickly a
person is likely to do it. Reaping it needs the supervisor (§7 entry 2). It is said
and not built, and **no pid is persisted** — ADR-0023 D-C refused that and was right.

### D-H. The record afterwards

**Two optional fields, and no new event, record or noun.**

1. On the **Run** record: `resumes_run_id`, written at `run.started`, which is
   durable before anything executes — so the record names what the attempt is doing
   **before it does it**, the same discipline the publish intent follows;
2. On **`run.step.completed`**: `replayed_from: { run_id, step_index }`, present
   only on a replayed step. `step_id` is not repeated, because the replayed step
   carries the same one.

**What a reader can then tell, from the ledger alone and with no query.** The
Case's Runs are its attempts, numbered. A Run with `resumes_run_id` continued
another; a Run without it began from nothing. Inside a resumed Run, a step with
`replayed_from` was **not performed here** — it names the Run and the index where
it was — and every step without it **was**. **What ran twice is every step without
`replayed_from` in a Run that has a predecessor**, and the record says so without
anyone having to know the resume rules.

**§3 stays at eight nouns plus the Brief.** No `Attempt` noun, no `RunChain`
record, no `run.resumed` event, no `execution_epoch`, no checkpoint record.

### D-I. The deleted status vocabulary, re-examined a third time

`unknown` / `inconclusive` / `needs_reconciliation` were re-examined at exactly the
moment it would have been convenient — resume is the first mechanism with a real
claim on them — and **the deletion stands**.

The vocabulary exists for a system that must ask **"what happened?"** about work it
did not observe. **This product's resume never asks that question.** It asks
**"what is on the record?"** — and because C1 made the transition the persisted
unit, that question always has an exact answer. Everything not on the record is
redone, and redoing is what the product already does after an interruption. There
is no state left over for a third word to name.

The one place a third word would bite is a publish step whose outcome may genuinely
be unknown (D-F). Publish is refused here, and when it arrives the vocabulary it
would want is **not a status word** — it is entry 6's outbox and reconciliation
machinery, which already has its own trigger. A status enum is not how you answer a
question about an effect; a record of the effect is.

§8's deletion list gains one sentence recording this third re-examination.

### D-J. The smallest honest first increment, and its eight refusals

Resume covers a Procedure whose every step's executor is in the allowlist
`command`, `check`, `inference`, `agent`. Within such a Procedure the only thing
carried is a recorded inference answer; everything else is redone. Every other
Procedure refuses.

**The plan derivation** is a pure function over the projection: for each
`inference` step in the definition, find the prior Run's recorded step with that
`step_id` carrying an `agent_result`. Exactly one — replay it. None — ask the
declared source, as an ordinary Run does. More than one — refuse rather than guess.
It lives in **its own module**, `packages/core/src/application/resume-plan.ts`, so
guard 17 can hold its boundary.

**The eight refusals.** Each names what happened, names the act to take instead,
records nothing, and exits **2**:

1. **Unknown Run** — no Run with that id;
2. **Not interrupted** — three distinct sentences: a **succeeded** Run is done; a
   **failed** Run failed for a reason and continuing it would skip the reason; a
   **pending** Run may still be executing, and if its process is gone the next
   command that writes will record it;
3. **The Procedure declares a step outside the allowlist** — naming the executor
   and the step, with its own sentence for `delegation` and for `publish`;
4. **Definition drift** — the Procedure or a named Check no longer resolves to the
   digest this Run pinned. It names which, and both digests;
5. **The replayed answer does not match the declared shape** — the record and the
   definition disagree, and the refusal never echoes the answer back;
6. **The Case is no longer open** — a later Run completed it; a new goal is a new
   Case;
7. **Ambiguous record** — more than one recorded inference step carries the same
   step id;
8. **Nothing to carry** — _"Nothing on this Run's record can be carried forward:
   every step it recorded is one a resumed attempt would redo. A fresh attempt is
   the same act, and it is the act."_ It prints the fresh-attempt line.

Plus the existing lock refusal, unchanged: another Run executing refuses at exit
**3**, naming a Run.

**Judged where it can be judged.** Everything that cannot change between a lockless
read and the transition — 1, 3, 4, 7, 5, 8 — is judged **from the lockless read
before any lock is taken**, exactly as `preflightPublish` is (ADR-0030 D-E), so a
refusal waits for nothing. Everything that can change — 2 and 6 — is judged
**inside the session that appends `run.started`**. The ordering that makes this
work: `withWriteSession` sweeps before its body, so by the time the body judges, a
dead Run is already `interrupted` and a live one has refused the run lock.

### D-K. The correction this increment owed

**A defect on the shipped path, found reading the code this increment changes.**
`alreadyRunResult` reported a Run that already exists as
`execution: existing.execution === 'failed' ? 'failed' : 'succeeded'`. An
**interrupted** Run was therefore reported as **succeeded**, and the CLI exited
**0** because `result.alreadyRun` short-circuited the exit contract. It was
reachable: repeat `continuity run start` with the same `--idempotency-key` after
that Run was interrupted, and the product reported success for a Run that was
killed.

**Fixed, red first.** The failing test was written against the current code and
observed red — `AssertionError: expected 'succeeded' to be 'interrupted'` — before
one line of the fix was made true. Two changes:

- `alreadyRunResult` reports the Run's **recorded** execution and verification, and
  returns `null` for a `pending` Run: there is nothing honest to report about one
  from a lockless read, and it is decided one step later instead — by the sweep,
  or by the run lock at exit 3;
- the CLI's exit expression stops short-circuiting on `alreadyRun` and reads the
  two recorded facts. **The exit contract is not reopened**: 0/1/2/3 keep their
  meanings, and "there was nothing to run again" keeps meaning a Run that already
  **landed**. What changed is which facts feed it — exactly as ADR-0024 changed the
  words naming them and not the codes.

### D-L. The surface

**CLI: `continuity run start --resume <run-id>`.**

- **`--resume` is alone.** It is **mutually exclusive with `--case` and
  `--procedure`**: the Case and the Procedure version come from the resumed Run's
  own record, which _is_ "what was reviewed is what runs". `--diff-out` **refuses
  by name** rather than being silently inert, because it names a delegated run's
  diff and a delegated Procedure cannot be resumed at all;
- **there is no `run resume` verb**, and typing one says so: a resumption starts a
  Run, so it is the same verb with a flag on it. **The CLI verb budget does not
  move**;
- **the help text** says what a resumption carries, what it re-runs, and what it
  refuses;
- **the readout** says what happened in the two numbers that matter: how many steps
  were replayed and from which Run, and how many were re-run. `--format json`
  carries `resumes_run_id` and each step's `replayed_from`, because
  `toRecord` already does;
- **`inspect run`** shows the chain and marks each replayed step with the Run and
  index it came from. **`list runs` is left alone**: a list is a list, and the chain
  belongs where the Run is explained.

**Studio: no control, and the rule that keeps it off the page is not the one a
reader will expect.** Clause 2 of Fabio's decision — no resume action until the
semantics are real — is **satisfied** by this increment. What forbids a control is
**ADR-0033's own cut**, unchanged and with its own trigger: **the browser may not
start a Run, because a Run is work and not a Decision.** A future session reading
"the semantics are real" must not read it as permission.

What Studio **does** change: an interrupted Run's printed line becomes one of two.
Where the record holds something a continuation can carry, it prints
`continuity run start --resume <run-id>` with what it carries and what it re-runs,
and the fresh attempt beside it. Where it does not, it prints the fresh-attempt
line and **says why this Run cannot be continued**. Never a disabled control, never
silence.

**One mechanical decision worth recording**, because the obvious implementation is
wrong: readiness is derived from the executors the Procedure **declares**, not from
the steps the dead Run recorded. A Run that died before reaching its delegation
step recorded no delegation step, and a page reading only the transcript would
offer a resumption the command refuses — which is exactly what rule 15 forbids. So
`buildStudioSnapshot` gained one input, on the footing ADR-0032 D-I established for
`listAcceptedBriefs`: extend the declared list rather than reach past it. The
composer stays pure and the port-surface test is unchanged.

### D-M. Guard 17 — the resume plan is derived from the record alone

**Guards go to seventeen.** Modelled on guard 16's two-clause shape: the plan
module may import from an **allowlist** of three — the contracts, this package's
errors, and the projection — and its source may name **no** filesystem, **no**
path, **no** port surface, **no** evidence `read` or `has`, **no** workspace, **no**
command runner, **no** publication port and **no** model port.

**What the guard holds is the load-bearing claim of the whole design**: a
resumption is decided by product truth and by nothing that could be missing,
pruned, or on another machine.

**Both clauses were shown biting before being trusted.** A violation was planted —
an import of `node:fs/promises`, an import of `../ports.js`, and a function reading
an evidence payload — and the guard reported six problems across both clauses:

```
  ✗ the resume plan is derived from the record alone
      packages/core/src/application/resume-plan.ts imports node:fs/promises
      packages/core/src/application/resume-plan.ts imports ../ports.js
      packages/core/src/application/resume-plan.ts names the filesystem
      packages/core/src/application/resume-plan.ts names the port surface
      packages/core/src/application/resume-plan.ts reaches a port
      packages/core/src/application/resume-plan.ts reads an evidence payload
```

The violation was then reverted to byte-identical source. Guard 1 stays at **zero
exceptions**; guards 9, 14, 15 and 16 are untouched.

### D-N. Wording rule 15

**Fourteen become fifteen**, and no rule is deleted:

> **15. A resumed attempt says what it carried and what it re-ran, and "resume" is
> never shown where it is not possible.** A resumed Run is a new Run that names the
> one it continues; no surface may render it as the same Run, or as a Run "still
> running". Every step it replayed is rendered as replayed, naming the Run and the
> position it came from; every step it re-ran is rendered as its own. A carried
> answer is never rendered as re-verified — verification is always this Run's own.
> Where a Run cannot be resumed, the surface prints the fresh-attempt line and says
> **why this Run cannot be resumed**: never a disabled control, never silence, and
> never the word "resume" over an act that would redo everything.

**Rule 14 was amended in place** rather than left standing — the treatment rule 7
received in increment 25 — with one clause: **a resumption is a Run**, so its line
is printed on exactly the same footing and for exactly the same reason. Rules 4 and
10 were re-read and needed nothing.

### D-P. The proof set, and what it did not prove

- **Consumer scenario `s`** at the packed CLI, against a **real SIGKILL** of a real
  process group, with the orphaned holding command reaped by hand. The control that
  makes it airtight: the answer's source is deleted, so a **fresh attempt fails**
  where the **continuation succeeds** on identical inputs. **585 assertions**, from 556. Scenarios **a–r** are byte-untouched;
- **six of the eight refusals staged by name.** Refusals **4** and **5** are not
  stageable at a packed CLI, and it is structural rather than an omission: both
  require the definitions to have moved _under_ a record that already pinned them,
  which only a binary upgrade between the interruption and the resumption produces.
  A packed CLI cannot upgrade itself mid-scenario, so both are proved in
  `packages/core` against a doubled definitions port, and the scenario **says so**
  rather than leaving it to be noticed. Refusal 2's **pending** sentence is
  unreachable at any surface for a better reason, also said there: the sweep runs
  first;
- **demo scenario `U`**, endings to **twenty-one**, narrating the killed Run, the
  two numbers, why redoing is honesty rather than thrift, and pasting the delegated
  refusal verbatim. Demo scenarios **A–T** are byte-untouched;
- **unit tests**: the plan derivation and all eight refusals, each asserted twice —
  once where its fact is true and once where it is false; the digest comparison, the
  answer-shape re-validation, the ambiguity refusal, the D-K correction red first,
  and the engine's unchanged transitions;
- **contract tests** in the existing additive-widening style, plus the
  four-versions-together assertion;
- **`pnpm guards`** — seventeen, guard 1 at zero exceptions, guard 17 shown biting;
- **`pnpm test:e2e`** — both suites, the file-mode config still carrying no
  `webServer`; **`pnpm test:tap`** — eleven facts; **`pnpm test:runner-arc`** — six
  branches, 58 assertions, untouched.

**Hermeticity unchanged: zero external network requests, loopback only.**
`test:live`, `test:real-consumer` and `poll:real-tracker` were **not run**.

### D-Q. Self-hosting, and the deviation it produced

This repository's increment-26 Case was committed as a proposal with **eleven**
conditions — no twelfth, because a twelfth assertion about resumption would be
vacuously true over this repository's own ledger, and an assertion that cannot bite
is decoration. It was opened with `case open --from`, accepted at a terminal
(`dec-b848d1c6b799`, reason `outcome-agreed`), and verified by `run-e16354e6504d`,
eleven of eleven Checks passed with Proof.

**Then the headline capability was typed against this repository's own Run, and it
refused**, verbatim:

```
Nothing on this Run’s record can be carried forward: every step it recorded is one a resumed attempt would redo. A fresh attempt is the same act, and it is the act.
  continuity run start --case case-f57e1f404cf9 --procedure project.increment-is-complete@1.0.0
Nothing ran, and nothing was recorded.
```

Exit 2, and the ledger was byte-identical across it. **That is the honest report,
and it leads rather than trails:** this repository's own recipe is
`project.increment-is-complete@1.0.0`, `[command → check]`, so there is **nothing a
continuation can carry** — and the product says so instead of dressing a fresh
attempt up as a resumption. No Procedure version was invented to manufacture a
success.

**The deviation.** D-Q asked for the first Run to be **deliberately interrupted**,
so this repository's ledger would carry its first `run.interrupted` in 25 Runs and
its first Run at attempt 2. It did not happen: the declared command finished before
the kill could be arranged, the Case completed, and a completed Case refuses further
Runs. Staging it again would need a second Case opened for no reason but the
staging — the ceremony D-Q forbids in its own words. **The ledger therefore still
carries no `run.interrupted` and every Run is still attempt 1.** What the
interruption was scenery for is unaffected: refusal 8 is judged from the lockless
read, **before** the not-interrupted refusal, so the refusal captured above is
exactly the one an interrupted Run would have earned, for the same reason and in
the same words. A real SIGKILL, a real interruption and a real continuation are
proved at the packed CLI in scenario `s` and narrated in demo `U`.

### D-S. No external act

**This increment performed no external act of any kind** — no push, tag, pull
request, issue, comment, review, label or provider write, here, in Nestfolio, or
anywhere. **Nestfolio was not touched**: HEAD `b369a4b3`, working tree clean, one
unpushed local commit, no ref under the `continuity/` namespace. **No new
measurement**: §7 entry 18's thresholds are unchanged and gain no clause, because a
resumed Run replays the ledger the same number of times per transition as any Run.

### D-O. The budgets, and the schema move

**The first schema move since increment 16, and it is nothing like increment
16's.** Two contracts move, both **purely additively**:

| Contract             | Was   | Becomes   | What enters                                                              |
| -------------------- | ----- | --------- | ------------------------------------------------------------------------ |
| Event envelope       | 0.7.0 | **0.8.0** | optional `resumes_run_id` on the Run; optional `replayed_from` on a step |
| Run explanation      | 0.3.0 | **0.4.0** | `resumes_run_id`; per-step `replayed_from`                               |
| Procedure definition | 0.4.0 | 0.4.0     | nothing                                                                  |
| Semantic convention  | 0.3.0 | 0.3.0     | nothing                                                                  |

**What the envelope move costs, and why the answer is nothing.** Both additions
are purely additive, and the documented rule (ADR-0025, asserted in
`canonical-schemas.test.ts`) then decides everything: a change that retires or
alters a field freezes the old shape as `-through-<version>`; a purely additive
change **widens the current shape's version range**. So **no shape freezes**,
every 0.4.0–0.7.0 event stays valid and stays exactly what it was, **no
conversion is needed, no ledger is rewritten, and self-hosting fact eleven's seam
count stays at one**. Both committed ledgers stay byte-identical. This is what
increments 20 and 21 did; it is emphatically **not** what increment 16 did.

The rule is applied as a **check** rather than argued again: the existing
"decides the envelope version by the rule" test gains this increment's addition,
computing which version-ranged branches carry each new field. Both do — a Run
record is reached from `envelope_run_started` and a step from
`envelope_run_step_completed` — so the rule fires, and it fires twice.

**Run explanation 0.4.0 disposes of one vestige.** The Stage-0 schema carried a
never-emitted, undescribed optional `prior_run_id`. It is **replaced by
`resumes_run_id`**, described. Nothing had ever emitted it, so nothing can break,
and leaving two fields that almost mean the same thing is precisely what this
repository refuses. Its neighbours `retry` and `escalated` are **observed and not
touched**: the contract says avoid opportunistic refactors, they were already
false before this increment, and correcting them is a separate act.

**Unchanged:** §3's **eight nouns plus the Brief**. No new event type (17
stands), record, Decision kind, Check, run state, reason code, executor or exit
code. **No new CLI verb, no new application command, no new application query** —
`startRunCommand` gains an input field. The exit contract 0/1/2/3 is **not
reopened**. The declared boundary (TAP only) and the frozen `agent` alias are
untouched. **Guards 16 → 17. Wording rules 14 → 15.**

**Three assertions were amended in place rather than deleted**, the treatment
ADR-0033 gave wording rule 7. Increments 20's and 21's "this increment moves
nothing else" tests each pinned the run explanation at `0.3.0`; what they pin is
unchanged — that a poll and a publish step add no field there — and the literal
now reads `0.4.0`, with a clause in each naming when and why it moved. Increment
22's four-versions-together assertion becomes the single place the current four
are stated, so moving one is a decision somebody makes there rather than a side
effect somebody notices later.

## Mechanical deviations from the handoff

The development loop allows a mechanical deviation and records it; a design-level
conflict stops the session and goes to Fabio. **No design-level conflict arose.**
Seven mechanical deviations:

1. **Refusal 5 is not stageable at the packed CLI either.** The handoff named
   refusal 4 as the one exception and asked for the other seven to be staged in
   consumer scenario `s`. Refusal 5 turns out to be structurally identical: a
   recorded answer's `answer_ref` and its contents both come from the same
   Procedure version the record pins, so the record and the definition can only
   disagree after a **binary upgrade** — the same condition refusal 4 needs. A
   packed CLI cannot upgrade itself mid-scenario. Both are proved in
   `packages/core` against a doubled definitions port, and the scenario says so in
   an assertion of its own rather than leaving it to be noticed;
2. **Refusal 2's `pending` sentence is unreachable at any surface**, and that is
   the design working rather than a gap: `withWriteSession` sweeps before its
   body, so a dead Run is already `interrupted` and a live one has refused the run
   lock at exit 3. It is asserted in the unit tests and stated in the scenario;
3. **Refusal 2's `failed` sentence needed a Procedure the handoff did not
   anticipate.** A Run that fails at its inference step records no answer, so it
   earns refusal 8 rather than refusal 2 — the fresh attempt in scenario `s` does
   exactly that. Staging refusal 2's `failed` sentence needs a Run that recorded
   an answer **and then** failed, which only a later step outstaying its
   **reviewed** timeout produces. The scenario therefore commits a fourth project
   Procedure ending in a bound command with a 1000 ms reviewed bound;
4. **Refusal 7 needed a Procedure with one step id declared twice.** That is a
   definition a consumer can legally write, and it is the only way to reach an
   ambiguous record through the public surface;
5. **`buildStudioSnapshot` gained one input** — the executors each Run's Procedure
   declares. See D-L: readiness derived from the recorded steps would offer a
   resumption the command refuses, which rule 15 forbids;
6. **`concept-model.md` was edited, against the handoff's instruction not to.**
   D-R said to read that document and `vision.md` and leave both alone, on the
   grounds that their "paused… and resumed" sentences were already false and
   correcting them is a separate act. That holds for pause, and both pause
   sentences are untouched. It does not hold for one sentence: _"Resuming an
   interrupted attempt preserves its `run_id`"_ was **aspirational** before this
   increment and is **contradicted** by it. The operating contract's standing rule
   — update relevant review documentation when a product-facing assumption changes
   — outranks the handoff in the authority order the handoff itself states, so
   that one sentence is corrected in place, with the reason, and nothing else in
   either document moved;
7. **Three contract assertions were amended in place.** Increments 20's and 21's
   "this increment moves nothing else" tests each pinned the run explanation at
   `0.3.0`; what they pin is unchanged and the literal now reads `0.4.0`, with a
   clause naming when and why it moved. Increment 22's four-versions-together
   assertion becomes the single place the current four are stated.

**One defect in this session's own method, recorded because it nearly shipped.**
For several checkpoints the typecheck was verified with `pnpm typecheck | grep
"error TS"`, and the compiler's ANSI colour codes sit between `error` and `TS`, so
the grep matched nothing while sixteen real errors stood. They surfaced on the
first full `pnpm verify` and were fixed before any of them left the branch. The
lesson is the obvious one: **verify by exit code, never by grepping output.**

## Consequences

**What is now true that was not.** An interrupted Run can be **continued**. On
2026-07-29, at a packed CLI in an isolated consumer, a Run's process group was
SIGKILLed while its declared command held; the answer's source file was then
deleted; a **fresh attempt failed** at the inference step; and
`continuity run start --resume` **succeeded** on identical inputs, carrying one
recorded answer, re-running two commands and re-evaluating one Check, and
completing the Case at exit 0. **Invariant 5 is exercised for the first time.**

**And in the same breath, because it is the honest half of the same fact:
invariant 5 is exercised IN PART.** A Run whose Procedure declares a `delegation`
or a `publish` step cannot be continued at all and refuses by name. **A delegated
Run's work is still lost**, and closing that is build-order step 8.

**What is now true about the record.** Two optional fields, both purely additive:
`resumes_run_id` on a Run, and `replayed_from` on a step. The envelope moved to
**0.8.0** and the run explanation to **0.4.0**; **no shape froze, no ledger was
converted, and both committed ledgers stayed byte-identical.** Self-hosting fact
eleven's seam count stays at **one**. A reader a year later can tell what ran once,
what ran twice, and what was never run at all, from the ledger alone and with no
query.

**What is now true about the boundary.** A **seventeenth** guard holds the claim
the whole design rests on — a resumption is decided by product truth and by nothing
that could be missing, pruned, or on another machine — in two clauses, both shown
biting before being trusted. Guard 1 stays at **zero exceptions**; guards 9, 14, 15
and 16 are untouched.

**What did not change.** No noun, event, record, Decision kind, Check, run state,
reason code, executor, exit code or CLI verb. No new application command and no new
application query. Procedure definition stays **0.4.0**; the semantic convention
stays **0.3.0**. The exit contract 0/1/2/3 is not reopened, the declared boundary
stays TAP only, and the frozen `agent` alias is untouched. Consumer scenarios
**a–r** and demo scenarios **A–T** are byte-untouched. **Nothing was pushed, tagged,
opened or created anywhere**, and **Nestfolio was not touched**: HEAD `b369a4b3`,
working tree clean, one unpushed local commit.

**What this increment specifically does not prove.**

- **A delegated Run cannot be continued**, and neither can a publishing one. That
  is not a limitation of this mechanism's shape — it is the rule applied honestly:
  the clone is gone, and a grant is spent by an observation;
- **A continuation is not a saving of anything but a model call.** Every command
  runs again and every Check runs again, so a Run that spent an hour in its
  declared command spends it again. What it saves is the one thing that is written
  down;
- **A resumption can end worse than a fresh attempt.** If the redone command's
  report has moved, the carried answer fails its grounding Check and the Case is
  not verified. That is the design working;
- **Two hazards are open and named.** A resumption started promptly can put a
  second copy of a declared command beside an orphan still running, and Continuity
  can see neither — true of a fresh attempt today, word for word. And the publish
  window §4.3's derivation does not close stays open, with its rule stated and none
  of it built;
- **No Run has been resumed from a browser, and none can be.** No surface has a
  resume control, and what keeps one off the page is ADR-0033's cut rather than the
  absence of semantics;
- **This repository cannot exercise its own headline capability.** Its recipe is
  `[command → check]`, so a continuation has nothing to carry, and the product says
  so by name (D-Q).
