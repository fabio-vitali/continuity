# ADR-0045: One Compiled Plan Per Procedure, and a Started Run Always Has an Outcome

- Status: **Proposed** (2026-07-30, awaiting the C06 completion report)
- Date: 2026-07-30
- Scope: consolidation session `C06` — **what a Procedure is allowed to be, and
  what a started Run is allowed to leave behind**. One new internal module
  (`application/procedure-plan.ts`) carrying one internal type
  (`CompiledProcedure`) and its closed step union, one field on
  `ResolvedRunPlan`, one closed handler table in the executor loop, and every
  structural refusal inside that loop routed through `failRun`. **No runtime
  schema, event, record, executor kind, CLI verb, flag, official Check, reason
  code or contract version moves.**
- Depends on ADR-0044 D-A and D-B, whose `ResolvedRunPlan` this extends and
  whose four input classes it inherits; ADR-0044 D-H, the list of what runs under
  the writer lock, which a compiler must not join; ADR-0035 D-F (a Check that
  judges a delegated change needs a delegated change to judge — the one dataflow
  rule acceptance already had); ADR-0029 D-C and D-J (the publish step's three
  rules and the `mutating` biconditional); ADR-0034 D-B (a step is resumable
  exactly when everything a later step needs from it is on the record); ADR-0041
  D-H (`isInferenceStep`, the frozen alias in one predicate); ADR-0025 D-A (a
  worker binding is a name, and the rule is stated by name); and ADR-0039 (the
  program is bounded).
- **Answers half of review finding R6.** `C11` answers the other half.

## Context

An accepted, schema-valid Procedure can be structurally unrunnable, and the
product finds out three steps in.

Acceptance validates **two** dataflow rules today — a scope Check needs a
delegation step before it (`procedures.ts:234-256`), and a publish step needs a
delegation step before it and must be last (`:161-212`). That is the precedent,
and it stops there. Two more rules exist only as `throw` statements inside the
executor loop, reached **after** `run.started` has been appended:

> `Step "…" reads the preceding command's report, but it has no preceding
command step.` — `runs.ts:1136-1142`

> `Check … reads the preceding command's report, but step "…" has no preceding
command step.` — `runs.ts:1273-1279`

Both throw `UsageError`. A `UsageError` escaping `startRunCommand` is not a
failed Run: it is a command that could not be carried out, exit 2, **and a
`run.started` already in the ledger with no `run.failed` beside it.** The Run
stays `execution: 'pending'` until some later write session's sweep marks it
`interrupted` — which is the record for _a process that died_, and this process
did not die. The ledger says something that is not true.

A third rule has the same shape and no assertion anywhere:

> `Check … reads the preceding agent step's answer, but step "…" has no
preceding agent step.` — `runs.ts:1280-1286`

And the dispatch itself is open at the bottom. The loop is a chain of `if`s
ending

```ts
if (step.executor !== 'check') continue;
```

so a step whose executor is none of the five is **silently skipped**. A sixth
executor kind added to the schema would compile, run, do nothing, and let the
Run complete as though it had. Nothing fails.

Four facts, one shape: **the Procedure's dataflow is judged in five places
(schema, acceptance, execution, resume, Studio) and closed in none of them.**

## D-A. One compiler, and the compiled plan is the step half of `ResolvedRunPlan`

`compileProcedure` takes a definition, the reviewed command bindings, and a
Check lookup, and returns one immutable `CompiledProcedure`:

```ts
export interface CompiledProcedure {
  readonly definition: ProcedureDefinition;
  readonly steps: readonly CompiledStep[];
}
```

It is **pure**: no ports, no I/O, no clock, no ledger. That is not an aesthetic
choice — it is what lets the acceptance path and the Run path share it (D-D),
and it is what keeps it compatible with ADR-0044 D-H, whose table of what runs
under the writer lock a compiler may not join. `run-plan.ts` calls it where every
other expensive judgment already happens: inside `resolveRunPlan`, from the one
`ReadSession`, before any lock is taken.

`ResolvedRunPlan` gains one field:

```ts
readonly compiled: CompiledProcedure;
```

and `runs.ts` iterates `plan.compiled.steps` rather than
`plan.procedure.definition.steps`. **The compiled plan is the only thing the
executor loop reads about what to do.**

**`CompiledProcedure` is not a public noun.** It appears in no schema, no event,
no CLI output and no Studio surface, exactly as `ResolvedRunPlan` does not
(ADR-0044 D-A), and the program's explicit cut — "no public execution-plan
contract" — is honoured by that.

## D-B. The dataflow model: every step declares what it reads, and the compiler names the step it reads it from

The vocabulary is **already in the contracts**, and this is the decision not to
invent a second one. A Check declares `evidence_source`; an inference step
declares `evidence_ref`, described in the schema as _"what the step reads,
mirroring the Check's `evidence_source` so that the step declares its own
input"_. The compiler is what finally reads those declarations.

Three products a step can leave behind, one per existing evidence source:

```ts
export type StepProduct = 'command-stdout' | 'agent-answer' | 'delegation-diff';
```

and the whole rule set is one table, one row per executor:

| Executor     | Reads                            | Produces          | Effect                 | Continuation |
| ------------ | -------------------------------- | ----------------- | ---------------------- | ------------ |
| `command`    | —                                | `command-stdout`  | `none`                 | redone       |
| `delegation` | —                                | `delegation-diff` | `none`                 | refused      |
| `inference`  | its own `evidence_ref`           | `agent-answer`    | `none`                 | replayed     |
| `check`      | the Check's `evidence_source`    | —                 | `none`                 | redone       |
| `publish`    | — (its subject is the candidate) | —                 | `external-publication` | refused      |

**The rule.** A step that reads product _P_ compiles only when some **earlier**
step in the same definition produces _P_. The compiled step then names that
step:

```ts
readonly reads: { readonly product: StepProduct; readonly fromStepId: string } | null;
```

It is the **nearest** preceding producer, because that is what the executor loop
does: it keeps one `lastCommandOutcome`, one `lastAgentAnswer`, one
`lastDelegation`, each overwritten by the next producer.

**Why the static proof is sound.** A definition-level rule is only worth
anything if it implies a runtime fact. It does, and the argument is short: the
loop executes the compiled steps **in order and unconditionally**, and each of
the three producers assigns its product **before any early exit on its own
step** — a `command` sets `lastCommandOutcome` before it judges the exit code, a
`delegation` sets `lastDelegation` before it judges the boundary, an `inference`
sets `lastAgentAnswer` on both the replayed and the fresh path before it
records. So if a producer precedes in the definition, then by the time the
consumer step runs either the product exists or the Run has already ended. There
is no branch, no skip and no conditional step in this executor set, and adding
one would be a product choice that would have to answer this paragraph.

**One redundant rule is deliberately not restated.** The loop today requires a
grounding Check — evidence source `preceding-agent-answer` — to have a preceding
**command** as well as a preceding inference step, because it reaches
`!readsDelegationDiff && !lastCommandOutcome` first. The compiler does not
restate it: an inference step declares `preceding-command-stdout`, so it cannot
itself compile without a preceding command, and a preceding inference step
therefore **transitively** guarantees one. Stating it twice would be a rule that
can rot out of agreement with the one it depends on.

## D-C. What becomes knowable at review time, and what already was

| Rule                                                    | Before                                  | After                                  |
| ------------------------------------------------------- | --------------------------------------- | -------------------------------------- |
| A `check` step reading a delegation diff needs one      | acceptance and preflight (ADR-0035 D-F) | the compiler, unchanged in effect      |
| A publish step: at most one, last, delegation before it | acceptance and preflight (ADR-0029 D-C) | the compiler, unchanged in effect      |
| Every `command_ref` and `worker_ref` is bound           | acceptance and preflight (ADR-0025 D-A) | the compiler, unchanged in effect      |
| An `inference` step needs a preceding command           | **mid-Run, after `run.started`**        | **the compiler, before `run.started`** |
| A `check` step reading a command report needs one       | **mid-Run, after `run.started`**        | **the compiler, before `run.started`** |
| A `check` step reading an agent answer needs one        | **nowhere at all**                      | **the compiler, before `run.started`** |

Three rows move and one is new. Nothing is loosened: every refusal that exists
today still refuses, by the same name and at the same exit code, and three of
them now refuse before anything is recorded rather than after.

## D-D. Acceptance and Run start share the compiler; their authority stays apart

The program's item 4, and the handoff's warning about it, are the same
sentence: **acceptance has no Case and no Decision; Run start has both.**

What is **shared** is `compileProcedure` and nothing else. It takes exactly
three inputs, and every one of them is available on both paths:

- the definition;
- the accepted Profile's `commands`, which both paths already hold;
- a Check lookup, `(checkId, version) => CheckDefinition | undefined`.

What stays **unshared**, on the Run path only, because each needs a Case, a
Decision or a Run:

- `assertProcedureChecksAreDeclared` — the Case declares every Check the
  Procedure evaluates. It is an authority rule, not a dataflow rule: the same
  Procedure is valid against one Case and refused against another;
- Brief resolution and its digest pin;
- the publication preflight, the acceptance Decision, and the whole of
  `RunAuthority` (ADR-0044 D-C).

**One ordering moves, inside layer 1, and that is why it is allowed.** The Run
path resolves the Case's declared Checks, then asserts the Procedure evaluates
only declared ones, and **then** compiles — so the compiler's Check lookup is
total and every compiled `check` step carries a real evidence source.
`assertProcedureChecksAreDeclared` therefore runs earlier than it did, ahead of
the binding assertions rather than after them. The invariant matrix §3 settles
whether that is a contract: _"Within layer 1 the order is unspecified by
design … A test that pins an ordering **within** layer 1 is pinning an
implementation detail."_

**An unresolved Check contributes no evidence rule, and that is the acceptance
path's answer.** A project Procedure may name `official.something-unshipped`:
the acceptance validator checks the `official.` prefix, never existence
(`project-definitions.ts:110-120`). The compiler compiles such a step with
`reads: null` and refuses nothing — the reason `resolveCheckEvidenceSources`
already gives for the rule it has today, kept verbatim: _a rule about evidence
should not be the thing that reports a missing definition._ The Run path refuses
it by name, either when the Case's declared Check fails to load or at
`assertProcedureChecksAreDeclared`, and it refuses **before `run.started`**.

## D-E. The closed handler table, and what "closed" is worth

The executor loop becomes one `switch` over `CompiledStep`, five arms and a
`default` that cannot be reached:

```ts
switch (compiled.executor) {
  case 'command': …
  case 'delegation': …
  case 'inference': …
  case 'check': …
  case 'publish': …
  default:
    return assertNever(compiled);
}
```

**The frozen alias is resolved at compile time.** `agent` and `inference` are one
executor under two spellings (ADR-0041 D-H). The compiler applies
`isInferenceStep` once and emits `executor: 'inference'`, so the table has five
arms rather than four plus a predicate, and the alias stops being something the
execution path has to remember.

**What this is worth is exactly one thing, and it is the thing that was broken.**
Today the chain ends with `if (step.executor !== 'check') continue;`, so a sixth
executor kind is skipped in silence and the Run completes as though the step had
run. After this, adding a sixth kind to `CompiledStep` fails to compile at the
`default` arm, by name, in `pnpm typecheck`. The proof is a type-level fixture,
because a runtime test cannot fail for a compile-time reason.

**It is a `switch`, not a registry.** No map from executor name to handler
function, no registration, no plugin, no extension point — the program cuts all
of them explicitly, and a `switch` the compiler proves exhaustive is the whole
mechanism.

## D-F. Every structural refusal inside the loop routes through `failRun`

**This is the item that changes what the ledger contains**, and this is what a
reader sees that they did not see before.

Once the compiler has spoken, the refusals listed in the Context can no longer
occur after `run.started`: they are refused before it. What remains inside the
loop is a set of lookups the compiled plan makes impossible — an unbound
`command_ref` (now carried on the compiled step), an unresolved `brief_ref`, a
check step whose definition is not in the resolved map, a publish step without
its preflight. Each of those is a `throw new UsageError` today. Each becomes
`failClosed(…)`.

The difference, stated plainly:

|                          | Before                                  | After                                           |
| ------------------------ | --------------------------------------- | ----------------------------------------------- |
| The ledger               | `run.started`, then nothing             | `run.started`, then `run.failed`                |
| The Run's execution      | `pending`, later swept to `interrupted` | `failed`, immediately and truthfully            |
| What the sweep says      | _a process that died_ — which is false  | nothing; there is nothing to sweep              |
| Exit code                | 2                                       | 1                                               |
| `continuity inspect run` | a Run that never ended                  | a Run that failed, with its reason and its step |

**The exit code moves from 2 to 1 on those paths, and that is the right answer
rather than an accepted cost.** Exit 2 means _the command could not be carried
out; no state changed_, and the second half stops being true the moment
`run.started` is appended. Exit 1 is _a typed domain outcome that is not
success_, which is what every other in-loop failure already reports —
`command-failed`, `step-timeout`, `agent-unavailable`, `model-mismatch`,
`agent-answer-invalid`, `workspace-boundary-crossed`. A Run that started and
could not be carried out is a **failed Run**, and the record should say so.
**Nothing observable moves today**, because the compiler makes every one of
these unreachable; the change is what happens if one is ever reached again.

**The reason code is `other`.** A new code needs its own recorded decision and
belongs with `C11`'s typed explanations — the same judgment ADR-0044 D-C
recorded, for the same reason.

**No blanket catch.** The routing is done at each site, by returning
`failClosed(…)` instead of throwing. A `try`/`catch` around the loop body would
also swallow `TransitionRejectedError` — which _is_ a `UsageError` — and turn an
engine refusal into a second transition attempt. The sites are named, one at a
time, and nothing else changes behaviour.

## D-G. The continuation disposition is carried here and decided there

The compiled step carries `continuation: 'replayed' | 'redone' | 'refused'`.
It is **derived**, not decided: `resume-plan.ts` owns
`RESUMABLE_EXECUTORS` and the rule behind it (ADR-0034 D-B), the compiler
imports that allowlist, and the import runs one way only.

Two reasons for that direction rather than the other:

- **guard 17.** `resume-plan.ts` may import three modules and no more, and the
  guard is what makes "a continuation is decided by product truth and by nothing
  that could be missing" a property rather than a habit. Moving the allowlist
  into the compiler would mean widening that allowlist, which is exactly the
  shape `C05`'s handoff warns against and would buy nothing;
- **`C11` needs one place to read it, not one place to decide it.** Its work
  package deletes Studio's independent resumability reconstruction and has it
  consume "the compiled plan's continuation disposition". That is satisfied by a
  carried field whose single source is named.

## D-H. What does not move

No schema, event, record, executor kind, exit-code vocabulary, reason code,
official Check, CLI verb, flag, application command or application query. **No
contract version moves**, and `pnpm contracts:check` reporting none is the
intended result rather than a check that happened to pass. Guards stay at
**nineteen**: this session adds no lexical guard, because the property it
establishes is proven at type level and by execution, and a guard that restates a
compiler is a guard that will one day disagree with it.

`ALLOWED_UNDER_LOCK` in `run-authority.test.ts` is **not widened**. The compiler
runs inside `resolveRunPlan`, which runs before any lock; if that assertion had
to move, this design would be wrong.

## The §6 matrix, row by row

The program wrote `C06`'s five rows before this session started.

| Row                                                            | Disposition                                                                                                                |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `inference` step with **no preceding command**                 | Red first. Today the Run starts and the step throws; after, the compiler refuses before `run.started`.                     |
| `check` step whose **predecessor is missing**                  | Red first, in both forms — a command report with no command, and an agent answer with no inference step.                   |
| Any structural refusal **after `run.started`**                 | Routed through `failRun` (D-F). Proven by a deterministic seam that forges the defect into a Run that has already started. |
| A **sixth executor kind**, at type level                       | A `@ts-expect-error` fixture that fails `pnpm typecheck` if the handler table stops being closed.                          |
| The **same invalid dataflow**, product-owned and project-owned | One compiler, one refusal. Compared by exit code and reason code, and by the ledger delta.                                 |

## Fail-first proofs, in order

1. **An `inference` step with no preceding command.** A schema-valid Procedure
   whose first step is `inference`. **Red**: `run.started` is in the ledger, no
   `run.failed` is, the Run's `execution` is `pending`, and the command exits 2.
2. **A `check` step whose Check reads a command report, with no command step.**
   Same shape, same red.
3. **A `check` step whose Check reads an agent answer, with no inference step.**
   Same shape, same red — and this one no assertion anywhere refuses today.
4. **The same invalid dataflow in a product-owned and a project-owned
   Procedure.** **Red**: both start a Run and leave it pending; the comparison
   that the two refusals are identical is what the session makes true.
5. **A structural defect forged after `run.started`.** The seam is a writer lock
   that runs one mutation immediately before its first acquisition — `C05`'s
   `SeamedLock`, pointed at the definition the compiled plan was built from.
   **Red**: a `UsageError` escapes and the Run is left pending with no outcome.
6. **A sixth executor kind, at type level.** Green from the moment the table is
   closed and meaningless before it, so it is stated as what it is: the fixture
   that makes D-E's claim checkable rather than remembered.

## Explicit non-goals

No new executor kind. No arbitrary workflow language, generic DAG engine,
conditional step, loop, branch, or parallel step. No public execution-plan
contract and no new public noun. No plugin or dynamic executor registration, and
no handler registry of any kind. No durable candidate carrier (`C07`), no
publication reconciliation (`C08`), no continuation work (`C09`), no narrowing of
`ApplicationPorts` (`C10`), no typed explanations (`C11`), no shared
reviewed-artifact mechanics (`C12`). No scenario porting — the backlog is guard
19's list. No new reason code, exit-code meaning, event, schema, CLI verb or
flag. No change to what any step _does_ once it runs.

## Consequences

### What is true after this session

**A Procedure whose steps cannot execute is refused before `run.started`, and a
Run that started always says how it ended.** The proof set is
`packages/core/src/procedure-compiler.test.ts` — seven tests, of which five were
red on the untouched tree — beside the six re-pointed assertions in
`change-scope-step.test.ts`.

| Proof                                                          | On the baseline                                                       | Now                                                          |
| -------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------ |
| An `inference` step with no preceding command                  | The Run starts; the step throws; no `run.failed`; execution `pending` | Refused before `run.started`; ledger delta 0                 |
| A `check` step whose Check reads a command report, with none   | Same                                                                  | Same                                                         |
| A `check` step whose Check reads an agent answer, with none    | Same, **and no assertion anywhere refuses it**                        | Same                                                         |
| The same invalid dataflow, product-owned and project-owned     | Both start a Run; there is nothing to compare                         | One refusal, same exit code, same reason code, same sentence |
| A structural defect forged into a Run that has already started | A `UsageError` escapes; the Run has no outcome at all                 | `run.failed` is appended; `execution` is `failed`            |
| A sixth executor kind, at type level                           | Silently skipped at runtime; nothing fails                            | `pnpm typecheck` fails in two places                         |

**The numbers.** `throw new UsageError` inside `runs.ts` goes from **11 to 1**,
and the one that remains is at `:388`, inside the first write session and
**before** `startRun` is applied — so a `UsageError` escapes only before the Run
record exists, which is what item 6 asked for, stated as a count. The sites at
which a dataflow rule is written go from **five, in two modules, of which the
acceptance path saw one** to **one, in one module, which both paths call**.
Dispatch sites that can silently miss an executor kind go from **one to zero**.

The lexical count of `executor === '…'` comparisons in tracked source rises from
24 to 29, and that is the closed table rather than drift: the executor loop now
names five kinds explicitly where it named three plus a predicate plus a
negation, and the negation was the hole. `procedures.ts` goes from 370 lines to
171; `procedure-plan.ts` is 490, of which the three moved assertions are most.

**Nothing a reader sees moved.** `pnpm demo` is **1,562 lines at the baseline and
1,562 at this branch, and after normalizing identifiers, digests, timestamps,
ports, paths, pids and durations the diff is empty**. `pnpm test:consumer` is
**686/686**, the floor `C01` set; `pnpm test:runner-arc` is 65/65 across seven
branches; guards stay at **nineteen**; the tap lane's self-hosting facts and the
claims register are green; **no contract version moved**.

**One refusal sentence changed**, and it is the only one. The scope Check's
"no delegation step precedes it" refusal is now stated in the frame the other two
share, so the three absences read alike. The packed-consumer ladder asserts on
that exact clause and it still holds — the clause was kept deliberately rather
than the assertion re-pointed, because re-pointing a proof to make a change pass
is the thing this program forbids.

**Invariant 6's structural half is what this session exercises**, and nothing
else. A Procedure that could never satisfy the Checks a Case declares is refused
at review time, and a Run that cannot be carried out is recorded as failed rather
than left looking like a process that died. It demonstrates no other invariant;
invariant 5 is still exercised **in part** and invariant 7 is still never
demonstrated.

### What remains false

**R2, R3 and R5 are untouched, and R6 is half answered** — typed executor and
publication facts, and the single module that decides continuation disposition,
are `C11`. V1 is still only started: **41 bespoke scenario drivers remain**. P1,
P2 and P3 stay proposed until `C14`.

**The compiled plan is not yet everything that reads a Procedure.**
`resume-plan.ts` still walks the definition, `studio.ts:996` maps its executors
for display, `agent.ts` finds its inference steps, and `policy.ts` asks whether it
publishes. None of those is dataflow, which is why none moved; the continuation
disposition the compiled step carries is the one `C11` was promised.

**`submitAgentAnswer` re-loads the Procedure mid-Run** (`agent.ts`) and therefore
compiles nothing: a compiled plan that exists only inside `resolveRunPlan` is not
available to it. It reads a definition to find an inference step, not to execute
one, so nothing it does depends on a rule this session added — but it is the one
place a Procedure is read outside the compiler, and `C10` or `C12` decides
whether it stays a second path.

**The definitions adapter still replays the ledger** to answer "what was
accepted" (`composition.ts:104`), once per project-Procedure load. This session
noticed it twice, as its handoff predicted, and moved it neither time: it is
bounded, it is not authority (ADR-0044 D-F), and it belongs to `C12`.

### Deviations from the design checkpoint

1. **The handler table is a chain of narrowing arms, not a `switch`.** D-E showed
   a `switch`; the executor loop was already a chain of `if`s ending in
   `continue`, and re-shaping it would have re-indented some seven hundred lines
   for no change in what the compiler proves. The mechanism is exhaustiveness,
   not the keyword: five arms narrow `compiled`, the last one passes it to
   `unhandledExecutor(step: never)`, and widening the union fails to compile at
   exactly that line. Verified by widening it.
2. **`assertDelegationEvidenceRules` was deleted rather than kept.** The design
   said the compiler "subsumes" it; keeping it as well would have been the same
   rule in two places, which is the defect this session exists to remove. Its six
   assertions in `change-scope-step.test.ts` now drive `compileProcedure`, and
   they assert the same things.
3. **`proofFor` returns `null` instead of throwing.** D-F listed the sites that
   route through `failRun`; this one is a pure helper below the loop and cannot
   fail a Run itself, so it reports the absence and its caller fails the Run
   closed. Same outcome, and the helper stays pure.
4. **The row-3 seam moved from the Check's evidence source to the delegation
   step's `brief_ref`.** The first attempt mutated a resolved `CheckDefinition`
   at the writer-lock seam; after the compiler landed, that mutation stopped
   being observable at all — because the compiled plan, not the definition, is
   what the executor reads. That is the design working, and it meant the proof
   had to forge a defect the compiled plan does still carry by reference. The
   routing was then verified directly by restoring the pre-`C06` `throw` and
   watching the same test go red.
5. **Checkpoints 3, 4 and 5 are one commit.** The compiler, the closed table and
   the `failRun` routing are what make the five red proofs green together;
   committing them apart would have meant committing a tree where a proof this
   session wrote was failing for a reason this session had already answered — the
   same judgment `C04` and `C05` recorded.
6. **The `effect` field is read, not merely carried.** The design listed it as
   part of the compiled representation; rather than leave it dormant, the four
   non-publish arms now take their recorded effect type from it instead of
   repeating a literal, so "this step affects nothing outside the record" is the
   compiler's statement rather than four copies of one.
