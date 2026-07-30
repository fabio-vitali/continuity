# Invariant, enforcement, and failure-boundary matrix

> **Status: maintained matrix.** Created by consolidation session `C00`
> (2026-07-30). Every session that changes an enforcement point, a lock or crash
> boundary, or an executable proof updates the affected rows in the same commit;
> `C14` audits the whole against the code.

The eight product invariants live in
[`../engineering/agent-operating-contract.md`](../engineering/agent-operating-contract.md)
and their wording is not repeated or paraphrased here — this file says, for each
one, **where it is enforced, what happens at a lock or a crash, what proves it,
and where it does not hold**.

It exists because "resumable" and "in part" used to live in distant documents:
the invariant in the contract, the exception in an ADR, the proof in a test
nobody could name. A reader had to assemble the truth. Here it is assembled.

## 1. The matrix

### Invariant 1 — the Case is the primary product object

|                         |                                                                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authoritative state** | `case.opened` / `case.accepted` / `case.completed` events in the ledger; the reviewed proposal copied into `case.opened`.                                                  |
| **Enforcement point**   | The schemas (`case.schema.json`, `case-proposal.schema.json`) and the public vocabulary; Backlog and Audit exist only as queries over the same lifecycle.                  |
| **Lock boundary**       | Every Case transition happens inside one short write session.                                                                                                              |
| **Crash boundary**      | A crash mid-append leaves a torn tail, truncated on the next read; a crash between transitions leaves the Case at its last accepted state.                                 |
| **Executable proof**    | Engine unit tests; the consumer ladder's Case walks; `tools/self-host/increment-facts.test.ts` — every committed Case proposal matches the Case the ledger opened from it. |
| **Known exception**     | None.                                                                                                                                                                      |

### Invariant 2 — only the Case Engine accepts state transitions

|                         |                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authoritative state** | The ledger. There is no second store and no parallel write path.                                                                                                                                                                                                                                                                                                                                                                                         |
| **Enforcement point**   | `packages/core/src/engine.ts` — pure functions returning events; `withWriteSession` is the only thing that appends (`application/context.ts:250`).                                                                                                                                                                                                                                                                                                       |
| **Lock boundary**       | `withWriteSession` acquires the writer lock, replays, sweeps abandoned Runs, runs the body, releases. **The lock is held for one write session and never across a step**: no child process, no network request, no model call while it is held (C3, ADR-0030 D-B).                                                                                                                                                                                       |
| **Crash boundary**      | Fail-closed: the ledger schema-validates before writing, enforces `seq` contiguity, truncates only a torn tail, and refuses interior corruption. A crash while holding the lock leaves a stale PID file, taken over by the next writer with a warning.                                                                                                                                                                                                   |
| **Executable proof**    | `packages/core/src/engine.test.ts`; the transition property tests; boundary guards 13 and 16; the Studio port-surface proof, at **read/write granularity** since 2026-07-30 — it names which method of each allowed port is a read and fails on a write through any of them (`studio-snapshot.test.ts`, ADR-0043 D-F); `read-session.test.ts` — a read-only query writes no file and appends no event, over every query and every materialization state. |
| **Known exception**     | **None since 2026-07-30.** Until then one write happened outside every write session, deliberately: `requireAcceptedProfile` finished an interrupted `profile.json` materialization on read-only paths, without the lock, and the code called it "a real hole". `C03` moved it into `withWriteSession`'s prologue rather than weakening what it argued (ADR-0042 D-C).                                                                                   |

### Invariant 3 — Signals never gain mutation authority

|                         |                                                                                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Authoritative state** | `signal.captured` / `signal.deduplicated` events; correlation is proposal only.                                                                                                                                                            |
| **Enforcement point**   | The engine refuses any transition a Signal would authorize; `application/tracker.ts` cannot reach the Case or Run commands.                                                                                                                |
| **Lock boundary**       | Signal capture is one transition per Signal; a poll of _N_ known asks performs _N_ transitions and appends _N_ `signal.deduplicated` events.                                                                                               |
| **Crash boundary**      | A crash mid-poll leaves the Signals already captured and the rest unobserved; the next poll re-observes them, and deduplication is by fingerprint rather than by position.                                                                 |
| **Executable proof**    | Engine tests; consumer scenarios covering the poll, including "the line that finds nothing" (scenario `w`).                                                                                                                                |
| **Known exception**     | The claim that propose-only is **structural** is a claim about imports, not about capability: `ports.publication.pushCandidate` is reachable inside `tracker.ts` with no new import (finding R5 → `C10`). Present code does not misuse it. |

### Invariant 4 — a mutating Run requires human confirmation

|                         |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authoritative state** | The Case's latest `decision.recorded` event; a publication grant is a second entry in that Decision's `scope`, **derived from the ledger and stored nowhere**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Enforcement point**   | `resolveRunPlan` requires an acceptance Decision; the **engine** requires a Run to cite its Case's **latest** Decision, not merely a recorded one (`engine.ts`, ADR-0044 D-D); `preflightPublish` and the publish gate re-derive the grant, the gate re-reading the latest Decision at the moment of acting (`application/runs.ts`).                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Lock boundary**       | **Closed since 2026-07-30.** One `ResolvedRunPlan` is resolved from **one** lockless reading (`application/run-plan.ts`), and under the writer session the two values another command can move — the governing Profile's digest and the Case's latest Decision — are re-derived from the writer's own replay and compared before `run.started`. A stale plan refuses at exit 2, having taken no run lock, invoked no executor and appended nothing beyond the sweep it was owed. Every other input is immutable, digest-pinned, re-judged by the engine, or deliberately observational, and ADR-0044 D-B is the whole list. The **publish act still re-derives the grant fresh** at the moment of acting. Finding R1, closed by `C05`. |
| **Crash boundary**      | The Decision is durable before the Run; a crash cannot manufacture authority.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Executable proof**    | Consumer scenarios for the granted publish and its three refusals; `publish-step.test.ts`; `publication.test.ts`; `run-authority.test.ts` — a Profile or a Decision superseded between the plan and the writer lock refuses without starting a Run, the plan is exactly one reading, and the set of port methods called while the writer lock is held is asserted whole.                                                                                                                                                                                                                                                                                                                                                               |
| **Known exception**     | `--may-publish` is a plain flag with no TTY check and no confirmation, so a project-declared script, run **by name** inside a Run, could accept its own Case with a grant (core-spec §9, increment 30's trade). This grants nothing a process running as the operator did not already have; what a timer removes is the person who was watching. `publication.ts:23-25` overstates the defence and is scoped in `C02`.                                                                                                                                                                                                                                                                                                                 |

### Invariant 5 — a Run is one durable, resumable attempt bound to exact versions

|                                                           |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authoritative state**                                   | `run.started` (with Procedure id, version and digest, resolved Check digests, source revision, and `resumes_run_id` when it continues one), then one `run.step.completed` per step.                                                                                                                                                                                                                                                                                                                      |
| **Enforcement point**                                     | `application/resume-plan.ts` — a step is resumable exactly when everything a later step needs from it is on the record; a continuation is a **new Run** naming the one it continues; every command is re-run and every Check re-evaluated.                                                                                                                                                                                                                                                               |
| **Lock boundary**                                         | One write session per transition; the run lock carries the Run's liveness for its whole duration and refuses a second Run at **exit 3**.                                                                                                                                                                                                                                                                                                                                                                 |
| **Crash boundary**                                        | A Run whose process died stays `pending` until the next write session sweeps it to `interrupted` — the sweep runs **before** the session body, which is why "the refusal appended nothing" is false as usually stated and "nothing beyond the sweep it was owed" is true. `run.interrupted` is terminal.                                                                                                                                                                                                 |
| **Executable proof**                                      | `resume-plan.test.ts`; guard 17; the consumer ladder's resume scenarios; `tools/real-consumer/prove-arc.mjs`.                                                                                                                                                                                                                                                                                                                                                                                            |
| **Known exception — the invariant is exercised in part.** | A Procedure declaring a `delegation` or `publish` step **refuses continuation by name** (`resume-plan.ts:29-30`): the standalone clone is destroyed and no durable carrier exists, so a delegated Run is **redone, not continued**. This is build-order step 8, **blocked** on a decision (ADR-0035 D-B names its three refused sources). The invariant is **binding and unchanged** (owner's ruling, `development-loop.md` §4); the carrier is designed in ADR-0039 D-F and implemented in `C07`/`C09`. |

### Invariant 6 — completion follows declared Checks and Proof, not command success

|                         |                                                                                                                                                                                                                                                                                                                                          |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authoritative state** | `check.evaluated` events and the Proof references they bind; `case.completed`.                                                                                                                                                                                                                                                           |
| **Enforcement point**   | One reused `assessCompletion`; the engine reaches `case.completed` **only** through Check results, never through an exit code (`engine.ts`). Each result binds the Check definition digest and, through Proof references, the exact evidence read.                                                                                       |
| **Lock boundary**       | Each Check evaluation is one transition; the evaluation itself runs outside the lock.                                                                                                                                                                                                                                                    |
| **Crash boundary**      | A crash between running a command and appending its step loses the observation; a fresh attempt re-runs it. **No verification is ever carried across a continuation** — carrying a Check result forward is refused permanently, because it is this invariant negated.                                                                    |
| **Executable proof**    | Engine tests; the consumer ladder's failed-Check and blocked-Case scenarios; the demo's endings.                                                                                                                                                                                                                                         |
| **Known exception**     | Continuity verifies the conditions a human declared and **cannot tell whether they could have failed**: a Case whose conditions were already satisfied completes honestly and proves nothing (core-spec §9). Narrowed for _changes_ since increment 27 by the scope Check, which reads **where** a change landed and never what it says. |

### Invariant 7 — feedback Signals re-enter the Inbox without inherited authority

|                                           |                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authoritative state**                   | —                                                                                                                                                                                                                                                                                                                                                                                       |
| **Enforcement point**                     | —                                                                                                                                                                                                                                                                                                                                                                                       |
| **Lock boundary**                         | —                                                                                                                                                                                                                                                                                                                                                                                       |
| **Crash boundary**                        | —                                                                                                                                                                                                                                                                                                                                                                                       |
| **Executable proof**                      | **None, and none is possible as the product ships.**                                                                                                                                                                                                                                                                                                                                    |
| **Known exception — never demonstrated.** | There is **no producer of feedback Signals at all**: a Run's outcome is recorded as Run facts and read by a person, and the tracker poll skips every entry carrying `pull_request`, so Continuity's own candidate is never observed back. Deferral entry 19 carries it; its trigger has not fired and is **not owner-fireable**. **No report may present this invariant as exercised.** |

### Invariant 8 — scans begin deterministically; rescans propose diffs

|                         |                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authoritative state** | `profile.accepted` events; `.continuity/profile.json` as the materialization, re-verified by digest on every load.                                                                                                                                                                                                                                 |
| **Enforcement point**   | `packages/project` — the deterministic scanner; `diffProfile` for the rescan proposal; acceptance of a rescan is a **superseding** Decision, never a silent rewrite.                                                                                                                                                                               |
| **Lock boundary**       | Acceptance is one transition; the file is written after the event that authorizes it.                                                                                                                                                                                                                                                              |
| **Crash boundary**      | A crash between the acceptance event and the file leaves the **previous** accepted revision on disk beside a newer accepted digest. That is not drift: the record says exactly what to write. A read **observes** it and answers from the accepted bytes; the file is finished by the next command that takes the writer lock (ADR-0042 D-B, D-C). |
| **Executable proof**    | `tools/self-host/increment-facts.test.ts` — the committed Profile still hashes to its accepted digest, and a fresh deterministic scan proposes no change; the consumer ladder's rescan and superseding-acceptance scenarios; the real change half exercised on Nestfolio in increment 29.                                                          |
| **Known exception**     | Once accepted, a binding can be removed only by the project deleting its script (deferral entry 20). Semantic scan suggestions are not implemented; every shipped fact is deterministic.                                                                                                                                                           |

## 2. Where the boundaries are weakest

Three of the rows above name the same shape of defect — state read at one moment
and acted on at another — and they are the program's three highest-risk
sessions.

| Boundary                      | What can cross it                                                                                          | Session      |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------ |
| Lockless read → `run.started` | **Nothing, since 2026-07-30.** A Profile or Decision acceptance is re-derived under the writer session     | `C05`, done  |
| Provider write → local append | The whole publication: branch and pull request exist, the ledger records nothing, the grant reads standing | `C08`        |
| Run end → continuation        | The delegated worker's tree, which no longer exists                                                        | `C07`, `C09` |

## 3. Refusal precedence

**The rule, stated once so that no test has to discover it again.**

Refusals are ordered by **layer**, and the order is a consequence of lock
topology rather than a list anybody maintains:

1. **The lockless application preflight**, before any lock is taken. Unknown
   Case; continuation refusals; unbound command or worker refs; publish-step
   rules; Brief resolution and digest drift; the `--diff-out` target; Check
   declaration and delegation-evidence rules; a missing acceptance Decision; and
   **`preflightPublish`** — the spent grant. Exit **2**, nothing appended, the
   provider not contacted. The reason it is first is recorded in the code
   (`runs.ts:514-518`, ADR-0030 D-E): _a refusal that waits for a lock is a
   refusal that made somebody wait for nothing._
2. **The run lock**, taken inside the first write session and after that
   session's sweep. A live Run refuses a second one at exit **3**, with nothing
   beyond the sweep it was owed.
3. **The engine**, inside the write session. A completed Case refuses a Run —
   `Case … is completed and cannot start a Run` — at exit **2**, with nothing
   beyond the sweep; and since 2026-07-30 a Run citing a Decision its Case has
   superseded is refused there too (ADR-0044 D-D).

**Between layers 1 and 2 there is now one more judgment**, and it is the writer's
own: the stale-plan refusal (`assertRunAuthorityUnmoved`) runs inside the first
write session, after the idempotency short-circuit and **before** the run lock,
because it is decided from a replay the session already holds. Taking a second
lock in order to refuse is the pattern layer 1 exists to avoid.

**Between layers the order is specified: 1 before 2 before 3.** So the
spent-grant refusal precedes the completed-Case refusal, which is what increment
30 observed on a real machine. It was recorded then as a discovery about lock
topology; it is a **rule**, and this is where it is stated.

**Within layer 1 the order is unspecified by design.** Those refusals are
independent judgments over the same lockless read; they run in source order, and
no product surface promises which of two independently-failing preflights speaks
first. A test that pins an ordering **within** layer 1 is pinning an
implementation detail — layer boundaries are the contract.

`tools/consumer-test/run-consumer-test.mjs` asserts the layer-1-before-layer-3
case ("the grant refusal comes first — before the completed Case is ever
consulted"), and its comment points here.
