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

_Recorded at checkpoint 3._

### D-D. Where the push comes from, and where it goes

_Recorded at checkpoint 4._

### D-E. What is published is what was verified

_Recorded at checkpoint 4._

### D-F. The effect's three facts

_Recorded at checkpoint 4._

### D-G. The credential: two powers, two variables

_Recorded at checkpoint 4._

### D-H. Everything knowable is checked before the worker runs

_Recorded at checkpoint 3._

### D-I. What refuses, what fails, and what happens when half of it works

_Recorded at checkpoint 3._

### D-J. `mutating` becomes a derived fact

_Recorded at checkpoint 3._

### D-K. The pull request's text is Continuity's own record, rendered

_Recorded at checkpoint 6._

### D-L. The guard surface

_Recorded at checkpoint 7._

### D-M. The proof in the chain

_Recorded at checkpoint 5._

### D-N. No real act

_Recorded at checkpoint 9._

### D-O. Nestfolio: no act at all

_Recorded at checkpoint 9._

### D-P. Self-hosting: eleven facts

_Recorded at checkpoint 9._

### D-Q. The documents this increment corrects

_Recorded at checkpoint 7._

## Consequences

_Recorded as the increment lands._

## Deviations from the handoff

_Recorded as they are taken._
