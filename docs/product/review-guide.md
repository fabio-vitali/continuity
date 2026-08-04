# Product Review Guide — reading the record

> Status: **current**, from increment 23 (ADR-0031), revised at increment 25
> (ADR-0033) and again at increment 26 (ADR-0034). It replaces the Stage-0 guide, which walked a **fixture** prototype
> through a scenario library. That prototype and its whole fixture domain model
> were retired: they simulated transitions the runtime cannot produce, so nothing
> seen in them was evidence about the product. There is one Studio now, it renders
> real records, and since increment 25 it can record **one** thing.

> **Currency trigger** (`C02`, `doc-currency-inventory.md` row 14): any
> increment that changes a Studio surface, or changes what a person is asked to
> review, opens this document in the same commit.

## What to review, and how to get it

Everything below is a reading of one project's own `.continuity/`. Nothing here
is a fixture, a mock, or a scenario library.

```
continuity studio                # writes .continuity/diagnostics/studio.html
continuity studio --out ~/x.html # or anywhere else
continuity studio --format json  # the same snapshot, printed, writing no file
continuity studio --serve        # serves the same page, and ONE act, until you stop it
```

The first three are **file mode**. Open the file in a browser: nothing is
listening, nothing is being served, and the page opens over `file://`. It is a
**snapshot** — running the command again is the only refresh there is, and the
page says so at the top.

`--serve` is **served mode**, and it is a different act rather than a different
encoding, so it is not combined with the other two. It binds `127.0.0.1` on a
port the operating system chooses, prints one link carrying a one-time key, and
runs in the foreground until you stop it with Ctrl-C. It **writes no file at
all**, it serves that one browser, and it prints a line for every act it records
and every request it refuses. The page it serves is the same page, from the same
snapshot, and it is still not live: the only thing that produces a newer one is a
navigation you cause.

The page has four views, each answering one question a person who is also the
operator actually asks:

1. **Cases** — what did I accept, and where has it got to?
2. **Runs** — what happened, and why is it (or is it not) verified?
3. **Signals** — what was observed, and what is an ask rather than a permission?
4. **Project** — what is accepted, and what is it pinned to?

**One thing on the page is not read from the record, and the Runs view is where
it is** (ADR-0062, increment 39): whether a process held this project's run lock
when the document was produced — and, where the lock file named a holder, that
holder's process id, the operation it recorded, and when it took the lock. It is
an **observation**, it is stated with the moment it was read, and it is about
the **project** and never about a Run: a lock names a process, and pairing it
with a particular Run would be a guess.

That is also where the view stopped guessing. A Run the record shows no ending
for used to be called "active right now" — a claim about **now**, in a document
about **then**, over a record that cannot tell a running process from a dead
one. The page now says what the record holds and what it does not decide, and
where the lock names a process that is gone it says the honest half too: this
surface can see the state and cannot cure it. The next command that opens a
write session records the Run interrupted; reading a page is not one.

## What the page can do, and what it will never do

In **file mode** it records nothing: there is no button, no form, and no control
of any kind.

In **served mode** it performs seven acts, and only where the record itself
already shows one of them awaiting a person: the **Decision that accepts a
Case**, a **Procedure**, a **Brief** or a **Profile**; the **opening of a Case**
from a committed proposal; the **recording of a committed Signal envelope** the
ledger has not captured; and the **start of a Run** whose complete line the
record proposes and whose plan performs no provider write. Each is the same act
the matching CLI command performs, through the same application command, and the
floor did not move — you still name the target and still name why. What changed
is the input device:

- the **target is shown, not typed**, and the page shows more of it than a
  terminal does: for a Case, its id, its title, its intended outcome, and every
  completion condition with the Checks that decide it, all on the screen when you
  choose; for an artefact, the bytes an acceptance would pin;
- the **reason is chosen from four, with none selected in advance**, and the
  control does not exist at all until you have chosen one;
- the **control names the act it records** — _"Record this Decision"_, or, for
  the three acts that record no Decision, _"Open this Case"_, _"Record this
  Signal"_ and _"Start this Run"_ — and never the judgment it represents;
- **the page constructs no domain payload.** It echoes what a query derived and
  sends only the act's identity; the server reads the bytes from the project's
  own tree, re-derives the same fact from a freshly replayed ledger, and refuses
  in the product's own words when the record no longer proposes the act.

Three of those record **no Decision**, and the difference is not a
technicality: opening a Case is authorship, and the opened Case awaits its own
acceptance like every other; recording a Signal is capture, and the Signal
enters validated, deduplicated by fingerprint, and with no authority at all;
and starting a Run — the seventh act, on its fired trigger (ADR-0057 D-C) —
records `run.started`, which is work under a Decision already recorded. The
control exists only where the record proposes the complete line and the plan
performs no provider write; one click starts the Run in the process serving the
page, the redirect lands when `run.started` is durable, and every later page
load is a fresh snapshot — there are no live updates, and the person refreshes.

**What it may never do, on any surface, in any mode:** grant a permission to
publish, start or continue any Run whose plan would publish, name a Procedure
no committed proposal named, select a binding, or reach a provider. Where the
record shows one of those awaiting a person, the page prints the CLI line and
says **why** it is a line rather than a control.

**Continuing an interrupted Run is worth being precise about** (increments 26
and 34). Since ADR-0034 a Run whose process died can be continued, and the page
prints `continuity run start --resume <run-id>` where the record holds
something a continuation can carry. Where that continuation's plan performs no
provider write, it is offered as a control like any other run start — a
continuation is a NEW Run that names the one it continues, and the control
reads "Start this Run". A continuation of a **publishing** Run — the
half-published case included — publishes, so it stays a printed line with the
reason beside it: the delegation would be restored from the durable candidate
artifact and the publication reconciled under the origin Run's identity
(ADR-0048), and work that reaches a provider is begun at a terminal. Where a
Run cannot be continued at all, the page prints the fresh-attempt line instead
and says **why**. Never a disabled control, and never silence.

That is the honest limit of this surface, and it is worth stating before
reviewing it: **somebody who will not use a command line can record a committed
ask, accept every artefact, open and accept every Case, and start and continue
the work — including a Case's first Run, when the Case's own committed proposal
named the Procedure, that Procedure is accepted here, and its plan performs no
provider write. They still cannot grant a publish, start or continue a
publishing Run, name a Procedure no committed proposal named, or select a
binding.** A page-started Run may still
run commands, invoke a model, or pay a worker — a reviewed Procedure and a
recorded acceptance authorized exactly that work before the click; what it can
never do is publish. Every permission to reach outside this machine is begun at
a terminal.

**The last of those four is on the list for a different reason, and increment 38
is where that was decided** (ADR-0061). Selecting a binding is not a permission
to reach anywhere; it is a question about where an intention comes from. The
rule: **the record proposes the act, and the page chooses within it from a set
the payload carried.** A rescan proposing no change proposes no change, so a
"rebind" control beside it would be the page inventing the work. What the page
**does** do about a binding it may not cure is say the problem exactly: where the
deterministic rescan **refuses** — the project no longer declaring what the
accepted Profile binds — it shows the refusal verbatim, says that the accepted
Profile still loads and that what moved is the project's own declaration, and
prints the terminal line whose blank is the selection it may not fill. There is
no control on that panel in either mode, which makes it the first panel that is
identical in both by construction.

**Where a first Run's Procedure comes from, and where it does not.** It is
named in the Case's own committed proposal — a reviewed file, beside the
intended outcome and the completion conditions — and the page shows that
Procedure whole, with its own steps, inside the same disclosure the acceptance
form opens. Nothing on the page chooses it, and nothing infers it: a Case that
names none keeps its printed template, and the sentence beside the line says
which of the three refusing states it is in. Accepting a Case that names a
Procedure which publishes **grants no publish**, and the panel says so.

**And one thing the served mode does not claim.** The machinery that lets your
browser reach it — a one-time key, a session cookie the browser will not send
cross-site, an exact address check, and a value only that page has — does not
identify a person. It stops a web page you happened to visit from sending the
server a request. The operating-system user boundary is still the security model,
and anything already running as you can still read the record.

## What to look for — the wording, not the layout

The rules the page is built to are in
`packages/contracts/src/runtime/studio-wording.ts`, and they are asserted over
rendered output rather than over source. When reviewing, read for the places a
dashboard usually lies:

- a Run carries **two** outcomes — did it run, and did its Checks pass — and
  nothing on the page merges them into one word, one badge, or one colour;
- the word **"verified"** belongs to a Check result, cites the Check definition
  it evaluated and the Proof it read, and never attaches to a Case, a Run, a
  branch, or a change;
- a Case that is **open** with a Run that failed verification is an **open**
  Case; "failed" belongs to the Run and to a named Check;
- an **exit code is an observation**, never a verdict, and never gets a success
  colour or a checkmark;
- a **published candidate is three facts** — what was authorized, what was
  attempted, and what the provider actually said back — and a push that exits
  zero is a claim rather than a confirmation. What the provider said back now
  includes **what the base branch held**, and beside the three facts (never as a
  fourth) a note saying how many commits travelled with the candidate that no
  Check judged — and never a word about what the provider's own page will show;
- a **delegated step** carries its isolation sentence whole: a standalone clone,
  workspace isolation and **not** a security boundary;
- a **tracker item's title is observed**, its immutable node id is its identity,
  and neither is ever the Case's accepted scope;
- every **state carries a word** beside its colour, and every **actor** carries
  the sentence that Continuity does not authenticate it;
- the page **says which mode it is** — a file the product wrote at a moment, or a
  page a server produced at a moment from a record it read then — and nothing on
  it reads as live in either;
- the one **control names the act it records**, never the judgment it represents,
  and no act the surface cannot perform is ever offered as one;
- a **continued Run reads as a new Run** that names the one it continues, never
  as the same Run and never as one "still running"; a step it **carried** says so
  and names where it came from; a step it **ran** is its own; and a carried
  answer is never rendered as re-verified, because the Check that read it is this
  Run's own.

## Questions worth answering

Answer by number; a short **yes/no + correction** is enough.

1. Reading only the page, can you tell what this project has accepted, what has
   run, and what is waiting for you — without going to a terminal to find out?
2. Is there anywhere the page reads as more certain than the record is? Name the
   sentence.
3. In the Runs view, can you determine which Procedure version ran, under which
   Decision, against which revision, what each step did, and what Proof each
   Check read? What is missing?
4. Do the printed command lines look like something you would actually type? Is
   any of them missing an input it needs?
5. In served mode, is it clear at every point what the page can record — the
   Decision that accepts a Case, a Procedure, a Brief or a Profile you have
   read, the opening of a Case from a committed proposal, the recording of a
   committed Signal envelope, and the start of a Run the record proposes whole —
   and that everything else is still a line you type at a terminal?
6. Is anything on the page a fact the product does not actually hold?
7. Which view would you want first if you could only have one, and what would you
   cut from the other three?

## Decision requested

Choose one outcome:

- **Revise the surface**: a wording rule is wrong, or a view answers the wrong
  question.
- **Approve it as it is**, and decide separately whether any further act should
  ever reach this surface. **What is still cut is cut in two different ways, and
  the difference is the point.** One waits on a trigger: **granting a publish**,
  until an authentication story gains a factor the operating-system user boundary
  does not already provide. Three are **deliberate bounds with no trigger at
  all**: a Run whose plan would **publish** (ADR-0057 D-C), **selecting a
  binding** (ADR-0061 D-5), and a page that **updates parts of itself**
  (ADR-0062 D-2). One more sits between them — an automatic whole-page refresh,
  cut with a trigger written for the first time in ADR-0062 and **not fired**:
  _the first operator who starts a Run from the page and has no terminal to watch
  it on_.

  Everything else that was on this list has landed. The artefact acceptances
  waited for the first operator who must do it without a terminal; the owner's
  selection of 2026-08-01 fired that trigger and they landed in increment 32,
  beside Case opening, which was never cut with one (ADR-0055). **Recording a
  Signal** was cut _structurally_ — never on a trigger — and increment 33
  satisfied the cut rather than excepting it, by putting the ask in a committed
  envelope file so the page constructs nothing (ADR-0056 D-B). **Starting a Run**
  fired in increment 34 and is the seventh act (ADR-0057 D-B, D-C).

  (Corrected 2026-08-04, ADR-0063 D-8.2. This paragraph said starting a Run and
  recording a Signal were still cut, while this same file said otherwise two
  sections above it; it framed the list as _"Each one still cut has its own
  trigger"_ and then named one member as cut structurally; and it omitted binding
  selection, the newest of them, which it describes at length elsewhere. The
  trigger that opens this file names the file, and a session satisfies it by
  editing the paragraph it came for.)
