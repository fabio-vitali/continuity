# The consolidation program (C00–C14)

> **Status: active.** Adopted 2026-07-30 by product decision (ADR-0039), which
> records the owner's own words. This document is the canonical, in-repository
> statement of the program: its authority, its cadence, its queue freeze, its
> session contract, and the fifteen sessions in order. It replaces the external
> proposal it was derived from (`review-2026-07-30-plan.md`, revision 2), which
> no longer exists as a separate file.
>
> **Authority.** For work inside the program this document is read with
> [`agent-operating-contract.md`](agent-operating-contract.md) and
> [`development-loop.md`](development-loop.md), not after them. Where they
> disagree, the operating contract's durable sections win, then this document,
> then the development loop's cadence. This document changes nothing durable: it
> narrows what a session may do, and it expires.
>
> **Evidence base.** The findings this program answers were verified in
> [`docs/review/2026-07-30-consolidated-architectural-review.md`](../review/2026-07-30-consolidated-architectural-review.md);
> the state of the repository before the program began is
> [`docs/review/2026-07-30-consolidation-baseline-inventory.md`](../review/2026-07-30-consolidation-baseline-inventory.md).
> Both are dated snapshots. Neither is updated as the program runs — progress is
> recorded in §2 of this document.

## 1. What the program is, and what it is not

Continuity's static core did not fragment: one transition authority, one schema
authority, one append-only fail-closed ledger, digest-pinned review seams, and
concepts that actually retire. Its dynamic seams did — at the concurrency and
crash boundaries the increment loop never named — and so did everything no
trigger forces open: cross-command consistency, the scenario apparatus, and the
documentation set.

The program is a **bounded consolidation**, not a rewrite. It preserves, without
exception:

- the Case Engine as the sole lifecycle transition authority;
- the append-only JSONL ledger as accepted portable truth;
- projection and replay as the read model;
- the small public vocabulary;
- explicit Decisions and the human approval floor;
- version-bound Procedures, Briefs, Checks, and Profiles;
- the closed set of typed executors;
- the separation of execution from verification; and
- the two-operation publication boundary — push a candidate branch, open a pull
  request, never merge.

**When the program closes**, one command will read one coherent state, one Run
start will have one revalidated authority rule, delegated work will survive the
loss of a temporary workspace, publication will be reconcilable across every
known crash boundary, surfaces will reach only the capabilities their role
requires, the validation apparatus will grow by declarative scenario rather than
by hand-cloned function, and no repository document will make a checkably false
claim about the repository.

**It does not claim** exactly-once network effects, multi-user safety,
multi-Run concurrency, machine-loss recovery, autonomous scheduling, or a new
storage architecture.

### 1.1 Decisions this program carries in

Four questions were settled before the sequence was written; a session may not
re-open them, and each is recorded in ADR-0039.

| Question                                                            | Decision                                                                                                                                                                                                              | Consequence                                                                                                                                                                    |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Does invariant 5 still cover delegated and publishing resumability? | **Yes, and it is binding.** The owner settled it on 2026-07-29 (`development-loop.md` §4): an implementation gap is closed by implementing, never by weakening the invariant.                                         | The program selects and implements a durable carrier (`C07`). Narrowing the invariant is not an ordinary session's option.                                                     |
| Did deferral entry 6's **machinery half** fire?                     | **Yes — adjudicated in ADR-0039.** Its observed trigger names unattended dispatch; increment 30 performed one.                                                                                                        | Only a **publication-specific** claim-or-reservation and reconciliation lifecycle is admitted, in `C08`. No generic Effect Broker, queue, supervisor, or capability framework. |
| Is the publication gap an intent-durability gap?                    | **No.** The event schema's no-outbox argument is accepted as fact: the reviewed Procedure, the recorded grant, `run.started`, and a ref that is a pure function of the Run id make the intent durable before the act. | The gaps are the durable **observation**, the **reconciliation**, and **grant consumption** robust to a lost append. `C08` must engage that argument on the record.            |
| Apparatus before core surgery, or after?                            | **Before.** The ladders are the regression net every later session stands on.                                                                                                                                         | `C01` and `C02` precede the read-session and authority work.                                                                                                                   |

### 1.2 Findings, and the session that answers each

Every finding of the consolidated review, with its state. A session closes a
finding by name in its own ADR; this table is updated in the same commit.

| Finding | Short name                                                          | Answered by                                                          | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------- | ------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1      | Run-start authority read before the lock, not revalidated under it  | `C05`                                                                | **closed** — one `ResolvedRunPlan` resolved from one lockless reading; every input classified as immutable, digest-pinned, revalidated under the writer session, or deliberately observational; the governing Profile's digest and the Case's latest Decision re-derived from the writer's own replay before `run.started`; the engine refuses a Run citing a superseded Decision (ADR-0044)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| R2      | Publication not recoverable; the grant can be double-spent          | `C08`                                                                | **closed** — the reservation is **derived, not persisted**, and `C07` supplied what the schema's no-outbox argument was missing: the record names the candidate's ref _and commit_ before the first provider write, so a recovery tells its own branch from somebody else's. The publish arm observes before it acts and both writes are conditional; the preflight refuses a fresh Run under a grant whose prior candidate the provider still holds; conflict fails closed with a closed-enum observation and no force-push, retarget, merge, comment, close or delete. Envelope 0.10.0 → 0.11.0 (ADR-0047). The `matching` arms are proven and reach production only through `C09`'s continuation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| R3      | The principal flow cannot satisfy invariant 5                       | `C07`, `C09`                                                         | **closed** — `C07` made the candidate durable (ADR-0046) and `C09` continues from it (ADR-0048). `resume-plan.ts`'s allowlist became a **total function** over the executor set: `delegation` is **restored** from the artifact its record names, `publish` is **reconciled** under the origin Run's own identity, and a sixth executor kind fails to compile rather than being admitted by omission. A continuation re-runs every command, re-evaluates every Check, carries no verification, and cannot create a second branch under one grant — the provider's own branch count says so, at the packed CLI against a real git server. **Build-order step 8 is landed**, and invariant 5 was closed by implementing rather than by weakening. What still refuses, by name: a delegation step whose record names no candidate.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| R4      | No command-scoped read snapshot; reads can write                    | `C03`, `C04`                                                         | **closed** — one command opens one `ReadSession` and every read-only query answers from it (ADR-0042); one Studio document derives from one reading in both modes, the served act reads one Case and re-derives it under the writer lock, the rendered count agrees with its label, and "a read appends no event and writes no file" is proven at read/write granularity (ADR-0043)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| R5      | Capability boundaries are lexical where they claim to be structural | `C10`                                                                | **closed** — fourteen application entry points and `ReadSession.ports` declare the capabilities they hold, as `Pick`s over the aggregate, so every composition root still hands over one constructed object and no call site casts. The five executor arms became module-scope functions, each with its own port type, because a block cannot narrow what its enclosing parameter still has in scope. Thirty-nine type-level fixtures, executed by `pnpm typecheck` and failing in both directions, prove that a poll cannot accept a Case, a Studio cannot publish and no non-publication executor can ask for a provider credential (ADR-0049). (Stated as **thirty** until `C14` counted them as thirty-seven; increment 32 converted two negatives into positives when the acceptance commands' declarations narrowed, ADR-0055; increment 34 converted two more when the served surface gained the run capability whose plan can never publish, ADR-0057 D-C; and increment 35 converted one **back to a negative**, because accepting a Project Profile came to need the shipped Model Catalog and a poll holds none, ADR-0058 D-D. A type separates two commands exactly when their port needs differ, so the count moves in both directions as needs do. Increment 39 added four — a document build may inspect the run lock and may neither take it nor reclaim a dead one, and neither preflight it compiled holds a lock port at all (ADR-0062 D-6) — and increment 40 added the one that was claimed and not compiled: the **third** preflight, `readStudioRunStart`, which had been covered only by the incidental fact that its parameter is spelled `QueryPorts` too (ADR-0063 D-8.6). The count is checked by `doc-claims.test.ts` rather than restated.) **Both halves are stated:** a narrowed type keeps a command out of a surface exactly when the command needs a port the surface lacks, so guards 13 and 16 keep the clauses it cannot hold — accepting a Project Profile from the poll; the served surface's Case-opening clause moved with increment 32's admission (ADR-0055 D-H) — and gain the cast no type can forbid. Guards stay nineteen |
| R6      | Execution semantics spread; the seams drift apart                   | `C06`, `C11`                                                         | **closed** — `C06` closed the execution half: one pure compiler judges a Procedure's dataflow for both Procedure kinds and both paths, an unrunnable Procedure is refused before `run.started`, the executor loop is a closed table over the compiled plan whose last arm takes `never`, and no structural refusal leaves a started Run without a recorded outcome (ADR-0045). `C11` closes the explanation half: `explainRun` returns a type generated from the schema instead of `Record<string, unknown>`, every step carries `details` discriminated on `kind` with one variant per executor kind, the publication facts stay structural from the record to both surfaces, and the ninety-six untyped reads that decoded the document again in `studio.ts` are zero. **No fact round-trips through prose** — the one rendering a surface parsed back by its own labels is gone, and so are the two consumer-ladder assertions that read it by substring. One module answers what a continuation carries, for the page and for the command, and it classifies by `CONTINUATION_OF`'s disposition rather than by an executor's name; the page and the command had disagreed in three ways, and a proof holds each. The contract moves additively, `0.5.0` → `0.6.0`, and every version this product ever wrote still decodes — six fixtures, and a companion schema for the retired fused-status shape (ADR-0050).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| V1      | The scenario ladders are the binding constraint on future work      | `C01`                                                                | **started** — one engine under both ladders, five scenarios ported, guard 19 makes it the only door; 41 bespoke drivers remain, ported under later sessions' normal work (ADR-0040)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| V2      | Test lanes overlap                                                  | `C13`                                                                | **closed** — verification is §4.6's eight lanes, each with an owner sentence and a command, and every test file runs in exactly one of them. `tools/lanes/lanes.mjs` is the one authority and lists files one by one rather than by glob; the root vitest config builds one project per lane from it, and `lane-assignment.test.ts` fails when a file belongs to two lanes or to none, when a script outside a lane starts a test runner, or when a lane 1–3 proof reads this repository's own record or prose. Lane 3's membership is §6's own matrices, one owner per matrix. The 44 files under `packages/` ran twice per verify and now run once: 105 file executions became 65, and 1,652 test executions became 1,024, while distinct coverage grew (ADR-0052)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| V3      | The property model no longer represents the transition space        | `C13`                                                                | **closed** — the model drives the transition space this build writes: every event is encoded through the product's own codec at the current envelope version and refused by it if it does not satisfy the schema, where before nothing in the model had ever been schema-checked and what it stamped, `0.1.0`, the envelope refuses for the first event the engine emits today. Its Procedure is at the version derived from the shipped schema. Supersession is reachable for the first time — a second Profile identity, a second Decision — and the two "at most one acceptance" assertions, which were properties of the driver's inputs, are replaced by the two they stood in for. Historical decoding stays lane 2's, stated as a decision (ADR-0052 D-E)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| V4      | The headline integrity property does not travel with the product    | `C13`                                                                | **closed** — `continuity verify-history` is a product command: it reads a project's own committed ledger revisions from git and judges them append-only within their format epoch across at most one digest-linked seam, in any clone. The packed-consumer ladder exercises it in one, including a rolled-back history refused at exit 1. **The self-host lane keeps its own implementation of the same rule**, deliberately, so that a defect in the product cannot make this repository's judgment of itself agree with it — the common-mode false pass §7 names. Not a ledger hash chain, which stays its own recorded decision (ADR-0052 D-G)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| D1      | Documentation currency is governed by loop-wiring, not importance   | `C00` (dispositions), `C02` (edits + guard)                          | **closed** — every disposition executed; `tools/self-host/doc-claims.test.ts` keeps seven claims true, and the register in [`doc-currency-inventory.md`](doc-currency-inventory.md) is the standing list (ADR-0041)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| D2      | No single artifact states the accepted current architecture         | `C00`                                                                | **closed** — [`current-architecture.md`](../architecture/current-architecture.md), the active ADR index, and this document                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| D3      | Development permissions contradict themselves                       | `C00`                                                                | **closed** — all four sites reconciled                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| P1      | Attention is trigger-gated; no endogenous wide look                 | `C14` (adoption)                                                     | **adopted 2026-08-01** on the owner's delegated decision, superseding his first answer of the day before: a bounded whole-repository review opens the design session of every tenth runtime increment (increment 40 first), owner-fireable anytime in between (`development-loop.md` §"Standing decisions" 5.1, ADR-0053 dated note)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| P2      | Correction lag institutionalized at one increment                   | `C14` (adoption)                                                     | **adopted 2026-08-01**: the four-bound same-increment correction slot — own subject, no contract move, fail-first proof, own heading in the closing report (`development-loop.md` §"Standing decisions" 5.2, ADR-0053 dated note)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| P3      | The process surface only accretes                                   | `C14` (adoption)                                                     | **adopted 2026-08-01**: guards and wording rules may retire with a dated note and an equivalent-defence proof in the status index; deferral entries stay owner-only. Nothing retired on adoption day; the first eligible case is named in the index (`development-loop.md` §"Standing decisions" 5.3, ADR-0053 dated note)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| P4      | Refusals and wording governed by emergence, not statement           | `C00` (precedence), `C02` (capability sentence), `C11` (typed facts) | precedence stated; the served-mode capability sentence is **one constant** both surfaces render, and one word moved with it (ADR-0041 D-G); typed facts open until `C11`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## 2. Program status

| Session                                                        | Branch                                  | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Accepted commit                                                    |
| -------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `C00` Activate consolidation and settle boundaries             | `consolidation/00-activate`             | **complete 2026-07-30**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 683 consumer assertions, no contract version moved                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `08f8b68`                                                          |
| `C01` Scenario engine under both ladders                       | `consolidation/01-scenario-engine`      | **complete 2026-07-30**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 686 consumer assertions, guards 18 → 19, no contract version moved                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `af542e8`                                                          |
| `C02` Documentation currency and single-sourcing               | `consolidation/02-currency`             | **complete 2026-07-30**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 686 consumer assertions, guards stay 19, no contract version moved                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `0371e75`                                                          |
| `C03` Pure Profile resolution and command-scoped `ReadSession` | `consolidation/03-read-session`         | **complete 2026-07-30**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 686 consumer assertions, guards stay 19, no contract version moved                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `4552654`                                                          |
| `C04` Atomic Studio snapshot                                   | `consolidation/04-studio-snapshot`      | **complete 2026-07-30**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 686 consumer assertions, guards stay 19, no contract version moved; one demo narration line moved, by an item in the work package                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `01b2539`                                                          |
| `C05` Resolved Run authority and `run.started` linearization   | `consolidation/05-run-authority`        | **complete 2026-07-30**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 686 consumer assertions, guards stay 19, no contract version moved, demo narration unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `ca36f1f`                                                          |
| `C06` Compile Procedures into one closed execution plan        | `consolidation/06-procedure-compiler`   | **complete 2026-07-30**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 686 consumer assertions, guards stay 19, no contract version moved, demo narration unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `6afc606`                                                          |
| `C07` Durable delegated candidate artifact                     | `consolidation/07-durable-candidate`    | **complete 2026-07-31**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 693 consumer assertions, guards stay 19, **one contract version moved** — the event envelope 0.9.0 → 0.10.0, predicted by ADR-0039 D-F — demo narration unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                                | the tip of that branch — `C08`'s handoff names the exact commit    |
| `C08` Durable publication reconciliation                       | `consolidation/08-publication-recovery` | **complete 2026-07-31**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 696 consumer assertions, guards stay 19, **one contract version moved** — the event envelope 0.10.0 → 0.11.0, decided by the rule rather than argued — demo narration unchanged                                                                                                                                                                                                                                                                                                                                                                                                                                                  | the tip of that branch — `C09`'s handoff names the exact commit    |
| `C09` Delegated and publishing continuation                    | `consolidation/09-delegated-resume`     | **complete 2026-07-31**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 702 consumer assertions, guards stay 19, **no contract version moved** — one reason code added, `publication-unsettled`, which is not an envelope move; **one demo narration passage moved**, because the demo prints a product refusal verbatim and that refusal changed                                                                                                                                                                                                                                                                                                                                                        | the tip of that branch — `C10`'s handoff names the exact commit    |
| `C10` Capability-shaped boundaries and closed handlers         | `consolidation/10-capabilities`         | **complete 2026-07-31**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 702 consumer assertions, guards stay 19, **no contract version moved**, **demo narration byte-identical to the baseline after normalization** — zero passages moved                                                                                                                                                                                                                                                                                                                                                                                                                                                              | the tip of that branch — `C11`'s handoff names the exact commit    |
| `C11` Typed explanations                                       | `consolidation/11-typed-explanations`   | **complete 2026-07-31**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 703 consumer assertions, guards stay 19, **one contract version moved** — the run explanation 0.5.0 → 0.6.0, predicted by the work package — **demo narration byte-identical to the baseline after normalization**, zero passages moved                                                                                                                                                                                                                                                                                                                                                                                          | the tip of that branch — `C12`'s handoff names the exact commit    |
| `C12` Shared registries and reviewed-artifact mechanics        | `consolidation/12-shared-mechanics`     | **complete 2026-07-31**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 703 consumer assertions, guards stay 19, **no contract version moved**, **demo narration byte-identical to the baseline after normalization** — zero passages moved. Thirteen duplicate implementations deleted, eight shared mechanisms introduced, five duplications retained and argued; **code lines went up by 162**, and ADR-0051 D-H says so                                                                                                                                                                                                                                                                              | the tip of that branch — `C13`'s handoff names the exact commit    |
| `C13` Verification lanes and property repair                   | `consolidation/13-validation`           | **complete 2026-07-31**, **accepted 2026-07-31**; `pnpm verify` green by exit code, 708 consumer assertions, guards stay 19, **no contract version moved**, **demo narration byte-identical to the baseline after normalization** — zero passages moved. Eight lanes with one owner and one command each, every test file in exactly one; **file executions 105 → 65 and test executions 1,652 → 1,024** while distinct coverage grew by 4 files and 53 assertions. **One authoritative record moved and it is not a contract**: this repository's own Project Profile was re-accepted as a rescan, `prof-4598f4147bbe` superseding `prof-26306ef50a40`, because both changed script bodies are recorded facts of it | the tip of that branch — `C14`'s handoff names the exact commit    |
| `C14` Whole-system closing audit and queue reopening           | `consolidation/14-close`                | **complete 2026-07-31**, **accepted 2026-07-31**; `pnpm verify` green by exit code **and every one of the eight lanes reported separately**, 708 consumer assertions, guards stay 19, **no contract version moved**, **demo narration byte-identical to the baseline after normalization** — zero passages moved. **Eighteen of the nineteen audit gates hold against executed commands; gate 19 failed on four false statements in maintained records**, all corrected here and two of them turned into checkable claims. The ADR-numbering convention is re-pointed and ADR-0038 is disposed of, in the same session that moved the phase heading (ADR-0053)                                                       | the tip of that branch — the closing report names the exact commit |

Each session updates this table in its own closing commit: its state, and the
commit its successor starts from.

## 3. Consolidation mode

### 3.1 The queue freeze, and the register

All non-consolidation implementation sessions are deferred until `C14` passes
and the owner accepts the closing report.

**The frozen next-in-queue handoff**, registered here so that no session has to
find it:

```text
~/continuity-handoffs/inc31-design.md
SHA-256 2cc7291aed280b965c344df9dbd6e8cb917c56c95b22ad9da50eb91ac3a62bff
```

Verified byte-for-byte by `C00` on 2026-07-30. It is **pre-consolidation
evidence**: it must not be executed, edited in place, or used as the
post-consolidation increment-31 brief. After `C14` a new increment-31 design
handoff is generated from the consolidated baseline; the old bytes stay
identifiable by the digest above.

> **Done, 2026-07-31.** The digest was re-verified intact at the close — the file
> was never executed and never edited — and the bytes are archived as
> `~/continuity-handoffs/inc31-design.pre-consolidation.md`, which still hashes
> to the value above. `~/continuity-handoffs/inc31-design.md` is now the brief
> **regenerated from the accepted commit** `8223bda`, and it carries the old
> one's four candidate destinations and its vision question forward, corrected
> for what the program did.

The freeze covers: new executor kinds; new evidence sources; new writers or
external effects; new Studio actions; new API or MCP clients; new unattended
behaviour; new provider abstractions; feature work selected by the current
increment-31 brief; and any resumability implementation that still depends on a
temporary workspace.

Isolated security fixes, historical contract-compatibility fixes, and
maintenance inside an existing closed mechanism may proceed only when they do
not expand a frozen seam. If such work is not urgent, it joins the deferred
queue.

**No unattended schedule runs while the program does.** `C00` verified that none
is armed (baseline inventory §5); a session that arms one has left the program.

### 3.2 Session and branch namespace

Each session in §5 is one consolidation increment and one agent session:

```text
Handoff: ~/continuity-handoffs/consolidation-CC-slug.md
Branch:  consolidation/CC-slug
```

`CC` is the two-digit consolidation number. A session starts from the commit its
predecessor accepted. It does not consume or renumber a runtime increment.

If a tool process or context window ends, the next invocation resumes the **same**
session from its recorded checkpoint. It does not create another increment,
change scope, or select a different destination.

Every handoff names exactly one primary execution surface (Claude Code or
Codex), one model, one reasoning effort, one baseline commit, one branch, one
predecessor, one program revision, and one next handoff to produce.

Model and effort are operational metadata, not product architecture. They may
differ between sessions; they do not change **within** a session merely because
a checkpoint was resumed. The program default is the pair every handoff from
runtime increment 26 onward has carried, in the same position and words:

```text
> **Recommended model: Opus 5, xhigh effort.**
```

Consolidation sessions are not easier than the increments that established that
default. `C02` (risk low) and `C12` (low-to-medium) are the only places a lower
effort is defensible, and that stays the owner's call when the handoff is
written.

### 3.3 The temporary one-session cadence

The normal development loop separates design from implementation. Consolidation
uses **one session per increment**, containing both phases explicitly, because
the owner asked for exactly that. His words and the decision are recorded in
**ADR-0039**; the exception **expires when `C14` closes**, and runtime increment
31 returns to the normal loop unless the owner decides otherwise.

Every consolidation session therefore contains, in order:

1. **Reconstruction and design checkpoint** — reproduce the named defect or
   missing guarantee; state the intended mechanism and its authoritative state;
   enumerate contract and compatibility effects; attack the design for hidden
   scope growth; record the checkpoint before production edits.
2. **Implementation and proof checkpoint** — add the first failing deterministic
   proof; implement only the accepted local design; delete the superseded
   mechanism where safe; run the relevant verification lanes; update the current
   architecture and this document's status.

**If reconstruction invalidates the increment's premise**, or reveals a product
choice outside this program, the session stops after the design checkpoint,
records what it found, and continues with whatever else its work package
contains. It must not invent a different feature. The queue stays frozen while
the owner resolves the choice.

## 4. The contract every session shares

### 4.1 Required inputs

Repository path, toolchain, language rule, and authority order; baseline branch
and commit; dirty-worktree instructions; this document and the current status;
the exact directly relevant specifications, ADRs, source files, and tests;
predecessor outputs and unresolved observations; and the deferred-queue
statement.

Historical ADRs remain immutable. Supersession, partial implementation, and a
fired trigger are recorded in a new ADR and in
[`docs/decisions/README.md`](../decisions/README.md), never by editing an old
one.

### 4.2 Honest claim and limit

Each handoff states in plain language what becomes true if the session passes;
what remains false, partial, or deferred; which durable invariants it touches;
which source is authoritative for every new fact; and which external actions are
prohibited.

**This program authorizes no push, no pull request, no issue mutation, no merge,
no tag, no release, and no other provider write.** A later handoff may include
such an act only when the owner's applicable authorization is explicit in that
handoff. The standing publishing grant in the operating contract is not
withdrawn — the program simply does not exercise it.

### 4.3 Scope controls

Every session lists in-scope files or subsystems; explicit non-goals; contract
versions that may move; historical versions that must still decode; the general
mechanism being extended; why a new mechanism is unavoidable, if one is
introduced; and which old path, switch, guard, adapter, or parser it expects to
remove.

**No session may introduce a public noun or a generic framework without showing
a net simplification against an existing mechanism.**

### 4.4 Fail-first proof

The first executable change is a deterministic characterization, interleaving,
crash, type-negative, compatibility, or black-box test that fails **for the
named reason**. The implementation makes that proof pass without weakening an
existing assertion.

A documentation-only session instead opens with a traceable baseline inventory
that demonstrates each defect, with file and line, before correcting it.

### 4.5 Checkpoints and resumption

Small, independently green checkpoints. After each one the session records: the
current commit and worktree state; tests already green; the next exact
operation; known deviations from the design checkpoint; and whether public
contracts or authoritative state moved. A resumed session reads that record
before editing.

### 4.6 Verification lanes

Each session runs the smallest relevant lanes during development and the
complete applicable set before closing:

1. product correctness;
2. public contract compatibility and historical decoding;
3. deterministic concurrency or crash behaviour;
4. packed-consumer behaviour;
5. Studio/browser behaviour;
6. self-host record integrity;
7. process and branch compliance; and
8. demo narration.

`pnpm verify` is the program-wide baseline, never a substitute for the
increment-specific falsification.

**Two standing self-host facts** every session must keep true, both asserted by
`tools/self-host/increment-facts.test.ts`:

- the operating contract's phase heading still matches `## Current phase:
Runtime increment <N>`, and the ADR that records the phase exists and is at
  status **Proposed**. While the program ran, `N` was **30** and that ADR was
  **ADR-0038**, which therefore **stayed `Proposed`** — no consolidation session
  marked it `Accepted`;
- nothing outside `.continuity/` is uncommitted when the lane runs.

**Two dated corrections to the paragraph above, both `C14`'s** (2026-07-31,
ADR-0053):

- it said **"lane-7 facts"**, meaning the _old_ verification list's item 7,
  `pnpm test:tap`. After `C13` that is **lane 6**, `pnpm lane:6-self-host`, and a
  reader arriving here would have looked in the wrong lane. Nothing false
  followed and neither fact changed; the phrase now names the lane by what it
  owns. Rewriting this was beyond `C13`'s status update, which is why `C13`
  recorded it (ADR-0052 D-K.8) rather than doing it;
- the ADR was found by the arithmetic `N + 8` until `C14` re-pointed it. That
  arithmetic **stopped failing rather than started**: with the heading naming
  increment 31 it resolves to ADR-0039, which is `Proposed` and names increment
  31 in its own prose. The phase section now names its own decision record on one
  line, and the fact requires that ADR to be the newest in the sequence and to
  have a row in the active index (ADR-0053 D-B).

### 4.7 Complexity delta

Every closing report measures and explains the delta for the relevant metrics —
full ledger replays per command; broad application capabilities reachable by
each surface; executor-kind switch sites; active architecture and status
sources; lexical guards and allowlist entries; duplicated scenario drivers and
lines added to the ladders; checkable documentation claims failing the claims
guard; public nouns, event kinds, reason codes, and contract versions; and the
duration and duplication of verification lanes.

The baseline for all of them is the inventory's §4. An increase is acceptable
only when it closes a named correctness gap and the report says how it stays
bounded.

### 4.8 Session closure

A session closes only when its exit gate is green; the current architecture and
this document's status match the code; no unrelated user changes were included;
the honest claim and limit are updated from observed results; the next handoff
is complete and points at the accepted commit; and the deferred queue remains
visibly frozen.

## 5. The sessions

### Dependency order

```text
C00 → C01 → C02 → C03 → C04 → C05 → C06 → C07 → C08 → C09 → C10 → C11 → C12 → C13 → C14
```

**This chain is the mandatory execution order and the only source of a session's
baseline commit.** Each entry's `Depends on` field is a different statement: it
names that session's _semantic_ prerequisites — which results must already be
true — and never a branch point. Where the two differ, the chain wins. `C05`,
for example, depends semantically on `C03` alone but still starts from the
commit `C04` accepted.

The sequence is serial on purpose. Read-only review may happen in parallel;
parallel implementation branches must not create competing authority or contract
migrations.

---

### C00 — Activate consolidation and settle boundaries

**Risk:** governance and architecture; no runtime behaviour change.

**Outcome.** One canonical description of the implemented system, and a
temporary consolidation mode that is executable without reconstructing
thirty-eight ADRs or relying on a handoff file outside the repository.

**Work package.** (1) This document. (2)
[`current-architecture.md`](../architecture/current-architecture.md), the
implemented baseline, complementing rather than rewriting the target. (3) The
cadence, namespace, queue freeze, and exit rule recorded with the owner's words
verbatim (ADR-0039 and the phase section). (4) An active ADR index leaving
historical files unchanged. (5) One authoritative deferral and build-order
status index, preserving every trigger's wording and recording state separately.
(6) The invariant/enforcement/failure-boundary matrix. (7) Invariant 5 recorded
as binding, delegated and publishing continuation as the implementation gap. (8)
Entry 6's machinery half adjudicated, bounded to `C08`, with the truncated
quotation restored. (9) The publishing-permission contradiction reconciled at
all four sites. (10) The refusal-precedence rule stated once, with the pinning
assertion re-pointed at it. (11) The doc-currency inventory with one disposition
per surface. (12) Proof that no unattended schedule is armed. (13) The
complexity-metric baseline. (14) The frozen increment-31 handoff registered by
digest. (15) The durable candidate carrier decided. (16) The shared candidate
identity for `C07` and `C08`. (17) The deterministic fault and interleaving
matrices in §6.

**Exit gate.** A contributor can identify the implemented architecture, active
decisions, fired triggers, open gaps, and next session from repository documents
alone; invariant 5 and entry 6 have unambiguous status and the spec quotes entry
6's trigger in full everywhere it cites it; the publishing contradiction is gone
from all four sites; the doc-currency inventory carries one disposition per
surface; no unattended schedule is armed; the carrier and identity have an
accepted local design; `C03`–`C09` have deterministic proof cases and named
authority sources; no runtime schema, event, command, or behaviour changed.

**Explicit cuts.** No SQLite, supervisor, queue, lease, fence, daemon,
scheduler, MCP, plugin, generic Effect Broker, provider generalization, or
Studio redesign. No code edits beyond what item 10's re-pointed assertion
strictly requires.

---

### C01 — Scenario engine under both ladders

**Depends on:** `C00`. **Risk:** medium — this is the proof apparatus, and it is
ported under its own proof.

**Outcome.** One declarative scenario mechanism drives both ladders. The
apparatus grows by table row rather than by hand-cloned function.

**Evidence on the baseline.** `tools/demo/run-demo.mjs` (5,415 lines) and
`tools/consumer-test/run-consumer-test.mjs` (6,950) total 12,365, grown from 484
on 2026-07-22 — about 1,485 lines/day; increment 30 alone appended 761 for an
increment that added no product mechanism. The shared driver `walkTheCase` is
called 3 and 2 times respectively against roughly 43 bespoke scenario functions,
while the early table-driven scenarios `a`–`d` in both files already prove the
declarative form works. ADR-0038 requires prior scenarios byte-untouched
(`:1112-1113`), so the apparatus is append-only by convention. Both ladders run
in full inside mandatory `pnpm verify`.

**Work package.** (1) Record, in the session's ADR, the policy that replaces
permanent byte immobility with explicit behavioural compatibility: exact bytes
are not the contract; observed behaviour — drive sequence, exit codes, ledger
deltas, assertions — is, and frozen-scenario semantics move only through
output-equivalent porting. (2) Define the declarative scenario format executed
by one engine with two output modes: narration for the demo, assertion for the
consumer test; observations and driving mechanics are shared, **verdict logic is
not**. (3) Port 3–5 frozen scenarios under per-scenario output-equivalence. (4)
Require every new scenario to enter through the engine, enforced by a guard or a
recorded review rule. (5) Preserve exit-code-only judging, packed-artifact
installation, and fixture isolation. (6) Retire the ported bespoke functions and
report the net line delta.

**First failing proofs.** An output-equivalence harness runs each ported
scenario under both drivers and fails on any divergence in assertions, exit
codes, or narration; a deliberately broken product change fails identically
under both, proving the engine did not weaken the net; a mutated shared
observation proves verdict logic is not shared.

**Exit gate.** Assertion counts non-decreasing (683 consumer assertions, ~183
demo expectations at baseline); equivalence proven per ported scenario, with old
drivers deleted only after their proof is green; both ladders execute engine
scenarios; the new-scenario rule recorded and enforced; the net `tools/` line
delta reported.

**Explicit cuts.** No assertion deletion, no shared verdict oracle, no product
change, no obligation to port every historical scenario in this session.

---

### C02 — Documentation currency and cross-cutting single-sourcing

**Depends on:** `C00`. **Risk:** low.

**Outcome.** No repository document makes a checkably false claim about the
repository, and every cross-cutting hand-maintained list has one authority.

**Evidence on the baseline.** The eight false or stale claims verified in the
baseline inventory §3, plus: five credential lists in three files with no
relating test; a second git spawner at `source-revision.ts:69-74` with no `env`
and no `GIT_TERMINAL_PROMPT=0` under `git.ts:4`'s "one place" claim; duplicated
GitHub adapter plumbing including two same-named `readBoundedJson` functions
with opposite error semantics; a dead `agent`-alias branch at
`resume-plan.ts:299`; the served-mode capability sentence hand-written twice,
one word apart, each variant pinned by its own test.

**Work package.** (1) Execute the `C00` dispositions in
[`doc-currency-inventory.md`](doc-currency-inventory.md), including the
six-component frame decision and the two package headers. (2) Land the
checkable-claims guard at the location `C00` decided. (3) One exported
credential-variable list with per-site subsets and a relation test; the reasoned
git/scanner divergence stays, as a **named subset** rather than an unrelated
list. (4) Migrate `source-revision.ts` onto `runGit` and correct `git.ts`'s "one
place" comment. (5) One shared GitHub plumbing module: `CONTAINER_PATTERN`,
`bounded()`, `resolveApiBase`, `LOOPBACK_HOSTS`, the byte cap, and one
`readBoundedJson` with an explicit per-caller error mode. (6) One
`isInferenceStep` predicate across the seven alias sites; delete the dead branch.
(7) Single-source the served-mode capability sentence and re-point both pinning
tests (`run-consumer-test.mjs:4585`, `studio-page.test.tsx:348`). (8) Scope
`publication.ts:23-25`'s comment to Continuity's own code paths — the
deployed-system trade stays argued in core-spec §9. (9)
`poll-real-tracker.mjs` imports `exit-codes.mjs` instead of redefining
`EXIT_MACHINERY`. (10) Replace default `'other'` reason codes with named codes
where one already exists; new codes are deferred to a recorded decision.

**First failing proofs.** The claims guard is red on the untouched baseline tree
for each inventoried claim; the credential relation test is red before
single-sourcing; a characterization test demonstrates the two `readBoundedJson`
functions' divergent error behaviour before unification.

**Exit gate.** The claims guard green and every inventoried surface carrying its
recorded disposition; relation tests green; no behaviour change outside the
`source-revision` environment fix, which is a tightening; existing suites green.

**Explicit cuts.** No schema move, no reason-code vocabulary expansion, no
accepted-artifact mechanics (`C12`), no wording-rule render chokepoint (`C11`),
no diagram re-drawing beyond the recorded disposition.

---

### C03 — Pure Profile resolution and command-scoped `ReadSession`

**Depends on:** `C00`. **Risk:** medium, broad read-path migration.

**Outcome.** One application command or query observes one immutable Profile and
one ledger projection. Read-only operations never repair or otherwise mutate
project state.

**Evidence on the baseline.** `requireAcceptedProfile`
(`packages/core/src/application/context.ts:111`) is reached from read-only
queries, and the comment above it states the defect in the product's own words:
"One write happens outside every write session, deliberately" (`:84`, citing
ADR-0026 D-C, F3); the write is at `:146`. Every query performs **two** full
uncached replays (`context.ts:122`, `:291`), which compounds to roughly 164
replays of the 790-event ledger per Studio snapshot.

**Work package.** (1) Separate pure Profile resolution from materialization
repair. (2) Introduce a short-lived, non-cacheable `ReadSession` carrying one
validated accepted Profile and its identity/digest, one complete accepted
replay, explicit accepted-event and accepted-transition counts, the
ledger/version identity diagnostics need, and Profile materialization status
**without repairing it**. (3) Express list, inspect, explain, and the other read
queries over that session. (4) Move any necessary `profile.json` reconciliation
to an explicit writer-locked mutation boundary. (5) Each top-level command
creates a fresh session and cannot retain it across commands. (6) Preserve
current public output unless a correction is required and versioned additively.

**First failing proofs.** Delete or corrupt only the derived Profile
materialization, run each read-only query, and assert nothing is written;
instrument replay construction and prove one query command constructs exactly
one projection; accept a new Profile between two commands and prove the second
sees it while the first session stays immutable.

**Exit gate.** All migrated queries pure; a fresh session per command; missing or
drifted materialization has one deterministic read result and one locked repair
path; historical ledgers and Profile events still decode; no long-lived cache or
SQLite state introduced.

**Explicit cuts.** No poll batching optimization unless the measured
post-migration replay cost fires deferral entry 18's existing trigger.

---

### C04 — Atomic Studio snapshot

**Depends on:** `C03`. **Risk:** medium, snapshot and browser compatibility.

**Outcome.** Every object and counter in one Studio document derives from the
same immutable `ReadSession`.

**Evidence on the baseline.** `buildStudioSnapshot`
(`packages/core/src/application/studio.ts:922`) calls `requireAcceptedProfile`,
`readState`, `listSignals`, `listCases` and further queries in sequence, each
carrying its own replay, and its own comment notes it takes no lock. The served
accept POST rebuilds a **second** full snapshot before acting
(`studio-server.ts:395-414`). `event_count` is documented and rendered as
recorded transitions (`studio-snapshot.ts:35`, `App.tsx:56`) but supplied as
`state.events.length` (`studio.ts:974`) — the page says 790 where the ledger
holds 595 transition lines, and ADR-0033:605 repeats the error. The port-surface
test allowlists the `profiles` port without distinguishing read from write
(`studio.test.ts:392`), so it would pass even if the lockless repair fired
mid-snapshot.

**Work package.** (1) Build the complete snapshot from one session and remove
nested replays, in both the build path and the served POST. (2) Route file and
served modes through the same typed construction. (3) Replace silent primitive
defaults where the authoritative typed value exists. (4) Settle `event_count`
versus transition-count semantics — the recommended rule is to expose accepted
events as `event_count`, label the UI accordingly, and add a separate transition
count only if a real consumer needs it. (5) Version the snapshot additively if a
public field's meaning changes. (6) Extend the port-surface proof to distinguish
reads from writes on every allowed port. (7) Preserve the existing browser
security and capability boundaries.

**First failing proofs.** Deterministic barriers append Run steps between the old
snapshot's independent reads and demonstrate the mixed-version result; the
replacement performs exactly one replay; file-mode and served-mode domain data
are structurally equal; the port-surface proof fails if a snapshot build writes
through any allowed port.

**Exit gate.** Studio shows only a coherent before-state or after-state, never a
mixture; one snapshot, one replay, in both modes; Studio reads append no event
and write no file, proven at read/write granularity; the rendered count and its
label agree with the ledger's semantics; historical snapshot consumers remain
compatible or receive a versioned additive contract; browser and packed-consumer
tests pass.

**Explicit cuts.** No live updates, SSE, new route, new Studio action, or UI
redesign.

---

### C05 — Resolved Run authority and `run.started` linearization

**Depends on:** `C03`. **Risk:** high, authority and concurrency semantics.

**Outcome.** A Run starts only from one immutable resolved authorization plan
whose authority-bearing inputs are revalidated under the short writer lock.

**Evidence on the baseline.** `startRunCommand`
(`packages/core/src/application/runs.ts:508`) states the gap itself: "Everything
below is judged from a lockless read, before any lock is taken" (`:514-518`,
ADR-0030 D-E). That is the right place for a refusal and the wrong place for the
last word on authority: the cached `decisionId` and `profile.mode` from the
lockless read are written under the lock (`:720`, `:731`); the engine checks only
that the cited Decision **exists** (`engine.ts:398`); and re-acceptance is
explicitly supersession (`cases.ts:255-259`), so a concurrent acceptance can
cross `run.started`. The publish act is not bypassed — it re-derives the grant at
the moment of acting; run-start authority and non-publish execution are.

**Work package.** (1) Define an internal `ResolvedRunPlan` covering accepted
Profile identity/digest, Case identity and state, latest applicable Decision and
publication grant, Procedure/Brief/Check identities and digests, resolved command
and worker bindings, source revision and its freshness classification, step
dependencies and evidence inputs, effect authority, and continuation
disposition. (2) Classify every input as immutable, digest-pinned, revalidated
under the writer session, or deliberately observational. (3) Perform expensive
reads, validation, and compilation outside the writer lock. (4) Under a short
writer session, re-read and compare every authority-bearing value immediately
before appending `run.started`. (5) Refuse a stale plan deterministically without
appending `run.started` or invoking an executor. (6) Keep step execution and all
external work outside the writer lock. (7) Decide whether new Run records require
additive Profile provenance — the recommendation is a `profile_ref` or digest,
described only as authorization provenance, never as a current-versus-stale
badge.

**First failing proofs.** Supersede the Profile after preflight and before the
locked start; supersede the applicable Decision at the same boundary; move the
source revision at each boundary classified as authoritative; assert each stale
result is deterministic, appends no Run start, and performs no command,
delegation, check, or publication.

**Exit gate.** Profile or Decision supersession cannot silently cross
`run.started`; every Run input has one authority and freshness rule; no expensive
preflight or executor runs under the writer lock; existing successful Runs remain
behaviourally compatible; any persisted provenance field is additive and
historical Runs still decode.

**Explicit cuts.** No `RunPlan` public noun, separate Case-specification
subsystem, lease, epoch, fence, or multiwriter coordination.

---

### C06 — Compile Procedures into one closed execution plan

**Depends on:** `C05`. **Risk:** medium, executor semantics and acceptance.

**Outcome.** Procedure acceptance and Run start use one compiler producing a
closed, typed internal execution plan before `run.started`.

**Evidence on the baseline.** Acceptance already validates two dataflow rules —
delegation-before-scope-Check and publish-last (`procedures.ts:298-303`) — which
is the precedent the compiler generalizes. What it does not validate is
reachable: an accepted, schema-valid Procedure fails mid-run because an inference
step has no preceding command (`runs.ts:1423-1427`) or a Check lacks its
predecessor (`:1560-1572`), and those refusals throw `UsageError` rather than
failing the Run closed — so the ledger keeps a started Run with **no failure
event**, left `pending` until the sweep marks it `interrupted`.

**Work package.** (1) Compile Procedure steps into a closed internal
representation: executor kind, resolved definition, dependencies, typed inputs,
evidence flow, effect class, continuation disposition. (2) Centralize dataflow
validation currently split across schemas, acceptance, runtime execution, resume,
Checks, and Studio. (3) Apply the same compiler to product-owned and
project-owned Procedures. (4) Make acceptance and Run preflight share semantic
validation while preserving their distinct authority checks. (5) Drive execution
from a closed handler table over the existing executor union. (6) Route any
structural refusal that can still occur after `run.started` through `failRun`,
so a started Run always has a recorded outcome; a `UsageError` may escape only
before the Run record exists. (7) Keep executor-specific behaviour explicit; no
extensible plugin registry.

**First failing proofs.** A schema-valid Procedure with an invalid
inference/check dependency currently fails only after the Run begins, leaving
`execution: 'pending'` with no `run.failed`; the compiled path refuses it before
`run.started`; exhaustive compile-time coverage for every existing executor kind.

**Exit gate.** Invalid dataflow cannot start a Run; no structural refusal leaves
a started Run without a recorded outcome; official and project-owned Procedures
follow the same compilation semantics; execution, evidence flow, and continuation
disposition have one internal source; the public Procedure contract stays closed
and historically decodable; no plugin or dynamic executor registration exists.

**Explicit cuts.** No new executor, arbitrary workflow language, generic DAG
engine, or public execution-plan contract.

---

### C07 — Durable delegated candidate artifact

**Depends on:** `C00`, `C05`, `C06`. **Risk:** high, new durable payload
responsibility.

**Outcome.** The exact candidate produced by delegation survives process death
and deletion of the standalone temporary clone.

**Work package.** (1) Implement the carrier accepted in **ADR-0039 D-F**, at the
identity defined in **ADR-0039 D-G**. (2) Persist candidate bytes atomically
before recording them as available. (3) Compute and verify a stable content
digest and bounded metadata: source/base revision, candidate identity, producer,
file/mode information, size, creation time, applicable Run/step identity. (4)
Record enough product truth to reconstruct the exact candidate in a fresh
process. (5) Define permissions, confidentiality, maximum size, quota response,
corruption response, and atomic cleanup. (6) Retain the artifact while any
continuation or publication reconciliation may require it. (7) Missing, altered,
oversized, or corrupt artifacts fail closed with typed explanations. (8) An
artifact persisted before a failed ledger append is an identifiable **orphan**
that may be collected but never treated as authorized. (9) Use the carrier
immediately in delegation and candidate preparation — no dormant abstraction.

**First failing proofs.** Complete delegation, delete the standalone clone, start
a fresh process, and demonstrate the old implementation cannot reconstruct the
candidate; alter one stored byte and assert digest refusal; exercise missing,
truncated, oversized, permission-failed, and interrupted atomic-write cases;
prove no consumer-controlled ref can substitute different bytes for the recorded
digest.

**Exit gate.** A fresh process reconstructs the exact candidate after all
temporary workspace state is gone; corruption and absence are visible and fail
closed; retention covers every state `C08` and `C09` need; the ledger stays
bounded and embeds no candidate contents; the carrier has not become a generic
state channel or optional evidence.

**Explicit cuts.** No machine-to-machine replication, cloud artifact service,
private Git state repository, general evidence-retention platform, or promise of
recovery after loss of the host.

---

### C08 — Durable publication reconciliation

**Depends on:** `C05`, `C07`. **Risk:** highest, external-effect correctness.

**Outcome.** Every publication crash boundary has a durable local state and a
deterministic reconciliation result. Provider state cannot become silently
invisible to product truth, and one human grant cannot yield two published
candidates.

**Evidence on the baseline.** The publish step builds its `intent` at
`runs.ts:1215` in memory, calls `pushCandidate` at `:1227`, reads the remote ref,
and only then opens the pull request; nothing reaches the record until the step's
result is appended after both provider writes. The intent is already durable by
construction — the event schema argues it at
`event-run-step-completed.schema.json:271`, and this program accepts that
argument as fact. What the crash window loses is the **observation** and the
**grant's consumption**: spent state is derived from recorded publish steps
(`publication.ts`, "Derived from the ledger, and stored nowhere"), so an
unrecorded push leaves the grant reading standing, and a fresh Run gets a fresh
deterministic ref the `ls-remote` preflight has no reason to refuse. The spec
names the window at `continuity-core-spec.md:1414-1418`.

**Work package.** (1) Define a publication identity containing at least Run,
step, candidate digest/commit, target repository, base, candidate ref, and the
existing grant. (2) Under the writer lock, freshly revalidate successful required
Checks, the latest applicable Decision, the publication grant, the durable
candidate identity, and the absence or compatibility of an existing claim or
reservation. (3) **At the design checkpoint, decide the reservation mechanism** —
either (a) a persisted publication claim appended before the first provider
write, reserving the grant for that candidate even if the completion append never
occurs, or (b) a derived reservation: the grant preflight also observes the
deterministic refs of every prior publishing Run of this Case and refuses when
any exists at the provider, extending the existing `ls-remote` preflight and the
derived-not-stored philosophy. The decision must engage the schema's no-outbox
argument on the record; adopt (a) only by recording why that argument no longer
holds. (4) Release the writer lock before all provider reads and writes. (5)
Reconcile the observed branch and pull request against the claim or reservation:
neither exists → push, then open the pull request; matching branch and no pull
request → open only the pull request; both exist → record the observations only;
conflicting ref, candidate, target, or pull request → fail closed and explain the
conflict. (6) Persist bounded provider observations and the final step result.
(7) Repeated restart and reconciliation stay safe and deterministic. (8) Preserve
exactly two possible provider writes.

**First failing proofs.** Inject a crash before the claim or reservation point;
after it and before push; after push and before a local observation append; after
pull-request creation and before a local observation append; and after every
local transition in the reconciliation path. Also exercise a crashed publish
followed by a **fresh Run under the same grant** (asserting refusal or
reconciliation, never a second branch); matching branch without pull request;
matching branch and matching pull request; conflicting branch; conflicting pull
request; repeated fresh-process reconciliation; and a failed final ledger append.
**All automated proof uses simulated or hermetic adapters.** A real provider act
is outside this program unless a handoff carries explicit owner authorization.

**Exit gate.** Each crash point maps to one durable state and recovery action;
one human grant cannot yield two provider branches, even across a crash and a
fresh Run; a known matching provider outcome is observed, not repeated; conflict
never causes overwrite, force-push, retarget, merge, comment, close, delete, or
another unreviewed effect; the product claims reconciliation and idempotent
identity, never impossible exactly-once delivery; historical publication events
still decode.

**Explicit cuts.** No generic Effect Broker, transactional outbox framework,
dispatcher, retry queue, lease, fence, capability-grant vocabulary, revocation
subsystem, provider plugin layer, or additional write operation.

---

### C09 — Delegated and publishing continuation

**Depends on:** `C06`, `C07`, `C08`. **Risk:** high, durable Run invariant.

**Outcome.** Invariant 5 becomes true for the principal delegated-and-publishing
flow without reusing stale verification.

**Work package.** (1) Preserve the existing rule that continuation creates a new
Run carrying `resumes_run_id`. (2) Extend continuation planning so a completed
delegation result may be restored **only** from the exact durable artifact. (3)
Carry the original Procedure, Brief, Check, candidate, and publication identities
the continuation contract requires. (4) Revalidate the Case's latest Decision and
all current start authority through the `C05` path. (5) Restore a fresh workspace
from the artifact where later steps require a tree. (6) Replay only durable
structured inference answers. (7) Re-run commands and re-evaluate every Check;
carry no old verification result into the new Run. (8) Preserve or reconcile the
prior publication claim or reservation as `C08` decided, rather than creating a
second candidate identity. (9) Explain every non-resumable state with a typed
reason.

**First failing proofs.** Interrupt immediately after delegation, delete the
clone, and continue in a fresh process; interrupt at each `C08` publication
boundary and continue in a fresh process; change a command result so a previously
passing Check now fails; remove or corrupt the artifact; change Procedure, Brief,
Check, or authority inputs across the continuation.

**Exit gate.** The continuation is a new Run linked to the interrupted one; the
exact candidate survives process and temporary-state loss; commands and Checks
run again and old verification is never trusted; publication reconciles the
existing claim or reservation and cannot duplicate branch or pull-request
creation; missing or incompatible durable state refuses honestly; **build-order
step 8 can be marked landed without weakening invariant 5**.

**Explicit cuts.** No Studio resume control, automatic retry scheduler, process
supervisor, orphan-process reaper, cancellation state machine, execution epoch,
lease, or multi-Run concurrency.

---

### C10 — Capability-shaped boundaries and closed handlers

**Depends on:** `C06`, `C09`. **Risk:** medium, internal API migration.

**Outcome.** Surfaces and executors reach only the capabilities their type-level
role requires.

**Evidence on the baseline.** `ApplicationPorts` has 23 members
(`packages/core/src/ports.ts:770-817`); 31 application entry points receive it
whole; no `Pick`/`Omit` narrowing exists anywhere. `tracker.ts:11-16` claims
propose-only is structural via imports while `ports.publication.pushCandidate` is
reachable in its body with no new import; guard 13 is a four-string import
denylist; guard 16's braced-named-import regex is blind to namespace and dynamic
imports (`check-boundaries.mjs:892-904`).

**Work package.** (1) Give polling only tracker observation and Signal ingress.
(2) Give Studio only the read service and its existing Case-accept command. (3)
Keep publication behind a dedicated coordinator with only publication
capabilities. (4) Give each executor handler only its typed inputs and required
ports. (5) Drive execute, restore/resume, and evidence behaviour from the closed
plan and handler set. (6) Add type-negative fixtures that fail compilation when a
surface reaches a forbidden capability. (7) Retain lexical guards as defence in
depth until equivalent structural proof is green; remove or narrow guards 13 and
16 only after documenting the replacement.

**First failing proofs.** Compile fixtures in which poll attempts to accept a
Case, Studio attempts to publish, and a non-publication executor requests
provider credentials; assert forbidden dependencies are unreachable without casts
or service-locator escape hatches.

**Exit gate.** Capability claims match type-level reachability; no surface
receives the broad aggregate ports by convenience; existing CLI, Studio, poll,
Run, and publication behaviour stays equivalent; each removed lexical guard has a
structural proof and a negative fixture; no generic dependency-injection or
plugin container is introduced.

**Explicit cuts.** No sandbox claim, authentication expansion, second Studio act,
new client, or new adapter family.

---

### C11 — Typed explanations

**Depends on:** `C04`, `C06`, `C08`, `C09`. **Risk:** medium, public contract
migration.

**Outcome.** Typed executor and publication facts stay typed from domain query to
Studio and CLI rendering; no surface parses product prose to recover facts, and
exactly one module decides continuation disposition.

**Evidence on the baseline.** `explainRun` returns `Record<string, unknown>`
(`queries.ts:393`); publication facts are rendered into three labelled prose
lines (`queries.ts:485-513`) and reparsed by string prefix
(`studio.ts:825-838`) — bounded to display fidelity, since `confirmed` is
derived from ledger state, but lossy under the 2,000-character truncation.
Studio reimplements resumability with an **inverted** rule: `resume-plan.ts:54`
is an allowlist, `studio.ts:732-766` a delegation/publish denylist with a
different answer-count rule, so the next executor added would be refused by one
and offered by the other.

**Work package.** (1) Add a new additive run-explanation version with
discriminated details for every existing executor kind. (2) Represent publication
claim/reservation, act, observation, reconciliation, and conflict facts
structurally and in bounded form. (3) Preserve historical explanation decoders
and fixtures. (4) Make application queries produce the typed shape directly. (5)
Make CLI prose a renderer over typed facts. (6) Make Studio consume typed details
directly — including the compiled plan's continuation disposition — and delete
Studio's independent resumability reconstruction. (7) Delete labelled-string
parsing, executor-name inference, and silent fallback extraction once no consumer
depends on them. (8) Preserve sanitization, size bounds, and the distinction
between product truth, telemetry, and explanation.

**First failing proofs.** Change human-readable labels while holding typed facts
constant and show the old parser breaks; decode every historical explanation
version into the new internal form; assert exhaustive rendering per executor
detail variant; add a sixth hypothetical executor kind in a type-level fixture
and assert the continuation disposition has exactly one deciding module.

**Exit gate.** No executor or publication fact round-trips through prose;
historical explanations stay inspectable; CLI and Studio render from the same
typed query facts; exactly one module decides continuation disposition; unknown
future variants fail or degrade explicitly per the versioned contract; no raw
prompt, secret, unbounded output, or source content enters the public
explanation.

**Explicit cuts.** No broad UI redesign, new telemetry plane, hidden reasoning
capture, or generic schema framework.

---

### C12 — Shared registries and reviewed-artifact mechanics

**Depends on:** `C06`, `C11`. **Risk:** low-to-medium, representation
consolidation.

**Outcome.** Duplicated internal mechanics are shared while Procedure, Brief,
Profile, and Check remain distinct product concepts with distinct validation
rules.

**Work package.** (1) Extract only the common reviewed-artifact mechanics used by
Procedure and Brief: canonical bytes, digest, immutable identity, Decision
linkage, historical lookup, conflict handling — the eight parallel
accepted-artifact blocks across engine, projection, application, and the two
loaders. (2) Keep domain-specific schemas, validators, reasons, and authority
gates separate. (3) Establish one Check definition/evaluator registry used by
acceptance, compilation, execution, explanation, and Studio. (4) Remove
duplicated allowlists and executor/Check switches superseded by the compiler and
closed handlers. (5) Reuse the existing Profile path rather than forcing it into
a generic artifact abstraction. (6) Report the exact deleted and retained
mechanism count.

**First failing proofs.** Add a current Check definition to only one old registry
and demonstrate the disagreement; exercise equivalent Procedure and Brief
digest/Decision operations through both old paths and characterize divergence;
add exhaustive tests over the unified closed registries.

**Exit gate.** One Check registry drives every consumer; shared mechanics remove
duplication without merging public concepts; no public event, noun, or authority
rule becomes generic merely for code reuse; historical Procedure, Brief, Profile,
Check, and Decision records decode; duplicated allowlists and switch sites
decrease or any retained duplication is justified.

**Explicit cuts.** No generic artifact framework, plugin registry, workflow SDK,
or schema-by-TypeScript replacement.

---

### C13 — Verification lanes and property repair

**Depends on:** `C01`–`C12`. **Risk:** medium, common-mode proof errors.

**Outcome.** Validation stays independent and adversarial while duplicated
execution and repository-history coupling are reduced.

**Work package.** (1) Separate verification into the eight lanes of §4.6 with
explicit ownership and commands. (2) Remove the one measured execution
duplication: the 29 `packages/**/*.test.ts` files run twice per verify — once
under path-scoped nx targets (`pnpm test`), once under `test:tap`; `tools/` tests
run once (tap only), `apps/` once (nx only). Give each test file exactly one
lane. (3) Repair the property state machine to use the canonical event encoder,
current writable versions, historical decoder fixtures where intended, and
distinct identities for supersession scenarios. (4) Give every retained lexical
guard a focused negative fixture. (5) Decouple low-level package correctness from
this repository's Case history and commit count. (6) Keep self-host
record-integrity proof at the boundary where it belongs. (7) Preserve
packed-artifact installation, isolated consumer repositories, deterministic
fault/interleaving suites, and public-entry-point testing. (8) Measure test
duplication, duration, and failure locality before and after. (9) Ship
`verify-history` — the byte-prefix rule as a **product** command usable in any
consumer clone (V4). A ledger hash chain touches the envelope and remains its own
recorded decision, not a side effect of this session.

**First failing proofs.** Run the current property scenario with canonical
current events and distinct supersession IDs; run package correctness without
access to repository self-host history; a lane-assignment check fails while any
test file runs in two lanes.

**Exit gate.** A failure in any of the eight lanes is attributable to that lane
alone — concurrency/crash and Studio/browser named explicitly, because `C04`,
`C05`, `C08` and `C09` fill them with new proofs and they are the two most easily
left out of a gate written from memory; property tests model current transitions
and still cover historical decoding; packed consumers import only public packaged
surfaces; verification time or duplication decreases without reducing named
coverage.

**Explicit cuts.** No deletion of a proof merely because it is slow, no snapshot
refresh that hides a semantic change, no single shared oracle for tests and
demos.

---

### C14 — Whole-system closing audit and queue reopening

**Depends on:** `C00`–`C13`. **Risk:** release gate.

**Outcome.** Independently reconstruct the implemented architecture, verify every
consolidation claim, and either close the program or keep it active with a
bounded remediation increment.

**Audit gates.** (1) One Profile resolution and one projection serve each
command. (2) Read-only queries append no events and write no files, proven at
read/write granularity. (3) Studio derives one document from one immutable read
session. (4) One documented Run authority rule governs every start. (5) Profile,
Decision, Procedure, Brief, Check, source, and effect authority cannot silently
supersede a prepared plan across `run.started`. (6) Invalid Procedure dataflow is
refused before `run.started`, and no structural refusal leaves a started Run
without a recorded outcome. (7) The exact delegated candidate survives a fresh
process and loss of all temporary workspace state. (8) Every publication crash
boundary has a durable state and deterministic recovery, and one grant cannot
yield two provider branches. (9) Delegated and publishing continuation creates a
new linked Run, reruns commands, and re-evaluates Checks. (10) No continuation
inherits old verification or duplicates publication. (11) Surface capability
claims match type-level reachability. (12) No executor or publication fact is
converted to prose and parsed back, and exactly one module decides continuation
disposition. (13) Public contract changes are additive and all historical
accepted records remain decodable. (14) The Case Engine, JSONL ledger, projection
model, vocabulary, human floor, and closed executor set remain intact. (15) No
deferred SQLite, supervisor, queue, lease, fence, MCP, feedback, plugin, generic
broker, or provider-generalization mechanism entered incidentally. (16) New
scenarios enter only through the `C01` engine, and the closing report prices
ladder growth per increment. (17) The checkable-claims guard is green. (18)
Install, lint, typecheck, unit/contract tests, deterministic interleaving/crash
suites, packed-consumer scenarios, Studio/browser tests, self-host integrity,
demo, and full `pnpm verify` are green. (19) Current architecture, invariant
matrix, active ADR index, deferral status, build order, contract versions, and
complexity deltas match the code.

**Two obligations this session inherits from `C00`, and no other session may
discharge:**

- **The ADR-numbering convention.** `tools/self-host/increment-facts.test.ts:67`
  computes a runtime increment's ADR as `increment + 8`. Consolidation ADRs take
  numbers from the same sequence, so once the phase heading names runtime
  increment 31 that arithmetic points at a consolidation ADR. `C14` re-points it
  — by recording the mapping the fact reads, or by teaching the fact the
  consolidation range — **in the same session that moves the phase heading**.
- **ADR-0038's status.** It stays `Proposed` for the whole program (§4.6). `C14`
  disposes of it together with the phase move, and states whether increment 30's
  closing report was ever accepted.

> **Both discharged, 2026-07-31 (ADR-0053 D-B and D-C).** Two notes, because the
> obligations' own wording is now out of date and is left standing rather than
> rewritten. The arithmetic was at `:69`, not `:67`, when this session opened it
> — a line citation went stale inside one program, which is the reason the rule
> is now _cite by name and quote_ — and `runtimeAdrNumber` is **deleted**: the
> phase section names its own decision record and the fact reads it there,
> required to be the newest ADR in the sequence and to carry a row in the active
> index. And the answer to what ADR-0038 was owed: **increment 30's closing
> report was never accepted.** No "go" is on record; the owner's reply
> commissioned this program.

**Closing outcomes.** If every gate passes, record the consolidation complete and
present the report for owner acceptance. If a gate fails, **do not reopen the
feature queue**: create the smallest next consolidation increment needed to close
the named gap, folding in no unrelated feature. After owner acceptance, expire
the temporary one-session exception and restore the normal development loop —
including the review cadence, the rule-retirement path, and the per-increment
apparatus-cost line the review proposed, each of which needs its own recorded
adoption. Archive or preserve the old increment-31 handoff by its recorded
digest, and generate a fresh increment-31 design handoff from the accepted
consolidated commit. **Never execute the old handoff unchanged.**

**Explicit cuts.** The closing session does not select a new product feature,
publish this repository, or treat a green general test suite as a substitute for
the nineteen audit gates.

## 6. Deterministic fault and interleaving matrices

**What this section is for.** `C03`–`C09` are the sessions that touch a
concurrency or a crash boundary, and the failure mode of such a session is
writing the proofs it happened to think of. These matrices are written **before**
any of them starts, by a session with no stake in how hard they are, so that a
later session's proof set is a checklist it satisfies rather than a list it
invents. A session may **add** a case; removing one requires a recorded reason in
its own ADR.

**How to read a row.** _Boundary_ — where the fault or the interleaving is
injected. _Injected_ — what happens there. _Required outcome_ — the single
deterministic result. _Decided by_ — the observable that judges it, and it is
never prose: an exit code, a ledger delta, a file's presence or digest, or the
fixture provider's own state. **Verify by exit code, never by grepping output.**

**Two rules every matrix below inherits.** Faults are injected by a deterministic
seam — a test double, an injected failure point, a killed child — never by
timing or sleeping. And every "nothing was appended" assertion is stated as
**"nothing beyond the sweep it was owed"**, because `withWriteSession` sweeps
abandoned Runs before the body runs.

### C03 — command-scoped `ReadSession`

| Boundary                                     | Injected                                                                            | Required outcome                                                                | Decided by                                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Read-only query, missing materialization     | Delete `.continuity/profile.json`                                                   | One deterministic read result; **no file written, no event appended**           | Ledger delta 0; the file is still absent afterwards                        |
| Read-only query, drifted materialization     | Replace `profile.json` with bytes whose digest no acceptance recorded               | Refusal by name, exit 2, nothing written                                        | Exit code; ledger delta 0; file unchanged                                  |
| Read-only query, interrupted materialization | The accepted digest is newer than the file, and the ledger holds the accepted bytes | The repair is **not** performed on the read path; it happens on the locked path | Ledger delta 0 on the read; the file changes only after the locked command |
| One command, many queries                    | A Studio-shaped command running four list queries                                   | **Exactly one** projection is constructed                                       | An instrumented replay counter                                             |
| Between two commands                         | A Profile is accepted between command A and command B                               | B sees the new Profile; A's session is unchanged for its whole life             | The two commands' rendered Profile identity                                |
| Inside one command                           | A write session commits between session construction and query execution            | The session's view is the one it constructed                                    | The command's own output against the pre-write projection                  |

### C04 — atomic Studio snapshot

| Boundary                                     | Injected                                                 | Required outcome                                                                                                   | Decided by                                              |
| -------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Between the old snapshot's independent reads | Append a `run.step.completed` at a deterministic barrier | **Old code**: a demonstrably mixed document (the characterization). **New code**: one coherent document            | The snapshot's counters and objects against one another |
| One snapshot                                 | Any snapshot build, file mode                            | Exactly one replay                                                                                                 | An instrumented replay counter                          |
| One snapshot                                 | Any snapshot build, served POST path                     | Exactly one replay; **no second full snapshot** before the act                                                     | The same counter across the POST                        |
| Snapshot build                               | A port write attempted through any allowed port          | The port-surface proof **fails**                                                                                   | The proof's own verdict, at read/write granularity      |
| Served accept                                | State changes between snapshot render and the POST       | The **act** re-derives authority under the lock and refuses if it no longer holds; a stale page is never authority | Exit/HTTP status and the ledger delta                   |
| Rendering                                    | A ledger with 595 transitions and 790 accepted events    | The rendered number and its label agree                                                                            | The rendered string against both counts                 |

### C05 — resolved Run authority

| Boundary                                 | Injected                                          | Required outcome                                                                                                                          | Decided by                                                             |
| ---------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| After preflight, before the locked start | Accept a **new Profile**                          | Deterministic stale refusal; **no `run.started`**, no executor invoked                                                                    | Exit code; ledger delta beyond the sweep = 0; no child process spawned |
| After preflight, before the locked start | Record a **new Decision** on the Case             | Same                                                                                                                                      | Same                                                                   |
| After preflight, before the locked start | Another process takes the **run lock**            | Exit **3**, nothing beyond the sweep                                                                                                      | Exit code; ledger delta                                                |
| After preflight, before the locked start | The Case **completes**                            | Engine refusal, exit 2, nothing beyond the sweep                                                                                          | Exit code; ledger delta                                                |
| After preflight, before the locked start | The **source revision** moves                     | Classified explicitly: recorded as read (observational) or refused (authoritative). Whichever `C05` chooses, it is stated once and proven | The Run record's `source_revision`, or the refusal                     |
| After the Procedure is loaded            | Its bytes change on disk                          | Digest-drift refusal by name                                                                                                              | Exit code; refusal reason code                                         |
| Under the writer lock                    | Any expensive read, compilation, or executor call | **None occurs**                                                                                                                           | An assertion over what runs inside the lock                            |

### C06 — the Procedure compiler

| Boundary               | Injected                                                                   | Required outcome                                                                                                                    | Decided by                                                     |
| ---------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Acceptance / preflight | Schema-valid Procedure whose `inference` step has no preceding command     | **Old code**: fails mid-run, leaving `execution: 'pending'` and **no `run.failed`**. **New code**: refused **before** `run.started` | The Run record's absence; the ledger delta                     |
| Acceptance / preflight | Schema-valid Procedure whose Check lacks its predecessor                   | Same                                                                                                                                | Same                                                           |
| After `run.started`    | Any structural refusal that can still occur                                | Routed through `failRun`: the Run has a **recorded outcome**                                                                        | A `run.failed` event exists; `execution` is not left `pending` |
| Compilation            | A hypothetical sixth executor kind, at type level                          | Compilation fails; the closed handler table is exhaustive                                                                           | The type-level fixture                                         |
| Both Procedure kinds   | The same invalid dataflow in a product-owned and a project-owned Procedure | Identical refusal                                                                                                                   | Exit code and reason code, compared                            |

### C07 — the durable candidate carrier

| Boundary                                              | Injected                                                                      | Required outcome                                                                      | Decided by                                                                     |
| ----------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| After the bundle is written, before the ledger append | Kill the process                                                              | The file is an **orphan**: identifiable, collectable, **never treated as authorized** | The file exists; no ledger event names its digest; a later Run does not use it |
| After the ledger append                               | Kill the process                                                              | The artifact is claimed and restorable                                                | A fresh process restores it                                                    |
| Restore                                               | Alter **one byte** of the bundle                                              | Digest refusal, fail closed, continuation refused by name                             | The refusal's reason code; no restore attempted                                |
| Restore                                               | Truncate the bundle                                                           | Bundle-verification refusal                                                           | Same                                                                           |
| Restore                                               | Delete the bundle                                                             | Refusal by name; the delegated work is **redone**, exactly as today                   | Same                                                                           |
| Restore                                               | The recorded `base_revision` is no longer in the consumer repository          | Refusal by name, not a partial restore                                                | Same                                                                           |
| Creation                                              | Exceed the per-artifact cap                                                   | The **delegation step fails closed**; no publication; no half-written artifact        | Step status; ledger; the directory's contents                                  |
| Creation                                              | Exceed the directory-total cap                                                | Same                                                                                  | Same                                                                           |
| Creation                                              | Permission denied on the candidates directory                                 | Same                                                                                  | Same                                                                           |
| Creation                                              | Interrupt the atomic write                                                    | Only a staging file exists; **no `.bundle` at a content-addressed name**              | The directory's contents                                                       |
| Full loss                                             | Complete a delegation, delete the standalone clone, start a **fresh process** | The **identical candidate commit** is reconstructed                                   | The commit sha, compared byte-for-byte with the recorded one                   |
| Substitution                                          | Offer a consumer-controlled ref carrying different bytes                      | It cannot substitute for the recorded digest                                          | The digest check                                                               |

### C08 — publication reconciliation

Five crash points, then the cases that are not crashes. **All of it against
simulated or hermetic adapters — a real provider act is outside this program.**

| Boundary                                                | Injected                                                     | Required outcome                                                                                | Decided by                                                               |
| ------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Before the claim or reservation point                   | Kill                                                         | Nothing at the provider; the grant stands; a fresh Run may proceed normally                     | Provider state; the derived grant                                        |
| After the claim, before the push                        | Kill                                                         | Provider still empty; reconciliation observes nothing and pushes                                | Provider state after reconciliation                                      |
| After the push, before the local append                 | Kill                                                         | Reconciliation observes the branch and opens **only** the pull request — it does not push again | Provider branch count = 1; pull request count = 1                        |
| After the pull request, before the local append         | Kill                                                         | Reconciliation observes both and **records observations only**                                  | Branch count = 1; pull request count = 1; ledger records the observation |
| After every local transition in the reconciliation path | Kill, one point at a time                                    | Deterministic: repeated reconciliation converges on the same state                              | Provider state and ledger, compared across restarts                      |
| Grant, across a crash                                   | A crashed publish, then a **fresh Run under the same grant** | Refused or reconciled — **never a second branch**                                               | Provider branch count stays 1                                            |
| Conflict                                                | A branch at the candidate ref with a **different** sha       | Fail closed and explain; **no force-push, no retarget**                                         | Exit code; provider unchanged                                            |
| Conflict                                                | A pull request with a different head or base                 | Fail closed and explain                                                                         | Same                                                                     |
| Idempotence                                             | Reconcile three times in three fresh processes               | Identical final state, and no additional provider write                                         | Provider request count                                                   |
| Append failure                                          | The final ledger append fails                                | The observation is not lost: the next reconciliation re-observes it from the provider           | Ledger after the next run                                                |

### C09 — delegated and publishing continuation

| Boundary         | Injected                                                             | Required outcome                                                                                                              | Decided by                                                     |
| ---------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| After delegation | Interrupt, delete the clone, continue in a **fresh process**         | A **new Run** naming the interrupted one; the workspace restored from the artifact; commands re-run; every Check re-evaluated | The new Run's `resumes_run_id`; fresh `check.evaluated` events |
| Verification     | A command's result changes so a previously passing Check now fails   | The continuation **fails**; nothing is published                                                                              | Exit code; provider unchanged                                  |
| Carrier          | The artifact is missing or corrupt                                   | Refuses honestly by name; the work is redone                                                                                  | Exit code; reason code                                         |
| Authority        | The Procedure, Brief or Check digest changes across the continuation | Refusal by name                                                                                                               | Reason code                                                    |
| Authority        | The Case's latest Decision changes across the continuation           | Revalidated through the `C05` path; refused if it no longer authorizes                                                        | Exit code                                                      |
| Identity         | A publishing Run is continued                                        | The candidate ref is **inherited from the origin Run**, so the existing `ls-remote` preflight refuses a second branch         | The pushed ref name; provider branch count                     |
| Old verification | Any recorded Check result from the interrupted Run                   | **Never** carried into the continuation                                                                                       | The new Run's own `check.evaluated` events                     |

## 7. Program-wide risks and controls

| Risk                                                    | Control                                                                                                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A read session becomes a stale application cache        | Construct it at each command boundary, make it immutable, prohibit cross-command retention.                                                             |
| The writer lock grows around expensive or external work | Characterize lock boundaries and assert that compilation, execution, Checks, artifact I/O where safe, and provider calls stay outside it.               |
| Candidate storage becomes a new unbounded state system  | Size, quota, retention, permissions, corruption, orphan collection, and cleanup are decided before implementation (ADR-0039 D-F).                       |
| Publication code claims exactly once                    | Describe durable identity, observation, and reconciliation; never promise control over the provider's atomicity.                                        |
| Porting frozen scenarios hides a semantic change        | Output-equivalence per ported scenario, assertion counts non-decreasing, old bespoke driver retained until the equivalence proof is green.              |
| A local abstraction grows into a generic framework      | Require it to replace measured duplication or close one named correctness gap, and list explicit non-goals.                                             |
| Public contract churn breaks historical inspection      | Additive versions; preserve historical decoders and fixtures.                                                                                           |
| Type narrowing leads to premature guard deletion        | Keep lexical guards until a negative type-level proof covers the same property.                                                                         |
| Shared validation creates a common-mode false pass      | Share observations and setup only; keep consumer, demo, and property verdicts independent.                                                              |
| Governance rewrites history                             | ADRs stay immutable; the active index carries status.                                                                                                   |
| The old feature queue becomes stale                     | Frozen now; the next handoff is regenerated only after the closing audit.                                                                               |
| A failed session broadens its own scope                 | Resume the same checkpoint for mechanical interruption; stop for an owner-level product choice; otherwise create a new bounded consolidation increment. |

## 8. Completion

The program is complete only when the `C14` audit passes **and** the owner
accepts the report. Passing individual sessions is necessary and not sufficient.

> **Both conditions are met. The program is COMPLETE, 2026-07-31.**
>
> The `C14` audit passed — eighteen gates against executed commands, and the
> nineteenth after four corrections to maintained records (ADR-0053 D-A). The
> owner then **delegated the acceptance decision**, asking for it to be settled
> by verifying the whole-program diff `5920a27..17e811c` against the prompt that
> commissioned the refactoring rather than by his own reading. That verification
> is
> [`../review/2026-07-31-consolidation-closing-audit.md` §9](../review/2026-07-31-consolidation-closing-audit.md)
> — the prompt's three requirements, this document's seven closing promises, its
> nine preservation guarantees (the ledger's held **by byte-prefix**), and its
> "does not claim" list, one at a time — and the decision is **accepted**,
> recorded in ADR-0053 D-M with four named residues that the acceptance does not
> absorb. **This document now expires**: it narrowed what a session may do, and
> it stops narrowing. `docs/decisions/README.md` carries the standing state.

Nothing in this program fires a deferral trigger that has not fired, admits a
mechanism from the deletion list, or moves the human floor. What is explicitly
deferred stays deferred, each keeping its recorded trigger: SQLite, daemon or
supervisor, lease/fencing, multi-Run execution, a second provider,
MCP/Skill/hook/plugin frameworks, a generic effect broker, and feedback loops.
