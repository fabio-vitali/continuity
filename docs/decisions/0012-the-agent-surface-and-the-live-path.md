# ADR-0012: Who Answers an Agent Step — the Surface, the Live Path, and the Fork Resolved

- Status: **Accepted** (2026-07-24; Fabio opened increment 5, which the
  development loop defines as approval of the increment-4 closing report)
- Date: 2026-07-24
- Scope: increment 4 — the answered fork (external coding agent by default,
  opt-in live Anthropic Messages path), the `continuity agent` surface, the
  live adapter and its credential rules, demo scenario E, the opt-in live
  test, the first externally answered self-hosted Case, and the schema
  evolution all of that requires

Increment 3 built the seam: an `agent` step whose answer arrives through
`ModelInvocationPort`, is validated against a closed schema, and is refused by
the grounding Check unless every returned string is in the evidence. It
deliberately did not choose who answers. This increment chooses, and makes
both answers real.

## Context

Two settled inputs from Fabio shaped the decision: at scale the default spend
is his Claude Max subscription, not the API key; and per-step model/effort
selection stays first-class. One hard fact sits underneath both: **a third
party cannot charge a Max subscription.** Continuity can only spend money it
is the caller of, which means enforcing a per-step model and billing to Max
are mutually exclusive — structural, not a choice.

## Decision

### D1. Both callers are product paths; the default is the external agent

- **Path B (default): the external coding agent answers through Continuity's
  own surface.** The agent — a Claude Code session, or any coding agent — is
  the caller of its own model, billed to its own subscription. Continuity
  records the answer with provenance and checks it. Continuity spends
  nothing.
- **Path A (opt-in): Continuity calls the Anthropic Messages API itself**,
  reading `ANTHROPIC_API_KEY` from the environment, billed to the API
  account, never to Max. This is the only path on which the Procedure's
  per-step model and effort are **enforced**, because enforcement requires
  being the caller.

Per-step selection therefore has two honest meanings and both are kept: under
A it **binds** — ADR-0007's cost lever, intact; under B it is a **recorded,
advisory request** — a quality lever the agent sees and may honor, never a
cost lever. This amends ADR-0007's cost story with exactly that split: on the
external path the marginal cost to the project is zero and the selection is
advisory; the cost dimension of per-step selection is real only where
Continuity is the caller.

**No dynamic fallback in either direction, ever.** Who answers a step is
declared in the versioned Procedure (D2) and never inferred from key
presence, agent presence, or answer absence. A missing answer fails the Run
closed (`agent-unavailable`) and never triggers a live call; a missing key
fails the Run closed and never falls back to the file.

**The interpretation, in so many words.** Fabio's instruction was "no agent
in the loop falls back to the API key". This increment reads that as
_explicit reviewed configuration_ — a Procedure version naming a live entry —
and not as automatic failover. That is the only reading consistent with "only
the opt-in test may spend the key" and with fail-closed auditability: an
automatic failover would spend money precisely when something had already
gone wrong, on nobody's explicit decision. If that reading is wrong, this is
the sentence to veto.

**The deadlock is designed out by sequencing.** Under B the protocol is
answer-before-Run: the agent obtains the step's brief, composes and submits
the answer through the CLI, and only then does anyone start the Run, which
replays the submission synchronously. Continuity never blocks waiting on a
live external actor, so Run resume stays deferred and no deadlock exists. A
stale submission fails the grounding Check honestly — the Check doing its
job, not a defect.

### D2. Who answers is declared in the catalog entry the Procedure names

The Model Catalog (schema 0.2.0, document 1.1.0) declares per entry how it is
answered — `answered_via`, one of three channels:

| Entry                        | Channel              | Meaning                                                                                                                                                                                                                                                                   |
| ---------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `recorded.no-model-invoked`  | `replay`             | The objective-keyed answers a human wrote; increment-3 semantics unchanged. `cost_relative: 0`.                                                                                                                                                                           |
| `external.agent-supplied`    | `agent-submission`   | A Case-bound submission an external coding agent made through the CLI; provenance required. `cost_relative: 0`, with the label carrying the honesty: no marginal cost to this project, billed to the answering agent's own subscription, model reported and not verified. |
| `anthropic.claude-haiku-4-5` | `anthropic-messages` | One live call, wire id `claude-haiku-4-5`, `cost_relative: 1`, `supported_efforts: ["low"]` only — the Messages API rejects the effort parameter on Haiku 4.5, and the catalog must not advertise what the adapter cannot map.                                            |
| `anthropic.claude-opus-4-8`  | `anthropic-messages` | One live call, wire id `claude-opus-4-8`, `cost_relative: 5` (input price ratio to Haiku), all five efforts mapped 1:1 with adaptive thinking.                                                                                                                            |

An absent `answered_via` means `replay` — which is what every 0.1.0 catalog
meant. `CatalogRoutedAnswerSource` dispatches on the declared channel alone;
core never parses or branches on an entry id (ADR-0007 neutrality holds, and
the increment-3 test that scans `core` for catalogued ids still proves it).

The agent step's `model` field keeps its meaning: it names **who answers**.
New and additive: when it names a channel entry, the step may declare an
advisory `requested` (a catalog model id and effort). It is recorded in the
execution, shown in the submission brief, and labeled advisory on every
surface. Load-time refusal covers both fields: an uncatalogued model or
unsupported effort in either is refused when the definitions load —
advisory means the answerer may ignore it, never that a definition may name
what this build does not ship.

`official.name-verifying-tests@1.1.0` ships: identical to 1.0.0 except the
agent step declares `model: external.agent-supplied` and
`requested: anthropic.claude-haiku-4-5 @ low`. **1.0.0 keeps its bytes and
its digest** — the committed ledger cites it and a test pins it.

A consumer chooses the live path by publishing a Procedure version naming a
live entry — a reviewed act, which is precisely ADR-0007's neutrality rule
and the human floor for spending. No profile field, no flag, no environment
inference. This repository publishes none, and a guard enforces that.

### D3. The agent surface is the CLI, and provenance is a labeled claim

Two subcommands under one command group — no new public noun; "agent" is
already the executor's name and the architecture's word for the external
actor:

- **`continuity agent brief <case> --procedure <id@version>`** — read-only,
  no lock. Prints the objective verbatim, the answer channel with its label,
  the advisory request labeled advisory, what the evidence will be (the
  declared test command; only assertion descriptions are compared), the
  closed answer shape including the empty blocking answer, and how to submit.
- **`continuity agent submit`** — validates the answer against the canonical
  `agent-answer` schema and the declared objective at submission time (fail
  fast, before any Run), stamps provenance (actor, self-reported model id,
  clock), and writes the entry into `.continuity/recorded-answers.json`
  under the single-writer lock. It refuses to overwrite an existing
  submission unless explicitly told to — overwriting consumer-owned input is
  never silent — and never writes a document its own schema refuses.

**Submissions are Case-bound.** Increment 3 keyed answers by objective alone,
which was safe while a human wrote each entry per need; a submission surface
makes it a defect — two Cases running the same Procedure share one objective
string, so one submission would silently answer both. The 0.2.0
`recorded-answers` schema keys submissions by Case id and then by objective;
a Run consumes a submission only for the Case it was bound to, and the
adapter never falls back to the objective-keyed `answers`, which keep their
increment-3 replay semantics for the recorded channel only.

Honesty rules, enforced in shape and text:

- **The reported model is a claim.** Continuity cannot verify what model an
  external agent ran. Every surface that shows it says "reported, not
  verified". Trust in the answer comes from the grounding Check, not from
  provenance.
- **Increment 3 stated "Continuity never writes this file." That statement
  changes here, explicitly.** The CLI now writes it — only under this
  explicit consumer-invoked command, only the `submissions` section, only
  inside `.continuity/`; the Observe boundary is untouched. A 0.1.0 file
  gains submissions only through this write, which also bumps its declared
  schema version while preserving its recorded answers as they are.
- **A submission is consumer input, not product truth.** It emits no ledger
  event. The Run that consumes it records what was used, as increment 3
  already does: the execution record gains optional `provenance` and
  `requested` fields.
- **Provenance display reads the ledger.** `run-explanation.schema.json` is
  unchanged; `inspect case` gained an `agent_answers` section whose labels
  travel with the data ("reported, not verified"; "advisory").

### D4. The live adapter, and how the credential is kept out of everything

`AnthropicMessagesSource` in `packages/runtime`: one bounded
`POST https://api.anthropic.com/v1/messages` through the platform's own
`fetch` — Node 24 ships it, so the bundled single-file ESM needs **no runtime
dependency**, which resolves the design brief's open question. The official
SDK is deliberately not taken: the published manifest declares zero
dependencies and a guard enforces that; this is one bounded request, and the
SDK would be the bundle's first runtime dependency for no capability used.

The request carries the step's objective and evidence slices as one user
message, `max_tokens: 1024` (the answer is at most five short strings), and a
provider-side `output_config.format` JSON-schema mirror of the canonical
answer shape — a convenience, while core's own validation before recording
remains the real gate. No retries, no streaming, no tools, no sampling
parameters. The effort maps 1:1 where the entry supports a selection; an
entry with a single supported effort has nothing to select and gets neither
`output_config.effort` nor `thinking` — which is exactly right for Haiku 4.5,
the one such live model, which rejects the parameter outright. Opus 4.8 gets
the declared effort with `thinking: {"type": "adaptive"}`.

**The response's model echo is verified.** A response answering as a
different model than the declared wire id is a distinct failure from an
absent answer, so it earned a distinct name: the new fail-closed reason
`model-mismatch` (pure widening of the reason-code enum), thrown as
`ModelMismatchError`, with the answer discarded unread.

**Structural discard holds.** The adapter parses the response into exactly
`{answer, usage}`; thinking blocks, stop reasons, and the rest of the payload
have no field to land in, and the prompt the adapter composes dies in the
adapter. `ModelInvocationResult` gained the optional `usage` field (input and
output token counts) — this increment's deliberate decision, per ADR-0011's
note that the field's absence was the decision then.

**Credential rules, layered — and masking alone is not enough; the
structural rule is primary:**

1. **Structural.** The key is read once, in a composition root
   (`compose()` in the CLI; the live test is the composition root of its own
   fixture), handed to the adapter as an opaque constructor value, and placed
   only in the request header. It enters no port type, no event, no evidence
   payload, no span attribute, no CLI output, no error message. Adapter
   errors are built from the HTTP status and the provider's own error
   type/message, passed through `sanitizeText` and bounded; request headers
   are never serialized into anything.
2. **Masking.** `sanitizeText`'s key-shaped masking stays as the second
   layer, and the adapter's failure-mode test drives every path (missing
   key, 401, refused connection, malformed body, model substitution) with an
   injected fetch and asserts no produced string contains the key — including
   a provider error message that deliberately embeds it.
3. **Guards.** No tracked env file; no key-shaped string in tracked files or
   committed records; `fetch(` permitted in exactly one named adapter file;
   nothing outside the two named composition roots reads
   `ANTHROPIC_API_KEY`. Each guard was proven against a deliberate violation
   before being trusted.

A missing key fails the Run closed with a message that explains without
echoing anything secret.

### D5. Cost is answered honestly, and no money figure enters the product

- No monetary figure exists anywhere in product truth, the explanation, or
  any CLI surface. `cost_relative` stays the catalog's relative price tag,
  labeled as such. A price table inside the product would go stale and make
  the product lie.
- Actual token usage is operational telemetry: two allowlisted span
  attribute keys, contract-tested like the rest of the allowlist, retained
  only under `diagnostic` capture. Never in the ledger — a schema test
  asserts a `usage` field on the execution record is refused — and never in
  the explanation. The keys are OpenTelemetry's own
  `gen_ai.usage.input_tokens` / `gen_ai.usage.output_tokens`: the durable
  contract says Continuity creates no aliases for attributes OpenTelemetry
  already describes, so the allowlist (now `continuity.semconv/0.2.0`)
  carries the standard names rather than a `continuity.*` synonym.
- The opt-in live test prints measured usage and a derived cost in its own
  output, labeled with the price source and date, and compares the composed
  context's `est_tokens` to the provider's `input_tokens` as a label-honesty
  check, not a gate.
- ADR-0007's derived-cost display ("shown before a mutation Decision")
  remains unbuilt: no mutating Run exists, so there is nothing to show it
  before. Stated, not built.
- **The product has no spend ceiling.** Spend is bounded per call — one
  bounded request per agent step, small `max_tokens` — not per Run or per
  day. A budget concept must exist before any unattended live deployment is
  real. That is a named open question for the increment-5 brief, alongside
  the relevance-Check question from D7 below.

### D6. `pnpm verify` stays hermetic — and the claim changes shape

Through increment 3 the chain was hermetic **by construction**: no code path
could reach the network. From this increment that claim is no longer
available, and pretending otherwise would be the exact over-claim this
repository exists to refuse. The stated claim is now **hermetic by reviewed
configuration plus guards**: every Procedure and fixture the chain touches
names a non-live catalog entry, a guard enforces it, and the adapter fails
closed without a key. All thirteen verification steps use replay adapters;
the live adapter is exercised by injected-fetch unit tests inside
`pnpm test`, and for real only by the opt-in live test, which is never part
of the chain — its vitest include pattern (`*.livetest.ts`) and the chain's
(`*.test.ts`) are disjoint by construction.

### D7. The trust limit, where it now bites

The grounding Check verifies quotation, not relevance or selection quality —
a stated limit since ADR-0011, but path B sharpens it: the answerer is now an
agent, and in this increment's self-hosted Case it is the same agent whose
work the Case verifies. An interested answerer can make the Check pass by
copying assertion descriptions without selecting anything. Three sentences
belong here because of that:

1. Agent steps exist only in non-mutating Procedures, so a gamed Check
   wrongly verifies a Case but moves nothing — invariant 3 is structural.
2. The human floor is the human who reads the Case, not the Check.
3. This increment's self-hosted Case is demonstrative: it proves the surface
   works, not that the selection is good.

Whether grounding needs a relevance Check beside it before agent steps carry
more weight is a named open question for the increment-5 brief, not something
this increment solves.

## What actually happened with the live calls

The live test was first invoked on 2026-07-24 with an unfunded API account,
and the Anthropic API refused the call before processing any token: HTTP
400, _"Your credit balance is too low to access the Anthropic API."_ That
refusal exercised the fail-closed path against the real provider: a
sanitized bounded reason, a Run failed closed with `agent-unavailable`, no
fallback, no key anywhere. Fabio then funded the account with $5 and asked
for the needed runs, which is the fresh reason the resume rule requires.
The funded attempts taught two facts the design session's checks had not
surfaced, each fixed mechanically and re-proven:

1. **The Messages API rejects `maxItems` in `output_config` schemas**
   (HTTP 400, unbilled). The provider-side mirror of the answer shape lost
   its size constraints; core's canonical validation before recording was
   always the real gate, exactly as D4 states.
2. **The API echoes the dated snapshot the requested alias resolved to**:
   requesting `claude-haiku-4-5` answers as `claude-haiku-4-5-20251001`.
   The strict-equality echo rule discarded that answer unread and failed the
   Run closed with `model-mismatch` — proving the check against the real
   provider, on a completion that was billed and thrown away. The rule's
   honest form accepts the declared wire id or a dated snapshot of it, and
   still fails closed on any other model; the unit test that previously used
   the dated echo as its mismatch case now uses a genuinely different model.

With both facts absorbed, `pnpm test:live` **passed end to end**, twice (the
second run only to persist the measurement a reporter had swallowed; the
test now also writes its report to a file when asked):

- outcome **verified**; grounding verdict **passed** (`check-passed`);
- the live model's own selection cited exactly the fixture's two real
  assertions — `orders outbox dispatches once`, `orders outbox rejects an
unknown message`;
- execution recorded `anthropic.claude-haiku-4-5` at `low`,
  `selected_by: "policy"`; usage captured to the result and mapped onto the
  `gen_ai.usage.*` span attributes; no record, log, or output contained the
  key.

**Measured usage per green call: 271 input tokens, 27 output tokens.
Derived cost: $0.000406** at $1/MTok in, $5/MTok out (Anthropic first-party
API pricing for Claude Haiku 4.5, checked 2026-07-23). Total spend across
every attempt of the increment — one unbilled 400, one billed-and-discarded
completion, two green runs — is roughly **$0.0012**, against the $0.10
abort ceiling. The `est_tokens` label-honesty comparison met ground truth:
the composed context estimated 38 tokens where the provider counted 271
(ratio 0.14) — the estimate covers only the composed slices, while the
provider counts the whole message including instructions and the schema
constraint. The label "an estimate, never multiplied by anything" is doing
exactly the work it was written for.

## Mechanical deviations from the implementation handoff

All were taken during implementation; none changes scope.

1. **Channel names.** `answered_via` (the handoff's suggested field name)
   declares one of `replay`, `agent-submission`, `anthropic-messages`. The
   handoff described two ways of answering (replay from the file, live
   call); the submission channel became a third named channel rather than a
   flag on replay, because "requires provenance and Case binding" is a
   different contract, and a name states it where a boolean would hide it.
2. **Shared definitions in `common`.** `answer_provenance` and
   `model_selection` live in `common.schema.json#/$defs` because two schemas
   each reference them; duplicating the shapes would have let them drift.
3. **The usage attributes carry OpenTelemetry's names.** The handoff said
   "new allowlisted semconv attribute keys"; the durable contract's no-alias
   rule decided their spelling (`gen_ai.usage.*`), and the allowlist version
   bumped to `continuity.semconv/0.2.0` with the architecture table and its
   contract test extended accordingly.
4. **The superseded catalog document was removed.** `model-catalog.1.1.0.json`
   replaces `model-catalog.1.0.0.json` rather than sitting beside it: the
   catalog is resolved without a version argument, nothing cites the old
   document's digest, and an unloadable tracked definition would be exactly
   the kind of placeholder the contract forbids.
5. **Two port-shape additions.** `ModelInvocationRequest` gained `caseId`
   (the submission adapter cannot honor Case binding without knowing the
   Case) and `ModelInvocationResult` gained optional `provenance` (the Run
   cannot record what it consumed without receiving it). Both are additive;
   every existing adapter ignores them.
6. **Guard 10 is structure-aware for Procedure definitions.** It flags a
   Procedure whose binding `model.catalog_id` is a live entry and
   deliberately exempts the advisory `requested` field — nothing enforces an
   advisory request, so it can make nothing live. The first full chain after
   1.1.0 shipped caught exactly this distinction, and the guard was
   re-proven against both violations after the rework.
7. **`model-mismatch` and `ModelMismatchError`.** The handoff left the
   choice between reusing `agent-unavailable` and widening; a provider
   answering as a different model is a distinct failure and got a distinct
   name (pure widening).
8. **The live test runs under vitest, not plain Node.** Node's native type
   stripping cannot follow the sources' `.js`-suffixed internal imports, so
   the live test is `tools/live-test/live-call.livetest.ts` under its own
   vitest config, and the credential guard allowlists that file as the
   second composition root. Along the way the one non-erasable TS construct
   in the production sources (a constructor parameter property in
   `BoundedStream`) became an explicit field, so plain-Node execution stays
   an option.
9. **A submission-store port.** Writing the consumer answers file from core
   required a port (`AnswerSubmissionStorePort`, read/write); the CLI's
   composition root implements it over the same file the replay channels
   read. Keeping the write in core keeps "no surface owns alternate business
   logic" true for MCP later.
10. **`inspect case` gained `agent_answers`.** The handoff said provenance
    display "goes to `inspect`"; the Case inspection is the surface that
    reads the ledger and is not schema-pinned, so it carries the display,
    labels included. `inspect run` still emits the unchanged
    `run-explanation` contract, and a test pins that the explanation carries
    no provenance.
11. **The Playwright transient recurred.** The same Studio e2e spec that
    ADR-0011 recorded as failing once transiently failed once during the
    checkpoint-0 chain and passed on re-run; every later full chain was
    green on the first attempt. Same signature (a scroll-position poll),
    still unexplained, recorded rather than left out.
12. **The self-host Signal was submitted twice.** The first submission
    succeeded but its output was consumed by a broken JSON filter, so the
    command was repeated and correctly deduplicated by fingerprint. Both
    facts are in the ledger, which is the point of having one.
13. **Two live-path facts arrived only from the real provider** (see "What
    actually happened"): the provider-side answer mirror carries no size
    constraints because the API rejects `maxItems`, and the model-echo rule
    accepts a dated snapshot of the declared wire id because that is what
    the API echoes for an alias. Both changes shipped with updated unit
    tests; the canonical answer validation and the substitution refusal are
    unchanged in meaning.
14. **The live test can persist its measurement.** Reporters were observed
    swallowing the console line that carries the measured usage, so the test
    also writes its report to the file named by `CONTINUITY_LIVE_REPORT`
    when set — never a tracked file, never a record.

## Consequences

### Positive

- The fork is answered without narrowing the future: both paths are real
  product paths behind one port, and switching who answers a step is a
  reviewed Procedure change, never a runtime surprise.
- The external coding agent — the architecture's named external actor — now
  answers through a public, briefed, provenance-stamped surface, and this
  repository's own ledger carries the first real externally answered Case.
- The credential has no path into any record, structurally, with tests and
  guards behind the claim.
- Per-step selection keeps both of its honest meanings, and every surface
  labels which one applies.

### Costs and risks

- **The product has no spend ceiling** (D5). Bounded per call is not a
  budget; unattended live deployment is not real until one exists.
- `est_tokens` under-counts real provider input by design (it measures the
  composed slices, not the whole message); on the tiny live fixture the
  ratio was 0.14. The label is honest, but any future reader tempted to
  derive cost from it now has a measured reason not to.
- The reported model is a claim and will stay one: the surface can label it,
  never verify it.
- The grounding Check's quotation-only guarantee is now load-bearing for an
  interested answerer (D7); the relevance question is open, on purpose.

## Review prompts

- Is "explicit reviewed configuration, never failover" the right reading of
  "no agent in the loop falls back to the API key" (D1)?
- Should the advisory `requested` field exist at all on the external path,
  or does an unenforced request invite misreading however labeled?
- Is Case-binding by Case id the right granularity, or should a submission
  bind to a Run attempt?
- Does the empty submission (a valid, blocking answer) need a distinct
  surface treatment beyond the brief's one sentence?

## What this increment does not demonstrate

Increment 4 made its live model calls only inside the opt-in live test —
one refused unbilled, one discarded by the echo check, two verified end to
end — for a total measured spend of roughly $0.0012; every other path
replays and spends nothing. It does not demonstrate: escalation, retry, or
`prior_run_id` (a
second catalogued model now exists, so the vocabulary is ready, but nothing
exercises escalation until a step exists whose failure warrants it); any
per-run or CLI override of model or effort — ADR-0011's D5 human floor
holds; monetary or derived cost display; Context Packs, Recipes, or Areas;
MCP server, HTTP, or SSE — the CLI is the agent surface this increment, and
MCP remains the named first-class future surface; Run resume; feedback
Signals or FeedbackGuard; promotion or learning; the SQLite read model;
OTLP export; Studio-on-runtime; mutating Runs; multi-writer concurrency;
Nestfolio; and automatic fallback between answer paths, which is not
deferred but refused. Self-hosting remains the Observe stage only and runs
the built public bundle in place. The grounding Check verifies quotation,
not relevance, selection quality, or correctness, and the reported model of
an externally supplied answer is a claim Continuity cannot verify.
