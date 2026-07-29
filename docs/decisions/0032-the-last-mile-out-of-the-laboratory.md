# ADR-0032: The Last Mile — Out of the Laboratory

- Status: **Accepted** (2026-07-29; the increment-24 completion report was approved)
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

**The product refuses to publish under anything but a consumer's own committed,
accepted declaration** — increment 12's fourth refusal mode, and it is not
weakened here. So a real publish required Nestfolio's tree to carry a Procedure
that declares a publish step, accepted by hand.

**What was committed there: one file, and the acceptance events it produced.**
`.continuity/procedures/project.delegate-verify-publish-level1.1.0.0.procedure.json`
— delegation, then the bound `test` command, then the declared-test Check, then
**one publish step, last** — declaring `mutating: true`, which the validator
enforces as a biconditional rather than accepting as a claim. One commit,
`63822d25`, carrying that file and the two ledger events its acceptance appended
(`decision.recorded`, `procedure.accepted`). Nestfolio went from **48 to 50**
committed events and from nine to **ten** unpushed commits.

**The existing delegation Procedure is untouched and its digest has not moved**,
so every run Nestfolio has already recorded stays valid.

**Less of the authorized scope was used than D-C allowed, and that is
deliberate.** The handoff authorized a new Brief and a new Case proposal as well.
Neither was written:

- the **Brief is the one Nestfolio already accepted**,
  `project.document-level1-core@1.0.0` — accepted by Fabio's own hand in
  increment 19, its bytes still pinned by that acceptance, and describing work
  that has never been applied (add a short JSDoc comment above each of the four
  exported functions of `continuity/level-1/src/core.mjs`; change no behaviour;
  leave the declared suite green). It satisfies the three constraints exactly:
  consumer-plausible, plausibly mergeable, and it really changes a file;
- the **definition of done is the one already committed** at
  `.continuity/cases/level1.case.json`, fourteen conditions, one per named
  assertion of the declared level-1 suite.

Reusing both means the acceptances behind this publish are **Fabio's own**, from
increment 19, rather than acceptances this session performed on his behalf — and
it makes the footprint in his repository one file instead of three, which is what
"minimal and consumer-plausible" asks for. The authorized scope is a maximum, not
a quota.

**Nothing was installed into Nestfolio.** No `package.json` change, no
dependency, no `node_modules`, no script. The packed CLI was installed as a
**sidecar** in temporary space and invoked against Nestfolio's tree from outside
it — the same mechanism the sidecar install exists for. No path into either
repository is encoded in any file in this repository; both are named in the
environment at the moment of use.

### D-D. The proving harness refuses to be the thing that publishes

**`tools/real-consumer/run-real-consumer.mjs` refuses a declared `publish` step,
unconditionally, pre-copy and read-only. This is the eighth refusal mode**, in
the family of the fourth through seventh, and it is **not** an opt-in gate: no
environment variable turns it off, and the refusal names none.

The reason is structural, not cautious. That runner's defining property is that
the consumer is never touched: it builds a **disposable copy from the tracked
bytes at HEAD — `git archive`, never `cp` — with its own fresh git history**. A
candidate branch pushed from that copy would carry a history the consumer never
had: one synthetic commit, and a candidate on top of it. Pushed to the consumer's
real remote, that is a branch of unrelated history and a pull request in which
every file reads as added. **A harness whose premise is "safe to point at a real
repository" must not be able to produce that.**

**This increment creates the hazard it refuses**, which is why the refusal ships
here and not later: after D-C, Nestfolio's tree carries a publishing Procedure,
and `CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH` is an operator's own input.

**What the red run actually showed, stated precisely rather than dramatised.**
The runner could not have published even before this change, because it accepts
its per-run Case with `case accept --reason` and never `--may-publish`, so the
product's own preflight refuses. What it did instead is worse than it sounds and
is the defect this closes: it **packed the artefact, built the copy, installed
the sidecar, submitted the Signal, opened the Case, recorded the Decision and
appended four events to a ledger**, and then reported the product's correct
refusal as a **machinery deviation** — exit 1 with a deviation list, this
runner's words for "the boundary broke", for a run in which nothing broke. So the
harness both did a great deal of work to reach a wall, and lied about what the
wall was. And the structural reason stands independently of today's grant
behaviour: a harness that reaches the preflight is one flag away from reaching
past it, and the branch it would produce is one no consumer's history contains.

**This resolves ADR-0031 D-P item 1 differently from how it was filed.** It was
filed as "the arc proof's sixth branch lands in the increment in which Fabio
authorizes the first real publish, as that increment's preflight" — which assumed
the real publish would go **through** the runner. It cannot. The sixth branch
lands here regardless of authorization, and what it rehearses is the refusal.
Nothing is left filed and unresolved.

The refusal names the Procedure path the operator typed (a declaration path is
their own input about their own repository, and a refusal that hides it is
unusable), says the copy has fresh history, says a publish belongs in the
repository whose history it is, tells the operator where to perform one instead,
and exits on `EXIT_MACHINERY` — the code the other seven use.

### D-E. The arc proof's sixth branch

`pnpm test:runner-arc` goes from five branches to **six**, and from 50 assertions
to **58**. The sixth spawns the runner **unmodified** against a **third twin**
whose committed declaration carries a publish step, and asserts the eighth
refusal: refused by name, before the copy is built, with nothing written
anywhere, on the machinery exit code, and with no variable in the refusal that
would turn it off.

The third twin is the delegation shape plus a **second** accepted Procedure — the
delegation one untouched — because that is exactly what a consumer adopting §6
step 3 becomes, and exactly the shape D-C gives Nestfolio. Its acceptance is
committed by its own hand from bytes the product wrote in a disposable capture
copy (the increment-13 shape), so the twin reaches the eighth refusal rather than
stopping at the fifth. The six limits of what a twin cannot prove (ADR-0026 D-B,
narrowed by ADR-0027 D-F) are unchanged and are not re-argued.

**Red first, and the failure is recorded verbatim**, as increments 15 and 22 did.
Against the unmodified runner: **54/58, four assertions failed**, and the branch
took **2.6 s** because the runner did all the work described in D-D before
stopping. The first failure quotes the product's own refusal arriving in the
harness's deviation list:

```text
── 6. A declaration that publishes: refused before anything is built
  ✓ the publishing twin carries an ACCEPTED publishing Procedure, committed by its own hand
  the runner exited 1 in 2.6 s
  ✓ the runner refuses on the machinery exit code, exactly as the other seven modes do
  ✗ it refuses BY NAME, echoing the Procedure path the operator named — exit 1
stderr:
The machinery deviated (this is about the boundary, never the verdict):
  - the Run produced a verdict (either way) rather than failing to run —
    execution=undefined, verification=undefined, stderr={
  "error": {
    "category": "usage",
    "reason_code": "other",
    "message": "This Procedure publishes a candidate branch and opens a pull
      request, and the Decision that authorises this Case (dec-ac8930ec7957)
      does not permit it. …"
  }
}
  - one verdict arrived per declared completion condition — 0 verdicts for 3
    declared completion conditions
```

and its narration reached the whole declaration, publish step included:

```text
  the declared steps, in the Procedure's own order:
    1. delegation — Delegate the fix to the declared worker
    2. command — Run the bound level-1 suite
    3. check — Evaluate the declared-test Check
    4. publish — Publish the candidate branch and open the pull request
  …
  the committed ledger: still the byte-exact prefix, 4 events appended, seq
  continuing without a gap from event 6.
```

The other three failures were the branch's own: nothing was built (stdout was the
full narration), the "fresh git history" reason was absent, and "the repository
whose history it is" was absent — because none of those sentences existed.

**Green after the refusal: 58/58, and the sixth branch takes 0.1 s** — it never
packs, never copies, never installs, and the twin's ledger does not move.

The same mode is pinned hermetically beside the other seven in
`tools/real-consumer/refusal.test.ts`, which grows from sixteen tests to
eighteen: one for the refusal's words, and one asserting it is unconditional —
setting `CONTINUITY_GITHUB_PUBLISH_TOKEN` and `CONTINUITY_GITHUB_API_BASE`
changes nothing.

### D-F. The dress rehearsal, before anything real

**Nestfolio's own committed publishing Procedure was run end to end against the
loopback provider, from a disposable full `git clone` with all 4,193 commits of
real history, before any command reached `api.github.com`.**

Consumer scenario o and demo Q already prove a Procedure **of this shape**
publishes. This proves that **this** Procedure, with this Brief, this Case
proposal and these Checks, publishes — which is a different claim, and the one
that mattered while the next run was still irreversible.

**It found a real thing on the first attempt, which is the whole reason for
doing it.** `case accept --may-publish` **resolves the publish target at
acceptance time** — the container comes from the consumer's own `origin` through
the publication port, so the approver reviews a permission that was resolved
rather than typed — and it therefore reads the same provider configuration the
Run will. Against a loopback fixture, accepting without
`CONTINUITY_GITHUB_API_BASE` in the environment refuses by name:

```text
This repository's `origin` remote points at 127.0.0.1:56568, and this version
publishes only to api.github.com or github.com. Pushing a branch to one provider
and opening a pull request at another is not one effect, so it is refused rather
than split. Nothing was published.
```

That is the product being right, and the rehearsal being useful: **an operator
who configures the provider for the Run but not for the acceptance gets a refusal
at the acceptance rather than a surprise later.** On the real path it does not
arise — the default is `github.com` and Nestfolio's `origin` is `github.com` — so
this is a rehearsal-only wrinkle, recorded because a session that hit it and said
nothing would have hidden a real property of the grant.

**With the acceptance configured, the whole arc held.** Both halves ran:

- **the grantless Run refused before the worker ran**, naming the missing grant
  and printing the `case accept … --may-publish` line, with the ledger not moving
  by a single event;
- **the granted Run exited 0 in 146.4 s**: execution succeeded, verification
  passed, seventeen recorded steps (one delegation, one command, fourteen Check
  records for the one declared check step, one publish), **14 of 14** declared
  conditions passed by name.

The real Claude Code worker Nestfolio declares — `claude -p --permission-mode
acceptEdits --model sonnet`, billed to Fabio's Max subscription — did the work in
a standalone clone and changed **one file, +16 −0**,
`continuity/level-1/src/core.mjs`, exactly what the Brief asked. The candidate
`refs/heads/continuity/candidate/run-fb0a44555369` was pushed at commit
`8d0a41be`, the provider confirmed that sha at that ref, and the pull request came
back `201` as number 1, state `open`. The published tree carried the worker's
change while Nestfolio's own file did not.

**And Nestfolio was untouched throughout**: HEAD unchanged, working tree exactly
as it was, and **no `continuity/` ref anywhere in it** — the candidate went to the
provider and never into the repository it was cloned from.

The rehearsal is a **one-off act recorded here**, not a new chain script and not a
new opt-in runner. Nothing of it is committed to this repository.

### D-G. The real path, in two acts

**Act one — free, and it happened first.** In **Nestfolio's own tree**, with the
packed CLI installed as a sidecar outside it: a Signal recorded by hand, the Case
opened from the committed proposal (`case-a766da3fbe35`, fourteen conditions),
accepted **without** `--may-publish`, and a Run started on the publishing
Procedure.

It refused, exit **2**, with the ledger at **54 events before the Run and 54
after** — it refused **before the worker ran**:

```text
This Procedure publishes a candidate branch and opens a pull request, and the
Decision that authorises this Case (dec-900dd3fd8e5a) does not permit it. The
permission is recorded before the Run and names the effect in words — it is never
inferred from a Procedure, a flag, or a passing Check. Accept the Case again,
granting it:
  continuity case accept <case-id> --reason <code> --may-publish
Nothing ran, and nothing was recorded.
```

This is the first time the publish preflight has been exercised on the real path,
and it cost nothing.

**Is this the first Run ever started directly in Nestfolio's own tree? Yes, and
it is checkable from Nestfolio's own history.** Every run event committed there
before today came from a disposable copy, and the commits say so in their own
words: `5f986a69` — _"The continuity product wrote these 36 run events in a
disposable tracked-bytes copy during an operator-started run"_ — and `a4a860e0` —
_"Captured from a disposable copy and committed here by hand: the product wrote
none of this into the tree."_ **Before increment 24 the product had never written
into Nestfolio's working tree at all.** Checkpoint 6's `procedure accept` was the
first write; act one was the first `run start`; act two is the first Run
**recorded** there.

**No new machinery was needed for the real act**, which is the strongest evidence
that increment 21 built the right thing: the Run happened in the tree that
already has the `origin` the publication port reads.

**Act two — the publish. Performed once, on 2026-07-28, under Fabio's explicit
authorization**, quoted in the increment-24 implementation handoff and in the
operating contract's phase section: _"voglio che l'incremento 24 faccia davvero
il push del candidate branch e apra la pull request su fabio-vitali/nestfolio"_.

**The one-act guard ran first.** `git ls-remote --heads
https://github.com/fabio-vitali/nestfolio 'refs/heads/continuity/*'` returned
nothing, so the act had not already happened.

**The grant, accepted by hand, naming the container.** `case accept
--may-publish` recorded `dec-d4bebbd725f7`, superseding the grantless
`dec-900dd3fd8e5a`, with scope entry
`publish:github:fabio-vitali/nestfolio` and the sentence _"A Run of this Case may
publish a candidate branch to github.com/fabio-vitali/nestfolio and open a pull
request there; it may not merge."_ The record showed it standing, `spent_by_run_id`
null.

**The Run: exit 0 in 176 s. Execution succeeded; verification passed.**
`run-fe8ec336d26a`, seventeen recorded steps, **14 of 14** declared conditions
passed by name.

- **Route: the consumer's own declared coding agent**, `delegated-worker` →
  `claude -p --permission-mode acceptEdits --model sonnet`, **billed to Fabio's
  Max subscription** — the route the standing decision prefers. Continuity named
  no agent, no vendor and no model, and **spent nothing of its own**; the direct
  provider API was not used at any point in this increment.
- **The worker:** standalone clone from `63822d25`, isolation
  `workspace-isolation-not-a-security-boundary`, exit **0**, no signal, no
  timeout, **168,928 ms**.
- **The observed diff (producer `runner`, never the worker's account):** **1
  file, +19 −0**, `continuity/level-1/src/core.mjs`, patch evidence
  `sha256:4212c9df…` (1,733 bytes, not truncated).
- **The boundary readout:** HEAD `63822d25` before and after, changed paths `[]`
  both times, **unchanged: true**.
- **The three publish rows.** _Intent_: decision `dec-d4bebbd725f7`, grant
  `publish:github:fabio-vitali/nestfolio`, host `github.com`, ref
  `refs/heads/continuity/candidate/run-fe8ec336d26a`, base `main`, diff digest
  `sha256:4212c9df…`, commit `7cbf2f0a`. _Act_: push to `github.com`, refspec
  `7cbf2f0a…:refs/heads/continuity/candidate/run-fe8ec336d26a`, reported success,
  **1,847 ms**; `POST` to `api.github.com`, **201**, 1,247 ms. _Observed_:
  `remote_ref_sha` **`7cbf2f0a20d5e88d4a492b91993c54b10edb6819`**, pull request
  **#41**, `https://github.com/fabio-vitali/nestfolio/pull/41`, state `open`.
- **The `ls-remote` read-back**, run afterwards and independently of the product:
  `7cbf2f0a20d5e88d4a492b91993c54b10edb6819 refs/heads/continuity/candidate/run-fe8ec336d26a`.
- **The effect:** `external-publication`, _"Pushed
  refs/heads/continuity/candidate/run-fe8ec336d26a to
  github.com/fabio-vitali/nestfolio and opened pull request #41"_, **`reversible:
false` — the first irreversible effect in this product's history.**
- **The candidate commit** is authored `Continuity delegated worker
<delegated-worker@continuity.invalid>`, so no provider account is implied, and
  its message names the Case, the Run, the Brief digest, the worker binding and
  the base revision — and says _"No human has reviewed this change."_
- **What the change actually is:** a JSDoc comment above each of the four
  exported functions of the level-1 core module, saying what each returns or
  throws. No behaviour change, no rename, no signature change. Exactly what the
  Brief asked, and the declared suite passed afterwards.

**Nestfolio afterwards:** HEAD `e3978495`, working tree **clean**, **eleven**
unpushed commits, and **no `continuity/` ref in the repository itself** — the
candidate exists on the provider and nowhere else. The ledger went from 50 to
**90** events, committed in one local commit as D-C authorized.

**The three consequences the authorization was given in knowledge of:**

1. **The candidate was created from Nestfolio's local `HEAD`, so pushing it
   published the objects of commits that had never left this machine.** Ten of
   them, and the pull request shows **eleven** commits and **10 files, +476 −1**
   — the candidate commit plus the ten local commits that were already there. The
   handoff said nine; it is ten, because checkpoint 6 added one. This is the
   honest reading of "a candidate branch is based on the branch the work was based
   on", and it is why the base is not configurable.
2. **Continuity cannot undo it.** It deletes no branch and closes no pull
   request — the publication port declares exactly two write operations and there
   is nowhere for a third. **Cleanup is Fabio's, on the provider.**
3. **The two credentials stayed apart.** The push carried **no Continuity
   credential at all** — git authenticated through the operator's own
   `osxkeychain` helper, and every credential Continuity reads is stripped from
   every git child's environment. Only the pull request read
   `CONTINUITY_GITHUB_PUBLISH_TOKEN`, from a file outside both repositories at
   mode 600, read at the moment of use, never echoed and never written into any
   file in either repository. It is a fine-grained token scoped to
   `fabio-vitali/nestfolio` alone with **Pull requests: read and write** and
   nothing else — never Contents write, which is why the push could not have used
   it even if the code allowed it.

**One observation worth recording rather than smoothing.** `run start --format
json` does not carry the `effects` array; `inspect run --format json` does, and it
is where the `external-publication` effect with `reversible: false` was read
back. Both payloads are correct — the effect is recorded on the publish step's own
`run.step.completed` event either way — but a program branching on "did this Run
have an external effect" must read the explanation, not the start result. Filed
as an observation, not a defect: nothing was lost, and no contract changed.

### D-H. The front door, opportunistically

`continuity poll fabio-vitali/nestfolio` was run once in Nestfolio's own tree,
immediately before act one, with the tracker credential read from the
environment at the moment of use.

```text
Read fabio-vitali/nestfolio at api.github.com.
  The credential came from the environment at the moment of use. It is in no record,
  and Continuity stores none of it.

One page: nothing at all.
  That is every open issue the provider reported.

No open issues. That is a complete observation of nothing, not a failure —
the read succeeded and there was nothing to record.
```

**Zero open issues, exactly as increment 20 found.** So this increment's arc
started from a Signal a person recorded by hand, and **Continuity still has never
read a real issue.** The real-issue branch stays filed with its trigger: **a
container with an open issue** — a real node id, the pull-request filter on the
real path, a real title through `sanitizeText`.

**Creating an issue to force the stronger branch is publishing, and was not
done.** It would also have been circular: an issue written by this session to be
read by this session proves nothing about a tracker coordinating what a team
wants to do.

### D-I. The accepted-Brief rider — ADR-0031 deviation 5, closed

ADR-0031 deviation 5 left the Studio's Project view listing accepted Procedures
but not accepted Briefs, with the gap **stated on the page** rather than closed,
because no query result the snapshot was built from carried the accepted-Brief
list and reaching past that list would have broken the rule that makes the
snapshot's provenance checkable.

**It is closed the honest way: the declared list itself grew.** A new application
query, `listAcceptedBriefs`, sits in `packages/core/src/application/queries.ts`
beside `listSignals`, `listCases` and `listRuns`, reads the same projection they
read, and returns a `ListedBrief` per accepted Brief. `buildStudioSnapshot` calls
it and hands the result to the composer as one more **declared input**; nothing
reaches past the application layer, and **the port-surface test passes
unchanged** — the set of ports `buildStudioSnapshot` touches is byte-identical,
because the new query asks the same projection the other three ask. That is the
check that makes this a widening of the declared list rather than a hole in it.

The DTO gains `StudioBrief` and `StudioProject.briefs`. This is **not** a schema
move: the snapshot is a typed DTO with exactly one consumer shipping in the same
binary, and ADR-0031 D-E's trigger for giving it a schema — a second consumer
outside this repository — is unchanged and unfired.

**The rows obey the twelve wording rules, and rule 11 is the one that matters
here.** An accepted Brief is **recorded**: it carries its id, version, digest,
size, acceptance date and the Decision that accepted it, and its note says what
the acceptance actually was — _"A human read these exact bytes and pinned their
digest … What was accepted is the text a worker is given, and nothing about any
work it describes."_ Nothing reads as reviewed, approved or done. The Brief's own
prose is **not** on the page: what is shown is what was pinned, which is asserted
directly. A project with no accepted Brief says so plainly rather than rendering
an empty table.

**The gap sentence is gone** — from the view's own documentation, from the page,
and from `docs/product/review-guide.md`'s question 6, which quoted it and would
otherwise have become false.

Proof, in three places, none of it hand-authored: a unit test over the real
application layer (the digest on the page is the digest the acceptance returned,
the Decision id likewise, and the Brief's prose is absent); a component test over
a snapshot the real engine produced, asserting the rendered rows and that the
page no longer claims a gap; and **consumer scenario q at the packed CLI**, which
generates the page before and after a real `continuity brief accept` and asserts
both readings. Scenario **q** grew from 21 to **26** assertions and the suite from
478 to **483**; scenarios **a–p** are byte-untouched.

### D-J. The record's own weight — cut again, with a number

ADR-0031 measured `continuity studio --format json` at **2.24 s** against
**0.21 s** for `continuity list runs`, on 549 events, because the snapshot
replays the ledger once per Signal, Case and Run — sixty-eight replays where
`list` performs two.

**Cut again, and this time with the number it would take.** There is no
user-visible harm: a read command a person runs deliberately, at two and a half
seconds, is inside what anyone accepts, and building the SQLite projection now
would be exactly the speculative work §2 refuses.

**The number recorded for the next session, and now in §7 entry 18's own row:**
entry 18 fires when **any command a person runs in an ordinary loop exceeds five
seconds** on this repository's real history, or when **`studio` exceeds ten**.
Below that, the trigger has not fired.

Re-measured at the end of this increment, on the same machine and in the same
way, so the series has two points rather than one.

### Measured baselines, two points

Measured on this repository at the packed bundle, three runs each, warm.

| What                                 | Increment 23 (549 events) | Increment 24 (579 events) |
| ------------------------------------ | ------------------------- | ------------------------- |
| `continuity list runs --format json` | **0.21 s**                | **0.21 s**                |
| `continuity studio --format json`    | **2.24 s**                | **2.47 s**                |

Increment 24's corpus: **579 events across 475 transition lines**, 23 Signals, 24
Cases, 23 Runs — seventy replays where `list` performs two. The generated page is
**726 KiB** from a **218 KiB** template.

**The reading.** `list` did not move at all: its cost is two replays, and thirty
more events is nothing against that. `studio` moved **+0.23 s for +30 events and
+2 records**, which is the shape the ADR-0031 measurement predicted — the cost
scales with the **number of records**, not with the size of the ledger, because
each record buys a whole replay. Extrapolating that slope, `studio` reaches the
ten-second threshold somewhere around a hundred Runs on a comparable history.
That is a real horizon rather than a feeling, it is several increments away, and
**the trigger has not fired.**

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

**1. §6 step 3 claimed the loop observes itself. It does not, and never did.**
The bullet used to end: _"the merge — and Continuity's own branch and PR — are
later observed by the next poll as Signals, which is why step 2 leans on the
deduplication increment 14 already proved."_ That is **false as shipped**, and it
was false when it was written. `packages/runtime/src/github-issues-source.ts`
skips every entry carrying `pull_request`, by design and in as many words —
_"The REST issues endpoint returns pull requests as issues. A pull request is not
an ask, so it is skipped"_ — counting them and naming the count in the readout.
So Continuity's own pull request is never recorded as a Signal, and neither is a
merge. **Corrected to what is true**: the merge is a human act which a human may
choose to record as a Signal, by hand, exactly as every Nestfolio adoption commit
was; nothing in the shipped product observes it. §4.7 gained the same fact from
the poll's side, because that is where the behaviour lives and it is correct
behaviour for a front door — a front door that recorded its own output would be a
noise source.

**2. Invariant 7 has never been demonstrated, and as shipped the poll cannot
demonstrate it.** Not "was cut", not "is partial": there is **no producer of
feedback Signals at all**. So there is no feedback Signal, no origin/causation
chain, no depth bound, no rate limit and no circuit breaker, and none of them
could be tested if they existed. Said in §9, and **filed as a new §7 entry, 19**,
with its trigger: _the first time a Run's own outcome must re-enter the Inbox
without a human retyping it._ What enters then is invariant 7's full list and
nothing less, because a loop that can feed itself is the one place where
propose-only stops being sufficient on its own. `docs/product/concept-model.md`'s
"From learning to maintenance" paragraph described the mechanism as if it
existed; it now carries the same status note. **The deferral ledger grows by one
for the first time in this series — this ADR says so in its own headline — and
nothing was removed to make room.**

**3. Invariant 5 says a Run is "one durable, resumable attempt", and resume is
not implemented.** A Run that loses its process is swept and recorded
`interrupted`, and every surface offers a **fresh attempt** instead — Studio's
printed line says so in as many words. Nothing resumes anything. **The
discrepancy is recorded here and the durable invariant list is not edited.**
Changing a durable invariant is a product decision; this session neither makes it
nor hides it. It is carried in §9 as well, and it is Fabio's to settle: either
resume gets built, or invariant 5 loses a word it never earned.

**4. §16.2 re-read, and both remaining rows stand — neither is disposed of.**
ADR-0031 D-P disposed of the `--actor` row and the fixture-Studio row, leaving
two:

- **`packages/storage/src/evidence.ts` and project paths** — _"symlink/path/
  payload provenance may be unsafe"_. **Stands, and its risk is not the shipped
  code.** `ContentAddressedEvidenceStore` constructs exactly one kind of
  filename: the hex of a SHA-256 of the payload it just hashed, joined to a
  directory the composition root owns. It never takes a path from a record, from
  an operator, or from a worker. The row's treatment — _"quarantine and inspect
  before blob import; never follow an untrusted legacy path automatically"_ — is
  about a **migration importing a foreign blob store**, which is §7 entry 1's
  storage-placement change and has not happened. Increment 24 is the first
  increment to record a delegated worker's observed paths **on the real path**,
  and the reading holds there too: recorded paths are **data in a record**, never
  a filesystem operand, and the run explanation replaces the project root with
  `<project>` before any of it is rendered. The row keeps entry 1's trigger.
- **`packages/core/src/projection.ts`** — _"repeated whole-map copying makes
  large replay expensive"_. **Stands, and it is now the row with a number**
  rather than a feeling. See D-J: entry 18 fires when an ordinary-loop command
  exceeds five seconds on this repository's real history, or `studio` exceeds
  ten. Two measurements exist rather than one.

**5. The rest.** §4.6 records that both external writes were performed for real,
once, and bounds what that proves; §4.7 records the pull-request skip; §6's
closing paragraph records that Flow 1's sentence became true outside a laboratory
**once**, with the last clause still a person's; §7's preamble records entry 11
fired and the ledger's growth, and entries 11, 12, 18 and the new 19 carry their
states; §9 carries items 2 and 3 above. `docs/engineering/development-loop.md`
§ "Standing decisions" §3 gains entry 11's fired row, extends the agreed vision's
sentence so that "the runtime-backed Studio" reads as a Studio that **acts**, and
extends the standing build order to six steps with what has landed marked.
`docs/product/review-guide.md`'s question 6 lost the clause quoting the
accepted-Brief gap D-I closed. **No trigger's wording was rewritten anywhere.**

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

**No new consumer scenario and no new demo scenario**, each cut with its reason:

- **no scenario r**: this increment adds no product surface. The publish path at
  the packed CLI is scenario **o**, already green, and the only product change is
  D-I's query, which scenario **q** already reaches. Scenarios stay **a–q**, with
  **a–p byte-untouched** and **q** grown from 21 to 26 assertions (483 in total);
- **no demo T**: demo **Q** already narrates a publish in plain words at the
  packed CLI. What is new here lives in the opt-in runner, which by design has
  never had a demo scenario, and in one real act, which a demo cannot reproduce.
  **A–S are byte-untouched** and the count stays at **nineteen** endings. Demo S
  and scenario q were checked specifically for the accepted-Brief gap sentence
  ADR-0031 deviation 5 put on the page: **neither quoted it**, so neither became
  false. The sentence lived in the view's own documentation, on the page, and in
  `docs/product/review-guide.md`, and all three are corrected.

**What carries the proof:** the arc proof's sixth branch, red first (D-E); the
dress rehearsal against a loopback provider (D-F); the free refusal on the real
path (D-G act one); and the act itself (D-G act two).

**Hermeticity is unchanged: `pnpm verify` makes zero external network requests,
loopback only.** Every act that reaches `api.github.com` is outside `verify`,
deliberate, and recorded.

`pnpm test:real-consumer` and `pnpm test:live` were **not run**, and this says so
rather than leaving it unexplained: the arc proof is the runner's chain coverage —
and this increment's own contribution to it is a branch proving that runner must
never publish — while this increment's real acts are worth more than a repetition
of increment 19's.

### D-O. Self-hosting: eleven facts, and this increment's own Case

**Eleven, no twelfth, with the reason said**: a real publish against a foreign
consumer is not a fact about **this** repository's own records. A self-hosting
fact asserting that something happened in Nestfolio would be a test of the
product wearing a self-hosting fact's clothes. The count is not a score: 13, 15,
17, 18, 19, 20, 21, 22, 23 and now 24 declined one; 14 earned one; 16 re-shaped
one; 21 sharpened one.

**Fact eleven is untouched**: no ledger was converted, no shape frozen, and the
one seam stays the only one — every change here is additive.

**This repository's increment-24 Case:** committed proposal
`.continuity/cases/increment-24.case.json` with **eleven** conditions, opened
with `case open --from` from Signal `sig-1c7e42e05c56`, accepted with the
human-floor Decision `dec-064c35ea192b` **and without any grant** — `publish_grant`
reads `null`, because **this repository publishes nothing** — and run on the
already-accepted `project.increment-is-complete@1.0.0` with its bytes and digest
untouched. `run-09580ba85936`, **eleven of eleven passed with Proof**, the Case
complete. The ADR number derives as increment + 8 → **32**; no constant in
`tools/self-host/` changed.

### D-P. What is carried forward, and must not be silently lost

Each is filed with a trigger:

- **the Studio write path and entry 11** — **no longer carried, because the
  trigger fired** (D-K). It is increment 25's subject and
  `~/continuity-handoffs/inc25-design.md` is its brief;
- **the Attention listing as a destination** (ADR-0031 D-J), trigger: the first
  time the operator cannot find what needs judgment from the Cases and Runs
  views. §8's seventeen-kind taxonomy stays deleted. Worth re-examining in
  increment 25, because a Studio that acts is the first increment in which it
  could earn itself;
- **the snapshot DTO's schema trigger** (ADR-0031 D-E), trigger: a second
  consumer outside this repository reading it. D-I added a field to it and does
  **not** change this — the DTO still has one consumer, shipping in the same
  binary. A local API serving the snapshot over a socket may be that second
  consumer, which increment 25 must decide;
- **the ledger replay baseline** (D-J), now with **two** measurements and a
  stated threshold in §7 entry 18's own row: five seconds for an ordinary-loop
  command, ten for `studio`;
- **the two §16.2 rows** (D-L item 4), both re-read here and both still standing,
  each with its reason;
- **reading a real issue** (D-H) — **closed after the report**, see "After the
  report" item 4: issues #42 and #43 were filed from Fabio's own backlog at his
  instruction, and the poll read both by immutable node id. What is left of this
  entry is narrower and keeps a trigger of its own: **the pull-request filter has
  still never fired on the real path**, because a merged pull request is closed
  and the open-issues query never returns one. Trigger: **a poll of a container
  holding an open pull request at the moment of reading**;
- **the feedback loop** (D-L item 2), newly filed as §7 entry 19, trigger: the
  first time a Run's own outcome must re-enter the Inbox without a human
  retyping it;
- **Run resume** (D-L item 3), recorded as a discrepancy between the operating
  contract's durable invariant list and the product, **for Fabio to settle**;
- **the publish authorization is spent.** It covered one act, once, and that act
  has been performed. It does not carry forward to increment 25 or to any other
  session.

## Consequences

**What is now true that was not.** Continuity has published. On
2026-07-28 it pushed `refs/heads/continuity/candidate/run-fe8ec336d26a` to
`github.com/fabio-vitali/nestfolio` and opened pull request **#41** there, itself,
from inside a Run, under a Decision a person recorded before the Run and which
named the effect in words. The product's own sentence — a tracker coordinates an
ask, Continuity records the acceptance, the authorization, the run and the
verification, and a human merges the candidate — is **true outside a laboratory,
once**. The first irreversible effect in this product's history is on the record,
labelled `reversible: false`.

**What is now true about the development harness.** The opt-in real-consumer
runner has an **eighth refusal mode** and can never be the thing that publishes,
under any setting. The arc proof holds **six** branches and **58** assertions. The
Studio's Project view lists accepted Briefs, and the page states no gap it does
not have.

**What did not change.** No noun, event, record, Decision kind, Check, run state,
reason code, executor, exit code or CLI verb. No schema, envelope or contract
version: envelope **0.7.0**, procedure-definition **0.4.0**, run-explanation
**0.3.0**, semantic convention **0.3.0**. Guards stay at **fifteen**, guard 1 at
**zero exceptions**, guard 9's allowlist at **three**, guard 14 untouched. The
`.gitignore` Continuity writes is byte-unchanged. Scenarios **a–p** and demos
**A–S** are byte-untouched. **Nothing was pushed, tagged or opened in this
repository.**

**What this increment specifically does not prove.**

- **A pull request is not a merge.** What exists on the provider is a candidate a
  human may merge or close. Continuity records neither and can do neither. The
  loop's last link is, and stays, a person's.
- **No human review is recorded.** Nothing about pull request #41 says anyone
  read it, and the body says so itself.
- **The feedback loop does not close.** Continuity's own pull request will not be
  observed by the next poll, because the poll skips pull requests by design
  (D-L, §7 entry 19).
- **One real act is one real act.** It proves this machine, this credential, this
  clock, this provider, on this day — nothing about a second consumer, a second
  machine, or a failure mode that did not happen. In particular the half-failure
  path (push succeeds, pull request refused) was proven only against a fixture.
- **Continuity had never read a real issue** at the moment this section was
  first written. That changed hours later — see "After the report" below.
- **A person who will not operate a CLI still cannot operate Continuity.** Entry
  12's first clause is still unsatisfied; increment 25 is what closes it.
- **No unattended consumer exists.** No timer has ever run, on any machine.

## After the report — four things Fabio did, and what they closed

> Recorded here rather than in a later ADR because they belong to this
> increment's own subject, they happened while this ADR was still **Proposed**,
> and three of them **close things this ADR had filed as open**. Each was the
> owner's own act or the owner's own instruction, on 2026-07-28, in reply to a
> question about what would make the next increments faster and more real.

**1. He merged pull request #41.** Rebased and merged from the GitHub console, so
`origin/main` now carries the change at `c18c6e2e`. **The product's own sentence
is true end to end, once, including its last clause:** a tracker coordinated an
ask, Continuity recorded the acceptance, the authorization, the run and the
verification — and **a human merged it**. That clause had never been true before.

What it does **not** change: Continuity did not observe the merge and cannot.
Nothing in the record of `run-fe8ec336d26a` knows the candidate landed, and the
poll will never tell it (§7 entry 19). The candidate branch
`refs/heads/continuity/candidate/run-fe8ec336d26a` is **still on the provider** —
Continuity does not delete a branch it published, so removing it stays his.

**2. He pushed `main`, so `origin/main` is current.** Every future candidate is
one commit against a base the remote already holds, rather than eleven. The ten
commits that had never left the machine are now backed up. Nestfolio's local
`main` fast-forwarded onto the merge and is now `b369a4b3`, one commit ahead.

> **Appended 2026-07-29 (increment 28, ADR-0036 D-O). Nothing above is deleted or
> reworded; the claim in it did not hold, and it structurally cannot.**
>
> _"Every future candidate is one commit against a base the remote already holds,
> rather than eleven"_ was **already untrue when it was written** — the sentence
> right after it says the local `main` was one commit ahead — and it cannot be
> made true by this product. Every act Continuity records in a consumer is a
> **commit in that consumer's own tree**: the Signals a poll captured, the Brief,
> the Procedure and the Case a human accepted, the run history a capture
> committed. Pushing the base branch is precisely what the product refuses to do
> for the operator. So a consumer that uses Continuity drifts ahead of its own
> pushed base branch **as a consequence of using Continuity**, and the drift grows
> monotonically until a human pushes by hand. Increment 27's candidate carried
> **three** commits and six files, not one.
>
> Also corrected here, because this section carried one date for four acts: **pull
> request #41 was merged on 2026-07-29T09:14:57Z**, not on the 28th. The provider
> is the source and `gh pr view 41 --json mergedAt` is the command. Item 1's
> substance is unchanged — a human merged it, and Continuity did not observe it.
>
> What was done about the drift is in **ADR-0036**: the product now reads what the
> base branch held at the moment of publishing, records the three facts, and says
> on every surface how many commits travelled with the candidate that **no Check
> judged**. It refuses nothing, and the cure is still the operator's own push.

**3. He revised the standing publishing rule himself** — _"you can definitely
change the development-loop.md rule yourself"_ — and it is recorded where
standing decisions live, in `docs/engineering/development-loop.md` § "Standing
decisions" § 2, under **"Publishing, revised 2026-07-28"**, with the bounds
stated: on repositories he owns, a session may push a branch under the
`continuity/` namespace, open a pull request, and create an issue carrying an ask
that is genuinely his; pushing `main`, tagging, every other provider write,
anything on a repository he does not own, and **publishing this repository** each
still need his explicit request. The operating contract's summary of the standing
decisions was updated to match, and increment 24's own phase-section prohibition
carries a superseded note pointing at the durable rule. **The discipline
survives:** an act is still performed deliberately, once, after the chain that
covers it is green, and recorded verbatim.

**This ADR's own D-P entry — "the publish authorization is spent" — is therefore
narrower than it reads.** That single act's authorization was indeed spent. What
replaced it is a standing, bounded rule, and a session reading D-P must read the
development loop's revised clause with it.

**4. Continuity read a real issue. Two of them. This closes D-P's oldest carried
trigger.**

The trigger was _"a container with an open issue"_, and D-H recorded that a
session must not create one itself, because an issue written by the session to be
read by the session proves nothing about a tracker coordinating what a team wants
to do. Fabio's answer removed the circularity without removing the ask: **he
pointed at nestfolio's own legacy backlog** — 515 files under `docs/backlog/`,
written by him over months — **and told a session to pick two.** The two picked
are both still `parking` and both still real:

- **issue #42**, node id `I_kwDORc6kOc8AAAABKnmSHg` — _"e2e-feature-tests
  project.json missing NODE_OPTIONS env block"_, from
  `docs/backlog/e2e-project-json-missing-node-options.md`;
- **issue #43**, node id `I_kwDORc6kOc8AAAABKnmXCg` — _"Rename
  NESTFOLIO_INTEG_PREFIX env var to PREFIX"_, from
  `docs/backlog/rename-nestfolio-integ-prefix-to-prefix.md`.

Each issue body is the backlog file's own text, verbatim, with one added line
saying where it came from. **The honest limit, stated so no later session
over-claims it:** the **ask** is his, written months ago in his own words; the
**transcription into the tracker** was a session's. That is weaker than an issue
he typed himself and stronger than one a session invented, and it is the shape
his instruction chose.

`continuity poll fabio-vitali/nestfolio` then read them, in Nestfolio's own tree,
with the tracker credential from the environment at the moment of use:

```text
One page: 2 items, and all of them are issues.
  That is every open issue the provider reported.

#42 (the issue number, which the tracker may change) — I_kwDORc6kOc8AAAABKnmSHg
  observed title: e2e-feature-tests project.json missing NODE_OPTIONS env block
  Recorded as Signal sig-a964be37c3e8.
  No Case cites it yet. If you want one, you write what done means:
    continuity case open --from-signal sig-a964be37c3e8 --from <path/to/proposal>
  Continuity does not author a definition of done. An issue supplies an ask; the
  completion conditions are yours, and inventing Checks from prose is the one thing
  this product exists to refuse.
```

**What this proves that increment 20's poll could not:** a real immutable node
id is the fingerprint and the identity; a real provider title travelled through
`sanitizeText` and is rendered as **observed** rather than as accepted scope; the
propose-only path ran on the real path and **proposed nothing but a command line
a person may type**; and two Signals entered the Gateway from outside this
machine for the first time. Nestfolio's ledger went 90 → **92** events, committed
in its own local commit `b369a4b3`.

**What it still does not prove, and the trigger it leaves standing:** **the
pull-request filter has still never fired on the real path.** The issues endpoint
returns pull requests as issues, and Continuity skips them by design (D-L item

1. — but #41 was merged and is therefore closed, so the open-issues query
   returned two issues and no pull request. That half stays filed, with a sharper
   trigger than before: **a poll of a container that has an open pull request in it
   at the moment of reading.**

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
2. **Less of Nestfolio's authorized scope was used than D-C allowed.** The
   handoff authorized a new Brief and a new Case proposal there; neither was
   written, because Nestfolio already carries both and both were accepted by
   Fabio's own hand in increment 19. Recorded in D-C with the reasoning: the
   authorized scope is a maximum, not a quota, and using less of it makes the
   acceptances behind the real publish his rather than this session's.
3. **The eighth refusal mode is pinned in two places, not one.** D-E asked for
   the arc proof's sixth branch. It also landed in
   `tools/real-consumer/refusal.test.ts`, where the other seven modes live, as
   two further tests — one for the refusal's words and one asserting it is
   unconditional. The arc proof is the end-to-end proof against a real twin; the
   unit tests are where a reader looks for the family.
4. **Checkpoints 7 and 8 landed in one commit.** They are two acts against the
   same Case, minutes apart, and committing between them would have left a
   committed state in which a Case had been accepted for publication and the act
   was neither performed nor refused. The two acts are recorded separately in
   D-G.
5. **Nestfolio gained a third local commit, one more than D-C authorized.** D-C
   authorized one adoption commit and one later commit carrying what the real
   acts recorded; both were used. `b369a4b3`, carrying the two Signals the poll
   read, is a third. It exists because Fabio, live and after this increment's
   report, instructed a session to file two of his backlog items on the tracker
   and because the trigger D-P had been carrying — a container with an open issue
   — thereby fired. Recorded rather than absorbed: the authorized scope was
   exceeded, by the owner's own instruction, and the increment says so.

## Measured baselines

See D-J. Two points now exist rather than one, both measured on this repository
at the packed bundle, three runs each, warm:

| What                                 | Increment 23 (549 events) | Increment 24 (579 events) |
| ------------------------------------ | ------------------------- | ------------------------- |
| `continuity list runs --format json` | **0.21 s**                | **0.21 s**                |
| `continuity studio --format json`    | **2.24 s**                | **2.47 s**                |
