# Agent Operating Contract

This is the canonical, model-independent operating contract for coding agents
working in the `continuity` repository. Root entry files may point here but must
not duplicate or override substantive instructions.

## How this document is layered

Everything above "Current phase" is **durable**: it holds while the product
exists and changes only through a deliberate product decision.

"Current phase" is **phase-scoped**: it holds only for the active increment and
is **replaced wholesale**, in its own commit, when a human opens the next phase.
Read it before planning any change.

Keep the two layers apart. Phase-specific scope, verification sets, and
next-step recommendations belong in the phase section, never in the durable
sections — mixing them is what makes this document contradict itself at every
transition.

## Instruction and document status

- Follow the current human request and applicable execution-environment safety
  rules first.
- Follow this contract for repository work unless the human explicitly changes
  it.
- Product and architecture documents marked **Review Draft** describe proposed
  direction. Preserve their scope controls, but do not present an ADR as
  accepted or silently turn a proposal into runtime behavior.
- If a requested change conflicts with a documented invariant, identify the
  conflict and ask for or record the intended decision rather than hiding it.

## Repository identity

- Product name: **Continuity**.
- Repository, package command, and CLI name: **`continuity`**.
- This repository owns product implementation and public product contracts.
- Consumer repositories remain native projects and contain only a thin
  `.continuity/` integration surface.

Everything is written in English: replies to Fabio, repository files, source,
schemas, fixtures, diagrams, ADRs, test names, and commit subjects. Fabio may
write in Italian; answer in English regardless.

## Product invariants

Preserve these rules in docs, fixtures, UI language, and code:

1. A **Case** is the primary product object. Backlog is a Case view; Audit is a
   family of Procedures and Checks over the same lifecycle.
2. Only the Case Engine accepts state transitions.
3. Signals and triggers may be captured, validated, deduplicated, correlated,
   and proposed automatically, but they never gain mutation authority.
4. A mutating Run requires human confirmation by default. Later policy-based
   auto-run is explicit and opt-in. Procedure and policy promotion retain a
   human floor.
5. A Run is one durable, resumable attempt bound to exact Procedure and policy
   versions.
6. Completion follows declared Checks and Proof, not command success alone.
7. Feedback Signals re-enter the Inbox without inherited authority and require
   origin/causation tracking, deduplication, rate limits, maximum depth, and a
   circuit breaker.
8. Project scans begin deterministically, label semantic suggestions, expose
   source and confidence, and produce a reviewed Project Profile. Rescans
   propose diffs; they never silently rewrite accepted configuration.

Use the small public vocabulary consistently: Signal, Case, Run, Procedure,
Check, Decision, Project Profile, and supporting Proof. Keep adapter, executor,
ledger, projection, trace, and shim terminology behind progressive disclosure.

An increment that does not exercise an invariant must say so plainly. Never
report an invariant as demonstrated because the code looks close to it.

## Architecture boundaries

- Treat Continuity as one local modular product, not a set of microservices.
- Every UI, CLI, HTTP, and later MCP surface invokes the same application
  commands and queries.
- Keep the physical package design coarse. Add a package only when it contains
  working code needed by the current increment.
- Point dependencies inward toward contracts and domain ports. Apps are
  composition roots; packages never import apps.
- Use versioned Procedures and Checks with a small set of typed executors. Do
  not introduce a general arbitrary plugin bus.
- Nx is development/build orchestration only and must not be required by a
  consumer.
- Never vendor the Continuity runtime into a consumer or implement product
  behavior in model-specific shims.

The coding agent is an external actor. MCP is the model-neutral first-class
agent surface; CLI and local HTTP/OpenAPI are equivalent stable surfaces.
Model-specific Skills and hooks remain generated, replaceable invocation shims.

## Contracts and implementation direction

- Use pnpm workspaces and Nx, Node.js 24 LTS, strict TypeScript, and ESM.
- Pin dependency versions in the lockfile; keep dependencies and package count
  proportionate to the current increment.
- JSON Schema Draft 2020-12 is canonical for public data contracts. Generated
  TypeScript types are not the source of truth.
- Persisted and exchanged JSON uses `snake_case`; in-memory TypeScript uses
  camelCase. Do not introduce a second JSON style.
- Use OpenAPI 3.1 for the local HTTP contract, a CloudEvents 1.0-compatible
  Signal envelope, and Ajv for runtime validation.
- Use React and Vite for Studio and target WCAG 2.2 AA.
- Use Vitest for unit/contract tests and Playwright for browser/E2E tests.
- Add property-based transition tests once the Case Engine is implemented.
- Start distribution with a versioned npm package exposing `continuity`; a
  self-contained executable is a later concern.

Do not scaffold empty target packages, speculative adapters, or placeholders
that suggest unsupported runtime capability.

## State and observability contract

Reviewed Git-portable configuration and an immutable accepted-event ledger are
authoritative. The local read model is rebuildable and disposable behind a
storage port. Raw logs and content-addressed evidence remain optional/local
until explicitly retained or exported.

Keep three planes distinct:

- product truth: required accepted events, Decisions, transitions, effects,
  Checks, and Proof;
- operational telemetry: correlated traces, logs, metrics, timings, retries,
  boundaries, and typed failures; and
- explanation/diagnostics: sanitized structured reasons, inputs, versions,
  actions, effects, evidence, and correlations.

Failure to persist required product truth fails a transition closed. Failure to
retain or export optional telemetry never changes a Run outcome.

Presentation verbosity (`quiet`, `normal`, `detailed`, `diagnostic`) and capture
policy (`minimal`, `standard`, time-bounded `diagnostic`) are independent.
Neither changes required truth; verbosity never changes execution or capture.

Use OpenTelemetry APIs/semantic conventions and W3C Trace Context-compatible
propagation when runtime instrumentation begins. Define a small allowlisted
Continuity semantic convention rather than ad hoc attributes. Remote OTLP export
is optional and disabled by default; local inspection must be complete without
a Collector.

Never request or store hidden chain-of-thought. Raw prompts/responses, secrets,
PII, and source contents are excluded by default. Diagnostic exceptions require
explicit allowlists, redaction, bounded payloads, retention and expiry, plus a
sanitized preview before export.

## Consumer and evidence boundaries

`~/WebstormProjects/continuity-lab` is **read-only evidence**. Do not modify
it. Do not copy its governance, migration state, Skills, consumer policy, or
domain architecture into Continuity. Targeted fact checks are permitted when
the active task requires evidence.

`~/WebstormProjects/nestfolio` is an **owner-authorized testbed** (Fabio,
live request, 2026-07-25; recorded in ADR-0019). It is his own single-author,
experimental, never-deployed project, and it may be modified when a change
serves Continuity's development. The bounds: each increment's phase section
names the exact scope of any modification, and outside that scope the
repository is treated exactly as read-only evidence; changes are minimal and
consumer-plausible, committed locally in Nestfolio's own tree; and publishing
there follows the same standing grant and the same reserved acts as everywhere
else — see "Working method" below, which is the one place that rule is stated.
(Until 2026-07-30 this sentence said that pushing, tagging, or opening a pull
request there required Fabio's explicit request "exactly as it does here". The
second half was right and the first was two days out of date: the grant was
revised on 2026-07-28 and increment 30 acted on it.) The same copy rules hold
either way: nothing beyond
git-tracked bytes at HEAD is ever consumed as evidence, and no path into
either repository is ever encoded in this repository's files. This
authorization is for a development session acting as Nestfolio's authorized
contributor — Continuity-the-product still never mutates any working tree.

Preserve the existing untracked `.idea/` directory. Keep it ignored and never
delete or modify it.

Consumer integration tests must copy a fixture into a dedicated temporary
directory, initialize a separate Git repository, and install packed public
Continuity artifacts. Consumers must not import private workspace packages,
depend on Nx, or reach into monorepo paths.

## Working method

Until self-hosting can carry this work, development follows the two-session
loop defined in `docs/engineering/development-loop.md`: design sessions
produce implementation handoffs under `~/continuity-handoffs/`, and
implementation sessions own every repository mutation. (Adopted 2026-07-22 by
product decision.)

That document's **"Standing decisions"** section is binding and is read with
this contract, not after it. In short: ask Fabio only about a feature or an
architectural choice that changes what the product does; spending is
authorized in advance and is never asked for again; the owner-fireable
deferral triggers (§7 entries 2, 4, 6, 7, 11 and 12) are **fired**, with the
destination and build order recorded there. **Publishing is authorized in
advance within stated bounds** (revised 2026-07-28): on repositories Fabio owns,
a session may push a branch under the `continuity/` namespace, open a pull
request, and create an issue carrying an ask that is genuinely his. Pushing
`main` or any default or protected branch, tagging, any provider write beyond
those three, anything on a repository he does not own, and **publishing this
repository** each still require his explicit request every time. The product's
own human floor is untouched by any of it. (Adopted 2026-07-28 by product
decision; publishing clause revised the same day.)

**This paragraph is the only statement of that rule in this contract**, and the
authority behind it is `development-loop.md` §2's "Publishing, revised
2026-07-28", which carries the owner's own words. Two sentences elsewhere in this
file contradicted it until 2026-07-30 and were corrected then, without changing
the grant: a stale clause in the Nestfolio paragraph above, and an unconditional
prohibition below. A **phase section may narrow this grant and never widen it** —
the consolidation program narrows it to nothing, which is a scope choice and not
a revision.

Before editing:

1. Read this contract and the directly relevant product/architecture drafts in
   full.
2. Inspect repository status and existing files. Treat unrelated changes as
   user-owned and preserve them.
3. Confirm the active phase from the phase section and make the smallest plan
   that completes the requested outcome.
4. Resolve target paths explicitly before any destructive action.

While editing:

- keep changes focused and avoid opportunistic refactors;
- prefer existing scripts, conventions, fixtures, and components;
- keep public language aligned with the concept model;
- label fixture/demo behavior visibly;
- do not expose secrets or private reasoning in source, fixtures, screenshots,
  logs, or command output; and
- update relevant review documentation when a product-facing assumption changes.

Do not delete, overwrite, or rewrite user work to make validation pass. Never
use destructive repository commands such as `git reset --hard`.

Do not create a commit, tag, release, pull request, or push unless the standing
publishing grant above covers it, the human explicitly requests it, or the
current phase section authorizes it. **Tagging, releasing, pushing a default or
protected branch, and publishing this repository are outside that grant and
always require an explicit human request**, whatever the phase section says about
local commits. (Until 2026-07-30 this paragraph made the same demand of every
push and every pull request. That sentence predated the 2026-07-28 revision and
had become dead text a literal-minded session could still obey; the grant is
stated once, above.)

## Verification and reporting

Run checks proportional to the change; the current phase section defines the
expected set for a complete checkpoint.

If a check cannot run, report the exact reason and distinguish it from a passing
result. Do not weaken checks, silence failures, or claim fresh-install behavior
without performing it.

At handoff, summarize changed files, noteworthy decisions, remaining review
questions, the state of any external change (commit, tag, push), and exactly one
recommended next operation.

---

## Current phase: Runtime increment 31 — the consolidation program is complete and awaiting acceptance

**Replaced wholesale when a human opens the next phase.**

**Phase decision record: ADR-0053.** That line is machine-read: the self-hosting
facts resolve the ADR that records this phase from it, and require that ADR to be
present, at status `Proposed`, to name the increment this heading names, to be the
**newest** ADR in `docs/decisions/`, and to have a row in the active index. It
replaced an arithmetic that had stopped failing (ADR-0053 D-B). A session that
opens the next phase moves this line with the heading, or the lane goes red.

### Where the work stands

**The consolidation program `C00`–`C14` is complete on its branches**, and
[`consolidation-program.md`](consolidation-program.md) §2 carries every session's
state and accepted commit. `C14` audited the whole against the code:
[`docs/review/2026-07-31-consolidation-closing-audit.md`](../review/2026-07-31-consolidation-closing-audit.md)
is the evidence and **ADR-0053** is the decision. Eighteen of the nineteen audit
gates hold against executed commands and their exit codes; the nineteenth failed
on four false statements in maintained records, all corrected in `C14`'s own
commits and two of them turned into checkable claims.

**It is accepted, and the queue is open** (2026-07-31). The owner **delegated
the acceptance decision**, asking for it to be settled by verifying the
whole-program diff `5920a27..17e811c` against the prompt that commissioned the
refactoring rather than by his own reading. That verification is the audit
document's §9 — the prompt's three requirements, the plan's seven closing
promises, its nine preservation guarantees and its "does not claim" list, one at
a time — and the decision, with four named residues it does not absorb, is
ADR-0053 D-M. **ADR-0039 through ADR-0052 are `Accepted`.** ADR-0053 stays
`Proposed` because it records **this** phase: a phase's own record is marked
`Accepted` by the session that replaces the phase section, which is the next one.
**ADR-0038 is untouched and stays `Proposed`** — increment 30 lies before this
diff and its closing report was never accepted, which ADR-0053 D-C states.

**So this heading names runtime increment 31, and the next thing that happens is
its design session.** That session replaces this phase section wholesale, writes
increment 31's own ADR at `Proposed`, marks ADR-0053 `Accepted`, and produces the
implementation handoff. Its brief is `~/continuity-handoffs/inc31-design.md`,
**regenerated on 2026-07-31 from the accepted consolidated commit**. The
pre-consolidation brief of the same name is archived beside it as
`inc31-design.pre-consolidation.md` and keeps its recorded digest, SHA-256
`2cc7291a…a3c62bff`: it is evidence, and it is **never executed unchanged**.

**The one-session consolidation cadence has expired**, as ADR-0039 D-B said it
would. Runtime increment 31 returns to the two-session loop
[`development-loop.md`](development-loop.md) defines — a design session that
produces an implementation handoff, an implementation session that owns every
repository mutation — unless the owner decides otherwise.

### The wide look is owner-triggered, and that is a decision

Asked on 2026-07-31 whether to adopt a standing review cadence — one
whole-repository review every _N_ increments, run whether or not anything
triggered it — the owner **declined to formalize one** and said he will ask for a
review himself from time to time. **Recorded rather than left implicit** (ADR-0053
D-M): there is no scheduled review, the wide look stays owner-triggered, and no
session may infer one, arm one, or treat its absence as an oversight. The
consolidated review of 2026-07-30 is what one looks like when he asks.

The other two process proposals stay **unadopted**: there is no same-increment
correction slot, and there is no rule-retirement path — so guards, wording rules
and deferral entries still only accumulate, and
[`deferral-and-build-order-status.md` §4](deferral-and-build-order-status.md)
is where that is visible.

### Authorized in this phase

- **the increment-31 design session**, under the two-session loop: it reads
  `~/continuity-handoffs/inc31-design.md`, replaces this phase section wholesale,
  writes increment 31's ADR at `Proposed`, marks ADR-0053 `Accepted`, and produces
  the implementation handoff. It selects the increment's subject with the owner
  and implements nothing;
- **reading, reviewing and reporting**: answering questions about the program,
  reproducing any of the audit's measurements, and re-running any lane;
- **local commits only**, on the branch the design session names.

Until that session runs, **nothing that changes the product** is authorized: no
feature, no contract move, no schema, no executor, no CLI verb, no reason code.

### Not authorized in this phase

- **no provider write of any kind** — no push, no pull request, no issue creation
  or mutation, no merge, no tag, no release, no comment, review, label or delete.
  The standing publishing grant in "Working method" is **not withdrawn**; this
  phase does not exercise it, and a session that needs to must carry the owner's
  explicit authorization in its own handoff;
- **this repository is not published.** Its branch keeps no upstream and no tag at
  its head, and a self-hosting fact checks it;
- **no unattended schedule.** None is armed; none is armed here;
- **nothing further admitted from the deferral ledger, nothing removed from it,
  and no trigger's wording rewritten**;
- **no ADR rewritten.** ADRs are appended to with dated notes; status lives in
  [`../decisions/README.md`](../decisions/README.md);
- **no assertion deleted and no proof weakened.** Assertion counts are
  non-decreasing; a scenario's semantics move only through output-equivalent
  porting, and a new scenario enters through the declarative engine (guard 19);
- **no report presenting an invariant as exercised** because the code looks close
  to it.

### Expected verification set for a complete checkpoint

`pnpm verify` is `format:check → lint → typecheck → build → test`, and `test` is
**the eight lanes, in order, composed with `&&`** so the chain stops at the lane
that failed and names it. Each lane is one `package.json` script, each has an
owner sentence in [`tools/lanes/lanes.mjs`](../../tools/lanes/lanes.mjs), and each
runs exactly the test files that manifest gives it (ADR-0052).

1. `pnpm install --frozen-lockfile`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck` — it executes the type-level fixtures too: a
   `@ts-expect-error` that stops erroring fails here
5. `pnpm build`
6. `pnpm lane:1-product` — product correctness
7. `pnpm lane:2-contracts` — public contract compatibility and historical
   decoding; **`pnpm contracts:check` is its first step and reports no version
   move** unless the session's ADR says which one and why
8. `pnpm lane:3-faults` — deterministic concurrency and crash behaviour; its
   membership is the consolidation program's §6 matrices, one owner per matrix
9. `pnpm lane:4-consumer` — packed-consumer behaviour; `pnpm test:consumer`
   assertion count **non-decreasing**, and `pnpm test:runner-arc` seven branches
10. `pnpm lane:5-studio` — Studio and browser; the file-mode Playwright config
    still has **no `webServer`**
11. `pnpm lane:6-self-host` — self-host record integrity; **eleven self-hosting
    facts**, which is the number of completion conditions the latest committed
    increment Case declares, and every one of its named assertions is one this
    lane publishes. **Commit before running it**: one fact is "nothing outside
    `.continuity` is uncommitted in the working tree"
12. `pnpm lane:7-compliance` — process and branch compliance; `pnpm guards` —
    **nineteen** guards, guard 1 at **zero** exceptions
13. `pnpm lane:8-demo` — demo narration; scenarios A–Y, **twenty-five** endings
14. report the exact commands and their **exit codes**, each lane's on its own,
    plus `git status --short`, the branch, and what was and was not pushed

Steps 2–13 are `pnpm verify`, and it stays hermetic in the sense that matters:
zero external network requests, loopback only. **Verify by exit code, never by
grepping output.** `test:live`, `test:real-consumer` and `poll:real-tracker` are
not part of it.

**A closing report that gives one aggregate green has thrown away what the lanes
are for.** Report each lane separately, and when a lane is slower or noisier than
it was, say so — the program's own record already carries one metric that got
worse and says why (ADR-0052 D-J).

**Two standing self-host facts every session keeps true**, both asserted by
`tools/self-host/increment-facts.test.ts`: this heading still matches
`## Current phase: Runtime increment <N>` and the phase decision record above
resolves to the newest, indexed, `Proposed` ADR naming that same `N`; and nothing
outside `.continuity/` is uncommitted when the lane runs.

### Invariants this phase exercises, and what it does not

State this plainly in every report.

**This phase exercises none of them.** It changes no behaviour, so it
demonstrates no invariant. Saying so is the honest report, not an omission.

What the program left true, and what it did not:

- **invariant 5 holds for the principal delegated-and-publishing flow** since
  2026-07-31, closed by implementing rather than by weakening (`C07`, `C09`).
  What still refuses, by name: a delegation step whose record names no candidate;
- **invariant 8's change half** was exercised once, on this repository, when
  `C13` re-accepted its own Project Profile as a rescan — the program's only
  append to the committed ledger;
- **invariant 7 is still never demonstrated.** No producer of feedback Signals
  exists, deferral entry 19's trigger has not fired, and it is not
  owner-fireable. **No report may present it as exercised.**

### Recommended next operation

The program is accepted and the queue is open. The next operation is the
increment-31 **design** session, under the restored two-session loop:

```text
Run ~/continuity-handoffs/inc31-design.md
```

The named work waiting for it is in ADR-0053 D-F, and the correctness one is
first: `submitAgentAnswer` takes the writer lock without `withWriteSession`, so
it sweeps no abandoned Run and collects nothing — open since `C03`, declined by
four sessions with reasons.
