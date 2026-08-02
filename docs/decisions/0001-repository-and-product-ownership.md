# ADR-0001: Repository and Product Ownership

- Status: **Accepted** (status corrected 2026-07-25 by ADR-0017; implemented by
  increment 1, 2026-07-22 — the runtime that first gave `packages/`, `apps/`,
  and the consumer/evidence-repository boundary this record proposes actual
  bytes. Leaving this record a Stage 0 draft five increments after it was
  consumed is one of the defects the 2026-07-25 process-findings review found.)
- Date: 2026-07-20
- Scope: product source, consumer boundary, and evidence repositories

This record captured a direction for Stage 0 review and was accepted once the
first runtime increment implemented the repository and ownership boundary it
proposes.

## Context

Continuity must operate against many consumer repositories without becoming
part of those repositories. Earlier experiments and a complex consumer are
useful evidence, but copying their runtime, governance, or model-specific Skills
would couple the new product to historical and consumer-specific assumptions.

Ownership must remain obvious when product code, reviewed consumer binding,
project-specific policy, generated shims, and native application files meet.

## Proposed decision

The `continuity` repository is the sole home for product-owned implementation:

- public schemas and generated contract types;
- Case Engine, project mapping, Procedure/Check runtime, and storage code;
- stable CLI, local HTTP/OpenAPI, MCP, and adapter implementations;
- official reusable Procedures and Checks;
- Studio UI; and
- build, testing, packaging, and release machinery.

The product is distributed as versioned artifacts, initially an npm package
that exposes the `continuity` command. Product runtime code is never vendored
into a consumer.

A consumer repository owns:

- its native source, tests, documentation, CI, integrations, and commands; and
- project-specific Procedures, Checks, and policy deliberately authored for
  that project.

The consumer's `.continuity/` directory is a thin integration surface containing
only the reviewed Project Profile, project-owned Procedures/Checks/policy,
accepted portable ledger records, locks, and replaceable generated adapter
shims as required. Generated shims contain discovery and invocation wiring, not
backlog, audit, scheduling, policy, lifecycle, or recovery logic.

The `continuity-lab` and `nestfolio` repositories are read-only evidence. No
source, historical governance, migration state, Skills, or consumer-specific
policy is copied wholesale. Useful patterns must be restated as product
requirements and implemented independently in this repository.

## Ownership rules

- A model-specific adapter may call a stable product surface; it may not become
  the authoritative implementation of a product capability.
- A consumer may override or add project-owned Procedure, Check, and policy
  definitions only through explicit, versioned project configuration.
- Accepted portable records retain their product schema identity even while
  stored in the consumer's Git history.
- The Project Profile binds the product to consumer-owned commands and assets;
  it does not transfer their ownership.
- Product tests may create isolated copies of consumer fixtures, but never write
  into evidence repositories or a user's original consumer checkout.

## Consequences

### Positive

- Product upgrades and security fixes can be versioned and distributed once.
- Consumers remain recognizable native projects and can remove generated shims.
- Agent integrations stay model-neutral at the product boundary.
- Integration tests can expose accidental workspace or monorepo coupling.

### Costs and risks

- Portable schema compatibility and artifact installation need explicit tests.
- Generated files require clear ownership markers and safe regeneration.
- Project-owned definitions need provenance so reviewers can distinguish them
  from official product definitions.
- Git-portable records may conflict and will require deliberate locking and
  reconciliation semantics in a later design.

## Alternatives considered

- **Vendor the runtime into each consumer.** Rejected because it fragments
  upgrades, blurs ownership, and recreates historical coupling.
- **Put product behavior in agent Skills or hooks.** Rejected because it makes
  model-specific glue authoritative and undermines equivalent public surfaces.
- **Start by migrating the experimental repository.** Rejected because the old
  repository is evidence, not authority for the clean foundation.
- **Build around Nestfolio first.** Rejected because complex consumer policy
  would distort the general product boundary before simpler isolation is proven.

## Stage 0 boundary

Stage 0 documents and visualizes this ownership model. It does not package a
runtime, generate consumer shims, or create the Tiny Orders consumer.

## Review prompts

- Is every file category clearly owned when crossing the product/consumer
  boundary?
- Is the `.continuity/` surface thin enough to avoid a vendored product while
  still permitting reviewed project-specific behavior?
- Does any proposed generated shim appear to contain product logic?
