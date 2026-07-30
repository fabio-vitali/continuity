# Continuity Product Vision

> Status: **Review Draft** for the Stage 0 foundation checkpoint. This document
> expresses the current product thesis; it is not immutable governance and must
> be revised after product review.

## In one sentence

Continuity is a local-first foundation that makes AI-assisted work on a codebase
dependable over time: it turns signals into reviewable work, runs durable
human-approved attempts verified by proof, and helps consolidate the project's own
reviewed patterns into enforceable guardrails that each change is steered to
respect — so quality holds as work spreads across many sessions and agents.

Maturation is the accumulation of human-ratified, neutral, digest-pinned,
Git-portable configuration, proposed for human review; cross-session and
cross-agent consistency comes from those portable reviewed artifacts, not from
model state. There is no autonomous learning and no model memory.

The product is named **Continuity**. The repository, package command, and CLI
are named **`continuity`**.

## The problem

Development work is fragmented across issue lists, agent sessions, terminal
history, test output, CI, audits, and undocumented project knowledge. Signals
are easy to lose, execution context is difficult to resume, and a claimed
result is often disconnected from the evidence that would establish it.

Continuity should make the complete path inspectable:

> Signal -> proposed Case -> Decision -> Run using a Procedure -> Checks and
> Proof -> completion or feedback -> a reviewed promotion or a learning Signal

It is not another autonomous task runner. Its value is a durable shared model
of intent, authority, execution, verification, and learning.

## Who it serves

- A maintainer who needs to understand what requires attention, decide what may
  change, and verify the outcome.
- A team member who needs to resume work without reconstructing its history.
- A coding agent acting as an external participant through stable public
  surfaces, with access to the same sanitized explanation as a human.
- A project owner onboarding or maintaining a consumer binding without
  surrendering ownership of the consumer repository.

The human and the coding agent are actors around Continuity. Neither is part
of the Case Engine, and model-specific behavior is not product truth.

## Small public vocabulary

- **Signal**: an observation from a human, agent, Git, tests, CI, an audit, a
  scheduler, or repository drift.
- **Case**: the primary product object and UI surface. It holds the intended
  outcome, scope, completion conditions, priority, relationships, current
  stage, Runs, Checks, Decisions, and feedback.
- **Run**: one durable, resumable execution attempt.
- **Procedure**: a reusable, versioned way to perform work.
- **Check**: a verification rule and its result, supported by proof.
- **Decision**: an explicit confirmation, rejection, exception, scope change,
  unsafe-action approval, or promotion boundary.
- **Project Profile**: the reviewed consumer binding created and maintained by
  onboarding and scanning.

Backlog is a view of proposed and ready Cases, not a second work engine. Audit
is a family of Procedures and Checks over the same Case lifecycle, not a
parallel subsystem.

## Product promises

### Human authority is visible

Signal capture, deduplication, correlation, and proposal creation may be
automatic. A trigger never receives mutation authority. Mutating Runs require
human confirmation by default. Policy-based auto-run is a later, explicit
opt-in, while Procedure and policy promotion always retain a human floor.

### Work is durable and explainable

A Run can be paused, interrupted, resumed, and inspected. Its explanation
connects the input, applicable policy and Procedure version, declared reason
codes, steps, effects, retries, typed failures, Decisions, Checks, and Proof.
It records structured facts, not hidden model reasoning.

### Verification defines completion

Completion is based on declared conditions and proof rather than a successful
command alone. Failed Checks can drive a retry, a sub-case, or a feedback
Signal, but cannot silently expand scope or authority. A verified completion may
in turn propose a human-reviewed promotion to the project's own guardrails; it
never applies one on its own.

### Onboarding creates a reviewed binding

The Project Mapper begins with deterministic scans and uses semantic
suggestions only after sourced facts. Facts expose source and confidence. The
wizard produces a reviewed Project Profile. Later rescans propose reviewable
diffs instead of silently rewriting configuration.

### Local operation is the default

Reviewed project configuration and accepted domain-event records are portable
through Git. Runtime inspection works locally. Optional remote telemetry export
is disabled by default and is never required to understand a Run.

### Product and consumer ownership stay separate

Continuity implementation is built and distributed from this repository. A
consumer keeps only a thin `.continuity/` surface for its binding, project-owned
extensions, portable accepted records, locks, and generated adapter shims. The
consumer continues to own its source, tests, documentation, CI, and commands.

## Product shape

Continuity is one modular local product with six conceptual components:

1. Project Mapper and Setup Wizard
2. Signal Gateway and Inbox
3. Case Engine
4. Procedure and Check Runtime
5. Local API, CLI, and Studio UI
6. State and evidence

Observability crosses all six components. It is not a seventh service. Product
truth, operational telemetry, and human/agent explanation remain distinct so
that display or export settings can never alter domain outcomes.

**These six are logical responsibilities, not packages and not nouns** (`C02`,
ADR-0041 D-C). Three lists in this repository count different things, and each is
correct within its kind: the **eight nouns** of
[`continuity-core-spec.md`](continuity-core-spec.md) §3 are the public
vocabulary, and the only one of the three that is a product contract; the **six
components** here are what the product must do, independent of how the code is
arranged; the **package layout** is where the code lives, and it is coarse on
purpose. None supersedes another, and
[`../architecture/current-architecture.md`](../architecture/current-architecture.md)
§1 maps each component to the packages that implement it today.

## Progressive validation

The product will earn confidence through three increasingly demanding targets:

1. **Example Consumer: Tiny Orders** validates public packaging, onboarding,
   one isolated Signal-to-verified-Case path, and realistic application edges.
2. **Continuity self-hosting** begins only after that path works, first in
   Observe mode, then Guide mode, then controlled execution.
3. **Nestfolio** validates a complex consumer through the same public
   distribution and thin consumer surface.

These targets demonstrate increasing maturity, not universal ecosystem
portability. Language-neutral claims require additional scanner and adapter
fixtures for at least one non-Node repository.

## Stage 0 outcome

Stage 0 exists to make the product understandable and reviewable before runtime
implementation. It delivers the vision, concept model, target architecture,
decision drafts, four diagrams, and a fixture-driven Studio prototype.

Stage 0 deliberately does **not** implement the Case Engine, scanner, storage,
instrumentation, export, MCP server, hooks, adapters, or an actual consumer.
Prototype interactions and diagnostics are fixture data, not claims of working
runtime behavior.

**Status note added at increment 23 (ADR-0031), revised at increment 25
(ADR-0033).** The Stage-0 Studio prototype named above no longer exists: it and
its whole fixture domain model were deleted, and Studio was rebuilt over the
runtime as a page `continuity studio` writes from the project's real records.
Since increment 25 `continuity studio --serve` also serves that page from a
foreground command, and the page has **one** control: it records the Decision
that accepts a Case, through the same application command the CLI calls. It
starts no Run, grants no permission to publish, and accepts no artefact. The
paragraph above is kept as the historical record of what Stage 0 delivered, not
as a description of the repository today.

## Review standard

This foundation is successful when a reviewer can:

- explain the product and its primary Case without learning internal
  architecture;
- locate every human authority boundary;
- follow a Signal through proof or feedback;
- understand what Continuity owns and what the consumer owns;
- inspect one Run sufficiently as either a human or coding agent; and
- change presentation verbosity without changing the Run or its durable truth.

The next product operation after Stage 0 was review of the diagrams and the
Studio prototype; the runtime foundation began after it and has run ever since.
**The count of increments that have shipped is deliberately not stated here**: a
running total in prose is a claim nobody keeps true, and this sentence carried a
number that was seven increments stale. What has shipped, in order and with the
decision each one recorded, is
[`../decisions/README.md`](../decisions/README.md), which is maintained.
Reviewing Studio now means reviewing real records — see
[`review-guide.md`](review-guide.md).
