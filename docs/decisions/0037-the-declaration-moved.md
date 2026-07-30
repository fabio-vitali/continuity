# ADR-0037: The Declaration Moved — a Record, an Authority, and the Difference

- Status: **Accepted** (2026-07-30; Fabio approved the increment-29 completion
  report and started increment 30, which is his "go")
- Date: 2026-07-30
- Scope: increment 29 — **not a build-order step.** Step 8, resuming a delegated
  Run, stays **blocked** by name, its wording untouched and its three refused
  sources recorded in ADR-0035 D-B. What this increment is: the invariant four
  increments in a row deliberately kept whole, finally exercised. It adds **two
  derived sentences** to a Profile review, an **eighteenth** wording rule, and
  **§7's twentieth entry**; then it moves a real consumer's real declaration,
  proposes the diff, and accepts it. **No contract version moves. No schema moves.
  No guard is added. No noun, event type, record, Decision kind, run state,
  executor, exit code, reason code, official Check, CLI verb, flag, application
  command or application query is added.** And **no network request of any kind is
  performed** — the first increment since 23 that reaches no external service.
- Supersedes nothing. Extends ADR-0036 (what a person is asked to review) and
  marks it **Accepted**. Depends on ADR-0016 (rescan diffs and the widening —
  **appended to with a dated note, and not rewritten**), ADR-0024 D-F (the
  acceptance carries the Profile's own bytes), ADR-0026 D-C/D-D/D-E (the reviewed
  bounds, the carry-forward property, and the lockless completion write), and
  ADR-0036 D-D (the derived sentence is never recorded) and D-F (one function says
  it).

## Why this increment exists

> **Continuity's picture of a project is a record, not a gate — and the product
> has never said which.** A Project Profile holds two kinds of thing that look
> identical on screen. Its **facts** are what a deterministic scan read in the
> project's own declaration at the moment a person accepted them: they are a
> **record**, and by the time a rescan shows one moving, the project has already
> changed. Its **bound commands** are **authority**: they are what a Run executes,
> resolved **by name** at the moment the Run starts, under Procedures a human
> accepted earlier and will not be asked about again. So accepting a rescan diff
> means two different things depending on which moved — and the review a person
> accepts on says neither. This increment makes it say both, and it makes
> **invariant 8's change half happen on a real consumer for the first time in
> twenty-nine increments**: `fabio-vitali/nestfolio`'s own declaration moves, the
> rescan proposes the diff, a human reads it and accepts it, and the accepted
> Profile is now different.

**And in the same breath, every time, because it is the honest half of the same
fact:** nothing here notices. A Profile's facts go stale the moment a project edits
a script, and Continuity keeps running that script **by name**, under the old
acceptance, without a refusal and without a word — because the bound command is a
name, and what that name does is the project's own business. The rescan is the only
thing that ever looks, and only when a human types `continuity init`. **This
increment adds no watcher, no timer, no refusal and no gate.** It adds two
sentences to a review and does the thing for real once. A person who accepts a fact
diff has authorized nothing; a person who accepts a binding diff has changed what
four already-accepted Procedures will run. **Saying so verifies nothing new.**

**The invariant statement.** **Invariant 8 is exercised in full, on a real
consumer, for the first time** — both halves on the same repository on the same
day: the **stability** half printed before and after, and the **change** half in
between. **Invariant 4** is exercised in the form it takes here: a Profile version
accepted by a human at a terminal, under a validated reason code, with the review
render as the artefact they accepted on. **Invariants 1 and 2** are exercised in
their ordinary forms through this repository's own self-hosted Case, and
**invariant 6** in its ordinary form in **this** repository's Case only — **no Run
starts in Nestfolio**. **Invariant 3 is untouched**: no Signal is captured,
recorded or correlated anywhere in this increment. **Invariant 5 is untouched** and
remains exercised **in part**. **Invariant 7 is untouched and has still never been
demonstrated.**

## Decision

### D-A. What is taken, and what is cut

**Taken:** the finding stated exactly (D-B), the second finding the design made by
reading the spec (D-C), what the review says and the one function that says it
(D-D), where it is said (D-E), an **eighteenth** wording rule with no rule amended
(D-F), the budgets and the contracts that **do not move** (D-G), the real act
(D-H), the Nestfolio scope (D-I), where the refusal is structural (D-J), whether a
rescan may run inside a Run (D-K), the proof that a superseding acceptance needs
**no new surface** (D-L), §7's twentieth entry and the flag that is not built
(D-M), the proof set (D-N), self-hosting (D-O), the sentences that stop being true
(D-P), what stays queued (D-Q), and the trades §9 gains (D-R).

**Cut, each with the kind of cut it is:**

1. **A refusal, a warning, or any surface that says a Profile's facts may be out
   of date.** **Refused, with no trigger.** Continuity cannot know whether a
   declaration moved without re-reading it, and re-reading it **is** the rescan. A
   surface that hinted at staleness without having looked would be inventing a
   claim; one that looked on every command would turn every ordinary script edit
   into a wall across the only road — which is exactly the shape increment 28
   refused in its own cut 1. Wording rule 11 already forbids the four phrases such
   a surface would reach for.
2. **A `--unbind-command` flag.** **Refused, and filed with a trigger** (D-M).
   Once accepted, a binding can be removed only by the project deleting the
   script. That is a real one-way door on **authority**, and it has a concrete
   dead end. Nobody has needed it in twenty-one increments, the anti-ratchet rule
   gives no credit for a mechanism before it is needed, and **§7 entry 20** now
   carries it with an observable trigger instead of ADR-0016's
   twenty-one-increment-old review prompt.
3. **Naming, in the review, which accepted Procedures reference a moved binding.**
   **Cut as a shape.** A list would be wrong the moment a Procedure is accepted
   after the review and before the next Run, and building it would make the
   rescan — which is the **recovery** path for a drifted Profile — depend on
   loading artefacts it is not reviewing, so one unrelated drifted Procedure could
   block the review. The **rule** is stated instead, and it is true of every
   Procedure, present and future.
4. **Changing how `diffLines` pairs facts** (today: by `kind`, when exactly one
   was removed and one added, ignoring `source`). **Examined and refused as
   unfounded.** The paired line prints **both** sources, so "fact changed" is not
   an over-claim; and requiring the same source would make the real act's own diff
   — a script rename, where the value is identical and the source moved — read as
   an unrelated removal plus addition. Recorded because the design considered it,
   not left as a silence.
5. **A Run in Nestfolio after the acceptance**, to show the new binding is what
   resolves. **Cut as a shape.** It would need a Case opened to demonstrate a
   mechanism, which is the exact shape ADR-0035 D-O criticised in increment 24's
   act; the binding-is-what-runs link is proven hermetically by scenario `j` and
   again by scenario `v` part 6.
6. **An `--expect-digest`-style flag closing the review→accept window.**
   **Refused, no trigger.** One operator, one machine, seconds apart, and the
   `profile-change` Decision records the diff that was **actually** accepted, so
   the record cannot lie about it. Named as a trade in §9 (D-R) instead.
7. **A gate requiring that a person ran `init` before `init --accept`.**
   **Refused, no trigger** — it is theatre, and no other acceptance in this
   product has one.
8. **Any schema move.** **Refused as unnecessary**, and this is a result rather
   than an omission (D-G): everything this increment adds is **derived**, and
   ADR-0036 D-D's rule — the derived sentence is never recorded — applies
   unchanged.
9. **A twelfth self-hosting fact.** **Not taken, and the reason is recorded**
   (D-O).
10. **A nineteenth boundary guard.** **Not taken, and the reason is recorded**
    (D-G). The claims at risk — a rescan writes nothing, Studio gains no control —
    are unchanged and are held by `previewProfile` having no write path at all, by
    guards 9 and 15, and by tests.
11. **Build-order step 8.** **Not taken and not dropped** — still **blocked**. Its
    wording is not touched, not reworded, not moved.
12. **Invariant 7 and §7 entry 19.** **Not taken, and not fired.** Its trigger has
    not fired and it is **not owner-fireable**.
13. **A timer, unattended operation, a daemon, a scheduler surface, a chooser.**
    **Untouched**, §7 entry 2's machinery half, wording unchanged. **No timer is
    installed on any machine.**
14. **Resume of any kind.** Untouched.
15. **Any Studio control.** Untouched. Studio gains **one static note** and no
    control. §7 entry 11's cut — accepting a Procedure, a Brief or a Profile from
    the browser — keeps its own trigger, unchanged and unrewritten.

**Nothing is removed from the deferral ledger, no trigger's wording is rewritten,
and §7 gains exactly one entry (D-M).**

### D-B. The finding, stated exactly

**Two registers, derived from the code rather than asserted.** A `ProfileDiff`
carries two halves, and they answer different questions:

- **`facts`** are what the deterministic scanner **read**: `project-name`,
  `package-manager`, `test-command`, `module-system`, `node-version`,
  `bound-command`, `language`, `version-control`, each with its source and
  confidence. Nothing at Run time ever reads one. A fact is a **record** of what
  the declaration held when a person accepted it;
- **`commands`** are what a Run **executes**. `startRunCommand` resolves every
  `command_ref` and `worker_ref` against the **currently accepted** Profile, at the
  moment the Run starts, and runs `spec.argv` with `spec.timeoutMs`,
  `spec.maxOutputBytes` and `spec.envAllowlist`. A binding is **authority**.

**And here is the asymmetry nobody had named.** A **fact** moves because the
**project** moved: `.node-version` changed, a script's body changed,
`package.json#name` changed, a `tsconfig.json` appeared. A **binding** moves
because a **person asked** — `--test-script`, `--bind-command`,
`--command-timeout`, `--command-output-bytes`, `--command-env` — **or** because the
project changed the package manager it declares, which is the one tree change that
reaches an `argv`. It is the only one, because `argv` is
`[...packageManagerRunPrefix, scriptName]` and nothing else in the tree is in it.

**So the load-bearing consequence:** a project can change what its declared test
command actually **does**, arbitrarily, and Continuity will run the new thing under
the old acceptance. Nothing refuses: `profile.json`'s bytes did not move, so
`requireAcceptedProfile` loads it; `assertCommandRefsBound` checks **names**; the
executor runs `spec.argv`. The Profile's `test-command` fact still asserts the old
value, and the record is a record of a moment — correct, and not a gate. The rescan
is the only thing that ever notices, and only when asked.

**A third thing follows, and it is the one that makes the review worth changing.**
Because a bound command is named by an **already-accepted** Procedure and resolved
late, accepting a **binding** diff changes what an accepted Procedure will execute
**without that Procedure being re-reviewed**. On Nestfolio today, four accepted
Procedure versions name `delegated-worker` and every Procedure that verifies
anything names `test`. A person reading `command "test" changed: argv A → B` is
told none of that.

**What Continuity must NOT say, and this is the line the design drew against
itself.** The tempting next sentence — _"this fact may no longer be true"_ — is a
claim it has not looked to support, and the phrases it would compress into (`out of
date`, `up to date`, `in sync`) are already on rule 11's forbidden list from
increment 28. **The review says what accepting does. It never says that anything is
stale.** The product's answer to "is this fact still true?" is the rescan itself,
and the rescan is what the person is already looking at.

**The invariant, unmoved.** Invariant 8's words — _"Rescans propose diffs; they
never silently rewrite accepted configuration"_ — are **true today and stay exactly
as they are**. Nothing here weakens or reinterprets them. What this increment adds
is the sentence the invariant never promised and a reviewer needs: what accepting
the diff **does**.

### D-C. The second finding: there are three approvals, and the spec lists two

Core spec **§4.3** opened: _"Two approvals exist, both already shipped"_ —
accepting a Case, and authorizing a Run. **There are three.** Accepting a Project
Profile is a recorded approval with its own Decision kind (`profile-change`), its
own validated reason code, its own supersession-by-id, and its own binding
mechanism: the Profile refuses to load unless its bytes still hash to the digest
its acceptance event recorded, and since C6's second half (ADR-0024 D-F) the
acceptance event carries the Profile's own canonical bytes, so **every superseded
version stays reconstructible from the record forever**.

§4.3 mentioned the Profile three times — the drift refusal, a parenthesis about
superseding acceptance, and the credential rule — and never as an approval. **The
document that says what this product's approvals are did not list the approval
invariant 8 is about.** That is a plausible structural reason this invariant's
change half stayed unexercised for four increments while everything around it was
proved twice on real repositories: nothing in the spec's own authority section
pointed at it.

The correction is small and additive: **§4.3 names three approvals**, nothing is
deleted, and the register statement from D-B lands there, because §4.3 is exactly
"what actually binds them".

### D-D. What the review says, and the one function that says it

**One function**, `profileRegisterLines`, in `packages/core/src/profile-diff.ts`,
beside `summarizeProfileDiff` and `describeBoundChanges`, taking a `ProfileDiff`
and a tense and returning the lines. Two surfaces call it (D-E).

**What it says, per register, and only for the registers that moved:**

- **facts moved** → a fact is what the deterministic scan read in the project's own
  declaration; accepting these changes **the record**, and does not change what
  Continuity runs. Continuity runs the project's declared commands by **name**, so
  what those commands do today is the project's own — this review is how the record
  is brought back level with it;
- **bindings moved** → a bound command is what a Run executes. Accepting these
  changes what **every accepted Procedure that names them** will execute at the
  next Run; **no Procedure is re-accepted, and none has to be**. It names no
  Procedure (D-A cut 3);
- **a binding was removed** → any Procedure naming it refuses to start, by name,
  before anything runs. **This branch is unreachable through the public surface
  today** — `previewProfile` always re-applies every accepted binding, and the
  scanner refuses a name the manifest does not declare, so `diffCommands` never
  returns `removed` outside a hand-built input. It is covered by the function and
  by a **unit test**, which is the honest place for it, exactly as ADR-0036 D-M
  part 5 put the unreachable base-ref refusal in a unit test. The code says the
  branch is unreachable, with the reason;
- **nothing moved** → nothing. The no-change path keeps the words it has.

**`RESCAN_HONEST_LIMIT` gains its converse clause.** It named only what the scan
does not see (_"A new script nobody binds produces no diff"_). It gains the other
half: a bound command is run **by name**, so a change to what that script _does_ is
proposed here and was never required before a Run. Both halves in one place,
because both are the same honesty.

**The sentences are derived and never recorded.** The `profile-change` Decision's
summary keeps exactly the words it has — `summarizeProfileDiff`'s output, which
already labels facts and commands by word. ADR-0036 D-D's rule applies unchanged:
the record carries the facts, and every surface derives the sentence.

### D-E. Where it is said

**Three surfaces. Two share one function; the third is static, and the reason
matters.**

1. **the rescan review** — `renderRescan`'s changed branch, after `diffLines` and
   before the accept line. The person is reading it in order to decide;
2. **the accept readout** — `cli.ts` case `'init'`, the superseding branch. It
   matters most for the person who typed `init --accept` without ever typing
   `init`, which nothing forbids (D-A cut 7). Same function, same words, in the
   past tense; **never a second phrasing of the same claim**;
3. **Studio's Project page** (`ProjectView.tsx`) — **one static note**, beside the
   two it already carries. It must be static, and this is not a shortcut: Studio
   renders the **accepted** Profile and never a diff, so there is no diff
   consequence to derive; and `apps/studio/src` imports only **types** from
   `@continuity/contracts`, which erase, so no core function can reach the browser
   bundle without breaking guard 15. What the page needs is the register statement
   itself. **No control, no act, no payload change, no snapshot field.**

**`renderProposal` — the first-scan review — gains nothing**, and this is a
decision rather than an oversight: the consequence sentences are about what
accepting a **change** does, and a first acceptance changes nothing. Adding a
variant there for symmetry is the failure mode ADR-0026 D-D warns about from the
other side.

### D-F. Wording rule 18, and the rules that need nothing

**Seventeen become eighteen**, and no rule is deleted or amended. Rule 18, in the
module's own voice:

> **18. A Profile review says which register moved, and what accepting it does.**
> A surface rendering a rescan diff separates what moved in the **record** — the
> deterministic facts, which say what the project's declaration held when they were
> read — from what moved in the project's **authority** — the bound commands, which
> are what a Run executes. For a fact it says that accepting changes the record and
> does not change what Continuity runs; for a binding it says that accepting changes
> what every accepted Procedure naming it will execute at the next Run, and that no
> Procedure is re-accepted. It never says that an accepted Profile, or a fact in it,
> is stale, out of date, or no longer valid: a record is a record of a moment, and a
> rescan is how a person asks again. It never names which Procedures those are — a
> list would be wrong the moment one is accepted after the review — and it never
> claims that a bound command's script still does what a fact says, because
> Continuity runs the command by **name** and never reads what the script became.

**Rules 2, 3, 6, 7, 10, 11, 16 and 17 were re-read and need nothing.** Rule 3's
subject is a source revision and a published change, and rule 18 explicitly forbids
the staleness form rule 3 exists to refuse. **Rule 11's phrase list already carries
`up to date`, `out of date`, `needs rebase` and `in sync`** — added by increment 28
for the base branch, and they are exactly the four words a Profile renderer would
reach for, so the list gains **nothing**. Finding that a rule already covers a new
surface is a result.

### D-G. The budgets, and the contracts that do not move

| Budget                                             | Was       | Becomes                           |
| -------------------------------------------------- | --------- | --------------------------------- |
| Nouns (§3)                                         | 8 + Brief | **unchanged**                     |
| Event types                                        | 17        | **unchanged**                     |
| Official Checks                                    | 4         | **unchanged**                     |
| Reason codes                                       | 26        | **unchanged**                     |
| Executors                                          | 5         | **unchanged**                     |
| Exit codes                                         | 0/1/2/3   | **unchanged**                     |
| Boundary guards                                    | 18        | **unchanged** (D-A cut 10)        |
| **Wording rules**                                  | 17        | **18**                            |
| **§7 entries**                                     | 19        | **20** (D-M)                      |
| Provider **write** operations                      | 2         | **unchanged, and none performed** |
| Provider **read** operations                       | 4         | **unchanged, and none performed** |
| CLI verbs, flags, application commands and queries | —         | **unchanged**                     |

**Every contract version stays exactly where it is:** event envelope **0.9.0**, run
explanation **0.5.0**, profile diff **0.1.0**, project profile **0.1.0**, profile
proposal **0.1.0**, Check definition **0.3.0**, semantic convention **0.4.0**,
Procedure definition **0.4.0**. **No ledger is touched, no seam is added,
self-hosting fact eleven's seam count stays at one, and both committed ledgers stay
byte-identical** apart from the events this increment's own Cases append.

**That is the increment's quiet evidence**: everything it adds is derived from what
the record already carries. A surface that needed a schema move to tell the truth
about a diff would have meant the diff was recording the wrong things.

### D-H. The real act: Nestfolio's declaration moves

_Recorded verbatim in "The real act" below._

**One tree change, one review, one acceptance. No Signal, no Case, no Run, no
Brief, no Procedure, no push, no pull request, no issue, no tag — and no network
request of any kind.** This is the first increment since 23 that reaches no
external service, and that is its **shape**, not a limitation.

The CLI is the **packed artefact installed as a sidecar** in temporary space and
invoked against Nestfolio's tree from outside it — the same route ADR-0032 records
and the previous two real acts used. Never a workspace import, and no path into
either repository is encoded in any tracked file.

**The change, and why a maintainer would make it for their own reasons.** In
Nestfolio's `package.json`, two script keys are renamed:
`test:continuity-level1` → `test:continuity` and `test:continuity-level1:tap` →
`test:continuity:tap`. The motivation is **observed in the repository, not
invented**: the suite those scripts name — `tests/continuity-level-1.test.mjs` —
now carries two assertions that are not about level 1 at all (increment 27's, about
the `NODE_OPTIONS` convention; increment 28's, about the integration prefix across
six files). The name `test:continuity-level1` has stopped describing what it runs,
and renaming a script whose name has gone wrong is the most ordinary maintenance
act there is. **The test file itself is not renamed** — minimal, and the file is
not what Continuity binds.

**Two commits, not one**, and the split is the honesty: the rename is the project's
own act, and the acceptance is Continuity's record of a human's judgment about it.

**What this act proves, and what it does not.** It proves that a real project's
declaration moved, that the rescan proposed the diff, that a person read it and
accepted it, and that the accepted Profile is now different — **invariant 8 in
full, on a real consumer, once**. It proves nothing about a second consumer, a
second machine, a second day, or a declaration that moved in any other field. It
verifies nothing: no Check ran, no Run started, and **counting a moved fact is not
checking anything**. And it does not close the gap D-B names, because the gap is
not a defect to close.

### D-I. The Nestfolio scope, named exactly

Authorized in this phase, and **nothing beyond it**: two script keys renamed in
`package.json`; `.continuity/profile.json`, rewritten by the acceptance;
`.continuity/ledger/events.jsonl`, appended by the acceptance (two events); and
**two local commits** in Nestfolio's own tree.

Explicitly **not** in scope, in Nestfolio: any other file; the test file's name or
contents; **the increment-27 red assertion, which is not touched**; any Signal,
Case, Brief, Procedure, Decision or Run; `continuity poll`; any push, tag, pull
request, issue, merge, comment, review, label or branch; and **any read of any
provider**. Outside this list Nestfolio is treated exactly as read-only evidence.

### D-J. The refusal to design against, and where it is structural

**"Propose, never apply" is structural, not careful**, and each of these is a
pointer at the code rather than an assertion:

- **`previewProfile` has no write path at all.** It calls `ports.scanner.scan`
  (read-only) and `diffProfile` (a pure function). It cannot reach
  `ports.profiles.write`, `session.apply`, or the ledger;
- **the only writer is `acceptProfileProposal`**, reachable only from
  `init --accept`, which refuses without a reason code that
  `assertDecisionReasonCode` accepts;
- **`acceptProfile` in the engine refuses three things**: a second acceptance
  carrying no supersession, a supersession naming a profile that is not the
  accepted one, and a supersession on a project that has none;
- **the comparison basis must itself be the accepted content**: both
  `previewProfile` and `acceptProfileProposal` refuse a `profile.json` whose bytes
  no longer match the acceptance digest, so a hand-edited file cannot decide what a
  rescan changed;
- **an unchanged proposal is an honest no-op decided by content**, never by the
  existence of a profile;
- **Studio cannot accept a Profile**, and the refusal is **filed** rather than
  merely absent: §7 entry 11 lists _"accepting a Procedure, a Brief or a Profile
  from the browser"_ with its own trigger. **Its wording is not touched, and it
  does not fire.**

**And one honest exception, named rather than hidden.** There **is** a write
reachable from the rescan path: `requireAcceptedProfile`'s interrupted-acceptance
completion, which rewrites `profile.json` **without the writer lock** (ADR-0026
D-C, F3). It is bounded to bytes an acceptance event already pinned, it appends
nothing, and it cannot invent, supersede or re-accept configuration. Restating it
here is deliberate: a reader should not have to discover that "the rescan writes
nothing" has an asterisk.

### D-K. Whether a rescan may run inside a Run — no, and what that costs

**It cannot, and three independent things say so:** there is no executor that
accepts an artefact (the five are `command`, `check`, `inference`, `delegation`,
`publish`); nothing in this product spawns `continuity`, which the self-hosting
facts hold by name; and an acceptance is invariant 8's _reviewed_ — a human act
with a reason code.

**The cost, stated plainly: nothing in the product ever notices that a declaration
moved.** Drift is found when a human types `continuity init`, or indirectly when a
Run's command step fails because a script vanished. That is the same shape as
"nothing observes a merge" (invariant 7, §7 entry 19), and it is named the same way.

**And one thing that is already free, which is why §7 gains nothing for it:** a
rescan **writes nothing**, so an operator's own `cron` line running `continuity
init` is already a drift monitor that cannot act. There is nothing to build, no
entry to file, and no trigger to invent. Continuity does not install the line, read
it, or know it exists — §6 step 4's own words.

> **Note added 2026-07-30 (increment 30, ADR-0038 D-G). Nothing above is
> rewritten, deleted or reworded; this says that one sentence is narrower than it
> reads.**
>
> _"Nothing in this product spawns `continuity`"_ is **true**, and the
> self-hosting facts hold it by name: no executor, no surface and no code path in
> Continuity starts a `continuity` process. What it does **not** say, and a reader
> could take it to say, is that no `continuity` process can be started during a
> Run.
>
> **A declared command is not Continuity.** A `command` step runs the project's own
> script **by name**; the script's body was never reviewed, its environment is the
> reviewed allowlist and every real one contains `PATH` and `HOME` because a real
> script needs them, and since **C3** the writer lock is free while the step
> executes. So a project's own script could call `continuity case accept <id>
--reason <code> --may-publish` and it would succeed — where before increment 22
> it would have deadlocked on the writer lock, which was a barrier nobody designed
> and which is gone.
>
> **It grants nothing that was not already available.** The script is arbitrary
> code running as the operator, and anything running as the operator can append to
> `.continuity/ledger/events.jsonl` with a text editor; §9 has conceded exactly
> that from the beginning. What a schedule removes is the only thing that ever
> watched it — a person, at a terminal, within seconds. **No mechanism is built**:
> a marker a script can `unset` is theatre, and a re-entrancy ban would break a
> project whose script honestly calls `continuity list`. It is recorded as a trade
> in §9, and §7 gains no entry.

### D-L. What happens to everything the old acceptance pinned — the proof

**The answer is "no new surface", and here is the proof rather than the
expectation:**

- **no Run cites a Profile.** `run.schema.json`'s properties are `run_id`,
  `case_id`, `attempt`, `procedure_id`, `procedure_version`, `procedure_digest`,
  `resolved_checks`, `execution`, `verification`, `source_revision`,
  `resumes_run_id`, `started_at`, `started_by`, `decision_id`, `signal_id`,
  `trace_id`, `correlation_id`, `causation_id`. **There is no profile field**, and
  there never was;
- **every command step records the `argv` it ran** — `action: spec.argv.join(' ')`
  — so what executed is on the record independently of any Profile version;
- **every superseded Profile is reconstructible from the record**, whole: C6's
  second half puts the Profile's own canonical bytes in `profile.accepted`
  (ADR-0024 D-F), and the ledger is append-only;
- **no Decision is invalidated.** A Run is authorized by a `case-acceptance`
  Decision; a Profile version is accepted by a `profile-change` Decision. They have
  different kinds and different targets, and neither names the other;
- **no Check result binds a Profile.** A result binds the Check definition it
  evaluated and, through Proof, the evidence it read.

**Therefore nothing in the record becomes false when a Profile is superseded, and
there is nothing for a surface to say.** Saying it — "this Run's Profile is no
longer the accepted one" — would require comparing a recorded fact to current
state, which is wording rule 3's territory, and would be false besides: the Run did
not use a Profile version, it used a resolved `argv`, and it recorded it.

**The trade this produces, and §9 gains it (D-R):** no surface can answer "which
Profile version was in force when Run X ran". It is derivable from ledger order and
**nothing derives it**, deliberately.

### D-M. Revoking a binding: §7 gains entry 20, and no flag is built

**ADR-0016's own review prompt, unanswered for twenty-one increments:** _"The
rescan re-applies every accepted binding, and removal of a binding has no dedicated
surface… Is an explicit unbind flag worth its surface area in a later increment?"_
Increment 29 answers it: **no, and it stops being a review prompt and becomes a row
with a trigger.**

**The facts behind the row**, all checkable: `previewProfile` computes
`bindCommands` as the **union** of every accepted binding and anything typed, and
the scanner refuses a name the manifest does not declare — so once accepted, a
binding can be removed only by the project deleting the script. Two consequences:
`diffCommands`'s `removed` branch is **unreachable through the public surface**,
and there is a concrete dead end — a project that bound `lint` and later wants
`lint` to be its **test** binding is refused (`"lint" is already the reviewed test
binding`) and cannot unbind it.

**§7 gains entry 20:** deferred mechanism — revoking a reviewed binding, a way to
remove a bound command from the accepted Profile while the project keeps the
script; simplest stand-in today — the project deletes the script, and the
scan-refusal path plus a rebinding does the rest; trigger — the first operator who
wants Continuity to stop being able to run a command whose script the project is
keeping, **or** the first project that must make an already-bound script its test
binding.

**Nothing is removed from the ledger and no existing trigger's wording moves.** The
`removed` shape stays exactly as it is — the schema, the diff, the summary and the
render are all the right shape for it, and deleting them would turn the future flag
into a schema change.

### D-N. The proof set, and what it does not prove

- **Consumer scenario `v` — "the body moved, and the binding did not"** — at the
  packed CLI, hermetic, on its own copy of a fixture consumer, with every fact read
  from the **ledger** and every sentence read from the render, because half of what
  this scenario asserts is what a person actually reads. In seven parts:

  1. onboard bound to a declared script; a Case with declared conditions verifies
     **green**;
  2. **the project changes what that script does** — the body, not the name — so
     the suite now fails one declared assertion. **Nothing refuses**: the Profile
     still loads, the Run still starts, the recorded `action` is
     **byte-identical** to the earlier Run's, and the Case **blocks** on the named
     Check. This is the increment's central claim, executed rather than asserted;
  3. the rescan proposes a **fact** diff — the `test-command` fact's value moved —
     and **no command diff**, asserted as an **absence**;
  4. the review says **which register moved and what accepting does**, and it does
     **not** say the Profile is stale: asserted as an absence against rule 11's
     phrase list;
  5. accepting it is a superseding acceptance whose new Profile's `commands` are
     **byte-identical** to the previous one's — the record moved and authority did
     not. Asserted from the two `profile.accepted` events, not from stdout;
  6. then the **other** register: a reviewed bound moves (`--command-timeout`), the
     review says accepting changes what Continuity will execute at the next Run
     under the Procedures that name it, and after accepting, a Run's recorded step
     carries the **new** bound;
  7. **the real act's exact path, hermetically**: the bound script is **renamed**;
     `continuity init` reports the scanner refusal **as the diff**, naming the
     declared scripts and writing nothing; `--test-script` rebinds and the diff
     carries a **command** change and a `test-command` fact whose value is
     unchanged and whose **source** moved.

  Assertions rise from **625**. **Scenarios `a`–`u` stay byte-untouched** — the new
  claims go in the new scenario rather than being sprinkled into the scenario that
  already proves the rescan machinery exhaustively;

- **`pnpm test:runner-arc` stays at seven branches and 65 assertions**, and the
  reason is recorded rather than left as a silence: the arc proves the
  delegated-run machinery, there is no rescan anywhere in it, and this increment's
  whole subject is a review a human reads;

- **Demo scenario `X`**, endings to **twenty-four**, narrating in plain words: your
  declared command is run **by name**, so changing what it does needs no permission
  from Continuity; the Profile's facts are a record of a moment; a rescan is how a
  person asks again; and accepting a fact is not the same act as accepting a
  binding. **Demo scenarios `A`–`W` stay byte-untouched**;

- **Unit tests**: the new function in every state — facts only, bindings only,
  both, a **removed** binding (the unreachable branch), a scan refusal, and no
  change; the honest limit's new clause; rule 18 asserted over the rendered review
  and over the accept readout; and the absence of every forbidden phrase in both;

- **Component and end-to-end tests**: Studio's Project-page note, with rule 11
  re-run over the page;

- **`pnpm guards`** — eighteen, guard 1 at **zero** exceptions, guards 9, 14, 15,
  16, 17 and 18 unweakened;

- **`pnpm test:tap`** — **eleven** facts, and the one that matters here stays green
  on its own terms: _"a fresh deterministic scan proposes no change to the accepted
  Project Profile"_, about **this** repository (D-O);

- **`pnpm contracts:check`** — with **no version moved**, which is itself the
  assertion (D-G);

- **the real act**, recorded verbatim (D-H).

**What this increment does not prove, and every report says so:**

- **it verifies nothing.** No Check ran in Nestfolio, no Run started, and a moved
  fact that is accepted has been **recorded**, never checked;
- **it does not close the gap in D-B**, because the gap is the product's own
  posture: a bound command is run by name and always will be;
- **it proves nothing about a second consumer, a second machine, a second day**, or
  a declaration that moved in a field other than the one it moved in;
- **invariant 7 is still not demonstrated**, invariant 6 is exercised only in this
  repository's own self-hosted Case, and **build-order step 8 is still queued and
  still blocked by name**.

### D-O. Self-hosting: eleven facts, no twelfth

This repository's own increment-29 Case, opened with `case open --from` and
accepted at a terminal, verified by its own Run through
`project.increment-is-complete@1.0.0`, `[command → check]`.

**Eleven facts, and no twelfth, and the reason leads rather than trails.** The
**stability** half of invariant 8 is already asserted about this repository on every
single run, by one of the eleven: _"a fresh deterministic scan proposes no change to
the accepted Project Profile"_ (ADR-0016), beside its twin _"the committed Project
Profile still matches its acceptance"_. Nothing this increment builds adds a claim
about this repository that those two do not already carry, and the **change** half
cannot be asserted here without moving this repository's own declaration for no
reason — which is staging a change to manufacture an assertion, and ADR-0036 D-N
refuses it by name. **No Procedure is invented, no script is edited, and no fact is
added.**

Because this increment changes no `package.json` script and no `.node-version` in
**this** repository, both of those facts stay green untouched.

### D-P. The sentences that stop being true

Each is **replaced with what is true instead**, and **none is deleted**:

1. **Core spec §4.3**, first line. _"Two approvals exist, both already shipped."_
   **There are three** (D-C). The Profile's acceptance joins the list with what
   binds it: the digest recomputed at every load, the acceptance event carrying the
   Profile's own bytes so every version stays reconstructible, and supersession by
   id. Nothing in the existing two bullets is reworded;
2. **Core spec §4.3** gains the register statement from D-B;
3. **Core spec §4.9.** _"superseding Profile acceptance, drift refusal and the
   widening (inc 8)"_ gains its clause: proven then, and **exercised on a real
   consumer's real declaration for the first time in increment 29**;
4. **Core spec §9** — D-R's three paragraphs;
5. **Core spec §7** — entry **20** (D-M), and the paragraph above the table that
   records what the ledger gained and why;
6. **`docs/decisions/0016-rescan-diffs-and-the-widening.md`** — a **dated appended
   note**, deleting nothing and rewriting nothing. It says two things: the claim
   _"the change half of invariant 8 is proven on the fresh consumer"_ and
   _"demonstrates invariant 8 in full for the first time"_ were true of the
   **machinery on a fixture consumer**, and the bound the original wording did not
   name is where the real one now is; and the unbind review prompt is **answered** —
   refused, with §7 entry 20 carrying the trigger. **ADR-0016 is not rewritten**,
   exactly as ADR-0032 was not;
7. **The review guide** was read and needs nothing.
   `docs/product/concept-model.md` and `docs/product/vision.md` were read and need
   nothing — said here rather than edited into them.

### D-Q. What stays queued, and why

- **build-order step 8** (resuming a delegated Run) is **blocked**, not merely
  queued — ADR-0035 D-B's three refused sources. **Its wording is not touched.** A
  delegated Run is redone, not continued;
- **invariant 7 / §7 entry 19** (the feedback Signal) has never been demonstrated,
  its trigger has **not** fired, and it is **not owner-fireable**;
- **revoking a reviewed binding** — new §7 entry 20, refused with a trigger (D-M);
- **the timer and unattended operation** (§7 entry 2's machinery half) is untouched.
  **No timer has ever run on any machine;**
- **every Studio control** beyond the one ADR-0033 landed keeps its own trigger,
  including accepting a Profile from a browser;
- **semantic scan suggestions.** The scanner produces `method: 'deterministic'` and
  has no way to produce anything else, which is what keeps invariant 8's "label
  semantic suggestions" clause honest by construction. Untouched, and named because
  this is the increment where a reader will wonder.

### D-R. What §9 gains

1. **A Profile records what a declared command said, and runs it by name.** So a
   project can change what Continuity executes without any Continuity review at
   all, and nothing refuses. The rescan is the only thing that looks, and only when
   a human asks. Refusing instead was considered and rejected: it would turn every
   ordinary edit to a declared script into a wall across the only road;
2. **No surface can say which Profile version a Run ran under**, and none should.
   It is derivable from ledger order and nothing derives it: a Run records the
   `argv` it executed, which is the fact that matters, and a surface comparing a
   recorded Run to a current Profile would be one step from the staleness claim
   wording rule 3 refuses;
3. **A Profile is accepted on the second scan, not the one that was read.**
   `continuity init` prints one deterministic scan's diff; `continuity init
--accept` runs another and accepts that. On one machine with one operator the
   window is seconds, the `profile-change` Decision records the diff that was
   **actually** accepted so the record cannot lie about it — and nothing requires a
   person to have read the first one at all.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this session's.
Worth recording:

1. **The scenario the handoff called `i` is `h`.** The handoff's reading list names
   `tools/consumer-test/run-consumer-test.mjs`, "scenario **i**
   (`runGrownConsumerScenario`)". `runGrownConsumerScenario` prints `── Scenario h`;
   scenario `i` is `runSpecTwinScenario`, the tracked-bytes copy. The scenario that
   "already proves the rescan machinery exhaustively", which D-N says the new claims
   must not be sprinkled into, is therefore **`h`**. Nothing was touched in either.
2. **The reviewed bound that moves in scenario `v` part 6 is the output limit, not
   the timeout.** D-N part 6 named `--command-timeout` and required that "a Run's
   recorded step carries the **new** bound". The record carries **no timeout**: a
   `run.step.completed` step records `action` and `command_result`, and nothing
   about a spec's bounds. So a timeout move could only have been asserted from the
   accepted Profile, which asserts the acceptance rather than the Run. The output
   limit is the one reviewed bound whose effect the record **does** carry: with
   `--command-output-bytes test=1024` the step's `command_result.stdout` reports
   `truncated: true` at ≤ 1024 bytes and every declared condition fails closed with
   `output-truncated`. The claim D-N wanted — the next Run of an **unchanged,
   already-accepted** Procedure ran under the new bound — is therefore asserted from
   the ledger rather than inferred, and deterministically. Same register, same
   claim, a bound the record can prove.
3. **`profileRegisterLines` takes a narrow structural view, not a `ProfileDiff`.**
   `renderRescan` holds a presentation shape of the diff, and converting it to the
   domain record to derive a sentence would have been ceremony. The parameter type
   is `ProfileDiffRegisterView` — which halves hold entries, and the change kind,
   and nothing else — exactly as `describeBoundChanges` takes `ReviewedSpecView`.
   The narrow type is also the proof that no diff **content** can reach the
   sentence.
4. **The accept readout appends through one formatting wrapper**,
   `acceptedRegisterNote` in `render.ts`. `render.ts`'s own docstring says
   "rendering, and nothing else", and the wrapper adds the blank line and nothing
   more; the claim itself still comes from the one function in the domain. **There
   is no second phrasing anywhere**, and a CLI test asserts the past-tense form is
   present and the present-tense form is absent.
5. **Every load-bearing phrase is laid out to sit whole on one line.** The first
   draft broke "does not change what Continuity runs" and "by name" across line
   ends, which made two assertions about wrapping rather than about wording. The
   lines were reflowed instead of the assertions loosened.
6. **A blank line separates the two register blocks**, because "two registers stay
   two" is as true on the page as in the type, and the first draft ran them
   together.
7. **The demo's two false "newest" claims were corrected.** `run-demo.mjs` had
   scenarios V **and** W each opening "Scenario … is the newest". Only one can be.
   Both now say what they are, and X carries the word. These are the only two
   deletions in that file; every other demo scenario is byte-untouched.
8. **The Nestfolio ledger's arithmetic in D-H was lines, not events.** D-H said the
   ledger would go "**93 → 95** events". 93 was the **line** count. The acceptance
   appends **one transition line carrying two events**, so the true figures are
   **93 → 94 transition lines** and **126 → 128 events**. Recorded because a report
   that repeated the handoff's number would have been wrong in the same way twice.
9. **The self-hosting Signal envelope needs `data.mutation_authority` and
   `data.evidence_refs`.** Not a design point, but the first attempt was refused by
   the schema and the refusal is worth having on the record next to the act: the
   envelope is validated before anything is recorded.
10. **The end-to-end rule-18 assertion is scoped to the Project region, and the
    reason is a finding rather than a convenience.** Written first over the whole
    page body, it failed — on **this increment's own Case text**. The
    increment-29 Case's recorded `intended_outcome` contains the words _"out of
    date"_, inside the sentence saying that no surface anywhere says them. The
    ledger is append-only and the Case is opened, accepted, run and committed, so
    **it is there for good.** The assertion was rescoped to the surface the rule is
    actually about, which is what `studio-wording.ts` already says in its own
    docstring: _"the rules constrain the page's own words, never a record it
    shows"_ — a page that hid a recorded value would be lying about the ledger.

**The finding that deserves more than a deviation entry.** `studio-wording.ts` says
of `FORBIDDEN_CLAIMS`: _"each one is a **claim a renderer would have to invent**:
none of them can appear in a Decision, a Case title, a step action, a Check name, or
any bounded output, which is what makes 'assert it over the whole artifact' a
legitimate check rather than a ban on quoting the record."_ **That property is now
false, and this session broke it** — by writing a phrase from the list into a Case's
intended outcome while explaining that the product never says it. Nothing in the
product enforces the property, and nothing checks it: the list is asserted over
**rendered CLI output** and over **component-test snapshots**, never over a page
built from this repository's own ledger, so no existing assertion caught it and none
would have. The consequence is bounded and precise: an assertion of the phrase list
over a whole real page is no longer legitimate for **this** repository, and a future
session that adds one will find this Case rather than a defect. Two honest options
exist and neither is taken here, because both are design decisions rather than
mechanical detail: state the property as a **rule about how a Case is written** and
check it where Cases are authored, or narrow every phrase-list assertion to the
surface's own words by construction. It is carried into `inc30-design.md` as a
named finding.

> **Note added 2026-07-30 (increment 30, ADR-0038 D-M). Nothing above is
> rewritten, deleted or reworded; this says where the finding was answered.**
>
> **Increment 30 took the second option**, in the minimal form.
> `studio-wording.ts`'s comment now states the **true** property: the rules
> constrain a surface's **own words**, and asserting the phrase list over a whole
> artifact is legitimate exactly when every word in that artifact is the product's
> own — which a rendered CLI readout and a fixture-authored component snapshot
> are, and a page built from a real ledger is not. `studio.test.ts`'s
> whole-snapshot assertion keeps its shape and gains one sentence saying why it is
> legitimate there.
>
> **The first option — a rule about how a Case is written, checked where Cases are
> authored — was refused, with no trigger.** A Case's `intended_outcome` is the
> human's own words, and a product that refused a person's sentence because it
> contained a phrase would be deciding what they may say.
>
> **The falsity is now pinned against data, and the red found more than this
> deviation did.** `studio-wording.test.ts`, beside the list, reads this
> repository's own committed Case proposals. Written first as an assertion of the
> **claimed** property, it failed naming **two** offenders, not one: increment
> 29's Case says _out of date_, and **increment 27's says _the ask was
> answered_** — which nobody had noticed. Both sit inside sentences explaining
> that no surface ever says them, and the ledger is append-only.
>
> **No nineteenth wording rule, no change to `FORBIDDEN_CLAIMS`'s contents, and no
> new guard.**

**No design-level conflict arose.** No schema version moved, no flag was added, no
noun was added, and nothing refuses on drift.

## The real act

**Nestfolio's declaration moved, the rescan proposed the diff, a human read it and
accepted it, and the accepted Profile is now different.** This is invariant 8's
change half, on a real consumer, for the first time in twenty-nine increments.

**No network request of any kind was performed** — no push, no tag, no pull
request, no issue, no provider read, no `gh` query, no poll, and no model
invocation. This is the first increment since 23 to reach no external service, and
that is its shape rather than a limitation.

The CLI was the **packed artefact installed as a sidecar** in temporary space
(`npm pack` from `apps/continuity`, then `npm install` into a scratch installer
directory) and invoked against Nestfolio's tree from outside it — the route ADR-0032
records and the previous two real acts used. It was removed afterwards. No path into
either repository is encoded in any tracked file.

**State before, read rather than assumed:** 4200 commits, a clean tree, 93 ledger
transitions carrying 126 events, accepted Profile **`prof-b8cc6c97b28d`** under
`dec-3775af6431ab`, binding `test` → `pnpm run --silent test:continuity-level1:tap`
and `delegated-worker` → `pnpm run --silent delegated-worker`.

**The change, and why a maintainer would make it for their own reasons.** In
`package.json`, two script keys were renamed:

```text
"test:continuity-level1"      →  "test:continuity"
"test:continuity-level1:tap"  →  "test:continuity:tap"
```

The motivation was **observed in the repository, not invented**: the suite those
scripts name — `tests/continuity-level-1.test.mjs` — now carries two assertions that
are not about level 1 at all, both added by Continuity's own increments (27's about
the `NODE_OPTIONS` convention in `apps/e2e-feature-tests/project.json`, 28's about
the integration prefix across six files). The name had stopped describing what it
runs. **The test file itself was not renamed**, and **nothing else in Nestfolio
references either key** — verified by grep before the act: the only occurrences
outside the record were those two `package.json` lines.

### Step 1 — baseline: `continuity init`, before anything moves

```text
Rescan against the accepted Project Profile:
  no change — a fresh deterministic scan proposes exactly the accepted content.
```

The fourth consecutive increment to print that line about Nestfolio, and the last
one for which it is the whole story.

### Step 2 — the project's own hand (commit 1)

`330561ac` — _"rename the continuity level-1 test scripts: the name had stopped
describing them"_. Nestfolio 4200 → 4201.

### Step 3 — the refusal, reported as the diff it is, on a real consumer for the first time

Recorded verbatim, because this path had only ever run on fixtures:

```text
Rescan against the accepted Project Profile.

The deterministic scan could not produce a proposal:
  package.json declares no `scripts.test:continuity-level1:tap`. Continuity selects among the
  scripts the project already declares; it does not invent one. Declared scripts: build,
  cf-smoke, check:typed-fixtures, continuity:activate, continuity:disable, continuity:doctor,
  continuity:inspect, continuity:invoke, continuity:pack:install, continuity:pack:list,
  continuity:pack:resolve, continuity:pack:verify, continuity:procedure:compare,
  continuity:procedure:run, continuity:verify, delegated-worker, deploy, destroy, lint,
  prepare, test, test:continuity, test:continuity:tap.

This mismatch is the diff: the declaration has drifted away from the accepted profile.
Rebind with `continuity init --test-script <name>` (a script package.json declares) and
accept the change, or restore the script the accepted profile binds.
The rescan reads what the deterministic scanner reads — the declaration and the reviewed
selections. A new script nobody binds produces no diff. And a bound command is run by name:
a change to what one of those scripts does turns up here and nowhere else, because nothing
required a review of it before a Run.
Nothing has been written.
```

Exit 0 — a refusal of what the **accepted profile** re-applied is the drift the diff
must report, not a usage error. `git status --short` was empty afterwards: nothing
was written.

### Step 4 — the diff: both registers in one review

`continuity init --test-script test:continuity:tap`, verbatim from the diff onward:

```text
Rescan against the accepted Project Profile:
  fact changed: test-command "node --test --test-reporter=tap tests/continuity-level-1.test.mjs" (package.json#scripts.test:continuity-level1:tap) → "node --test --test-reporter=tap tests/continuity-level-1.test.mjs" (package.json#scripts.test:continuity:tap)
  command "test" changed:
    argv pnpm run --silent test:continuity-level1:tap → pnpm run --silent test:continuity:tap

What moved in the record: a fact is what the deterministic scan read in this
  project’s own declaration. Accepting these changes the record.
  It does not change what Continuity runs: a declared command is run by name, so
  what that command does today is the project’s own — and this is how the record is
  brought back level with it.

What moved in this project’s authority: a bound command is what a Run executes.
  Accepting these changes what every accepted Procedure that names them will execute
  at the next Run. No Procedure is re-accepted, and none has to be: a Procedure names
  a bound command, and the name is resolved when the Run starts.

The rescan reads what the deterministic scanner reads — the declaration and the reviewed
selections. A new script nobody binds produces no diff. And a bound command is run by name:
a change to what one of those scripts does turns up here and nowhere else, because nothing
required a review of it before a Run.
Nothing has been written. Accept this as a new profile version with:
  continuity init --accept --reason reviewed-and-accepted \
    --test-script test:continuity:tap
```

**This is why the two sentences earn their place**, and it is exactly what D-H
predicted: a `test-command` **fact** whose value is byte-identical and whose
**source** moved, beside the `test` **binding** whose `argv` moved. One review, two
registers, two different consequences. D-A cut 4 is vindicated in passing: had
`diffLines` required the same `source` to pair facts, this diff would have read as an
unrelated removal plus an unrelated addition.

### Step 5 — the acceptance

`continuity init --accept --reason reviewed-and-accepted --test-script test:continuity:tap`:

```text
Accepted Project Profile prof-522e96a08811 (mode: observe), superseding prof-b8cc6c97b28d.
Decision dec-eac730727ee8 recorded with reason reviewed-and-accepted: Accept a rescanned
Project Profile for @nestfolio/source in observe mode, superseding prof-b8cc6c97b28d.
Changes: fact removed: test-command "node --test --test-reporter=tap
tests/continuity-level-1.test.mjs" (package.json#scripts.test:continuity-level1:tap); fact
added: test-command "node --test --test-reporter=tap tests/continuity-level-1.test.mjs"
(package.json#scripts.test:continuity:tap); command "test" changed: argv pnpm run --silent
test:continuity-level1:tap → pnpm run --silent test:continuity:tap. The reviewed test command
is the declared "test:continuity:tap" script: pnpm run --silent test:continuity:tap.
Rewrote .continuity/profile.json after the Decision was persisted.
Found an existing .continuity/.gitignore and left it untouched; the local categories
Continuity would have ignored there are evidence/, diagnostics/, and lock.

What moved in the record: a fact is what the deterministic scan read in this
  project’s own declaration. Accepting these changed the record.
  It changed nothing about what Continuity runs: a declared command is run by name, so
  what that command does today is the project’s own — and this is how the record was
  brought back level with it.

What moved in this project’s authority: a bound command is what a Run executes.
  Accepting these changed what every accepted Procedure that names them will execute
  at the next Run. No Procedure was re-accepted, and none had to be: a Procedure names
  a bound command, and the name is resolved when the Run starts.
```

`prof-522e96a08811` accepted at **2026-07-30T00:13:31.831Z** under
**`dec-eac730727ee8`**, superseding **`prof-b8cc6c97b28d`** by id. The Decision was
persisted **before** `profile.json` was rewritten. The ledger went **93 → 94
transition lines**, carrying **126 → 128 events** — one transition holding
`decision.recorded` and `profile.accepted` (see deviation 8).

**Four accepted Procedure versions in Nestfolio name `delegated-worker` and every
one that verifies anything names `test`. Not one was re-accepted, and the readout
says so.** That is the sentence this increment exists to add, printed on a real
acceptance.

### Step 6 — the record is level again

```text
Rescan against the accepted Project Profile:
  no change — a fresh deterministic scan proposes exactly the accepted content.
```

The same words as step 1, and they mean something different now.

### Step 7 — committed (commit 2)

`8faa0924` — _"accept the rescanned profile after the script rename"_. Nestfolio
**4201 → 4202** commits, working tree clean.

**Two commits, not one**, and the split is the honesty: the rename is the project's
own act, and the acceptance is Continuity's record of a human's judgment about it.

### The act's exact footprint

`git diff --stat HEAD~2..HEAD` in Nestfolio:

```text
 .continuity/ledger/events.jsonl |  1 +
 .continuity/profile.json        | 12 ++++++------
 package.json                    |  4 ++--
 3 files changed, 9 insertions(+), 8 deletions(-)
```

Three files, exactly D-I's scope and nothing beyond it. Nothing was pushed:
`origin/main` still reads `cc603692` from its last local fetch. No Signal, Case,
Brief, Procedure, Decision-other-than-this-one or Run exists in Nestfolio from this
increment, and **the increment-27 red assertion was not touched** — it goes green if
Fabio merges PR #44, and this increment started no Run there to see it.

**What this act proves, and what it does not.** It proves that a real project's
declaration moved, that the rescan proposed the diff, that a person read it and
accepted it, and that the accepted Profile is now different — **invariant 8 in full,
on a real consumer, once**. It proves nothing about a second consumer, a second
machine, a second day, or a declaration that moved in any other field. **It verifies
nothing**: no Check ran, no Run started, and counting a moved fact is not checking
anything. And it does not close the gap D-B names, because the gap is the product's
own posture rather than a defect.

## Verification

`pnpm verify` — steps 2–13 — **green by exit code**, as one command, after every
checkpoint above except the act itself and the self-hosted Case. Per step, by exit
code and never by grepping output:

| Step                             | Exit |
| -------------------------------- | ---- |
| `pnpm install --frozen-lockfile` | 0    |
| `pnpm format:check`              | 0    |
| `pnpm lint`                      | 0    |
| `pnpm typecheck`                 | 0    |
| `pnpm contracts:check`           | 0    |
| `pnpm test`                      | 0    |
| `pnpm test:tap`                  | 0    |
| `pnpm build`                     | 0    |
| `pnpm test:e2e`                  | 0    |
| `pnpm test:consumer`             | 0    |
| `pnpm test:runner-arc`           | 0    |
| `pnpm guards`                    | 0    |
| `pnpm demo`                      | 0    |

And the counts inside them: consumer assertions **662/662** across scenarios
**a–v** (up from 625; `a`–`u` byte-untouched, the diff over both consumer files is
insertions only); the runner arc **65/65 in seven branches**, unchanged;
**eighteen** boundary guards, guard 1 at zero exceptions and guard 9's browser-bundle
allowlist at zero; **eleven** self-hosting facts; demo scenarios **A–X** with
**twenty-four** endings; `pnpm contracts:check` green with **no version moved**,
which is itself the assertion.

`test:live`, `test:real-consumer` and `poll-real-tracker` were **not** run, and no
`gh` query was made — there was nothing at a provider to read.

## Self-hosting

This repository's own increment-29 Case: Signal `sig-4e2ef501167c`, Case
**`case-3215c8cf50df`** opened with `case open --from` the committed proposal,
accepted at a terminal under Decision **`dec-1a834ec575b7`** with reason
`outcome-agreed` and **no publish grant**, and verified by Run
**`run-13ccaf11c0d0`** through `project.increment-is-complete@1.0.0`,
`[command → check]`.

**All eleven declared facts passed with Proof.** The two that matter here stayed
green **untouched**, which is what confirms this increment changed no
`package.json` script and no `.node-version` in **this** repository: _"the committed
Project Profile still matches its acceptance"_ and _"a fresh deterministic scan
proposes no change to the accepted Project Profile"_.

**No twelfth fact**, and the reason leads rather than trails: those two already
assert invariant 8's **stability** half about this repository on every single run,
and the **change** half cannot be asserted here without moving this repository's own
declaration for no reason — which is staging a change to manufacture an assertion,
refused by name in ADR-0036 D-N. The change half is on Nestfolio, for real, once.

Ledger **562 → 579** transitions. No Procedure was invented, no script was edited,
and no fact was added.

## Consequences

### Positive

- **Invariant 8 is exercised in full on a real consumer for the first time**, both
  halves on the same repository on the same day, after four increments that kept it
  whole for good local reasons and recorded the avoidance each time.
- **The product now says which register moved and what accepting it does**, in one
  function, on two surfaces, in two tenses — and says it on a real acceptance where
  four already-accepted Procedure versions were affected and none was re-reviewed.
- **The scanner-refusal path ran on a real consumer for the first time** and behaved
  exactly as the fixtures said it would: reported as the diff it is, naming the
  declared scripts, writing nothing, exiting 0.
- **Everything added is derived**, and that is the increment's quiet evidence: no
  contract version moved, no schema moved, no ledger was touched, no seam was added,
  and no guard was needed. A surface that had required a schema move to tell the
  truth about a diff would have meant the diff was recording the wrong things.
- **Two long-open items closed rather than carried**: core spec §4.3 listed two
  approvals and there are three, and ADR-0016's unbind review prompt is answered
  after twenty-one increments and becomes §7 entry 20 with an observable trigger.
- **A behavioural proof that did not exist in any scenario**: the body moved and
  nothing refused, with the recorded `action` byte-identical across the two Runs.

### Costs and risks

- **It verifies nothing.** No Check ran in Nestfolio and no Run started there. Two
  derived sentences are what the product gained, and the honest half of the headline
  says so in the same breath, everywhere.
- **Nothing notices.** A Profile's facts go stale the moment a project edits a
  script, and Continuity keeps running that script by name under the old acceptance,
  without a refusal and without a word. There is no watcher, no timer, no rescan
  inside a Run, and no gate — and there is no surface that hints at staleness,
  because Continuity cannot know without re-reading and re-reading **is** the rescan.
- **The review→accept window is real and unclosed** (§9, D-R item 3). `init` prints
  one scan's diff; `init --accept` runs another and accepts that. The Decision
  records the diff that was actually accepted, so the record cannot lie — but nothing
  requires a person to have read the first one at all.
- **A dead branch is kept on purpose.** `diffCommands`'s `removed` case is
  unreachable through the public surface; the shape stays so §7 entry 20's future
  flag is not a schema change, and it is covered by a unit test and named in the
  code.
- **This proves nothing about a second consumer, a second machine, or a second
  day**, and nothing about a declaration that moved in any field other than the one
  it moved in.

### What this increment does not demonstrate

Resumption of a delegated or publishing Run (**build-order step 8, still blocked by
name**, its wording untouched); the feedback loop and its guards — **invariant 7 has
still never been demonstrated and §7 entry 19's trigger has not fired and is not
owner-fireable**; semantic scan suggestions (the scanner has no way to produce
anything but `method: 'deterministic'`); delegation, publishing or any external
effect — **this increment performed none and reached no provider**; Context Packs or
Areas; escalation, retry, promotion or learning; MCP; the SQLite read model; OTLP
export; multi-writer concurrency; cancellation or pause of any kind; and any
unattended operation — **no timer has run on any machine**. The grounding Check still
verifies quotation only. **No Run has ever been started from a browser, and none
can be.**

## Review prompts

- The two register sentences are printed at every verbosity, deliberately, because a
  proposal preview is _the_ review artefact for invariant 8. On a diff with one
  moved fact they are longer than the diff they explain. Is that the right trade at
  `quiet`, or should `quiet` carry the diff alone?
- `renderProposal` — the first-scan review — deliberately says nothing about
  registers, because a first acceptance changes nothing. A first-time reader
  therefore meets the distinction only at their first rescan. Is the concept-model
  document the right place to teach it earlier, or is the review the only place it
  is load-bearing?
