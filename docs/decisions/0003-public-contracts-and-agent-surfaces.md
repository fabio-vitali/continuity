# ADR-0003: Public Contracts and Agent Surfaces

- Status: **Accepted** (status corrected 2026-07-25 by ADR-0017; implemented by
  increment 4, 2026-07-24 — the canonical-schema/Ajv contracts existed since
  increment 1, and increment 4 (ADR-0012, the agent surface and the live path)
  is where the coding agent became a real external actor invoking a live
  channel through the CLI's stable surface. Leaving this record a Stage 0
  draft past that point is one of the defects the 2026-07-25 process-findings
  review found.)
- Date: 2026-07-20
- Scope: exchanged data, local interfaces, and model-neutral agent access

This proposal was accepted once increments 1 and 4 implemented its canonical
contracts and its agent model. It still does not authorize an MCP server or a
local HTTP API implementation — neither has shipped.

## Context

Humans, scripts, coding agents, UI, and future integrations need a common view
of Signals, Cases, Runs, Decisions, Checks, and explanations. TypeScript-only
types cannot define a language-neutral runtime boundary, and model-specific
transcripts or Skills cannot provide a durable product contract.

Equivalent surfaces must not evolve into independent implementations of the
Case lifecycle.

## Proposed decision

### Canonical contracts

- JSON Schema Draft 2020-12 is canonical for public persisted and exchanged
  data.
- TypeScript types are generated from or verified against canonical schemas;
  they are not the authority.
- Ajv validates runtime inputs at trust boundaries.
- Signals use a CloudEvents 1.0-compatible envelope with versioned Continuity
  data schemas.
- OpenAPI 3.1 describes the loopback HTTP API and reuses canonical schemas where
  practical.
- Contract identifiers, schema versions, compatibility expectations, and
  migration behavior are explicit.

Application commands and queries form the product capability boundary. Studio,
CLI, local HTTP, and MCP adapt to the same use cases and share authorization,
validation, idempotency, and transition semantics.

### Agent model

The coding agent is an external actor, never a Case Engine component or a
consumer-resident runtime.

- MCP is the first-class model-neutral tool/resource surface.
- CLI and local HTTP/OpenAPI are equivalent stable surfaces.
- Claude Code and Codex Skills/hooks are thin generated shims for discovery or
  invocation of product-owned Procedures.
- Shims contain no backlog, audit, scheduling, transition, policy, or recovery
  implementation.
- A coding agent receives the same sanitized structured Run explanation a human
  can inspect; model-specific transcript or prompt scraping is not a contract.

The inspection contract includes a Studio Run Inspector,
`continuity inspect run <run-id> --format json`, and read-only MCP resources or
tools over the same structured explanation. It exposes applicable correlation,
causation, versions, reason codes, steps, actions, effects, retries, typed
failures, Decisions, Checks, Proof, and timings through progressive disclosure.

### Extension boundary

Reusable behavior is expressed as versioned Procedures and Checks over a small
set of typed executors. This decision does not create a general arbitrary
plugin bus. New executor types are product API decisions with explicit contracts
and safety review.

## Consequences

### Positive

- Public behavior can be validated independently of TypeScript and the
  monorepo.
- Human and agent inspection can be tested for semantic equivalence.
- Model vendors remain replaceable and shims can be regenerated safely.
- CloudEvents and OpenAPI provide established envelope and API conventions.

### Costs and risks

- Schema/type generation and compatibility tests become required engineering
  work.
- OpenAPI, CLI, MCP, and Studio projections need contract tests to prevent
  semantic drift.
- Versioning Procedures, policies, schemas, and evidence references adds
  explicit metadata to records.
- “Equivalent” does not mean identical presentation; a normative structured
  explanation model must define the shared meaning.

## Alternatives considered

- **TypeScript interfaces as the public contract.** Rejected because they do
  not validate runtime payloads or support non-TypeScript consumers directly.
- **Model-specific Skills as the primary agent API.** Rejected because they
  couple product behavior to vendors and consumer-local files.
- **Scrape prompts and transcripts for explanation.** Rejected for privacy,
  instability, and failure to represent declared product decisions.
- **Independent business logic per surface.** Rejected because state semantics
  and authority would drift.
- **An unrestricted plugin API.** Rejected because it expands the safety and
  compatibility surface before typed executors are proven insufficient.

## Stage 0 boundary

Stage 0 may define minimal typed fixture contracts used by Studio. It does not
implement the local API, CLI runtime, MCP server, agent hooks, or arbitrary
external ingestion.

## Review prompts

- Does the structured explanation contain enough information for both humans
  and coding agents?
- Are stable capabilities equivalent without forcing identical UI and CLI
  presentation?
- Is any model-specific behavior becoming authoritative?
