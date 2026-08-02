# ADR-0049: A Surface Reaches What Its Type Says, and the Guards Keep Only What a Type Cannot Say

- Status: **Proposed** (2026-07-31, awaiting the C10 completion report)
- Date: 2026-07-31
- Scope: consolidation session `C10` — **capability boundaries stop being
  lexical where they claim to be structural.** No public contract moves, no
  event, record, command, executor, exit code, reason code, official Check, CLI
  verb or flag changes, and no behaviour changes anywhere.
- **Answers review finding R5.** It answers it in two halves, and the second
  half is the one worth reading: a part of the claim the type checker can hold,
  and a part it provably cannot.
- Stands on **ADR-0045** (the compiled plan and the closed handler table) and
  **ADR-0048** (`CONTINUATION_OF`, the total function over the executor set).
  Neither is re-opened.
- Extends **ADR-0028 D-E** (the poll's propose-only claim), **ADR-0033 D-J**
  (the served surface's claim) and **ADR-0042 D-F** (the read session) by making
  each claim's subject a type rather than a sentence. None of the three is
  superseded; each gains the thing it was asserting.

## Context

Three modules in this repository say, in their own doc comments, that a
capability they must not have is **structurally** absent. Each says it in the
same shape — "it cannot acquire it without an import somebody would have to
write" — and each is handed `ApplicationPorts`, which has every capability on
it.

`tracker.ts`'s comment is the sharpest, so it is the one the work package names:

> **Propose-only is structural, not policed.** This module imports
> `submitSignal` and read-only queries, and nothing else. It has no access to
> `openCaseCommand`, `acceptCaseCommand`, or `startRunCommand`, and cannot
> acquire it without an import somebody would have to write.

The first sentence is about imports and is true. The claim a reader takes from
it is about capability, and `pollTracker(ports: ApplicationPorts, …)` makes
`ports.publication.pushCandidate(…)` reachable in that module's body with no
import at all. The guard that holds the real property is a four-string import
denylist; the type checker holds nothing.

That is R5 in miniature, and it is what this session reproduces before it
designs anything.

## D-A. What was reconstructed, and measured, before anything was designed

Five readings, against the code rather than against the program document, and
two of the five moved since the program was written.

**1. `ApplicationPorts` has 23 members.** Counted from
`packages/core/src/ports.ts` at this session's baseline (`53cae38`), not from
the program's line citation, which has moved twice:

```text
clock, ids, digest, ledger, profiles, evidence, lock, runLock, telemetry,
diagnostics, scanner, definitions, briefs, commands, workspace, checks,
reports, models, submissions, sourceRevision, tracker, publication, warn
```

The program's number is right and its line range is not: `C07` added three
methods to `DelegatedWorkspacePort` and `C08` added a fifth read to
`PublicationPort`, so the interface now begins at `export interface
ApplicationPorts` some 150 lines below where §5 says it does. **Members are
counted, not cited.**

**2. Thirty-four declaration sites take the aggregate.** Thirty-two are
`function name(ports: ApplicationPorts` in `packages/core/src/`; two more —
`withReadSession` and `withWriteSession` — take it as a generic function's first
parameter and the same count missed them. Beside those, three fields hold it:
`ReadSession.ports`, `Composition.ports`, and `StudioServerSession.ports`.

**3. `Pick`/`Omit` narrowing of the port surface exists nowhere.** Two `Omit`s
exist in the repository and neither is over ports (`storage/src/diagnostics.ts`
narrows a record type; `studio-server.ts` narrows its own options interface).

**4. The contradiction is reachable in exactly the way the program says.** In
`tracker.ts`'s body, `ports.publication.pushCandidate` type-checks. So does
`ports.commands.run`, `ports.models.invoke`, and `ports.workspace.create`. The
same is true of `readStudioSnapshot`, of `acceptCaseCommand`, and of every arm
of the executor loop.

**5. `ReadSession.ports` is a service-locator escape hatch, and it is the one
nobody named.** `ReadSession` — the object `C03` introduced so that one command
reads one state — carries `ports: ApplicationPorts`. Every query that receives a
session therefore receives the whole port surface with it, and
`buildStudioSnapshot` opens with `const ports = session.ports`. A read path that
cannot write is a claim `C03` and `C04` both made and proved _behaviourally_, at
read/write granularity (ADR-0043 D-F); it was never true _structurally_, and the
object that made it untrue is the one built to make it true.

**There is no §6 matrix for `C10`.** §6 covers `C03`–`C09`, the sessions that
touch a concurrency or a crash boundary. This session touches neither: its
proofs are type-level and its behaviour delta is required to be zero. Checked,
and stated rather than left for a reader to wonder about.

## D-B. The shape: `Pick` over the aggregate, one authority module, and nothing else

**The narrowing is a type, and it is the _callee's_ type.** Every application
entry point that must not reach a capability declares a parameter that does not
have it. `ApplicationPorts` is structurally assignable to each such type, so
**every composition root keeps handing over exactly what it hands over today** —
one object, constructed in one place — and nothing about wiring, construction
order, or lifetime changes. The narrowing costs one type annotation per entry
point and zero runtime bytes.

Three mechanisms were considered and refused, each by name, because the exit
gate forbids the family they belong to:

- **a dependency-injection container** — refused. It would replace one
  constructed object with a registry keyed by name, which is the service locator
  the fixtures exist to rule out, wearing a better hat.
- **a per-surface port factory** (`pollPortsOf(ports)`) — refused. It returns a
  fresh object per call, so the surface's capability becomes a function of what
  the factory copied rather than of what the type says; and a factory that
  forgot a member would fail at the call site, not at the boundary. `Pick` says
  the same thing with no runtime and no second place to keep in step.
- **branded capability types** — refused. A brand would let the compiler
  distinguish two surfaces that hold the _same_ ports (see D-H), which is real
  and is exactly the gap this session cannot close; but minting a branded object
  requires a composition root that constructs several, which is the container
  again.

**One module holds the map.** `packages/core/src/capabilities.ts` is the single
place a reader sees which surface may reach what. `ports.ts` keeps declaring the
ports; `capabilities.ts` declares who may hold them. Splitting them is the point:
the second file is a _policy_ over the first, and a policy that lived inside the
declaration would be read as part of it.

## D-C. The capability map

Each row is a type in `capabilities.ts`. `⊂` means "and everything the row it
names has".

| Type                  | Holds                                                                                | Whose surface it is                                          |
| --------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `RecordReadPorts`     | `digest`, `ledger`, `profiles`                                                       | resolving the accepted Profile and replaying the record      |
| `QueryPorts`          | ⊂ `RecordReadPorts` + `clock`, `definitions`, `diagnostics`, `evidence`              | every read-only query, and `ReadSession.ports`               |
| `RecordWritePorts`    | ⊂ `RecordReadPorts` + `clock`, `lock`, `runLock`, `telemetry`, `warn`, `workspace`\* | opening one write session                                    |
| `SignalIngressPorts`  | ⊂ `RecordWritePorts` + `ids`                                                         | the Signal Gateway                                           |
| `PollPorts`           | ⊂ `SignalIngressPorts` + `tracker`                                                   | `continuity poll`                                            |
| `CaseOpenPorts`       | ⊂ `RecordWritePorts` + `ids`, `definitions`                                          | opening a Case                                               |
| `CaseAcceptPorts`     | ⊂ `CaseOpenPorts`, with `publication` narrowed to `resolveTarget` alone              | accepting a Case — the one act the served surface may send   |
| `StudioSurfacePorts`  | ⊂ `QueryPorts` + ⊂ `CaseAcceptPorts`                                                 | the whole of what `studio-server.ts` is handed               |
| `PublicationPorts`    | `publication` only                                                                   | the publication coordinator, and nothing else in the product |
| `CommandStepPorts`    | `commands`, `evidence`, `ids`                                                        | the `command` executor                                       |
| `DelegationStepPorts` | `clock`, `commands`, `evidence`, `ids`, `workspace`                                  | the `delegation` executor                                    |
| `InferenceStepPorts`  | `clock`, `evidence`, `ids`, `models`, `reports`                                      | the `inference` executor                                     |
| `CheckStepPorts`      | `checks`, `clock`, `ids`                                                             | the `check` executor                                         |
| `PublishStepPorts`    | ⊂ `PublicationPorts` + `clock`, `ids`, `ledger`                                      | the `publish` executor                                       |

\* `workspace` on `RecordWritePorts` is narrowed to `collectCandidates` alone.
A write session's prologue collects orphaned candidate artifacts (ADR-0046 D-H)
and that is the whole of its business with the workspace; a surface that opens a
write session does not thereby acquire the ability to clone a repository.

**Two members reach no narrowed surface at all**: `scanner` and `submissions`.
Onboarding and answer submission keep the aggregate, because they are CLI-only
commands with no second surface to keep them from. Saying so is the honest
report: the map narrows fourteen entry points, not thirty-four.

## D-D. The read session stops being a locator

`ReadSession.ports` becomes `QueryPorts`. That is the single highest-value line
in this session, and it is one line: after it, no query that receives a session
can reach `publication`, `commands`, `models`, `tracker`, `submissions`,
`scanner`, `lock`, `runLock` or the ledger's `append`, and the Studio document
— which is built entirely from a session — inherits that for free.

`LedgerPort` still declares `append`, so `QueryPorts` still technically carries
it. **That is the honest residue**, and it is bounded by ADR-0043 D-F's existing
read/write-granular port-surface proof, which fails if a read appends. This
session does not split `LedgerPort`: a read/write split of the ledger port is a
change to the one authority every transition goes through, and it belongs to a
session whose subject is the ledger.

## D-E. Publication behind a coordinator, and which kind of coordinator

`C08` already put the publish arm in one module (`application/publication-act.ts`)
and `C09` left it there. Re-wrapping that module in a class or a factory would be
churn, and the work package says so. **What this session builds is the second
kind: the module gets a port surface nothing else can reach.**

`actOnPublication`, `observeBranch`, `observePullRequest` and `preflightPublish`
all take `PublicationPorts`, which holds `publication` and nothing else. The
consequence that matters is not what the coordinator can do — it is what the
coordinator's _callers_ can do: the executor loop hands the aggregate in, and
after this session no other executor holds a type from which
`publication` is reachable at all. Two provider writes still exist, in one
module, behind one type that names one port.

## D-F. Executor handlers become functions, because a block cannot narrow

The five arms of the executor loop live inside `startRunCommand`, which holds the
aggregate. A `const` of a narrower type inside an arm would not make the
capability unreachable — the parameter is still in scope one line up — so the
arms become **module-scope functions**, each with its own port type, and the
aggregate is not in scope inside any of them.

The seam is three objects, and none of them is a port:

- `StepScope` — what every arm shares: the Run and Case identities and records,
  the publication preflight, the resolved Briefs and Checks, the resume plan,
  and two **pre-bound capabilities**, `transition` and `failClosed`. A pre-bound
  function is capability-passing; a bag of ports would be the locator.
- `CarriedProducts` — the eight values an arm writes and a later arm reads: the
  step counter, the workspace, the captured diff path, the candidate, the
  publication result, and the last command outcome, agent answer and delegation
  observation. Today these are `let` bindings in one 1,000-line closure; the
  refactor makes the dataflow between arms **nameable**, which is the same fact
  ADR-0045 D-B made nameable at the definition level.
- `StepOutcome` — `continue`, or `ended` carrying the `StartRunResult`. The arms
  return today by `return await failClosed(…)` out of `startRunCommand`; they
  now say so in their type.

The loop keeps its shape: five `if`s narrowing `compiled`, and a last arm that
takes `never` (ADR-0045 D-E). A sixth executor kind still fails to compile.

## D-G. The negative fixtures, and how they are executed

Item 6 asks for fixtures that fail compilation. **A fixture that fails
compilation cannot be asserted in prose and cannot be run by a test runner**, so
it is stated the way this repository already states one, at
`procedure-compiler.test.ts:434`: a `@ts-expect-error` directive is the
assertion, and `pnpm typecheck` is what executes it. Take the property away and
the directive becomes unused, which TypeScript reports as an error — so the
fixture fails **in both directions**.

Each fixture points at a **live signature** rather than at a type alias:
`Parameters<typeof pollTracker>[0]`, `Parameters<typeof acceptCaseCommand>[0]`,
`StudioServerSession['ports']`. Widening the real entry point back to the
aggregate therefore breaks the fixture, and a fixture written against
`PollPorts` directly would not.

**What stops a fixture from passing for the wrong reason** — the failure mode the
work package names — is a **positive control beside every negative one**: the same
expression against the capability the surface _does_ hold must compile. A
mistyped member, a renamed export or a broken import takes the positive control
down with it, and `pnpm typecheck` goes red rather than quietly green. Both
halves live in one file, `packages/core/src/capability-boundaries.test.ts`, whose
`describe` block also asserts the runtime facts a type cannot state — so the file
is executed by `pnpm test`, by `pnpm test:tap`, and by `pnpm typecheck`, for three
different reasons.

**The no-cast clause.** A type-level boundary is defeated by
`ports as unknown as ApplicationPorts`, and no type can forbid that. It is
therefore held lexically, by the two guards this session was going to remove —
which is D-H.

## D-H. What the type checker cannot hold, and why guards stay nineteen

This is the finding, and it is the reason item 7's ratchet is written the way it
is.

**A narrowed type keeps a command out of a surface exactly when the command
needs a port the surface does not hold.** Measured against the map in D-C:

**A third answer appeared once it was measured**, and it is the one worth
having. A refusal can be _capability-shaped_ — the surface lacks a port the
command needs — or it can be an artefact of a **declaration that is wider than
its need**, which looks identical to the compiler and is not the same fact at
all. Each of guard 13's four strings, measured against the code rather than
against the map:

| Guard 13 forbids the poll | Refused by the compiler?        | Why                                                                                                                                                        |
| ------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `./runs.js`               | **yes, by capability**          | `startRunCommand` needs the aggregate, and a Run genuinely does                                                                                            |
| `./cases.js`              | **yes, by capability**          | opening needs `definitions`; accepting needs `publication.resolveTarget`                                                                                   |
| `./procedures.js`         | **yes, by capability**          | `acceptProjectProcedure` needs `definitions`                                                                                                               |
| `./onboarding.js`         | yes — **but not by capability** | `acceptProfileProposal` still _declares_ the aggregate; what it **uses** is `profiles`, `ids`, `digest` and one write session, and the poll holds all four |

The fourth row is the finding. The poll must read the accepted Profile, and it
must open a write session to record a Signal; a write session's prologue repairs
an interrupted Profile materialization (ADR-0042 D-C), so `profiles.write` is on
the poll's surface by construction. Accepting a Profile needs nothing else.
**Two commands that need the same capabilities are indistinguishable to a
structural type** — the only way to tell them apart is to brand the objects,
which D-B refused for the reason D-B gives — and the refusal that exists today
would evaporate the day somebody narrows `acceptProfileProposal` for tidiness.
**A boundary that survives only while a declaration stays too wide is not a
boundary.**

Guard 16 divides the same way and further in the guard's favour.
`startRunCommand`, `pollTracker`, `submitAgentAnswer` and both publication writes
are unreachable from `StudioSurfacePorts` **by capability**. `openCaseCommand`
and `submitSignal` are **reachable**: opening a Case needs a write session and
the Check definitions, and a page holds both because it names a Run's executors
from them. For those two the import allowlist is not defence in depth — it is the
only defence there is.

So:

- **guards stay nineteen, and no clause was struck for being redundant.** For
  the six clauses the compiler now holds by capability, a redundant refusal costs
  nothing and a struck one cannot come back; for the rest, striking would have
  removed the only defence.
- **each guard gains one clause** — **the module names no cast back to the
  aggregate port surface, and no suppression directive** — which is the escape
  hatch D-G names and no type can close. Both new clauses were verified to fire
  by injecting one violation each and observing the named failure.
- **guard 16's allowlist did lose two entries**, `UsageError` and
  `PersistenceError`: the served module imports neither, and an allowlist entry
  nothing uses permits a capability for no reason. That is the session's one real
  narrowing of a lexical guard, and it is a narrowing rather than a removal.
- each guard's comment now attributes its clauses, so a reader is never told a
  guard is doing work the compiler is doing — or the reverse.
- **guard 1 stays at zero exceptions.** Nothing here touches it.

**Every line of that attribution is checked rather than asserted.** Ten fixtures
in `capability-boundaries.test.ts` carry one claim per clause, and one of them —
`servedCouldOpenACase` — **compiles on purpose**: it is the statement that the
allowlist is load-bearing, and its comment is the instruction for the day it
stops compiling.

The risk row this session exists to satisfy — _"Type narrowing leads to
premature guard deletion"_ — is satisfied by deleting none.

**What the design checkpoint got wrong, said plainly.** It predicted this
division and predicted it one row too coarsely: it recorded that the compiler
_cannot_ hold `./onboarding.js`, when in fact the compiler refuses it today for a
reason that is not the boundary. The conclusion — the guard keeps the clause —
is unchanged; the reason is sharper, and it is the sharper reason that tells a
later session what to watch.

## D-I. What does not move

- **No contract version.** No schema, no envelope, no run-explanation version,
  no reason code, no event kind, no public noun. `pnpm contracts:check` is
  expected to report no move.
- **No behaviour.** Every change is a parameter type or a function boundary.
  The demo's 25 endings, the consumer ladder's 702 assertions and the runner
  arc's 7 branches are what say so; the demo is diffed against a normalized
  baseline capture, and a pure narrowing must move **no** passage.
- **No composition.** `compose()` builds the same one object; every call site
  passes the same value it passes today.
- **No new port, no new port method, no widened port.** Provider reads stay
  five, provider writes stay two, `FORBIDDEN_EFFECTS` stays at ten needles.
- **Nothing from the deferral ledger.** No container, no plugin bus, no
  registry, no sandbox claim, no second Studio act, no new client, no new
  adapter family.
- **Invariant 7 is untouched and still never demonstrated.** This session
  exercises no invariant: it changes no behaviour, so it demonstrates none.
  Saying so is the honest report.

## D-J. The complexity delta, measured against the baseline inventory's §4

| Metric                                                      | Baseline `5920a27` | At `C10`'s head | Note                                                                      |
| ----------------------------------------------------------- | ------------------ | --------------- | ------------------------------------------------------------------------- |
| `ApplicationPorts` members                                  | 23                 | **23**          | none added, none removed                                                  |
| Application entry points receiving `ApplicationPorts` whole | 31                 | **9**           | measured the inventory's way; the nine are named below                    |
| `Pick`/`Omit` narrowing of those ports                      | 0                  | **17**          | fourteen entry points, `ReadSession.ports`, and two per-method narrowings |
| Boundary guards                                             | 18 → 19 (`C01`)    | **19**          | none removed; two clauses added, two allowlist entries struck             |
| Consumer-ladder assertions                                  | 683                | **702**         | unchanged by this session — no assertion added, none deleted              |
| Scenario-ladder lines                                       | 12,365             | **11,963**      | unchanged by this session                                                 |
| Demo endings                                                | 25                 | **25**          | narration byte-identical after normalization                              |
| ADRs                                                        | 38                 | **49**          | this one                                                                  |

**The nine that keep the aggregate, and why each is honest.** `startRunCommand`
and `resolveRunPlan` are a Run's own composition points and a Run genuinely needs
nearly everything. `proposeProfile`, `previewProfile` and `acceptProfileProposal`
are onboarding; `acceptProjectBrief`, `acceptProjectProcedure` and
`resolveProcedureChecks` are artifact acceptance; `submitAgentAnswer` is the
submission surface. Those seven are CLI-only commands with no second surface to
keep them from, so narrowing them would buy a shorter type and no boundary —
**except** for `acceptProfileProposal`, where the width is now load-bearing by
accident and D-H says so.

## Consequences

**What becomes true.** Fourteen application entry points and one session object
declare the capabilities they use, and the capabilities they must not use are
absent from their types rather than absent from their imports. A poll that tries
to accept a Case, a Studio that tries to publish, and a non-publication executor
that asks for a provider credential each fail `pnpm typecheck`, and each failure
is proven by a fixture that fails in both directions.

**What stays false.** Two of guard 13's four clauses and half of guard 16's
allowlist are still held by nothing but a string comparison, and D-H says which
and why. `LedgerPort.append` is still reachable from a read session's type.
`R6` stays half-answered until `C11`; `V1` is still only started, with 41 bespoke
drivers left; `P1`–`P3` stay proposed until `C14`.

**This session authorizes no provider write of any kind**, and performed none.
