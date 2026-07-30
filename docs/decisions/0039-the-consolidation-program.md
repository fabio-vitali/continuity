# ADR-0039: The Consolidation Program — Cadence, Boundaries, and the Two Designs It Owes Later Sessions

- Status: **Proposed** (2026-07-30, awaiting the C00 completion report)
- Date: 2026-07-30
- Scope: consolidation session `C00` — **governance and architecture only. No
  runtime schema, event, record, command, executor, exit code, reason code,
  official Check, CLI verb, flag, application command, application query or
  behaviour changes. No contract version moves. No guard is added or removed. No
  wording rule is added or removed. §7 gains no entry, loses no entry, and no
  trigger's wording is rewritten.** What it produces is a canonical description
  of what exists, the program's authority inside the repository, one adjudication
  the previous increment owed, four reconciliations, and two designs later
  sessions implement.
- Supersedes nothing. Extends ADR-0038 (the pass nobody watched start), whose
  status this record deliberately **does not move** — see D-C. Depends on
  ADR-0025 D-N (the jurisdiction split between the two architecture documents),
  ADR-0029 (the candidate branch and the grant), ADR-0030 D-B/D-D/D-E (C3 and the
  two locks), ADR-0034 D-A (what a continuation may not depend on) and D-J,
  ADR-0035 D-B (build-order step 8's three refused sources), ADR-0036 D-L, and
  ADR-0038 D-K (the unattended dispatch this record adjudicates).

## Context

Runtime increment 30 ran Flow 1 unattended for the first time. The owner then
asked, on 2026-07-30, whether isolated session-by-session development had
fragmented the architecture. A consolidated architectural review answered on two
fronts: the static core did **not** fragment, and its dynamic seams — plus
everything no increment trigger forces open — did.

The review is
[`docs/review/2026-07-30-consolidated-architectural-review.md`](../review/2026-07-30-consolidated-architectural-review.md).
What was true before this session touched anything is
[`docs/review/2026-07-30-consolidation-baseline-inventory.md`](../review/2026-07-30-consolidation-baseline-inventory.md),
which re-verified every citation this record relies on rather than trusting the
review for any of them.

The corrective response is a bounded fifteen-session program, `C00`–`C14`,
recorded in
[`docs/engineering/consolidation-program.md`](../engineering/consolidation-program.md).
This ADR records the decisions that program rests on.

## D-A. The program is adopted, and it is bounded

**Decision.** Continuity enters a bounded consolidation program of fifteen
sessions. It is a **correction of seams**, not a rewrite: the Case Engine, the
ledger format, the projection model, the public vocabulary, the human decision
floor, and the closed extension stance are preserved unchanged throughout, and
`C14` audits that they were.

**What is admitted.** Nothing from the deferral ledger except entry 6's
machinery half, in the bounded form D-D states. **What is not:** SQLite, a
daemon or supervisor, leases, fences, queues, heartbeats, multi-Run execution, a
second provider, MCP, Skill, hook or plugin frameworks, a generic effect broker,
feedback loops, and every item on the deletion list. Each keeps its own recorded
trigger, and none of them has fired.

**Why not a rewrite.** Where this repository's discipline was pointed — guards,
digest pins, executable version rules, wording lists, retired concepts — it
held. What the review found wrong is concentrated exactly where the discipline
was never pointed. A rewrite would discard the part that works to fix the part
that does not.

## D-B. The one-session cadence, in the owner's own words

The development loop separates design from implementation. Consolidation does
not: each increment is **one session containing both phases explicitly**. This is
a temporary exception to `development-loop.md`'s cadence, and it exists because
the owner asked for it on 2026-07-30, in the instruction that commissioned the
program. His words, given in Italian and recorded here in English as this
repository's language rule requires:

> _"…elaborate a detailed multi-step operational plan (already defined at a high
> level in the doc), where each increment is encapsulated in one session that
> will be executed with Claude Code or Codex. Every other implementation session
> (for example `~/continuity-handoffs/inc31-design.md`, the next in the queue)
> will be deferred until the refactoring is complete."_

**Three things follow, and they bind:**

1. **Every consolidation session contains both phases** — a reconstruction and
   design checkpoint recorded **before** production edits, then an
   implementation and proof checkpoint. A session that skips the first has not
   compressed the loop; it has dropped half of it.
2. **The queue is frozen** until `C14` passes and the owner accepts the closing
   report. The next-in-queue handoff, `~/continuity-handoffs/inc31-design.md`, is
   registered by SHA-256
   `2cc7291aed280b965c344df9dbd6e8cb917c56c95b22ad9da50eb91ac3a62bff`, verified
   byte-for-byte by this session. It is pre-consolidation evidence: it is not
   executed, not edited in place, and not used as the post-consolidation brief.
3. **The exception expires when `C14` closes.** Runtime increment 31 returns to
   the normal two-session loop unless the owner decides otherwise. `C14` writes a
   fresh increment-31 design handoff from the consolidated baseline.

**The namespace is temporary and does not consume a runtime increment**:
handoffs are `~/continuity-handoffs/consolidation-CC-slug.md`, branches are
`consolidation/CC-slug`, and each session starts from the commit its predecessor
accepted.

**Recorded here rather than only in the program document**, and quoted rather
than paraphrased, for the same reason `development-loop.md` §4 records the
invariant-5 ruling in the owner's words: a later session must be able to see
that the cadence came from him, not from a plan that asserted it.

## D-C. Two lane-7 facts the program must not break

Found by this session while deciding where to record D-B, and stated because
both are invisible until they turn a lane red.

**The phase heading is machine-read.**
`tools/self-host/increment-facts.test.ts:56-59` extracts the current runtime
increment from `^## Current phase: Runtime increment (\d+)`, then asserts that
ADR number `increment + 8` exists, is at status **Proposed**, and names that
increment. Two consequences:

1. **The phase heading keeps naming runtime increment 30 for the whole
   program.** Its body is replaced wholesale — the increment-30 authorizations
   are spent and a session reading them today would be misled — but the heading's
   machine-checkable prefix stays, because the consolidation program is **not** a
   runtime increment and inventing one would consume increment 31, which the
   freeze forbids.
2. **ADR-0038 stays `Proposed`.** The ordinary loop would have the next
   repository-touching session mark it `Accepted`; doing so while the phase names
   increment 30 turns lane 7 red. It also would not be true: the owner's reply to
   increment 30's closing report commissioned this program, and no "go" is on
   record. `C14` disposes of it in the same session that moves the phase heading.

**The `increment + 8` arithmetic will stop computing.** Consolidation ADRs take
numbers from the same sequence — this one is 0039 — so once the phase heading
names runtime increment 31, `increment + 8` points at a consolidation ADR rather
than increment 31's. **Nothing is changed now**, because changing it would be a
behaviour change in a documentation-only session and the collision cannot fire
before the heading moves. It is recorded as a named obligation on `C14` in the
program document, in the same paragraph as the heading move, so the two are done
together or not at all.

## D-D. Deferral entry 6's machinery half: fired, and bounded to `C08`

**The trigger, verbatim and unchanged** (`continuity-core-spec.md:1138`):

> The broker _apparatus_ keeps its observed trigger, unchanged: the first effect
> whose outcome was lost or double-applied, **or unattended dispatch**

**The observation.** Increment 30 performed unattended dispatch: a line in the
operator's own `launchd` started a delegated, publishing Run on a real
repository with nobody present, and it pushed a candidate branch and opened pull
request #47 (ADR-0038 D-K). ADR-0038 D-A states that **nothing is admitted from
the deferral ledger**, so the adjudication this trigger asked for was never made.

**The verdict: the trigger fired.** It is not a close reading — "unattended
dispatch" is the second clause of the trigger, and an unattended dispatch is
exactly what happened. Entry 6's product half was already fired and landed
(increment 21, ADR-0029); this is the **machinery half**, and its state changes
from deferred to **fired, admitted in bounded form**.

**Why it was missed, verified rather than guessed.** The spec's own prose cites
this trigger with the clause silently dropped
(`continuity-core-spec.md:1421-1422`: "_the first effect whose outcome was lost
or double-applied_"). A session reading the citation rather than the row would
conclude, correctly on the words in front of it, that nothing had fired.
**Restoring the full quotation is a correction, not a rewrite**, and this session
makes it. The row's wording does not move. One further truncation exists at
`docs/decisions/0034-durable-run-resumption.md:294-295`; ADRs are immutable, so
it is recorded in the active index and left alone.

**The bound, and it is the whole of what is admitted.** What enters is a
**publication-specific** durable claim-or-reservation and reconciliation
lifecycle, in `C08`, and nothing else. Explicitly **not** admitted: a generic
Effect Broker, a transactional outbox framework, a dispatcher, a retry queue, a
lease, a fence, a capability-grant vocabulary, a revocation subsystem, an effect
lifecycle enum, a provider plugin layer, or a third provider write operation.
The row keeps every one of those in its "what stayed cut" list, and this
adjudication does not release them.

**One framing correction, accepted as fact.** The gap is **not** intent
durability. `event-run-step-completed.schema.json:271` argues that the reviewed
Procedure, the recorded grant, `run.started`, and a ref name that is a pure
function of the Run id make the intent durable **before** the act, without an
outbox — and that argument stands. What the crash window loses is the durable
**observation**, the **reconciliation**, and the **grant's consumption**: spent
state is derived from recorded publish steps and stored nowhere, so an unrecorded
push leaves the grant reading standing and a fresh Run gets a fresh deterministic
ref the `ls-remote` preflight has no reason to refuse. `C08` decides between a
persisted claim and a derived reservation, and must engage that no-outbox
argument on the record; it may adopt a persisted claim only by saying why the
argument no longer holds.

## D-E. Invariant 5 is binding, and delegated continuation is the gap

**Decision, restated rather than re-taken.** Invariant 5 — "A Run is one
durable, **resumable** attempt bound to exact Procedure and policy versions" —
keeps the word `resumable`. The owner settled this on 2026-07-29
(`development-loop.md` §4) with a rule that is general and not about resume: _an
implementation gap is closed by implementing, and a durable claim is weakened
only by a deliberate product decision that says so in those words._ Narrowing the
invariant is therefore **not an ordinary consolidation session's option**.

**The gap, named exactly.** Invariant 5 is exercised **in part**. A Run whose
Procedure declares a `delegation` or `publish` step cannot be continued and
refuses by name (`resume-plan.ts:29-30`), because the standalone clone is
destroyed and every candidate carrier considered so far was refused. That is
build-order **step 8**, and it is **blocked on a decision rather than on
effort**: ADR-0035 D-B names the three refused sources — the observed patch
(git-ignored optional telemetry, refused permanently by ADR-0034 D-A cut 3), the
clone itself (temporary space the OS may reap), and a durable git object written
into the consumer's repository (refused in the publication port's own words).

**What this session does about it:** D-F selects a **fourth** source that none of
the three refusals covers, and records the design. `C07` implements it, `C09`
uses it, and only then may step 8 be marked landed. Nothing about step 8's
wording moves, and it stays blocked until `C09` closes.

## D-F. The durable candidate carrier

_(recorded in checkpoint 6 of this session)_

## D-G. The shared candidate identity

_(recorded in checkpoint 6 of this session)_

## D-H. Refusal precedence is stated, once — by layer, and only by layer

**The problem.** Increment 30 discovered on a real machine that the spent-grant
refusal precedes the completed-Case refusal — the inverse of what the design had
predicted — and pinned the discovery with a negative regex over stderr
(`run-consumer-test.mjs:6843-6847`). A behaviour nobody had stated was being
defended by a test that had found it. That is the shape of defect this program
exists to remove: the apparatus ends up defending an emergent property, and the
next reader cannot tell an intention from an accident.

**The decision.** Refusal precedence **is specified between layers and
unspecified within a layer**, and both halves are now written down in
[`docs/architecture/invariant-matrix.md` §3](../architecture/invariant-matrix.md):

1. the **lockless application preflight** — everything judgeable without a lock,
   including `preflightPublish` and the spent grant — exit 2, nothing appended,
   the provider not contacted;
2. the **run lock**, taken inside the first write session and after that
   session's sweep — exit 3, nothing beyond the sweep;
3. the **engine**, inside the write session — a completed Case refuses a Run at
   exit 2, nothing beyond the sweep.

**Why that is the right rule rather than a description.** The order is a
consequence of lock topology and it is deliberate: _a refusal that waits for a
lock is a refusal that made somebody wait for nothing_ (`runs.ts:514-518`,
ADR-0030 D-E). Increment 30's observation was not a surprise about behaviour; it
was a surprise about a document. Within layer 1 the refusals are independent
judgments over one lockless read, running in source order, and **no surface
promises which of two independently-failing preflights speaks first** — pinning
one would pin an implementation detail.

**What changed in code:** one comment. The assertion's logic, its description and
its position are byte-identical, and it now points at the statement instead of
standing in for it. This is the only source edit `C00` makes.

## D-I. The publishing permission, reconciled at four sites

**The defect, verified before it was corrected** (baseline inventory §1). The
operative grant — a session may push a `continuity/` branch, open a pull request,
and create an issue on repositories the owner owns — was revised on 2026-07-28 and
acted on twice for real. Three texts still said the opposite:
`agent-operating-contract.md:223-226` demanded an explicit request for **every**
push and pull request; `:161-163` said the same of Nestfolio "exactly as it does
here"; and `development-loop.md:353-355` repeated it while §2 of that same file
narrated the revision that replaced it.

**The decision: one statement, three corrections, and no change to the grant.**
The operating contract's "Working method" paragraph is **the only place the rule
is stated**, and it now says so; the other two sites point at it, each carrying a
dated sentence saying what it used to say and why that was wrong. The development
loop's bullet states the same rule in the same terms, because a session reads
that file for cadence and would otherwise find the contradiction there.

**Two things this deliberately does not do.** It does not widen the grant: what
was reserved to the owner's explicit request stays reserved, and the corrected
paragraph names it in full — tagging, releasing, a default or protected branch,
and publishing this repository. And it does not weaken the phase mechanism: **a
phase section may narrow the grant and never widen it**, which is exactly what the
consolidation program does when it narrows it to nothing.

**One drafting slip corrected in passing.** The grant paragraph summarized three
authorized acts and then reserved "any provider write beyond those **two**". The
source (`development-loop.md` §2) authorizes three, and the summary now says
three. This changes no authority; it removes an arithmetic that a careful reader
would have had to resolve against the source.

## Consequences

_(recorded at the end of this session)_
