# ADR-0043: One Document From One Reading, and the Count That Was Labelled Wrong

- Status: **Proposed** (2026-07-30, awaiting the C04 completion report)
- Date: 2026-07-30
- Scope: consolidation session `C04` — **the Studio snapshot and the one act the
  served surface performs**. Two internal application entry points
  (`readStudioSnapshot`, `readStudioCaseAct`), one optional internal input on an
  existing application command, one rendered label corrected in four places, and
  a port-surface proof taken from port granularity to method granularity. **No
  runtime schema, event, record, executor, exit code, official Check, CLI verb or
  flag changes, and no contract version moves.** One public field keeps its name,
  its type and its value; what moves is the word printed beside it.
- Depends on ADR-0042 (the `ReadSession` this document is one reading of),
  ADR-0031 D-E (one payload, two renderings), ADR-0033 D-E/D-F (the one act, and
  that the record derives it rather than a renderer), ADR-0030 D-B (the writer
  lock is held for one transition), and ADR-0039 (the program is bounded).
- **Corrects** ADR-0033's `:605` reading of `event_count` — recorded as an
  erratum in [`README.md`](README.md) rather than by editing an immutable file.

## Context

`C03` gave a command one look at the record. It did not make the Studio's
document coherent, and it said so: _"the Studio snapshot is still assembled
object by object from one session and is not yet proven coherent"_ (ADR-0042,
"What remains false"). Three things were left, and this session is exactly those
three plus their proofs.

**One.** The document is assembled from one session, but nothing asserts that the
assembly is coherent, and no proof fails if a future edit reintroduces a second
reading. "One replay" is a measurement; "one coherent document" is a property,
and a property needs an assertion.

**Two.** The served accept POST answers **one question about one Case** — does
the record propose this act? — by building **the whole document**: every Signal
inspected, every Case inspected, every Run explained, every Procedure definition
loaded, and then one `find` over the result (`studio-server.ts:399-418`). The
page the person was looking at is the first full document; this is the second.
Worse than the cost, the answer it produces is then **carried across the lock**:
`acceptCaseCommand` takes the writer lock afterwards, and a Case accepted in
between is re-accepted as a supersession (`cases.ts:254-255`) that the page never
proposed.

**Three.** `event_count` is supplied as the number of accepted **events**
(`studio.ts:983`) and labelled, in three separate renderings, as recorded
**transitions**. On this repository the two numbers are 790 and 595. The field's
documentation says transitions (`studio-snapshot.ts:35`), the page's masthead
says transitions (`App.tsx:59`), the CLI's own closing line says transitions
(`cli.ts:1014`), and a fourth rendering found by this session says transitions
about a count that is also events (`RunsView.tsx:236`, a Run's timeline, one
entry per event — `queries.ts:628`).

## D-A. One typed construction, and both modes are callers of it

`buildStudioSnapshot(session, options)` takes a session. Its two production
callers each opened their own session with their own hand-written option object
(`cli.ts:944`, `studio-server.ts:552`). That is two constructions that happen to
agree, which is the shape ADR-0003 warned about: equivalent surfaces evolving
into independent implementations.

**One composed entry point**, in `packages/core/src/application/studio.ts`:

```ts
export async function readStudioSnapshot(
  ports: ApplicationPorts,
  options: StudioSnapshotOptions,
): Promise<StudioSnapshot>;
```

It opens one `ReadSession`, builds one document from it, and closes it. File mode
and served mode call it and differ in nothing but the `StudioSurface` they render
it with — which is transport, not domain data. **The proof is a comparison**:
`continuity studio --format json` and the served `GET /` over the same project
produce structurally equal documents, with `generated_at` the only field allowed
to differ.

`buildStudioSnapshot` stays exported and stays session-taking. It is what a
caller with a session already open uses, and `C03`'s "between two commands" proof
needs exactly that.

## D-B. The act's question is asked of one Case, not of the whole record

The served POST's preflight becomes a second composed entry point:

```ts
export type StudioCaseAct =
  | { readonly outcome: 'unknown-case' }
  | { readonly outcome: 'no-act' }
  | { readonly outcome: 'proposes'; readonly act: StudioActKind };

export async function readStudioCaseAct(
  ports: ApplicationPorts,
  caseId: string,
): Promise<StudioCaseAct>;
```

It opens one session, asks `listCases`, and derives the answer with **the same
function the page's own line is derived by**:

```ts
export function caseAct(listed: ListedCase): StudioActKind | null {
  return listed.acceptance === 'proposed' ? 'case-acceptance' : null;
}
```

`caseNextCommand` calls `caseAct` and enters its proposed branch exactly when the
act exists, so the page cannot offer an act the endpoint would refuse and the
endpoint cannot refuse one the page offered. Today that agreement holds because
two pieces of code test the same field; after this it holds because there is one
piece of code.

**Nothing about the answer changes.** The three outcomes are the three the server
already distinguishes, its two refusal sentences are unchanged word for word, and
`complete` needs no separate test — the proposed branch is the only one that sets
`complete: true` together with an act.

**What changes is what is read to answer.** The whole document, with every Run's
explanation, becomes one projection and one list.

**The extraction lands first, verbatim**, so that the failing proof and the fix
name the same function rather than the proof being rewritten between red and
green. Its only signature difference is a third argument, `StudioSnapshotOptions`,
which exists because a whole document needs a capture policy and a project root
and which **disappears with the whole document** — a question about one Case's
acceptance never needed either, and the argument going away is part of what is
demonstrated.

## D-C. A stale page is never authority, and the lock is where that is decided

The lockless preflight **stays**. Refusal precedence is a durable rule —
everything judgeable without a lock is judged before the lock is taken
(`invariant-matrix.md` §3) — and an unknown Case is judgeable without one. It
keeps the two sentences a person reads, and it keeps a doomed request from
touching the writer lock.

**And it is no longer the last word.** `acceptCaseCommand` gains one optional
internal input:

```ts
/** Record the acceptance only while the record still proposes one. */
readonly onlyWhileProposed?: boolean;
```

Under the writer lock, from the writer's own replay, it refuses when the Case is
no longer `proposed`. The served endpoint passes it. **The CLI does not**, and
that is deliberate rather than an omission: `continuity case accept` twice is how
a publication grant is withdrawn (`cases.ts:251-255`), and this session does not
touch that.

**Where the check sits in the write session** is load-bearing: after the
idempotency short-circuit, before the Decision is composed. A retry of the same
command under the same idempotency key must still be answered idempotently — that
is one act observed twice, not two acts.

**This is the only behaviour change in the session**, it is served-mode only, and
it is reachable only in the window between the preflight and the lock. Everywhere
else the endpoint records exactly what it recorded before.

## D-D. `event_count` keeps its name and its value; the label is what was wrong

The program's recommendation is adopted unchanged: **expose accepted events as
`event_count`, label the UI accordingly, and add a separate transition count only
if a real consumer needs it.** None does. `session.ledger.transitionCount` exists
and is not rendered, which is the honest state — a field nothing renders would be
the dormant abstraction this program forbids (ADR-0042 D-H).

| Site                    | Was                                 | Is                             |
| ----------------------- | ----------------------------------- | ------------------------------ |
| `studio-snapshot.ts:35` | "how many accepted transitions"     | "how many accepted events"     |
| `App.tsx:59`            | `N recorded transitions`            | `N recorded events`            |
| `cli.ts:1014`           | `from N recorded transitions`       | `from N recorded events`       |
| `RunsView.tsx:236`      | `Timeline (N recorded transitions)` | `Timeline (N recorded events)` |

The fourth is this session's own finding and is the same defect: a Run's timeline
is one entry per event (`queries.ts:628`), and it was labelled transitions too.
The program's evidence named three sites; a session that fixed exactly those
three would have left the fourth saying the wrong word about the same ledger.

**No version moves, and item 5 is answered by saying so plainly.** `event_count`
is not a versioned contract at all (`studio-snapshot.ts:1-14` argues why), its
name, type and value are unchanged, and no consumer outside this repository reads
it. What moved is prose in one doc comment and three rendered strings.

**`cli.ts:1014` is narration a reader sees**, so `pnpm demo`'s output moves by one
word per file-mode Studio line. That is the one narration change this session
makes, it is required by item 4, and the closing report names it.

## D-E. The primitive defaults that had an authoritative typed value

Item 3, and it is a short list because the session that carries the authority
already exists:

| Was                                    | Is                                         | Why it is not a default at all                                                                                     |
| -------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `eventCount: state.events.length`      | `session.ledger.eventCount`                | The session states what it read (D-D).                                                                             |
| `state.profile?.digest ?? ''`          | `session.profileIdentity.digest`           | Resolution refused if there was no accepted Profile, so the optional chain guarded a state that cannot reach here. |
| `DECISION_REASON_MEANINGS[code] ?? ''` | an exhaustive `Record<ReasonCode, string>` | A missing meaning becomes a compile error rather than an empty string on a control.                                |

**What is deliberately left**: the `Json` view readers (`str`, `num`, `obj`) and
their fallbacks. They are the seam where a typed query result is re-read as
untyped JSON, and replacing them is `C11`'s typed explanations, named in the
program as the session that owns it. Widening this session to cover them would be
`C11` without `C11`'s proofs.

## D-F. The port-surface proof moves from port granularity to method granularity

`studio.test.ts:403` recorded which **ports** a snapshot build touched. It would
pass unchanged if the build called `ports.profiles.write` or `ports.ledger.append`,
because both ports are on the allowed list — which is precisely the hole the
program's evidence names: it "would pass even if the lockless repair fired
mid-snapshot".

The proof becomes a set of `port.method` pairs, observed **on call** rather than
on property access, against a declared table:

| Port          | Reads                                            | Writes   |
| ------------- | ------------------------------------------------ | -------- |
| `clock`       | `now`                                            | —        |
| `digest`      | `sha256`                                         | —        |
| `ledger`      | `read`, `replay`                                 | `append` |
| `profiles`    | `read`, `exists`                                 | `write`  |
| `evidence`    | `read`, `has`                                    | `put`    |
| `diagnostics` | `summarize`                                      | —        |
| `definitions` | `loadProcedure`, `loadCheck`, `loadModelCatalog` | —        |

And it is proven to be a proof: the same observer is run over a body that
deliberately writes through an allowed port, and the verdict function reports the
violation. A proof that cannot fail is not evidence, and this one is shown
failing.

This is the assertion `C10` inherits, and it is the executable form of "Studio
reads append no event and write no file".

## D-G. What the guard's allowlist gains and loses

Guard 16's served-surface import allowlist is the structural half of "this
surface can send exactly one act". After this session the served module names
`readStudioSnapshot` and `readStudioCaseAct` and **no longer names**
`buildStudioSnapshot` or `withReadSession`: it is handed composed ports and asks
two questions, and it no longer constructs a read session of its own. The
allowlist is one entry shorter and strictly narrower — which is `C10`'s direction,
reached here as a consequence rather than as scope. **Guards stay at nineteen.**

## The §6 matrix, row by row

The program wrote `C04`'s six rows before this session started, and a row is
removed only with a recorded reason.

| Row                                     | Disposition                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Between the old snapshot's reads        | **Half historical.** See below. The new-code half is proven.                                      |
| One snapshot, file mode                 | One replay, asserted by the instrumented counter.                                                 |
| One snapshot, served POST path          | **Zero** full documents before the act; the replays that remain are named and each is deliberate. |
| A port write through any allowed port   | The proof fails, at method granularity (D-F).                                                     |
| Served accept, state changes underneath | The act re-derives under the lock and refuses (D-C).                                              |
| Rendering, 595 transitions / 790 events | The rendered number and its label agree (D-D).                                                    |

**The first row's characterization half was closed by `C03`, not by this
session.** The row asks for a "demonstrably mixed document" from the **old** code
under an injected barrier. That code no longer exists: `C03` removed the
independent reads a barrier could be injected between, so there is nothing left to
demonstrate a mixture with. This session satisfies the row's **new-code** half —
a `run.step.completed` appended at a deterministic barrier during a snapshot
build, and the document is exactly the document built without the barrier — and
records here, on the record, that the other half was overtaken. The program allows
removing a case only with a recorded reason; this is the reason, and it is not a
licence to skip a proof anybody could still write.

## Fail-first proofs, and what each is red for

In this order.

1. **The served act's question, asked of the whole record.** The preflight is
   extracted verbatim into `readStudioCaseAct` first, so that the proof and the
   fix name the same function rather than the proof being rewritten between red
   and green. The assertion is the port surface it touches to answer one question
   about one Case: `{ledger.replay, profiles.read}`. It is **red** because the
   extracted implementation builds the whole document and therefore also touches
   `clock.now`, `definitions.loadProcedure`, `diagnostics.summarize` and
   `evidence.read`.
2. **A stale page is authority.** A deterministic seam accepts the Case through a
   separate composition after the POST's preflight replay and before the lock. It
   is **red** because the endpoint records a superseding Decision the record never
   proposed, and the ledger grows.
3. **The port-surface proof cannot fail.** Method-granular observation over a
   body that writes through an allowed port. **This one is a characterization,
   not a red proof, and saying so is the honest report**: the assertion it
   strengthens passes over the untouched tree, because the snapshot build does
   not write — what it could not do is _notice_ if it did. The demonstration is
   executable and lives beside the strengthened assertion: over a body that
   writes through `profiles`, the method-granular verdict names the violation and
   the port-granular observation is byte-for-byte the same set it always was.
4. **The count and its label disagree.** Over a record whose transition count and
   event count differ, the rendered masthead string is compared against **both**.
   It is **red** because the number is the event count and the word is
   "transitions".

## Explicit non-goals

No live updates, SSE, new route, new Studio action, or UI redesign. No narrowing
of `ApplicationPorts` (`C10`). No run-start authority work (`C05`) — the locked
revalidation here is one boolean over one Case's acceptance, not a resolved plan,
and it deliberately does not generalize. No typed explanations (`C11`). No
scenario porting. No new public noun: `StudioCaseAct` is internal and appears in
no schema, no event, no CLI output and no page.

## Consequences

### What is true after this session

**One Studio document derives from one reading, and a proof fails if any of it
stops doing so.** `packages/core/src/studio-snapshot.test.ts` is the session's
proof set — nine tests, of which two were red on the untouched tree — beside two
in the served-surface suite and two in the browser page suite.

| Proof                                                               | On the baseline                                                                                                                                                                       | Now                                               |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Answering the served act's one question                             | `clock.now`, `definitions.loadProcedure`, `definitions.loadModelCatalog`, `diagnostics.summarize`, `evidence.read`, `evidence.has`, `digest.sha256`, `ledger.replay`, `profiles.read` | `digest.sha256`, `ledger.replay`, `profiles.read` |
| A Case accepted between the POST's preflight and the lock           | 303, and **two** `case-acceptance` Decisions on the record                                                                                                                            | refused; **one**, from the command a person ran   |
| The page masthead over a record of 12 events in fewer transitions   | `12 recorded transitions`                                                                                                                                                             | `12 recorded events`                              |
| The CLI's file-mode line over a record of 4 events in 3 transitions | `from 4 recorded transitions`                                                                                                                                                         | `from 4 recorded events`                          |
| A snapshot build that writes through an allowed port                | the port-granular assertion sees nothing                                                                                                                                              | `a snapshot read wrote through profiles.write`    |

**The measured effect on one served accept POST**, over a record holding one
Signal, two Cases and one Run — instrumented at `4552654` and at this branch's
head, counting what the request reads before it acts:

| Across one POST                       | `4552654` | this branch |
| ------------------------------------- | --------- | ----------- |
| Run explanations built before the act | 1         | **0**       |
| Procedure definitions loaded          | 1         | **0**       |
| Whole documents composed              | 1         | **0**       |
| Ledger replays                        | 3         | 3           |

**The replay count did not move, and that is the honest number.** The three are
the act's own lockless preflight, `acceptCaseCommand`'s lockless Profile
preflight, and the writer's replay under the lock; each is deliberate and named
in ADR-0042 D-E. What moved is the **work**: the explanation and inspection
counts scale with the record, so on this repository's own 30 Signals, 32 Cases
and 30 Runs the old path composed 30 run explanations, 32 Case inspections and 30
Signal inspections to answer one question about one Case. It now composes none.

**A stale page is never authority.** The refusal is reachable only in the window
between the preflight and the lock, it is served-mode only, and it is the one
behaviour change in the session.

**Public output moved by one line, deliberately.** `pnpm demo` was run at
`4552654` and at this branch's head and the two narrations compared line by line:
**1,562 lines each**, and after normalizing identifiers, digests, timestamps,
ports, paths and durations the diff is **exactly one line** — the CLI's
file-mode Studio line, `13 recorded transitions` → `13 recorded events`, which
work-package item 4 requires. `pnpm test:consumer` is **686/686**, the floor
`C01` set; nothing was deleted from it.

**No contract version moved**, no schema, event, record, executor, exit code,
reason code, official Check, CLI verb or flag changed, and the public vocabulary
gained nothing. `StudioCaseAct` is internal, appears in no schema, no event, no
CLI output and no page, and `event_count` keeps its name, its type and its value.

**Guards stay at nineteen**, and guard 16's served-surface allowlist is strictly
narrower than it was: the module no longer constructs a read session of its own.

**Invariant 2's read side is what this session exercises**, and nothing else — the
same one `C03` exercised, now including the surface that acts. It demonstrates no
other invariant. Invariant 4's floor is untouched: the served act still records
only the Decision a person chose, still cannot ask for a publication grant, and
the locked check makes it record **fewer** Decisions than before, never more.

### What remains false

**R1, R2, R3, R5 and R6 are untouched.** V1 is still only started — 41 bespoke
scenario drivers remain. P1, P2 and P3 stay proposed until `C14`. The Studio
still performs exactly one act and still has no live updates.

**The `Json` view readers survive** (`studio.ts:85-126`) and with them every
`?? ''` that is not a session-authoritative value. They are the seam where a
typed query result is re-read as untyped JSON, and `C11` owns replacing them.

### Deviations from the design checkpoint

1. **The port-surface extension is a characterization, not a red proof.** The
   design listed it third among the fail-first proofs; it is not one, because the
   assertion it strengthens passes on the untouched tree. The gap it closes is
   real and is demonstrated executably — see the fail-first section, corrected
   above rather than left claiming a fourth failure.
2. **The extraction landed as its own commit before the proofs.** `readStudioCaseAct`
   was moved out of the handler verbatim first, so that the failing assertion and
   the fix named one function. Its third argument disappeared with the whole
   document, and three test call sites lost an argument between red and green;
   nothing else about those assertions moved.
3. **A fourth mislabelled count was found and fixed.** The program's evidence
   named three sites. A Run's timeline is one entry per event and was labelled
   transitions too (`RunsView.tsx:236`, `queries.ts:628`). Fixing three and
   leaving the fourth would have been fixing the list rather than the defect.
4. **`DECISION_REASON_CODES` became a literal tuple.** Making the meanings map
   exhaustive at compile time — item 3 — needed the four codes to be literals
   rather than a widened `ReasonCode[]`. It is a type change in
   `application/context.ts` with no runtime effect, and `assertDecisionReasonCode`
   keeps its signature.
5. **Checkpoints 3 to 6 are one commit.** The count and its label, the
   port-surface proof and the matrix's rows are what makes the four red proofs
   green; committing them apart would have meant committing a tree where a proof
   this session wrote was failing for a reason this session had already answered.
