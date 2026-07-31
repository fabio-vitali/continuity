# ADR-0052: Every Proof Runs in One Lane, and the Lane Is Named

- Status: **Proposed** (2026-07-31, awaiting the C13 completion report)
- Date: 2026-07-31
- Scope: consolidation session `C13` — **verification is separated into the
  eight lanes of the program's §4.6, each with an owner and a command; every
  test file runs in exactly one of them; the property state machine is repaired
  to model the transition space the product writes today; every retained lexical
  guard gains a focused negative fixture; low-level package correctness stops
  borrowing this repository's own history; and the byte-prefix rule ships as a
  product command.** One CLI verb is added — `continuity verify-history`, which
  the program's work package authorizes by name and which is the whole of V4.
- **Answers V2** (test lanes overlap), **V3** (the property model no longer
  represents the transition space) and **V4** (the headline integrity property
  does not travel with the product). These are the three findings the whole
  program deferred to this session.
- Stands on **ADR-0040** (one scenario engine, guard 19's ratchet, and the
  behavioural-compatibility policy that replaced byte immobility — **no session
  in this program ports a scenario, and this one ports none**), **ADR-0041**
  (the checkable-claims guard, which is the shape the self-hosting-fact count
  finally takes), **ADR-0049** (the type-level fixture executed by
  `pnpm typecheck`, with its positive control) and **ADR-0051 D-A** (how a
  session measures duplication before designing against it). None is re-opened.
- **§6 of the consolidation program has no `C13` matrix.** Checked, not assumed:
  the matrices cover `C03`–`C09`, the sessions that touch a concurrency or a
  crash boundary. This session touches neither — but §6 is read anyway, because
  it is the inventory that decides which files fill lane 3.

## Context

The consolidated review's sentence for `C13` is "validation stays independent
and adversarial while duplicated execution and repository-history coupling are
reduced". Both halves matter and they pull against each other. The program's
own risk table says so in one line — **"Shared validation creates a common-mode
false pass: share observations and setup only; keep consumer, demo and property
verdicts independent"** — and the work package's explicit cuts repeat it: no
single shared oracle for tests and demos.

So this session is not a de-duplication exercise. Running one file twice is
waste; running two independent judgments through one implementation is a
defect. The first is removed here and the second is deliberately created in one
place and argued (D-G).

## D-A. What was reconstructed, and measured, before anything was designed

Against the code at this session's baseline (`88a525b`), by name and quotation,
never by line.

### 1. The execution duplication is real, and it is larger than the program says

The program's `C13` evidence sentence reads "the 29 `packages/**/*.test.ts`
files run twice per verify". **29 has moved to 44**; `C01` through `C12` added
proofs. The claim itself holds, and this is the measurement that stands:

| Population                               | Files  | Tests   |
| ---------------------------------------- | ------ | ------- |
| `packages/**/*.test.ts`                  | **44** | **681** |
| `tools/**/*.test.ts`                     | 9      | 86      |
| `apps/continuity/src/*.test.ts`          | 5      | 151     |
| `apps/studio/test-support/*.test.tsx`    | 1      | 43      |
| `apps/studio/e2e/*.spec.ts` (Playwright) | 2      | 10      |
| **distinct**                             | **61** | **971** |

`pnpm test` is `nx run-many -t test`, and each of the seven projects' `test`
targets is `vitest run <its own source root>` against the root
`vitest.config.ts` — so it executes 50 files and 875 tests. `pnpm test:tap` is
`vitest run --reporter=tap packages tools`, where `packages` and `tools` are
**positional path filters over the same root config**, so it executes 53 files
and 767 tests. `tools/` runs under tap only; `apps/` runs under nx only; the 44
files under `packages/` run under both, at the same config, in the same
environment.

**Per `pnpm verify`: 105 file executions and 1,652 test executions for 61 files
and 971 tests. 44 files and 681 tests — 41.9% and 41.2% — are the second copy.**
The two commands take 18.78 s and 12.32 s wall clock with the Nx cache skipped;
31.10 s together.

### 2. What a failure in each lane currently means

Nothing, lane-wise. There are six commands in `verify` that execute proofs
(`test`, `test:tap`, `test:e2e`, `test:consumer`, `test:runner-arc`, `guards`,
`demo`), and none of them corresponds to a §4.6 lane. `pnpm test` fails for a
crash-boundary defect, a Studio rendering defect, a schema-compatibility defect
and an ordinary domain defect alike. The two lanes the exit gate names
explicitly — **deterministic concurrency or crash behaviour** and
**Studio/browser behaviour** — have no command at all: `C04`, `C05`, `C08` and
`C09` filled them with new proofs, and every one of those proofs is spread
across `pnpm test` and `pnpm test:tap` with everything else.

### 3. The property model drives a ledger no version of the product could write

`packages/core/src/transitions.property.test.ts` builds its accepted events by
hand, in `drive`:

```ts
const accepted = produced.map((event, index) => ({
  ...event,
  schemaVersion: '0.1.0' as const,
  seq: state.events.length + index + 1,
  eventId: `evt-${…}`,
  at: CONTEXT.at,
}));
```

Four separable defects, each reproduced against the code rather than read off
the work package:

**(i) The canonical encoder is never called.** `encodeEvent` is where an
accepted event is validated — `event-codec.ts` says so in its own words,
"validation happens here rather than at the ledger so that an invalid event can
never reach a file" — and both real ledgers call it (`JsonlLedger.append`,
`InMemoryLedger.append`). The property driver calls neither. Nothing in the
property model has ever been schema-checked.

**(ii) The version it stamps is retired.** `CURRENT_EVENT_SCHEMA_VERSION` is
`0.11.0`. The driver writes `0.1.0`.

**(iii) The two together mean the model is a fabrication.** Driving the same
eleven attempts through `encodeEvent` at `0.1.0` **fails on the very first
event**: `profile.accepted` is rejected with `/schema_version must be equal to
one of the allowed values` and `/data must have required property 'decision'`,
because the envelope scopes each shape to the versions that wrote it and the
shape the engine emits today was not writable at `0.1.0`. Driving the same
attempts at `0.11.0` encodes and decodes **every one of them**. So the property
model's ledger is neither a current ledger nor a valid historical one. Its
Procedure fixture compounds it: `OFFICIAL_PROCEDURE` declares
`schemaVersion: '0.1.0'` where `procedure-definition.schema.json` is writable
at `0.4.0`, so `start-run` models a Procedure three versions behind. Genuine
historical-decoding coverage exists and is elsewhere — `canonical-schemas.test.ts`
and `run-explanation.test.ts` — which is exactly where it belongs, and which is
why the property model claiming a retired version buys nothing and costs the
current one.

**(iv) One identity is reused across the supersession scenario, so supersession
is unreachable.** `acceptProfile`'s first line is
`if (state.decisions.has(input.decision.decisionId)) return []`, and every
`accept-profile` attempt passes the same `DECISION`. A second attempt therefore
returns the empty list — the friendly no-op — and never reaches the
supersession rule below it, which requires an explicit `supersedesProfileId`
and refuses without one. `accept-case` reuses `CASE_DECISION` the same way.
Measured directly: with distinct identities a Case **is** re-accepted and a
second `case.accepted` appears; with the driver's own inputs it never can. The
file's assertion

```ts
expect(seen.filter((type) => type === 'profile.accepted').length).toBeLessThanOrEqual(1);
```

is therefore a property of the driver's input, not of the engine, and its
comment — "neither can be re-recorded under the same Decision id, which is what
the driver attempts" — describes the idempotence guard while the surrounding
prose claims it is "the idempotency guard being asserted rather than a ban on
superseding". The ban on superseding is exactly what it is, because the driver
cannot express a supersession at all.

### 4. What low-level package correctness borrows from this repository

Measured by removing `.continuity/` from the working tree and running all 44
package files: **5 assertions in 2 files fail; 676 of 681 pass.**

| File                                                    | Assertions | What it reads                                                            |
| ------------------------------------------------------- | ---------- | ------------------------------------------------------------------------ |
| `packages/contracts/src/runtime/studio-wording.test.ts` | 3          | `.continuity/cases/*.case.json` — this repository's own Case history     |
| `packages/runtime/src/project-definitions.test.ts`      | 2          | `.continuity/procedures/…` and a walk of the whole repository's own tree |

Both are true and worth asserting. Neither is a fact about a package: the first
pins that `FORBIDDEN_CLAIMS` is not a universal property, **against this
repository's recorded content**; the second pins that the frozen `agent` alias
is used by exactly one definition **in this repository**. They are self-host
record-integrity claims living in the package lane, which is the same defect
seen from the other side as item 6's "keep self-host record-integrity proof at
the boundary where it belongs".

No package test reads this repository's commit count. The one proof that walks
git history — `records.test.ts`'s ledger-revision fact, one `git show` per
committed revision — is already in the self-host lane.

### 5. The nineteen guards have nineteen positive runs and no negative fixture

`tools/guards/check-boundaries.mjs` is one top-level script: it computes
`workspaceRoot` from `import.meta.url`, reads the real tree, and calls a local
`guard(description, problems)` nineteen times. There is no way to ask a guard
what it would say about a tree that violates it, so **not one of the nineteen
has ever been shown to fail.** Guard 19 is the only one with a two-directional
check, and even that is over the real ladder files. Three guards already carry
a self-aware clause — "so this guard is guarding nothing" — for the case where
their subject file is missing, which is the closest the set gets to
falsifiability and is not it.

### 6. V4's headline property is real, is proven, and does not travel

The byte-prefix rule is `ledgerRevisionsGrowAppendOnly` in
`tools/self-host/records.test.ts`: given the ledger's committed revisions in
history order, each must be a byte-prefix of its successor within its format
epoch, with at most one digest-linked, value-preserving seam. It is pure, it has
five falsifiability proofs beside it, and it is **the eleventh self-hosting
fact**. It is also in `tools/`, which no consumer receives: a consumer clone
that commits `.continuity/ledger/events.jsonl` — which is the whole point of
"portable accepted truth" — has no way to ask whether its own history was
rewritten. That is V4 exactly: the product's headline integrity claim is
checkable only inside the repository that makes it.

### 7. What "eleven self-hosting facts" names, and what checks it

The phase section's verification item 7 says `pnpm test:tap` — **eleven**
self-hosting facts, and several ADRs repeat it. Measured: the tap lane's
`tools/self-host/` files publish **19** assertions across four
non-falsifiability describe blocks (8 in `increment-facts.test.ts`, 4 in
`records.test.ts`, 6 in `doc-claims.test.ts`, 1 in `agent-records.test.ts`).
Eleven is not that number and never was: **eleven is the number of completion
conditions the latest committed increment Case declares**, and each condition
names, in its Check's `test_name` parameter, one assertion the reviewed TAP
slice must publish.

So the sentence is true under the reading nobody wrote down. One claim already
checks the number — `doc-claims.test.ts`'s "README states the number of facts
the self-hosted Case declares", comparing README's prose against
`.continuity/cases/increment-30.case.json`'s condition count. **Nothing checks
the operating contract's copy of the same number, and nothing checks that the
eleven named assertions are assertions the lane actually publishes.** That is
D1's own subject, one document short.

## D-B. The rule: one lane per file, and how the lane is chosen

Eight lanes, the program's §4.6 list unchanged, each with one owner sentence and
one command. **Every `*.test.ts`, `*.test.tsx` and `*.spec.ts` file in the
repository belongs to exactly one lane**, and a check fails when a file belongs
to two or to none.

The assignment rule, stated once so that no later session has to guess:

> **A file belongs to the lane whose named property its failure falsifies.**
> Where a file's subject spans surfaces, the lane follows the property, not the
> surface. Where a file is one of the program's own §6 fault matrices, lane 3
> takes it, whatever else it is about.

The lanes and their commands:

| #   | Lane                                               | Command                  | Files             |
| --- | -------------------------------------------------- | ------------------------ | ----------------- |
| 1   | product correctness                                | `pnpm lane:1-product`    | 27                |
| 2   | public contract compatibility, historical decoding | `pnpm lane:2-contracts`  | 9                 |
| 3   | deterministic concurrency or crash behaviour       | `pnpm lane:3-faults`     | 8                 |
| 4   | packed-consumer behaviour                          | `pnpm lane:4-consumer`   | 2 + 2 ladders     |
| 5   | Studio/browser behaviour                           | `pnpm lane:5-studio`     | 6                 |
| 6   | self-host record integrity                         | `pnpm lane:6-self-host`  | 4                 |
| 7   | process and branch compliance                      | `pnpm lane:7-compliance` | 7 + `pnpm guards` |
| 8   | demo narration                                     | `pnpm lane:8-demo`       | the demo          |

Lane 7 is the one whose §4.6 name needs a sentence, because "process and branch
compliance" reads narrower than what it holds. It owns **the proofs whose
subject is the shape of this repository's code and chain rather than the
product's observable behaviour**: the nineteen lexical guards and their new
negative fixtures, the type-level capability and explanation fixtures `C10` and
`C11` established, the credential-list relation, the opt-in runner's chain
fence, and the lane assignment itself. A failure there means a boundary moved,
never that a product behaviour changed.

## D-C. Lane 3's roster is the program's own §6, not this session's taste

The exit gate names concurrency/crash first, "because `C04`, `C05`, `C08` and
`C09` fill them with new proofs and they are the two most easily left out of a
gate written from memory". A lane whose membership is a later reader's judgment
would be left out again. So lane 3's membership is defined by the program:

> **Lane 3 holds exactly the files that carry a §6 deterministic fault or
> interleaving matrix**, one owner per matrix, and a check asserts that all
> seven matrices `C03`–`C09` have one.

| Matrix | File                                                                                                |
| ------ | --------------------------------------------------------------------------------------------------- |
| `C03`  | `packages/core/src/read-session.test.ts`                                                            |
| `C04`  | `packages/core/src/studio-snapshot.test.ts`                                                         |
| `C05`  | `packages/core/src/run-authority.test.ts`                                                           |
| `C06`  | `packages/core/src/procedure-compiler.test.ts`                                                      |
| `C07`  | `packages/core/src/candidate-carrier.test.ts` and `packages/runtime/src/candidate-artifact.test.ts` |
| `C08`  | `packages/core/src/publication-recovery.test.ts`                                                    |
| `C09`  | `packages/core/src/delegated-continuation.test.ts`                                                  |

`C04`'s matrix goes to lane 3 and not to lane 5 deliberately: what it injects is
an append at a barrier between two reads, and what it decides is whether one
document describes one moment. That is an interleaving property that happens to
be about Studio. `packages/core/src/studio.test.ts`, which is about what the
snapshot contains, is lane 5.

## D-D. The commands change, and that costs one recorded acceptance

The duplication cannot be removed without changing what `pnpm test` and
`pnpm test:tap` run, and **both bodies are recorded facts of this repository's
own accepted Project Profile**:

```
test-command = nx run-many -t test                       | package.json#scripts.test
test-command = vitest run --reporter=tap packages tools   | package.json#scripts.test:tap
```

The Profile has not been re-accepted since increment 2 (`c1a39a9`), and the
self-hosting fact "a fresh deterministic scan proposes no change to the accepted
Project Profile" is what has kept those two bodies byte-stable for thirty
increments. There is no arrangement in which the duplication goes and the facts
stay: any removal changes at least one of the two bodies. Contriving a change
that leaves the _bytes_ identical while changing what runs would keep the fact
green and make it false in substance, which is the failure mode this program's
`D1` exists to remove.

**So the Profile is re-accepted, once, as a rescan acceptance** — the product's
own designed path for exactly this, and the change half of invariant 8. It
supersedes by id, records a Decision, and rewrites nothing. It is the first time
this program appends to the committed ledger, and the closing report says so
under "authoritative state that moved".

The resulting shape:

```
verify   = format:check → lint → typecheck → build → test
test     = lane:1 → lane:2 → lane:3 → lane:4 → lane:5 → lane:6 → lane:7 → lane:8
test:tap = vitest run --reporter=tap --project self-host
```

`test:tap` keeps its name and becomes what every document already said it was:
the lane that publishes the self-hosting facts, and nothing else. It is still
the command this repository's Profile binds as `test`, and all eleven named
facts are published by files under `tools/self-host/`, so the self-hosted Case's
declared test is unchanged in what it decides.

Nx keeps build, lint, typecheck and the Studio e2e target and stops orchestrating
unit tests: the seven `test` targets and `nx.json`'s `test` default are removed.
The operating contract's "Nx is development/build orchestration only" is the
reason, and a lane is not a build.

The file partition is expressed as **vitest projects generated from one
manifest**, `tools/lanes/lanes.mjs`. The manifest is the single authority: the
root `vitest.config.ts` builds its projects from it, the lane scripts name the
projects, and the lane-assignment check reads it. A file is in a lane because
the manifest says so, not because a glob happened to catch it.

## D-E. The property repair, defect by defect

`transitions.property.test.ts` keeps its four properties and its shape. What
changes:

1. **The driver encodes through `encodeEvent` and reads back through
   `decodeEvent`**, at `CURRENT_EVENT_SCHEMA_VERSION`. An event the product's
   own codec would refuse fails the property rather than being projected.
2. **The Procedure fixture moves to the current writable version.** The model
   drives what the product writes.
3. **Historical decoding stays where it is proven** — lane 2 — and the property
   model stops claiming a version it does not exercise. This is stated as a
   decision rather than left as an omission: `C14` should read "the property
   model is current, and historical decoding is lane 2's", not "the property
   model dropped a version".
4. **Supersession gets distinct identities.** Two new attempts —
   `supersede-profile` and `re-accept-case` — carry their own profile id and
   their own Decision id, so the rescan-supersession rule and the Case
   re-acceptance rule become reachable. The `≤ 1` assertions are replaced by the
   properties they were standing in for: an acceptance under a Decision the
   ledger already holds appends nothing, and a supersession names the profile it
   supersedes or is refused.

## D-F. Every retained lexical guard gets a negative fixture

The program's risk table says "type narrowing leads to premature guard deletion:
keep lexical guards until a negative type-level proof covers the same property".
Nineteen are kept. A kept guard that has never failed is a guard nobody has
checked.

`check-boundaries.mjs` is restructured so that each guard is a value rather than
a statement: a list of `{ number, description, problems(world) }`, where `world`
is a small injectable object — the scanned files with their contents, the
committed records, the git answers, and the few manifests three guards read. The
script keeps its exact output and exit code; it builds the real world and prints
the same nineteen lines.

A new lane-7 fixture file then does for each guard what ADR-0049 does for a type:
a **positive control** (a clean synthetic world → that guard reports nothing) and
a **focused negative fixture** (one injected violation → that guard reports it,
named). Nineteen pairs. A guard with no fixture fails the check that counts them,
so the pairing cannot go stale by addition.

## D-G. `verify-history` is a product command, and the self-host lane keeps its own copy

`continuity verify-history` reads the git history of a project's committed
`.continuity/ledger/events.jsonl` and applies the byte-prefix rule to its
revisions, in whatever clone it is run in. It is the one CLI verb this session
adds, and the program authorizes exactly it. It is **not** a ledger hash chain:
that touches the envelope and stays its own recorded decision.

The pure rule lives in `packages/core` (no node builtin, per guard 4); reading
git history is a port implemented in `packages/runtime` over the existing
`runGit`; the CLI verb is a composition root away. The consumer ladder exercises
it in a packed consumer clone, which is what makes "runs in a consumer clone" an
observation rather than a claim.

**The self-host lane keeps its own implementation of the same rule, and this is
deliberate.** `records.test.ts` says in its own header that it parses the ledger
directly, "never through the runtime, so that a defect in the product's own
decoder cannot make this lane agree with it". Pointing the eleventh
self-hosting fact at the product's new command would replace an independent
judgment with a shared one, which is precisely the common-mode false pass the
program's risk table names. One rule, two implementations, one of them
adversarial: recorded here as a **retained duplication with a reason**, in the
form `C12` established.

## D-H. The eleven facts become a checked number

Two claims, both in the lane that owns document currency:

1. **Every maintained document that states how many facts the reviewed TAP slice
   publishes states the real number** — the latest committed increment Case's
   completion-condition count. README already carries this; the operating
   contract's verification item 7 now carries it too, through the same decision
   function, so the two cannot drift apart.
2. **Every `test_name` those conditions name is an assertion the self-host lane
   actually publishes.** Enumerated without running the lane, so the check is
   cheap and cannot recurse.

That is the "fix the check, not just the number" half of the observation `C04`
through `C12` each left standing.

## D-I. Explicit non-goals

No scenario is ported; guard 19's backlog stays at 41 and V1 stays **started**.
No proof is deleted for being slow. No snapshot is refreshed. No single oracle
serves tests and demos — D-G creates the opposite on purpose. No ledger hash
chain. No provider act of any kind. No contract version moves: a lane is not a
contract, and `verify-history` reads records it does not define.

## D-J. Measured outcome

_Filled at the closing checkpoint._
