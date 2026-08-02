# ADR-0042: One Read Per Command, and the Write That Left the Read Path

- Status: **Proposed** (2026-07-30, awaiting the C03 completion report)
- Date: 2026-07-30
- Scope: consolidation session `C03` — **the application read path**. One
  internal noun (`ReadSession`), one internal port method, and the migration of
  every read-only query onto them. **No runtime schema, event, record, executor,
  exit code, official Check, CLI verb, flag, or Studio contract changes, and no
  contract version moves.** One behaviour change is made deliberately and is
  named throughout: a read-only command no longer writes `.continuity/profile.json`.
- Supersedes nothing. **Corrects** ADR-0026 D-C's F3 — the deliberate lockless
  write — by moving it rather than by weakening it. Depends on ADR-0024 D-F (an
  acceptance carries the bytes it accepted, which is what makes the completion
  reconstructible), ADR-0030 D-B (the writer lock is held for one transition and
  never across a step) and ADR-0039 (the program is bounded; the five maintained
  records).

## Context

Continuity's read model is replay, and it has no cache. That is a deliberate
property and this session does not touch it. What it touches is how many times
one command replays, and what a replay is allowed to do on the way.

**Two facts, both stated in the product's own source.**

`requireAcceptedProfile` (`packages/core/src/application/context.ts:111`) is
reached from every read-only query, and the comment above it names the defect
before this session does: _"One write happens outside every write session,
deliberately"_ (`:84`, citing ADR-0026 D-C, F3). The write is at `:146`. It
finishes an **interrupted materialization** — a crash between the
`profile.accepted` event and the `profile.json` it authorizes leaves the
previous accepted revision on disk beside a newer accepted digest — and it does
so without the writer lock, on a command as innocent as `continuity list cases`.

The reasoning recorded there was good and this session keeps all of it: the
bytes written are not a decision, refusing on a read path would accuse a user of
an edit the product itself made, and the race it leaves is two processes writing
identical bytes. It was also honest about what it was: _"It is a real hole all
the same."_ It named the supervisor (deferral entry 2) as the place to close it.
**The supervisor is not needed.** The hole closes by putting the write where
every other write already is.

The second fact is arithmetic. A query calls `requireAcceptedProfile`, which
replays the ledger, and then `readState` (`:291`), which replays it again — two
full uncached replays for one answer, with nothing relating the two views to each
other. `buildStudioSnapshot` (`application/studio.ts:922`) then fans out over
every Signal, Case and Run, each fan-out performing its own pair. On this
repository's record — 30 Signals, 32 Cases, 30 Runs — one Studio page is
`2 + (4 × 2) + 2 × (30 + 32 + 30)` = **194** replays of a 790-event ledger. The
baseline inventory estimated "~164"; the count is a function of the record
counts, and the estimate is the only number that moves.

**These are one defect, not two.** Nothing says which moment a command's answer
describes. Two replays inside one query can straddle a concurrent write; 194 of
them across one page certainly can. The fix for "which moment?" is to name the
moment — construct the read once, at the command boundary, and answer every
question from it.

## D-A. A `ReadSession` is a command's one look at the record

**One internal noun, at `packages/core/src/application/read-session.ts`.** It is
constructed by `withReadSession(ports, body)`, in the same shape and at the same
layer as `withWriteSession`, and it carries:

| It carries                                                                 | Because                                                                                                                         |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **one** `ProjectionState`, from **one** ledger replay                      | This is the whole point: every answer in one command describes one moment.                                                      |
| the **resolved accepted Profile**, and its identity, digest and acceptance | Every read-only query already demanded it; resolving it once is what removes the second replay.                                 |
| the **materialization status** — `current` or `interrupted`                | A read may **observe** that the file is behind the record. It may not fix it (D-B).                                             |
| `eventCount`, `transitionCount` and `lastSeq`                              | The identity of what was read: how many accepted events, how many accepted transitions appended them, and the high-water `seq`. |
| the `ApplicationPorts` the command was composed with                       | A query needs definitions, evidence and diagnostics as well as the projection, and a query is not defined at the call site.     |

**What it is not**, and each of these is a rule rather than an observation:

- **not a cache.** It is constructed at a command boundary, used, and dropped.
  Nothing stores one, no module holds one, and there is no invalidation
  mechanism because there is nothing to invalidate.
- **not a snapshot store.** No SQLite, no file, no second projection. The read
  model is still replay (`current-architecture.md` §2), and this session moves
  the number of replays from two-per-query to one-per-command without adding a
  place where a stale answer could be kept.
- **not authority for a write.** A write command's authority must be read fresh
  at the moment it acts, and D-E says which reads therefore stay where they are.
- **not a public noun.** It appears in no schema, no event, no CLI output and no
  Studio surface. The small public vocabulary is unchanged.

**The ports bag it carries is the broad one**, and that is honest rather than
ideal: `ApplicationPorts` has 23 members and every application entry point
already receives it whole. Narrowing a read session to read capabilities is
finding R5 and belongs to `C10`, which owns capability-shaped boundaries. What
this session establishes is the **place** that narrowing will happen — one
constructor, rather than 31 entry points.

## D-B. Resolution is pure; repair is a write like any other

`requireAcceptedProfile` did two jobs under one name: it **resolved** which
Profile governs, and it **repaired** the file when the record and the disk
disagreed in the one way a crash can produce. They separate at the word
_observe_.

**Resolution** is a pure classification over two inputs — the bytes on disk and
the accepted record — with four results and no I/O of its own:

| On disk                                                                                  | The record                      | Result                                                                                    | Public output              |
| ---------------------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------- |
| absent                                                                                   | anything                        | **Refusal**: this project has no reviewed Project Profile                                 | unchanged                  |
| present                                                                                  | no `profile.accepted` behind it | **Refusal**: reviewed configuration takes its authority from the recorded Decision        | unchanged                  |
| digest equals the accepted digest                                                        | an acceptance                   | Resolves to the file's bytes; materialization `current`                                   | unchanged                  |
| digest equals a **previously** accepted digest, and the acceptance carries its own bytes | a newer acceptance              | Resolves to **the accepted bytes**; materialization `interrupted`; **nothing is written** | unchanged, minus the write |
| digest equals no accepted digest                                                         | an acceptance                   | **Refusal by name**: the Profile has changed since it was accepted                        | unchanged                  |

**The fourth row's predicate has three clauses and each is load-bearing**: the
bytes are **not** the accepted ones, they match some **earlier** accepted digest,
and the acceptance **carries its own bytes**. Dropping the first turns every
write session into a rewrite of an intact file — see the deviations below, where
the demo found exactly that.

The fourth row is the whole session in one line. The ledger is the authority and
the file is a materialization of it, so the answer to "which Profile governs?"
was never on disk — it is in the record, and the record already carries the exact
bytes (ADR-0024 D-F). A read that returns them has answered the question
completely. Writing them down is a **separate act**, and it is a write.

**The predicate is unchanged.** An interrupted materialization is still bytes
matching some previously accepted digest beside an acceptance whose own bytes
hash to the accepted digest. This session does not widen it, and in particular a
**missing** file stays a refusal — see the findings below, where that is recorded
as a product choice nobody has taken rather than one taken here.

## D-C. The repair happens in `withWriteSession`'s prologue, and nowhere else

**One locked repair path**: after the writer lock is taken and the ledger is
replayed, beside the sweep that records abandoned Runs, `withWriteSession`
completes an interrupted materialization before it runs the session body. It
appends nothing, it re-accepts nothing, and it warns in the words it always
warned in.

**Why the prologue rather than each write command.** `acceptProfileProposal`
re-reads `profile.json` inside its own write session and refuses drift against
the accepted digest (`application/onboarding.ts:238`). An interrupted file is, to
that comparison, exactly a drifted file. Today `continuity init --accept`
survives only because a read path repaired the file minutes or milliseconds
earlier; removing the read-path write without a locked replacement would turn an
interrupted acceptance into a refusal on the one command that could fix it. The
prologue restores the ordering the code already depended on, and states it once
instead of leaving it implicit in the order two functions happen to be called in.

**What this costs and what it buys.** Every write session now reads
`profile.json` once — one small file read beside a lock acquisition, a replay and
an fsync. What it buys: the writer lock is held for every write to
`.continuity/`, with no exception to state, and invariant 2's "known exception"
row becomes "none".

**What it does not claim.** The lock serializes Continuity's own writes to that
path, which is all a PID lock in a consumer's own repository was ever able to do.
A person editing `profile.json` while a command runs is outside it, exactly as
before, and the digest check is what catches them.

## D-D. The transition count comes from the ledger, so the port says it

The session states two counts, and they are different facts: **790 accepted
events** arrived in **595 accepted transitions**. The projection knows the first
and cannot know the second — a transition is one `append`, one line, and the
events in it carry nothing that distinguishes them from the events of the append
that followed in the same millisecond.

So `LedgerPort` gains **one** method:

```ts
replay(): Promise<{ events: readonly DomainEvent[]; transitionCount: number }>;
```

`read()` stays, unchanged, and is the same replay without the count — every
existing caller wants the events alone, and rewriting sixty call sites to
destructure a field they ignore would be churn, not clarity. Both are one
implementation in `JsonlLedger`; the duplication is two lines and is documented
at the port.

**This is an internal port, not a public contract.** No schema, no file format
and no consumer surface changes: the ledger's bytes are what they were.

## D-E. Which reads move onto the session, and which stay fresh on purpose

**Moved** — every application entry point whose whole job is to answer a
question: `listSignals`, `listCases`, `listRuns`, `listAcceptedBriefs`,
`inspectSignal`, `inspectCase`, `explainRun`, `inferenceBrief`, and
`buildStudioSnapshot`, which is now one replay instead of 194 because the queries
it composes take the session it opened.

**Not moved, deliberately, and this is the more important half:**

| Read                                               | Why it stays exactly where it is                                                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `withWriteSession`'s own replay (`context.ts:265`) | A transition is computed from the state the **writer** replayed, under the lock. Feeding it a read session's older view would be a transition nobody authorized.    |
| The publish gate's `atActing` (`runs.ts:1173`)     | The grant is re-derived from a **fresh** replay at the moment of acting (ADR-0030 D-E). A session-cached grant is a withdrawn grant that still publishes.           |
| The poll's `before` (`tracker.ts:121`)             | It is the record as it stood **before this poll began**, deliberately read once and then out-dated by the poll's own appends.                                       |
| `startRunCommand`'s `opening` (`runs.ts:521`)      | The lockless preflight, whose staleness is finding R1 and whose repair is `C05`. Moving it onto a session now would change what `C05` has to fix without fixing it. |
| `submitAgentAnswer`'s `readState` (`agent.ts:236`) | A write command that takes the lock itself. It gains nothing from a session and would gain a stale Case check.                                                      |

**The rule this states, once:** a `ReadSession` is what a **query** answers from.
A command that writes reads its own authority, freshly, as close to the act as it
can. `C05` makes that rule precise for `run.started`; this session must not
pre-empt it.

Write commands keep `requireAcceptedProfile` as their lockless Profile
preflight — now one replay, resolving and never repairing. Its refusals, and the
order they arrive in, are unchanged (`invariant-matrix.md` §3: everything
judgeable without a lock is judged before the lock is taken).

## D-F. One session per command, and a closed session answers nothing

**A fresh session per command is a property of the composition root**, and the
composition root is where it is established: each CLI arm that answers a question
opens exactly one session, and each served-Studio request opens its own. Nothing
is passed between commands, because nothing outlives one.

**And it is enforced rather than described.** `withReadSession` closes the
session when its body returns; a closed session throws on every field. Retaining
one across commands is not a subtle staleness bug to be discovered in a
projection — it is an immediate, loud defect at the first access.

There is no session identifier, no registry, and no lifecycle beyond
open-use-closed. A closed session is not an error a user can cause: every path
that can reach one is inside this repository.

## D-G. Public output is preserved, and here is every place a byte could have moved

The work package requires current public output to be preserved unless a
correction is required. **Three places** were candidates and all three are
answered:

1. **The interrupted-acceptance warning** used to print on whichever command ran
   first, including a read. It now prints on the next command that takes the
   writer lock. Same words, same reason, and it is now printed by the process
   that actually did the writing.
2. **`explainRun`'s `payload_limit_bytes`** read the profile **from disk** a
   second time (`queries.ts:664`). It now reads the session's resolved Profile.
   The two differ only when a materialization is interrupted, and then the
   resolved one is the correct answer: the bound that governs is the accepted
   bound.
3. **The Studio snapshot's `event_count`** stays `state.events.length` and stays
   labelled as it is. Settling it against the transition count is `C04`'s work
   package item 4, and doing it here would be answering a question this session
   was not asked while `C04`'s proof for it does not yet exist.

Nothing else a person or a consumer can observe changes: no exit code, no reason
code, no rendered line, no JSON field, no schema.

## D-H. What this session deliberately does not add

- **No envelope-version field on the session.** "The ledger/version identity
  diagnostics need" is satisfied by `lastSeq` and the two counts, which identify
  exactly what was read. A ledger holds several envelope versions by design and
  no surface states them; a field nothing renders would be a dormant abstraction,
  which this program forbids.
- **No cache, no SQLite, no memoization across commands.** Deferral entry 18's
  trigger — five seconds for an ordinary command, ten for `continuity studio` —
  is measured after the migration and reported. Reducing 194 replays to one is
  the opposite of the pressure that would fire it.
- **No poll batching.** The explicit cut, and the measurement is what decides it,
  not the temptation.
- **No narrowing of `ApplicationPorts`** (`C10`), **no snapshot coherence work**
  (`C04`), **no run-start authority work** (`C05`). Each has a session, and each
  session opens with a proof this one does not have.

## Findings recorded, not acted on

1. **A missing `profile.json` is reconstructible from the record, and is refused
   anyway.** Since envelope 0.4.0 the acceptance event carries the accepted bytes,
   so "the file is gone" and "the file is one revision behind" are the same
   recoverable state — but only the second is completed. Making the first one
   recoverable is a **product choice** about what a deleted reviewed file means,
   and it is not this session's to take. The refusal a read gives it is unchanged.
2. **`MutatingSession.apply` re-projects the entire event list on every append**
   (`context.ts:280`). It is not a ledger read, so it is invisible to the replay
   count this session reduces, but it is O(events) per transition and a Run
   performs many. Recorded for `C05`, which owns the write path's cost, and for
   `C13`, which owns measurement.
3. **`submitAgentAnswer` takes the writer lock without `withWriteSession`**
   (`agent.ts:245`). It therefore sweeps no abandoned Run and gets no locked
   repair. Nothing is wrong with it today — it writes one file that is not
   product truth — but it is a second lock-taking path, and `C10` or `C12` should
   decide whether it stays one.

## Consequences

### What is true after this session

**A read-only query writes no file and appends no event, proven by deleting the
derived materialization and observing that nothing repairs it.**
`packages/core/src/read-session.test.ts` is the session's proof set: fourteen
tests, five of which were red on the untouched tree for the reasons they name.

| Proof                                                                  | Red on the baseline              | Green now                      |
| ---------------------------------------------------------------------- | -------------------------------- | ------------------------------ |
| A read-only query repairs an interrupted materialization               | the profile store held new bytes | the file is exactly as found   |
| One query replays the ledger                                           | **2**                            | **1**                          |
| One command asking four questions replays                              | **8**                            | **1**                          |
| A Studio snapshot over one Signal, one Case and one Run replays        | **16**                           | **1**                          |
| `explainRun` reports a payload bound from a Profile it never validated | 4,096, from the superseding one  | the bound the session resolved |

The snapshot count confirms the shape of the fan-out: it is
`2 + (4 × 2) + 2 × (signals + cases + runs)`, which is **16** for that fixture
and **194** for this repository's own record of 30 Signals, 32 Cases and 30 Runs.
The baseline inventory estimated "~164"; the estimate is the only number that
moves.

**The measured effect, on this repository's 790-event ledger** — three runs of
each command, at the baseline commit and at this branch's head, timed end to end
including process start:

| Command                         | `0371e75` | this branch | Deferral entry 18's trigger |
| ------------------------------- | --------- | ----------- | --------------------------- |
| `continuity studio` (file mode) | **4.3 s** | **0.31 s**  | ten seconds                 |
| `continuity list cases`         | 0.24 s    | 0.21 s      | five seconds                |

**Entry 18's trigger has not fired, and this is the session that made that
sentence safe to write.** A Studio page was at 43% of its threshold and rising
with every increment's records; it is now at 3%. The entry's wording is
unchanged, its state is unchanged, and no batching or projection store was
introduced — which is the explicit cut, honoured with a measurement rather than
with an intention.

**The Profile is resolved once per command, purely, and repaired in one place.**
The interrupted-materialization completion happens in `withWriteSession`'s
prologue, holding the writer lock, appending nothing. Invariant 2's "known
exception" row in the invariant matrix becomes **none**, and F3 is closed by
moving the write rather than by weakening what it argued.

**Each top-level command opens exactly one session and cannot retain it.** The
CLI opens one per read arm; the served Studio opens one per request; a session
that outlives its command throws on first access. The matrix's "between two
commands" row is proven behaviourally: command A holds its session across a
superseding acceptance and renders the Profile it opened with, while command B
renders the new one.

**Public output did not move.** `pnpm demo` was run at the baseline commit and at
this branch's head and the two narrations were compared line by line: **1,558
lines each, byte-identical** once identifiers, digests, timestamps, ports and
pids are normalized. Not one word moved. `pnpm test:consumer` is **686/686**,
the floor `C01` set and `C02` held; nothing was deleted from it, and this
session's proofs live in the core lane, which gained a file rather than an
assertion count.

### What remains false

**R4 is half-closed.** Read-only queries are pure and each command reads one
projection; the **Studio snapshot is still assembled object by object from one
session and is not yet proven coherent**, and `event_count` still renders 790
accepted events under a label that says recorded transitions. That is `C04`,
which now has one reading and both counts to build on.

**R1, R2, R3, R5 and R6 are untouched.** V1 is still only started — 41 bespoke
scenario drivers remain. P1, P2 and P3 stay proposed until `C14`.

**No contract version moved**, no schema, event, record, executor, exit code,
reason code, official Check, CLI verb, flag, or Studio contract changed, and the
public vocabulary gained nothing. `ReadSession` is internal.

**Invariant 2's read side is what this session exercises**, and nothing else. It
demonstrates no other invariant, and saying so is the honest report.

### Deviations from the design checkpoint

1. **The handoff's first fail-first proof named the wrong state.** It said
   deleting `profile.json` would be red "because `requireAcceptedProfile` repairs
   it". The repair fired for an **interrupted** materialization — bytes matching
   an earlier accepted revision — never for a missing file, which has always
   refused. All three states are in the matrix and all three are proven; only the
   interrupted one was red.
2. **`isInterruptedMaterialization` needed a third clause, and the demo found
   it.** As first written the predicate omitted "the bytes are not the accepted
   ones", so every write session rewrote an intact `profile.json` with identical
   bytes and printed the interrupted-acceptance warning about it — four of them
   reached the demo's narration. The clause is in, a test writes through a
   counting profile store and is red without it, and the narration is
   byte-identical again. **The technique is what caught it**: running the demo at
   the session's own baseline commit and diffing, which `C02` used and this
   session repeated.
3. **Checkpoints 3 and 5 are one commit.** Separating pure resolution from repair
   is what leaves the repair with nowhere to live but the writer lock; splitting
   them would have meant committing a tree where the repair had no home.
4. **Guard 16's served-surface allowlist gained one name**, `withReadSession`. It
   is a constructor for one look at the record — no lock, no append, and no
   capability the snapshot could not already reach. Guards stay at **nineteen**.
