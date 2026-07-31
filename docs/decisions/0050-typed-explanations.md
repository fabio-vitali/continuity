# ADR-0050: A Fact Travels as a Fact, and Prose Is What a Renderer Makes of It

- Status: **Proposed** (2026-07-31, awaiting the C11 completion report)
- Date: 2026-07-31
- Scope: consolidation session `C11` — **no executor or publication fact is
  composed into prose and read back out of it.** One public contract moves,
  additively: the run explanation, `0.5.0 → 0.6.0`. No event, no record, no
  command, no executor, no exit code, no official Check, no CLI verb and no flag
  changes.
- **Closes review finding R6's explanation half.** `C06` closed its execution
  half by compiling a Procedure into one closed plan; this closes the other end
  of the same line — what that plan's execution says afterwards.
- Stands on **ADR-0045** (the compiled plan), **ADR-0047** (the publication
  facts already structural on the record), **ADR-0048** (`CONTINUATION_OF`, the
  total function over the executor set) and **ADR-0049** (the capability types).
  None is re-opened.
- Extends **ADR-0024 D-C** (two facts stay two), **ADR-0029 D-F** (an effect's
  three facts) and **ADR-0036 D-F** (one sentence four surfaces say) by giving
  each of them a typed carrier. None is superseded.

## Context

`explainRun` is the one query every surface asks about a Run. Studio's page, the
CLI's `inspect run --format json`, and the read-only inspection contract are all
it. Its return type is

```ts
export async function explainRun(
  session: ReadSession,
  runId: string,
  options: RunExplanationOptions,
): Promise<Record<string, unknown>> {
```

so from the moment a fact leaves the projection, nothing about it is checked
again. Two executor kinds have their facts **composed into sentences** inside
that query, and one of those renderings is **taken apart again by its own
labels** at the other end, in `studio.ts`:

```ts
const lines = boundedOutput.split('\n');
const pick = (prefix: string) =>
  lines
    .find((line) => line.startsWith(prefix))
    ?.slice(prefix.length)
    .trim() ?? '';
const intent = pick('intent: ');
const act = pick('act: ');
const observed = pick('observed: ');
```

The facts under those three labels are already structural on the record —
ADR-0047 put `already_held` there, in a closed set of values, with the sentence
"in a closed set of values rather than in a sentence a later surface has to
parse" written into the schema. The surface parses the sentence anyway, because
the query threw the structure away before Studio could see it.

That is R6's explanation half, and it is what this session removes.

## D-A. What was reconstructed, and measured, before anything was designed

Seven readings, against the code at this session's baseline (`edcab55`), not
against the program document — whose `C11` evidence paragraph cites four line
numbers and one claim that four sessions have moved or falsified.

**1. `explainRun` returns `Promise<Record<string, unknown>>`.** Named, not
cited: the program says `queries.ts:393` and that is still exactly where it is,
which is the only one of its four citations that survived.

**2. Ninety-six untyped reads decode the explanation again at the other end.**
Counted in `studio.ts`, over the nine functions that read an explanation
(`composeRun` 35, `composeStep` 27, `composeCheck` 14, `composeTimelineEntry` 7,
`composeFailure` 5, `composeEffect` 4, `runNextCommand` 2, `resumeReadiness` 2,
`publishFacts` 0 — it parses instead). Every one is a `str()`, `obj()`, `num()`,
`bool()`, `list()`, `strings()` or `maybeStr()` with a silent fallback: a
renamed field reads as `''`, `0`, `false` or `[]`, and nothing anywhere fails.

**3. Exactly one rendering round-trips.** The publish step's `bounded_output` is
composed in `queries.ts` from `step.publicationResult` and parsed back by
`publishFacts`. The delegation step's is composed the same way and parsed by
nothing; a command's and an inference step's are evidence payloads and are not
compositions at all.

**4. Two more consumers read that same prose by substring**, in
`tools/consumer-test/run-consumer-test.mjs`: one asserts the publish step's
`bounded_output` `.includes('observed:')`, the other that it
`.includes(\`main held ${pushedSha}\`)`. So the label is load-bearing in two
repositories' worth of code and is declared nowhere.

**5. Studio infers behaviour from the executor's name**, twice, in `composeStep`:
`executor === 'publish'` selects the publish panel and `executor === 'delegation'`
selects the isolation sentence. The name is a free string in the contract
(`"executor": { "type": "string" }`).

**6. `CompiledStep.continuation` is read by nothing.** It is assigned five
times in `procedure-plan.ts` and appears nowhere else in the repository —
not even in a proof. The proofs read `CONTINUATION_OF` directly. `C09` built
the field and named `C11` its consumer; that is still true.

**7. What is left of Studio's own resumability reconstruction, after ADR-0048
D-L took the candidate half of it.** Four clauses, and the program's evidence
paragraph describes only the one that is gone:

| Studio's clause                                         | The command's rule                           | Do they agree?                              |
| ------------------------------------------------------- | -------------------------------------------- | ------------------------------------------- |
| `declaredExecutors === null` — the Procedure won't load | the load itself refuses first                | yes                                         |
| more than one declared `delegation`                     | refusal 3, same fact                         | yes, by two implementations of one sentence |
| `delegations === 1 && !restorable`                      | refusal 3, `restorableDelegation`            | yes, single-sourced by `C09`                |
| `carries` = recorded steps carrying an `execution`      | refusal 7, refusal 5, and `missingExecution` | **no**                                      |

The last row is the live defect. A Run that recorded two steps under one step
id, or one whose answer no longer matches the shape its Procedure declares, is
**counted by the page and refused by the command**. Two further disagreements
were found while measuring it, in the other direction: the page offers no
continuation for a Run the Case has since completed (the command refuses it, so
the page over-offers), and offers none at all for a **failed** Run — which since
`C09` is resumable in exactly one case, `publication-unsettled`, so there the
page **under-offers** a continuation the command allows.

## D-B. Which contract moves, and why it is the explanation and not the envelope

**The run explanation moves, `0.5.0 → 0.6.0`. The event envelope does not move,
and stays at `0.11.0`.**

The rule this repository already applies (ADR-0029 D-F, `canonical-schemas.test.ts`)
is: a new field moves the envelope when it is **reachable from an event schema**.
Every fact this session gives a typed carrier is already on an event — the
publication facts at envelope `0.11.0`, the delegation observation since
`0.7.0`, the command result and the recorded answer since the first epoch.
Nothing is recorded that was not recorded before. What moves is what the
**explanation** says about the record, and the explanation is not an event.

So one version moves, `pnpm contracts:check` reports exactly that one, and a
move it does not predict is a defect. The generated artefacts move with it: the
run explanation joins `RECORD_SCHEMAS`, so `records.ts` gains a generated
`RunExplanation` type — that is the same change, not a second one.

**Additive means additive.** Every field a `0.5.0` document is required to carry
is still required at `0.6.0`, with the same type and the same meaning. The move
adds one optional object to a step. A `0.5.0` document is a `0.6.0` document
that has not been told what its steps were.

## D-C. The shape: one optional `details` per step, discriminated on `kind`

```text
steps[].details    oneOf command | delegation | inference | check | publish
```

Each variant carries the facts its executor's record already holds, and the
discriminant is `kind`, not the free-string `executor` beside it. The variants
are the five the compiled plan has (ADR-0045), and the frozen `agent` alias is
`inference` here for the same reason the projection upcasts it: the read model
speaks one spelling.

| `kind`       | What it carries                                                                                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `command`    | the exit code, whether it timed out, whether its output is still retained                                                                                                                         |
| `delegation` | the worker binding, the Brief's identity and digest, the exit code, the workspace's base revision and isolation, the observed diff's shape and whether it is still retained, the boundary verdict |
| `inference`  | the declared answer shape (`answer_ref`), and whether the answer payload is still retained                                                                                                        |
| `check`      | the recorded result's id — the one fact the top-level `check_id` names but does not identify                                                                                                      |
| `publish`    | the effect's three facts, structurally: `intent`, `act`, `observed`, including `already_held`                                                                                                     |

Two things are deliberately **not** in it. **Durations per half** of a publish
act are operational telemetry, not explanation, and the three planes stay
distinct (the operating contract's state and observability section); the step's
own `duration_ms` is unchanged and stays. **The delegation candidate's identity**
is not carried, although it is on the record and would be easy: a reader would
then have a second place to derive resumability from, and D-H exists to make
sure there is one. It is recorded as an observation for `C12` instead.

## D-D. `bounded_output` is an evidence payload, and a publish step has none

The field was doing two jobs, and the one it was never meant for is the one
that got parsed.

At the baseline, `explainRun` fills `bounded_output` in four branches. Three of
them call `ports.evidence.read(digest)` and put a **content-addressed payload**
there — a command's stdout, an inference step's answer, a delegation's observed
patch — sanitized and bounded exactly as the contract requires. The fourth,
publish, reads no evidence at all: every byte of it was composed from fields
already on the event, and it is the one a surface parses back.

So the rule, stated once and applied:

> **`bounded_output` carries bounded external bytes the record holds as
> evidence. Everything Continuity itself knows travels on `details`.**

Under it: a command step and an inference step are unchanged. A delegation
step's five-line system-authored header moves onto `details.delegation` as
facts, and `bounded_output` becomes the observed patch alone. A publish step
loses `bounded_output` entirely, because there was never an evidence payload
under it.

**And one fact had to be rescued on the way**, which is the defect this session
is about, caught in its own work. A delegation step whose observed diff is no
longer retained used to say so **inside the rendering** — the header ended with
`<the observed diff is not retained>`. Move the rendering and the sentence goes
with it, and the field simply becomes absent, which says nothing about why. So
`patch_retained` is a **required** field on the delegation details, beside the
`output_retained` and `answer_retained` a command and an inference step already
had. Observation 4 in `C10`'s handoff — "`StartRunResult` let a whole fact fall
out of a readout silently" — is the shape, and it is exactly what a rendering
that carries facts does the moment somebody changes it.

## D-E. The typed query, by the mechanism this repository already has

JSON Schema stays the source of truth. `run-explanation` joins `RECORD_SCHEMAS`,
so the generator compiles it, and the in-memory type is `Camelize<…>` exactly as
every other record's is:

```ts
export type RunExplanation = Camelize<RunExplanationJson>;
```

`explainRun` returns that. The CLI converts once at the edge, with the same
`toRecord` every other surface uses, and Studio converts not at all: it receives
the typed value and reads fields. **No new mechanism is introduced** — §4.3's
requirement — and the 96 untyped reads become field accesses the type checker
judges.

## D-F. Historical decoding, by the mechanism the event envelope already uses

The control this session exists to satisfy is the program's own risk row —
"Public contract churn breaks historical inspection: additive versions; preserve
historical decoders and fixtures." At the baseline there is **no decoder to
preserve**: `schema_version` has always been a `const`, five versions have
shipped (`0.1.0`, `0.2.0`, `0.3.0`, `0.4.0`, `0.5.0`), and nothing in the
repository can read any of the first four.

> **Corrected in the same session, before any production edit.** This section
> first said "a decoder and fixtures, not five more schema files", reasoning
> that an explanation is derived rather than persisted so a validator has
> nothing to accept. That reached the right conclusion — one decoder, six
> fixtures — through a wrong premise, and it would have left the decoder
> checking shapes in hand-written code that a schema already describes. The
> repository's own answer was two files away: **`event-envelope.schema.json`'s
> `schema_version` is an `enum` spanning all eleven shipped versions**, with
> `CURRENT_EVENT_SCHEMA_VERSION` naming the one that is written, and a retired
> _shape_ gets one companion schema (`case-through-0-3`), not one per version.
> The correction is recorded rather than swept, because a session that quietly
> improves its own design checkpoint has removed the thing the checkpoint is
> for.

So, applying that mechanism rather than inventing beside it:

- **`schema_version` becomes an `enum`**, `0.3.0` through `0.6.0`, on the
  canonical schema. Those four versions share one shape: `execution` and
  `verification` split apart at `0.3.0`, and everything since is an optional
  addition;
- **`run-explanation-through-0-2.schema.json`** holds the retired shape —
  the one fused `status`, `feedback_safety` required at `0.1.0` — in the same
  words `case-through-0-3` uses: **decoded, never written**;
- **`CURRENT_RUN_EXPLANATION_VERSION`** names what this runtime emits, so
  "what we accept" and "what we write" stop being the same statement. The
  canonical-schema test that pins the version keeps pinning it, against the
  constant.

`decodeRunExplanation` then validates a document against whichever of the two
schemas its version selects, and normalizes the retired shape — the same shape
`projection.ts` already uses for the two event epochs, where `readRun` splits
the fused `status` and `readStep` upcasts the retired executor name. **The
decoder checks nothing a schema can check.**

What decoding produces, per version:

- `0.1.0`, `0.2.0` — the fused `status` becomes `execution` + `verification`, by
  the same mapping `readRun` uses; `feedback_safety` is carried; no
  `source_revision`;
- `0.1.0`–`0.3.0` — no `resumes_run_id`, no `replayed_from`;
- `0.1.0`–`0.4.0` — no `publication_note`;
- `0.1.0`–`0.5.0` — **no `details`**, and that absence is the honest answer, not
  a gap to fill. Reconstructing a publish step's facts from a `0.5.0` document
  would mean parsing the three labels, which is the defect;
- an unknown or absent `schema_version` — **refused by name**, never guessed.
  That is the "unknown future variants fail or degrade explicitly" clause, and
  the failure is explicit.

`prior_run_id` is dropped rather than mapped. Nothing ever emitted it (ADR-0034
D-O), and mapping an undescribed field onto `resumes_run_id` would be an
invention about a Run nobody recorded. It is why a real `0.3.0` document
validates against the canonical schema unchanged, although that schema no longer
declares the field: no document ever carried it.

## D-G. The fallback stops being a failed parse and becomes a version

`publishFacts` carries a deliberate fallback the work package warns about:

```ts
// A publish step whose recorded rendering does not carry the three labels
// is shown whole rather than silently emptied.
intent: intent === '' ? boundedOutput : intent,
```

It is right, and it survives — with its reason replaced. Today it fires when a
**parse fails**, which is a guess about why. From `0.6.0` a publish step either
carries typed `details` or comes from a document written before typed details
existed, and those are the only two cases. So the same sentence is reached by
**version** rather than by a failed match, and an unreadable record stays a fact
about the record.

It is **proven and unreached in production**: `explainRun` always emits `0.6.0`,
so the branch is exercised only by the historical fixtures. This report says so
rather than implying the path is live — the same honesty `C08` owed its
`matching` arms.

## D-H. Exactly one module decides continuation disposition

`resume-plan.ts` is that module, and it already holds the rule as a total
function (`CONTINUATION_OF`, ADR-0048). What it did not hold was the **answer a
page needs**, so the page built its own from executor-name strings — D-A's
seventh reading.

Three changes, all in that one module:

1. The replay derivation is lifted out of `deriveResumePlan` into its own pure
   function. **No refusal's message, reason code or order changes**; the same
   sentences are thrown by the same code in the same sequence.
2. Every record-derived refusal gains one detail: a closed `resume_refusal`
   code. It is a new key in an existing `details` bag, not a new reason code and
   not a new public noun.
3. One new pure export, `resumeReadiness(run, owner, procedure)`, runs the
   command's own refusals and converts a caught one into the page's sentence
   through a **total function over the closed refusal set**. The page therefore
   cannot answer differently from the command: it _is_ the command's answer.

What stays a command-time refusal, and is right to: the digest-drift refusal
(refusal 4), because it compares definitions **as they load now** and a page is
a snapshot. The page's own text already says the command re-judges at the moment
of acting.

Studio's two inputs — a list of executor **name strings**, and a set of Runs
holding a restorable candidate — collapse into one, `resumeReadiness` keyed by
Run id, because both were halves of a question this now answers whole.

**And the rule itself becomes what classifies, not the name.** Both derivations
inside the module selected their steps by comparing an executor's name —
`step.executor === 'delegation'`, `isInferenceStep(step)`. They now select by
`CONTINUATION_OF[step.executor] === 'restored'` and `=== 'replayed'`, which is
the same set today and a different thing to have written: a sixth executor kind
is sorted by the disposition somebody had to give it, rather than omitted by a
filter that never heard of it.

**What did not happen, said plainly.** `CompiledStep.continuation` — the field
`C09` built and named `C11` its consumer — is still read by no production code,
and this session did not invent one for it. The reason is structural: a
resumption is decided from a **definition**, because a read-only page cannot
compile a plan, and compiling one per Run per page is work `C05` and `C06` spent
two sessions keeping bounded. What the field carries — the rule — is now what
decides both surfaces, and a proof asserts the compiled field equals the table
for every step of every fixture Procedure, so the two cannot drift. That proof
is the field's only reader. Naming it a consumer would be generous; the honest
sentence is that the carrier is still waiting for one, and `C12` inherits it.

## D-I. The proofs, and what each one would catch

Four, and each fails for the reason it names before anything is implemented.

1. **A label moves while the facts stand still.** The baseline parser is fed a
   rendering whose label reads `intent — ` instead of `intent: ` and silently
   returns the whole blob as one fact with the other two empty; the typed path
   returns the same three facts under either label. It is red at the baseline
   because there is no typed path to compare against.
2. **Every historical version decodes.** One fixture per shipped version,
   `0.1.0` through `0.6.0`, each decoded into the internal form and asserted
   field by field. Red at the baseline because no decoder exists.
3. **Rendering is exhaustive per executor detail variant**, asserted both at
   runtime over a table with one row per `kind` and at the type level, where a
   sixth variant makes the renderer's switch fail to compile.
4. **A sixth hypothetical executor kind**, in a type-level fixture, has no
   continuation disposition — and there is exactly one place to give it one.
   Written the way `C10` established (ADR-0049): the `@ts-expect-error`
   directive **is** the assertion, `pnpm typecheck` executes it, every negative
   has a positive control beside it, and the erroring expression is one line.

## D-J. What this session does not do

- **No new executor kind**, no new public noun, no generic schema framework, no
  telemetry plane, no hidden reasoning capture, and no broad UI redesign. Studio
  gains one nested panel for a delegation step's typed facts — the same shape
  the publish panel has had since ADR-0029 — because D-D moved those facts off
  the text blob it used to print. That is a rendering of an existing fact, not a
  new view.
- **No wording rule is added or moved.** Rule 6 says a publish step renders
  three rows; it still renders three, and they are now composed from typed facts
  by the module that holds every word Continuity publishes.
- **No assertion is deleted.** The two consumer-test assertions that read the
  publish prose by substring are **ported** to the typed facts they were
  approximating, one for one, and one is added beside them.
- **No guard is added or removed.** Nineteen, unchanged.
- **No scenario is ported.** The backlog stays guard 19's list.
- **No provider write of any kind**, and no unattended schedule.

## D-L. What was measured afterwards

| Metric                                             | Before | After | Note                                                            |
| -------------------------------------------------- | ------ | ----- | --------------------------------------------------------------- |
| Untyped reads of the explanation in `studio.ts`    | 96     | 0     | 41 remain over `inspectSignal`/`inspectCase`, which are `C12`'s |
| Renderings a surface parses back                   | 1      | 0     | `publishFacts` no longer splits or matches a prefix             |
| Consumers reading publish facts out of prose       | 3      | 0     | Studio, and two consumer-ladder assertions                      |
| Behaviour inferred from the free-string `executor` | 2      | 1     | the one left is the historical branch, and it is about version  |
| Executor-name filters deciding a resumption        | 2      | 0     | both classify by `CONTINUATION_OF`'s disposition                |
| Public contract versions moved                     | —      | 1     | run explanation `0.5.0` → `0.6.0`; the envelope stays `0.11.0`  |
| Consumer assertions                                | 702    | 703   | non-decreasing, and not equal-by-deletion                       |
| Guards                                             | 19     | 19    | none added, none removed                                        |
| Demo narration passages moved                      | —      | 0     | byte-identical to the baseline after normalization              |

**The demo not moving is worth a sentence**, because the handoff predicted it
would. It does not run `inspect run` at all, and the CLI's run-outcome prose was
already a renderer over `StartRunResult`'s typed facts — the prose this session
removed lived **inside the explanation document**, which no demo scenario prints.
The prediction was reasonable and the measurement disagreed with it; the
measurement is what is reported.

## D-K. The honest limit

Afterwards, no executor or publication fact is composed into prose and read back
out of it, and one module decides what a continuation carries. **Invariant 7 is
still never demonstrated.** V1 is still only started — 41 bespoke scenario
drivers remain. The two clauses `C10` left lexical stay lexical. The historical
decoder is, by construction, **proven and unreached**: this product emits one
version, and the other five exist because somebody else may still be holding one
— so the fixtures are the only thing that has ever exercised the retired shape,
and the same is true of Studio's pre-`0.6.0` publish rendering. And
`CompiledStep.continuation` still has no production reader, for the reason D-H
gives.
