# Development loop

> Adopted 2026-07-22 by product decision. This document governs how Continuity
> is developed until Continuity itself can carry that work (self-hosting
> through Cases and Runs). It is model-independent: any capable model, in a
> fresh harness, must be able to run any session from its handoff file alone.

> **Currency trigger** (`C02`, `doc-currency-inventory.md` row 13): every
> session reads this document and the operating contract before editing, so a
> rule that stops being true is found by the next session rather than by a
> sweep. `C00` reconciled the publishing contradiction across all four sites.

## Why this loop exists

1. **Fabio reviews the product, not the internals.** He sees a plain-language
   summary and a demo; he is never handed verification steps or implementation
   detail.
2. **Model and token independence.** Fabio regularly exhausts one model's token
   budget and switches to another. Sessions are therefore stateless between
   each other: everything a session needs is in one handoff file.
3. **Interruption is normal.** A session may die or run out of budget at any
   point. The loop is designed so the same starting prompt can simply be
   pasted again.

## Standing decisions

> Adopted 2026-07-28 by product decision, in Fabio's own words: _"smetti di
> farmi domande, a meno che non riguardino feature o scelte architetturali di
> alto livello che incidono sulle feature. lavora autonomamente considerando
> che voglio arrivare velocemente ad un prodotto stabile e corrispondente alla
> visione che abbiamo concordato (compreso lo Studio, gli automatismi,
> eccetera). se c'è da spendere token procedi pure!"_
>
> **These hold until a human replaces them here.** No session asks for them
> again, and no handoff re-litigates them. A session that finds itself about to
> ask for one of them has found a defect in this section, not a decision point.

### 1. The question altitude

Questions to Fabio are for **features and for high-level architectural choices
that change what the product does**. Nothing else. Sequencing, mechanics,
naming, test shape, scope cuts inside an increment, how much to spend, which
deferred mechanism to admit when its trigger has fired — all of these are
**decided by the session and recorded**, in the increment's ADR or in the
design outcomes that become one.

A session with nothing at that altitude to ask closes with **no questions**,
and says so. That is the normal case, not an omission.

**An asymmetric choice is not a question** (added 2026-07-29, after increment 25
asked one that was not). When a session finds itself offering two options, it
must check whether they are actually two. "Build the missing mechanism" and
"delete the claim so the gap disappears" are not alternatives at the same
altitude: the first is work, and only the second changes what the product is. A
session decides the first and records it; it raises the second only if it is
genuinely proposing it.

Increment 25 asked Fabio to settle Run resume as though it were a fair coin —
build it, or drop the word "resumable" from invariant 5 — because ADR-0032 had
filed it that way and two sessions carried the framing without re-examining it.
His reply named the defect: _"the fact that the mechanism is still missing should
be treated as an implementation gap, not resolved by weakening the invariant to
match the current implementation."_ **That is the general rule and not a fact
about resume:** an implementation gap is closed by implementing, and a durable
claim is weakened only by a deliberate product decision that says so in those
words.

### 2. Spending is authorized, standing

Model calls, a coding agent's budget, real runs against real repositories:
**authorized in advance**. A session does not ask permission to spend, does not
stop to report a cost before incurring it, and does not defer work to avoid
one. What survives is the **discipline**, never the question: a real act is
performed deliberately, once, after the hermetic chain that covers it is green,
and recorded verbatim — the observations, the exit, the boundary readout, and
whatever it cost.

**Route preference, when both routes would do the same work:** prefer the path
billed to Fabio's Max subscription — the consumer's own declared coding agent,
which is how delegated runs already work — over the direct provider API. Use
the direct API when the subscription route cannot do the job, and record which
one was used.

One thing this does **not** relax, because it is different in kind: **the
product's own human floor.** Invariant 4's per-run Decision, the acceptance of
every Procedure, Brief and Profile, and the reviewed bounds a Decision approves
are **product** guarantees. This section is about the development process and
touches none of them. Nothing below moves that floor by a millimetre.

#### Publishing, revised 2026-07-28

> Until 2026-07-28 this section read: _"publishing — pushing, tagging, and
> opening pull requests, here or in any consumer repository — still require an
> explicit request from Fabio, every time."_ That rule was written when
> Continuity had never published anything. It has now published once, for real
> (increment 24, ADR-0032), and the rule's cost had become visible: every
> increment wanting a real external act stopped and waited for a human who works
> alone on his own experimental repositories with nothing in production.
>
> **Fabio replaced it on 2026-07-28**, in his own words — _"you can definitely
> change the development-loop.md rule yourself"_ — in reply to a proposal naming
> exactly the bounds below.

**Publishing is authorized in advance, within these bounds, and is never asked
for again inside them.** On repositories **Fabio owns**, a session may:

- **push a branch under the `continuity/` namespace**, which is the namespace the
  product's own publication port already reserves and computes;
- **open a pull request**;
- **create an issue**, when the ask it carries is genuinely the owner's — his own
  backlog, his own words — and not one a session invented to give itself
  something to read.

**What stays forbidden, and needs his explicit request every time:**

- **pushing `main`**, or any default or protected branch, anywhere;
- **tagging**, anywhere;
- **merging, closing, deleting, commenting, reviewing, labelling**, or any other
  provider write — these are not merely unauthorized, they are **absent from the
  product**, and guard 14 keeps them that way;
- **anything at all on a repository Fabio does not own**;
- **this repository — revised 2026-08-01, and it is now covered by the grant
  above.** On the owner's standing decision of that day, this repository is
  covered exactly as any repository he owns: the product's own two writes — a
  candidate branch under `continuity/` and a pull request — may land here, each
  still behind a per-Case Decision, with the merge his. Pushing the increment
  branch or `main`, tagging, and every other provider write stay forbidden by
  the bullets above. One of the eleven self-hosting facts asserts the increment
  branch has no upstream and no tag at its head, and a candidate branch touches
  neither. (Until 2026-08-01 this bullet forbade "publishing this repository"
  outright and said the repository "has never been pushed". The second half was
  false from the day it was written — `origin` points at a repository Fabio
  owns and has held a stale `main` and one increment-3 branch since 2026-07-22.
  He corrected it live, and then answered the question the falsehood had
  hidden: the product's own landing path may open here, within the grant
  above. ADR-0054 D-D carries both the correction and the decision.)

**The discipline survives the permission, and it is the whole of what was worth
keeping.** A real act is still performed **deliberately, once**, after the
hermetic chain that covers it is green, and **recorded verbatim** — the
observations, the exit, the boundary readout, the three publish rows, and
whatever it cost. What changed is that a session no longer stops to ask; what did
not change is that it must still be able to say exactly what it did and why.

### 3. The destination, and the triggers that are already fired

The agreed vision is the core spec's §6 — **Flow 1, end to end** — **plus the
runtime-backed Studio, which since 2026-07-28 means a Studio that acts and not
only one that reads** — plus the automation that makes both run without a person
typing each command. Getting there quickly is the standing objective, and
"quickly" means fewer increments, not thinner ones.

The §7 entries whose triggers are **owner-fireable** are therefore **fired**, and
no increment asks again:

| Entry | What it admits                                               | State                                   |
| ----- | ------------------------------------------------------------ | --------------------------------------- |
| 4     | Delegation — §6 step 1                                       | **fired** 2026-07-27, landed (ADR-0025) |
| 7     | GitHub intake, polling only — §6 step 2                      | **fired** 2026-07-28, landed (ADR-0028) |
| 6     | Minimal external effects: branch and PR — §6 step 3          | **fired** 2026-07-28, landed (ADR-0029) |
| 2     | Continuous operation: a timer, then packaging — §6 step 4    | **fired** 2026-07-28, landed (ADR-0030) |
| 12    | The runtime-backed Studio                                    | **fired** 2026-07-28, landed (ADR-0031) |
| 11    | The authenticated local API, and the Studio's **write path** | **fired** 2026-07-28, landed (ADR-0033) |

Entry 11 was fired by Fabio's own live request, in his own words: **_"I want the
Studio to be able to act."_** That is the trigger ADR-0031 D-B filed, in the
words it named. **No trigger's wording was rewritten** — a fired trigger keeps
its words and gains a state, exactly as the five above it did. Increment 24
recorded the firing and built **none** of the mechanism; **increment 25 landed it,
in the minimal form** (ADR-0033): `continuity studio --serve`, three exact routes,
and **one** act — the Decision that accepts a Case, through the same application
command the CLI calls. Entry 11's **machinery half** — a versioned OpenAPI
application API, a server-derived principal record, MCP surfaces of any kind,
run-scoped MCP and capability envelopes — keeps its own trigger, exactly as the
machinery halves of entries 2 and 6 do.

**What stays deferred is unchanged**, and firing these six does not touch it.
The _machinery_ halves of entries 2 and 6 — leases, fences, queues, heartbeats;
outbox, reconciliation, capability grants — keep their own observed triggers,
exactly as §7 states.

> **Dated note, 2026-07-30 (ADR-0039 D-D).** The sentence above is now true of
> **entry 2 only**. Entry 6's machinery half has a two-clause trigger — "the
> first effect whose outcome was lost or double-applied, **or unattended
> dispatch**" — and increment 30 performed an unattended dispatch. It has
> **fired**. What is admitted is a publication-specific durable
> claim-or-reservation and reconciliation lifecycle, in consolidation session
> `C08`, and nothing else: the generic broker, outbox framework, dispatcher,
> retry queue, lease, fence, capability-grant vocabulary and revocation
> subsystem stay cut by name. Entry 2's machinery half did **not** fire, and
> increment 30 is evidence against it. Nothing above is reworded. Entry 5 (the enforced sandbox) keeps its observational
> trigger. Everything else in §7 is untouched, and nothing is removed from the
> ledger. (§7 **gained** one entry in increment 24 — entry 19, the feedback Signal
> — because invariant 7 has never been demonstrated and the poll cannot
> demonstrate it. That is an addition with its own trigger, not a firing.)

**The standing build order**, which a design session may reorder with a
recorded reason but may not silently drop:

1. §6 step 2 — `continuity poll`: issues by immutable node id, Signals
   recorded, deterministic propose-only correlation. The product's front door.
   **Landed, increment 20**;
2. §6 step 3 — the runner (never the agent) pushes the candidate branch and
   opens the pull request under the **same per-run Decision** that authorized
   the run, which says so in words before the run. The merge stays human.
   **Landed, increment 21**;
3. §6 step 4 — the same commands on a timer first, a resident process after.
   **Course correction C3 lands here**, because this is where a run first
   outlives the invocation that started it, which is C3's trigger. **Landed,
   increment 22**;
4. the runtime-backed Studio over the application commands the CLI already
   uses. **Landed read-only, increment 23**;
5. **the last mile**: every capability above had only ever run in a laboratory,
   and the first real publish on a real repository is what takes it out of one.
   **Landed, increment 24**;
6. **the Studio that acts**: entry 11 in its minimal form — a loopback server, a
   one-time bootstrap, a session, an origin story — and **one** act behind it.
   **Landed, increment 25** (ADR-0033). The record now has a second writer, and
   the design is mostly what that writer may not do: no Run started from a
   browser, no permission to publish granted from one, no artefact accepted from
   one, and no live updates of any kind. The first three each keep their own
   trigger — two have since fired and landed. (Until 2026-08-04 this sentence
   said "each of those", **live updates included**, and that fourth was never
   true: ADR-0031 D-A cut live updates **with a reason** and no trigger, and they
   are not among ADR-0033's four carried-forward cut acts. ADR-0062 D-3 rules it
   and corrects five statements in three maintained files, of which this was one
   — found by the session it briefed rather than by the brief, which is the point
   §"Standing decisions" 5.1 makes about what a check cannot read.)

7. **Durable Run resumption**: invariant 5 says a Run is "one durable,
   **resumable** attempt", and resume is not implemented. **Required, and
   settled by the owner on 2026-07-29** — see §4 below. **Increment 26.**
   **Landed, increment 26** (ADR-0034). A continuation is a **new Run that names
   the one it continues**, carrying a recorded inference answer and nothing else;
   every command is re-run and every Check re-evaluated, so no verification is
   ever carried across. `run.interrupted` stays terminal and no record was
   rewritten. What increment 26 left out — delegated and publishing
   Procedures — is step 8 below, **landed**, so invariant 5 now holds for the
   principal flow;

8. **Resuming a delegated Run**: reconstructing the standalone clone from the
   recorded base revision and the observed patch, so a worker's minutes are not
   paid twice — and with it the rule that makes resuming a **publishing** Run
   safe, which rides the same step because a publish step structurally requires a
   delegation step before it: **a resumed attempt of a publishing Run inherits
   the candidate ref of the Run it continues**, so the existing `ls-remote`
   preflight refuses instead of pushing a second branch under one grant.
   **Queued**, for the same reason resume itself was not a §7 entry: invariant 5
   is not fully implemented until delegated Runs resume, and a destination the
   product has committed to does not belong in a ledger of things it decided not
   to build. (ADR-0034 D-A cuts 1 and 2. The rule above is **stated and none of
   it is built**.)

   **Blocked, and the blocker is named** (found by the increment-27 design
   session, 2026-07-29; recorded in ADR-0035 D-B). **Nothing above is reworded,
   deleted or moved.** A later step of a delegated Run needs exactly one thing
   from the delegation step: **the tree the worker produced.** There are three
   places it could come from, and the product refuses all three:

   1. **the observed patch.** `delegation_result.diff.patch` is an
      `evidence-reference` — git-ignored, local, disposable optional telemetry.
      ADR-0034 D-A cut 3 refuses **permanently and with no trigger** that any Run
      outcome depend on it, and guard 17 holds the boundary. Rebuilding a tree
      from it to decide a Run is exactly that dependency;
   2. **the clone itself, kept and found again.** It is `mkdtemp`, its path is
      never persisted, and it is destroyed when the Run ends. Making a Run
      outcome depend on temporary space the OS may reap is the same class of
      dependency and strictly worse: evidence at least carries a digest;
   3. **a durable git object** — the worker's tree committed and written into the
      consumer's own repository under a ref derived from the Run id, the way the
      candidate ref already is. This is the **only** source that would be product
      truth of the same kind as `base_revision`, and the product refuses it in
      the publication port's own words: _"never to the clone's own `origin` —
      which is the operator's repository, and one Continuity only ever reads."_
      Reversing that would make Continuity a **writer into a consumer's git
      repository**, and would put an untrusted worker's whole tree permanently
      into an object store a person can push by accident.

   **So step 8 is not blocked on effort. It is blocked on a decision Continuity
   has not taken**, and no session may take it on the product's behalf. It stays
   queued exactly as written; a future session that finds a fourth source
   unblocks it as written. One consequence is worth stating because it is
   load-bearing and free: "a delegated Run's work is lost" is not an
   implementation gap waiting for an increment — it is the price of two refusals
   the product made on purpose, and the honest reading is that a delegated Run is
   **redone**, not continued, until one of those refusals is reconsidered.

   > **Unblocked and landed, 2026-07-31 — a fourth source was found, exactly as
   > the paragraph above allows, and nothing above is reworded.** The source
   > (ADR-0039 D-F): a single-commit git bundle at a content-addressed name under
   > `.continuity/candidates/`, git-ignored, mode `0600` — durable without being
   > any of the three refused things, because it enters no git object store and
   > no evidence directory. ADR-0046 built the carrier, ADR-0047 the
   > reconciliation arm a continuation re-enters, and ADR-0048 wired both,
   > including the candidate-ref inheritance stated above, **as written**. All
   > three refusals stand. The authoritative state row is
   > [`deferral-and-build-order-status.md` §2 step 8](deferral-and-build-order-status.md).

An increment that lands one of these lands it in the **minimal form §6
describes**, not the catalog's full apparatus. That constraint is what makes
the sequence fast rather than merely ambitious.

### 4. Run resume: the invariant stands, and the mechanism is required

> Settled 2026-07-29 by product decision, in Fabio's own words, closing a
> discrepancy ADR-0032 recorded and ADR-0033 carried:
>
> _"I would keep invariant 5 and build resume. 'Resumable' is not incidental
> wording here; it is part of the intended semantics of a durable Run. The fact
> that the mechanism is still missing should be treated as an implementation gap,
> not resolved by weakening the invariant to match the current implementation…
> we should not expose a 'resume' control until the underlying resume semantics
> are real, but neither should we redefine a Run simply because that capability
> has not been implemented yet."_

**Three things follow, and they bind:**

1. **The invariant is unchanged.** The operating contract's durable list keeps
   the word `resumable`, and no session may soften it. What was "a discrepancy
   for the owner to settle" is now an **implementation gap with a name**;
2. **No resume action is exposed until the semantics are real.** Every surface
   keeps offering a **fresh attempt**, and says plainly that resume is _not
   implemented yet_ — no longer "deferred", which implied it might never arrive.
   A control labelled "resume" over a mechanism that does not exist is exactly
   the class of claim wording rule 13 exists to refuse;
3. **The semantics are defined before the control is enabled.** Increment 26's
   design session defines what resuming a Run means — what is redone, what is
   never redone, what a resumed attempt is bound to, what becomes of the steps
   already recorded, and how all of it stays true on an append-only ledger — and
   the implementation session builds to that definition. Definition first,
   mechanism second, surface last.

**It is deliberately not a §7 deferral entry.** A deferral entry is something the
product has decided _not_ to build until a trigger fires. This is the opposite: a
destination the product has committed to, and it belongs in the build order above
beside the six that came before it.

**Landed on 2026-07-29, in increment 26** (ADR-0034), and the three points above
are met in order: the invariant is unchanged and the durable list still says
`resumable`; the semantics were defined by the increment-26 design session before
one line was built; and **no resume control is exposed on any surface** — which
is now true for a different reason than it was, and the difference matters. It is
no longer "the mechanism does not exist". It is ADR-0033's own cut, unchanged and
with its own trigger: **a resumed Run is a Run, and a Run is work rather than a
Decision.** A future session reading "the semantics are real" must not read it as
permission.

**Step 8 completed the delegated half on 2026-07-31** (ADR-0048), so invariant 5
now holds for the principal delegated-and-publishing flow: the candidate is
restored from its durable artifact, every command re-runs, every Check is
re-evaluated, and the publication reconciles under the origin Run's identity.
What still refuses, by name and in the same breath every time: a delegation step
whose record names no candidate — every Procedure that delegates without
publishing — and a Procedure declaring two delegation steps. The maintained
statement is
[`../architecture/invariant-matrix.md`](../architecture/invariant-matrix.md),
invariant 5.

### 5. The drift controls

> Adopted 2026-08-01 on the owner's **delegated** decision (ADR-0053). He named
> the risk in his own words — that proceeding by isolated sessions favours
> _"interventi puntuali ad aggiustamenti"_ over systemic answers, accumulating
> complexity at the expense of consistency and simplicity — and delegated the
> disposition: _"valuta tu attentamente e prendi scelte autonome sul da farsi."_
> These four rules are that disposition. The evidence they answer is measured,
> not hypothetical: unwatched, the apparatus has grown at ~1,500 lines/day;
> watched, at ~12 lines/session — and a green claims check has still let four
> false statements stand in maintained records, because a claim only checks what
> somebody thought to claim.

**5.1 The scheduled wide look (P1, adopted).** The design session of every
runtime increment whose number is divisible by ten — increment 40 is the first —
**opens with a bounded whole-repository review**: read-only, one dated findings
list in `docs/review/`, no code edits, findings routed to increments rather than
fixed inline. The owner may fire one at any time in between, and an
owner-fired review resets the count. Ten is a choice, not a law: thirty
increments of unwatched drift once took fifteen sessions to repair, so the cap
on unreviewed accumulation is set at a third of that. The continuous
instruments (5.4, the claims check, the guards) watch what a check can name;
the wide look exists for what none of them can.

**5.2 The correction slot (P2, adopted).** An implementation session may close a
small finding **in the same increment that surfaced it**, without waiting for
the next cycle, when all four bounds hold: the finding is about the increment's
own subject; closing it moves no contract version; it opens with its own
fail-first proof like everything else; and it is reported under its own heading
in the closing report, so in-flight corrections stay visible rather than
dissolving into the diff. A finding that fails any bound goes to the queue —
the slot is for removing the institutionalized one-increment lag on
five-minute fixes, never for widening scope.

**5.3 The retirement path (P3, adopted).** A **guard or a wording rule** may
retire: a dated note in
[`deferral-and-build-order-status.md` §4](deferral-and-build-order-status.md) —
the same index that records every addition — plus a proof that the property it
defended is defended elsewhere, or a recorded decision that the property was
falsified and the pin should go with it. A **deferral-ledger entry** retires
only on the owner's explicit decision, because an entry is deferred _product_
scope and striking one is a product choice. Nothing is retired by this
adoption itself; the first eligible case is named in the index — the wording
property that was falsified and then pinned in its falsified form — and it
waits for a session that does the proof.

**5.4 The apparatus-cost line (adopted with P1, as its instrument).** Every
implementation session's closing report states, in one line each: the
increment's net line delta under `tools/`, and the three rule populations —
guards, wording rules, deferral entries. Both are one `wc -l` and three counts
the status index already derives; what the line buys is that the growth rate
the review had to excavate is visible per increment, forever.

## The cadence

Each increment is two session types, chained by files in
`~/continuity-handoffs/`:

```text
inc<N>-design.md          the design brief, written by the previous
    │                     implementation session
    ▼
[design session]          decides what to build and what to cut
    │
    ▼
inc<N>-implement.md       the full implementation handoff
    │
    ▼
[implementation session]  builds, verifies, demos; may span several
    │                     sessions (see the resume rule)
    ▼
code on a branch  +  inc<N+1>-design.md
```

## Design sessions

- **Input:** `inc<N>-design.md`. **Output:** exactly one file,
  `inc<N>-implement.md`. A design session edits nothing in the repository;
  every repository mutation happens in an implementation session.
- Read the operating contract and the documents the brief names, resolve the
  design questions it lists, and attack the design before finishing: look for
  the contradiction, the over-claim, and the hidden scope growth.
- Design outcomes, invariants, and scope cuts — not code. Over-specified
  mechanics are this loop's known failure mode (increment 1 hit one); the
  implementation session owns mechanical detail and records deviations in the
  increment's ADR.
- Questions to Fabio only at the altitude "Standing decisions" §1 defines — a
  feature, or an architectural choice that changes what the product does — and
  at most two. Everything else is decided and recorded. **No questions is the
  normal outcome.**
- Recommended model and effort for the next session: one pair, chosen by
  §"Choosing the model and effort" from the work the next handoff describes.
  (Until 2026-08-02 this bullet was itself the class and the range
  §"Closing a session" bans — its old words are quoted there and in
  §"Choosing the model and effort", which narrates the replacement. The
  claims check refuses those words everywhere in this file but those two
  sections, this bullet included.)

## Implementation sessions

- **Input:** `inc<N>-implement.md`. **Output:** working code on the branch, a
  green verification chain, a demo, and `inc<N+1>-design.md`.
- All repository mutations happen here, including the phase-section
  replacement (first commit) and any ADR status change the loop requires.
- Commit after every green checkpoint; never leave the branch red between
  commits. Publishing follows §2's standing grant and nothing else: a branch
  under `continuity/`, a pull request, and an issue carrying an ask that is
  genuinely his, on repositories he owns; everything else — tagging, `main`, any
  other provider write, any repository he does not own, and this repository —
  needs his explicit request every time. (Until 2026-07-30 this bullet said
  "local commits only" and demanded a request for every push. It contradicted
  §2 of this same file, which narrates the revision that replaced it on
  2026-07-28.)
- **A delegated publishing Run in this repository is started from `main`, after
  a local fast-forward to the increment head.** The base branch a candidate is
  opened against is the branch HEAD is on (ADR-0029 D-H), the increment branch is
  **deliberately never pushed** — one of the eleven self-hosting facts asserts it
  has no upstream and no tag at its head — so `main` is the only base the provider
  holds, and the increment-36 preflight refuses at exit 2 before anything is spent
  when it is not (ADR-0059 D-A). **That is this repository's own ritual and not a
  product gap**: a consumer working on a feature branch pushes that branch and the
  preflight passes, and nothing about a configurable base is admitted by writing
  this down (ADR-0061 D-10, after increment 37 hit the refusal for real).
- **Resume rule:** every implementation handoff carries an "If you are
  resuming" section. A fresh session pastes the same `Run …` line, inspects
  `git log` and the checkpoint list, runs the verification chain, and
  continues from the first unfinished item. The starting prompt is idempotent.
- Verification is the session's own job: the full chain from the handoff plus
  an adversarial pass over its own changes. Fabio is never asked to verify.
- Mechanical deviations from the handoff are allowed and are recorded in the
  increment's ADR; a design-level conflict stops the session and goes to
  Fabio.

## Handoff files

- Live in `~/continuity-handoffs/`, named `inc<N>-design.md` and
  `inc<N>-implement.md`.
- Self-contained: repository path, toolchain, language rule (everything in
  English), authority of the document, stop-and-ask conditions, prohibitions
  stated once, and a recommended model and effort in the header — one pair,
  with the one-clause reason §"Choosing the model and effort" requires beside
  it. A weaker model follows the file more literally and stops to ask sooner.
- Implementation handoffs additionally carry the checkpoint order and the
  "If you are resuming" section.

## Choosing the model and effort

> Adopted 2026-08-02 at Fabio's request, reviewed at the strongest tier before
> it was written. From 2026-07-22 the only guidance was the design-session
> bullet "the strongest available, at high or extra-high effort" — verbatim
> the class and the range the closing protocol has banned since 2026-07-28.
> Nothing mechanical read either sentence, a session cannot observe what is
> available to Fabio — only what it is itself running on — and six consecutive
> handoff headers recommended their own author. The claims check now reads the
> banned forms out of this document; the mirror it cannot catch is refused by
> the reason clause below.

The recommendation describes the **next session's work**, never the model the
writing session is running on. The rule is the product's own (ADR-0007,
`concept-model.md`): **cheapest adequate, escalating only for a named
reason**. The tier order is not this file's to invent either: it is the model
catalog's (`packages/runtime/models/`, ordered by `cost_relative`; a catalog
id names a tier, not a generation, per ADR-0017), and the header states the
harness name Fabio acts on.

The reasons, each naming its one pair:

- **Bounded extraction** — quoting or naming things out of a bounded report,
  with no judgment call anywhere: **Haiku 4.5, low effort**.
- **Mechanical execution** — every checkpoint, edit and verification step is
  enumerated in the handoff, and an ambiguity means stopping rather than
  deciding: **Sonnet 5, high effort**.
- **Novel decision** — something not yet decided gets decided: an invariant,
  a contract shape, a refusal, an ADR, an adversarial review of the session's
  own work: **Fable 5, xhigh effort**.
- **Whole-record context** — the session must hold what a smaller window
  cannot: the full ledger, a whole review diff, a wide look (§"Standing
  decisions" 5): **Opus 5 (1M), xhigh effort**. When this reason applies
  together with another, this one wins — strength a session cannot fit its
  input into is not strength.

The reason goes **beside the pair in the handoff header**, one clause, so
that the person starting the next session can substitute intelligently when
the named model has no budget — which is the loop's founding situation ("Why
this loop exists", point 2). A bare pair answers that situation with nothing;
a reason tells him what the substitute must be adequate **for**.

### The named fallback, when the named tier may be scarce

> Added 2026-08-03, owner-raised the same day: the increment-35 handoff
> recommended a tier whose weekly budget was 95% spent, and he had to ask a
> live session whether the substitute would cost him quality. The
> recommendation carried the reason clause that exists for exactly that
> situation, and it still left him doing the derivation.

A handoff header carries **one pair, its one-clause reason, and — when the
named tier may be scarce — one named substitute with what is lost by taking
it.** Two properties make that honest, and both are the point rather than
decoration:

- **the substitute is derived, not invented.** It is one step down the model
  catalog's own `cost_relative` order, which is already this section's stated
  authority for the tier order. A session that reaches past the next tier down,
  or names a model the catalog does not list, is inventing a ladder rather than
  reading one;
- **it reaches the closing message too, and not only the header.** §"Closing a
  session" item 5 carries it as a second bare line, because that message is
  where Fabio chooses and the header is read afterwards, by the session he has
  already started. The header keeps the loss clause; the closing line is bare;
- **effort is not held constant across the step.** A tier down usually means an
  effort up, and the header says which. "One tier down at the same effort" is
  the substitution a reader makes unprompted and it is the wrong one: the whole
  reason to name the substitute is that the pair changes, not just half of it.

**This is not the banned "choice of two models", and the distinction is the
whole of why it is allowed.** The banned form is an **undecided** choice — a
session declining to decide and handing the decision back. A fallback is
**decided**: the pair is named, and the substitute is conditioned on a fact
only Fabio can observe — his own remaining budget, which no session can read,
at a moment that arrives after the handoff was written. §"Closing a session"
item 5 is unchanged and stays exactly one model and one effort, on its own
line, with no ladder and no contingency; the ladder lives in the handoff header
and nowhere else.

The session kinds are not tiers. An implementation session that authors an
ADR and rules on its own deviations is making novel decisions; a
documentation sweep whose every edit is enumerated is mechanical work,
whichever kind of session performs it. And a pair that comes out equal to the
model the writing session is running on is permitted — pairs are named,
sessions run on something — but its reason must stand without that fact.

## Closing a session

Every session closes with, in order. **All five items are required; none of them
is optional, and none may be folded into another.**

1. **A plain-language summary.** Short sentences, everyday words. What was
   asked, what is done, what is not, whether it works. Implementation
   sessions paste the demo output into the chat.
2. **Questions, only at the altitude "Standing decisions" §1 defines** — a
   feature, or an architectural choice that changes what the product does — and
   at most two. If there is none, item 2 is the sentence "No questions", and
   the session is complete. Never ask for permission to spend, for a trigger
   already fired, or for a sequencing choice the session should have made.
3. **Where this leaves the product.** One line naming the increment's **primary
   category** (§"The six categories" below), then the three tracks as
   `reached of total` with the percentage after each. **Every number is a count
   against the enumerated denominators** in
   [`deferral-and-build-order-status.md` §5](deferral-and-build-order-status.md),
   never an estimate; a track that did not move says so; a track that went down
   says why. **Design sessions do not report it** — it describes work performed.

   > **Added 2026-08-04 at Fabio's request, and the disposition was his
   > delegation:** _"riguardo le categorie e le percentuali lascio a te la
   > scelta. procedi pure"_. He asked for two things at the end of every
   > implementation session — the category of the intervention, and three rough
   > completion percentages against the final vision. **The percentages are
   > counted, never felt**, and that is the whole of the design: a number nobody
   > derives and nobody can falsify is the exact class of claim
   > `doc-currency-inventory.md` §4's rule already refuses, and the increment
   > that carried this change spent its whole length removing that class. The
   > rules the counts obey, and the reasons, are ADR-0063 D-14.

4. **What the next session will do, then the one line to paste.** First, **one
   or two short sentences** saying plainly what the next session is for — the
   work it will do, in everyday words, not a title and not a file name. Then,
   on its own line, exactly `Run ~/continuity-handoffs/<next-file>.md`, with a
   reminder that the same line is safe to paste again if the session dies.
   (Added 2026-07-29 at Fabio's request: he decides whether to start the next
   session from that sentence, and a bare path does not tell him what he is
   agreeing to.)
5. **A bare model/effort line for the next session:** on a line of its own, with
   no explanation and no surrounding prose — **exactly one named model and
   exactly one named effort**. Where §"Choosing the model and effort" calls for
   a named fallback, it goes **on a second bare line directly under it**, in the
   form `<model>, <effort>, if <the named tier> has no budget` — the same two
   pairs the handoff header carries, with the loss clause left to the header.

   > **Corrected 2026-08-03, the day the fallback rule was added, by the owner
   > reading his own closing message.** The rule as first written put the
   > fallback in the handoff header **only**, and this item stayed one bare line.
   > He asked whether he should not expect it here, and he was right: he chooses
   > the model from this message and pastes the `Run …` line afterwards, so a
   > fallback living only inside the file he is about to open is one he cannot
   > see at the moment he needs it. That is the derivation the rule exists to
   > remove, moved rather than removed.

   **Two lines is still not the banned "choice of two models".** The banned form
   is **undecided** — a session declining to decide. Here line 1 is the
   recommendation and is what he acts on; line 2 applies only under a condition
   **only he can observe**, his own remaining budget, at a moment after the
   handoff was written. He is never asked to compare them. A session with
   nothing scarce to warn about writes one line, and that stays the ordinary
   case.

Item 5 exists because of point 2 of "Why this loop exists": Fabio switches
models between sessions, and the recommendation is what he acts on when he
starts the next one. It must be the last thing he reads, not a clause inside a
paragraph. **It is the item sessions drop most often**, and a closing message
without it is incomplete even when the work is correct.

Its failure modes are equally wrong and equally common. A **range**
("high or extra-high") and a **class** ("the strongest available") are not
recommendations; neither is a **choice of two models**. The fourth is the
**mirror**: naming whatever model the writing session happens to be running
on. It is the hardest to see because its output is well-formed — one model,
one effort, exactly as this item demands — and six consecutive handoffs did
it before it was named. The reason clause §"Choosing the model and effort"
requires is what refuses it: a mirror has no reason that stands without
naming the session itself. Name the model and name the effort, from the work.
The same single call goes in the next handoff's own "Recommended model"
header, so the two never disagree.

A dense or jargon-heavy closing is a defect even when the work is correct.

## The six categories

An implementation session names **one primary** category and may name one
secondary, in §"Closing a session" item 3. These six are exhaustive over
increments 1–40, which is the test they were chosen by (ADR-0063 D-14).

| Category                    | What belongs to it                                         | Past increments                                     |
| --------------------------- | ---------------------------------------------------------- | --------------------------------------------------- |
| **Studio**                  | The surface a person uses instead of a terminal            | 23, 25, 32, 33, 34, 37, 38, 39, 40                  |
| **Self-hosting**            | Continuity carrying its own development through itself     | 2, 6, 31                                            |
| **Product runtime**         | Runtime capability, whoever drives it                      | 1, 3–5, 8, 9, 17, 19–22, 24, 26, 27, 35, 36         |
| **Consumer adoption**       | Continuity working inside somebody else's repository       | 7, 10–13, 30                                        |
| **Record & contracts**      | The ledger, the envelope, the schemas, what a record holds | 14, 16, 28, 29                                      |
| **Apparatus & consistency** | Guards, wording rules, lanes, checks, reviews, instruments | 15, `C01`–`C14`, and increment 40's instrument half |

**The sixth exists so it cannot hide.** Without its own name, guard, rule, lane
and instrument work is filed as "Product runtime", and the apparatus growth
`C14` measured at ~1,500 lines a day becomes invisible again — which is what the
drift controls were adopted to stop.

## Fabio's role

Paste one line into a new session (on whatever model has budget), read the
summary, look at the demo, answer "go" or "change X".

- **"go" is approval** of what the closing summary reports, including the
  increment's ADR: the next repository-touching session marks it Accepted.
- **Silence is not approval, but neither is it a question.** A session never
  waits on him for anything "Standing decisions" already settles.
- An objection is one sentence in reply. The live session amends its output;
  if the session is gone, a fresh one is started with the same `Run …` line
  plus that sentence.
- He is asked something only when the answer changes **what the product is**.
  Everything else arrives as a decision already taken, with its reason on the
  record.

## Endgame

This loop is scaffolding. As self-hosting matures (ADR-0006, rung 2),
increments themselves become Signals, Cases, and Runs in this repository's own
`.continuity/`, and the loop's paperwork retires piece by piece in favour of
the product.
