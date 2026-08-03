# Deferral ledger and build order — status index

> **Status: maintained index.** Created by consolidation session `C00`
> (2026-07-30). Every session that fires a trigger, lands a step, or measures an
> entry updates this file in the same commit; `C14` audits it against the spec
> and the code.

**This index records state. It never records wording.**

Every deferred mechanism's own words — what it defers, its stand-in, and the
**trigger that re-admits it** — live in
[`../product/continuity-core-spec.md` §7](../product/continuity-core-spec.md)
(the table at lines 1131-1152). Every build-order step's words live in
[`development-loop.md` §3](development-loop.md). **A trigger's wording is never
rewritten** — not when it fires, not when it is measured, not here. A fired
trigger keeps its words and gains a state, which is what this file carries.

Read this file to answer "what is deferred, what fired, what is queued?" Read the
spec to answer "on what condition would it come back?"

## 1. The deferral ledger, by state

| #   | What it defers (short)                                                      | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Private bare-Git state channel, CAS acceptance, migration seal              | **deferred.** Measured, never fired. The durable candidate carrier (ADR-0039 D-F) is deliberately **not** this: it changes nothing about where accepted truth lives.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2   | Supervisor daemon, queues, leases, fencing, heartbeats, cancellation states | **Product half fired** 2026-07-28, landed increment 22 (ADR-0030). **The resident process — §6 step 4's second half, packaging — arrived in increment 34** (ADR-0057 D-A): one interval flag on `continuity poll`, foreground only, argued out of ADR-0030's cut list by name with its one flag; every scheduler surface beyond it stays cut, and scheduling `run start` is deliberately not packaged. **Machinery half deferred**, and increment 30 is **evidence against** firing it: a scheduled `run start` was refused by the run lock while a real Run executed, and nobody was blocked from anything they needed (ADR-0038 D-I). One argument for it has also gone: `context.ts` named the supervisor as "the honest place" to close the lockless read-path write, and `C03` closed it under the existing writer lock instead (ADR-0042 D-C). |
| 3   | `CaseSpecRevision` + `RunPlan` + `ReviewPackage` records                    | **deferred, and neither `C05` nor `C06` admitted it.** `ResolvedRunPlan` landed 2026-07-30 (ADR-0044) and `CompiledProcedure` the same day (ADR-0045), both as **internal** types: neither appears in a schema, an event, CLI output or a page, neither is persisted, and no public noun was added. The entry's own three records — a versioned Case specification, a public Run plan and a review package — stay cut.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 4   | Typed inference/delegation split, worker profiles, structured handoff       | **Fired** 2026-07-27, landed increment 17 (ADR-0025).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 5   | Enforced sandbox / microVM isolation profiles                               | **deferred.** Observational trigger; never fired.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 6   | Effect Broker, transactional outbox, reconciliation, capability grants      | **Product half fired** 2026-07-28, landed increment 21 (ADR-0029). **Machinery half FIRED 2026-07-30** by increment 30's unattended dispatch, adjudicated in **ADR-0039 D-D**, and **admitted only in the bounded publication-specific form** `C08` implements. **Spent 2026-07-31** (ADR-0047), and it turned out to need less than the admission allowed: the reconciliation is **derived**, so it added no event, no record, no dispatch state and no vocabulary — one provider **read**, one pure function over the projection, and an arm that observes before it acts. The generic broker, outbox framework, dispatcher, retry queue, lease, fence, capability-grant vocabulary, revocation subsystem and provider plugin layer stay cut, and nothing here released one of them.                                                               |
| 7   | GitHub connector — polling intake, stable external refs, correlation policy | **Fired** 2026-07-28, landed increment 20 (ADR-0028).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 8   | Webhook inbox, delivery receipts, cursor machinery                          | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 9   | Jira connector                                                              | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 10  | Cross-project federation, multi-project queries and views                   | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 11  | One authenticated local API: sessions, CSRF, origin checks, MCP surfaces    | **Fired** 2026-07-28 by the owner's live request, landed increment 25 (ADR-0033) in its minimal form. **The Run-start cut fired 2026-08-02** (ADR-0057 D-B) — its trigger, _"the increment in which a resident process exists"_, names increment 34, which packages one — and lands in the same increment as the seventh served act, with a Run whose resolved plan publishes refused from that surface by name. **Machinery half deferred**, with its own trigger: a versioned OpenAPI application API, a server-derived principal record, MCP surfaces of any kind, run-scoped MCP and capability envelopes. The publish-grant cut keeps its own trigger, unmoved.                                                                                                                                                                                 |
| 12  | Runtime-backed Studio rebuild                                               | **Fired** 2026-07-28, landed increment 23 (ADR-0031); its first clause is satisfied **in part** since increment 25, and further since increments 32, 33, 34 and 37 — the served page performs seven acts, Run start among them since its cut fired and landed in increment 34 (ADR-0057 D-B, D-C), and since increment 37 that includes a Case's **first** Run: its committed proposal may name the Procedure the Run is meant to use, so the record proposes the line whole and the page originates no choice (ADR-0060). What keeps it partial is named rather than left to be counted: the publish grant, any Run whose plan would publish, a first Run whose Procedure no committed proposal named, and binding selection stay terminal, each on its own unfired trigger or deliberate bound.                                                    |
| 13  | WCAG 2.2 AA gate program, 400% zoom, the 17-kind Attention taxonomy         | **deferred.** Re-examined in increments 23 and 25; stands.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 14  | Six-dimension Proof assurance profile                                       | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 15  | Retention profiles, content-addressed blob store, quotas                    | **deferred, and examined by `C00`.** The durable candidate carrier is content-addressed and bounded, which is close enough to be worth stating: it is **one artifact kind for one purpose, fail-closed**, not a general blob store, not retention _profiles_, and not a quota policy. Neither of this entry's trigger clauses — evidence size actually hurting, or the first consumer with confidentiality requirements — has fired, and ADR-0039 D-F admits nothing from this row.                                                                                                                                                                                                                                                                                                                                                                  |
| 16  | OpenTelemetry pipeline                                                      | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 17  | Architecture-enforcement apparatus (Nx tags, forbidden-import CI)           | **deferred, and measured again by `C13`.** `C10`'s type-negative fixtures are structural proof, not this apparatus. `C13` did the cheaper thing the entry's own stand-in implies: the nineteen lexical guards became values over an injectable world, so each has a **positive control and a focused negative fixture** — nineteen pairs, in the lane that owns them (ADR-0052 D-F). That is the existing mechanism made falsifiable, not a new apparatus: no Nx tag, no import-graph tool, no CI product. The trigger stands unfired.                                                                                                                                                                                                                                                                                                               |
| 18  | SQLite projections                                                          | **deferred, and further away than it was.** Given numbers in increment 24 and a clause in increment 25: five seconds for an ordinary-loop command, ten for `continuity studio`, a served page load inheriting the five. **Measured by `C03` on 2026-07-30**, three runs of each command at commit `0371e75` and at `consolidation/03-read-session`, against this repository's own ledger: `continuity studio` went from **4.3 s** to **0.31 s**, and `continuity list cases` from 0.24 s to 0.21 s (ADR-0042). Those four are a **dated measurement**, not a standing claim. The trigger did not fire, the numbers do not move, and no projection store was introduced.                                                                                                                                                                              |
| 19  | A feedback Signal — invariant 7 in full                                     | **deferred.** Never fired, and **not owner-fireable**. Invariant 7 has never been demonstrated.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 20  | Revoking a reviewed binding                                                 | **deferred.** New in increment 29 as an answer rather than a worry.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 21  | Multi-operator collaboration: a shared record with principals               | **deferred.** New 2026-08-03 on the owner's explicit decision, outside any increment — the first entry to enter that way. Filed before its trigger on purpose: what it records is a decision not to prepare.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

**Nothing has been removed from the ledger, and the consolidation program removes
nothing.** The only state change it makes is entry 6's machinery half, above.

## 2. The build order

The standing build order lives in [`development-loop.md` §3](development-loop.md)
and a design session may reorder it with a recorded reason but may not silently
drop a step.

| Step | What it is                                                                                            | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | §6 step 2 — `continuity poll`, the front door                                                         | **Landed**, increment 20                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2    | §6 step 3 — the runner pushes the candidate branch and opens the pull request                         | **Landed**, increment 21                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 3    | §6 step 4 — the same commands on a timer; C3 lands here                                               | **Landed**, increment 22; **exercised unattended for the first time**, increment 30; **the resident process — its packaging half — landed in increment 34** (ADR-0057 D-A)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 4    | The runtime-backed Studio                                                                             | **Landed read-only**, increment 23                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 5    | The last mile — the first real publish                                                                | **Landed**, increment 24                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 6    | The Studio that acts                                                                                  | **Landed**, increment 25                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 7    | Durable Run resumption                                                                                | **Landed**, increment 26 — and invariant 5 was exercised **in part** until `C09` completed it on 2026-07-31                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 8    | Resuming a delegated Run, and the candidate-ref inheritance that makes resuming a publishing Run safe | **Landed**, `C09`, 2026-07-31 (ADR-0048), **without weakening invariant 5**. It was blocked on a decision rather than on effort (ADR-0035 D-B); `C00` selected a fourth source (ADR-0039 D-F), `C07` built it (ADR-0046), `C08` built the arm a continuation re-enters (ADR-0047), and `C09` wired both: a delegated Run's candidate is **restored** from its durable artifact, every command is re-run and every Check re-evaluated, and the publish step is **reconciled** under the origin Run's own ref — the inheritance half of this entry's own sentence, landed as a property of the identity rather than as a special case. **Step 8's wording was never moved.** What still refuses, by name: a delegation step whose record names no candidate. |

## 3. How a trigger fires

1. **The observation comes first.** A trigger is an event, not a feeling. A
   session that wants a mechanism must be able to name what happened.
2. **The wording does not move.** Quote it in full — the entry-6 truncation
   (ADR-0039 D-D) is exactly what happens when a citation drifts from its source.
3. **What enters is the minimal form**, and the entry's "what stayed cut" list
   stays cut unless the same session argues each item out by name.
4. **Record the firing in three places, in one commit:** the increment's ADR, the
   spec's own row as a _status_ sentence, and this file.
5. **Not firing is a result too.** An entry that was measured and did not fire is
   recorded here as measured, with the number that measured it.

## 4. The asymmetry this index makes visible

Concepts retire with proof — the `capabilities` array, the Stage-0 fixture Studio
model, `case.blocked` on the write path, the sixteen-term glossary. **Rules do
not.** Nineteen guards, nineteen wording rules and twenty-one deferral entries have
accumulated with — until 2026-08-01 — no retirement path, including a wording
property that was falsified and then pinned in its falsified form rather than
retired.

The consolidated review proposes a **rule-retirement path symmetric to the
deletion list** — a guard, a wording rule or a deferral entry may retire with a
dated note and proof. `C14` put it to the owner on 2026-07-31 in the concrete
form ADR-0053 D-H records, together with the review cadence (P1) and the
same-increment correction slot (P2).

> **Adopted 2026-08-01**, all three, on the owner's delegated decision
> (`development-loop.md` §"Standing decisions" 5, ADR-0053's dated note). The
> path, exactly: a **guard or wording rule** retires with a dated note **in this
> section** plus a proof that what it defended is defended elsewhere, or a
> recorded decision that a falsified property's pin goes with the property. A
> **deferral-ledger entry** retires only on the owner's explicit decision —
> striking one is product scope. **Nothing retired on adoption day**, and the
> first eligible case is named so it is not rediscovered: the falsified
> forbidden-claims wording property, pinned in its falsified form
> (`studio-wording.ts`, the 29-line retraction comment), waiting for a session
> that does the proof.

**Guards moved 18 → 19 on 2026-07-30** (`C01`, ADR-0040 D-D): guard 19 requires a
new scenario to enter through the declarative engine, and carries the porting
backlog as a list that may only shrink. It is recorded here rather than left for
a reader to count, and it is the one rule this program adds. Its terminal state —
an empty backlog — is a property worth keeping, so it is not waiting on the
retirement path above.

**`C02` added no rule** (ADR-0041 D-A). It owed a checkable-claims mechanism, and
`C00` had already decided where it lands: a **self-host assertion**, not a
twentieth guard, because every claim it decides is a measurement that needs the
real modules and the guard script deliberately imports nothing. Guards stay
**nineteen**, wording rules **eighteen**, deferral entries **twenty**. That the
count did not move is recorded here for the same reason the increase was: this
index exists so a reader never has to count.

**`C10` removed none, and it is the one session that was allowed to** (ADR-0049
D-H). Its work package let it retire guard 13 or guard 16 once a structural proof
stood where they stood, and the proof does stand for six of their eight clauses.
It kept all nineteen anyway, for two different reasons that are worth keeping
apart. For the six, a redundant refusal costs nothing and a struck one cannot
come back. For the other two — a poll accepting a Project Profile, the served
surface opening a Case — **a structural type cannot hold them at all**: both
commands need only ports the surface legitimately holds, and two commands with
the same needs are indistinguishable to a structural type. Both guards gained one
clause instead, the cast no type can forbid, and guard 16's import allowlist lost
two entries the module does not use. Guards stay **nineteen**, wording rules
**eighteen**, deferral entries **twenty**.

**`C11` added none either, and it moved one wording rule's evidence rather than
its wording** (ADR-0050). Rule 6 — a publish step renders three rows, never one —
is unchanged, and what changed is where the three rows come from: they were
composed by a query and taken apart again by their own labels, and they are
rendered from typed fields now. A rule whose subject stops being a string is a
rule with a stronger proof, not a new rule. Guards stay **nineteen**, wording
rules **eighteen**, deferral entries **twenty**.

**Increment 32 narrowed guard 16, deliberately, and the narrowing is the
admission** (ADR-0055 D-H, 2026-08-01). Its claim was _the served surface
reaches nothing that runs, publishes, or accepts an artefact_; it is now _the
served surface reaches nothing that runs or publishes_, because the artefact
acceptances and Case opening entered on their fired trigger and the import
allowlist gained the four application commands with their readings. The
never-names-a-publish clause and the Run-start bound stay exactly where they
were; the Case-opening clause `C10` added moved with the admission; the
negative fixture (a Run start) still bites and the clean world imports an
admitted command as the positive control. Rule 13 was **amended in place**, as
rule 7 was in increment 25: its subject was always the control labels, and the
one control that records no Decision — Case opening — reads "Open this Case",
the write it performs. Guards stay **nineteen**, wording rules **eighteen**,
deferral entries **twenty**.

**`C12` added none either, and it did not touch a wording rule at all**
(ADR-0051). It shares mechanics a Procedure and a Brief had implemented twice
and pairs each product-owned Check's definition with its evaluator in one
registry; no rule's subject and no rule's wording moved. One editorial list did:
`continuity --help` had been naming three of the four shipped Checks since
runtime increment 27, and it names four now, related to the registry by a proof
so it cannot drift again. Guards stay **nineteen**, wording rules **eighteen**,
deferral entries **twenty**.

**`C13` added none either, and it made the nineteen falsifiable** (ADR-0052 D-F).
Each guard became a value over an injectable world with a positive control and a
focused negative fixture beside it — nineteen pairs, in the lane that owns them —
so a kept guard is now a guard somebody has seen fail. That is entry 17's own
stand-in made real rather than a new apparatus, and it is why the entry is
recorded as measured-and-unfired above. Guards stay **nineteen**, wording rules
**eighteen**, deferral entries **twenty**.

**`C14` added none, removed none, and audited the count** (ADR-0053). The closing
audit reads the populations from the code rather than from this file: guards from
`GUARDS`'s own length, wording rules from `STUDIO_WORDING_RULES`, deferral
entries from the spec's table. Guards **nineteen**, wording rules **eighteen**,
deferral entries **twenty** — and the sentence above them is checked by
`doc-claims.test.ts`, which is why this file states them at all.

**Increment 33 added none, and satisfied a structural cut on its own terms**
(ADR-0056 D-B, 2026-08-02). ADR-0033 cut Signal recording from the served page
**structurally** — _"the page would be constructing a domain payload, which is
what guard 15 exists to refuse"_ — and the owner's arc selection of 2026-08-01
put the act back on the table. The cut was **satisfied rather than excepted**:
the ask lives in a committed envelope file under `.continuity/signals/`, the
exact shape `continuity signal submit <file>` already reads, so the page
constructs nothing and sends only the act's identity. **The cut's wording is not
rewritten and nothing entered or left the deferral ledger**; guard 15 does not
move; guard 16's claim sentence does not move either, because recording a Signal
neither runs nor publishes, and only its import allowlist grew — by
`submitSignal`, shown biting on the real tree before the entry was trusted. Rule
13 was **amended in place**, as it was in increment 32, for the second control
that records no Decision: "Record this Signal". Guards stay **nineteen**,
wording rules **eighteen**, deferral entries **twenty**.

**Increment 34 added none, and narrowed guard 16 deliberately for the third
time** (ADR-0057 D-E, 2026-08-02). Its claim was _the served surface reaches
nothing that runs or publishes_; it is now _the served surface reaches nothing
that publishes_, because Run start entered on its fired trigger — _"the
increment in which a resident process exists"_ — and the narrowing is the
admission, exactly as increment 32's was. The import allowlist gained the
run-start entries, the old Run-start negative fixture became the positive
control, a publish-shaped act became the negative, and the
never-names-a-publish clause stays exactly where it was — held twice now, by
the guard and by a run capability with no publication member. Rules 13 and 14
were **amended in place**, each with the amendment's reason inside the rule:
rule 13 names the third control that records no Decision ("Start this Run"),
and rule 14's printed line survives exactly where the bound keeps it — first
Runs and publishing Runs. Guards stay **nineteen**, wording rules
**eighteen**, deferral entries **twenty**.

**Increment 35 added one wording rule and extended one guard** (ADR-0058 D-G,
D-H, 2026-08-03). **Rule 19**: a surface showing a delegated worker's model says
what was **requested**, never what ran, and never prints the catalog entry's own
label — that label describes a live call billed to an API account, and a
delegated worker makes no such call. No rule was deleted or amended to make room
for it, and **rule 18 gained nothing**: the sentence a binding review owes its
reader — that accepting changes what every accepted Procedure naming it will
execute at the next Run, and that no Procedure is re-accepted — already covered a
declaration, and finding that a rule already covers a new surface is a result.
**Guard 10** was extended rather than joined by a twentieth: `liveBindings`
walked for a live entry id in a binding position and skipped the advisory
`requested` subtree, so a differently-named field would have slipped past it
silently and the guard's claim would have quietly stopped covering a place a live
id can now appear. It names its exempt positions in one list with a reason each,
and the list is held to the field names the canonical schemas declare, so a
rename is caught rather than discovered. Guards stay **nineteen**, wording rules
**eighteen → nineteen**, deferral entries **twenty**.

**Increment 36 added none of the three, and the refusal is recorded rather than
assumed** (ADR-0059 D-F, 2026-08-03). No twentieth guard: the property the
increment establishes — that observing a base branch **present** asserts nothing
whatever — is **structural**, held by there being no code path that makes the
positive claim, and a source-grep guard would add ceremony without adding a
boundary. That is ADR-0058 D-H's own reasoning and ADR-0036 D-A cut 7's. No
twentieth wording rule: a wording rule constrains a rendered surface with a
record behind it, and this is one refusal sentence at one moment that records
nothing; rule 17 already governs everything the **record** side says about the
base branch. Nothing entered or left the deferral ledger and no trigger's wording
was rewritten — **entry 20's subject was widened by observation** (D-H): a
worker declaration is carried by the same one-way door as the binding it sits
on, because `carryAcceptedBounds` re-applies every accepted bound and no flag
clears one. Guards stay **nineteen**, wording rules **nineteen**, deferral
entries **twenty**.

**2026-08-03, outside any increment, the ledger gained entry 21 on the owner's
explicit decision** — multi-operator collaboration: a shared record with
principals, deferred with its trigger filed before it has fired. The register's
convention is that an entry arrives through an increment's ADR; this one could
not — the active phase requires ADR-0059 to stay the newest ADR — so the spec's
own row carries the full record, including the note that the increment-36 phase
bound ("nothing enters or leaves the deferral ledger") was overridden by the
owner's own request of the same day, and this index carries the state, in the
same commit. Guards stay **nineteen**, wording rules **nineteen**, deferral
entries **twenty → twenty-one**.

**Increment 37 added no rule, and the reason is worth the line** (ADR-0060 D-J).
A Case's committed proposal may now name the Procedure its first Run is meant to
use, and the served page may start that Run — a new act's worth of surface and
**no twentieth guard**: nothing new is reached from the served surface, which has
reached the Run-start command since increment 34, so guard 16's claim sentence
does not move and its import allowlist does not grow. **No twentieth wording
rule** either: rules 13 and 14 are amended **in place**, each with the
amendment's reason inside the rule, because what changed is which targets the
shown-whole clause covers and which first Runs stay printed — the same subjects
those rules already had. Nothing entered or left the deferral ledger. Guards stay
**nineteen**, wording rules **nineteen**, deferral entries **twenty-one**.

**One property retired with the sentence it defended, and it is recorded here
because that is where the retirement path says it goes** (5.3). The self-hosting
fact over committed project Procedures asserted that none of them publishes,
under the sentence "this repository publishes nothing". The owner ended that on
2026-08-01 by extending the standing publishing grant to this repository
(`development-loop.md` §2, ADR-0054 D-D), and increment 33 exercised it: this
repository now commits a delegating, publishing Procedure of its own. The
property was **falsified by a product decision** rather than defended elsewhere,
so the pin goes with it; what the fact still decides is the biconditional — a
Procedure declares `mutating` exactly when it declares a publish step — and
where the effect may reach is decided by the Procedure's own acceptance and by a
per-Case Decision at a terminal. This is a **self-host assertion clause**, not a
guard and not a wording rule, so no population moved.
