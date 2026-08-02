# ADR-0002: pnpm/Nx Monorepo and Modular Monolith

- Status: **Accepted** (status corrected 2026-07-25 by ADR-0017; implemented by
  increment 1, 2026-07-22 — the pnpm workspace, Nx orchestration, and the
  modular-monolith package boundaries this record proposes were built there.
  Leaving this record a Stage 0 draft five increments after it was consumed is
  one of the defects the 2026-07-25 process-findings review found.)
- Date: 2026-07-20
- Scope: repository organization, runtime topology, and dependency direction

This record captured a target direction and was accepted once the first
runtime increment implemented the workspace and package boundaries it
proposes.

## Context

Continuity needs several clear responsibilities and multiple public surfaces,
but it is a local product with one lifecycle authority. Deploying those
responsibilities independently would add coordination and failure modes without
solving a Stage 0 or initial runtime need. Conversely, an undifferentiated
package would make boundary erosion difficult to detect.

The consumer must not inherit the product repository's build orchestrator or
workspace layout.

## Proposed decision

Use one Git monorepo with:

- pnpm workspaces for dependency installation and package linking;
- Nx for development/build orchestration, caching, and dependency constraints;
- Node.js 24 LTS, strict TypeScript, and ESM; and
- exact dependency versions recorded in the lockfile.

Implement the product as a modular monolith. One local process may expose the
CLI command implementation, loopback HTTP/OpenAPI API, SSE updates, and built
Studio assets. Studio, CLI, HTTP, and later MCP invoke the same application
commands and queries rather than owning separate workflow logic.

Keep physical packages coarse and create them only when they contain working
code for the current increment. The target responsibilities are:

- `contracts`: canonical JSON Schemas and generated types;
- `core`: domain model, application commands, ports, and Case Engine;
- `project`: mapping, onboarding, and Project Profile;
- `runtime`: Procedures, Checks, and typed executors;
- `storage`: portable ledger and derived read model;
- `adapters`: MCP, agents, Git, tests, and CI; and
- apps as composition roots, initially `studio` and later `continuity`.

Dependency direction points inward:

1. contracts depend on no application or infrastructure package;
2. core depends on contracts and declares ports;
3. capability modules depend on contracts/core abstractions;
4. storage and adapters implement ports; and
5. apps compose public package entry points.

No package imports an app. Nx tags and lint rules enforce direction as packages
are introduced. Empty packages are not scaffolded merely to mirror the target
diagram.

Nx is a repository development tool only. Published artifacts must contain
everything the runtime requires. Consumer projects must not need Nx, import
private packages through `workspace:*`, or reach into monorepo paths.

## Consequences

### Positive

- A single-process runtime preserves simple local operation and transaction
  reasoning.
- Explicit module boundaries keep the Case Engine independent of UI and
  infrastructure.
- Shared contracts and tests reduce drift across surfaces.
- pnpm and Nx provide reproducible orchestration without becoming consumer
  dependencies.

### Costs and risks

- Package boundaries require active enforcement to avoid cyclic dependencies.
- The composition root must keep surface-specific code out of core.
- Nx configuration has maintenance cost and should remain proportional to the
  small project count.
- A single process needs careful isolation of slow executor work in later
  increments, without assuming microservices are the answer.

## Alternatives considered

- **Microservices or a local service mesh.** Rejected because it introduces
  deployment, consistency, networking, and observability complexity before it
  is justified.
- **Polyrepo by component.** Rejected because coupled contract evolution and
  early-stage product iteration benefit from atomic review and testing.
- **One undifferentiated package.** Rejected because lifecycle, infrastructure,
  UI, and adapters need enforceable dependency direction.
- **Require Nx in consumers.** Rejected because orchestration is an internal
  development concern and violates consumer isolation.

## Stage 0 boundary

Only projects containing Stage 0 artifacts should exist: the fixture-driven
Studio and its minimal contracts dependency. The runtime app and target packages
must wait until their implementation increment.

## Review prompts

- Does one local process fit the expected installation and control model?
- Are package boundaries coarse enough to stay understandable?
- Is any build-tool concern leaking across the consumer boundary?
