# Continuity — the implemented architecture

> **Status: accepted description of what exists.** Written by consolidation
> session `C00` (2026-07-30) at commit `5920a27`, after runtime increment 30.
>
> **What this document is for.** Before it existed, reconstructing what
> Continuity actually is required reading thirty-eight ADRs, two overlapping
> Review Drafts, and a phase section. This is the answer to "what is built?" —
> nothing more. It is not a proposal and not a plan.
>
> **How it relates to the other two architecture documents.**
> [`target-architecture.md`](target-architecture.md) owns the **structural read
> of the target** (runtime topology, application boundary, source organization,
> telemetry conventions, consumer and safety boundaries);
> [`../product/continuity-core-spec.md`](../product/continuity-core-spec.md)
> owns **product direction**, the deferral ledger, and the destination. Both are
> Review Drafts about where the product is **going**. This document says where it
> **is**, and it neither rewrites nor supersedes them. Where this document and
> either of them disagree about what exists today, **this one governs and the
> disagreement is a defect in the other** — record it in
> [`../engineering/doc-currency-inventory.md`](../engineering/doc-currency-inventory.md).
>
> **Maintenance.** An increment that changes any structure named here updates it
> in the increment's own commit. This document is wired to that obligation, which
> is what the untriggered documents lacked, and it was last audited statement by
> statement against the code on 2026-07-31 (ADR-0053).

## 1. Shape

One local modular product: a pnpm workspace, Node 24, strict TypeScript, ESM,
orchestrated by Nx for development only — a consumer never needs Nx.

| Package              | What it owns                                                                                                                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/contracts` | JSON Schema Draft 2020-12 as the source of truth (48 schemas, 23 of them event payloads), generated types, Ajv validators, the `snake_case`↔camelCase conversion boundary, the semantic convention, the Studio snapshot type, and the wording rules.          |
| `packages/core`      | The Case Engine (pure transitions), the projection/replay reducer, the application commands and queries, the ports every adapter implements, the publication grant derivation, and the typed error/exit vocabulary.                                           |
| `packages/storage`   | The JSONL ledger (append, fail-closed replay, torn-tail recovery), the profile store, evidence and diagnostics stores, and the lock.                                                                                                                          |
| `packages/runtime`   | The typed executors and their adapters: command runner, inference answer sources, Check evaluators, delegated workspace, git, the GitHub issues source and the GitHub publication port, source revision, TAP parsing, product- and project-owned definitions. |
| `packages/project`   | The deterministic project scanner and the Profile proposal/diff.                                                                                                                                                                                              |
| `apps/continuity`    | The CLI composition root.                                                                                                                                                                                                                                     |
| `apps/studio`        | The browser bundle: a page over the snapshot type, with no domain logic and no client.                                                                                                                                                                        |

Dependencies point inward toward contracts and domain ports. Apps are the only
composition roots; packages never import apps.

### 1.1 The six conceptual components, mapped

[`vision.md`](../product/vision.md) and [`target-architecture.md`](target-architecture.md)
name **six conceptual components**; [`../product/continuity-core-spec.md`](../product/continuity-core-spec.md)
§3 names **eight nouns**; the layout above is **seven** packages and apps. Three
lists, three different kinds of statement, and none supersedes another (ADR-0041
D-C): the nouns are the public vocabulary and the only product contract of the
three, the components are logical responsibilities, and the packages are where
the code lives. This table is the missing third statement — how the second
becomes the first.

| Conceptual component            | Implemented by                                                                                                          |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Project Mapper and Setup Wizard | `packages/project` (the deterministic scanner and the Profile proposal), `packages/core` (the diff and the acceptance)  |
| Signal Gateway and Inbox        | `packages/core` (`application/signals.ts`, `application/tracker.ts`), `packages/runtime` (the GitHub issues source)     |
| Case Engine                     | `packages/core` (`engine.ts`, `projection.ts`, `application/`)                                                          |
| Procedure and Check Runtime     | `packages/runtime` (the five typed executors and their adapters), `packages/core` (Run orchestration and Check pinning) |
| Local API, CLI, and Studio UI   | `apps/continuity` (the CLI and the served surface), `apps/studio` (the browser bundle)                                  |
| State and evidence              | `packages/storage` (the ledger, the profile store, evidence, diagnostics, the lock)                                     |

**No local HTTP/OpenAPI surface and no MCP surface exist**; the fifth row is a
CLI, a written page, and a loopback server with nine exact routes. **No SQLite
projection exists**; the sixth row's read model is replay. When the package
layout changes, a row here changes with it — that is this document's standing
maintenance obligation, so the mapping costs no new rule.

## 2. State

`.continuity/` in the consumer's own repository is the whole of Continuity's
state. Nothing is written anywhere else.

| Path                                | Kind                                                                                    | Committed?                        |
| ----------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------- |
| `.continuity/ledger/events.jsonl`   | The accepted-event ledger — **authoritative portable truth**                            | yes                               |
| `.continuity/profile.json`          | The reviewed Project Profile, a materialization of an acceptance recorded in the ledger | yes                               |
| `.continuity/cases/*.case.json`     | Case proposals a human authored                                                         | yes                               |
| `.continuity/procedures/`           | Project-owned Procedure definitions                                                     | yes                               |
| `.continuity/recorded-answers.json` | Recorded inference answers and agent submissions                                        | yes                               |
| `.continuity/evidence/`             | Optional evidence payloads (`evidence-reference`) — local, disposable telemetry         | **no** (`.continuity/.gitignore`) |
| `.continuity/diagnostics/`          | Diagnostic capture                                                                      | **no**                            |
| `.continuity/lock`                  | The writer lock and the run lock, as PID files                                          | **no**                            |

**Ledger format 2**: one line per **transition**, each line a JSON array of the
events that transition appended, behind a header line that carries the digest of
the format-1 file it was converted from. The reader schema-validates before
writing, enforces `seq` contiguity, truncates only a torn tail, and refuses
interior corruption. On this repository: 1007 transition lines, 1477 events,
contiguous `seq` from 1, one digest-linked conversion seam — **a pair that is
checked, not stated**: `tools/self-host/doc-claims.test.ts` replays the ledger
and compares it against this sentence. (Until increment 43 this sentence also
wrote out the `seq` range's upper bound, which restates the event count two
words earlier, and it had gone stale unread — the exact class ADR-0066 removes,
found in the increment's own pre-flight. The bound left rather than being
corrected; the checked pair states everything the range did.)

**The read model is replay.** There is no second store and no cache. The
projection upcasts historical event vocabulary in one place, and the current
writable vocabulary excludes the historical names at compile time.

**One command, one replay.** A read-only command opens a short-lived
`ReadSession` at its own boundary — one projection, one resolved Project
Profile, the accepted-event and accepted-transition counts — and every query it
asks answers from that. The session is constructed per command, is never
retained across one, and throws if it is (ADR-0042). A **write** command still
replays inside its own writer session, and the reads a write command takes at
the moment of acting are deliberately fresh.

**Append-only across history** is proven by repository tooling, not by the
shipped package: a git revision walk in `tools/self-host/records.test.ts` and the
harness's byte-prefix continuation proof. The ledger carries no per-event hash
chain, and says so.

## 3. Process model

Short-lived foreground commands, and two foreground residents a person watches
and stops: `continuity studio --serve`, and `continuity poll --every` — the
same poll fired once per interval, each firing its own outcome under the same
exit codes (ADR-0057 D-A). A Run started from the served page proceeds in the
serving process — the first work that outlives the request that started it.
No detached execution, no queue, no chooser, no unattended schedule of the
product's own: scheduling `run start` stays the operator's crontab, and the
human names the Case and the Procedure.

**Two locks, the same mechanism in two instances.**

- The **writer lock** is held for **one transition at a time** and never across a
  step: no child process, no network request, and no model call happens while it
  is held (course correction C3, ADR-0030).
- The **run lock** carries a Run's liveness for the Run's whole duration and
  keeps one Run at a time. A second `run start` while a Run is live is refused at
  **exit 3**.

`withWriteSession` sweeps abandoned Runs — marking them `interrupted` — **before**
the session body runs. Any statement of the form "the refusal appended nothing"
is therefore false as usually stated: the honest form is "nothing beyond the
sweep it was owed".

**Exit codes**, and nothing else is emitted: `0` success; `1` a typed domain
outcome that is not success (failed Check, blocked Case, a Procedure the reviewed
mode forbids); `2` the command could not be carried out — usage, validation, or
fail-closed persistence, and in every `2` case no state changed; `3` the
single-writer lock is held by a live writer.

### 3.1 Refusal precedence

Refusals are ordered by **layer**, and the order is a consequence of lock
topology rather than a list anybody maintains. See
[`invariant-matrix.md` §3](invariant-matrix.md#3-refusal-precedence) for the
authoritative statement; in short, everything judgeable without a lock is judged
before the lock is taken, so a lockless refusal always precedes a locked one.

## 4. Authority

**Three approvals**, and what binds them:

1. the **Project Profile** — a reviewed scan result, accepted by a recorded
   Decision, materialized to `profile.json`, and re-verified by digest;
2. **reviewed artifacts** — Procedure, Brief, and Check definitions, accepted by
   Decision and pinned by digest, re-hashed on every load, refusing by name on
   drift. Since 2026-07-31 a Procedure and a Brief share the **mechanics** of
   that sentence rather than implementing it twice — the `id@version` identity,
   the reserved `project.` namespace, the acceptance rule ("a changed artifact
   is a new version, never a rewrite"), the command's idempotence, and the
   loader's two refusals — while keeping their own schemas, validators, digest
   bases, events, Decision kinds and refusal prose. A Procedure's digest is over
   a canonical JSON serialization; a Brief's is over the file's own bytes,
   because there is no formatting-insensitive reading of prose (ADR-0051);
3. the **per-run Decision** on the Case, which is invariant 4's human floor and
   which carries any publication grant in words before the Run.

Only the Case Engine accepts transitions; it is a pure function applied inside a
short write session. Signals may be captured, validated, deduplicated,
correlated and proposed automatically, and they never gain mutation authority.

**The publication grant** is a second entry in the Decision's `scope`. It is
**derived from the ledger and stored nowhere**, it is spent by the first
candidate the provider confirms, and the gate re-derives it fresh at the moment
of acting.

**A Run starts from one resolved plan** (ADR-0044). Everything a start depends on
is resolved before any lock is taken, from **one** reading of the record, and
every input is classified once: **immutable**, **digest-pinned**, **revalidated
under the writer session**, or **deliberately observational**. The two an
ordinary command can move — which accepted Profile governs, and which Decision is
the Case's latest — are re-derived from the writer's own replay immediately
before `run.started`, and a plan that has gone stale refuses at exit 2 without
taking the run lock, invoking an executor, or appending anything beyond the sweep
the write session was owed. The engine carries the durable half: a Run cites its
Case's **latest** Decision, not merely a recorded one. The source revision is the
named exception — read once, outside the lock, and recorded exactly as read,
because reading it spawns a child process and no child process runs while the
writer lock is held.

## 5. Runs

A Run is one attempt bound to exact Procedure and policy versions, recorded at
`run.started` before anything executes.

**Five typed executors**, a closed set with no plugin bus:

| Executor                           | What it does                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `command`                          | Runs a bound project script through the reviewed command bounds.                                              |
| `inference` (frozen alias `agent`) | One bounded structured answer, routed on the catalog's declared `answered_via` — never on a model id.         |
| `check`                            | Evaluates a declared Check against declared evidence.                                                         |
| `delegation`                       | Runs the consumer's own declared coding agent in a standalone clone, then computes the workspace diff itself. |
| `publish`                          | Pushes the candidate branch and opens the pull request.                                                       |

**One compiler decides what a Procedure may be** (ADR-0045). `compileProcedure`
is pure — no ports, no I/O — and both `procedure accept` and `run start` call it,
each keeping its own authority checks. It resolves the reviewed command and
worker bindings, applies the publish step's three rules, and judges the whole
**dataflow**: every step declares what it reads, in the vocabulary the contracts
already carry (a Check's `evidence_source`, an inference step's `evidence_ref`),
and a step that reads a product no earlier step produces does not compile. So a
Procedure whose steps cannot execute is refused **before `run.started`**, whoever
owns it. The executor loop is driven from the compiled plan alone, through a
closed table of five arms whose last arm takes `never`: a sixth executor kind
fails to compile rather than being silently skipped. **A structural refusal
inside that loop fails the Run closed**, so a started Run always has a recorded
outcome and a `UsageError` escapes only before the Run record exists.

**Four product-owned Checks**: `official.declared-test-passes`,
`official.declared-command-succeeds`, `official.citations-are-grounded`,
`official.change-matches-declared-scope`. A Case may name only a Check this build
resolves. Since 2026-07-31 they live in **one registry**, `OFFICIAL_CHECKS`,
where each row carries the versioned definition **and** the evaluator that judges
it: a definition without its evaluator fails to compile, and the routing key is
the shipped document's own `check_id` rather than a constant beside it
(ADR-0051). It is a closed list in a release, not a plugin bus — nothing
registers at runtime and nothing is discovered from disk.

**Completion follows declared Checks and Proof, never command success.** One
`assessCompletion` is reused across engine, schemas, explanations, and Studio;
`case.completed` is reachable only through Check results.

**What a Check may read**: a command's stdout, an inference step's recorded
answer, or the runner's own observation of what a delegated worker changed. It
never reads the worker's account of its own work, and **no Check reads the
content of a change**.

**Resumption** covers the principal delegated-and-publishing flow (ADR-0048). A
continuation is a **new Run** naming the one it continues (`resumes_run_id`).
What each executor does is one total function over the executor set, so a sixth
kind fails to compile rather than being admitted by omission: `command` and
`check` are **redone**, `inference` is **replayed** from its recorded answer,
`delegation` is **restored** from the durable artifact its record names, and
`publish` is **reconciled** — re-entered under the origin Run's own identity,
which observes before it acts. Every command is re-run and every Check
re-evaluated; **no verification ever crosses**. A delegation step whose record
names no candidate still refuses by name, which is every Procedure that delegates
without publishing.

**The durable candidate** (ADR-0039 D-F, ADR-0046). Since 2026-07-31 a delegation
step that produces a candidate also writes it to
`.continuity/candidates/<sha256>.bundle` — a single-commit git bundle, mode
`0600`, git-ignored by a rule the directory carries itself, and named on the
delegation step by digest, size, commit, ref and origin Run. A fresh process
rebuilds the identical commit sha from it. **It grants nothing**: a missing,
altered or unusable artifact refuses by name and the delegated work is redone,
which is what happens today every time — so no Run outcome depends on its
presence. It is kept while the Case that owns its origin Run is open, and unlinked
once nothing needs it and it is older than a day, by a bounded collector that runs
after a write session releases its lock and never on a read path.

## 6. External effects

**Exactly two provider writes** exist in the product: create a candidate branch,
and open a pull request. Merging, closing, commenting, labelling and deleting are
not disabled — they are **absent**, and a boundary guard refuses one being
written in any tracked source.

**Four provider reads**, and they are these four: the tracker poll's bounded
issue page; `ls-remote` for the candidate ref; `ls-remote` for the base branch;
and one `GET` on the pull-request collection the single `POST` writes to, which
is how the publish arm observes what the provider already holds before it acts
(ADR-0047). `resolveTarget` and `baseBranchRelation` are **not** among them: both
run git in the operator's own repository — `config --get remote.origin.url`,
`symbolic-ref`, and one bounded ancestry question — and reach no provider at all.
The enumeration is spelled out so the next reader can check it rather than count
it. Since increment 36 the base-branch read is **asked at two moments** — once in
the preflight, before anything is spent, and once one line before the pull
request — which is one read asked twice rather than a fifth (ADR-0059 D-D).

Credentials are read at the moment of use from `~/.config/continuity/`
(`github-token` for reads, `github-publish-token` for writes) and never appear in
a ledger, a Profile, a log, a prompt, an agent's environment, or any tracked
file.

**Signals** arrive by manual submission or by `continuity poll`, which reads one
container by immutable node id, skips every entry carrying `pull_request`, and
correlates **propose-only**. A poll that finds nothing new is not a no-op: it
appends one `signal.deduplicated` event per already-known ask, per firing.

## 7. Surfaces

**The CLI** (`continuity`) is the complete surface: `init`, `signal submit`,
`poll`, `case open`, `case accept`, `procedure accept`, `brief accept`,
`inference brief`, `agent submit`, `run start`, `studio`, `list`, `inspect`,
`verify-history`, plus `help` and `version`.

`verify-history` is the newest and the smallest: it reads the committed
revisions of this project's own `.continuity/ledger/events.jsonl` from git and
judges them append-only — each a byte-prefix of the one committed after it,
within its format epoch, across at most one digest-linked seam. It writes
nothing, checks out nothing, and changes no record (ADR-0052 D-G).

**Studio** has two modes over the same application queries:

- **file mode** writes one self-contained page — read-only, no server;
- **served mode** (`--serve`) is a foreground loopback server on a random port
  with nine exact routes, a one-time in-memory bootstrap, a `HttpOnly;
SameSite=Strict` session, exact `Origin`/`Host` and `Sec-Fetch-Site` checks, a
  CSRF field, a per-endpoint field allowlist, a hash-based CSP, and no CORS
  header.

Both modes build the same document through one construction, `readStudioSnapshot`
— one reading of the record, from which every object and every counter in the
page derives (ADR-0043). Since 2026-07-31 it reads that record's **typed**
explanation rather than a JSON document it decoded again with defaulting
accessors: ninety-six such reads became field accesses, the publish step's facts
stopped being parsed back out of their own rendering, and whether a Run can be
continued is answered by `resume-plan.ts` — the module the _command_ refuses
from — so a printed line and a refusal cannot disagree (ADR-0050). The two
inspection documents the snapshot composes from are typed the same way:
`inspectSignal` and `inspectCase` return types generated from their own
canonical schemas — `signal-inspection`, born versioned at `0.1.0`, and
`case-inspection`, born there and now at `0.2.0` since a Case may name the
Procedure its first Run is meant to use — and the forty-four defaulting accessor
reads over those two documents are zero (ADR-0055 D-B). The snapshot also
derives **what the record proposes** from the project's own tree: a committed
Procedure or Brief the ledger has not accepted, a pending Profile proposal the
deterministic rescan derives, a committed Case proposal the ledger has not
opened, and a committed Signal envelope under `.continuity/signals/` whose
fingerprint the ledger has not captured, each carried whole so the target is on
the screen when the choice is made — and, since 2026-08-03, a Case's **intended
Procedure** carried whole for the same reason: its id, version, resolution,
acceptance, `mutating` and its own steps (ADR-0060 D-F).

**One fact in that document is not read from the record at all**, and since
2026-08-04 it is the only one (ADR-0062 D-5, D-6): whether a process held this
project's run lock at the moment the document was produced, with the holder's
pid, host, recorded operation and moment where the lock file named one. It is
**one** `inspect()` inside the one document build — no timer, no watcher, no
second reading — it carries its own `observed_at` rather than borrowing the
document's, and it is stated at **project** level and never attributed to a Run,
because a lock names a process and pairing the two would be inference. Three
states, because the port has three answers: nothing held it, a live holder held
it, or a lock file names a holder whose process is gone — which is what a
crashed Run leaves behind, and is the state the page reported as "active right
now" until this increment. The capability is the bound: `buildStudioSnapshot`
takes `runLock: Pick<LockPort, 'inspect'>`, so a document build can neither
acquire the lock nor reclaim a dead one, and the two act preflights take
`QueryPorts`, which carries no lock member at all. A read still appends nothing,
writes no file, sweeps nothing, and still succeeds while a Run executes.

Served Studio performs **seven acts** (ADR-0055 D-C, D-D; ADR-0056 D-B;
ADR-0057 D-C): the Decision that accepts a Case, a Procedure, a Brief, or a
Profile, the opening of a Case from a committed proposal, the recording of a
committed Signal envelope, and the start of a Run whose complete line the
record proposes and whose plan performs no provider write — each through the
same application command the CLI calls, each deliberately narrower. Since
2026-08-03 the Run a page may start includes a Case's **first** Run, when the
Case's own committed proposal named the Procedure in `intended_procedure`, that
Procedure resolves and is accepted here, and its plan performs no provider
write: the bound ADR-0057 D-C set is **satisfied rather than excepted** — the
choice was originated in a reviewed file rather than in the browser, and the
page still offers no choice at all (ADR-0060 D-A). No
endpoint has a parameter that could carry a publish grant, an actor, or
domain content; the artefact's bytes come from the project's own tree behind
ports, never from a request; the Profile is accepted **as proposed**, with
the CLI's selections staying terminal work; Case opening records **no
Decision**, because opening is authorship and the opened Case awaits its own
acceptance like every other; Signal recording records none either — capture
is not judgment, and the Signal enters validated, deduplicated, and with no
authority, through the same one ingress the CLI uses; and Run start records
none — starting a Run records `run.started`, which is work under a Decision
already recorded, its 303 lands when that event is durable, and the Run
proceeds in the serving process. The served run capability has **no
publication member**, and a plan that publishes is refused by name before
any lock, in core, with the sentence composed beside every other publish
sentence. Every act's authority is judged twice: locklessly before the
lock is taken, from a fresh derivation of what the record proposes, and again
**under the writer lock** from the writer's own replay — so an acceptance, an
opening or a recording that arrived in between is refused rather than
repeated or superseded, and a page a person is looking at is never authority.
**No Run has ever been started from a browser, and none can be.**

The browser bundle carries no byte of domain logic. `@continuity/contracts`
exports types only, which erase at compile time, and the bundle imports **one
value** from anywhere: the sentence stating what the served page may not do, at
its own dependency-free subpath `@continuity/contracts/studio-capability`
(ADR-0041 D-G). It is there because the CLI banner states the same sentence and
an app may not import an app; it pulls in nothing else, and in particular the
bundle still carries none of the wording rules — a page that shipped the
forbidden-claim vocabulary would match the assertion that looks for it.

## 8. What is stated and not built

Named here so that no reader has to infer it from silence.

| Claim                                                    | Reality                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Where it is tracked                                                                                                             |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Invariant 5: "one durable, **resumable** attempt"        | **True for the principal delegated-and-publishing flow since 2026-07-31.** A continuation restores the exact candidate from its durable artifact, re-runs every command, re-evaluates every Check, and reconciles the publication under the origin Run's own identity. What still refuses, by name and honestly: a delegation step whose record names no candidate — every Procedure that delegates without publishing, because no artifact is made for one.                                                                                                                     | Was review finding R3; closed by `C07` (ADR-0046) and `C09` (ADR-0048). `development-loop.md` build-order step 8 is **landed**. |
| Invariant 7: feedback Signals                            | **Never demonstrated.** There is no producer of feedback Signals at all; the poll skips pull requests by design.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Deferral entry 19, trigger unfired and not owner-fireable.                                                                      |
| Publication is recoverable                               | **True since 2026-07-31.** Every crash boundary has one durable local state and one deterministic recovery action; the arm observes before it acts and both provider writes are conditional; a publication that pushed and could not open its pull request **fails the Run closed** and its Case stays open until a continuation settles it.                                                                                                                                                                                                                                     | Was review finding R2; closed by `C08` (ADR-0047), whose half-failure note `C09` implemented (ADR-0048 D-F).                    |
| Run-start authority is revalidated under the lock        | **True since 2026-07-30.** One plan is resolved from one lockless reading, and the governing Profile's digest and the Case's latest Decision are re-derived from the writer's own replay before `run.started`; every other input is immutable, digest-pinned, re-judged by the engine, or deliberately observational.                                                                                                                                                                                                                                                            | Was review finding R1; closed by `C05` (ADR-0044).                                                                              |
| Read-only queries do not write                           | **True since 2026-07-30.** A read resolves the Profile purely and may observe that `profile.json` is behind the record; the completion happens in `withWriteSession`'s prologue, under the lock.                                                                                                                                                                                                                                                                                                                                                                                 | Was review finding R4's read half; closed by `C03` (ADR-0042).                                                                  |
| Capability boundaries are structural                     | **True since 2026-07-31, and the exceptions are named.** Fourteen entry points and the read session declare the capabilities they hold; a poll that accepts a Case, a Studio that publishes and a non-publication executor that asks for a provider credential each fail `pnpm typecheck`. What a structural type **cannot** hold is a command that needs only the ports the surface legitimately holds — accepting a Project Profile from the poll, opening a Case from the served surface — and guards 13 and 16 keep exactly those clauses, plus the cast no type can forbid. | Was review finding R5; closed by `C10` (ADR-0049), whose D-H names what stays lexical and why.                                  |
| Surfaces render from the same typed facts                | **True since 2026-07-31.** `explainRun` returns a type generated from its own schema, every step carries `details` discriminated on `kind`, and the CLI and Studio each render from those fields. **No surface parses product prose to recover a fact**: the publish step's three labelled lines and the one parser that read them back by prefix are both gone, and so are the two consumer-ladder assertions that read them by substring. A record written before the facts were typed is shown **whole**, and says which version wrote it.                                    | Was review finding R6's explanation half; closed by `C11` (ADR-0050). Its execution half was `C06` (ADR-0045).                  |
| A shipped Check is one a Run can evaluate                | **True since 2026-07-31.** One registry row carries a Check's definition and its evaluator, so a definition this build resolves is one some evaluator implements — previously two unrelated lists, where a definition without its evaluator started a Run and threw from the `check` arm afterwards, leaving no recorded outcome. The registry closes it structurally; `No evaluator implements …` stays as an honest arm and is **proven and unreached**.                                                                                                                       | Not a review finding; `C12` (ADR-0051 D-D). The defect class is ADR-0045 D-F's.                                                 |
| A Studio snapshot is one coherent read                   | **True since 2026-07-30.** One document, one reading, in both modes; the served act reads one Case rather than the whole record and re-derives it under the lock; `event_count` is the accepted-event count and every surface now says so.                                                                                                                                                                                                                                                                                                                                       | Was review finding R4's snapshot half; closed by `C04` (ADR-0043).                                                              |
| The ledger's integrity property travels with the product | **True since 2026-07-31.** `continuity verify-history` runs the append-only rule in any clone, over that project's own committed ledger revisions, and the packed-consumer ladder exercises it in one. The self-host lane keeps its **own** implementation of the same rule on purpose, so that a defect in the product cannot make this repository's judgment of itself agree with it.                                                                                                                                                                                          | Was review finding V4; closed by `C13` (ADR-0052 D-G).                                                                          |

## 9. Contract versions

Every one of these is what the product writes today. Historical versions all
still decode.

| Contract             | Version                    |
| -------------------- | -------------------------- |
| Event envelope       | 0.13.0                     |
| Run explanation      | 0.8.0                      |
| Signal inspection    | 0.1.0                      |
| Case inspection      | 0.2.0                      |
| Procedure definition | 0.4.0                      |
| Check definition     | 0.3.0                      |
| Project Profile      | 0.2.0                      |
| Profile proposal     | 0.2.0                      |
| Profile diff         | 0.2.0                      |
| Semantic convention  | `continuity.semconv/0.4.0` |

`pnpm contracts:check` refuses drift between the schemas and the generated,
inlined module.

## 10. Measured baseline

The numbers this program's complexity deltas are read against are in
[`../review/2026-07-30-consolidation-baseline-inventory.md` §4](../review/2026-07-30-consolidation-baseline-inventory.md).
They are not repeated here, so that there is one place to update them.

## 11. Where the rest of the record lives

| Question                                                                           | Document                                                                                                                                                                  |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which decisions are active, superseded, or partially implemented?                  | [`../decisions/README.md`](../decisions/README.md)                                                                                                                        |
| Which invariant is enforced where, and what happens at a crash or a lock boundary? | [`invariant-matrix.md`](invariant-matrix.md)                                                                                                                              |
| What is deferred, what fired, and what is queued?                                  | [`../engineering/deferral-and-build-order-status.md`](../engineering/deferral-and-build-order-status.md)                                                                  |
| Which documents make claims that must be kept true?                                | [`../engineering/doc-currency-inventory.md`](../engineering/doc-currency-inventory.md)                                                                                    |
| What is the current work, and what comes next?                                     | [`../engineering/consolidation-program.md`](../engineering/consolidation-program.md)                                                                                      |
| Which proof runs where, and what does a failure in it mean?                        | [`../../tools/lanes/lanes.mjs`](../../tools/lanes/lanes.mjs) — the eight lanes, one owner sentence and one file roster each (ADR-0052)                                    |
| How is Continuity developed?                                                       | [`../engineering/development-loop.md`](../engineering/development-loop.md) and [`../engineering/agent-operating-contract.md`](../engineering/agent-operating-contract.md) |
