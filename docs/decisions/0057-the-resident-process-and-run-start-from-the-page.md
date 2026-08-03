# ADR-0057: The Resident Process, and Run Start from the Page

- Status: **Proposed** (2026-08-02, awaiting the increment-34 closing report)
- Date: 2026-08-02
- Scope: runtime increment 34 — the Studio-completion arc's third increment,
  travelling through Continuity as ADR-0054 D-A item 3 requires. The resident
  process first — §6 step 4's second half, packaging, not architecture — then
  Run start from the served page, **in that order, because the first is the
  second's trigger**; plus the candidate-identity sentence, which is the
  increment's only contract move (run explanation `0.6.0 → 0.7.0`); plus the
  increment's own paperwork, with the completing Run **started from the served
  page** — the arc's real act. **No delegation and no provider write of any
  kind.** After this increment the arc's recorded destination — every act
  except the publish grant (ADR-0054 D-A item 1) — is reached.
- Stands on **ADR-0056** (what increment 33 landed — D-L especially, the
  landing and the continuation exercised for real), **ADR-0055** (D-D's rule —
  the record proposes, the page echoes, the server re-derives — which this
  increment extends to a seventh act), **ADR-0054** (the arc target),
  **ADR-0050** (D-C, the candidate identity queued for this increment; D-H,
  the one module that decides continuation disposition), **ADR-0030** (§6 step
  4 and the cut list D-A argues with), **ADR-0033** (the served surface's
  refusals, inherited unchanged), and **ADR-0034/ADR-0048** (what a
  continuation is). None is re-opened.

## Context

The increment-34 design session of 2026-08-02 read the repository at `80c83c6`
and edited nothing, per its own brief; this record is authored by the
implementation session from that session's design outcomes, in its first
commit, together with the phase-section replacement. The arc's destination is
recorded and binding (ADR-0054 D-A item 1): Studio gains every act except the
publish grant. Signal recording landed in increment 33; the resident process
and Run start are the acts that remain, and ADR-0055 D-G queued the
candidate-identity sentence for exactly this increment — "whichever arc
increment builds the surface it would appear on".

**The increment is carried directly, not delegated**, for ADR-0055 D-F's own
reasons applied again: a public contract moves, the verification it needs is
the eight lanes and fail-first proofs, and the surface under change is the one
its own review would be read on.

## D-A. The resident process, minimal form (§6 step 4's second half)

§6 step 4's own words bound it: _"A small resident process after that is
**packaging, not architecture**: … a daemon would add a scheduler around
existing short commands, nothing more."_

**Decision: one flag on the existing intake verb.** `continuity poll
<container>` gains `--every <seconds>`. No new CLI verb. With the flag, the
same poll fires in the **foreground**, once per interval, each firing printing
its own outcome under the same exit contract, until the person stops the
process. Nothing detaches, nothing is installed, nothing survives it, nothing
is written outside `.continuity/`. A firing that fails prints its outcome and
the next fires on schedule — no counter, no escalation. An interval floor is
stated in the help text; adaptive behavior is not built.

**Argued out of ADR-0030's cut list by name, as §3 of the status index
requires:**

1. **the resident process itself** — the increment's subject. ADR-0030 D-I cut
   it because packaging with no operational need is scaffolding; the need is
   now recorded — the arc's destination includes Run start, whose recorded
   trigger names a resident process — so the admission and the need arrive
   together (ADR-0056 D-A queued exactly this);
2. **one interval flag** — a scheduler around an existing short command needs
   exactly one number.

**Everything else stays cut, by name:** `continuity schedule`, `--once`, any
config file, detached execution, any installed crontab or plist, any chooser
(nothing selects a Case, a Procedure or a Signal to act on — invariant 4's
explicit deferral), `run cancel`, cancellation states, leases, fences, queues,
heartbeats, retry, backoff, and any supervision or log lifecycle beyond the
terminal it prints to.

**Scheduling `run start` is deliberately not packaged**, with the reason: a
scheduled named Run's refires stop meaning anything once its Case completes —
increment 30 measured exactly that (exits 2 and 3, nothing appended) — and
packaging a line whose refires are designed to refuse buys nothing the
operator's own crontab does not already give. §6 step 4's sentence stands: the
human names the Case and the Procedure, and the crontab stays the honest home
for that line.

**A firing that overlaps a live Run behaves exactly as increment 22 proved
(C3): it succeeds beside it.** Nothing new is needed there. If the minimal
form had proved to need anything from entry 2's machinery half — a lease, a
queue, a fence, a heartbeat, a cancellation state — that would have been a
design-level conflict and the session would have stopped; it did not. Entry
2's machinery half is untouched, and increment 30 remains evidence against
firing it.

## D-B. Run start's trigger fires here

**The observation first:** this increment builds a resident process — §6 step
4's second half, packaging. **The trigger, quoted in full and unmoved:** _"the
increment in which a resident process exists"_. It **fires in increment 34**,
because the thing it names happens here. The firing is recorded in the three
places §3 of the status index requires — this record, the spec's §7 entry 11
row as a status sentence, and `deferral-and-build-order-status.md` — in the
commit where the resident process lands, with no trigger's wording rewritten
anywhere.

**Bound order:** the resident-process checkpoints land and go green before the
first Run-start-from-page checkpoint begins, so the trigger's observation
precedes the admission in the record and in the history.

**Fired and recorded 2026-08-02**, in the commit that landed the resident
process: this section, the spec's entry 11 row, and the status index carry the
state from that one commit, and no trigger's wording moved anywhere.

**The publish grant's trigger is separate and stays unfired:** _"entry 11's
authentication story gaining a factor the OS user boundary does not already
provide."_ The endpoint set still has no parameter that could grant one, and
this increment adds none — see D-C bound 1.

## D-C. Run start from the page, minimal form

The seventh served act, under ADR-0055 D-D's three clauses unchanged.

**The record proposes.** Exactly the complete run-start lines the snapshot
already derives: a **fresh attempt** of an accepted, open Case, bound to the
Procedure the latest Run of that Case used (`caseNextCommand`,
`runNextCommand`), and a **continuation** (`--resume`) exactly where
`resume-plan.ts` already says one is offerable. **A first Run of a Case stays
terminal, deliberately:** the record does not name which Procedure a first Run
chooses — the line the snapshot derives for it is a template, `complete:
false` — and the human's naming of the Procedure is §6 step 4's own human
floor. A page that offered a Procedure choice would originate the act's
substance in the browser. **Making a committed Case proposal name its intended
Procedure would cure this honestly, and it is deliberately not admitted here**
— it moves the case-proposal contract and changes what a person reviews when
they open a Case, so it is its own decision on its own day, recorded here so
it is not rediscovered as an oversight.

**The page echoes.** Only the act's identity, exactly as proposed: the Case id
and the Procedure ref for a fresh attempt; the Run id for a continuation; plus
the CSRF field. **No reason radio and no Decision** — starting a Run records
`run.started`, which is work, not judgment; the route lives under `/run/`,
never `/decision/` (the precedent is Case opening and Signal recording).
Routes go **eight → nine**, unversioned, same trigger as ever.

**The server re-derives.** A fresh replay; the exact line must still be
proposed — a Case that completed, a latest Run whose Procedure moved, a
continuation the command no longer allows are each a refusal with the
product's own sentence — then **`startRunCommand`, the same application
command the CLI calls**, which re-derives authority under the lock exactly as
it always has. Every transport refusal of ADR-0033 D-D applies to the new
endpoint unchanged, through the one shared `actPreflight`.

**What refuses:** everything the command refuses, in the product's own
sentences through the transport mapping — the run lock's exit-3 sentence
included (one Run at a time; no queue — a second start, from either surface,
refuses and the caller decides whether to come back).

**What a Run started from a browser may not carry — the heart of the design:**

1. **No publication, structurally.** A Run whose resolved plan publishes — a
   mutating Procedure under a Case whose Decision scope grants a publish — is
   **refused from this surface by name, before any lock**, and its line stays
   printed under rule 14 with the reason on the page. The reason, recorded:
   starting a publishing Run from a browser would initiate a provider write
   from a browser session, which sits inside the unfired publish-grant
   trigger's subject; the grant would be spent by a click on a surface whose
   authentication story is exactly what that trigger demands and the product
   honestly lacks. The endpoint has **no field that could grant a publish and
   none that could spend one**. The bound is held by capability where a type
   can hold it (`C10`'s recipe — the served run capability has no publication
   member) and by guard 16's clause where a type cannot (`C10`'s own finding
   about indistinguishable port needs); the refusal's sentence is composed in
   core beside every other publish sentence, never in the served module, so
   the never-names-a-publish clause survives verbatim.
2. **No path.** `--diff-out` does not exist here; no request value is ever
   joined to a path — standing, and the module still imports neither
   `node:fs` nor `node:path`.
3. **No actor, no Procedure choice, no reason code** — no field exists for any
   of them.

A continuation of a **publishing** Run (the `publication-unsettled` case)
publishes, so it stays terminal under bound 1, printed with the same reason.

**The request and the receipt.** Post/Redirect/Get, and the receipt is the
record: the **303 lands when `run.started` is durable**, the Run proceeds in
the serving process — this is the residence the trigger anticipated: for the
first time, work outlives the request that started it — and every later page
load is a fresh snapshot showing the record as it is. **No live updates**; the
person refreshes. Stopping the server while a Run executes interrupts the Run
exactly as stopping a CLI `run start` does, the run lock names the process,
and the next command sweeps — nothing new is built for any of that. The
terminal prints one line when a Run starts from the page and one when it ends.

## D-D. The candidate-identity sentence lands (ADR-0050 D-C → 0054 D-F.3 → 0055 D-G → 0056 D-A)

**The run explanation moves, `0.6.0 → 0.7.0`, purely additive, and it is the
increment's only contract move.** One optional object on `details.delegation`
carrying the candidate identity the record already holds
(`delegation_result.candidate`, on the envelope since `0.10.0` — **the
envelope does not move**, the fact is already recorded). The product reason is
the queued destination itself: the identity has been on the record and on no
surface since `C07`, and this is the increment that builds the surface it
belongs on. `pnpm contracts:check` reports **exactly this one move**; a second
move of any kind is a design-level conflict and the session stops.

**Decode rule:** pre-`0.7.0` documents lack it and absence is the honest
answer (the `C11` discipline — no decoder invents a fact); the version enum
widens; `CURRENT_RUN_EXPLANATION_VERSION` moves; the five-versions-together
assertion moves in its one place.

**The surface is one sentence:** the delegation step's panel states the
candidate's identity in the recorded register, beside the continuation
readiness that already says "rebuilt from the durable artifact its record
names" — the record's name is now on the screen. **Resumability stays derived
by `resume-plan.ts` alone**: the identity is shown as a fact and is never a
second place a page derives an offer from — ADR-0050 D-H's property, preserved
and stated here.

## D-E. Budgets

- No new public noun, CLI verb, event kind, Decision kind, reason code, exit
  code, application command, or application query — the endpoint reuses
  `startRunCommand` and the derivations extend the existing snapshot query.
- One CLI flag (the interval, D-A). Routes 8 → 9 (D-C).
- One contract move (D-D). The envelope stays `0.11.0`.
- **Guard 16 narrows deliberately, and the narrowing is the admission** —
  exactly increment 32's shape: its claim becomes _the served surface reaches
  nothing that publishes_; the import allowlist gains the run-start entries;
  the old Run-start negative fixture becomes the positive control and a
  publish-shaped act becomes the negative; the never-names-a-publish clause
  stays exactly where it is, shown biting on the real tree before being
  trusted. Guards stay **nineteen**. Guard 9 is untouched.
- Wording rules stay **eighteen**. `RUN_START_PRINTED_ONLY_NOTE` ("A Run is
  begun at a terminal") and rule 14's handling of run-start lines become false
  in part and are amended **in place** with the amendment's reason inside the
  rule (the precedent is rules 7 and 13); the printed line survives only where
  D-C keeps it — first Runs and publishing Runs — and its sentence says which
  and why.
- Consumer assertions non-decreasing from the count lane 4 reports at the
  baseline; new scenarios enter through the declarative engine (guard 19);
  demo endings move only if a scenario earns it, recorded either way.
- Documentation currency: entry 12's row, §7 entry 11's row, spec §4.8/§6, the
  CLI help, and every sentence that says a Run cannot be started from the page
  — replaced with what is true instead, never deleted. The honest limit after
  this increment, written wherever the old limit was: **a person who will not
  operate a CLI can record a committed ask, accept every artefact, open and
  accept every Case, and start and continue the work — any Run whose plan
  performs no provider write. They still cannot grant a publish, start or
  continue a publishing Run, or select a binding.** The bound is provider
  writes, not spending: a page-started Run may still run commands, invoke a
  model, or pay a worker, because a reviewed Procedure and a recorded
  acceptance authorized exactly that work before the click — what it can never
  do is publish.

## D-F. The paperwork: one Case, two Runs, and the arc act performed for real

- **The ask enters from the served page**, from the committed envelope
  `.continuity/signals/increment-34.signal.json`, fingerprint
  **`continuity:increment:34`**, source `/continuity/owner`, type
  `increment.requested`, its summary the owner's recorded arc selection in his
  own words (ADR-0054 D-A item 1). The design brief's outcomes become the
  accepted Brief; the Case proposal is committed and the Case **opened and
  accepted from the served page** (no grant; `scope` is the Case alone).
- **Attempt 1 runs at a terminal, mid-increment, and is expected to fail
  honestly** — the record cannot propose a first Run (D-C), which is the
  honest limit demonstrated on the increment's own record, and the conditions
  are red while work remains, which is invariant 6 in ADR-0035's own form:
  declared conditions failing when the Case opened, measured failing by a Run.
- **Attempt 2 is the real act of the increment: started from the served
  page.** The record proposes the complete fresh-attempt line, the control
  exists, one click starts the Run in the serving process, and the Run
  completes the Case. Performed deliberately, once, after the hermetic chain
  is green, recorded verbatim — the banner, the printed lines, the redirect,
  the record afterwards.
- **Before each Run, the ledger-shape claims the Run's own command step will
  read are pre-stated** in a commit whose subject says so, and restored after
  (increments 31 and 33's finding, standing practice). And the coupling
  ADR-0056 deviation 5 found holds here too: the increment Case file, the
  ledger's `case.opened` for it, and any self-hosting-fact change it forces
  hold together only in one commit.
- The final `agent submit` (citations ≤ 5 — the validator refused 6 once)
  happens at the terminal before attempt 2.
- **The resident process's real demonstration:** foreground, bounded, a few
  firings observed against the real tracker (provider **reads** only), stopped
  by hand, recorded verbatim with what each firing printed and appended. **No
  unattended schedule is armed, no timer installed** — the process runs only
  while the session watches it.
- **No provider write of any kind in this increment.** The candidate branch
  `continuity/candidate/run-1420329cba38` stays on the provider — the product
  never deletes one it published, and deleting it is a forbidden provider
  write. No delegation, so the consumer suite's red-at-open rule is not
  exercised here; this record says so rather than implying it.

## D-G. Invariants

Invariant **4** in a form never exercised: work started from a second surface
under a human Decision recorded before it — the page can start only a Run a
recorded acceptance already authorized, and nothing on the page grants
anything; the floor does not move. Invariant **5**: a continuation may be
started from the page under the same rule (the publication-unsettled
continuation stays terminal, being a publishing Run). Invariant **2**
structurally on the new endpoint: it can only echo an act the record proposed.
Invariants **1, 3, 6** through the paperwork — 6 notably via attempt 1's
honest failure. Invariant **8** only if a Profile change proves needed (none
is expected — the interval is a flag, not a binding); the closing report says
which way it went. **Invariant 7 is not exercised and has never been
demonstrated; no report may present it as exercised.** Nothing in the product
observed the owner's merge of pull request #1, and entry 19's trigger is still
unfired and not owner-fireable.

## D-I. What the acts did (implementation session, 2026-08-02/03)

**The resident process, demonstrated for real.** `continuity poll
fabio-vitali/continuity --every 5`, from the packed artifact, credential read
from the environment at the moment of use: three firings against the real
tracker at `api.github.com`, each a complete observation of nothing — the
repository has no open issues — each ending with exit code 0 and its own
printed line, five seconds apart, stopped by hand with SIGINT. Exit 0, and
the closing line verbatim: _"Stopped after 3 firings. Nothing is scheduled
anywhere: the schedule was this process, and it has ended."_ Provider reads
only; the ledger did not move; no timer was installed anywhere.

**The paperwork, from a real browser against the served page**, each act
deliberate, once, with the packed artifact serving this repository: Signal
`sig-c54d9083e97a` recorded from the committed envelope (no Decision); Brief
`project.increment-34@1.0.0` accepted (`dec-baea7c172733`); Case
`case-10c08b895e51` opened from the Signal — chosen from the record's own
open Signals, none pre-selected — and accepted (`dec-947dbad70130`, scope
the Case alone). After the acceptance the page proposed only a **template**
for the first Run, printed with no control — the honest limit demonstrated
on the increment's own record.

**Attempt 1, at a terminal, failed honestly** (`run-0062836b0668`, exit 1):
its command step read the pre-stated ledger-shape claims and all eleven
declared-test assertions reported ok; the Run then failed at the inference
step with the product's own sentence — no submission is recorded for this
Case, and the Run fails rather than guessing. The Case stayed open, which is
invariant 6 doing its work.

**Attempt 2 is the increment's real act** (`run-e861d5ce06b6`): after the
final `agent submit` (five citations — the cap the validator once enforced
at six), the record proposed the complete fresh-attempt line bound to
`project.increment-is-complete@1.1.0`, the control read "Start this Run",
and one click started the Run in the serving process. The 303 landed when
`run.started` was durable; the serving terminal printed the start line and,
when the Run ended, _"Run run-e861d5ce06b6 ended: execution succeeded,
verification passed."_ Eleven of eleven conditions passed with Proof, the
grounding Check read the five citations verbatim in the report, and the Case
completed. A later page load — a navigation the person caused — showed the
record as it is: 996 recorded events, 37 Runs, nothing awaiting on this
Case.

**One session note, answered by the product's own sentence.** Between two
acts the browser lost its session cookie (the first server had been started
the previous calendar day), and the next POST refused: _"This browser has no
session with this server."_ The fix was the refusal's own instruction — stop
the command and restart it. One bootstrap, one session, no second link, and
nothing was recorded by the refused request.

## Mechanical deviations (implementation session, 2026-08-02/03)

Recorded per the operating contract. Each is mechanical; none is a
design-level change.

1. **The served run-start bound keys on the Procedure declaring a publish
   step, not on "mutating under a granted Case".** Stricter and simpler than
   D-C's phrasing: without a grant the engine would refuse the mutating
   Procedure anyway, and with one it would publish, so nothing a page could
   honestly start is lost — and the derivation, the endpoint preflight and
   the command's own refusal all key on the same structural fact.
2. **`startRunCommand` gained an optional `hooks` parameter with one
   `onStarted` callback**, invoked once after `run.started` is durable and
   before any step executes. It is how the 303 lands at exactly the moment
   D-C names while the Run proceeds in the serving process; the CLI passes
   nothing and is unchanged. Not a new application command — the same
   command, observed.
3. **One route with a four-field allowlist carries both identities.** D-C
   names one route; a fresh attempt and a continuation are two identity
   shapes, so `/run/start` takes `csrf_token`, `case_id`, `procedure_ref`,
   `resume_run_id`, the unused half travels empty, and a body naming both,
   neither, or half of one refuses at 400.
4. **The refusal sentences live in two places by register**: the command's
   refusal (`runFromPageRefusal`) in `publication.ts` beside every other
   publish sentence, exactly as D-C requires; the derivation's printed-only
   note (`RUN_START_PUBLISHES_NOTE`) in `studio.ts` beside every other line
   note, because it is a page sentence and not a command refusal.
5. **The Brief was accepted from the served page too.** D-F names the Signal
   and the Case acts; the Brief acceptance is an already-admitted act the
   record proposed, and performing it from the page exercised the surface it
   was admitted on in increment 32.
6. **The currency sweep corrected drift older than this increment.** The
   spec's §4.8 still said the served surface performs one act over three
   exact routes and may never accept an artefact or record a Signal — false
   since increments 32 and 33 — and was replaced together with this
   increment's own falsities. Recorded here because a claims check only
   checks what somebody thought to claim, and this paragraph was claimed by
   nobody.
7. **The type-level fixtures went 35 → 33**: the served surface's `commands`
   and `models` negatives became positive controls when it gained the run
   capability (ADR-0055 deviation 5's class), and the two maintained
   documents stating the count moved in the same commit.
8. **The scenario engine grew by one step kind and became async.** Guard
   19's own words — "adding a kind here is how the apparatus grows; cloning
   a scenario function is not" — cover it: `poll-resident` starts the packed
   binary in the foreground, counts printed firing lines as the rendezvous
   (bounded, failing loudly), and stops it with the signal a person's Ctrl-C
   sends; the setup gained the tracker a polling scenario declares, and both
   ladders await the engine at their four call sites.
9. **Consumer scenario `x` is driven in assert mode only, and no demo ending
   was added.** The demo's timer story is scenario R's — the crontab line,
   the exit codes, the bound — and the resident form is that story with the
   timer packaged; a second telling would narrate the same facts. Demo
   endings stay twenty-five, recorded as D-E requires either way.
10. **`--every` refuses `--format json`** ("two different acts", the
    `--serve` precedent): the resident form is a schedule a person watches,
    and a program's scheduler runs the single poll itself.

## D-H. The base branch, as the design session found it (2026-08-02)

The provider's `main` is **current** at `120c175` (the owner's merge of pull
request #1, tree byte-identical to the candidate); there is **no open pull
request**; local `main` is at `5203efc`, an ancestor of the increment head,
pushed by nobody. Measured after a fetch: **`git rev-list --count
origin/main..HEAD` = 13** at `80c83c6` (the design brief of increment 33 said
11, measured at `58903eb`; the two closing commits moved it). Increment 34's
commits add to that count, the **next landing** carries them, and the next
session that lands measures rather than estimates. What shrank the count in
increment 33 was **the owner's merge** — merging `origin/main` into the
working branch would bring in only the merge commit and cure nothing.
**Nothing in the product observes any of this**, and no report presents it as
exercised.

## Dated note, 2026-08-03 — D-E's honest limit omitted a clause D-C had just set

Recorded by the increment-37 implementation session, appended rather than
rewritten. **Nothing above is changed**, and D-E is right about everything it
built; this note is about one sentence it wrote about the result.

D-E's documentation-currency paragraph states the limit after increment 34 as:

> a person who will not operate a CLI can record a committed ask, accept every
> artefact, open and accept every Case, and start and continue the work — any Run
> whose plan performs no provider write. They still cannot grant a publish, start
> or continue a publishing Run, or select a binding.

**The clause about a first Run is missing from both halves.** D-C, three sections
above it in this same record, had just established that a first Run stays
terminal and that the record proposes only a template for it — so "any Run whose
plan performs no provider write" was wider than what increment 34 shipped, and
the list of what a person still could not do omitted the one thing D-C had just
made true. The spec's own §7 entry-12 row, written by the same session, carries
the clause correctly, which is where the correct sentence lived while this one
was in circulation.

**Increment 37 lifted the limit rather than only correcting the sentence**
(ADR-0060): a Case's committed proposal may name the Procedure its first Run is
meant to use, and the page may then start that first Run. The current honest
limit is stated in `continuity-core-spec.md` §7 entry 12, in
`deferral-and-build-order-status.md` entry 12, in the served page's own footer,
and in `continuity --help`; this note exists so that a reader arriving at D-E
learns the paragraph was incomplete on the day it was written, and where the
sentence that was not lives now.
