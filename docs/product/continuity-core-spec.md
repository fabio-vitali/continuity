# The Continuity Core

> Status: **Review Draft.** This document describes proposed direction. Per the
> agent operating contract, preserve its scope controls, but do not present it as
> accepted or silently turn a proposal into runtime behavior.
>
> It entered the repository at increment 15 (ADR-0023 D-E), adopted **as
> direction**: it governs planning — which mechanism is consulted, and when — and
> authorizes **no implementation whatsoever**. The only parts of it adopted as
> runtime behaviour are C7 and C6's first half (§5), landed by increment 15.
>
> **Currency trigger** (`C02`, `doc-currency-inventory.md` row 12): every
> increment opens this document, and §7's status sentences are recorded in
> [`../engineering/deferral-and-build-order-status.md`](../engineering/deferral-and-build-order-status.md).
> It is current because the loop reads it, not because anybody sweeps it.
>
> **What it supersedes: nothing.** It is the later read, after fourteen
> increments, of the same target `docs/architecture/target-architecture.md`
> describes. Where the two differ, both stand as proposals and the difference is
> filed in ADR-0023 rather than resolved. `docs/product/vision.md`'s product
> position is unchanged — this document restates it.
>
> **Jurisdiction, decided at increment 17 (ADR-0025 D-N).** Neither document is
> retired or merged. This document owns **product direction**, the deferral
> ledger (§7), and the destination (§6); the architecture document owns the
> **structural read** — runtime topology, the application boundary, target source
> organization, telemetry conventions, the consumer boundary, and the
> safety/privacy boundaries. Where the two overlap, **this document governs and
> the architecture document stops restating it.**
>
> **§6's destination, "Flow 1", is built.** Step 1 (delegation) landed in
> increment 17 (ADR-0025), step 2 (GitHub intake, polling only) in increment 20
> (ADR-0028), step 3 (the candidate branch and the pull request) in increment 21
> (ADR-0029), and step 4 (continuous operation, where C3 landed) in increment 22
> (ADR-0030) — each as its own increment and its own ADR, on the owner's explicit
> product decisions of 2026-07-27 and 2026-07-28, which is exactly what §7 says an
> owner-fireable trigger is. Each landed the **minimal form §6 describes and
> nothing else**; the machinery halves of entries 2 and 6 keep their own observed
> triggers, and nothing was removed from the deferral ledger. What remains fired
> and unbuilt is entry 12, the runtime-backed Studio.

- **Status:** Review Draft — proposed simplicity baseline; direction, not an authorization.
- **Entered this repository:** increment 15, 2026-07-26 (ADR-0023 D-E). The reference
  catalog it names now lives at `docs/reference/continuity-refactor-spec.md`.
- **Date:** 2026-07-26
- **Continuity baseline:** `cae26ff` (increments 1–14, `pnpm verify` green)
- **Relationship to `continuity-refactor-spec.md`:** that document is **demoted to a
  reference catalog**. It is not the plan of record. It is consulted only when a trigger
  in the deferral ledger (§7) fires, and then only for the mechanism whose trigger fired.
  One section is exempt and standing: §16.2's baseline-hazard table is a read of the
  _shipped_ code, tied to no trigger, and it is where several of the course corrections
  in §5 came from. It stays on the desk (see the standing exception at the end of §5).
- **Relationship to the increment loop:** the loop continues on the current baseline.
  This document describes the mature shape the increments are already converging on; it
  authorizes no new program and no rewrite.

Method note: this document was produced under an explicit anti-ratchet rule — credit
only for removals that survive scrutiny, none for new risks or new concepts. No concept
in §3 or §4 is new; every one exists in the shipped implementation today. Every claim in
§4 was re-verified line by line against the baseline code, and wherever §4 described a
better product than the one that exists, §4 was corrected to the code and the difference
moved to §5, where it has to pay for itself like every other change.

---

## 1. The product, and the five rules

> Trackers coordinate what teams _want_ to do. Continuity records what was _accepted_,
> what was _authorized_, what _actually ran_, and *why the result is (or is not)
> verified.

Five invariants are identity, not features. Every mechanism below exists to hold one of
them, and nothing below is allowed to exist for any other reason:

1. **The accepted record is append-only.** Facts are added, never rewritten.
2. **Observation is not authority.** A signal, label, model answer, or agent report can
   propose; it can never authorize or complete anything.
3. **Execution success is not verification.** An exit code 0 and a cheerful "done!" are
   observations. Only independently run Checks verify.
4. **What was reviewed is what runs.** Exact content is pinned by digest, and drift from
   it is refused, not absorbed.
5. **Failure is recorded, never erased.** A failed run stays in history; you plan a new
   one.

## 2. The scale this is built for

Continuity has one user (the owner) and two consumers (itself and Nestfolio, both his).
Every mechanism in the core is justified against that reality plus, at most, the first
five real users. Nothing in the core defends against teams, attackers, second machines,
stale clones, or hostile agents — those threats have named triggers in §7 and a
reference catalog to consult when a trigger fires. The question the core answers is
never "could this go wrong?" It is "has this hurt in 14 increments, or will its absence
demonstrably hurt the first five users?"

## 3. The eight nouns

A generic developer must learn exactly these. (The refactor spec needed sixteen;
§8 shows where they went.)

| Noun          | Meaning                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| **Case**      | A unit of work: an accepted goal with explicit completion conditions                                   |
| **Signal**    | Something observed (a note, an external event, a human-performed act). Information, never permission   |
| **Decision**  | A recorded approval by the owner, naming exactly what it approves                                      |
| **Procedure** | The typed, ordered recipe of steps a run executes; accepted by digest                                  |
| **Run**       | One execution attempt of a Procedure for a Case                                                        |
| **Check**     | An independent verification with a recorded result                                                     |
| **Proof**     | The content-addressed evidence a Check result cites: what the Check read, bound by digest              |
| **Profile**   | A project's accepted configuration: which Procedures, Checks, and bindings this repository has adopted |

That is the whole ontology of the core. Everything else in the product is a query over
these, a file on disk, or a CLI command.

The ledger is deliberately _not_ on that list, though the owner sees it and commits it.
It is where accepted facts are kept — a mechanism, described in §4.1, which the
operating contract's public vocabulary keeps behind progressive disclosure alongside
adapter, projection and trace. Proof takes the slot instead, because invariants 3 and 6
are stated in terms of it: a Check that verifies nothing you can point at is a claim,
not a verification. §6's destination adds a small number of supporting records on top of
these eight; they are named where they enter and none of them becomes a destination.

## 4. How the core works

### 4.1 State: one append-only file

The ledger is `.continuity/ledger/events.jsonl` in the consumer's repository — one JSON
event per line, appended atomically, never edited. Reads replay the file into memory.
There is no database, no daemon-owned state repository, and no projection store.

Durability and history come from Git the way developers already use Git: the **owner**
commits the ledger when they choose to. The runtime never commits **the ledger, and never
commits in the consumer's repository**, so the charge that "the runtime authors source
commits" does not apply — increment 14 proved the model:
committed ledger revisions form a byte-prefix chain across git history (ADR-0022), so
every committed revision is a verifiable recovery point, and a corrupt tail can be
diagnosed against the last committed prefix. A corrupt line anywhere but the tail fails
the read closed rather than being repaired — a product refusal, shipped, and not to be
confused with the five refusal modes of the opt-in real-consumer runner, which guard a
harness and not the ledger. The one piece the mechanism still lacks is a size bound on
the file; it is small, it is not built, and entry 1's replay budget is where it earns
its way in.

This protects invariant 1 at this scale. Fourteen increments, two consumers, six real
Nestfolio runs, and forty-plus byte-identical foreign-file verifications have not
produced one lost or corrupted fact.

### 4.2 Process model: short-lived commands, one foreground command, and two locks

Every Continuity command but one starts, does one thing, appends facts, and exits.

**One command now outlives its own act, and it is worth saying exactly which and
exactly how much** (increment 25, ADR-0033). `continuity studio --serve` binds a
loopback socket on a random port, serves the page and one act, and runs until the
person running it stops it. What that changes is smaller than it sounds, and what
it does not change is the part that mattered:

- **nothing detaches.** It is a foreground process, in a terminal a person can
  see, and it dies with that terminal. There is no daemon, no detach, no pid file
  for it, no restart, no timer, and nothing installed anywhere;
- **no step executes while the writer lock is held.** The served surface holds no
  lock while idle and takes the writer lock only for the one transition it can
  record, exactly as every short command does since C3;
- **every mutation is still one short transition.** The one act it can record —
  the Decision that accepts a Case — is a pure ledger append. No request holds
  long work, because there is nothing else the server can do;
- **a Run still executes synchronously inside the invocation that started it**,
  and there is still no supervisor daemon, no queue, no lease, no fencing epoch,
  and no heartbeat.

What changed at §6 step 4 (increment 22, ADR-0030, and it is where C3 landed) is when the
writer lock is held. It is now taken **per transition**: a run opens a short write
session for `run.started`, one for each recorded step, one for the transition that ends
it, and holds nothing in between. **No step executes while it is held** — no child
process, no network request, no model call — so **a long run no longer blocks a short
command**. Recording a Signal while your own run executes is an ordinary thing to do, and
it was not before.

That release needed evidence to stay sound, because the interruption rule used to read "a
run left pending while nobody holds the lock belonged to a process that is gone". The
evidence is a **run lock**: the same PID file mechanism in a second instance, held by a
run for its whole duration, probed with `kill(pid, 0)`, reclaimed loudly when its holder
is gone. A run is recorded as interrupted when it is pending **and no live run lock
exists**, and the same lock is what keeps **one run at a time** — a second `run start`
refuses at exit 3, naming a run rather than a command. Both files live in
`.continuity/lock/`, under the one ignore pattern that was already there.

It is a PID file and not a lease: no renewal, no fence, no expiry, and no second writer to
coordinate with. One human, one machine, one run at a time. What this does **not** buy is
concurrent runs, which stay refused (§7 entry 2's machinery half).

**An interrupted run stays interrupted, and a continuation is a new run naming it**
(increment 26, ADR-0034). `run.interrupted` is terminal and nothing reopens it: `continuity
run start --resume <run-id>` opens a **new** run, with its own id and its own attempt
number, carrying `resumes_run_id`. That is not the smaller choice — it is the only
representation in which every record already written stays true about when its attempt
ended, who ran it, and which revision it ran against. Continuing under one id would need
an execution epoch, a fencing epoch, leases and a supervisor, which is entry 2's machinery
half with its trigger unfired; the catalog's own fallback is a new run linked to its
predecessor, and that is what this is.

### 4.3 Authority: three approvals, and what actually binds them

**Until increment 29 this section opened "two approvals exist" and listed two. There
are three**, and the omission was structural rather than cosmetic (ADR-0037 D-C):
the document that says what this product's approvals are did not list the approval
invariant 8 is about, and that is a plausible reason its change half stayed
unexercised for four increments while everything around it was proved twice on real
repositories. Nothing below is deleted; the third joins the list.

It is worth being exact about what carries the binding, because it is not the
Decision record:

- **Accepting a Case** — `case open --from` copies the reviewed proposal's content into
  the ledger at `case.opened`, and `case accept` records a `case-acceptance` Decision
  naming that Case. The Case's content is immutable by _append_, not by digest: the
  proposal is not digest-pinned (`cases.ts` says so in as many words), and the Decision
  names a target, not a digest. There is no separate CaseSpecRevision object and no
  proposal chain — a revised proposal opens a new Case. (Superseding acceptance does
  exist and is worth keeping, but it is the **Profile's**, from increment 8, not the
  Case's.)
- **Authorizing a run** — the per-run Case Decision (increment 13: the runner performs
  no other act). What is pinned by digest is pinned at _load_ time, by three separate
  mechanisms: the Profile refuses to load unless its bytes still match the digest its
  acceptance event recorded; an accepted Procedure refuses to load unless its file's
  bytes still match; and the Run record writes the Procedure and Check digests it
  resolved, so the attempt stays explainable after the definitions move. Drift is
  refused at each of the three.
- **Accepting a Project Profile** — invariant 8's _reviewed_, shipped since increment 1
  and superseding since increment 8, with its own Decision kind (`profile-change`), its
  own validated reason code, and its own supersession by id. What binds it: the Profile
  refuses to load unless its bytes still hash to the digest its acceptance event
  recorded, and since C6's second half (ADR-0024 D-F) the acceptance event carries the
  Profile's **own canonical bytes**, so every superseded version stays reconstructible
  from the record forever. A rescan proposes and a person accepts; nothing in the
  product can accept one, and no executor accepts an artefact of any kind.

**And a Profile holds two kinds of thing that look identical on screen** (increment 29,
ADR-0037 D-B). Its **facts** are what the deterministic scan **read** in the project's
own declaration — nothing at Run time ever reads one — so a fact is a **record** of what
the declaration held when a person accepted it. Its **bound commands** are what a Run
**executes**: `startRunCommand` resolves every `command_ref` and `worker_ref` against
the currently accepted Profile at the moment the Run starts, so a binding is
**authority**. The consequence is load-bearing and is not a defect: **a project may
change what a bound command does without any Continuity review at all**, because
`profile.json`'s bytes did not move, the binding is checked by **name**, and the
executor runs `spec.argv`. And because a bound command is named by an
**already-accepted** Procedure and resolved late, accepting a **binding** diff changes
what that Procedure will execute without it being re-reviewed. The rescan is the only
thing that ever notices any of this, and only when a human asks — which is why the
review says which register moved and what accepting it does (wording rule 18), and why
it never says that a fact is stale: re-reading the declaration **is** the rescan.

**From increment 35 a binding may also carry a reviewed model** (ADR-0058 D-A). A bound
command used as a delegated worker may declare a Model Catalog **tier**, an effort, and
the one-line reason the person who bound it chose them; the runner supplies the tier's
concrete model id and the effort to the invocation through two named environment
variables and composes no argv from either, so the core still never branches on a
catalog id and the mapping to a command line stays the consumer's own script. It is a
**binding** and not a fact, which is why wording rule 18 needed nothing new to cover it.
The role-named `test` binding may never carry one, and neither may a binding an accepted
Procedure runs as a `command_ref` — so a binding that declares a model can only ever be
a worker. **What the record then says is what was asked for.** Continuity is not the
caller of that model, the worker calls its own on its own account, nothing it prints is
ever read back, and no record anywhere says what it ran on — which is weaker than an
externally answered inference step, and wording rule 19 is what keeps every surface
honest about the difference.

From increment 21 a Case acceptance may also **name an effect it authorizes**: a second
entry in the Decision's existing `scope` array, `publish:github:<owner>/<repo>`, entered
only by a human typing `case accept --may-publish` (ADR-0029 D-B). It is not a new field
and not a new record — §3 already defines a Decision as an approval naming exactly what it
approves, and `scope` is where that name goes. It does **not** fire entry 3: that trigger
is about re-deriving _what the approver saw_, which is unchanged and still pinned by
digest at every load; this is a different fact — _what the approval permits_ — and it lands
in the field built to hold it.

**That grant authorizes exactly one published candidate** (increment 22, ADR-0030 D-H).
It is **derived, not stored**: a grant is spent once the ledger records a publish step
citing that Decision whose _observed_ remote ref sha is non-null — observed, not
attempted, because a push the provider never confirmed consumed nothing. No field, no
event, no record and no noun was added for it; it is reconstructed exactly as the digest
bindings above are. On every ordinary path the bound was already structural (publishing
satisfies the completion conditions, which completes the Case, and no run starts on a Case
that is not open); what the derivation closes is the one interleaving that escaped it — a
run that published and was then interrupted. A human notices that. A timer does not, which
is why the bound is the product's rather than the operator's.

**A grant is not a destination, and from increment 36 the same preflight says so**
(ADR-0059). Before anything is spent it also asks whether the provider holds a ref at the
base branch this Run would open its candidate against, and refuses at exit 2 when it does
not — no worker run, nothing appended, nothing written to the provider. It is a refusal
and nothing more: **it grants nothing and removes nothing**, every Run still needs its
Decision, and a publishing Run still needs two independent human acts of which neither is
sufficient. And it is asymmetric on purpose — it refuses on **absence** and asserts nothing
on **presence**, because a ref that is there is not a claim that the pull request will
open, and no read from outside can make it one.

So invariant 4 holds today — but it holds because the loaders recompute, not because the
authorization record says what it authorized. That residue is real, and it is entry 3's
trigger: a Decision carrying its digest set would make the binding structural instead of
reconstructed. It is one field, and it is deliberately not taken yet — at one owner
reviewing his own plan the reconstruction has never been ambiguous, and the anti-ratchet
rule gives no credit for adding a mechanism before it has been needed.

There is no RunPlan record and no ReviewPackage record. The digests the loaders
recompute _are_ the plan; the review is a plain rendering of them and their content. One
owner reviewing his own plan does not need a canonical server-generated review artifact
to protect him from a UI assembling a misleading summary — there is no server and no
second party.

### 4.4 Runs and agents

A Procedure's steps are typed: commands, agent steps, checks. An `agent` step today is
one bounded, structured model answer — that is all that has ever run, and it stays that
way in the core. When the first real delegated coding-agent run arrives (a named
trigger, §7 entry 4), it runs in a standalone clone of the repository — honestly
labeled **workspace isolation, not a security boundary** — with no credentials
deliberately injected, and its exit is recorded as an observation. The product never
claims containment it does not enforce; the claim ships when enforcement does.

A run's recorded status today is one enum — `running | complete | failed | interrupted`
— which mixes lifecycle with execution outcome, while verification lives on the Case: a
run whose Check failed still _completes_, and the Case is `blocked`. So "the agent
finished but verification failed" is already representable, as two records rather than
as two facts on the Run. That representability is the insight worth keeping from the
refactor spec's three-axis design; carrying an **execution outcome** (succeeded, failed,
interrupted) and a **verification outcome** (pending, passed, failed) as separate fields
on the Run, with lifecycle derived, is a schema change rather than a naming, and it
rides C2. What the core deletes outright is the `unknown`/`inconclusive`/reconciliation
vocabulary: a synchronous runner observes its own child, and a crash is `interrupted`
with the human present. That deletion has now survived a third re-examination, at the
moment resume arrived (§8). **`interrupted` stays terminal after increment 26**: a
continuation does not reopen it, and the record therefore never has to say what a run was
doing when it died — every step whose transition is missing is redone, and every step kind
that is redone is one a fresh attempt redoes anyway.

### 4.5 Verification

Checks are run by the runner against pinned commands, never by the agent whose work is
being checked — and at this scale that independence is **structural rather than
recorded**: the CheckResult schema offers no path by which anything but the runner's own
evaluator can produce a result, so there is no producer field because there is no second
possible producer. That stops being true the day a delegated worker can submit
observations of its own, which is exactly why entry 4 carries producer identity with it
rather than leaving it to be retrofitted. Each result binds two things by digest: the
Check _definition_ it evaluated, and — through its Proof references — the exact evidence
it read. What it does
not bind is the state of the tree that evidence describes; that is C4, and until it
lands "verified" is bound to a moment rather than to a revision. Structural
independence plus those two bindings are the whole assurance model at this scale; the
six-dimension assurance profile is deferred behind a dispute that has never happened
(§7 entry 14). Execution success completing a Case is already structurally impossible in
the shipped chain: the engine reaches `case.completed` only through Check results, never
through an exit code.

**What a Check may read, stated rather than left to the schema** (increment 27, ADR-0035).
A Check reads one of three things, named by its `evidence_source`: a **command's stdout**,
an **inference step's recorded answer**, and — from this increment — **the runner's own
observation of what a delegated worker changed**, which is the change list Continuity
computed itself with bounded read-only git commands after the worker exited. It never
reads what the worker said about its own work; a boundary guard holds that, because until
this increment nothing in the product _could_ read it. And the limit belongs beside the
capability: **no Check reads the content of a change.** The scope Check reads where a
change landed, and a change that touches exactly the declared paths with entirely the
wrong content passes it. Substance is judged by a declared condition a human wrote, and by
nothing else.

**Nor is a verification ever carried across a continuation** (increment 26, ADR-0034). A
resumed run completes a Case only through Checks **it** ran itself, against the report it
holds — carrying a recorded Check result forward is refused permanently rather than
deferred, because it is invariant 6 negated: a Case would complete on evidence read by a
process that died. The one thing a continuation does carry, a recorded answer, is
therefore checked against the redone command's report, so a carried answer that no longer
holds up fails its Check exactly as an invented one would. The revision a resumed run
records is **its own**, read fresh; the run it continues keeps the one it recorded, and no
surface compares them — wording rule 3 stands.

### 4.6 External effects: two, named before the run

Continuity performs **exactly two external writes**: it creates a candidate branch, and it
opens a pull request. Both happen only inside a Run, only from a reviewed Procedure that
declares a publish step, and only under a per-run Decision that named them in words
**before** the Run — _may publish a candidate branch and open a pull request; may not
merge_ (§6 step 3, increment 21, ADR-0029). Everything else a provider offers stays the
human's: merging, closing, commenting, labelling, deleting a branch. Those are not
disabled, they are absent — the publication port declares the two operations and there is
nowhere for a third, and a boundary guard refuses one being written in any tracked source.
Merging in particular stays human, on the provider, always.

**One human act, one published candidate** (increment 22, ADR-0030 D-H). The grant is
spent by the first candidate the provider confirms it holds, and a further publish needs
a new `case accept --may-publish`. That bound is what makes the effect safe to reach from
an unattended caller: however often a schedule fires the line, Continuity publishes once
per act of approval. The number of _runs_ a schedule may start is the operator's business
and is bounded by nothing here (§9).

**And it has now been reached from one, once** (increment 30, ADR-0038). Until then the
sentence above described a bound built for a caller that did not exist: every Run in every
ledger had been started by a person at a keyboard. On 2026-07-30 a line in the operator's
own `launchd` started a delegated Run on a real repository with nobody present, and fired
again afterwards. The bound was **observed rather than argued** — the second firing of the
same line refused at exit 3 while the work executed, and the firing after it refused at
exit 2 with the grant already spent, having recorded nothing and having written to the
provider not at all. One thing that observation corrected, because the order was the
opposite of what the design expected: the **spent-grant** refusal comes first, not the
completed-Case one, since the publish preflight runs from a lockless read before the
transition that would consult the Case's lifecycle. Both are exit 2 and both record
nothing; which one a person reads is what changes.

Everything Continuity does **not** perform is still the human's, and Continuity records
that it happened, as Signals and facts — which is what every Nestfolio adoption commit
was, and what a merge will be. **"Will be" is doing real work in that sentence, and
increment 24 made it exact:** a merge is a human act which a human may **choose** to
record as a Signal, by hand. Nothing in the product observes one. See §6 step 3 and §7
entry 19.

**Both external writes have now been performed for real twice, on two days** — 2026-07-28
(increment 24, ADR-0032) and 2026-07-29 (increment 27, ADR-0035). Until the first of them
this section described a capability that had only ever run against a fixture provider on the
developer's own machine. What the real acts prove is bounded and worth stating: two candidate
branches and two pull requests, on **one** repository, from **one** machine, with **one**
credential — each under one human Decision that named the effect in words before the Run.
They prove nothing about a second consumer, a second machine, or a failure mode that did not
occur. **And one more thing the first did not prove, found by increment 27 and recorded here
rather than by rewriting ADR-0032:** the fourteen completion conditions that Case completed
on were assertions of a suite the Brief required to _"still pass unchanged"_, so they were
green before the worker started. The act was real and the record is accurate; what the Checks
decided was not affected by the change that was published.

**What Continuity publishes and what a provider shows are two different objects, and
increment 28 made the product say so** (ADR-0036). What it **publishes** is a branch whose
only commit carries the verified tree on the verified base: the candidate commit is built
with the observed index tree and the recorded `base_revision` as its only parent, so the
branch carries exactly one commit that revision does not, whatever the worker did to the
clone's own history. What a provider **shows** is a diff against a base branch, and the two
coincide only when the base branch already contains that revision. So Continuity now reads
the base branch's own sha at the moment of publishing — a fourth **read**; the write surface
is still exactly two operations — asks one bounded read-only git question in the consumer's
own repository, records all three facts, and says on every surface how many commits travelled
with the candidate that **no Check judged**. It **refuses nothing**: counting them is not
checking them, they are still published, and the only cure is the operator's own push of
their own base branch, which the product will not perform. Where the relationship cannot be
determined it says so and names the one read-only command a person can run, rather than a
number it guessed. What it never states is what a provider's page will display: a pull request
pins its own comparison point when it is opened, and modelling somebody else's rendering
rules would be claiming more than was observed.

There is still no Effect Broker, no outbox, and no capability-grant vocabulary. What
replaces the outbox is stated rather than skipped: the reviewed Procedure, the Decision's
grant and `run.started` make the intent durable before the act, and the candidate ref is a
pure function of the Run id — so a crash between the push and the record leaves the ledger
already naming what to look for. And publication **reconciles** (ADR-0047): the record
names the candidate's ref _and commit_ before the first provider write, the publish arm
observes what the provider already holds before it acts, both provider writes are
conditional on that observation, and the grant's reservation is **derived from the record
and stored nowhere** — the preflight also asks the provider about every prior candidate of
the Case, so a fresh Run under a grant whose prior candidate the provider still holds is
refused before anything is pushed. The broker _apparatus_ keeps its own observed trigger
(§7 entry 6).

**Two credentials, two powers, named apart.** The **push carries no Continuity credential
at all**: git authenticates the way the operator already pushes, and every credential
Continuity itself reads is stripped from every git child's environment. The **pull
request** reads `CONTINUITY_GITHUB_PUBLISH_TOKEN` and nothing else — no `GITHUB_TOKEN`
fallback, because inside a CI runner that name is an ambient write token, and no
`CONTINUITY_GITHUB_TOKEN` either, because one variable for both powers would hand the
read-only poll a credential that can write.

The credential rule arrived earlier than this section expected — at **§6 step 2**, not
step 3, because reading a tracker needs one too (increment 20, ADR-0028). What is true
now: **Continuity _stores_ no credential**, and reads one from the environment at the
moment of use, in a composition root only. The rule that came with it is the one line
this section always promised — the owner's credentials live where the OS keeps them, and
never enter the ledger, the Profile, logs, prompts, or any agent's environment — and it
is now enforced rather than described: the product refuses a reviewed `env_allowlist`
naming a credential it reads, because a command's environment is built from that list and
the list is therefore the only door. Three boundary guards keep the other halves: only the
named composition roots read a credential variable, no tracked file or committed record
hands one to a bound command, and no tracked source can merge, close, delete, comment, or
force a push.

### 4.7 Signals, with one tracker

A Signal is recorded by a human (an observation, an external event worth keeping,
deduplicated since increment 14) **or read from a tracker by `continuity poll`**
(increment 20, ADR-0028). A poll reads one repository's open issues by their immutable
node ids through one bounded authenticated request, records each as a Signal through the
same Signal Gateway `continuity signal submit` uses, and proposes — deterministically,
and never more than that. A Signal is still an **ask**: polled or typed, it carries no
mutation authority, and the module the poll is implemented in cannot reach anything that
opens, accepts, or authorizes.

**One thing the poll does deliberately, and it is the reason §7 entry 19 exists:** the
REST issues endpoint returns pull requests as issues, and the source **skips every entry
carrying `pull_request`** — a pull request is not an ask — counting them and naming the
count in the readout. So Continuity's own published candidate is never read back as a
Signal, and neither is a merge. That is correct behaviour for a front door and it is also
the reason the loop's last link does not close itself (§6 step 3, ADR-0032 D-L).

**A poll that finds nothing new is not a no-op, and until increment 30 nobody had said
so** (ADR-0038 D-E). Each observed ask goes through the Signal Gateway in its **own** write
session; an ask the ledger already holds is **remembered**, and remembering appends a
`signal.deduplicated` event. So a poll of an unchanged tracker with _N_ open issues exits
0, reports "recorded 0, remembered _N_", and appends **_N_ events in _N_ transitions**,
replaying the ledger once per ask — every time it fires, into a file with no size bound
(§4.1). Nothing about that is changed: the event is a fact, an ask was observed again, and
it is what makes deduplication auditable rather than silent. What changed is that the cost
is now stated, here and in the README, because **an operator choosing an interval is
choosing a growth rate** (§9). §7 entries 1 and 18 already carry the triggers, with
numbers; measured on real history in increment 30, neither fired.

What still does not exist: no webhook, no inbox, no delivery receipt, no cursor, no
high-water mark, no second page, and no timer **in the product** (§7 entry 8, and §6 step
4). A poll is a command — typed by a person, or started by a line the operator wrote in
their own scheduler, which Continuity does not install, read, or know about. Continuity
does not author a definition of done from an issue's prose and never will — the ask comes
from the tracker, the completion conditions come from a person.

### 4.8 The surfaces: two, and both act — at different altitudes

The CLI is the surface that acts at **every** altitude: propose, accept, decide, run,
rescan, capture, state queries. Every act this product performs is available there, and
most of them are available nowhere else.

Since increment 23 (ADR-0031) there is a second surface. `continuity studio` writes one
self-contained HTML file — every byte of markup, style, script and data inlined — and a
person opens it over `file://`. It shows the project's Signals, Cases, Runs, Decisions
and Check results through the same application queries the CLI uses. Because every fact
is in the ledger, a derived "needs your judgment" listing is a query, not a store — it
adds no noun, and Studio renders it as a count over Cases and Runs rather than as a
destination.

**Since increment 25 (ADR-0033) that surface can also act, and the whole of the design
is what it may not do.** `continuity studio --serve` serves the same page and the acts
the record itself proposes — one at first, seven since increments 32 through 34
(ADR-0055, ADR-0056, ADR-0057): the Decision that accepts a Case, a Procedure, a Brief
or a Profile; the opening of a Case from a committed proposal; the recording of a
committed Signal envelope the ledger has not captured; and the start of a Run whose
complete line the record proposes and whose plan performs no provider write, which then
proceeds in the serving process — the first work that outlives the request that started
it. Invariant 4's floor did not move — a person still names the target and still names
why; what changed is the input device — and starting a Run grants nothing: it is work
under a Decision already recorded. What the browser may **never** do is grant a publish,
start or continue any Run whose plan would publish, name a Procedure no committed
proposal named, select a binding, or reach a provider. Where the record shows one of
those awaiting a person, the page still prints the CLI line and says why it is a line
rather than a control. (Until increment 37 the third of those read "name the Procedure of
a first Run". A Case's committed proposal may now name it, so what the browser may never
do is **originate** that choice — which is what the clause always meant, ADR-0060 D-A.)

**Selecting a binding is on that list for a different reason from the rest of it, and
increment 38 wrote the reason down** (ADR-0061). The other clauses are about reaching
outside this machine; this one is about where an intention comes from. The rule, in one
sentence: **the record proposes the act, and the page chooses within it from a set the
payload carried** — both halves, or the page originates. A rescan that proposes no change
proposes no change, and a "rebind" control beside it would be the derivation inventing
work. So the timeout, the output bound, the environment list and a worker's justification
are refused **permanently and with no trigger** — no state of the record ever forces a
particular number, list or sentence — and the script and tier selections, which a closed
set really could offer, are cut with a trigger that has **not fired**: _the first operator
who must rebind a binding the project's declaration no longer declares, without a
terminal._ What the page **does** do about that state, since increment 38, is say it: a
deterministic rescan that **refuses** is a diff, and the page shows the refusal verbatim
and prints the line whose blank it may not fill.

**The sentence this section carried until increment 25 — _"There is no HTTP server, so
there is no local-web-auth problem to solve"_ — is no longer true, and what replaces it
is not a retraction but a narrower claim.** There is now a server. It exists only while
a person is running one command in a terminal they can see; it binds loopback on a
random port, serves **nine exact routes**, reads no path from any request, writes no
file, and dies with the process. **The OS user boundary is still the security model**,
and nothing in the machinery below claims otherwise: it does not identify a person, and
anything already running as the operator can still read the record.

What the server adds is exactly **one path that did not exist** — a web page the
operator visits can send it a request, because every page a browser loads can reach
`http://127.0.0.1:<port>`. Five independent refusals answer that path, each sufficient
alone: a one-time bootstrap token held in memory and spent on first use; a session
cookie the browser will not send cross-site (`HttpOnly; SameSite=Strict`); an exact
`Origin` and an exact `Host`, which is the DNS-rebinding refusal stated as one rule; a
required `Sec-Fetch-Site: same-origin`; and a CSRF token echoed from the page. Two
absences carry as much: **no CORS header is ever emitted**, on any route, so nothing can
read a response cross-origin or enumerate the port; and a restrictive
Content-Security-Policy admits the page's own script and style by hash and permits no
origin at all.

**And one structural bound is worth more than all of them:** the browser can only send
an act the record itself already proposed, and the server re-derives that fact from a
freshly replayed ledger before recording anything. A boundary guard makes it a property
of the code — the served module's imports are an allowlist, it never names a permission
to publish, and since increment 34 the run capability it is handed has no publication
member at all, so what a page-started Run can never do is publish (ADR-0057 D-C). The
costs are stated in §9.

The file mode is unchanged and is still a file: nothing listens, and it is readable by
exactly what can already read the ledger.

The Stage-0 fixture Studio was **retired** with this change (ADR-0031 D-I): it simulated
transitions the runtime cannot produce and formed a second product model. There is one
Studio, and it renders real records.

### 4.9 The core is already built

This is the load-bearing claim of this document: **the mature simple Continuity is not
a redesign of the increments — it is the increments, named.** Digest-pinned Procedures
(inc 5), reviewed Case proposals (inc 6), superseding Profile acceptance, drift refusal
and the widening (inc 8) — **proven then on a fixture consumer, and exercised on a real
consumer's real declaration for the first time in increment 29** (ADR-0037), which is
the gap ADR-0016's own wording did not name — tier-based model bindings (inc 9),
real-consumer onboarding
and adoption (inc 10–12), the per-run Case Decision as sole authority and the exit
contract 0/1/2 (inc 12–13), append-only coexistence and the committed-prefix chain
(inc 13–14), capture (inc 14). The refactor spec's genuine insights — acceptance vs.
authorization, execution vs. verification, honest isolation labels — are all present in
minimal form above. What the spec adds beyond this is scaffolding for scale that has not
arrived, and it waits in the catalog behind the triggers below.

**The second surface is the same claim, tested for the first time** (inc 23). The
operating contract has said since Stage 0 that every UI, CLI, HTTP and MCP surface
invokes the same application commands and queries — a sentence nothing could test while
there was one surface. Studio adds no application logic: it consumes one snapshot
assembled from `listSignals`, `listCases`, `listRuns`, `listAcceptedBriefs`,
`inspectSignal`, `inspectCase` and `explainRun`, and a boundary guard refuses a domain
import in its bundle. The views are the queries, rendered.

**And since increment 25 it is tested by a surface that _writes_** (ADR-0033), which is
the half that was never in doubt in prose and never checkable in code. The served
endpoint calls `acceptCaseCommand` — the same application command `continuity case
accept` calls, in the same package, with the publish parameter **absent** rather than
false. There is no new application command, no new application query, and no domain
logic in the server: it is a transport adapter and a composition root, exactly as the
CLI is. What makes that a fact rather than a claim is a test that gives both surfaces
the same project, Case, reason, actor, idempotency key and clock, and asserts the
transition each appends is **byte-identical**.

The claim is that the core is _already built_, not that it is already finished. §4 above
describes the code as it is, including three places where the shape is cruder than the
concept — the Case's content is immutable by append rather than by digest, the Run's
status is one enum, and no record names the tree a Run ran against. §5 is the short,
costed list of what closes them.

---

## 5. Course corrections — conceptual fixes adopted now

Re-reading the refactor's conceptual layer with one instruction in mind — _do not
over-weight how Continuity has been used so far; it is being developed now_ — a small
set of its ideas are not defenses against an absent future at all. They are corrections
of concept, naming, format, or shape that add **zero nouns**, and each one either costs
little only while both consumers are owned and unpushed (C1, C2, C4, C5, C6, C8) or is
a fix to something the shipped code gets wrong today, on the real path, with no
adversary anywhere (C6's first half, C7; and C3, which turned out to be wrong as
stated — see its entry). Each was verified line by line against the
baseline code before being listed; none is speculative, and none is here because it
might one day matter.

**C1. The ledger's atomic unit is the transition, not the event.**
`packages/storage/src/ledger.ts` states "a transition can never be partially applied"
and serializes a multi-event transition into one buffered append — but recovery only
truncates an invalid _final line_, and each event line is independently acceptable. A
torn write can therefore half-apply a transition, exactly the hazard the catalog names
(§6.2, §16.2). Correction: make the persisted unit the transition — one line carries
one transition and its events (or a transition id + count that recovery honors), so
tail-truncation is transition-atomic by construction. This is a one-time format
revision that breaks the committed byte-prefix chain once — which is precisely why it
belongs now, in the last moment when every committed ledger is owned. What that break
costs, and what has to land with it, is C8. **Landed in increment 16 (ADR-0024).**

**C2. Split the Case stage, and the Run's.**
`Case.stage` today is one enum — `proposed | ready | running | complete | blocked`
(generated records) — mixing acceptance, execution, and a dead-end `blocked` state,
with `case.blocked` events emitted by the engine. `Run.status` has the same shape
problem one level down: `running | complete | failed | interrupted` mixes lifecycle with
execution outcome, and verification is inferred from what happened to the Case.
Correction (catalog §8.2 and §8.5, minimal form): on the Case, acceptance
(`proposed | accepted | rejected`) and lifecycle (`open | completed | cancelled`) as
separate facts, with `blocked` demoted to a derived attention reason; on the Run, an
execution outcome and a verification outcome as separate fields, lifecycle derived.
A failed run then leaves the Case open _by schema construction_, making invariant 5
structural instead of behavioral, and "the process finished, the verification did not
pass" becomes one Run's two fields instead of a join the reader has to perform. **Landed in increment 16 (ADR-0024).** `rejected` and `cancelled` deliberately did **not** enter the enums — no
shipped transition can produce either.

**C3. No long work under the writer lock. Landed in increment 22 (ADR-0030).**
`run start` recorded `run.started` durably before executing, but the whole procedure —
model calls, command execution, Check evaluation, the delegated worker, the push — ran
inside one `withWriteSession`, holding the writer lock throughout (`runs.ts`). The obvious
correction — keep the transitions exactly as they are and release the lock between
them — is **wrong as stated**, and increment 15 established why in the code (ADR-0023
D-C): `recordInterruptedRuns` (`context.ts`) treated a Run left pending as proof that a
process is gone, and that inference is sound _only_ because the lock is held for the
whole Run. Release the lock between transitions and a second `continuity` invocation
acquires it, sees a Run that is genuinely executing, and records it as interrupted —
corrupting the record of a live Run, which is worse than the constraint C3 removes.
C3 was therefore **cut** in increment 15 and filed with **entry 4**, and increment 15
pinned the premise instead: a test asserted the writer lock was held across the entire
Run, so whoever later landed C3 would trip a red test rather than silently corrupt a live
Run's record.

**What actually landed, in increment 22, is the correction _plus_ the evidence that makes
it sound.** Each transition takes the writer lock, appends, and gives it back; no step
executes while it is held. A Run holds a **run lock** of its own for its whole duration —
the same PID-file mechanism in a second instance, not a lease — and the interruption rule
gained the clause that was implicit: pending **and no live run lock**. That answers
ADR-0023 D-C's objection rather than ignoring it: the objection was to _persisting_ a pid
on an append-only record, where it outlives the process and can never be removed, not to
pid evidence as such. A lock file has the opposite lifetime. The same lock keeps one Run
at a time, so releasing the writer lock admits no concurrency; entry 2's machinery half
(leases, fences, queues, heartbeats) keeps its own observed trigger and none of it was
built. Increment 15's pin was **replaced by its inverse**, in place, and the replacement
was shown failing against the pre-C3 code before one line of it was made true.

**All eight course corrections are now landed.**

**C4. A Run names the source revision it ran against.**
No persisted record carries a source baseline: `run.schema.json` pins Procedure and
Check digests but not the state of the tree the run targeted, and `check-result.digest`
is the Check _definition_ digest, not the subject. "Verified" is currently bound to a
moment, not to a state. Correction: record the source revision (HEAD commit plus a
dirty flag, or a tree digest) at `run.started`; Check results inherit that subject.
This gives "verified at X; current tree differs" — the catalog's most valuable
Proof idea — a referent, with one field. **Landed in increment 16 (ADR-0024).** The referent landed;
no surface computes or prints the comparison sentence yet.

**Still true after increment 28, and worth saying because it looks close** (ADR-0036 D-H).
A published candidate now names the revision it was built on and how much travelled with it
that no Check judged. That is a statement about **what a reader is being shown** — the same
register as the change list itself — and it is not the comparison sentence above: nothing
compares a recorded revision with a tree as it is now, nothing says a verification has gone
stale, and no surface may turn one into the other. Wording rule 3 gained exactly that clause
and rule 17 was added beside it, and `up to date`, `out of date`, `needs rebase` and `in
sync` are now refused phrases.

**C5. Two renames while words are cheap.**
`signal.accepted` contradicts invariant 2's vocabulary — capture is observation, and
nothing about a Signal is "accepted"; rename to `signal.captured` (catalog §8.6). The
single `agent` executor names what it is not yet; rename to `inference`, reserving
`delegation` for the coding-worker step, so the two risk profiles can never be silently
conflated when entry 4 fires. Both ride the same format revision as C1. **Landed in increment 16 (ADR-0024).** `agent` survives only as a frozen alias, so one digest-pinned artifact keeps
loading; `delegation` is reserved, not defined.

**C6. The accepted Profile is written durably, and is reconstructible.**
`acceptProfileProposal` appends `profile.accepted` carrying the Profile's digest and
_then_ writes `profile.json` with a plain `writeFile` — no temporary file, no rename, no
fsync (`onboarding.ts`, `profile.ts`). The ordering is deliberate and right: product
truth before the configuration it authorizes. The window is not. A crash between the two
leaves an accepted digest that no artifact ever matched, and the next command refuses
with a drift message blaming an edit nobody made — the product accusing the user of the
product's own half-finished write. This is the catalog's dual-write hazard (§6.3, §16.2)
at file scale, and it is reachable today, on one machine, by one user, with no adversary
anywhere. Correction, in two halves: write through a temporary file, fsync, rename —
one function, no format change, landable immediately; and, because a Profile is small,
record its canonical bytes in the acceptance event, so the accepted artifact is
_reconstructible_ from the record instead of merely detectable against it. The second
half is the one that actually closes the window, and it rides C1's format revision.
The first half landed in increment 15 (ADR-0023); **the second landed in increment 16
(ADR-0024)**, together with the completion rule that finishes an interrupted acceptance
from the record that authorized it.

**C7. A timeout terminates the process tree, not the process.**
`command-executor.ts` sends SIGTERM and then SIGKILL to the direct child only. Every
real consumer command is a package script that spawns its own children, so a timeout
today leaves grandchildren running while the record says the command was terminated —
which is not what happened, and invariant 3 is about not saying things that are not what
happened. The catalog names this three times (§9.8, §15.5, §18.6); the core files
process-tree control under entry 4, whose trigger has not fired — but the hazard is on
the _shipped_ path, in every real run against Nestfolio. Correction: spawn detached,
signal the process group, reap. Zero nouns, zero concepts, no format change, and entry 4
needs it regardless.

**C8. The revision's own seam.**
C1, C2, C4, C5 and C6's second half are one format revision, and a format revision to an
append-only file needs its migration stated rather than assumed. Two committed ledgers
exist — this repository's (308 events) and Nestfolio's (~40) — both owned, neither
pushed. Two consequences follow, and both belong to the increment that lands the
revision, not to a later one:

- self-hosting fact eleven (`tools/self-host/records.test.ts`: every committed revision
  of the ledger is a byte-prefix of its successor) cannot hold across the seam. Either
  it is taught the seam — prefix-continuity holds _within_ a format epoch — or it goes
  red the day C1 lands, and a red self-hosting fact is not a detail;
- either the new binary reads v1 lines, or both ledgers are converted once. The honest
  form is the second, done deliberately: the v1 bytes already survive in git history,
  the converted ledger is committed as the next revision by the owner's own hand, and
  the seam is recorded in an ADR that says plainly what the append-only guarantee is
  scoped to and why this epoch ended.

**Landed in increment 16 (ADR-0024).** Both committed ledgers were converted once, by
the owner's hand, each proven value-identical before it was committed; fact eleven was
taught its one seam in the same commit as the conversion that created it; and no v1
read path survives in the runtime — the conversion tool owns the only first-format
parser.

What is _not_ taken from the catalog is its migration programme: no seal record, no
forward-write barrier, no rollback window, no stale-clone quarantine. §8 deletes them and
the deletion stands — they defend a second writer and an unowned clone, neither of which
exists. This is a conversion of two files whose owner is in the room, and being in the
room is precisely the property that expires.

**Considered and rejected: replacing the seeded deterministic IDs.** The catalog charges
that order-sensitive IDs are unsafe (§16.2), but misses that the determinism is
load-bearing: a retried command re-mints identical IDs and lands on the engine's
existing-state guards, which _is_ the idempotency mechanism (`identity.ts`). Replacing
them requires the command-receipt machinery, which is deferred with the supervisor
(§7 entry 2). No change now.

These eight are increment-sized and sequence naturally. C7 and C6's first half are
code-shape changes that need no format at all and landed first, on their own, in
increment 15; C3 was cut there and filed with entry 4. C1, C5
and C6's second half are one format revision; C2 and C4 are schema changes riding it;
C8 is how that revision lands. Everything with a format in it should be done before the
first consumer not owned by us commits a ledger — that event is the deadline that makes
this cheap today and a migration project afterward.

**Increment 16 landed that whole revision — C1, C2, C4, C5, C6b and C8 — as one
increment (ADR-0024), while the deadline was still open.** **Increment 22 landed C3
(ADR-0030)**, the last of the eight — at §6 step 4 rather than with entry 4, because
that is where a caller who is not a person makes the constraint ordinary rather than
theoretical, and it landed with the run lock that makes the correction sound.
**All eight course corrections are landed.**

**A standing exception to the catalog's demotion.** C1, C3, C6 and the rejected
ID change all came from one place: the catalog's baseline-hazard table (§16.2), a
ten-row read of the _shipped_ code. That table is attached to no trigger, so a rule
that consults the catalog only when a trigger fires would guarantee its remaining rows
are never read again — and those rows are the closest thing this project has to a
standing audit of its own foundations. It is therefore exempt: re-read §16.2 whenever
the shipped code near one of its rows changes, and treat what it finds as a candidate in
this C-series, not as a deferred mechanism waiting for permission.

Its rows not yet disposed of, so that none of them is quietly lost: `evidence.ts` accepts
and later reads raw paths (harmless while every path is the runtime's own — revisit when
entry 4 lets a worker name one); `projection.ts` copies whole maps per event (this is
entry 18's replay budget wearing different clothes).

**Both were re-read in increment 25, because that increment gives the product its first
_input surface_ — a socket a request arrives on — and an input surface is exactly the
thing that could turn a path in a record into a path on a filesystem** (ADR-0033 D-N).

- **`evidence.ts` and project paths.** **Stands, and the new surface does not touch it.**
  The served module reads no path from any request: it has nine exact routes, no static
  file tree, no path routing, and no directory served, and **no request value is ever
  joined to a path**. That is asserted twice — a traversal is an address with nothing at
  it, and the module imports neither `node:fs` nor `node:path`, which is the stronger
  statement of the two because it cannot regress by accident. The row keeps entry 1's
  trigger, unchanged;
- **`projection.ts`.** **Stands, and gains a third measurement.** A served page load is
  an ordinary-loop interaction — a person clicking around a page pays the snapshot's cost
  per navigation, where a file paid it once — so it inherits entry 18's five-second
  threshold rather than earning one of its own. See §7 entry 18 and ADR-0033's measured
  baselines.

**Two rows were disposed of in increment 23** (ADR-0031 D-P, D-I). The `--actor` row —
"an unauthenticated display claim, and the product should never call it more" — is
**satisfied**: its own note said the sentence belongs in the CLI's help before a second
surface exists, and increment 23 is that increment. `continuity --help` now says it under
`--actor`, and the second surface repeats the qualification wherever an actor appears.
The fixture-Studio row — "its states do not prove runtime migration; cut over after
canonical API queries" — is **satisfied by the cut-over**: the fixture Studio and the
whole Stage-0 fixture model are deleted, and Studio renders the canonical queries.

Three of its rows were re-read in increment 22, because C3 changed the shipped code
directly beneath them (ADR-0030). Its `context.ts` row ("writer session encloses callback
work") and its `runs.ts` row ("model/commands may run while writer lock is held") name
exactly what C3 fixed, and the fix is the one this document describes rather than the
catalog's — no v2 writer path, no supervisor. Its `lock.ts` row ("PID file is not an
operation lease/fence") is **accepted and deliberately not acted on**: the run lock is a
second PID file and not a lease, said in as many words, and the catalog's own treatment
for that row — "use only to stop the legacy writer during cutover; never translate it
into a live v2 claim" — is migration guidance for a cutover that is not happening. The
row stays on this list, with the supervisor (entry 2), unchanged.

**Those three were re-read again in increment 26 — the increment that gives an
interrupted Run a way to be continued, which is exactly the code beneath them — and all
three stand** (ADR-0034 D-R). `context.ts`'s sweep is what makes "interrupted" an
observation rather than an inference, and a continuation is judged **after** it inside the
same session; `runs.ts` gains the resume path, which runs no model at all for a replayed
step and holds no lock across anything it did not already hold one across; `lock.ts` is
unchanged, and a resumption is refused at exit 3 by the same run lock that refuses a
second Run.

**And one more row was re-read at the one moment it names.** `identity.ts`'s row —
_"deterministic order-sensitive IDs are unsafe after persistent restart"_ — was disposed
of before; increment 26 is the first increment in which "after persistent restart" is a
path the product actually takes, so it was read again there and **stays disposed of**. A
resumed Run mints a fresh seed and a fresh id, exactly as any Run does; the same
idempotency key re-minting the same id is the **retry** path, and that path is the one
ADR-0034 D-K corrected — `alreadyRunResult` now reports a Run's recorded execution and
verification instead of reporting an interrupted Run as a success.

## 6. The destination — Flow 1 in core form

> **Status, 2026-07-28: every owner-fireable trigger on this path is fired, and all four
> steps have landed.** Step 1 (delegation, §7 entry 4) was fired 2026-07-27 and landed in
> increment 17 (ADR-0025); step 2 (GitHub intake, §7 entry 7) was fired 2026-07-28 and
> landed in increment 20 (ADR-0028); step 3 (minimal external effects, §7 entry 6) was
> fired 2026-07-28 and landed in increment 21 (ADR-0029); step 4 (continuous operation,
> §7 entry 2) was fired 2026-07-28 and landed in increment 22 (ADR-0030). Firing a trigger
> admitted the **minimal form described below and nothing else**: the _machinery_ halves of
> entries 2 and 6 keep their own observed triggers, nothing was removed from the deferral
> ledger, and **Flow 1's sentence is now true end to end** — with the last clause still a
> person's: a human merges it, or does not.
>
> **The fourth destination — the runtime-backed Studio (§7 entry 12) — landed in increment
> 23 (ADR-0031)**, and it is not a §6 step: it adds no capability to the loop above, it
> adds a **second surface** over it. What arrived is the minimal form: a read-only
> rendering over the existing application queries, one command (`continuity studio`), and
> one self-contained file a person opens over `file://`. What stayed cut: the local HTTP
> server and its whole authentication apparatus, any write path from the browser, live
> updates of any kind, R8's Attention destination and its seventeen-kind taxonomy,
> federation and health views, and the WCAG gate programme (§7 entry 13, whose trigger has
> not fired). **It added no noun and no record**: a view is a query, and the page is a
> rendering — written outside the ledger, disposable, never read back — in the same class
> as `--format json` output and `--diff-out`'s file. Entry 11 (the authenticated local API)
> **did not fire**, because a generated file is asked nothing; its trigger stood unchanged
> for the day a socket is opened, which is the same day Studio gains a write path.
>
> **That day is increment 25, and it is the fifth destination — the Studio that _acts_
> (§7 entry 11), landed in ADR-0033.** It is not a §6 step either: it adds no capability
> to the loop, it gives the second surface the loop's own human floor. What arrived is the
> minimal form again — `continuity studio --serve`, a foreground command that binds
> loopback on a random port, serves three exact routes, and records **one** act: the
> Decision that accepts a Case the record already shows as awaiting one, through the same
> application command the CLI calls, without a publish grant, ever. What came with it: a
> one-time bootstrap, a `SameSite=Strict` session held in memory, an exact `Origin` and
> `Host`, a `Sec-Fetch-Site` requirement, a CSRF field, a hash-based CSP, the total
> absence of CORS, a sixteenth boundary guard, guard 9's first narrowing, and two more
> wording rules. **What stayed cut, each with its own trigger:** starting a Run from the
> browser, granting a publish from it, accepting a Procedure, Brief or Profile from it,
> recording a Signal from it, a versioned OpenAPI application API, MCP surfaces,
> capability envelopes, a second session, any configurable port or host, and any daemon.
> **What stayed cut with a reason and no trigger: live updates of any kind** — corrected
> here on 2026-08-04 (ADR-0062 D-3), because this sentence listed them among the
> triggers and ADR-0031 D-A cut them under a heading reading _"Cut, each with its
> **reason** recorded"_. ADR-0062 refuses them in three parts and writes **one** trigger,
> for one of the three, for the first time. **It added no noun, no record and no CLI verb**: `--serve` is a
> flag, and the one act is a Decision the product already had.

The catalog's "Flow 1 — from GitHub issue to verified PR" is not a defense, and the
calibration rule must not be allowed to cut it: it is the product's own definition of
done, the loop the one-line product position describes. The §2 question — "has this
hurt in 14 increments?" — correctly filters _defenses_, but it cannot distinguish a
not-yet-needed defense from a not-yet-built product. Four deferral entries are
therefore of a different kind than the rest: their triggers are **owner-fireable
product decisions**, not external pain, and together — each in its simplest form —
they are Flow 1. In build order:

1. **Delegation** (§7 entry 4). The minimal Factory-derived loop already described
   there: a coding agent in a standalone clone, process-tree control (already in hand if
   C7 landed first), a digest-pinned Brief, an independently computed workspace diff on
   handoff, exit as observation, Checks as the only verification. **The workspace diff
   became a second thing in increment 27** (ADR-0035): it is still the observation that
   can make entry 5's trigger fire, which is its main job and is unchanged — and it is now
   also **evidence a Check can judge**, through the one Check whose `evidence_source` is
   the delegation step's recorded change list. A Case may therefore declare a condition
   about where a delegated change landed, and a publishing Run whose scope condition failed
   publishes nothing. **From increment 35 the reviewed binding may name the agent's model
   tier** (ADR-0058): Continuity still chooses no agent, no vendor and no model — the
   Procedure names none of them — but the person who bound the command may declare one,
   and the runner supplies it to the invocation through two named environment variables.
   Nothing verifies what ran, and nothing claims to.

2. **GitHub intake, polling only** (§7 entry 7). A `continuity poll` command reads
   issues by immutable node id, records Signals, and deterministically proposes Cases —
   propose-only, exactly as invariant 2 requires. This is the product's front door: the
   sentence "trackers coordinate what teams want to do" is empty until Continuity can
   see a tracker. No webhook, inbox, or cursor machinery (entry 8 stands); a poll is a
   command like any other. **Landed in increment 20 (ADR-0028).** Propose-only is
   structural rather than policed — the module the poll lives in reaches nothing that
   opens, accepts, or authorizes, and a test asserts a poll's entire ledger footprint is
   signal events. The fingerprint is the immutable node id alone, so a rename or an edit
   is the same ask. The credential rule §4.6 promised for step 3 arrived here instead.

3. **Minimal external effects** (§7 entry 6). After verification the **runner — never
   the agent — pushes the candidate branch and opens the PR** with the owner's
   credentials, recording three facts: intent, act, observed result. The agent never
   holds a token at any point, and the credentials live where the OS keeps them, never
   in the ledger, the Profile, logs, prompts, or any agent's environment (§4.6). The
   authority for the push is not new and is not unattended: it is the **same per-run
   Decision that authorized the run**, shown at review in those words — _may publish a
   candidate branch and open a pull request; may not merge_ — so the human floor stays
   where invariant 2 and the operating contract put it, before the run rather than after
   it. Saying that explicitly is the whole safeguard: a push that inherited its
   permission from "the Checks passed" would be execution success granting authority,
   which is the one thing this product exists to refuse. That is the Effect Broker's
   conceptual kernel at zero machinery cost — "agent requests, runner performs" — and it
   is what makes the unenforced-sandbox label (entry 5) tolerable inside Flow 1. Outbox,
   reconciliation, and capability grants stay in the catalog. The merge stays human, on
   GitHub, always. **Corrected in increment 24 (ADR-0032 D-L): this bullet used to say
   that the merge — and Continuity's own branch and pull request — are later _observed_
   by the next poll as Signals. That is false as shipped**, and it was false when it was
   written. The GitHub issues source skips every entry carrying `pull_request`, by design
   and in as many words — a pull request is not an ask — so Continuity's own pull request
   is never recorded as a Signal, and neither is a merge: nothing in the product observes
   one. What is true is that the merge is a **human act which a human may record as a
   Signal**, exactly as every Nestfolio adoption commit was recorded. The loop's last link
   does not close itself, and the mechanism that would close it is a new deferral entry
   with its own trigger (§7 entry 19). **Landed in increment 21 (ADR-0029).** The
   authority is structural rather than narrated: the grant is a second entry in the
   Decision's existing `scope`, entered only by a human typing `case accept
--may-publish`, and a Run whose Procedure publishes and whose Decision does not grant
   it refuses **before the worker runs**. Two independent human acts are required and
   neither is sufficient — a human accepted a Procedure that publishes, and a human
   granted this Case's Decision the permission. `mutating` became a derived fact rather
   than a claim, and observe mode learned exactly one exception. What is published is what
   was verified, by construction: the candidate commit is made at the moment the diff is
   observed, and the record binds it to that diff by digest. **True of the branch, and not
   of the diff a provider renders against a base branch it chose** (increment 28, ADR-0036).
   Increment 28 made the first half **stronger**: the candidate commit is built with the
   observed index tree and the recorded `base_revision` as its **only** parent, so the
   published branch carries exactly one commit that revision does not — whatever the worker
   did to the clone's own history, and so a worker's own commit messages and chosen author
   names never travel to a provider under Continuity's name. And it made the second half
   **visible**: Continuity reads what the base branch held at the moment of publishing,
   counts what came along that no Check judged, and says so on every surface — while
   refusing nothing and never predicting what a provider's page will list. **One thing it
   does refuse, since increment 36** (ADR-0059): a base branch the provider does not hold
   at all. It is asked **before anything is spent**, so a Run whose pull request would have
   no base refuses at exit 2 with no worker run and nothing written to the provider, and it
   is asked again one line before the pull request, where an absent base means none is
   attempted. **It refuses on absence and asserts nothing on presence** — a ref that is
   there says only that a ref is there, and whether a credential may open a pull request
   stays a gap no read from outside can close. Whether the base branch is _behind_ stays
   refused, with no trigger: that fires on ordinary use, and this fires only on a road that
   is closed. "May not merge" is a fact
   about the code — the publication port declares the two write operations and a boundary
   guard refuses a third being written. What stayed cut: outbox, reconciliation,
   capability grants, retries, a publication noun, and any configurability of the effect.

4. **Continuous operation** (§7 entry 2). When intake and runs should happen while
   nobody is typing, the same commands run on a timer — cron/launchd first. A small
   resident process after that is **packaging, not architecture**: course-correction C3
   moves every long-running thing outside the writer lock, so a daemon would add a
   scheduler around existing short commands, nothing more. Leases, fences, queues, and
   heartbeats remain behind the observed-concurrency trigger even then.
   **Landed in increment 22 (ADR-0030), and it added no product surface at all.** The
   honest reading of "the same commands run on a timer" is the literal one: the timer is
   `cron` or `launchd`, the line is one the operator writes, and Continuity does not
   install it, read it, or know it exists. There is no `continuity schedule`, no
   `--once`, no `--interval`, and no file the product writes outside `.continuity/`. What
   shipped instead is what makes an unattended line honest and safe: **C3**, so a poll
   fired during a run succeeds rather than exiting 3 — the sentence above became true here
   rather than earlier, and ADR-0023 D-E filed that discrepancy for this increment to
   inherit; **the run lock**, so one run at a time survives the release and a crashed run
   is still recorded honestly; and **one published candidate per grant**, so a schedule
   can fire as often as it likes and Continuity still publishes once per human act. What
   stayed cut: the daemon, every scheduler surface, `run cancel` and cancellation states,
   detached execution, and any **chooser** — nothing in this product selects a Case, a
   Procedure or a Signal to act on, because that is policy-based auto-run and invariant 4
   defers it explicitly. A timer that runs `continuity poll` needs nothing chosen; a timer
   that runs `continuity run start` needs a Case and a Procedure, and the human names
   them. That is not a shortfall — it is the human floor, in the place the product already
   puts it.
   **The resident process arrived in increment 34 (ADR-0057 D-A), as exactly the
   packaging the paragraph above describes**: one interval flag on the intake verb —
   `continuity poll --every <seconds>` — firing the same poll in the foreground once
   per interval until the person stops it, each firing printing its own outcome under
   the same exit codes. Nothing detaches, nothing is installed, nothing survives the
   process, and nothing chooses work; scheduling `run start` is deliberately not
   packaged — a scheduled named Run's refires stop meaning anything once its Case
   completes, and the crontab stays the honest home for the line the human writes.
   Leases, fences, queues and heartbeats stay behind their observed trigger.

   **And on 2026-07-30 somebody finally wrote the line** (increment 30, ADR-0038). Every
   mechanism above had been finished since increment 22 and had never once been called by
   a scheduler: every Signal and every Run in every ledger was started by a person at a
   keyboard. Increment 30 produced the caller — a user LaunchAgent on the operator's own
   machine, on a real repository, firing a poll, then a delegated Run that verified and
   opened a pull request, then the same line twice more. **It added nothing to the
   product**: no field, no surface, no refusal and no mechanism, no schema move, and no §7
   entry. What it proved is what the paragraphs above claimed, now observed rather than
   argued: a firing during a live Run refuses at exit 3, a firing after the grant is spent
   refuses at exit 2 before a worker is paid, and neither records anything. **What it
   corrected is one sentence that was true and incomplete** — a timer's _writes_ are the
   operator's business too, because a poll that finds nothing new still appends one event
   per open ask (§4.7, §9). **What it does not prove:** one machine, one operator, one
   scheduler, one repository, one day, and nothing at all about `cron`, about a second
   consumer, or about a failure mode that did not occur.

Flow 1 does not stay at eight nouns, and should not pretend to: step 1 adds a
digest-pinned Brief, step 2 an external reference (an immutable provider id, not a
mutable issue number), step 3 an effect's three facts. Each is named where it enters,
none becomes a destination or grows a lifecycle of its own, and the budget in §3
describes the core rather than the destination. Step 3's three facts entered as **fields
on a Run's step** and added no noun at all: no `continuity publish` command, no
publication id, no publication query, and no lifecycle — an effect happens only inside a
Run, only from a reviewed Procedure, only under a granted Decision. **Step 4 added no noun
and no record at all**: the run lock is a _mechanism_, in the same class as the writer
lock, the ledger and the projection, and one published candidate per grant is a _derived
fact_ over events the ledger already carried. The timer is not in the product. Naming the
growth is what keeps it from happening by accident.

What stays out of Flow 1 even at its end state: the webhook inbox (polling suffices for
one-to-five users), the Effect Broker apparatus, the private Git state channel and
SQLite (§7 entries 1 and 18 — storage _placements_ with no user-visible gain at any
step of this flow; the JSONL ledger carries all of it), and the enforced sandbox
(entry 5's trigger stands, honestly labeled). When steps 1–4 have landed, **every link of
the product sentence exists**: a tracker coordinated, Continuity recorded the acceptance,
the authorization, the run, and the verified PR — and a human merged it.

**And since increment 30, the links a machine can carry have been carried with nobody
present** (ADR-0038). The poll, the Run, the delegated work, the declared Checks, the
candidate branch and the pull request all happened from a scheduled line on a real
repository while the operator was elsewhere. **The clauses either side of them are still a
person's, and they did not move an inch**: a human wrote what done means, accepted the
Case and granted one publication **before** the line fired, and a human merges the result
or does not. Being unattended granted Continuity nothing — that is the whole finding, and
it is why the increment added no mechanism.

**That is a sentence about the links, and increment 27 found that it had never been true
of a single Case** (ADR-0035 D-O). Steps 1–4 landed one at a time and each was proved on
its own; until this increment no Case had ever travelled the whole way on real inputs. The
publish of increment 24 answered a Signal a person had typed to give the product something
to do, and whose ask its own Case did not address; the two Signals a real poll captured
from a real tracker had no Case at all. **It became true of one Case on 2026-07-29**
(increment 27, ADR-0035): a real tracker Signal, a Case a human opened and granted, a
delegated Run whose completion conditions included one that was **failing when the Case
opened**, and pull request #44 the runner opened. One Case, one repository, one day — and
a human has still not merged it, which is the last clause and stays exactly where it was.

**It became true a second time on 2026-07-30, and that time nobody watched it happen**
(increment 30, ADR-0038). The same whole way, on the same repository, with the poll and
the Run started by a line in the operator's own scheduler rather than typed. What that
adds to the sentence above is narrow and worth being exact about: it says the links can be
carried without a person waiting on each one. It says nothing new about the links
themselves, and **the last clause is still a human's** — as is the first.

**One thing that act found, recorded because it is a real gap.** The scope Check bounds
what the **worker** changed, measured against the clone's base revision; a pull request is
a diff against whatever the **provider's base branch** holds. When the local base revision
is ahead of the pushed branch — as it was here, by two of the owner's own commits — the
candidate carries those commits' files too, so a reviewer opening the pull request sees
more than any Check judged, and no surface says so.

**Increment 28 did something about it, and it is worth being exact about what** (ADR-0036).
The product now **observes and says**, on all four surfaces that show a published candidate:
what the candidate was built on, what the base branch held at the moment of publishing,
whether the second contains the first, and — when it does not — how many commits travelled
with the candidate that **no Check judged**. It also narrowed what travels: the published
branch now carries exactly one commit its base revision does not, by construction, so a
worker's own account of its own work never reaches a provider. **What it did not do is
close the gap.** It refuses nothing, retargets nothing and rebases nothing; the carried
commits are still unverified and still published; and the only cure is the operator's own
push of their own base branch, which the product will not perform and now says so. It also
learned what it must **not** claim: the pull request pins its own comparison point when it
is opened, so advancing the base branch afterwards changed what a live comparison reported
and did **not** change what pull request #44 showed. Modelling a provider's rendering rules
and calling the model a fact is the same class of over-claim as everything else this
document refuses. And the structural cause is named rather than treated as bad luck: a
consumer that uses Continuity drifts ahead of its own pushed base branch **as a consequence
of using Continuity**, because every Signal recorded and every artefact accepted is a commit
in its own tree — so the gap grows with use rather than shrinking with time.

**And since increment 24 that sentence is true outside a laboratory, once** (ADR-0032).
Every step above had only ever run against a fixture provider on the developer's own
machine. Increment 24 walked the last step for real, on a real repository, under an
explicit human authorization. What that proves is one act, on one machine, with one
credential, on one day — not a second consumer, not a second machine, and not a failure
mode that did not happen. The last clause stays exactly where it was: **a human merges
it, or does not**, and Continuity neither observes that nor can perform it.

## 7. The deferral ledger

Everything here is **EARN LATER**: deferred with a concrete, observable trigger. A
trigger is an event, not a feeling. When one fires, consult the named section of the
reference catalog (`continuity-refactor-spec.md`) — for that mechanism only. Nothing
deferred is forgotten; nothing deferred returns without its trigger.

Entries **2, 4, 6, and 7** are of a different kind, per §6: they are steps on the
product path to Flow 1, their triggers are owner-fireable, and what enters when they
fire is the _minimal form_ described in §6 — the full catalog machinery in the same
row keeps its own observed trigger.

**All four of those triggers are fired, together with entries 12 (the Studio) and 11 (the
authenticated local API), and all six have landed**, and the rows below carry that state.
Entry 4 was fired 2026-07-27 and landed in increment 17; entry 7 was fired 2026-07-28 and
landed in increment 20; entries 6, 2 and 12 were fired 2026-07-28 and landed in
increments 21, 22 and 23; **entry 11 was fired 2026-07-28 by the owner's live request and
landed in increment 25 (ADR-0033), in the minimal form — the Studio's own write path, and
none of the machinery half.** This is a **status**, not a re-reading: no trigger's wording
moved, nothing left the ledger, and the machinery halves of entries 2, 6 and 11 still wait
on their own observed triggers.

**The ledger grew by one in increment 24, for the first time in this series**: entry 19,
the feedback Signal (invariant 7). Nothing was removed to make room. It is added because
invariant 7 has never been demonstrated and, as the product ships, the poll **cannot**
demonstrate it — a fact that deserves a row with a trigger rather than a silence
(ADR-0032 D-L).

**Increment 26 read entries 1, 2, 3, 4, 6, 15 and 18 again and changed none of them**
(ADR-0034 D-A). Durable Run resumption is not a §7 entry at all — it is the development
loop's **build-order step 7**, a destination the product committed to rather than one it
decided not to build — and what it deferred beside it went into the same build order as
**step 8**: resuming a delegated Run, and the candidate-ref inheritance that would make
resuming a publishing one safe. Two things it could carry are refused **permanently, with
no trigger**: a `command` step's report out of `.continuity/evidence/`, because no Run
outcome may ever depend on git-ignored optional telemetry, and a **Check result**, because
that is invariant 6 negated. Entry 2's machinery half absorbed two more without its
wording moving: continuing under one `run_id`, and reaping a killed Run's orphaned command
process group. Entry 6's broker apparatus already carried the trigger for the publish
window (§4.5), and its wording did not move either. **Nothing was removed from the ledger,
and no trigger was rewritten.**

**The ledger grew by one again in increment 29** (ADR-0037 D-M): entry 20, revoking a
reviewed binding. It is an **answer** rather than a new worry, and it closes a review
prompt ADR-0016 left open for twenty-one increments — _"is an explicit unbind flag worth
its surface area in a later increment?"_ The answer is **no**, and the reason is
checkable: `previewProfile` computes `bindCommands` as the **union** of every accepted
binding and anything a person typed, and the scanner refuses a name the manifest does not
declare, so once accepted a binding can be removed only by the project deleting the
script. That has a concrete dead end — a project that bound `lint` and later wants `lint`
to be its **test** binding is refused and cannot unbind it — and one consequence worth
saying rather than leaving silent: `diffCommands`'s `removed` branch is **unreachable
through the public surface**, and the shape is kept because deleting it would turn the
future flag into a schema change. A twenty-one-increment-old review prompt becomes a row
with an observable trigger, which is what this ledger is for. **Nothing was removed, and
no existing trigger's wording moved.**

**One trigger fired on 2026-07-30, and it is the first firing this ledger has recorded that
no increment claimed**: entry 6's **machinery half**, by the clause "or unattended dispatch"
(ADR-0039 D-D). Increment 30 performed one and adjudicated nothing. The paragraph three above
this one — that the machinery halves of entries 2, 6 and 11 still wait on their own observed
triggers — was true when it was written; it is now true of **2 and 11 only**. Nothing was
removed from the ledger, no wording moved, and what enters is bounded to publication-specific
reconciliation. Two entries were **examined and not admitted** by the same session: entry 1,
because the durable candidate carrier changes nothing about where accepted truth lives, and
entry 15, because that carrier is one artefact kind for one purpose rather than a general
content-addressed blob store with retention profiles and quotas. Finding that an entry does
**not** cover a new mechanism is a result, and it is recorded here rather than left as a
silence.

| #   | Deferred mechanism (catalog ref)                                                                                                                                                                                            | Simplest stand-in today                                                                                                                                                                                                                                                                                                                                                                  | Trigger that re-admits it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Private bare-Git state channel, CAS acceptance, 20-gate Stage-0 spike, migration seal/genesis (R1 §6, §16, §19.1)                                                                                                           | JSONL ledger + atomic append + fail-closed replay + owner-committed byte-prefix chain (ADR-0022); the size bound named in §4.1 is not yet built                                                                                                                                                                                                                                          | An accepted fact is lost or corrupted; **or** a consumer not owned by us declines to carry `.continuity/` in its tree; **or** append/replay exceeds one second on real history                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2   | Supervisor daemon, queues, leases, fencing, heartbeats, cancellation states (R2 §7)                                                                                                                                         | Short-lived CLI + writer lock; long runs as detached processes reporting back                                                                                                                                                                                                                                                                                                            | **Fired 2026-07-28; landed in increment 22 (ADR-0030).** **Product path (§6 step 4, owner-fireable):** continuous operation — the same commands on a timer the operator writes. Arrived with: course-correction C3 (the writer lock held per transition, so no step executes under it), a **run lock** — the same PID file mechanism in a second instance — carrying a run's liveness and keeping one run at a time, the interruption rule's premise made explicit, and a publish grant bounded to **one published candidate**. What stayed cut: the resident process, every scheduler surface, `run cancel` and cancellation states, detached execution, and any chooser. **Status 2026-08-02 (ADR-0057 D-A): the resident process arrived, in increment 34** — §6 step 4’s second half, packaging: one interval flag on the intake verb (`continuity poll --every`), foreground only, alive exactly as long as the terminal that shows it, argued out of ADR-0030’s cut list by name together with its one flag. Every scheduler surface beyond it, `run cancel` and cancellation states, detached execution and any chooser stay cut, and scheduling `run start` is deliberately not packaged: a scheduled named Run’s refires stop meaning anything once its Case completes (increment 30 measured exactly that), and the crontab stays the honest home for a line the human writes. The daemon's _machinery_ (leases, fences, queues, heartbeats) keeps its observed trigger, **unchanged**: a user blocked by the lock during a real run, **or** two runs genuinely needing to execute concurrently. **Status after increment 30 (ADR-0038 D-I): the product path was exercised unattended for the first time** — a line in the operator's own `launchd` fired a poll and a delegated Run on a real repository with nobody present. **The machinery half's trigger did NOT fire, and the observation is evidence against it rather than for it.** A scheduled `run start` was refused by the run lock while a real Run executed, and nobody was blocked from anything they needed: the same Run was asked for twice, the work was already executing, and ordinary commands were not blocked at all — which is what C3 bought. The trigger asks for two runs **genuinely needing** to execute concurrently, which needs two Cases and two schedules and has not happened. No wording above moved                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 3   | CaseSpecRevision + RunPlan + ReviewPackage records (R3 §8)                                                                                                                                                                  | The reviewed proposal copied into the ledger at `case.opened`, a Decision naming its target, and digests recomputed and refused on drift at every load — three mechanisms, not one record (§4.3)                                                                                                                                                                                         | An authorized run demonstrably executes something its approver did not review; **or** the binding stops being reconstructible — the day re-deriving _what the approver saw_ is ambiguous or wrong, the Decision starts carrying its own digest set (one field, §4.3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 4   | Typed inference/delegation split, worker profiles, structured handoff, checkpoints (R4 §9)                                                                                                                                  | `agent` = one bounded structured answer (all that has ever run)                                                                                                                                                                                                                                                                                                                          | **Fired 2026-07-27; landed in increment 17 (ADR-0025).** The first real delegated coding-agent run through Continuity. Arrives with: standalone-clone workspace, an independently computed workspace diff after handoff, producer identity on its observations, cancel basics — still no enforced sandbox. The diff is not optional garnish: it is the only thing that can ever make entry 5's trigger fire, and an unenforced boundary with no observation of what crossed it is a label protecting nothing. **Since increment 27 (ADR-0035) it is also evidence a Check can judge** — a Case may declare a condition about where a delegated change landed — and the entry-5 clause above is unchanged and still its main job. **Note: unlike every other entry, this trigger is owner-fireable — it is a product decision, not an external event.** Factory's contribution to Continuity is precisely the proof that this loop is buildable small: a detached run in a standalone clone, process-tree kill on cancel/timeout, bounded output streams, and a digest-pinned Markdown Brief (through the same artifact-acceptance path as Procedures). On Continuity's existing authority/verification substrate, that minimal loop is Factory's demo with guarantees Factory lacks. It is the natural candidate for a future increment and fits the loop without touching anything else in the core                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 5   | Enforced sandbox / microVM isolation profiles (R4 §9.5, §19.14)                                                                                                                                                             | Standalone clone, no injected credentials, honestly labeled "workspace isolation, not a security boundary"                                                                                                                                                                                                                                                                               | An agent run mutates something outside its workspace — observable only because entry 4 arrives with the independent workspace diff, and unfalsifiable without it; **or** Continuity first executes code not authored or reviewed by its operator                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 6   | Effect Broker, transactional outbox, reconciliation, capability grants (R5 §10)                                                                                                                                             | The human performs external effects; Continuity records them as facts                                                                                                                                                                                                                                                                                                                    | **Status 2026-07-30 (ADR-0039 D-D): the machinery half's trigger has FIRED, by its second clause.** Increment 30 performed an unattended dispatch — a line in the operator's own `launchd` started a delegated, publishing Run with nobody present, and it pushed a candidate branch and opened a pull request (ADR-0038 D-K). ADR-0038 admitted nothing from this ledger, so the adjudication was owed; the consolidation program's first session made it. **What is admitted is a publication-specific durable claim-or-reservation and reconciliation lifecycle, and nothing else** — everything in the "what stayed cut" list below stays cut, by name. **The trigger's wording below is unchanged**, and the citation of it in §9 was restored to full at the same time. **Fired 2026-07-28; landed in increment 21 (ADR-0029).** **Product path (§6 step 3, owner-fireable):** the runner pushes the candidate branch and opens the PR after verification, recording intent/act/observation; the agent never holds a token, and the authority is the same per-run Decision, which says so in words before the run rather than being inferred from its success. Arrived with: a publish grant as a second entry in the Decision's existing `scope`, one closed `publish` step in a reviewed Procedure, a publication port with exactly two write operations, the effect's three facts on the step's own event (envelope 0.7.0), a second credential for the write path, and a fourteenth boundary guard. What stayed cut: outbox, dispatch claim, fencing token, delivery-attempt record, reconciliation, capability grants, an effect lifecycle enum, revocation, expiry, retries, merge of any kind, and any configurability of the effect. The broker _apparatus_ keeps its observed trigger, unchanged: the first effect whose outcome was lost or double-applied, or unattended dispatch                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 7   | GitHub connector — polling intake, stable external refs, correlation policy (R6 §11)                                                                                                                                        | Manual Signal recording                                                                                                                                                                                                                                                                                                                                                                  | **Fired 2026-07-28; landed in increment 20 (ADR-0028).** **Product path (§6 step 2, owner-fireable):** `continuity poll` — issues by immutable node id, Signals recorded, deterministic propose-only correlation. Arrived with: one read-only tracker port and one named GitHub adapter, an optional immutable `external_ref` on the Signal (envelope 0.6.0), and the credential rule §4.6 had filed under step 3. The catalog's `connection_id`, `role`, `account_or_site_id` and `observed_revision` stayed cut, as did pagination beyond one bounded page. Webhooks and cursor machinery remain entry 8                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 8   | Webhook inbox, delivery receipts, cursor machinery (R6 §11.4)                                                                                                                                                               | Polling only, once entry 7 has landed                                                                                                                                                                                                                                                                                                                                                    | Polling latency demonstrably hurts a connected user (a proposal arrived too late to matter, reported by that user)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 9   | Jira connector (Stage 8)                                                                                                                                                                                                    | —                                                                                                                                                                                                                                                                                                                                                                                        | The first real Jira-using consumer asks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 10  | Cross-project federation, multi-project queries and views (§11.8)                                                                                                                                                           | One project at a time; typed Case references only                                                                                                                                                                                                                                                                                                                                        | A user operates two or more projects and reports needing a cross-project view                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 11  | One authenticated local API: sessions, CSRF, origin checks, MCP surfaces (R7 §12)                                                                                                                                           | The CLI is the only surface; no server exists, so no local-web-auth surface exists                                                                                                                                                                                                                                                                                                       | **FIRED 2026-07-28 by the owner's live request — _"I want the Studio to be able to act"_ — and LANDED in increment 25 (ADR-0033), in its minimal form.** What arrived: `continuity studio --serve`, a foreground loopback server on a random port, three exact routes, one endpoint calling the application command `continuity case accept` already calls, a one-time bootstrap held in memory, a `HttpOnly; SameSite=Strict` session, an exact `Origin` and `Host`, a `Sec-Fetch-Site` requirement, a CSRF field, a hash-based CSP, no CORS header on any route, and a **sixteenth** boundary guard. **What kept its own trigger, and is therefore still deferred:** the machinery half — a versioned OpenAPI application API, a server-derived principal record, MCP surfaces of any kind, run-scoped MCP and capability envelopes (entry 11's own trigger for those is unchanged: a second client outside this repository, or a caller that is not the operator's own browser); starting a Run from the browser (trigger: the increment in which a resident process exists); granting a publish from the browser (trigger: an authentication story gaining a factor the OS user boundary does not already provide); accepting a Procedure, a Brief or a Profile from the browser (trigger: the first operator who must accept an artefact without a terminal); and recording a Signal from the browser. **Status 2026-08-01 (ADR-0055 D-C):** the artefact-acceptance cut FIRED — the owner's selection of the arc target is the operator the trigger anticipated, arriving as an owner firing — and LANDED in increment 32: accepting a Procedure, a Brief or a Profile from the served page, through the same three application commands, beside Case opening, which was never cut with a trigger and entered on the same recorded decision. Run start and the publish grant each keep their own trigger, unmoved; **Signal recording was cut structurally and never had one**, which is what the enumeration two sentences above already says by giving it no parenthesised trigger (corrected 2026-08-04, ADR-0063 D-8.1 — ADR-0033's own parenthesis reads _"cut structurally"_, and ADR-0056 D-B ruled on it as structural and satisfied, so this row contradicted itself two sentences apart); **live updates keep the reason ADR-0031 D-A cut them with, which is not the same thing** (corrected 2026-08-04, ADR-0062 D-3 — this sentence named them among the triggers, and they never had one either). **Both corrections are the same defect**, one increment apart: the correction pass whose whole subject was _a cut with a reason described as a cut with a trigger_ edited this sentence and left a second instance of the identical error standing one clause earlier. **Status 2026-08-02 (ADR-0057 D-B): the Run-start cut FIRED** — its trigger, _“the increment in which a resident process exists”_, names increment 34, which packages one: §6 step 4’s second half, one interval flag on the intake verb (`continuity poll --every`), foreground only, nothing installed — and the act LANDED in increment 34 as the seventh served act (ADR-0057 D-C): starting a Run from the served page, through the same `startRunCommand` the CLI calls, only where the record itself proposes the complete line, with **a Run whose resolved plan publishes refused from that surface by name, before any lock** — the endpoint has no field that could grant a publish and none that could spend one. The publish grant’s cut keeps its own trigger, unmoved, and **live updates keep their reason** — corrected 2026-08-04 (ADR-0062 D-3), for the reason given above. **Status 2026-08-03 (ADR-0061 D-5): binding selection was never one of this entry’s cuts, and it has no trigger.** It was cut in ADR-0055 D-D **structurally** — _"A form that composes a Profile is a page constructing a domain payload, and that is the cut, not the transport."_ — and it is a **deliberate bound**, not an unfired trigger. ADR-0061 refuses it in three parts: the values a person would type, permanently and with no trigger; the closed-set selections, cut with a trigger that has **not fired** — _the first operator who must rebind a binding the project’s declaration no longer declares, without a terminal_ — recorded in that ADR exactly as ADR-0033 records its own four, and **not** as a ledger entry; and the worker declaration, refused a third time because a reason cannot be carried across a change of the thing it was a reason for. The increment-38 design brief’s claim that this cut "has its own trigger" is corrected there. **No wording above moved.** **Status 2026-08-04 (ADR-0062 D-3): live updates were never one of this entry’s cuts either, and they have no trigger.** ADR-0031 D-A cut them under a heading reading _"Cut, each with its **reason** recorded"_, and D-C reason 4 is that reason — _"Nothing needs live updates. A Run is synchronous and in the foreground of the terminal that started it. And since C3 a short read command succeeds while a Run executes, so the page can be regenerated mid-Run."_ Its **first clause has been false since increment 34**, when a page-started Run began executing in the serving process while the person who started it was looking at a browser; its second clause is still true and is the whole of the answer, and consumer scenario `q` proves it. Live updates are **not** among ADR-0033’s four carried-forward cut acts. ADR-0062 refuses them in three parts: **a page that updates parts of itself** — SSE, a websocket, a `fetch` poll, an `EventSource`, a watcher, a partial re-render — **permanently and with no trigger**, because ADR-0043’s one document from one reading is the thing every wording rule is asserted **about** and because guards 15 and 9 hold it structurally; **an automatic whole-page refresh**, which neither of those arguments refuses, cut with a trigger written there **for the first time** and **not fired** — _the first operator who starts a Run from the page and has no terminal to watch it on_ — recorded in that ADR exactly as ADR-0033 records its own four, and **not** as a ledger entry; and **a served-mode-only fact about the serving process**, refused a third time because it is the process talking about itself rather than the document reporting what it read, and would make the two modes different documents. The increment-39 design brief’s claim that this cut "has its own trigger" is corrected there, together with **five** statements in three maintained files — two of them the sentences above, and one the §6 narrative earlier in this document. **No trigger’s wording moved.** **The honest claim, and it may not be exceeded:** the machinery does not identify a person — the OS user boundary is still the security model, and what it stops is a web page the operator visits from being a confused deputy. Before increment 25: a non-CLI rendering shipped in increment 23 (ADR-0031) and this entry did **not** fire, because authentication is a question about who is asking and a generated file is asked nothing. **No wording above moved** |
| 12  | Runtime-backed Studio rebuild (R8 §13)                                                                                                                                                                                      | —                                                                                                                                                                                                                                                                                                                                                                                        | **Fired 2026-07-28 by its second clause; landed in increment 23 (ADR-0031), product path only.** `continuity studio` writes one self-contained page over the existing application queries; the Stage-0 fixture Studio and the whole fixture domain model were deleted with it, and a fifteenth boundary guard keeps the browser bundle free of domain logic. **Honest about the clause it did not satisfy:** Studio decides nothing, so a user who will not operate a CLI **still cannot operate Continuity** — the first clause of this trigger is unsatisfied, and the write path, with entry 11 in full, is the Studio's own next increment. What stayed cut: the server, the write path, live updates, the Attention destination, federation, health views, and the gate programme (entry 13). **Status after increment 24 (ADR-0032 D-K): the first clause was STILL unsatisfied.** **Status after increment 25 (ADR-0033 D-M): it is satisfied _in part_, and the part it is not satisfied in is named rather than softened.** A person who will not operate a CLI can now give the judgment Continuity asks them for: the Decision that accepts a Case is recordable from a browser, at the same floor and with the same two things a person supplies. **They still cannot start the work** — a Run is begun at a terminal, and so is every acceptance of a Procedure, a Brief or a Profile. This is not "largely satisfied": it is half a door, and the row says half a door. **Status after increment 32 (ADR-0055 D-E): more of the door.** A person who will not operate a CLI can accept every artefact — a Case, a Procedure, a Brief, a Profile — and open every Case from the served page. **Status after increment 34 (ADR-0057 D-E): most of the door, and the arc's recorded destination reached.** A person who will not operate a CLI can record a committed ask, accept every artefact, open and accept every Case, and start and continue the work — any Run whose complete line the record proposes and whose plan performs no provider write; a page-started Run may run commands, invoke a model, or pay a worker, because a reviewed Procedure and a recorded acceptance authorized exactly that work before the click. **Status after increment 37 (ADR-0060): the first Run too, and the bound that kept it out was satisfied rather than excepted.** A Case's committed proposal may name the Procedure its first Run is meant to use, so the record can propose that Run whole and the page can start it — the choice was originated in a file a person authored and a person accepted, and the page still offers no choice at all. The honest limit now: a person who will not operate a command line can record a committed ask, accept every artefact, open and accept every Case, and start and continue the work — **including a Case's first Run**, when the Case's own committed proposal named the Procedure, that Procedure is accepted here, and its plan performs no provider write. They still cannot grant a publish, start or continue a publishing Run, name a Procedure no committed proposal named, or select a binding — the first three because every permission to reach outside the machine is begun at a terminal, and the fourth for a different reason, which ADR-0061 D-1 states: **the record proposes the act, and the page chooses within it from a set the payload carried**, and nothing in the record proposes a rebinding. **Status after increment 38 (ADR-0061 D-7): the door does not widen, and the page stops being silent about one thing it may not cure.** Where the deterministic rescan **refuses** — the project’s declaration no longer declaring what the accepted Profile binds — the page now shows the refusal verbatim and prints the terminal line, whose blank is the binding selection it may not fill. Binding selection is a **deliberate bound with no trigger** for the values a person would type, and a cut with an unfired trigger for the ones a closed set would offer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 13  | WCAG 2.2 AA gate program, 400% zoom, virtualized logs, the 17-kind Attention taxonomy (R8 §13.3, §13.10)                                                                                                                    | Keyboard operability and readable contrast as practice; attention kinds enumerated from facts the core actually emits (about five)                                                                                                                                                                                                                                                       | **Re-examined in increment 23 — at exactly the moment it would have been convenient to admit it, since that increment shipped the first visual surface — and it stands.** The practice held: semantic HTML, keyboard reachability with a visible focus indicator, status never by colour alone, real table headers, unambiguous timestamps, no dialogs; the end-to-end suite asserts the keyboard and colour-independence properties as consequences of the _wording rules_ rather than of a gate programme. **Re-examined again in increment 25 — because that increment gave the surface a _form_, which is the first thing on it a person must operate rather than read — and it stands** (ADR-0033 D-P). The practice grew to cover one: a labelled fieldset, a radio group with no default, an accessible name on the control that names the act it records, an error associated with its field and announced, focus reachable after a refusal, and no dialog and no modal anywhere. The end-to-end suite chooses the reason with the keyboard and asserts the control's name. **Trigger, unchanged:** the first assistive-technology user; **or** distribution beyond the first five users                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 14  | Six-dimension Proof assurance profile (R9 §14.2)                                                                                                                                                                            | Structural independence (only the runner's evaluator can produce a Check result) + the Check definition digest + content-addressed Proof for the evidence read; the source revision arrives with C4                                                                                                                                                                                      | The first dispute about what a passed Check proved; **or** the first external/attested verifier integration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 15  | Retention profiles, content-addressed blob store, quotas (R9 §14.3–14.4)                                                                                                                                                    | Evidence as plain files with a size bound; manual deletion                                                                                                                                                                                                                                                                                                                               | Evidence size actually hurts (disk pressure reported); **or** the first consumer with confidentiality requirements                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 16  | OpenTelemetry pipeline (R9 §14.6)                                                                                                                                                                                           | The ledger and exit codes are the record                                                                                                                                                                                                                                                                                                                                                 | The first operational question the ledger cannot answer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 17  | Architecture-enforcement apparatus: Nx tags, forbidden-import CI, generated schema manifest pipeline (R10 §15)                                                                                                              | The existing package layout plus review                                                                                                                                                                                                                                                                                                                                                  | The first shipped defect traced to a package-boundary violation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 18  | SQLite projections                                                                                                                                                                                                          | In-memory replay of the ledger per command (current behavior)                                                                                                                                                                                                                                                                                                                            | Replay time becomes noticeable in normal use on real history. **Given a number in increment 24 (ADR-0032 D-J), so the trigger stops being a feeling:** it fires when any command a person runs in an ordinary loop exceeds **five seconds** on this repository's real history, or when `continuity studio` exceeds **ten**. **Increment 25 added one clause and no new number** (ADR-0033 D-R): a **served page load is an ordinary-loop interaction**, so it inherits the five-second threshold rather than inventing one — a person clicking around a served page pays the snapshot's cost per navigation, where a file paid it once. Three measurements now exist rather than two, and all three are recorded in ADR-0031, ADR-0032 and ADR-0033                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 19  | A feedback Signal: a Run's own outcome re-entering the Inbox, with origin/causation tracking, deduplication, rate limits, maximum depth and a circuit breaker (invariant 7)                                                 | **Nothing.** There is no producer of feedback Signals at all: a Run's outcome is recorded as Run facts and read by a person, and the tracker poll skips every pull request by design, so Continuity's own candidate is never observed back                                                                                                                                               | **New in increment 24 (ADR-0032 D-L item 2), and the first entry this ledger has gained in this series.** Invariant 7 has never been demonstrated, and as shipped the poll **cannot** demonstrate it — which is a fact worth a row rather than a silence. **Trigger:** the first time a Run's own outcome must re-enter the Inbox without a human retyping it. What enters then is invariant 7's full list and nothing less: origin and causation on the feedback Signal, deduplication, a rate limit, a maximum depth, and a circuit breaker — because a loop that can feed itself is the one place where "propose-only" stops being sufficient on its own                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 20  | Revoking a reviewed binding: a way to remove a bound command from the accepted Profile while the project keeps the script                                                                                                   | The project deletes the script, and the scan-refusal path plus a rebinding does the rest (§4.3, wording rule 18)                                                                                                                                                                                                                                                                         | **New in increment 29 (ADR-0037 D-M), and it arrives as an ANSWER rather than a worry**: ADR-0016's own review prompt, unanswered for twenty-one increments, is refused. Once accepted, a binding is removable only by the project deleting its script, because the rescan re-applies every accepted binding and the scanner refuses a name the manifest does not declare — which also makes `diffCommands`'s `removed` branch unreachable through the public surface. That is a real one-way door on **authority**, and it has a concrete dead end. **Trigger:** the first operator who wants Continuity to stop being able to run a command whose script the project is keeping; **or** the first project that must make an already-bound script its test binding **Widened by observation, 2026-08-03 (ADR-0059 D-H), and the trigger's own wording is unchanged**: a **worker declaration** is carried by the same one-way door. `carryAcceptedBounds` re-applies every accepted bound and merges the reviewed flags on top, and no flag clears one — so a `worker_model` accepted once is carried forever, exactly as the binding is. It is filed here rather than taken: the subject is not small, and a deferral entry retires only on the owner's explicit decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 21  | Multi-operator collaboration: a record more than one person can write — the ledger leaving the consumer's tree or a private state channel (R1 §6), a server-derived principal on every act (R7 §12.2), per-person authority | One operator per clone. The OS user boundary is the security model (entry 11's honest claim, §4.8), the record lives in the consumer's own tree and its committed state only grows by the byte-prefix chain (ADR-0022), and several people may each run Continuity on their own clone: their records never merge — they reference, and the shared surface is the provider's pull request | **New on 2026-08-03, on the owner's explicit decision, and it is the first entry recorded outside any increment** — the register is where a decision not to build belongs, and the owner asked for the decision to be on the record rather than in a conversation. The active phase section (increment 36) says nothing enters this ledger; the owner's own request of the same day overrides that bound for this one entry, and this sentence records the override instead of hiding it. Filed before its trigger has fired, deliberately: what it records is a decision **not to prepare** — no field, flag, noun or record is reserved in advance for a team, because every one of them would be a guess about a shape nobody has observed. Two facts make the subject a real door rather than a feature. The committed ledger must be a byte-prefix of its successor (ADR-0022), and two writers produce two sequences of which neither is a prefix of the other — so a shared record is not a merge problem but a storage decision behind the existing seam, and increment 16, which converted both ledgers across one seam, is the precedent that keeps it reversible. And the product deliberately does not know who is asking: the principal record is entry 11's machinery half and keeps that entry's own trigger, unmoved — this entry adds no second trigger for it. **Trigger:** the first time two people must not do the same work twice — the first moment operator coordination has to be read from the record rather than from the provider. What enters then is the minimal form and nothing more: where the record lives and who asked, with §19.1's storage comparison re-run against the observed need, exactly as entry 1's own note already requires. Until then, several operators on one repository are several single-operator Continuitys, and that is a true sentence rather than a limitation to soften                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

On §19.1 specifically, as instructed: the catalog's rejection of alternative C
(SQLite-as-authority with Git export) is a principle — "contradicts Git-native accepted
truth" — not a user need. Re-examined on single-user grounds, the honest answer is that
_neither_ B nor C is needed now: the shipped A-variant (ledger in the tree, committed
by the owner, runtime never commits) is proven, and the charged weakness of A —
"runtime authors source commits" — does not apply to it. If entry 1's trigger fires,
re-run the §19.1 comparison against the _observed_ failure, with C admitted as a live
candidate rather than dismissed on principle.

## 8. The deletion list

**DELETE** — not needed at any plausible scale, or duplicative. These do not enter the
deferral ledger and have no trigger.

- **ReviewPackage as a record** — duplicative: the digests the loaders recompute, plus a
  plain rendering of them, _are_ the review; a second canonical artifact adds a noun, not
  authority.
- **Monotonic fencing floors across operational-DB restores (§7.4)** — defends restores
  of an operational database the core does not have.
- **Migration barrier / rollback-window rules / stale-clone quarantine (§16)** — defends
  a second clone and a second writer that do not exist. The deletion survives C8: a
  format revision does arrive, and it is a conversion of two owned files, not a
  migration programme. If the _storage placement_ ever changes (entry 1), design that
  migration then, from the catalog.
- **`unknown` / `inconclusive` / `needs_reconciliation` status vocabulary** — meaningful
  only under detached async execution; a synchronous runner observes its own child, and
  `interrupted` covers crashes with the human present. **Re-examined in increment 22, at
  exactly the moment it would have been convenient to re-admit them, and the deletion
  stands** (ADR-0030 D-C): C3 releases the writer lock between transitions, which is the
  release that used to make "is this run alive?" unanswerable. It is answerable — "does a
  live run lock exist on this machine" has two answers — and the residual, a pid reused
  after a crash, leaves a run honestly `pending` until it is swept rather than in an
  unknown state. Nothing detaches, so nothing needs a third word. **Re-examined a third
  time in increment 26 — the increment that built resume, which is the first mechanism
  with a real claim on this vocabulary — and the deletion stands** (ADR-0034 D-I): the
  vocabulary exists for a system that must ask _"what happened?"_ about work it did not
  observe, and this product's resume never asks that. It asks _"what is on the record?"_,
  which C1 made exactly answerable by persisting one transition per line; everything not
  on the record is redone. The one place a third word would bite is a publish step whose
  outcome may genuinely be unknown, publish is refused by a continuation, and when it
  arrives the vocabulary it wants is entry 6's outbox and reconciliation rather than a
  status enum — a record of the effect, not a word for not having one.
- **The fixed 17-kind Attention taxonomy** — kinds are enumerated from facts the core
  emits (~5), not designed in advance; a taxonomy of states the product cannot produce
  is documentation debt. **Re-examined in increment 23 — the increment that shipped the
  first visual surface, and therefore exactly the moment it would have been convenient to
  re-admit it — and the deletion stands** (ADR-0031 D-J). Studio has no Attention
  destination: at one project "needs your judgment" is a filter over Cases and Runs, it is
  rendered as a derived reason naming the Run it came from, and the printed CLI lines are
  where the judgment actually surfaces. Making it a destination would be the first step of
  the catalog's information architecture, and it is filed with its own trigger: the first
  time the operator cannot find what needs judgment from the Cases and Runs views.
- **CloudEvents observation envelope (§11.4)** — an interop standard with no second
  party to interoperate with.
- **The 16-term glossary** — displaced by the eight nouns (§3, §8-table below).
- **Generic bidirectional sync engine (§19.3)** — the catalog itself rejects it; the
  rejection is confirmed at every scale.
- **Workflow-DAG platform, expression language (§19.5)** — same.
- **Plugin marketplace / in-process extension loading (§19.6)** — same.
- **Team server, multi-host writers, org identity claims (§19.9, §19.16)** — a
  different product, requiring its own design.
- **Autonomous merge or deployment (§19.15)** — same.
- **Confidence scores and global assurance percentages (§19.13)** — same.

Where the sixteen glossary terms went: Case, Signal, Decision, Run, Procedure, Check and
Proof kept; Case spec → folded into Case (the reviewed proposal, copied into the ledger
at `case.opened`); Run Plan → folded into the digests the loaders recompute and the Run
record pins; Effect → folded into Signal (a human-performed act, recorded); State
channel → the ledger file, a mechanism rather than a noun (§3); Supervisor → deleted (no
daemon); Worker/agent → an executor kind inside Procedure steps, not a top-level noun;
Verifier → the runner executing Checks, independent by construction; Attention → a
derived query, and since increment 25 a **count** the served page states rather than a
place it sends you (ADR-0033); Studio → the second surface, which **reads, and records
exactly one thing** (§4.8, ADR-0031, ADR-0033): a page the product writes or serves from
the same application queries, in which a view is a query rather than a noun, and in which
the one control records the Decision that accepts a Case and can do nothing else.

## 9. What the core knowingly gives up

The trade should be accepted with open eyes. The ledger's tail between owner commits is
protected only by atomic-append discipline and the committed byte-prefix behind it: a
disk failure at the wrong moment can lose uncommitted facts, and recovery is "diagnose
against the last committed prefix," not automatic. One run at a time is still the rule, and since
increment 22 (ADR-0030) it is a **run lock** rather than the writer lock that says so —
which buys four trades worth naming. A reclaimed pid can be reused, so a crashed run can
stay honestly `pending` rather than being swept: the same exposure the writer lock has
always had, now visible in a second place. A sweep may be **late** while another run
executes, because the rule asks "is any run live" rather than "is this one" — late, never
wrong. The ledger is now replayed **once per transition** instead of once per run, and if
that ever becomes noticeable, §7 entry 18 is the trigger that admits the fix. And a run
that loses the writer-lock race to a short command mid-flight fails closed at exit 3
rather than waiting for it: no retry, no queue, and the run is left `pending` for the next
command to record as interrupted — "not now", and nothing corrupted. Agents run under the owner's OS user with workspace
isolation only — a buggy or malicious agent process _can_ read the owner's files and
credentials, and the product's honesty about that is a label, not a boundary; §4.6's
credential rule does not change it, because keeping tokens out of the ledger and out of
an agent's environment is hygiene against accident and leak, not a wall against a
process running as the owner. One path is now short enough to name rather than leave
general: a credential the operator keeps in a plaintext file inside their own repository
root is reachable by a **delegated worker**, because the clone keeps its `origin` remote
by design (ADR-0025 D-C) and a stand-in has been proven walking back through it into the
source tree. Reading the variable from the environment at the moment of use closes that
particular path at no cost, which is why it is the documented route — but it is a
recommendation, never a product refusal, because Continuity cannot see where the
operator's shell got the value. The tracker credential adds a trade of its own: it is
read at the moment of use and stored nowhere, and a poll hands it to whatever host the
operator configured, so the honest protections are a bounded scheme (`https://`, or
`http://` only on loopback) and a printed host — not a boundary. Verification
independence is structural in the schema (only
the runner produces Check results), not enforced by isolation. External effects are as
trustworthy as the human's discipline in recording them. Local-only state means a lost
machine loses whatever was never pushed. Three trades arrive with §6 step 3 (ADR-0029).
**Continuity cannot see what a credential can do, and never claims to**: the Decision's
sentence is a statement about what Continuity will do, made structurally true by a
publication port that declares exactly two operations changing anything at a provider —
what the operator's token could do besides is theirs to scope. **A published branch and a
pull request are permanent facts on somebody else's server**: Continuity does not delete a
branch it published and cannot close a pull request, so cleanup is the human's, and a
second attempt is a new Run with a new branch rather than a retry. And **a Run that
verified but could not publish exits 0**, because the exit codes answer "did the work
verify" — a program that cares about the effect reads `--format json`, which carries the
result, rather than the code. Increment 22 adds one more, and it is the one an
unattended caller has to understand: **a timer's _runs_ are bounded by the operator's own
line, and only its _publications_ are bounded by the product.** A schedule may start the
same Run again and again while its Case stays open, paying a worker each time. That is the
operator running their own binary on their own schedule with their own money; Continuity
records every attempt, rate-limits none of them, and guarantees only that however often
the line fires, **one human act authorises one published candidate**. Every one of these
is a real weakness — and every one is either survivable at one-to-five users who are also
the operators, or has a named trigger in §7 that re-admits the defense the moment reality
demands it. What the
core refuses to do is pay, today, the complexity cost of defending against users,
machines, and adversaries that do not exist.

Increment 23 adds four more, and they all come from one decision — the second surface is
a **file**, not a server (ADR-0031 D-C). **The page is a snapshot, not a live view**:
something recorded after it was generated is not on it, and the only cure is running the
command again, which the page says on itself. **It is a file on disk, readable by anything
running as the operator** — the same exposure the ledger has always had, now in a second
place; it carries whatever the queries already sanitize and nothing more, and no absolute
path or credential reaches it. **A rendering can mislead in ways a paragraph cannot**: a
badge is a claim compressed until its qualifications are gone, and the mitigation is a
rule set plus tests over rendered output, not a boundary — twelve wording rules in one
module, asserted in component tests, in the end-to-end suite, and at the packed CLI. And
the one a reader must not miss: **Studio decides nothing, so the first clause of §7 entry
12's trigger is unsatisfied — a person who will not operate a CLI still cannot operate
Continuity.** They can read everything the product has recorded; every act is still a line
typed at a terminal. Giving the page a way to act needs its own increment, its own
authentication story, and entry 11 in full.

Increment 25 gave it that increment, and adds four trades of its own — three of them the
direct cost of a socket that did not exist before (ADR-0033).

**There is now a port, and a port is a path a file did not create.** While `continuity
studio --serve` is running, every page the operator's browser has open can reach
`http://127.0.0.1:<port>` and send it a request. Five independent refusals answer that —
a one-time bootstrap, a `SameSite=Strict` session, an exact `Origin` and `Host`, a
`Sec-Fetch-Site` requirement, and a CSRF field — plus two absences that carry as much: no
CORS header on any route, and a Content-Security-Policy that permits no origin at all.
The port exists only while a person is running one command in a terminal they can see,
and it closes when they stop it. **This is a narrower trade than it looks and a real one
either way**, and the honest bound is the next paragraph.

**A session is not an identity, and nothing here claims it is.** The machinery stops a
web page the operator visits from being a confused deputy, and that is the whole of what
it does. **The OS user boundary is still the security model.** A browser extension, or
any other process running as the operator, has the cookie and can read the page — which
is not a new exposure, because it is the exposure this section has always named, but it
is now reachable through one more door. `--actor` on the served surface is narrower than
on the CLI (the browser cannot name one; the Decision records whatever the command was
started with) and it is **not more authenticated for being narrower**.

**A control is a claim compressed harder than a badge.** A page that acts is read
differently from a page that reads: the last words a person sees before they record a
Decision are the words on the thing they press. The mitigation is the same kind as
increment 23's and no stronger — two more wording rules, fourteen in one module now,
asserted over rendered output in component tests, in both end-to-end suites, and at the
packed CLI. The control names the act it records and never the judgment it represents;
the reason is chosen with no default; and the control does not exist until one is chosen.
None of that is a boundary.

**And the honest limit, which is half of the increment's own sentence: a person who will
not operate a command line can record a committed ask, accept every artefact, open and
accept every Case, and start and continue the work — including a Case's first Run, when
the Case's own committed proposal named the Procedure, that Procedure is accepted here,
and its plan performs no provider write. They still cannot grant a publish, start or
continue a publishing Run, name a Procedure no committed proposal named, or select a
binding.** Every permission to reach outside the machine is begun at a terminal. §7 entry
12's first clause is satisfied in part, and the part it is not satisfied in is named in
its own row rather than softened into "largely". (Until increment 32 this paragraph said
the artefact acceptances were also terminal work; their trigger fired on 2026-08-01 and
they landed on the served page, ADR-0055. Until increment 34 it said a Run is begun at a
terminal, full stop; Run start's trigger fired when the resident process arrived, and the
sentence narrowed with the fact, ADR-0057. Until increment 37 it said a first Run's
Procedure is named at a terminal; the choice moved into the committed Case proposal a
person authors and a person accepts, so the page originates nothing and the bound
ADR-0057 D-C set is satisfied rather than excepted, ADR-0060. **Increment 38 moved
nothing in this paragraph and gave its last clause a reason** (ADR-0061): selecting a
binding is not a permission to reach outside the machine, and refusing it is the rule
_the record proposes the act, and the page chooses within it from a set the payload
carried_ — the typed values refused permanently, the closed-set selections cut on an
unfired trigger, and the worker declaration refused a third time because a reason cannot
be carried across a change of the thing it was a reason for.)

Increment 24 adds no new trade and instead makes two standing ones explicit, because
saying them plainly is the whole of what it can offer (ADR-0032 D-L).

**Invariant 7 has never been demonstrated, and as the product ships the poll cannot
demonstrate it.** There is no feedback Signal, no origin or causation chain, no depth
bound and no circuit breaker — not because they were cut, but because **there is no
producer of feedback Signals at all**. A Run's outcome is recorded as Run facts and read
by a person; the tracker poll skips every pull request by design, so Continuity's own
candidate is never observed back, and a merge is a human act nothing in the product sees.
The loop in "Flow 1, end to end" therefore ends at a human hand and does not feed itself.
This is now **§7 entry 19**, with its own trigger: the first time a Run's own outcome must
re-enter the Inbox without a human retyping it. Until then, invariant 7 is a rule about a
mechanism that does not exist, and no report may present it as exercised.

**Invariant 5 says a Run is "one durable, resumable attempt", and until increment 26
resume was not implemented.** That gap was recorded in increment 24 as a discrepancy
between the operating contract's durable invariant list and the product rather than
edited away, because changing a durable invariant is a product decision.

**It was settled on 2026-07-29, and settled the harder way** (ADR-0033, "After the
report"). The owner kept the invariant and required the mechanism: _"'Resumable' is not
incidental wording here; it is part of the intended semantics of a durable Run. The fact
that the mechanism is still missing should be treated as an implementation gap, not
resolved by weakening the invariant to match the current implementation."_ **Increment 26
built it** (ADR-0034), and what follows are the narrower truths that replace the
sentences above.

**What a continuation carries: a recorded answer, and nothing else.** A step is resumable
exactly when everything a later step needs from it is on the record, and that sorts all
five executors without a special case. An `inference` step's answer is on the record —
whole, schema-validated, in `run.step.completed` — so it is **replayed**, always, and no
model is invoked for it. A `command` step is **re-run**, every time: its report is
git-ignored local evidence and the tree it wrote is nowhere on the record. A `check` step
is **re-evaluated**, every time, and that is invariant 6 rather than caution — **no
verification is ever carried across a continuation.** A `delegation` step and a `publish`
step are **refused by name**.

**What a resumed Run is.** A **new Run** with its own id, attempt number, `started_at`,
`started_by`, `source_revision`, `trace_id`, `correlation_id` and `decision_id`, carrying
one field — `resumes_run_id` — that names the Run it continues. `run.interrupted` stays
terminal and every existing record stays exactly as true as it was: on an append-only
ledger, "continued" cannot mean "the record grows after it ended" without the record lying
about when the attempt ended, who ran it, and what tree it ran against. It is bound to the
Case, the Procedure version and the Check digests the prior Run pinned — any difference
refuses before anything runs — and authorized by the Case's **latest** Decision, read
fresh, which may not be the one it continues.

**The consequence, and it is correct rather than a defect:** a replayed answer is checked
against the **redone** command's report. If the report moved, the grounding Check fails,
the Case is not verified, and the honest next act is a fresh attempt. **A resumption can
end worse than a fresh attempt would, and it can never end better than the Checks say.**

**A delegated Run's work survives the loss of its workspace** (ADR-0046, ADR-0048). The
standalone clone is still temporary space, its path still never persisted, destroyed when
the Run ends — and the candidate it produced is not lost with it: a delegation step that
produces one also writes it to `.continuity/candidates/<sha256>.bundle`, a single-commit
git bundle named on the step by digest, size, commit and ref, from which a continuation
**restores** the identical candidate commit in a fresh workspace. A publishing Run is
continued under the origin Run's own candidate ref, so the `ls-remote` preflight refuses a
second branch under one grant. The artifact grants nothing: missing, altered or unusable,
it refuses by name and the delegated work is redone. What still refuses, by name: a
delegation step whose record names no candidate — every Procedure that delegates without
publishing, because an artifact is made only when a publish step is declared — and a
Procedure declaring two delegation steps, because the tree an intermediate one left is on
no record. This is **build-order step 8** in the development loop's §3, not a §7 deferral
entry, because it is a destination the product committed to — **landed**.

**No surface exposes a resume control, and the rule that keeps it off the page is not the
absence of semantics** — those are real from increment 26. It is ADR-0033's own cut, with
its own trigger unchanged: **a resumed Run is a Run, and a Run is work rather than a
Decision.** Studio prints the line and says why it is a line, and where a Run cannot be
continued it prints the fresh-attempt line and says **why**.

**Two trades this mechanism does not close, and one it does not create.** The **orphaned
process group**: when a Run's process is killed, its declared command's process group
survives it — C7 spawns detached precisely so a timeout can take the tree — so a
resumption started promptly can put a second copy of that command beside one still
running, and Continuity can see neither. That is true of a **fresh attempt** today, word
for word; resume changes only how quickly a person is likely to do it, and reaping it
needs the supervisor (§7 entry 2). The **publish window** — a process dying between the
provider confirming a push and the transition being appended — has one durable state and
one deterministic recovery (ADR-0047, ADR-0048): the ledger already names the candidate's
ref and commit from the step before the push, the grant preflight asks the provider about
every prior candidate of the Case and refuses a fresh Run while one stands, and a
continuation of the interrupted Run **finishes the act rather than repeating it** —
observing first, pushing only what is absent, opening only the missing pull request — so
§4.3's "one human act, one published candidate" holds across the crash too. A resumed
attempt of a publishing Run inherits the prior Run's candidate ref, which is the rule
build-order step 8 carries, and it needed no new deferral entry, because §7 entry 6's
broker apparatus already carries the trigger: _the first effect whose outcome was lost or
double-applied, or unattended dispatch_. **The last clause was missing from this sentence
until 2026-07-30**, when it was found and restored (ADR-0039 D-D). That is not a small
correction: increment 30 performed an unattended dispatch, and a session reading this
citation rather than the row it cites would have concluded — correctly, on the words in
front of it — that nothing had fired. The trigger **has** fired, and ADR-0039 D-D
adjudicates it.

Increment 27 adds one trade, and it is the increment's own honest limit (ADR-0035 D-Q).

**Continuity verifies the conditions a human declared, and cannot tell whether they could
have failed.** A Case whose completion conditions were already satisfied before its Run
started completes honestly and proves nothing about the work, and the product has no way
to notice — it would have to know what a command would have printed had the work not been
done, which is not a claim it can make. Increment 27 narrows this where the ask is a
**change**: a Case may now declare a condition about the paths a delegated worker touched,
judged from the runner's own observation, and a publishing Run whose scope condition fails
publishes nothing. It does not narrow it anywhere else. **A delegated Run whose Case
declares no condition about the change still publishes whatever the worker changed, and
the only defense is a human reading the recorded diff** — which is exactly the defense
that stood alone until now. Requiring such a condition was considered and refused: a
Case's completion conditions are the human's to declare and to review, and a product that
inserted one on their behalf would be deciding what "done" means.

**And the scope condition itself has two blind spots, which travel with it everywhere it
is named.** A **git-ignored** change inside the clone is seen by nothing: the diff is
computed with `git add --all`, so a file the worker created is visible but a path the
repository ignores is not, and the boundary observation does not see it either, because it
compares the **consumer's** tree and not the clone's. And a change list longer than **fifty
paths** is truncated, which the Check treats as a **failure** rather than a pass — it
cannot rule out a path it never saw, and passing on a list nobody read whole would be the
exact over-claim the Check exists to remove.

Increment 28 adds three trades (ADR-0036 D-Q).

**A pull request is not the change that was verified, and Continuity can only say what it
published.** The candidate branch carries exactly one commit on the revision the work was
verified against; what a provider renders is a diff against a comparison point **the
provider chooses and pins**, and when the base branch did not contain the revision the work
was based on, the page shows commits and files no Check judged. Continuity reads the
branch's tip at the moment of publishing, counts what came along, and prints it — on the
pull request, in the publish rows, and on the page. **What it does not do is predict the
provider's rendering**: measured on pull request #44, advancing the base branch changed what
a live comparison reported and did **not** change what the pull request showed, so a claim
about the page would have been a model mistaken for an observation. **And it does not
refuse, does not retarget the candidate, and does not rebase**, because a cleaner diff
bought by rebuilding on an untested base would trade the strongest guarantee this product
has — that the published tree is the tree the declared commands were executed against — for
a presentational one. A reviewer who reads the sentence and merges the whole thing merges
commits nobody verified; pushing the base branch first avoids creating the situation, and it
does not repair a pull request already open.

**And the gap grows with use.** Every act the product records in a consumer is a commit in
that consumer's own tree — Signals captured, Briefs, Procedures and Cases accepted, run
history captured — and pushing the base branch is precisely what the product refuses to do.
So a repository that uses Continuity drifts ahead of its own pushed base branch **as a
consequence of using Continuity**, and every candidate it publishes carries more of that
drift than the last, until a human pushes by hand.

**Fifty paths is a ceiling on what a scope condition can bound.** A change touching more
than fifty paths produces a change list Continuity read only part of, and the scope Check
fails rather than passing on evidence it never saw — which is right, and is also a wall. An
ordinary sweeping refactor is therefore outside what a scope condition can judge today: the
declared params scale by prefix, and the observation does not. The number is not raised,
because a larger one would let a Check pass on a list a person cannot read at review, and
the honest fix is a way to report observed scope over prefixes that nobody can yet
describe.

Increment 29 adds three trades (ADR-0037 D-R).

**A Profile records what a declared command said, and runs it by name.** So a project can
change what Continuity executes without any Continuity review at all, and nothing
refuses: the accepted bytes did not move, the binding resolves by **name**, and the fact
that describes the command is a record of a moment rather than a gate. The rescan is the
only thing that ever looks, and only when a human types `continuity init`. Refusing
instead was considered and rejected: Continuity cannot know whether a declaration moved
without re-reading it, so a surface that hinted at staleness would be inventing a claim,
and one that re-read on every command would turn every ordinary edit to a declared script
into a wall across the only road. What increment 29 buys is not a defence but a
**sentence**: the review now says which register moved and what accepting it does, and a
person who accepts a binding diff is told that it changes what every already-accepted
Procedure naming it will execute. **Saying so verifies nothing.**

**No surface can say which Profile version a Run ran under**, and none should. It is
derivable from ledger order and nothing derives it. A Run record has no profile field and
never had one; what it records is the `argv` it executed, which is the fact that matters,
and every superseded Profile stays reconstructible whole from its own acceptance event. A
surface comparing a recorded Run to the currently accepted Profile would be one step from
the staleness claim wording rule 3 refuses, and would be false besides — the Run did not
use a Profile version, it used a resolved command and recorded it. Nobody has needed the
answer in twenty-nine increments.

**A Profile is accepted on the second scan, not the one that was read.** `continuity init`
prints one deterministic scan's diff; `continuity init --accept` runs another and accepts
that. On one machine with one operator the window is seconds, and the `profile-change`
Decision records the diff that was **actually** accepted, so the record cannot lie about
it — but nothing requires a person to have read the first one at all, and no gate pretends
otherwise. A digest-pinned review flag was refused for the reason §4.3 already gives about
entry 3: at one owner reviewing his own project the reconstruction has never been
ambiguous, and the anti-ratchet rule gives no credit for a mechanism before it is needed.

Increment 30 adds three trades, and all three are what an unattended pass found rather
than what it built (ADR-0038 D-S).

**A timer's writes are the operator's business too.** Increment 22 said a timer's _runs_
are bounded by the operator's own line and only its _publications_ are bounded by the
product. That is true and it was not the whole truth. A line that finds nothing still
writes: a poll of an unchanged tracker appends one `signal.deduplicated` per open ask,
every firing, replaying the ledger once per ask, into a file with no size bound. The event
is kept because it is a fact — an ask was observed again — and because it is what makes
deduplication auditable rather than silent; suppressing it was considered and refused, on
the grounds that a record which went quiet because the news was boring would be a record
choosing what to tell you. What changes is that the product now says the cost out loud,
and that **an operator choosing an interval is choosing a growth rate**. §7 entries 1 and
18 carry the triggers with numbers, and measured on real history in increment 30 **neither
has fired**.

**A declared command is not Continuity, and since C3 the door it walks through is open.** A
`command` step runs the project's own script **by name**; the script's body is unreviewed
(increment 29's own trade), its environment is the reviewed allowlist and every real one
contains `PATH` and `HOME` because a real script needs them, and since C3 the writer lock
is **free while a step executes**. So a declared script that called `continuity case accept
<id> --reason <code> --may-publish` in the consumer's own tree would succeed — where before
increment 22 it would have deadlocked, which was a barrier nobody designed and which is
gone. **It grants nothing a process running as the operator did not already have**: that
process can append to the ledger file with a text editor, which this section has conceded
from the beginning. What a schedule removes is the only thing that ever watched it — a
person, in front of a terminal, within seconds. **No mechanism is built**, because a marker
in a child's environment is removed by `unset`, a refusal something can delete is theatre,
and a re-entrancy ban would break a project whose script honestly calls `continuity list`.
It is written down here, where the other honest weaknesses live, and §7 gains nothing:
filing a row for a defence nobody can describe is the debt §8 refuses.

**An unattended Run says everything to nobody.** The readout, the honest limits, the
base-branch note, the count of commits no Check judged — all printed to a log file the
operator may never open. The **record** carries the facts and is complete; the **prose**
that qualified them was written for a reader who was not there. That is a cost of running
unattended rather than a defect to repair, and the alternative is worse: a product that
decided later which of its qualifications you still need to see would be a chooser by
another name. It also means the product cannot tell you whether anybody would notice if it
went wrong, and it never claims to — there is no field, badge or sentence anywhere saying a
Run was unattended, automatic, or that nobody was present, because Continuity cannot see
whether a person is present and a guess in the shape of a fact is the thing it refuses
everywhere else. What a Run records about who started it is exactly the string the caller
typed into `--actor`, and every surface that shows it says the product authenticated none
of it.

Two of them narrowed when §5 landed: C1 made a truncated tail transition-atomic rather
than merely line-atomic, and C6 closed the acceptance window. Neither removes the
underlying trade — between owner commits, the record is still only as durable as the
disk — and nothing else in §5 bought safety at all. C2, C4, C5 and C8 bought honesty,
which is the currency this product is actually denominated in; C3 bought one constraint's
removal and paid for it with the four trades above.
