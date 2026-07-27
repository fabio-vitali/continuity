# ADR-0024: The Format Revision

- Status: **Accepted, amended by ADR-0026** (2026-07-27, on Fabio's approval of
  the increment-16 completion report; recorded by the increment-17 session,
  which owns every repository mutation. D-D carries an amendment note in place,
  sharpening what `{head, dirty}` names — see it there.)
- Date: 2026-07-27
- Scope: increment 16 — the format revision: C1, C2, C4, C5, C6b and C8, as one
  increment. The ledger's persisted unit becomes the transition; the Case and
  Run records each split into two facts; a Run names the source revision it ran
  against; `signal.captured` and `inference` replace the two wrong names; the
  acceptance event carries the accepted Profile; and both committed ledgers are
  converted once, by the owner's hand, with self-hosting fact eleven taught the
  one seam.
- Supersedes nothing. Extends ADR-0023 (the first corrections), whose
  increment-16 candidate list this record disposes of.

## The conversion is not a rewrite (D-A)

This distinction is the spine of this record. The product refuses history
rewriting: `ledger.ts` fails closed on a corrupt line and says "restore the
file from version control", because a rewrite changes or erases accepted facts.
The conversion this increment performs does neither. Every accepted event in
both committed ledgers survives **value-identical** — same type, same
`schema_version`, same `seq`, same `event_id`, same `at`, same data. Historical
events are not renamed, re-versioned, upgraded, or rewritten; the precedent is
this repository's own committed ledger, where three schema versions coexist
(12 events at 0.1.0, 33 at 0.2.0, 293 at 0.3.0) because historical events keep
their version and only new events write the current one. What changes is the
file's **container** — the line format the same events are carried in — and the
conversion proves value-identity before either converted file is committed. The
v1 bytes remain in git history forever, one `git show` away.

**What the append-only guarantee is scoped to, stated plainly:** the accepted
event **content**, always; the byte encoding, **within a format epoch**, with
every seam digest-linked and proven value-preserving. This epoch ended because
the first format's atomic unit was the line while the product's promise is the
transition, and the only moment a container can be replaced cheaply is while
every committed ledger is owned and unpushed — which was re-verified true on
2026-07-27 and stops being true the day a consumer we do not own commits a
ledger.

## Context

Increment 15 found three things the shipped code got wrong on the real path
and repaired two of them. The five it filed — C1, C2, C4, C5 and C6's second
half, with C8 as how they land — were filed _together_, as one format
revision, with a deadline stated honestly: they are cheap only while every
committed ledger is owned and unpushed. This increment is that revision.

The design session resolved the scope question in favour of the whole set in
one increment. Only C1 and C8 are seam-bound; C2, C4, C5 and C6b are
vocabulary changes that could in principle ride a later envelope version. But
landing them together means the second epoch opens with the corrected
vocabulary from its first line — no upcast-of-an-upcast chains, one ADR, one
fixture sweep, one coordinated verification — and each of them separately
would still ripple the whole chain in its own increment.

The deadline was re-verified open on 2026-07-27, twice: once before this
repository's conversion and once before Nestfolio's. Exactly two committed
ledgers exist anywhere, both owned, neither pushed. No consumer we do not own
has committed a ledger. That is the whole reason this was affordable today,
and it is the thing that expires.

## Decision

### D-B. C1: the persisted unit is the transition

**The red-first record.** The new test in `packages/storage/src/storage.test.ts`
— "never lets tail truncation half-apply a multi-event transition" — appends one
transition of two events through the ledger's own `append()`, then simulates the
torn write: the file keeps the first event's bytes whole and loses the
transition's tail mid-way through the second event's. Replay must surface the
transition whole or not at all.

Run against the **unmodified** ledger, it failed — the truncated tail left the
transition half-applied, with the first event visible as accepted history.
Verbatim (the received event abbreviated to its identifying lines):

```text
 FAIL  packages/storage/src/storage.test.ts > append-only ledger > never lets tail truncation half-apply a multi-event transition
AssertionError: expected [ { …(10) } ] to deeply equal []

- Expected
+ Received

- []
+ [
+   {
+     ...
+     "data": {
+       ...
+       "fingerprint": "one",
+     },
+     "eventId": "evt-d7f911737eaf",
+     "schemaVersion": "0.3.0",
+     "seq": 1,
+     "type": "signal.deduplicated",
+   },
+ ]
```

That is the defect C1 exists to close: `#replay` dropped only the incomplete
final _line_, and every complete line decoded independently, so a torn write
could half-apply a multi-event transition — state no engine accepted, presented
as accepted history.

**The mechanism.** The second-format file is self-describing. Its first line
is a format header — `{"ledger_format":2}` for a ledger born at format 2, and
`{"ledger_format":2,"converted_from":{"digest":"sha256:…","events":N}}` for a
converted one, where the digest and count name the final first-epoch
revision's exact bytes. Every subsequent line carries exactly one transition:
a JSON array of the envelopes one `append()` call accepted, each envelope
whole with its own `seq`, `event_id`, and `at`. Replay validates the header,
decodes each transition line, checks `seq` contiguity across transitions, and
drops only an incomplete final line — now a whole transition, so tail
truncation is transition-atomic **by construction**. An invalid line anywhere
else fails closed exactly as before. A fresh ledger writes its header and its
first transition in one buffer, one append, one `fsync`.

**The targeted first-format refusal.** A file whose first line is a bare
envelope (an object carrying `type` and `seq`) is recognized as the previous
epoch's format and refused with a message naming the epoch, the conversion
tool (`tools/convert-ledger`), and this ADR — never misreported as
corruption. A header naming any other `ledger_format` fails closed naming the
format it found. No v1 read path survives in the runtime; the conversion tool
owns the only first-epoch parser.

**Not a chaining mechanism.** The header's provenance digest is written once,
at conversion, by the tool — it is the seam's record, not a per-event or
per-append integrity field. It chains nothing to nothing: no event carries a
digest of another event, no append recomputes anything, and the standing
prohibition on cryptographic chaining or signing on the ledger is untouched.

**What C1 does not claim.** It makes tail truncation transition-atomic; it
does **not** make the tail durable between owner commits. A torn write still
loses the transition it tore — it can no longer half-keep it. Core spec §9
says so and keeps saying so.

**The conversion tool (D-G's instrument, landed here).**
`tools/convert-ledger/` — a versioned, tested program (`1.0.0`), bundled the
same way the CLI is, never a product command, never in a consumer path, never
in any chain script. Given a first-epoch ledger it parses every line strictly
(JSON, envelope schema, `seq` contiguity, final newline required); refuses
any anomaly — a malformed line, a blank line, a missing final newline, a
`seq` gap, an already-converted file — rather than guessing; writes the
format-2 file with the provenance header and **one transition per historical
event** (the first format recorded no transition boundaries, and the
conversion invents none — grouping historical events retroactively would
fabricate transactional information the record never carried); and verifies
before it reports success: unwrapping its own output must yield envelopes
value-identical to the input's parse (canonical-JSON comparison, per event),
the header must name the input's exact digest and count, and the runtime
itself must replay the converted file green before the original is replaced.
On any refusal the original file is untouched and no temporary is left
behind. Eleven hermetic tests cover the equivalence, the header, and the
refusals.

### D-C. C2: the split — acceptance and lifecycle, execution and verification

**The Case carries two facts.** `acceptance` is `proposed | accepted`;
`lifecycle` is `open | completed`. `blocked` is gone as a state and returns as
a **derived attention reason**: `caseAttention(state, caseId)` reads an open
Case's latest Run and says why it wants a human, applying the same completion
rule the engine applies — the only difference being that nothing is written.
`case.blocked` left the write path entirely: the engine no longer emits it, and
`PendingEventPayload` does not admit it, so "the engine stops emitting it" is a
compiler guarantee rather than a convention. **A failed verification now leaves
the Case open by schema construction** — nothing closes it, so it is open —
which is invariant 5 made structural.

**The Run carries two facts.** `execution` is
`pending | succeeded | failed | interrupted`; `verification` is
`pending | passed | failed`. A Run whose command failed ends `failed` /
`pending`: verification honestly never happened, rather than having failed.
`run.completed` carries `verification` in place of the first epoch's
`checks_passed` boolean — the boolean is precisely the fused shape C2 exists to
unfuse, and it cannot say `pending`. The `unknown`/`inconclusive`/reconciliation
vocabulary stays deleted.

**The deliberate narrowing, recorded rather than silent.** The core spec's C2
names `rejected` and `cancelled`. Neither entered the enums: no shipped
transition can produce either, and a value no event can set is dead vocabulary
that every reader has to learn and no record can ever justify. Adding one later
is an append-cheap schema addition. This is a narrowing of the direction
document's stated form, taken deliberately.

**The upcast mapping, applied in projection.** Historical events are never
rewritten; `readCase`, `readRun`, `readVerification` and `readStep` in
`packages/core/src/projection.ts` map them as they are replayed:

| Historical fact                  | Projected as                                                  |
| -------------------------------- | ------------------------------------------------------------- |
| `case.opened` (stage `proposed`) | acceptance `proposed`, lifecycle `open`                       |
| `case.accepted` (stage `ready`)  | acceptance `accepted`, lifecycle `open`                       |
| stage `running`                  | lifecycle `open` — an active Run is the Run's fact            |
| `case.completed`                 | lifecycle `completed`                                         |
| `case.blocked` (none committed)  | lifecycle `open` + derived attention                          |
| Run `running`                    | execution `pending`, verification `pending`                   |
| Run `complete`                   | execution `succeeded`; verification from the completion event |
| Run `failed`                     | execution `failed`, verification `pending`                    |
| Run `interrupted`                | execution `interrupted`, verification `pending`               |
| step executor `agent`            | executor `inference`                                          |

**One refinement of the table, recorded because it is a change.** For a
first-epoch `run.completed` the table said to derive verification from that
Run's `check.evaluated` events. The implementation prefers the event's own
`checks_passed` boolean, and falls back to `pending` when the Run produced no
Check result at all. The reason: `checks_passed` is the engine's own
assessment, and it accounts for a completion condition that received **no**
result — a case where every emitted result passed and the Case was still not
verified. Deriving from the results alone would read that as `passed`, which is
a false pass. The `none → pending` half of the table is honoured exactly.

**Where the increment stops.** Existing surfaces speak two facts and never
re-fuse them: `case open` prints "— proposed, open —", `continuity list cases`
gained an ACCEPTANCE and a LIFECYCLE column, `continuity list runs` gained
EXECUTION and VERIFICATION, `inspect case` reports `acceptance`, `lifecycle`,
`completion` and a derived `attention`, and the run outcome line names both.
No new query, no new command, no attention listing. **The exit contract is
untouched in substance** (ADR-0020 D-C): 0 when execution succeeded and
verification passed, or when there was nothing to run again; 1 otherwise. Only
the words naming the middle state changed, and the exit-1 help line changed
with them. This is not a reopening of that decision.

### D-D. C4: a Run names the source revision it ran against

**The field.** `Run.source_revision` is a two-branch union: `{head, dirty}`
where the workspace is a git repository, and `{untracked: true}` where it is
not. There is no third branch and no silent absence — "we did not look" and
"there was nothing to look at" are different statements, and only the second is
representable. `GitSourceRevisionReader` (`packages/runtime`) asks git two
bounded, read-only questions with `shell: false` and a 5 s cap; a status it
could not read reads as `dirty`, because a failed read is not evidence of a
clean tree. Check results inherit the subject through the Run they belong to —
**no new field on `check-result`**.

**Schema truth with a reader deferred.** No surface computes or prints "the
current tree differs". C4 lands the referent; the comparison sentence is the
wording guard's exact territory and waits for a surface that needs it. The
wording guard (ADR-0022 D-E) is unchanged: a committed ledger records what was
verified _then_, at those digests.

**Honesty notes.** The hermetic scenario and real-consumer harnesses run in
copies, so the recorded revision is the copy's own HEAD — which is what the Run
actually targeted, and the record claims no more. Scenario assertions assert
shape, never a stable SHA, and no demo narration prints one.

> **Amendment (2026-07-27, by ADR-0026 D-C).** Two sentences above are looser
> than the code, and the correction is written here rather than left implicit.
>
> **"`{head, dirty}` where the workspace is a git repository"** is imprecise in
> a way that matters for a monorepo. The reader runs `git rev-parse HEAD` and
> `git status --porcelain` in the workspace directory, and git answers for the
> repository that directory **belongs to** — which may be an ancestor several
> levels up. So a Run started in `packages/runtime` of a repository rooted three
> directories above records **that repository's** HEAD, and `dirty` is that
> repository's whole-tree answer, not the subdirectory's. The code was always
> right and this is what a reader wants; the sentence simply did not say it.
> Read it as: `{head, dirty}` where the workspace **is inside** a git
> repository, naming that repository. `packages/runtime/src/source-revision.test.ts`
> pins the nested case.
>
> **"`GitSourceRevisionReader` asks git two bounded, read-only questions"** was
> true, but the first answer was then gated on `/^[0-9a-f]{40}$/` — git's
> default sha1 object format and nothing else. A repository created with
> `--object-format=sha256` prints 64-hex object ids, so it was recorded as
> `{untracked: true}` — "there was nothing to look at" — about a repository that
> plainly exists, which is precisely the confusion the two-branch union was
> built to make impossible. Fixed red-first in increment 18, in the reader and
> in `run.schema.json`'s own pattern, and proven against a real
> sha256-object-format repository. No committed event anywhere carries a 64-hex
> head, so nothing historical is reinterpreted.

**One mechanical deviation, recorded.** `source_revision` is _optional_ in
`run.schema.json` and required by the Case Engine, which refuses to start a Run
without it. The schema cannot express "required from 0.4.0 onward" for a record
type that also describes first-epoch Runs without duplicating the whole Run
record, and the honest reading of an absent field on a first-epoch Run is "the
first epoch recorded none" — not a fabricated value. The requirement is
enforced where it is actually checked, at the one place a Run is created.

### D-E. C5: the two renames, without touching a pinned byte

**The Signal.** New captures are written as `signal.captured` at 0.4.0;
`signal.accepted` remains valid **only** at 0.1.0–0.3.0, and the envelope
scopes each name to its own epoch, so no ledger can ever carry both spellings
at one version. The projection treats both as captures. The fifteen committed
`signal.accepted` events here and the one in Nestfolio keep their name forever.
The engine function is now `captureSignal`: capture is what actually happens,
and nothing about a Signal is accepted.

**The executor.** `inference` is canonical — in the schema's current
vocabulary, the runtime's dispatch, the official Procedure copies, the harness
fixtures, and the Studio design fixture. **`agent` survives as a frozen
deprecated alias in `procedure-definition.schema.json`, dispatched
identically**, for exactly one reason: `.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json`
is pinned by digest in this repository's committed ledger, so its bytes cannot
change without breaking an acceptance a human recorded. A contracts-level test
(`packages/runtime/src/project-definitions.test.ts`) is the fence around that
exemption: it walks every `*.procedure.json` in the repository and asserts the
alias appears in **exactly one** file — the pinned one — and that the pinned
one still loads. Recorded events never carry the alias: the step event's
executor enum is `command | check | inference` at 0.4.0 and
`command | check | agent` at the historical versions.

`delegation` is **reserved, not defined**. It enters the schema the day
deferral entry 4 fires and not before, which is the whole point of the rename:
when the delegated-run loop arrives, `inference` and `delegation` are distinct
executors that can never be silently conflated.

**What deliberately did not move: the `continuity agent brief` command.** The
word there names the external actor — a coding agent that answers a step — not
the executor kind. C5 renames the executor because "agent" described what the
executor was not yet; the actor is still an agent. Renaming the command would
have been a surface change this increment is not authorized to make, and it
would have been wrong on the merits. Named here so nobody reads it as an
oversight.

### D-F. C6b: the acceptance is reconstructible, and the window closes

**The record.** From envelope 0.4.0 `profile.accepted` carries the accepted
Profile itself beside its digest, and the pair is asserted at append: the
Profile's canonical JSON must hash to the `profile_digest` recorded with it.
The acceptance becomes self-contained in product truth — what was accepted is
_in_ the event, not merely detectable against it. The first-epoch shape is
frozen as its own schema; the one historical acceptance in each repository
carries no Profile, and **nothing is backfilled**.

**The completion rule.** The ordering C6a preserved is still right and still
unchanged: product truth (`profile.accepted`) is persisted before the
configuration it authorises, and the two are not one transaction. What C6a
left reachable was a crash _in that window_: the acceptance lands, the file
does not, and the next command finds the **previous** accepted revision on
disk beside a newer accepted digest — then refuses with drift, blaming an edit
nobody made.

On a digest mismatch the store now asks one further question. If the on-disk
bytes are **exactly a previously accepted revision** — their digest is one this
project has accepted before — and the newest acceptance carries a
reconstructible Profile matching its own recorded digest, then this is not
drift at all: it is a projection this product interrupted, and the record that
authorized the write is right there. The store finishes it — writing the
accepted bytes through the atomic writer C6a landed — says so, and proceeds.

**Any other mismatch still refuses exactly as before.** Bytes matching no
accepted revision are a human edit, and the human decides. That is the whole
boundary: the rule finishes a write the acceptance already authorized, from
the record that authorized it. It is not a rescan, and it changes no
configuration — invariant 8's ordering is what makes it sound.

**The red-first record.** The new test in
`packages/core/src/application.test.ts` — "finishes an interrupted acceptance
from the record that authorized it" — accepts a first profile, accepts a
second revision, then puts the first revision's bytes back on disk (the crash,
simulated) and invokes the load path.

Run against the **unmodified** store, it failed — refusing with drift, in the
words that blame the user. Verbatim:

```text
 FAIL  packages/core/src/application.test.ts > invariant 8, enforced: the profile drift refusal and the digest-aware acceptance > finishes an interrupted acceptance from the record that authorized it
AssertionError: promise rejected "UsageError: The Project Profile has chang… { …(4) }" instead of resolving

Caused by: UsageError: The Project Profile has changed since it was accepted on 2026-07-22T09:00:00.000Z, so it does not load. What was reviewed is what runs. Restore the accepted bytes, or review the change as a rescan: run `continuity init` to see the diff, then `continuity init --accept --reason <code>` to accept a new profile version.
 ❯ profileDriftError packages/core/src/application/context.ts:68:10
 ❯ requireAcceptedProfile packages/core/src/application/context.ts:105:11
```

A second test — "still refuses bytes matching no accepted revision — that is a
human edit" — pins the other half, so the rule cannot widen into absorbing
drift.

### D-G. C8: the conversion, by the owner's hand, proven before committed

**This repository's conversion — performed at checkpoint 2, not checkpoint 5,
for the reason recorded in deviation 5 below.** The deadline was re-verified
open immediately before converting (exactly two committed ledgers anywhere,
both owned, neither pushed; Nestfolio's `main` exactly four commits ahead of
its origin). The committed ledger was verified unmodified against HEAD, its
338 events re-counted, and its exact bytes hashed. The tool's report,
verbatim:

```text
convert-ledger 1.0.0
input:  338 events, 364190 bytes, sha256:8705213c2b5d7c72bd791f470b813d3218606a998e3695ead854b4a6444480ba (first-epoch format)
output: 1 header + 338 transition lines (one per historical event), 365001 bytes, sha256:4ada485aa0c1298284eb5ce86ecabd1565d799329f14b2cea611b9d2d6cb5258 (format 2)
equivalence: every event value-identical after unwrapping the output; the header names the input bytes’ digest and event count.
replay: the runtime replayed the converted file green (338 events).
converted in place: .continuity/ledger/events.jsonl
```

The input digest `sha256:8705213c…` was independently confirmed with
`shasum -a 256` against the file before the tool ran. The three pre-commit
checks: the equivalence report is clean (above); the whole chain is green
over the converted file (including the packed CLI's real self-rescan in the
demo, which replays this ledger through the runtime and proposes no change);
and projection agreement holds — value-identity of every event (proven by
the tool, per event, by canonical JSON) implies an identical projection
under the same projection code, and the countable facts of the converted
ledger were recorded for re-verification after the upcast lands: 15 Cases
opened, 15 accepted, 15 completed; 15 Runs started, 15 completed; 15
`signal.accepted` + 3 `signal.deduplicated`; 1 `profile.accepted` + 2
`procedure.accepted`; 18 `decision.recorded`; 103 `check.evaluated`; 121
`run.step.completed` — 338 in all. The conversion commit carries the
converted ledger exactly — 338 events, one header, no appended suffix.

**Projection agreement, re-verified through the upcast (checkpoint 3).** The
third pre-commit check was honoured in two halves, as deviation 5 records.
After the upcast landed, the converted 338-event ledger was replayed through
the new projection and agreed with every count recorded at the conversion: 15
Cases (all `accepted`, all `completed`), 15 Runs (all `succeeded`, all
`passed`), 15 Signals, 18 Decisions, 2 accepted Procedures, 1 accepted
Profile. The check was a throwaway driver, run once and deleted — it asserts
a property of one moment, not a standing fact.

**Fact eleven, taught its seam — in the same commit.** The fact's taught
form: every committed revision of the ledger is a byte-prefix of its
successor **within its format epoch**; the history contains **exactly one
seam**; at the seam the successor's header names the SHA-256 and event count
of the predecessor's exact final bytes, and the successor's events,
unwrapped, are value-identical to the predecessor's parse — same count, same
values, nothing dropped or altered. The seam data is read from the committed
file's own header and git history — no external registry. The falsifiability
twin grew four ways: fabricated history that returns to the first epoch
after the seam fails; a second v1→v2 crossing fails; a seam header whose
digest does not match the predecessor's bytes fails; and a seam that drops
or alters one event fails. The taught fact went green only at the conversion
commit itself (16 committed revisions, zero seams before it — recorded
below), which is exactly the same-commit binding the handoff demanded.

**Why the weakening is now paid for** (the question ADR-0023 D-D reserved):
the second epoch exists, and the escape hatch arrived in the same commit as
the thing it describes. Before this commit the absolute fact was strictly
stronger and was kept; after it, an absolute byte-prefix fact would simply
be false, and a fact that cannot hold is not a fact. The taught form is not
"satisfiable by declaring an epoch": the seam it admits must be digest-linked
to the predecessor's exact bytes and proven value-preserving, and a second
seam fails the fact outright.

_Nestfolio's conversion: checkpoint 6._

### D-H. Nestfolio's conversion, and the eighth recorded run

**Nestfolio verified read-only first.** HEAD `5f986a698842a8d274e9fd2b94c8fa87afdff8f9`,
working tree clean, exactly four unpushed commits, committed ledger 40 events
all at `schema_version` 0.3.0, first line a bare envelope (first-epoch format).
The deadline was re-verified open in the same breath: exactly two committed
ledgers exist anywhere, both owned, neither pushed.

**The conversion report, verbatim:**

```text
convert-ledger 1.0.0
input:  40 events, 42736 bytes, sha256:ab6a9b002056009e2e52c4f1a35eae6660a409fccbcd617f63e9495bb6d693c2 (first-epoch format)
output: 1 header + 40 transition lines (one per historical event), 42950 bytes, sha256:a29c6f23b9da7cc593389a08da865bff63f30c0c3277c21aa3394ebfb1e5e353 (format 2)
equivalence: every event value-identical after unwrapping the output; the header names the input bytes’ digest and event count.
replay: the runtime replayed the converted file green (40 events).
converted in place: /Users/fabiovitali/WebstormProjects/nestfolio/.continuity/ledger/events.jsonl
```

The input digest `sha256:ab6a9b00…` is the one hashed from the file before the
tool ran. The other two pre-commit checks: the **packed runtime** replayed the
converted ledger through a read-only state query (`list cases`, exit 0,
rendering the one committed Case as `accepted` / `completed` in the new
two-fact vocabulary); and **projection agreement** was checked against the v1
bytes taken from git — 40 events on both sides, every event value-identical by
canonical comparison, and identical per-type counts (1 `case.opened`, 1
`case.accepted`, 1 `case.completed`, 1 `run.started`, 1 `run.completed`, 15
`run.step.completed`, 14 `check.evaluated`, 3 `decision.recorded`, 1
`profile.accepted`, 1 `procedure.accepted`, 1 `signal.accepted`).

Committed as Nestfolio's **fifth** unpushed commit, `e97f9733`, one file and
nothing else. Its tree is clean and exactly one path differs from `5f986a69`.
Its committed Procedure and Profile are untouched; both still load.

### The eighth recorded run, recorded verbatim

`CONTINUITY_REAL_CONSUMER=1 CONTINUITY_REAL_CONSUMER_ROOT=~/WebstormProjects/nestfolio pnpm test:real-consumer`,
run **once** on 2026-07-27, both standard variables set explicitly at the
keyboard, **the capture variable confirmed unset before the run**. No model
was invoked and nothing was spent.

What the run proved, in its own words:

- **The rescan proposed no change**: "the committed acceptance is current — the
  rescan proposes no change."
- **The runner played no hand**: the per-assertion Procedure and the definition
  of done were read from the consumer's own tracked bytes at HEAD, and the
  Procedure's digest — pinned by a committed acceptance written in the _first_
  epoch — still loaded across the seam. **Invariant 4 across the conversion,
  on the real path.**
- **The Signal was deduplicated** against the _converted_ committed capture,
  through the upcast projection: "its fingerprint already lives in the
  committed history, so it was deduplicated to `sig-60edb057dfb1`". A
  first-epoch `signal.accepted` event, read as a capture by the new
  vocabulary, in a converted file.
- **The bound command exited 0 and the test Check judged all 14 declared
  assertions on their own names — 14 of 14 passed.** Run `run-01df2e71536b`,
  evidence digest `sha256:4b5b532ffca9158e…`.
- **Coexistence held exactly**: "foreign files byte-identical: 40/40"; "the
  committed ledger: still the byte-exact prefix, 36 events appended, seq
  continuing without a gap from event 40" — format-2 transition lines
  appended after a converted 40-event prefix. Git status in the copy reported
  exactly one modified tracked path, `.continuity/ledger/events.jsonl`.
- **Source after: HEAD unchanged, working tree exactly as it was.**

**The machinery deviation, recorded rather than smoothed over.** The runner
exited **1**, and its own deviation list said:

```text
The machinery deviated (this is about the boundary, never the verdict):
  - the Run produced a verdict (either way) rather than failing to run — outcome=undefined, stderr=
```

Two narration lines had already shown the same thing: "The Case is
unrecorded."

**What it was.** `tools/real-consumer/run-real-consumer.mjs` still read
`result.outcome` — the fused word C2 retired — so it saw `undefined`, narrated
"unrecorded", and flagged its own boundary check. The opt-in runner is
deliberately outside every chain script, so the green hermetic chain could not
catch it; it is exactly the class of expectation the enumeration above exists
to cover, and it was missed. **Nothing about the product deviated**: the Run
produced its verdict, the exit contract's inputs were right, and every
boundary proof printed clean.

**What was done about it.** The runner and its exit mapping now read the two
facts (`verification === 'passed'` for the verified exit, `execution` and
`verification` narrated separately), and the exit-mapping tests were updated
with them. **The run was not repeated**: a recorded act that has its record is
never re-run, and whether to spend a second one is the owner's decision, not
this session's. The fixed narration is therefore proven hermetically and
**not** on the real path — stated here rather than left for a reader to
discover.

**Nestfolio ends this increment at exactly five unpushed commits, tree clean,
exactly one file changed relative to `5f986a69`** — the converted ledger. The
run's own suffix evaporated, deliberately: nothing was committed from it, and
a non-committing run is the standing proof that the default did not move.

### D-I. Self-hosting: eleven facts, the increment's own Case

**Eleven facts — no twelfth.** The count stays eleven, and this increment's
whole self-hosting story is that **fact eleven changed form**. The seam is not
a separate decidable property; it is the same fact's boundary condition, and
splitting it into two facts would have been counting rather than deciding. The
derivation is unchanged: the phase heading names the increment, and the ADR is
at increment + 8 → increment 16 / ADR-0024, with no constant changed anywhere
in `tools/self-host/`. **The fact count is not a score** — increment 13
declined one, increment 14 earned one, increment 15 declined one, and this one
re-shaped one.

**This repository's increment-16 Case:** committed proposal
`.continuity/cases/increment-16.case.json`, eleven conditions naming the same
eleven facts, opened with `case open --from` **on the converted ledger**,
accepted with the human-floor Decision, and run on the already-accepted
`project.increment-is-complete@1.0.0` — whose bytes and digest are untouched
and which loaded across the seam exactly as before. The Case's own conditions
read this ADR and the phase heading, so the ADR is committed before the Run
that judges it: checkpoint 7 lands as two green commits, the
increment-13/14/15 precedent.

**The direction document, annotated minimally.** The core spec's §5 entries
that landed here — C1, C2, C4, C5, C6's second half, and C8 — and its closing
sequencing sentence gained a short landed-in-increment-16 note, in place. §6
step 4's sentence that reads as though C3 had landed **stands as written**: it
is inherited by the C3 increment, not this one. Nothing else in either
document changed.

## The re-verified evidence

Every claim this increment rests on was re-verified against `280c0f8` before
anything changed, because a revision built on a wrong premise is a regression.
All thirteen held.

| Claim                                                               | Where                                                                      | What was there                                                                                                                                                                       |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C1 — the ledger's atomic unit is the line                           | `packages/storage/src/ledger.ts`                                           | One buffer, one append, one `fsync` per transition; but `#replay` dropped only an incomplete final line, every complete line decoded independently, and `seq` was checked per event. |
| C2 — Case stage and Run status are each one enum                    | `packages/contracts/src/runtime/generated/records.ts`                      | `stage: proposed \| ready \| running \| complete \| blocked`; `status: running \| complete \| failed \| interrupted`.                                                                |
| C4 — no Run names its source revision                               | `packages/contracts/schemas/run.schema.json`                               | Pinned `procedure_digest` and `resolved_checks`; nothing about the tree.                                                                                                             |
| C5 — `signal.accepted`, `agent`                                     | `event-envelope.schema.json`, `runs.ts`                                    | Both names exactly as described.                                                                                                                                                     |
| C6b — the acceptance is not reconstructible                         | `event-profile-accepted.schema.json`                                       | Carried `profile_digest` and never the Profile. `run.completed` already carried a `checks_passed` boolean.                                                                           |
| The envelope already versions per event                             | `event-envelope.schema.json`, `records.ts`                                 | `schema_version` enum `0.1.0 \| 0.2.0 \| 0.3.0`; current `0.3.0`. **The per-version _scoping_ did not exist** — the branches were flat. This increment added it.                     |
| Three versions coexist in the committed ledger                      | `.continuity/ledger/events.jsonl`                                          | 12 events at 0.1.0, 33 at 0.2.0, 293 at 0.3.0 — the precedent for never rewriting history to a new shape.                                                                            |
| No committed ledger contains `case.blocked`                         | both ledgers                                                               | Zero occurrences in 338 + 40 events. C2's demotion orphans no committed fact.                                                                                                        |
| A committed, digest-pinned Procedure contains `"executor": "agent"` | `.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json` | Confirmed. Its bytes cannot change; this is the alias's only reason to exist. Nestfolio's committed Procedure is command + check only.                                               |
| No fixture embeds a ledger                                          | `examples/*/scenarios/*/.continuity`                                       | Only `recorded-answers.json`. Every scenario ledger is generated at run time and is born in format 2. No fixture conversion exists.                                                  |
| The self-host facts parse the ledger file directly                  | `tools/self-host/*.test.ts`                                                | `readFile` + own line parsing, not through `JsonlLedger` — which is why they had to be taught the format explicitly.                                                                 |
| Where the old vocabulary surfaces                                   | `cli.ts`, `render.ts`, `cli.test.ts`                                       | The exit-1 help line, the `case open` stage line, the state rendering, and the tests that pin the words.                                                                             |
| Nestfolio's state                                                   | `~/WebstormProjects/nestfolio`                                             | HEAD `5f986a69`, tree clean, four unpushed commits, 40 events all at 0.3.0.                                                                                                          |

**One premise was checked and found false, with consequences.** The handoff
instructed: "every generated ledger in the chain is born format-2; this
repository's committed ledger is not yet read by the runtime in any chain step
— **verify that assumption before relying on it**." Verified, it is false: the
demo's self-rescan scenario points the packed CLI at this repository itself.
Deviation 5 records what followed.

## The red-first records

Both new falsifiable tests were run against the unmodified code first, and
neither was green there — which is the only thing that makes them evidence
rather than decoration. The failures are recorded verbatim in D-B (the torn
transition, which left a half-applied transition visible as accepted history)
and D-F (the interrupted acceptance, which refused with drift in the words
that blame the user). Increment 15's four tests stayed green untouched
throughout, including the lock-premise test that guards C3's cut.

## The conversion reports

Both are recorded verbatim above: this repository's 338-event conversion in
D-G, and Nestfolio's 40-event conversion in D-H. Each was preceded by a
read-only verification of the file about to change, and each passed the same
three pre-commit checks — a clean equivalence report, a green replay through
the runtime, and projection agreement on every countable fact. Neither
conversion commit carries an appended suffix: each holds the converted ledger
exactly, so the seam revision is clean for fact eleven.

## The enumerated expectation diffs

Unlike increment 15, this increment cannot claim scenarios and demos
byte-untouched: a vocabulary revision surfaces. The honest equivalent is this
enumeration. **Every changed expectation is listed here; anything not on this
list is byte-untouched.**

**Consumer scenarios (`tools/consumer-test`), scenarios a–l, 325/325 green:**

1. The scenario table's `expectedOutcome: 'verified' | 'blocked'` became
   `expectedVerification: 'passed' | 'failed'`, and the assertion reads the
   Run's verification instead of a fused outcome word.
2. Scenario a's expected transition list: `signal.accepted` → `signal.captured`.
3. Scenarios b and d: expected transitions drop `case.blocked` (the engine no
   longer writes it) and `case.blocked` joins their **forbidden** list — the
   sharper statement, since its absence is now the proof.
4. Four "the block names the … condition" assertions became "the reason names
   the … condition", reading the Run result's derived summary rather than a
   `case.blocked` event's payload.
5. Step-executor assertions: `'agent'` → `'inference'`, including the
   `['command', 'agent', 'check']` ordering assertion.
6. The explanation-contract assertion: `schema_version` 0.2.0 → 0.3.0.
7. The ledger-reading helpers unwrap format-2 transition lines (checkpoint 2).
8. Scenario d's title: "so the Case is blocked" → "so the Case stays open".

**Demo scenarios (`tools/demo`), A–M, each ending as narrated:**

9. `expectedOutcome` → `expectedVerification`, as above.
10. Every narration line `The Case is ${result.outcome}.` became
    `Execution ${…}; verification ${…}.` — two facts, never re-fused.
11. Three further narration lines naming a fused outcome reworded to name the
    verification.
12. Step-executor reads: `'agent'` → `'inference'`.

**Unit tests:**

13. `canonical-schemas.test.ts`: the envelope covers 16 types in 20 branches
    (was 15 in 15); a new test asserts the version scoping of
    `signal.accepted` / `signal.captured`; the current version is 0.4.0 and
    the refused-version probe moved to 0.5.0; the Case fixture carries
    acceptance + lifecycle.
14. `engine.test.ts`: three renamed tests (`blocks the Case…` → `leaves the
Case open…`, `records an abandoned Run and returns its Case to ready` →
    `…leaves its Case open for a fresh attempt`, `blocks the Case when
execution failed outright` → `records a failed Run and leaves its Case
open, saying why`); the completion assertions read `verification` rather
    than `checksPassed`; three new assertions on the derived attention.
15. `application.test.ts`: outcome assertions became execution/verification;
    `listRuns` shape; `inspectCase` attention; explanation 0.3.0; scenario B's
    test renamed to "leaves the Case open with an inspectable, derived reason".
16. `cli.test.ts`: `"executor":"agent"` → `"executor":"inference"`;
    `"schema_version":"0.3.0"` → `"0.4.0"`; last-event assertions;
    explanation 0.3.0; one renamed test.
17. `runtime.test.ts`, `project-definitions.test.ts`, `test-doubles.ts`,
    `transitions.property.test.ts`, `studio-fixture.test.ts`: executor rename,
    Case/Run fixture shapes, `acceptSignal` → `captureSignal`.
18. `semconv.test.ts`: version 0.3.0 and the two run attributes.

**Two documentation syncs:** `docs/architecture/target-architecture.md`'s
telemetry table row now names `continuity.run.execution` /
`continuity.run.verification`; nothing else in that document changed.

**Two contracts bumped alongside the envelope**, both recorded here as
decisions: the shared run-explanation contract to **0.3.0** (its `status`
field was a fused word a surface would have had to synthesize), and the
Continuity semantic convention to **0.3.0** (`continuity.run.status` retired
for the two attributes). Telemetry is not product truth, but a span reporting
a word the record no longer carries would be a surface re-fusing what the
record splits.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this
session's. On the record:

1. **The header and line shapes** (left to this session): the header is
   `{"ledger_format":2}`, optionally with
   `converted_from: {digest, events}`; a transition line is a bare JSON
   array of envelopes. A bare array is unmistakably not a first-epoch line
   (which is always an object), which is what makes the format sniff at the
   file's first line exact.
2. **The conversion tool's name and form**: `tools/convert-ledger/`,
   converting in place (temporary file beside the target, runtime replay
   proven green on the temporary, then rename), esbuild-bundled from source
   exactly as the CLI is. The v1 bytes it replaces survive in git history,
   which is the recovery path the product itself names.
3. **The opt-in runner gained a sixth refusal mode** — a committed ledger in
   the first-epoch format is refused by name, pre-copy, naming the epoch,
   the tool, and this ADR. The handoff asked the refusal suite to grow the
   targeted first-format refusal; the gate exists because the harness's own
   format-2 unwrapping would otherwise silently misread a first-epoch file
   (dropping its first event as a "header"), which is exactly the kind of
   quiet wrong answer the runner's gates exist to refuse.
4. **`appendOnlyContinuation.appendedCount` now counts events, not lines**
   (one appended line is one transition and may carry several events), so
   every narration built on it keeps meaning "events appended".
5. **This repository's conversion moved from checkpoint 5 to checkpoint 2 —
   the handoff's own verification instruction found its premise false.** The
   handoff bound checkpoint 2's green chain to the assumption that "this
   repository's committed ledger is not yet read by the runtime in any chain
   step — verify that assumption before relying on it". Verified, it is
   false: the demo's "Continuity watching Continuity" scenario (shipped in
   increment 9's era) points the packed CLI at this repository itself, and
   with C1 landed the runtime refuses the first-epoch committed ledger — the
   demo failed with exactly the targeted refusal:

   ```text
   The demo did not end as narrated:
     - the self-rescan succeeds
     - the self-rescan proposes no change against the accepted profile
     - the self-rescan writes nothing and leaves nothing to accept
   ```

   With the conversion at checkpoint 5 as written, checkpoints 2–4 could not
   be green at any commit. The options were: leave the branch red across
   three checkpoints (forbidden by the loop), fold checkpoints 2–5 into one
   commit (a mega-commit that makes "green at every commit" vacuous), gate
   or rewrite the self-rescan demo scenario (a scope change that would bend
   a real proof to accommodate an inconsistency), or move this repository's
   seam crossing into the same commit as C1 with every binding property of
   the seam preserved — the tool proven hermetically and on a scratch copy
   of real committed lines first, the deadline re-verified immediately
   before, the fact readers and fact eleven taught in the same commit, the
   conversion commit carrying the converted ledger exactly. The last option
   sacrifices only the checkpoint's position, and the projection-agreement
   check the handoff attached to the seam (which presumed the upcast already
   existed) is honoured in two halves: value-identity ⇒ same projection at
   the seam commit, and the recorded countable facts re-verified through the
   upcast projection when C2 lands. Nestfolio's conversion stays at
   checkpoint 6, after the vocabulary revision, exactly as designed.

## Consequences

### Positive

- **The ledger's promise and its file format finally agree.** `ledger.ts` has
  claimed since increment 1 that "a transition can never be partially
  applied"; until this increment the file format could not keep that promise
  under a torn write. Now the persisted unit _is_ the transition, and tail
  truncation is transition-atomic by construction rather than by hope.
- **Two records stopped fusing facts.** A Case says separately whether a human
  accepted it and whether it is still open; a Run says separately how it ran
  and what the Checks said. `blocked` stopped being a state a Case gets stuck
  in and became what it always was — a reason, derived from the latest Run,
  that stops being true when a later Run says otherwise. Invariant 5 is now
  structural: a failed verification leaves the Case open because _nothing
  closes it_.
- **"Verified" gained a referent.** A Run records the revision it ran against,
  so the wording guard's "then" is now a tree and not only a moment.
- **The acceptance window closed.** What C6a narrowed, C6b shut: an
  acceptance interrupted between its event and its file is finished from the
  record that authorized it, instead of being reported as a drift the user
  caused.
- **Two names stopped lying.** `signal.captured` says what happens; `inference`
  says what the executor is, leaving `delegation` a name that can never be
  silently conflated with it.
- **The conversion was proven before it was committed, twice.** Both ledgers
  crossed the seam with a clean equivalence report, a green runtime replay and
  projection agreement in hand, and the first-epoch bytes remain in git
  history.
- **The strongest fact this repository has survived the epoch it describes.**
  Fact eleven now reads its own seam out of the committed file's header and
  git history, and its falsifiability twin proves it still bites: a fabricated
  second seam, a mismatched header digest, and a seam that drops or alters one
  event each fail it.

### Costs and risks

- **The escape hatch is now in the fact.** "Within a format epoch" is
  strictly weaker than what fact eleven said yesterday. It is paid for — the
  second epoch exists, the clause arrived with the thing it describes, and a
  seam must be digest-linked and value-preserving to be admitted — but a third
  epoch would have to justify itself against a fact that has already bent
  once.
- **The opt-in runner broke silently, and only a real act revealed it.** It
  lives outside every chain script by design, so the green hermetic chain
  could not see that its narration still read a retired field. That is the
  second time the runner's arc has broken on designed product behaviour, and
  it fires a trigger — see the candidates below.
- **The enumeration replaced a stronger claim.** Increments 12–15 could say
  scenarios and demos were byte-untouched. This one cannot, and the
  enumeration is a weaker guarantee: it is only as complete as the reading
  that produced it, and the runner incident is direct evidence that a reading
  can miss something outside the chain.
- **Twenty-one envelope branches and six frozen schemas** are the cost of
  version-scoped vocabulary. It is the honest shape — a historical event
  validates against what its own epoch wrote — but the file count grew, and a
  seventh changed shape would grow it again.
- **`source_revision` is required by the engine, not by the record schema.**
  The schema cannot say "required from 0.4.0 onward" for a type that also
  describes first-epoch Runs, so the guarantee lives at the one place a Run is
  created rather than in the contract.
- **The conversion is proven on macOS only, and no test pulls the plug.**
  `fsync` was called; that is a different claim from having lost power.

## Review prompts

- Should the opt-in real-consumer runner be exercised hermetically over its
  full arc now that its trigger has fired twice? This increment says yes and
  files it as increment 17's first candidate; the counter-argument is that
  recorded acts remain the honest proof for a surface whose whole point is the
  real repository.
- Two Review Drafts still describe the same target
  (`docs/architecture/target-architecture.md` and the core spec). Carried from
  ADR-0023, and now slightly sharper: this increment had to edit the
  architecture document's telemetry table to keep it true.
- Should the runner's two declaration paths stay hard-coded, or should a
  consumer be able to name its own definition-of-done files? Carried from
  ADR-0020, still without its condition — a second real declaration.
- Should the ignore-file yield land as a field in the acceptance JSON record?
  Carried from ADR-0019 through 0022, still open, still without weight.

## What this increment does not demonstrate

Increment 16 invokes no model anywhere and spends nothing. It exercises no
invariant newly at runtime: it makes invariant 5 structural, re-states
invariant 1's scope honestly at the one seam, and proves invariant 4 _across_
that seam — a Procedure whose digest was pinned by a first-epoch acceptance
still loaded, on the real path, after the conversion. It does not demonstrate:
the mutation-approval gate, the feedback loop and its guards (invariant 7),
Run resume, semantic scan suggestions, Context Packs or Areas, escalation or
retry, promotion or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read
model, OTLP export, or multi-writer concurrency. The grounding Check still
verifies quotation only.

**No unattended consumer exists:** every Signal and every Run in every ledger
was started by a human at a keyboard, and every commit in every tree was made
by a human hand. The eighth run's evaporated suffix is one more standing proof
that the default did not move.

Four things this increment specifically does **not** prove about its own
revision. **No test pulls the plug** — `fsync` was called, which is not the
same as having lost power, and C1 makes tail truncation transition-atomic
without making the tail durable between owner commits. **The conversion is
proven on macOS only.** **The upcast mapping is proven faithful to its table**,
not "right" beyond it — the table is a decision, and a reading nobody wrote
down is a reading nobody checked. And **the corrected runner narration is
proven hermetically and not on the real path**, because the recorded act that
found it is not repeated.

## The increment-17 candidates

Named from what this increment actually surfaced, not invented.

1. **A hermetic full-arc proof for the opt-in runner — its trigger has now
   fired, and this is increment 17.** _Decided 2026-07-27, at Fabio's explicit
   delegation of the choice; the brief is `~/continuity-handoffs/inc17-design.md`._ ADR-0023 named the event that would win this argument: _a second
   crash of the runner's arc on designed product behaviour, or the arc growing
   a new branch_. Increment 14 was the first (the untaught deduplication
   branch, which crashed the arc). This increment is the second: the arc broke
   on the vocabulary revision, invisibly to a green chain, and only a
   deliberate act against a real repository revealed it. One crash is an
   incident; two is a pattern. The runner's arc — refusals, rescan preview,
   Signal deduplication, the per-assertion Case, the coexistence proof, the
   exit contract, the narration — should be exercised end to end against a
   hermetic twin inside `pnpm verify`, so that the next vocabulary change
   fails in the chain rather than in a recorded act.
2. **C3, the interruption rule and the writer lock** — still filed with
   deferral entry 4 (the delegated-run loop), still cut, its premise still
   pinned by increment 15's falsifiability-proven test. Increment 16 touched
   none of it deliberately, and the core spec's §6 step 4 still reads as
   though C3 had landed. Whoever lands C3 inherits that sentence.
   **Deliberately not chosen for increment 17**, and the reason is a rule
   rather than a preference: entry 4's trigger is **owner-fireable** — the
   core spec says so in as many words — and this record says §6's destination
   "must arrive as its own increment and its own ADR" after "its own product
   decision". A delegation to rank candidates is not that decision. Flow 1
   starts when the owner starts it, in those words.
3. **The declaration paths as product surface** (carried from ADR-0020 via
   0021, 0022 and 0023): a consumer's way to name its own definition-of-done
   files. Its condition — a second real declaration — has still not arrived.
   It stays filed.
4. **Retained evidence, when a consumer needs it** (carried from ADR-0022 and
   0023): the committed record cites Proof whose payloads a fresh clone reads
   as `not-retained`. Condition-gated; nothing this increment saw supplied the
   condition.
5. **The ignore-file yield in the acceptance record** (carried from ADR-0019
   onward): still open, still without weight, still waiting for anything
   machine-readable to need it.

**What this increment closed rather than carried.** The format revision
itself — the largest thing ADR-0023 filed and the only one with a deadline —
is done, and the deadline it named has been spent rather than lost. ADR-0023's
candidate 2 ("C6b alone, if the whole revision is too large") is moot: the
whole revision landed.
