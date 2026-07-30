# ADR-0038: The Pass Nobody Watched Start — a Timer, and What It Changed

- Status: **Proposed** (2026-07-30, awaiting the increment-30 completion report)
- Date: 2026-07-30
- Scope: increment 30 — **not a build-order step, and not a new destination.** It is
  §6 step 4, landed in increment 22, **used for the first time**. Step 8, resuming a
  delegated Run, stays **blocked** by name, its wording untouched and its three
  refused sources recorded in ADR-0035 D-B; D-N records that this session looked for
  a fourth and found none. What this increment is: a line in the operator's own
  `launchd`, on a real repository, firing four times with nobody watching. It adds
  **no field, no surface, no refusal and no mechanism** to the product. **No contract
  version moves. No schema moves. No guard is added. No noun, event type, record,
  Decision kind, run state, executor, exit code, reason code, official Check, CLI
  verb, flag, application command or application query is added. §7 gains no entry
  and no trigger's wording moves.** What it produces is observations, one
  measurement, three trades in §9, and a correction to a comment that claimed
  something false.
- Supersedes nothing. Extends ADR-0037 (the declaration moved) and marks it
  **Accepted**. Depends on ADR-0030 (continuous operation and where C3 lands —
  **appended to with a dated note, and not rewritten**), ADR-0028 (the poll),
  ADR-0029 (the candidate branch and the grant), ADR-0034 (what a continuation
  carries), ADR-0035 D-B and D-Q, ADR-0036 D-L and D-N, and ADR-0037 D-B, D-K and
  deviation 10 — the last of which is **appended to with two dated notes, and not
  rewritten**.

## The honest sentence for the whole increment

> **Every command in Continuity was built to be called when nobody is there, and
> nobody has ever called one that way.** The mechanism has been finished since
> increment 22: the writer lock held per transition, a run lock carrying a Run's
> liveness, an interruption rule that rests on evidence, and a publish grant bounded
> to one published candidate so that a schedule can fire as often as it likes. All of
> it was built for a caller that did not exist. This increment produces the caller: a
> line in the operator's own `launchd`, on a real repository, firing four times — a
> poll that sees a real ask, a delegated Run that verifies and opens a pull request,
> the same line again while that Run is still executing, and the same line again
> after the Case has closed. **Nobody types any of them, and nobody is watching when
> they fire.**

**And the honest half of the same fact:** being unattended changes **nothing** about
what Continuity may do, and that is the entire point. The human floor happens
**before** the line: a person read a Case, accepted it, and granted **one**
publication, and then went away. The scheduler starts work that was already
authorized. Continuity still cannot tell whether anybody was watching, still records
`started_by` as whatever the caller typed, and still says nothing at all about
presence — because it cannot know, and a guess would be a claim.

**The correction, said plainly because it is the increment's own finding:** §9 says a
timer's _runs_ are bounded by the operator's line and only its _publications_ are
bounded by the product. That is true and it is not the whole truth. **A timer's
writes are the operator's business too.** A poll that finds nothing new is not a
no-op: it appends one `signal.deduplicated` event per open ask, every time it fires,
into a file with no size bound. Nobody had said so.

## Why this increment exists

Increment 22 (ADR-0030) landed §6 step 4 and added **no product surface at all**. It
shipped C3 so a poll fired during a Run succeeds instead of exiting 3; the run lock,
so one Run at a time survives the writer lock's release; and one published candidate
per grant, so a schedule can fire as often as it likes and Continuity still publishes
once per human act. Every one of those was built for an unattended caller.

**No unattended caller existed.** Every Signal and every Run in every ledger, in
thirty increments, was started by a human at a keyboard. The paragraphs in §9 and §6
step 4 that describe what a timer costs and what it cannot do were written against a
reading of the code, not against a machine. So the question this increment answers is
narrow and checkable: **run it, with nobody there, and see whether those paragraphs
are true.**

Two of them were incomplete, and this ADR records both (D-E, D-G).

## Decision

### D-A. What is taken, and what is cut

**Taken:** what the unattended pass is and where the human floor sits (D-B); what the
record says about a Run nobody watched start, and the proof that it needs nothing new
(D-C); the second firing, observed rather than argued (D-D); the finding that a line
which finds nothing still writes, and its measurement (D-E); what the operator is
told, and why no verb is unavoidable (D-F); the refusal to design against, examined
and answered more sharply than "no" (D-G); invariant 7's shape, unchanged (D-H); why
§7 entry 2's machinery half does **not** fire (D-I); the budgets and the contracts
that do not move (D-J); the real act (D-K); the Nestfolio scope and the operator's own
files (D-L); increment 29's open finding, answered (D-M); build-order step 8's fourth
source, looked for (D-N); the proof set (D-O); self-hosting (D-P); the sentences that
stop being true (D-Q); what stays queued (D-R); and the three trades §9 gains (D-S).

**Cut, each with the kind of cut it is:**

- **any field, flag, readout or badge saying a Run was unattended, automatic, or that
  nobody was present** (**refused, with no trigger** — Continuity cannot see whether
  a person is present, ADR-0030 D-H refused every proxy by name, and a
  caller-supplied field would be a second unauthenticated claim wearing the shape of
  a fact; D-C proves the absence against the schemas rather than promising it);
- **a new CLI verb of any kind**, including a `doctor`-style readiness check
  (**refused, with no trigger** — it would have to assert things about the operator's
  machine that Continuity cannot see, and the product does not know a schedule
  exists; D-F);
- **a resident process, a daemon, detached execution, a queue, a lease, a fence, a
  heartbeat, any scheduler surface, a chooser, and `run cancel`** (**untouched** — §7
  entry 2's machinery half, whose trigger did **not** fire; D-I);
- **any file the product installs, reads, or knows about outside `.continuity/`**
  (**untouched** — the plist and the wrapper are the operator's, written by this
  session's own hand as the operator, outside both repositories);
- **suppressing the `signal.deduplicated` event when a poll finds nothing new**
  (**examined and refused as wrong** — the event is a fact, an ask was observed
  again, and it is what makes deduplication auditable; a record silent about an
  observation is the opposite of this product. It becomes a trade in §9, D-S);
- **a §7 entry for the ledger's growth under a schedule** (**not taken, and the reason
  is recorded** — entries 1 and 18 already carry it, with numbers; finding that an
  entry already covers a new pressure is a result, D-E);
- **a re-entrancy refusal stopping a declared command from invoking `continuity`**
  (**refused, with no trigger** — defeated by `unset`, and it would break a project
  whose script honestly calls `continuity list`. A defence a script can remove is
  theatre; it becomes a trade in §9, D-G);
- **a rule about how a Case is written, enforced where Cases are authored**
  (**refused, with no trigger** — a Case's `intended_outcome` is the human's own
  words, and a product that refused a person's sentence because it contains a phrase
  would be deciding what they may say; D-M takes the other option);
- **a nineteenth wording rule, and any change to `FORBIDDEN_CLAIMS`'s contents**
  (**not taken, and the reason is recorded** — the list already carries `runs itself`,
  `fully automatic`, `autonomous` and `autonomously`, which are exactly the four
  words a surface about a schedule would reach for. Finding that a rule already covers
  a new surface is a result, D-J);
- **running this repository's own increment-30 Case on the schedule** (**cut as a
  shape** — its Procedure has no delegation step and no publish step, so a timer would
  prove nothing new, and it would make the increment's own definition of done depend
  on a scheduler; D-P);
- **any schema move** (**refused as unnecessary**, and a result rather than an
  omission — everything the increment reports is already on the record);
- **a nineteenth boundary guard** and **a twelfth self-hosting fact** (**not taken,
  each with the reason recorded** — D-J, D-P);
- **build-order step 8** (**not taken and not dropped** — still blocked, its wording
  untouched, and D-N records that a fourth source was looked for);
- **invariant 7 and §7 entry 19** (**not taken, and not fired** — D-H);
- **any Studio control**, including starting a Run from a browser, whose trigger is
  _"the increment in which a resident process exists"_ (**untouched** — and this
  increment must not become that increment by accident);
- **any resume work** (**untouched**);
- **any refusal, warning or hint that a Profile or a fact in it may be out of date**
  (**untouched** — ADR-0037 D-A cut 1 stands, and a scheduled rescan is a drift
  monitor that cannot act and gains nothing for it).

**Nothing is admitted from the deferral ledger, nothing is removed from it, no
trigger's wording is rewritten, and §7 gains no entry.**

### D-B. What the unattended pass is, and where the human floor sits

Flow 1 is: poll → Signal → a human's Case and Decision → a delegated Run → declared
Checks → a candidate branch and a pull request.

**Exactly one part of that cannot be unattended, and it is not a defect.** Invariant
4's per-run Decision and the `--may-publish` grant are human acts, and they happen
**before** the line fires. So the honest shape of an unattended pass is: a person
accepts a Case and grants one publication, **and then goes away**; the scheduler
starts work that was already authorized. A timer confers no Continuity authority —
what a Run may do is exactly what a reviewed Procedure declares and what a recorded
Decision granted (ADR-0030 D-J).

**The two commands a line calls, and what each does when there is nothing to do.**

**`continuity poll <owner>/<repo>`.** One bounded authenticated read of open issues by
immutable node id, before any lock. Each observed ask goes through the Signal Gateway
in its **own** write session. When the ask is new it is recorded; when it is not, it
is **remembered** — and remembering **appends an event** (`signal.deduplicated`),
which is the finding in D-E. **Exit 0 whenever the read succeeded, including when it
found nothing new**; the CLI says so in the code already — _"A complete observation of
nothing is a success"_. It exits **2** with no accepted Profile or an unreadable
tracker, and **3** if a live writer holds the project. It never opens, accepts or
authorizes anything, and the module it lives in cannot reach anything that does.

**`continuity run start <case-id> --procedure <id>@<version>`.** It needs a Case and a
Procedure, and **nothing in this product chooses them** — the operator types both into
their own line. What it does when there is nothing to do:

- the Case has **completed** → **exit 2**, `Case … is completed and cannot start a
Run.` This is the ordinary reason a scheduled line stops doing anything, and it will
  keep doing it forever. **Deleting the line is the operator's job and the product
  will not tell them to** — a product that noticed would be a product that reads their
  crontab;
- another Run is **live** → **exit 3**, naming a Run and saying that other commands are
  not blocked by it;
- the grant is **spent** → **exit 2** at the preflight, before the worker runs;
- the Run already **landed** → exit 0 or 1 read off the two recorded facts.

**One precision that matters and is easy to get wrong.** "The refusal appended
nothing" is **false as usually stated**: `withWriteSession` sweeps abandoned Runs
**before** the body, so any of these refusals may legitimately append
`run.interrupted`. Everywhere this increment asserts a ledger delta, it asserts
**nothing beyond the sweep it was owed**, and accounts for the sweep separately.

### D-C. What the record says about a Run no human watched start — and the proof

**Decided: no new field, and no new surface.** Proven by walking the schemas rather
than asserted, in the discipline ADR-0037 D-L used:

1. `run.schema.json` has **one** field about who: `started_by`, typed
   `common.schema.json#/$defs/actor`, which is `{"type":"string","minLength":1}`. The
   object is `additionalProperties: false`, so there is no other place a Run could
   carry it and never was;
2. `decision.schema.json` has `actor` and `requested_by`, the same free string;
3. the event envelope carries `actor` on every event;
4. the CLI's default is `human:${os.userInfo().username}`, and `--actor <name>`
   replaces it with whatever the caller typed;
5. **wording rule 12 already renders it with its qualification, everywhere**: _a
   display claim Continuity does not authenticate, and anything that can run the
   command can type any name._

So a field saying "nobody was present" could only be one of two things, and both are
refused. **Derived from a proxy** — a TTY check, an environment sniff — is exactly what
ADR-0030 D-H refused by name: _"requires the product to see whether a human is
present, which it cannot — every proxy is both spoofable and wrong, since a human
piping output to a file is not absent."_ That refusal was written about a _refusal to
publish_ and it applies word for word to a _readout_. **Supplied by the caller** is a
second unauthenticated display claim, in the shape of a fact — strictly worse than the
one that already exists and already carries its label.

**What the increment says instead is a sentence in the README, not a field.**
`--actor` is where an operator writes what started something: `--actor
schedule:launchd` puts that in the record, verbatim, and every surface that shows it
says the product authenticated none of it. The record then says what the operator
chose to say and nothing the product invented — which is the correct answer to "what
should a Run say about who started it", and it was already the answer before this
increment existed.

**An unattended invocation makes rule 12 sharper rather than newer.**

### D-D. The second firing, observed rather than argued

§9 claims: _"a schedule may start the same Run again and again while its Case stays
open, paying a worker each time… Continuity records every attempt, rate-limits none of
them, and guarantees only that however often the line fires, one human act authorises
one published candidate."_ **Nothing had ever tested that on a real machine.**

Three refusals, each with the mechanism that produces it:

| What fires                               | Mechanism                                                                                               | Exit  | Ledger                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----- | ------------------------ |
| a second `run start` while a Run is live | the **run lock** — `FileLock` at `.continuity/lock/run`, `kill(pid,0)`, same host, `runLockHeldMessage` | **3** | nothing beyond the sweep |
| a `run start` after the Case completed   | `startRun`'s `lifecycle !== 'open'` refusal — `TransitionRejectedError`, which is a `UsageError`        | **2** | nothing beyond the sweep |
| a `run start` after the grant is spent   | `preflightPublish` → `publishedCandidateUnder`, derived from the ledger, **before** the worker runs     | **2** | nothing at all           |

**How a wrong answer is made visible rather than absorbed.** Every one of these is
judged by **exit code** and by **ledger delta** — the transition-line count and the
event count read before and after, with the sweep accounted separately — and never by
reading text. A refusal that quietly appended would show as a delta a test can see.
Reading a message to decide whether a refusal happened is exactly the mistake the
"verify by exit code" rule exists to stop.

**The third refusal may not be reachable on the real schedule, and that is not a
licence to stage it.** On every ordinary path a publish completes the Case, so the
Case-completed refusal fires first and the grant never gets a chance to be spent under
an open Case. The interleaving that reaches it — a Run that published and was then
interrupted — is already proven adversarially in a unit test (ADR-0030 D-H) and is
asserted hermetically in D-O. **If the real firings do not produce it, the report says
so plainly and does not manufacture a crash to produce it**: staging a failure to
harvest an observation is the shape ADR-0036 D-N refused.

### D-E. A line that finds nothing still writes — the finding, and the measurement

**The finding.** `submitSignal` always opens a write session, and `captureSignal`
returns a **`signal.deduplicated` event** for a fingerprint the ledger already holds.
`pollTracker` calls it **once per observed issue**. So a poll of an unchanged tracker
with _N_ open issues appends **_N_ events in _N_ transitions**, replays the ledger _N_
times, and reports "recorded 0, remembered N" — every time it fires, forever. The
ledger has **no size bound**; §4.1 says so in as many words and calls the bound "small,
not built".

**This is not a defect and nothing is changed about it.** The event is a fact — an ask
was observed again — and it is what makes deduplication auditable rather than silent.
A product that stopped recording an observation because the observation was boring
would be choosing what to tell you, which is the thing this product exists not to do.

**But §9 was incomplete, and this increment completes it.** "A timer's runs are the
operator's business; only its publications are the product's" leaves out the bytes.
**The writes are the operator's business too**, and until now nobody had said so on any
surface.

**The measurement, taken and recorded rather than estimated**, against the two
thresholds that already exist:

- **§7 entry 1** — _append/replay exceeds one second on real history_;
- **§7 entry 18** — _any command a person runs in an ordinary loop exceeds five
  seconds; `continuity studio` exceeds ten._

The numbers are in "The measurement" below. **§7 gains no entry**: entries 1 and 18
already carry this, and finding that an entry already covers a new pressure is a
result, exactly as increment 29 found that rule 11's phrase list already carried its
four words.

### D-F. What the operator is told before they write the line

**Decided: a documentation gap, filled on surfaces that already exist. No new verb.**

The README already has **"Run it on a timer"** (increment 22, ADR-0030 D-G), with a
crontab line, a launchd plist, the exit-code table and the one guarantee about acting.
What it gains here:

1. **the Run half of the line** — the line itself, with the Case id and the Procedure
   ref in it, and the three things it will print forever after the Case closes: exit
   2, nothing recorded, and **the operator deletes their own line** because Continuity
   will not;
2. **the credential, under a scheduler.** A scheduler has no shell, so nothing an
   operator's `.zshrc` exports exists when the line fires. Continuity reads
   `CONTINUITY_GITHUB_TOKEN` (poll) and `CONTINUITY_GITHUB_PUBLISH_TOKEN` (pull
   request) **from the environment at the moment of use**, so the operator has to put
   them there themselves — and the section says the two things that matter: **do not
   put a token in the plist or the crontab**, and the push carries no Continuity
   credential at all;
3. **what each command does when it finds nothing** — including, explicitly, that a
   poll that finds nothing new still **writes** one event per open ask (D-E). An
   operator choosing an interval should know what the interval costs;
4. **`--actor`** — where they write what started it, with rule 12's qualification in
   the same sentence.

**No new verb, and the proof that none is unavoidable.** A `continuity doctor` would
have to answer "will your line work" — which means asserting things about `PATH`, a
keychain, a scheduler's environment and a file the product must not read. Continuity
does not know a schedule exists and will not start pretending in order to reassure
somebody about one. **Refused, with no trigger.** The exit-code list in `continuity
--help` was re-read and needs nothing.

### D-G. The refusal to design against, examined — and the answer is sharper than "no"

**The question:** is there any path by which a scheduled invocation could **grant**
itself something a human did not — a publish, a Case acceptance, a Procedure
acceptance, a Profile acceptance?

**Four things are structural, each proven by pointing at the code:**

- **the publish grant** is a `publish:` entry in a Decision's existing `scope`,
  produced only by a human typing `case accept --may-publish`. `readPublishGrant`
  reads it, `preflightPublish` refuses without it, `publishedCandidateUnder` spends
  it. Nothing derives, infers, promotes or defaults one;
- **no executor accepts an artefact.** The five are `command`, `inference`, `check`,
  `delegation`, `publish`, and none reaches `acceptProfileProposal`, `acceptProcedure`,
  `acceptBrief` or `acceptCaseCommand`;
- **the poll's module** imports `submitSignal` and read-only queries and nothing else:
  a poll that opens a Case is unrepresentable there, not merely absent;
- **Studio's one act** is a Decision a person records in a browser, with no grant,
  ever.

**And then the part that is not "no", which this design states rather than hides.** A
`command` step runs the project's own script **by name**. Its body is **unreviewed** —
that is increment 29's own finding, and §9 already carries it as a trade. Its
environment is the reviewed allowlist, and every real one contains `PATH` and `HOME`,
because a real script needs them (Nestfolio's are exactly `PATH, HOME, LANG`). And
since **C3** the writer lock is **free while a step executes**. So a declared script
that invoked `continuity case accept <id> --reason <code> --may-publish` in the
consumer's own tree would **succeed** — where before increment 22 it would have
deadlocked, which is a barrier nobody designed and which is gone.

**What that is worth, stated fairly and in both directions.** It grants **nothing that
was not already available**: the script is arbitrary code running as the operator, and
anything running as the operator can append to `.continuity/ledger/events.jsonl` with
a text editor. §9 concedes exactly this already — _"a buggy or malicious agent process
can read the owner's files and credentials, and the product's honesty about that is a
label, not a boundary."_ So the path is not a new capability; it is the standing
concession reached through a shorter door.

**What the timer changes is the only thing that was ever watching it.** With a person
at the terminal, a Decision they did not make appears in front of them within seconds.
Unattended, nobody looks — perhaps for days.

**And no mechanism is built, with the reason.** A marker in the child's environment is
removed by `unset`; a refusal built on something the thing it constrains can delete is
theatre, and it would break a project whose script honestly calls `continuity list`.
**It goes into §9 as a trade and nowhere else. §7 gains no entry**, because nobody can
describe a defence that is not theatre, and filing a row for a mechanism nobody can
describe is the debt §8 refuses — ADR-0036 D-L's own rule, applied to a different
subject.

**One sentence in ADR-0037 is narrower than it reads, and it gains a dated note saying
so.** ADR-0037 D-K wrote _"nothing in this product spawns `continuity`"_. That is
**true**: Continuity spawns nothing. **A declared command is not Continuity** — it is
the project's own code, running as the operator, and it may spawn whatever it likes.
The note deletes nothing and rewrites nothing.

### D-H. Invariant 7's shape does not change

**It does not change, and this is the increment where a reader will expect it to**,
because a timer is the first thing that could plausibly close a loop.

It cannot. **There is no producer of feedback Signals at all**: a Run's outcome is
recorded as Run facts and read by a person; the GitHub issues source **skips every
entry carrying `pull_request`**, by design and in as many words, counting them and
naming the count; and a merge is a human act nothing in the product observes. A
scheduled poll reads **issues**, which is precisely where pull requests are not, so
scheduling the front door leaves the last link exactly where it was.

**§7 entry 19's trigger has not fired, and it is not owner-fireable.** No report may
present invariant 7 as exercised.

**And an unattended pass makes the open end more visible, not less.** The candidate is
published, the readout goes to a log file, nothing reads the outcome back — and now
there was not even a person there to read the sentence explaining that nothing would.

### D-I. §7 entry 2's machinery half does not fire, and the observation is evidence against it

Entry 2's machinery trigger, verbatim and unchanged: **_a user blocked by the lock
during a real run, or two runs genuinely needing to execute concurrently._**

Firing 2b (D-K) is a scheduled `run start` refused by the **run lock** while a real
Run executes. **That is not the trigger**, and the reason is precise rather than
convenient: **nobody was blocked from doing anything they needed.** The same Run was
asked for twice; the work the second ask wanted was already executing, and "not now"
is the correct and complete answer. Ordinary commands were **not** blocked, which is
what C3 bought and what the refusal's own message says. The trigger asks for **two
runs genuinely needing to execute concurrently**, which requires two Cases and two
schedules and has not happened.

**So the observation is recorded as evidence _against_ firing**, which is the honest
direction, and **no trigger's wording moves**. Entry 2's row gains a **status**
sentence — the product path was exercised unattended for the first time — exactly as
fired entries gained states without their words changing.

### D-J. The budgets, and the contracts that do not move

| Budget                              | Was       | Becomes                                                 |
| ----------------------------------- | --------- | ------------------------------------------------------- |
| Nouns (§3)                          | 8 + Brief | **unchanged**                                           |
| Event types                         | 17        | **unchanged**                                           |
| Official Checks                     | 4         | **unchanged**                                           |
| Reason codes                        | 26        | **unchanged**                                           |
| Executors                           | 5         | **unchanged**                                           |
| Exit codes                          | 0/1/2/3   | **unchanged**                                           |
| Boundary guards                     | 18        | **unchanged**                                           |
| Wording rules                       | 18        | **unchanged**                                           |
| §7 entries                          | 20        | **unchanged** — none added, none removed, none reworded |
| CLI verbs, flags, commands, queries | —         | **unchanged**                                           |
| Provider **write** operations       | 2         | **unchanged, and both performed**                       |
| Provider **read** operations        | 4         | **unchanged, and performed**                            |

**Every contract version stays exactly where it is:** event envelope **0.9.0**, run
explanation **0.5.0**, profile diff 0.1.0, project profile 0.1.0, profile proposal
0.1.0, Check definition 0.3.0, semantic convention 0.4.0, Procedure definition 0.4.0.
**`pnpm contracts:check` with no version moved is itself the assertion**, and it is the
increment's quiet evidence: an unattended caller that needed a schema move would have
meant the record was recording the wrong things.

**No nineteenth wording rule, and `FORBIDDEN_CLAIMS` gains nothing.** The list already
carries `runs itself`, `fully automatic`, `autonomous` and `autonomously` — exactly the
four words a surface about a schedule would reach for. Finding that a rule already
covers a new surface is a result, and it is the second increment running in which that
has happened.

**No nineteenth boundary guard, and the reason is not thrift.** What this increment
would want a guard for — "the product installs nothing outside `.continuity/`" — is
asserted where it is checkable: consumer scenario `w` reads the consumer's whole tree
after the run and asserts it holds nothing but `.continuity/`, which is a runtime fact
a static needle over source could not see. Guard 1 stays at **zero** exceptions and
gains no allowlist entry.

### D-K. The real act: Flow 1, unattended, in four firings

Performed once, deliberately, after `pnpm verify` is green by exit code, and recorded
verbatim in "The real act" below — the plist, the wrapper, each firing's log, the exit
codes, the ledger deltas, the publish rows, the provider's own arithmetic, and what it
cost.

**The ask, and the rule that stops one being invented.** Nestfolio's Inbox has two open
issues and **both already have an open candidate**, so there is no unanswered ask
sitting there. The ask is therefore **filed from Nestfolio's own `docs/backlog/`**,
which is the sanctioned path and has a precedent in this repository's record: issues
**#42** and **#43** were both filed that way. The development loop authorises exactly
this — _"create an issue, when the ask it carries is genuinely the owner's — his own
backlog, his own words — and not one a session invented to give itself something to
read."_

**Five selection bounds, all of which must hold.** The item: **exists already** as a
file under Nestfolio's `docs/backlog/`, written by Fabio, before this session; asks for
a change whose `must_change` a person can determine **by reading the repository**; fits
**well under the fifty-path** observation cap; is testable by **one named TAP
assertion** the declared suite can carry, **red when it is written**; and touches
neither `.continuity/`, nor the existing assertions in the declared suite, nor
**increment 27's red assertion**.

**If no backlog item satisfies all five, it is not stretched.** The fallback is the
**bounded remainder of issue #43** — the documentation half increment 28 deliberately
left out — scoped by a single directory prefix under the cap. The report then says
plainly that a slice was answered, that the rest still does not fit, and that the cap
did not move.

**The operator's own scheduler.** Continuity does not install the line, read it, or
know it exists. This session writes it **as the operator**, with its own hands, outside
both repositories: a **`launchd` user LaunchAgent** in the `gui/$UID` domain, with a
`StartCalendarInterval`, `RunAtLoad false`, `WorkingDirectory` set to the consumer's
root, and `StandardOutPath`/`StandardErrorPath` to a log file outside both
repositories; a **wrapper script**, also outside both repositories, that sets `PATH`,
reads the credential the firing needs from `~/.config/continuity/` **at the moment of
use**, and execs the packed `continuity` by absolute path — **no credential is ever
written into the plist**; and the **packed artefact installed durably** in a directory
the operator owns, because a scheduled line cannot call a tarball in temporary space.

**The ladder, cheapest failure first, because a worker is paid every time one runs.**
Before the line, at a terminal: file the issue; install the three operator files.
**Firing 1** — `continuity poll` — unattended, the environment proof, exit **0**
expected. Between firings, at a terminal: read the record, write the Brief, accept it,
accept the Procedure version, write the Case proposal, `case open --from`, `case accept
--may-publish`, commit; then rewrite the LaunchAgent to call the Run, and go away.
**Firing 2** — `run start … --actor schedule:launchd` — the delegated worker, the
declared command, the Checks, the candidate branch and the pull request, nobody
present. **Firing 2b** — the same line while the Run is still executing — expected exit
**3**. **Firing 3** — the same line after the Case completed — expected exit **2**.
Then teardown, proof of absence, and Nestfolio's records committed.

> **A Procedure version will almost certainly be needed, and that is not a
> deviation.** A delegation step's `brief_ref` is required and pinned by digest, so a
> new Brief cannot be carried by an existing Procedure version. Increment 28 hit
> exactly this and recorded it as its deviation 4.

**When it does not work the first time.** An unattended environment is where this
breaks, and the breaks are the findings. Every one is recorded verbatim, exactly as a
success would be. Then: **fix the wrapper — the operator's own file — and never the
product**; **fire again**, with the report saying how many firings there were and why;
and **never run the command by hand and describe it as unattended**. A failed
unattended pass, reported, is worth more than a successful attended one described as
something it was not.

### D-L. The Nestfolio scope, and the operator's own files

**In scope in `fabio-vitali/nestfolio`:** one issue created on the tracker, carrying an
ask from Fabio's own backlog with a footer naming the backlog file; one TAP assertion
added to the declared suite, red when written; one Brief; one Procedure version that
names it; one Case proposal under `.continuity/cases/`; the Signals, Case, Decisions,
Run, steps, Check results and publish facts the four firings record in
`.continuity/ledger/events.jsonl`; the files the worker changed, exactly the declared
`must_change` set; one candidate branch under `refs/heads/continuity/candidate/…` and
one pull request, both by the product under the granted Decision; and local commits in
Nestfolio's own tree, one per staged artefact and one for the run record.

**Explicitly not in scope:** the increment-27 red assertion; PRs **#44** and **#45** —
not merged, not closed, not commented on, not labelled; issues #42 and #43 — not
edited; any provider write beyond the branch, the pull request and the one issue;
`docs/superpowers/`; and any file in either repository belonging to the scheduler.

**The operator's own files, outside both repositories:** the durable install directory,
the wrapper, the plist, the log. **None is committed anywhere.**

**And one constraint that binds this ADR itself.** The operating contract forbids
encoding a path into either repository in this repository's files. So the plist and the
wrapper are recorded below **with every path replaced by a placeholder**, exactly as the
README's own examples already do. The same redaction applies to the firing logs: **no
absolute path into either repository reaches a tracked file.**

### D-M. Increment 29's open finding, answered

**The finding, restated.** `packages/contracts/src/runtime/studio-wording.ts` claimed
of `FORBIDDEN_CLAIMS` that _"none of them can appear in a Decision, a Case title, a
step action, a Check name, or any bounded output, which is what makes 'assert it over
the whole artifact' a legitimate check"_. **That property is false.** The increment-29
Case's recorded `intended_outcome` contains the words _out of date_, inside the
sentence saying no surface ever says them, and the ledger is append-only.

**And this increment would repeat it.** A Case about unattended operation naturally
writes "nothing here is autonomous" and "nothing runs itself" — and `autonomous`,
`autonomously`, `runs itself` and `fully automatic` are all on the list. **Fixing the
claim is therefore a precondition for writing this increment's own Case honestly**, not
scope growth.

**Taken, in the minimal form — three small things and no new rule:**

1. **the module's comment states the true property.** The rules constrain a surface's
   **own words**. An assertion of the phrase list over a **whole artefact** is
   legitimate exactly when every word in that artefact is the product's own. A rendered
   CLI readout is; **a page, a snapshot, or any artefact built from recorded content is
   not**, because a record carries whatever a person typed and the product may not edit
   it;
2. **one test beside the list pins the truth**, read from this repository's own
   committed Case proposals: at least one recorded `intended_outcome` **contains** a
   phrase from the list, so the false property can never be reinstated by somebody
   re-reading a comment. Prove the property is false, the way ADR-0037 D-L proved its
   own property true — by pointing at data rather than asserting;
3. **`packages/core/src/studio.test.ts`'s whole-snapshot assertion keeps its shape and
   gains one sentence saying why it is legitimate there** — its records are authored by
   the fixture — so nobody copies it onto real data.

**Cut:** a rule about how a Case is written, checked where Cases are authored
(**refused, with no trigger**, D-A). **No nineteenth wording rule, no change to the
list's contents, and no new guard.**

### D-N. Build-order step 8's fourth source: looked for, not found

ADR-0035 D-B refuses three sources for the tree a delegated worker produced: the
observed patch (git-ignored optional telemetry), the clone (temporary space), and a
durable git object in the consumer's own repository (which would make Continuity a
writer into a repository it only reads). **This session looked for a fourth, and
records that it looked.**

**Two near-misses, both named rather than left implied:**

- **a durable object store outside the consumer's repository** — a bare repository or
  content-addressed store under a Continuity-owned directory. That is not a fourth
  source; **it is §7 entry 1**, the private bare-Git state channel, deferred with a
  trigger that has not fired. Reaching for it here would be admitting an entry without
  its trigger;
- **the candidate the Run already pushed.** It is durable, it is on the record — the
  candidate commit sha and the ref are both recorded — and it is **useless**: it exists
  only after the publish step, which is the last step, so there is nothing left to
  resume; and it would make a Run outcome depend on a provider read.

And `--diff-out`'s file collapses into the first refused source: a patch is a patch
whoever named the file, its path is **not** on the record (`diffCapturedTo` is a result
field, not a ledger fact), and ADR-0034 D-A cut 3 refuses the dependency permanently
and with no trigger.

**No fourth source. Step 8's wording is untouched, it stays blocked, and a delegated
Run is redone rather than continued.** A session that looks and finds none records that
it looked; that is a result, not a failure.

### D-O. The proof set, and what it does not prove

- **Consumer scenario `w`** — _"the line that finds nothing"_ — at the packed CLI,
  hermetic, in its own temporary project, against the existing loopback fixture
  tracker. It asserts what scenario **`p` does not**: the **ledger footprint** of each
  refusal and the **write** a poll performs.

  1. a poll of an **unchanged** tracker exits **0**, reports `recorded 0`, and appends
     **exactly one event per open issue**, every one of them `signal.deduplicated` — the
     delta counted, the types asserted;
  2. a second `run start` while a Run is live: exit **3**, and the ledger delta is
     **nothing beyond the sweep it was owed**;
  3. a `run start` on a **completed** Case: exit **2**, same delta discipline;
  4. a `run start` whose grant is **spent**: exit **2** at the preflight, the ledger
     unmoved, and **the provider written to not at all**;
  5. a Run started with `--actor schedule:launchd`: the record carries the string
     **verbatim**, and every surface that shows it carries rule 12's qualification —
     asserted against the phrase, not paraphrased;
  6. the consumer's working tree holds **nothing but `.continuity/`**: no plist, no
     crontab, no wrapper, no log, no file the product wrote outside it.

  **Scenario `p` stays byte-untouched**, and so do `a`–`v`. Assertions rise from
  **662**.

- **Demo scenario `Y`** — _"nobody was there"_ — endings to **twenty-five**; **A–X
  byte-untouched**. It narrates the five things that can be narrated: the line, printed
  as text, with the sentence that Continuity did not install it, does not read it, and
  does not know it exists; **what the human did before going away**; what the record
  shows afterwards and what it deliberately does **not** say about who was present;
  what the second firing found and why "not now" is the right answer; and what a line
  that finds nothing costs the record.

- **Unit tests** for D-M's corrected property, beside the list, read from this
  repository's own committed Case proposals.

- **`pnpm contracts:check`** with **no version moved**, which is itself an assertion.
  **`pnpm guards`** — eighteen, guard 1 at **zero** exceptions. **`pnpm test:tap`** —
  **eleven** facts. **`pnpm test:e2e`** — both suites, unchanged.

- **`pnpm test:runner-arc` stays at seven branches and 65 assertions, and the reason is
  recorded rather than left as a silence:** the arc proof has no scheduler and no
  provider, and nothing this increment adds can travel through it. This increment's
  whole subject is what happens outside a harness.

- **The real act**, recorded verbatim below.

**What it does not prove, and every report says so:** one machine, one operator, one
scheduler, one repository, one day. Nothing about `cron`, about Linux, about a machine
that was asleep or logged out, about a second consumer, or about a failure mode that
did not occur. **It does not prove that anybody would notice if it went wrong** — that
is the point of the third trade in D-S. And it demonstrates **invariant 7** not at all.

### D-P. Self-hosting: eleven facts, no twelfth

This repository's own **increment-30 Case**: a committed proposal under
`.continuity/cases/`, opened with `case open --from`, accepted **at a terminal** by a
human, and run on the already-accepted `project.increment-is-complete@1.0.0`, `[command
→ check]`, bytes and digest untouched. The ADR number derives as increment + 8 →
**38**; no constant in `tools/self-host/` changes.

**Eleven facts and no twelfth**, and the reason leads rather than trails: nothing this
increment adds is a fact Continuity can decide about **this** repository. The scheduler
is not in the product; the unattended pass happened in a consumer; and D-M's property
is pinned **where the list lives**, so it runs on every `pnpm test` rather than only
when a Case runs — which is stronger, not weaker. No Procedure is invented and no
script is edited to manufacture an assertion.

**And this repository's own Case is run at a terminal, by a human, deliberately.** Its
Procedure has no delegation step and no publish step, so a schedule would prove nothing
new while making the increment's own definition of done depend on a scheduler. **The
report says so in the same breath as the headline**, because a reader could otherwise
assume the increment self-hosted the thing it is about. It did not.

### D-Q. The sentences that stop being true

Each is **replaced with what is true instead**, and **none is deleted**:

1. **"No timer has ever run on any machine."** It appears in the phase section
   (replaced wholesale) and in **ADR-0030's "Consequences"**, together with _"No
   unattended consumer exists… Every Signal and every Run in every ledger was started
   by a human at a keyboard."_ **ADR-0030 is not rewritten**: a **dated appended note**
   says when it stopped being true, what ran, and where the record is;
2. **Core spec §4.6** — _"That bound is what makes the effect safe to reach from an
   unattended caller"_ gains: **and it has now been reached from one, once**, with the
   bound observed rather than argued;
3. **Core spec §4.7** — the poll's paragraph gains D-E's fact: a poll of an unchanged
   tracker **records a `signal.deduplicated` per remembered ask**, so a scheduled front
   door writes on every firing;
4. **Core spec §6 step 4's bullet** — landed in increment 22, **and run for real,
   unattended, in increment 30**, with what it proved and what it did not;
5. **Core spec §6's closing** — the "every link exists" paragraph and the "it became
   true of one Case on 2026-07-29" paragraph gain the clause that the parts a machine
   can do have now happened with nobody present, and that the last clause is still a
   person's;
6. **Core spec §7 entry 2's row** — a **status** sentence only. **The machinery half's
   trigger is unchanged and did not fire** (D-I);
7. **Core spec §9** — D-S's three trades;
8. **Core spec §4.2** — re-read and **needs nothing**; it already says a Run executes
   synchronously inside the invocation that started it, and it still does. Recording
   that a section was re-read and needed nothing is a result;
9. **README § "Run it on a timer"** — D-F's four additions;
10. **`packages/contracts/src/runtime/studio-wording.ts`** — D-M's correction;
11. **ADR-0037** — **two dated appended notes, and it is not rewritten**: one under
    deviation 10 saying where the `FORBIDDEN_CLAIMS` finding was answered, and one
    under D-K saying that _"nothing in this product spawns `continuity`"_ is true and
    narrower than it reads, because a declared command is not Continuity (D-G).

### D-R. What stays queued, and why

- **build-order step 8**, resuming a delegated Run — **blocked**, not merely queued,
  its wording untouched. D-N records that a fourth source was looked for and none was
  found;
- **invariant 7 / §7 entry 19** — never demonstrated, trigger **not fired**, and **not
  owner-fireable**;
- **§7 entry 2's machinery half** — the resident process, leases, fences, queues,
  heartbeats, cancellation states, `run cancel`, detached execution, every scheduler
  surface and any chooser. **Its trigger did not fire** (D-I), and the unattended pass
  is evidence against firing it rather than for it;
- **§7 entries 1 and 18** — measured on real history, **neither fired**, the numbers
  recorded (D-E);
- **§7 entry 20**, revoking a reviewed binding — new in increment 29, trigger not
  fired;
- **every Studio control** beyond the one ADR-0033 landed, each with its own trigger —
  including **starting a Run from a browser**, whose trigger is _"the increment in
  which a resident process exists"_. **This increment is not that increment**;
- **semantic scan suggestions**, honest by construction because the scanner can produce
  nothing but `method: 'deterministic'`.

### D-S. What §9 gains

1. **A timer's writes are the operator's business too.** A line that finds nothing
   still writes: a poll of an unchanged tracker appends one `signal.deduplicated` per
   open ask, every firing, and replays the ledger once per ask — into a file with no
   size bound. The event is kept because it is a fact and because it is what makes
   deduplication auditable; what changes is that the product now says the cost out
   loud, and that an operator choosing an interval is choosing a growth rate. §7
   entries 1 and 18 carry the triggers, with numbers, and **neither has fired**.
2. **A declared command is not Continuity, and since C3 the door it walks through is
   open.** A bound command's script body is unreviewed, its environment carries `PATH`
   and `HOME` because a real script needs them, and the writer lock is free while it
   runs — so a script could call `continuity` and record a Decision that looks exactly
   like a person's. **It grants nothing a process running as the operator did not
   already have**, because that process can write the ledger file directly, which this
   section has always conceded. What a schedule removes is the only thing that ever
   watched it: a person, in front of a terminal, within seconds. No mechanism is built,
   because a marker a script can `unset` is theatre and would break honest use.
3. **An unattended Run says everything to nobody.** The readout, the honest limits, the
   base-branch note, the count of commits no Check judged — all printed to a log the
   operator may never open. The **record** carries the facts and is complete; the
   **prose** that qualified them was written for a reader who was not there. That is a
   cost of running unattended rather than a defect to repair: the alternative is a
   product that decides later which of its qualifications you still need to see, which
   is a chooser by another name.

## Mechanical deviations from the implementation handoff

_To be completed by the implementation session._

## The measurement

_To be completed by the implementation session._

## The real act

_To be completed by the implementation session._

## Verification

_To be completed by the implementation session._

## Self-hosting

_To be completed by the implementation session._

## Consequences

_To be completed by the implementation session._
