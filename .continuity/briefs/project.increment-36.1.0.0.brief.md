# Increment 36 — the base a candidate is opened against

The design record is ADR-0059, and this Brief condenses it: what the increment
is for, what it must not do, and what done means.

## What it is for

**A base branch the provider does not hold is observed, said, and never acted
through** (D-A). One rule, held at the two moments it can be asked:

- **before anything is spent** — `preflightPublish` asks, and a Run whose pull
  request would have no base refuses at exit **2**, having recorded nothing, run
  no worker, and written to the provider not at all. It is the sixth item in
  ADR-0029 D-H's list of five, added on that section's own governing sentence:
  _everything knowable is checked before the worker runs_;
- **at the moment of acting** — the arm already asks, one line before the
  `POST`. When the answer is **absent** the pull request is not attempted, and
  the step's own sentence says why in Continuity's words rather than in the
  provider's. That is not a second feature: it is the same rule at the only
  other moment, and after this increment it is reachable only in a race.

**The finding is increment 35's own 422.** That Run spent a real coding agent's
minutes, pushed a candidate branch, and only then discovered the base branch did
not exist — while the product had already read the answer and recorded it as
`observed.base_branch.sha: null` in the same publish step. What the record ended
up saying about why is the provider's own word, `Validation Failed`, which
explains nothing.

**The read must tell "absent" from "could not ask", and it could not** (D-C).
`baseBranchSha` returned `null` for both, while its own docstring and ADR-0036
D-D said the opposite. It now uses the discriminator `remoteRefSha` already
carries, from the same `ls-remote` call, stated once for both reads: non-empty
stderr is a remote that could not be read and **throws**; empty stderr is a ref
that is not there and answers `null`.

**What the new read claims, and the two things it does not** (D-B). It claims
exactly one thing: _at the moment I asked, the provider reported no ref at
`refs/heads/<base branch>`._ It does **not** claim the pull request will open —
ADR-0056 D-L is untouched, the 403 stays as unpreventable as it was — and it
says nothing whatever about the base branch being **behind**: ADR-0036 D-A cut 1
stays cut, with no trigger. **Presence refuses nothing and promises nothing**,
and that asymmetry is structural: there is no branch of code in which presence
produces a claim.

## What it must not do

No configurable base branch, ever — if the work seems to want one, that is a
feature and it goes to the owner. No refusal on the base branch being behind:
that fires on ordinary use, and a refusal that fires on every ordinary use is a
wall across the only road. No preflight advisory — the preflight records
nothing, so a printed gap would be a claim with no record behind it. No new port
method and no sixth provider read. No enforcement of a worker's model and no
verification of what ran. **No contract version moves at all**; any move is a
design-level conflict and the session stops. Guards stay nineteen and wording
rules stay nineteen. Nothing enters or leaves the deferral ledger, and no
trigger's wording is rewritten. Nestfolio is untouched.

## What done means

The eleven completion conditions of the committed Case proposal, verified by a
Run with Proof — started from the served page, as every arc increment's
completing Run now may be.
