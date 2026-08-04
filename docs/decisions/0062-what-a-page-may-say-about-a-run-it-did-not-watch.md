# ADR-0062: What a Page May Say About a Run It Did Not Watch

- Status: **Proposed** (2026-08-04, awaiting the increment-39 closing report)
- Date: 2026-08-04
- Scope: runtime increment 39 — **a live page is refused**, in three parts with
  three answers, and the premise that this cut "has its own trigger" is
  **corrected on the record**, because no such trigger was ever written; and
  **the state that refusal makes visible gets built** — a page that said _no Run
  is active right now_ over a record that cannot tell a running process from a
  dead one. **Zero contract moves.** No new act, command, route, verb,
  noun, event kind or reason code; one port method reaches one read path.
- Stands on **ADR-0031 D-A and D-C** (live updates cut, **with a reason** and
  with no trigger — reason 4 is the sentence this increment finds half false),
  **ADR-0033 D-C and its carried-forward list** (reason 4 re-read, and the four
  cut acts that live updates is not among them), **ADR-0043 D-A** (one document
  from one reading, in every mode — the property a partial re-render would
  end), **ADR-0030 D-C and D-D** (the run lock is what carries a Run's liveness,
  and the sweep asks it rather than the record), **ADR-0049 D-D and D-H**
  (capability-shaped boundaries, and the honest statement of what a type can and
  cannot hold), **ADR-0057 D-C** (the resident process, and the Run started from
  the page that made the page's claim about "now" load-bearing), and
  **ADR-0061 D-2(b)** (the shape of a cut written with its trigger inside an ADR
  rather than in the deferral ledger). None is re-opened.

## Context

The increment-39 design session of 2026-08-04 read the repository at `54249e2`
and edited nothing, per its own brief; this record is authored by the
implementation session from that session's design outcomes, in its first commit,
together with the phase-section replacement.

**The question this increment was handed** was whether the Studio should update
itself while something is happening — and, the brief said, whether to fire the
trigger ADR-0033 had cut live updates with. The answer to the first is **no**,
three times over and for three different reasons (D-2). The answer to the second
is that **there is no such trigger and there never was** (D-3), which is the
second design brief running whose premise the session it briefed has had to
correct.

**Refusing it produced the increment's code.** Asking what the page _may_ say
about a Run it cannot watch turned up a sentence it was already saying and could
not support: `"No Run is active right now"`, and a disclosure holding finished
Runs back "from the ones still active". `execution === 'pending'` does not mean
a Run is under way. It means `run.started` with no terminal event, and it is the
same record whether that Run's process is executing, was killed, or died — which
is why the product's own sweep decides that question from the **run lock** and
never from the record. That is D-4, and D-5 through D-7 are what the page says
instead.

The two halves are one subject: **what a page may say about a process it did not
watch.** Increment 38's page could not cure a binding and said so exactly. This
page cannot watch a Run, and it now says so exactly too — and then says the one
honest thing it can observe.

## D-1. The rule, in one sentence

> **A snapshot may report what it observed at the moment it was produced, and
> may never report a state that persists.**

This is rule 10's own subject — _the page says what it is: a snapshot, generated
at a moment_ — carried down to a **single fact** instead of to the document as a
whole. It is written here as a numbered decision for two reasons, and neither is
that the rule is new.

The first is that the page broke it in three sentences that no rule, no guard
and no test caught. Rule 10 says "nothing may read as live in either mode", and
a component test asserts that the served page says the only thing producing a
newer one is a navigation the person caused. Both passed over a view whose empty
state read _"No Run is active **right now**"_.

The second is that this increment adds the first fact on the page that can
change **without the record changing at all**. Every other claim the page makes
is a function of the ledger and the project's tree: read the same record twice
and you get the same document. A lock file's holder can be alive at one reading
and gone at the next with no event in between. A fact of that kind is safe only
while it carries the moment it was read, and D-7's amendment to rule 10 is where
that becomes a rule rather than this ADR's good intention.

## D-2. The three parts of "live", and their three answers

Collapsing them into one refusal would hide which argument is load-bearing
where. This is ADR-0061 D-2's shape applied to a different subject: three things
a reader would call "live updates", three different reasons, and only one of them
carries a trigger.

### (a) A page that updates parts of itself — refused permanently, with no trigger

SSE, a websocket, a `fetch` poll, an `EventSource`, a watcher, a partial
re-render of any kind.

**Two independent refusals, and either alone is sufficient.**

**The document's own property.** ADR-0043 built _one document from one reading_,
and it is what makes the page reproducible from the record: file mode and served
mode ask the same question of the same application layer and a test compares the
two documents field for field. A page that replaces parts of itself is a
document assembled from N readings — and **every wording rule in the set is
asserted over a document**, over rendered output, which is where they are facts
(ADR-0031 D-G). "Two fields stay two", "a publish step renders three rows", "the
page says what it is, generated at a moment": none of these is a property a
patchwork of moments can be true or false of. Live updates would not weaken the
rule set; they would remove the thing it is asserted about.

**And it is held structurally, not by preference.** Guard 15 says the browser
bundle calls nothing; guard 9's allowlist under `apps/studio/` is **zero** — no
`node:http`, no `node:net`, no `fetch(`. Any of the mechanisms above makes the
bundle a client of something, which is the boundary those two guards exist to
hold. **Neither guard moves in this increment, and both are strengthened by
it**: the increment's own decision is the thing they would have had to refuse.

### (b) An automatic whole-page refresh — refused, and cut with a trigger

A `<meta http-equiv="refresh">`, or a timer that navigates.

**This one is not refused by (a)'s arguments, and the record says so rather than
letting one refusal cover two things.** Each load would still be one document
from one reading, so ADR-0043's property survives; and neither guard would bite,
because a meta refresh needs no script and no socket. It gets its own answer:

- **rule 10 is what it breaks.** _"The served page states that the only thing
  that produces a newer one is a navigation the person caused."_ An auto-refresh
  makes that sentence false, and rule 10 is one of the two rules that make the
  page's mode legible at all;
- **it takes the reading out of the person's hands.** A refresh re-replays the
  whole ledger on a schedule nobody asked for. Entry 18's own measurement is the
  cost: a served `GET /` was **2.39 s** at 609 events (ADR-0033 D-R), and this
  repository is past 1,200. A person who navigates deliberately pays that once;
  a timer charges it forever, to a tab nobody is looking at.

**The trigger, written here for the first time:**

> **the first operator who starts a Run from the page and has no terminal to
> watch it on.**

It has **not fired**, and the reason it has not is on the record: the server is a
**foreground process in a terminal a person can see** (ADR-0033 D-C, D-D), and it
prints one line when a page-started Run starts and one when it ends (ADR-0057
D-C). The channel exists; the page is not the only one. The trigger names the
increment in which that stops being true — a detached or resident server — which
is deferral entry 2's machinery half, deferred, with increment 30 standing as
evidence against firing it (ADR-0039 D-D).

**This is a cut with a trigger inside an ADR, exactly as ADR-0033's four and
ADR-0061 D-2(b) are. It is not a deferral-ledger entry, and the ledger stays at
twenty-one.**

### (c) A served-mode-only "this server is running a Run" fact — refused a third time, for its own reason

The serving process knows whether **it** started a Run and whether that Run's
promise is still pending. It could say so with no port, no lock and no reading —
which makes it the cheapest of the three and the one a later session is most
likely to propose as new. It is refused, and the reason is neither (a)'s nor
(b)'s:

> **It is the process talking about itself, not the document reporting what it
> read** — and it would make the two modes **different documents**, which is the
> one property ADR-0043 D-A and ADR-0033 deviation 2 both exist to keep. The
> snapshot is byte-identical in both modes; a fact only one mode can carry ends
> that.

Refused with **no trigger**, and named here so that a later session does not
propose it as new. What the page carries instead (D-5) is available in both modes
for exactly the reason that matters: it is a reading of something outside the
process, not the process's own memory of itself.

## D-3. The trigger ruling, and a premise corrected in five places

**The increment-39 design brief said ADR-0033 "cut live updates with their own
trigger" and asked the design session to rule on firing it. There is no such
trigger, there never was one, and the premise is corrected here on the record.**
This is the second time running that a design brief's premise has been corrected
by the session it briefed — ADR-0061 D-5 is the first, ADR-0060's context the one
before it — and this time the false claim is not only in the brief.

**What the records actually say, read one by one:**

- **ADR-0031 D-A** cuts it under a heading that says _"Cut, each with its
  **reason** recorded"_: _"live updates: no SSE, no polling, no websocket, no
  watcher. Refresh means running the command again, and the page says so."_ A
  reason, and no trigger. Four bullets below it, the WCAG gate programme is cut
  with an explicit trigger, so the ADR distinguishes the two forms in its own
  text;
- **ADR-0031 D-C reason 4** is that reason: _"Nothing needs live updates. A Run
  is synchronous and in the foreground of the terminal that started it. And
  since C3 a short read command succeeds while a Run executes, so the page can be
  regenerated mid-Run."_ **Its first clause has been false since increment
  34** — a page-started Run runs in the serving process, and the person who
  started it is looking at a browser. Its second clause is still true and is the
  whole of the answer: the person reloads, and consumer scenario `q` proves the
  read succeeds while the Run executes;
- **ADR-0033 D-C** re-reads reason 4 and finds it _"still stands, and is why the
  write path is a form post"_. **ADR-0033's carried-forward list names four cut
  acts with their triggers** — starting a Run from the browser, granting a
  publish from one, accepting an artefact from one, recording a Signal from one —
  **and live updates is not among them.**

**Five statements in three maintained files said otherwise, and each is
corrected in place:**

| Site                                                     | What it said                                                                                                         |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `docs/product/continuity-core-spec.md` §6 narrative      | _"What stayed cut, each with its own trigger: … live updates of any kind"_                                           |
| `docs/product/continuity-core-spec.md` §7 entry 11 row   | _"live updates each keep their own trigger, unmoved"_ — **twice**                                                    |
| `packages/contracts/src/runtime/studio-snapshot.ts`      | _"What is still not here keeps its own trigger: the publish grant, binding selection, and live updates of any kind"_ |
| `docs/engineering/development-loop.md` §3, build order 6 | _"and no live updates of any kind. Each of those keeps its own trigger."_                                            |

**Three ADRs repeat the same shape and are not rewritten:** ADR-0055's _"What is
deliberately not admitted, each trigger unmoved"_ list, ADR-0056 D-G under the
same heading, and ADR-0060 cut 6. **ADR-0055 gains one dated note**, which names
the other two, exactly as increments 36, 37 and 38 each added one dated note to
one ADR. The maintained documents are corrected in place — replaced with what is
true instead, never deleted, which is this repository's standing rule for a
maintained record that stopped being true.

**Two of the five statements are this session's own find.** The design brief
named four sites — the spec's entry-11 row, `studio-snapshot.ts`, ADR-0055 and
ADR-0056 — and counted five statements because the row says it twice. Reading for
the **shape** rather than for the brief's count turned up two more: the spec's §6
narrative of increment 25, and `development-loop.md`'s own build order — the
second of which is a governance document every session reads in full before
editing, which is the worst place for it. That is exactly the drift
`development-loop.md` §"Standing decisions" 5.1's wide look exists for, and it is
the finding increment 40 is handed.

**The `studio-snapshot.ts` sentence carries a second falsity and it is fixed in
the same breath, recorded rather than smuggled**: it also says binding selection
"keeps its own trigger", which ADR-0061 D-5 ruled false the day before and which
increment 38 corrected in the spec and missed here. One sentence, two
corrections.

**So: nothing enters or leaves the deferral ledger, no existing trigger's wording
is rewritten anywhere, and deferral entries stay twenty-one.** One trigger's
words are **written for the first time** (D-2b), inside this ADR, which is where
an ADR-level cut's words live.

## D-4. The state the refusal makes visible — and it is a real defect

`apps/studio/src/views/RunsView.tsx`, before this increment:

```tsx
const activeRuns = sortedRuns.filter((run) => run.execution === 'pending');
const finishedRuns = sortedRuns.filter((run) => run.execution !== 'pending');
```

```text
No Run is active right now; every Run in the record has finished, below.
Finished Runs (N), held back from the ones still active
```

and its own docstring: _"`execution` is `pending` while a Run is still under
way"_.

**`pending` does not mean "still under way".** It means `run.started` with no
terminal event, and it is the same record whether the process is running, was
killed, or died.

**Three independent records say the claim is wrong:**

- **rule 10 says it**, in the rule set this repository asserts over rendered
  output: _"Nothing may read as live in either mode."_ "Active right now" is a
  live claim, and in **file mode** it is a sentence about `now` inside a file
  written days ago;
- **the product's own sweep says it.** `recordInterruptedRuns`
  (`packages/core/src/application/context.ts`) decides exactly this question and
  does **not** decide it from the record: it asks the **run lock** whether a
  holder is alive. Its own comment names `pending` as the state a crashed Run
  sits in _until it is swept_, and names the deliberate false negative that
  follows;
- **the projection says it.** `run.interrupted` is written by a write session and
  **never inferred**, and §8's deletion list keeps `unknown` and `inconclusive`
  off the record precisely because the record does not know.

**And one thing is different from increment 38, which no report may blur.**
There, the CLI printed the fact in full and one surface dropped it. Here
**neither surface says anything about a `pending` Run** — the page did not drop a
fact, it **invented a claim neither surface could support**. That is a worse
shape: a dropped fact is a gap a reader can discover by asking the other surface,
and an invented one is a gap that answers the question wrongly wherever it is
asked.

**The harm, exactly, and not inflated.** Nothing is wedged today: this
repository's record holds **47 Runs and zero pending**, and 47 `run.started`
events are matched by 43 `run.completed` and 4 `run.failed`. The harm is that a
`pending` Run whose process is gone stays `pending` on **every page load,
forever** — a read never sweeps — while the page calls it active. A person who
clicked "Start this Run" and came back to a dead process would be told the
opposite of the truth, indefinitely, and the only thing that would ever change
the answer is a command they were given no reason to run.

**What replaces it.** The grouping stays, because it is the owner's own ask of
2026-08-02 and it is useful: Runs the record shows no ending for are shown, and
finished ones are held back behind a disclosure. What leaves is every word that
claims to know what is happening now. The labels and the sentences are composed
in core beside every other sentence the payload carries (ADR-0031 D-G), so a
renderer cannot reintroduce one by forgetting it: `pending_label`,
`pending_note`, `finished_label` and `none_pending` on the snapshot header, and
a component that computes only counts.

## D-5. What the page may honestly say — one observation, at project level

**The decision: the document carries one `observed` fact, and the page states it
with its moment.**

> Whether **a process held this project's run lock at the moment this document
> was produced**, and — where the lock file named a holder — that holder's pid,
> the command it recorded, and when it took the lock.

**Why this and not silence.** The alternative was considered and is declined on
the record: renaming the grouping and adding the qualification would leave the
page saying the honest, useless sentence the design brief names — _true and
unhelpful at exactly the moment a person most wants to know something._ Worse, it
would leave the product **withholding a fact it already reads to decide the same
question**, which is increment 38's defect in its purest form. The CLI being
equally silent makes that worse rather than better: the product would then have
two surfaces and no answer.

**Three states, because `inspect()` has three answers**, and the third is the one
this increment is about. `LockPort.inspect` returns `null`, or a holder with
`alive: true`, or a holder with `alive: false`. Reporting the third as though it
were the first would throw away exactly the fact that makes the defect visible —
a lock file naming a process that is gone is what a crashed Run leaves behind. So
the payload carries `state: 'none' | 'held' | 'stale'`, and each has its own
sentence.

**Five properties, and each is a bound as much as a feature:**

1. **It is a reading of a lock file at one moment, not a subscription.** One
   `inspect()`, inside the one document build. No timer, no watcher, no second
   reading, and the moment it was taken travels with it as `observed_at` rather
   than being inferred from the masthead.
2. **It is stated at project level and is never attributed to a Run.** The run
   lock names a pid, a moment, a host and a command — never a Run id. "One Run at
   a time" is a product rule, not a fact this observation carries, and pairing
   the two would be **inference**, which this increment refuses by name.
3. **It never says a Run is running.** A recorded pid being alive is not proof
   that a Run's own process survived: the product already names **pid reuse after
   a crash** as the residual (`context.ts`), and the page says what it observed —
   never what it concludes.
4. **The page's reads record nothing and sweep nothing.** A Run whose process is
   gone is recorded `run.interrupted` by the next command that opens a **write**
   session, and reading this page is not one. The page says that too, because it
   is the honest half: **this surface can see the state and cannot cure it.**
   Said once here and nowhere on the page: the served surface's own **acts** do
   open write sessions and therefore do sweep — accepting a Case from the page
   sweeps a dead Run as a side effect of the prologue, exactly as the CLI's would.
   That is not a thing the page may advertise, because it would read as an
   instruction to click something for its side effect.
5. **No control, no printed line, and rule 14 does not apply.** Rule 14 is about
   an act **this surface cannot perform**. Here there is **no act at all**:
   nothing is awaiting a person, so `awaiting_count` does not move and no line is
   printed. Naming a command that would sweep would invent an act the product
   does not have — there is no `continuity sweep`, and the cure is a side effect
   of any write, which is not a thing to instruct somebody to do.

**Where it renders:** in the **Runs view's header**, where the false claim lived
and where a reader looks for it. **Not** on the masthead — the masthead's derived
number counts things awaiting a person, and this awaits nobody.

**Both modes carry it, identically, by construction** — it offers nothing, so the
property ADR-0061 D-7 noted holds again for the same reason, and lane 5's
standing rule (the file-mode page has no form for any act the served mode offers)
is untouched because no form is added anywhere.

## D-6. The capability, and the type that holds the bound

**`QueryPorts` does not move.** The observation is added to the sources parameter
`buildStudioSnapshot` and `readStudioSnapshot` already take
(`StudioProposalSources`), narrowed with `C10`'s own idiom — the one
`RecordWritePorts` already uses for `workspace`:

```ts
runLock: Pick<LockPort, 'inspect'>;
```

**What this buys, and it is the point rather than a detail.** The **three** act
preflights — `readStudioCaseAct`, `readStudioRunStart` and
`readStudioProposals` — hold no lock port at all. **Every surface that decides
whether an act may proceed is structurally unable to observe process
liveness**, and the one whole-document build that reports it can never take a
lock or reclaim one, because `acquire` and `reclaimIfStale` are not on the
narrowed type. Four type-level directives say so, each with a positive control:
a document build may `inspect` and may not `acquire` or `reclaimIfStale`, and
neither preflight surface has a lock member to reach.

**There are three preflights and not two, and the session's own adversarial pass
is what found the third.** `readStudioProposals` takes the same artefact sources
the document build takes, so putting `runLock` on that **shared** type handed a
lock port to a surface that must not have one — as a side effect of a decision
about a different surface, in a diff nobody would have read as widening
anything. `StudioDocumentSources` is now the document build's own type,
`StudioProposalSources` gained no member, and the fourth directive compiles the
difference so that re-merging them takes a proof down. **A widening nobody
writes down is exactly the failure a capability type exists to make impossible,
and it was one edit away from happening inside the increment whose subject is
that boundary.**

This is ADR-0049 D-H's boundary working in the case where a type genuinely can
hold it — the surfaces' port needs **differ**, which is the exact condition
`C10`'s finding names — and no more than that is claimed: a cast still defeats
it, and guard 16 is still what refuses the cast.

**`buildStudioSnapshot`'s own comment gains one clause and keeps every other
one:** it still takes no lock, sweeps nothing and appends nothing, which is why
it still succeeds while a Run executes (C3). What is new is that it _inspects_
without taking — and `PORT_READS` in the port-surface proof declares
`runLock.inspect` as a read, so a build that reached `acquire` or
`reclaimIfStale` would be reported as a violation by the same assertion that
already reports a write.

## D-7. The wording rules: rule 10 amended in place, and no twentieth

**Rule 10 is amended in place**, with the amendment's reason inside the rule —
the pattern rules 7, 13 and 14 established. One clause: an observation of
something outside the record that can change without the record changing — a
process, a lock — is stated **with the moment it was observed**, and never as a
state that persists.

**No twentieth rule, and the reason is argued by name rather than assumed** (the
precedents are ADR-0058 D-H, ADR-0059 D-F and ADR-0061 D-9). Rule 10's subject
was always the page's own temporality — _the page says what it is: a snapshot,
generated at a moment_ — and this is the sharpest instance of it. The three
registers already carry the `observed` half, so nothing needed a new register
either.

**The alternative was considered and declined:** leave rule 10 untouched
entirely, on the reading that the rule was already right and only the code was
wrong. That reading is correct as far as it goes, and it is the stronger
headline — but it leaves the first fact on the page that can change without the
record changing governed by nothing but a register name, and a later session
adding a second one would have no rule to write it against. **The rule was right
and the code broke it** is still what this record says about the defect; the
amendment is about the new fact, not about the old failure.

**Wording rules stay nineteen. Guards stay nineteen.**

## D-8. Contract moves: zero

- **the Studio snapshot has no schema.** Its trigger — a second consumer outside
  this repository — stands unfired (ADR-0033, ADR-0061 D-8), so the new header
  fields are internal typed DTO fields and move no version. ADR-0033 D-O is the
  standing precedent: _"The snapshot DTO gained three fields … and that is not a
  schema move"_;
- no event, Project Profile, profile-diff, case-inspection, signal-inspection or
  run-explanation shape moves. `LockPort` is a domain port and not a public
  contract; narrowing a parameter to a `Pick` of it changes no wire format and no
  generated type.

**`pnpm contracts:check` reports no move at all, and the contract-version table
in `docs/architecture/current-architecture.md` §9 moves no row. Any move of any
kind is a design-level conflict and the session stops.**

## D-9. Budgets

- **guards stay nineteen.** No new act, no new endpoint, no new field on any
  endpoint's allowlist, no new import in the served module — the port narrowing
  happens in core and the composition root already hands the aggregate. Guard
  16's claim sentence does not move and its allowlist does not grow. Guard 9 is
  untouched. **Guard 15's claim is strengthened** by D-2(a) and moves not at all;
- **wording rules stay nineteen**, rule 10 amended in place (D-7);
- **no new public noun, CLI verb, event kind, Decision kind, reason code, exit
  code, application command, application query, route, or served act.** The
  served surface has exactly the seven acts it had at `54249e2`;
- **nothing enters or leaves the deferral ledger** (D-3), and no existing
  trigger's wording is rewritten;
- **consumer assertions non-decreasing**, and the runner arc's branch count
  reported;
- **the new scenario enters through the declarative engine** (guard 19);
- **the apparatus-cost line** is in the closing report (`development-loop.md`
  §"Standing decisions" 5.4);
- **entry 18's measurement is retaken**, because this increment adds work to a
  page load. The trigger is five seconds for an ordinary-loop interaction, and
  the served number is the one to watch (ADR-0033 D-R).

## D-10. Cuts, by name

1. **A page that updates parts of itself**, in any form — SSE, websocket, `fetch`
   poll, `EventSource`, watcher, partial re-render. Refused **permanently, with
   no trigger** (D-2a).
2. **An automatic whole-page refresh.** Cut with the trigger D-2(b) words, which
   has **not fired**.
3. **A served-mode-only fact about the serving process.** Refused with no trigger
   (D-2c).
4. **Attributing the run-lock observation to any particular Run**, and any
   sentence of the form "this Run is running". Refused as inference (D-5.2,
   D-5.3).
5. **Any inference or defaulting of any kind**, and any surface writing or
   implying `run.interrupted` from a reading.
6. **A "sweep" verb, flag, control or printed line.** The page names no command
   that would cure the state, because naming one would invent an act the product
   does not have (D-5.4, D-5.5).
7. **The Attention listing as a destination.** Re-examined at exactly the
   convenient moment — a page that can say what is executing is where a session
   would reach for one — and **cut again**, trigger unchanged (ADR-0031 D-J,
   ADR-0033 D-L).
8. **Binding selection on any browser surface**, in any form. ADR-0061 D-12
   stands verbatim.
9. **The publish grant from the page, and any Run whose plan would publish.**
   ADR-0057 D-C stands verbatim.
10. **A configurable base branch.** ADR-0059 cut 1 and ADR-0036 D-A cut 1 both
    stay cut, with no trigger.
11. **A twentieth guard and a twentieth wording rule** (D-7, D-9).

## D-11. Invariants

**Invariant 2 is the one this increment exercises**, in its read half and in a
form it has not been exercised in: _observation is not authority_. The page now
observes something outside the record and **records nothing from it, infers
nothing from it, and offers nothing because of it** — and the boundary is held by
a type, not by a promise (D-6).

**Invariant 4 is unmoved**, and it is the one to be careful about. Nothing new is
granted, offered or spent from a browser; the served surface has exactly the seven
acts it had before. **Invariant 5** is touched only in what a surface _says_ about
an attempt: `run.interrupted` stays terminal, stays written by a write session,
and stays never inferred. **Invariants 1 and 3** through the paperwork.
**Invariant 6** is unchanged: the declared Checks decide. **Invariant 8** is not
exercised — no Profile moves, and `rescan-proposes-no-change` stays green.

**Invariant 7 is not exercised and has never been demonstrated; no report may
present it as exercised.** §7 entry 19's trigger is unfired and not
owner-fireable, and nothing in the product observes a merge. Pull requests **#1
through #5** are open on this repository and the merge of each is the owner's.

## D-12. What the acts did (implementation session, 2026-08-04)

**The branch is `runtime/increment-39-what-a-page-may-say-about-a-run-it-did-not-watch`,
from `54249e2`.** Nothing was pushed except the two provider writes this phase
authorized, and neither of them is this branch.

### The refusal, which is the increment's first half

**Nothing was built for it, and that is the result.** The served surface has
exactly the seven acts it had at `54249e2`; guard 16's allowlist did not grow;
guard 9's `apps/studio/` network allowlist is still **zero**; the browser bundle
still calls nothing. The whole of D-1 through D-3 is prose in this record and
corrections in five maintained sentences, and the correctness of the refusal is
that a session which built the observation without ruling on the refusal would
have built exactly the thing the ADR refuses.

### The defect, and its fail-first proofs

Three assertions over **rendered output**, in **both modes**, over a
runtime-produced snapshot holding a Run left `pending` by a process that is gone.
All three were red on the untouched tree:

- `still active` and `active right now` on the page holding a `pending` Run;
- `active right now` on a page whose every Run has a recorded ending;
- `right now` anywhere on the page, which is the correction slot's own proof.

The port-surface proof was red for its own reason — `PORT_READS` did not declare
`runLock.inspect`, so the assertion reported _"a snapshot read reached
runLock.inspect, which no read path declares"_ — and the type-level fixture was
red in the direction that matters: the **positive control** failed to compile,
because `runLock` was not on the read surface at all. The negative controls
(`acquire`, `reclaimIfStale`) were satisfied throughout.

### The first Run, started from the page

The increment-39 Case's paperwork travelled through the product: the committed
envelope recorded as Signal `sig-93a551d413d3` **from the served page**; the
Brief accepted from it under `dec-910269bc7f6c`; Case `case-dd3c3187b475` opened
from that Signal and accepted under `dec-9fc6e5bf36f4`, both **from the page**;
and the first Run started from the page, because the Case's committed proposal
named `project.increment-is-complete@1.1.0` and the record therefore proposed the
act whole.

`run-bea44fb56bba`, attempt 1, **execution succeeded, verification passed** —
twelve Checks at `check-passed`: eleven declared facts and the grounding Check
over five citations.

### The demonstration, in a real browser, while that Run executed

The 303 lands when `run.started` is durable and the Run proceeds in the serving
process, so the browser's next page load happened mid-Run. **Verbatim, from the
Runs view:**

> **this project's run lock** · _observed_
>
> A process held this project's run lock when this reading was taken.
>
> | Read at       | 2026-08-04 00:29:48Z            |
> | ------------- | ------------------------------- |
> | Process       | pid 78096 on MacBookPro.station |
> | Took the lock | 2026-08-04 00:29:48Z            |
> | Named         | continuity.run.start            |
>
> One reading, at the moment named, and nothing here watches it. The run lock
> names a process, a moment, a host and an operation — never a Run — so nothing
> on this page pairs it with one, and a live process is not proof that a Run's
> own process survived: a pid can be reused after a crash. Reading this page
> records nothing and reclaims nothing.
>
> **Runs the record shows no ending for**
>
> A Run is here while the record holds its start and nothing that ended it — the
> execution its chip names pending. That record is the same whether the Run's
> process is executing, was killed, or died: the ledger does not tell those
> apart, and nothing here guesses which. What is executing at this moment is not
> a question a record answers.
>
> Increment 39 is complete: what a page may say about a Run it did not watch ·
> attempt 1 — execution: **pending**, verification: **pending**, _recorded_

**And the same panel after the Run ended**, at 00:31:28Z: _"No process held this
project's run lock when this reading was taken."_, with no holder rows at all.

**The second state — a process that is gone — was not manufactured on this
repository's own record**, and the report says so rather than implying otherwise.
Breaking a Run to look at a page is what increment 38 declined for the drift
panel and the same answer holds here. It is proved by engine scenario `ab`, which
kills a real process group at the packed artifact, and by the component tests.

### The measurement nobody had taken

**A page load mid-Run is not measurably slower than one at rest**, and the
numbers are given rather than the conclusion. Server time, from the browser's own
Navigation Timing (`responseStart − requestStart`), on this repository:

| When                                | Server time             | Corpus      |
| ----------------------------------- | ----------------------- | ----------- |
| mid-Run, the load after the 303     | **463 ms** (one sample) | 1239 events |
| at rest, three loads after it ended | **398, 417, 423 ms**    | 1267 events |

The mid-Run sample is **n = 1** — the window is the length of the Run, and this
Run's declared command is a two-second test slice — and the at-rest loads are
over a corpus **2% larger**. The honest reading is that the difference is one
sample wide and confounded, so this record does not call it a slowdown; what it
does say is that one event loop serving a page while it runs a Run stayed inside
half a second, and that nobody had measured that before.

### Entry 18, retaken

| What                                 | Increment 23 (549) | Increment 24 (579) | Increment 25 (609) | **Increment 39 (1232)** |
| ------------------------------------ | ------------------ | ------------------ | ------------------ | ----------------------- |
| `continuity list runs --format json` | 0.21 s             | 0.21 s             | 0.24 s             | **0.24 s**              |
| `continuity studio --format json`    | 2.24 s             | 2.47 s             | 2.72 s             | **0.66 s**              |
| a served `GET /`                     | —                  | —                  | 2.39 s             | **0.35 s**              |

Three runs each, warm, at the packed binary. **The interesting number is that two
of the three fell while the corpus doubled**, and the reason is on the record
rather than a mystery: increment 25's snapshot replayed the ledger once per
record, and `C03` made a command replay it **once** (194 replays → 1, ADR-0042,
ADR-0043). The slope ADR-0033 D-R extrapolated to five seconds "somewhere around
fifty Runs" was a slope of the old shape; at 49 Runs the served page is 0.35 s.
**Entry 18's trigger has not fired**, and the number to watch is still the served
one.

### The delegated, publishing Run

Started from `main` after a local fast-forward, per the loop's own ritual.
`run-3c18f5cdce41`, attempt 1, **exit 0**. The worker changed **one file, +3 −0**
— `apps/studio/src/views/RunsView.tsx` — and Continuity observed that itself
rather than asking. Both declared Checks passed: the source-level reading that
was red when the Case opened, and the scope Check, which read one changed path
and judged **where** the change landed rather than whether the ask was answered.

The candidate branch was pushed from the commit made when the diff was observed,
the provider reported that same revision back at the ref, and **pull request #6**
is open against `main`. **63 commits already in this repository travel with the
candidate and no Check judged any of them** — the record says so rather than
smoothing it. Nothing was merged; Continuity cannot merge.

The ask was **verified missing at this head before it was declared**:
`StudioRun.signal_id` was on the payload, populated on every Run, and read
nowhere under `apps/studio/src/`. The record says a tier and an effort were
**requested** and names what the runner put in the worker's environment. It does
not say the worker ran on them. Nothing anywhere says what ran.

### What the acts prove, and what they do not

They prove that the observation is legible to a person in a browser, at the one
moment it is worth reading, and that the page says the honest thing in the state
where the truth is uncomfortable. They prove nothing about invariant 7: no merge
was observed, because nothing in the product observes one.

## Mechanical deviations from the handoff (implementation session, 2026-08-04)

Recorded per the operating contract. Each is mechanical; none is a design-level
change.

1. **The trigger correction covers five statements in three files, not four
   sites.** The design brief named the spec's entry-11 row, `studio-snapshot.ts`,
   ADR-0055 and ADR-0056. Reading for the shape rather than for the brief's count
   turned up two more maintained statements — the spec's §6 narrative of
   increment 25, and `development-loop.md`'s own build order — and one more ADR
   repeating it, ADR-0060 cut 6. The dated note on ADR-0055 names both other ADRs
   (D-3).
2. **The observation carries three states, not two.** D-5 as briefed asked for
   whether a process held the lock and, where one did, its pid and moment.
   `LockPort.inspect` has **three** answers, and the third — a lock file naming a
   process that is gone — is exactly what a crashed Run leaves behind; reporting
   it as "nothing held it" would throw away the state this increment exists for.
   The payload carries `state: 'none' | 'held' | 'stale'`, and the `stale` state
   earns one extra sentence.
3. **The observation's sentences carry no timestamp; the moment is its own
   field.** Interpolating the instant into the prose made the served and file
   documents differ in their **words**, which is the property `C04` proves they
   do not — the two-mode comparison went red on it within minutes. `observed_at`
   is a field, the Runs view renders it in a labelled row that is always present,
   and a component assertion checks the rendered moment. The rule is satisfied
   more strictly this way: a rendering cannot show the fact without it.
4. **The coherence helper was widened in two files, not one.** The handoff named
   `studio-snapshot.test.ts`'s `withoutGeneratedAt`, now
   `withoutObservedMoments`. `studio-server.test.ts`'s served-versus-file
   comparison has its own local copy of the same helper and needed the same
   widening.
5. **The grouping's words are four payload fields in one object, and only one of
   them is a claim.** `StudioRunGrouping` carries `pending_label`,
   `pending_note`, `finished_label` and `none_pending`. The labels lost their
   claims entirely rather than being reworded — a label with a claim inside it is
   the shape the defect had — and one CSS class, `.group-heading`, was added for
   the heading over the group.
6. **The correction slot was used, and the handoff said it would not be.** The
   Cases and Signals views said _"right now"_ in their own empty states. That is
   rule 10's live-**reading** ban over facts the record genuinely decides, not an
   invented claim, and the report distinguishes the two rather than folding them
   together. All four bounds hold: the increment's own subject, no contract move,
   its own fail-first proof, and its own heading in the closing report.
7. **Three type-level directives in two fixtures, and the second was not asked
   for.** `studioReadLockReach` compiles the document build's half;
   `actPreflightHoldsNoLock` compiles D-6's other half — that an act preflight
   holds no lock port at all — which was a claim in prose with nothing behind it.
8. **Two port-surface proofs moved, at two granularities.** `PORT_READS` declares
   `runLock: ['inspect']` (the handoff named this), and `studio.test.ts`'s
   coarser **port**-level assertion gained `runLock` and lost it from its
   forbidden list. Its comment now says what it cannot say and which proof says
   it instead.
9. **Two maintained documents state a type-level-fixture count**, and both moved
   34 → 37: `docs/decisions/README.md` and `docs/engineering/consolidation-program.md`.
   Only the first was on anyone's list; the claims check found the second.
10. **One new engine step kind: `start-run-and-kill`.** It repoints the project's
    own declared `test` script at a rendezvous suite before starting the Run,
    which is the only way to make the kill deterministic without a sleep.
    Continuity resolves a bound command **by name** at the moment a Run starts and
    never reads what the script became, so no binding moves; the script, the
    manifest entry, the rendezvous and the orphaned suite are all put back or
    reaped before the step returns. The scenario is `ab`; the alphabet is still
    two letters wide.
11. **The orphaned rule-14 comment was deleted rather than replaced.** Checkpoint
    9 said the three stale comments are each replaced with what is true instead,
    never deleted. That rule is for a comment that documents something; this one
    was attached to **no declaration** and both its clauses were false, so there
    was nothing to keep current. The deletion and its reason are recorded in the
    note that now stands nearest to it.
12. **The delegated Run needed a new Procedure version**,
    `project.delegate-verify-scope-publish@1.5.0` — the same definition as 1.4.0
    with the Brief its delegation step loads. A `brief_ref` names a Brief by id
    and version, so a new slice is a new version; increment 38 did the same at
    1.4.0 and the handoff mentioned it neither time.
13. **`--may-publish` is not a `run start` flag.** One invocation was refused at
    exit 2 by the argument parser before anything was spent. The grant is
    recorded on `case accept` and re-derived by the Run; the flag on `run start`
    would be a second authority, which is why it does not exist.

---

## Dated note, 2026-08-04 (increment 40, ADR-0063 D-8.8)

Two statements in this record are wrong. **Nothing above is rewritten**: an ADR
is appended to, and the live documents carry the corrections.

**Deviation 9's count.** It says the type-level-fixture count moved **34 → 37**,
and it moved **34 → 38**. D-6 above says four directives were added, and
34 + 4 = 38; both maintained documents said "thirty-eight", the two capability
files carried 38 directives, and `doc-claims.test.ts` verified them — which is
why the lane was green while the record of the correction was itself wrong. The
count is **39** from increment 40, which compiled the third preflight D-6 claims
and no fixture had (ADR-0063 D-8.6).

**D-3's restatement of ADR-0033's list.** It calls it _"four cut acts with their
triggers"_ while relying on it, and one of the four — **recording a Signal** —
was cut **structurally**, in ADR-0033's own parenthesis, and was ruled on as
structural and satisfied by ADR-0056 D-B. The phrase _"ADR-0033's four cut acts"_
had become this repository's own test for whether a cut has a trigger, and the
instrument was wrong about a quarter of its own contents. The spec's §7 entry-11
status sentence carried the same error about the same act and is corrected in
place (ADR-0063 D-8.1); ADR-0061 D-5 relies on the same list and is not rewritten
either.

Both were found by the first scheduled wide look
([`../review/2026-08-04-wide-look-40.md`](../review/2026-08-04-wide-look-40.md),
F6 and F1), reading for **shape** rather than for a list — which is what a wide
look is for, and neither was visible to any instrument this repository has.
