# Consolidation baseline inventory — 2026-07-30

> **Status:** dated evidence snapshot, written by consolidation session `C00`.
> It records what was true at commit `5920a27` (branch
> `runtime/increment-30-the-pass-nobody-watched-start`) **before** `C00` changed
> anything, and it is never updated afterwards: a later reader compares it with
> the tree rather than trusting it. Its companion is
> [`2026-07-30-consolidated-architectural-review.md`](2026-07-30-consolidated-architectural-review.md).

`C00` changes no runtime behaviour, so it has no failing test to open with. This
document is the analogue the consolidation program's session contract requires:
every defect the session then corrects, demonstrated first, with a file and line
on the baseline commit, and re-verified here rather than taken from the review.

Every claim below was checked against the working tree at `5920a27` by this
session. Where the review or the plan cited something inaccurately, the
correction is stated in place and marked **[premise correction]**.

## 1. Governance contradictions (work-package item 9)

The operative grant, kept:

- `docs/engineering/agent-operating-contract.md:189-198` — "**Publishing is
  authorized in advance within stated bounds** (revised 2026-07-28): on
  repositories Fabio owns, a session may push a branch under the `continuity/`
  namespace, open a pull request, and create an issue carrying an ask that is
  genuinely his." Adopted 2026-07-28 by product decision; exercised for real in
  increment 24 (PR #41) and increment 30 (PR #47).

The three dead texts that contradict it:

| #   | Site                                           | The contradicting words                                                                                                                                                                                                                                                                                   |
| --- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `agent-operating-contract.md:223-226`          | "Do not create a commit, tag, release, pull request, or push unless the human explicitly requests that change or the current phase section authorizes it. Pushing, tagging, and opening pull requests **always require an explicit human request**, whatever the phase section says about local commits." |
| 2   | `agent-operating-contract.md:161-163`          | Nestfolio clause: "pushing, tagging, or opening a pull request there requires Fabio's explicit request, **exactly as it does here**."                                                                                                                                                                     |
| 3   | `docs/engineering/development-loop.md:353-355` | "Local commits only — pushing, tagging, and pull requests **always require an explicit request from Fabio**."                                                                                                                                                                                             |

Site 3 contradicts its own file: `development-loop.md:85-128` ("Publishing,
revised 2026-07-28") narrates the revision that replaced exactly that sentence,
quoting the owner's authorization verbatim at `:96-97`.

The exposure is not theoretical in shape: all four sites are read by every
session, and the two rules give opposite answers to "may I open a pull request
without asking?". Increment 30 acted on the grant; a literal-minded session
reading `:223-226` first would have refused the same act.

## 2. The truncated trigger (work-package item 8)

Deferral entry 6's trigger, in the ledger row that owns it —
`docs/product/continuity-core-spec.md:1138`:

> The broker _apparatus_ keeps its observed trigger, unchanged: the first effect
> whose outcome was lost or double-applied, **or unattended dispatch**

The same trigger, cited by the spec's own prose at
`docs/product/continuity-core-spec.md:1421-1422`:

> and it needs no new deferral entry, because §7 entry 6's broker apparatus
> already carries the trigger: _the first effect whose outcome was lost or
> double-applied_.

The clause "or unattended dispatch" is silently absent. Increment 30 performed
unattended dispatch (ADR-0038 D-K; PR #47 on `fabio-vitali/nestfolio`) and
adjudicated nothing.

**[premise correction]** Both the consolidated review (§3.1 R2) and the plan
(§1.1) place the truncated citation in **§4.5**. It is not there: `§4.5
Verification` spans lines 307-347, and lines 1421-1422 fall inside **§9 — What
the core knowingly gives up** (which begins at line 1231), in the paragraph
about the publish window. The line numbers are right; the section label is
wrong. `§4.5` itself cites nothing about entry 6.

One further occurrence, recorded and **not** corrected:
`docs/decisions/0034-durable-run-resumption.md:294-295` truncates the trigger
the same way. ADRs are immutable; the correction belongs in the spec, and the
active-ADR index carries the note.

## 3. Checkably false documentation claims (work-package item 11)

Each row: the claim, where it is, and the measurement that falsifies it. All
measurements are from `5920a27`.

| #   | Claim (verbatim)                                                                                                         | Site                                                                         | Measured                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | "records eight Signals, eight human-authored Cases, and eight authorized Runs"                                           | `README.md:574`                                                              | The ledger holds **30** distinct Signal identities (15 under the historical `signal.accepted` vocabulary, 15 under `signal.captured`, no overlap), **32** `case.opened` events, **30** `run.started` events.                                        |
| 2   | "The reviewed TAP slice publishes **ten facts**"                                                                         | `README.md:601-602`                                                          | The self-hosted Case's completion conditions number **eleven** (`.continuity/cases/increment-30.case.json`); the real-repository assertions in `tools/self-host/` number thirteen. **[found by this session; not in the review's list]**            |
| 3   | "identified as `continuity.semconv/0.2.0`" under a heading reading "Continuity semantic convention **0.1** review draft" | `docs/architecture/target-architecture.md:117-121`                           | Shipped is `continuity.semconv/0.4.0` (`packages/contracts/src/runtime/semconv.ts:16`). The site is also internally inconsistent: heading 0.1, body 0.2.0.                                                                                          |
| 4   | The executor vocabulary is `agent` throughout; the word "inference" does not occur                                       | `docs/product/concept-model.md` (backticked `` `agent` `` at :62, :73, :121) | `inference` has been the executor kind since increment 16; `agent` is a frozen alias (`packages/contracts/schemas/procedure-definition.schema.json:194`, `"enum": ["inference", "agent"]`). Occurrences of "inference" in the concept model: **0**. |
| 5   | The diagrams depict the shipped system, including an MCP surface                                                         | `docs/diagrams/`                                                             | All **ten** files in that directory (four `.mmd`, four `.svg`, `render-manifest.json`, `README.md`) are still at the initial commit `1000d7f`; no MCP surface exists in the product.                                                                |
| 6   | "The Procedure and Check runtime: **three typed executors**"                                                             | `packages/runtime/src/index.ts:2-3`                                          | **Five** ship: `command`, `inference` (alias `agent`), `check`, `delegation`, `publish` (`procedure-definition.schema.json:96,194,120,146,77`).                                                                                                     |
| 7   | "`@continuity/contracts` — The Stage 0 **fixture** model used by the Studio prototype"                                   | `packages/contracts/README.md:7`                                             | Its own entry point says the fixture was retired in increment 23 and that the module now exports **types only** (`packages/contracts/src/index.ts:1-17`, ADR-0031 D-I).                                                                             |
| 8   | "The **six components** below are logical responsibilities inside one product"                                           | `docs/architecture/target-architecture.md:62-64`                             | The core spec's §3 names **eight nouns** (`continuity-core-spec.md:90`). Neither document supersedes the other, and no document reconciles the two frames.                                                                                          |

Claims 1, 2, 5 and 7 are false about the repository itself; claims 3 and 6 are
false about shipped code; claim 8 is an unreconciled fork rather than a
falsehood.

## 4. What is measured, and stays measured (work-package item 13)

The baseline the program's later complexity deltas are read against.

| Metric                                                      | Baseline at `5920a27`                                                                 | How it was measured                                                                 |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Scenario ladders, total lines                               | **12,365**                                                                            | `tools/demo/run-demo.mjs` 5,415 + `tools/consumer-test/run-consumer-test.mjs` 6,950 |
| Shared harness                                              | 2,256 (`tools/harness/consumer-harness.mjs`), plus 461 in two fixture-tracker modules | `wc -l`                                                                             |
| Third in-verify orchestrator                                | 966 (`tools/real-consumer/prove-arc.mjs`)                                             | `wc -l`                                                                             |
| Consumer-ladder `check(` call sites                         | **527** static sites → 683 assertions executed                                        | `grep -c`, and the ladder's own printed total                                       |
| Demo scenarios / endings                                    | A–Y, **25** endings                                                                   | phase section, ADR-0038 D-O                                                         |
| `ApplicationPorts` members                                  | **23**                                                                                | `packages/core/src/ports.ts:770-817`                                                |
| Application entry points receiving `ApplicationPorts` whole | **31**                                                                                | `grep -rn "ports: ApplicationPorts" packages/core/src` minus tests                  |
| `Pick`/`Omit` narrowing of those ports                      | **0**                                                                                 | repository-wide search                                                              |
| Full ledger replays per query                               | **2** (`requireAcceptedProfile` at `context.ts:122`, `readState` at `:291`)           | source reading                                                                      |
| Full ledger replays per Studio snapshot                     | ~**164**                                                                              | `studio.ts:922-986` fan-out over 30 Signals, 32 Cases, 30 Runs                      |
| Boundary guards                                             | **18**                                                                                | `grep -c "^guard(" tools/guards/check-boundaries.mjs`                               |
| Wording rules                                               | **18**                                                                                | `STUDIO_WORDING_RULES` entries in `studio-wording.ts`                               |
| Deferral-ledger entries                                     | **20**                                                                                | `continuity-core-spec.md:1131-1152`                                                 |
| JSON Schemas / event schemas                                | **47** / **23**                                                                       | `packages/contracts/schemas/`                                                       |
| ADRs                                                        | **38**                                                                                | `docs/decisions/*.md`                                                               |
| Ledger: transition lines / accepted events                  | **595** / **790**, `seq` 1..790 contiguous, one digest-linked conversion seam         | replay of `.continuity/ledger/events.jsonl`                                         |
| Checkably false documentation claims                        | **8** (§3 above)                                                                      | this inventory                                                                      |

Two numbers in §3 and this table are the same defect seen twice: the Studio
page renders `event_count` (supplied as `state.events.length` = 790,
`studio.ts:974`) under a label that calls it recorded transitions (595). It is
`C04`'s to fix, not `C00`'s, and it is recorded here so the fix has a
pre-measurement.

## 5. Program mechanics verified before use

- **The frozen increment-31 handoff.** `~/continuity-handoffs/inc31-design.md`
  hashes to
  `2cc7291aed280b965c344df9dbd6e8cb917c56c95b22ad9da50eb91ac3a62bff`
  (SHA-256), which is byte-for-byte the digest the plan registered. The file is
  unmodified and is not executed.
- **No unattended schedule is armed.** `~/Library/LaunchAgents` holds five
  plists, none mentioning Continuity (Google Updater ×3, JetBrains Toolbox,
  OpenAI Atlas update helper); `/Library/LaunchAgents` and
  `/Library/LaunchDaemons` hold none; `launchctl print gui/$UID` shows no
  user-domain Continuity job — the only matches anywhere are Apple's own
  `com.apple.mediacontinuityd` and `com.apple.cmio.ContinuityCaptureAgent`,
  which are unrelated OS services; `crontab -l` reports no crontab for this
  user. The increment-30 wrapper, install directory and log are gone, as
  ADR-0038's teardown recorded.
- **The worktree.** Nothing was dirty at `5920a27` except the two review
  documents this session consumes.
- **Lane 7 was red on the baseline for one reason and one only:** the
  self-hosting fact "nothing outside `.continuity/` is uncommitted in the
  working tree" fails while those two untracked files sit at the repository
  root. Moving their content into `docs/` (work-package items 1-2) is what
  makes it green again, and no other assertion was failing.

## 6. Findings this session's verification added

1. **The ADR-numbering convention will break when the program ends, silently.**
   `tools/self-host/increment-facts.test.ts:67-69` computes a runtime
   increment's ADR as `increment + 8`, and the fact at `:288` reads the
   increment out of the operating contract's phase heading. Consolidation
   sessions take ADR numbers from the same sequence, so by `C14` the number
   `increment + 8` names a consolidation ADR rather than increment 31's. This is
   recorded as a named obligation on `C14` in the program document; nothing is
   changed now.
2. **ADR-0038 must stay `Proposed` while the program runs.** The same fact set
   asserts that the ADR named by the current phase is at status `Proposed`
   (`:72-81`, `:282-286`). The phase heading keeps naming runtime increment 30,
   so marking ADR-0038 `Accepted` — which the ordinary loop would do at the next
   repository-touching session — turns lane 7 red. No owner "go" is on record
   for increment 30's closing report in any case; the owner's reply commissioned
   this program instead.
3. **README carries a second stale count** (§3 row 2) that the review's
   inventory did not list. It joins the `C02` sweep with the rest.
