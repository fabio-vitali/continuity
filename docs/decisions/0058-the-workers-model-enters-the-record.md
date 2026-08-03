# ADR-0058: The Worker's Model Enters the Record

- Status: **Proposed** (2026-08-03, awaiting the increment-35 closing report)
- Date: 2026-08-03
- Scope: runtime increment 35 — a delegated worker's **model and effort become a
  reviewed binding**. The declaration lands on the `CommandSpec` inside the
  accepted Project Profile, where a human reviews it under wording rule 18; the
  runner supplies it to the invocation through two named environment variables
  and composes no argv; the record carries what was **requested**; and **nothing
  verifies what ran**. Five contract versions move, all purely additive. One
  delegated, publishing Run on this repository is the increment's real act.
- Stands on **ADR-0025 D-A** (the delegation step names a `worker_ref` and
  nothing else — every word of it kept), **ADR-0012 D1–D3** (enforcing a
  per-step model and billing to the answering agent's own subscription are
  mutually exclusive — the structural fact this increment does not touch),
  **ADR-0007** and `concept-model.md` (cheapest-adequate with a named reason),
  **ADR-0017 D1** (a catalog id names a tier, not a generation),
  **ADR-0037 D-B/D-D/D-F** (facts are a record, bindings are authority; wording
  rule 18 and the one function that says it), **ADR-0026 D-D/D-E** (the reviewed
  bounds and the rescan that carries them), **ADR-0056** (the delegated
  publishing shape this increment reuses) and **ADR-0057** (what increment 34
  landed). None is re-opened.

## Context

The increment-35 design session of 2026-08-03 read the repository at `9c0f135`
and edited nothing, per its own brief; this record is authored by the
implementation session from that session's design outcomes, in its first commit,
together with the phase-section replacement.

**The fact this repository already carries makes the point better than any
argument.** `.continuity/profile.json` records a `bound-command` fact whose
value is the worker script's text — a model named inside a string — while the
binding beside it, which is what a Run executes, is
`["pnpm","run","--silent","delegated-worker"]` and names no model at all. The
model was on the record as a **fact**: a reading of what the project's
declaration held at a moment, which no Run ever consults. Increment 35 puts a
model into **authority** for the first time, and rule 18 is what keeps the two
apart.

## The owner's constraints, verbatim

These are the owner's, decided at the strongest tier on 2026-08-02. They are
constraints on the design, not the implementation session's to revisit:

- the declaration lands on the **worker binding** (the Project Profile), where
  both the delegation shape and every consumer reach it — Nestfolio's five
  Procedures contain zero `agent` steps, so an agent-step-only answer covers no
  consumer;
- it reuses the shape agent steps already have — `model_selection`
  (`catalog_id` + `effort`) plus a one-line justification satisfying ADR-0007's
  cheapest-adequate rule — rather than inventing a parallel one;
- for workers the runner itself invokes, the declared selection is passed into
  the invocation, so declaration and argv cannot drift; for external workers it
  stays advisory — recorded, shown, never enforced, labeled unverified the way
  `external.agent-supplied` already is;
- enforcement stays refused for the schema's own stated reason: enforcing a
  per-step model and billing to the answering agent's own subscription are
  mutually exclusive.

**How the third constraint is met, and the reading that makes it true.** In the
delegation world there is one path: the runner spawns the consumer's declared
command, and Continuity is never the caller of the model — the worker is.
"External worker" therefore reads as the **inference** executor's
`external.agent-supplied` channel, where nothing is invoked at all and the
existing advisory `requested` field already holds the ground; it keeps exactly
what it has and this increment does not touch it. "Passed into the invocation,
so declaration and argv cannot drift" is met **structurally**: the argv the
scanner mints is `[...packageManagerArgv, script]` and carries no model, so
there is no second declaration to drift from, and the value the worker's
environment holds is the declared value and is computed from nothing else. What
is not claimed, anywhere, is that the worker ran on it.

## D-A. The declaration is a binding, and rule 18 already has the words

The optional declaration lands **on the `CommandSpec`**, inside `commands.<name>`
in the Project Profile — not as a fact, not as a top-level map, not on the
delegation step. That placement is the decision: a Profile review must say that
accepting it changes **what every accepted Procedure naming that binding will
execute at the next Run, and that no Procedure is re-accepted**, which is the
binding sentence **wording rule 18** already carries (ADR-0037 D-F).

**Rule 18 gains nothing.** Finding that a rule already covers a new surface is a
result, and ADR-0037 D-F says so in those words. `profileRegisterLines` needs no
new sentence. `describeBoundChanges` gains the new bound beside `timeout_ms`,
`max_output_bytes` and `env_allowlist`, so a moved declaration is reported the
way a moved timeout is.

**The delegation step keeps every word of ADR-0025 D-A.** A Procedure still
names no model, no vendor and no agent for delegated work; the contracts test
that offers a delegation step carrying `model`, `worker_profile`, `isolation`
and `objective` still refuses each of them, unchanged. What moved is not what a
Procedure may say — it is what a **consumer's own reviewed binding** may say,
and a human accepted it.

**The shape:**

```jsonc
"worker_model": {
  "selection": { "$ref": "./common.schema.json#/$defs/model_selection" },
  "justification": { "type": "string", "minLength": 1 }
}
```

`model_selection` is reused **unchanged**. The justification is **required
whenever a selection is present**: ADR-0007's rule is cheapest-adequate with a
named reason, and a selection with no reason is the thing that rule refuses.
Unlike an agent step's justification, which is system-authored and versioned
with the Procedure, **this one is written by the person who binds the command**
and reviewed with it — which is the whole difference between a Procedure the
product ships and a binding a consumer owns.

The field is named so that no existing recursive walk matches it by accident,
and guard 10 is then extended to see it on purpose (D-H).

## D-B. Which catalog entry a binding may name, and what the entry is read for

A worker binding names an existing **catalog tier**. No entry is added, no
channel is added, and `model-catalog.schema.json` does not move.

The entry is read for exactly two things: its **tier identity**, which is what a
human reviewed (ADR-0017: a catalog id names a tier, not a generation), and its
**`answered_via.wire_model_id`**, which is the only value a consumer's own CLI
can use. It is **not** read for its channel: `answered_via.channel` says how an
**inference step** is answered, and a delegated worker answers no inference
step. This is not a new liberty — `development-loop.md` §"Choosing the model and
effort" already uses catalog ids as pure tier names for sessions nobody bills to
an API account.

**An entry that declares no `wire_model_id` is refused by name**, because it
resolves to no concrete model and there would be nothing to supply. Today that
is `recorded.no-model-invoked` and `external.agent-supplied`; stating the rule
rather than the two ids is what makes a future entry inherit it.

**A surface showing a worker declaration never prints the catalog entry's
`label`.** Those labels describe an answer channel — "a live call to the
Anthropic Messages API, billed to the API account" — and a delegated worker is
billed to its own subscription and makes no such call. Printing the label beside
a worker declaration would make the product lie. Surfaces print the tier id, the
effort, and rule 19's sentence.

## D-C. The invocation: two supplied variables, and no argv is composed

The runner supplies the declared selection to the worker **through the
environment**, and through nothing else:

- `CONTINUITY_WORKER_MODEL` — the entry's `wire_model_id`;
- `CONTINUITY_WORKER_EFFORT` — the declared effort.

The names live beside `CONTINUITY_CREDENTIAL_VARIABLES` in
`packages/core/src/credentials.ts` as a second named list, so the authority is
stated once and imported (ADR-0041 D-D).

**Continuity composes no argv and learns no vendor's flag spelling.** The
mapping from a supplied value to a command line is the consumer's own script,
forever — `--model "$CONTINUITY_WORKER_MODEL"` for one agent, something else for
the next. This is what keeps model neutrality intact: the core still never
branches on a catalog id, and the product still cannot be made dependent on one
vendor's CLI. A test asserts the spawned argv is **identical** to the reviewed
argv when a declaration is present.

**When a binding declares nothing, nothing is supplied** and the environment is
byte-identical to what it was. A test pins that neither variable appears. The
feature is strictly opt-in and no existing consumer changes.

**A `command` step never supplies anything**, because a binding that declares a
selection can never be a `command_ref` (D-D refusal 4). One rule, one path:
supply when the binding about to run declares one.

**A continuation supplies nothing.** The restore arm rebuilds the step from the
record and invokes no worker; the restored step's `delegation_result` keeps the
origin Run's declaration **verbatim**, never re-derived from the current
Profile. That is already how `restore.result` is copied, and it does not change.

**The Brief's rule is untouched.** The Brief still reaches the worker on stdin
and never through the environment. The comment in `runDelegationStep` that says
so is about the Brief, and it is exactly as it was: nothing here relaxes it.

## D-D. Six refusals

1. **`worker_model` on the role-named `test` binding** — refused at scan time,
   mirroring ADR-0025 refusal 2's reasoning: `test` is the TAP-checked binding,
   reviewed for running a suite. This is the early half of refusal 4, and it
   exists so the person is refused at the moment they type it.
2. **A `catalog_id` the shipped catalog does not list** — refused, with the
   available ids named, in the words `assertModelsAreCatalogued` already uses.
3. **An `effort` the entry's `supported_efforts` does not list** — same, same
   words.
4. **A `command_ref` naming a binding that declares a `worker_model`** — refused
   at `procedure accept` and again at Run time, beside `assertWorkerRefsBound`'s
   existing three and for the same reason a later Profile version may have moved
   underneath an accepted Procedure. With ADR-0025 refusal 3 (one name is a
   worker or a command, never both) this makes the declaration total: a binding
   that declares a model can only ever be a worker.
5. **An entry that resolves to no concrete model** (D-B).
6. **A reviewed `env_allowlist` naming either supplied variable** — refused in
   the scanner's reviewed-environment check, mirroring the credential refusal
   exactly, so the ambient environment can never masquerade as the reviewed
   declaration.

Refusals 2, 3 and 5 need the catalog, which the scanner does not have and does
not acquire. The scanner judges shape and refuses 1 and 6, exactly as it judges
the three existing bounds.

## D-E. The scanner proposes it the way it proposes a timeout, and infers nothing

The declaration is a **reviewed value a human types**, carried by the existing
`ReviewedCommandBounds` mechanism: three new repeatable flags on `init`,
alongside `--command-timeout`, `--command-output-bytes` and `--command-env`, in
the same `<binding>=<value>` form.

**The scanner does not read `--model sonnet` out of the script text, and this is
a decision with a reason.** Recovering a model from a script string is a
semantic inference; `project-fact.schema.json` says in its own words that
`method` admits only `deterministic` and that semantic suggestions are deferred
with their own labelled method. Firing that here would put a **guess into the
authority register** — the one register that must never carry one. The deferral
stays unfired, the fact schema does not move, and invariant 8's "labeled
semantic suggestions" clause stays as unexercised as it was.

**`carryAcceptedBounds` carries the new bound.** If it did not, an unchanged
rescan would propose reverting an accepted declaration to nothing, the
self-hosting fact `rescan-proposes-no-change` would go red, and invariant 8
would be inverted — the scanner silently rewriting reviewed configuration.
ADR-0056 fixed exactly this failure for the other three bounds, and the
checkpoint opened with the fail-first proof so the repository can show the trap
being sprung before it was closed.

## D-F. What the record carries, and what it does not

`delegation_result` gains one optional object carrying three things:

- the reviewed **`catalog_id`** — the tier a human accepted;
- the **`effort`**;
- the concrete **`wire_model_id` the runner put in the environment**.

The third is recorded rather than re-derived so that reading the record never
depends on which catalog a later build ships. Absence travels: a delegation
whose binding declared nothing carries none, and so does every record written
before this version — absence is the honest answer, never a gap a decoder fills.
This is the shape ADR-0057 D-D used for `candidate`.

**The justification does not enter the Run record.** It is a reviewed reason for
a **binding**, not an observation of a Run, and a second copy in the ledger could
disagree with the accepted one. It lives in the Profile, is shown wherever the
Profile is shown, and ADR-0036 D-D's rule holds: the record carries the facts,
and every surface derives the sentence.

**No `StepExecution` is recorded, and no `selected_by`.** A delegation step
executes no model; Continuity selected nothing and invoked nothing. There is no
usage, no catalog snapshot, and no cost. This is said here because the absence
looks like an omission and is a decision.

**The `worker_ref` description in `event-run-step-completed.schema.json` is
amended.** It read "Continuity named no agent, vendor, or model." It now says:
Continuity chooses no agent, no vendor and no model; the reviewed binding may
declare a model tier that a human accepted and the runner supplied, and nothing
verifies what ran.

## D-G. Wording rule 19, and the limit that is wider than it looks

**Eighteen become nineteen.** No rule is deleted or amended.

> **19. A surface showing a delegated worker's model says what was asked for,
> never what ran.** A worker's model and effort are a reviewed declaration the
> runner supplied to the invocation. Continuity is not the caller of that model,
> receives no report of it, and verifies nothing. A surface names the tier and
> the effort and says they were **requested**; it never says the worker used
> them, ran on them, or was that model, and it never labels them "reported" —
> nothing reported anything. It never prints the catalog entry's own label,
> which describes an answer channel that is not in play.

**The honest limit, stated wherever the declaration is shown, and in the closing
report:**

- Continuity spawns a process; the process calls its own model on its own
  account. Enforcing a model and billing to the answering agent's own
  subscription are mutually exclusive — ADR-0012's structural fact, unchanged.
- The consumer's script decides whether to read the variable at all. A script
  that ignores it is not a defect Continuity can see.
- **There is not even a report.** This is weaker than the inference path, and
  the difference is worth naming: `external.agent-supplied` carries a
  self-reported model id in `answer_provenance` — a claim, labelled "reported,
  not verified". A delegated worker reports nothing, because nothing it prints
  is ever read back (ADR-0025 D-B). **The record says what was asked for, and
  nothing at all says what ran.**
- `cost_relative` still buys nothing. There is no budget and no spend ceiling
  (ADR-0012 D5, unchanged), and a delegated worker's spend is not Continuity's
  to see at all.

## D-H. Guard 10 sees the new position, and exempts it on purpose

`liveBindings` walks for `model.catalog_id` and skips the `requested` subtree. A
differently-named field would slip past it silently, and the guard's claim would
quietly stop covering a place a live entry id can now appear.

**Guard 10 is extended to see the worker-declaration position and exempts it by
name, with the reason stated beside `requested`'s:** a worker declaration is not
an answer channel — Continuity is not the caller, makes no call, and spends
nothing, so it can make nothing live. `pnpm verify` never runs a delegated
worker, exactly as it never runs `test:live`. The exemption has its own
positive/negative fixture pair, the way ADR-0052 D-F gave every guard one.

**Guards stay nineteen.** No new guard: the vendor-neutrality property is proven
by the identical-argv test in D-C, not by a lexical pin.

## D-I. Where it is said

1. **the rescan review** and **the accept readout** — through
   `describeBoundChanges`, in the register lines rule 18 already produces;
2. **the run explanation's delegation panel** — the requested tier and effort in
   the recorded register, with rule 19's sentence;
3. **Studio's Project page** (`apps/studio/src/views/ProjectView.tsx`) — each
   binding's declaration beside its bounds, with rule 19's sentence as a static
   note. `StudioCommand` gains the field; it is deliberately not a versioned
   contract, so nothing moves for it;
4. **the demo** — `tools/demo/run-demo.mjs` scenario N said verbatim
   _"Continuity never names a coding agent, a vendor, or a model for delegated
   work."_ **That clause narrows with the fact it narrates**, exactly as
   increment 34's last commit narrowed two others: Continuity **chooses** none
   of them; the person who accepted the binding may declare a model tier;
   Continuity supplies it and verifies nothing.

**The demo's best contribution is the limit, demonstrated.** Scenario N's
fixture worker is a deterministic stand-in that runs no model. Its binding
declares one anyway, the runner supplies it, and the narration says what
actually happened: the value was supplied, the worker ignored it, and the
product says nothing about what ran. The fixture deliberately does not consume
it — the hermetic proof that the value _arrives_ belongs in a test (D-J), and
the demo's job here is honesty about what a green does not mean.

## D-J. The hermetic proof that the value arrives

A fixture worker that **writes its supplied environment into its own clone**, so
the runner's own diff observes that the value arrived — the product's own
observation, never the worker's account of itself.

Beside it, the two negative proofs: nothing supplied when nothing is declared,
and the spawned argv identical to the reviewed argv when something is.

## D-K. Contract moves — exactly five, one change

| Contract           | From     | To       | Why                                          |
| ------------------ | -------- | -------- | -------------------------------------------- |
| `project-profile`  | `0.1.0`  | `0.2.0`  | the binding carries the declaration          |
| `profile-proposal` | `0.1.0`  | `0.2.0`  | a proposal carries the same `CommandSpec`    |
| `profile-diff`     | `0.1.0`  | `0.2.0`  | the diff reports the new bound moving        |
| `event-envelope`   | `0.11.0` | `0.12.0` | `delegation_result` and the embedded Profile |
| `run-explanation`  | `0.7.0`  | `0.8.0`  | the delegation panel states it               |

`command-spec.schema.json` declares no version of its own and rides in the
Profile's. `model-catalog`, `procedure-definition`, `project-fact`,
`check-definition` and the semantic convention **do not move**.

**Every move is purely additive.** No shape freezes, no `-through-` schema is
born, no ledger is converted, and the one existing seam stays one. The
envelope's own description carries the 0.12.0 paragraph in the voice the
0.7.0–0.11.0 paragraphs already use, naming the two version-ranged branches that
reach it: `envelope_run_step_completed` and `envelope_profile_accepted`.

## D-L. Scope cuts, by name

- **enforcement of any kind** — refused permanently, for ADR-0012's structural
  reason, not deferred;
- **any verification of what ran** — in particular, parsing the worker's own
  output for a model claim, which would breach ADR-0025 D-B;
- **a per-Run or CLI override** of a worker's model — ADR-0011 D5's human floor
  is where it was;
- **a new catalog entry, a new channel, a listing or wizard surface, or any
  change to `offered`**;
- **any semantic scanner suggestion** (D-E);
- **any argv composition, templating, or vendor flag knowledge** (D-C);
- **a third supplied variable**;
- **a declaration on a `command` binding, or on `test`** (D-D);
- **a budget, a spend ceiling, or any cost display** — ADR-0012 D5 unchanged;
- **Nestfolio** — not touched. This increment names no modification scope there,
  so it is read-only evidence. The property is proven on this repository's own
  accepted Profile and its own real delegated Run; a second consumer would add a
  repetition, not a fact;
- **the machinery halves of entries 2 and 6, entry 19, and every other
  deferral** — nothing enters or leaves the ledger, and no trigger's wording is
  rewritten.

## D-M. Invariants

**Invariant 8 in its change half, on this repository, for the first time** —
both registers moving in one reviewed rescan, nothing silently rewritten, and
the scanner inventing no value. **Invariant 4 unmoved**: a declaration grants
nothing, and every Run still needs its Decision; the publishing Run needs two
independent human acts and neither is sufficient. **Invariant 5** through the
continuation rule in D-C. **Invariant 6** unchanged and load-bearing: the model
decides nothing, the Checks decide. **Invariants 1, 2, 3** through the
paperwork. **Invariant 7 is not exercised and has never been demonstrated; no
report may present it as exercised.**

## D-N. What the acts did (implementation session, 2026-08-03)

**The paperwork, from a real browser against the served page**, each act
deliberate and once, with the packed artifact serving this repository: Signal
`sig-29a541b84c1e` recorded from the committed envelope
`.continuity/signals/increment-35.signal.json` (no Decision — capture is not
judgment); Brief `project.increment-35@1.0.0` accepted (`dec-209e15403aa6`);
Case `case-2a141be2eec7` opened from that Signal with eleven completion
conditions (no Decision — opening is authorship) and accepted
(`dec-aa5900d10a2b`, reason `outcome-agreed`, scope the Case alone).

**This repository's own Profile moved, and both registers moved together.** The
declared worker script became `claude -p --permission-mode acceptEdits --model
"${CONTINUITY_WORKER_MODEL:-sonnet}"` — a consumer-side change to a consumer's
own script, and how it defends itself when the variable is absent is the
consumer's business, not the product's. One `continuity init` then proposed one
review in which the **fact** moved (the script's text changed) and the
**binding** moved (it gained `anthropic.claude-sonnet` at `high` effort, with
its reason), and rule 18's two sentences said what each meant. Accepted as
`prof-179c7f8c6fdb` under `dec-3513926c92db`, superseding `prof-4022810c02b8`.
**That is invariant 8's change half, exercised on this repository for the first
time**, and the scanner invented nothing: every value in it is one a person
typed.

**The real act: one delegated, publishing Run, and it took two attempts.** The
delegated work is a bounded Studio slice this increment's own subject produced:
the Project page rendered an **accepted** binding's four reviewed values and a
**proposed** one's two, so a person accepting a rescan from the page could not
see the environment it would hand over or the model tier a Run would supply.
Two source-level assertions were authored into
`tools/consumer-suite/usability.test.mjs`, red at the revision the Case opened
against, and the change was bounded to `apps/studio/src/` by the scope Check —
the declared suite that judges the work being outside the declared scope by
construction. The ask is **not the owner's** and its Signal says so in its own
summary: it was found while implementing this increment.

Attempt 1, `run-bd45838eef45`, from the increment branch. The worker ran on the
tier its binding declares, exited 0 — an observation that decided nothing — and
Continuity observed the change itself: **1 file, +8 −0, `apps/studio/src/views/
ProjectView.tsx`**. The boundary held. The declared suite ran in that clone with
nothing installed and both new readings went from red to `ok`; the scope Check
passed on the runner's own one-path list. The publish step pushed
`refs/heads/continuity/candidate/run-bd45838eef45` — `415d58a6d7c3`, read back
from the provider — and then: **`THE PULL REQUEST WAS NOT OPENED (HTTP 422:
Validation Failed)`**.

**The reason is a real constraint of the product, and it is new.** The base
branch is not configurable: it is the branch the consumer repository's HEAD was
on, because opening a candidate against anything else would silently retarget
the change. That branch was `runtime/increment-35-…`, which this product may not
push and nobody had — so the provider had no such ref and refused the pull
request. The runner said exactly that, printed the compare URL, retried nothing,
rolled nothing back, and did not delete the branch it had published. **This is
the same family as increment 33's 403 and a different member of it**: there the
credential could not do the act, here the act had no base. Both are facts only
the real path produces, and neither is something a preflight can close from
outside — the honest preflight is the act.

Attempt 2, `run-d3704c201acc`, after local `main` was fast-forwarded to the
increment head, which is the shape increment 33's landing used (`main` is
pushed by nobody, and fast-forwarding it locally publishes nothing). One step
was replayed from the origin Run's record and five were run here: the delegation
was **restored from the durable candidate artifact**, so the worker's minutes
were not paid twice, and every command was re-run and every Check re-evaluated.
The candidate ref was **inherited, not minted**, so one human grant produced one
branch across the interruption. It opened **pull request #2 against `main`**.
`case-490c95ba979b` is complete on the record: every declared Check passed with
Proof.

**The base-branch observation, measured and not predicted.** The provider
reported `120c175a338c` at `main`, that revision does not contain the candidate,
and **42 commits already in this repository travel with it — no Check judged any
of them.** Counting them is not verifying them. The candidate is built on
`414acacd0393` and is the only commit on its branch that revision does not
already have.

**The honest close on that Run, in the words this record must not soften.** The
record says `anthropic.claude-sonnet` at `high` effort was **requested**, and
that `claude-sonnet-5` is what the runner put in the worker's environment. It
does not say the worker ran on it. A person may open the retained worker stdout
and read what the agent said about itself; the product asserts neither that
account nor its own. **Nothing anywhere says what ran.**

## Mechanical deviations (implementation session, 2026-08-03)

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **The three new flags carry the `worker` vocabulary** — `--worker-model`,
   `--worker-effort`, `--worker-model-justification` — which ADR-0026 D-D kept
   out of the three bound flags beside them. What that rule refused is
   untouched: a worker-only **review surface**, a second path by which a worker
   binding is reviewed. Every flag still names its binding, and the three older
   bounds still apply to every binding, `test` included. What is worker-named
   here is a declaration **refused on `test` by name**, so it could never have
   been a bound every binding shares — and a flag whose name differed from the
   field it sets is the drift ADR-0041 D-D exists to end.
2. **`ReviewedCommandBounds` carries the declaration as three flat fields**,
   while the contract stores it as one nested object. That is what makes
   `carryAcceptedBounds`' per-bound merge keep ADR-0026 D-E's property: a review
   naming a tier leaves that binding's accepted effort and reason exactly as
   they were, precisely as one naming a timeout leaves the output cap alone.
3. **The catalog refusals fire in three places, not two.** D-D names acceptance
   and Run time; `proposeProfile` and `rescanPreview` judge them too, because
   ADR-0026 D-D's rule is that `init` and `init --accept` see the identical
   proposal and refuse identically. At the rescan the blame rule is explicit: a
   tier the human typed **this time** is thrown as their error, and one the
   accepted Profile carried forward is reported as the drift it is, so a person
   sees the state they need to fix rather than a refusal that hides it.
4. **`ProfileAcceptPorts` gained `definitions`, and a type-level fixture
   converted back to a negative.** `C10` filed profile acceptance as the example
   of what a capability type _cannot_ separate — a poll held everything it
   needed. It no longer does, because accepting a Profile now needs the shipped
   catalog. `C10`'s finding is not overturned and is restated where the fixture
   lives: a type separates two commands exactly when their port needs differ,
   and what changed is the command's need. Type-level fixtures **33 → 34**, and
   guard 13's clause stays where it is.
5. **The Run used `project.delegate-verify-scope-publish@1.1.0`**, a new
   Procedure version, rather than the `@1.0.0` the handoff names. A Procedure
   pins its `brief_ref` by id **and** version, so a new Brief cannot travel
   through an old Procedure. The steps are byte-identical apart from that one
   reference, and the new version was accepted by a human like any other.
6. **Guard 10 names its exempt positions in one list rather than skipping one
   key inline.** `NON_BINDING_MODEL_POSITIONS` carries `requested` and
   `worker_model` with the reason each is not a binding, and a test holds the
   list to the field names the canonical schemas declare — so a rename is caught
   rather than discovered. The guard's own description prints them.
7. **`project-profile.schema.json` moved to an enum and the other two to a
   `const`.** A Profile is decoded back out of every `profile.accepted` event,
   so it must keep accepting `0.1.0` or the ledger stops reading; a proposal and
   a diff are never persisted and never decoded, so each states one version, the
   way the two inspection documents born in increment 32 do.
8. **The `--serve` help still said the page cannot start a Run**, false since
   increment 34. Corrected here as documentation currency rather than under the
   correction slot, whose first bound is that the finding is about the
   increment's own subject. It is the same class ADR-0057 deviation 6 recorded:
   a claims check only checks what somebody thought to claim.
9. **The correction slot was taken, once** — see its own heading in the closing
   report. The acceptance summary named the three older bounds a review approved
   and not the fourth, so a review that re-affirmed an already-accepted tier
   would have recorded a Decision saying nothing about it. All four bounds hold.
10. **The process edit was corrected within the hour, by the owner reading the
    closing message it governs.** As first written, §"Choosing the model and
    effort" put the named fallback in the handoff **header** only, and
    §"Closing a session" item 4 explicitly kept it out of the bare line. He
    asked whether he should not expect it there — and he was right: he chooses
    the model from the closing message and opens the handoff afterwards, so a
    fallback living only in that file is one he cannot see at the moment of
    choosing, which is the derivation the rule was added to remove. Item 4 now
    carries a **second bare line** when a tier may be scarce, and the reason it
    is still not the banned "choice of two models" is unchanged and now stated
    in both sections: the banned form is undecided, and this one is decided and
    conditioned on a fact only he can observe.
11. **Local `main` was fast-forwarded to the increment head** so attempt 2 had a
    base branch the provider holds. It is increment 33's own shape, it publishes
    nothing, and it needed the owner's permission in this session because the
    harness refused the merge; he gave it. `main` is pushed by nobody.

---

## Dated note, 2026-08-03 — D-N's sentence about the 422 was over-stated

Recorded by the increment-36 implementation session, appended rather than
rewritten. **Nothing above is changed**, and D-N is right about everything it
observed; this note is about one clause of inference it drew from it.

D-N says of the 403 and the 422: _"Both are facts only the real path produces,
and neither is something a preflight can close from outside — the honest
preflight is the act."_

It is **right about the 403 and over-stated for the 422**, and the family
resemblance is what hid the difference. ADR-0056 D-L, where the sentence came
from, was careful and exact: it is about the **credential**, and the gap it names
— between _"the token authenticates"_ and _"the token may do this"_ — really is
one no read from outside can close, because on a public repository the reads a
preflight can make need no permission at all. D-N generalised that one member too
far. The 422 was a different fact: **the base branch did not exist**, and the
product had already read that it did not, recorded it as
`observed.base_branch.sha: null` in the same publish step, and attempted the pull
request anyway. An existence claim about a ref is exactly what a read from
outside can settle.

ADR-0059 takes the consequence: the same question is asked before anything is
spent, and a Run whose pull request would have no base refuses at exit 2 having
run no worker. **The 403 stays as unpreventable as D-L said it was** — the new
read refuses on **absence** and asserts nothing whatever on **presence**, and
there is no code path in which presence produces a claim.
