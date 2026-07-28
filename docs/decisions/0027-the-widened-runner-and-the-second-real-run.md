# ADR-0027: The Widened Runner and the Second Real Run

- Status: **Accepted** (2026-07-28; Fabio's go on the increment-19 closing report)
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

### D-G. The second real delegated run — the tenth recorded act

**Decided, not asked.** ADR-0026 candidate 2 recorded the ask as answered: the
increment-18 closing report put this run's cost to Fabio in plain words and on
2026-07-28 he answered "procedi pure", then removed the question class entirely.
What survived is the discipline, not the question — performed **once**, after the
whole hermetic chain was green, and recorded verbatim.

**Driven by `pnpm test:real-consumer` itself, with no hand-written driver.** That
is the point of the widening, and if the run had still needed one, the widening
would have failed and that would have been the finding. The whole invocation:

```text
CONTINUITY_REAL_CONSUMER=1 \
CONTINUITY_REAL_CONSUMER_ROOT=<the consumer's root, named at the moment of use> \
CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH=\
  .continuity/procedures/project.delegate-then-verify-level1.1.0.0.procedure.json \
CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE=~/continuity-handoffs/inc19-real-delegated-run.patch \
pnpm test:real-consumer
```

The proposal path was left unset, so it defaulted to
`.continuity/cases/level1.case.json` — **the same fourteen-assertion definition
of done the recorded runs used**, which is what makes this act comparable to the
ninth. The **ledger capture was left unset**: committing run history is the
owner's per-run choice (ADR-0022), Fabio asked for the run and not for its
record, and evaporation is the default. Nothing was kept, and nothing in the
consumer's tree was written.

**The record, verbatim.**

```text
  source HEAD: f952ac39e6d02567a7a72bf7642b8a841145b769
  source working tree: clean
  tracked files at HEAD: 3751
  the ignored .env at the source: present; in the copy: absent, structurally
  the project's own foreign .continuity/: 43 files, 48 committed events

  rescan against the committed acceptance: no change
    bound test command: pnpm run --silent test:continuity-level1:tap
  Signal: deduplicated to sig-60edb057dfb1 — "a remembered ask is still only
          an ask", recording signal.deduplicated and gaining no authority
  Procedure: project.delegate-then-verify-level1@1.0.0, read at the path the
             operator named; 14 declared completion conditions
    the declared steps, in the Procedure's own order:
      1. delegation — Delegate the change to the declared worker
      2. command    — Run the bound level-1 suite
      3. check      — Evaluate the declared-test Check

  the delegation step:
    worker: the bound command "delegated-worker" the consumer itself declared
    Brief: project.document-level1-core@1.0.0, pinned by
           sha256:20932a7d529896883ba7c37f125664ce5fe5df9524d01fe18576efbb1ed6135c
    workspace: standalone-clone, from 24cb75388e93008b71532318511df7c53c80b56f
      workspace isolation, not a security boundary: the worker ran under your
      own OS user and nothing confined it
    exit 0, signal none, timed out false, 102248 ms
      the exit is an observation and decided nothing
    what the worker printed: 616 bytes of stdout, 0 of stderr, producer worker
    Continuity's own observed diff (producer runner): 1 file(s), +18 -0
      changed paths: continuity/level-1/src/core.mjs
      patch evidence: sha256:15951beda4163fa9bb19844587303d988b522eff001bb87972c4f41088922501
                      (1639 bytes, truncated false)
      the worker was never asked what it changed
    boundary (producer runner, excludes ".continuity/"):
      before: HEAD 24cb75388e93008b71532318511df7c53c80b56f, changed []
      after : HEAD 24cb75388e93008b71532318511df7c53c80b56f, changed []
      unchanged: true

  the declared suite ran in: delegated-workspace
    the bound command exited 0, in the delegated workspace
  the declared Check judged each of the 14 declared conditions by name: ✓ 14/14
    evidence digests: sha256:362da63d9e2dd593…

  Execution succeeded; verification passed. Run run-3ce605c47afc.

  the observed diff was handed over: ~/continuity-handoffs/inc19-real-delegated-run.patch
    47 lines, 1639 bytes

  foreign files byte-identical: 42/42 (every committed file except the ledger)
  the committed ledger: still the byte-exact prefix, 37 events appended, seq
                        continuing without a gap from event 48
  new files under .continuity/: four evidence blobs, all at known product paths
  git status in the copy: .continuity/ledger/events.jsonl — and nothing else
  source after: HEAD unchanged, working tree exactly as it was

  exit 0, wall clock 112 s
```

**What this run actually tested, said honestly and not inflated.**

- **Authentication under the reviewed `env_allowlist` — and it worked.**
  Increment 18 retired Nestfolio's `USER=$(id -un)` shell workaround on the
  strength of an allowlist that now names `USER`, and **nothing had confirmed
  that**. This run is the confirmation: the consumer's own declared agent
  authenticated, ran for 102 seconds, and did the work, with `PATH`, `HOME`,
  `LANG` and `USER` the only variables Continuity handed over. That was the one
  claim this act existed to test.
- **The fifteen-minute timeout is exercised as headroom, not tested.** The worker
  took **102 248 ms of 900 000** — 11% of its bound. The comparison with the
  ninth act is the point: that worker took **119 492 ms of 120 000**, 99.6% of a
  timeout reviewed for a test suite. The reviewed bound bought real room, and
  nothing here ran a worker to it. The property "a reviewed value reaches the
  executor" was already proven hermetically (ADR-0026 D-M); this act claims
  nothing about it.
- **The output cap was never near.** 616 bytes against 1 MiB.

**One thing worth recording about coding agents, from two runs against one
Brief.** The ninth act's worker wrote **+22 lines**; this one wrote **+18**, and
a different function. Same Brief, same digest, same declared conditions, and a
different change — which is exactly why the product's claims are about
**observation and verification** rather than reproduction. The Checks judged the
work either way, on their own fourteen names.

**The route.** The consumer's own declared coding-agent CLI, billed where Fabio's
own agent is billed — the subscription route "Standing decisions" §2 prefers.
Continuity's direct-provider path was not used at all, Continuity invoked no
model, and no monetary figure appears on any product surface.

**Nothing was applied, pushed, or merged**, here or in Nestfolio. The diff is a
patch file at a path the operator named, outside both repositories, and the
product has no way to apply it.

### D-H. Two defects the real run surfaced, both repaired red-first

The real path did what a real path is for. Neither defect failed the run — it
exited 0 with fourteen of fourteen verified — and both are in this increment's
own new narration, which is exactly the class of thing a twin with three
conditions could not show.

**1. One declared step, narrated fourteen times.** The Run's log holds one step
record per **Check result**, so a fourteen-condition Case records the single
declared `check` step fourteen times. The new record-shaped narration printed
each record faithfully and produced this — **the failure's own words, from the
act itself**:

```text
  2. command — Run the bound level-1 suite
       the bound command exited 0, in the delegated workspace.
  3. check — Evaluate the declared-test Check
       the declared Check ran; its verdicts are below, one per declared condition.
  4. check — Evaluate the declared-test Check
       the declared Check ran; its verdicts are below, one per declared condition.
  …
  16. check — Evaluate the declared-test Check
       the declared Check ran; its verdicts are below, one per declared condition.
```

Sixteen numbered steps for a Procedure that declares **three**. Faithful to the
log and **false about the consumer's declaration** — the reader is told the
project declared fourteen identical steps, which it did not. The hermetic twin
declares three conditions, so it printed three and looked plausible.

**The repair, red-first.** The assertion went in first and failed —
`48/49 assertions passed`, exit 1, `✗ each DECLARED step is narrated once, with
the count of step records the record holds`. Then: consecutive records sharing a
`step_id` are narrated as the one declared step they belong to, with the count
the record actually holds — `3. check — Evaluate the declared-test Check (the
record holds 3 step records for it)`. **Grouped, never collapsed:** nothing is
hidden and nothing is repeated. It stays a repair and not a capability: no new
observation, no classification, one less repetition.

**2. The Case id was never printed, and is now unrecoverable.** The runner named
the Run (`run-3ce605c47afc`) and never named the Case it opened. A run's whole
record lives in a copy that is destroyed at the end, so **whatever the runner
does not say is lost** — and the tenth recorded act's Case id is lost. That is
why this record cannot state it, and saying so is better than implying the arc
was not walked: the Case was opened from the consumer's own committed proposal
and accepted by the per-run human-floor Decision, as every recorded act since
increment 10 has been.

**The repair, red-first**: the assertion went in first and failed
(`49/50 assertions passed`, exit 1), then the runner gained one line —
`Case case-…, opened from the consumer's own committed proposal and accepted by
the per-run human-floor Decision — the only thing this runner accepts.` The next
recorded act will say it.

**The real act was not re-run.** D-H permits a second attempt only when the first
failed for a machinery reason and the fix is what makes it possible. The first
attempt exited 0 and verified fourteen of fourteen; both defects are in how it
was _narrated_, not in whether it held. Re-running to get a prettier transcript
would be spending the owner's agent budget on cosmetics.

**The full hermetic chain was re-run after both repairs and is green**, with the
arc proof at **50/50**.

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

**Eleven. No twelfth, and here is why.** This increment writes no new committed
record in this repository: the widening is a development tool, the real run's
record evaporated with its copy (D-G), and nothing here changes what this
repository's own `.continuity/` holds. The twelfth already filed — "every
committed Brief still hashes to the digest its acceptance recorded" — is earned
the day _this_ repository delegates on itself, which is a rung-2 event and not
this increment. **The count is not a score:** increments 13 and 15 declined one,
14 earned one, 16 re-shaped one, 17 and 18 declined one, and this one declines
one.

**The run.** Signal **`sig-098e7fabc8d9`** captured (accepted, not deduplicated —
its fingerprint `continuity:increment-completed:19` is new); Case
**`case-20eef43b4ecc`** opened from the committed proposal
`.continuity/cases/increment-19.case.json` with `case open --from` and accepted
by Decision **`dec-93b1b1295c02`**; Run **`run-9d34c68bf65a`** verified **eleven
of eleven** declared facts with Proof, on the already-accepted
`project.increment-is-complete@1.0.0` — bytes and digest untouched. The ledger
stands at **459 events**. The ADR number derives as increment + 8 → **27**, and
no constant in `tools/self-host/` changed.

`case open --from` was invoked **once** this time. The stray
`case-d657fe1d361b` increment 18 opened by an operator's misread stays where it
is — proposed, open, with no Decision and no Run, forever — because the record is
append-only and there is no `cancel`.

**Fact eleven is untouched.** No ledger was converted, no shape frozen, no second
seam; the one seam increment 16 created is still the only one.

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

**That brief exists** and carries the standing decisions forward verbatim, so the
design session cannot re-litigate them: the question altitude, the standing
spending authorization with its route preference, the fired triggers, and the
build order. It names the four things step 2 has to **decide** — where the token
lives and how it never reaches the ledger, a prompt, or an agent's environment
(§4.6's rule arrives one step earlier than §4.6 expected); what the immutable
external reference is on a Signal record and whether it moves a schema version,
under ADR-0025's own widen-or-freeze rule; how the chain stays hermetic (guard 9
admits a second network reach only in a named adapter, and the consumer scenario
uses a **fake** tracker); and what the opt-in real-tracker act looks like. It
adds one thing to attack rather than assume: what a tracker issue's fingerprint
is, and whether an edited issue is the same ask or a new one — the seam where a
front door becomes a noise source.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this session's.
On the record:

1. **The delegation twin's acceptance is captured and committed inside the proof,
   not by a harness helper.** `commitTwinAcceptance` is specific to the TAP twin
   (its test script, its Procedure), and generalizing it would have touched a
   file every consumer scenario depends on for a property only this branch needs.
   Twenty lines inside `prove-arc.mjs`, built from harness primitives that
   already existed (`prepareTrackedBytesCopy`, `installSidecar`,
   `ACCEPTANCE_FILES`, `commit`), keep D-I's claim literally true: **every line
   this increment wrote outside `docs/` and `.continuity/` is under
   `tools/real-consumer/`**.
2. **Branch 5's twin renames its own definition of done.** The design said the
   branch proves "the declaration paths it was told"; `buildDelegationSource`
   writes its proposal at `.continuity/cases/level1.case.json`, which is the
   runner's **default**. So the twin-owner's own hand renames it to
   `delegated-level1.case.json` before the acceptance, making **both** paths
   non-default — otherwise the branch would have proven the Procedure variable
   and left the proposal variable untested.
3. **The fourth refusal mode's message now names the two variables.** Not asked
   for. An operator whose consumer carries its declaration under other names hit
   a refusal that told them to commit files they had already committed; that was
   the exact wall increment 17's act hit, and the refusal is where the remedy
   belongs.
4. **The diff capture's "no delegation step" rule is judged after the Procedure
   read, not with the other capture rules.** Both are still pre-copy and before
   anything is built; the ordering simply follows the one `git show` the seventh
   refusal mode already performs, rather than reading the same file twice.
5. **The seventh refusal mode does not judge unparseable Procedure bytes.** A
   file the runner could not parse gets no executor assumptions at all — the
   product's own validation refuses an invalid Procedure at `procedure accept`
   and again at load, with its own words, and a second opinion from a
   development tool would be the classification D-B refuses.
6. **Two red-first repairs landed inside checkpoint 5** rather than in a
   checkpoint of their own, because both were found by the real act and both are
   in the narration that act exercised (D-H).
7. **The proof's new Case-id assertion matches the runner's wrapped prose**, not
   its raw stdout: the runner wraps at 74 columns, so a sentence a reader sees as
   one line carries a newline anywhere inside it. The proof's own `prose()`
   helper documents exactly this, and the first run of that assertion failed for
   the wrong reason until it used it.

## Consequences

### Positive

- **The real act and the tested tool are now the same thing.** The tenth recorded
  act ran through `pnpm test:real-consumer`, the file `pnpm test:runner-arc`
  spawns unmodified in `verify`. The two increments where the runner's shape cost
  something (ADR-0025 deviation 11, ADR-0026 D-G) are closed, and no hand-written
  driver exists outside this repository.
- **The reviewed bounds are exercised on the real path.** Fifteen minutes and an
  allowlist naming `USER` stopped being recorded-and-untested: the consumer's own
  agent authenticated with the shell workaround retired, and finished at 11% of
  its reviewed timeout.
- **Invariant 6 held a second time against work Continuity did not specify.** A
  different change, from the same Brief, judged by the same fourteen declared
  assertions on their own names.
- **A development tool got smaller, not bigger.** The widening removed the
  assumption that one `command` step exists and is the interesting one, and added
  no mode, no kind, and no classification. The runner reads; it does not decide.
- **The one delegation claim worth checking is checked.** Every command step
  after a delegation step must record `delegated-workspace`, or the machinery
  deviated — and everything else about delegation is either the product's own
  gate or a schema `const`.
- **An `inference` step can no longer be driven into a real repository by
  accident.** The runner's promise that it spends nothing became enforceable at
  the moment it became falsifiable.

### Costs and risks

- **Two narration defects reached the real path** (D-H). Both were repaired
  red-first and neither changed a verdict, but both are evidence for the same
  standing lesson: a twin's numbers (three conditions) hide what a real
  consumer's numbers (fourteen) expose.
- **The tenth act's Case id is lost**, because the runner did not print it and
  the copy is gone. Repaired forward; unrecoverable backward.
- **Two agents' worth of real evidence is still one agent, one Brief, one
  consumer.** Two runs against the same Brief is not a second consumer.
- **The branches where a worker's exit is non-zero or its boundary observation
  fails remain hermetic only.** Provoking either on the real path would mean
  deliberately making Nestfolio misbehave, which is worse evidence than the
  hermetic proofs already are.
- **`verify` grew by about four seconds** and by one more twin to build. The arc
  proof is 16.4 s for five runner invocations, far inside ADR-0026's ten-minute
  rule.
- **A delegated run still holds the writer lock for its whole duration** — 102
  seconds here, up to fifteen minutes under the reviewed bound. Entry 2's
  observed trigger gets likelier with every reviewed minute and has not fired.

## What this increment does not demonstrate

**Continuity invoked no model and spent nothing.** The one real act ran the
consumer's own declared coding agent on Fabio's own subscription, billed where
his own agent is billed.

**Exercised:** invariant 6 — completion follows declared Checks and Proof, not
command success — on the **real path for a second time**, against work Continuity
did not specify line by line, by machinery that is itself proven in the chain.
Invariant 4's human floor across four accepted artifacts (Profile, Procedure,
Brief, per-run Decision), unchanged in count. Invariant 2, visible again in the
runner's own narration: the Signal was deduplicated, gained no authority, and the
arc continued on the remembered id.

**Newly demonstrated about this project rather than the product:** a real
delegated run driven from inside this repository, with no hand-written driver —
the first time the real act and the tested tool are the same thing.

**Not demonstrated:** the feedback loop and its guards (invariant 7), Run resume,
semantic scan suggestions, Context Packs or Areas, escalation, retry, promotion
or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export,
or multi-writer concurrency. The grounding Check still verifies quotation only.

**Four things this increment specifically does not prove.** The arc proof is
still **twins**, and five of its six limits stand — above all that both twins and
the runner are built by the same repository. **Two** agents' worth of real
evidence is still one agent, one Brief, one consumer. The non-zero-exit and
boundary-failure branches remain **hermetic only**. And the reviewed
fifteen-minute timeout was exercised as **headroom**, not tested: nothing here
ran a worker to its bound.

**No unattended consumer exists:** every Signal and every Run in every ledger was
started by a human at a keyboard, and every commit in every tree was made by a
human hand. This increment's real run started because a person typed a command,
against a Brief a person accepted, and its record evaporated with its copy
because nobody asked to keep it.

## The increment-20 candidates

Named from what this increment actually surfaced, not invented.

1. **§6 step 2 — `continuity poll`. This is increment 20's whole subject** (D-N),
   briefed 2026-07-28 in `~/continuity-handoffs/inc20-design.md`. Issues by
   immutable node id, Signals recorded, deterministic propose-only correlation,
   in §6's minimal form. Its four open questions are named in that brief: where
   the token lives and how it never reaches the ledger or a prompt (§4.6), what
   the immutable external reference is on a Signal record and whether it moves a
   schema version, how the chain stays hermetic (guard 1 admits a second network
   reach only in the adapter, and the consumer scenario uses a fake tracker), and
   what the opt-in real-tracker act looks like.
2. **The Signal's fingerprint, the day a consumer carries two definitions of
   done** (D-E). Written into the runner with the condition that would fire it.
   Nothing has reached it: both of Nestfolio's Procedures answer the same
   proposal, so one fingerprint is correct.
3. **The declaration paths as product surface** (carried from ADR-0020 via
   0021–0026). Cut again here, and on firmer ground: the product already resolves
   Procedures by convention, and the one path a human types is an argument rather
   than a failed lookup (D-A). It stays filed with that reasoning attached.
4. **Retained evidence, when a consumer needs it** (carried from ADR-0022
   onward): condition-gated; `--diff-out` is now reachable from the runner as
   well, so the stand-in got stronger.
5. **The ignore-file yield in the acceptance record** (carried from ADR-0019
   onward): still open, still without weight.
6. **F3's lockless write, closed rather than documented** — deferred with the
   supervisor (entry 2), unchanged by this increment.

**What this increment closed rather than carried.** ADR-0026's candidates 1 and 2
are spent. The opt-in runner's widening is done and proven in the chain, and the
reviewed bounds are no longer unexercised on the real path. **C3 remains the last
unlanded course correction**, with its trigger unchanged and increment 15's
lock-premise test still guarding it.
