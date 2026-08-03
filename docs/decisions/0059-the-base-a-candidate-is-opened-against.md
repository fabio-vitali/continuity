# ADR-0059: The Base a Candidate Is Opened Against

- Status: **Proposed** (2026-08-03, awaiting the increment-36 closing report)
- Date: 2026-08-03
- Scope: runtime increment 36 — **a base branch the provider does not hold is
  observed, said, and never acted through.** One rule at the two moments it can
  be asked: `preflightPublish` refuses at exit 2 before anything is spent, and
  the publish arm declines the pull request at the moment of acting. The read
  that both depend on learns to tell _"the provider has no such ref"_ from
  _"Continuity could not ask"_, which it could not do and which its own docstring
  claimed it did. **No contract version moves.** The increment's real act is one
  delegated, publishing Run on this repository, and the refusal performed for
  real is its proof.
- Stands on **ADR-0029 D-F/D-H/D-I** (an effect's three facts; _everything
  knowable is checked before the worker runs_; what refuses and what happens when
  half of it works), **ADR-0036 D-A cut 1, D-B, D-C, D-D** (the base-branch
  observation, what is refused, and the two facts a record must never blur),
  **ADR-0039 D-H** (refusal precedence by layer), **ADR-0047 D-D/D-E/D-F** (the
  arm observes before it acts; the fifth read; the reservation), **ADR-0048 D-G**
  (candidate-ref inheritance), **ADR-0056 D-L** (increment 33's 403 and the
  sentence about what a preflight cannot close) and **ADR-0058 D-N** (increment
  35's 422). None is re-opened; ADR-0058 D-N gains a dated note.

## Context

The increment-36 design session of 2026-08-03 read the repository at `112d211`
and edited nothing, per its own brief; this record is authored by the
implementation session from that session's design outcomes, in its first commit,
together with the phase-section replacement.

**The finding, measured.** Increment 35's delegated publishing Run spent a real
coding agent's minutes, pushed a candidate branch to the provider, and only then
discovered it could not open a pull request: **HTTP 422, Validation Failed**. The
base branch did not exist. The Run was started from
`runtime/increment-35-the-workers-model-enters-the-record`, a branch this product
may not push and nobody had.

**The product had already read the answer, and it is in this repository's
ledger.** In the same publish step, `.continuity/ledger/events.jsonl` carries:

```json
"intent":   { "base_branch": "runtime/increment-35-the-workers-model-enters-the-record" }
"observed": { "base_branch": { "sha": null, "contains_base_revision": null,
                               "commits_not_on_base_branch": null } }
"act":      { "pull_request": { "attempted": true, "status": 422,
                                "detail": "Validation Failed" } }
```

The base-branch read happens at `publication-act.ts:213`; the `POST` happens at
`:296`. **The product observed `sha: null`, recorded it, and then attempted the
pull request anyway** — and what the record ended up saying about why is the
provider's own word, which explains nothing. The one fact that explains it was
sitting in the same object, unread by anything that decides.

Everything the product did _after_ the failure was right and none of it is in
question: it retried nothing, rolled nothing back, did not delete the branch it
had published, recorded the half-applied effect, printed the compare URL, and
offered the continuation that finished the act without spending the grant twice.
That is `C08` and `C09` and it worked. **What is in question is the order.**

## D-A. The decision: one rule, held at two moments

> **A base branch the provider does not hold is observed, said, and never acted
> through.**

- **Before anything is spent** — `preflightPublish` asks. A Run whose pull
  request would have no base **refuses at exit 2**, having recorded nothing, run
  no worker, and written to the provider not at all. It is the sixth item in
  ADR-0029 D-H's list of five, added on that section's own governing sentence:
  _everything knowable is checked before the worker runs._
- **At the moment of acting** — the arm already asks, one line before the `POST`.
  When the answer is **absent**, the pull request is **not attempted**, and the
  step's own sentence says why in Continuity's words rather than in the
  provider's.

The second half is not a second feature and was not built as one. It is the same
rule at the only other moment it can be asked, and after this increment it is
reachable only in a race — the base branch deleted between the preflight and the
act. The product builds for that race everywhere else in this file
(`observeBranch`: _"refusing to try is what makes that a property rather than a
probability"_), and here it costs no read at all, because the read is already
there and already before the write.

**Why not simply proceed, and let the publish step publish nothing?** That path
exists — the arm already has a "publish nothing and say so" branch for
unsatisfied completion conditions — and it loses. Every one of the five refusals
already in the preflight has the property being offered as the argument for it: a
Run with no grant, no credential, or a detached HEAD would still have produced
useful delegated work, and the product refuses all five before the worker starts.
There is no principled line that admits the sixth and refuses the five. Worse,
proceeding would deliver a Run that **exits 0** — ADR-0029 D-I's exit contract is
not reopened — at full worker cost, with no pull request. A green Run with no
effect is the worst of the three outcomes, because it looks like success.

## D-B. The claim it makes, and the two it does not

**What the new read claims:** _at the moment I asked, the provider reported no
ref at `refs/heads/<base branch>`._ An existence claim about a ref, from a read
that needs no permission on a public repository and no permission beyond ordinary
read access on a private one.

**What it does not claim — 1: that the pull request will open.** ADR-0056 D-L
point 3 is untouched, and it is quoted here in its own words rather than
paraphrased:

> The gap between "the token authenticates" and "the token may do this" is not
> one a preflight can close from outside. The read-only preflight this increment
> ran — repository readable, pull-request list readable, `ls-remote`
> authenticating — is satisfied by a credential that cannot open a pull request,
> because on a public repository those reads need no permission at all.

This read does not try to close it. **Presence refuses nothing and promises
nothing.** The 403 stays exactly as unpreventable as it was. The asymmetry is the
whole design: this preflight refuses on **absence** and asserts nothing on
**presence**, and it is structural rather than stated — there is no branch of
code in which presence produces a claim, which is why no guard was added to hold
one (D-F).

**What it does not claim — 2: anything about the base branch being behind.**
ADR-0036 D-A cut 1 — refusing to publish when the base branch does not _contain_
the base revision — is **refused, with no trigger, and stays refused**. The two
look alike and are not:

|                       | cut 1 (**stays cut**)                                                                                           | this increment                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| the condition         | a _relationship_ between two revisions                                                                          | the _existence_ of a ref                                                                             |
| when it fires         | on the product's **normal operation** — Continuity's own recording discipline is what puts the local tree ahead | only when the operator is standing on a branch they have never pushed                                |
| what it would refuse  | acts that **succeed** — it would have refused increment 27's real act                                           | acts that **cannot** succeed                                                                         |
| the remedy it implies | push `main` — the one provider write this product refuses to perform                                            | start the Run from a branch the provider holds, which is entirely local; or push the branch yourself |

_"A refusal that fires on every ordinary use is not a safety property, it is a
wall across the only road."_ Cut 1's own sentence is the test, and this refusal
passes it: it is a sign at a road that is closed.

**ADR-0058 D-N is corrected by a dated note, and nothing in it is rewritten.**
That section says of the 403 and the 422: _"Both are facts only the real path
produces, and neither is something a preflight can close from outside — the
honest preflight is the act."_ It is right about the 403 and **over-stated for
the 422**, and the family resemblance is what hid the difference. ADR-0056 D-L,
where the sentence came from, was careful and exact — it is about the
_credential_. ADR-0058 generalised it one member too far.

## D-C. The read must tell "absent" from "could not ask", and it could not

This is the precondition of the whole increment and its first fail-first proof.
`baseBranchSha` returned `null` for two different facts:

```ts
const listed = await this.#git(['ls-remote', '--exit-code', '--', remote, ref]);
if (!listed.ok && listed.stdout.trim().length === 0) return null;
```

`--exit-code` answers 2 for "no matching ref" with empty stderr; an unreachable
remote answers 128 with stderr text. Both became `null`. Its own docstring said
the opposite — _"an unreadable remote is reported as unknown rather than as an
absent branch"_ — and so does ADR-0036 D-D, which is where the rule was written:

> A read that could not be made at all records **nothing** rather than a `null`
> sha: "the provider reported no such branch" and "Continuity could not ask" are
> two different facts, and a record that blurred them would make the surface say
> the wrong one.

The comment stated the rule; the code did not hold it. **`baseBranchSha` now uses
the discriminator `remoteRefSha` already carries**, on the same port, from the
same `ls-remote` call: non-empty stderr is a remote that could not be read and
**throws**; empty stderr is a ref that is not there and answers `null`. One
discriminator, two reads, stated once — it is one private method both call, so a
later change cannot move one of them without the other.

It is load-bearing in three places at once, which is what makes it the spine of
this increment rather than a tidy-up:

1. **the preflight** refuses on absence, and reports an unreadable remote as
   unreadable — in the sentence `remoteRefSha` already composes for exactly that,
   not in a second one;
2. **the arm** branches honestly: `sha: null` is _absent_ → the pull request is
   not attempted; a throw is _unknown_ → caught, recorded as nothing, and the
   pull request is attempted exactly as it was before. **Unknown never fails a
   publication** — that is ADR-0036 D-D's own choice for this read and it is
   preserved by name;
3. **the record** finally says what D-D specified: an unreadable provider omits
   `observed.base_branch` rather than writing `sha: null` into it, and
   `baseBranchRelationLines`'s existing `observed === null` sentence —
   _"Continuity did not observe what … held at … when this was pushed"_ — becomes
   true of that state. **No new sentence is written for it.**

## D-D. Where the refusal fires, and in what order

**Immediately after `assertPublishCredential()`, as the preflight's first
provider read**, and this order is a design outcome rather than a preference: it
is the condition that makes every later question moot, it is one read on every
publishing Run, and it moves the preflight's own reachability proof to its first
read instead of its third. A later session may not reorder it silently.

The resulting order in `preflightPublish`, with the new item as **5**:

1. the authorizing Decision exists and carries a `publish:` grant;
2. the grant is not already spent by a candidate the provider confirmed;
3. the remote resolves and yields the container the grant names;
4. HEAD is on a branch, and that branch is the base; the credential is present;
5. **the provider holds a ref at that base branch** ← new;
6. no prior Run of this Case holds an unreconciled candidate;
7. this attempt's own candidate ref is free, or is the one it inherits.

ADR-0039 D-H's precedence rule is preserved: nothing pure runs after anything
that does I/O.

**A continuation goes through the same refusal, and that is correct** — it cannot
open the pull request either. Once the base exists, the continuation runs, finds
the branch `matching` and the pull request `absent`, and opens it. That is
increment 35 attempt 2's path exactly, and this increment does not change it.

**One property falls out for free**, recorded here rather than left for a later
session to discover. When the arm declines the pull request, the step records
`pull_request: { attempted: false }` with a non-null `remote_ref_sha`, so
`unsettledPublication` is **true**, the candidate is unreconciled, a fresh Run of
the Case is refused by name, and `--resume` settles it once the base is there.
The half-published state this creates is the state `C08` and `C09` already
handle. Nothing new is needed and nothing new was added for it.

## D-E. Where the sentence lives

**In `preflightPublish`, beside its five siblings** — not in `publication.ts`.

The brief that opened this increment said every publish refusal is composed in
`publication.ts`; the code says otherwise, and the code is right. `publication.ts`
holds the grant _sentences_ shown wherever a grant is shown, and exactly one
refusal — `runFromPageRefusal` — which lives there for a reason its own docstring
states: so that the **served module** never carries a publish sentence. That
reason does not apply to a preflight refusal. **Consistency with the five
neighbours beats consistency with the one exception**, and that is a finding
about where refusals live rather than a preference about this one.

What the sentence contains:

- the host, the container, and the branch — the base this Run would name;
- what was **observed**: the provider reports no ref at `refs/heads/<branch>`;
- why the base is not configurable, in the voice its sibling already uses:
  opening a candidate against anything else would silently retarget the change;
- what the person **may** do — start the Run from a branch this provider holds,
  or put this branch on the provider themselves — phrased as ADR-0036 D-C
  requires: what they may do, never as an instruction and never as a demand that
  Continuity perform the push it refuses to perform;
- the sibling closing clause, verbatim: **"Nothing ran, and nothing was
  recorded."**

**What it must not contain:** _the pull request would fail / would be rejected /
the provider would refuse it._ Those are predictions about somebody else's
server, and modelling a provider's rules and calling the model a fact is what
wording rule 17 exists to refuse. Continuity refuses because **it will not spend a
worker's minutes on an act whose only recorded destination it has just observed
to be absent** — a statement about its own posture, which is true.

The arm's `action` sentence joins the family already in `publication-act.ts`: the
branch is on the provider, the host reported no ref at the base, so no pull
request was opened.

## D-F. What does not move

- **no contract version moves. Zero.** Nothing is recorded that was not recorded
  before; the `observed.base_branch` field is already optional and its `sha`
  already nullable, so the discriminator changes _which_ permitted value is
  written and no schema at all;
- **no new port method, and no sixth provider read method.** The fourth read
  (`baseBranchSha`, ADR-0036 D-D) is asked at a second moment. What does go up:
  **one additional provider read per publishing Run start**, before anything is
  spent;
- **the write surface does not move.** Two operations still change anything at a
  provider. Guard 14's claim is unchanged;
- **guards stay nineteen.** No new guard, and the refusal is recorded rather than
  left unsaid: the property here — that presence asserts nothing — is
  **structural**, held by there being no code path that makes the positive claim,
  not by a lexical pin. That is ADR-0058 D-H's own reasoning and ADR-0036 D-A cut
  7's;
- **wording rules stay nineteen.** No rule 20: a wording rule constrains a
  rendered surface with a record behind it, and this is one refusal sentence at
  one moment that records nothing. Rule 17 already governs everything the
  _record_ side says about the base branch, including the "reported no ref" branch
  that already exists in `baseBranchRelationLines`;
- **nothing enters or leaves the deferral ledger, and no trigger's wording is
  rewritten.**

## D-G. The documents and comments that stop being true

Documentation currency is part of the work, not a sweep afterwards:

1. `packages/runtime/src/github-publication.ts`, `baseBranchSha`'s docstring — it
   claimed the behaviour D-C builds. It becomes **true** rather than deleted;
2. `packages/core/src/application/run-plan.ts`, the `PublishPreflight` docstring's
   list — it named "the base branch", meaning HEAD is on one. It gains the sixth
   honestly and says which of the two it means;
3. `docs/architecture/invariant-matrix.md`, the refusal-layer list — layer 1
   ended _"Exit **2**, nothing appended, **the provider not contacted**"_ while
   naming only the pure spent-grant refusal from `preflightPublish`. Layer 1 has
   contacted the provider since `C3` moved the whole preflight out of the lock,
   and this increment adds a read there. What layer 1 never does is **append**,
   and it now says which of its refusals ask a provider;
4. `docs/product/continuity-core-spec.md`, §6 step 3's publish narrative and
   §4.3's preflight paragraph — the refusal list gains its sixth;
5. `docs/decisions/0058-…` — the dated note of D-B.

Per ADR-0057 deviation 6 and ADR-0058 deviation 8: **a claims check only checks
what somebody thought to claim**, so those five were read by hand and the check
was run for the rest.

## D-H. What stays filed, and where

**A worker declaration cannot be removed once accepted.** `carryAcceptedBounds`
re-applies every accepted bound and merges the reviewed flags on top, and no flag
clears one — so a `worker_model` accepted once is carried forever. The increment-35
design brief said ADR-0058 D-L had filed this beside §7 entry 20; **it had not** —
D-L's cuts do not mention it. It is filed here, beside **entry 20 (revoking a
reviewed binding)**, whose subject it is and whose two triggers — _the first
operator who wants Continuity to stop being able to run a command whose script the
project is keeping_, and _the first project that must make an already-bound script
its test binding_ — neither of which has fired.

It is **not** taken into this increment. The first subject is not small, and a
deferral entry retires only on the owner's explicit decision
(`development-loop.md` §"Standing decisions" 5.3). Filing it is the whole of what
is owed.

## D-I. Pull request #2 is not touched

PR #2 is open against `main` and its candidate carries 42 commits no Check
judged. That is the base-branch gap ADR-0036 already observes and already says,
in the pull request's own body, in the product's own words. Nothing in this
increment changes it, nothing re-pushes it, and the merge is the owner's.

**And the preflight gains no advisory.** Reading the _relationship_ before the
worker runs is tempting and is cut by name: the preflight records nothing, so a
printed gap would be a claim with no record behind it, and D-D's own reason for
reading the relation at the moment of publishing — _"this is the only moment the
answer is about"_ — would be broken by a second reading at a different one. The
preflight refuses or is silent; it does not narrate.

## Cuts, by name

1. **A configurable base branch.** Refused permanently and with no trigger. The
   base is the branch the work was based on; opening a candidate against anything
   else would silently retarget the change (ADR-0029 D-H, unchanged);
2. **Refusing on the base branch being behind.** ADR-0036 D-A cut 1, still cut,
   still with no trigger (D-B);
3. **A preflight advisory about the relationship.** Cut by name (D-I);
4. **A twentieth guard and a twentieth wording rule.** Both refused, with the
   reason recorded rather than assumed (D-F);
5. **A worker declaration that can be revoked.** Filed beside §7 entry 20, not
   taken (D-H);
6. **Anything about what the worker ran on.** Untouched: ADR-0058's own limit
   stands, and nothing anywhere says what ran.

## Invariants

**Invariant 4 is unmoved and is the one to be careful about.** A refusal grants
nothing and removes nothing: every Run still needs its Decision, and the
publishing Run still needs two independent human acts of which neither is
sufficient. **Invariant 6** is unchanged and load-bearing: the declared Checks
decide, and a refusal decides nothing about them. **Invariants 1, 2 and 3**
through the paperwork. **Invariant 8 is not exercised**: no Profile moves this
increment.

**Invariant 7 is not exercised and has never been demonstrated.** Nothing in the
product observed the owner's merge of pull request #1, and entry 19's trigger is
still unfired and not owner-fireable.

## D-J. What the acts did (implementation session, 2026-08-03)

**The paperwork, from a real browser against the served page**, each act
deliberate and once: Signal `sig-4d5fa360531e` recorded from the committed
envelope `.continuity/signals/increment-36.signal.json` and `sig-27552c6a6781`
from `.continuity/signals/studio-answered-signals.signal.json` (no Decision —
capture is not judgment); Brief `project.increment-36@1.0.0` accepted
(`dec-ae3b059269f5`) and Brief `project.studio-answered-signals@1.0.0`
(`dec-989d2225b740`); Procedure `project.delegate-verify-scope-publish@1.2.0`
accepted (`dec-18940de4b919`); Case `case-30fdba47de2e` opened from the first
Signal with **eleven** completion conditions and accepted (`dec-7467cede7f08`,
reason `outcome-agreed`); Case `case-0e243be53b12` opened from the second with
three.

**One act is a line typed at a terminal, and the page says why it is.** The
publish grant on `case-0e243be53b12` (`dec-65286c89f0e0`) cannot be recorded
from the served surface: a click may not grant a permission to reach outside
this machine, and the page's own masthead states that limit rather than hiding
it.

### Act 1 — the refusal, performed for real, and it is the increment's proof

Started from `runtime/increment-36-the-base-a-candidate-is-opened-against`, a
branch this product may not push and nobody has:

```text
exit code   2
elapsed     824 ms
ledger      767 lines before, 767 after
worker      never spawned
provider    read once, written to not at all
```

The sentence it printed is D-E's, and what it does **not** say is the point:
there is no prediction anywhere in it about what `github.com` would have
answered. **This is what increment 35 paid a coding agent's minutes to
discover**, and it now costs 824 milliseconds and nothing else.

### Act 2 — the local fast-forward, which publishes nothing

`main` was fast-forwarded locally to the increment head so that act 3 had a base
the provider holds. It is increment 33's and 35's own shape; `main` is pushed by
nobody, and this act reached no provider at all.

### Act 3 — one delegated, publishing Run, and it took one attempt

Run `run-b6402cc6fa92`, attempt 1, 239 seconds. The delegated work is the
owner's own standing direction applied to the one Studio view the first pass did
not reach: _"ora sono presenti anche oggetti completati e fanno perdere il focus
su oggetti 'hot'"_ — increment 33 answered that for Cases and Runs, and the
Signals view still rendered every Signal at full height in one list. Two
source-level assertions were authored into
`tools/consumer-suite/usability.test.mjs`, **red at the revision the Case opened
against**, and the change was bounded to `apps/studio/src/`.

The worker ran on the tier its binding declares — `claude-sonnet-5` reached its
environment — exited 0, which decided nothing, and Continuity observed the
change itself: **2 files, +98 −55, `apps/studio/src/App.tsx` and
`apps/studio/src/views/SignalsView.tsx`**. Both readings went from red to `ok`;
the scope Check passed on the runner's own two-path list. The publish step
pushed `refs/heads/continuity/candidate/run-b6402cc6fa92` — `bdb4c40d46d2`, read
back from the provider — and **opened pull request #3 against `main`**.
`case-0e243be53b12` is complete on the record: every declared Check passed with
Proof.

**The base-branch observation, measured and not predicted.** The provider
reported `120c175a338c` at `main`, that revision does not contain the candidate,
and **62 commits already in this repository travel with it — no Check judged any
of them.** Counting them is not verifying them.

**The honest close on that Run**, in the words this record must not soften: the
record says `anthropic.claude-sonnet` at `high` effort was **requested**, and
that `claude-sonnet-5` is what the runner put in the worker's environment. It
does not say the worker ran on it. **Nothing anywhere says what ran.**

### What the acts prove, and what they do not

The refusal is proven **on the real path**, against a real provider, at exit 2
with an empty ledger delta. What is **not** proven, and no report may imply
otherwise: that any pull request would have failed. Continuity refused before
asking, which is the whole design — the provider was never given the chance to
answer, and its answer is not this product's to predict.

## Mechanical deviations (implementation session, 2026-08-03)

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **Scenario o's half-failure changed driver, and the reason is the
   increment's own subject.** That scenario drove "pushed, and could not open
   the pull request" with a base branch the provider does not hold — the state
   D-A now refuses before anything is spent, so it can no longer reach the act
   at all. It is driven by the **other member of that family** instead: the 403
   ADR-0056 D-L measured, a credential that authenticates and may not act. The
   person's remedial act changes with it — they give their own credential the
   reach it lacked rather than pushing a branch — and that is increment 33's own
   remedy, verbatim.
2. **The declarative engine grew by five to carry the new scenario**, which is
   how ADR-0040 D-B says the apparatus grows: a `delegation` fixture kind built
   at test time, a `provider` in the setup, `accept-brief` and `accept-procedure`
   steps, `may-publish` on `accept-case`, and a literal `proposalFile` on
   `open-case` for a project that commits its own proposal. **Guard 19's bespoke
   list is unchanged at 41** — the new scenario is declared, not written.
3. **The two act-site proofs changed shape inside the increment, once.** At
   checkpoint 2 each staged a single answer, because the act was then the only
   moment the read happened; checkpoint 3 added the preflight's read and both
   became the race — present at the preflight, gone at the act. Nothing was
   weakened: they were restated for a reachability this increment created, in
   the commit that created it.
4. **The delegated ask is not the one the handoff sketched, and the handoff was
   out of date.** It named "navigation, a hot-versus-completed filter, or
   newest-first sorting — **none of which the page has today**". All three
   landed in increment 33, and the declared suite's first three assertions were
   green at this revision. The ask taken is the owner's **second** one applied
   to the **Signals** view, the one view the first pass did not reach.
5. **A new Procedure version, `@1.2.0`**, because a Procedure pins its
   `brief_ref` by id **and** version, so a new Brief cannot travel through an
   old Procedure. The steps are byte-identical apart from that one reference,
   and a human accepted the new version like any other. Same shape as ADR-0058
   deviation 5.
6. **`StubPublication.baseBranchSha` answers a list, call by call, its last
   entry repeating**, and learned a third answer, `'unreadable'`. That is what
   lets a fixture stage the one race D-A leaves open without a second process:
   the first answer is the preflight's, the second is the arm's.
7. **The refusal's own test asserts what the sentence may not say**, not only
   what it must. `would fail`, `would be rejected` and `would refuse` are pinned
   as **absent**, because the hardest thing in this increment is the difference
   between what was observed and what would happen, and a test checking only the
   required words would pass on a sentence that also predicted somebody else's
   server.
8. **One e2e screenshot had to be told where to look.** The adopted slice made a
   true statement about this repository's own record — every Signal here has a
   Case opened from it — so the first article in the Signals region is inside a
   closed disclosure, and the shot that framed it waited thirty seconds for
   something that will never be visible. It opens the held-back group by its own
   control when nothing is still asking. No assertion moved; the picture did.
   It is the same class as ADR-0057 deviation 6 and ADR-0058 deviation 8: an
   apparatus statement nobody thought to claim, found by the work rather than by
   a check.
9. **The completing Run was started at a terminal, and the Brief's own closing
   clause said it would be started from the served page.** The clause is
   ADR-0057 D-C's limit read hopefully: **the record cannot propose a first
   Run**, because nothing in it names which Procedure a Case's first attempt
   should use, and a fresh attempt is proposable only once a prior Run has named
   one. Increment 34 reached the page because its attempt 1 failed honestly
   mid-increment; here nothing was left red at the moment of running, and
   leaving something red to manufacture an attempt 2 would be theatre. The
   limit is unchanged, unhidden, and recorded rather than worked around — and
   increment 35's own completing Run, `run-ca394b31f522`, was attempt 1 at a
   terminal for exactly the same reason.
