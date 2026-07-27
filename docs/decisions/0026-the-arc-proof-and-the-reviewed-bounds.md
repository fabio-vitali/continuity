# ADR-0026: The Arc Proof and the Reviewed Bounds

- Status: **Proposed** (2026-07-27, awaiting the increment-18 completion report)
- Date: 2026-07-27
- Scope: increment 18 — the **hardening increment** that follows delegation. It
  builds no new capability. It makes the untested testable and the unreviewable
  reviewable: a hermetic full-arc proof for the opt-in real-consumer runner, and
  a review surface for the four values every reviewed command binding has
  carried since increment 1. It also disposes of two small debts increment 17
  filed deliberately — a reason code for the boundary observation, and the
  documentation consolidation ADR-0025 D-N deferred.
- Supersedes nothing. Extends ADR-0025 (delegation), whose candidate list this
  record disposes of, and marks it Accepted.

## Why this increment exists

Increment 17 delegated for the first time and the guarantees held. It also
surfaced two things it could not stop to fix, and both are about the parts of
this project nobody can see into.

**The opt-in real-consumer runner has never been tested by anything.** Its
trigger has now fired three times: increment 14's untaught deduplication branch,
increment 16's retired-vocabulary narration, and increment 17, whose real act
could not use the runner at all. It is the only machinery in this repository
that runs on the real path and is proven nowhere.

**A bound command carries four reviewed values and no surface prints three of
them.** The first real delegated run finished 508 ms inside a 120 s timeout
reviewed for a test suite, and needed a fourth environment variable that only
the consumer's own shell workaround could supply. The record was always right;
the review was never possible.

## Decision

### D-A. What increment 18 took, and what it cut

**Taken**, in this order of value: the hermetic full-arc proof for the opt-in
runner (D-B) with the standing corrections F1–F5 (D-C); reviewed bounds for
every command binding (D-D, D-E, D-F) and Nestfolio's one acceptance act (D-I);
the documentation consolidation ADR-0025 D-N filed (D-K); and a reason code for
the boundary observation (D-J).

**Cut, with the reason each:**

- **Candidate 5, the declaration paths as product surface.** Its condition was
  "a second real declaration", and Nestfolio now carries two accepted Procedures
  the runner can reach only one of — so the condition is arguably met, and the
  honest response is still not this. The remedy candidate 5 describes is a
  **product** surface (a `.continuity/` index, a convention scan); what
  increment 17 actually hit is a **development tool** hard-coded to one file
  name. Conflating the two is how a tool's convenience becomes a product
  commitment. The tool's widening is filed for increment 19 with its condition
  recorded as **already met** (D-G); candidate 5 stays filed on its own terms.
- **Candidate 6, retained evidence.** Condition-gated; nothing in increment 17
  or 18 supplied the condition. `--diff-out` remains the only way to keep an
  observed diff, and that is still enough.
- **Candidate 7, the ignore-file yield in the acceptance record.** Still open,
  still without weight. Carried unchanged.

Nothing was removed from the deferral ledger, and nothing was added to it beyond
the two filings D-G and D-J name.

### D-B. The arc proof for the opt-in runner

`tools/real-consumer/prove-arc.mjs` spawns
`tools/real-consumer/run-real-consumer.mjs` **unmodified**, as a process, four
times against **one** hermetic twin built at test time. Nothing about the runner
is imported, stubbed, or monkey-patched: it is the file `pnpm test:real-consumer`
runs, taking its source root from the environment exactly as it does on the real
path. The twin carries both halves of a consumer's standing state at the two
declaration paths the runner hard-codes, its acceptance committed by its own hand
from bytes the product wrote in a disposable capture copy.

**The four branches, each adding one, with the owner's hand between them:**

1. **the verified arc** — an accepted Signal, a Case opened from the committed
   proposal, three declared assertions judged on their own names, the
   coexistence proof, the capture written, **exit 0**. Then the twin-owner
   commits the captured ledger, its seam checked first;
2. **the remembered ask** — the Signal deduplicated against the committed
   history, the prefix moved, capture unset so the record evaporates with the
   copy, **exit 0**. Then the twin-owner commits a stale manifest (the project
   raises its node floor);
3. **the consumer's visible staleness** — the rescan proposes a change and the
   runner prints it verbatim, re-accepting nothing to make it go away, **exit
   0**;
4. **the honest non-verified verdict** — the twin-owner breaks its own level-1
   system, one declared assertion fails by name, the machinery holds, **exit
   2**. No recorded act has ever taken this branch.

**Red-first, against a real oracle.** The proof was run against
`git show a7188ff:tools/real-consumer/run-real-consumer.mjs` — the pre-fix bytes
whose defect produced the eighth recorded act's exit 1 — before it was allowed to
pass. It failed with **that act's own words**:

```text
The machinery deviated (this is about the boundary, never the verdict):
  - the Run produced a verdict (either way) rather than failing to run — outcome=undefined, stderr=
```

and, in the narration, `The Case is unrecorded. Run run-778434eaaec9.` — the two
lines ADR-0024's "The eighth recorded run" records verbatim. **The red result:
16/31 assertions passed, exit 1, 8.7 s.** Every branch after the first failed
too, because the pre-fix runner cannot reach exit 0 or exit 2 at all.

**The green result: 31/31 assertions passed, exit 0, 11.9 s wall clock** —
about 2.5 s per runner invocation. The pre-fix bytes were restored immediately
after the red run and `git status` confirmed clean; nothing of that experiment is
in the tree.

**Cost, stated rather than discovered.** Twelve seconds is far inside the
ten-minute threshold that would have moved this out of the chain, so
`test:runner-arc` **stays in `verify`**, immediately after `test:consumer`. The
proof packs one artefact and installs one sidecar for its own setup and reuses
them across all four invocations; the runner packs its own per invocation, which
is inherent to running it unmodified and is what the 2.5 s is mostly spent on.
Biasing hard toward keeping it in the chain is the whole point: a proof outside
the chain is the exact condition that let three defects through.

**The fence** (`tools/real-consumer/chain-fence.test.ts`) asserts three things:
no chain script invokes `test:real-consumer` — not `verify`, not anything
`verify` reaches, and no script mentions the runner's path either; the arc proof
**is** in `verify`, after `test:consumer`; and it stays a `.mjs` outside the test
glob, so no self-hosting Run executes it under the command executor's 120 s /
1 MiB bounds.

**The six limits a twin cannot overcome** are written in the proof's own header,
where a reader meets the claim, and repeated in its opening narration: the real
consumer's committed bytes; that the real repository was left untouched; the
real machine at the moment of the act; any consumer shaped differently from the
two hard-coded declaration paths; a history a human committed over months; and —
the sharpest — that the twin is built by the **same repository** that builds the
runner, so an assumption both share is invisible to both. Only a foreign
repository breaks that symmetry, which is why recorded acts do not retire and why
this proof is an addition to them, never a replacement.

**One small honesty fix rode along.** `exit-codes.mjs`'s `@param` still named
`outcome`, the word C2 retired and the very word the eighth act tripped over. It
now names `verification`. The mapping itself was already right.

### D-C. F1–F5, the standing corrections

Each landed with its own test, except F4, which is a measurement and deliberately
not a test.

**F1 — the sha256 object-format gate, fixed red-first.**
`packages/runtime/src/source-revision.ts` gated HEAD on `/^[0-9a-f]{40}$/`, so a
repository created with `--object-format=sha256` (64-hex object ids) was recorded
as `{untracked: true}` — "there was nothing to look at" — about a repository that
plainly exists. That is exactly the confusion the two-branch union was built to
make impossible.

The local git (2.50.1) **can** create such a repository, so the proof is a real
one and not a stubbed reader: `packages/runtime/src/source-revision.test.ts`
initializes a real `--object-format=sha256` repository, commits, and asserts the
revision. **The red output, verbatim:**

```text
FAIL  packages/runtime/src/source-revision.test.ts > GitSourceRevisionReader >
      names the HEAD of a sha256-object-format repository (F1)
AssertionError: expected { untracked: true } to deeply equal { …(2) }
- Expected
+ Received
  {
-   "dirty": false,
-   "head": "7ff7547a4372c6cf90a2f8b21b3c0d9f76dca5f4b2c208a87401d5dee16184d2",
+   "untracked": true,
  }
```

After the fix: six tests pass, and the sha256 repository's 64-hex HEAD is named.

**One deviation, and it is the half the design did not name.** The same 40-hex
gate lived in `run.schema.json`'s `source_revision` (and in
`run-explanation.schema.json`'s copy of it). Fixing the reader alone would have
turned a wrong answer into a **refusal**: the reader would report a 64-hex head
and the `run.started` envelope would fail validation, so a Run in a sha256
repository would stop being startable at all. Both patterns were therefore
widened to `^(?:[0-9a-f]{40}|[0-9a-f]{64})$`, and a contracts test pins both
lengths admitted, `untracked` still admitted, and four wrong shapes still
refused.

**No envelope version moved for it, on purpose.** The epoch marks _vocabulary_,
and no vocabulary changed: a HEAD is a HEAD, and the pattern was simply wrong
about what git prints. No committed event in either owned ledger carries a
64-hex head, so nothing historical is reinterpreted, and the widening cannot
make anything retired writable.

**F2 — the `{head, dirty}` wording, sharpened as an amendment note in place.**
The code was right; ADR-0024 D-D's sentence was loose. `{head, dirty}` names the
repository the workspace _belongs to_, which may be an ancestor several
directories up, and `dirty` is that repository's whole-tree answer. The
correction is written into ADR-0024 D-D itself as an **Amendment** block — the
shape ADR-0007's increment-9 amendment used, never a silent rewrite — and
ADR-0024's status line now says it is amended. The nested case is pinned by a
test: a workspace at `packages/inner` reports the root repository's HEAD.

**F3 — `requireAcceptedProfile` outside the write session, documented and
pinned; deliberately not "fixed".** It runs on read-only queries as well as
commands and is not wrapped in `withWriteSession`, so the interrupted-acceptance
completion (ADR-0024 D-F) can write `profile.json` **without holding the writer
lock**. Written down at the function itself, with the reasons: the bytes written
are not a decision but the exact bytes an acceptance event already pinned, so no
product truth can be written without the lock; refusing on read paths would
reintroduce the accusation C6 removed — the product blaming a user for the
product's own half-finished write, on a command as innocent as
`continuity list cases`; and the race it leaves is two processes writing the
same bytes to the same path, the one race whose outcome does not depend on who
wins. It is a real hole all the same, and its honest closing place is the
supervisor (entry 2). The test asserts all three halves: the file is completed
on a read-only query, **no lock is taken**, and **not one event is appended**.

**F4 — the projection's replay budget, measured once and recorded.** Deferral
entry 18's trigger is "replay time becomes noticeable in normal use on real
history". Measured on this repository's own committed ledger (433 661 bytes,
372 transitions, **398 events**), warm, median of twenty samples:

```text
replay median: 0.20 ms   (min 0.15, max 0.49) — about 0.5 µs per event
×10  (3 980 events):   8.1 ms
×50  (19 900 events): 437.3 ms
```

Two facts follow, and both are worth having on the record. The cost today is
**invisible**: every command replays the whole ledger and pays a fifth of a
millisecond for it. And the growth is **superlinear** — 5× the events cost 54×
the time, roughly n^2.5 on this machine — which is precisely the whole-map copy
per event that the catalog's §16.2 names. Extrapolating on the same shape,
replay reaches ~100 ms somewhere near 11 000 events. This repository has added
about 22 events per increment across eighteen increments, so at that rate the
trigger is roughly **480 increments** away. Entry 18 stays deferred, now with a
number behind it rather than an intuition. **This is not a test:** a timing
assertion in the chain would be a flake generator, and the measurement's value
is the extrapolation, not a threshold.

**F5 — the printed accept line, found by the increment-18 design session.**
Landed with D-D; see there.

## Consequences

_To be completed at checkpoint 8._
