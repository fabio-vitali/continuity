# ADR-0044: One Resolved Plan Per Run, and the Lock Has the Last Word on Authority

- Status: **Proposed** (2026-07-30, awaiting the C05 completion report)
- Date: 2026-07-30
- Scope: consolidation session `C05` — **what a Run start is allowed to start
  from**. One new internal module (`application/run-plan.ts`) carrying one
  internal type (`ResolvedRunPlan`) and its authority stamp, one strengthened
  rule in the engine, and one refusal inside the write session that appends
  `run.started`. **No runtime schema, event, record, executor, exit code, reason
  code, official Check, CLI verb, flag or contract version moves.**
- Depends on ADR-0042 D-E, which named `startRunCommand`'s `opening`
  (`runs.ts:521`) as the one lockless read this session owns; ADR-0043 D-C, the
  shape this generalizes; ADR-0030 D-B and D-E (the writer lock is held for one
  transition, and a refusal that waits for a lock is a refusal that made somebody
  wait for nothing); ADR-0034 D-J (two refusals already move under the lock, and
  why); ADR-0029 D-B (the grant is a Decision's second scope entry); ADR-0024 D-D
  (a Run records what it ran against); and ADR-0039 (the program is bounded).
- **Closes review finding R1.**

## Context

`startRunCommand` says the gap in its own words, at the top of the function:

> Everything below is judged from a lockless read, **before any lock is taken**
> (`runs.ts:516-518`).

That is the right place for a refusal and the wrong place for the last word on
authority. Four facts, together:

1. The preflight reads the record **twice, at two different moments**.
   `requireAcceptedProfile(ports)` (`:514`) opens its own `ReadSession` and
   replays; `readState(ports)` (`:521`) replays again. `C03` gave every command
   one look at the record and left exactly this one alone, deliberately, because
   generalizing it is this session's work. So the command that starts a Run is
   the one command in the product whose own preflight is not one reading.
2. The values that preflight produced are **written under the lock**. The cached
   `decisionId` becomes the Run's authority (`:721`) and the cached `profile.mode`
   decides whether the Procedure may run at all (`:732`).
3. The engine checks that the cited Decision **exists** (`engine.ts:397-402`),
   never that it is the one that governs.
4. Re-acceptance is **explicitly supersession** (`cases.ts:277-281`): a second
   `continuity case accept` is how a publication grant is withdrawn.

Put together: a human may accept the Case again — withdrawing a grant — or accept
a new Project Profile — moving the mode or dropping a command binding — between
the moment the plan is read and the moment `run.started` is appended, and the Run
starts under the state the preflight saw. The publish **act** is not bypassed; it
re-derives the grant from a fresh replay at the moment of acting (`runs.ts:1173`)
and refuses. What crosses is the **start**: the record then says this attempt was
authorized by a Decision the Case has superseded, and ran under a Profile that no
longer governs.

`C04` closed the same shape for one field of one record: a served page is a
snapshot, so the act it proposes is re-judged under the writer lock
(ADR-0043 D-C). That ADR says plainly that it does not generalize — it is one
boolean over one Case's acceptance. **Generalizing it is this session, and a
`ResolvedRunPlan` is not that boolean with more fields.** A Run start has a dozen
authority-bearing inputs, and the work is to say what each of them is.

## D-A. One reading, one plan

`resolveRunPlan(ports, envelope, input)` opens **one** `ReadSession`, resolves
everything a Run start depends on from it, and returns one immutable value. The
locked start below it receives the plan and the writer's own session, and nothing
else.

```ts
export interface ResolvedRunPlan {
  readonly runId: string;
  readonly caseId: string;
  readonly caseRecord: Case;
  readonly signalId: string;
  readonly procedure: ResolvedDefinition<ProcedureDefinition>;
  readonly checkDefinitions: ReadonlyMap<string, ResolvedDefinition<CheckDefinition>>;
  readonly briefs: ReadonlyMap<string, ResolvedBrief>;
  readonly mode: ProjectMode;
  readonly authority: RunAuthority;
  readonly resume: { readonly plan: ResumePlan; readonly priorRunId: string } | null;
  readonly sourceRevision: SourceRevision;
  readonly publish: PublishPreflight | null;
  readonly diffOut?: string;
}
```

**Two lockless replays become one**, and the reduction is the point rather than
the saving: two replays are two moments, and a plan assembled across two moments
is the defect this session is about, in miniature, inside the preflight that was
supposed to prevent it.

`run-plan.ts` is where the preflight moves — `declaredChecks`, `preflightPublish`,
`assertProcedureChecksAreDeclared` and the definition, Brief and binding
assertions travel with it, verbatim. `runs.ts` keeps execution. The module
boundary is the lock boundary: **everything in `run-plan.ts` runs before any lock
is taken, and nothing in it runs after.**

**`ResolvedRunPlan` is not a public noun.** It appears in no schema, no event, no
CLI output and no Studio surface, exactly as `StudioCaseAct` does not
(ADR-0043's non-goals), and the program's explicit cut — "no `RunPlan` public
noun" — is honoured by that.

## D-B. Every input has one class, and this table is the rule

Item 2 of the work package, and the answer is four classes rather than a
per-field argument. **This table is the statement the exit gate asks for: one
authority and freshness rule per input, stated once.**

| Input                                    | Comes from                             | Class                                     | The rule                                                                                                                              |
| ---------------------------------------- | -------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Run id                                   | `ids.next('run')`, idempotency-seeded  | **immutable**                             | The same command mints the same id; a retry lands on the record's own guards.                                                         |
| Actor, correlation, causation            | the command envelope                   | **immutable**                             | The caller's, for the life of the command.                                                                                            |
| Case identity                            | typed, or the continued Run's record   | **immutable**                             | A continuation never retypes it (ADR-0034 D-E).                                                                                       |
| Case record — title, conditions, Signals | `case.opened`                          | **immutable**                             | An opened Case's record is never rewritten; only its acceptance and lifecycle move.                                                   |
| Case acceptance                          | the ledger                             | **revalidated** — engine                  | `startRun` re-judges it from the writer's replay. Unchanged by this session.                                                          |
| Case lifecycle                           | the ledger                             | **revalidated** — engine                  | A completed Case refuses a Run, exit 2. Unchanged by this session.                                                                    |
| Latest applicable Decision               | the ledger                             | **revalidated** — engine (new)            | The Run must cite the Case's **latest** Decision, not merely a recorded one. D-D.                                                     |
| Publication grant                        | that Decision's `scope`                | **revalidated with it**                   | A Decision is immutable once recorded, so the grant is a pure function of the id the engine revalidates. Re-derived again at the act. |
| Grant already spent                      | the ledger (`publishedCandidateUnder`) | **immutable across this window**          | It cannot move here without a crash, and the crash is `C08`'s row by name. D-C.                                                       |
| Accepted Profile identity                | the ledger, materialized on disk       | **revalidated** — the stamp               | The digest the plan resolved must still be the governing accepted digest. D-C.                                                        |
| `profile.mode`                           | the accepted Profile's bytes           | **derived**                               | Same bytes, same mode. Covered by the digest above.                                                                                   |
| Command and worker bindings              | the accepted Profile's bytes           | **derived**                               | Same bytes, same bindings. Covered by the digest above.                                                                               |
| Procedure definition and digest          | build constant, or an accepted file    | **digest-pinned**                         | Immutable once accepted, and provably so. D-F.                                                                                        |
| Check definitions and digests            | build constants                        | **digest-pinned**                         | Product-shipped only; a project Check cannot exist in this version.                                                                   |
| Brief text and digest                    | an accepted file                       | **digest-pinned**                         | The Procedure's rule verbatim (ADR-0025 D-B). D-F.                                                                                    |
| Resume disposition, prior Run state      | the ledger                             | **revalidated** — application             | `assertResumableNow` under the lock, after the sweep and the run lock (ADR-0034 D-J). Unchanged.                                      |
| A Run already at this id                 | the ledger                             | **revalidated** — application             | Re-asked under the lock. Unchanged.                                                                                                   |
| One Run at a time                        | the run lock                           | **revalidated** — application             | Acquired inside the write session; a live holder refuses at exit 3. Unchanged.                                                        |
| `attempt`                                | the ledger                             | **revalidated** — computed under the lock | Already the writer's own count. Unchanged.                                                                                            |
| Source revision                          | a `git` child process                  | **deliberately observational**            | Read once, outside the lock, and recorded as read. D-E.                                                                               |
| The candidate ref at the provider        | the network                            | **deliberately observational**            | `ls-remote` cannot run under the writer lock, and the act observes the provider again anyway.                                         |
| The `--diff-out` target                  | the filesystem                         | **deliberately observational**            | Judged before anything runs, so a refusal never arrives after a worker has worked.                                                    |

Four classes, and each one carries its own obligation:

- **immutable** — nothing to revalidate, and the ADR says why it cannot move;
- **digest-pinned** — the bytes are held in memory and their digest is recorded,
  and the pin behind them cannot move (D-F);
- **revalidated under the writer session** — re-derived from the writer's own
  replay, compared, and refused on any difference;
- **deliberately observational** — read at one moment, recorded as read, and
  **named here** so that no reader has to infer it from an omission.

## D-C. The stamp: what the writer re-derives, and where it sits

```ts
/**
 * Everything a Run's authority rests on that another command can move while the
 * plan is being prepared. Derived twice from the same function — once from the
 * plan's reading, once from the writer's replay — and compared whole.
 */
export interface RunAuthority {
  readonly profileDigest: string;
  readonly decisionId: string;
}

export function deriveRunAuthority(state: ProjectionState, caseId: string): RunAuthority | null;
```

**It costs nothing.** Both fields are already in the projection the write session
replayed; the derivation is pure and there is no I/O of any kind. That is what
makes it compatible with the matrix's last row rather than in tension with it.

**Two fields, and the third one this design first carried is deliberately not
here.** A spent publication grant looks like a third: `publishedCandidateUnder`
is derived from the ledger, and re-deriving it under the lock would cost nothing.
It is left out because the window does not exist without a crash. A publish that
reaches the provider is the last step of its Procedure, every declared Check has
passed by then — the gate requires it — and so the Run completes the Case. A
completed Case refuses the next Run **at the engine**. The only state in which a
grant is spent and the Case is still open is the one `preflightPublish`'s own
comment names: _a Run that published and was then interrupted._ That is a crash
boundary, and it is `C08`'s matrix row verbatim — "a crashed publish, then a
fresh Run under the same grant … never a second branch". Re-deriving it here
would be an untested half of a mechanism `C08` has to choose between two forms
of, and this session does not pre-empt that choice. **It is named here so that
`C08` inherits it stated rather than rediscovered.**

**Where it sits in the write session** is load-bearing, and the order is the one
`C04` established for the same reason (ADR-0043 D-C):

1. **after** the raced-Run short-circuit — a retry under the same idempotency key
   is one act observed twice, and it is answered as one, whatever moved
   underneath;
2. **before** the run lock is acquired — a stale plan is judged from a replay the
   writer already holds, and taking a second lock in order to refuse is the
   pattern ADR-0030 D-E names;
3. **before** the engine — because a Profile that moved from `mutating` to
   `observe` would otherwise be reported by `assertProcedureAllowed` as
   `mode-forbids-mutation` at **exit 1**, a typed domain outcome, when the true
   story is a stale plan and the honest answer is **exit 2**.

**What the comparison is over is what the plan depends on, not what changed.** A
Profile re-accepted with identical bytes has an identical digest, so it does not
refuse: the mode and every binding are what the plan resolved. A superseding
acceptance that genuinely moves the bytes does refuse, by name, naming which of
the three moved.

**The refusal is deterministic and appends nothing beyond the sweep it was owed.**
No `run.started`, no run lock taken, no executor invoked, no child process
spawned, no provider contacted. Exit 2, reason code `other` — no new reason code
enters, because a new code needs its own recorded decision and belongs with
`C11`'s typed explanations.

## D-D. The engine gets the Decision rule, because it is a rule about a transition

`engine.ts:397-402` refuses a Run citing a Decision the ledger does not contain.
It becomes:

> A Run cites the **latest** Decision on its Case, and re-accepting a Case is how
> a grant is withdrawn — so an attempt prepared under a superseded Decision does
> not start.

Two reasons it belongs in the engine rather than beside the stamp:

- it is a statement about the transition, and the engine is the transition
  authority (invariant 2). It then holds for **every** caller of `startRun`,
  including whatever `C06`'s compiler and `C09`'s continuation become, rather
  than for the one application function that happens to check it today;
- it needs nothing the engine does not already have. `startRun` holds the Case
  state and the Decision map; the rule is one comparison against
  `caseState.decisionIds.at(-1)`.

**No existing flow breaks.** `startRunCommand` has always read `.at(-1)`, fresh,
on both the fresh and the continuation paths, so a Run has never cited anything
else on purpose. Historical Runs are unaffected: this is a rule about starting,
not about decoding.

**The stamp does not duplicate it.** The stamp carries `decisionId` so that the
comparison it performs is over one coherent set of authority values, and the
refusal a person sees for a superseded Decision comes from the stamp — which
speaks first, before the run lock — while the engine's rule is the durable
statement that survives the application layer being rewritten. Where two
mechanisms judge one fact, this ADR says which is the rule (**the engine's**) and
which is the early, better-worded refusal (**the stamp's**).

## D-E. The source revision is observational, and the lock is the reason

The matrix leaves the classification to this session and requires that it be
stated once and proven. **It is observational**, and the argument is not a
preference:

- reading it spawns a `git` child process, and **no child process runs while the
  writer lock is held** (course correction C3, ADR-0030 D-B). Making it
  authoritative would mean either breaking that rule or refusing every Run whose
  tree moved during preparation, which is a product choice nobody has taken;
- it is already documented as an observation rather than a constraint. A Run
  "states what was true then; no surface compares it with a tree as it is now"
  (`runs.ts:709-711`, ADR-0024 D-D), and a continuation records its own fresh
  reading rather than inheriting one;
- the thing verification is actually bound to is not this field. A delegated Run
  clones at its own base revision and the candidate carries it; a Check reads
  evidence a step produced, not the tree.

So: **read once, in the plan, outside the lock, and recorded exactly as read.**
The proof asserts both halves — the recorded value is the value the plan read,
and `sourceRevision.read` is never called while the writer lock is held.

## D-F. The digest-pinned inputs cannot move, and that is provable

A Procedure, Brief or Check reaches the plan already pinned, and the pin behind
it **cannot change while the plan waits**:

- a **product-shipped** definition is a build constant. `OfficialDefinitionSource`
  parses and digests every shipped document in its constructor
  (`definitions.ts:112-130`); there is no file to edit and no acceptance to
  supersede;
- a **project-owned** Procedure loads only while its bytes hash to the digest an
  acceptance recorded (`project-definitions.ts:193-200`), and re-accepting the
  same `id@version` with different contents is **refused by the engine**
  (`engine.ts:156-166`): _a changed definition is a new version, never a
  rewrite._ Briefs carry that rule verbatim. So no sequence of commands can make
  `project.x@1.0.0` mean different bytes than the plan holds;
- project-provenance **Check** definitions do not exist in this version
  (`project-definitions.ts:110-120`), so every resolved Check is a build
  constant.

**The matrix's "the Procedure's bytes change on disk after it is loaded" row is
answered here, and the answer is not a re-read.** Editing the file after the plan
holds the definition changes neither what executes — the plan carries the bytes —
nor what is recorded, because `procedure_digest` is the digest of exactly those
bytes. The drift refusal fires where it can act on the answer: at the **load**,
and at the next command that loads it. Re-reading under the writer lock would
buy nothing and would cost, for a project Procedure, a **second full ledger
replay** — `acceptedProcedures` is `project(await ledger.read())`
(`composition.ts:104`) — plus a schema validation, which is precisely what the
same matrix's last row forbids.

**This is a recorded reason, as §6 requires, and not a skipped proof.** Three
assertions carry it: the loader refuses drifted bytes by name and at exit 2; a
file edited after the plan is resolved leaves the executed steps and the recorded
digest unchanged; and re-accepting a definition at a different digest is refused,
so the pin is immovable rather than merely unmoved.

## D-G. Item 7: no Profile provenance field, and this session is why

The program recommends a `profile_ref` or digest on the Run record, described only
as authorization provenance. **The decision is not to add one**, and the reason is
this session's own work rather than a reluctance to move a contract.

The Run record pins `procedure_digest` and `resolved_checks[].digest` because
those facts are **not otherwise in the ledger**: a product-shipped definition has
no acceptance event at all. The governing Profile is different — `profile.accepted`
events are in the ledger, ordered by `seq`, and there is exactly one accepted
Profile at any position in it. "Which reviewed configuration authorized this Run"
is therefore already answerable, exactly, as _the last `profile.accepted` before
this Run's `run.started`_.

**And it is exactly answerable because of D-C.** Before this session that
derivation could be wrong — the Run might have started under a Profile that was
not the last accepted one before its own event, which is the very defect R1 names.
After it, ledger position is the answer, by construction. Adding the field would
persist a fact the record already states, at the cost of envelope 0.10.0 and a
new field on every future Run; and the program forbids exactly that shape — a
field nothing needs is the dormant abstraction ADR-0042 D-H and ADR-0043 D-D both
refuse.

**So no contract version moves in this session.** `pnpm contracts:check` reports
no move, and that is the intended result rather than a check that happened to
pass.

## D-H. What runs under the writer lock, as a list

Item 6, and course correction C3 is not this session's to loosen. During the
`run.started` transition the following happen, and **nothing else**:

| Port        | Method                                 | Why it is there                                       |
| ----------- | -------------------------------------- | ----------------------------------------------------- |
| `lock`      | `acquire`, `release`                   | The write session itself.                             |
| `ledger`    | `read`, `append`                       | The writer's own replay, and the transition.          |
| `runLock`   | `inspect`, `reclaimIfStale`, `acquire` | The sweep's liveness question, and one Run at a time. |
| `profiles`  | `read`, `write`                        | The prologue's one repair path (ADR-0042 D-C).        |
| `clock`     | `now`                                  | The transition's timestamp.                           |
| `telemetry` | `startSpan`                            | One span per transition.                              |
| `digest`    | `sha256`                               | The materialization comparison.                       |

**Never**, while the writer lock is held: `definitions`, `briefs`,
`sourceRevision`, `publication`, `commands`, `workspace`, `models`, `checks`,
`reports`, `tracker`, `scanner`, `evidence`.

The assertion is `C04`'s instrument, pointed at a different question: a
method-granular port observer that records a call **only while the writer lock
reports itself held**, run over a complete `run start` including every step. It
is a characterization — it passes on the untouched tree — and saying so is the
honest report. What it adds is that the rule stops being a comment.

## The §6 matrix, row by row

The program wrote `C05`'s seven rows before this session started.

| Row                                         | Disposition                                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| A **new Profile** accepted at the boundary  | Red first. The stamp refuses; exit 2, no `run.started`, no run lock, no executor.                            |
| A **new Decision** recorded at the boundary | Red first. The stamp refuses and the engine's rule is the durable statement behind it (D-D).                 |
| Another process takes the **run lock**      | Characterization; exit 3, nothing beyond the sweep. Unchanged, and it must stay green.                       |
| The Case **completes**                      | Characterization; the engine refuses at exit 2. Unchanged, and it must stay green.                           |
| The **source revision** moves               | Classified **observational** and proven both ways (D-E).                                                     |
| The Procedure's **bytes change on disk**    | Answered at the pin, with a recorded reason and three assertions rather than a re-read under the lock (D-F). |
| What runs **inside** the lock               | Characterization, method-granular, over a whole Run (D-H).                                                   |

## Fail-first proofs, in order

1. **A new Profile crosses `run.started`.** A superseding acceptance commits at a
   deterministic seam between the plan's replay and the writer's. **Red**: the Run
   starts, under the mode and the bindings the preflight read, and the ledger
   grows by a `run.started` nobody's current configuration authorized.
2. **A new Decision crosses `run.started`.** A second `continuity case accept` at
   the same seam. **Red**: the Run starts citing a Decision the Case has
   superseded, and the record says that superseded Decision authorized it.
3. **The plan is one reading.** An instrumented ledger counts the projections a
   `run start` constructs before it takes the writer lock. **Red at two**, and it
   is two because `requireAcceptedProfile` and `readState` are two moments.
4. **The lock boundary**, and **the source revision**, and **the pin** — the three
   characterizations of D-E, D-F and D-H, green on the untouched tree, stated as
   characterizations rather than presented as failures, beside the two refusals
   at this boundary that already held: exit 3 under a live run lock, and the
   engine's refusal for a Case that completed underneath.

## Explicit non-goals

No `RunPlan` public noun, separate Case-specification subsystem, lease, epoch,
fence, or multiwriter coordination. No Procedure compiler (`C06`) — the plan
validates exactly what the preflight validates today and not one rule more. No
narrowing of `ApplicationPorts` (`C10`). No typed explanations (`C11`). No
persisted Profile provenance (D-G). No new reason code, exit code, event, schema,
executor, CLI verb or flag. No scenario porting. No change to what a Run does once
it has started.

## Consequences

### What is true after this session

**A Run starts only from one immutable plan, resolved from one reading, whose
authority the writer re-derives from its own replay.** The proof set is
`packages/core/src/run-authority.test.ts` — nine tests, of which three were red
on the untouched tree — beside one in `engine.test.ts` for the durable half.

| Proof                                                             | On the baseline                                                    | Now                                                                   |
| ----------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------- |
| A Profile accepted between the plan and the writer lock           | The Run starts, under the mode and the bindings the preflight read | Refused by name at exit 2; no `run.started`, no run lock, no executor |
| The Case accepted again at the same boundary                      | The Run starts citing the superseded Decision                      | Refused by name at exit 2; the record gains nothing                   |
| Projections a `run start` builds **before** the writer lock       | **2**                                                              | **1**                                                                 |
| Full replays across one `official.verify-declared-test` Run start | **6** (2 lockless + 4 transitions)                                 | **5** (1 lockless + 4 transitions)                                    |
| A Run citing a Decision its Case superseded, at the engine        | Accepted — existence was the whole test                            | Refused, for every caller of `startRun`                               |
| A Profile re-accepted with **identical bytes**                    | The Run starts                                                     | The Run starts — the digest did not move, so the plan is not stale    |

**The reduction from two lockless readings to one is the point rather than the
saving.** Two replays are two moments, and the command that starts a Run was the
one command in the product whose own preflight was not one reading — the defect
R1 names, in miniature, inside the preflight that exists to prevent it.

**Nothing else about a Run moved.** No schema, event, record, executor, exit
code, reason code, official Check, CLI verb or flag changed; **no contract
version moved**; the public vocabulary gained nothing. `ResolvedRunPlan`,
`RunAuthority` and `RunStartPlan` are internal and appear in no schema, no event,
no CLI output and no page. `pnpm demo` is **1,562 lines at the baseline and
1,562 at this branch, and after normalizing identifiers, digests, timestamps,
ports, paths, pids and durations the diff is empty** — no narration moved.
`pnpm test:consumer` is **686/686**, the floor `C01` set; `pnpm test:runner-arc`
is 65/65 across seven branches; guards stay at **nineteen**; the tap lane's
self-hosting facts and the claims register are green.

**Invariant 4's authority rule is what this session exercises**, and nothing
else. The human floor is untouched and is narrower than it was: a Run now
refuses to start under a Decision a person has replaced, so the Decision a Run
acts under is always the one a person most recently chose. Invariant 2's
enforcement point gains one rule and loses none. It demonstrates no other
invariant; invariant 5 is still exercised **in part** and invariant 7 is still
never demonstrated.

### What remains false

**R2, R3, R5 and R6 are untouched.** V1 is still only started — 41 bespoke
scenario drivers remain. P1, P2 and P3 stay proposed until `C14`.

**The grant's consumption across a crash is still open**, and D-C says why it is
not this session's: a publish that reaches the provider completes its Case, and a
completed Case refuses the next Run at the engine, so the only state in which a
grant is spent and the Case is still open is a crashed publish. That is `C08`'s
matrix row.

**The definitions adapter still replays the ledger to answer "what was
accepted".** `composition.ts:104` builds a whole projection per project-Procedure
load, so a `run start` against a project Procedure performs one replay this
session's count does not include, inside the adapter rather than in the command.
It is bounded and it is not authority — the accepted digest it reads cannot
move (D-F) — but it is the next replay to remove, and it belongs to `C12`'s
shared reviewed-artifact mechanics.

### Deviations from the design checkpoint

1. **The stamp lost its third field before the first production edit.** The
   design checkpoint carried `grantSpent`. Working out its proof showed the
   window does not exist without a crash, and the crash is `C08`'s row; D-C now
   carries the argument, and `preflightPublish` carries it at the call site.
2. **The plan carries the accepted Profile, not just its mode.** The execution
   loop reads the reviewed command bounds out of `profile.commands` at every
   `command`, `delegation` and worker step, so the plan holds the Profile it
   resolved and `mode` is read from it. One value, not two that must agree. For
   the same reason `resume` is the `ResumePlan` itself rather than a pair: the
   plan already names the Run it continues (`resumesRunId`), and D-A's sketch
   carried the id twice.
3. **`ids.next` is not called while the writer lock is held**, so D-H's table
   lists eight port methods rather than nine. Every identifier a Run start mints
   is minted while the plan is composed; event identifiers are the ledger
   adapter's own.
4. **Checkpoints 3, 4 and 5 are one commit.** The plan, the revalidation and the
   engine's rule are what make the three red proofs green; committing them apart
   would have meant committing a tree where a proof this session wrote was
   failing for a reason this session had already answered — the same judgment
   `C04` recorded.
5. **The already-landed short-circuit was split rather than moved.**
   `alreadyRunResult` did two jobs under one name: it decided whether a Run at
   this id had landed, and it rendered the result. The first is the plan's
   (`landedRun`), the second is the command's (`landedRunResult`), and the
   resolution carries the Procedure it loaded so the rendering is unchanged.
