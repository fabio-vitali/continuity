# ADR-0010: Self-Hosting Observe and the One-Command Demo

- Status: **Accepted** (2026-07-22, by product direction after the increment-2
  completion report and its demo evidence)
- Date: 2026-07-22
- Scope: increment 2 — how this repository became its own first consumer in
  Observe mode, how the declared-test Check was given a report it can read
  without changing a contract, and what `pnpm demo` does and does not prove

Increment 1 proved a safety boundary from inside an isolated fixture. Nobody
who matters had _used_ the product. Increment 2 makes the repository a consumer
of itself and gives the product a one-command demonstration, without touching
any public contract.

This increment changes **no JSON Schema, no domain event type, no public noun,
and no Procedure or Check definition**. The only new public surface is the
`--test-script` flag on `continuity init`.

## Context

Two facts collided.

The only Check that exists, `official.declared-test-passes@1.0.0`, reads a
bounded TAP 13 report from the declared test command's standard output. This
repository's `scripts.test` is `nx run-many -t test`, which emits no TAP at all.
So the product could not be pointed at its own repository without either
inventing a command — which the scanner refuses to do, on purpose — or growing
its public surface.

Meanwhile the review loop still depends on a written report. Fabio reads a
summary; he is never handed verification steps. A demonstration that has to be
assembled by hand is a demonstration that will drift from the code.

## Decision

### 1. A reviewed test-script selection, and a bounded TAP slice to select

`package.json` gains a `test:tap` script:

```
vitest run --reporter=tap packages tools
```

It is a deliberate slice, not the whole suite: path filters restrict it to
`packages` and `tools`, so it cannot depend on a prior CLI build the way an
`apps/` test could, and it never spawns a `continuity` command — it runs inside
a Run that already holds the single-writer lock.

**Measured against the default CommandSpec bounds** (120 s timeout, 1 MiB output
cap), on Node 24.14.0 / vitest 4.1.10, from a cold `pnpm` invocation with only
`PATH`, `HOME`, and `LANG` in the environment:

| Bound              | Declared    | Measured  |
| ------------------ | ----------- | --------- |
| `timeout_ms`       | 120 000 ms  | ~1 900 ms |
| `max_output_bytes` | 1 048 576 B | 14 164 B  |

Both fit with roughly two orders of magnitude of headroom, so no narrowing was
needed and no default was changed.

`continuity init` gains `--test-script <name>`, valid with and without
`--accept`:

- `<name>` must be declared in `package.json#scripts`. An undeclared name is a
  `UsageError` that names the scripts the manifest _does_ declare. Continuity
  still never invents a command; it selects among the project's own
  declarations.
- The selection binds `commands.test` to that script through the detected
  package manager — here `pnpm run --silent test:tap` — with the same
  CommandSpec shape, timeout, output cap, and environment allowlist as before.
  **No schema change**: the profile still has exactly `commands.test`, and the
  Procedure's `command_ref: "test"` resolves it unchanged.
- The profile facts stay honest. The `test-command` fact from `scripts.test`
  remains — it is still a true observation — and a **second** `test-command`
  fact records the selected script, with value = the script's content, source =
  `package.json#scripts.test:tap`, confidence 1, `method: 'deterministic'`.
  Selecting `test` explicitly is byte-identical to not selecting at all.
- The accept Decision's summary names the selection, so a review that happened
  is visible in product truth rather than only in configuration.
- Preview parity is structural rather than tested-in-two-places: one selection
  value reaches both `init` and `init --accept`, so
  `init --test-script X --format json` shows exactly the proposal that
  `--accept --test-script X` records.

### 2. What `.continuity/` means inside this repository

- `.continuity/` was added to `.prettierignore` **before** any record existed.
  Continuity-written records are machine-owned; a formatter must never rewrite
  them.
- The guards scan the **committed** record categories — `.continuity/profile.json`
  and `.continuity/ledger/` (with `.jsonl` added to the scanned extensions for
  that root) — under the existing content rules: no evidence-repository mention,
  no absolute workspace path.
- `.continuity/evidence/`, `.continuity/diagnostics/`, and the lock are **not**
  scanned. They are git-ignored and may legitimately capture command output
  containing a local absolute path.
- `pnpm verify` never writes to this repository's own `.continuity/`. Every test
  and the demo run in temporary directories; the records-validation test only
  reads.
- Lock etiquette: `continuity` commands here are short-lived; exit code 3 means
  wait and retry. Never hand-delete `.continuity/lock` while a process might
  hold it — an interrupted state is detected and explained by the product.
- Committed: `profile.json`, `ledger/events.jsonl`, and the `.gitignore`
  Continuity writes. Ignored by that file: evidence payloads, the lock,
  diagnostics.

### 3. Self-hosting runs the built public bundle, in place

A root script `pnpm continuity` runs a fresh build of the public bundle and then
that bundle:

```
node apps/continuity/build.mjs 1>&2 && node apps/continuity/dist/continuity.js
```

This is the byte-for-byte content of the packed artefact, minus npm's copy step.

**This deviates from ADR-0006's "public distribution" wording for rung 2, and
the deviation is deliberate.** Installing the packed tarball into this
repository is blocked by a self-name clash: the workspace root and the published
package are both `continuity`. A global or out-of-tree install would make
sessions stateful, which the two-session development loop forbids. The
packed-and-installed path remains proven by the isolated consumer harness;
self-hosting proves **use**, not **distribution**.

**ADR-0006 rung-2 promotion evidence is not claimed.**

### 4. The first real Signal, Case, and Run

One hand-submitted Signal (`drift.observed`, fingerprint
`continuity:self-hosting:records-validation`) observed that this repository had
begun committing its own Continuity records with no verified Case covering their
schema-validity. A human authored one Case —

- title: _Keep this repository's committed Continuity records schema-valid_
- outcome: _The repository's own test suite proves the committed .continuity
  records validate against the published schemas._
- condition: _The declared test "the committed self-hosting records validate
  against the published schemas" passes._
- check: `official.declared-test-passes@1.0.0`

— accepted it, and authorized one Run of
`official.verify-declared-test@1.0.0`. The Check passed with content-addressed
Proof and the Case is **verified**. The committed ledger records
`decision.recorded`, `profile.accepted`, `signal.accepted`, `case.opened`,
`decision.recorded`, `case.accepted`, `run.started`, `run.step.completed`,
`check.evaluated`, `run.step.completed`, `run.completed`, `case.completed`.

`tools/self-host/records.test.ts` is the declared assertion that Case names. Two
rules shape it:

- It asserts **schema-validity only, never an outcome**. Asserting that a
  verified Case exists would make the Run's own Check circular: the Check reads
  this test's result, so this test must not read the Check's. It additionally
  asserts that `seq` is gap-free, which is an append-only property no schema can
  express.
- A missing `.continuity/` makes it **fail, not skip**. A skipped declared test
  is exactly what the Check exists to catch, and a skip would block the Run.

This is real work rather than a staged demonstration: the test is a permanent
regression guard over records increment 3 will keep appending to.

### 5. `pnpm demo`

`tools/harness/consumer-harness.mjs` now holds the ADR-0006 machinery — pack,
copy the fixture, `git init`, install the tarball, and walk the whole Case
through the installed binary. `tools/consumer-test` keeps every one of its 67
assertions and now owns only assertions; `tools/demo` narrates the same ladder
in plain sentences for a reader who will not read code.

The transcript shows the packed version and the mode, then scenario A (the
declared test runs and passes, the Check passes with content-addressed Proof,
the Case is verified) and scenario B (the declared command exits 0, the Check
still fails with `test-skipped`, printing the Check's own detail sentence, and
the Case is blocked). After each scenario it prints the `git status` result and
states that only `.continuity/` was written.

The demo exits non-zero if either scenario's outcome, exit code, Check reason
code, declared-command exit code, or write footprint deviates from the story it
tells, so it doubles as a smoke check. It runs in temporary directories only.

## Mechanical deviations from the increment-2 handoff

Recorded rather than absorbed silently:

1. The handoff's wrapper script named `apps/continuity/dist/main.js`. The build
   emits `apps/continuity/dist/continuity.js`; the script uses the real path.
2. The wrapper redirects the build's own one-line report to standard error
   (`1>&2`), so `--format json` output on standard output stays parseable.
3. The environment allowlist did **not** need extending. `pnpm run --silent
test:tap` was measured to work with only `PATH`, `HOME`, and `LANG`, so the
   scanner's default is unchanged.
4. Shared helpers live in `tools/harness/consumer-harness.mjs` rather than
   inside `tools/consumer-test/`, so neither runner owns the other's machinery.
5. The demo asks Git for `--untracked-files=all` so the transcript names each
   written file instead of collapsing `.continuity/` to one line. The consumer
   test's collapsed form is unchanged.
6. `docs/review/screenshots/*.png` are re-rendered by every `pnpm test:e2e` run.
   They were restored to their pre-branch bytes so that churn is not attributed
   to this increment.

## Consequences

### Positive

- The declared-test Check now has a report it can read in this repository
  without a new Check version, a new profile field, or any schema change.
- Selecting among declared scripts is strictly narrower than accepting an
  arbitrarily edited command: only what the manifest already declares is
  selectable, so "the project's own declared test command" stays literally true.
- The review loop gets a reproducible artefact. `pnpm demo` is generated from
  the same machinery the consumer test asserts on, so the story cannot drift
  from the code without the demo failing.
- The repository's own records are now guarded like source: no evidence-repository
  mention, no absolute workspace path, schema-valid on every `pnpm verify`.

### Costs and risks

- The profile now carries two `test-command` facts. That is honest but slightly
  surprising on first read; the sources disambiguate them.
- `pnpm verify` runs the vitest slice twice — once as `test:tap`, once inside
  the self-hosted Run's Check — plus `pnpm test` through Nx. The redundancy is
  the point (the slice is exercised for real by the Check), but it is redundancy.
- Self-hosting runs the built bundle rather than an installed package, so the
  self-hosted path does not exercise npm packaging. Only the consumer harness
  does.
- The self-hosted Case verifies one vitest slice in TAP form. It is not the
  repository's quality gate and must never be described as one.

## Alternatives considered

- **A new Check version that reads another report format** (JUnit XML, vitest's
  JSON reporter). Rejected: it grows the public surface — a second Check, a
  second parser, a second failure vocabulary — for no consumer need. The
  existing Check already reads what vitest can already emit.
- **Per-purpose commands in the profile** (`commands.test`, `commands.verify`,
  …). Rejected: it changes a published schema and forces the Procedure to decide
  which command a `command_ref` means. The selection achieves the same outcome
  with no contract movement.
- **Accepting an arbitrarily edited command in the proposal.** Rejected: it
  turns onboarding review into command authoring, and "Continuity does not
  invent a command" would become "Continuity accepts any command you type",
  which is a materially weaker claim.
- **Changing `scripts.test` to emit TAP.** Rejected: it would bend the
  repository around the product instead of the product around real projects, and
  `nx run-many -t test` is what this repository actually runs.
- **Installing the packed tarball into this repository for rung 2.** Rejected:
  the self-name clash makes it impossible cleanly, and an out-of-tree or global
  install makes sessions stateful. The deviation is recorded above rather than
  worked around.
- **Asserting in the self-hosting test that a verified Case exists.** Rejected
  as circular: that test is read by the Check whose result would be under
  assertion.

## What this increment does not demonstrate

Reproduced verbatim in the completion report. Claiming any of these is a defect,
even if the code seems close.

> Increment 2 does not demonstrate: the mutation-approval gate (no mutating Run
> exists); the feedback loop and its guards (invariant 7); Run resume; rescan
> and Project Profile diffs — only the accept branch of invariant 8 is
> exercised, now including a reviewed test-script selection; semantic scan
> suggestions; any `agent` step, model selection, context composition, or cost
> (ADR-0007); promotion or learning at completion (ADR-0008); HTTP, SSE, MCP, or
> Studio-on-runtime; any Signal adapter — ingress remains CLI-only and the
> self-hosting Signal was submitted by hand; the SQLite read model; OTLP export;
> multi-writer concurrency. Self-hosting is the Observe stage only and ran the
> built public bundle in place rather than an npm-installed artifact: the
> packed-and-installed path is proven by the isolated consumer harness, not by
> self-hosting. The self-hosted Check verifies one declared vitest slice in TAP
> form; `pnpm verify` remains the repository's actual quality gate and is not
> what the Case verifies. ADR-0006 rung-2 promotion evidence is not claimed.

## Review prompts

- Is selecting among declared scripts the right narrowing, or should onboarding
  refuse a project whose `scripts.test` emits no readable report at all?
- Are two `test-command` facts in one profile clearer than one fact that names
  its selection?
- Is running the built bundle in place an acceptable form of self-hosting for
  now, given that rung-2 promotion evidence is explicitly not claimed?
- Does the `pnpm demo` transcript carry scenario B's point — a command that
  exited 0 and a Case that did not complete — to a reader who has read no code?
