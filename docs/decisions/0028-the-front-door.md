# ADR-0028: The Front Door — GitHub Intake, Polling Only

- Status: **Proposed** (2026-07-28, awaiting the increment-20 completion report)
- Date: 2026-07-28
- Scope: increment 20 — **§6 step 2**, in the minimal form the core spec
  describes. A `continuity poll <owner>/<repo>` command reads a tracker's open
  issues by immutable node id, records each as a Signal through the same Signal
  Gateway `continuity signal submit` uses, and deterministically proposes —
  propose-only, exactly as invariant 2 requires. With it come one tracker
  observation port, one named GitHub adapter, one optional additive
  `external_ref` on the Signal record (envelope **0.6.0**), the credential rules
  §4.6 promised, and the guard surface that makes them real.
- Supersedes nothing. Extends ADR-0027 (the widened runner and the second real
  run) and marks it **Accepted**.

## Why this increment exists

The core spec's one-line product position says trackers coordinate what teams
want to do. Until this increment that sentence was empty: Continuity could not
see a tracker. Every Signal in every ledger, across nineteen increments and two
consumers, was typed by a human at a keyboard.

Increment 17 built §6 step 1 (delegation). The owner fired every remaining
owner-fireable §7 trigger on 2026-07-28 and fixed the build order, and step 2 —
entry 7, the GitHub connector's polling half — is next.

This is the first increment in which the word **automatically** in invariant 2
is true of anything. That is exactly why the invariant's second half — _and they
never gain mutation authority_ — has to be structural here rather than promised.

## Decision

The design outcomes D-A through D-P, resolved by the increment-20 design session
and recorded here. Sections are filled in as each checkpoint lands.

### D-A. What increment 20 takes, and what it cuts

**Taken:** the tracker observation port and one named GitHub adapter (D-C), the
immutable external reference on the Signal record (D-D), the `continuity poll`
command with its deterministic propose-only correlation (D-B, D-E), the
credential rules and the guard surface that enforces them (D-G, D-H), the
fake-tracker hermetic proof — consumer scenario **n** and demo scenario **P**
(D-K) — and one authorized real poll against a real GitHub repository (D-L).

**Cut, each with its reason:**

- **A tracker connection in the accepted Profile.** The container is an
  **argument the human names** (D-B), not accepted configuration. Three reasons.
  It mirrors `case open --from <path>`: the argument names what the human means
  and is not a failed lookup (ADR-0027 D-A's own reasoning). A poll records
  Signals, which carry no authority, so no acceptance gate is being skipped. And
  a Profile field would put a discovered value into every consumer's proposal —
  which would turn this repository's own self-hosting fact 10 ("a fresh
  deterministic scan proposes no change to the accepted Project Profile") red,
  and would force a superseding acceptance in Nestfolio before its next real run.
  Filed with §6 step 4: a timer needs a stable container, and that is the
  increment that will want it.
- **A cursor, high-water mark, inbox, delivery receipt, or webhook.** Entry 8
  stands with its own observed trigger.
- **Pagination beyond one bounded page.** The poll reads one page and **says
  plainly** when more exist. Following pages is cursor machinery.
- **`role`, `connection_id`, `account_or_site_id`, `observed_revision`** from the
  catalog's `ExternalWorkItemRef` (R6 §11.2). Every reference this increment
  produces is an origin; a vocabulary with one value is decoration. There is one
  owner and one credential, read at the moment of use, so a connection is not a
  record here. Filed against R6 §11.2 for the day a second connection exists.
- **An external reference on a Case.** The reference lives on the **Signal**, and
  a Case reaches it through the Signal it cites. The catalog's many-to-many
  cardinality is machinery for a problem nobody has.
- **Closed issues, comments, labels, assignees, milestones, Projects.** Not read.
  A closed issue is not an ask.
- **Jira** (entry 9), and any second provider. `provider` is an enum with one
  value so a second one is an explicit later decision rather than an accident.

Nothing is removed from the deferral ledger, and nothing is added to it.

### D-B. The command: `continuity poll <owner>/<repo>`

_Recorded at checkpoint 4._

### D-C. The port and the one named adapter

_Recorded at checkpoint 3._

### D-D. The immutable external reference, and the version it moves

`signal-record.schema.json` gains **one optional, closed** object,
`external_ref`, defined once in `common.schema.json#/$defs` and `$ref`d from
both the accepted record and the ingress envelope's `data`:

| field                     | meaning                                                              |
| ------------------------- | -------------------------------------------------------------------- |
| `provider`                | enum, one value: `github`                                            |
| `container`               | the `<owner>/<repo>` the human named — **display, mutable**          |
| `item_id`                 | the **immutable provider node id** — the identity                    |
| `display_key`             | the issue number as a string — **mutable, labelled**                 |
| `url`                     | display and navigation only                                          |
| `observed_content_digest` | sha256 over the material fields (title and body), canonically joined |

Every field is **required** and the object is **closed**, which is what turns
D-A's cuts into facts rather than conventions: `role`, `connection_id`,
`account_or_site_id` and `observed_revision` have nowhere to land, and neither
does the issue body. A test walks all four and asserts each is refused.

**The version moved, under ADR-0025's own rule, applied as a test rather than
by guesswork.** The rule: the envelope version moves if and only if an addition
changes the admissible content of a shape whose `schema_version` is
version-ranged in the `oneOf`. The test computes which version-ranged branches
reach `common.schema.json#/$defs/external_ref` and finds **two**, of which only
one decides anything:

- `envelope_signal_captured` — a **current** shape, the one a poll writes. The
  rule fires here, so `CURRENT_EVENT_SCHEMA_VERSION` becomes **0.6.0**;
- `envelope_signal_accepted_through_0_3` — the frozen branch of the **retired**
  `signal.accepted` type, which happens to reference the same shared
  `SignalRecord`. No current-version envelope admits that type at all, so
  nothing can write an external reference through it. The test asserts that
  too, so the reasoning is checked rather than argued.

Because the change is **purely additive** — one optional field, nothing retired
or altered — **nothing froze**. No new `-through-<version>` schema was written;
the six still-writable version ranges simply widened to admit `0.6.0`, the six
frozen `-through-0-3` branches were untouched, and the branch count stayed at
twenty-two. A `signal.captured` with no external reference — every one written
in nineteen increments — is still valid at 0.4.0, 0.5.0 and 0.6.0.

**Procedure-definition stays 0.4.0, run-explanation stays 0.3.0, and the
semantic convention stays 0.3.0**: a poll adds no Procedure step, no explanation
field, and no span attribute — the existing signal attributes are what it sets.
A test states the first two so that moving one later is a decision rather than a
side effect.

**The Signal carries the reference; nothing else does.** No new noun (the nouns
stay at eight plus the Brief), no new event type, no new Decision kind, no new
Check, no new executor, no new run state.

**No ledger is converted and the one seam stays the only one.** Additive
widening means every committed line stays byte-identical and stays valid;
increment 16's conversion remains the only seam this project has ever made.

### D-E. The fingerprint, the edit, and the correlation

_Recorded at checkpoint 4._

### D-F. The scanner is untouched, and the proposal is byte-identical

_Recorded at checkpoint 5._

### D-G. Where the credential lives

_Recorded at checkpoint 5._

### D-H. The guard surface, and the one new product refusal

_Recorded at checkpoint 5._

### D-I. The poll's refusals, by name

_Recorded at checkpoint 4._

### D-J. What the readout says, and what it may never say

_Recorded at checkpoint 4._

### D-K. The proof in the chain: consumer scenario n and demo scenario P

_Recorded at checkpoint 6._

### D-L. The one authorized real act: a real poll of a real tracker

_Recorded at checkpoint 7._

### D-M. A defect the real act surfaces is in scope

_Recorded at checkpoint 7._

### D-N. Nestfolio: no act at all, for the second increment running

_Recorded at checkpoint 8._

### D-O. Self-hosting: eleven facts, and this increment's own Case

_Recorded at checkpoint 8._

### D-P. The documents this increment corrects

_Recorded at checkpoint 8._

## Mechanical deviations from the implementation handoff

_Recorded as they happen._

## Consequences

_Recorded at checkpoint 8._

## What this increment does not demonstrate

_Recorded at checkpoint 8._

## The increment-21 candidates

_Recorded at checkpoint 8._
