# ADR-0056: The Loop Lands — the Ask from the Page, and the First Delegated Publication

- Status: **Proposed** (2026-08-02, awaiting the increment-33 closing report)
- Date: 2026-08-02
- Scope: runtime increment 33 — the Studio-completion arc's second increment,
  travelling through Continuity as ADR-0054 D-A item 3 requires. Five strands,
  one increment: Signal recording from the served page, admitted structurally;
  this repository's consumer hat grown up — its own dependency-free declared
  suite and its worker binding; the first delegated, publishing Run on this
  repository, against a base branch that is hundreds of commits stale, the gap
  observed and said; the delegated work being the owner's own usability ask of
  2026-08-02, verbatim; and the increment's own paperwork, with the ask
  entering from the served page for the first time. **No contract version
  moves.**
- Stands on **ADR-0054** (the arc's destination and the grant that covers this
  repository — D-D, D-E), **ADR-0055** (D-D's rule — the record proposes, the
  page echoes, the server re-derives — which this increment extends to a fifth
  act; D-F's recorded duty, the landing's first use), **ADR-0035** and
  **ADR-0036** (the scope Check, its prefix rules, and the base-branch
  observation with increment 28's rule: observe the gap and say so, never
  rebase, retarget or rebuild a candidate), and **ADR-0028** (the Signal
  envelope, and D-D's rule that `external_ref` is absent for a human-typed
  ask). None is re-opened.

## Context

The increment-33 design session of 2026-08-02 edited nothing in the
repository, per its own brief; this record is authored by the implementation
session from that session's design record, in its first commit, together with
the phase-section replacement. The owner's arc target is recorded and binding
(ADR-0054 D-A item 1): Studio gains every act except the publish grant. The
acceptance surface landed in increment 32; Signal recording is next by
ADR-0054 D-E's own sketch. And ADR-0055 D-F left the landing path's first use
as a recorded duty for this increment's design session, with the base-branch
gap named for it.

## D-A. The subject

Increment 33 follows ADR-0054 D-E's sketch in its own order: Signal recording
is the arc act, and the landing path's first use (ADR-0055 D-F, a recorded
duty) is the same increment's second half — the two serve each other, because
the landing's ask is the thing the new surface records. The resident process
and Run start remain the next arc increment's subject; their trigger — _"the
increment in which a resident process exists"_ — is unmoved, and the
candidate-identity sentence (ADR-0050 D-C, ADR-0055 D-G) **rides with that
increment**, recorded here so it is not rediscovered.

## D-B. Signal recording, admitted structurally

**The observation first:** on 2026-08-01 the owner selected the arc target in
which Studio gains Signal recording (ADR-0054 D-A item 1). The cut, in
ADR-0033's own words, unrewritten: _"recording a Signal from one (cut
structurally — the page would be constructing a domain payload, which is what
guard 15 exists to refuse)"_.

**The admission keeps the cut's reason true instead of excepting it: the ask
lives in a committed envelope file in the project's own tree** — the exact
shape `signal.schema.json` already defines and `continuity signal submit
<file>` already reads — under a repository convention beside the Case
proposals: `.continuity/signals/`, a directory of person-authored envelopes.
The snapshot derives _a committed envelope whose fingerprint the replayed
ledger has not captured_ as a complete `StudioNextCommand` line; the page
shows the envelope whole — summary, source, subject — and sends **only the
act's identity**; the server lists and loads the bytes server-side behind the
artifacts port (no request value ever joined to a path), re-validates against
the schema, re-derives that the fingerprint is still uncaptured — an
already-recorded ask is a refusal with the product's own sentence, and the
dedup outcome makes the race benign — and submits through `submitSignal`, the
same one ingress the CLI uses.

**Recording a Signal records no Decision** — capture is not judgment, and
invariant 3 is the reason: the Signal enters validated, deduplicated, and
with no authority, exactly as from the CLI. `external_ref` stays absent
(ADR-0028 D-D: a human-typed ask has no origin outside this machine; the page
invents none). The control label names the act — "Record this Signal" — under
rule 13's existing handling for the one other control that records no
Decision. Guard 15 does not move; guard 16's claim sentence does not move
(recording a Signal neither runs nor publishes) and its import allowlist
gains the admission with its listing, with the control pair updated.

## D-C. The consumer hat's own declared suite, and why it must exist

A structural finding, stated so nobody re-derives it: a delegated Run's
declared command runs in a **bare standalone clone** — no `node_modules`, no
build — so this repository's existing binding (`test:tap`, vitest) can never
serve a delegated Run; and a red-first substance condition (ADR-0035 D-G's
honesty criterion) cannot live in any producer lane, because every
`.test.ts`/`.tsx` file is owned by exactly one lane and no lane may be red at
a commit.

The answer is the shape the second consumer already has: **a dependency-free
`node --test` TAP suite** (`tools/consumer-suite/usability.test.mjs`, run by
a new `package.json` script with a TAP reporter). It sits outside the lane
walker's subject **by the lanes' own stated rule, not by a loophole**: the
walker's subject is `.test.ts`/`.tsx`/`.spec` files, the lanes own the
producer's proofs, and this suite is the consumer's own declared truth,
executed by Runs. Its assertions are **source-level readings of the tree and
are named as such** — they say what the source declares, never that a page
behaves; the behavioral verdict is the lanes', after adoption (D-F). It is
red while its ask is unanswered, which is exactly how a consumer's tree
honestly looks mid-ask (ADR-0036's own real act showed a red declared suite
beside a verified Run).

## D-D. The landing, designed before the first Run uses it

The product resolves a publication's base branch from the consumer
repository's **checked-out branch**, and `main` is the only branch the
provider meaningfully holds — so **the Run that publishes on this repository
runs from local `main`, fast-forwarded to the increment head** (a local
pointer move; local `main` is `4bdb739`, identical to `origin/main` and an
ancestor of every head here; no provider write, and `main` is never pushed by
anyone but the owner). The increment branch is never the base, never gains an
upstream, and the self-hosting fact that says so keeps holding.

The candidate is **exactly one commit on `base_revision`** (ADR-0036 D-E,
unchanged). The gap is **observed and said, never cured by the product**:
`origin/main` is stale since 2026-07-22, so `contains_base_revision` will be
`false` and `commits_not_on_base_branch` ≈ 394 plus this increment's commits
— the readout, the three publish rows' note, and the pull-request body name
the number, say **no Check judged any of them**, and end with the limit
(increment 28's rule: never rebase, retarget, or rebuild). **The cure is the
owner's own act**: his merge of this pull request is what brings
`origin/main` current, and the closing summary tells him so in one sentence.
After the Run, `main` is left where the Run's records left it.

## D-E. The delegated work is the owner's ask, verbatim

His words of 2026-08-02, quoted in the Signal and the Brief exactly:
navigation — _"ora si sviluppano top-down e costringono a scrollare tutta la
pagina"_; filters — _"ora sono presenti anche oggetti completati e fanno
perdere il focus su oggetti 'hot'"_; sorting — _"tendenzialmente è
preferibile un ordine cronologico inverso, dai più nuovi ai più vecchi"_;
bounded by _"senza occuparsi a fondo di UX/UI, solo interventi minimi
funzionali"_.

The Brief binds the worker to: rendering only, under `apps/studio/src/` only;
client state on the page is fine (the reason-radio precedent) but **no fetch,
no live updates, no domain logic in the bundle** (guards 15 and 9); the write
path stays a native form post; a default view that de-emphasises completed
objects **says what it is hiding and offers the whole record**; newest-first
is a rendering order and needs no new field; navigation and
collapsed-by-default completed sections keep every view keyboard-reachable
and anchors must survive the Post/Redirect/Get. Scope params: `must_change`
`["apps/studio/src/"]`, `may_change` `[]` (widened only by a named path with
the reason in the Brief). The declared suite is outside the worker's scope by
construction — the worker may read the suite that judges it and may not
change it.

**Fallback, bounded:** at most **three** worker attempts; if none verifies,
the session lands the slice directly as ordinary work, keeps the failed Runs'
honest records, and this record gains the finding — the increment is not
hostage to the worker, and the owner's ask ships either way.

## D-F. The adoption

After the Run publishes, the session fetches the candidate ref (a provider
**read**) and merges the candidate commit into the increment branch, so the
tree the lanes verify carries the worker's change and the closing verify is
green over it. Then the behavioral proofs are authored by the session —
lane-5 unit and E2E additions asserting the three interventions for real
(keyboard reachability, the filter's honesty sentence and whole-record view,
newest-first order, anchors across the Post/Redirect/Get) — so **the eight
lanes' verdict on the slice arrives post-adoption and before the closing
report**. The pull request's tree stays the worker's, exactly; post-adoption
commits are the session's own on its own branch.

## D-G. Deliberately not admitted, each trigger unmoved

Run start (no resident process exists and none is built here); the publish
grant from a browser (_"entry 11's authentication story gaining a factor the
OS user boundary does not already provide"_ — unfired, and **the endpoint set
still has no parameter that could grant one**); live updates of any kind;
entry 11's machinery half. The per-Case publish grant, Run start, and binding
selection stay terminal acts, said plainly on the page per rule 14.

## D-H. Budgets

No contract version moves — `contracts:check` reports **no move**, and a
needed one is a design-level conflict that stops the session. No new noun,
verb, event kind, Decision kind, reason code, exit code, application command,
or application query; the artifacts port gains **one listing** (the committed
envelopes) and the served routes go **seven → eight**, unversioned, same
trigger as ever. Guards stay **nineteen** (guard 16's allowlist grows by the
admission; its claim sentence does not move); wording rules stay **eighteen**
expected, rule 13's label handling extended in place if needed, recorded
either way. Consumer assertions non-decreasing from the baseline count lane 4
reports; new scenarios enter through the declarative engine (guard 19); demo
endings move only if a scenario earns it. Two new `package.json` scripts (the
worker, the consumer suite), each entering the Profile as a reviewed binding.

## D-I. The paperwork: two Signals, two Cases

The delegated Case carries the owner's usability ask; the completion Case
carries the increment, as increments 31 and 32 did. **Both Signals are
recorded from the served page** — the first real acts of the new surface —
from committed envelopes with distinct fingerprints
(`continuity:increment:33`; a distinct one for the usability ask). The
delegation Brief and the delegating Procedure are **accepted from the served
page** — the arc's first real served Procedure acceptance, which increment 32
could demonstrate only hermetically. The delegated Case is **opened from the
page** (the Signal chosen from the record's own open Signals) and **accepted
at the terminal with `--may-publish`** — exactly once, at the terminal,
because the grant is terminal-only and an accepted Case is not re-accepted.
The completion Case is opened **and** accepted from the page (no grant). Both
Runs start at the terminal. The superseding Profile acceptance is a terminal
act because it selects bindings (ADR-0055 D-D's Profile bound), and the
report says so; the served Profile acceptance stays demonstrated hermetically
only.

## D-J. Invariants

Invariant **3** is exercised in a form it has never been exercised in: a
Signal recorded from a second surface, entering validated, deduplicated, and
with no authority, then carried to a Case by a human act. Invariant **4**
from both surfaces, floor unmoved: every acceptance a human Decision with a
reason chosen from the record; the publish grant a per-Case Decision at a
terminal whose readout names the effect in words before the Run. Invariant
**2** structurally on the new endpoint. Invariants **1, 5, 6** through both
Cases' Runs — 6 notably in ADR-0035's own form: the delegated Case completes
through declared conditions that were **failing when it opened**, beside a
scope condition, and publishes only when both hold. Invariant **8**: the
change half on the self-host consumer — the worker and suite bindings enter
by rescan and superseding acceptance; the report says which way the rescan
went (a diff proposed, or the no-change sentence) and does not claim the half
that did not happen. **Invariant 7 is not exercised and has never been
demonstrated; no report may present it as exercised** — and when the owner
merges this pull request, nothing in the product observes it; entry 19's
trigger stays unfired.

## Mechanical deviations (implementation session, 2026-08-02)

Recorded per the operating contract. Each is mechanical; none is a
design-level change.

1. **Guard 16's allowlist gained `submitSignal` alone, not "and the
   listing".** The committed-envelope listing reaches the served module
   behind the artifacts port it already holds (`session.ports.artifacts`),
   so there is no listing import for the allowlist to name. The guard was
   shown biting on the real tree before the entry was trusted — with the
   entry removed, `pnpm guards` reported
   `studio-server.ts imports submitSignal from @continuity/core` — and the
   guards file was restored byte-identical (sha256 `7ff60742…` before and
   after).
2. **The `C04` port-surface proof's read allowlist gained
   `artifacts.listSignalEnvelopes`, deliberately** — a fourth reading on the
   same port, the same amendment class as ADR-0055 deviation 7. The proof's
   write clauses are untouched.
3. **Rule 13 was amended in place**, exactly as D-H anticipated: its subject
   was always the control labels, and it now names the second control that
   records no Decision — "Record this Signal" — with the amendment's reason
   inside the rule. It also states the consequence D-B implies: an act with
   no choice within it offers its control plainly, because the committed
   file is the act's whole input. Count stays eighteen.
4. **The Signal-recording form carries no reason radio and no choice**, so
   the component-test snapshot for it is its own
   (`signalEnvelopeAwaitingSnapshot`) rather than an extension of the
   four-act snapshot, whose assertions "no control exists until the choice
   is made" are true of acts that carry a choice and would be false of one
   that carries none.
5. **The completion Case was opened and accepted from the page with the
   delegated one**, not after the landing as D-I's ordering implies, and the
   reason is a coupling nobody had noticed. Committing a publishing Procedure
   makes the self-hosting fact "every committed project Procedure is valid,
   **non-mutating**, and still matches its acceptance" false **by its own
   name**, so the name has to change; and `doc-claims.test.ts` requires every
   `test_name` the **latest committed increment Case** declares to be an
   assertion the lane publishes, while `increment-facts.test.ts` requires every
   committed Case proposal to match a Case the ledger opened. Those three hold
   together only if the rename, the increment-33 Case file and the ledger's
   `case.opened` for it all land in one commit. Nothing about the Case moved —
   its conditions and its outcome are what they would have been — and its Run
   still ran last.
6. **The delegating Procedure's command step names `consumer-suite:tap`**, not
   the role-named `test` binding, which stays the vitest slice the completion
   Procedure runs. D-C's reasoning requires it: a delegated Run's command runs
   in a clone with nothing installed.
7. **`carryAcceptedBounds` is exported from `@continuity/core`** and applied by
   the self-hosting rescan fact. That fact derived the accepted _selections_ and
   not the accepted _bounds_, so the first binding reviewed at anything but the
   defaults — the worker's 1,800,000 ms timeout and its `USER` entry — made it
   report a diff the real rescan does not propose. Observed failing first, on
   this repository, naming the timeout and the environment. One derivation,
   applied by the command and by the fact that speaks for it (ADR-0041 D-D).
8. **The correction slot was used once** (`development-loop.md` §"Standing
   decisions" 5.2). The committed-ledger-history fact spawned one `git show`
   per committed revision; at 47 revisions, with the rest of `test:tap` beside
   it, `spawnSync` returned `status: null` — a child that never ran — in **two
   runs out of six**. It reads every revision through one `git cat-file
--batch` child now, slicing by the byte length the batch header states. Six
   of six green afterwards; 1,100 ms → 160 ms. It asserts exactly what it
   asserted and its falsifiability tests are untouched.

## D-K. What this increment does not prove, said every time

The carried ~394 commits are counted, never verified — the readout says so in
the product's own voice. The substance conditions are source-level readings
and say so; the behavioral verdict is the lanes', post-adoption. One
repository, one machine, one credential, one provider. The merge is
unobserved. The honest limit after this increment: **a person who will not
operate a CLI can record a committed ask, accept every artefact, open every
Case, and accept every unpublishing Case from the page — and still cannot
start the work, grant a publish, or select a binding.**

## D-L. What the landing actually did, recorded here because D-D predicted only half of it

Run `run-1420329cba38`, attempt 1, from local `main` fast-forwarded to
`0f0cff4485`. The worker ran 8 min 22 s on the subscription route the
development loop prefers, exited 0 — an observation that decided nothing — and
Continuity observed the change itself: 4 files, +439 −369, all under
`apps/studio/src/`. The declared consumer suite ran in that clone in 274 ms with
nothing installed, and its three source-level readings went from red to `ok`.
The scope Check passed on the runner's own list of four paths.

**The publish step got half of what it authorised.** It pushed
`refs/heads/continuity/candidate/run-1420329cba38` — `efea475e7d59`, read back
from the provider — and then: `THE PULL REQUEST WAS NOT OPENED (HTTP 403:
Resource not accessible by personal access token)`. The provider's own response
header names what is missing: `x-accepted-github-permissions:
pull_requests=write`.

**The two credentials stayed apart, and that is why only half the effect
landed.** `github-publication.ts` states the design as a fact about the code:
the push carries **no Continuity credential at all** — git authenticates the way
the operator already pushes, and `git.ts` strips every credential Continuity
reads from the git child's environment — while the pull request reads
`CONTINUITY_GITHUB_PUBLISH_TOKEN` and nothing else. So the push succeeded on the
operator's own git credential, and the pull request failed on the reviewed
publish token, which is scoped to a repository list that does not include this
one. The token's **permissions** were never the problem: it holds Pull requests:
read and write. Its **repository access** does. Measured after the fact, by the
one probe that discriminates on a public repository — an empty-body `POST
/pulls`, which creates nothing under any outcome: `403` on
`fabio-vitali/continuity`, `422` on the repository the token does list. The
product's own refusal sentence had already said what such a token needs, and
said it exactly: _"a fine-grained token scoped to that repository, with Pull
requests: read and write, and nothing else. It never needs write access to
contents."_

Four things are worth recording about that, because none of them was designed
for this increment and all four held:

1. **The product refused to guess.** Nothing was retried, nothing was rolled
   back, and it does not delete a branch it published. It recorded the
   half-applied effect, said the Case is not complete, and printed the
   continuation — `continuity run start --resume run-1420329cba38` — with the
   sentence that the grant is not spent twice by finishing it. That is `C08`'s
   reconciliation arm and `C09`'s candidate-ref inheritance, exercised for the
   first time by something other than a test.
2. **The base-branch observation held exactly as D-D said it would**, and it is
   the one number this increment predicted and met: the provider reported
   `4bdb739dc0ae` at `main`, that revision does not contain the candidate, and
   **398 commits already in this repository travel with it — no Check judged any
   of them.** Counting them is not verifying them.
3. **The gap between "the token authenticates" and "the token may do this" is
   not one a preflight can close from outside.** The read-only preflight this
   increment ran — repository readable, pull-request list readable, `ls-remote`
   authenticating — is satisfied by a credential that cannot open a pull
   request, because on a public repository those reads need no permission at
   all. Worse: `GET /repos/{owner}/{repo}` returns a `permissions` block, and on
   a repository its owner administers that block reads `push: true` **whatever
   the token's own grants are** — it describes the account's role, not the
   credential's. This session read it as evidence and it was not. The honest
   preflight is the act.
4. **The two-credential design is what made the failure legible.** Because the
   push and the pull request use different credentials by construction, the
   403 named exactly one power on exactly one repository. Had one credential
   carried both, the same misconfiguration would have failed the push instead —
   earlier, with nothing published, and with no way to tell which permission
   was missing.

The candidate is adopted into the increment branch and the eight lanes judge it;
the published tree is untouched and nothing was re-pushed.

**The other half landed the same day.** The owner added this repository to the
publish token's repository-access list — the permissions needed no change — and
the probe that had returned `403` returned `422`. Run `run-993689d8a218`,
**attempt 2**, continued `run-1420329cba38` and opened **pull request #1 against
`main`**. Every clause the continuation design promised held, and this is the
first time any of them held outside a test:

- **the interrupted Run stayed exactly as it was**, and the continuation is its
  own Run with its own record (ADR-0034);
- **one step was replayed and six were run here.** The delegation was
  **restored from the durable candidate artifact** its record names, so the
  worker's eight minutes were not paid twice — and every command was re-run and
  every Check re-evaluated, so no verification was carried across: what attempt
  2 says the Checks said, it saw itself (ADR-0046, ADR-0048);
- **the candidate ref was inherited, not minted.** Attempt 2 published to
  `refs/heads/continuity/candidate/run-1420329cba38` — the **origin Run's**
  identity — and the `ls-remote` preflight found the ref already there, so one
  human grant produced one branch across an interruption rather than two
  (ADR-0048, and the rule build-order step 8 stated before it was built);
- **the grant was not spent twice**, and the readout says so in the same words
  it used the first time.

The base-branch observation is unchanged and unchangeable by anything the
product does: the provider still reported `4bdb739dc0ae` at `main`, and **398
commits travel with the candidate that no Check judged**. Curing that is the
owner's own act, and merging this pull request is it.

`case-333322a11bc4` is therefore complete on the record: every declared Check
passed with Proof, the three source-level readings and the scope Check among
them.

**The owner merged it, and the product does not know.** Pull request #1 was
merged on 2026-08-02 at 16:31 UTC as merge commit `120c175`, whose tree is
byte-identical to the candidate's (`b80b1821…`), so `origin/main` now contains
`efea475` and the base branch is current for the first time since 2026-07-22.
Measured, not predicted: the increment branch holds **11** commits `origin/main`
does not, where it held 398 before the merge, and `origin/main` holds one the
branch does not — the merge commit itself.

**None of that is a fact this product holds.** No event was appended, no Check
ran, no Case moved, and nothing observed the merge: it was learned by a human
reading a provider, and it is written here in a decision record rather than in
the ledger for exactly that reason. **Invariant 7 is still never demonstrated**,
deferral entry 19's trigger is still unfired and still not owner-fireable, and
the sentence D-J and D-K state stands unchanged and unqualified — the merge is
unobserved. A later session that finds `origin/main` current must not read that
as the product having noticed anything.
