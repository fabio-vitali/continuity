# ADR-0053: The Closing Audit — Eighteen Gates Held, the Nineteenth Failed on Documents

- Status: **Proposed** (2026-07-31, awaiting the C14 completion report)
- Date: 2026-07-31
- Scope: consolidation session `C14`, the last of the fifteen and the release
  gate — **an independent reconstruction of the implemented architecture, the
  nineteen audit gates verified against the code rather than against a report,
  the two obligations `C00` reserved for this session discharged, the phase
  section moved to name runtime increment 31, and the program presented for the
  owner's acceptance.** No product feature is selected, this repository is not
  published, and no provider write of any kind was performed.
- **Answers no review finding.** `C14` closes the program rather than a defect.
  What it found — four false statements in maintained records — is gate 19's own
  subject, and the corrections are in this session's commits.
- Stands on **ADR-0039** (the program, its cadence, and the two obligations D-C
  names), **ADR-0041** (the checkable-claims mechanism, which is the shape two of
  this session's corrections take) and **ADR-0052** (the eight lanes, whose
  assignment this session audits adversarially). None is re-opened.
- **§6 of the consolidation program has no `C14` matrix.** Checked, not assumed:
  the matrices cover `C03`–`C09`. `C14` touches neither a concurrency nor a crash
  boundary. §6 is read anyway, because it is the roster lane 3 is checked against.

## Context

The program's §8 says it completes only when the `C14` audit passes **and** the
owner accepts the report — passing individual sessions is necessary and not
sufficient. Fourteen sessions have each declared themselves complete against
their own exit gate. This one asks a different question: does the repository,
read cold, describe the system that is actually there?

The traceable inventory §4.4 requires is
[`2026-07-31-consolidation-closing-audit.md`](../review/2026-07-31-consolidation-closing-audit.md),
written before any conclusion in this record. It carries every gate's evidence,
every lane's exit code, and every measurement. This ADR carries the decisions.

## D-A. The verdict: eighteen gates hold on the code, and the nineteenth failed on prose

**Gates 1 through 18 pass**, each against an executed command and its exit code
or against a named symbol. All eight lanes were run individually as well as
through the chain, because reporting one aggregate green would have thrown away
exactly what `C13` bought: `lane:1-product` 0, `lane:2-contracts` 0,
`lane:3-faults` 0, `lane:4-consumer` 0, `lane:5-studio` 0, `lane:6-self-host` 0,
`lane:7-compliance` 0, `lane:8-demo` 0, and `pnpm verify` 0.

**Gate 19 failed**, and every one of its four failures was a **document**:

| Id     | What was false                                                                                                   | Where                                                     |
| ------ | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| **F1** | 595 transition lines and 790 events, where the ledger holds **596 and 792**                                      | `current-architecture.md` §2                              |
| **F2** | four provider reads named a **local** `git config` call and omitted the pull-request observation `C08` added     | `current-architecture.md` §6                              |
| **F3** | "thirty type-level fixtures", cited to ADR-0049, which contains no such number; the files carry **thirty-seven** | `consolidation-program.md` §1.2 and `decisions/README.md` |
| **F4** | `withWriteSession` cited at `context.ts:250`; it is at `:302`, and has been since `C03`                          | `invariant-matrix.md`, invariant 2                        |

**All four are corrected here, and F1 and F3 are corrected the way `C13` said to
correct a number** (ADR-0052 D-H): by making it a claim rather than a sentence.
`tools/self-host/doc-claims.test.ts` now replays the ledger and compares §2's
pair, and counts the `@ts-expect-error` directives the two capability-boundary
files carry. Both assertions were **executed against the untouched baseline text
read out of git**, and both are red there.

**Two findings about the checking apparatus fell out of the repair**, and they
matter more than the numbers did:

1. **`statedNumber` read `thirty` and not `thirty-seven`.** A claim whose parser
   stops reading the moment somebody corrects the number upward is a claim that
   goes silent exactly when it starts being true. Compound number words are read
   now, with three negative controls.
2. **The active decision index was outside the claims check.**
   `maintainedDocuments()` excluded all of `docs/decisions/` — right for the
   immutable ADRs, wrong for `README.md`, which is the one **maintained** file
   among them, and which is where F3's false number lived. It is scanned by name
   now, and its neighbours' exemption is asserted rather than assumed.

That is the honest shape of this program's last finding: the mechanism `C02`
built to stop documents lying was green, and three maintained records were
wrong anyway, because a claim only checks what somebody thought to claim.

## D-B. The ADR-numbering convention: the phase names its own record

**The characterization, and it is worse than ADR-0039 D-C predicted.** D-C said
that once the phase heading names runtime increment 31, `increment + 8` "points
at a consolidation ADR rather than increment 31's". It does. What it does **not**
do is turn a lane red:

```text
runtimeAdrNumber(31)  = 39
docs/decisions/0039-the-consolidation-program.md
  status              = "Proposed"        → adrAtExpectedStatus  PASSES
  /increment[- ]31\b/ = true              → adrNamesIncrement    PASSES
```

The regex matches ADR-0039's own sentence, _"Runtime increment 31 returns to the
normal loop"_. Both self-hosting facts pass while naming the consolidation
program's own record as though it were increment 31's. **A lane that silently
agrees is worse than a lane that fails**, and this is what the re-point is made
against.

**Two constraints bind the shape of the answer, and both are the product's own
rules rather than this session's preferences.**

1. **The assertion descriptions may not change.**
   `.continuity/cases/increment-30.case.json` names two of them verbatim, and
   `doc-claims.test.ts` asserts that every name the Case declares is an assertion
   the lane publishes. The committed Case is a record. It is not edited to suit
   the code, and neither fact's description moves.
2. **Increment 31's own ADR does not exist and cannot.** It is written by the
   session that opens the increment. This session does not open it — it hands the
   queue back.

**Decision.** `runtimeAdrNumber` is deleted, and the arithmetic is replaced by a
**mapping the phase section records and the fact reads**. The phase section
carries one line naming the ADR that records the current phase; the fact resolves
it there. Three things then hold where two did:

- the named ADR is present and at status `Proposed`;
- the named ADR names the increment the phase heading names;
- **the named ADR is the highest-numbered ADR in `docs/decisions/`, and the
  active index carries a row for it.**

The third is what stops a session from naming whichever ADR is convenient. It is
a **derivation**, like the offset it replaces, and it derives from the one
convention this repository has never broken: an ADR takes the next number in the
sequence, and the newest one is the one the current work is recorded in.

**What the offset becomes.** It stays in `decisions/README.md` as history: it
held for runtime increments 1 through 30, and it stopped when consolidation ADRs
took numbers from the same sequence. Runtime increment 31's ADR is **not**
ADR-0039 and is **not** ADR-0054-by-arithmetic; it is whatever number the session
that writes it takes next, and the phase section it replaces will say so.

## D-C. ADR-0038: increment 30's closing report was never accepted

**The answer the program asked for, plainly: no.** ADR-0039 D-C records it in the
same breath as the reason — _"the owner's reply to increment 30's closing report
commissioned this program, and no 'go' is on record."_ There is no acceptance
anywhere in the repository, and the phase section has said so since `C00`.

So ADR-0038 cannot become `Accepted` by the route the status vocabulary
describes: `Accepted` means the owner approved the closing report that carried
it, and no such approval exists.

**Decision — the disposition, in three parts, recorded in `decisions/README.md`:**

- increment 30's closing report was **never accepted**, and ADR-0038 therefore
  never took that route;
- the program **held** it at `Proposed` by rule (ADR-0039 D-C, program §4.6), and
  **that hold ends here.** No rule now pins its status, and none needs to: after
  this session the self-hosting fact does not read it at all;
- **nothing in the product depends on it.** Increment 30 admitted nothing from
  the deferral ledger and added no mechanism; what ADR-0038 records is a real
  act's evidence, and that evidence is unaffected by its status. Its remaining
  status question rides with the owner's acceptance of this closing report,
  exactly as ADR-0039 through ADR-0053 do.

The file's bytes are untouched. ADRs are immutable, and this is a status
statement, which is what the index is for.

## D-D. The phase section after the program

The phase section is replaced wholesale, as the contract's layering requires, and
it names **runtime increment 31**. Three things about its content are decisions
rather than editing.

**It authorizes nothing yet.** The queue reopens when the owner accepts this
report — §8's condition — and not when this session commits. So the section says
what is true in between: the program is complete and awaiting acceptance, no
implementation is authorized, and the fresh increment-31 design handoff is
generated **from the accepted commit**, afterwards. The old
`~/continuity-handoffs/inc31-design.md` keeps its recorded digest and is never
executed unchanged.

**Its verification set is the eight lanes.** The old numbered list of fourteen
items described the chain `C13` replaced: it named `pnpm test`, `pnpm test:tap`,
`pnpm test:e2e`, `pnpm test:consumer`, `pnpm test:runner-arc`, `pnpm guards` and
`pnpm demo` as seven separate steps, and none of them corresponds to a lane. The
new section names the eight lanes, each with its command, and keeps the two
checks that were never lane-shaped: the exit-code rule, and the honesty rule
about what a check reports. **Every number the old list carried that a claim now
derives is stated in the form the claim reads** — nineteen guards, eleven
self-hosting facts — so the section cannot drift from the code without a lane
going red.

**The one-session consolidation cadence expires with it.** ADR-0039 D-B recorded
that exception as temporary and said when it ends: when `C14` closes. Runtime
increment 31 returns to the two-session loop `development-loop.md` defines,
unless the owner decides otherwise.

## D-E. The lane assignment, audited adversarially

The handoff's own warning — _this is exactly the kind of thing a session grades
itself generously on_ — so all 65 owned files were read against their lane's
owner sentence rather than sampled.

**Sixty-three are placed correctly**, including the three the rule makes
non-obvious and which `C13` argued in advance: `studio-snapshot.test.ts` is lane
3 because what it injects is an append at a barrier; `studio.test.ts` is lane 5
because what it decides is what a document contains; and the `ledger-history`
pair splits between lanes 2 and 1 because the pure rule over historical revisions
is a decoding property and the git port that reads them is an adapter.

**Two inexactnesses, and the difference between them is the point.**

- **The check's scope was narrower than ADR-0052 D-B's claim.** D-B says every
  test file _in the repository_ is in exactly one lane; the walk began at
  `packages`, `apps` and `tools`, so three files under `examples/tiny-orders/`
  were outside the claim because nothing looked at them. They are fixture
  projects' own suites — the declared tests the product **runs** — so no lane
  should own them. **Decision: the exemption becomes a decision somebody wrote
  down.** `FIXTURE_TEST_ROOT` is named in the manifest with its reason, the walk
  goes there, and the check now fails in **both** directions: an unassigned file
  anywhere else, and a lane claiming a file in there.
- **"One owner per matrix" holds of files, not of rows.** Two of the six rows of
  §6's `C04` matrix are decided in lane 5, by `studio-server.test.ts` — the
  served-accept row and the rendering row. Nothing is unproven and both run
  inside `verify`. **Decision: recorded, not repaired.** Moving a file to satisfy
  a sentence would be the tail wagging the dog, and rewriting ADR-0052 is
  forbidden. What is written down is where a reader should look.

## D-F. The four observations `C13` handed over, disposed of

Named one by one, because the point of a hand-over list is that it stops being
one.

1. **`inspectSignal` and `inspectCase` still return `Record<string, unknown>`.**
   Measured rather than repeated: `application/studio.ts` carries **44**
   defaulting accessor call sites (`str` 28, `obj` 5, `maybeStr` 5, `list` 3,
   `strings` 3). ADR-0050's figure of 41 reproduces exactly when the three `list`
   calls are excluded, and `studio.ts` has not changed since `C11`. **Decision:
   it is a bounded, mechanical typing job with a known recipe (`C11`'s), it
   changes a public query's return type, and an audit that rewrote a query would
   be auditing its own edit. It goes to runtime increment 31's queue as named
   work rather than to a sixth session's observation list.**
2. **`CompiledStep.continuation` still has no production reader.** Disposed of
   rather than passed on. The field is **kept**, and the reason is that
   ADR-0045's compiled plan is the one internal answer to "what is this
   Procedure", and the program's own `C06` work package names continuation
   disposition as one of the facts it carries — an audit deleting a field an
   accepted design specified would be worse than a field with one reader. What is
   recorded instead is the honest state: **its only reader is a proof, and that
   proof is a tautology** (`step.continuation === CONTINUATION_OF[executor]`
   where the field is assigned from exactly that). The reader that would earn it
   is `resume-plan.ts` classifying from the compiled plan instead of from the
   declared steps, which is a refactor and is named here so that nobody
   rediscovers the question.
3. **`submitAgentAnswer` re-loads the Procedure mid-Run and takes the writer lock
   without `withWriteSession`**, so it sweeps no abandoned Run and performs no
   collection. Open since `C03`; `C10` through `C13` declined it, and `C13`
   declined it explicitly. **This audit records it as a real gap against gates 2
   and 14, not as an omission**, and it is the one open item that is a
   _correctness_ question rather than a typing or tidiness one. It is the first
   named item for the queue that reopens.
4. **Replays per command.** All three recorded instances verified present at
   HEAD: the definitions adapter replays once per project-artifact load, per
   artifact kind; the served accept costs three replays across the POST and its
   redirect; `MutatingSession.apply` re-projects the entire event list on every
   append, O(events) per transition. **Bounded, deliberate, and unmoved by this
   program**, whose §4.7 names the metric and does not name the fix. The two that
   mattered did move, and are proven by executed counters: a read-only query and
   a whole Studio snapshot each replay exactly **once**, against 2 and ~164 at
   the baseline.

Two further items from `C13`'s list are answered elsewhere in this record:
`duplicate-fingerprint` remains a reason code with no emitter (D-K), and §4.6's
"lane-7 facts" collision is rewritten (D-J).

## D-G. The measured outcome

The audit document carries all of it. Four numbers belong in the record.

**Gate 16's pricing clause, which is the program's own answer to the review's
process finding.** The apparatus grew by **172 lines across fourteen sessions** —
twelve a session — where increment 30 alone had added 761 for an increment that
added no product mechanism. Five sessions added none at all, and the two ladder
files are **331 lines shorter** than they were, while consumer assertions went
683 → 708.

**The demo narration is byte-identical to the baseline after normalization** —
1,570 lines, `diff` empty, **zero passages moved**, twenty-five scenarios A
through Y present by name. The normalizer was validated first, as every session
from `C06` has done: two captures at the baseline normalize to identical bytes.
Both of `C13`'s traps were real, and one of its numbers was not: this repository
abbreviates an object id to **sixteen** hex digits and an ellipsis, not twelve.

**And the lanes went green twice**, once at the baseline before anything was
touched and once at the head: eight lanes reported separately, both times all
zero, `pnpm verify` 308 s then 309 s. **One lane went red in between**, and it is
recorded rather than smoothed: the audit note added to the active index quoted
the false claim it was recording, and the new claim read the quotation as a
claim. A lexical check cannot tell a claim from a quotation of one — which is
precisely why the currency register is exempt from this check, met from the other
direction.

**No contract version moves.** `pnpm contracts:check` reports no drift. Guards
stay **nineteen**, wording rules **eighteen**, deferral entries **twenty**, public
nouns **eight**, writable event kinds **seventeen**.

**Consumer assertions: 708**, the floor `C13` set, non-decreasing and not equal
by deletion. `pnpm test:runner-arc`: seven branches, 65 assertions.

## D-H. P1, P2 and P3 are put to the owner, and none is adopted here

The program lists three process findings as "answered by `C14` (adoption)", and
`deferral-and-build-order-status.md` §4 says why they cannot be adopted by a
session: they are process amendments, and `C14` is where the program's process
amendments are **put to the owner**. A closing report mentioning them adopts
nothing. Each is recorded here in a concrete form so that accepting it is one
decision rather than a design exercise.

**P1 — attention is trigger-gated; there is no endogenous wide look.** Every
consolidation and process review on record was event-triggered, never scheduled.
_The proposed form:_ a standing review cadence — one whole-repository review every
N runtime increments, whose output is a findings list in `docs/review/`, run
whether or not anything triggered it. **Not adopted. It needs the owner's N.**

**P2 — correction lag is institutionalized at one increment.** A finding from a
real act waits for the next increment's full two-session cycle; there is no
same-increment slot for a small correction. _The proposed form:_ a named
correction slot inside an implementation session, bounded by the same fail-first
rule and reported in the same closing report, for findings that are (a) about the
increment's own subject and (b) closable without moving a contract. **Not
adopted.**

**P3 — the process surface only accretes.** Nineteen guards, eighteen wording
rules, twenty deferral entries, and no rule has ever retired — while concepts do
retire, with proof. _The proposed form:_ a rule-retirement path symmetric to the
deletion list — a guard, a wording rule or a deferral entry may retire with a
dated note and a proof that what it defended is defended elsewhere, recorded in
the same index that records the additions. **Not adopted, and this session is
evidence for it**: `C10` was allowed to retire a guard, found the structural
proof stood for six of eight clauses, and kept all nineteen because a struck
guard cannot come back.

**P4 is not on this list**, because it was answered inside the program: the
refusal-precedence rule is stated once (`C00`), the served-mode capability
sentence is one constant (`C02`), and typed facts stopped round-tripping through
prose (`C11`).

## D-I. What this session changed, and it is a short list

- `tools/self-host/increment-facts.test.ts` — the ADR mapping (D-B). Two
  assertion descriptions unchanged, one assertion added, `runtimeAdrNumber`
  deleted.
- `tools/self-host/doc-claims.test.ts` — two claims added (the ledger's shape,
  the type-level fixture count), the number parser widened, the active index
  brought inside the scan.
- `tools/lanes/lanes.mjs` and `lane-assignment.test.ts` — the fixture-root
  exemption named and checked in both directions (D-E).
- `docs/engineering/agent-operating-contract.md` — the phase section, replaced
  wholesale (D-D).
- The five maintained records, plus this ADR and the audit document.

**No production source file was modified.** Every change is a proof, a manifest,
or a record. That is deliberate: an audit whose verdict covers code it wrote is
not an independent audit.

## D-J. §4.6's "lane-7 facts" collision, rewritten

The program's §4.6 calls two standing self-hosting facts "lane-7 facts", meaning
the **old** verification list's item 7 — `pnpm test:tap` — which after `C13` is
**lane 6**. Nothing false followed and both facts were unchanged, but a reader
arriving after `C13` looks in the wrong lane. Rewriting §4.6 was beyond `C13`'s
status update; it is done here, and the phrase becomes "two standing self-host
facts", which names the lane by what it owns rather than by a number that moved.

## D-K. What is still false, and what this session did not take

**V1 is still only started.** 41 bespoke scenario drivers remain; no session in
this program ported one, and guard 19's list did not move.

**Invariant 7 is still never demonstrated.** There is no producer of feedback
Signals at all. This session exercises no invariant of its own — it is an audit,
and it changes nothing the product does.

**A ledger hash chain is still not built**, and remains its own recorded
decision.

**`duplicate-fingerprint` is still a reason code with no emitter**, open since
`C02`. Its only appearances are `common.schema.json` and the semconv allowlist.

**The delegation candidate's identity is still on the record and on no surface**
(ADR-0050 D-C). It is a product decision needing a sentence, and this session
selects no product feature.

**Every consolidation ADR, ADR-0039 through this one, is `Proposed`**, and so is
ADR-0038. The program is complete when the audit passes **and** the owner
accepts.

## D-M. The acceptance, and P1's answer

**Recorded 2026-07-31, after this ADR's other sections.** The owner read the
closing report and **delegated the acceptance decision**, with the test he wanted
applied: whether the diff between the current version and the one before the
refactoring began satisfies every requirement of the prompt he started it with.
His words are quoted in the audit document's §9, where the verification is
carried out requirement by requirement against `5920a27..17e811c`.

**Decision: accepted.** The three requirements the commissioning instruction
made are met; the seven promises the approved plan made for the program's close
are met, one of them in the narrower sense its own words used; the nine
preservation guarantees hold, the ledger's **by byte-prefix** — 912,586 baseline
bytes are a prefix of 916,180, so the entire program appended one transition and
rewrote nothing; and nothing on the "does not claim" list was claimed or built.
Four residues are named in §9.5 rather than absorbed, and the correctness one —
`submitAgentAnswer` — is the first item for runtime increment 31.

**What it moves.** ADR-0039 through ADR-0052 become `Accepted` in the index.
**This ADR stays `Proposed`**, and that is the convention rather than a
reservation: a phase's own record carries `Proposed` while the phase runs and is
marked `Accepted` by the session that replaces the phase section. ADR-0037 was
marked `Accepted` by increment 30's session, not by increment 29's; increment
31's design session does the same for this one. **ADR-0038 is untouched**:
increment 30 lies before this diff, and the delegation was scoped to the
refactoring's own.

**P1 is answered, and not by adoption.** Asked for a standing review cadence, the
owner declined to formalize one and said he will ask for a review himself from
time to time. **Recorded as a decision**: there is no scheduled whole-repository
review, the wide look stays owner-triggered, and a session may not infer one.
That closes P1 with the owner's own answer rather than with a mechanism. **P2 and
P3 remain unadopted** — no same-increment correction slot, and no rule-retirement
path, so nothing retires and the accretion the review named continues until he
decides otherwise.

## D-L. Explicit non-goals

No product feature is selected. This repository is not published: its branch
keeps no upstream and no tag at its head, and a self-hosting fact checks it. No
push, no pull request, no issue mutation, no merge, no tag, no release, no
comment — no provider write of any kind. No scenario is ported. No proof is
deleted and no assertion weakened. No ADR is rewritten. Nothing further is
admitted from the deferral ledger, nothing is removed from it, and no trigger's
wording is rewritten. No unattended schedule is armed. No contract version moves.
And no green general suite is treated as a substitute for the nineteen gates —
which is why every lane's exit code is reported on its own.

---

## Dated note, 2026-08-01 — the delegation widened, and the three P findings are adopted

Written the day after the acceptance, because the owner's next two messages
changed two things D-M records.

**1. The acceptance was re-grounded in the original observation, and it stands.**
After delegating the accept/refuse decision, the owner asked for the verdict to
be rendered against the observation that started the whole chain — his own
words, quoted here because they are the program's real commissioning test:

> _"Il mio timore è che, continuando così con interventi frammentati, si sia
> accumulata complessità a discapito della consistenza e della semplicità,
> favorendo interventi puntuali ad aggiustamenti ed eventuali revisioni a più
> alto livello, architetturali, che implicitamente, con una visione più
> sistemica, possano dare risposte più generiche e rendere inutili aggiustamenti
> puntuali, evitando di fare esplodere la complessità."_

The verdict against exactly those three axes — simpler, more consistent, more
generic — is the audit document's §10, measured on the whole-program diff. In
one sentence each: **consistency** is the unambiguous win (every
same-question-two-answers site the review found is closed, one authority each,
and the false-claim count went 8 → 0 with checks); **genericity** is real and
restrained (one compiler, one total continuation function, one read session, one
reviewed-artifact mechanic, one Check registry, one scenario engine — each
replacing counted point mechanisms — while the tempting generic frameworks were
refused by name); **simplicity** is honest rather than flattering — production
code grew 21,804 → 26,743 lines, the price of guarantees the invariants promised
and the code did not have, and what shrank is what his fear named: mechanism
count, duplication, and the growth _rate_ (~1,500 apparatus lines/day unwatched
→ 12/session watched).

**2. P1, P2 and P3 were delegated and are adopted.** D-M recorded the owner's
first answer on P1 — no formalized cadence, he asks — and that answer is
**superseded by his own later instruction**: _"valuta tu attentamente e prendi
scelte autonome sul da farsi."_ The disposition, recorded in full in
`development-loop.md` §"Standing decisions" 5 and in the deferral status index
§4: **P1 adopted** as a bounded wide look opening the design session of every
tenth runtime increment, owner-fireable anytime in between; **P2 adopted** as
the four-bound same-increment correction slot D-H proposed; **P3 adopted** as
the retirement path for guards and wording rules — deferral entries stay
owner-only, because striking one is product scope. A fourth rule rides with
P1 as its instrument: every implementation closing report carries the
apparatus-cost line and the three rule populations.

**3. One stale record found and corrected in the same pass.**
`development-loop.md` still said build-order step 8 was blocked and a delegated
Run's work still lost — false since 2026-07-31, because the program's sessions
updated the status index and not the loop's own copy of the same fact. Both
sites now carry dated notes pointing at the maintained statements. That is the
audit's own finding class — one question, two answers, one false — surfacing
once more in the one process document gate 19's five-record scope did not cover.
