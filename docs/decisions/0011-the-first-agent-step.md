# ADR-0011: The First `agent` Step, and the Check That Refuses to Trust It

- Status: **Accepted** (2026-07-23 — Fabio started increment 4, which the
  development loop defines as approval of the increment-3 closing report; no
  objection was recorded)
- Date: 2026-07-22
- Scope: increment 3 — opening the `agent` executor, the grounding Check, the
  Model Catalog and recorded-answer seam, the schema evolution all of that
  requires, and what such a step is allowed to record

Increment 2 made this repository its own consumer. Increment 3 opens the shape
through which model work will later flow, and opens it the only honest way
available: the step selects rather than authors, the product refuses to trust
what it returns, and **nothing is invoked**.

## Context

ADR-0007 proposed per-step model and effort selection, a layered Context Pack
taxonomy, a composed context, and a relative cost estimate. ADR-0009 §5 deferred
its schemas to "the increment that introduces `agent` steps" — this one. Three
facts shaped what that could actually mean.

**The explanation contract cannot attribute prose to a model.**
`run-explanation.schema.json`'s `redaction.authored_text[].authored_by` is
`human | system`. Any first `agent` step that _writes_ — proposing a completion
condition, summarizing a failed Check — would have forced a change to an
accepted contract and put unattributable prose into product truth.

**Half a pack taxonomy is worse than none.** Context Packs need Areas, semantic
scan discovery, digest pinning, per-pack review state (invariant 8) and rescan
diffs. None of that exists.

**A provider adapter is an increment's worth of work, not a detail.** It brings
a vendor wire format, credential handling and redaction, a hermetic-verify
strategy, and cost display.

**On the credential.** Fabio first confirmed he holds a Claude Max subscription
and no API key. He then supplied an Anthropic Console API key on 2026-07-22,
stored as `ANTHROPIC_API_KEY` in a git-ignored `.env`. **That unblocks increment
4, not this one.** The cut below never rested only on the absence of a key, and
it does not move now that one exists — not least because demo scenario D needs
an answer that is wrong on purpose, which no live model can be asked to produce
on cue. Increment 3 reads no credential and makes no network call, and that is
now enforced rather than assumed (see D3).

## Decision

### D1. ADR-0007, concept by concept

| ADR-0007 concept                  | Decision                | Shape as built                                                                                                                                                                                                                                                       |
| --------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Model Catalog**                 | **In, reduced**         | One product-shipped, versioned document (`packages/runtime/models/model-catalog.1.0.0.json`) with a canonical schema, resolved through `DefinitionSourcePort`. Environment resolution, `catalog_version` snapshots, and any provider entry are deferred. One entry.  |
| **Context Pack → Context Recipe** | **Out, whole**          | Packs need Areas, semantic discovery, digest pinning, per-pack review state and rescan diffs. None exists, and a half-built taxonomy would advertise capability that is not there.                                                                                   |
| **Composed Context**              | **In, heavily reduced** | The immutable record of what one step was given: `objective`, `included` slices by type/label/bytes, `excluded` with reasons, `est_tokens`, `rationale`. `packs` and `scope_area_ids` are empty arrays, and the `rationale` says why on every surface that shows it. |
| **Step Execution**                | **In, reduced**         | `model_id`, `effort`, `selected_by`, `justification`, `composed_context`. No `escalated`, no `prior_run_id`, no retry.                                                                                                                                               |
| **Cost**                          | **Out**                 | Nothing derives, displays, or persists a cost. `cost_relative` reaches the explanation only because `execution.model` requires it, and every surface calls it a catalog price tag. Asked what a Run cost, this version answers: no model was invoked.                |

Everything on ADR-0007's own deferral list stays deferred. Nothing on it is
revived.

### D2. What the first `agent` step does

`official.name-verifying-tests@1.0.0` (`mutating: false`) has three steps: run
the consumer's own declared test command; ask one `agent` step which assertions
in that report bear on the Case's intended outcome; evaluate
`official.citations-are-grounded@1.0.0`.

The agent step declares, in the Procedure definition and nowhere else, its
`objective` (one system-authored sentence), its `model` (`catalog_id` and
`effort`, resolved against the catalog when the definitions load), its
`justification`, its `answer_ref`, and its `evidence_ref`.

**The answer shape is closed and prose-free**: `{ "cited_assertions": [ … ] }`,
at most five items, no summary field, no explanation field, no free text of any
kind. Core validates it against the canonical schema **before** anything is
recorded; an answer that does not match is never persisted, and the failure that
reports it does not echo it.

**The Check passes only when every citation appears verbatim** as an assertion
description in the same bounded report the answer was composed from. Reason
codes: `check-passed`; `citations-empty` and `citation-ungrounded` on failure,
each with a bounded detail sentence naming what was not found. A truncated
report fails it closed, exactly as the declared-test Check does: a citation
missing from a partial report cannot be told apart from an invented one.

The evaluator receives **both** the answer and the report, because grounding is
a comparison; `evidence_source: "preceding-agent-answer"` names the primary
subject. The Check's title says so.

**Why this and not the other candidates.** Proposing a Case's completion
condition and summarizing a failed Check both require the model to _write_, and
the accepted explanation contract cannot attribute written text to a model.
Proposing an Area mapping needs the whole pack taxonomy D1 cuts. Selection from
evidence is the only candidate that is useful, falsifiable by deterministic
code, and expressible in the contracts as they stand.

### D3. Where the model lives, and why nothing is invoked

`ModelInvocationPort` lives in `packages/core/src/ports.ts` and joins
`ApplicationPorts`. **There is deliberately no `raw`, `text`, `prompt`,
`reasoning`, or `usage` field on its result.** That is a structural discard: a
prompt, a response, and a chain of thought have nowhere to go, so no rule has to
be remembered.

The only adapter is `RecordedAnswerSource` in `packages/runtime`. It reads a
committed consumer file, `.continuity/recorded-answers.json`, keyed by the
step's declared objective and validated against a canonical schema on load. A
missing file, a malformed file, or a missing entry is the typed failure
`agent-unavailable`, which **fails the Run closed**. It never improvises.
Continuity never writes this file; `packages/storage` derives its path and reads
it, so `core` keeps importing no `node:*`.

**No provider adapter, no SDK, no network.** `pnpm verify` is hermetic,
deterministic, and free **by construction**: there is no code path that could
spend money. A usable key now sits in `.env`, so `pnpm guards` gained three
checks — no tracked `.env`/`.env.*`; no API-key-shaped string in any tracked
file or committed `.continuity/` record; no `node:http`/`node:https`/`node:net`
import or `fetch` call under `packages/` or `apps/`. Each was verified against a
deliberate violation before being trusted. Nothing in this increment reads
`process.env.ANTHROPIC_API_KEY`.

**The recorded-answers file is a seam, not a stub.** This repository's own
architecture already says the coding agent is an external actor and MCP is the
model-neutral first-class agent surface. So there are two futures for who
answers an `agent` step — Continuity calls a provider itself, or the external
coding agent answers through Continuity's own surface — and this increment is
built to serve both without changing shape. Under the second, the only things
that change are who writes the file and which catalog entry names the answer's
origin. Increment 3 does not choose; increment 4 does.

The catalog holds one entry, `recorded.no-model-invoked`, label _"Recorded
answer — no model was invoked"_, `cost_relative: 0`, `supported_efforts:
["low"]`, `capabilities: []`. The id is the honesty mechanism: it is what the
ledger stores, what `inspect` prints, and what the demo narrates, so no reader
can mistake a replay for a call.

**Recording the answers for the self-hosted Runs meant a human wrote them.** The
five citations in this repository's `.continuity/recorded-answers.json` were
read out of an actual `pnpm test:tap` run and typed by hand. It is also the only
way to demonstrate scenario D, since no live model can be asked to invent a
specific test name on cue.

### D4. What is recorded, what is shown, what is discarded

**Persisted as product truth** on `run.step.completed` when `executor: "agent"`:
the step's identity, title, status, duration and `type: "none"` effect, exactly
as the other executors record them; a system-authored `action` naming the
objective, never model text; `execution` (`model_id`, `effort`, `selected_by`,
`justification`, `composed_context`); and `agent_result` — the `answer_ref`, the
closed-shape answer, and a content-addressed `EvidenceReference` (new evidence
`kind: "agent-answer"`) that becomes part of the Check's Proof alongside the
command's stdout.

**The composed context records what the step was given, never the bytes.** Two
inclusions — the Case's intended outcome, and the assertion descriptions the
report published — by label and byte count. Two exclusions with reasons: the
report's diagnostic blocks, and the project's source files. `est_tokens` is a
declared estimate derived from the byte count, labelled an estimate wherever it
is shown and never multiplied by anything.

**Only the assertion descriptions go to the port**, parsed out of the report.
The report's diagnostic blocks never leave the Run. This is not a policy applied
afterwards; it is where the code splits the report.

**Never persisted, and structurally unable to be:** the prompt (the adapter
composes whatever it needs and drops it; only the system-authored, versioned
`objective` is recorded), the raw response (the port returns a parsed answer,
not a string), and any reasoning channel (the port has no concept of one, so
`redaction.contains_model_reasoning: false` is true by construction).
`tools/self-host/agent-records.test.ts` makes that falsifiable rather than
decorative.

**Shown in the explanation**, with no schema change: `steps[].execution` with
the model resolved from the catalog _as it is now_ — an id the catalog no longer
lists reads as `"Unknown model (not in this version's catalog)"` rather than
being invented, mirroring the existing `availability: "not-retained"` pattern —
plus the answer serialized into `bounded_output` through the same `sanitizeText`
path as command output. `redaction.authored_text` lists only the system-authored
free text inside `execution`: `justification`, `composed_context.objective`,
`composed_context.rationale`, and each `included[].label`.

**The citations are deliberately not listed there**, and the reason matters:
they are quotations from the project's own test report, and what guarantees that
is the grounding Check, not a provenance label. Listing them as
`authored_by: "system"` would be false, and the contract has no third value —
which is precisely the constraint D2 was designed around rather than against.

### D5. The human floor for a non-mutating `agent` step

- The Run is already authorized by the Case-acceptance Decision. That Decision
  is the floor, and it is unchanged.
- **Model and effort come from the versioned Procedure**, so `selected_by` is
  `"policy"`. Changing the model means publishing a new Procedure version — a
  reviewed act, which is what ADR-0007 says neutrality requires.
- **No CLI flag overrides model or effort.** A per-run override with no Decision
  behind it is the gate ADR-0007 protects; it stays shut until mutating Runs
  exist.
- **Nothing an `agent` step produces enters any other record without a human.**
  The answer lives in the Run and nowhere else: it never becomes a completion
  condition, a Check parameter, a profile fact, or a Signal.

  This increment demonstrates that hand-off rather than asserting it. Checkpoint
  7's Case names the declared test `agent step records carry only their declared
sanitized fields` in its `--param test_name=…`. Checkpoint 6's recorded answer
  does **not** cite that test — it did not exist when the answer was written —
  so a human typed the name. The path from an agent step's output to the next
  Case's parameter runs through a person, visibly.

- Invariant 3 stays structural: no Signal, and no agent output, gains mutation
  authority.

### D6. Additive versioning over immutable instances

> **A schema whose instances are immutable — ledger lines, versioned definitions
> — must accept every version it has ever written. New instances declare the new
> version; nothing already written is rewritten, re-validated against a narrower
> contract, or invalidated.**

Migration notes, in the format ADR-0009 established:

- `event-envelope` `schema_version` `{"const": "0.1.0"}` → `{"enum": ["0.1.0",
"0.2.0"]}`. The twelve lines increment 2 committed stay `0.1.0` and stay
  valid; every event written from now on declares `0.2.0`. A contract test
  asserts both, and that a third version is refused.
- `event-run-step-completed`: `executor` gains `"agent"`; optional `execution`
  and `agent_result` objects are added. No required field changes.
- `procedure-definition`: a third `oneOf` branch, `agent_step`; `schema_version`
  becomes the same two-value enum. The two existing definition files keep
  `"0.1.0"` and keep their bytes — and therefore their digests, which the
  committed ledger cites. A runtime test pins both digests as literals.
- `check-definition`: `evidence_source` gains `"preceding-agent-answer"`;
  `schema_version` becomes the same two-value enum; the existing file is
  untouched.
- `evidence-reference`: `kind` gains `"agent-answer"` (pure widening).
- `common#/$defs/reason_code`: gains `citations-empty`, `citation-ungrounded`,
  `agent-unavailable`, `agent-answer-invalid` (pure widening).
  `common#/$defs/effort` is added.
- New canonical schemas: `model-catalog`, `step-execution`, `composed-context`,
  `recorded-answers`, and `agent-answer`.
- `run-explanation.schema.json`: **unchanged**.

## Mechanical deviations from the implementation handoff

All were taken during implementation and none changes scope.

1. **A fifth new canonical schema, `agent-answer.schema.json`.** The handoff
   named four. The closed answer shape is referenced by both
   `event-run-step-completed` and `recorded-answers`, and D2 requires core to
   validate an answer "against the canonical schema" — so one had to exist.
   Duplicating the shape in two files would have been worse.

2. **The answer shape permits zero citations.** The handoff said "1–5 items"
   while also giving the Check a `citations-empty` reason code. With
   `minItems: 1` that code is unreachable, and an empty selection is better
   modelled as a **blocking answer** than as a malformed one: the step succeeded
   and returned nothing useful, which is a Case outcome a person should see.
   The schema therefore allows 0–5 and the Check refuses emptiness.

3. **A second port, `TestReportPort`.** D3 named one port. Splitting a report
   into "the assertion descriptions" before any of it reaches an `agent` step
   has to happen in `core`, but the TAP parser lives in `runtime` and `core` may
   not import it. The port is one method wide and is implemented by
   `TapTestReport`.

4. **`OfficialCheckEvaluators`, a routing evaluator.** A second Check meant the
   composition root could no longer wire a single evaluator. It is a closed
   lookup by check id, not a plugin bus.

5. **Checkpoints 1, 2 and 3 landed in one commit.** They are not separately
   green: introducing a third Procedure step kind is exactly what breaks
   `core`'s exhaustive narrowing, and `core`'s new port is what the composition
   root needs an adapter for. Splitting them would have left the branch red
   between commits, which the loop forbids. The handoff's own "the branch is
   never red between commits" rule decided this.

6. **The byte-identical-ledger tests compare a normalized ledger.** The handoff
   asked to extend them over a Run containing an agent step. A Run's ledger was
   never byte-identical across two executions and could not be: the declared
   command takes a different number of milliseconds each time, and its TAP
   report embeds its own timings, so the report's content address and byte count
   move with it. That is execution, not presentation. The claim the contract
   actually makes — verbosity and capture change no required truth — is
   preserved by eliding exactly those two measured things and comparing
   everything else, including the agent answer and its own content address, byte
   for byte. A further test asserts that the normalization touched only the
   measured fields.

7. **The `.gitignore` change and the push state.** The handoff expected the
   `.env.*` ignore rule to be sitting uncommitted on `main`; it had already been
   committed as `4bdb739`. It also recorded that nothing had ever been pushed;
   in fact `origin/main` already carried `4bdb739`, including the un-scrubbed
   home directory path. The authorized push therefore added the increment branch
   and left `main` unchanged. The scrub caught up rather than pre-empted, which
   makes no practical difference: the recorded limit already accepted that the
   path stays inside `1000d7f` and `1962e96`, which are ancestors of `main`.

8. **Two `it` blocks were moved across package boundaries.** The assertion that
   the increment-2 definition files keep their bytes lives in
   `packages/runtime`, which owns those files, rather than in
   `packages/contracts` — a contracts test reading runtime's files would have
   run against the dependency direction.

9. **`pnpm test:e2e` failed once, transiently.** During one full chain run the
   Playwright Studio spec failed; the immediately following run of the same
   command passed, as did every later full chain. The cause was not identified
   and it did not recur. It is recorded here rather than left out.

Also observed, and reported rather than fixed: `pnpm test:e2e` **rewrites**
`docs/review/screenshots/*.png` on every run, so those tracked files show as
modified after any `pnpm verify`. They were restored to their committed bytes
before each commit on this branch so the commits stay about the increment.
Making the screenshot set a build output rather than tracked state is a decision
for a later increment.

## Consequences

### Positive

- The `agent` executor exists, is typed, and is bounded by contracts rather than
  by convention.
- Invariant 6 is applied to a model for the first time: completion follows the
  Check, not the actor's say-so.
- A prompt, a response, and a chain of thought have nowhere to be recorded, and
  a permanent test over this repository's own ledger says so.
- Increment 4 can choose who answers an `agent` step without reshaping anything.

### Costs and risks

- The grounding Check is a narrow guarantee. It verifies that every returned
  string is in the evidence; it says nothing about whether the answer is useful,
  complete, or correct. That limit must be stated wherever the Check is shown.
- The recorded adapter is convincing enough to be mistaken for a model. The
  catalog id, the CLI text, the demo narration, and this record all name the
  replay explicitly for exactly that reason.
- `est_tokens` is an estimate with no ground truth behind it until a real call
  exists.

## Review prompts

- Is "the step selects, it never authors" the right first constraint on an
  `agent` step, or does it defer the hard question rather than answering it?
- Is a grounding Check that only proves quotation useful on its own, or does it
  need a second Check about relevance before an `agent` step earns its place?
- Should `citations-empty` block a Case, as it does here, or fail the Run?
- Is the recorded-answers file a seam a second actor can genuinely fill, or does
  it quietly assume Continuity is the caller?

## What this increment does not demonstrate

Increment 3 invoked **no model**. No money was spent, no network call was
made, and no provider adapter exists. The answers its agent steps returned
were written by a human into `.continuity/recorded-answers.json` and
replayed by the catalog entry `recorded.no-model-invoked`: what this
increment demonstrates is the path an answer travels and the Check that
refuses to trust it, not a model's judgment. The grounding Check verifies
that every string an agent step returned appears verbatim in the evidence
it was given; it does not verify that the answer is useful, complete, or
correct. Increment 3 does not demonstrate: Context Packs, Context Recipes,
Areas, or any project-layer guidance (ADR-0007's pack taxonomy is out);
cost of any kind, derived or actual; escalation, retry, or `prior_run_id`;
any per-run human choice of model or effort — the choice lives in the
versioned Procedure and no override exists; the mutation-approval gate (no
mutating Run exists); the feedback loop and its guards (invariant 7); Run
resume; rescan and Project Profile diffs — only the accept branch of
invariant 8 is exercised; semantic scan suggestions; promotion or learning
at completion (ADR-0008); HTTP, SSE, MCP, or Studio-on-runtime; any Signal
adapter — ingress remains CLI-only and both self-hosting Signals were
submitted by hand; the SQLite read model; OTLP export; multi-writer
concurrency. Self-hosting remains the Observe stage only and runs the built
public bundle in place rather than an npm-installed artifact. ADR-0006
rung-2 promotion evidence is not claimed.
