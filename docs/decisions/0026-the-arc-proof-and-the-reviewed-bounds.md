# ADR-0026: The Arc Proof and the Reviewed Bounds

- Status: **Accepted** (2026-07-28; Fabio's "procedi pure" on the increment-18 closing report)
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
`renderProposal` printed "Accept this proposal with: `continuity init --accept
--reason … [--test-script X]`" and **omitted `--bind-command`** — so a human who
followed the printed instruction after `continuity init --bind-command <name>`
accepted a profile that did not carry the binding they had just reviewed. Fixed
with D-D and in the same sentence as it: the accept line now reproduces **every**
input that shaped the proposal it is printed under — the test selection, every
binding, and every reviewed bound — through one `acceptFlags` helper both
`renderProposal` and `renderRescan` use, so the two cannot drift.

### D-D. The reviewed bounds: the review surface, not the record

**The record did not change, and no schema field was added anywhere.**
`command-spec` has carried `argv`, `timeout_ms`, `max_output_bytes` and
`env_allowlist` since increment 1; the Profile has carried a full `CommandSpec`
per binding; and the ceilings (1 h, 64 MiB) have always permitted what a coding
agent needs. `profile-proposal.schema.json` and `profile-diff.schema.json`
already carried whole specs. What was missing was the review, in two halves.

**Half one — show what is being accepted.** The human-readable render printed
argv for every binding, timeout and output cap for `test` **only at `detailed`**,
and `env_allowlist` **at no verbosity, for no binding** — its own
`RenderableProposal` type did not even carry the field. Only `--format json`
showed the whole spec. Now the complete reviewed spec of **every** bound command,
`test` included, prints at **normal**: argv, timeout, output cap, and the
environment variable **names**. Values are never read, never printed, never
logged.

Verbosity was then removed from `renderProposal` and `renderRescan` entirely
rather than left as an ignored parameter. Its absence is the point: a proposal
preview is _the_ review artifact for invariant 8, and what a human is accepting
cannot be a detail they have to ask for.

**Half two — let a human say different values, per binding, at the moment of
review.** One flag family on `continuity init`, keyed by the binding name:

```text
continuity init --accept --reason reviewed-and-accepted \
  --bind-command delegated-worker \
  --command-timeout delegated-worker=900000 \
  --command-output-bytes delegated-worker=4194304 \
  --command-env delegated-worker=PATH,HOME,LANG,USER
```

Every rule the design made binding holds, and each has a test:

- **every flag names its binding, `test` included, and there is no worker
  vocabulary anywhere in the surface.** A worker-only surface would _be_ the
  worker profile entry 4 keeps deferred;
- **the flags are scan inputs**, exactly as `--test-script` and
  `--bind-command` are, so `init` and `init --accept` see the identical proposal
  and refuse identically. The shape of a flag is judged in `args.ts`; whether a
  binding exists and whether a value is inside the ceilings is the **scanner's**,
  which is what makes the two branches inseparable;
- **`argv` is never settable.** There is no flag for it and there will not be:
  it comes from the project's own declared script, and the scanner narrows a
  project's declarations rather than extending them. A test asserts
  `--command-argv` is refused as an unknown option;
- **no ceiling moves.** `timeout_ms` stays ≤ 3 600 000, `max_output_bytes` stays
  ≤ 67 108 864, environment names keep `^[A-Z][A-Z0-9_]*$`. A value outside is
  refused with the bound quoted, never clamped; the maxima themselves are still
  accepted, which a test pins so "refuse" cannot quietly become "narrow";
- **an environment list replaces the reviewed list**; it never appends. A review
  states what is handed over, in full, readable off one line. An empty list is
  accepted and means what it says;
- **a flag naming a binding the scan does not produce is refused by name**, with
  the bindings this scan does produce listed;
- **the printed accept line reproduces every flag that shaped the proposal**
  (F5).

**The Decision and the diff say bound changes in words.** The acceptance summary
names the bounds a review approved — "The reviewed bounds for
"delegated-worker": timeout 900000 ms; output limit 4194304 bytes; environment
handed over: PATH, HOME, LANG, USER." — and only the ones the human reviewed
this time. The rescan diff, and `summarizeProfileDiff` behind it, now name each
of the four values that moved through one shared `describeBoundChanges`, instead
of reporting only argv. That is the one changed expectation in an existing test
(`application.test.ts`: `command "test" is now …` became `command "test"
changed: argv … → …`).

**Where the reviewed environment does _not_ appear:** `inspect case` and
`inspect run` do not surface a binding's spec at all, so there was nothing there
to label. `--format json` carries the whole spec, as it always has.

### D-E. The rescan carries reviewed bounds forward

This is the design's load-bearing part, and the red output shows exactly why.
`previewProfile` already carried the accepted test selection and the accepted
bind names forward; it did **not** carry the accepted bounds, and the scanner
mints its defaults on every scan. **The red output, verbatim** — an unchanged
rescan, no flags, against a profile whose worker binding a human had just
reviewed at 900 s / 4 MiB / four variables:

```text
FAIL  packages/core/src/application.test.ts > the rescan carries reviewed bounds
      forward > proposes no change on an unchanged rescan with no flags
AssertionError: expected [ { name: 'delegated-worker', …(3) } ] to deeply equal []
- Expected
+ Received
- []
+ [
+   {
+     "accepted":  { …, "envAllowlist": ["PATH","HOME","LANG","USER"],
+                    "maxOutputBytes": 4194304, "timeoutMs": 900000 },
+     "change": "changed",
+     "name": "delegated-worker",
+     "proposed": { …, "envAllowlist": ["PATH","HOME","LANG"],
+                    "maxOutputBytes": 1048576, "timeoutMs": 120000 },
+   },
+ ]
```

That is invariant 8 inverted: the scanner proposing to revert reviewed
configuration to its own defaults, on a rescan the human asked nothing of.

**The fix:** `carryAcceptedBounds` re-applies the accepted bounds of every
accepted binding, `test` included, exactly as the accepted test selection is
re-applied, and an explicit flag overrides them **per binding and per bound** —
so an override that names a timeout leaves that binding's reviewed output cap
and environment alone. **After the fix: three tests green**, and the diff on an
unchanged rescan says "no change". The property is proven twice more: at the
public surface in `cli.test.ts`, and end-to-end through the packed CLI in
consumer scenario h (D-M).

### D-F. The environment is a handover list, not a boundary

Printing an allowlist invites a reader to see containment. There is none, and
every surface that shows the reviewed environment says so in one plain sentence:

> The environment list bounds what Continuity hands over. It is not a boundary: a
> bound command runs under your own OS user and can compute anything that user
> can.

It appears in the proposal preview and in the rescan (which renders the same
proposal block above its diff), and in demo scenario O. ADR-0025 D-J established
this on the real path — Nestfolio's worker derived `USER` with `id -un` under an
allowlist that did not include it — and §9 already admits it.

**The wording guard extends by one clause**, and a test enforces it against the
`init` output: no surface may read as "the worker's environment is restricted",
"the worker is sandboxed", or "the worker is confined". The standing clauses hold
unchanged.

### D-G. The opt-in runner is proven, not widened

Nothing about the runner changed in this increment: not its two hard-coded
declaration paths, not a Procedure selector, not delegation narration, not the
diff handoff. Three reasons, recorded rather than assumed. The proof's oracle is
the eighth act's own words against pre-fix bytes, and a runner whose inputs
changed shape in the same increment would weaken the only oracle it has. Half a
widening delivers nothing — pointing the runner at a delegation Procedure needs
the narration (it finds the `command` step and says "the bound command exited
…"), the boundary readout, and the diff handoff. And adding untested surface to
the thing you are making testable is backwards.

**Filed for increment 19, with its condition recorded as already met:** the
runner takes its declaration pair from the environment (defaults unchanged,
exactly as it already takes the source root and the capture path), and learns to
drive a delegation Procedure, so a real delegated run stops needing a
hand-written driver outside this repository. Recording the condition as met is
what keeps this from being a fake deferral.

### D-H. No second real delegated run

Decided rather than asked. Increment 17's run took the happy branch — exit 0,
boundary clean — and the two branches that are hermetic-only (a non-zero exit, a
boundary breach) cannot be provoked on the real path without deliberately making
Nestfolio misbehave, which would be worse evidence than the hermetic proofs
already are. A second happy-branch run buys one more data point, costs Fabio's
own agent budget, and holds the writer lock for two minutes.

**This increment therefore closes with no second real delegated run**, and says
so in those words rather than implying the reviewed bounds were exercised on the
real path. They were not (D-I).

### D-I. Nestfolio's one act: the worker binding, reviewed

The finding that justified D-D came from Nestfolio's tree, and leaving that tree
at a 120 s worker timeout after building the surface that fixes it would have
been shipping the tool and not the repair. **Exactly two changes, each
consumer-plausible, each committed locally in Nestfolio's own tree by this
session acting as its authorized contributor, neither pushed nor tagged:**

- **`cc84757f`** — the worker script drops its `USER=$(id -un)` prefix. A
  workaround left standing beside the surface that retires it is a lie about why
  the surface exists;
- **`f952ac39`** — the superseding accepted Profile `prof-b8cc6c97b28d`,
  superseding `prof-82900ded811e`, whose `delegated-worker` binding carries
  **900 000 ms** and an `env_allowlist` naming **`USER`** explicitly.

**The timeout is justified by the observation, not by the ceiling.** The one
real delegated run's worker took 119 492 ms of the 120 000 it had — it passed,
and it very nearly did not. Fifteen minutes is about seven times that one
observation: room for a harder Brief, and nowhere near the hour `command-spec`
permits, because an hour is how long a wedged agent would hold the writer lock.
**The output cap was not touched**: that run's worker printed 612 bytes against
a 1 MiB bound, so there was nothing to review. A review states what it changed.

**Captured from a disposable tracked-bytes copy, and the seam checked before the
hand committed** — the increment-13/17 shape, unchanged. The product wrote none
of it into Nestfolio's tree:

```text
source HEAD: cc84757f3870fde8b66627b640e704d33232ddce, working tree clean
committed ledger: 46 events

the rescan before the review, changed: true
  fact removed: bound-command "USER=$(id -un) claude -p …"
  fact added:   bound-command "claude -p --permission-mode acceptEdits --model sonnet"
  commands: []          ← argv did not move; the script's body is a fact, not a command

the acceptance, in the copy:
  profile prof-b8cc6c97b28d, superseding prof-82900ded811e
  delegated-worker: timeout_ms 900000, max_output_bytes 1048576,
                    env_allowlist ["PATH","HOME","LANG","USER"]
  test:             timeout_ms 120000, max_output_bytes 1048576,
                    env_allowlist ["PATH","HOME","LANG"]     ← untouched

  Decision dec-3775af6431ab: … command "delegated-worker" changed: timeout 120000 ms
  → 900000 ms, environment handed over PATH, HOME, LANG → PATH, HOME, LANG, USER.
  The reviewed bounds for "delegated-worker": timeout 900000 ms; environment
  handed over: PATH, HOME, LANG, USER.

the rescan afterwards: no change — a fresh deterministic scan proposes exactly
the accepted content.                      ← D-E, on a copy of the real tree

the seam: begins byte-exactly with the committed prefix: true; 2 events
appended; seq continues: true from event 46
the committed ignore file is byte-identical: true
staged: .continuity/profile.json, .continuity/ledger/events.jsonl — and nothing else
```

The rescan-afterwards line is D-E holding on a copy of a real consumer's tree
rather than on a fixture: without the carry-forward, that same rescan would have
proposed reverting the fifteen minutes to two.

**Stated plainly: this combination is unexercised on the real path.** No
delegated run was performed with it (D-H). The next real delegated run is its
first test, and if it fails to authenticate under an allowlist that now names
`USER` explicitly, that is a recorded finding, exactly as increment 17's was.

**Nestfolio ends this increment at nine unpushed commits, tree clean**, five
paths different from `e97f9733`: `package.json`, the Brief, the Procedure, the
profile, and the ledger — the same five as increment 17, two of them moved.
Everything else there was treated as read-only evidence.

### D-J. `workspace-boundary-crossed`

`other` was what the most serious failure this product can record reported
(ADR-0025, deviation 3). One value was added:
**`workspace-boundary-crossed`**, in `common.schema.json`'s `reason_code` enum,
in `REASON_CODE_VALUES` (in the same order — `semconv.test.ts` asserts the two
are equal), and at the boundary-observation failure sites in
`packages/core/src/application/runs.ts`.

The name was chosen over the `boundary-violated` ADR-0025 floated. "Violated"
implies a boundary existed to violate; this product's whole claim is that there
is none — only observation after the fact. The code names **what was observed**,
not a rule that was enforced, and a test asserts the failure's recorded data
contains no such word.

**The versioning question, decided by a rule and not by guesswork.** ADR-0025
wrote the rule into the envelope's own description; this increment applies it as
a test (`canonical-schemas.test.ts`). The test walks the envelope's `oneOf`,
resolves every `$ref` transitively across files, and computes which
**version-ranged** branches can reach `common.schema.json#/$defs/reason_code` at
all. The answer is **exactly one**: `envelope_case_blocked_through_0_3`.

That branch is the frozen shape of a **retired** event type — no current-version
envelope admits `case.blocked` at any version this writer emits, which the test
also asserts. So no writer can put a value invented today into a version-ranged
shape. The value this increment adds is written only by `run.failed`, whose
branch carries no version constraint at all. **Under the rule, the envelope
version does not move**, and `CURRENT_EVENT_SCHEMA_VERSION` stays 0.5.0.

Worth saying plainly, because it is the part a reader would otherwise have to
work out: moving the version would have bought nothing anyway. The frozen
`case.blocked` branch references the same shared `reason_code` definition
whatever the envelope version is, so a bump would neither narrow it nor protect
anything. What keeps a retired shape unwritable is that its type is absent from
every current branch — which it is.

**Nothing else moved:** no shape frozen, no ledger converted, no second seam, no
v1 read path, and self-hosting fact eleven untouched.

### D-K. The documentation consolidation

Done in `docs/architecture/target-architecture.md` only. The core spec was not
touched. **The rule, applied and not expanded:** a passage leaves when the core
spec states the same thing **and** no ADR or document cites the architecture
document for it; a passage that is cited stays and gains a pointer.

**Every citation was checked first.** Twelve citations of the document exist
across `docs/`, and they bind to: the telemetry attribute table (ADR-0009,
ADR-0024), SQLite as the local read model (ADR-0009, ADR-0023), the CloudEvents
Signal envelope (ADR-0023), HTTP/SSE/MCP as target surfaces (ADR-0023), the
ledger as authoritative portable truth (ADR-0023), and the model-binding
paragraph (ADR-0007's amendment, ADR-0012 D2, ADR-0016, ADR-0017). **Every one
of those passages is byte-untouched.**

**The four removals, enumerated:**

1. **The two primary-flow step lists** — "Onboarding and maintenance" (seven
   steps) and "Universal Case" (eight steps). The core spec's §4 owns how the
   core works and §6 owns where it is going, in far more current detail; the
   lists still spoke of a "wizard", an "atomic offline spool", and a "learning
   Signal", none of which exist. Replaced by a pointer naming §4 and §6. **The
   two paragraphs that follow them are kept verbatim**: the feedback-constraint
   paragraph (a boundary statement, which this document owns) and the
   Execution / Composed Context / Model Catalog paragraph the ADRs cite.
2. **"Stage 0 versus later increments", with its "Runtime increment 1
   (implemented)" subsection.** Sixteen increments stale: its "still not
   implemented, and not to be claimed" list named rescan and Project Profile
   diffs (increment 8) and any `agent` step (increments 3–4). Replaced by a
   pointer to core spec §6/§7 and to `docs/decisions/`, keeping the one rule
   there that was a boundary rather than a status claim — fixture state is
   labelled clearly.
3. **"Open review points."** Its five questions are answered elsewhere and its
   closing instruction ("resolve these… before beginning the first runtime
   increment") is eighteen increments past. Its disposal reason is
   **supersession by ADRs**, not restatement by the core spec, and that is worth
   saying because it is the one removal where the rule's clause (a) does not
   apply literally. It is replaced by a pointer naming where each question was
   answered — including the third, which this increment answered "not yet" and
   then fixed (D-D).
4. **The Stage-0 status sentence in "Scope of this document"** — "Stage 0
   implements only contracts and fixture-driven UX… Runtime behavior begins in a
   later increment." Not on the design's candidate list, and removed anyway: it
   is the same false status claim as (2), one paragraph into the document, and
   removing the later one while leaving this would have been incoherent.

**One accident worth recording.** ADR-0007, ADR-0016 and ADR-0017 cite
`target-architecture.md:241` by line number. That citation was **already stale
before this increment** — line 241 held "3. The engine proposes or relates a
Case." — and after the removals it lands inside the model-binding paragraph the
citations are actually about. The accepted ADRs were not edited to chase a line
number; the cited passage exists and is untouched, which is the property that
matters. Line-number citations into a living document are unreliable, and this
is the evidence.

### D-L. C3 stays cut, said in words rather than implied

Nothing in this increment moves toward C3. Its trigger is **the first delegated
run that outlives the invocation that started it** (ADR-0025 D-H's tightening),
and increment 18 adds no detached-beyond-invocation execution: §6 step 4 has not
been fired, and no timer, daemon, scheduler or resident process exists. Increment
15's lock-premise test — the one that goes red the day someone releases the
writer lock — is **green and untouched**, byte for byte.

C3 remains the last unlanded course correction of the eight §5 named.

### D-M. The proof in the chain

Hermetic, `$0`, no model. **No new consumer scenario letter**: the reviewed
bounds are the same act scenarios a/b/h already perform, and minting a letter
for a flag is inflation.

- **Scenario h extended** with D-E's property on the real chain, through the
  packed CLI: a human reviews the gate binding's timeout, output cap and
  environment; the record carries them; the Decision names them in words; the
  render shows every binding's whole spec at normal verbosity with the handover
  sentence; an unchanged rescan with **no flags** proposes **no change**; an
  explicit flag moves one bound and the diff names it; an unknown binding is
  refused by name; and a value past a ceiling is refused with the bound quoted.
- **Scenario m extended** to assert a worker binding's reviewed bounds in the
  **record** (900 000 ms / 4 MiB / four variables), in the **Decision**, and in
  the **render** a human reads back — with the `test` binding still at 120 s /
  1 MiB / three variables beside it. Its escaping half now also asserts the
  ledger records `workspace-boundary-crossed` rather than `other`.
- **A reviewed value reaches the executor**, proven in `runtime.test.ts` rather
  than in the consumer chain, where a third fixture twin would have cost a pack
  and an install for a plumbing property. The reviewed timeout is the schema's
  own floor, 1 000 ms, against a worker that would run for thirty seconds. It is
  **falsifiable by construction**, and the falsification was performed: with
  `spec.timeoutMs` replaced by the scanner's 120 000 default, the test hung and
  failed at its 20 s bound; restored, it passes in 1.3 s. The "larger than
  default" direction is proven by the record and the render, never by a
  stopwatch — nothing here makes the chain wait.
- **Demo scenario O**, narrated in plain words and ending as narrated: what the
  review now shows you are accepting, a person choosing a bound command's
  timeout and environment, the rescan proposing no change afterwards, and the
  diff naming what moved when they change their mind. It carries D-F's sentence.
- **The count line moved**: "All fourteen endings" → "All fifteen endings".

**Every changed expectation, enumerated. Anything not on this list is
byte-untouched.**

**Consumer scenarios (`tools/consumer-test`), a–m:**

1. Scenario **h** gained eight assertions (5b, the reviewed bounds and the
   carry-forward). Nothing else in h changed.
2. Scenario **m**'s acceptance now passes three bound flags; its assertion "the
   worker is a reviewed bound command with the same bounds as any other" became
   "the record carries the bounds a human reviewed for the worker binding", and
   three assertions were added (the Decision's words, the render, the handover
   sentence). The `test`-binding-untouched assertion is unchanged.
3. Scenario **m**'s escaping half gained one assertion: the ledger's
   `reason_code` is `workspace-boundary-crossed`.
4. Total: 355 assertions → **367**. Scenarios a–g and i–l are byte-untouched.

**Demo scenarios (`tools/demo`), A–O:**

5. "All fourteen endings" became "All fifteen endings".
6. Scenario **O** and its seven expectations are new. A–N are byte-untouched.

**Unit and contract tests:**

7. `canonical-schemas.test.ts`: two new tests — the source-revision head in
   either object format (F1), and the envelope-version rule applied to a new
   reason code (D-J).
8. `application.test.ts`: a new `describe` for the rescan's carry-forward (three
   tests, D-E); a new test for the lockless interrupted-acceptance completion
   (F3); the boundary-failure test gained the reason-code assertion; and one
   changed expectation — the Decision summary's `command "test" is now …` became
   `command "test" changed: argv … → …` (D-D).
9. `cli.test.ts`: a new `describe` for the reviewed bounds at the public surface
   (twelve tests, D-D/D-E/D-F/F5, including the rescan-path blame assignment).
10. `scanner.test.ts`: a new `describe` for reviewed bounds per binding (nine
    tests).
11. `runtime.test.ts`: one new test — the reviewed timeout reaches the executor.
12. Two new test files: `packages/runtime/src/source-revision.test.ts` (six,
    F1/F2) and `tools/real-consumer/chain-fence.test.ts` (three, the fence).
13. `test-doubles.ts`: a `BoundsHonouringScanner` — a double that mints the
    scanner's defaults and honours `commandBounds`, because a double echoing a
    fixed proposal cannot express the defect D-E guards against.

**Documentation:** ADR-0024 D-D's amendment note and its status line (F2); the
four removals in `target-architecture.md` (D-K). Nothing else in either
document changed, and the core spec was not touched.

### D-N. Self-hosting: eleven facts, and this increment's own Case

**Eleven. No twelfth, and here is why.** The twelfth already filed — "every
committed Brief still hashes to the digest its acceptance recorded" — is earned
the day this repository delegates on itself, which is a rung-2 event and not this
increment. Nothing here earns a different one: the arc proof is a test of a
**development tool**, not a property of this repository's own committed record,
and the reviewed bounds are a schema property the contracts tests already own.
**The count is not a score** — increments 13 and 15 declined one, 14 earned one,
16 re-shaped one, 17 declined one, and this one declines one.

**This repository's increment-18 Case:** committed proposal
`.continuity/cases/increment-18.case.json`, the same eleven conditions, opened
with `case open --from`, accepted with the human-floor Decision, and run on the
already-accepted `project.increment-is-complete@1.0.0` — bytes and digest
untouched. The ADR number derives as increment + 8 → **26**, and no constant in
`tools/self-host/` changed.

**Fact eleven is untouched.** No ledger was converted, no shape was frozen, no
second seam exists, and the one seam increment 16 created is still the only one.
The reason code widened a shared definition additively, which under D-J's rule
moved no version at all.

**The run, and one operator slip recorded rather than hidden.** Signal
`sig-2824a57d9101` captured; Case **`case-bfd3f9fa4078`** opened from the
committed proposal, accepted by Decision `dec-ce00543afa65`; Run
**`run-44aebb0457e3`** verified **eleven of eleven** declared facts with Proof,
and the ledger stands at 429 events.

`case open --from` was invoked **twice** — the first invocation succeeded and
this session misread its own output as a failure, so a second Case,
`case-d657fe1d361b`, was opened from the same proposal and the same Signal. That
is designed behaviour (a fresh Case id per open, exactly as scenario l pins),
and it is an operator's mistake, not the product's. It is written down here
because the record is append-only and there is no `cancel`: `case-d657fe1d361b`
stays **proposed / open, with no Decision and no Run**, forever, and a reader of
this repository's own record will find it. Deleting or rewriting it would be the
one thing this product refuses to do.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was this session's.
On the record:

1. **F1 needed a second half the design did not name: the schema's own gate.**
   `run.schema.json` (and `run-explanation.schema.json`) constrained
   `source_revision.head` to 40 hex characters. Fixing the reader alone would
   have turned a wrong answer into a refusal. Both patterns were widened, no
   envelope version moved, and the reasoning is recorded in D-C.
2. **Verbosity was removed from `renderProposal` and `renderRescan`**, rather
   than left as an ignored parameter. Once every reviewed value prints at
   `normal`, verbosity gated nothing in those two renders, and a dead parameter
   on a review surface is the kind of thing that grows a meaning back.
3. **The rescan's blame assignment needed widening, and scenario h caught it.**
   `previewProfile` catches a scanner refusal and reports it as drift unless a
   probe scan of the explicit inputs also refuses. A reviewed bound is an
   explicit input, and it was not in that probe — so `init --command-timeout
deploy=900000` on an onboarded project reported "the declaration has drifted"
   instead of "no bound command is named deploy". The probe now carries the
   explicit bounds **and** any accepted binding they name, so it can neither miss
   the human's error nor invent one they are not responsible for. Pinned by a
   test at the public surface and by scenario h end to end.
4. **`exit-codes.mjs`'s `@param` was corrected** from `outcome` to
   `verification` — the word C2 retired, and the very word the eighth recorded
   act tripped over. The mapping itself was already right.
5. **The red-first proofs that needed an oracle were performed as experiments
   and restored immediately**, each recorded here with both outputs: the arc
   proof against `a7188ff`'s bytes (D-B), and the reviewed-timeout test against
   an executor edited to ignore `spec.timeoutMs` (D-M). `git status` was
   confirmed clean after each; nothing of either experiment is in the tree.
6. **A fourth passage was removed from the architecture document** beyond the
   design's three candidates — the Stage-0 status sentence in "Scope of this
   document" — because leaving it while removing the identical claim later in
   the same file would have been incoherent. Enumerated in D-K.
7. **Nestfolio's reviewed output cap was not touched.** D-I named the timeout
   and the environment; the one real run printed 612 bytes against a 1 MiB
   bound, so there was nothing to review, and a review states what it changed.

## Consequences

### Positive

- **The last untested machinery in this repository is tested.** The opt-in
  runner's four branches now run in `verify` in twelve seconds, including the
  honest non-verified verdict at exit 2 that no recorded act has ever taken. The
  defect class that produced three findings across increments 14, 16 and 17 —
  "the runner sits outside every chain script" — is closed, and a fence keeps it
  closed in both directions.
- **A human can see what they are accepting.** Every reviewed value of every
  bound command prints at normal verbosity, and the Decision that approves them
  says them in words. Invariant 8's review artifact stopped hiding three
  quarters of what it was reviewing.
- **A rescan can no longer silently revert a reviewed value.** The
  carry-forward is the load-bearing half, and its red output is on the record:
  without it, an unchanged rescan proposed reverting a reviewed 900 s worker
  timeout to 120 s.
- **The bounds a Decision approves are the bounds that run**, proven from the
  flag to the executor: a reviewed 1 000 ms timeout fires, and an executor that
  ignored it fails the test.
- **The sharpest failure this product can record has its own word.** `other` is
  gone from the boundary observation, and the word chosen says what was
  observed rather than a rule that was enforced.
- **The architecture document stopped answering a question it gets wrong.** Four
  stale restatements left; every passage an ADR cites stayed.

### Costs and risks

- **A twin is not the real consumer**, and D-B's six limits are the honest list.
  The sharpest is that the twin and the runner are built by the same repository,
  so an assumption both share is invisible to both. Recorded acts against the
  real consumer do not retire.
- **Nestfolio's reviewed bounds are unexercised on the real path.** Fifteen
  minutes and a four-variable allowlist are recorded and untested; the next real
  delegated run is their first test.
- **`verify` grew by twelve seconds**, and by one more thing that can break.
  That is the trade this increment chose deliberately, and the alternative is
  the one that let three defects through.
- **The review surface got louder on purpose.** Every `continuity init` now
  prints two extra lines per binding plus a two-line note. On a project with
  many bindings that is a longer preview; a review that fits on one screen by
  omitting what it is reviewing is not a review.
- **F3's lockless write is documented, not closed.** A read-only query can still
  finish an interrupted acceptance without the writer lock. It writes bytes a
  human already accepted and appends nothing, and the honest place to close it
  is the supervisor.
- **`argv` is not settable, and never will be by this surface.** A consumer
  whose command needs a flag Continuity does not pass must declare a script that
  passes it. That is the line between narrowing a project's declarations and
  extending them, and it costs real convenience.

## What this increment does not demonstrate

**No model was invoked and nothing was spent.** The whole chain is
deterministic.

**Exercised:** invariant 8, in the form that actually matters — a human can see
what they are accepting, and a rescan cannot quietly revert a reviewed value.
Invariant 4's human floor is unchanged in count and reinforced in substance.

**Newly demonstrated about this project rather than the product:** the opt-in
real-consumer runner's four branches, including exit 2.

**Not demonstrated:** the feedback loop and its guards (invariant 7), Run
resume, semantic scan suggestions, Context Packs or Areas, escalation, retry,
promotion or learning, HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model,
OTLP export, or multi-writer concurrency. The grounding Check still verifies
quotation only.

**Three things this increment specifically does not prove.** The arc proof is a
**twin** (D-B's six limits). The reviewed bounds are proven **hermetically
only** — Nestfolio's new timeout and environment are recorded and unexercised on
the real path (D-I), and **no second real delegated run was performed** (D-H).
And delegation itself gains nothing here: one agent, one Brief, one consumer,
one run remains the whole of the real evidence.

**No unattended consumer exists:** every Signal and every Run in every ledger
was started by a human at a keyboard, and every commit in every tree was made by
a human hand. Nothing in this increment changes that.

## The increment-19 candidates

Named from what this increment actually surfaced, not invented.

1. **The opt-in runner's widening — filed here with its condition recorded as
   already met** (D-G). _Briefed 2026-07-28 in
   `~/continuity-handoffs/inc19-design.md`._ It takes its declaration pair from
   the environment, defaults unchanged, and learns to drive a delegation
   Procedure, so a real delegated run stops needing a hand-written driver
   outside this repository. The proof it needed first now exists.
2. **A second real delegated run, against the reviewed bounds** (D-H, D-I).
   _Briefed with candidate 1. **Asked and answered:** the increment-18 closing
   report put the cost to Fabio in plain words — it spends his own agent budget
   and holds the writer lock for the run's duration — and on 2026-07-28 he
   answered "procedi pure". The question is therefore **decided, not gated**,
   and increment 19 must not re-ask it; what stays at the moment of use is the
   ADR-0025 D-J discipline of performing it **once** and recording it verbatim._
   Nestfolio's fifteen-minute timeout and its `USER`-naming allowlist are
   recorded and unexercised. One run tests both, and the first thing it tests is
   whether the consumer's agent authenticates without the shell workaround this
   increment retired.
3. **The declaration paths as product surface** (carried from ADR-0020 via
   0021–0026). Still filed on its own terms, and deliberately not conflated with
   candidate 1: one is a product commitment, the other a development tool's
   convenience.
4. **Retained evidence, when a consumer needs it** (carried from ADR-0022
   onward): condition-gated; nothing this increment saw supplied the condition.
5. **The ignore-file yield in the acceptance record** (carried from ADR-0019
   onward): still open, still without weight.
6. **F3's lockless write, closed rather than documented** — deferred with the
   supervisor (entry 2), where a write path that does not hold the lock is a
   design question rather than a footnote.

**What this increment closed rather than carried.** ADR-0025's candidates 1 and
2 are spent. The standing §16.2 corrections F1–F5 are spent, and §16.2's
remaining undisposed rows are unchanged except `projection.ts`, which now has a
measured number behind its trigger instead of an intuition. **C3 remains the
last unlanded course correction**, with the trigger ADR-0025 narrowed and the
lock-premise test still guarding it.
