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

## D-F. The durable candidate carrier: a git bundle inside `.continuity/`

**What has to survive, stated exactly.** A delegation step runs the consumer's
own declared worker in a standalone `mkdtemp` clone; Continuity computes the diff
itself; and **when the Procedure declares a publish step**, it commits the
observed tree in that clone with the base revision as its **only** parent
(`runs.ts:1013-1024`, `commitObserved`, ADR-0029 D-E and ADR-0036 D-E). The
candidate is therefore **a git commit that exists only inside a temporary
directory**, and it dies with the Run. Today the ledger does not even record its
sha until the publish step's `intent` — so a Run interrupted between delegation
and publish leaves no trace of the candidate at all.

**The decision: a single-commit git bundle, content-addressed, at
`.continuity/candidates/<sha256>.bundle`, git-ignored, named by the ledger and
verified before every use.**

Created with the candidate commit as the tip and the base revision as the
prerequisite, so it contains **exactly the one commit the base does not have** —
the same property `commitObserved` already guarantees, inherited rather than
re-argued. Restored by cloning the consumer repository at the recorded base
revision and fetching from the bundle, which reproduces **the identical commit
sha**: a bundle carries the object, it does not re-derive it.

### Why a bundle and not the two obvious alternatives

- **Not a patch.** Re-applying a patch produces a _different_ commit — new
  timestamps, new sha — so the candidate's identity would change across an
  interruption, and `C08`'s "one grant, one candidate" would have to be argued
  over a moving target. A patch also drops modes and binary content unless
  carefully coaxed, and it is one small step from the refused evidence patch.
- **Not a tarball of the tree.** Same defect: the identity has to be
  re-manufactured, and git's own content addressing is discarded for nothing.

### Why this is not any of the three sources ADR-0035 D-B refused

This is the fourth source build-order step 8 has been blocked on, and it is only
admissible because it is **none** of them:

1. **Not the observed patch.** The refusal there is not about the shape of a
   patch — it is about the **contract of evidence**. Evidence is optional and
   disposable by design, and the operating contract says in as many words that
   failure to retain optional telemetry _never changes a Run outcome_. A
   dependency on it would break a durable rule. The carrier has the **opposite**
   contract: required, digest-pinned in the ledger, bounded, fail-closed on
   absence or corruption, and retained under a stated rule. It shares a directory
   root with evidence and nothing else. **ADR-0034 D-A cut 3 stands, unchanged.**
2. **Not the clone kept and found again.** The clone's path is never persisted,
   it lives in space the OS may reap, and it carries no digest. The carrier lives
   at a path derived from its own content hash, inside `.continuity/`, which no
   reaper touches, and the ledger records the digest that proves the bytes.
3. **Not a durable git object in the consumer's repository.** The bundle is a
   **file**, not a ref and not an object in the consumer's store. Nothing enters
   the consumer's git history; the operator cannot push it by accident; `git gc`
   cannot see it; and the worker's own commits are unreachable from the candidate
   commit, so they are not in the bundle at all. The publication port's
   sentence — that Continuity never writes to the clone's own `origin` — is
   untouched.

**And the sentence that decides it.** _No Run outcome depends on the carrier's
presence._ A missing or corrupt artifact produces exactly one consequence: the
**continuation is refused by name**, and the delegated work is redone — which is
precisely what happens today, every time. Absence can never produce a different
verdict, only a refusal. That is the line the evidence dependency would have
crossed and this one does not.

### The nine things the decision must cover

| Concern                                       | Decision                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authority**                                 | **None.** The carrier is not accepted truth and grants nothing. The ledger names it by digest, and the ledger is the only thing that says an artifact is a given Run's candidate. An artifact nothing names is an **orphan**: collectable, never authorized.                                                                                                                                |
| **Placement**                                 | `.continuity/candidates/<sha256>.bundle`, git-ignored by a line `C07` adds to `.continuity/.gitignore`. Inside `.continuity/` and nowhere else, so the product's "writes nothing outside `.continuity/`" rule is untouched. Content-addressed naming means identical bytes collapse to one file.                                                                                            |
| **Atomicity**                                 | Write to a staging name in the **same directory**, flush, then `rename` — atomic on one filesystem. **Persist before recording**, so the only failure mode is an orphan file, never a ledger entry pointing at nothing.                                                                                                                                                                     |
| **Retention**                                 | Retained while the Case it belongs to is open, or while any publication under its grant is unreconciled. Collectable once the Case is completed **and** no publication remains unreconciled. Orphans are collectable after a 24-hour grace period, which costs nothing and leaves a crash diagnosable.                                                                                      |
| **Confidentiality**                           | Mode `0600`. It holds the consumer's own source, produced by the consumer's own worker, on the operator's own machine, inside a directory the operator already owns — no new exposure class. It is never uploaded, exported, printed, or placed in an explanation, a log, a prompt or an agent's environment. Only its **digest, size and identity** appear on any surface.                 |
| **Corruption**                                | The recorded SHA-256 is verified, and the bundle's own prerequisites are verified, **before every use**. Any mismatch fails closed with a typed reason and refuses the continuation by name. A restore whose base revision is no longer in the consumer's repository refuses the same way.                                                                                                  |
| **Quota**                                     | A per-artifact cap and a directory-total cap, both product constants with recorded defaults — **64 MiB** and **256 MiB** — which `C07` may move once, with a measurement and a recorded reason. **No new Profile field and no schema move for a limit.** Exceeding either at creation time **fails the delegation step closed**; it never silently produces a Run that cannot be continued. |
| **Cleanup**                                   | Unlink, and nothing more. Collection runs at the start of a write session that already sweeps abandoned Runs, is bounded to a small number of deletions per session, and **never runs during a read**. No daemon, no reaper, no background process.                                                                                                                                         |
| **Recovery after process and workspace loss** | A fresh process reads the ledger, finds the candidate identity, verifies the artifact, clones the consumer repository at the recorded base revision, fetches the bundle, and holds the **identical** candidate commit. **Loss of the host is explicitly not covered** and is not claimed.                                                                                                   |

### What `C07` will have to move, predicted here so it is not a surprise

The candidate identity has to be recorded **on the delegation step**, at the
moment the commit is made — not on the publish step, where it lives today. That
is an **additive** field on `delegation_result` and therefore a new event-envelope
version, with every historical version still decoding. It is the only contract
move this design implies, and `C07`'s handoff names it in advance. `C00` moves no
version.

### What this does not admit

**Not deferral entry 1**: nothing about where accepted truth lives changes, and
no private bare-Git state channel appears. **Not entry 15**: this is one artefact
kind for one purpose, with one cap and one retention rule — not a general
content-addressed blob store, not retention profiles, not quotas as policy, and
neither of that entry's trigger clauses has fired. Both were examined, and the
examination is recorded in the spec's §7 preamble rather than left as a silence.
**No generic artifact framework**: the carrier is used by delegation immediately
in `C07`, or it is not landed.

## D-G. The shared candidate identity, anchored to the origin Run

`C07` produces the candidate and `C08` publishes it; they must mean the same
thing by "this candidate", and `C09` must not create a second one.

**The identity, in five parts, all of them already derivable or newly recorded:**

| Part               | Where it comes from                                                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `origin_run_id`    | The Run whose delegation step produced the candidate — see the anchoring rule below                                           |
| `candidate_commit` | The sha `commitObserved` returned; git's own content address for the tree, its single parent, and the system-authored message |
| `artifact_digest`  | `sha256:` of the bundle bytes, recorded by `C07`                                                                              |
| `base_revision`    | The source revision the clone was made at, already recorded on the Run                                                        |
| `candidate_ref`    | `refs/heads/continuity/candidate/<origin_run_id>`                                                                             |

**The anchoring rule, and it is the whole point.** The candidate ref is today a
pure function of _the current Run's_ id. A continuation is a **new Run with a new
id** (ADR-0034), so a resumed publishing Run would compute a **new** ref, push a
**second** branch, and the `ls-remote` preflight would have no reason to refuse
it — one human grant, two branches. So the identity is anchored to the **origin
Run of the continuation chain**: the first Run in the chain, found by following
`resumes_run_id` back.

**Today every Run is its own origin, so this changes nothing until `C09`** — and
that is exactly why it is decided now rather than then: it makes `C08`'s
reservation and `C09`'s inheritance the **same fact**, discovered once. The rule
build-order step 8 already carries in words — _a resumed attempt of a publishing
Run inherits the candidate ref of the Run it continues_ — becomes a property of
the identity rather than a special case in the resume path.

**What `C08` adds to this, and may not change:** target repository, base branch,
the step, and the grant. `C08` decides _how_ the reservation is held — a persisted
claim or a derived observation over deterministic refs — but it decides it over
**this** identity, and it may not invent a second one.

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

### What is true after this session

A contributor can identify the implemented architecture, the active decisions,
the fired triggers, the open gaps, and the next session from repository documents
alone: `current-architecture.md`, `invariant-matrix.md`,
`docs/decisions/README.md`, `deferral-and-build-order-status.md`, and
`consolidation-program.md`. Invariant 5 and deferral entry 6 have unambiguous
status. The spec quotes entry 6's trigger in full everywhere it cites it. The
publishing permission is stated once and contradicted nowhere. Every
documentation surface has one recorded disposition. No unattended schedule is
armed. The durable candidate carrier and the candidate identity have an accepted
local design. `C03`–`C09` have deterministic proof matrices written before they
start.

### What remains false

**Every runtime finding of the consolidated review is still open.** R1 through
R6, V1 through V4 — this session closed none of them and could not: it changed no
behaviour. D1's _edits_ are owed to `C02`; only its dispositions are recorded.
The process amendments P1, P2 and P3 are proposed and **not adopted**; `C14` is
where they are put to the owner. Nothing in `docs/` became more true about the
code than the code is.

Two claims this session must not be read as making. It did **not** decide that
delegated resumption works — it decided what would carry it. And it did **not**
accept increment 30: ADR-0038 stays `Proposed`.

### Deviations from the handoff, and premise corrections

1. **The truncated citation is in §9, not §4.5** (baseline inventory §2). The
   line numbers the review and the plan gave were right; the section label was
   wrong. Corrected in place, and recorded rather than silently fixed.
2. **Three checkably false claims were found that the review's inventory did not
   have**: `README.md`'s fact count, `vision.md`'s increment count, and
   `packages/project/src/index.ts`'s header, which says rescans and Profile diffs
   are deferred twenty-two increments after they shipped. All three joined the
   `C02` sweep.
3. **Two lane-7 facts had to be discovered rather than read** — the phase
   heading's machine-checked form and ADR-0038's required status (D-C). The
   handoff warned that item 3's phase edit must keep the self-hosting facts
   green; it did not name the mechanism, and a session that replaced the heading
   would have turned lane 7 red for a reason that looks nothing like its cause.
4. **One drafting slip corrected in the operative grant** (D-I): "beyond those
   **two**" where the source authorizes three.
5. **The plan's `C13` did not carry V4** (`verify-history` as a product command).
   The review assigns it, the plan's session list dropped it; it is restored to
   `C13`'s work package, since no other session would have taken it.
6. **The two input documents left the repository root.** The consolidated review
   is a dated snapshot under `docs/review/`; the plan's content **is** the program
   document, and the file was removed rather than kept as a second, diverging copy
   — ADR-0023's warning about "one document too many" applies exactly here. The
   original bytes hash to
   `40916a785f5f4a83e1e175485de9f1bdb60819d5143e487263cb5c6f65be8c43`.

### Complexity delta

Against the baseline inventory's §4, and it is the honest accounting this program
asks of every session:

- **Active architecture and status sources: 2 → 7**, and that is an _increase_
  this record has to justify. Before: two overlapping Review Drafts, plus
  thirty-eight ADRs and a phase section that a reader had to assemble. After:
  five maintained records with one subject each, and the two drafts unchanged.
  The claim is not that fewer documents exist — it is that **exactly one document
  answers each question**, and each of the five states the obligation that keeps
  it true. `C14`'s gate 19 is where that claim is tested rather than asserted.
- **Operating contract phase section: 388 → 158 lines**, with the design
  triplicate collapsed to a pointer.
- **Lexical guards: 18 → 18. Wording rules: 18 → 18. Deferral entries: 20 → 20.**
  Nothing accreted.
- **Contract versions moved: 0. Schemas changed: 0. Events, commands, executors,
  exit codes, reason codes, Checks: 0.**
- **Source lines changed: 7**, all of them one comment in
  `tools/consumer-test/run-consumer-test.mjs`, re-pointing a pinning assertion at
  the rule it pins. No assertion's logic, description or position moved.
- **Documentation surfaces carrying a wrong or stale claim: 10 identified, 0
  fixed** — seven of them stating a number or a version a check can falsify.
  `C02` fixes them; `C00` only decided how each is kept true afterwards, and
  where the check that keeps seven of them true will live.

### What this session deliberately did not do

It did not open a Case for itself. `C00` changes no behaviour, so there is
nothing for Continuity to decide about it, and the eleven self-hosting facts stay
the facts of the increment-30 Case. The next session that changes behaviour is
`C01`, and self-hosting resumes being a live question there.

It added no ADR status change, no trigger firing beyond D-D, no guard, no wording
rule, and no test. The claims check it specifies is `C02`'s to write, at the
location and with the assertions §4 of the doc-currency inventory names.
