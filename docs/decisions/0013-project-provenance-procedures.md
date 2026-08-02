# ADR-0013: The Consumer's Own Procedure — Project Provenance, the Acceptance Decision, and the Rung to the Live Path

- Status: **Accepted** (2026-07-24, Fabio approved the increment-5 completion report)
- Date: 2026-07-24
- Scope: increment 5 — project-provenance Procedure definitions, the
  `continuity procedure accept` review gate, the digest-pinned load rule, the
  guard rework that follows, and the one live spend that proves the
  consumer-reachable path.
- Supersedes nothing. Extends ADR-0007 (per-step execution), ADR-0011 (the
  first agent step, and its D5/D6 rules), and ADR-0012 (who answers an agent
  step, and the live path).

## Context

ADR-0012 D2 says a consumer chooses the live path "by publishing a Procedure
version that names a live entry". That sentence was not true of the product
that shipped it. Only product definitions loaded — `OfficialDefinitionSource`
read bundled imports and nothing else — so no consumer could publish a
Procedure at all, live-bound or otherwise. The fork was real in principle and
unreachable in practice.

Increment 5 builds the missing rung, and then proves the whole climb once: a
real consumer accepts a live-bound Procedure of its own and a Run verifies
against the real API, end to end, through the product.

## Decision

### D1. A project Procedure is a committed file, and acceptance is what gives it authority

A project-provenance Procedure definition is a consumer-owned file under
`.continuity/procedures/`, named `<id>.<version>.procedure.json`. It is
Git-portable reviewed configuration, exactly like the profile.

**Continuity never writes a definition file** — not on acceptance, not ever.
The only thing acceptance writes is the ledger. A consumer test asserts the
accepted file is byte-identical to what the consumer wrote.

**A file has no authority by presence.** A definition arriving is like a
Signal arriving, and arrival never grants authority (invariant 3, read one
level up). The consumer runs:

```sh
continuity procedure accept <path> --reason <code>
```

which validates the file against the canonical `procedure-definition` schema,
resolves every step's model **and** advisory request against the shipped
catalog, refuses everything in the closed set below, takes the digest over the
canonical serialization, and records product truth: a `decision.recorded`
plus a `procedure.accepted` — the exact shape of the profile-acceptance pair
at ledger `seq` 1–2.

**The load rule.** The definition source loads a project Procedure only when
the file's digest equals the accepted digest for that id@version. The closed
refusal set, each proven by a test that commits the violation deliberately:

| Refusal                                         | Why it is closed rather than gated                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------- |
| not accepted                                    | arrival grants nothing; the message names the accept command                    |
| drifted since acceptance (digest mismatch)      | what was reviewed is what runs                                                  |
| `mutating: true`                                | no mutation-approval gate exists, so invariant 4 is held structurally           |
| provenance other than `project`                 | a product definition ships with the build; a consumer cannot claim to be one    |
| id outside the `project.` namespace             | `official.*` is reserved by construction, not by lookup — collision impossible  |
| contents disagreeing with the filename          | otherwise one accepted digest could stand behind a different definition         |
| a model or advisory request the catalog lacks   | ADR-0011's load-time rule, applied at accept time so the consumer fails fast    |
| a check step naming a Check the product lacks   | evaluator code is product-owned (see D3)                                        |
| offered from a path its identity does not imply | acceptance would pin a digest at a location no Run will look in (surface-level) |

**Re-acceptance.** The same id@version with the same digest is a friendly
no-op. With a different digest it is **refused**: a changed definition is a
new version, never a rewrite — ADR-0011's D6 immutability rule and invariant
8's "never silently rewrite accepted configuration", read from the
definition's side. Fixing drift means restoring the bytes or bumping the
version and accepting anew.

**Revocation is not built.** To stop using a definition the consumer removes
the file; the acceptance record stays in the immutable ledger, and a removed
file simply no longer loads. A revocation event, and the question of what an
un-acceptance would mean for Runs already recorded against it, are deferred.

**Composition.** Product and project definitions resolve through the same
`DefinitionSourcePort`. `run start`, `agent brief`, and `agent submit` reach a
project Procedure through no code path of their own.

### D2. Project Checks stay shut, deliberately

A project Procedure may contain command steps against reviewed profile
commands, agent steps naming any catalogued channel — including a live entry;
that is the point — and check steps referencing **product-shipped Checks
only**.

Project-provenance _Check_ definitions are not built. Evaluator code is
product-owned, so a project Check could only rebind an existing evaluator:
surface without power. **Entry condition:** the first Check whose evaluation
is genuinely declarative — expressible in reviewed configuration rather than
in code — is the one that makes a project Check worth having.

### D3. Additive schema evolution, under ADR-0011's D6 rule

Every instance already committed keeps its bytes, its digest, and its
validity. Every widened schema carries the both-versions-accepted /
unknown-version-refused contract test.

- **New event `procedure.accepted`**: procedure id, version, provenance,
  digest, decision id, accepted-at. Its `provenance` admits only `project`.
- The envelope's `type` enum gains that value, its `oneOf` its branch, and
  `schema_version` widens to accept `0.3.0`, which every newly written event
  now declares. The ledger here now carries all three versions.
- The **Decision** schema gains the `procedure-acceptance` kind and the
  `procedure-definition` target type. Widening two enums is additive; both
  kinds already committed stay valid.
- **`procedure-definition` needed no change.** It already declared
  `provenance: ["product", "project"]` and a three-value `schema_version`
  enum. The rung was anticipated.
- **`run-explanation.schema.json` is unchanged**, as the handoff required.

### D4. The proof, hermetic and live

**Hermetic, in the verification chain, spending nothing.** The consumer test
walks the whole rung in an isolated project through the packed binary: a Run
refused before acceptance; acceptance pinning a digest through a
procedure-acceptance Decision; re-acceptance of identical bytes changing
nothing; the brief naming the definition consumer-owned with its acceptance
date; a Run verified; `inspect case` labelling provenance; an edited file
refusing to load and naming the drift; and the mutating, namespace, and
uncatalogued-model refusals at acceptance.

The **live fail-closed proof** is hermetic too: a live-bound project
Procedure generated at test time, accepted in the temp consumer, whose Run
without a credential fails closed, names the missing credential, falls back to
nothing, and leaks no key-shaped string into portable truth.

**Demo scenario F** narrates the same rung over Tiny Orders, free: the file
arriving and being refused, a person accepting it, the demo script playing the
external coding agent **and saying so**, the Run verifying, and the edit that
makes the next load refuse.

**The self-hosted Case.** This repository committed
`.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json`,
accepted it through the CLI, opened Case `case-e07f941d08b6`, and the
implementation session answered it through `agent brief` / `agent submit` —
running the declared command, reading the real report, selecting for itself,
and reporting its true model id as a claim. The Run verified.

That Case is **demonstrative**. It proves the rung carries weight — that a
consumer-owned Procedure reaches the Run path, the brief, the submission
surface, and the grounding Check. It does not prove the selection is good.
ADR-0012's D7 sentences hold unchanged: the grounding Check verifies
quotation only, and the reported model is a claim Continuity cannot verify.

**The live proof, run once (2026-07-24).** `pnpm test:live` now proves the
consumer-reachable path rather than the adapter alone: the packed CLI in a
throwaway project, a live-bound Procedure that project published and accepted
itself, one Run on `anthropic.claude-haiku-4-5 @ low`.

```text
outcome: verified; grounding verdict: passed (check-passed)
cited: ["orders outbox dispatches once", "orders outbox rejects an unknown message"]
usage: input_tokens=305 output_tokens=27
derived cost: $0.000440 at $1/MTok in, $5/MTok out
  (Anthropic first-party API pricing for Claude Haiku 4.5, checked 2026-07-23)
est_tokens (composed slices only): 78; provider input_tokens: 305; ratio 0.26
```

Well under the $0.10 abort ceiling. Increment 4 spent about $0.0012; this
increment spends $0.000440, for roughly $0.0016 of Fabio's $5 in total.

The provider's token counts are read from the diagnostic span capture, from
outside the product. That is the honest place for them: portable truth carries
no usage at all, and the test asserts the ledger contains neither `usage` nor
`gen_ai`.

### D5. This opens the live path to consumers, and this repository publishes none

A consumer may commit and accept a live-bound project Procedure. No tracked
file of this repository names a live catalog entry in a **binding** position,
including under `.continuity/procedures/`, and guard 10 enforces exactly that.
The advisory `requested` subtree stays exempt: nothing enforces it, so it can
make nothing live — this repository's own project Procedure carries such a
request, and it changed nothing.

`.continuity/procedures/` joined the committed-records list, so the three
content rules — no evidence-repository path, no absolute workspace path, no
key-shaped string — cover it. Each reworked guard was proven against a
deliberate violation before being trusted.

### D6. The three nuisances, ended

- **Review screenshots become build output.** `docs/review/screenshots/*.png`
  are untracked and git-ignored; `pnpm test:e2e` still produces them locally.
  They were rewritten by every verification run, so every checkpoint of three
  increments carried a restore-before-commit step. No document links them.
- **The flaky scroll poll can no longer fail the chain.** Smooth scrolling is
  disabled at page load and the reset is written through the document, the
  body, and the window; and screenshot capture is decoupled from the
  behavioural assertions, so a capture hiccup records an annotation instead of
  failing a green product over a PNG (ADR-0011 dev. 9, ADR-0012 dev. 11).
- **`est_tokens` gained its honest caveat** wherever the label is shown: the
  estimate covers the composed slices only, and a provider counting the whole
  message reports more. No second term and no ratio in product text — a
  measured ratio goes stale like a price table, which is why the two measured
  values (0.14 in increment 4, 0.26 here) live in dated ADRs and nowhere else.

### D7. Five deferrals, with named entry conditions

These are decisions, not omissions.

1. **No relevance Check beside grounding — deliberately.** A deterministic
   relevance heuristic that could verify selection would make the agent step
   redundant: the code would simply select. A model-judged relevance Check
   would use the untrusted mechanism to establish trust. Both are dishonest,
   so neither is built. The guarantee stays ADR-0012 D7's: agent steps exist
   only in non-mutating Procedures, and the human floor is the human who reads
   the Case. **Tripwire:** before any agent-step output crosses out of the Run
   record into anything else — a Check parameter, a completion condition, a
   Signal, a profile fact, a promotion — a trust upgrade beyond quotation must
   exist. Until then the Check's narrowness is load-bearing and is labeled.
2. **The spend budget is deferred with the unattended question, and its shape
   is recorded now.** No unattended consumer exists (see 5), every Run is
   human-started, and per-Run spend is already bounded by the reviewed
   Procedure's step list times one bounded call: a budget today would restate
   what review already declares. When it becomes real it is reviewed
   configuration (Profile or Procedure), denominated in calls or tokens and
   **never in currency** (ADR-0012 D5 holds), enforced fail-closed before the
   call, never after. **Tripwire: no unattended entry point — scheduler,
   watcher, signal-driven auto-run — may be built before the budget exists.**
3. **Escalation stays shut, and the rung just built is its manual form.** A
   consumer who wants more power accepts the next version of their own
   Procedure binding a stronger model and starts a new Run — the human floor
   working as designed, now actually expressible. The formal vocabulary
   (`escalated`, `prior_run_id`) enters only when failures carry attribution
   (ADR-0007's deferred `attributedTo`): until the product can distinguish
   "failed for want of power" from "failed for want of grounding",
   policy-shaped escalation would be a guess wearing a uniform.
4. **MCP stays the named first-class future surface; this increment does not
   open it.** Nothing structural is missing — the commands and ports exist,
   and every surface invokes the same application layer — so this is
   sequencing, not readiness: the tool surface MCP exposes should be composed
   once, after the Procedure rung exists, not twice.
5. **No unattended consumer exists.** Nothing runs Continuity without a human
   at the keyboard. Every Signal and every Run in every ledger was started by
   hand, and the only consumers are this repository, the Tiny Orders fixtures,
   and temp-dir test consumers. Budget, failover, and resume stay theoretical
   together, on purpose.

## Mechanical deviations from the implementation handoff

The handoff's design outcomes were binding; mechanical detail was the
implementation session's. These are the deviations worth recording.

1. **`inspect run` does not show provenance; `inspect case` does.** The
   handoff listed "`inspect case` / `inspect run` displays" among the surfaces
   that should label provenance, while D2 and the prohibitions both required
   `run-explanation.schema.json` to stay unchanged. That schema is closed at
   every level, including its `procedure` object, so provenance cannot enter
   the explanation without changing it. It was not a design conflict, because
   it was avoidable: `inspect case` gained a `procedures` array carrying id,
   version, pinned digest, provenance, provenance note, acceptance date, and
   acceptance Decision id. The agent brief and the Run's own CLI output also
   name provenance.
2. **`--help` labels provenance by category rather than listing accepted
   definitions.** `--help` prints before a project root is resolved, so a
   dynamic listing of the consumer's accepted definitions would have meant
   composing ports to print help. The help text instead separates
   "Procedures — product-shipped" from "Procedures — your own", explains the
   namespace, the acceptance gate, and the digest pin, and points at `inspect
case` for a definition's provenance and acceptance date.
3. **One refusal is the surface's, not the domain's.** A definition offered
   from a path its own id and version do not imply is refused by the CLI
   before anything is recorded. The domain layer holds no paths, and pinning a
   digest at a location no Run will ever look in is a surface-level mistake
   worth catching at the surface.
4. **The acceptance validator is injected rather than imported.** `core`
   declares `ProjectProcedureValidator` and receives it; `packages/runtime`
   owns the rules and applies them at both accept time and load time. The
   domain stays free of the runtime's definition machinery, and there is
   exactly one copy of the rules.
5. **The fail-closed proof blanks the credential rather than deleting it.**
   The consumer harness merges its environment overrides _over_ `process.env`,
   so removing the variable from a copy would not have removed it from the
   child: on a machine with a key, the proof would have silently proved
   nothing. It sets `ANTHROPIC_API_KEY=''`, which the composition root reads
   as "no credential", and the proof was re-run with a key present to confirm
   it still holds.
6. **`CURRENT_EVENT_SCHEMA_VERSION` moved to `0.3.0`.** The handoff required
   the envelope to accept `0.3.0`; making new events declare it is the
   ADR-0009/0011 pattern and keeps "the version this build writes" a single
   constant.
7. **The self-hosting test grew a third portable category.** Every committed
   project Procedure must be schema-valid, non-mutating, named after itself,
   inside the `project.` namespace, and still hash to the digest its
   acceptance recorded. Drift in this repository's own definition is now a
   failing test rather than a surprise at the next Run.

## Consequences

### Positive

- ADR-0012 D2's sentence is now true: a consumer can publish a Procedure
  version, and therefore can choose the live path. The claim and the code
  agree.
- The review gate is a Decision, which is the product's existing vocabulary
  for human authority. No new concept was introduced to carry it.
- Digest pinning makes "what was reviewed is what runs" a mechanical fact
  rather than a convention, and the drift refusal names what happened and what
  to do about it.
- The namespace split makes collision between product and project definitions
  impossible by construction, so shipping a new `official.*` Procedure can
  never break a consumer's own.
- `pnpm verify` and `git status` are quiet again: the chain no longer rewrites
  six tracked binaries per run, and a screenshot hiccup cannot redden it.

### Costs and risks

- The definition source reads and projects the ledger on every project
  Procedure load. That is one extra read per command in exchange for never
  caching an acceptance; if it ever matters, it is a memoization away.
- A consumer who edits an accepted definition gets a refusal rather than a
  diff. That is the intended severity, but a `procedure diff` command would
  make the recovery path kinder.
- Nothing revokes an acceptance. Removing the file is enough today because
  there is one consumer per repository and no unattended runner; both
  assumptions are recorded rather than relied on silently.
- The self-hosted Case is answered by the same session that wrote the code it
  runs on. That is honest about what it proves — the rung, not the selection —
  but it is not an independent check.

## Review prompts

- Is the acceptance Decision the right gate, or should a project Procedure
  also require the Case that uses it to name it explicitly?
- Should a drifted definition ever be diffable through the product, or is
  "restore the bytes or bump the version" the whole of the intended answer?
- Is `project.` the right namespace marker, or should the directory alone
  carry provenance?

## What this increment does not demonstrate

Increment 5 makes exactly one live model call, inside the opt-in live test;
every other path replays and spends nothing. It does not demonstrate the
mutation-approval gate, the feedback loop and its guards (invariant 7), Run
resume, rescan and Project Profile diffs, semantic scan suggestions, Context
Packs or Areas, escalation or retry, promotion or learning (ADR-0008),
HTTP/SSE/MCP/Studio-on-runtime, the SQLite read model, OTLP export, or
multi-writer concurrency. Project-provenance **Check** definitions and
revocation of an accepted definition are deliberately absent (D2, D1).

The grounding Check still verifies quotation only — not relevance, selection
quality, or correctness — and the reported model of an externally supplied
answer is a claim Continuity cannot verify; trust in the answer comes from the
grounding Check, not from provenance. Both limits are stated on every surface
that shows them.

**No unattended consumer exists.** Every Signal and every Run in every ledger
was started by a human at a keyboard.
