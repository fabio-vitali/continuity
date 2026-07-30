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

| #   | What it defers (short)                                                      | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Private bare-Git state channel, CAS acceptance, migration seal              | **deferred.** Measured, never fired. The durable candidate carrier (ADR-0039 D-F) is deliberately **not** this: it changes nothing about where accepted truth lives.                                                                                                                                                                                                                                                                                                                |
| 2   | Supervisor daemon, queues, leases, fencing, heartbeats, cancellation states | **Product half fired** 2026-07-28, landed increment 22 (ADR-0030). **Machinery half deferred**, and increment 30 is **evidence against** firing it: a scheduled `run start` was refused by the run lock while a real Run executed, and nobody was blocked from anything they needed (ADR-0038 D-I).                                                                                                                                                                                 |
| 3   | `CaseSpecRevision` + `RunPlan` + `ReviewPackage` records                    | **deferred.** `C05` introduces an **internal** resolved Run plan; it is not a public record and does not admit this entry.                                                                                                                                                                                                                                                                                                                                                          |
| 4   | Typed inference/delegation split, worker profiles, structured handoff       | **Fired** 2026-07-27, landed increment 17 (ADR-0025).                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 5   | Enforced sandbox / microVM isolation profiles                               | **deferred.** Observational trigger; never fired.                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 6   | Effect Broker, transactional outbox, reconciliation, capability grants      | **Product half fired** 2026-07-28, landed increment 21 (ADR-0029). **Machinery half FIRED 2026-07-30** by increment 30's unattended dispatch, adjudicated in **ADR-0039 D-D**, and **admitted only in the bounded publication-specific form** `C08` implements. The generic broker, outbox framework, dispatcher, retry queue, lease, fence, capability-grant vocabulary, revocation subsystem and provider plugin layer stay cut.                                                  |
| 7   | GitHub connector — polling intake, stable external refs, correlation policy | **Fired** 2026-07-28, landed increment 20 (ADR-0028).                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 8   | Webhook inbox, delivery receipts, cursor machinery                          | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 9   | Jira connector                                                              | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 10  | Cross-project federation, multi-project queries and views                   | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 11  | One authenticated local API: sessions, CSRF, origin checks, MCP surfaces    | **Fired** 2026-07-28 by the owner's live request, landed increment 25 (ADR-0033) in its minimal form. **Machinery half deferred**, with its own trigger: a versioned OpenAPI application API, a server-derived principal record, MCP surfaces of any kind, run-scoped MCP and capability envelopes.                                                                                                                                                                                 |
| 12  | Runtime-backed Studio rebuild                                               | **Fired** 2026-07-28, landed increment 23 (ADR-0031); its first clause is satisfied **in part** since increment 25.                                                                                                                                                                                                                                                                                                                                                                 |
| 13  | WCAG 2.2 AA gate program, 400% zoom, the 17-kind Attention taxonomy         | **deferred.** Re-examined in increments 23 and 25; stands.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 14  | Six-dimension Proof assurance profile                                       | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 15  | Retention profiles, content-addressed blob store, quotas                    | **deferred, and examined by `C00`.** The durable candidate carrier is content-addressed and bounded, which is close enough to be worth stating: it is **one artifact kind for one purpose, fail-closed**, not a general blob store, not retention _profiles_, and not a quota policy. Neither of this entry's trigger clauses — evidence size actually hurting, or the first consumer with confidentiality requirements — has fired, and ADR-0039 D-F admits nothing from this row. |
| 16  | OpenTelemetry pipeline                                                      | **deferred.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 17  | Architecture-enforcement apparatus (Nx tags, forbidden-import CI)           | **deferred.** `C10`'s type-negative fixtures are structural proof, not this apparatus.                                                                                                                                                                                                                                                                                                                                                                                              |
| 18  | SQLite projections                                                          | **deferred.** Given numbers in increment 24 and a clause in increment 25: five seconds for an ordinary-loop command, ten for `continuity studio`, a served page load inheriting the five. `C03` and `C04` reduce the replay cost that would otherwise approach them; the numbers do not move.                                                                                                                                                                                       |
| 19  | A feedback Signal — invariant 7 in full                                     | **deferred.** Never fired, and **not owner-fireable**. Invariant 7 has never been demonstrated.                                                                                                                                                                                                                                                                                                                                                                                     |
| 20  | Revoking a reviewed binding                                                 | **deferred.** New in increment 29 as an answer rather than a worry.                                                                                                                                                                                                                                                                                                                                                                                                                 |

**Nothing has been removed from the ledger, and the consolidation program removes
nothing.** The only state change it makes is entry 6's machinery half, above.

## 2. The build order

The standing build order lives in [`development-loop.md` §3](development-loop.md)
and a design session may reorder it with a recorded reason but may not silently
drop a step.

| Step | What it is                                                                                            | State                                                                                                                                                                                                                                                                                     |
| ---- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | §6 step 2 — `continuity poll`, the front door                                                         | **Landed**, increment 20                                                                                                                                                                                                                                                                  |
| 2    | §6 step 3 — the runner pushes the candidate branch and opens the pull request                         | **Landed**, increment 21                                                                                                                                                                                                                                                                  |
| 3    | §6 step 4 — the same commands on a timer; C3 lands here                                               | **Landed**, increment 22; **exercised unattended for the first time**, increment 30                                                                                                                                                                                                       |
| 4    | The runtime-backed Studio                                                                             | **Landed read-only**, increment 23                                                                                                                                                                                                                                                        |
| 5    | The last mile — the first real publish                                                                | **Landed**, increment 24                                                                                                                                                                                                                                                                  |
| 6    | The Studio that acts                                                                                  | **Landed**, increment 25                                                                                                                                                                                                                                                                  |
| 7    | Durable Run resumption                                                                                | **Landed**, increment 26 — and invariant 5 is exercised **in part**                                                                                                                                                                                                                       |
| 8    | Resuming a delegated Run, and the candidate-ref inheritance that makes resuming a publishing Run safe | **Blocked**, and the blocker is a decision rather than effort (ADR-0035 D-B). **`C00` selected a fourth source** (ADR-0039 D-F) that none of the three refusals covers; `C07` implements it and `C09` uses it. **Step 8's wording is untouched and it stays blocked until `C09` closes.** |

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
not.** Nineteen guards, eighteen wording rules and twenty deferral entries have
accumulated with no retirement path, including a wording property that was
falsified and then pinned in its falsified form rather than retired.

The consolidated review proposes a **rule-retirement path symmetric to the
deletion list** — a guard, a wording rule or a deferral entry may retire with a
dated note and proof. **It is not adopted.** Adopting it is a process amendment
that needs its own recorded decision, and `C14` is where the program's process
amendments are put to the owner. Until then, nothing retires.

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
