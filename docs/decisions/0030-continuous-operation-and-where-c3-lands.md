# ADR-0030: Continuous Operation, and Where C3 Lands

- Status: **Proposed** (2026-07-28, awaiting the increment-22 completion report)
- Date: 2026-07-28
- Scope: increment 22 — **§6 step 4**, in the minimal form the core spec
  describes, and the increment where **course correction C3 lands**. The writer
  lock is held per transition; a Run's liveness is carried by a lock of its own,
  the same PID-file mechanism in a second instance; the interruption rule's
  premise becomes explicit; one Run at a time survives without the writer lock
  saying so; the publish grant authorizes **at most one published candidate**;
  and "on a timer" adds **no product surface at all**.
- Supersedes nothing. Extends ADR-0029 (the candidate branch and the pull
  request) and marks it **Accepted**. Corrects **one consequence** of ADR-0029 —
  see D-H. Discharges the discrepancy **ADR-0023 D-E** filed for the increment
  that lands C3 to inherit.

## Why this increment exists

> **This increment makes the product safe to run unattended. It does not
> automate anything.** No scheduler, no daemon, no policy, no chooser. What
> ships is C3 — long work no longer holds the writer lock — the one bound that
> automation makes necessary, and the proof that both hold.

§6's fourth step is "the same commands run on a timer". The honest reading is
literal: the timer is `cron` or `launchd`, the line is one the operator writes,
and Continuity does not install it, read it, or know it exists. What the product
owes an unattended caller is not a scheduler. It is that the commands the caller
runs behave correctly when they overlap, and that the one irreversible thing the
product can do stays bounded however often the line fires.

**Why C3 lands now, stated honestly and not over-claimed.** Entry 2's
_machinery_ trigger — "a user blocked by the lock during a real run" — has
**not** fired, and nothing has broken. Three things justify it anyway:

1. **A recorded cost is repaired on the shipped path.** ADR-0029 recorded "one
   `ls-remote` happens inside the writer lock". So did the push, the pull
   request, every model call, every declared command, and the delegated worker —
   the real delegated run of increment 19 held the writer lock for 112 seconds.
   Until this increment the operator could not record a Signal while their own
   Run executed.
2. **A timer makes that blocking ordinary rather than exotic.** A scheduled
   `continuity poll` that fires during a Run exited 3 in increment 21. That is
   "a user blocked by the lock during a real run" with the user replaced by a
   machine.
3. **§6 step 4 asserts C3 as its precondition** — "course-correction C3 already
   moves every long-running thing outside the writer lock" — a sentence ADR-0023
   D-E filed as a **known discrepancy for the increment that lands C3 to
   inherit**. This is that increment, and landing C3 is what makes the sentence
   true rather than aspirational.

## Decision

The design outcomes D-A through D-R, resolved by the increment-22 design session
and recorded here. Sections are filled in as each checkpoint lands.

### D-A. What increment 22 takes, and what it cuts

_Recorded at checkpoint 8._

### D-B. C3, as it actually is: the writer lock per transition, and a lock the Run holds

**The correction the core spec states — "keep the transitions exactly as they
are and release the lock between them" — is wrong as stated, and ADR-0023 D-C is
right about why.** What landed is that correction **plus the evidence that makes
it sound**, and the evidence is not a persisted pid.

1. **`startRunCommand` no longer runs inside one `withWriteSession`.** Each
   transition — `run.started`, each `run.step.completed` with its
   `check.evaluated` where they are appended together, `run.completed`,
   `run.failed` — happens in its own short write session. **No step executes
   while the writer lock is held**: no child process, no network request, and no
   model call.
2. **The Run holds a lock of its own for its whole duration**, acquired before
   `run.started` is appended and released after the transition that ends the Run,
   however it ends — completed, failed, refused, or thrown.
3. **It is the same mechanism, not a new one.** `FileLock` was parameterized by
   path rather than reimplemented; both instances carry pid, host and
   `startedAt`, probe with `kill(pid, 0)`, apply the same host rule, and reclaim
   a holder whose process is gone with the same warning. The core spec already
   distinguishes this from a lease in as many words, and that distinction is what
   keeps entry 2's machinery out.
4. **It is a second `LockPort`** (`ports.runLock`), composed in the composition
   root, so the domain names no path and the test doubles gained one entry.

**Why a lock file and not a field on the Run record.** ADR-0023 D-C's objection
is preserved exactly: a pid **on the Run record** outlives the process, is
subject to pid reuse, and can never be removed because the ledger is append-only.
A pid in a lock file has the opposite lifetime — created when execution starts,
removed when it ends, reclaimed when the OS says the holder is gone. The
objection was never to pid evidence; it was to **persisting** it.

**Where the file lives, and why it is a directory.** `.continuity/.gitignore` is
write-if-absent (increment 11) and is already committed here and in Nestfolio, so
a new ignore entry would appear as a wart in exactly the place increment 11
removed one. Its existing `lock` pattern matches a **file or a directory** of
that name, so both locks live in `.continuity/lock/` — the writer lock at
`writer`, the run lock at `run`. No consumer's `.gitignore` changed and no
untracked file appears in any consumer's `git status`. A test now pins the
template's bytes, because it is a file the product can never rewrite.

Two consequences, both stated rather than discovered:

- **the directory outlives the command that created it.** It is empty, ignored,
  and invisible to git. Removing it on release would race a process about to
  create a lock inside it, which is a worse trade than an empty ignored
  directory;
- **the one transitional edge is handled by the lock's own rule.** Before this
  increment the writer lock **was** the file `.continuity/lock`, so a crashed
  pre-C3 process can have left one exactly where the directory now belongs. A
  live holder there refuses with exit 3; a dead one is reclaimed loudly and the
  directory is created. Two CLI tests drive both halves.

### D-C. The interruption rule's new premise, and the sequence that used to corrupt

**The new predicate, and it is one clause moving from implicit to explicit:**

> A Run is recorded as interrupted when its execution is `pending` **and no live
> run lock exists**.

Three properties follow, each asserted:

- **a live Run is never recorded as interrupted**, by any process, including
  itself. The run lock's holder is alive by construction;
- **a crashed Run is recorded as interrupted** by the next command that opens a
  write session, and the stale run lock is reclaimed with the same warning a
  stale writer lock earns;
- **the deliberate false negative, stated rather than discovered:** while a Run
  executes, a _previously_ crashed Run is not swept, because the predicate asks
  "is any Run live", not "is this Run live". It is swept by the next command that
  runs with no Run executing. That is a **late sweep, never a corruption**.
  `run start` sweeps **before** it acquires its own run lock, so a crash followed
  by a restart heals in one command — asserted directly: `run.interrupted`
  precedes the restart's `run.started` in the ledger.

**No third state.** `unknown` and `inconclusive` were not re-admitted and are not
needed: "is a process holding this project's run lock alive" has two answers on
one machine, and the residual — pid reuse after a crash — leaves a Run honestly
`pending` until it is swept rather than in an unknown state. §8's deletion list
stands, re-examined at exactly the moment it would have been convenient to
re-admit it.

### D-D. One Run at a time survives, and it is not the writer lock that says so

Releasing the writer lock would otherwise admit two Runs executing at once, which
is entry 2's machinery trigger and is not admitted here. The run lock preserves
the exclusion for free: **`run start` refuses while another Run's run lock is
live**, reusing `LockHeldError` and **exit 3** — same category, same contract, no
new code and no new exit code.

The message names a **Run**, not a command, and says the thing an operator on a
timer needs to know:

> A Run has been executing in this project since &lt;time&gt; (pid &lt;pid&gt;). Continuity
> runs one Run at a time, so this one will not start. Other commands are not
> blocked by it — only another Run is.

A test asserts the refusal, its exit code, that the ledger did not move, and that
the message does not suggest short commands are excluded by it.

### D-E. What a Run may cache, what it must read fresh, and the one trace

- **Every transition is computed inside the write session that appends it**, from
  the state that session replayed. `withWriteSession` reads after acquiring, so
  the call sites moved rather than the mechanism.
- **Facts about this Run may be read from what it holds** — its own steps, its
  own Check results, the Case record it started against. **Facts about anything
  else are read fresh at the moment they are acted on.** The one that matters:
  the publish grant is checked at preflight **and re-derived from a fresh replay
  immediately before the step acts**, because a human may record a superseding
  acceptance while the Run executes. A withdrawn grant publishes nothing, records
  why in the step's own `action`, reaches the provider not at all, and leaves the
  verified work standing — the Case still completes. Driven directly: the
  withdrawal happens _inside_ the declared command step, which is a test that
  could not have been written before this increment.
- **One trace, one correlation, across the whole Run.** The Run's span is started
  once, outside every per-transition session, and each session's span is its
  child: `SpanHandle` gained its own `traceparent`, and `withWriteSession` already
  accepted a parent. A test asserts every event of a Run carries the Run's trace
  id — the assertion that catches the sloppy version of C3, and the reason the
  test double now mints a fresh trace id per root span instead of returning a
  constant.
- **The preflight moved out of the write session** entirely. Everything
  `preflightPublish` judges — the grant, the resolved container, HEAD being on a
  branch, the credential, the candidate ref not existing — is judged from a
  lockless read before any lock is taken. ADR-0029's recorded cost, "one
  `ls-remote` happens inside the writer lock", is **repaired**, not moved. The
  source revision moved out with it, because it is a git child process.

**The audit, and its answer.** `run start` **was** the only command that held the
writer lock across a child process or a network request, and after C3 **there is
none**. That is a fact rather than a claim: a test drives every mutating command
this product has — `init --accept`, `signal submit`, `case open`,
`case accept --may-publish`, `brief accept`, `poll`, `run start` — through ports
that stamp the command runner, the delegated workspace's git children, the
source-revision reader, the model adapter, the tracker and the publication port
with whether the writer lock was held, and asserts every one ran with it free.

**One deviation from the brief, recorded rather than quietly taken.** D-E asks
that the grant be re-checked "in the session that records the publish step". It
is re-checked from a **fresh lockless replay taken immediately before the act**
instead, and the refusal — when it refuses — is recorded in the publish step's
own transition. Holding the writer lock across the check would not make it
fresher, because an acceptance can land one microsecond after the lock is
released; and holding it across the _act_ is precisely what this increment
forbids. What the requirement is actually for — that the grant is re-derived at
the moment of acting rather than trusted from what `run.started` saw — is
satisfied exactly.

### D-F. The premise test, replaced and inverted

Increment 15's test was **replaced in place**, in the same file, keeping its
describe block's purpose and its witness machinery (`RecordingLock`,
`LockWitnessLedger`). The block is now _"no long work under the writer lock, and
a run lock that carries the Run"_, and it pins the new premise as sharply as it
pinned the old:

1. **the writer lock is never held while a step executes.** Each executor —
   the command runner, the worker, the model, the check evaluator, the
   publication port, the candidate commit — is stamped at the moment it is
   invoked, and every stamp is `false`. This is the assertion the old test's
   polarity forbade;
2. **the writer lock is acquired and released once per transition.** The old test
   asserted the release count at the ending append **equals** the count at
   `run.started`; the new one asserts it is **strictly greater**, and equal to the
   number of transitions between them. The tripwire now fires in both directions;
3. **the run lock is held across the whole Run**: held at every append between
   `run.started` and the ending transition, acquired exactly once, released last;
4. **one trace across the Run**;
5. **the interruption rule under the new premise, driven directly**: a live run
   lock leaves a pending Run alone, a dead one records it interrupted and
   reclaims the file, and the Case is left open.

**One deviation from the brief, and it is stronger rather than weaker.** D-F asks
that the new pin be proven falsifiable by temporarily patching `startRunCommand`
back to one write session across the whole Run. That patch was unnecessary,
because **the pre-C3 code already was it**: the replacement test was written
first and run against increment 21's shipped `startRunCommand`, which is exactly
the shape the patch would have restored. Running it against the real prior
behaviour is strictly better evidence than running it against a synthetic
reconstruction of that behaviour, and no patch existed to revert.

### D-G. What "on a timer" is: nothing new in the product

**Decided: no new product surface.** §6 says "the same commands run on a timer",
and the honest reading is the literal one — the timer is `cron` or `launchd`, the
line is one the operator writes, and Continuity does not install it, read it, or
know it exists. There is no `continuity schedule`, no `--once`, no `--interval`,
no installed crontab or launchd plist, and no file the product writes outside
`.continuity/`.

The reason it can be no more than that: a timer running `continuity poll` needs
nothing chosen — a poll records asks and proposes, which is observation without
authority, exactly what invariant 2 permits to be automatic. A timer running
`continuity run start` needs a Case id and a Procedure ref, and **nothing in this
product chooses them, by design**. Something that chose would be policy-based
auto-run, which invariant 4 defers explicitly and every phase section has
refused. So the human writes the line, and that is not a shortfall — it is the
human floor, in the place the product already puts it.

**What shipped instead of a surface:** C3, which makes an unattended line honest
rather than a source of exit-3 noise; D-H's bound, which makes it safe; a README
section, **"Run it on a timer"**, carrying an example crontab line and an example
launchd plist **inline as text** with the sentence that Continuity ships neither;
and the exit codes an unattended caller reads, in that section and in
`continuity --help`: **0** verified, **1** did not verify, **2** refused before
acting, **3** another Continuity command or Run holds the project — "not now",
not a failure of the work. **The exit contract is not reopened**; the `3` entry
was reworded to stop saying "the single-writer lock is held by a live writer",
which stopped being the whole truth, and to say that a Run no longer blocks
ordinary commands.

**No file that anything installs was shipped.** An installed unit would encode a
path into a repository in this repository's own files, which the operating
contract forbids outright.

### D-H. The human floor when nobody is typing — and ADR-0029's consequence, corrected

**The finding this increment made, in the open.** ADR-0029 recorded as a cost
that "a grant is not consumed by use… every subsequent Run of that Case may
publish". **That over-stated the exposure and under-stated the hole**, and both
halves are corrected here rather than quietly.

It over-stated it because the bound already existed and was structural: the
publish step acts if and only if every completion condition of the Case is
satisfied by this Run's Check results — and that same condition makes
`completeRun` emit `case.completed`, and `startRun` refuses a Run on a Case whose
lifecycle is not `open`. So on every normal path, **publishing completes the
Case, and a completed Case starts no further Run**.

It under-stated the hole because one interleaving escapes that: a Run that
published and was then **interrupted** before `run.completed` leaves the Case
open, and a later Run of the same Case publishes a second candidate under the
same grant. A human notices that. **A timer does not** — it just runs again.

**Decision: a grant authorizes at most one published candidate, and the product
says so.**

- **Derived, not stored.** `publishedCandidateUnder(state, decisionId)` scans the
  ledger for a publish step whose `intent.decision_id` is this Decision and whose
  **`observed.remote_ref_sha` is non-null**. **Observed, not attempted:** a push
  the provider never confirmed consumed nothing, which is invariant 3 applied
  where it is inconvenient rather than only where it is easy. **No new field, no
  new event, no new record, no noun** — the same shape §4.3 already uses for
  every binding this product reconstructs rather than stores.
- **Refused at the preflight**, by name, recording nothing, **exit 2**, naming
  the Run that spent it and the one act that would grant another.
- **Two surfaces corrected**, because they printed something that became false:
  `case accept --may-publish` now says the permission authorises ONE published
  candidate, and `inspect case` carries `spent_by_run_id` beside a `standing`
  sentence that changes once a Run has used it. The Run readout says the same,
  and says it conditionally — a publish the provider never confirmed leaves the
  permission standing. `packages/core/src/publication.ts` carries the corrected
  sentence in its doc comment, and the CLI help text with it.

**Proven adversarially, driven directly.** The exact state is constructed rather
than approached: a ledger that loses the transition ending the Run — the process
dying after the publish step recorded its three facts — leaves a published
candidate under a Case that is still open. Against that state, five assertions:
the grant reads as spent from the ledger alone; the next Run refuses by name,
before the worker runs, having recorded nothing and with the provider hearing
nothing more; the refusal names the Run that spent it and the flag that would
grant another; **a new human act authorises the next one**, with its own branch
and the first untouched; and a push the provider never confirmed spends nothing.

**Why this and not the alternatives.** An **expiring** grant introduces time
semantics and is a lease wearing a different hat. A **Profile-level refusal of
unattended publishing** requires the product to see whether a human is present,
which it cannot — every proxy is both spoofable and wrong, since a human piping
output to a file is not absent. And **"a human chose to install the timer and
that is the floor"** is a dodge while the product's own grant is unbounded. With
this bound the floor is a product guarantee: **however often the timer fires,
Continuity publishes once per human act.**

**What is deliberately _not_ bounded.** A timer may start the same Run again and
again while its Case stays open, paying a worker each time. That is the operator
running their own binary on their own schedule with their own money; Continuity
records every attempt and rate-limits none of them. §9 says so plainly rather
than leaving it to be discovered.

### D-I. No resident process

_Recorded at checkpoint 8._

### D-J. Ambient authority, answered rather than dodged

_Recorded at checkpoint 8._

### D-K. The noun budget: none added

_Recorded at checkpoint 8._

### D-L. The proof in the chain: consumer scenario p

**The observable that replaces the wall clock is concurrency, not time.** "It ran
while nobody was typing" is unprovable in a hermetic chain; "two Continuity
commands were in flight at once and both were right" is provable, deterministic,
and is the _only_ behaviour C3 changes that a user can see.

Consumer scenario **p** — _two things at once_ — at the packed CLI, in its own
temporary project, against the existing loopback fixture tracker. Assertions go
from **439 to 457**; scenarios **a–o** are byte-untouched. It proves, in order:

1. a Run is executing, and **the writer lock is free while it does** — C3 as a
   file that is not there, beside a run lock that is;
2. **`continuity poll <container>` succeeds while it executes**, exit 0, its
   whole ledger footprint Signal events — where increment 21 exited 3;
3. the executing Run was **not** recorded as interrupted by the command beside
   it;
4. a second `continuity run start` **refuses at exit 3**, naming a Run and saying
   that other commands are not blocked by it;
5. the Run finishes normally, its declared Check passes, and the concurrent
   Signal's transition is **interleaved between the Run's own** — the ledger
   still valid after two processes appended to it, and both lock files gone;
6. **the bound**: the Case is complete, so a further Run of it refuses — the
   ordinary reason a timer stops;
7. **the crash**: a Run whose process is killed leaves its run lock behind
   naming a process that is gone, stays pending until something judges it, is
   recorded as interrupted by the next command, has its stale run lock reclaimed
   loudly, and leaves its Case open exactly as invariant 5 requires;
8. the consumer's working tree holds nothing but `.continuity/` — **no timer, no
   unit, no plist**, installed by this scenario or by the product.

**The rendezvous, and it is not optional.** No sleeps and no timing assumptions.
The consumer declares a test command that announces it has started and waits to
be released — a slow suite is an ordinary thing for a project to have, and this
one is merely deterministic about when it is slow. It runs the fixture's own real
suite afterwards, so the declared Check reads the project's report rather than a
canned one. Every wait is bounded and **fails loudly** rather than hanging, and
the reviewed `timeoutMs` (120 s) comfortably exceeds the bound (30 s).

**The one piece of harness machinery:** `startAndDoNotWait` beside the harness's
`spawnSync` calls — spawned detached, so a scenario that kills a Run can take the
whole group — and `waitForFile`, the bounded rendezvous. **Every existing call
site is unchanged.**

`continuity poll` was used rather than the permitted `signal submit` fallback,
because the story is the timer's own line.

**Scenario o is byte-untouched.** Nothing in it narrated the grant as _not_
consumed by use — the sentence that did lived in the Run readout and in demo Q's
closing paragraph, and both are corrected under D-H. Scenario o's second
publishing Run uses its own Case with its own `--may-publish` acceptance, so the
new bound leaves it exactly as it was.

### D-M. The demo: two things at once, and one of them was nobody

Demo scenario **R** — _safe to run unattended, and nothing automated_ — brings
the count to **eighteen** endings. "Nothing happened, on purpose, at 3am" is not
narratable, so it narrates the five things that are:

1. **The machine's two hands.** A Run is executing; the timer's own line —
   `continuity poll owner/repo` — runs and succeeds beside it. It quotes what
   increment 21 printed here: _"Another Continuity command has held this project
   since…"_, and says why that was fine when a person started the Run and useless
   when the thing asking is a line in a crontab at three in the morning.
2. **What still refuses.** A second `run start`, refused by name, in the
   product's own words. One Run at a time is not negotiable, and it is no longer
   the writer lock that says so.
3. **The crash.** A Run's process is killed; the next command records it
   interrupted and says the process is gone — the same sentence the product has
   always said, now resting on evidence rather than on an inference about a lock.
4. **The bound.** The timer can fire forever; Continuity publishes once. The Case
   completed, so a further Run refuses — and even if one could run, the grant is
   spent.
5. **The line itself**, printed as text — a crontab entry and a launchd plist's
   two fields — with the sentence that **Continuity did not install this, does
   not read it, and does not know it exists**, and the four exit codes a script
   reads.

**A–Q are byte-untouched with one exception, and it is the exception D-H
created.** Demo Q's closing paragraph said the permission "belongs to the Case
rather than to this one run: every later run of it may publish too". That became
false at checkpoint 4, and the wording guard is binding everywhere: a paragraph
the increment made untrue is corrected, not preserved. The only other lines that
moved in the demo are the ending count and one import.

### D-N. The guard surface: fourteen, unchanged, with the reason

**No fifteenth guard, and the reason is not thrift.** The property C3 asserts —
no long work under the writer lock — is a **runtime** fact about when a lock is
held, and the witness test in D-F observes it at the actual moment each executor
is invoked. A static needle over source would be strictly weaker: it could see
that `runs.ts` calls `withWriteSession` several times, and it could not see
whether a step ran inside one. The only way to make a static guard strong would
be to split `startRunCommand` into modules for the guard's benefit — a refactor
whose purpose is to satisfy a guard, which the operating contract calls out by
name.

**Guard 1 stays at zero exceptions.** Guard 14 stays and nothing in this
increment went near it. Guards run: **fourteen**, all passing.

### D-O. The unrepaired limit stays filed

_Recorded at checkpoint 8._

### D-P. No real act, and Nestfolio untouched

_Recorded at checkpoint 8._

### D-Q. Self-hosting: eleven facts, and this increment's own Case

_Recorded at checkpoint 8._

### D-R. The documents this increment corrects

- **§4.2**, retitled _a short-lived CLI and two locks, one mechanism_: the writer
  lock per transition, the run lock carrying a Run's liveness and keeping one Run
  at a time, that **nothing detaches**, and that a long Run no longer blocks a
  short command. It says plainly that it is a PID file and not a lease.
- **§4.3** — the grant authorises one published candidate, **derived not
  stored**, in the same paragraph as the digest bindings it is reconstructed
  like. **§4.6** — the same, said where the effect is described, with the reason
  it matters to an unattended caller.
- **§5's C3 entry** — rewritten to **Landed in increment 22 (ADR-0030)**,
  recording that the correction as stated was wrong, what actually landed, that
  ADR-0023 D-C's objection was answered rather than ignored, and that increment
  15's pin was replaced by its inverse and shown failing first. The closing
  paragraph and the C-series summary both now say **all eight course corrections
  are landed**.
- **§6's header note** — all four steps have landed, with entry 12 named as the
  one fired trigger that has not. **Step 4's bullet** — landed, with what arrived
  (C3, the run lock, the bound, no surface) and what stayed cut (daemon,
  scheduler, `run cancel`, detached execution, chooser), including why a chooser
  is not a shortfall. **The noun-budget paragraph** gains D-K's sentence: step 4
  added no noun and no record at all.
- **§7 entry 2** — `Fired 2026-07-28; landed in increment 22 (ADR-0030)`, product
  path only, naming what arrived and what stayed cut. **No trigger's wording
  moved and nothing left the ledger**; the machinery half keeps its observed
  trigger verbatim, and entry 5's is untouched.
- **§8** — the `unknown`/`inconclusive`/`needs_reconciliation` entry records that
  the list was re-examined at exactly the moment it would have been convenient to
  re-admit them, and stands, with the reason.
- **§9** — four trades in plain words where the one-lock sentence used to be (pid
  reuse, the late sweep, one replay per transition with **entry 18** named as its
  trigger, and a Run that loses the writer-lock race failing closed at exit 3),
  plus the one an unattended caller must understand: **a timer's Runs are bounded
  by the operator's line; only its publications are bounded by the product**.
- **§5's standing-exception list** — the catalog's `lock.ts` row was re-read and
  is **accepted and deliberately not acted on**; its `context.ts` and `runs.ts`
  rows name exactly what C3 fixed. See the catalog note below.
- **The architecture document and the rest of `docs/product/`** were swept for
  any sentence claiming one lock, a lock held for a whole Run, or a Run that
  blocks every other command. **There were none** — the claim lived only in §4.2
  and §9. `target-architecture.md`'s "concurrency and lock semantics must be
  designed before multiple writers are supported" is still exactly true and was
  left alone.
- **The README** gained **"Run it on a timer"** — the crontab line, the launchd
  plist, what is safe to schedule and why nothing chooses a Case, the four exit
  codes as a table, what overlaps safely, and the one guarantee about acting. Its
  publish section's "the permission belongs to the Case… every later run may
  publish too" became **one act, one candidate**, and "Human control and local
  data" now says a schedule confers no Continuity authority.
- **The CLI help text** — `case accept --may-publish` says the grant authorises
  one published candidate; the exit-code list says what `3` now means; and a new
  paragraph says Continuity has no scheduler and installs no timer.
- **Three self-hosting test headers** said their assertions must not spawn a
  `continuity` command because "it runs inside a Run that holds the
  single-writer lock, so spawning `continuity` would deadlock". The deadlock
  stopped being the reason at checkpoint 2. The rule is unchanged and its real
  reason is now stated: a test that wrote through the product would be writing
  inside the Run judging it.

**The catalog's §16.2, re-read as the standing exception requires.** Three of its
rows sit directly under this increment's path. Its `context.ts` row — _"writer
session encloses callback work"_ — and its `runs.ts` row — _"model/commands may
run while writer lock is held"_ — name exactly the hazard C3 fixed, and reading
them confirmed the diagnosis. **Nothing was taken from their prescribed
treatments**, which are migration instructions for a v2 cutover that is not
happening ("v2 writer path built separately; do not retrofit migration into the
long session"; "no v2 operation launch until short-command/supervisor path
exists"). Its `lock.ts` row — _"PID file is not an operation lease/fence"_ — is
**accepted and refused in the same breath**: it is true, the run lock is a second
PID file and not a lease, and the core spec says so in as many words. Its
treatment ("use only to stop the legacy writer during cutover; never translate it
into a live v2 claim") is again cutover guidance with no cutover. The row stays
on §5's not-yet-disposed list with the supervisor, unchanged. That is the whole
of what the catalog contributed to this increment, and it is proportionate: the
table is a good diagnosis of the shipped code and a bad prescription for a
product that is not being migrated.

## The interleaving, as this design produces it

The exact sequence ADR-0023 D-C named as the reason C3 was cut, written out as
this design produces it. Every step is asserted at the application level, and
step 3 is the one the whole increment exists for.

1. A: `continuity run start`. Sweeps abandoned Runs, acquires the **run lock**
   (pid A), appends `run.started`, releases the writer lock.
2. A executes a delegated worker for 112 seconds. **No writer lock is held.**
3. B: `continuity poll owner/repo` fires from a timer. It reads the tracker
   (already lockless), then acquires the **writer lock** — free — and calls
   `recordInterruptedRuns`. It sees Run R `pending`, probes the run lock: same
   host, `kill(A, 0)` succeeds. **It interrupts nothing.** It appends its Signal
   and exits 0. _In increment 21 this exited 3._
4. A appends `run.step.completed` in its own short session, and continues.
5. A appends `run.completed`, releases the writer lock, releases the run lock,
   exits 0.

**And the crash variant:** at step 2 A is killed. At step 3 the probe fails, B
records `run.interrupted` for R, reclaims the stale run lock with a warning, and
the Case is left open exactly as invariant 5 requires.

**One deviation from the trace as the brief writes it.** The run lock is acquired
**inside** the write session that appends `run.started`, after that session's
sweep, rather than between two sessions. The reason is a real race the brief's
ordering leaves open: a bystander reclaiming a stale run lock holds the writer
lock while it does so, and an acquisition outside the writer lock could
interleave with that reclamation and have its fresh lock file deleted. Acquiring
inside the session serializes every read and write of the run-lock file behind
the writer lock, so the two can never race. The ordering the brief actually cares
about is preserved exactly: the sweep runs first, then the acquisition, then the
append.

## The red-first record

The replacement pin, run against the pre-C3 code before one line of it was made
true. Five of the six assertions failed; the sixth — one trace across the Run —
passed vacuously, because before C3 a Run had exactly one session and therefore
exactly one span. That is the assertion aimed at the _sloppy_ version of C3
rather than at its absence, and it is honest to say so.

```text
 RUN  v4.1.10 /Users/fabiovitali/WebstormProjects/continuity

 ❯ packages/core/src/application.test.ts (79 tests | 5 failed | 73 skipped) 148ms
     × never holds the writer lock while a step executes 95ms
     × acquires and releases the writer lock once per transition 13ms
     × holds one run lock across the whole Run, acquired once and released last 10ms
     × leaves a pending Run alone while its run lock is live 10ms
     × records a pending Run interrupted when no run lock is live, and reclaims the file 9ms

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 5 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  packages/core/src/application.test.ts > no long work under the writer lock, and a run lock that carries the Run > never holds the writer lock while a step executes
AssertionError: expected [ { …(2) }, …(7) ] to deeply equal []

- Expected
+ Received

- []
+ [
+   {
+     "executor": "publication-read-back",
+     "writerLockHeld": true,
+   },
+   {
+     "executor": "worker",
+     "writerLockHeld": true,
+   },
+   {
+     "executor": "workspace-commit",
+     "writerLockHeld": true,
+   },
+   {
+     "executor": "command",
+     "writerLockHeld": true,
+   },
+   {
+     "executor": "check",
+     "writerLockHeld": true,
+   },
+   {
+     "executor": "publication-push",
+     "writerLockHeld": true,
+   },
+   {
+     "executor": "publication-read-back",
+     "writerLockHeld": true,
+   },
+   {
+     "executor": "publication-pull-request",
+     "writerLockHeld": true,
+   },
+ ]

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/5]⎯

 FAIL  packages/core/src/application.test.ts > no long work under the writer lock, and a run lock that carries the Run > acquires and releases the writer lock once per transition
AssertionError: expected 4 to be greater than 4

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[2/5]⎯

 FAIL  packages/core/src/application.test.ts > no long work under the writer lock, and a run lock that carries the Run > holds one run lock across the whole Run, acquired once and released last
AssertionError: expected [ false, false, false, false, false ] to deeply equal [ true, true, true, true, true ]

- Expected
+ Received

  [
-   true,
-   true,
-   true,
-   true,
-   true,
+   false,
+   false,
+   false,
+   false,
+   false,
  ]

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[3/5]⎯

 FAIL  packages/core/src/application.test.ts > no long work under the writer lock, and a run lock that carries the Run > leaves a pending Run alone while its run lock is live
AssertionError: expected true to be false // Object.is equality

- Expected
+ Received

- false
+ true

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[4/5]⎯

 FAIL  packages/core/src/application.test.ts > no long work under the writer lock, and a run lock that carries the Run > records a pending Run interrupted when no run lock is live, and reclaims the file
AssertionError: expected [] to have a length of 1 but got +0

- Expected
+ Received

- 1
+ 0

⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[5/5]⎯


 Test Files  1 failed (1)
      Tests  5 failed | 1 passed | 73 skipped (79)
```

The first failure is the whole of C3 said as data: the worker, the declared
command, the Check evaluator, the candidate commit, the push, the read-back and
the pull request all ran with `writerLockHeld: true`.

## Consequences

_Recorded at checkpoint 8._

## Deviations from the handoff

_Recorded at checkpoint 8._
