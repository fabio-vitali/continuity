# ADR-0024: The Format Revision

- Status: **Proposed** (2026-07-27, awaiting the increment-16 completion report)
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

_To be completed at checkpoint 7._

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

_To be completed at checkpoint 3: the split records, the demotion of `blocked`,
the deliberate narrowing (`rejected`, `cancelled` do not enter), the upcast
table, and where the increment stops._

### D-D. C4: a Run names the source revision it ran against

_To be completed at checkpoint 3: the field shape, the honesty notes, schema
truth with a reader deferred._

### D-E. C5: the two renames, without touching a pinned byte

_To be completed at checkpoint 3: `signal.captured`, `inference`, the frozen
`agent` alias and its only reason to exist, `delegation` reserved not defined._

### D-F. C6b: the acceptance is reconstructible, and the window closes

_To be completed at checkpoint 4: the Profile carried in the acceptance event,
the completion rule, the red-first record verbatim, the still-refuses
assertion._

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

### D-H. The eighth recorded run

_To be completed at checkpoint 6: Nestfolio's conversion report and the run,
recorded verbatim the moment it happens._

### D-I. Self-hosting: eleven facts, the increment's own Case

_To be completed at checkpoint 7._

## The re-verified evidence

_To be completed at checkpoint 7 from the checkpoint-0 re-verification._

## The red-first records

_To be completed at checkpoints 2 and 4._

## The conversion reports

_To be completed at checkpoints 5 and 6._

## The enumerated expectation diffs

_To be completed at checkpoint 3: every scenario, demo, and test expectation
the revised vocabulary changed, enumerated; anything not on the list is
byte-untouched._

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

_To be completed at checkpoint 7._

## Review prompts

_To be completed at checkpoint 7._

## What this increment does not demonstrate

_To be completed at checkpoint 7._

## The increment-17 candidates

_To be completed at checkpoint 7, from what this increment actually surfaced._
