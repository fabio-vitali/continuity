# ADR-0014: The Increment's Own Definition of Done — Continuity Holds What Must Be True

- Status: **Accepted** (2026-07-24, Fabio approved the increment-6 completion report)
- Date: 2026-07-24
- Scope: increment 6 — an increment's definition of done becomes a committed,
  reviewable Case; a completion condition is verified only by an evaluation that
  read its own parameters; the Case proposal contract and `case open --from`;
  `.continuity/cases/` under the guards; the increment's facts published as
  named assertions; the rung-1 project Procedure; and this repository's own
  increment-6 Case.
- Supersedes nothing. Extends ADR-0006 (the validation ladder), ADR-0007
  (per-step execution), ADR-0011 (the first agent step, D5/D6), ADR-0012 (the
  live path), and ADR-0013 (project-provenance Procedures).

## Context

ADR-0013 gave a consumer a Procedure of its own: a committed, reviewed,
digest-pinned definition it accepts through the CLI, on the authority of a
Decision a human records. This increment uses that rung on this repository. An
increment's **definition of done** stops being prose in a handoff file and
becomes a committed, reviewable **Case** with several completion conditions,
each naming the Check that decides it, verified by a Procedure this repository
publishes and accepts.

The truthful form of the endgame, which every document this increment writes
uses:

> **Continuity becomes the authority on what must be true and whether it is
> true. The coding agent remains the thing that makes it true.**

Continuity decides the facts it can decide, records them with Proof in the
immutable ledger, and blocks the Case by name when one is false. It does not
mutate the working tree, run the verification chain, judge the code, or read the
closing summary; those stay the session's word and Fabio's "go".

## Decision

### D1. The criterion, sharpened

Move only what a **declared command can publish and a shipped Check can read —
and only after a test proves the assertion fails when the fact is false.** The
second clause is the anti-ceremony device and is not optional (D5). It sorts the
brief's list rather than accepting it: nine facts are decidable inside a Run and
move; three are not and stay with the session's word and Fabio's "go".

Not decidable, and why: **the verification chain is green** — the chain contains
the Run's own declared command, so running it inside itself is infinite regress;
**the demo ends as narrated** — the demo packs the workspace and installs the
product being verified; **lint / typecheck / format / build / e2e pass** — not
expressible as assertions of the bound command without duplicating the chain
inside it (D9). Every document says so; a recorded result standing in for one of
these would be an agent's word wearing a uniform.

### D2. A completion condition is verified only by an evaluation that read its own parameters

A latent defect that rung 1 makes reachable, fixed before anything was built on
it. `startRunCommand` deduplicated the Checks a Case declared by identity,
evaluated each once, and attributed the single result to **every** completion
condition that named it — taking the first such condition's parameters. With one
condition per Case, the only shape `case open` could build, this was invisible;
with several conditions naming one Check with different parameters it marked a
condition verified by an evaluation that never read it.

A Check evaluation is now per **(completion condition × Check identity)**. A
check step evaluates once for every condition that declares its Check, each with
that condition's own parameters, and each `CheckResult` is attributed to exactly
the one condition it evaluated. The step expands to one recorded step per
condition, numbered by a running monotonic counter — `recordStep` requires each
index to be the next in sequence — sharing the Procedure step's id, which
nothing requires unique within a Run. **No public contract changed:** the
result's `completion_condition_ids` was already an array, and `assessCompletion`
already attributed results per condition. A regression test seeds a
two-condition Case whose second condition is false and asserts the Case blocks by
that condition's name, with one result per condition each reading its own
parameters; it fails against the previous behaviour, which reported the Case
verified.

### D3. The increment's definition of done is a committed Case file

A new public contract, `case-proposal.schema.json`, describes a consumer-authored
Case document — a title, an intended outcome, and an array of completion
conditions, each with its statement and the Checks and parameters that decide it.
`continuity case open --from <path> --from-signal <id>` validates it, resolves
every named Check and its parameters against the Check definition exactly as the
flag form does, and opens the Case. The `--condition`/`--check`/`--param` flag
form stays and keeps working; mixing it with `--from` is refused rather than
silently ignored. Both paths funnel through one resolve-and-open helper.

**A Case is not digest-pinned, and the asymmetry is deliberate.** A Procedure
definition is re-read from disk at every Run, so what was reviewed must still be
what runs, so it is pinned. A Case is copied into the ledger once, at
`case.opened`, and never re-read; the ledger record is authoritative from that
moment. What keeps the committed file honest is D5's correspondence assertion,
not a digest. `continuity case accept` is unchanged and remains the human floor.

### D4. `.continuity/cases/` joins the committed records

The Case file is committed under `.continuity/cases/`, so the increment's
definition of done is reviewable in the diff. The directory joined the
committed-records list the boundary guards scan, under the same three content
rules increment 5 applied to `.continuity/procedures/`: no evidence-repository
path (guard 1), no absolute workspace path (guard 2), no key-shaped string
(guard 8). Guard 10's structural walk also covers it and finds nothing, because a
Case names Checks, not models. Each rule was proven against a deliberate
violation before being trusted — a Case file planted under `.continuity/cases/`
carrying all three forbidden things made guards 1, 2, and 8 fail by name, and a
well-formed Case file produced no false positive.

### D5. The increment's facts, published as named assertions, each proven to fail when false

`tools/self-host/` is where this repository publishes facts about itself as named
TAP assertions, and `official.declared-test-passes@1.0.0` reads them. That pair
is a general fact channel: anything a deterministic script can decide is
published as a named assertion, and the shipped Check reads it — no new Check is
needed (D8). The facts D1 lists as decidable and that did not exist are now
published under `tools/self-host/increment-facts.test.ts`, each as a named
assertion whose decision is a pure function, so a fixture test proves it fails
when its fact is false — a negative test over a fixture, never over the real
repository. The assertions read and never write, and never spawn a `continuity`
command (they run inside a Run holding the single-writer lock); spawning `node`
(the guard script) or `git` is fine.

**The correspondence table.** The eight facts Continuity decides about the
increment, each next to the assertion that publishes it and the proof that the
assertion fails when the fact is false. This is the review aid for D7's second
limit: completeness (no listed fact dropped) and non-vacuity (every assertion has
a real fail-when-false proof) can be checked here rather than by reading all of
`tools/self-host/`.

| Fact about the increment                                 | Published assertion (`test:tap` description)                                                 | Fails when false, proven by                                                                                    |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| the committed records validate                           | `the committed self-hosting records validate against the published schemas`                  | `validateRecord` rejecting an invalid record — the contracts package's canonical-schema tests (increment 2)    |
| every committed project Procedure matches its acceptance | `every committed project Procedure is valid, non-mutating, and still matches its acceptance` | the drift refusal — the consumer test "an accepted definition that was edited stops loading" (ADR-0013 dev. 7) |
| every committed Case file matches the ledger             | `every committed Case proposal matches the Case the ledger opened from it`                   | `the Case-matches-ledger decision fails on a committed Case the ledger never opened`                           |
| the increment's ADR exists with the expected status      | `the increment ADR is present and at the status this increment expects`                      | `the ADR-status decision fails on a missing ADR and on the wrong status`                                       |
| the contract's phase section names the increment         | `the operating contract phase and the increment ADR name the same increment`                 | `the ADR-agreement decision fails when the ADR names a different increment`                                    |
| the boundary guards pass                                 | `the boundary guards pass over the committed repository`                                     | `the guard decision fails on a non-zero guard exit`, plus the guards' own deliberate-violation proofs (D4)     |
| nothing outside `.continuity/` is uncommitted            | `nothing outside .continuity is uncommitted in the working tree`                             | `the uncommitted decision fails outside .continuity and ignores changes within it`                             |
| nothing was pushed or tagged                             | `the increment branch has no upstream and no tag at its head`                                | `the not-published decision fails on an upstream and on a tag at head`                                         |

The increment number and its ADR are read out of the files — the current phase
heading names the increment, and the runtime ADRs run eight ahead of it
(increment 1 is ADR-0009) — so these assertions carry to the next increment
unchanged.

### D6. The rung-1 Procedure, published and accepted by this repository

This repository publishes its second project Procedure,
`project.increment-is-complete@1.0.0`, under `.continuity/procedures/`, accepted
through `continuity procedure accept`. It is non-mutating: it runs the declared
command that publishes the facts, then evaluates
`official.declared-test-passes@1.0.0`. Its single check step is what D2 makes
correct — the increment-6 Case names one completion condition per fact, each with
its own `test_name`, and the step evaluates the Check once for each, reading that
condition's own assertion. **It contains no agent step.** This increment
therefore invokes no model on any path and spends nothing.

### D7. What rung 1 does not decide, stated plainly and everywhere

Three limits, none of them softened, stated in the README and on the surfaces
that show a rung-1 Case:

1. **Continuity decides the facts it can decide, and nothing more.** It does not
   decide that the verification chain is green, that the code is good, that the
   design outcomes were honored, or that the closing summary is honest. Those
   remain the session's word and Fabio's "go".
2. **The coding agent writes the assertions that judge the coding agent.** An
   agent that commits a vacuous assertion passes. The counterweights are D5's
   fail-when-false proofs and the fact that these assertions are committed,
   reviewed configuration in a repository whose diffs a human reads. This is the
   deepest limit of the whole ladder; the correspondence table above exists so a
   human — or an independent, different-lineage model — can check completeness
   and non-vacuity before Fabio's "go" without reading the whole suite.
3. **"The working tree is clean" is not decidable inside a Run.** The Run writes
   `.continuity/ledger/events.jsonl` before the Check reads anything, so the tree
   is dirty by construction. The assertion is scoped to "nothing **outside
   `.continuity/`** is uncommitted", and every place it is named says so.

**The circularity rule, unchanged from increment 2 and now load-bearing for
several assertions:** an assertion may read the committed ledger's _shape_ and
must never read the current Run's _outcome_. No assertion asserts that a verified
Case exists — the Run that would create it is the Run being verified. The
increment's own Case avoids verifying itself the same way: its completion
conditions read the committed records, the committed files, the guards, and git —
never this Run's own outcome.

### D8. No new Check, and the entry condition for the next one

The grounding Check and the declared-test Check remain the only two. Rung 1 needs
no third, because a report of named assertions is a general fact channel. The
next Check is `official.declared-command-succeeds` — one that reads a command's
exit code rather than its report — and it becomes worth having exactly when the
Project Profile can bind more than one command (D9). It is not worth having
before then: with one bound command it would be strictly weaker than the Check
already shipped, since a command whose every test is skipped still exits zero.
That is the hole `declared-test-passes` was built to close, and an exit-code Check
must never be presented as covering it.

### D9. The one-command limit is not lifted, and the reason is not the one the brief gave

The widening is **not** on rung 1's critical path. "Lint passes", "typecheck
passes", "the guards pass" are not four commands, they are four facts, and facts
already have a channel (D5). What the widening genuinely buys is per-step timing
and the ability to bind a gate that is not a test runner — neither needed for
rung 1. More decisively, **for this repository the widening is blocked**, and not
by the schemas: `acceptProfile` refuses when a profile already exists, so this
repository's one-command profile cannot be re-accepted. Widening it here requires
Project Profile rescan and diff, the other half of invariant 8 and an increment
of its own. For a fresh consumer there is no such block — `init --accept` would
write a multi-command profile in one go — so the widening belongs with
**Nestfolio onboarding**, not self-hosting.

Recorded now, verified by reading the schemas during the increment-6 design
session, so the next increment does not re-derive it:

- `project-profile.schema.json` and `profile-proposal.schema.json` constrain
  `commands` with `required: ["test"]`, a single `test` property, and
  `additionalProperties: false`. Replacing the last with a pattern-constrained
  reference to `command-spec` accepts every currently valid instance.
- `procedure-definition.schema.json` constrains a command step's `command_ref` to
  `enum: ["test"]`. All three shipped Procedures and this repository's two project
  Procedures use `"test"`, so widening the enum to a name pattern leaves every
  committed instance byte-identical, valid, and at the same digest.
- Both changes are additive under ADR-0011's D6 rule. Widening the profile alone
  would be ceremony: without D8's exit-code Check, a second bound command has
  nothing that can read it.

**Entry condition:** the widening lands when a consumer needs a second command at
onboarding time (Nestfolio is the named one), or when Project Profile rescan and
diff exists — whichever comes first. One principle does not move: **Continuity
discovers and proposes; it never invents; a human accepts.**

### D10. What must exist before the first unattended entry point

The tripwire in ADR-0013 D7.2 stands another increment: **increment 6 builds none
of this**, and rung 1 does not need it — a human starts every Run. The list below
is the entry condition.

1. **A spend budget** — reviewed configuration, denominated in calls or tokens
   and never in currency, enforced fail-closed before the call, never after.
2. **A failure policy** — what the runner does when a Run fails. There is no
   retry, no escalation, and no `prior_run_id`.
3. **A stop control** — a reviewed paused state the runner reads before starting
   a Run, and an unambiguous way to see it is stopped. The single-writer lock
   protects a write, not a policy.
4. **A non-human actor identity.** Every event in every ledger is
   `human:fabiovitali`; `--actor` is a free string with no authority.
5. **Rate limits and a circuit breaker** on whatever produces the Signals it
   acts on (invariant 7).
6. **An auditable trigger** — what starts a Run is itself a recorded Signal with
   origin and causation, not a cron line invisible from the product.
7. **A structural statement of what it may not do.** With no mutation-approval
   gate, an unattended runner may run non-mutating Procedures only, enforced the
   way `mutating: true` is refused today.

### D11. MCP, deferred once more with a condition

MCP stays the named first-class future surface and is not opened here. **Entry
condition:** after rungs 1 and 2 have both landed and a second increment has run
through them unchanged. MCP is a surface onto what Continuity can already do, and
the tool surface should be composed once, over the self-hosting vocabulary,
rather than twice.

### D12. Rung 2 and rung 3, deferred with conditions

**Rung 2** — the increment's checkpoint list becoming the Case's completion
conditions, so "which checkpoint am I on" is a query rather than archaeology.
**Entry condition:** rung 1 has landed and increment 6 itself ran through it
unchanged. The question increment 7's design session must answer first: _is
"checkpoint N is done" decidable by anything better than a commit subject?_ If
not, rung 2 is ceremony by D1's criterion and should be cut rather than built.

**Rung 3** — Continuity briefing the work through `agent brief` / `agent submit`.
Not attempted. ADR-0013 D7.1's tripwire is unchanged and binding: **no agent-step
output may cross out of the Run record** — into a Check parameter, a completion
condition, a Signal, a profile fact, or a promotion — before a trust upgrade
beyond quotation exists.

### D13. This increment spends nothing

No model is invoked on any path. `pnpm test:live` is **not run**: it proved the
consumer-reachable live path in increment 5, this increment touches neither the
adapter nor the live path, and re-running it would spend Fabio's money to prove
something already proved. The account holds Fabio's $5 minus roughly $0.0016
spent across increments 4 and 5.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was the
implementation session's. These are the deviations worth recording.

1. **ADR-0014 was created as a placeholder at checkpoint 4 and filled in here at
   checkpoint 7.** One completion condition is "the increment's ADR is present
   and at the expected status", and the assertion that decides it is published at
   checkpoint 4. A stub — this file's header, at status Proposed, naming
   increment 6 — gave that assertion something true to read three checkpoints
   before the full decision was written.
2. **The ADR-and-phase agreement is two assertions, not one.** The handoff
   phrased it as a single bullet; splitting it into "the ADR is present and at
   the expected status" and "the phase and the ADR name the same increment" gives
   a clean eight-facts-to-eight-assertions mapping and two independently failable
   proofs.
3. **The increment-to-ADR link is the offset convention `ADR = increment + 8`,**
   encoded in one commented function. It is the only convention these assertions
   hardcode; everything else — the increment number, the status, the increment
   the ADR names — they read out of the files.
4. **Scenario G opens two Cases from one committed proposal file.** A blocked Case
   is terminal in this version (Run resume is deferred), so "the fixture
   corrected, and the Run verifying" is a second Case from the same definition-of-
   done file, run after the fix — not a second Run of the blocked Case.
5. **Scenario G runs the shipped `official.verify-declared-test` Procedure,** not
   a project one. The multi-condition rung is about the Case and the per-condition
   evaluation, and the shipped command-and-check Procedure exercises both without
   a consumer having to publish a Procedure first.
6. **A single-line `--from` file-read helper was added to the CLI** and used by
   `case open --from`; `procedure accept` kept its own reader, which carries an
   extra path-implication check a Case has no analogue for.

## Consequences

### Positive

- ADR-0006's ladder now has a rung this repository stands on: an increment's
  definition of done is committed, reviewable configuration, and the product
  decides eight named facts about it and blocks by name when one is false.
- The per-condition fix closes a defect that would have silently passed a
  multi-condition Case; it needed no contract change, so nothing already
  committed was invalidated.
- A definition of done with many conditions is authorable and reviewable as a
  file rather than as a wall of flags, and the file stays honest by
  correspondence to the ledger rather than by a second digest mechanism.
- A blocked Case is a to-do list, not a mystery: it names the one part that was
  not true and why.

### Costs and risks

- The coding agent still writes the assertions that judge it (D7.2). The
  correspondence table makes that reviewable; it does not remove the limit.
- The self-hosted Case is answered by the same session that wrote the code it
  runs on. It is honest about what it proves — the rung, and the eight facts —
  not the design outcomes, the chain, or the summary.
- The "increment + 8" offset would break if an ADR were inserted out of band. The
  negative test proves the decision logic, not the offset; the offset is a
  convention this linear history keeps.
- `git status` inside a Run reports `.continuity/ledger` as dirty by construction,
  so the clean-tree fact ships only in its weakened, outside-`.continuity` form.

## Review prompts

- Is the offset convention `ADR = increment + 8` the right link between an
  increment and its ADR, or should the phase section name its ADR explicitly?
- Should the two pre-existing self-host facts (records validate, project
  Procedure matches acceptance) grow dedicated fixture negative tests like the six
  new ones, or do their prior proofs suffice?
- Is eight the right set of facts, or is one of them ceremony that should be cut
  by D1's criterion next increment?

## What this increment does not demonstrate

Increment 6 invokes no model on any path and spends nothing. It does not
demonstrate the mutation-approval gate, the feedback loop and its guards
(invariant 7), Run resume, rescan and Project Profile diffs, semantic scan
suggestions, Context Packs or Areas, escalation or retry, promotion or learning
(ADR-0008), HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export,
or multi-writer concurrency. The grounding Check still verifies quotation only,
and the reported model of an externally supplied answer is a claim Continuity
cannot verify.

**No unattended consumer exists.** Every Signal and every Run in every ledger was
started by a human at a keyboard.
