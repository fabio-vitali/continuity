# ADR-0032: The Last Mile — Out of the Laboratory

- Status: **Proposed** (2026-07-28, awaiting the increment-24 completion report)
- Date: 2026-07-28
- Scope: increment 24 — **the first increment since 17 chosen rather than
  executed**. §6's four steps and the runtime-backed Studio have all landed, so
  there was no queued destination, and the choice was made on the product's
  honest weakest point: **every capability has only ever been exercised in a
  laboratory**. With it come Nestfolio's own committed declaration learning to
  publish, the proving harness's **eighth refusal mode** (it must never be the
  thing that publishes), the arc proof's **sixth branch**, a dress rehearsal
  against a loopback provider, the free half of the real path, the accepted-Brief
  rider that closes ADR-0031 deviation 5 — and, under an explicit authorization
  Fabio gave on 2026-07-28, **Continuity's first real publish**.
- **The deferral ledger grows by one entry for the first time in this series.**
  §7 gains an entry for the **feedback loop** (invariant 7), because invariant 7
  has never been demonstrated and, as shipped, the poll cannot demonstrate it —
  the GitHub issues source skips every entry carrying `pull_request`, by design,
  so Continuity's own pull request is never recorded as a Signal. Nothing is
  removed to make room, and no trigger's wording is rewritten.
- Supersedes nothing. Extends ADR-0031 (the runtime-backed Studio) and marks it
  **Accepted**. **Resolves ADR-0031 D-P item 1 differently from how it was
  filed** — see D-D.

## Why this increment exists

> **Everything Continuity has proven, it has proven in a laboratory. This
> increment moves the last step out of it.** Nestfolio's own committed
> declaration learns to publish; the proving harness that must never publish
> learns to refuse; the real path is walked for free as far as it goes — and then
> Continuity opens its first pull request on a real repository, under one human
> Decision that named the effect in words before the Run.

For twenty-three increments the product's own sentence — a tracker coordinated an
ask, Continuity recorded the acceptance, the authorization, the run and the
verification, and a human merges the candidate — was true **in a laboratory** and
had never been true in the world. The publish capability shipped in increment 21
and had only ever run against a loopback provider on this machine. The real poll
performed in increment 20 read a container with zero open issues, so no real
issue had ever been read either. Every Signal in every ledger was typed by a
human; every commit in every tree was made by a human hand; nothing had left the
machine.

**The invariant statement: invariants 2, 3, 4 and 6 are exercised — and, for the
first time in twenty-four increments, outside a laboratory.**

- **Invariant 2** (observation is not authority) by a refusal that costs nothing:
  a Procedure that _declares_ a publish step gains no permission by declaring it.
  The grant is a separate human act, and a Run without it refuses **before the
  worker runs**.
- **Invariant 3** (execution success is not verification) by the order: the
  candidate branch exists only because Checks passed, never because a command
  exited 0.
- **Invariant 4** (a mutating Run requires human confirmation) in its strongest
  form yet: the effect is irreversible and outside this machine, and the only
  thing that permits it is a human having typed `--may-publish` naming the
  container, before the Run.
- **Invariant 6** (completion follows Checks and Proof) by the publish step
  acting only when every completion condition is satisfied.

**Not demonstrated, and said plainly:** Run resume (see D-L item 3), the feedback
loop and its guards (invariant 7 — see D-L item 2), rescan (invariant 8 is
untouched here), semantic scan suggestions, Context Packs or Areas, escalation,
retry, promotion or learning, HTTP/SSE/MCP, the SQLite read model, OTLP export,
multi-writer concurrency. The grounding Check still verifies quotation only.

## Decision

The design outcomes D-A through D-P, resolved by the increment-24 design session
and recorded here. Sections are filled in as each checkpoint lands.

### D-A. What increment 24 takes, and what it cuts

**Taken:** the choice itself, with its reading recorded (D-B); Nestfolio's own
declaration learning to publish (D-C); the proving harness's **eighth refusal
mode**, unconditional (D-D); the arc proof's **sixth branch** (D-E); a dress
rehearsal of the real declaration against a loopback provider (D-F); the real
path in two acts (D-G); the front door, opportunistically (D-H); the
accepted-Brief rider (D-I); the record's weight, cut again with a number (D-J);
the Studio write path and entry 11, cut with the reading recorded and the
trigger's firing recorded (D-K); the documents, including two sentences that are
false as shipped (D-L); the noun, version and guard budgets, none of which move
(D-M); the proof set, with no new consumer scenario and no new demo scenario
(D-N); self-hosting at eleven facts (D-O); and what is carried forward (D-P).

**Cut, each with its reason recorded:**

- **the Studio's write path, the local API, sessions, CSRF, origin checks** —
  entry 11's whole apparatus. **Its trigger has fired** (Fabio, live, 2026-07-28)
  and it is **increment 25's whole subject**; nothing of it is built here, and
  the firing is recorded rather than acted on (D-K);
- **an opt-in gate that would let the proving harness publish.** Cut in favour of
  an unconditional refusal, because the harness runs in a copy with fresh history
  and a branch pushed from it would carry a history the consumer never had (D-D);
- **a new consumer scenario and a new demo scenario** — this increment adds no
  product surface; the publish path already has scenario **o** and demo **Q**
  (D-N);
- **any relaxation of the copy discipline** in `run-real-consumer.mjs`: no
  `git clone`, no preserved history, no remote written into a copy;
- **the SQLite read model** (entry 18), cut again with the number it would take
  (D-J);
- **any second published candidate.** One grant, one candidate, and the act
  happens exactly once;
- **a real issue created to make the arc stronger.** Creating an issue is
  publishing (D-H);
- **`pnpm test:real-consumer` and `pnpm test:live`** — not run (D-N);
- **the feedback loop, retry, promotion, resume** — named honestly in D-L, none
  built.

Nothing is removed from the deferral ledger. **Two entries gain a state** — entry
11 (fired, and increment 25's subject) and entry 12 (landed, first clause still
unsatisfied) — and **one new entry is added** with its trigger (D-L item 2). No
trigger's wording is rewritten.

### D-B. Why this increment, and not the Studio's write path

There was no queued destination. §6's four steps and the runtime-backed Studio
have all landed, so this is the first increment since 17 chosen rather than
executed. The choice is made on the product's honest weakest point, and the
honest weakest point is not a missing capability — it is that **every capability
has only ever been exercised in a laboratory.**

**The reading of the owner's standing objective, recorded either way.** Fabio's
words of 2026-07-28 name "a stable product matching the agreed vision (**Studio
included**, the automations, and so on)". Two readings are available, and the
second governs:

1. `docs/product/vision.md` and `docs/architecture/target-architecture.md` both
   describe a Studio that **controls** as well as reads, so "Studio included"
   could be read as already asking for the write path;
2. **the development loop records what "the agreed vision" means, in its own
   words:** _"the core spec's §6 — Flow 1, end to end — plus the runtime-backed
   Studio, plus the automation that makes both run without a person typing each
   command."_ "The runtime-backed Studio" is §7 entry 12, and entry 12 landed in
   increment 23.

Reading 2 wins because it is the recorded operative definition, written by the
same decision that fired the triggers, and because the write path's own filed
trigger (ADR-0031 D-B) asks for **Fabio asking for it** — which, at design time,
had not happened. A sentence written before any Studio existed cannot
retroactively authorize undoing a decision taken after one shipped, one increment
ago, for reasons that have not changed.

**So the destination as recorded is complete, and what follows it is not another
capability — it is making the capabilities true outside this machine.** (Fabio
then fired the write path's trigger in his own words, after the design session
closed; that is D-K, and it is increment 25.)

### D-C. Nestfolio's own declaration learns to publish

_Filled in at checkpoint 6._

### D-D. The proving harness refuses to be the thing that publishes

_Filled in at checkpoint 2._

### D-E. The arc proof's sixth branch

_Filled in at checkpoint 2._

### D-F. The dress rehearsal, before anything real

_Filled in at checkpoint 6._

### D-G. The real path, in two acts

_Filled in at checkpoints 7 and 8._

### D-H. The front door, opportunistically

_Filled in at checkpoint 7._

### D-I. The accepted-Brief rider — ADR-0031 deviation 5, closed

_Filled in at checkpoint 3._

### D-J. The record's own weight — cut again, with a number

_Filled in at checkpoint 5._

### D-K. The Studio write path — the trigger has FIRED, and it is increment 25

**Fabio asked for it, live, on 2026-07-28, in reply to the increment-24 design
session: _"I want the Studio to be able to act."_** That is the trigger ADR-0031
D-B filed, in the exact words it named, and it is now **fired**. The Studio's
write path and §7 entry 11 in full are a **queued destination**, not a deferral.

**Two things follow, and this increment does both:**

1. **It is recorded where destinations are recorded.**
   `docs/engineering/development-loop.md` § "Standing decisions" §3 carries the
   destination and the fired-trigger table, and gains the row: **entry 11 — the
   authenticated local API and the Studio's write path — fired 2026-07-28 by the
   owner's live request**. The sentence defining the agreed vision is extended so
   that "the runtime-backed Studio" reads as a Studio that **acts**. §7 entry
   11's row gains the same status. **No trigger's wording is rewritten** — a
   fired trigger keeps its words and gains a state, exactly as entries 2, 4, 6, 7
   and 12 did.
2. **None of it is built here.** Increment 24 ships **no server, no socket, no
   session, no origin check, and no write path from the browser**, and Studio is
   untouched but for D-I's rider. Firing a trigger admits the mechanism to the
   build order; it does not put it in this increment. **Entry 11 fires by
   consequence when the socket opens**, which is increment 25.

**The sequencing decision, taken by the design session and recorded rather than
asked:** increment 24 remains the last mile and **increment 25 is the Studio that
acts**. The publish work is small, already designed, and mostly free; a surface
that approves a Run is designed better once the Run it approves has happened once
in the world.

§7 entry 12 gains one status line: the first clause of its trigger — a person who
will not operate a CLI — is **still unsatisfied after increment 24**, and closing
it is exactly what increment 25 is for.

### D-L. The documents, including two sentences that are false as shipped

_Filled in at checkpoint 4._

### D-M. The noun budget, the versions, the guards

**§3 stays at eight nouns plus the Brief. This increment adds nothing.** No new
event, record, Decision kind, Check, run state, reason code, executor, or exit
code. **No new CLI verb.** One new application query (D-I) and one new refusal
mode in a development harness that is not the product (D-D).

**No contract version moves:** envelope **0.7.0**, procedure-definition
**0.4.0**, run-explanation **0.3.0**, semantic convention **0.3.0**, all four
asserted together in the existing test.

**Guards stay at fifteen.** Guard 1 stays at **zero exceptions**. Guard 9's
allowlist stays at **three** — `anthropic-messages-source.ts`,
`github-issues-source.ts`, `github-publication.ts` — and no live adapter is
added. Guard 14 (no merge, close, delete, comment, review, label, assignee,
status or check-run write in any tracked source) stands and is not touched.

### D-N. The proof set

_Filled in at checkpoint 5._

### D-O. Self-hosting: eleven facts, and this increment's own Case

_Filled in at checkpoint 9._

### D-P. What is carried forward, and must not be silently lost

_Filled in at checkpoint 9._

## Mechanical deviations from the handoff

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **`nx.json`'s `"analytics": false` was committed rather than reverted.** It
   arrived in the working tree before this increment opened: it is Nx's own
   persisted answer to its analytics prompt, written by the toolchain on this
   machine. The self-hosting fact "nothing outside `.continuity` is uncommitted"
   requires the tree to be clean, and reverting it would make Nx prompt again.
   The operating contract's rule is to preserve unrelated user-owned changes, and
   committing it preserves it.

## Consequences

_Filled in at checkpoint 9._

## Measured baselines

_Filled in at checkpoint 5._
