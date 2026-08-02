# ADR-0041: Documents That Can Be Checked, and the Lists That Had No Authority

- Status: **Proposed** (2026-07-30, awaiting the C02 completion report)
- Date: 2026-07-30
- Scope: consolidation session `C02` — **documents and duplicated plumbing. No
  runtime schema, event, record, command, executor, exit code, official Check,
  CLI verb, flag, application command, application query, or Studio contract
  changes. No contract version moves.** Two behaviour changes are made
  deliberately and are named as such: the `source-revision` git environment
  (a tightening, work-package item 4) and two reason codes that had a name
  already (item 10). One user-visible word moves, and D-G says which.
- Supersedes nothing. Executes the dispositions recorded in
  [`doc-currency-inventory.md`](../engineering/doc-currency-inventory.md) by
  `C00`, and the six-component reconciliation in its §5. Depends on ADR-0039
  (the program is bounded; the five maintained records) and ADR-0040 D-A
  (observed behaviour, not source bytes, is a scenario's contract).

## Context

Continuity's subject is trustworthy records, and ten of its own documents made
statements about this repository that a measurement falsifies. `C00` verified
each with a file and a line (baseline inventory §3, plus three it found itself)
and recorded **one disposition per surface** without executing any of them. This
session executes them, and lands the mechanism that keeps seven of them true.

The same session carries the cross-cutting single-sourcing the consolidated
review found: five credential-variable lists with nothing relating them, a
second git spawner under a comment claiming there is only one, duplicated GitHub
adapter plumbing including two same-named functions with opposite error
semantics, a dead alias branch, and one sentence about what the served page may
do, hand-written twice, one word apart, each variant pinned by its own test.

**What these have in common, and it is why they are one session.** Each is a
place where a fact has **no authority** — no single site that decides it — so
every copy is free to drift, and the drift is invisible until somebody reads two
copies side by side. A document that states a count without deriving it is the
same defect as a list that is maintained in five places: the copies are all
equally entitled to be right.

## D-A. The claims check is a test in the self-host lane, not a twentieth guard

**The decision was `C00`'s and this session executes it rather than re-taking
it** (`doc-currency-inventory.md` §4): the check lands as
`tools/self-host/doc-claims.test.ts`, inside `pnpm test:tap`. **Guards stay at
nineteen.**

`C00`'s reasoning, restated because a later reader will otherwise wonder why the
one rule this session adds is not a guard: the boundary guards are a **lexical
scanner** over tracked sources, answering "does this string appear where it must
not?", and they deliberately import nothing. Every claim worth checking here is
a **measurement** — replay the ledger and count the Cases, read
`SEMCONV_VERSION`, count the executor branches the Procedure schema declares,
read the writable version out of each schema. A guard would have to
re-implement a ledger reader in a scanner, or the claims would have to be
weakened into string matches. The self-host lane already owns "facts this
repository decides about itself", and this is one more of them.

**One number in `C00`'s reasoning has moved and the reasoning has not.** It said
the choice "keeps the guard count at eighteen"; `C01` added guard 19 for a
property that is genuinely lexical (ADR-0040 D-D). The argument was never about
the number — it is about which instrument can decide the fact — and it holds at
nineteen exactly as it held at eighteen.

**The session's handoff anticipated the other answer** ("this makes twenty, and
your ADR says why a lexical guard is the right instrument"). It is recorded as a
deviation rather than followed: the location was decided by `C00`, the program's
`C02` entry says "at the location `C00` decided", and the reason `C00` gave is
still true. Nothing about the check's teeth depends on which lane runs it.

## D-B. What a checkable claim is, which files are in scope, and why some are exempt

**The rule this creates, and it is the point of the whole exercise:** _a document
that states a number or a version about this repository either **derives** it, is
**listed** in the currency inventory, or does not state it._

**Six named assertions**, each failing with the document that lies:

1. `README.md`'s Signal, Case and Run counts equal the ledger's;
2. `README.md`'s self-hosting fact count equals the self-hosted Case's
   completion-condition count;
3. every `continuity.semconv/<version>` string in a maintained document equals
   `SEMCONV_VERSION`;
4. every executor tally stated in a maintained document or a package entry point
   equals the number of executor kinds the Procedure schema declares;
5. every contract version in `current-architecture.md` §9 equals the schema or
   constant that defines it;
6. every guard count, wording-rule count and deferral-entry count stated in a
   maintained document equals the real one.

**What is scanned:** `README.md`, `docs/architecture/`, `docs/product/`,
`docs/engineering/`, `docs/diagrams/README.md`, every `packages/*/README.md`,
and every `packages/*/src/index.ts` — the entry-point header being where two of
the ten false claims lived.

**What is exempt, and each exemption is a stated reason rather than a
convenience:**

| Exempt                      | Why                                                                                                                                                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/decisions/`           | ADRs are immutable (program §4.1). ADR-0009 and ADR-0012 name semconv `0.1.0` and `0.2.0` because those were the versions then. Correcting them would be rewriting history; the errata table in `docs/decisions/README.md` is where they are noted. |
| `docs/review/`              | Dated evidence snapshots the program does not update (program §0). The baseline inventory's "Boundary guards: **18**" is stale on purpose and stays stale — the fix is to exempt it, never to edit it.                                              |
| `docs/evidence/`            | A dated fact check from increment 7, already a snapshot.                                                                                                                                                                                            |
| `.continuity/`              | The product's own records. A Case proposal states what was true when a human wrote it; increment 30's says "eighteen of them still", and it was right.                                                                                              |
| `doc-currency-inventory.md` | The register **quotes the claims it inventories**. A check that read its own subject's quotations would refuse the register for recording the defect. §6 of that file now says so in one sentence.                                                  |

**What it deliberately does not check**: prose accuracy, vocabulary drift, and
whether a diagram still depicts the system. Those are trigger work. A check that
pretended to cover them would pass while the document was wrong, which is worse
than not having one.

**The teeth are shown rather than asserted.** Every decision function is pure and
has a negative test over a fixture, exactly as `increment-facts.test.ts`
established: an assertion that cannot be made to fail is decoration.

## D-C. The six-component frame is reconciled by scoping, and nothing is retired

`C00` decided this (`doc-currency-inventory.md` §5) and this session executes it.
`vision.md` and `target-architecture.md` name **six conceptual components**; the
core spec names **eight nouns**; the code is **seven** packages and apps. Three
lists, and — until now — nothing saying how they relate, which is what makes a
reader suspect one of them is stale.

They are three different kinds of statement, each correct within its kind: the
**eight nouns** are the public vocabulary and the only product contract of the
three; the **six components** are logical responsibilities — what the product
must do, independent of how the code is arranged; the **package layout** is
where the code lives and is coarse on purpose. One scoping sentence enters each
of the two documents carrying the six-component list, and one mapping table
enters `current-architecture.md` §1 from each component to the packages that
implement it. The mapping row changes when the package layout changes, which is
already that document's standing maintenance obligation, so this costs no new
rule.

## D-D. One credential authority, and the git subset is defined by its rule

**The defect.** Four lists name the credential variables Continuity reads, and
nothing relates them: `packages/project/src/scanner.ts:76`
(`CONTINUITY_CREDENTIAL_VARIABLES`, four names, the reviewed-environment
refusal), `packages/runtime/src/git.ts:31` (`STRIPPED_CREDENTIAL_VARIABLES`, two
names), and two more in `tools/guards/check-boundaries.mjs` (`ENV_KEY_READS`,
four regexes at `:138`; `CREDENTIAL_VARIABLES`, four names at `:167`). A fifth
site reads them one at a time in the composition root
(`apps/continuity/src/composition.ts:124`, `:134`, `:145`). Adding a fifth
credential would mean finding all of them.

**The decision.** The authority is one exported list in `@continuity/core`, and
every other site is a **named subset derived from it** or is related to it by a
test:

- **`packages/project`** imports the authority directly. Its refusal list _is_
  the authority.
- **`packages/runtime/src/git.ts`** keeps a **narrower** list, and the narrowing
  is now stated by its rule rather than by enumeration: _the credentials
  Continuity reads that could authenticate a git operation, minus the
  ecosystem's own_. `GITHUB_TOKEN` is excluded for the reason already recorded —
  git's credential helper is the operator's, some helpers read it, and removing
  it would break a working push setup to defend a boundary Continuity does not
  own. `ANTHROPIC_API_KEY` is excluded because **it cannot authenticate anything
  git does**.

  This sharpens a sentence that was overstated. `git.ts`'s headline read "No git
  child ever receives a credential variable Continuity itself reads", and the
  list did not carry `ANTHROPIC_API_KEY`, so the headline was false of one of
  the four. The list does not move; the sentence now says what is true, and the
  subset is derived so it cannot fall behind the authority again.

- **`tools/guards/check-boundaries.mjs`** keeps its own lists, because the guard
  script **deliberately imports nothing** — that is what makes it survive a lint
  or module-resolution change. The relation is held by a **test** that imports
  the authority, parses the guard's two lists out of its source, and asserts
  they name exactly the same four variables.

**The relation test is red before the change** for the reason it names: nothing
today relates the four lists, so adding a variable to the authority alone leaves
three lists silently short.

## D-E. `source-revision.ts` runs git through `runGit`, and carries its own bound across

`packages/runtime/src/git.ts:4` says it is "**the one place** a git child process
is started", and it was not: `source-revision.ts:67-97` spawns its own, with no
`env`, so a git child there **inherits every credential Continuity reads** and
has no `GIT_TERMINAL_PROMPT=0` — a missing credential can hang it until its own
timeout rather than failing closed.

**The decision.** `GitSourceRevisionReader` runs through `runGit`, and `git.ts`'s
comment becomes true rather than being softened. This is a **tightening** and is
named as one: the two questions it asks (`rev-parse HEAD`, `status --porcelain`)
are read-only and need no credential, so nothing it could legitimately do stops
working.

**One bound must be carried across, and it is the only reason this is not a
two-line change.** The private spawner caps stdout at 4,096 bytes — "both
answers are tiny; a runaway one is not worth reading" — and `runGit` has no
stdout bound at all. So `RunGitOptions` gains an **optional** `stdoutLimit`,
unset for every existing caller, and `source-revision.ts` passes 4,096. Dropping
the cap silently would have been a resource regression sold as a simplification.

## D-F. One GitHub plumbing module, with the error mode as a parameter

`github-issues-source.ts` and `github-publication.ts` each carry their own
`CONTAINER_PATTERN`, `LOOPBACK_HOSTS`, `MAX_RESPONSE_BYTES`, `bounded()`,
`resolveApiBase()` and `readBoundedJson()`. Two of those pairs are byte-identical
and three diverge:

| Duplicated                 | The divergence                                                                                                                                                       |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CONTAINER_PATTERN`        | none — identical regex, with a comment in one saying it is the same shape as the other                                                                               |
| `LOOPBACK_HOSTS`, byte cap | none                                                                                                                                                                 |
| `bounded()`                | the publication copy trims, the tracker copy does not                                                                                                                |
| `resolveApiBase()`         | identical logic; the refusal sentence ends "Nothing was read." in one and "Nothing was published." in the other                                                      |
| **`readBoundedJson()`**    | **opposite error semantics**: the tracker throws a named `UsageError` for an unreadable body, an oversized body and unparseable JSON; the publication returns `null` |

**The decision.** One module, `packages/runtime/src/github-plumbing.ts`, holding
the pattern, the hosts, the cap, `bounded()`, `resolveApiBase()` and one
`readBoundedJson()` whose **error mode is an explicit per-caller argument**.

**The divergence is preserved, not resolved**, and that is deliberate: the
tracker's refusals are the product's own sentences to a person who typed
`continuity poll`, and the publication path's `null` is load-bearing —
"the status and the read-back are what the record leans on, not the prose"
(`github-publication.ts:477-481`). Merging them would change one of the two
behaviours, and this session changes neither. `bounded()`'s trim and
`resolveApiBase()`'s closing sentence become parameters for the same reason.

**The characterization test comes first**, and it is red for the reason it
names: it drives both functions over the same three malformed responses and
asserts that one throws where the other answers `null`. It stays green after
unification, over the one function, which is what proves the unification carried
both behaviours rather than picking one.

## D-G. The served-mode capability sentence is one constant, and one word moves

**The defect.** What the served page may not do is written twice:

- `apps/studio/src/App.tsx:80` — "cannot start a Run, cannot authorise **an
  effect** outside this machine, and cannot accept a Procedure, a Brief or a
  Profile";
- `apps/continuity/src/cli.ts:342` — "It cannot start a Run, cannot authorise
  **anything** outside this machine, and cannot accept a Procedure, a Brief or a
  Profile."

Each variant is pinned by its own test — `studio-page.test.tsx:348` and
`run-consumer-test.mjs` — so the ladders **defend the drift** instead of
catching it. That is the shape ADR-0039 D-H named: the apparatus ends up
defending an emergent property.

**Two homes were considered and refused, for reasons worth recording:**

1. **`@continuity/contracts/runtime`**, where `STUDIO_WORDING_RULES` already
   lives, is refused by that module's own documented rule: _"it is not in the
   browser bundle… the list below is the vocabulary an assertion looks for, and
   **a page that shipped the list would match it**"_
   (`studio-wording.ts:11-18`). `apps/studio/src` imports **only types** from
   that package, which erase; a value import would put `FORBIDDEN_CLAIMS` in the
   page that `FORBIDDEN_CLAIMS` is asserted over, and would pull Ajv into a
   browser bundle that today carries none of it.
2. **A field on `StudioSurface`**, the way `mode_note` already travels from the
   CLI to the page, is refused because it would **destroy the pinning test's
   subject**: `studio-page.test.tsx` hand-authors the surface it renders with, so
   a sentence arriving through the surface is a sentence the test wrote, not one
   the product says. It would also change the produced page's bytes, which this
   session's exit gate forbids.

**The decision.** A dependency-free leaf, `apps/studio/src/capability.ts`,
exports the three clauses as one constant. `App.tsx` composes its sentence from
it; `cli.ts` imports the same constant for the banner; both tests assert against
the constant rather than against a literal of their own. The leaf lives inside
the bundle because the sentence is **about the page**, and the CLI banner quotes
what the page may do rather than the other way round. It imports nothing, so
neither bundle gains a dependency.

**One word moves, and this is the session's one narration change.** The banner
will read "cannot authorise **an effect** outside this machine". "Anything
outside this machine" was the wider claim and the false one: the served surface
records a Decision, and a Decision **is** something outside the page's own
process, held in the consumer's ledger. What the surface cannot do is authorise
an **effect** — the word the page already used, and the word the product's own
vocabulary uses for what leaves this machine.

## D-H. One `isInferenceStep` predicate, and the dead branch is dead for a reason

The frozen alias is compared by hand at five sites — `agent.ts:72`,
`runs.ts:1354`, `resume-plan.ts:210`, `definitions.ts:54`, and
`resume-plan.ts:299` — beside the allowlist at `resume-plan.ts:54` and the
projection's upcast at `projection.ts:239`. Each spells out
`executor === 'inference' || executor === 'agent'`, so a sixth site is one
forgotten disjunct away from dispatching an `agent` step as an unknown executor.

**The decision.** One exported predicate over a **definition** step, used at
every site that reads a Procedure definition.

**And `resume-plan.ts:299` is not one of them.** That site reads a **recorded**
step, and `projection.ts:239` upcasts `agent` to `inference` on the way in — so
by the time `carriesAnswer` sees an executor, `'agent'` cannot be its value. The
cast the line needs (`(step.executor as string)`) is the evidence: the type
already says the branch is unreachable. It is deleted, and the reason is
recorded here so a later reader does not restore it out of symmetry with the
four live sites.

## D-I. Reason codes move only where the vocabulary already has the name

`UsageError`'s reason code defaults to `'other'`, and sixty-four sites take the
default. **Most of them are right**: no named code exists for "unknown Case",
"digest drift", or a structural dataflow refusal, and `C02` may not add one —
the program defers a new code to its own recorded decision.

**Two sites move**, both in `resume-plan.ts`, and both to a code that already
exists and already names exactly this fact:

- `:241-251` — the record and the definition disagree about the answer's shape;
- `:252-262` — the recorded answer no longer validates against the declared
  shape.

Both become **`agent-answer-invalid`**, which `runs.ts:1483` already emits for
the same fact observed live. A reason code is what a reader greps for; two
observations of one fact reporting different codes is the defect.

**This is a behaviour change**, small and observable, and it is named rather
than folded in: the code appears in the error's typed details and in an
explanation. Exit codes do not move — both stay `UsageError`, exit 2.

**One finding recorded and not acted on.** `duplicate-fingerprint` is in
`REASON_CODE_VALUES` and is **emitted nowhere**: deduplication records a
`signal.deduplicated` event whose schema has no reason-code field at all. Giving
it one is a schema move, which this session may not make. It is recorded for
`C11`, which owns typed explanations, and for `C12`, which owns shared
registries.

## Consequences

### What is true after this session

**No maintained document makes a checkably false claim about this repository, and
a test keeps it that way.** `tools/self-host/doc-claims.test.ts` was red on the
untouched baseline once per inventoried claim, each failure naming the file and
what it asserts:

| Claim                                     | Stated                     | Measured                                      |
| ----------------------------------------- | -------------------------- | --------------------------------------------- |
| `README.md`'s Signal, Case and Run counts | 8, 8, 8                    | **30, 32, 30**, replayed from the ledger      |
| `README.md`'s self-hosting fact count     | ten                        | **eleven**, from `increment-30.case.json`     |
| the semantic convention, in two documents | `continuity.semconv/0.2.0` | **`0.4.0`**, from `SEMCONV_VERSION`           |
| `packages/runtime`'s executor tally       | three                      | **five**, from the Procedure schema's `$defs` |

All four are green, and so are the two standing assertions the check adds:
every contract version in `current-architecture.md` §9 equals its source, and
every stated guard, wording-rule and deferral-entry **population** equals the
real one.

**Every disposition in the currency inventory is executed.** README's frozen
eight-Case enumeration is gone and its counts derive; the concept model says
`inference` and names the frozen alias; the diagrams are a dated snapshot that
says what has changed since `1000d7f`; the six-component frame is scoped in both
documents that carry it and mapped in `current-architecture.md` §1.1;
`vision.md`'s increment count is removed rather than corrected; three package
entry-point headers say what their packages do. Four wired surfaces carry their
trigger in their own status header.

**Every cross-cutting list has one authority.** The credential variables are one
exported list with two derived subsets and a relation test; `runGit` is the one
git spawner; the GitHub adapters share one plumbing module; `isInferenceStep` is
the one alias comparison; the served-mode capability sentence is one constant
both surfaces render; `poll-real-tracker.mjs` imports its exit code.

### What remains false

**Every runtime finding is still open**: R1 through R6, and V2 through V4. V1 is
only started — **41 bespoke scenario drivers remain**, and guard 19 carries the
backlog. P1, P2 and P3 stay proposed and unadopted until `C14`. This session
changed no schema, no event, no record, no command, no executor, no exit code,
no official Check, no CLI verb, no flag, no application command and no
application query, and **no contract version moved**.

**No invariant is exercised.** `C02` is documents and plumbing; it demonstrates
nothing about the product it did not already demonstrate, and saying so is the
honest report rather than an omission.

**Three behaviour changes exist, and they are the whole list**: the
`source-revision` git environment (D-E), two reason codes (D-I), and one word in
the served banner (D-G). Nothing else a person or a consumer can observe moved.

### Deviations from the design checkpoint

1. **The capability sentence could not live where D-G said it would.** The design
   put it in a dependency-free leaf inside `apps/studio/src`, with the CLI
   importing it. Nx's module-boundary rule refuses that in one line — **"Imports
   of apps are forbidden"** — and it is right: an app is a composition root. The
   reverse direction is refused identically. So the leaf lives at
   `packages/contracts/src/studio-capability.ts`, behind **its own subpath
   export**, `@continuity/contracts/studio-capability`, which imports nothing;
   the Studio bundle gains one string and still carries no wording rule and no
   Ajv, verified against the built bundle. D-G's two refusals stand exactly as
   written — this is a third home neither of them covered.
2. **The rule-population assertion is anchored, not scanned.** `C00` specified
   "stated in **any** document"; four sentences in this repository state a
   **subset** count correctly ("two guards say so", "Three boundary guards keep
   the other halves", "Four deferral entries are…", "twelve wording rules in
   one…"), and nothing lexical separates those from a population claim. The check
   reads the two sentences that state the populations, by name, and fails loudly
   if either is edited away.
3. **The diagrams' header is in `docs/diagrams/README.md` only.** The disposition
   asked for a header comment in each `.mmd` as well. `render-manifest.json` pins
   each source's SHA-256 to the SHA-256 of the SVG rendered from it; editing a
   source without re-rendering makes that manifest false, and re-rendering needs
   the pinned external Mermaid CLI a hermetic session does not fetch. One true
   record was not traded for another.
4. **The characterization test is green before and after, not red first.** The
   handoff's fail-first list said each proof "must fail for the reason it names".
   A characterization test that failed before the refactor would be asserting the
   post-refactor behaviour and would not be characterizing anything. Its teeth
   are elsewhere and are real: it asserts the **divergence**, so collapsing the
   two error modes into one turns it red.
5. **The lane's `unwrapLedger` was single-sourced too**, which the work package
   did not ask for. Three copies existed in `tools/self-host/`; writing a fourth
   for the claims check would have been the session committing the defect it was
   named after. `records.test.ts`'s sentence about the unwrap being "their own"
   is sharpened rather than dropped: it is still the lane's own, and never the
   product's decoder.
6. **`git.ts`'s headline was false of one of the four credentials.** It claimed
   every credential Continuity reads was stripped from a git child; the list
   carried two, one excluded for a recorded reason and one — `ANTHROPIC_API_KEY`
   — for none. The list does not move: the exclusion is now a **rule** (it cannot
   authenticate a git operation), so the headline says what is true and a fifth
   credential is classified when it is added.
7. **`runGit` gained one optional field**, `stdoutLimit`, unset for every
   existing caller. Without it the migration in D-E would have silently dropped a
   4,096-byte bound that `source-revision.ts` had stated in a comment.

### One finding recorded and not acted on

**`duplicate-fingerprint` is in `REASON_CODE_VALUES` and is emitted nowhere.**
Deduplication records a `signal.deduplicated` event whose schema has no
reason-code field at all, so giving the code an emitter is a schema move this
session may not make. It is recorded for `C11`, which owns typed explanations,
and `C12`, which owns shared registries.

### Complexity delta

Against the baseline inventory's §4 and `C01`'s closing numbers:

- **Checkable documentation claims failing the claims check: 4 → 0**, and the
  check that decides it did not exist before. Documentation surfaces carrying a
  wrong or stale claim: **10 → 0** — seven corrected, one removed, two demoted or
  scoped.
- **Cross-cutting hand-maintained lists: 5 → 1 + 2 derived + 1 related.** One
  credential authority; the scanner **is** it; `git.ts` derives its subset by
  rule; the guard script's two lists are related by a test because it imports
  nothing by design.
- **Git spawners: 2 → 1.** `git.ts`'s "the one place a git child process is
  started" is now true.
- **Duplicated GitHub plumbing: 6 pairs → 0.** `github-issues-source.ts` 318 →
  249 (−69), `github-publication.ts` 536 → 495 (−41), new
  `github-plumbing.ts` +139 with its characterization +153.
- **Hand-written alias comparisons: 5 → 1**, and one of the five was dead.
- **Lexical guards: 19 → 19. Wording rules: 18 → 18. Deferral entries: 20 → 20.**
  Nothing accreted; the claims check is a self-host assertion.
- **Consumer assertions: 686 → 686.** Non-decreasing, and not equal-by-deletion:
  every assertion is present with its original wording. Unit and contract tests
  **608 → 645** in the `test:tap` lane and **754 → 791** across every vitest
  lane — **+37**, all of them this session's own proofs.
- **Demo: twenty-five endings, exit 0**, and the narration is byte-identical to
  the baseline once per-run identifiers are normalized, **except the four banner
  lines D-G names** — one word, and the re-wrap that composing the sentence
  causes. Proven by running the demo at `af542e8` and diffing.
- **Contract versions moved: 0. Schemas changed: 0. Events, commands, executors,
  exit codes, official Checks: 0.** Reason codes: **2 sites re-pointed**, no code
  added or removed.
- **Lines: +2,093 / −349 across 50 files** — `docs/` +544/−24, `packages/` and
  `apps/` +793/−266, `tools/` +713/−24. The rise is proofs and stated reasons,
  and it is the honest shape of a session whose subject is that things were not
  written down.

### What this session deliberately did not do

It did not open a Case for itself: `C02` changes no product behaviour a Case
could decide about, and the eleven self-hosting facts stay the facts of the
increment-30 Case. It ported no scenario — the backlog is guard 19's and it is
later sessions' normal work. It added no reason code, no schema field, no guard,
no wording rule, and no deferral entry. It performed **no provider write of any
kind**, and this repository is not published.
