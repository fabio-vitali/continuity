# ADR-0018: Nestfolio, for Real — the Tracked-Bytes Copy, the Sidecar, and the Honest Slice

- Status: **Accepted** (2026-07-25 — Fabio approved the increment-10 closing
  report by starting the increment-11 design session; marked by the
  increment-11 implementation session, the loop's rule)
- Date: 2026-07-25
- Scope: increment 10 — onboarding the real Nestfolio repository for real: a
  disposable copy built exclusively from git-tracked bytes at HEAD, the packed
  CLI installed into a sidecar, the real declared level-1 suite
  (`test:continuity-level1`) selected at acceptance and executed once through
  the executor's unchanged reviewed bounds, judged by the exit-code Check,
  with coexistence beside Nestfolio's own foreign `.continuity/` proven
  rather than assumed. Ships the hermetic twin (consumer-test scenario i,
  demo scenario J), the opt-in gated runner, the ceiling-statement updates,
  and this repository's own increment-10 Case.
- Supersedes nothing. Extends ADR-0015 (the first real consumer declaration —
  the fixture era this increment moves past) and ADR-0016 (the exit-code
  Check, getting its first real consumer use). Records a
  deviation-with-reason from the fixture-era install-in-consumer shape
  (ADR-0006's intent is preserved).

## Context

ADR-0017's closing section filed the candidate honestly: Nestfolio's real
declaration was onboarded in increment 7, and every demo and consumer surface
since then has stated the same ceiling — its real suite has never been
installed or run. The increment-10 design session resolved the fork that
ceiling posed: whether the real repository can be run for real without
weakening the read-only evidence boundary
(`docs/engineering/agent-operating-contract.md`, Consumer and evidence
boundaries). This record documents the resolution and what was built on it.

## Decision

### D1. Read-only evidence means the source is never modified — a tracked-bytes copy is authorized

The boundary protects two things: the source repository's bytes, and
Continuity's independence from the consumer's internals. Neither is weakened
by executing a **disposable copy built exclusively from git-tracked bytes at
HEAD**. Three structural guarantees make the copy honest:

1. the source stays untouched — `git archive HEAD` reads the object store and
   writes nothing (Nestfolio has no submodules and no LFS; the archive is
   complete at 3,744 tracked files);
2. secrets are excluded structurally, not by discipline — `.env` is
   git-ignored there and so absent from the archive (it was present at the
   source and absent from the copy on the real run, observed, not assumed);
   the executor's `PATH`/`HOME`/`LANG` env allowlist closes the environment
   side;
3. nothing leaks back — the copy lives in a `mkdtemp` directory with its own
   fresh git history, the source path is never handed to the product, and
   the copy is disposed at the end.

**Resolved: read-only evidence means the _source_ is never modified and only
its tracked bytes are ever consumed as evidence. Running a disposable
tracked-bytes copy is authorized; modifying the source never is.** The only
commands ever run against the source repository are read-only
(`git rev-parse`, `git status`, `git archive`, `git ls-files`), and the copy
is never `cp -R` of a working tree.

### D2. The honest slice: the declared level-1 suite, not the Nx fan-out

The bound command is Nestfolio's real declared script
**`test:continuity-level1`** (`node --test tests/continuity-level-1.test.mjs`),
selected at acceptance with `--test-script` — the same human selection
increment 7's fixture mirrored, now on the real declaration. It is real (its
tests exercise Nestfolio's own level-1 continuity system) and it runs on bare
Node: the test file imports only `node:` builtins plus a local module, so
**the consumer's dependency tree is never installed**.

The declared `test` script (`nx run-many -t test`) stays a scanned fact and
is never run. The reason, named plainly as this fork's "not yet, for reason
X": it requires installing a 65+67-dependency pnpm workspace tree from the
network (non-hermetic, slow, a real flake surface); `npm install` cannot even
parse its `workspace:*` specifier; the executor's reviewed bounds — which
this increment deliberately does not widen (120 s timeout, 1 MiB output cap,
the three-variable env allowlist, `packages/project/src/scanner.ts`) — would
almost certainly cut the fan-out off; and no shipped Check reads Jest's
output format anyway.

### D3. The judge: the exit-code Check, and the spec-format gap named, not built

Verified empirically by the design session on Node v24.14.0 (stdout to a
file; and piped under the exact three-variable env allowlist), and re-proven
hermetically by consumer-test scenario i on every chain run: `node --test`
emits the **spec** reporter, not TAP, when spawned non-interactively. The
real declared script therefore produces no TAP on stdout, and
`official.declared-test-passes` would refuse it as unparseable — a
_dishonest_ judge for this declaration.

The judge is **`official.declared-command-succeeds@1.0.0`** — the exit-code
Check increment 8 built, getting its first real consumer use. The Case has
one completion condition ("The declared level-1 continuity suite exits
zero."). The ref subtlety is load-bearing and now demonstrated: the Check's
`params.command` must equal the step's `command_ref`, which for a
`--test-script` binding is `test` — the role name, never the script name.

**The surfaced product gap, named without being built:** a real
declaration's real reporter is spec-not-TAP, so per-assertion conditions are
not available on this real project today. Future candidates: a spec-format
Check, or the project itself declaring a TAP-emitting variant (a
`--test-reporter=tap` sibling script would be the consumer's own one-line
decision, not this repository's).

### D4. Coexistence with a foreign `.continuity/`, proven, not assumed

Nestfolio's tracked tree carries its own `.continuity/` directory — its
homegrown level-1..6 tooling (`audit.ndjson`, `derived/`,
`executor-sessions/`, `runs/`), 36 tracked files. The product reads and
writes only exact known paths (`packages/storage/src/paths.ts`) and
enumerates nothing except `.continuity/diagnostics/*.jsonl`; the filename
sets are disjoint. Both the hermetic twin and the real run **prove**
coexistence rather than assume it: every foreign file byte-identical (digest
before and after), and everything the product wrote sitting at known product
paths (`.gitignore`, `profile.json`, `ledger/events.jsonl`, `evidence/*`)
beside whatever the played project hand commits (`procedures/`, `cases/`).

**One product wart, surfaced as a judgment note and a future-fix candidate,
not fixed now:** `initializeWorkspace` writes `.continuity/.gitignore`
unconditionally (`packages/storage/src/workspace.ts`). Here it merely created
a helpful file — neither Nestfolio nor the twin carries a
`.continuity/.gitignore` of its own — but against a consumer that does, it
would silently clobber the consumer's file, which is exactly the kind of
write Observe mode exists to rule out.

### D5. The install shape: a sidecar, never the consumer's tree

`npm install <tarball>` inside the real copy fails outright on
`workspace:*`, and any in-copy install (npm or pnpm) would rewrite the
consumer's lockfile and `node_modules` — a large mutation outside
`.continuity/` that breaks the Observe story. Resolved: the packed tarball is
installed by real npm into a **dedicated sidecar installer directory** (its
own minimal `package.json`, `npm install <tarball>`), and the harness invokes
`<sidecar>/node_modules/.bin/continuity` with cwd = the copy.

ADR-0006's intent is preserved — packed public artifact, public binary only,
no workspace imports, no Nx, no monorepo paths — and the product statement is
on the record: **onboarding requires the consumer's declaration, never the
consumer's `node_modules`.** The sidecar is a deviation-with-reason from the
fixture-era install-in-consumer shape, which remains in place for the
fixture scenarios (a–h and the demo's A–I) where committing the install is
what isolates the Observe assertion.

### D6. The hermetic twin keeps the chain independent of one machine

The verification chain exercises the new machinery without depending on a
repository that exists only on Fabio's machine. Consumer-test **scenario i**
(assert-side) and demo **scenario J** (narration) construct a small synthetic
project _as a git repository_ in a temp directory — npm-detected manifest
(per ADR-0015 deviation 4's hermetic-reliability precedent), a planted
foreign `.continuity/` (two files, including one in a subdirectory), a
spec-emitting `node --test` script with no TAP flag, a declared `test`
fan-out stub that must never run, and an ignored `.env` written after the
commit — then drive the same new path: tracked-bytes archive copy, sidecar
install, scan, acceptance, one-condition Case judged by the exit-code Check,
coexistence proof, fail-when-false variant (the project's own hand breaks its
level-1 system; the condition blocks by name), disposal. The pnpm-prefix
execution path needs no twin: this repository's own accepted profile already
runs `pnpm run --silent test:tap` through the same executor on every chain
run.

### D7. The opt-in runner: an honest record, not a pass, is the success criterion

`tools/real-consumer/run-real-consumer.mjs`, reachable as
`pnpm test:real-consumer`, is **never part of `verify`, `test`,
`test:consumer`, or `demo`**. It is gated exactly as the live test is gated:
it refuses loudly — never silently skips — unless `CONTINUITY_REAL_CONSUMER=1`
is set and the source repository exists (default
`~/WebstormProjects/nestfolio`, overridable via
`CONTINUITY_REAL_CONSUMER_ROOT`). It spends nothing and invokes no model.

Its exit-code semantics encode the increment's honesty rule: the verdict of
the real suite is the **record**, not the runner's pass/fail. The runner
exits non-zero only when the machinery itself deviates — a boundary
violated, a foreign file changed, a write outside `.continuity/`. A genuine
failure of the real suite would have been a valid demonstration (an honest
verdict on real evidence), never masked, retried into submission, or "fixed"
by touching anything.

Boundary guard 1 gains its one documented exception: the runner file may
name the evidence repository. The default path is written as the plain
literal on purpose, so the guard sees it and the exception lives in the
guard's own allowlist with its reason — rather than a fragment-assembled
path slipping past a guard that still claims there are no exceptions.

### D8. The ceiling statements move

The stated ceiling ("Nestfolio's real suite is never installed or run") was
made stale by checkpoint 5, and the surfaces that stated it now state the
new honest ceiling instead: **the real declared level-1 suite has been run
for real — once, opt-in, against a disposable tracked-bytes copy, judged by
the exit-code Check, and verified; the Nx fan-out and the dependency install
remain out.** Updated: the top-level README (scenario paragraphs, workspace
listing, the new scenario-J bullet), the fixture README, and the two demo
closing sentences that had become false. The fixture's own "this is a
fixture, its stub is hermetic" statements stay true and stay put; scenario
H's in-narration sentence, qualified to the fan-out and cloud tests, is
still true and untouched.

### D9. Self-hosting: the same ten facts, the increment-10 Case

No eleventh fact — the new work (harness machinery, one scenario, an opt-in
runner) touches none of the ten facts' evidence surfaces. The self-host
tooling needed no constant change: it derives the current increment from the
phase heading and the ADR number as increment + 8, and both now resolve to
increment 10 / ADR-0018. This repository's own increment-10 Case was opened
from the committed proposal `.continuity/cases/increment-10.case.json`
(`case open --from`, ten conditions), accepted with the human-floor
Decision, and run green on the already-accepted
`project.increment-is-complete@1.0.0` — every condition verified with Proof
(Run `run-aaf0ed4392be`), records committed.

## The real-run outcome (checkpoint 5, recorded verbatim)

`CONTINUITY_REAL_CONSUMER=1 pnpm test:real-consumer`, run once on
2026-07-25. No model was invoked and nothing was spent.

- Source: `~/WebstormProjects/nestfolio`, HEAD
  `cf45ef38a003001c1e91c805a56f908a6bc7e963`, working tree clean, 3,744
  tracked files, pnpm 10.30.3 on PATH (matching the `packageManager` pin).
- The ignored `.env` was present at the source and structurally absent from
  the tracked-bytes copy.
- The sidecar install left no `node_modules` and no lockfile rewrite in the
  copy.
- The real scan proposed exactly the facts the design session predicted:
  `project-name @nestfolio/source` (confidence 1), `package-manager pnpm`
  (`package.json#packageManager`, confidence 1), the declared
  `test-command "nx run-many -t test"` kept as a fact beside the selected
  `test-command "node --test tests/continuity-level-1.test.mjs"`,
  `node-version 24` (`.node-version`, confidence 1), `version-control git`,
  `module-system commonjs` (absent `type`, Node default, confidence 0.8),
  and **no `language` fact** — the real repository has no root
  `tsconfig.json`. Bound command:
  `pnpm run --silent test:continuity-level1`.
- **The real declared level-1 suite exited 0.** The exit-code Check passed
  (`The bound command "test" exited 0.`), the one-condition Case is
  **verified**, Run `run-5fb9db2850c0`, evidence digest
  `sha256:6ab7e0ea0ea5fb64…`.
- Coexistence, proven on the real foreign `.continuity/`: **36/36 foreign
  files byte-identical** after the whole path ran; everything the product
  wrote sat at known product paths (`.gitignore`, `profile.json`,
  `ledger/events.jsonl`, `evidence/*`) beside the played project hand's own
  commits (`procedures/`, `cases/`).
- Source after: HEAD unchanged, working tree exactly as it was. The copy,
  the sidecar, and the pack directory were disposed.
- The machinery reported no deviation; the runner exited 0. No executor
  bound was tripped: the suite finished well inside the 120 s timeout and
  the 1 MiB output cap, so the widening question stays entirely unforced.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this
session's. On the record:

1. **ADR-0017 was marked Accepted at checkpoint 1**, alongside the phase
   replacement — the handoff did not say it, but the development loop does
   ("go" is approval; the next repository-touching session marks the ADR
   Accepted), and increment 9's checkpoint 0 did exactly this for ADR-0016.
2. **The real-run outcome was written into this record at checkpoint 5**, the
   moment it happened, rather than deferred to checkpoint 8 with the rest of
   the ADR — so the recorded outcome could never be quietly reshaped by
   later checkpoints.
3. **The runner's default source path is a plain literal plus a guard
   allowlist** (D7), rather than a fragment-assembled path that would have
   slipped past guard 1 unmodified — the exception is on the record inside
   the guard itself.
4. **The real run reuses the twin's Procedure and Case-proposal definitions
   verbatim** (`project.verify-declared-level1@1.0.0` and the one-condition
   proposal). The handoff allowed "or similar plain wording"; byte-identity
   between the twin and the real run makes "the same machinery" literal.
5. **The twin plants a minimal `package-lock.json`** so package-manager
   detection is npm-from-lockfile at confidence 0.9, exercising a sourced
   detection rather than the no-lockfile 0.6 default.
6. **`gitInit` in the shared harness gained an optional author parameter**
   (default unchanged) so tracked-bytes copies and the twin are labelled
   "Played Project Hand" instead of "Tiny Orders".
7. **Scenario i also proves the spec-not-TAP fact directly**, by running the
   twin's own suite once outside a Run and asserting spec output with zero
   TAP lines. This is the twin's suite, not the real one — the prohibition
   against pre-verifying Nestfolio's suite was honored; its first execution
   was the recorded one, inside the runner.

## Consequences

### Positive

- Invariant 8's deterministic-scan-and-reviewed-acceptance half has now run
  against a real project's real declaration, and every fact it proposed was
  a sourced observation that matched the repository — the fixture era's
  standing question ("would this survive contact with a real project?") is
  answered with a recorded yes.
- The evidence boundary came out _stronger_, not weaker: "read-only" now has
  an operational definition (tracked bytes at HEAD, structural secret
  exclusion, disposable copy) instead of an implicit one.
- The exit-code Check earned its keep exactly where ADR-0016 predicted it
  would: on a real command whose report format no shipped Check can read.
- Coexistence with a consumer's own `.continuity/` tooling is a proven
  property with a repeatable proof, not a filename-disjointness argument in
  prose.

### Costs and risks

- The played project hand is still this repository's own harness: the real
  Procedure and Case proposal were written into the copy by the runner,
  labelled as such. Nestfolio itself commits no `.continuity/` profile or
  Procedure of ours — real adoption remains the consumer's own act, and
  nothing in this increment moves that.
- The one-condition Case is thin on purpose (D3): an exit code is weak
  evidence, and the spec-format gap means the real project gets no
  per-assertion conditions until that gap is closed on one side or the
  other.
- The runner's coexistence proof runs only when a human opts in; the chain's
  hermetic twin proves the machinery, not the real repository's continued
  shape. A future Nestfolio HEAD with a colliding `.continuity/` filename
  would surface only on the next opt-in run.
- `.continuity/.gitignore` is still written unconditionally (D4) — merely
  harmless today, on the two trees this increment touched.

## Review prompts

- Is the machinery-vs-verdict exit-code split (D7) the right contract for
  the runner, or should a blocked real Case also exit non-zero so automation
  can notice it without parsing the narration?
- Should the spec-format gap (D3) be closed by a new official Check, or is
  nudging consumers toward a TAP-emitting variant script the more honest
  boundary — given the Check-count discipline this repository keeps?
- Is the guard-1 allowlist (D7) acceptable as the permanent shape of the
  sanctioned exception, or should the runner eventually take the source path
  only from the environment, restoring guard 1 to zero exceptions?

## What this increment does not demonstrate

Increment 10 invokes no model anywhere and spends nothing. It does not
demonstrate: the mutation-approval gate, the feedback loop and its guards
(invariant 7), Run resume, semantic scan suggestions, Context Packs or
Areas, escalation or retry, promotion or learning,
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation only.
**No unattended consumer exists:** every Signal and every Run in every
ledger was started by a human at a keyboard. The rescan/diff half of
invariant 8 is unchanged and was not this increment's subject; its
deterministic-scan-and-reviewed-acceptance half was exercised for the first
time against a real project's declaration, in a disposable copy. Real
adoption — the consumer committing its own reviewed `.continuity/` — did not
happen and was not claimed.

## The increment-11 candidate

Named from what this increment actually surfaced, not invented. The real
run passed, so no failure-driven candidate exists; two genuine gaps do:

1. **The spec-format gap (D3), now backed by a real-world instance.** The
   real declaration's honest judge reads one exit code; per-assertion
   completion conditions — the product's own preferred evidence shape — are
   unavailable on the first real onboarded project. The fork for a design
   session: build a spec-reporter Check (a second report format enters the
   product's reading vocabulary), or decide the boundary belongs on the
   consumer side (a TAP-emitting variant script is one line in the
   consumer's own `package.json`) and record why. The twin's spec-emitting
   suite is already in the chain as the hermetic testbed either way.
2. **The `.gitignore` wart (D4).** `initializeWorkspace` writes
   `.continuity/.gitignore` unconditionally; against a consumer that carries
   its own, acceptance would silently clobber a consumer-owned file. Small,
   sharp, and exactly the kind of defect the coexistence proof exists to
   keep visible.
