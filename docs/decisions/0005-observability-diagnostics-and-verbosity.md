# ADR-0005: Observability, Diagnostics, and Verbosity

- Status: **Accepted** (status corrected 2026-07-25 by ADR-0017; implemented by
  increment 1, 2026-07-22 — the three-planes split, verbosity levels, and
  explanation surfaces this record proposes were built there. Leaving this
  record a Stage 0 draft five increments after it was consumed is one of the
  defects the 2026-07-25 process-findings review found.)
- Date: 2026-07-20
- Scope: product truth, telemetry, explanation, privacy, and feedback safety

This record defined the contract the first runtime increment had to satisfy
and was accepted once that increment implemented it. Real OTLP export and
Studio-on-runtime instrumentation remain unbuilt, as later phase sections
state.

## Context

Continuity must explain a durable Run to a human and a coding agent while
also diagnosing runtime health. Collapsing domain history, logs, model
transcripts, and UI detail into one “verbose mode” would make outcomes depend on
display settings, expose sensitive data, and leave unclear what is authoritative.

Because Checks and operational failures can produce new Signals, observation
also needs explicit protection from recursive self-trigger storms.

## Proposed decision

### Keep three planes distinct

1. **Product truth** contains immutable accepted events, Decisions, lifecycle
   transitions, declared effects, Checks, and Proof references. It is part of
   correctness. Failure to persist a required record fails the transition
   closed.
2. **Operational telemetry** contains correlated traces, structured logs,
   metrics, durations, retries, executor/tool/command boundaries, and typed
   failures. It explains runtime health. Loss, retention failure, or OTLP export
   failure does not change a Run outcome.
3. **Explanation and diagnostics** present a sanitized structured account of
   the inputs considered, versions applied, policy result and reason code,
   actions and effects, Decisions, evidence, causation, and correlation. This is
   derived from product truth plus permitted operational records.

Observability crosses all conceptual components. It is not an independent
workflow, state authority, or seventh service.

### Separate rendering from capture

Presentation verbosity has four levels:

- `quiet`: essential outcome and required action;
- `normal`: default lifecycle summary and relevant proof;
- `detailed`: steps, versions, decisions, retries, and timings; and
- `diagnostic`: all permitted structured diagnostic detail through progressive
  disclosure.

Optional telemetry capture has three policies:

- `minimal`: only required truth and essential operational health records;
- `standard`: default bounded operational records; and
- `diagnostic`: explicitly enabled, time-bounded additional records with expiry.

Changing presentation verbosity never changes execution behavior, captured
records, or required truth. Changing capture policy never removes required
truth and does not retroactively invent data.

### Use established instrumentation boundaries

Use OpenTelemetry APIs and semantic conventions for operational traces,
metrics, and structured-log correlation. Propagate W3C Trace Context-compatible
identifiers. Local collection and Run inspection work without an OpenTelemetry
Collector.

Define a small versioned Continuity semantic convention before adding runtime
instrumentation. It must specify allowlisted attributes, types, cardinality and
payload bounds, redaction classes, and applicable correlation fields:
`signal_id`, `case_id`, `run_id`, `step_id`, `procedure_id` and version,
`check_id`, `decision_id`, `trace_id`, plus causation/correlation IDs.

OTLP export is optional, local-only is the default, and remote export is disabled
by default. Export failure is operational telemetry and cannot determine a Run
result.

### Establish a privacy floor

Never request or store hidden chain-of-thought. Record structured inputs,
declared outcomes and reason codes, bounded tool calls and outputs, diffs,
policy evaluations, and evidence references.

Raw prompts, raw model responses, source contents, secrets, and PII are excluded
by default. Any exception requires an explicit redacted diagnostic policy with:

- purpose and capture allowlist;
- payload and cardinality limits;
- start time, expiry, and retention action;
- secret/PII and source-content redaction;
- a manifest of included, excluded, truncated, and redacted fields; and
- a sanitized preview before any export or sharing.

### Provide equivalent inspection surfaces

The Studio Run Inspector, `continuity inspect run <run-id> --format json`, and
read-only MCP resources/tools expose the same structured explanation model.
Presentation differs by surface, but identifiers, transitions, applied versions,
reason codes, effects, retries, failures, Checks, and Proof retain the same
meaning.

The inspector supports a timeline/waterfall and progressive disclosure down to
permitted raw structured records. Agent access never depends on model-specific
transcript scraping.

### Bound feedback from observation

Checks, integration/E2E adapters, and Continuity operational regressions may
emit feedback Signals with evidence references. Every such Signal retains
origin, causation, correlation, and feedback depth. Deduplication, rate limits,
maximum feedback depth, and a circuit breaker are mandatory before
self-observation can propose Signals at runtime.

Feedback enters the normal Inbox. It cannot directly execute, inherit mutation
authority, or bypass a Decision because its source Run was previously approved.

## Consequences

### Positive

- Domain outcomes remain stable across verbosity and telemetry settings.
- Humans and agents can inspect the same declared explanation locally.
- OpenTelemetry and W3C Trace Context provide standard correlation without
  making a Collector authoritative.
- Diagnostic sharing has an explicit, reviewable privacy boundary.
- Feedback improves the product without creating recursive autonomous mutation.

### Costs and risks

- Three planes require careful naming and tests to prevent accidental coupling.
- A useful allowlist and redaction policy needs ongoing maintenance.
- Equivalent inspection across Studio, CLI, and MCP requires contract fixtures.
- Circuit breakers and deduplication can suppress useful repeated feedback;
  suppression must itself be visible and explainable.

## Alternatives considered

- **Use logs as domain history.** Rejected because logs are optional operational
  output, not accepted product truth.
- **One verbosity flag controls capture and display.** Rejected because viewing
  preference must not alter execution evidence or privacy behavior implicitly.
- **Require a Collector or hosted backend.** Rejected because local inspection
  is a core product promise.
- **Store full prompts and transcripts.** Rejected because they are sensitive,
  model-specific, unstable, and not a substitute for structured decisions.
- **Let failed telemetry create work directly.** Rejected because it can create
  feedback storms and silently acquire mutation authority.

## Stage 0 boundary

Stage 0 fixtures must demonstrate correlation, verbosity invariance,
progressive disclosure, redaction, retention/expiry, sanitized bundle preview,
and feedback circuit breaking. They must not initialize OpenTelemetry, emit
OTLP, persist telemetry, capture model content, or implement feedback automation.

## Review prompts

- Can a reviewer always distinguish truth, health telemetry, and explanation?
- Does changing verbosity visibly preserve the same Run and proof?
- Is the diagnostic preview sufficient to decide whether sharing is safe?
- Is feedback suppression visible without becoming a competing workflow?
