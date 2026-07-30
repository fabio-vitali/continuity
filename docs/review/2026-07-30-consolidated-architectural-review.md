# Continuity — Consolidated Architectural Review (increment 30)

> **Status:** dated evidence snapshot, entered into the repository unchanged by
> consolidation session `C00` (2026-07-30). It is the evidence base of the
> consolidation program recorded in
> [`docs/engineering/consolidation-program.md`](../engineering/consolidation-program.md)
> — advisory, never authoritative: where this review and a current repository
> document disagree, the repository document governs, and the disagreement is a
> defect one of them owns. It is not updated as the program executes; findings
> are closed in the program's status table, not by editing this file.
> `C00` re-verified its citations independently and recorded the corrections in
> [`2026-07-30-consolidation-baseline-inventory.md`](2026-07-30-consolidation-baseline-inventory.md).

> Baseline: branch `runtime/increment-30-the-pass-nobody-watched-start`, HEAD
> `5920a27` (Checkpoint 10, ADR-0038 completed), 38 ADRs, 790 ledger events.
> Read-only and advisory: no file was modified and no corrective command run.
> This document supersedes the two prior reviews of 2026-07-30 (`review-gpt.md`,
> `review-fable.md`); every finding below was independently re-verified against
> the working tree, and claims from either predecessor that failed verification
> were corrected or dropped. Findings are stated as verified fact with citations;
> interpretation and risk are marked as such.

## 1. Verdict

**The concern is founded — on two fronts with different characters — and the
correct response is bounded consolidation, not a rewrite.**

The question was whether isolated, session-by-session development fragmented the
architecture. The answer has two halves:

1. **The runtime core's static architecture did not fragment.** One pure
   transition authority, one schema authority with enforced non-drift, one
   append-only fail-closed ledger, digest-pinned review seams, retired concepts
   actually deleted. The increment discipline (guards, wording module, deferral
   ledger, executable version rules) demonstrably prevented the fragmentation the
   question worries about — where it was wired.
2. **Its dynamic seams, and everything the increment loop never looks at, did.**
   Confirmed correctness gaps exist at the core's concurrency and crash
   boundaries (Run authorization, publication recovery, read consistency), the
   principal flow cannot satisfy a stated invariant (resumability), and the
   periphery carries two compounding cost curves — a 12,365-line append-only
   scenario apparatus growing ~1,500 lines/day, and a documentation set whose
   currency depends entirely on whether an increment trigger forces a file open.

Both halves come from the same cause: attention in the two-session loop is
trigger-gated and locally judged. What a trigger names gets corrected with real
discipline; what no trigger names — cross-command consistency, crash windows,
the ladders' internal structure, untriggered documents, the process's own weight
— drifts monotonically. The gaps matter more now than a week ago because
unattended operation has begun (increment 30 ran Flow 1 from `launchd` and
opened PR #47 with nobody watching), which converts several latent windows into
operational exposure.

Preserve unchanged: the Case Engine, ledger format, projection model, public
vocabulary, human decision floor, and the closed extension stance.

## 2. What holds

Verified, and worth stating because the corrective plan must not damage it:

- **One transition mechanism.** Every mutation is a pure engine function applied
  in a short single-writer session; all reads replay one reducer. No second
  store or parallel write path exists.
- **One schema authority.** 47 JSON Schemas generate types and an inlined module
  with a drift check inside `pnpm verify`; historical event vocabulary is
  decodable but not writable (`PendingEventPayload` excludes it at compile time),
  and projection upcasts it in one place.
- **Fail-closed persistence.** The JSONL ledger schema-validates before writing,
  enforces `seq` contiguity, truncates only a torn tail, and refuses interior
  corruption (`packages/storage/src/ledger.ts:250-331`). The self-hosted ledger
  is clean: 595 transitions, 790 events, seq 1..790 contiguous, one digest-linked
  conversion seam.
- **Execution and verification are genuinely separate.** Completion is computed
  from declared Checks and Proof via one reused `assessCompletion`, not from
  command exit status — consistently, across engine, schemas, explanations, and
  Studio. This is the strongest system-wide concept in the repository.
- **Review-by-digest is real and reused.** Profiles, Procedures, Checks, and
  Briefs bind to digests re-verified on every load; drift refuses by name.
- **The publication surface is narrow.** Exactly two provider write operations,
  separate read/write credentials, no merge; the grant is derived from the
  ledger and stored nowhere; the gate re-reads the latest Decision at the moment
  of acting (`runs.ts:1160-1205`).
- **Surfaces converge.** Served Studio calls the same `acceptCaseCommand` as the
  CLI (`studio-server.ts:419`), deliberately narrower (no `--may-publish`), with
  authority re-derived from a fresh replay before the act.
- **Concepts get retired with proof.** The `capabilities` array, the Stage-0
  fixture Studio model, `case.blocked` on the write path, the sixteen-term
  glossary. The process is not additive at the concept level — only at the rule
  and scenario level (see §3.4).
- **The Signal path is consistent.** Manual submission and tracker polling
  converge on the same gateway (`signals.ts`, `tracker.ts`); the engine enforces
  that Signals carry no mutation authority; duplicates are recorded, not
  dropped.

## 3. Findings

Each finding: what is verified, why it matters, what response it needs.
Ordered by decision priority, not by discovery.

### 3.1 Correctness and authority

**R1. Run-start authority is read before the lock and not revalidated under it.**
`startRunCommand` reads the accepted Profile and the opening projection
locklessly (`runs.ts:513,520`), takes the Case's latest Decision from that read
(`:629`), and — inside the writer session — re-checks only the raced-Run guard,
Case existence, and resume state (`:668-691`) before writing the cached
`decisionId` and `profile.mode` into `run.started` (`:720,731`). The engine
verifies only that the cited Decision _exists_ (`engine.ts:398`), while
re-acceptance is explicitly supersession ("`run start` reads the last Decision"
— `cases.ts:255-259`). A concurrent Profile or Case acceptance can therefore
cross `run.started`: the Run cites a superseded Decision, or executes command
bindings from a Profile no longer current. The publish act is _not_ bypassed —
it re-derives the grant fresh at the moment of acting — so the exposure is
run-start authority and non-publish execution. Probability is low at one
operator and one machine and rises with every additional writer (Studio acts,
schedules, a second client). _Response:_ an internal resolved Run plan whose
authority-bearing inputs are revalidated (or the plan refused as stale) under
the writer session before `run.started`; the freshness rule stated once.

**R2. Publication is not recoverable, and the grant can be double-spent.**
The window is real and named: a crash between the provider accepting the push
(`runs.ts:1227`) and the step append (`:1336+`) leaves a branch (possibly a PR)
on GitHub, no observation in the ledger, and the grant reading standing
(`continuity-core-spec.md:1414-1418`). Two corrections to how this has been
discussed. First, _intent durability is not the gap_: the event schema argues —
correctly — that the reviewed Procedure, the Decision's grant, `run.started`,
and a ref name that is a pure function of the Run id make the intent durable
before the act, without an outbox (`event-run-step-completed.schema.json:271`).
Second, the missing pieces are precisely: a durable _observation_ (or its
absence) after interruption, a _reconciliation_ step that asks the provider what
exists under this Run's deterministic ref, and _grant consumption_ that does not
depend on the final local append — today a fresh Run gets a fresh ref, so the
`ls-remote` preflight cannot refuse it, and one human grant can yield two
branches and two PRs. The design's own mitigation (a resumed publishing Run
inherits the prior candidate ref) lives in build-order step 8, which is blocked.
Governance compounds this: deferral entry 6's trigger includes "or unattended
dispatch" (`core-spec:1138`), increment 30 dispatched unattended (ADR-0038
D-K, PR #47), and ADR-0038 never adjudicates entry 6 — plausibly because the
spec itself cites the trigger with that clause silently dropped
(`core-spec:1421-1422`). _Response:_ a publish-specific reconciliation
lifecycle (observe-by-ref on start-up or resume; grant consumption robust to
"provider acted, append failed"), an explicit adjudication of entry 6, and a
correction of the truncated citation. Not a generic effect broker.

**R3. The principal flow cannot satisfy the resumability invariant.**
Invariant 5 promises "one durable, resumable attempt"
(`agent-operating-contract.md:57`). The resume planner's rule is clean and
honest — a step is resumable exactly when everything a later step needs is on
the record — and it refuses delegation and publish by rule
(`resume-plan.ts:29-30`), because the delegated clone is destroyed and every
candidate carrier has been rejected. The gap is recorded, not hidden
(`development-loop.md:207-218`: "stated and none of it is built"), and the owner
has ruled resume must eventually cover it. Until then, delegated work is repeated
after interruption and the R2 mitigation is unavailable. _Response:_ decide the
durable carrier (a content-addressed Run artifact that is product truth without
exposing an untrusted ref in the consumer repository) — or narrow invariant 5
by explicit owner decision. This is a decision blocked on a decision, not on
effort; it should stop being implicit.

**R4. The read model has no command-scoped snapshot, and reads can write.**
Every query runs both `requireAcceptedProfile` and `readState`, each a full
uncached replay of the ledger (`context.ts:122,291`; `ledger.ts:227-231`).
`buildStudioSnapshot` fans out to four list queries plus one inspect/explain per
Signal, Case, and Run (`studio.ts:922-986`): on this repository that is ~164
full replays of a 790-event ledger per snapshot, repeated inside the served
accept POST before it acts (`studio-server.ts:395-414`). Because the writer lock
is released between Run steps, the queries can observe different ledger
versions, and the snapshot can mix them; the untyped composer substitutes empty
defaults on missing fields (`studio.ts:81-124`), masking disagreement. One
defect is already visible: `event_count` is documented and rendered as
"recorded transitions" (`studio-snapshot.ts:35`; `App.tsx:56`) but supplied as
`state.events.length` — the page says 790 where the ledger holds 595 lines (195
lines carry two events; ADR-0033:605 repeats the error). Separately,
`requireAcceptedProfile` can write `profile.json` on a read-only path without
the writer lock; its own comment calls it "a real hole" (`context.ts:105-109`,
write at `:146`), and the Studio port-surface test cannot catch it because it
allowlists the `profiles` port without distinguishing read from write
(`studio.test.ts:392`). _Response:_ one immutable, command-scoped read session
(one validated Profile + one projection) with queries as typed derivations over
it; Profile repair moved to an explicit locked path; `event_count` corrected.

**R5. Capability boundaries are lexical where they claim to be structural.**
Individual port interfaces are genuinely anti-capability-shaped (the tracker
port has one read method; the publication port declares exactly two writes; the
brief source has no write "and nowhere for one to be added"). But the aggregate
is not: `ApplicationPorts` has 23 members (`ports.ts:769-817`), 31 application
entry points receive it whole, and no `Pick`/`Omit` narrowing exists anywhere in
the repository. `pollTracker`'s claim that propose-only is "structural" because
the module cannot _import_ Case/Run commands (`tracker.ts:11-16`) is a claim
about imports, not capability — `ports.publication.pushCandidate` is reachable
in its body with no new import, and guard 13 is a four-string import denylist
(`check-boundaries.mjs:182`). Guard 16's braced-named-import regex is blind to
namespace and dynamic imports (`:892-904`). Present code does not misuse any of
this; the stated enforcement property is simply not the property that holds.
_Response:_ capability-shaped services at the effect-sensitive surfaces (poll:
tracker observation + Signal ingress; Studio: a read service + one accept
service), retiring the corresponding guards; lexical guards remain only for
what types cannot express.

**R6. Execution semantics are spread, and the seams are drifting apart.**
`startRunCommand` is a ~1,250-line function (of a 1,797-line file) with all
five executor branches inline and eight mutable predecessor-state variables;
publish-conditioned candidate creation lives inside the delegation branch
(`runs.ts:1013-1024` — a deliberate temporal coupling, but hand-threaded).
Acceptance validates bindings, publish rules, and two dataflow rules, but not
the rest of the step dataflow: an accepted, schema-valid Procedure can pass
preflight and then fail mid-run because an inference step has no preceding
command (`:1423-1427`) or a Check lacks its predecessor (`:1560-1572`) — and
those refusals throw `UsageError` rather than failing the Run closed, so the
ledger keeps a started Run with no failure event, left `pending` until swept
`interrupted`. `CheckEvaluationRequest` is an optional-field bag with `report`
defaulted to `''`, so an evaluator cannot distinguish "empty output" from "no
command ran" (`ports.ts:599-640`). Downstream, typed publication facts are
rendered to labelled prose and reparsed by string prefix (`queries.ts:485-513`;
`studio.ts:825-838` — bounded to display fidelity, since `confirmed` is derived
from ledger state, but lossy under truncation). Most seriously: Studio
reimplements resumability with an _inverted_ rule — resume-plan is an allowlist
(`resume-plan.ts:54`), Studio a delegation/publish denylist
(`studio.ts:732-766`) with a different answer-count rule — so the next executor
added would be refused by one and offered by the other. _Response:_ compile
accepted Procedures into one closed internal execution plan (dependencies,
resolved definitions, effect class, typed evidence, resume disposition) with
dataflow validated at acceptance; typed per-executor step handlers behind it;
mid-run structural refusals routed through `failRun`; a versioned explanation
shape with discriminated step details; Studio consuming resume-plan instead of
reimplementing it. Sequenced after V1 (below) — the ladders are the regression
net this surgery needs.

### 3.2 The validation apparatus

**V1. The scenario ladders are the binding constraint on future work.**
`tools/demo/run-demo.mjs` (5,415 lines) and
`tools/consumer-test/run-consumer-test.mjs` (6,950) total 12,365 lines — plus a
2,256-line harness and a third in-verify orchestrator (`prove-arc.mjs`). Growth
measured from git history: 484 lines (2026-07-22) → 12,365 (2026-07-30), ~1,485
lines/day; increment 30 — which added no product mechanism — appended 761 lines.
Roughly 43 bespoke scenario functions sit beside 8 table-driven ones; the
bespoke ones reuse harness primitives heavily (143 exports), so this is
divergence of _structure_, not wholesale copy-paste — every increment writes its
behavior twice (narration and assertion) in bespoke form. ADR-0038 requires
prior scenarios byte-untouched (`:1112-1113`; measured: 761 insertions, 5
deletions), so the apparatus is append-only by convention: deletion and
refactoring threaten scenario _shape_, not behavior, which makes all other
consolidation expensive. Both ladders run in full inside mandatory
`pnpm verify`. _Response:_ one declarative scenario engine (drive sequence,
expected exits, ledger deltas) with two output modes; new scenarios on it first,
old ones ported under output-equivalence; assertion counts non-decreasing.

**V2. Test lanes overlap in one specific place.** The 29
`packages/**/*.test.ts` files run twice per verify — once under path-scoped nx
targets (`pnpm test`), once under `test:tap` (`vitest run … packages tools`).
`tools/` tests run once (tap only), `apps/` once (nx only); `tools/` is not in
`pnpm test` at all. The duplication is real but narrower than previously
described. _Response:_ separate lanes (product / contracts / consumer /
self-host / process / narration) so nothing runs twice and repository-process
assertions stop presenting as low-level product correctness.

**V3. The property model no longer represents the current transition space.**
The "any reachable state" property drives 12 fixed attempt shapes
(`transitions.property.test.ts:38-97`); every event is stamped schema version
`0.1.0` (`:123`) although `signal.captured` first exists in envelope 0.4.0 — a
combination no real ledger ever contained; the supersession scenario asserts an
idempotency ceiling (the duplicate acceptance throws) and never exercises a
genuine supersession. The file is honest about being "four fast, meaningful
properties," but the honest description and the property names have drifted
apart. _Response:_ generate events through the canonical encoder at current
versions; add distinct-ID supersession sequences.

**V4. The headline integrity property does not travel with the product.**
The shipped ledger has no per-event or per-append hash chain — the only digest
is the one-time conversion header, and the file says so (`ledger.ts:26-27`).
Append-only-across-history is proven only by repository tooling: the
40-git-spawn revision walk (`records.test.ts`, self-only, growth already
acknowledged with a raised timeout) and the harness's byte-prefix continuation
proof (tools-side, exercised against consumer fixtures and the real runner, but
not shipped). A consumer's rewritten ledger history is undetectable by anything
in the shipped package. Artifact digests (profile/procedure/brief) do detect
rewritten _artifacts_; the ledger itself is the unprotected surface.
_Response:_ ship a `verify-history` capability (the byte-prefix rule as a
product command usable in any consumer clone). A hash chain touches the
envelope and should be its own recorded decision, not a side effect.

### 3.3 Documentation and governance

**D1. Documentation currency is governed by loop-wiring, not importance.**
Trigger-wired surfaces are current to increment 30; untriggered surfaces make
checkably false claims: `README.md:574` claims eight Signals/Cases/Runs against
a measured 30 distinct Signal identities, 32 Cases, 30 Runs (its narrative stops
at increment 8); `target-architecture.md:117-121` pins semconv 0.2.0 against
shipped 0.4.0 (`semconv.ts:16`) and is internally inconsistent about it;
`concept-model.md` contains zero occurrences of "inference" fourteen increments
after the rename (four stale `agent`-step uses); all nine diagram files are
frozen at the initial commit `1000d7f` and depict an MCP surface that does not
exist (the Signal Gateway and Inbox they depict _do_ exist in code — the
diagrams' sin is staleness, not pure fiction); `runtime/src/index.ts:2-3` says
"three typed executors" where five ship; `contracts/README.md:7` describes a
fixture model its own entry point says was retired. The repository whose product
is trustworthy records makes false statements about its own ledger.
_Response:_ every doc surface either names the trigger that forces it open, is
updated, or is demoted to a dated snapshot; a guard-style check for the
enumerable claims (counts, versions).

**D2. No single artifact states the accepted current architecture.** All four
principal documents remain Review Drafts (two amended under the banner); the
core spec and target architecture split jurisdiction (ADR-0025 D-N) without
either superseding the other — ADR-0023 already warned two overlapping targets
are "one document too many the moment either becomes the plan of record"
(`0023:679-682`); the ADRs carry the real implementation record; the phase
section is 61.6% of the operating contract (lines 243–630); binding handoff
state lives outside the repository at `~/continuity-handoffs/`. Reconstructing
what exists requires reading thirty-eight ADRs. _Response:_ one accepted
implemented-architecture baseline; an active/superseded ADR index (ADRs stay
immutable — the index carries status); handoff state in-repo or the phase
section fully self-contained.

**D3. The development permissions contradict themselves at three sites.**
Bounded branch/PR publishing is pre-authorized (revised 2026-07-28,
`agent-operating-contract.md:190-197`), while the same section's later text
says pushes and PRs "always require an explicit human request" (`:223-226`),
a third stale site survives in the Nestfolio clause (`:161-163`), and
`development-loop.md:353-355` repeats the obsolete rule while its own §87-97
narrates the revision. The grant is operative (increment 30 opened PR #47
unattended); the prohibitions are dead text that a literal-minded session could
still obey. _Response:_ delete the two stale sentences and align the dev-loop
line — a one-commit fix.

### 3.4 The process

**P1. Attention is trigger-gated; there is no endogenous wide look.** Every
consolidation and process review on record was event-triggered, never
scheduled. What no increment names rots monotonically (D1, V1). **P2.
Correction lag is institutionalized at one increment:** findings from real acts
are answered by the next increment's full two-session cycle; there is no
same-increment slot for small corrections. **P3. The process surface only
accretes.** 18 guards, 18 wording rules, 20 deferral entries — no rule ever
retired, even the falsified FORBIDDEN_CLAIMS property, which received a
29-line retraction comment and a test pinning the falsity with the list
unchanged (`studio-wording.ts:242-270`) — while concepts _do_ retire with
proof; that asymmetry is the accretion engine. Each increment's design is
maintained in triplicate (handoff, phase section, ~1,000-line ADR; ADR-0038 is
1,174 lines against ADR-0001's 110, for an increment that added no mechanism —
though what it records is a real act's evidence, which is what it should
record). **P4. Refusals and wording are governed by emergence, not statement.**
Refusal precedence is lock topology, discovered by the real act (the
spent-grant refusal precedes the completed-Case one — the inverse of the
design's prediction) and then pinned by a negative regex over stderr
(`run-consumer-test.mjs:6845-6849`); most refusals default
`reasonCode: 'other'`. Of the wording module, only the phrase lists are
machine-consumed; `STUDIO_WORDING_RULES` is referenced exactly once outside its
module — as a length check. The served-mode capability sentence is hand-written
in two places, one word apart, and _each variant is pinned by its own test_ —
the apparatus now defends the inconsistency. No single-source capability
sentence exists.

### 3.5 Duplication catalogue (local fixes)

Verified, compressed; none individually architectural, jointly a pattern of
later-learned forms never back-applied:

- **Credentials: five hand lists, no relating test.** `git.ts:31-34` strips 2
  vars; `scanner.ts:76-81` refuses 4 (git children therefore inherit
  `ANTHROPIC_API_KEY` — low exposure, local read-only commands); the guard
  carries three more lists of its own, one assembled from string fragments. The
  git/scanner divergence is reasoned; the guard's fragment-copy is pure drift
  risk. (`scanner.ts` is classified binary by grep — audits must use `-a`.)
- **A second git spawner.** `source-revision.ts:69-74` spawns git with no `env`
  (full inheritance, no `GIT_TERMINAL_PROMPT=0` — can hang where `runGit` fails
  closed) and a private duplicate `GitOutcome`, under `git.ts:4`'s now-false
  "one place a git child process is started."
- **GitHub adapter plumbing copied:** two same-named `readBoundedJson`
  functions (throws vs returns null — documented at each site, unenforced),
  plus `CONTAINER_PATTERN`, `bounded()`, `resolveApiBase`, `LOOPBACK_HOSTS`,
  and the byte cap, each duplicated between intake and publication.
- **The accepted-artifact rule written out eight times** (engine ×2, projection
  ×2, application ×2, loaders ×2; near-verbatim prose, `engine.ts:197` says
  "verbatim" itself), plus two variants (profile, resume pin). Deliberate per
  ADR-0025 D-B — and still eight places to keep aligned.
- **The `agent` alias branched at 7 sites in 4 syntactic forms**, no shared
  predicate; the branch at `resume-plan.ts:299` is dead (projection upcasts
  first), while its neighbours are load-bearing.
- **Three exit-code vocabularies:** the product's 0/1/2/3 (`errors.ts`), the
  opt-in runner's swapped 0/1/2 (`tools/real-consumer/exit-codes.mjs` — blocked
  Case is product 1 / runner 2; refusal product 2 / runner 1; both citing
  ADR-0020 D-C, which endorses the split without binding either), and a third
  partial local redefinition in `poll-real-tracker.mjs:41`.
- **Tools-layer micro-frameworks:** `wrap()` ×3 byte-identical; four
  deviation/check helpers (one pair character-identical); format-2 ledger
  parsing in the three `self-host` tests plus `cli.test.ts` (the runners
  correctly share the harness's reader).
- **The event vocabulary as ~7 hand lists** plus a generated pair, held
  together by a meta-test; `CURRENT_EVENT_SCHEMA_VERSION` is pinned at six
  separate lines, so an envelope bump is itself a shotgun edit.
- `publication.ts:23-25` claims "no default, no inference, no promotion, and no
  policy" can produce a grant — true of Continuity's code paths, not of the
  deployed system: `--may-publish` is a plain flag with no TTY or confirmation
  anywhere, so a consumer-bound script run by name could accept its own Case
  unattended. The product's no-defence stance is honestly argued in core-spec
  §9; the comment overstates it and should be scoped.

## 4. Diagnosis

One loop, two failure surfaces. The two-session increment model is genuinely
good at bounded, demonstrated correction: real acts have repeatedly invalidated
optimistic claims, and the executable discipline (guards, digest pins, version
rules, wording lists) held everywhere it was wired. The same model
systematically fails at what no increment names: cross-command consistency
rules (one snapshot per command, one authority rule per Run) were never any
increment's deliverable; crash windows got named rather than closed; the
ladders and the paperwork grew because each session's success criteria — chain
green, counts pinned, prior scenarios byte-untouched — are satisfiable
indefinitely while both curves compound; documents rot at one increment per
increment unless a trigger forces them open; and a fired deferral trigger was
missed because the governing document itself had quietly truncated the
trigger's words. Local success criteria never price global costs. The
correction is not a different architecture — it is a consolidation mode the
loop currently lacks, plus a small set of structural fixes at the seams the
loop cannot see.

## 5. Corrective plan

### 5.1 Decisions first (cheap, unblock everything)

1. **Run authority freshness:** which state version authorizes `run.started`;
   what is revalidated under the writer session; the stale-plan rule.
2. **Publication recovery:** the reconciliation lifecycle (observe-by-ref,
   grant consumption robust to a lost append); adjudicate deferral entry 6
   explicitly; restore the trigger's full wording at `core-spec:1421-1422`.
3. **Resumability carrier:** choose the durable Run artifact for delegated
   work, or narrow invariant 5 by explicit owner decision. (The owner's
   standing ruling favours implementation; the carrier is the open question.)
4. **The accepted current architecture:** which document states it; the
   active-ADR index.
5. **Fix D3's contradictions** (one commit).

### 5.2 Implementation, two tracks

_Track A — stop the compounding curves (before further feature increments):_

- **A1.** Scenario engine under both ladders (V1): new scenarios exclusively on
  it; 3–5 frozen scenarios ported under output-equivalence; assertion counts
  non-decreasing; net-negative line delta in `tools/`.
- **A2.** Doc-currency sweep (D1) with a checkable-claims guard; reconcile or
  formally retire the six-component frame against the eight nouns.
- **A3.** The cheap single-sourcings (§3.5): one credential list with per-site
  subsets and a relation test; `source-revision.ts` onto `runGit`; shared
  GitHub plumbing; one accepted-artifact helper; one `isInferenceStep`
  predicate (deleting the dead branch); one capability sentence applied at both
  surfaces (both pinning tests re-pointed); scope the `publication.ts` comment.
- **A4.** Test lanes (V2); property-model repair (V3); `verify-history` in the
  product (V4).

_Track B — close the correctness gaps (B1 before further unattended runs; B3+
after A1, which is its regression net):_

- **B1.** Publication reconciliation per decision 2.
- **B2.** `ReadSession` (R4): one Profile + one projection per command; queries
  as typed derivations; Profile repair behind the lock; `event_count` fixed.
- **B3.** Resolved Run plan (R1, R6): revalidate-or-refuse under the writer
  session; acceptance-time dataflow validation; mid-run structural refusals via
  `failRun`; then per-executor handlers extracted from `startRunCommand`.
- **B4.** Capability narrowing at poll and Studio (R5), retiring guards 13/16's
  corresponding clauses.
- **B5.** Durable delegated artifact (R3) per decision 3.

### 5.3 Process amendments

1. **An endogenous review cadence:** every 5 increments, or immediately after
   any new writer/executor/effect/state-holder or any real act yielding ≥2
   findings, the next session is a consolidation/review session.
2. **A rule-retirement path** symmetric to the deletion list: guards, wording
   rules, and deferral entries can retire with a dated note and proof.
3. **An invariant/enforcement matrix** (invariant → authority → enforcement
   point → concurrency/crash boundary → executable proof → known exception),
   so "resumable" and "in part" can no longer live in distant documents.
4. **Collapse the design triplicate:** the phase section points to ADR and
   handoff for outcomes, carrying only authorized deltas and the verification
   set.
5. **A per-increment apparatus-cost line** in the closing report: ladder lines
   added, docs touched vs staled, rules added vs retired.
6. **Architecture-focused acceptance criteria** for state freshness, crash
   points, resume behavior, and deletion of superseded mechanisms; a
   general-mechanism-vs-local-fix section in every design handoff.
7. **Handoff state in-repo**, or the phase section made fully self-contained.

### 5.4 Explicitly deferred

No SQLite, no daemon or supervisor, no lease/fencing, no multi-Run execution,
no second provider, no MCP/Skill/hook/plugin framework, no generic effect
broker, no feedback loops — each keeps its recorded trigger. Nothing here has
fired them; this plan must not smuggle any in as cleanup.

## 6. Proposed next iteration

**Consolidation, twin-track:** §5.1's five decisions, recorded; A1–A3 (scenario
engine with ported proof, doc sweep with claims guard, the cheap
single-sourcings); B1 (publication reconciliation) if the entry-6 adjudication
lands early enough, else first in the following iteration. Explicit non-goals:
no product mechanism, no schema move beyond what B1's decision requires, no
`startRunCommand` decomposition yet, no ledger hash chain (its own decision),
no §7 changes beyond entry 6. Feature increments may proceed in parallel only
if their scenarios land exclusively on the new engine. Acceptance: verify green
with assertion counts non-decreasing; zero checkably false doc claims; the five
decisions recorded; net-negative `tools/` delta; a Profile or Decision
supersession can no longer silently cross `run.started` once B3 lands, and
until then the stale-plan refusal from decision 1 is pinned by a deterministic
interleaving test.

## 7. Risks

**If nothing is done:** the core's static discipline will likely hold, but the
first unlucky crash after a push leaves provider state invisible to the ledger
under a grant that reads standing — with nobody watching, since unattended
operation has begun; the ladders reach ~25k lines within thirty increments and
bound every session; the doc set accumulates more false claims; every executor
or surface multiplies hand-threaded edit points. The failure mode is not
collapse but declining confidence in which mechanism is authoritative,
followed by increasingly cautious local fixes. **If only local fixes are
applied** (§3.5-class): cheap duplications close, but both compounding curves
are process-generated and re-accumulate, and the correctness gaps remain
untouched because no increment's local criteria ever price them. **If this
plan is adopted:** one consolidation iteration plus seven process amendments,
staged implementation behind decisions — preserving the Case Engine, ledger,
projection, vocabulary, human floor, and closed extension stance throughout.
A rewrite would be both riskier and unjustified: most of what this review
found wrong is concentrated exactly where the existing discipline was never
pointed, and the demonstrated strength of this repository is that where the
discipline points, it holds.
