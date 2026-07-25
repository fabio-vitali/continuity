# ADR-0015: The First Real-World Consumer Declaration — Onboarding Nestfolio's Shape, Hermetically

- Status: **Accepted** (2026-07-25, Fabio approved the increment-7 completion report by opening the increment-8 design session)
- Date: 2026-07-25
- Scope: increment 7 — Continuity meets a real-world project declaration for the
  first time. The discover → propose → human-accepts → first rung-1 Case path is
  proven against Nestfolio's real `package.json` (read-only evidence) and through
  the packed binary against a hermetic consumer that mirrors Nestfolio's
  multi-script shape; the honest limit that onboarding a _declaration_ is not
  running a _suite_ is stated on every surface; rung 2 is cut and the command
  widening is deferred, both with their entry conditions; and this repository
  opens, accepts, runs, and commits its own increment-7 Case.
- Supersedes nothing. Extends ADR-0006 (the validation ladder), ADR-0013
  (project-provenance Procedures), and ADR-0014 (the increment's own definition
  of done — D8/D9/D12 in particular).

## Context

ADR-0014 made an increment's definition of done a committed, reviewable **Case**
and gave this repository a rung it stands on: the product decides eight named
facts about an increment and blocks by name when one is false. It also left two
questions open for this increment's design session — whether "checkpoint N is
done" is decidable by anything better than a commit subject (D12), and whether a
real consumer forces the `commands`/`command_ref` widening earlier than assumed
(D8/D9).

Increment 7 takes the first honest step toward the **named next consumer,
Nestfolio**: Continuity meets a real-world project declaration for the first
time. The truthful form of the endgame, unchanged and used by every document this
increment writes:

> **Continuity becomes the authority on what must be true and whether it is
> true. The coding agent remains the thing that makes it true.**

## Decision

### D1. The scanner meets Nestfolio's real declaration, and it is coherent

`continuity init`, in its non-writing form, was run against a throwaway copy of
Nestfolio's real declaration files — `package.json`, `pnpm-lock.yaml`,
`.node-version`, plus `git init` — never against `~/WebstormProjects/nestfolio`
in place, and never running its tests. The recorded outcome is at
[`docs/evidence/increment-7-nestfolio-fact-check.md`](../evidence/increment-7-nestfolio-fact-check.md).

The scanner proposed **exactly one bound test command**,
`pnpm run --silent test` (from `scripts.test` = `nx run-many -t test`), and wrote
nothing. Every non-test script Nestfolio declares — `build`, `lint`, `deploy`,
`cf-smoke`, `check:typed-fixtures`, and its home-grown `continuity:*` family — was
ignored. Selecting the second `test`-prefixed candidate with
`--test-script test:continuity-level1` added it as a second true `test-command`
fact (the declared `scripts.test` fact stays) and moved the single binding to it;
selecting an undeclared script was refused with a non-zero exit. **No stop-and-ask
condition was triggered:** the scanner discovered and proposed what the
declaration says, never invented, and needed no second bound command to be
coherent. This is the evidence D4 rests on.

### D2. A hermetic consumer carries Nestfolio's shape, and the whole rung is proven through the packed binary

`examples/nestfolio-shaped-consumer` is a committed fixture whose `package.json`
mirrors Nestfolio's multi-script shape — many non-test scripts the scanner
ignores, an Nx-based `test`, and several `test`-prefixed scripts — with a bound
test that is a **deterministic hermetic stub** over a tiny portfolio domain.
Nestfolio's real `nx run-many -t test` fan-out and its AWS/Angular suite are never
installed or run.

Consumer scenario `g` and demo scenario `H` drive the whole rung through the
packed binary: `init` proposes and writes nothing; a human selects the hermetic
stub with `--test-script`; `init --accept --reason <code>` writes the profile and
records the Decision; a first rung-1 Case is opened `--from` a reviewed proposal
with three completion conditions; and a Run on the shipped
`official.verify-declared-test@1.0.0` verifies it green, each condition evaluated
once on its own parameters (the ADR-0014 D2 fix, now shown on a fresh consumer).
The Run executes the selected hermetic stub, never the declared `nx run-many -t
test` — the honest ceiling, asserted rather than asserted-about.

**Onboarding a project's declaration is not running its suite.** This is stated
on the README, in the scenario H narration, and in the fixture's own README.

### D3. Rung 2 (the checkpoint list becomes the Case) is CUT — extending ADR-0014 D12

ADR-0014 D12's question for this increment was: _is "checkpoint N is done"
decidable by anything better than a commit subject?_ It is not.

Every checkpoint in this repository's history is a commit whose subject is
`Checkpoint N: …`. "Checkpoint N is done" means its work is committed **and** the
verification chain is green at that commit. "Green" is the chain, which ADR-0014
D1 ruled **undecidable inside a Run** — the chain contains the Run's own declared
command, so running it inside itself is infinite regress. Strip the undecidable
half away and the only fact a Check could read is "a commit with subject
`Checkpoint N: …` exists" — a commit subject wearing a Check. By D1's criterion
and D12's own words, that is ceremony and is cut.

The one sharper alternative — a committed per-checkpoint **artifact manifest** the
guards check (checkpoint 4 ⇒ the increment ADR is published; checkpoint 5 ⇒ the
project Procedure is accepted; …) — was considered and rejected: it still cannot
decide "green", so labelling its result "checkpoint done" would be exactly the
over-claim the ladder exists to avoid; it is a body of new committed configuration
whose only consumer answers "which checkpoint am I on", which `git log --oneline`
already answers honestly; and it merely re-evaluates a moving subset of the final
Case's eight facts at intermediate commits. **Entry condition to revisit:** a
per-checkpoint decidable fact that is stronger than a commit subject **and** is
not simply a subset of the increment's final Case — not expected to arise.

### D4. The command widening and the exit-code Check are DEFERRED — extending ADR-0014 D8/D9

The decisive test D8/D9 named was run against the real Nestfolio (D1): _does
Nestfolio need a second bound command at onboarding, decided from what its
`package.json` declares?_ The answer is **no**.

- The deterministic scanner proposes exactly one bound command whatever a project
  declares. Nestfolio's `lint` / `build` are facts, not commands (ADR-0014 D9),
  and already have the D5 fact channel.
- An exit-code Check (`official.declared-command-succeeds`) with only one bound
  command is strictly weaker than the shipped `official.declared-test-passes`
  (ADR-0014 D8): a command whose every test is skipped still exits zero.

So the widening (`commands` / `command_ref` from the single `test` binding to a
name-patterned set) and the exit-code Check **wait**. Both pieces remain
pre-verified as additive (ADR-0014 D9: both schema widenings leave every committed
instance byte-identical and at the same digest). **Entry condition, restated:**
they land when a consumer Case genuinely names a second bound command, or when
Project Profile rescan and diff exists — whichever comes first. The principle that
does not move: **Continuity discovers and proposes what a project declares; it
never invents; a human accepts.**

### D5. This repository's own increment-7 Case reuses the same eight facts, unchanged

The increment-7 Case is opened from a Signal using the **same eight facts**
increment 6 published — they read the ADR at `increment + 8` (= ADR-0015), the
phase heading, the guards, the committed records, the uncommitted-outside-
`.continuity` fact, and the not-published fact — so they carry to increment 7 with
**no new assertion**. It is accepted, run on the already-accepted
`project.increment-is-complete@1.0.0`, and its `.continuity/` records are
committed. The correspondence table below is therefore carried forward from
ADR-0014 D5 unchanged; the review aid it provides (completeness and non-vacuity)
holds identically.

**The correspondence table (carried forward).** The eight facts Continuity
decides about the increment, each next to the assertion that publishes it and the
proof that the assertion fails when the fact is false.

| Fact about the increment                                 | Published assertion (`test:tap` description)                                                 | Fails when false, proven by                                                                                    |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| the committed records validate                           | `the committed self-hosting records validate against the published schemas`                  | `validateRecord` rejecting an invalid record — the contracts package's canonical-schema tests (increment 2)    |
| every committed project Procedure matches its acceptance | `every committed project Procedure is valid, non-mutating, and still matches its acceptance` | the drift refusal — the consumer test "an accepted definition that was edited stops loading" (ADR-0013 dev. 7) |
| every committed Case file matches the ledger             | `every committed Case proposal matches the Case the ledger opened from it`                   | `the Case-matches-ledger decision fails on a committed Case the ledger never opened`                           |
| the increment's ADR exists with the expected status      | `the increment ADR is present and at the status this increment expects`                      | `the ADR-status decision fails on a missing ADR and on the wrong status`                                       |
| the contract's phase section names the increment         | `the operating contract phase and the increment ADR name the same increment`                 | `the ADR-agreement decision fails when the ADR names a different increment`                                    |
| the boundary guards pass                                 | `the boundary guards pass over the committed repository`                                     | `the guard decision fails on a non-zero guard exit`, plus the guards' own deliberate-violation proofs          |
| nothing outside `.continuity/` is uncommitted            | `nothing outside .continuity is uncommitted in the working tree`                             | `the uncommitted decision fails outside .continuity and ignores changes within it`                             |
| nothing was pushed or tagged                             | `the increment branch has no upstream and no tag at its head`                                | `the not-published decision fails on an upstream and on a tag at head`                                         |

### D6. This increment invokes no model and spends nothing

The onboarding rung uses the command-and-check Procedure with no agent step. No
model is invoked on any path. `pnpm test:live` is **not run**: this increment
touches neither the adapter nor the live path, and re-running it would spend
Fabio's money to prove something already proved (ADR-0014 D13). The account holds
Fabio's $5 minus roughly $0.0016 spent across increments 4 and 5.

The tripwires that outlive the increment are unchanged and binding: **no
unattended entry point** before the ADR-0014 D10 list exists; **MCP** deferred
until rungs 1 and 2 have both landed and a second increment has run through them
unchanged (ADR-0014 D11); and **no agent-step output crossing out of the Run
record** before a trust upgrade beyond quotation exists (ADR-0013 D7.1) — which is
why **rung 3** (`agent brief` / `agent submit` briefing the work) is not attempted
here.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was the
implementation session's. These are the deviations worth recording.

1. **The fact-check copied Nestfolio's declaration files, not its whole tree.**
   The scanner reads only a project's declaration (`package.json`, a lockfile,
   `.node-version`, `tsconfig.json`, `.git`), so the throwaway copy holds exactly
   those, plus `git init`. This is a faithful read of the real declaration and
   leaves `~/WebstormProjects/nestfolio` untouched, which `git status` on the real
   directory confirmed.
2. **The hermetic consumer is a committed fixture, not a temp-dir-assembled one.**
   `examples/nestfolio-shaped-consumer` mirrors the existing `examples/tiny-orders`
   pattern, `prepareConsumer` gained an optional fixture-root parameter, and the
   onboarding constants live in the shared harness so the consumer test and the
   demo tell one story. It is consumer scenario `g` and demo scenario `H`.
3. **The onboarding Case is opened `--from` a reviewed proposal with three
   completion conditions,** run on the shipped `official.verify-declared-test`,
   which proves the per-condition evaluation (ADR-0014 D2) on a fresh consumer
   rather than only on this repository.
4. **The bound test is selected with `--test-script test:continuity-level1`,**
   echoing Nestfolio's own continuity-level test script name, and the scanner
   detects npm (what the harness installs with) rather than the fixture declaring
   pnpm — the package manager is not the shape under test, and npm keeps the
   hermetic install and run reliable.
5. **ADR-0015 was created as a Proposed stub at checkpoint 0 and filled in here at
   checkpoint 5,** the same pattern ADR-0014 used (its deviation 1), so the
   increment-7 Case's ADR assertions had something true to read three checkpoints
   before the full decision was written.
6. **The "Continuity watching Continuity" self-hosting count in the README is
   brought current when the increment-7 Case is committed** (checkpoint 6), so the
   narrative matches the ledger.

## Consequences

### Positive

- The onboarding path is proven against a real-world declaration for the first
  time, and the honest ceiling — declaration, not suite — is stated wherever the
  onboarding appears.
- The two ADR-0014 questions are closed with reasons rather than deferred
  silently: rung 2 is cut by D1's criterion, and the widening waits on a genuine
  second-command need that Nestfolio's real declaration does not create.
- The per-condition evaluation is now shown on a fresh consumer, not only on this
  repository, so a new project's first definition of done behaves as the rung
  claims.

### Costs and risks

- The coding agent still writes the assertions that judge it (ADR-0014 D7.2),
  unchanged. The hermetic stub is fixture behaviour written by this session; it is
  honest about what it proves — the onboarding path and the rung — not the design
  outcomes, the chain, or the summary.
- The fixture mirrors Nestfolio's shape but is not Nestfolio; the true test of the
  real suite is a later increment's concern and is named as out of scope
  everywhere.

## Review prompts

- Is a committed fixture the right vehicle for the Nestfolio-shape onboarding, or
  should it be assembled in a temp dir so nothing shaped like a real consumer is
  tracked?
- Rung 2 is cut. Is the entry condition (a per-checkpoint decidable fact stronger
  than a commit subject and not a subset of the final Case) the right gate, or
  should the door be closed entirely?
- The widening waits on Nestfolio naming a second bound command in a later
  increment. Is that still the right trigger, or should Project Profile rescan and
  diff come first regardless?

## What this increment does not demonstrate

Increment 7 invokes no model on any path and spends nothing. It does not
demonstrate the mutation-approval gate, the feedback loop and its guards
(invariant 7), Run resume, **Project Profile rescan and diffs** (a fresh consumer
accepts once; this repository's profile is not re-accepted), semantic scan
suggestions, Context Packs or Areas, escalation or retry, promotion or learning
(ADR-0008), HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation only.

**No unattended consumer exists.** Every Signal and every Run in every ledger was
started by a human at a keyboard. And the honest ceiling of this increment
specifically: **it onboards Nestfolio's declaration, not Nestfolio** — its real
suite is never installed or run.
