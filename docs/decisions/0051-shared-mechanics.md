# ADR-0051: A Mechanism Is Shared, a Concept Is Not

- Status: **Proposed** (2026-07-31, awaiting the C12 completion report)
- Date: 2026-07-31
- Scope: consolidation session `C12` — **Procedure and Brief share the reviewed
  artifact mechanics they duplicate, and one registry pairs every product-owned
  Check with the code that judges it.** No public contract version moves. No
  event, no record, no command, no executor, no exit code, no reason code, no
  official Check, no CLI verb and no flag is added.
- **Answers no review finding of its own.** `C12` is the session that removes
  duplication the earlier ones exposed and could not take, and `C13` depends on
  it.
- Stands on **ADR-0045** (the compiled plan, which is why a Check step's
  evidence source is decided once), **ADR-0025 D-B** (the Brief, whose rule is
  the Procedure's "verbatim, because the guarantee is the same one" — this
  session is that sentence, executed) and **ADR-0049** (the type-level fixture
  technique). None is re-opened.
- **§6 of the consolidation program has no `C12` matrix.** Checked, not assumed:
  the matrices cover `C03`–`C09`, the sessions that touch a concurrency or a
  crash boundary. This session touches neither.

## Context

The consolidated review's own words for `C12` are "duplicated internal mechanics
are shared while Procedure, Brief, Profile, and Check remain distinct product
concepts". The trap is stated in the same paragraph, and §4.3 makes it a rule:
no generic framework, and no public noun, without a demonstrated net
simplification. A Procedure and a Brief are both digest-pinned artifacts a human
accepted, and they are **not the same noun**: what a Brief pins is text a worker
is given, and what a Procedure pins is what runs. "One artifact type" would be
exactly the framework §4.3 forbids.

So the question this session had to answer first is not _how_ to share, but
_what_ is genuinely common — and the answer had to come from measurement rather
than from the resemblance.

## D-A. What was reconstructed, and measured, before anything was designed

Against the code at this session's baseline (`87f60b5`), by name and quotation,
never by line — the program's own `C12` entry cites no line and is the only
entry that has not gone stale.

### 1. The eight parallel accepted-artifact blocks are real, and they are these

| #   | Layer               | Procedure                                            | Brief                                        |
| --- | ------------------- | ---------------------------------------------------- | -------------------------------------------- |
| 1   | engine transition   | `engine.ts` `acceptProcedureDefinition`              | `engine.ts` `acceptBrief`                    |
| 2   | projection          | `projection.ts` `case 'procedure.accepted'`          | `projection.ts` `case 'brief.accepted'`      |
| 3   | application command | `application/procedures.ts` `acceptProjectProcedure` | `application/briefs.ts` `acceptProjectBrief` |
| 4   | loader              | `runtime/project-definitions.ts` `loadProcedure`     | `runtime/project-briefs.ts` `loadBrief`      |

Layer 1's two functions have the same five steps in the same order:
`requireProfile`, the Decision-idempotence return, the `id@version` key, the
same-digest no-op, the different-digest `TransitionRejectedError`, and the
`decision.recorded` + accepted-event pair. Layer 3's two have the same eight:
the reason code, the accepted Profile, validation, the write session, the key,
the already-accepted return, the Decision, the apply. Layer 4's two have the
same six: the namespace rule, the location, the absent file, validation and
digest, the acceptance lookup, the digest comparison.

**Six sentences are shared already, and each is written twice.** Quoted whole,
with the one word that differs marked:

1. `${key} was already accepted on ${acceptedAt}, with different contents. A
changed **{definition|Brief}** is a new version, never a rewrite: publish it
as the next version and accept that. Restoring the accepted bytes is the
other way out.`
2. `${key} cites Decision ${decisionId}, which the ledger does not contain.` —
   **byte-identical in both**.
3. `${id}@${version} has not been accepted, so it does not load. A
**{definition file|Brief}** has no authority by presence — a file arriving is
like a Signal arriving. Review it, then record the Decision:\n  continuity
**{procedure|brief}** accept ${location} --reason reviewed-and-accepted`
4. `${id}@${version} has changed since it was accepted on ${acceptedAt}, so it
does not load. What was reviewed is what runs**{|, and a Brief is what a
delegated worker is told}**. Restore the accepted bytes, or publish the
change as a new version and accept that: a changed **{definition|Brief}** is
a new version, never a rewrite.`
5. `A project **{Procedure|Brief}** id must begin with "project.", and ${id}
does not. The "official." namespace belongs to the product and is
reserved**{.| — and the product ships no Brief: a Brief is always the
consumer’s own.}**`
6. The Decision summary's pinning clause: `Its digest is pinned: **{the
definition loads|a delegation step loads it}** only while the file still
matches what was reviewed.`

Two constants hold one value under two names:
`PROJECT_PROCEDURE_NAMESPACE = 'project.'` in `project-definitions.ts` and
`PROJECT_BRIEF_NAMESPACE = 'project.'` in `project-briefs.ts`.

### 2. The one divergence, and it is a gate at the wrong layer

The reserved-namespace rule is applied to a Procedure **inside the application
command** — `acceptProjectProcedure` calls the injected validator, and
`assertAcceptableProjectProcedure` refuses `official.*` there. It is applied to
a Brief **inside the CLI**: `cli.ts`'s `brief-accept` arm calls
`assertProjectBriefNamespace(identity.briefId)`, and `acceptProjectBrief` itself
never asks.

So the two paths answer the same question differently:

| Operation                                              | Procedure                            | Brief                                                     |
| ------------------------------------------------------ | ------------------------------------ | --------------------------------------------------------- |
| accept an `official.`-namespaced artifact, application | refused; nothing is recorded         | **accepted**; `decision.recorded` + `brief.accepted` land |
| load the same identity afterwards                      | (unreachable — nothing was recorded) | **refused** by `assertProjectBriefNamespace`              |

The Brief acceptance path can therefore write an accepted record that the Brief
load path structurally refuses to honour — an acceptance whose artifact can
never load, in a product whose whole subject is that a record means something.

**Said honestly: it is latent, not live.** The CLI is the only surface that
reaches `acceptProjectBrief`, and it asks first. This is the same class as
`C08`'s `matching` arms and `C11`'s historical decoder — proven and unreached —
and the reason to close it is that a second surface would reach it and the
asymmetry is invisible from either file.

### 3. The Check registries are two lists, and nothing relates them

Adding a product-owned Check today means editing **six** files, of which
**three** enumerate Check identities:

| Site                                                        | What it enumerates                       | Ships all four? |
| ----------------------------------------------------------- | ---------------------------------------- | --------------- |
| `runtime/definitions.ts`, the `checkRecords` array          | the definition documents                 | yes             |
| `runtime/check-evaluators.ts`, `OfficialCheckEvaluators`    | the evaluators, keyed by an `*_ID` const | yes             |
| `apps/continuity/src/cli.ts`, the `--help` "Checks" section | the prose a person reads                 | **no — three**  |

`official.change-matches-declared-scope` shipped in runtime increment 27 and was
never added to `--help`. **The repository ran the program's own fail-first
experiment on itself**: a current Check definition is in two registries and not
the third, and nothing anywhere noticed for four increments.

The definition/evaluator pair has a sharper consequence than a stale help page.
`OfficialDefinitionSource.loadCheck` and `OfficialCheckEvaluators.evaluate` are
keyed by the same identities and constructed from unrelated lists, so a
definition shipped without its evaluator resolves at acceptance, compiles, and
passes `assertProcedureChecksAreDeclared` — and then throws `No evaluator
implements …` from inside `runCheckStep`, **after `run.started`**. There is no
`catch` on that path: the throw escapes the executor loop, so the Run is left
`execution: 'pending'` with no `run.failed` until a later sweep marks it
`interrupted`. That is precisely the defect class `C06` closed
(ADR-0045 D-F, "a `UsageError` may escape only before the Run record exists"),
still open in the one place a split registry can open it.

### 4. `catalogue()` has no production reader

`OfficialDefinitionSource.catalogue()` says of itself "Every definition this
version ships, for `--help` and for the consumer test". Neither is true:
`--help` is a hand-written prose block that never calls it, the consumer ladder
never calls it, and the only caller in the repository is
`runtime.test.ts`. A registry-derived list exists, is correct, and is unread,
while the hand-maintained list it was written for is the one that went stale.

### 5. Three walks ask "which Checks does this Procedure name"

`application/procedures.ts` `resolveProcedureChecks` resolves each one;
`application/run-plan.ts` `assertProcedureChecksAreDeclared` asserts the Case
declares each one; `runtime/project-definitions.ts`
`assertAcceptableProjectProcedure` asserts each one is `official.`-namespaced.
Three copies of `for (const step of …) { if (step.executor !== 'check') continue; … }`.

### 6. One switch the compiler already decided is re-derived downstream

`runCheckStep` computes two booleans from the compiled plan —

```ts
const readsAgentAnswer = compiled.reads?.product === 'agent-answer';
const readsDelegationDiff = compiled.reads?.product === 'delegation-diff';
```

— and passes both to `proofFor`, which branches on them again. The compiled step
already carries the answer as one closed value, `StepProduct | null`. Two
booleans admit a state the union does not: both true.

### 7. What the explanation and Studio owe the registry: nothing

The work package names five consumers — acceptance, compilation, execution,
explanation, Studio. Measured, there are **three**, plus one the work package
does not name:

| Named consumer | Reads a Check **definition**?                                                                                                            |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| acceptance     | yes — `ports.definitions.loadCheck`, through `resolveProcedureChecks`                                                                    |
| compilation    | yes — `PRODUCT_OF[check.definition.evidenceSource]` in `compileProcedure`                                                                |
| execution      | yes — the definition to `evaluate`, and its `description` for the pull-request body                                                      |
| explanation    | **no** — `details.check` names the recorded result, `check_id` names the definition; both are facts already on the record (ADR-0050 D-C) |
| Studio         | **no** — `check_ids` come from the Case's conditions, `check_id` from `CheckResult`                                                      |

The fourth, unnamed, is `publication-text.ts`'s `checkLimits`, which quotes the
definition's `description` into a pull request under wording rule 16.

**This is recorded rather than corrected in the work package's favour.** A
report that manufactured two more consumers to match a count would be the thing
`C02` and `C14` exist to catch. The registry owes a renderer nothing, because
`C11` already gave every renderer its facts from the record.

## D-B. What is genuinely common, and what is not

**Common — the mechanics.** Canonical identity (`id@version`, one version
accepted at a time, never replaced); the digest as the pin; the reserved
namespace; "no authority by presence"; the re-acceptance rule (same digest is a
friendly no-op, a different digest is a new version and never a rewrite); the
Decision linkage (one `decision.recorded` beside the acceptance, at
`human-review@1.0.0`); the historical lookup by key; and the load-time
conflict — never accepted, or accepted and since changed.

**Not common — the concepts.** The schema (`procedure-definition.schema.json`
versus Markdown with no schema at all); the **digest basis** — a Procedure's
digest is over a canonical JSON serialization so that formatting cannot change a
Run's recorded identity, a Brief's is over the file's own UTF-8 bytes because
"there is no formatting-insensitive reading of prose"; the validators (the whole
dataflow compiler versus emptiness and a 64 KiB bound); the events; the Decision
kinds and scopes; the refusal prose; the `bytes` a Brief's record carries and a
Procedure's does not; and the authority a Procedure's acceptance additionally
asserts by compiling.

**The Profile stays out, by argument.** Item 5 of the work package says to reuse
its existing path, and the reason is not caution: a Profile has **one current
version with supersession**, not a growing per-version map; its acceptance
carries the accepted bytes in the event; it materializes a `profile.json` a read
must not repair (`C03`); and the projection keeps a **set of every digest ever
accepted** so an interrupted acceptance can be told from a human edit. Its
acceptance rule — "a rescan replaces exactly the profile it compared against" —
is the opposite of "accepted once per version, never replaced". Forcing it into
the shared mechanic would need a flag per caller, which is the generic framework
§4.3 forbids.

## D-C. The shape: one mechanic per rule, and the words beside the caller

Each shared mechanic is a function with **no conditional on which artifact it
serves**. What differs between the two artifacts travels as one value:

```ts
/** The words one reviewed artifact uses where another uses its own. */
export interface ReviewedArtifactWords {
  /** How a refusal names the artifact: `Procedure`, `Brief`. */
  readonly subject: string;
  /** How a refusal names the thing on disk: `definition`, `Brief`. */
  readonly artifact: string;
  /** The verb in `continuity <verb> accept`. */
  readonly acceptVerb: string;
  /** What the namespace refusal adds for this artifact, or `''`. */
  readonly namespaceTail: string;
  /** What the drift refusal adds for this artifact, or `''`. */
  readonly driftTail: string;
}
```

Two values, `PROCEDURE_WORDS` and `BRIEF_WORDS`, declared once in
`packages/core/src/reviewed-artifact.ts` and read by both packages. **Every
message this session touches stays byte-identical to the one it replaces**, and
the checkpoint that lands it says so by exit code rather than by inspection.

The mechanics, and where each lives:

| Mechanic                                                             | Home                                                    | Callers                                          |
| -------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------ |
| `PROJECT_NAMESPACE`, `reviewedArtifactKey`, `assertProjectNamespace` | `core/reviewed-artifact.ts`                             | both loaders, both application commands, the CLI |
| `assertReviewedArtifactLoads` — the loader's two refusals            | `core/reviewed-artifact.ts`                             | both loaders                                     |
| `acceptReviewedArtifact` — the engine's whole transition rule        | `core/engine.ts` (it needs `requireProfile`, `pending`) | both engine accept functions                     |
| `humanReviewDecision` — the eight fields every Decision shares       | `core/application/context.ts`                           | all **four** Decision constructions              |
| `procedureCheckRefs` — one walk over a Procedure's check steps       | `core/application/procedure-plan.ts`                    | acceptance, Run preflight, the project validator |

`humanReviewDecision` is deliberately used at all four sites — Procedure, Brief,
Case and Profile acceptance — and not at the two the work package names. The
eight fields (`status: 'approved'`, `basis: human-review@1.0.0`, `requestedBy`,
`requestedAt`, `actor`, `decidedAt`, `decisionId`, `reasonCode`) are identical in
all four, and leaving two copies while reporting that duplication was removed
would be the dishonest version of this session.

**"Reviewed artifact" names a mechanism and never a product concept.** It
appears in no schema, no event, no record, no CLI output, no Studio string and
no refusal. The public vocabulary is unchanged: Signal, Case, Run, Procedure,
Check, Decision, Project Profile, Proof.

### What is retained, and why

**The two projection arms stay two.** They are field-for-field copies from an
event's data to a record, with no rule in them; a helper would hide which event
field feeds which record field, which is the one thing a reader of a projection
needs to see. Two of the eight blocks, retained and justified.

**`policy.ts`'s publish predicate stays.** `assertProcedureAllowed` walks the
**definition** because it is called from the engine's `startRun`, and the engine
is the transition authority: it judges what the Run record cites. Handing it a
compiled plan would move the compiler inside the transition authority, which is
the separation `C06` spent a session establishing.

**`agent.ts`'s `agentSteps` stays.** It filters a definition for a read-only
brief, through the single-sourced `isInferenceStep` predicate (ADR-0041 D-H).
Compiling instead would add refusals to a query that today only briefs.

**`resume-plan.ts`'s three executor comparisons stay.** They walk **recorded**
steps, not declared ones. A recorded step is not a compiled step, and the
classification that `C11` moved onto `CONTINUATION_OF` is already done at
`resume-plan.ts`'s two derivation sites.

## D-D. One Check registry, and what it makes impossible

One module, `packages/runtime/src/official-checks.ts`, holding one closed array:

```ts
/** One product-owned Check: the definition a Case names, and the code that judges it. */
export interface OfficialCheck {
  readonly document: unknown;
  readonly evaluator: CheckEvaluatorPort;
}

export const OFFICIAL_CHECKS: readonly OfficialCheck[] = [/* one row per Check */];
```

`OfficialDefinitionSource` builds its definitions from `OFFICIAL_CHECKS`;
`OfficialCheckEvaluators` builds its routing table from the same rows, keyed by
**the shipped document's own `check_id`** rather than by a hand-written
constant. A Check's identity is written once, in its JSON.

What that makes impossible, by construction rather than by discipline:

- **a definition without an evaluator** — a row must carry both, and a type-level
  fixture asserts a row missing either fails to compile;
- **a routing key that disagrees with the definition** — the key _is_ the
  definition's `check_id`.

The `*_ID` constants stay where they are. They belong to each evaluator's own
self-check and its own messages ("This evaluator implements X, not Y"), not to
the registry, and the exhaustive registry proof asserts each evaluator accepts
the definition its row pairs it with.

**The `No evaluator implements …` refusal stays**, and this report says plainly
what it becomes: **proven and unreached**. It is the honest arm for a port whose
type admits any definition, in the same register as `C08`'s `matching` arms and
`C11`'s historical decoder. It is not the fix — the registry is.

### The third list, and the checkable claim nobody was checking

`--help`'s "Checks" section gains its missing entry and gains a **relation
test**: every Check `catalogue().checks` reports appears in the help text, and
the help text names no Check the catalogue does not report. That is `C02`'s
pattern for the credential list, applied one noun over, and it gives
`catalogue()` its first reader outside its own unit test.

The prose stays hand-written. A definition's `title` is a label and its
`description` is a paragraph — `official.change-matches-declared-scope`'s runs
to two hundred words — and rendering `--help` from either would make the page
worse. What is shared is the **identity set**; what stays editorial is the
sentence a person reads.

## D-E. The proofs, and what each one would catch

Four, each red before anything is implemented, each for the reason it names.

1. **A current Check definition is in one registry and not another.** The
   assertion is that every Check this build ships appears in `--help`. It is red
   on the untouched baseline tree, for `official.change-matches-declared-scope`,
   and it stays green afterwards as the relation that keeps the third list from
   drifting again.
2. **A Check definition cannot be registered without its evaluator.** A
   type-level fixture in the `C10` register (ADR-0049): the `@ts-expect-error`
   directive **is** the assertion, `pnpm typecheck` executes it, the erroring
   expression is one line, and a positive control sits beside every negative. Red
   at the baseline because there is no row type to violate.
3. **The two registries agree, exhaustively.** For every row of
   `OFFICIAL_CHECKS`: the definition resolves through `loadCheck`, the evaluator
   accepts it without the "This evaluator implements X, not Y" refusal, and
   `catalogue().checks` reports it. Red at the baseline because
   `OFFICIAL_CHECKS` does not exist.
4. **Equivalent Procedure and Brief acceptance operations diverge.** Accept an
   `official.`-namespaced artifact of each kind through the **application
   command**, and assert both refuse without recording. Red at the baseline: the
   Brief command records a `brief.accepted` its own loader will never honour.

**What each one actually said when it was run**, before anything was
implemented, so the record carries the observation and not the prediction:

| Proof | Verdict at the baseline                                                                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------- |
| 1     | `--help does not name official.change-matches-declared-scope, which this build ships`                             |
| 2, 3  | `Cannot find module './official-checks.js'`                                                                       |
| 4     | the command returned a Decision for `official.fix-the-suite@1.0.0`, with `brief.accepted` in the ledger behind it |

All four are green at the head, and proof 2 is green in **both** directions:
`pnpm typecheck` reports no unused `@ts-expect-error`, which is what says the two
negative rows really do fail to compile.

## D-F. What this session does not do

- **No public contract version moves.** Sharing a mechanism is not a contract
  change, and if one had to move, this ADR would have to argue it.
- **No generic artifact framework, plugin registry, workflow SDK, or
  schema-by-TypeScript replacement.** JSON Schema stays the source of truth.
- **No new executor kind, no new Check kind, no new public noun.**
- **No scenario porting** — 41 bespoke drivers remain and guard 19's list does
  not grow.
- **No provider write of any kind**, and no real act. Local commits only.
- **No new `@continuity/contracts` subpath**, so the four-alias rule
  (`tsconfig.base.json`, `vitest.config.ts`, `apps/studio/vite.config.ts`,
  `apps/continuity/build.mjs`) is not engaged. Checked before adding a module,
  not after.
- **Nothing admitted from the deferral ledger**, no trigger reworded, §7 gains
  no entry.

## D-G. What this session inherits and does not resolve

Recorded so that `C13` and `C14` inherit them stated rather than found again.

- **`inspectSignal` and `inspectCase` still return `Record<string, unknown>`**,
  and `studio.ts` still decodes them with 41 defaulting accessor calls. `C11`
  left it deliberately; it is not this session's subject either, and the recipe
  is on the record.
- **`CompiledStep.continuation` still has no production reader** (ADR-0050 D-H).
  This session's registry work gave it none, and none was invented for tidiness.
- **`submitAgentAnswer` re-loads the Procedure mid-Run and takes the writer lock
  without `withWriteSession`.** Open since `C03`; `C10` and `C11` declined it and
  so does this one.
- **The definitions adapter replays the ledger per project-artifact load**
  (`composition.ts`, twice — once for Procedures, once for Briefs). Bounded, not
  authority (ADR-0044 D-F).
- **"Eleven self-hosting facts" is still a checkable claim that is not checked.**
  `C14`'s audit, and the fix belongs in the check rather than in the number.
- **`duplicate-fingerprint` is still a reason code with no emitter**, open since
  `C02`.

## D-H. What was measured afterwards

### The exact deleted and retained mechanism count

The exit gate asks for it, so it is a count and not an adjective. A **mechanism**
here is one place that independently implements a rule or holds a list.

| Mechanism                                                         | Before | After | Note                                                      |
| ----------------------------------------------------------------- | ------ | ----- | --------------------------------------------------------- |
| Implementations of the reviewed-artifact acceptance rule (engine) | 2      | 1     | `acceptReviewedArtifact`                                  |
| Implementations of the command's idempotence and Decision lookup  | 2      | 1     | `priorAcceptance`                                         |
| Implementations of the loader's two refusals                      | 2      | 1     | `assertReviewedArtifactLoads`                             |
| Declarations of the `project.` namespace string                   | 2      | 1     | both package constants are re-exports now                 |
| Implementations of the reserved-namespace refusal                 | 2      | 1     | `assertProjectNamespace`                                  |
| Hand-written `Decision` literals                                  | 4      | 0     | `humanReviewDecision`; all four sites, not the two named  |
| Walks over a Procedure's check steps                              | 3      | 1     | `procedureCheckRefs`                                      |
| Registries enumerating product-owned Checks                       | 3      | 1     | plus one editorial list, related to it by proof           |
| Places a shipped Check's identity is written                      | 2      | 1     | its JSON; the `*_ID` constant stops being the routing key |
| Re-derivations of the compiler's evidence-source decision         | 1      | 0     | `proofFor` takes the compiled `StepProduct`               |
| Layers enforcing the Brief namespace before anything is recorded  | 1      | 2     | the CLI kept its own; the command gained the Procedure's  |
| Projection arms mapping an accepted event to its record           | 2      | 2     | **retained**, justified in D-C                            |

**Thirteen duplicate implementations deleted. Eight shared mechanisms
introduced** — `reviewedArtifactKey`, `assertProjectNamespace`,
`assertReviewedArtifactLoads`, `priorAcceptance`, `acceptReviewedArtifact`,
`humanReviewDecision`, `procedureCheckRefs`, `OFFICIAL_CHECKS`. **Five
duplications retained and argued** in D-C: the two projection arms, `policy.ts`'s
publish predicate, `agent.ts`'s `agentSteps`, `resume-plan.ts`'s recorded-step
comparisons, and `--help`'s prose.

### The rest of the delta

| Metric                                              | Before | After | Note                                                                    |
| --------------------------------------------------- | ------ | ----- | ----------------------------------------------------------------------- |
| Product-owned Checks named in `--help`              | 3      | 4     | it had been wrong since runtime increment 27                            |
| Production readers of `catalogue()`                 | 0      | 0     | it gains a **proof** reader, which this report does not call production |
| Public contract versions moved                      | —      | 0     | `pnpm contracts:check`: 48 schemas, generated types in sync             |
| Consumer assertions                                 | 703    | 703   | non-decreasing; nothing was deleted to hold it there                    |
| Guards                                              | 19     | 19    | none added, none removed                                                |
| Demo narration passages moved                       | —      | 0     | byte-identical to the baseline after normalization                      |
| Code lines in the eighteen touched production files | 5,129  | 5,291 | **+162**                                                                |

**The line count went up, and that is the honest number.** The two shared modules
cost 100 code lines, `humanReviewDecision` 25 and `procedureCheckRefs` 13, while
the call sites gave back 36. What this session bought is not fewer lines but
fewer places a rule is written, and the table above is where that is measured. A
report claiming a reduction here would be measuring the wrong thing and getting
it wrong as well.

**Two consumer assertions were expected to move and did not.** The exit gate's
"historical Procedure, Brief, Profile, Check and Decision records decode" is
carried by the self-host lane replaying this repository's own ledger and by the
consumer ladder's twenty-three scenarios; both are green, and no event, record or
schema changed, so there was nothing for a decoder to do differently.

## D-I. The honest limit

Afterwards, a Procedure and a Brief share every mechanic they had in common and
none of the concepts they do not, and one list holds each product-owned Check's
definition beside the code that judges it. What that does **not** make true:

- **The Brief namespace divergence was latent, and closing it changed no
  reachable behaviour.** The CLI asked first and still does. The value is that a
  second surface cannot get a different answer, and the honest register for that
  is the one `C08`'s `matching` arms and `C11`'s decoder are in.
- **`No evaluator implements …` is proven and unreached.** The registry is what
  closes the mid-Run gap; the refusal is the arm that stays because the port's
  type admits any definition.
- **The Check registry has three consumers, not the five the work package
  names.** Explanation and Studio read the record. Recorded in D-A rather than
  corrected in the work package's favour.
- **V1 is still only started.** Forty-one bespoke scenario drivers remain and
  guard 19's list did not grow. V2, V3 and V4 stay open until `C13`; P1, P2 and
  P3 stay proposed until `C14`.
- **Invariant 7 is still never demonstrated.** No producer of feedback Signals
  exists, and nothing in this session came near one.
- **The two clauses `C10` left lexical stay lexical**, and guards 13 and 16 keep
  them.
- **This session exercises no product invariant.** It changes no behaviour a Run
  can observe: the one refusal that moved is a refusal no reachable surface could
  reach. Saying so is the report, not an omission.
