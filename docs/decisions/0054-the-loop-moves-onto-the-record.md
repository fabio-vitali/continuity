# ADR-0054: The Loop Moves onto the Record — the self-hosted loop begins

- Status: **Proposed** (2026-08-01, awaiting the increment-31 closing report)
- Date: 2026-08-01
- Scope: runtime increment 31 — the two-session development loop starts
  travelling through Continuity on this repository's own record. The
  increment's ask enters as a Signal, its design brief as an accepted
  digest-pinned Brief, its Case opens from the ask, and its verification and
  closing claims are carried by an explicitly approved Run whose inference
  answer arrives through `agent submit` — after that command's one named
  correctness gap is closed, fail-first. No product noun is added, no contract
  version is expected to move, and this repository is not published.
- Stands on **ADR-0006** (the self-hosting ladder, whose controlled-execution
  rung this increment climbs in minimal form), **ADR-0053** (the closing audit,
  whose D-F named the correctness gap and whose acceptance reopened the queue),
  **ADR-0014** (the increment's own definition of done, which this increment
  finally runs end to end on the record), and **ADR-0012** (the agent surface,
  which this increment exercises on this repository for real). None is
  re-opened.

## Context

The consolidation program `C00`–`C14` is accepted (ADR-0053 D-M, re-grounded by
its dated note of 2026-08-01), and the queue reopened with no queued
destination: every owner-fireable §7 trigger is fired and landed, §6's four
steps are landed, and a Case has travelled all of Flow 1 twice, the second time
unattended. The design brief for this increment asked one question before its
six candidates: **has Continuity reached the vision the development loop
names**, and if so, what does the loop become? All three parts of that vision —
Flow 1 end to end, a Studio that acts, the automation — have happened, and the
loop's own "Endgame" section says the two-session loop is scaffolding that
retires piece by piece in favour of the product.

The question was put to the owner on 2026-08-01, together with the six
candidates and a second question about what a "complete" Studio means. His
decisions are D-A. This record is written by the increment-31 design session,
which also marks ADR-0053 `Accepted` per the convention — a phase's own record
is accepted by the session that replaces the phase section.

## D-A. The owner's decisions of 2026-08-01, and what they select

Three decisions, in the order he gave them.

1. **The Studio does not yet replace the terminal, and the target for the arc
   that completes it is: every act except the publish grant.** Asked what
   "complete" means, he selected the target in which Studio gains Signal
   recording, Case opening, the three artefact acceptances, and Run start —
   with the publish grant staying a typed line, because its recorded trigger
   demands an authentication factor the product honestly lacks (ADR-0033).
2. **The self-hosted loop begins now, not after the Studio is complete.** His
   own words, superseding the Studio-first sequencing his first answer implied:
   _"let's start with self-hosted loop, we'll complete the Studio with
   Continuity feature."_
3. **So the Studio-completion arc is the self-hosted loop's first workload**:
   increments 32 onward complete the Studio, and each of them travels through
   Continuity — its ask a Signal, its Case on the record, its verification a
   Run — as this increment makes possible.

**Decision: runtime increment 31's subject is the beginning of the self-hosted
loop.** This is the design brief's first candidate direction ("has the vision
been reached") answered in the affirmative, with the owner's own sequencing.

## D-B. What increment 31 is: the loop's artifacts become the product's

This repository already self-hosts further than "Observe": its accepted Profile
binds a declared test command, a project-owned Procedure
(`project.increment-is-complete`) runs a command step and a declared-test Check,
and every increment since increment 6 has recorded its Case and its Run in the
committed ledger. What has **never** been on the record is the loop itself: the
ask that starts an increment, the design brief that shapes it, and the closing
claims a session makes about it all live in `~/continuity-handoffs/` and in
chat, outside the product.

Increment 31 puts them on the record, using only mechanisms the product already
has:

1. **The ask enters as a Signal.** The owner's own sentence of 2026-08-01 —
   quoted in D-A item 2 — is submitted as a Signal on this repository's record:
   genuinely his ask, in his own words, exactly as the publishing grant's
   issue rule already requires of an ask a session records anywhere else.
2. **The design brief becomes an accepted Brief.** The increment's design
   outcomes are pinned by digest through `brief accept`, the same
   reviewed-artifact mechanic every worker Brief already uses. The handoff file
   under `~/continuity-handoffs/` continues to exist — model and token
   independence still needs it — and from this increment on it is derived
   paperwork beside a record, not the record.
3. **The Case opens from the ask.** `.continuity/cases/increment-31.case.json`
   names its completion conditions exactly as increments 6 through 30 did, and
   its intended outcome names the Signal it answers.
4. **The Run carries the verification and the closing claims.** The project
   Procedure gains a next version whose steps are: the declared test command,
   an inference step answered through the `agent-submission` channel, and the
   Checks that judge both — `official.declared-test-passes` for the declared
   facts, `official.citations-are-grounded` for the closing claims, so the
   increment's closing assertions are recorded, cited, and checked against the
   declared command's own report rather than stated in chat. A changed artifact
   is a new version, never a rewrite.
5. **The acts go through public distribution.** ADR-0006 §2's own sentence —
   self-hosting "must use public distribution and the same thin `.continuity/`
   surface as another consumer" — binds here: the acts are performed with the
   packed artifact, not workspace scripts. A mechanical obstacle is recorded as
   a deviation with its reason, not silently worked around.

**What the implementing session becomes.** The architecture has said since
Stage 0 that _the coding agent is an external actor_. In this increment the
session that builds Continuity is, for the first time on this repository, also
a caller Continuity records: it submits the answer, the product stamps the
provenance, and the Run consumes what was recorded.

**What retires: nothing yet.** The Endgame retires paperwork piece by piece,
and this increment makes the record able to carry what would retire. A handoff
section is dropped only when a later session proves the record already carries
it — the same proof discipline the retirement path (development-loop.md
§"Standing decisions" 5.3) demands of a guard.

## D-C. The correctness fix: `submitAgentAnswer` joins the write session

The one open correctness item, named by ADR-0053 D-F item 3 and declined with
reasons by `C10` through `C13`: `submitAgentAnswer` re-loads the Procedure
mid-Run and takes the writer lock through `ports.lock.acquire` directly rather
than through `withWriteSession`, so it sweeps no abandoned Run and performs no
candidate collection.

**Decision: it is closed inside this increment, fail-first, as named scope** —
not through the correction slot, whose bounds require a finding surfaced by the
increment itself, but as scope this record names in advance. It belongs here
because it sits on this increment's own path: the Run this increment records
consumes an answer that command wrote. The honest post-fix sentence is the one
the architecture already uses everywhere else: a submission that finds an
abandoned Run appends **nothing beyond the sweep it was owed**. The submission
itself still appends no ledger event — a submission is consumer input, not
product truth — and that property does not move.

## D-D. The landing path exists, and what reserves it is one rule

**Corrected the same day it was written, on the owner's own objection.** The
first version of this section said this repository "has no remote" and "has
never been pushed" — repeating a sentence `development-loop.md` §2 had carried
since 2026-07-28. Both were false, and the verified state is: `origin` points
at `github.com/fabio-vitali/continuity`, a repository the owner owns, pushed
once on 2026-07-22 and stale since — a `main` that is an ancestor of every
branch here, and one increment-3 branch. The self-hosting fact is narrower
than the false sentence was and stays true: the increment branch has **no
upstream and no tag at its head**, whatever the runner would push under
`continuity/`. The false sentence in `development-loop.md` carries its own
dated correction now — gate 19's finding class, a maintained record wrong
about its own repository, surfacing once more.

**So the honest statement of the reservation:** the product's own landing path
for delegated implementation work — a candidate branch and a pull request,
under a per-Case Decision, merged by a human — is **mechanically available on
this repository today**. What stands between is one rule, not a missing
mechanism: _publishing this repository_ is carved out of the standing grant
and needs the owner's explicit request every time (development-loop.md §2).
Whether to open that path for the self-hosted loop was **put to the owner with
this correction**. The observed patch stays refused as a Run dependency
permanently (ADR-0034 D-A cut 3), and the durable candidate artifact still
exists only for publishing Procedures (ADR-0046 D-I).

**Answered the same day: the owner opened the path, standing.** The grant of
`development-loop.md` §2 now covers this repository exactly as it covers any
repository he owns — the product's own two writes, a candidate branch under
`continuity/` and a pull request, each still behind a per-Case Decision, with
the merge his; pushing the increment branch or `main`, tagging, and every
other provider write stay reserved, and the self-hosting fact stays checked.
The rule's three sites were revised with dated notes in this same commit:
`development-loop.md` §2 (the authority) and the two durable sentences in the
operating contract that carried the carve-out. **Increment 31's own scope does
not change** — it performs no provider write — and the first delegated,
publishing Run on this repository is scoped by the increment-32 design
session, which now designs the arc's implementation as work that can reach the
owner only as pull requests he merges.

## D-E. The Studio arc: destination recorded, nothing admitted

The owner's target (D-A item 1) is recorded as the arc's destination: **Studio
gains every act except the publish grant.** In ADR-0033's own cut list that
means, each with its recorded trigger: the three artefact acceptances ("the
first operator who must accept an artefact without a terminal"), Signal
recording (cut structurally — the design must keep the page from constructing a
domain payload, which is guard 15's line), Run start ("the increment in which a
resident process exists", which brings the resident process §6 step 4 already
classifies as packaging, not architecture), and whatever live-update shape
those acts prove to need. The publish grant stays a typed line; its trigger —
an authentication factor the OS user boundary does not already provide —
stands unfired and this record does not soften it.

**Nothing is admitted here.** Each act enters through its own increment's
design session, quoting its trigger in full with the observation named first,
exactly as every firing since entry 4 has been recorded. A sensible order —
acceptances first, then Signal recording, then the resident process and Run
start — is a sketch for those sessions, not a binding sequence. What this
record binds is only the destination and who chose it.

## D-F. The alternatives, declined with reasons

The design brief named six candidates and required a recorded disposition for
each.

1. **The `submitAgentAnswer` gap as the increment's subject** — absorbed as
   named scope (D-C); too small to be an increment, exactly as the brief
   suspected.
2. **The second consumer** — declined. The testbed policy is that Continuity
   self-hosts and Nestfolio is the second consumer; a third would be
   fixture-shaped and proves less than the sentence claims. This increment is
   the stronger form of the same test: the self-host consumer doing real work
   through the public artifact.
3. **Something the record cannot answer** — declined as a subject. The
   Profile-version-per-Run question is a deliberate, recorded refusal (ADR-0037
   D-R) and proposing it would re-litigate a decision; the delegation
   candidate's identity on a surface (ADR-0050 D-C) is one sentence of Studio
   work and belongs in the Studio arc, where it is hereby queued.
4. **The apparatus debt (the 41 unported drivers)** — declined as a subject;
   porting is not a product increment. Guard 19's ratchet stands, and a session
   with natural contact may port under it.
5. **The typing job (`inspectSignal`/`inspectCase`)** — declined for increment
   31, and **placed at the Studio arc's opening** on the owner's re-examination
   request of 2026-08-01: those queries are what the Studio reads, the recipe
   is `C11`'s, and it moves a public query's return type, so it takes an
   increment's discipline. It runs **before any new act is built on the
   untyped queries** — `C11`'s own lesson is that every surface built on an
   untyped document adds defaulting accessor sites that must then be
   converted, and the arc should not manufacture more of them first.
6. **Increment 30's two sentence-trades** — declined. §7 entries 1 and 18 were
   measured and are far from their thresholds; admitting either would be a
   mechanism before its need.

Also declined: **completing the Studio first and self-hosting after** — the
sequencing the owner's first answer implied and his second message replaced.
Recorded because the reversal is the decision that shaped this increment.

## D-G. What this increment does not do

No new public noun and no new mechanism beyond D-C's fix. No contract version
is expected to move — the Signal, Brief, Case, Run, recorded-answer and
grounding-Check mechanics all exist; if the implementation session finds a
contract move genuinely necessary, that is a design-level conflict and it
stops. No provider write of any kind; the standing publishing grant is not
withdrawn, and nothing here exercises it. This repository is not pushed by
this increment, and its increment branch keeps no upstream and no tag at its
head (D-D). No unattended schedule is armed. Nothing enters or
leaves the deferral ledger and no trigger's wording moves (D-E). Nothing
retires (D-B). Assertion counts are non-decreasing, and any new scenario enters
through the declarative engine.

## D-H. Invariants

This increment exercises invariants 1 through 6 on this repository's own
record, through real acts: a Case opened from a Signal that gains no authority
(1, 3), transitions only through the engine under write sessions (2), a human
Decision before the Run (4), one Run bound to exact versions (5), and
completion through declared Checks over recorded evidence rather than command
success (6). Invariant 8 is exercised only if the Procedure's next version
proves to need a Profile change, and the closing report says which way it went.
**Invariant 7 is not exercised and has never been demonstrated; no report may
present it as exercised.**
