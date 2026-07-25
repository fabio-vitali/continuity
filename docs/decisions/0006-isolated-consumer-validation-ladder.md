# ADR-0006: Isolated Consumer Validation and Adoption Ladder

- Status: **Accepted** (status corrected 2026-07-25 by ADR-0017; implemented by
  increment 2, 2026-07-22 — `tools/harness/consumer-harness.mjs` first held
  this record's pack/isolate/install machinery, proven since on the ladder's
  further rungs (increments 6 and 7). Leaving this record a Stage 0 draft five
  increments after it was consumed is one of the defects the 2026-07-25
  process-findings review found.)
- Date: 2026-07-20
- Scope: consumer fixtures, integration isolation, and adoption sequence

This record defined future validation targets and was accepted once
increment 2 implemented self-hosting and the isolated packed-artifact harness.
Rung-2 public-distribution promotion evidence is not claimed, per ADR-0010.

## Context

Tests run directly inside the product workspace can pass while relying on
private packages, workspace resolution, Nx, or monorepo paths that a real
consumer will not have. Starting with the most complex known consumer can hide
product-boundary defects behind consumer-specific policy and domain complexity.

A progressive ladder is needed, but three examples cannot justify a universal
ecosystem claim.

## Proposed decision

Validate adoption in the following order, with an explicit promotion gate
between targets.

### 1. Example Consumer: Tiny Orders

Build a deliberately small external-style consumer fixture. Its source may live
under `examples/tiny-orders`, but product integration tests must:

1. copy it into a newly created temporary directory;
2. initialize a separate Git repository there;
3. pack Continuity into versioned installable artifacts;
4. install only those public artifacts in the copied consumer; and
5. run onboarding and integration paths without access to monorepo internals.

Tiny Orders must not use private `workspace:*` imports, depend on Nx, or reach
into product repository paths. The fixture should eventually include a small
React/Vite UI, Fastify API, SQLite data, an outbox/background action,
documentation, unit/integration/E2E tests, CI examples, and seeded drift and
failure scenarios.

Borrow general engineering patterns from Nestfolio only when useful. Do not
copy its domain, product architecture, policy, or runtime ownership.

Promotion evidence is a reviewed Project Profile plus one complete path from an
accepted Signal through a human-authorized Run to Checks and Proof, exercised
through installed public artifacts in the isolated copy.

### 2. Continuity self-hosting

Begin only after the Tiny Orders promotion evidence exists. Adopt in controlled
stages:

1. **Observe**: capture and inspect without proposing or executing changes.
2. **Guide**: propose reviewable Cases and Procedures without autonomous
   mutation.
3. **Controlled execution**: allow explicitly approved Runs within reviewed
   scope.

Self-hosting must use public distribution and the same thin `.continuity/`
surface as another consumer. Product operational failures may propose Signals
only after origin tracking, deduplication, rate limits, feedback-depth limits,
and a circuit breaker exist.

Promotion evidence is sustained use of the public path with understandable
Decisions, resumable Runs, reliable Checks/Proof, and bounded self-feedback.

### 3. Nestfolio

Integrate the high-complexity consumer last through public distribution and its
thin consumer surface. Do not restore a vendored Continuity runtime, copied
Skills, or consumer-owned product lifecycle logic.

Nestfolio validates scale and complexity after the product boundary works on a
small fixture and on Continuity itself. It does not redefine the product
architecture.

### Portability claim

These three targets show increasing maturity, not universal ecosystem
portability. Before claiming language neutrality, add small scanner and adapter
fixtures for at least one non-Node repository and run them through public
contracts and isolated installation.

## Isolation invariants

- Tests never mutate the fixture source template or evidence repositories.
- Every test consumer has a unique, explicit temporary directory and Git
  repository.
- Packed/published artifacts are the only product implementation visible to the
  consumer.
- The consumer's native package manager and commands remain consumer-owned.
- No environment fallback points at product source directories.
- Test reports identify the installed Continuity version and consumer fixture
  revision.
- Cleanup targets only the test-created directory and preserves failed fixtures
  when an explicit diagnostic policy requests it.

## Consequences

### Positive

- Integration tests reveal accidental monorepo and workspace coupling early.
- Product complexity grows only after a complete, reviewable path works.
- Self-hosting becomes evidence of product usability rather than a shortcut for
  designing around itself.
- Nestfolio remains a demanding validation target without becoming authority.

### Costs and risks

- Pack/install tests are slower than workspace-level tests.
- Separate Git setup, fixtures, and failure preservation need deterministic
  tooling.
- Tiny Orders must stay intentionally small while preserving enough realistic
  edges to test background actions, data, CI, and E2E feedback.
- Promotion criteria require qualitative review as well as passing automation.

## Alternatives considered

- **Test only through workspace imports.** Rejected because it cannot prove a
  distributable consumer boundary.
- **Self-host first.** Rejected because product-on-product coupling can conceal
  missing public contracts and unsafe feedback behavior.
- **Use Nestfolio as the first fixture.** Rejected because its complexity and
  historical state would dominate foundational decisions.
- **Claim portability after three TypeScript consumers.** Rejected because this
  does not exercise non-Node discovery or adapter assumptions.

## Stage 0 boundary

The Studio may use a clearly labeled Tiny Orders fixture scenario to test the
mental model. It is not the Tiny Orders consumer application and does not
satisfy any promotion gate. No self-hosting or evidence-repository integration
begins in Stage 0.

## Review prompts

- Does Tiny Orders contain enough realistic boundaries without becoming a
  second product?
- Is the evidence required to advance each adoption step explicit enough?
- What product claim, if any, is still broader than the proposed fixtures can
  support?
