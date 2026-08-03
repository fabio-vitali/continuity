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
those three, and anything on a repository he does not own each still require
his explicit request every time. The product's own human floor is untouched by
any of it. (Adopted 2026-07-28 by product decision; publishing clause revised
the same day. Until 2026-08-01 this sentence also reserved **publishing this
repository** as a whole; the owner extended the grant that day, and this
repository is now covered by the same bounds as any repository he owns — the
authority is `development-loop.md` §2, which carries the dated revision, and
the record is ADR-0054 D-D.)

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
current phase section authorizes it. **Tagging, releasing, and pushing a default
or protected branch are outside that grant and always require an explicit human
request**, whatever the phase section says about local commits. (Until
2026-07-30 this paragraph made the same demand of every push and every pull
request. That sentence predated the 2026-07-28 revision and had become dead
text a literal-minded session could still obey; the grant is stated once,
above. Until 2026-08-01 it also placed "publishing this repository" outside the
grant; the owner's extension of that day — recorded in `development-loop.md`
§2 and ADR-0054 D-D — brought this repository inside the same bounds.)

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

## Current phase: Runtime increment 37 — the Procedure a Case's first Run is meant to use

**Replaced wholesale when a human opens the next phase.**

**Phase decision record: ADR-0060.** That line is machine-read: the self-hosting
facts resolve the ADR that records this phase from it, and require that ADR to be
present, at status `Proposed`, to name the increment this heading names, to be the
**newest** ADR in `docs/decisions/`, and to have a row in the active index. It
replaced an arithmetic that had stopped failing (ADR-0053 D-B). A session that
opens the next phase moves this line with the heading, or the lane goes red.

### What this increment is

**A Case's committed proposal may name the Procedure its first Run is meant to
use, and the served page may then start that first Run** (ADR-0060). One
optional, human-authored field; no inference anywhere; no new act, command,
route, verb or port.

**The move is increment 33's, performed a second time.** ADR-0033 cut Signal
recording from the served page **structurally** — the page would be constructing
a domain payload — and increment 33 **satisfied the cut rather than excepting
it**: the ask went into a committed envelope file and the page sent only its
identity. ADR-0057 D-C bounded a Case's first Run for the same structural reason
— _"a page that offered a Procedure choice would originate the act's substance in
the browser"_ — and this increment satisfies that bound the same way: the choice
goes into the committed Case proposal a person authors and a person accepts, and
the page still offers no choice at all. **The reason for the bound is met, not
waived.** ADR-0057 D-C named this exact cure and deferred it to "its own decision
on its own day"; this is that day.

**The field** (D-B). `intended_procedure`, optional, on the Case proposal and on
the Case: a `procedure_id` and a `version`, both required when the object is
present, reusing the same two `common.schema.json` definitions
`completion_conditions[].checks[]` already reuses. **No `id@version` string, no
new string grammar, and no digest** — a digest would make it a pin, and it is not
one. It sits beside `intended_outcome` and carries the same register: an
intention a person wrote down and a person accepted.

**The rule the derivation follows, in one sentence** (D-C): _the authored
intention proposes the first attempt only until the record has a fact of its
own._ Every branch that has a Run keeps consulting the latest Run and nothing
else. So the field can never accumulate authority and can never contradict what
happened.

**Four states, and each has its own sentence** (D-D). The line is complete with
`act: 'run-start'` exactly when the Case names an intended Procedure, that
Procedure resolves here **and** is accepted at that exact version, and its
definition declares no `publish` step. Otherwise the line stays printed under
wording rule 14 and says which of the four it is in — none named, does not
resolve here, not accepted, or publishes. **None of them predicts what somebody
else's system would do.**

**The acceptance shows the target whole** (D-F): the Case panel, the acceptance
form and the proposal-awaiting-opening panel each show the intended Procedure's
id, version, resolution, acceptance, `mutating` and steps by executor. And one
load-bearing sentence: accepting a Case that names a publishing Procedure
**grants no publish**.

**Which Decision authorises the pairing** (D-G): the Case's acceptance Decision,
and no other. The floor moves in neither direction; what changes is that the
pairing is visible to the person recording the second Decision. The page proposes
a pairing derived from an **accepted intention** where it used to derive one from
a **fact** — the Procedure the latest Run happened to use — and the new source is
the better-grounded of the two.

**The increment's own paperwork travels through Continuity**, as every arc
increment's does: one Signal from a committed envelope, fingerprint
`continuity:increment:37`, recorded from the served page; the Brief accepted; the
Case opened and accepted **from the served page**, its proposal naming the
Procedure its first Run is meant to use; the ledger-shape claims pre-stated
before each Run and restored after.

**The real acts, in order.** The increment-37 Case's **first Run, started from
the served page** — after the acceptance the page must show a control, not a
template, and that is the increment's proof on its own record — then a local
fast-forward of `main`, then one delegated, publishing Run carrying a minimal
Studio slice from the owner's own standing direction.

### What does not move — and a third contract move stops the session

- **exactly two contract moves, both purely additive**: event envelope
  `0.12.0 → 0.13.0` (the new optional object is reachable from
  `envelope_case_opened`, which is version-ranged) and case inspection
  `0.1.0 → 0.2.0` (a `const` that moves because the document's shape does).
  `pnpm contracts:check` reports exactly these two, and the contract-version
  table moves exactly two rows. **A third move of any kind is a design-level
  conflict and the session stops**;
- **no new public noun, CLI verb, event kind, Decision kind, reason code, exit
  code, application command, application query, port method, or route.**
  `startRunCommand` is unchanged and `/run/start`'s four-field allowlist already
  carries what a first Run needs;
- **guards stay nineteen.** Nothing new is reached from the served surface — it
  has reached `startRunCommand` since increment 34 — so guard 16's claim sentence
  does not move and its import allowlist does not grow;
- **wording rules stay nineteen.** Rules **13** and **14** are amended **in
  place**, each with the amendment's reason inside the rule;
- **nothing enters or leaves the deferral ledger, and no trigger's wording is
  rewritten.** What is lifted is a deliberate bound ADR-0057 D-C recorded with
  its own cure, not a deferred mechanism with a trigger.

### Authorized in this phase

- **the increment-37 implementation session**, under the two-session loop, per
  `~/continuity-handoffs/inc37-implement.md`: the field and its fail-first proof;
  the command that carries it; the derivation and its four sentences; the
  endpoint's fresh re-derivation; the surface; the documentation currency; the
  scenario; the paperwork and the real acts;
- **two provider writes, and only these**: one candidate branch under
  `continuity/` and one pull request, on this repository;
- **a local fast-forward of `main`** to the increment head before the delegated
  Run, so the pull request has a base the provider holds. It publishes nothing;
- **the correction slot** (development-loop.md §"Standing decisions" 5.2), under
  its four bounds, reported under its own heading;
- **reading, reviewing and reporting**: reproducing any measurement, re-running
  any lane;
- **local commits** on `runtime/increment-37-the-procedure-a-first-run-is-meant-to-use`.

### Not authorized in this phase

- **no publish from the page, ever.** ADR-0057 D-C's refusal stands verbatim: a
  Run whose resolved plan publishes is refused from the served surface by name,
  before any lock, whatever the grant's standing. If the work finds itself
  wanting an exception, that is the unfired publish-grant trigger and it goes to
  Fabio as a question;
- **no inference of any kind.** The field is written or it is absent. Nothing is
  defaulted, guessed from the Case's Checks, copied from a similar Case, or
  filled in because exactly one Procedure happens to exist;
- **no `--procedure` flag on `case open`'s single-condition flag form.** The
  intention is authored in a reviewed, committed file or not at all;
- **no validation of the reference at open time beyond its shape.** Opening is
  authorship; the derivation is the gate, not the command;
- **no provider write beyond the two named above.** Pushing the increment branch
  or `main`, tagging, merging, commenting, labelling, deleting a branch, and any
  repository Fabio does not own each need his explicit request every time. The
  merge of any pull request is his;
- **the increment branch and `main` are never pushed.** The branch keeps no
  upstream and no tag at its head, and a self-hosting fact checks it;
- **no third contract move** — any move beyond the two named above stops the
  session;
- **no base-branch work.** ADR-0059 is settled; ADR-0036 D-A cut 1 stays cut with
  no trigger;
- **no binding selection, no publish grant from the page, no live updates** —
  each keeps its own trigger;
- **Nestfolio is not touched.** This increment names no modification scope there,
  so the repository is read-only evidence;
- **no unattended schedule**, and no timer installed anywhere;
- **no enforcement of a worker's model, and no verification of what ran**;
- **no ADR rewritten.** ADRs are appended to with dated notes; status lives in
  [`../decisions/README.md`](../decisions/README.md);
- **no assertion deleted and no proof weakened.** Assertion counts are
  non-decreasing; a new scenario enters through the declarative engine (guard 19);
- **no report presenting an invariant as exercised** because the code looks
  close to it.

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
   decoding; **`pnpm contracts:check` is its first step**, and it reports
   **exactly two moves**: event envelope `0.13.0`, case inspection `0.2.0`. Any
   third move is a design-level conflict
8. `pnpm lane:3-faults` — deterministic concurrency and crash behaviour
9. `pnpm lane:4-consumer` — packed-consumer behaviour; `pnpm test:consumer`
   assertion count **non-decreasing**, and `pnpm test:runner-arc`'s branch count
   reported, with any move from seven said and explained
10. `pnpm lane:5-studio` — Studio and browser; the file-mode Playwright config
    still has **no `webServer`**, and the file-mode page still has **no form for
    any act the served mode offers**
11. `pnpm lane:6-self-host` — self-host record integrity; the facts count is the
    number of completion conditions the increment-37 Case declares, and if a
    session declares a different number from increment 36's eleven the lane's
    count is the number it declared. **Commit before running it**: one fact is
    "nothing outside `.continuity` is uncommitted in the working tree"
12. `pnpm lane:7-compliance` — process and branch compliance; `pnpm guards` —
    **nineteen** guards, guard 1 at **zero** exceptions
13. `pnpm lane:8-demo` — demo narration; endings move only if a scenario earns
    it, recorded either way
14. report the exact commands and their **exit codes**, each lane's on its own,
    plus `git status --short`, the branch, and what was and was not pushed

Steps 2–13 are `pnpm verify`, and it stays hermetic in the sense that matters:
zero external network requests, loopback only. **Verify by exit code, never by
grepping output.** `test:live`, `test:real-consumer` and `poll:real-tracker` are
not part of it.

**A closing report that gives one aggregate green has thrown away what the lanes
are for.** Report each lane separately, and when a lane is slower or noisier than
it was, say so.

**Two standing self-host facts every session keeps true**, both asserted by
`tools/self-host/increment-facts.test.ts`: this heading still matches
`## Current phase: Runtime increment <N>` and the phase decision record above
resolves to the newest, indexed, `Proposed` ADR naming that same `N`; and nothing
outside `.continuity/` is uncommitted when the lane runs.

### Invariants this phase exercises, and what it does not

State this plainly in every report.

**Invariant 4 is unmoved and is the one to be careful about.** The Case's
acceptance Decision is what authorises the pairing; the page grants nothing and
spends nothing; a publishing Run is still refused from that surface by name.
**Invariant 2** structurally on the endpoint: it can only echo an act the record
proposed. **Invariant 6** is unchanged and load-bearing — the declared Checks
decide, and a Case's intended Procedure decides nothing about them. **Invariants
1 and 3** through the paperwork. **Invariant 5** is exercised only if a real act
produces a continuation; the planned acts do not, so a report says so rather than
implying it. **Invariant 8 is not exercised** unless a Profile move proves
needed; `rescan-proposes-no-change` stays green.

**Invariant 7 is not exercised and has never been demonstrated; no report may
present it as exercised.** Nothing in the product observes a merge, and entry
19's trigger is unfired and not owner-fireable. Pull requests **#1, #2 and #3**
are open on this repository and the merge of each is the owner's.

### Recommended next operation

The design is recorded and this session owns every repository mutation of the
increment, per the handoff:

```text
Run ~/continuity-handoffs/inc37-implement.md
```

The same line is safe to paste again if a session dies; the handoff carries the
resume rule.
