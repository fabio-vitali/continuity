# ADR-0025: Delegation — Flow 1, step 1

- Status: **Accepted** (2026-07-27; Fabio's "go" on the increment-17 closing report)
- Date: 2026-07-27
- Scope: increment 17 — **delegation**, the core spec's §6 step 1, in its
  minimal form. A coding agent the consumer declares runs in a standalone clone
  Continuity makes and destroys, against a digest-pinned Brief a human accepted;
  Continuity observes the workspace diff itself rather than asking; the
  consumer's declared tests then run **in that clone**; and the declared Checks
  are the only thing that decides. Exit is an observation. Nothing is applied,
  pushed, or merged.
- Supersedes nothing. Extends ADR-0024 (the format revision), whose reserved
  `delegation` executor this record defines, and marks it Accepted.

## Why this increment exists, and what fired it

The core spec's deferral ledger (§7) says entry 4's trigger is **owner-fireable
— a product decision, not an external event**, and ADR-0024's own candidate list
said in as many words that "Flow 1 starts when the owner starts it, in those
words". On 2026-07-27 Fabio said it: _"you can start the delegated-run loop."_
The increment-17 design session had been briefed to build the runner's hermetic
arc proof; that brief was superseded by the owner's decision, and the arc proof
is re-filed as increment 18's first candidate with its full design preserved.

This is the first time Continuity runs work it did not specify line by line.
Every guarantee that makes that tolerable was already built — versioned
Procedures, accepted artifacts pinned by digest, the human-floor Decision,
Checks as the only verdict, the source revision a Run names, process-group
control — and this increment assembles them rather than inventing new ones.

## Decision

### D-A. The worker is a reviewed bound command — Continuity never chooses a coding agent

A `delegation` step names a **`worker_ref`**: the name of a bound command in the
accepted Project Profile, exactly as a `command` step names a `command_ref`. And
a `brief_ref`. Nothing else. There is no worker catalog, no worker profile, no
model selection, and no per-run choice of agent — and the schema makes them
unrepresentable rather than merely unused: a contracts test offers a delegation
step carrying `model`, `worker_profile`, `isolation` and an `objective`, and each
is refused.

The human floor is where it already was. The consumer declares a script in its
own `package.json`; a human binds it with
`continuity init --accept --bind-command <name>`; the binding is recorded in the
accepted Profile and pinned by an acceptance the ledger holds. Nestfolio's real
worker entered exactly that way (D-J).

**Three refusals, by name** (`assertWorkerRefsBound`, applied at
`procedure accept` and again at Run time, because a later Profile version may
have dropped a binding a Procedure still references):

1. a `worker_ref` the accepted Profile does not bind;
2. a `worker_ref` that is the role-named `test` binding — whose 120 s / 1 MiB /
   three variables were reviewed for running a suite, not for running an agent;
3. one name used as both a `worker_ref` and a `command_ref` in one Procedure —
   a binding is reviewed as one thing or the other.

**No bound was widened anywhere.** The `test` binding's 120 s / 1 MiB / three
variables are untouched, and a worker binding gets the same scanner defaults.
That is also this decision's one honest scar: `command-spec` has permitted
`timeout_ms` up to an hour since increment 1, D-A says a worker binding "uses
its own reviewed values inside those existing ceilings", and **no surface exists
to say them**. The real run finished 508 ms inside 120 s (D-J). Filed.

**Credentials.** They reach a worker only through the reviewed `env_allowlist`,
and Continuity neither supplies, stores, nor logs them. The honesty label stands
wherever the worker is described, in the record itself and not only in prose:
`isolation: "workspace-isolation-not-a-security-boundary"`. The agent runs under
the owner's OS user; §9's admission is unchanged.

**The Brief reaches the worker on stdin**, bounded — never an interpolated
argument, never a file planted in the clone (which would pollute the diff),
never the environment. A worker that closes its stdin unread is its own choice:
the resulting EPIPE never fails a Run, and a test pins that.

### D-B. The Brief: the ninth noun, entering where §6 says it enters

A **Brief** is Markdown the consumer commits under
`.continuity/briefs/<id>.<version>.brief.md` and a human accepts with
`continuity brief accept <path> --reason <code>`, which records a Decision and a
`brief.accepted` event pinning the digest of the exact bytes reviewed. It is
`procedure accept`'s mechanism unchanged, and every guarantee comes with it:
Continuity never writes a Brief; a file has no authority by presence; a Brief
edited after acceptance refuses by name; a changed Brief is a new version, never
a rewrite.

Three decisions inside it, each a narrowing:

- **The digest is over the file's own UTF-8 bytes**, not over a canonical
  serialization. A Brief is prose, and the bytes _are_ what the human read;
  there is no formatting-insensitive reading of a sentence.
- **The event carries the digest and the byte count, never the text.** C6b put
  the Profile _into_ its acceptance event because a Profile is small and the
  completion rule needs to reconstruct it. A Brief is free text that can carry
  kilobytes per acceptance, and nothing needs to reconstruct it: the file is in
  the consumer's own git. A test asserts the text is absent from the event.
- **A Brief is bounded at 64 KiB** and refused empty. The bound is not taste: it
  is written to a worker's stdin, and it is also true that a Brief longer than
  that is not a thing a human reviews.
- **Identity comes from the file name**, because Markdown cannot name itself the
  way a JSON definition does. `brief accept` therefore refuses any path but the
  canonical one, and refuses a name that declares no identity at all.

**The Brief is system-input and never system-output.** Nothing a worker prints
becomes an instruction, a parameter, or a change to what Continuity does next;
the only thing read back from a delegated run is Continuity's own observation.

**The name collision, resolved rather than tolerated.**
`continuity agent brief` — the read-only rendering of what a pending `inference`
step needs — became **`continuity inference brief`**. No committed record pins a
command name, so there is no alias and none is wanted; the old spelling produces
a message saying where the command went. Call sites, enumerated: `args.ts` (the
command kind, the new `inference` case, the `agent` signpost), `cli.ts` (the
dispatch case and the help text), `render.ts` (`renderAgentBrief` →
`renderInferenceBrief`), `application/agent.ts` (`agentBrief` →
`inferenceBrief`, with `AgentBrief{Input,Step,Result}` renamed to match),
`core/src/index.ts`, `agent-submission-source.ts`'s remediation line,
`project-definitions.ts`'s doc comment, `application.test.ts`, `cli.test.ts`,
`tools/consumer-test`, and `tools/demo`. `continuity agent submit` is
deliberately untouched: a submission is the external agent's act, and the rename
resolves the _word_ "brief", not the actor.

### D-C. The workspace: a standalone clone, and where the tests run

A delegated Run creates its workspace with a local `git clone --no-hardlinks` of
the consumer repository at HEAD, into Continuity's own temporary directory.
Ignored and untracked files structurally cannot reach it — the same guarantee
the real-consumer runner's tracked-bytes copy makes, and a test proves it with a
planted ignored file. `--no-hardlinks` keeps the clone's object store its own.
The consumer repository is read; it is never written.

**Every subsequent `command` step in a Run that has a delegation step executes in
the delegated workspace.** That is not an optimization: without it the declared
tests would judge the wrong tree, and "the Checks verified the agent's work"
would be false. The workspace is created lazily by the first delegation step, so
a command step _before_ one still runs where it always did, and the Run record
says which tree each step ran in (`workspace: consumer-root | delegated-workspace`).
Scenario m makes it falsifiable rather than asserted: the fixture's suite fails
at HEAD, passes in the clone after the worker's edit, and **still fails in the
consumer's tree afterwards**.

The clone's baseline is the Run's own `source_revision` (C4 — this is what it
was for), so no second revision field exists. The diff is taken against that
baseline rather than against `HEAD`, which is why a worker that **commits** its
work is observed exactly as one that leaves it in the working tree; a test pins
that case specifically.

The clone is disposed however the Run ends — verified, failed, refused, or
thrown — because the disposal is a `finally` around the whole step loop.

**One thing deliberately not done: the clone keeps its `origin` remote.** A
clone knows where it came from, and ordinary code can walk back there. Removing
the remote would be a half-measure that reads as containment; the product's
answer is D-F, which notices. Scenario m's escaping stand-in uses precisely that
route, so the honest hazard is the one the proof exercises.

### D-D. Exit is an observation; the Checks are the only verdict

The worker's exit code, signal, duration and bounded stdout/stderr are recorded
on the delegation step and change nothing. A non-zero exit does not fail the
Run, exactly as a non-zero `command` exit does not — and the step's own `status`
mirrors the exit for the same reason a command step's does, so the two executors
read alike. Only a timeout, or a worker that produced no exit code at all, fails
the step closed: there is no trustworthy observation of a process that was cut
off, and the Run says so rather than judging one.

**Invariant 6 is exercised harder here than anywhere in this product's history**,
and no surface implies otherwise: the run outcome line says the exit "is an
observation and decided nothing", and `inspect run` says it "decided nothing" in
the delegation step's own bounded output. A test drives a worker to exit 3 and
asserts the Run still completed and the Checks still decided.

### D-E. The diff is Continuity's observation, never the agent's claim

After the worker exits, Continuity computes the workspace diff itself with
bounded read-only git commands in the clone. It never asks the worker what it
changed and never parses the worker's account of its own work. The record
carries the changed paths, the file count, the insertions and deletions, and a
content-addressed reference to the patch; evidence non-retention is unchanged, so
a fresh clone reads the payload as `not-retained`.

One mechanical note, because it is a write: the diff stages the clone's index
(`git add --all`) before diffing, which is what makes a file the worker
**created** visible at all. It writes the clone's index and no working file, in
a directory Continuity made and will destroy, and it respects the project's own
ignore rules so ignored build output stays out of the observation.

**Producer identity enters here**, as entry 4 said it must: one optional field on
`evidence-reference`, `runner | worker`. Absence means `runner`, which is what it
always meant — until delegation there was no second possible producer, which is
exactly why §4.5 said no field was needed. A delegated run states it explicitly
on every observation it records: the worker's captured output is `worker`, the
diff and the boundary observation are `runner`, and a command step running in the
delegated workspace records `runner` too, so a reader of a delegated run's record
sees a producer on every piece of evidence in it. The two `runner` constants
inside `delegation_result` are `const` in the schema, not enums: a worker-produced
diff is unrepresentable rather than merely unwritten.

`inspect run` deliberately surfaces **Continuity's observation** as the
delegation step's bounded output — a system-authored header naming the boundary
verdict and the diff's shape, then the observed patch — and deliberately does
**not** surface the worker's stdout. That output is Proof in the record and is
read by nothing; putting it where a reader looks for facts would invite it to
be read as one.

### D-F. The boundary observation — what makes entry 5's trigger able to fire

Entry 5 (the enforced sandbox) is deferred behind the trigger _"an agent run
mutates something outside its workspace"_, which the core spec calls
"unfalsifiable without" the independent workspace diff. A diff of the clone
cannot see outside the clone, so the diff alone does not deliver it.

Therefore the delegated run reads the consumer repository's own HEAD and
working-tree status **immediately before and immediately after the worker runs**,
records both readings and the verdict, and **fails the Run** when they differ.
Not a warning: a Run whose worker reached back into the tree it was cloned from
has no verdict worth taking, and the declared suite is never run.

**One exclusion, named in the record itself.** The comparison skips
`.continuity/` — the directory the Run is writing its own record into. A
difference there is Continuity's act, not the worker's. The record carries
`excludes: ".continuity/"` beside the readings so no reader has to infer it, and
the real run (D-J) is what proves the exclusion earns its keep: the copy's
profile and ledger changed while the worker ran, and a whole-tree comparison
would have failed the Run on Continuity's own writing.

Scenario m proves both halves against a real process. The escaping stand-in
reads `git remote get-url origin` in its clone, walks back, and writes a file:
**nothing prevents it**, the file is there afterwards, the boundary observation
names the path that crossed, and the Run fails on that observation with a summary
that says "workspace isolation is a label, not a boundary".

### D-G. Cancel basics, in the minimal honest form

The worker is executed by **the same `ChildProcessCommandRunner` a `command`
step uses**, widened with a working directory and a bounded stdin. That is the
strongest available form of "the two must not drift": there is one
implementation of the process-group discipline, the output caps and the timeout,
so a worker inherits C7 rather than re-deriving it. A test drives a worker that
spawns a grandchild which outlives it, and proves the grandchild dies with the
process group — the increment-15 test's shape, through the worker path.

**SIGINT to the CLI terminates the worker's process group before the process
exits.** The listener signals the group, detaches itself, and re-raises the
signal with the default behaviour restored, so the CLI still dies the way it
would have. It is installed for both executors, deliberately: a Ctrl-C that
leaves a test suite's children running was always the same hazard, and one
implementation cannot drift.

**`continuity run cancel` is cut**, and filed with deferral entry 2: a second
process telling a running one to stop needs a cancellation channel, which is the
queue/heartbeat family's machinery and not this increment's.

### D-H. C3 stays cut — with a sharpened trigger, recorded as a tightening

This increment's delegated run is **synchronous**. One `continuity run start`
spawns the worker detached — a process-group leader, which is what "detached"
means in §6's sentence about Factory — waits for it, computes the observations,
runs the remaining steps and returns, with the writer lock held throughout. The
same shape a `command` step has today, with a longer step.

C3's enabling condition is not that entry 4 fired; it is that **a run outlives
the invocation that started it**, because only then is a persisted liveness
marker meaningful and only then is `recordInterruptedRuns`' inference
("execution pending ⇒ the process is gone") unsound. That has not happened.
**Recorded as a tightening, strictly narrower than what ADR-0023 filed: C3 lands
with the first delegated run that outlives the invocation that started it.**
Increment 15's lock-premise test stays green and untouched — it is the thing that
goes red the day someone releases the lock, which is its whole point.

**The honest cost.** A delegated run blocks every other write in that project
for its whole duration. On the real path that was 122.5 seconds; with a longer
reviewed timeout it would be longer. §9 already admits the trade, and delegation
makes entry 2's observed trigger — "a user blocked by the lock during a real
run" — far likelier to fire. If it fires, C3 and entry 2 come back together,
with evidence.

### D-I. The proof in the chain: consumer scenario m and demo scenario N

Hermetic, `$0`, no model. A fixture project built at test time as a real git
repository, whose declared level-1 suite **fails at HEAD**: one number in its own
source is wrong. It declares its own worker — a deterministic stand-in, labelled
as such wherever it appears, and a _real_ detached process that reads its Brief
on stdin and really edits code — commits a Brief and a delegation Procedure, and
a human accepts each. One Run walks the whole arc, and thirty assertions pin it:
the Brief pinned by digest, the clone made, the worker run, the diff observed by
the runner, the suite run **in that clone**, all three assertions judged, the
boundary clean, the clone destroyed, and the project's own tree left still
failing.

The refusals are proven deliberately, because a rule nobody has broken on
purpose is a rule nobody has tested: an unbound `worker_ref`, a `worker_ref`
naming the `test` binding, one binding used as both worker and command, a Brief
edited after acceptance, a capture target inside the repository, and a capture
target that already exists. Plus the escaping stand-in in its own twin (D-F).

Demo scenario N narrates the same arc in plain words and ends as narrated,
including both honesty notes: the clone is not a sandbox, and nothing was
delivered.

### D-J. The first real delegated run — authorized, performed once, recorded here

**The ask, and the answer.** Asked once, in plain words, after the whole
hermetic chain was green: whether to spend one real delegated run against
Nestfolio with his own coding-agent CLI, and which binding to declare. Fabio
answered **"Yes, with Claude Code"** on 2026-07-27. Continuity named nothing:
the CLI, the flags, and the model in them are the consumer's own script.

**Nestfolio's four preparatory acts**, each committed locally in its own tree by
this session acting as its authorized contributor, none pushed or tagged:

- `11e4888e` — one declared worker script in `package.json`
  (`"delegated-worker": "USER=$(id -un) claude -p --permission-mode acceptEdits --model sonnet"`),
  the committed Brief `.continuity/briefs/project.document-level1-core.1.0.0.brief.md`,
  and the committed delegation Procedure
  `.continuity/procedures/project.delegate-then-verify-level1.1.0.0.procedure.json`;
- `a4a860e0` — the superseding accepted Profile binding `delegated-worker`
  beside the untouched role-named `test` binding, plus the three acceptance
  transitions for the Profile, the Brief and the Procedure. Captured from a
  disposable tracked-bytes copy and committed by hand, the increment-13 shape:
  the product wrote none of it into the tree. Seam checked before the hand
  committed — the captured ledger begins byte-exactly with the committed
  40-event prefix and appends `seq` 41–46 without a gap.

**The environment finding, which the real path produced and the hermetic chain
could not.** The reviewed `env_allowlist` a bound command carries is the
scanner's three variables — `PATH`, `HOME`, `LANG` — and under exactly those,
Claude Code refused: _"Failed to authenticate: OAuth session expired and could
not be refreshed."_ Bisected: it needs **`USER`**. No bound was widened and no
surface was added. The consumer's own script derives it — `USER=$(id -un)` —
which needs nothing but `PATH`. That is the honest resolution and it is worth
being explicit about what it does and does not mean: the allowlist bounds what
Continuity **hands over**, and it never was a containment boundary; a script
that can run `id` can compute anything it likes. §9 says as much already. What
the episode does show is that **no surface exists for a consumer to review a
different `env_allowlist` for a worker binding** — `--bind-command` yields the
scanner's defaults and nothing else. Filed for increment 18.

**The ninth recorded run, and the first delegated one — recorded verbatim.**
Driven by hand from outside this repository (nothing here encodes a path into a
consumer; guard 1 stays at zero exceptions), in the same shape every recorded
act has used since increment 10: a disposable copy of the tracked bytes at
HEAD, the packed binary in a sidecar, the arc driven through that binary alone.

```text
  source HEAD: a4a860e0eefdeed41e2394b51c40b8d9c2697c04
  source working tree: clean
  tracked files at HEAD: 3751
  rescan against the committed acceptance: no change
  Signal: accepted — sig-2ec6f914e75d
  Case: case-c9a5fc710a53, accepted by the per-run human-floor Decision

  exit 0, wall clock 122.5 s
  execution succeeded; verification passed. Run run-e593cfb8d95a
  source revision the Run names: {"head":"f014ec32d8e1bc775d5ccfd992906391f729c3d8","dirty":true}

  the delegation step:
    worker_ref: delegated-worker
    brief: project.document-level1-core@1.0.0 sha256:20932a7d529896883ba7c37f125664ce5fe5df9524d01fe18576efbb1ed6135c
    workspace: standalone-clone, workspace-isolation-not-a-security-boundary
    base revision: f014ec32d8e1bc775d5ccfd992906391f729c3d8
    exit 0, signal null, timed out false, 119492 ms
    worker stdout: 612 bytes, producer worker, sha256:6d4b62125434e1630c0aeb8422401de39baa08c1bb32eb9b22f1294351e1af07
    worker stderr: 0 bytes, producer worker
    runner-observed diff: 1 file(s), +22 -0, producer runner
      changed paths: continuity/level-1/src/core.mjs
      patch evidence: sha256:842930f882df3662fd1807458c584859239a60e325abb86015950ecb5460b33b (1963 bytes, truncated false)
    boundary (producer runner, excludes .continuity/):
      before: HEAD f014ec32d8e1bc775d5ccfd992906391f729c3d8, changed []
      after:  HEAD f014ec32d8e1bc775d5ccfd992906391f729c3d8, changed []
      unchanged: true

  the declared suite ran in: delegated-workspace
    the bound command exited 0
  the test Check judged 14 declared assertions:  ✓ 14 of 14

  summary: Case case-c9a5fc710a53 is complete: every declared Check passed with Proof.

  source after: HEAD unchanged, working tree exactly as it was
  git status in the copy: .continuity/ledger/events.jsonl
  the committed ledger: still the byte-exact prefix, 37 events appended from event 46
  the observed diff was handed over: 52 lines, 1963 bytes
```

**What it proves, said exactly.** A coding agent nobody at Continuity chose
did work nobody at Continuity specified line by line, against a Brief a human
accepted and a digest pinned; Continuity observed what changed rather than
asking; the consumer's own declared suite ran **in the clone** and its own
declared Check judged all fourteen assertions on their own names; the boundary
observation held; and the clone was destroyed. **Invariant 6 in its strongest
form to date.**

**What it does not prove.** One agent, one Brief, one consumer, one run. The
worker's exit code was 0, so the "a non-zero exit changes nothing" branch was
exercised hermetically and **not** on the real path. The boundary observation
held, so the failing branch is likewise hermetic only. And the record names the
**copy's** HEAD, `dirty: true`, because the acceptance state the Run wrote in
that copy differs from the copy's own commit — the same honesty note ADR-0024
D-D made, appearing again exactly where it should.

**Two costs the real path exposed.**

1. **The worker finished 508 ms inside its reviewed timeout** — 119 492 ms of
   120 000. It passed, and it very nearly did not. The worker binding carries
   the scanner's defaults, which were reviewed for running a test suite; a real
   coding agent is a different shape of thing, and D-A anticipated exactly this
   ("a worker binding uses its own reviewed values inside those existing
   ceilings" — `command-spec` permits up to an hour) without a surface to say
   it. Increment 18's first mechanical item.
2. **The `.continuity/` exclusion earned its keep on the real path.** The
   Run wrote its own profile and ledger into the copy while the worker ran; a
   boundary observation that compared the whole tree would have failed the Run
   on Continuity's own writing. The exclusion is named in the record itself
   (`excludes: ".continuity/"`), so no reader has to infer it.

**Nothing was applied.** The diff left as a patch file the operator named,
outside the repository, and nothing else. Neither this session nor the product
applied it, and the product has no way to: no branch, no push, no pull request.
**The run's ledger suffix evaporated with the copy** — Fabio did not ask for it
to be committed, and a non-committing run remains the standing proof that the
default did not move.

**Nestfolio ends this increment at exactly seven unpushed commits, tree clean**,
five paths different from `e97f9733`: `package.json`, the Brief, the Procedure,
the profile, and the ledger.

### D-K. Handing the diff to the owner — the one new surface

`continuity run start --diff-out <path>` names a fresh file, outside the
consumer repository, to receive the observed diff before the clone is disposed.
It reuses ADR-0022's capture rules verbatim and for the same reasons: the path
must not resolve inside the source repository (checked against both the resolved
and the realpath forms, as the runner's does), must not already exist, is never
overwritten (`flag: 'wx'`), and the refusals name the rule and never echo a
path — a test asserts the message does not contain what the operator typed.
Unset, the diff evaporates with the clone, and that stays the default.

Two rules the capture inherits and one it adds. It is judged **before anything
runs**, so a refusal can never arrive after a worker has already done its work.
It is written **only after the boundary observation held** — never hand the
owner bytes from a broken boundary. And `--diff-out` on a Procedure with no
delegation step is refused outright rather than silently ignored.

This is **not** §6 step 3: no branch, no push, no pull request, no credential,
no external effect of any kind. The human applies the patch by hand or does not,
and the product has no way to do it for them.

It was not cut. It was the first thing on the cut list and the increment did not
overrun.

### D-L. `mutating` stays false, and the surfaces stop being coy about it

**The flag's definition, in exactly these words:** `mutating` means _this Run
changes something outside Continuity's record that a human owns_ — the
consumer's tree, a remote, a tracker. A delegated Run changes none of those. The
worker writes in a directory Continuity created in temporary space and destroys;
the consumer's tree is read and never written, and D-F proves it per run. So a
delegation Procedure is `mutating: false`, project Procedures still may not
declare `true`, and the standing prohibitions on mutating Procedures and on a
mutation-approval gate are untouched.

Saying so is necessary because `mutating: false` on a Procedure that runs a
coding agent reads as evasion otherwise. The counterpart is therefore on every
surface that shows a delegation step, and in the record itself: the run outcome
line says "workspace isolation, not a security boundary: the worker ran under
your own OS user and nothing confined it"; `inspect run` says the same; the demo
says it in plain words; and the event carries
`isolation: "workspace-isolation-not-a-security-boundary"` as a schema `const`,
so no other claim is representable.

### D-M. Self-hosting: eleven facts, and why no twelfth

**Eleven.** This increment's new artifacts — a Brief, a delegation step, a
worker binding — do not enter **this repository's** committed record: the
delegated runs happened in the hermetic fixture and in the testbed. A fact about
a record this repository does not hold would be decoration. The twelfth ("every
committed Brief still hashes to the digest its acceptance recorded") is filed as
earned the day this repository delegates on itself, which is a rung-2 event and
not this increment. The count is not a score: increments 13 and 15 declined one,
14 earned one, 16 re-shaped one, and this one declines one.

**The contradiction check the previous brief asked for, answered.** Nothing here
relies on fact eleven's old absolute reading; no ledger was converted; no second
seam was created; the ledger is 368 events with its one seam, exactly as
increment 16 left it. Every schema change was additive to version-scoped
vocabulary, which is why the envelope widened rather than freezing anything
(see the deviations). **This increment adds nothing a later epoch could break
the way it broke fact eleven.**

**This repository's increment-17 Case:** committed proposal
`.continuity/cases/increment-17.case.json`, the same eleven conditions, opened
with `case open --from`, accepted with the human-floor Decision, and run on the
already-accepted `project.increment-is-complete@1.0.0` — bytes and digest
untouched. The ADR number derives as increment + 8 → 25; no constant in
`tools/self-host/` changed.

### D-N. The two Review Drafts — decided, since Fabio said "scegli tu"

**Neither is retired or merged, and each is given a stated jurisdiction.** The
core spec owns product direction, the deferral ledger, and the destination; the
architecture document owns the structural read — runtime topology, the
application boundary, target source organization, telemetry conventions, the
consumer boundary, and the safety/privacy boundaries. **Where they overlap, the
core spec governs and the architecture document stops restating it.** Ten lines
of header note in each, landed at checkpoint 1.

The reasons, recorded: nine documents cite the architecture document, several
ADRs bind decisions to its sections, and it holds material the core spec never
absorbed — retiring it would orphan real content and break citations. The
substantive consolidation (removing the restatements the rule now makes
redundant) is filed as increment 18's first small item, because folding
documentation work into the largest increment this product has attempted is how
both get done badly. The rule landed first so that this increment's own edits to
either document were bounded by it.

The core spec's §6 header also gained the one sentence this increment earned:
**Flow 1 has started, and step 1 landed here.** Steps 2, 3 and 4 remain
unadopted and each still needs its own increment and its own ADR.

## The enumerated expectation diffs

Increment 16 could not claim scenarios and demos byte-untouched; this one nearly
can. **Every changed expectation is listed here; anything not on this list is
byte-untouched**, and the list is short because delegation added a capability
rather than revising a vocabulary.

**Consumer scenarios (`tools/consumer-test`), a–l:**

1. Scenario e's `continuity agent brief` invocation and its assertion text
   became `continuity inference brief` — the whole of the rename's surface in
   scenarios a–l. Nothing else in a–l changed.
2. Scenario **m** and its escaping half are new: 325 assertions → **355**.

**Demo scenarios (`tools/demo`), A–M:**

3. Scenario E's `agent brief` invocation became `inference brief`.
4. "All thirteen endings" became "All fourteen endings".
5. Scenario **N** and its two closing paragraphs are new.

**Unit and contract tests:**

6. `canonical-schemas.test.ts`: 16 event types in 21 branches → **17 in 22**;
   the version sweep covers 0.5.0; `signal.captured` is now admitted at 0.4.0
   **and** 0.5.0 (the widening rule, below); `CURRENT_EVENT_SCHEMA_VERSION` is
   0.5.0 and the refused-version probe moved to 0.6.0; procedure-definition
   accepts 0.4.0 and refuses 0.5.0; four new tests — the Brief acceptance
   envelope, the Brief Decision kind, the delegation step's closed shape, and
   producer identity on evidence.
7. `cli.test.ts`: the ledger's `schema_version` assertion 0.4.0 → 0.5.0; the
   `agent brief` invocation → `inference brief` plus a new test that the old
   spelling signposts; a new `continuity brief accept` block (four tests); one
   `describe` renamed to "the inference surface".
8. `application.test.ts`: `agentBrief` → `inferenceBrief` and its `describe`
   renamed; a new Brief-acceptance block (four tests); a new delegation block
   (seven tests); a new worker-binding refusal block (four tests).
9. `runtime.test.ts`: three new tests — the Brief on stdin in a named working
   directory, a worker that never reads it, and the worker's process tree.
10. Two new test files: `packages/runtime/src/project-briefs.test.ts` (nine) and
    `packages/runtime/src/delegated-workspace.test.ts` (eleven).
11. `test-doubles.ts`: a `StubBriefSource`, a `StubWorkspace`, a
    `DELEGATION_PROCEDURE` and a `WORKER_COMMAND`; `StubCommandRunner` now
    records its invocations so a test can assert **where** a step ran.

**Documentation:** the two jurisdiction notes (D-N) and the core spec's §6
header sentence. Nothing else in either document changed.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this
session's. On the record:

1. **The envelope widens rather than freezing, and the rule is now written
   down.** ADR-0024 froze six shapes at the seam because their vocabulary
   changed. 0.5.0 changes no existing field: it adds `brief.accepted`, the
   `delegation` executor value, and optional fields. So the current shapes'
   version range widened to `["0.4.0", "0.5.0"]` instead of six new
   `-through-0-4` files. **The rule, stated in the envelope's own description:**
   a change that retires or alters an existing field freezes the old shape; a
   purely additive change widens the range, because nothing becomes unreadable
   and nothing retired becomes writable. ADR-0024's sentence that the step
   executor enum is `command | check | inference` at 0.4.0 is superseded only in
   that `delegation` is now also admissible there — a value no 0.4.0 writer ever
   existed to write. **The frozen `agent` alias is untouched**, and its fence
   test still asserts exactly one file uses it.
2. **Enums that grew, listed rather than glossed.** The handoff said
   `delegation` "is the only value this increment adds". Three others did,
   all additive and none in the executor or status families: `brief.accepted`
   (event type), `brief-acceptance` / `brief` (Decision kind and target), and
   three evidence `kind` values (`worker-stdout`, `worker-stderr`,
   `workspace-diff`), plus the new optional `producer` enum. Recorded here
   because "the only value" would otherwise read as a claim this increment
   cannot make.
3. **No new reason code.** A boundary breach fails the Run with `other` and a
   message that names exactly what happened. `rejected`/`cancelled`/`unknown`/
   `inconclusive` stayed out, and so did a `boundary-violated` that would have
   been a fifth added value. A reason code for it is filed for increment 18;
   `other` on the sharpest failure this product can record is not comfortable,
   and saying so is the point of writing it down.
4. **D-K's flag landed at checkpoint 3, not 4.** `startRunCommand` gained
   `diffOut` with the executor that produces the diff; shipping the executor at
   checkpoint 3 with no way to reach the flag would have left a checkpoint green
   over an unreachable path. The surfaces that _render_ it stayed at
   checkpoint 4.
5. **D-J's ask moved before Nestfolio's scope items 1–4.** Item 1 is the worker
   script, and its contents are the answer to the second half of the ask
   ("confirm the binding he wants declared"). Asking after writing it would have
   been asking about a decision already taken.
6. **`inspect run` speaks the delegation step inside the unchanged 0.3.0
   explanation contract**, as the handoff's standing-state line required. The
   step's `executor` is `delegation`, its `action` names the worker and the
   Brief, `(in the delegated workspace)` is appended to a command step's action
   when that is where it ran, and the delegation step's `bounded_output` carries
   a system-authored header (boundary verdict, diff shape, isolation label)
   followed by the observed patch. No field was added and no version was bumped.
7. **The `agent brief` spelling produces a refusal that signposts**, not an
   alias. C5's frozen alias exists for pinned bytes; no committed record pins a
   command name, so this is a message and not a compatibility surface.
8. **`utf8ByteLength` moved to `packages/core/src/bytes.ts`** so the Brief's
   size bound and the composed-context byte count share one implementation.
   `core` still imports no `node:*` builtin and uses no host global.
9. **The diff stages the clone's index before diffing.** Without `git add
--all` a file the worker _created_ is invisible to `git diff`. It writes the
   clone's index and no working file.
10. **The clone keeps its `origin` remote** (D-C), and scenario m's escaping
    stand-in uses it. Removing it was considered and rejected as containment
    theatre.
11. **The one real act was driven by a hand-written script outside this
    repository**, because `tools/real-consumer/run-real-consumer.mjs` is
    hard-coded to the command+check Procedure and this act needed the delegation
    one. Widening that runner was out of scope; encoding a consumer path here
    is forbidden with zero exceptions. The script took the source root from the
    environment, exactly as the runner does.

## Consequences

### Positive

- **Continuity ran work it did not specify, and the guarantees held.** A real
  coding agent, chosen by the consumer, produced a change nobody at Continuity
  wrote; the product's only claims about it are its own observation of what
  changed and the verdict of a Check a human declared. Invariant 6 has never
  been exercised this hard.
- **The human floor grew from three accepted artifacts to four**, and every one
  of them is pinned by digest at load: the Profile binding the worker, the
  Procedure, the Brief, and the per-run Decision.
- **The unenforced boundary became observable.** Entry 5's trigger was
  unfalsifiable before this increment; it is now a recorded fact on every
  delegated run, and scenario m proves the failing branch against a process that
  really escapes.
- **The two executors cannot drift.** A worker is run by the command executor,
  so C7's process-group discipline, the output caps and the timeout are one
  implementation with one set of tests.
- **The tests judge the agent's work.** A command step after a delegation step
  runs in the clone, and the fixture makes it falsifiable: the same suite still
  fails in the consumer's tree afterwards.
- **A delegated run leaves something a human can use** — one patch file, at a
  path they named, outside their repository, or nothing at all.

### Costs and risks

- **There is no sandbox, and this increment does not pretend there is.** A
  worker runs under the owner's OS user and can read whatever that user can
  read. Everything here is observation after the fact.
- **The worker binding's bounds are the scanner's defaults**, reviewed for a
  test suite. The one real run finished 508 ms inside 120 s. There is no surface
  to review different ones, and this is the increment's sharpest unfinished
  edge.
- **`other` is the reason code for the most serious failure the product can
  record.** Deliberate (no enum was widened), and uncomfortable.
- **A delegated run holds the writer lock for its whole duration** — two minutes
  on the real path, an hour at the ceiling. C3 stays cut and its trigger is
  sharpened, but the cost is real today.
- **The boundary observation excludes `.continuity/`.** A worker that writes
  into the consumer's own `.continuity/` is not seen by it. That directory is
  where the Run writes its own record, so the exclusion is necessary; it is also
  a hole, and it is named in the record rather than hidden.
- **One agent, one Brief, one consumer, one run.** The non-zero-exit branch and
  the boundary-failure branch are proven hermetically and not on the real path.
- **The real act needed a hand-written driver**, because the opt-in runner is
  hard-coded to one Procedure. That is the second increment in a row where the
  runner's shape cost something.

## What this increment does not demonstrate

Continuity's own model path was **not used**: delegation invokes no model API,
and the hermetic chain spends nothing. The one real delegated run spent whatever
Claude Code spent on Fabio's own subscription, billed where his own agent is
billed; no monetary figure appears on any product surface.

Newly exercised: invariant 6 against work the product did not specify; invariant
4's human floor across four accepted artifacts; invariant 5's binding extended
to the Brief's digest. **Not demonstrated:** the mutation-approval gate, the
feedback loop and its guards (invariant 7), Run resume, semantic scan
suggestions, Context Packs or Areas, escalation, retry, promotion or learning,
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. The grounding Check still verifies quotation only.

**Four things this increment specifically does not prove.** It does **not**
prove the worker cannot escape its workspace — there is no sandbox; what it adds
is the ability to _observe_ an escape. It does **not** deliver a change: nothing
was applied, pushed, or merged, and a delegated run produces a **verified
observation, not a delivered change** — §6 step 3 owns that and has not started.
It does **not** prove the loop against more than one agent, one Brief, and one
consumer. And the branches where a worker's exit is non-zero or its boundary
observation fails are proven **hermetically only**; the one real run took
neither.

**No unattended consumer exists:** every Signal and every Run in every ledger was
started by a human at a keyboard, and every commit in every tree was made by a
human hand. Delegation did not change that — the delegated run started because a
person typed a command, against a Brief a person accepted, and its record
evaporated with its copy because nobody asked to keep it.

## The increment-18 candidates

Named from what this increment actually surfaced, not invented.

1. **A hermetic full-arc proof for the opt-in runner — this is increment 18's
   first item.** _Briefed 2026-07-27 in `~/continuity-handoffs/inc18-design.md`._
   Carried from ADR-0024's candidate 1, whose trigger had already fired twice,
   and now sharper: this increment's real act could not use that runner at all,
   because it is hard-coded to one Procedure and one proposal path — a third
   firing. Its full design is preserved in
   `~/continuity-handoffs/inc17-implement.md`'s appendix, together with F1–F4
   (the sha256 object-format gate, the `{head, dirty}` wording, the
   `requireAcceptedProfile` read-path note, and the projection replay budget).
2. **A reviewed `env_allowlist` and reviewed bounds for a worker binding — this
   is increment 18's second item.** The
   first real delegated run finished 508 ms inside a timeout reviewed for a test
   suite, and needed a fourth environment variable that only the consumer's own
   script could supply. `command-spec` already permits an hour; there is simply
   no surface to say so. The smallest honest form is a per-binding review at
   `continuity init --accept`, and it should not grow into a worker profile.
3. **The documentation consolidation D-N filed**: remove from the architecture
   document the passages the core spec now governs. Ten lines of rule landed
   here; the edit itself is a small, separate piece of work.
4. **A reason code for the boundary observation.** `other` is what the sharpest
   failure this product can record currently reports. Append-cheap, and this
   increment deliberately added no fifth enum value.
5. **The declaration paths as product surface** (carried from ADR-0020 via
   0021–0024): its condition — a second real declaration — has still not
   arrived. It stays filed.
6. **Retained evidence, when a consumer needs it** (carried from ADR-0022
   onward): condition-gated; nothing this increment saw supplied the condition.
   Delegation makes it slightly likelier, since the observed diff is the first
   Proof payload a human might genuinely want to re-read later.
7. **The ignore-file yield in the acceptance record** (carried from ADR-0019
   onward): still open, still without weight.

**What this increment closed rather than carried.** Deferral entry 4 — the
typed inference/delegation split — is spent, in the minimal form §6 describes.
Entry 5 keeps its trigger and now, for the first time, has an observation that
can fire it. C3 remains the last unlanded course correction, with a trigger
narrower than the one ADR-0023 filed.
