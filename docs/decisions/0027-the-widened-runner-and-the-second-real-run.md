# ADR-0027: The Widened Runner and the Second Real Run

- Status: **Proposed** (2026-07-28, awaiting the increment-19 completion report)
- Date: 2026-07-28
- Scope: increment 19 — the **short increment** that spends what increment 18
  deliberately left over. The opt-in real-consumer runner takes its two
  declaration paths from the environment and learns to narrate what a Run
  actually recorded, delegation included; a fifth arc-proof branch drives it
  against a delegation-shaped twin; and the second real delegated run is
  performed through that runner, once, against Nestfolio's reviewed worker bounds.
  **No product change is planned:** every line outside `docs/` and `.continuity/`
  is under `tools/real-consumer/`.
- Supersedes nothing. Extends ADR-0026 (the arc proof and the reviewed bounds),
  whose candidates 1 and 2 this record disposes of, and marks it Accepted.

## Why this increment exists

Increment 17 delegated for the first time and the guarantees held. Increment 18
hardened everything around it and deliberately widened nothing. Two facts were
left over, and they are the same fact seen from two sides.

**The one real delegated run needed a hand-written driver outside this
repository**, because the opt-in runner is hard-coded to one Procedure path and
one proposal path. That was the second increment in a row where the runner's
shape cost something (ADR-0025 deviation 11, ADR-0026 D-G).

**Nestfolio's reviewed worker bounds — fifteen minutes and an `env_allowlist`
naming `USER` — are recorded and have never run.** ADR-0026 D-I says so in those
words.

So this increment teaches the runner to drive the delegation Procedure a consumer
already committed, and then uses it, once, against the real one. The deliverable
is the evidence, and the tool that makes the evidence repeatable.

## Decision

### D-A. What increment 19 took, and what it cut

**Taken:** the opt-in runner's widening — the declaration paths from the
environment (D-B), the record-shaped narration and the delegation readout (D-B),
the diff handoff (D-C) and the seventh refusal mode (D-D) — proven by a fifth
arc-proof branch against a delegation-shaped twin (D-F), and the second real
delegated run through that runner (D-G). These are ADR-0026's candidates 1 and 2.

**Cut, with the reason each:**

- **Candidate 3, the declaration paths as product surface.** Cut on firmer
  ground than "not conflated with candidate 1". The product already finds a
  consumer's Procedures by convention — `run start --procedure <id>@<version>`
  resolves them out of `.continuity/procedures/`, and `procedure accept`
  validates them there. The only declaration path a human ever types is
  `case open --from <path>`, and that is an **argument**, not a failed lookup:
  the human is naming which definition of done they mean. A `.continuity/` index
  would be a new committed artifact, in a repository whose design principle is
  that a file has no authority by presence, with no consumer asking for it. It
  stays filed, and the honest note is that its content is thinner than its name
  suggests.
- **Candidate 4, retained evidence.** Condition-gated; nothing supplied the
  condition, and D-C makes `--diff-out` reachable from the runner as well, so the
  stand-in got stronger rather than weaker. Carried unchanged.
- **Candidate 5, the ignore-file yield in the acceptance record.** Still open,
  still without weight. Carried unchanged.
- **Candidate 6, F3's lockless write.** Not a candidate but a filing with
  deferral entry 2 (the supervisor). Increment 18 wrote it down at the function
  and pinned all three halves with a test, and explicitly refused to "fix" it by
  refusing on read paths. Nothing here changes that, and this increment found
  nothing increment 18 missed.

Nothing was removed from the deferral ledger, and nothing was added to it.

### D-B. The widening is record-shaped, not moded

**The two declaration paths come from the environment** —
`CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH` and
`CONTINUITY_REAL_CONSUMER_PROPOSAL_PATH` — with the two constants the runner
carried before as the defaults, exactly as it already takes its source root and
its capture path. **Unset behaves byte-identically to before**, which is what
lets arc-proof branches 1–4 pass unchanged.

Three rules, each a refusal by name and each judged before anything is packed,
copied or installed:

- a path is **relative to the consumer's own root**. An absolute path is refused;
  so is one that climbs out with `..`, checked on the normalized path's own
  segments. The runner reads a consumer's _tracked bytes at HEAD_, and a path
  that escapes that names no declaration it could read;
- both paths are still checked against the source's HEAD tree with the existing
  read-only `git ls-tree`, in the fourth refusal mode's own shape. That refusal
  now also names the two variables, so an operator whose consumer carries its
  declaration under other names is told how to say so;
- the refusals **name the rule and echo the path the operator typed** — unlike
  the capture refusals, whose whole point is not echoing one. A declaration path
  is the operator's own input about their own repository, and a refusal that
  hides it is unusable. A test asserts the echo in one direction and its absence
  in the other.

**There is no mode selector, and that is the load-bearing half.** A mode flag
would make the _tool_ classify Procedures into kinds — "verification-shaped" and
"delegation-shaped" — a classification **the product does not have and must not
acquire**. A Procedure is a list of steps and the executor of each step is
already in the record. So the runner narrates **what the Run recorded**, in the
record's own order, each step in its own executor's words:

- a `command` step reports its exit code and **where it ran**, in the record's
  own vocabulary (`consumer-root` / `delegated-workspace`), and says plainly when
  the record does not name a tree;
- a `delegation` step gets the readout below;
- a `check` step says the declared Check ran and points at the verdicts;
- **any other executor is named and left alone** — "this runner has nothing
  specific to say about a … step and invents nothing".

That is strictly _less_ machinery than before: the assumption that exactly one
`command` step exists and is the interesting one is gone, together with the
`find(step => step.executor === 'command')` that encoded it.

**The delegation readout**, printed from `delegation_result` in the runner's own
voice: the worker binding the consumer declared (and that Continuity named no
agent, no vendor, no model); the Brief pinned by the digest its acceptance
recorded; the workspace kind, its base revision, and the isolation label **in
plain words** ("workspace isolation, not a security boundary: the worker ran
under your own OS user and nothing confined it"); exit code, signal, timed-out
and duration, with the sentence that the exit is an observation and decided
nothing; what the worker printed, with its producer, recorded as Proof and read
by nothing; Continuity's own observed diff — files changed, insertions,
deletions, changed paths, the patch digest — and that the worker was never asked
what it changed; and the boundary readout, with the `.continuity/` exclusion
named as the record names it, both readings, and the verdict.

**The one new machinery rule.** When a Run has a delegation step, **every later
`command` step must record `workspace: delegated-workspace`**. That is the
load-bearing claim of a delegated run — without it the declared suite judged the
wrong tree and "the Checks verified the agent's work" is false — and it is the
one delegation property nothing else in the runner's machinery already covers.
The runner also prints `the declared suite ran in: …`, and says so plainly when
no command step follows the delegation step at all.

**What deliberately got no new machinery rule, each with its reason.** A
**boundary breach** fails the Run inside the product, so `verification` is absent
and the standing rule _"the Run produced a verdict (either way) rather than
failing to run"_ already fires and the runner already exits 1; a second rule
would be a second opinion about the same fact. **Producer identity, the
workspace kind and the isolation label** are schema `const`s, and asserting a
`const` in a runner is decoration. **The clone's disposal** happens in a
`finally` inside the product, in temporary space the runner cannot see; inventing
an observation of it would be worse than having none.

**Two observers at two radii, stated and not over-claimed.** The runner prints
both halves after the boundary readout: the product's boundary observation
watches the **disposable copy** across the worker's lifetime; the runner's own
coexistence proof and source-untouched checks watch the **real consumer
repository** across the whole run, which the product cannot see at all because
the product is running against the copy. **Neither sees a write a worker makes
and then reverts inside its own lifetime.**

### D-C. The diff handoff

`CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE` passes `--diff-out` through to the Run,
so a delegated run driven by the runner can leave the owner the one thing they
can actually use. Its pre-flight rules are the ledger capture's, **through one
shared helper** (`captureTargetProblem`): it must not resolve inside the source
repository (checked in both resolved and realpath forms), it must not already
exist, both are judged **before anything is built**, and the refusals name the
rule and **never echo a path**. One rule it adds, mirroring `--diff-out`'s own
(ADR-0025 D-K): **requesting it against a Procedure with no delegation step is
refused outright**, not silently ignored — judged as soon as the declared
Procedure has been read at HEAD, which is the same read the seventh refusal mode
performs.

**One asymmetry, named rather than smoothed away.** The ledger capture is the
runner's own act and is gated on the runner's machinery holding — never hand the
owner bytes from a broken boundary. The diff capture is the **product's** act,
gated by the product's own rule (written only after the boundary observation
held), and the runner does not second-guess it: it narrates where the diff went,
or that the Run recorded no handover and that this is the product's rule holding
rather than a deviation here. Unset, the diff evaporates with the clone, and that
stays the default.

### D-D. The seventh refusal mode: a Procedure with an `inference` step

Found by attacking the widening, and not on the brief's list. The runner's own
header claimed that _"it spends nothing and invokes no model: every step is
command + check only"_. The moment the Procedure path became an operator input,
that claim became something an operator could falsify **by accident** — an
`inference` step has Continuity itself invoke a model and spend money, against a
real repository, from a tool whose entire premise is that pointing it at one is
safe.

So: **pre-copy, read-only, in the same family as the other six.** The named
Procedure is read from the source's HEAD with `git show` — exactly as the
first-epoch ledger check reads its first committed line — and any step whose
executor is `inference` is refused by name, saying that this runner spends
nothing and invokes no model and that such a Procedure is not something it will
drive. Unparseable bytes are deliberately **not** judged here: the product's own
validation refuses an invalid Procedure at `procedure accept` and again at load,
with its own words, and nothing is assumed about the executors of a file the
runner could not read.

The header's claim was rewritten to what is actually true, which is the sharper
statement: **Continuity invokes no model here and this runner spends nothing
itself**, and a `delegation` step spends only what the consumer's own declared
worker spends — the consumer's declaration and the consumer's cost, never the
runner's choice.

Home: `tools/real-consumer/refusal.test.ts`, beside the other six. The same
fixture proves the complement for free: the identical Procedure with `command`
and `check` steps passes the seventh mode and is refused only by the diff rule.
Nine refusal tests became **sixteen**.

### D-E. The Signal stays exactly as it is — and its limit is written down

The first instinct was to derive the Signal's fingerprint from the declaration,
so two Procedures could not share one ask. That is wrong, and the reasoning is a
statement about the product's own model. **A Signal is the ask; a Procedure is
the method.** Signal → Case is _what is wanted_; Procedure → Run is _how it will
be attempted_. Nestfolio's two committed Procedures —
`project.verify-declared-level1-tests` and `project.delegate-then-verify-level1`
— answer the **same** definition of done: both open from
`.continuity/cases/level1.case.json`, the same fourteen declared assertions.
Deduplicating the second ask against the first is therefore **correct
behaviour**, and the runner's existing narration ("a remembered ask is still only
an ask") says exactly the right thing.

So the Signal is untouched, and the limit is written down at the submission
itself, with the condition that would fire it: one consumer, **two genuinely
different definitions of done**, one fingerprint — the day the runner is pointed
at two different proposal paths in one repository, the ask stops being one ask
and the fingerprint has to follow the proposal. Nothing here reaches that.

### D-F. The arc proof grew a fifth branch, red-first

`tools/real-consumer/prove-arc.mjs` gained a fifth invocation of the runner,
**still unmodified, still spawned as a process**, against a **delegation-shaped
twin** built from the fixtures consumer scenario m already carries
(`buildDelegationSource`, the committed Brief, `DELEGATION_PROCEDURE`,
`DELEGATION_PROPOSAL`, the labelled deterministic stand-in worker). No second
fixture was minted. The twin is a **separate source** from the four-branch one,
deliberately: a delegation consumer is a different repository, not a later state
of that one, and it carries its own fresh ledger.

**Both declaration paths are non-default**, which is the branch's central claim.
The twin-owner's own hand renames its definition of done to
`.continuity/cases/delegated-level1.case.json`, so neither the Procedure path nor
the proposal path is one the runner could have assumed: if it ignored either
variable it would stop at the fourth refusal mode instead of running.

**What the branch asserts, and nothing more:** the runner reached the declaration
it was **told**; the declared steps are narrated in the Procedure's own order,
delegation first; the readout names the worker binding, the Brief pinned by the
digest its acceptance recorded, the workspace and the isolation label in plain
words, with no claim of confinement anywhere; the exit is reported as an
observation that decided nothing; the observed diff is the runner's and the
worker was not asked; the boundary readout appears with its `.continuity/`
exclusion and its verdict; both observers are stated and neither over-claimed;
the declared suite ran in the delegated workspace; the Check judged each declared
assertion on its own name; the diff was handed to the file the operator named;
the runner exits 0; nothing was applied (the twin still carries the number the
worker fixed in the clone); and the twin is byte-identical afterwards with all
three of its commits the owner's own hand.

**Red-first, against two real oracles, both from the record.** The pre-widening
bytes were restored with `git show fe710a5:tools/real-consumer/run-real-consumer.mjs`
and the proof run against them.

**Oracle 1 — the pre-widening bytes refuse.** Branches 1–4 passed (the defaults
are what they exercise) and branch 5 failed at the **fourth refusal mode**, in
the runner's own words:

```text
  the runner exited 1 in 0.1 s
  ✗ the runner exits 0: the machinery held and the delegated Case is verified — exit 1
stderr:
This runner reads the consumer’s own committed declaration — the per-assertion
Procedure and the definition of done — and writes no declaration itself. The source
repository at HEAD does not carry:
.continuity/procedures/project.verify-declared-level1-tests.1.0.0.procedure.json,
.continuity/cases/level1.case.json. Commit the declaration in the consumer’s own tree,
then run again. …
```

That is not a synthetic red: it is **verbatim the wall increment 17's real act
hit** (ADR-0025 deviation 11). **The red result: 35/48 assertions passed, exit 1,
13.4 s.**

**Oracle 2 — given the paths, it narrates nothing of the delegation.** The same
pre-widening bytes with their two constants edited to the delegation twin's paths
— the closest a hard-coded runner can come to being "told" — ran the delegated
Run successfully and said this and only this about it:

```text
── The Run: the real declared level-1 suite, judged per assertion

  the bound command exited 0.
  the test check judged each of the 3 declared assertions on its own name:
    ✓ the level-1 record names its project
    ✓ the level-1 record counts its facts
    ✓ the level-1 record is internally consistent
  evidence digests: sha256:713e7c27edc85f3f…

  Execution succeeded; verification passed. Run run-69428d39e874.
```

No worker, no Brief, no workspace, no boundary readout, no diff handover — and
**exit 0**, so nothing in the machinery objected. Eleven of branch 5's assertions
failed against a Run that had in fact delegated. **The red result: 13/48
assertions passed** (branches 1–4 fail against the edited constants, as they
must). That is the precise shape of "half a widening delivers nothing", and it is
why the narration and the paths landed together.

The pre-widening bytes were restored immediately after each experiment with
`git checkout --`, and `git status` confirmed the runner byte-identical to its
committed state; nothing of either experiment is in the tree.

**The green result: 48/48 assertions passed, exit 0, 16.4 s wall clock** — the
proof grew by 17 assertions and about 4 seconds. ADR-0026's rule stands: it stays
in `verify` unless it crosses ten minutes, and it is nowhere near.
`chain-fence.test.ts` is untouched and green in all three of its assertions.

**The six limits are restated in the proof's header and in its opening
narration, and limit 4 narrows.** The proof now covers **two consumer shapes** at
declaration paths the operator names; what remains uncovered is a consumer whose
declaration the operator cannot name at all. **The other five stand unchanged**,
above all the sharpest: both twins are built by the same repository that builds
the runner, so an assumption they share is invisible to all three. Recorded acts
do not retire — which is exactly why D-G exists.

### D-G. The second real delegated run

_(Recorded below, verbatim, after the hermetic chain was green.)_

### D-H. A defect the real run surfaces is in scope

_(Recorded with the run.)_

### D-I. No product change

Held as a claim this increment can be checked against: **no schema file changed,
no enum value, no CLI flag, no rename, no version moved.** Envelope **0.5.0**,
procedure-definition **0.4.0**, run-explanation **0.3.0**, semantic convention
**0.3.0**, ledger format 2 with **one seam**. Every line this increment wrote
outside `docs/` and `.continuity/` is under `tools/real-consumer/`:
`run-real-consumer.mjs`, `prove-arc.mjs` and `refusal.test.ts`. The harness was
**not** touched either, which was not required by D-I but is worth stating: the
delegation twin's acceptance is captured and committed by twenty lines inside the
proof itself, using harness primitives that already existed.

### D-J. The proof in the chain: no new letter, anywhere

Hermetic, `$0`, no model — for everything except D-G's one authorized act.

**No new consumer scenario letter and no new demo scenario letter.** Consumer
scenarios **a–m** are byte-untouched at **367 assertions**, and demo scenarios
**A–O** are byte-untouched and each still ends as narrated ("All fifteen
endings"). Those suites prove the **product's** public surface through the packed
CLI, and this increment adds none; the widening's proof belongs where the
runner's proof already lives — `pnpm test:runner-arc` for the arc,
`refusal.test.ts` for the refusals. Putting a development tool into the product's
demo would be the first place the tool started looking like a product.

**Not one expectation in `tools/consumer-test` or `tools/demo` changed**, which
was the design's own signal for having widened something that should not have
been widened.

### D-K. C3 stays cut, said in words rather than implied

Its trigger is unchanged: **the first delegated run that outlives the invocation
that started it** (ADR-0025 D-H's tightening). This increment adds no
detached-beyond-invocation execution — the real run is one synchronous
`continuity run start` inside one `pnpm test:real-consumer`, with the writer lock
held throughout, exactly as the ninth recorded act was. §6 step 4's trigger is
fired as a **build-order decision** (D-N) and no mechanism of it exists: no
timer, daemon, scheduler or resident process. Increment 15's lock-premise test is
**green and untouched, byte for byte**.

C3 remains the last unlanded course correction of the eight §5 named.

**One honest note for the record:** a delegated run against a fifteen-minute
reviewed timeout blocks every other write in that project for as long as it runs.
Entry 2's observed trigger — "a user blocked by the lock during a real run" —
gets likelier with every reviewed minute. It has still not fired.

### D-L. Self-hosting: eleven facts, and this increment's own Case

_(Recorded at checkpoint 7.)_

### D-M. Nestfolio: no act at all

**The first increment since 12 with zero Nestfolio acts, and that is the point.**
Its tree already carries everything the real run needs: the declared worker
script, the committed Brief, the committed delegation Procedure, the accepted
Profile with the reviewed bounds, and a 48-event committed ledger. In this phase
Nestfolio was **read-only evidence**: its tracked bytes at HEAD were read, no
file was written, nothing was committed, and it stands at **nine unpushed commits
with a clean tree**, exactly where increment 18 left it. The ledger capture was
left unset precisely so there was nothing to be tempted to commit there.

### D-N. Increment 20 is §6 step 2 — decided, not asked

The increment-19 design session's draft closed by asking Fabio whether to fire
Flow 1's step 2. He answered the question class instead of the question, on
2026-07-28: work autonomously, spend what it takes, get to the agreed product —
Flow 1 end to end, the Studio, the automation — quickly, and **stop asking**.
That reply is recorded in `docs/engineering/development-loop.md` § "Standing
decisions", and the owner-fireable §7 triggers are **fired** with it.

This increment therefore recorded that **status** where the product record keeps
it, and nothing more: **core spec §6 gained a header note** naming which triggers
are fired, when, and by what, plus the sentence that firing admits **the minimal
form §6 describes and nothing else**; **§7's table rows for entries 2, 6, 7 and
12 each gained a `Fired <date>` prefix** ahead of their unchanged trigger text;
and §7's introduction gained one paragraph saying this is a status rather than a
re-reading. **No trigger's wording moved, nothing was removed from the ledger,
and both machinery halves — entry 2's leases/fences/queues/heartbeats and entry
6's outbox/reconciliation/grants — keep their own observed triggers.**

Two consequential edits came with it, and both are the same status:
**entry 4's row** gained `Fired 2026-07-27; landed in increment 17 (ADR-0025)`,
because a table marking 2, 6, 7 and 12 fired while leaving the one that already
landed unmarked would read as false; and the core spec's own **document header**,
which said "Steps 2, 3 and 4 are **not adopted**", now says their triggers were
fired on 2026-07-28 and that **as of increment 19 no line has been built toward
any of them** — which is the accurate statement and the one this increment can be
held to.

**The sequence is fixed and no question attends it:** increment 20 is §6 step 2,
`continuity poll`, in the minimal form §6 describes — issues read by **immutable
node id**, Signals recorded, deterministic **propose-only** correlation, no
webhook or cursor machinery (entry 8 stands). Then §6 step 3 (the runner pushes
the branch and opens the PR under the same per-run Decision), then §6 step 4 (the
timer, where **C3 finally lands**), then the runtime-backed Studio, which brings
entry 11 with it. This increment builds none of it; its only obligation to the
sequence is `~/continuity-handoffs/inc20-design.md`, written with no question in
it.
