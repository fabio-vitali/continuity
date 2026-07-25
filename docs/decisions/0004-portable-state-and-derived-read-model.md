# ADR-0004: Portable State Authority and Derived Read Model

- Status: **Accepted** (status corrected 2026-07-25 by ADR-0017; implemented by
  increment 1, 2026-07-22 — the reviewed Git-portable configuration, the
  immutable accepted-event ledger, and the rebuildable read model this record
  proposes were built there. Leaving this record a Stage 0 draft five
  increments after it was consumed is one of the defects the 2026-07-25
  process-findings review found.)
- Date: 2026-07-20
- Scope: authoritative state, projections, evidence, and failure semantics

This proposal defined a persistence contract and was accepted once the first
runtime increment implemented the ledger and read-model split it proposes.

## Context

Continuity needs durable, inspectable state that can travel with a local
project while still supporting responsive queries and UI. Making a local
database the only authority would weaken Git portability and review. Treating
every raw diagnostic payload as portable truth would create privacy, size, and
retention problems.

The product also needs an unambiguous answer when persistence and a requested
state transition disagree.

## Proposed decision

### Authoritative state

The authoritative state consists of:

1. reviewed, Git-portable project configuration, including the Project Profile
   and project-owned Procedures, Checks, and policy; and
2. an immutable, Git-portable ledger of accepted domain events.

Accepted records use canonical versioned schemas, stable identifiers, ordering
metadata, causation/correlation, and the Procedure/Check/policy versions
applicable to their event. A correction or reversal is a new accepted event;
historical records are not edited in place.

The Case Engine is the only transition authority. A transition is acknowledged
only after its required domain event is durably accepted. Failure to persist a
required event fails the transition closed. UI, adapters, hooks, executors, and
telemetry never update authority around this boundary.

### Derived read model

SQLite is a local projection and cache behind a storage port. It supports query,
filtering, Studio, and inspection performance, but is not product truth. It can
be rebuilt from accepted portable state, and loss of the database must not lose
an accepted Decision, Check, Proof reference, or transition.

The first implementation should use a mature driver such as `better-sqlite3`.
Reassess the Node built-in SQLite driver only when its stability, feature set,
and operational behavior are adequate. The driver remains hidden behind the
port.

Projection version and replay position are explicit. A projection that cannot
interpret an accepted schema version fails visibly rather than returning a
plausible partial state.

### Evidence and optional payloads

Accepted events store bounded facts, digests, and evidence references. Raw logs,
command output, source excerpts, and content-addressed evidence may remain
ignored and local until an explicit retention or export action includes them.

Required proof has an explicit availability/retention contract. Optional
payload expiry is visible in inspection and does not rewrite the historical
Check outcome. Export bundles are sanitized snapshots, not new authorities.

### Concurrency boundary

Portable append, atomicity, locking, conflict reconciliation, compaction, and
Git merge behavior require a focused design before concurrent writers are
supported. This ADR establishes no distributed consensus or multi-user model.
The initial implementation should prefer a single local writer and explicit
locks over implicit last-write-wins behavior.

## Consequences

### Positive

- Project truth remains inspectable and portable without a proprietary service.
- SQLite can evolve, be repaired, or be replaced without changing domain
  authority.
- Domain correctness has fail-closed persistence semantics.
- Large or sensitive diagnostic payloads can follow separate retention policy.

### Costs and risks

- Append-only portable records need schema evolution and Git conflict strategy.
- Rebuild performance and deterministic projection behavior require tests.
- References can outlive optional evidence payloads, so the UI must distinguish
  missing, expired, redacted, and corrupt evidence.
- Atomic coordination between filesystem records and effects requires careful
  idempotency and recovery design.

## Alternatives considered

- **SQLite as the sole authority.** Rejected because it weakens Git review,
  portability, and recovery from a local cache failure.
- **Git files as both truth and query engine.** Rejected because repeated UI and
  inspection queries need an efficient local projection.
- **Raw logs as the event ledger.** Rejected because operational output lacks
  canonical domain semantics and stable privacy guarantees.
- **Remote event store.** Rejected because local operation and inspection must
  not depend on a cloud service.
- **Rewrite records to reflect current state.** Rejected because it destroys the
  evidence trail needed for Decisions, causation, and verification.

## Stage 0 boundary

Fixture records may demonstrate the model and rebuildable projections in the
Studio UX. Do not implement the ledger, SQLite database, locks, migrations, or
replay in Stage 0.

## Review prompts

- Is the boundary between portable truth, derived state, and retained evidence
  understandable in inspection surfaces?
- Is fail-closed event acceptance the expected safety behavior?
- Which evidence must remain portable for a completed Case to remain credible?
