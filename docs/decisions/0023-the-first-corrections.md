# ADR-0023: The First Corrections to the Product's Own Code

- Status: **Accepted** (2026-07-27, Fabio's go on the increment-15 closing report)
- Date: 2026-07-26
- Scope: increment 15 — the first correction increment. Two places in the
  shipped code where the record could say more than happened are repaired
  (a timeout that signals only the direct child; an accepted Project
  Profile written without atomicity or durability), the premise of a third
  proposed correction is pinned by a test rather than broken, the seventh
  recorded run proves the first correction on the real Nestfolio path, and
  two specification documents enter the repository as Review Drafts.
- Supersedes nothing. Extends ADR-0022 (committed run history), whose
  increment-15 candidate list this record disposes of.

## What is adopted as runtime behaviour, and what is adopted as direction

This distinction is the spine of this record, and blurring it would be the
single easiest way to make this increment dishonest:

- **Adopted as runtime behaviour: C7 and C6a, and nothing else.** Two
  functions changed — `ChildProcessCommandRunner.run` in
  `packages/runtime/src/command-executor.ts` and `JsonProfileStore.write`
  in `packages/storage/src/profile.ts`.
- **Adopted as direction:** the core spec (`docs/product/continuity-core-spec.md`)
  as this repository's Review Draft direction document, and the refactor
  spec (`docs/reference/continuity-refactor-spec.md`) as its reference
  catalog. This governs **planning** — which mechanism is consulted, and
  when — and authorizes **no implementation whatsoever**.
- **Not adopted, and needing its own product decision before one line is
  built toward it:** the core spec's §6 destination, "Flow 1", whose step 3
  has **Continuity itself pushing a candidate branch and opening a pull
  request**. That is a change to what the product does with the world, not
  to how it records things. It must arrive as its own increment and its own
  ADR. It is the single largest thing in the entered documents, and nothing
  in this increment authorizes any part of it.

## Context

Product code had not changed since increment 11. Three increments of harness,
consumer and record work — the declared boundary, real adoption, the acceptance
half, committed run history — left `packages/` and `apps/` alone, and that is a
good sign about the product's shape. It is also how two places in the shipped
code went three increments without being looked at.

Two documents produced after increment 14 looked at them.
`continuity-refactor-spec.md` is a completed-product specification derived from a
Factory comparison (ten refactors R1–R10). `continuity-core-spec.md` is the
simplicity answer to it: eight nouns, five invariants, eighteen deferrals behind
named triggers, thirteen deletions, and a §5 list of eight course corrections
C1–C8 verified against this repository's baseline code. Three of those eight are
not defenses against an absent future at all — they are fixes to something the
shipped code gets wrong **today**, on the real path, on one machine, with one
user, with no adversary anywhere. This increment took two of them, cut the third
for a reason the code itself supplies, and filed the remaining five as one format
revision.

That is the whole increment. It builds nothing else.

## Decision

### D-A. C7: a timeout terminates the process tree, not the process

**The defect, re-verified before it was fixed.**
`packages/runtime/src/command-executor.ts:99-113` at `cae26ff` called
`spawn(...)` with no `detached`, then `child.kill('SIGTERM')` and, after the
grace period, `child.kill('SIGKILL')` — on the direct child alone.
Grandchildren were never signalled. Every real consumer command is a package
script that spawns its own children, so a timeout left them running while the
Run record said the command was terminated and the step failed with
`step-timeout`. That is the product saying something that is not what happened,
which is what invariant 3 exists to refuse.

**What changed.** `ChildProcessCommandRunner.run` now spawns the child
`detached` on every platform but Windows, so the command leads its own process
group, and a timeout signals the **group** (`process.kill(-pid, signal)`) rather
than the process. The escalation shape is unchanged — SIGTERM, then SIGKILL
after `killGraceMs`, whose default stays 5000 ms. **The bounds are untouched**:
120 s timeout, 1 MiB output cap, three-variable env allowlist, argv verbatim,
`shell: false`. This changed how a bound is enforced, never the bound itself.
No JSON schema changed, no persisted field was added, no dependency was added.

**The honesty rule, honoured.** Where the process tree cannot be signalled as a
unit — Windows, or a host that refuses the group signal — the executor falls
back to signalling the direct child exactly as before, and the record claims
nothing more. No new outcome vocabulary was invented for it; this paragraph is
the statement of the limitation. Two further mechanical facts belong here: a
descendant that leaves the group by calling `setsid` itself is outside what a
group signal can reach, and `detached` also means a hard crash of the Continuity
process no longer leaves the command in the parent's terminal process group.
Neither is a regression against `cae26ff` — a plain child was never killed by
parent death either — but both are limits of the mechanism, stated rather than
papered over.

**Resolving rather than waiting.** A survivor that outlives the hard kill would
previously have held the piped stdio open and the executor's promise would never
have settled, because it resolved only on `close`. The executor now also records
`exit`, and one second after the hard kill it resolves from what it has. A
terminated command is reported as terminated even when something it started
refused to die.

**The red-first record.** The new test in
`packages/runtime/src/runtime.test.ts` — "terminates the whole process tree a
timed-out command started, and does not wait on a survivor" — writes two small
scripts into the command's own working directory: a parent that spawns a
grandchild with `stdio: "inherit"` (so the grandchild holds this command's
stdout and stderr pipes) and then sleeps 30 s, and a grandchild that writes a
marker file 3 s in and then sleeps 30 s. The command's declared timeout is 1 s
and `killGraceMs` is 200 ms. The test asserts both halves: that `run()` resolved
with `timedOut: true` inside 8 s, and that the marker the grandchild would have
written after the deadline is absent.

Run against the **unmodified** executor, it failed. Verbatim:

```text
 ❯ packages/runtime/src/runtime.test.ts (54 tests | 1 failed | 53 skipped) 8019ms
     × terminates the whole process tree a timed-out command started, and does not wait on a survivor 8018ms

 FAIL  packages/runtime/src/runtime.test.ts > the command executor > terminates the whole process tree a timed-out command started, and does not wait on a survivor
Error: run() did not resolve within 8000ms: a surviving grandchild still holds the piped stdio open.
 ❯ Timeout._onTimeout packages/runtime/src/runtime.test.ts:537:15
```

That failure aborted the test at its first half, so the second half was measured
separately, by a throwaway driver in the session scratchpad (never in this
repository) that reproduced the unmodified spawn-and-kill exactly — no
`detached`, `child.kill` only — against the same two scripts. Its output,
verbatim: `marker present after the deadline: true`. Both halves were red.

After the fix the whole file is green: **54 tests passed**, and the file's total
runtime fell from 8.33 s to 5.98 s because the timed-out command now resolves at
about 1.2 s instead of hitting the 8 s bound.

**No product surface needed new wording, checked again after the fix.**
`README.md`, `docs/product/` and `docs/architecture/` contain no mention of
timeout, termination, SIGTERM, SIGKILL, or a process tree — the only description
of the executor's bounds lives in the operating contract's phase sections and in
ADRs 0010, 0018, 0019 and 0022, none of which describes what a timeout does to
what the command started. So nothing was rewritten, and this sentence records
that the check was made rather than assumed.

**No new consumer scenario and no new demo scenario.** C7 changes the behaviour
of an existing seam and adds no public surface. Scenarios a–l and demo scenarios
A–M stayed byte-untouched, and their staying green is this increment's
regression proof. The real-path proof is D-F.

### D-B. C6a: the accepted Profile reaches disk durably

**The defect, re-verified before it was fixed.**
`acceptProfileProposal` (`packages/core/src/application/onboarding.ts:249-259`
at `cae26ff`) appends `profile.accepted` carrying the Profile's digest and
**then** calls `ports.profiles.write(profile)`, which was a plain `writeFile`
(`packages/storage/src/profile.ts:54-66`) — no temporary file, no rename, no
fsync. A crash between the two, or a `writeFile` that truncated and then failed,
left an accepted digest that no artifact ever matched, and the very next command
refused with `profileDriftError`: _"The Project Profile has changed since it was
accepted … Restore the accepted bytes."_ The product accusing the user of the
product's own half-finished write.

**What changed.** `JsonProfileStore.write` now writes the replacement to a
temporary file **in the target's own directory** (a rename is only atomic within
one filesystem), `fsync`s it, and renames it over the target. On any failure the
temporary is removed and a `PersistenceError` is raised saying the profile was
not replaced and the previously accepted bytes are unchanged. After the rename
the containing directory is `fsync`ed best-effort, so the rename itself survives
a power loss where the platform permits it; a refusal there changes nothing
about the bytes already synchronised into the file.

**The ordering is unchanged and is right.** Product truth (`profile.accepted`)
is still persisted before the configuration it authorizes, and the two are still
not one transaction: a profile on disk with no accepted Decision behind it would
be exactly the silent configuration change invariant 8 forbids.

**Scope, deliberately narrow, stated on the record.** The Project Profile store
only. Out of scope and untouched: evidence payloads
(`packages/storage/src/evidence.ts` — optional/local by the state contract, and
never authoritative), the consumer answers file
(`packages/storage/src/workspace.ts` — an explicit, consumer-invoked write), and
the write-if-absent `.gitignore` (its `wx` flag has been pinned by the chain
since increment 11). The ledger already appends with one buffered write plus
`fsync` (`ledger.ts:106-112`) and was not touched.

**Not taken, and this matters.** C6's second half — recording the Profile's
canonical bytes in the acceptance event so the artifact is _reconstructible_
rather than merely detectable — is a schema change and rides the filed format
revision (D-D). **That is the half that actually closes the window.** What
landed narrows it: the file is now replaced whole, so the reachable failure is
no longer "an accepted digest with a truncated file beside it" but "an accepted
digest with the _previous_ profile beside it", which the drift refusal reports
correctly and whose remedy is a rescan. Pretending otherwise would be an
over-claim.

**The red-first record.** Two tests in `packages/storage/src/storage.test.ts`,
both run against the unmodified store first.

_Test 1, atomicity_ — "never lets a reader observe a partial or missing Project
Profile during a rewrite". It writes a profile large enough to have an
observable window (4,000 facts, 1,028,531 bytes; every revision serializes to
the same length, so the target's size is a complete/incomplete oracle), then
samples the target's size from the same event loop while twenty rewrites run.
The determinism problem the handoff anticipated did not arise and no structural
substitute was needed: against the unmodified store the reader saw three
distinct sizes where only one was ever an accepted document. Verbatim:

```text
 FAIL  packages/storage/src/storage.test.ts > reviewed Project Profile > never lets a reader observe a partial or missing Project Profile during a rewrite
AssertionError: expected [ +0, 524288, 1028531 ] to deeply equal [ 1028531 ]

- Expected
+ Received

  [
+   0,
+   524288,
    1028531,
  ]
```

Zero is the file truncated to nothing by `open(…, 'w')`; 524,288 is a half-written
512 KiB; 1,028,531 is the only size that was ever a document anyone accepted.

_Test 2, a failed write leaves the previous acceptance intact_ — the target's
directory is made non-writable, so the replacement cannot be created beside it,
and the test asserts that the write is refused, that the bytes on disk are the
previously accepted ones, and that they still hash — by the acceptance recipe,
`sha256(canonicalJson(toRecord(profile)))` — to the digest the acceptance
recorded. Against the unmodified store the write did not fail at all: it opened
the existing target directly and replaced it. Verbatim:

```text
 FAIL  packages/storage/src/storage.test.ts > reviewed Project Profile > leaves the previously accepted profile intact when its replacement cannot be written
AssertionError: promise resolved "undefined" instead of rejecting

- Expected:
Error {
  "message": "rejected promise",
}

+ Received:
undefined
```

The test also asserts that no temporary artifact is left in the directory after
the failure, and it returns early rather than passing vacuously if it is ever run
as root, where the permission it relies on would be bypassed.

After the fix the whole storage file is green: **23 tests passed**.

### D-C. C3 is cut, and its premise is pinned instead

**The finding.** C3 as the core spec stated it — "keep the transitions exactly
as they are, release the lock between them" — is wrong as stated, and the code
says why. `recordInterruptedRuns`
(`packages/core/src/application/context.ts:115-130`) marks **every** Run whose
status is `running` as interrupted, and its justification, in the code's own
words, is that "a Run left `running` while no process holds the lock belonged to
a process that is gone." That inference is sound only because the lock is held
for the whole Run: `withWriteSession` acquires it (`context.ts:153`) and
`startRunCommand` runs the entire Procedure inside that one session
(`runs.ts:232`). Release the lock between transitions and a second `continuity`
invocation acquires it, sees a Run that is genuinely executing, and records it
as interrupted — corrupting the record of a live Run, which is worse than the
constraint C3 removes.

**Decision: C3 is not adopted in any form this increment**, for three reasons:

1. It trades a constraint that has never bitten for a corruption that can.
2. Making it sound needs evidence of process liveness that survives lock
   release. The lock file already carries pid, host and a `kill(pid, 0)` probe
   (`packages/storage/src/lock.ts:26-33, 79-84, 134`) — but that evidence _is_
   the lock, and releasing the lock takes it with it. Moving it onto the Run
   record means a new persisted field in `run.schema.json` (the filed format
   revision, D-D), and a persisted pid is _weaker_ evidence than a lock file: it
   outlives the process and is subject to pid reuse. Closing that gap is a
   lease, which is the supervisor — deferral entry 2, whose trigger has not
   fired.
3. C3's present benefit is zero. Entry 2's own observed trigger — a user blocked
   by the lock during a real run — has not fired in fifteen increments. Its only
   justification is as foundation for the delegated-run loop (entry 4), an
   owner-fireable product decision that has not been made.

**C3 is therefore filed with entry 4, not entry 2.** It lands _with_ the first
delegated-run increment, where detached execution makes a liveness marker
meaningful and where a schema revision is happening anyway. Filing it against
the supervisor would bury it behind a trigger that will never fire. The core
spec's §5 now says exactly this, in place (D-E).

**What landed instead: the premise, pinned.** One test in
`packages/core/src/application.test.ts` — "holds the lock from run.started to
the transition that ends the Run" — asserts that the writer lock is held across
the **entire** Run: at the append of `run.started`, at every append between, and
at the append of the transition that completes or fails it; that the release
count is identical at both ends, so the lock was never released and re-acquired
between them; that the Run's session acquired `continuity.run.start` exactly
once; and that it released it last. It needed one new test double — `RecordingLock`
in `packages/core/src/test-doubles.ts`, and a `lock` entry in
`TestPortsOverrides`, because the application doubles composed a `NoopLock` that
remembers only counts — plus a ledger wrapper local to the test that stamps
every append with whether the lock was held at that moment. **No product code
changed at this checkpoint.**

**The pin was proven falsifiable, not merely asserted.** `withWriteSession` was
temporarily patched to release and re-acquire the lock around every append —
literally C3's "release the lock between them" — the test was run, and it failed:

```text
 FAIL  packages/core/src/application.test.ts > the interruption rule rests on the writer lock being held for the whole Run > holds the lock from run.started to the transition that ends the Run
AssertionError: expected 11 to be 8 // Object.is equality

- Expected
+ Received

- 8
+ 11
```

Three releases between `run.started` and `run.completed` where there must be
none. The patch was reverted immediately and the working tree verified clean; it
exists nowhere in this repository's history.

### D-D. The format revision does not start here, and fact eleven stays absolute

**C1, C2, C4, C5, C6b and C8 are one format revision to an append-only file, and
none of it started here.** They are filed together as one later increment:

- **C1** — make the ledger's persisted unit the transition rather than the
  event, so tail truncation is transition-atomic by construction. Today one
  transition is serialized into one buffer, one append and one `fsync`
  (`ledger.ts:93-125`), but `#replay` drops only an _incomplete final line_ and
  every complete line decodes independently (`ledger.ts:156-198`), so a torn
  write can half-apply a transition.
- **C2** — split `Case.stage` into acceptance and lifecycle, and `Run.status`
  into execution outcome and verification outcome. Both are one enum today
  (`packages/contracts/src/runtime/generated/records.ts:219, 324`).
- **C4** — record the source revision a Run ran against. `run.schema.json` pins
  `procedure_digest` and `resolved_checks` and nothing about the tree.
- **C5** — `signal.accepted` → `signal.captured`, and the `agent` executor →
  `inference`. Both names are exactly as described
  (`event-envelope.schema.json:38`; `runs.ts:418`).
- **C6b** — record the Profile's canonical bytes in the acceptance event, so the
  accepted artifact is reconstructible rather than merely detectable.
- **C8** — how that revision lands: the conversion of both committed ledgers,
  and teaching self-hosting fact eleven its seam.

**The deadline, stated honestly.** These are cheap only while both committed
ledgers are owned and unpushed — this repository's and Nestfolio's. **A consumer
not owned by us committing a ledger is the event that turns this from a
conversion of two owned files into a migration project.** That event has not
happened, and it is the thing to watch.

**Fact eleven stays absolute — no epoch-awareness.** The brief asked whether to
teach self-hosting fact eleven now that prefix-continuity holds _within a format
epoch_, before any format change exists to break it. It is not prudent
sequencing, for two reasons that belong on the record so the increment that lands
C1 inherits them rather than re-deriving them:

- There is no second epoch, so the clause has no observable effect today — a
  mechanism defending an event that has not happened.
- It strictly **weakens** the strongest fact this repository has. Today the fact
  is "every committed revision is a byte-prefix of its successor." Adding "within
  an epoch" makes the fact satisfiable by declaring an epoch. Adding the escape
  hatch before it is needed is a bad trade at any price, and C8 already names
  teaching the fact its seam as work belonging to the increment that lands the
  revision.

### D-E. Both documents enter the repository, at Review Draft

**Decided by Fabio, live, 2026-07-26**, overriding the design session's first
recommendation to leave both documents outside the repository. His objection is
on the record and was correct: the corrections were agreed across several
sessions, and a document that governs nothing from a scratch directory is a note,
not a proposal. The repository already answers the question —
`docs/product/vision.md`, `docs/product/concept-model.md` and
`docs/architecture/target-architecture.md` have all been Review Drafts in `docs/`
since Stage 0, and the operating contract defines that status precisely.

What landed:

- **`docs/product/continuity-core-spec.md`** — the direction document. Its
  deferral ledger (eighteen mechanisms, each behind a named observable trigger)
  is now citable by every future increment, which is the point: nothing deferred
  is forgotten, and nothing deferred returns without its trigger firing.
- **`docs/reference/continuity-refactor-spec.md`** — the reference catalog it was
  demoted to. It travels because the ledger cites it eighteen times by section
  number; left outside, every one of those citations would dangle the day a
  trigger fired. Its header says in its first lines that it is **not** the plan of
  record.

Content was carried across unchanged except for the status headers, the §5
correction below, and the two cross-reference notes. `docs/reference/` is a new
directory. Both files were reformatted by `pnpm format` on entry (`.prettierignore`
does not exclude `docs/`); no ledger cites either file's digest, so the byte change
is harmless, and it is part of the entry commit so the diff is one move.

**The §5 correction, recorded so the edit is a decision and not a quiet rewrite.**
§5's statement of C3 — "keep the transitions exactly as they are, release the lock
between them" — is wrong as written, for the reason D-C establishes in the code.
Three edits were made, all inside §5:

1. the C3 paragraph itself was replaced with one that states the interruption
   rule's dependency on the lock, explains why releasing it corrupts the record of
   a live Run, and files C3 with **entry 4** (the delegated-run loop) rather than
   entry 2 (the supervisor);
2. §5's opening sentence, which listed C3 among "a fix to something the shipped
   code gets wrong today", now names C6a and C7 there and points C3 at its own
   entry;
3. §5's closing sequencing sentence, which said C3 "can land first, on their own",
   now says C7 and C6's first half landed first in increment 15 and that C3 was
   cut there and filed.

Nothing else in either document was corrected. In particular **§6 step 4 of the
core spec still reads as though C3 had landed** ("course-correction C3 already
moves every long-running thing outside the writer lock"). That sentence is in §6,
outside the authorized correction, and it stands as written — proposed. It is
named here so the increment that lands C3 inherits the discrepancy rather than
rediscovering it.

**The two cross-reference notes.** `docs/architecture/target-architecture.md`
gained one status note at the top naming the core spec as the later read of the
same target after fourteen increments; the core spec's header gained the matching
line naming what it does and does not supersede (nothing; `vision.md`'s product
position is unchanged and the core spec restates it; §6's "Flow 1" is not
adopted). `target-architecture.md` was **not** rewritten and nothing below its
note changed.

**Differences between the two, filed rather than resolved.** Reading both in full
before entry surfaced four, none of them load-bearing:

1. **The CloudEvents Signal envelope.** `target-architecture.md` says "Signal
   ingress uses a CloudEvents 1.0-compatible envelope", the operating contract's
   durable section restates it, and ADR-0003 decided it — and it is **shipped**
   (`packages/contracts/schemas/signal.schema.json`, read by
   `packages/core/src/application/signals.ts`, validated in the fixture suite).
   The core spec's §8 deletion list deletes "CloudEvents observation envelope
   (§11.4)". The citation is precise and the two do not collide: catalog §11.4
   proposes a _second_, connector-delivery observation envelope that does not
   exist; the shipped Signal envelope is untouched and remains what ADR-0003, the
   contract, and `target-architecture.md` name. The deletion's rationale sentence
   reads more broadly than its citation, which is why it is recorded here.
2. **SQLite.** `target-architecture.md` names SQLite as the local read model; the
   core spec's entry 18 defers it behind an observed trigger (replay time becomes
   noticeable on real history). This is not a new conflict: ADR-0009 already
   recorded the deviation, and both documents agree SQLite is never authority.
3. **HTTP/SSE/MCP and a runtime-backed Studio.** `target-architecture.md`
   describes them as target surfaces; the core spec's entries 11 and 12 defer them
   behind named triggers. A deferral with a trigger is not a deletion of a target.
4. **Where accepted state lives.** The core spec (§4.1) and
   `target-architecture.md` **agree**: the append-only ledger in the consumer's
   `.continuity/` is authoritative portable truth. It is the _catalog_ (R1, §6)
   that proposes replacing it with a private bare-Git state channel — which is
   exactly why the catalog enters as a reference behind entry 1's trigger and not
   as the plan of record.

**One observation about the core spec's own prose, recorded rather than edited.**
§4.2 says a long run "may execute as a detached process that reports its outcome
back through a normal command", and entry 2's stand-in column repeats it. No
detached execution exists today, and none is authorized: every Run executes
synchronously inside `withWriteSession`. The sentence is permissive rather than a
report, and it sits in a document that is Proposed direction, so it was not
edited — but it is the closest either document comes to describing runtime
behaviour that does not exist, and a reader should not take it as a report.

### D-F. The seventh recorded run: C7 meets a real package script

**Why it was justified, precisely.** C7 changes how _every_ consumer command is
spawned — detached from the parent's process group, with stdio still piped and
output still capped. Nestfolio's declared command
(`pnpm run --silent test:continuity-level1:tap`) is a real package script that
spawns its own children, and it is the only place in the chain where the spawn
change meets that. The _kill_ half is proven hermetically in D-A; the _spawn_
half is proven here. This was not a ceremonial re-run.

`CONTINUITY_REAL_CONSUMER=1 CONTINUITY_REAL_CONSUMER_ROOT=~/WebstormProjects/nestfolio pnpm test:real-consumer`,
run once on 2026-07-27 — both standard variables set explicitly at the keyboard,
**the capture variable deliberately unset** (confirmed unset before the run), after
D-A and D-B were green. No model was invoked and nothing was spent.

- Source at the run: HEAD `5f986a698842a8d274e9fd2b94c8fa87afdff8f9` (the
  run-history commit), working tree clean, **3,749 tracked files**, pnpm 10.30.3
  on PATH. The ignored `.env` was present at the source and structurally absent
  from the tracked-bytes copy.
- The foreign `.continuity/` rode along in the tracked bytes as **41 files**, all
  digested before Continuity ran; the committed ledger's **40 committed events** —
  acceptance plus the fifth run's history — were the prefix every per-run event
  had to append after.
- **The runner performed no acceptance act and played no hand.** The bound test
  command was read from the consumer's committed profile. The rescan preview
  reported: **the committed acceptance is current — the rescan proposes no
  change.**
- **The Signal was deduplicated** against the committed run-5 signal, yielding
  `sig-60edb057dfb1` and recording `signal.deduplicated` — invariant 3 again on
  the real path, now over the runner's taught arc rather than crashing it.
- The real declared level-1 suite exited 0 through the **newly detached spawn**,
  and the test Check judged all 14 declared assertions on the TAP evidence:
  **14 of 14 passed. The Case is verified**, per assertion. Run
  `run-0bd9b6d09206`, evidence digest `sha256:6ac3c02946f18017…`.
- Coexistence, in its two-class form: **40/40 foreign files byte-identical**, and
  the committed ledger **still the byte-exact prefix of the post-run ledger, 36
  events appended, `seq` continuing without a gap from event 40**. Git status in
  the copy reported exactly one modified tracked path:
  `.continuity/ledger/events.jsonl`.
- Source after: HEAD unchanged, working tree exactly as it was. The machinery
  reported no deviation; **the runner exited 0**.

**What this proves that D-A cannot.** The hermetic test proves the kill half on
scripts this repository wrote. This run proves the spawn half on a real package
script: `pnpm` in a detached process group, its own children beneath it, stdio
still piped, output still capped, the suite's TAP still read in full and judged
per assertion. Nothing about the command's observable behaviour changed —
which, for a correction to how a bound is enforced, is exactly the result to
want.

**Its suffix evaporated, deliberately.** Nothing was committed: ADR-0022 settled
that the owner's choice is per-run, and a non-committing run is the standing
proof that the default did not move. **Nestfolio ended this increment exactly
where it began: HEAD `5f986a69`, working tree clean, 3,749 tracked files, four
unpushed commits, not one byte changed** — verified read-only after the run.

### D-G. Self-hosting: eleven facts, a twelfth deliberately declined

**Eleven facts, unchanged.** The self-host tooling derived the increment from the
operating contract's phase heading and the ADR at increment + 8 → increment 15 /
ADR-0023, with no constant change anywhere in `tools/self-host/`. `pnpm test:tap`
published eleven facts throughout this increment.

**A twelfth fact was deliberately declined, and the reason is recorded.**
Increment 15's changes are behavioural corrections to product code, proven by
falsifiable tests at the exact seams they fix — a process group that is
terminated, a file that is replaced whole, a lock that stays held. None of them
is a decidable property of this repository's _committed records_, which is what a
self-hosting fact reads. A fact invented to reach twelve would have been about
documentation hygiene (that two Review Drafts carry status headers, say), not
about this increment. Increment 13 declined one, increment 14 earned one; this is
the third deliberate choice, and stating it plainly is the point. The fact count
is not a score.

**This repository's own increment-15 Case:** committed proposal
`.continuity/cases/increment-15.case.json` (eleven conditions, the same eleven
facts, reading ADR-0023 and the phase heading), opened with `case open --from`,
accepted with the human-floor Decision, and run on the already-accepted
`project.increment-is-complete@1.0.0` — the Procedure's bytes and digest
untouched, exactly as the fact count grew across increments 6→8→14. Records
committed.

## The re-verified evidence

The core spec's own method is that a claim about the code is worth exactly what
its verification is worth. Every §5 claim this increment relies on was
re-verified line by line against `cae26ff` **before anything changed**, because a
fix for a defect that is not there is a regression. All seven held:

| Claim                                               | Where                                                                                                    | What was there                                                                                                                                                                    |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C7 — a timeout kills the child only                 | `packages/runtime/src/command-executor.ts:99-113`                                                        | `spawn(...)` without `detached`; `child.kill('SIGTERM')` then `child.kill('SIGKILL')` on the direct child. Grandchildren never signalled.                                         |
| C6a — the accepted Profile is not written durably   | `packages/core/src/application/onboarding.ts:249-259`, `packages/storage/src/profile.ts:54-66`           | `session.apply(acceptProfile(...))` carrying the digest, **then** `ports.profiles.write(profile)` as a plain `writeFile` — no temp, no rename, no fsync.                          |
| C3's premise — the interruption rule needs the lock | `packages/core/src/application/context.ts:110-130, 146-184`, `packages/core/src/application/runs.ts:232` | `withWriteSession` acquires the lock, then `recordInterruptedRuns` marks **every** `running` Run interrupted; `startRunCommand` runs the whole Procedure inside that one session. |
| C1 — the ledger's atomic unit is the line           | `packages/storage/src/ledger.ts:93-125, 156-198`                                                         | One buffer, one append, one `fsync`; but `#replay` drops only an incomplete final line and every complete line decodes independently.                                             |
| C2 — Case stage and Run status are each one enum    | `packages/contracts/src/runtime/generated/records.ts:219, 324`                                           | `stage: 'proposed' \| 'ready' \| 'running' \| 'complete' \| 'blocked'`; `status: 'running' \| 'complete' \| 'failed' \| 'interrupted'`.                                           |
| C4 — no Run names its source revision               | `packages/contracts/schemas/run.schema.json`                                                             | The record pins `procedure_digest` and `resolved_checks`; no field for the state of the tree the Run targeted.                                                                    |
| C5 — `signal.accepted`, `agent`                     | `packages/contracts/schemas/event-envelope.schema.json:38`, `packages/core/src/application/runs.ts:418`  | Both names exactly as described.                                                                                                                                                  |

Two further facts, load-bearing above and re-verified with them: **no product
surface describes what a timeout does** (`README.md`, `docs/product/`,
`docs/architecture/` say nothing about termination — checked again after the fix
landed, and recorded in D-A), and **the lock file already carries process
liveness** (`packages/storage/src/lock.ts:26-33, 79-84, 134`: pid, host, and a
`kill(pid, 0)` probe), which is why D-C cuts C3 rather than reshaping it.

## The red-first records

All three new falsifiable tests were run against the unmodified code first, and
none of them was green there — which is the only thing that makes them evidence
rather than decoration. The failures are recorded verbatim in D-A (the process
tree, both halves), D-B (atomicity, and the failed write that replaced the
accepted bytes anyway) and D-C (the lock premise, against a temporary simulation
of C3 that was reverted immediately).

## The seventh recorded run (D-F, recorded verbatim)

Recorded in D-F above, the moment it happened, with Nestfolio's state verified
read-only before and after: HEAD `5f986a698842a8d274e9fd2b94c8fa87afdff8f9`,
working tree clean, 3,749 tracked files, four unpushed commits, both before the
run and after it. Nothing in that repository changed, and nothing was pushed,
tagged, or opened as a pull request in either repository.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this session's.
On the record:

1. **The executor resolves from `exit` one second after the hard kill.** The
   handoff required that the promise resolve "rather than waiting on a
   grandchild that still holds the piped stdio open". Terminating the process
   group achieves that on POSIX by itself, since the survivor dies. The bounded
   settle is what makes the requirement true on the fallback path too — Windows,
   a refused group signal, or a descendant that called `setsid` — and it costs
   one timer. `STDIO_SETTLE_MS` is 1000 ms and is not a declared bound.
2. **A failed Profile write now raises `PersistenceError` rather than the raw
   filesystem error**, saying the profile was not replaced and the previously
   accepted bytes are unchanged. The handoff fixed the outcome, not the error
   type; this is the honest report of that outcome, and `PersistenceError` was
   already the type this store raises for a profile it refuses to write.
3. **Test 1's atomicity assertion samples file size, not parsed content.** The
   handoff allowed a structural substitute if the sampling could not be made
   deterministic. It could: every revision serializes to the same byte length, so
   any other size is an incomplete document, and `statSync` is cheap enough to
   sample hundreds of times across twenty rewrites. Against the unmodified store
   the reader saw two incomplete sizes; the substitute was not needed and was not
   taken.
4. **Two in-§5 cross-references to C3 were corrected alongside its paragraph.**
   The handoff authorized "one short paragraph"; leaving the two sentences that
   listed C3 among the corrections landing first would have left §5 contradicting
   its own corrected entry. Both edits are itemized in D-E.
5. **The lock premise needed one addition to the shared test doubles** —
   `RecordingLock` and a `lock` entry in `TestPortsOverrides` — because
   `createTestPorts` hard-coded `NoopLock`. The handoff left the double's shape
   to this session; the ledger wrapper that stamps each append with the lock's
   state stayed local to the test.
6. **Checkpoint 6 landed as two green commits** — the ADR and the Case proposal
   first, then the Case records — the increment-13/14 precedent the handoff
   allows: the increment Case's own nothing-uncommitted-outside-`.continuity`
   fact requires the ADR committed before the Run that judges it can go green.

## Consequences

### Positive

- **The record stops being able to say two things that were not true.** A
  timeout now terminates what the command started, so "the command was
  terminated" means it. An acceptance now leaves either the whole new profile or
  the whole old one on disk, so the drift refusal stops being reachable by the
  product's own half-finished write. Invariant 8's enforcement — reviewed
  configuration takes its authority from the recorded Decision, and drift is
  refused — became durable rather than best-effort, with the state contract's
  ordering (product truth before the configuration it authorizes) preserved
  intact.
- **The correction was proven on the real path, not only hermetically.** The
  seventh recorded run put a real package script through the newly detached spawn
  and changed nothing observable about it: 14/14 verified, 40/40 foreign files
  byte-identical, exit 0.
- **A wrong correction was caught before it shipped.** C3 read as the smallest of
  the three and was the one that would have corrupted the record of a live Run.
  What made the difference was re-verifying the claim in the code instead of
  trusting the document — and the outcome is now a test that makes the mistake
  loud for whoever attempts it next.
- **Two documents that governed nothing now govern planning.** The deferral
  ledger's eighteen triggers are citable, the catalog's eighteen section
  references resolve, and the distinction between adopted-as-direction and
  adopted-as-runtime is written where the next session will read it.
- **Scenarios a–l and demos A–M stayed byte-untouched and green.** That is not an
  absence of work: it is the regression proof that two internal corrections
  changed no public behaviour.

### Costs and risks

- **C6a narrows the window; C6b closes it.** A crash between `profile.accepted`
  and the file still leaves an accepted digest whose artifact is the _previous_
  profile, and the next command still refuses with drift — correctly now, and
  with a rescan as the remedy, but it refuses. The half that makes the artifact
  reconstructible is a schema change and rides the filed format revision.
- **`detached` is a real behavioural change to every spawn**, not only to the
  timeout path. Nothing observed differed — the hermetic suite, the consumer
  scenarios, the demos and one real run all agree — but the command now runs
  without a controlling terminal in its own session, and a command that behaves
  differently for that reason would be discovered by a consumer, not by us.
- **The process-group mechanism has named limits**: Windows falls back, a
  `setsid` descendant escapes, and the one-second settle means a truly
  unkillable survivor is reported as terminated after one second rather than
  never. All three are stated in D-A rather than hidden behind new vocabulary.
- **The format revision now has a deadline it did not have before.** Naming C1,
  C2, C4, C5, C6b and C8 as one increment makes the cost of waiting explicit: it
  is cheap only while both committed ledgers are owned and unpushed.
- **Two Review Drafts describing overlapping targets now sit in `docs/`.** One
  status note each way is thin reconciliation. The four differences are filed
  rather than resolved, and one sentence in the core spec's §6 still reads as
  though C3 had landed.

## Review prompts

- Should `docs/architecture/target-architecture.md` eventually be superseded by
  the core spec rather than cross-referenced to it? Two Review Drafts describing
  the same target is honest today because both are proposals, but it is one
  document too many the moment either becomes the plan of record.
- The runner's arc code is still exercised only by recorded acts. (Carried from
  ADR-0022; the deferral's named trigger is stated below, in family A's disposal.)
- Should the runner's two declaration paths stay hard-coded product paths, or
  should the product grow a way for a consumer to name its definition-of-done
  files once a second real declaration exists? (Carried from ADR-0020, candidate
  2, still filed.)
- Should the ignore-file yield ever land as a field in the acceptance JSON
  record, once anything machine-readable needs to know it? (Carried from
  ADR-0019/0020/0021/0022, still open, still without weight.)

## What this increment does not demonstrate

Increment 15 invokes no model anywhere and spends nothing. **It exercises no
invariant newly**; it repairs two places where the shipped code could record what
did not happen. It does not demonstrate: the mutation-approval gate, the feedback
loop and its guards (invariant 7), Run resume, semantic scan suggestions, Context
Packs or Areas, escalation or retry, promotion or learning,
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation only.
**No unattended consumer exists:** every Signal and every Run in every ledger was
started by a human at a keyboard, and every commit in every tree was made by a
human hand. The consumer's tree carries declaration, acceptance, and its first
run's committed history, never pushed; this increment added nothing to it, and
the seventh run's evaporated suffix is one more standing proof that the default
did not move. A committed ledger records what was verified _then_, at those
digests; nothing here makes any tree's current state verified.

Two things this increment specifically does **not** prove about its own
corrections. C7 is proven on macOS only: the group-termination path has never run
on Linux or Windows in this repository, and the Windows fallback is reasoned, not
tested. And no test here proves durability against actual power loss — `fsync`
was called, and that is a different claim from having pulled the plug.

## The increment-16 candidates

Named from what this increment actually surfaced, not invented.

1. **The format revision: C1, C2, C4, C5, C6b and C8, as one increment.** This is
   the largest thing this increment filed and the only one with a deadline. It
   converts both committed ledgers once, by their owners' hands, teaches
   self-hosting fact eleven its seam (C8), and records in its own ADR what the
   append-only guarantee is scoped to and why this epoch ended. Every hour it
   waits is cheap; the hour a consumer we do not own commits a ledger, it stops
   being cheap forever.
2. **C6b alone, if the whole revision is too large.** Recording the Profile's
   canonical bytes in the acceptance event is the half that actually closes the
   acceptance window C6a only narrowed, and it is one field on one event. It
   would land the schema change without the ledger-format change — smaller, and
   honestly less coherent, since C8's conversion has to happen eventually
   regardless.
3. **A hermetic full-arc proof for the opt-in runner** (carried from ADR-0022,
   candidate 1, with its trigger now named — see family A below).
4. **The declaration paths as product surface** (carried from ADR-0020 via 0021
   and 0022): a consumer's way to name its own definition-of-done files, once a
   second real declaration makes the hard-coded pair visibly parochial. Its
   condition has still not arrived; it stays filed.
5. **Retained evidence, when a consumer needs it** (carried from ADR-0022,
   candidate 3): the committed record cites Proof whose payloads a fresh clone
   reads as `not-retained`. Condition-gated; nothing this increment saw supplied
   the condition.

**Family A's disposal, on the record.** Candidate 3 above — a hermetic full-arc
proof for the opt-in runner — is deferred again, and the event that would make it
win is now named rather than left to drift: **a second crash of the runner's arc
on designed product behaviour, or the arc growing a new branch** (a product
outcome it has never had to narrate). One crash is an incident; two is a pattern;
a new branch is a new untested path. Until then, recorded acts remain the honest
proof for a surface whose whole point is the real repository — and D-F is one more
recorded act over the fixed arc, which this time narrated the deduplication
instead of crashing on it.

**The catalog's standing exception, recorded as provenance.** The corrections
this increment adopted were found by a read of the _shipped_ code: the catalog's
baseline-hazard table, §16.2 — a ten-row audit attached to no trigger, which is
why the core spec exempts it from the catalog's demotion and says to re-read it
whenever the shipped code near one of its rows changes. Its rows not yet disposed
of are named here so none of them is quietly lost: `evidence.ts` accepts and
later reads raw paths (harmless while every path is the runtime's own — revisit
when entry 4 lets a worker name one); `projection.ts` copies whole maps per event
(entry 18's replay budget in different clothes); `lock.ts` is a PID file and not
a lease (deferred with the supervisor, entry 2); `--actor` is an unauthenticated
display claim and the product should never call it more (true at one OS user,
entry 11); and the fixture Studio's states prove nothing about a runtime (entry
12). This is provenance and the core spec's own standing exception. It is
deliberately **not** promoted to a rule in the operating contract.
