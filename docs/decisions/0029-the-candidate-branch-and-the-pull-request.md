# ADR-0029: The Candidate Branch and the Pull Request — Minimal External Effects

- Status: **Proposed** (2026-07-28, awaiting the increment-21 completion report)
- Date: 2026-07-28
- Scope: increment 21 — **§6 step 3**, in the minimal form the core spec
  describes. After verification the **runner — never the agent — pushes the
  candidate branch and opens the pull request**, under the **same per-run
  Decision that authorized the Run**, which said so in words before anything
  ran. With it come the publish grant on the Decision's existing `scope`, one
  `publish` step declared in a reviewed Procedure, one publication port with
  exactly two operations that change anything at the provider, an effect's three
  facts on the record (envelope **0.7.0**), the second credential named apart
  from the first, and a fourteenth boundary guard that makes "may not merge" a
  fact about the code.
- Supersedes nothing. Extends ADR-0028 (the front door) and marks it
  **Accepted**. Supersedes **one clause** of ADR-0025 D-L — see D-J.

## Why this increment exists

For twenty increments Continuity performed no external write. §4.6 said so in
its title: _External effects: the human's hands_. Every branch, every commit,
every acceptance in every consumer tree was made by a person, and Continuity
recorded that it happened.

That is the last missing half of the product's own one-line position. A tracker
coordinates what a team wants to do; Continuity records what was accepted, what
was authorized, what actually ran, and why the result is verified — and then a
human still has to carry the result out of the room by hand. §6 step 3 is where
the runner carries it, and the whole design question is **what makes that
authority safe**.

The answer §6 gives, and this increment builds, is that the authority is **not
new**. It is the per-run Case Decision that has authorized every Run since
increment 13, with one more entry in the field it has carried since increment 1,
naming exactly what it approves — _may publish a candidate branch and open a
pull request; may not merge_ — **before** the Run rather than after it. A push
that inherited its permission from "the Checks passed" would be execution
success granting authority, which is the one thing this product exists to
refuse.

This is also the first increment in which **invariant 4** is exercised. For
twenty increments no Run was mutating, and `mutating: true` was refused outright
because there was no gate to confirm it at. Now one Run in one shape is mutating,
its confirmation is a Decision recorded before it, and **no mutation-approval
gate is added** — a gate after the fact is exactly what §6 refuses.

## Decision

The design outcomes D-A through D-Q, resolved by the increment-21 design session
and recorded here. Sections are filled in as each checkpoint lands.

### D-A. What increment 21 takes, and what it cuts

**Taken:**

- the publish grant on the per-run Decision and the surfaces that show it (D-B);
- one `publish` step declared in a reviewed Procedure (D-C);
- the push from Continuity's own disposable clone to the consumer repository's
  own remote (D-D);
- the guarantee that what is published is what was verified (D-E);
- the effect's three facts on the record — intent, act, observed (D-F);
- the second credential, and the two powers named apart (D-G);
- the whole preflight, before the worker runs (D-H);
- the refusals, and the half-failure answer (D-I);
- `mutating` as a derived fact, and observe mode's restated promise (D-J);
- the system-authored pull-request text (D-K);
- the guard surface, guard 14 included (D-L);
- the loopback provider, consumer scenario **o**, demo scenario **Q** (D-M).

**Cut, each with its reason:**

- **The Effect Broker apparatus** — outbox, dispatch claim, fencing token,
  delivery-attempt table, reconciliation, capability grants, an effect lifecycle
  enum, revocation, expiry. Entry 6's machinery half keeps its own observed
  trigger ("the first effect whose outcome was lost or double-applied, or
  unattended dispatch"), and nothing here fires it. What replaces the outbox is
  stated rather than skipped (D-F, D-I).
- **Merge, of any kind.** No merge call, no mergeability read, no branch
  deletion, no pull-request close, no comment, no label, no review request, no
  status or check-run write. Structural (D-L): the publication port declares
  exactly two operations that change anything at the provider, and there is
  nowhere for a third.
- **`needs_reconciliation`, `unknown`, `inconclusive`.** They are on §8's
  deletion list, which has no trigger, and this increment does not re-admit
  them. D-I says what happens instead.
- **A retry of an effect, and any automatic second attempt.** One attempt at
  each half, in order. A new attempt is a **new Run** with a new candidate
  branch, decided by a human.
- **A `continuity publish` command, a publication id, a publication query, a
  publication lifecycle.** An effect happens only inside a Run, only from a
  reviewed Procedure, only under a granted Decision. **No new noun** — §3 stays
  at eight plus the Brief.
- **Any configurability of the effect.** The publish step declares nothing: the
  remote, the ref namespace, the branch name, the base and the commit are all
  computed. There is no flag, no Profile field, and no Procedure field that can
  move any of them.
- **A tracker write-back.** Nothing is commented, transitioned, or projected
  onto the issue a Signal came from. Entry 8's outbound projection stays out.
- **A second provider**, CI requests, deployments, and every other capability
  class in the catalog's R5 list.
- **The enforced sandbox** (entry 5). Its trigger fires on evidence and has not.
- **C3** and its family. It lands in §6 step 4.
- **Any widening of `continuity poll`**, and any change to its credential
  resolution.
- **A real act** (D-N), and **any act in Nestfolio** (D-O).

Nothing is removed from the deferral ledger, and nothing is added to it.

### D-B. The authority: the grant rides the Decision's existing `scope`

The Decision already carries the field this needs, and has since increment 1.
`decision.schema.json` declares `scope` as a non-empty array of strings, and §3
defines a Decision as _"a recorded approval by the owner, **naming exactly what
it approves**"_. A grant is therefore **a second entry in `scope`** — not a new
field, not a new schema, not a sentence somebody has to read:

```json
"scope": ["case:case-c9a5fc710a53", "publish:github:fabio-vitali/nestfolio"]
```

- **It is structural, not narrated.** The runner reads the array. A Run whose
  Procedure declares a publish step and whose authorizing Decision carries no
  `publish:` entry refuses before anything runs (D-H). The sentence printed
  beside it is for the human; the array is what binds.
- **It enters only by a human typing it**: `continuity case accept <case-id>
--reason <code> --may-publish`. There is no default, no inference, no
  promotion, and no policy that can produce one.
- **It names where.** The container comes from the consumer repository's own
  `origin`, resolved through `PublicationPort.resolveTarget()` at acceptance
  time — a permission the approver could mistype is not one they reviewed. The
  resolution happens **outside the write session**, so every refusal it owes
  leaves the ledger untouched (a test asserts the event count does not move and
  the Case is still `proposed`).
- **An unreadable entry is not a permission.** `readPublishGrant` returns `null`
  for `publish:`, `publish:github`, `publish:github:`, `publish::…` and any
  provider that is not `github`. A malformed approval reads as absent rather
  than as "publish anywhere".
- **The words are shown.** One sentence, written once in
  `packages/core/src/publication.ts` and used verbatim in three places: the
  `case accept --may-publish` output, the Decision's own `summary`, and
  `inspect case`. It is _"A Run of this Case may publish a candidate branch to
  &lt;host&gt;/&lt;owner&gt;/&lt;repo&gt; and open a pull request there; it may not merge."_
  A test asserts it contains none of the words the wording guard forbids.
- **The host is named, and is not part of the grant.** The sentence names the
  host a push would reach; the scope entry names the provider and the container
  only. A remote that moves between its ssh and https forms is the same
  repository, and over-constraining the entry would make a reviewed permission
  break for a reason the approver never saw.

**The honest edge, stated rather than discovered: a grant is not consumed by
use.** The authorizing Decision belongs to the Case, so one grant permits every
subsequent Run of that Case to publish, each with its own candidate branch,
until a later acceptance withdraws it. That is increment 13's authority model
unchanged; a single-use grant would be a consumption record, which is the effect
lifecycle this increment cuts. Both surfaces that show a grant say so.

**Deferral entry 3 is not fired, and this is not that day.** Entry 3's trigger is
_"the day re-deriving **what the approver saw** is ambiguous or wrong"_ — the
Decision carrying its own **digest set**. That question is about the _content_
that was reviewed, and it is unchanged: the Profile, the Procedure and the Brief
are still pinned by digest at load, and drift is still refused at each. What this
increment adds is a different fact — _what the approval permits_ — and it lands
in the field built to hold it, with no schema change and no envelope move. Said
here explicitly, because a session that skipped the question would look identical
to one that answered it.

#### The finding: the withdrawal path did not exist

The design brief asserted that "a grant can be added or withdrawn by accepting
again … No new mechanism". **That was false against the shipped engine.**
`acceptCase` refused outright:

> Case case-000000000004 is already accepted and cannot be accepted again.

So a granted permission could have been given and never taken back, which is not
a permission. The mechanism was built, in the smallest form that makes the
brief's own claim true, and it is the Profile's superseding acceptance from
increment 8 moved one noun over:

- `acceptCase` now permits a further acceptance of a Case **whose lifecycle is
  still open**, appending a further `decision.recorded` and `case.accepted`.
  Nothing is rewritten, and the earlier Decision stands in the ledger with its
  grant intact — a test asserts exactly that;
- a **completed** Case is refused, with a new message: its conditions are
  verified, so re-authorising work on it would be authorising nothing;
- `run start` already read `caseState.decisionIds.at(-1)`, so the runner needed
  no change at all: the latest acceptance is what binds;
- the surface says what happened — `superseding <decision-id>`, that the earlier
  acceptance stays exactly as it was, and, when the new acceptance carries no
  grant, that a Run of this Case now publishes nothing.

The engine test that pinned the old rule was replaced by three: the supersession,
the idempotent no-op when the same Decision id arrives twice, and the completed-Case
refusal. The property test's `case.accepted` ≤ 1 assertion is unchanged and its
comment now says what it actually asserts — the driver reuses one Decision id, so
it is the idempotency guard being checked, not a ban on superseding.

### D-C. The publish step: declared in a reviewed Procedure, and naming nothing

A fifth executor value, `publish`, and a `publish_step` in
`procedure-definition.schema.json`'s `oneOf`. The step carries **`step_id`,
`title`, `executor` and nothing else** — a closed shape.

That is the decision, not an omission: every input the effect needs is computed
from the Run, the Case, the Decision and the repository. A contracts test offers
a publish step carrying `remote`, `ref`, `branch`, `base`, `pull_request_title`,
`body`, `force`, `draft` and `container`, and asserts each is refused. `title` is
deliberately not on that list and could not be: it is the step's own human label,
exactly as on every other step, and what a publish step may not carry is a _pull
request_ title — for which it has nowhere to put one.

Three rules, in `assertPublishStepRules`, enforced at `procedure accept` **and
again at Run time** (a later Profile or a hand-edited file can move), and applied
to product-shipped Procedures too because the Run-time call sees those as well:

1. **A publish step requires a delegation step earlier in the same Procedure.**
   There is nothing else a candidate could be made of.
2. **A publish step is the last step.** "After verification" is not a comment: a
   step after it would run with an effect already applied.
3. **At most one publish step per Procedure.** Two would be two effects with one
   grant.

Both existing worker rules stand untouched.

**Why a Procedure step and not a `run start` flag.** What was reviewed is what
runs. A publish step is in the digest-pinned Procedure a human accepted, so the
recipe says what the Run will do; a flag would put the effect outside everything
the review covers. **Two independent human acts are therefore required and
neither is sufficient**: a human accepted a Procedure that publishes, and a human
granted this Case's Decision the permission. Consumer scenario o exercises
exactly that — a Run with the Procedure and no grant refuses before the worker
runs.

### D-D. Where the push comes from, and where it goes

_Recorded at checkpoint 4._

### D-E. What is published is what was verified

**The candidate commit is created in the delegation step, at the moment the diff
is observed** — the first of the two admissible options, and it is chosen because
it makes the property _structural_ rather than checked.

The hazard is real: the diff is observed immediately after the worker exits, and
the declared suite then runs **in the same clone** and can write into it.
Committing at the moment of observation means the published tree **is** the tree
the declared commands were executed against, by construction. The alternative —
re-deriving the diff at publish time and refusing on mismatch — is a comparison
that can be got wrong, and it converts a common benign case (a suite that writes
a non-ignored file) into a refusal rather than into an impossibility.

`DelegatedWorkspacePort.commitObserved` is called **only when the Procedure
declares a publish step**, so a plain delegated run's record does not grow a
commit nobody asked for. The record binds the two by digest: `intent.commit` and
`intent.diff_digest`, the second being the same evidence reference the delegation
step recorded, so a reader can ask "was what you pushed what your Checks read?"
and answer it from the record alone. Consumer scenario o asserts the binding and,
separately, that the published tree carries the worker's fix while the consumer's
own file does not.

**One consequence, stated rather than discovered.** Because the commit is
authored before the Checks run, its message cannot name them — it names the
Case, the Run, the Brief digest, the worker binding and the base revision, which
is exactly what is true at that moment. What the Checks said belongs to the pull
request body, written afterwards, and that is where D-K puts it.

**An empty diff publishes nothing.** A worker that changed nothing produces no
candidate; the step records that in its `action`, carries no `publication_result`
and no effect, and the Run completes normally.

### D-F. The effect's three facts

**One closed object on the publish step's own `run.step.completed` event**,
beside `delegation_result`:

- **`intent`** — the Decision id and the grant entry it relies on, the provider,
  the container, the host, the ref it will create, the base branch, the digest of
  the diff it publishes, and the commit;
- **`act`** — the push (host, refspec, whether git reported success, duration,
  a bounded sanitized detail) and the pull-request request (method, host, status,
  duration, detail). No credential anywhere, at any depth;
- **`observed`** — the sha the remote reports at the ref, read with `ls-remote`
  **after** the push, and the pull request's number, url and state from the
  provider's own response body, structurally discarded to those three fields.

`git push` exiting 0 is a claim; `ls-remote` is the observation. That is
invariant 3 applied to this product's first external write, and it is why the
third fact exists at all. Consumer scenario o drives the case where they
disagree.

**Why not three events, and where the outbox went.** An outbox exists to make the
intent durable before the act. Here it already is, before the Run started and
without one line of machinery: the reviewed Procedure declares the step, the
Decision records the grant, `run.started` records the Run id — and the ref name
is a pure function of the Run id. A crash between the push and the record leaves
the ledger already saying _what this Run was authorized to do and under what
name_. **The marker a recovery would search for is the branch name, and the
ledger already contains it.** No outbox, no dispatch state, no reconciliation,
and the crash window is named rather than hidden.

The `effects` array gains **one** enum value, `external-publication`, so the one
step that has an effect stops saying `type: "none"` — and it records
`reversible: false`, the first in this product's history, because Continuity does
not delete a branch it published.

All three additions are purely additive and reachable from
`envelope_run_step_completed`, whose `schema_version` is version-ranged, so by
ADR-0025's rule the envelope moves and nothing freezes:
**`CURRENT_EVENT_SCHEMA_VERSION` becomes 0.7.0**, decided by the same test
ADR-0028 D-D used. **Procedure-definition stays 0.4.0** (the `delegation`
precedent: a value no earlier writer existed to write), **run-explanation stays
0.3.0** (its `executor` and its `effects[].type` are free strings, and the publish
step speaks through `action` and `bounded_output` exactly as the delegation step
does), and **the semantic convention stays 0.3.0**. All three are pinned by a
test, so moving one later is a decision rather than a side effect.

**No new noun, no new Decision kind, no new Check, no new run state, and no new
reason code** — a publish failure does not fail the Run, so it needs none. No
ledger is converted; the one seam stays the only one.

### D-G. The credential: two powers, two variables

**The push carries no Continuity credential at all.** Git authenticates the way
the operator already pushes. `git.ts` strips every credential Continuity itself
reads from **every** git child's environment, so the push structurally cannot use
the pull request's credential, and sets `GIT_TERMINAL_PROMPT=0` so a missing
credential **fails closed instead of hanging a Run on a prompt**. The operator's
own `GITHUB_TOKEN` is deliberately left alone: git's credential helper is theirs,
some helpers read it, and removing it would break a working push setup to defend
a boundary Continuity does not own. A unit test asserts both halves, and consumer
scenario o asserts that every git request the fixture received carried no
authorization header at all.

**The pull request reads `CONTINUITY_GITHUB_PUBLISH_TOKEN`, and nothing else.**
No `GITHUB_TOKEN` fallback — inside GitHub Actions that name is an ambient write
token, the exact configuration in which a fallback would let an unattended
process publish. No `CONTINUITY_GITHUB_TOKEN` either: one variable for both
powers would hand the read-only poll a credential that can write. Two variables
mean an operator can give the poll a read-only token and the publish a scoped
one. It is read in the composition root only, at the moment of use, and placed
only in the request's Authorization header.

The refusal names the least privilege in the provider's own vocabulary: a
fine-grained token scoped to that one repository, with **Pull requests: read and
write**, and nothing else — and it says the token never needs write access to
contents, because Continuity hands git no credential at all.

**The honest limit.** Continuity **cannot see what a credential can do** and never
claims to. The Decision's sentence is a statement about **what Continuity will
do**, and the product makes it structurally true: the publication port declares
exactly two operations that change anything at the provider, beside reads that
change nothing, and guard 14 keeps a third from being written. That is said in
§9 as a trade, and printed beside every grant.

### D-H. Everything knowable is checked before the worker runs

At `run start`, inside the write session but **before `run.started` and before
the first step executes**, when the Procedure has a publish step:

1. the authorizing Decision carries a `publish:` grant;
2. the consumer repository's remote resolves, is admissible, and yields the
   container **the grant names**;
3. HEAD is on a branch, and that branch is the base;
4. `CONTINUITY_GITHUB_PUBLISH_TOKEN` is present;
5. the remote is reachable read-only and **the candidate ref does not already
   exist there** — one bounded `ls-remote`, which also proves git can reach and
   authenticate before anything is spent.

Every one refuses by name, records nothing, and exits **2**. Consumer scenario o
asserts all five and that the ledger did not move across any of them.

**Step 5 makes a network call inside the writer lock.** Said plainly in the code
rather than left to be discovered: it is bounded and short, and deferral entry
2's observed trigger ("a user blocked by the lock during a real run") is
unchanged by it. In the chain it is loopback.

**And the gate at the moment of acting:** the publish step acts **if and only
if** every completion condition of the Case is satisfied by this Run's Check
results — `assessCompletion`, the same function `completeRun` uses, called at the
step's own moment. Not "the commands exited 0" and not "no step failed". If it is
not satisfied the step publishes nothing, records that in its `action`, carries
no `publication_result` and no effect, and the Run continues to its ordinary
unverified ending.

### D-I. What refuses, what fails, and what happens when half of it works

**A failed publish never fails the Run and never blocks completion.** It follows
from invariant 6: if every declared Check passed with Proof, the Case is
complete, and an effect that could not be applied must not un-complete verified
work. So the publish step records `status: failed` with its three facts, the Run
completes, the Case completes, and the readout says in the loudest terms it has
that the candidate was not published and why, in the provider's own words.

**The exit contract 0/1/2 is not reopened.** A Run that verified but could not
publish exits **0**, because the exit codes answer "did the work verify". That is
a real cost, recorded here in these words. The mitigation is that `--format json`
carries the publish result, so a program that cares can branch on a fact rather
than on a code. Consumer scenario o asserts the exit code and the payload
together.

**Push succeeded, pull request failed.** The record says exactly that: the branch
is on the provider, the pull request is not. The readout names the branch and
hands the operator the **compare URL** so they can open it themselves — built
with the scheme the host implies, so the link is real against the provider and
against a loopback fixture alike. Nothing is retried, nothing is rolled back, and
**Continuity never deletes a branch it published**.

**Pushed, then the process died.** The ledger already names the Run and therefore
the ref (D-F). That is the whole of recovery, and it is not reconciliation.

**A second attempt is a new Run**, with a new candidate branch; the earlier
branch stays where it is, which scenario o asserts.

**Refusals, by name** (all exit 2, all record nothing): the five of D-H; a
publish step in a Procedure with no delegation step; a publish step that is not
last; two publish steps; a `mutating` flag that disagrees with the step; and the
standing structural one — **there is no merge, no close, no comment, no delete,
and no force**.

### D-J. `mutating` becomes a derived fact, and observe mode's promise is restated

A publish Run **is** mutating on ADR-0025 D-L's own definition, and calling it
`false` would be precisely the evasion that definition refused. So:

- **`mutating` is a biconditional the validator enforces**: a Procedure declares
  `true` **if and only if** it has a publish step. Both disagreements refuse by
  name, at acceptance and at load. The flag stops being a free-text claim;
- **the mode gate learns one exception, and only one**: in observe mode a
  `mutating` Procedure may run when its only declared mutation is the publish
  step **and** the authorizing Decision carries the grant. Everything else
  `mutating: true` could mean stays refused, with `mode-forbids-mutation`
  unchanged — a test drives a mutating Procedure with no publish step and a
  standing grant, and it is still refused;
- **no mode is added, renamed, or implemented**, and **no mutation-approval gate
  is added**. The approval is the per-run Decision that already exists, with one
  more entry in the field it already has.

**ADR-0025 D-L is superseded in exactly one clause and nowhere else:** "project
Procedures still may not declare `true`" becomes "may declare `true` only by
declaring a publish step". Its **definition** of `mutating` is untouched and is
what this rests on, and its counterpart rule — that every surface showing a
delegation step keeps the isolation label — is untouched too.

**Observe mode's promise, restated:** Continuity writes nothing outside its own
record and its own temporary workspace, **except** a candidate branch and a pull
request, in a Run whose Procedure declares that step and whose authorizing
Decision granted it in words. The consumer test's outside-in assertion stays true
for every scenario that does not publish, and scenario o is where the exception
is exercised and bounded — it asserts that the consumer repository gained no ref
and that its working tree holds only `.continuity/` paths.

### D-K. The pull request's text is Continuity's own record, rendered

`packages/core/src/publication-text.ts` holds every word Continuity publishes.
The **title** is the Case's own title. The **body** names the Case, the Run, the
Procedure and its digest, the Brief and its digest, the worker binding, the
source revision, the base branch, the authorising Decision and its scope entry,
the observed diff's shape and paths, and **each declared Check that passed, by
name**. It closes with what it is not: that **no human has reviewed this change**,
that the agent ran under workspace isolation and not a security boundary, that
Continuity did not decide what done means, and that Continuity cannot merge,
close, comment on, or delete anything.

**Nothing a worker or a model wrote appears in it.** Consumer scenario o makes
the stand-in worker print an instruction and asserts the body does not contain
it, and asserts the body never reads as merged, approved, shipped, or ready.

**It is not opened as a draft**: a draft is a provider feature with uneven
availability, and the honesty belongs in the body, which is always there.

**One deviation from the brief, recorded rather than quietly dropped.** D-B asks
that every Run that may publish print the grant's words "before it does
anything". `run start` is a synchronous command that produces no output until it
ends, so there is no channel on which to print before the work: adding one would
be progressive output, which this increment does not build. What ships instead is
that the sentence is shown at **acceptance** — which _is_ before any Run — in
`inspect case`, and again in the Run's own readout beside what it did. A test and
the demo assert both.

### D-L. The guard surface

Guards go from **thirteen to fourteen**, plus three extensions.

1. **Guard 9** (network reach): the publication adapter is a third named live
   file. The guard computes and prints its count, so the move from **2** to **3**
   is a visible decision rather than a quiet edit. Node network builtins stay
   banned everywhere under `packages/` and `apps/`.
2. **Guard 11** (credential reads): a third needle,
   `CONTINUITY_GITHUB_PUBLISH_TOKEN`, with the same allowed composition roots and
   nothing new. **No file under `packages/` or `apps/` gained an exception, and
   none ever has.**
3. **Guard 12** (reviewed environment lists): the new variable joined the three
   names it already refuses, structurally over every committed `env_allowlist`
   and textually over `--command-env`. The product's own `#reviewedEnvAllowlist`
   refusal learned it too, at `init` and `init --accept` identically.
4. **Guard 14 is new: the product cannot merge, close, delete, or comment.** Ten
   needles over every tracked source under `packages/` and `apps/`: a merge, a
   comments, a reviews or a labels endpoint; a `PATCH`, `DELETE` or `PUT`
   request; a force flag, a delete flag, or a `+`-prefixed refspec. The needles
   are assembled from fragments, as guards 8, 11 and 12 assemble theirs.

**Each new or changed guard behaviour was shown failing**, against throwaway
violations removed immediately: all ten of guard 14's needles, a fourth `fetch`
for guard 9, a publish-credential read outside a composition root for guard 11,
and the publish variable added to this repository's own accepted `env_allowlist`
for guard 12.

**Guard 14's limit is stated in its own comment rather than discovered.** It
matches literals, so a string composed at runtime from fragments would pass it —
the same limit every needle guard here has. What it defends against is the
ordinary way such a call gets written. The structural half is the port: it
declares the two write operations, and no surface, Procedure, Brief or worker
output can reach past them.

**Guard 1 stays at zero exceptions.**

### D-M. The proof in the chain: the loopback provider, scenario o, demo Q

Hermetic, `$0`, no model, **zero external network requests**.

**One fake provider on loopback, serving all three halves — because that is what
GitHub is.** `tools/harness/fixture-tracker-server.mjs` gained git smart HTTP, by
spawning `git http-backend` as a CGI against a bare repository the parent creates
with `http.receivepack` enabled and `GIT_HTTP_EXPORT_ALL` set, and
`POST /repos/{owner}/{repo}/pulls`, which records the request body where the
parent can read it. The tracker's own behaviour is byte-compatible: the two new
routes are matched **before** the forced-answer mechanism, which scenario n's
paths never reach.

The fixture refuses a pull request whose base it does not hold, exactly as a real
provider does. That turns "the base branch does not exist on the remote" into
something a scenario **drives** rather than forces — and it is what scenario o's
half-failure is built on.

The setup part that is easy to miss: the bare repository must already contain the
**base branch**, pushed there by a person with plain git before the scenario
runs, and the fixture project's `origin` must be the loopback URL rather than a
path. Scenario o asserts that starting state before anything else.

**Consumer scenario o — the candidate.** Packed CLI, black box, 34 assertions;
scenarios **a–n** byte-untouched. It proves: the grantless Run refuses **before
the worker runs**, asserted by the level-1 fact being untouched and the ledger
not moving; each other preflight refusal by name, with the ledger unchanged; the
happy arc, with the branch on the provider at
`refs/heads/continuity/candidate/run-…` and **its tree carrying the worker's fix
while the consumer's own file does not**; the record's digest binding between the
published commit and the diff the Checks read; the pull request's head, base and
title; the credential arriving as a **header** and in no file, no output and no
URL, and **the push carrying no Continuity credential at all**; a Run whose
Checks fail publishing nothing with the provider hearing nothing; the
half-failure, with both facts recorded, the Case still completing, and the branch
still there; a second Run publishing a **second** branch and never touching the
first; the pull-request body's wording; and the publish step's ledger footprint
being exactly one `run.step.completed`.

**Demo scenario Q — the loop closes.** Endings go from **sixteen to seventeen**.
It reads every fact from the ledger rather than from the words the command
printed, which is the point of the product. Its closing paragraphs carry the
honest halves: nothing was merged, nobody reviewed the change, the isolation is a
label, Continuity did not decide what done means, and the permission belongs to
the Case rather than to that one Run. Scenarios **a–n** and demos **A–P** are
byte-untouched; the only shared line that moved is the ending count.

**One new sentence about the chain, said out loud:** `pnpm verify` now performs a
real `git push` — to loopback — and still makes **zero** external network
requests.

### D-N. No real act

_Recorded at checkpoint 9._

### D-O. Nestfolio: no act at all

_Recorded at checkpoint 9._

### D-P. Self-hosting: eleven facts

_Recorded at checkpoint 9._

### D-Q. The documents this increment corrects

- **§4.1** — "the runtime never commits" gained its exact scope: the ledger, and
  the consumer's repository, both still true. The runtime now authors one commit,
  in a directory it owns, from a diff it observed, and only under a granted
  publish step. No repository the operator owns gains a commit from Continuity.
- **§4.3** — the two approvals gained the sentence that a Case acceptance may
  also name an effect it authorizes, in the field Decisions already have, and
  that entry 3 is **not** thereby fired.
- **§4.6** — retitled from _External effects: the human's hands_ to _External
  effects: two, named before the run_, and rewritten to what is now true.
  Everything Continuity does not perform is still the human's, and merging in
  particular stays human, on the provider, always.
- **§6** — the header note now reads "three of the four steps have landed"; step
  3's bullet carries what landed and what stayed cut; and the noun-budget
  sentence records that step 3's three facts entered as fields on a Run's step
  and added no noun.
- **§7** — entry 6's row reads `Fired 2026-07-28; landed in increment 21
(ADR-0029)`, naming what arrived and what stayed cut. **No trigger's wording
  moved and nothing left the ledger**; the broker apparatus keeps its own
  observed trigger, and entry 5's is untouched.
- **§9** — three trades added, in the words D-G and D-I use.
- **The architecture document and the rest of `docs/product/`** were swept for
  any sentence claiming Continuity performs no external writes. There were none:
  the claim lived in §4.6 and in the README, and both are corrected. The
  concept model's definition of an Effect was already right.
- **The CLI help text**: `case accept --may-publish` with the words it grants and
  the fact that the permission belongs to the Case.
- **The README gained "Publish a candidate"** — what the grant says, the two
  credentials and which is which, the least privilege in the provider's own
  vocabulary, that the push uses the operator's own git configuration and
  Continuity holds nothing for it, the reserved branch namespace, that what is
  published is what was verified, and, said plainly, that the merge is theirs and
  always will be. Its "Human control and local data" section now says there is
  exactly one mutating run and that no approval gate arrives after the fact.

## Consequences

_Recorded as the increment lands._

## Deviations from the handoff

_Recorded as they are taken._
