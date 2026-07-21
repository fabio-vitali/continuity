# Continuity

Continuity is a local-first foundation that makes AI-assisted work on a codebase dependable over
time. It observes a project and its toolchain, turns signals into reviewable Cases, lets humans and
coding agents execute those Cases durably, verifies outcomes with proof, and proposes human-reviewed
maturation of the project's own guardrails — with no autonomous learning and no model memory.

> **Stage 0 review checkpoint** — this repository currently contains product and architecture
> drafts plus a fixture-driven Studio prototype. It does not contain a runtime engine, scanner,
> storage layer, adapter, or consumer application.

## The product in one minute

A test failure, repository drift, a human observation, or another source produces a **Signal**.
Continuity can correlate and deduplicate Signals, then propose a **Case**: the intended outcome,
scope, completion conditions, priority, relationships, Runs, Checks, Decisions, and feedback in one
reviewable object. A human approves mutating work by default. A durable **Run** follows a versioned
**Procedure**, and **Checks** attach proof before the Case can complete. Failed proof can create a
bounded feedback Signal, but never grants mutation authority by itself.

The repository name and future command are `continuity`; the product name is Continuity.

- [One-minute visual overview](docs/diagrams/overview.svg)
- [Product vision](docs/product/vision.md)
- [Concept model](docs/product/concept-model.md)
- [Target architecture](docs/architecture/target-architecture.md)
- [Review guide](docs/product/review-guide.md)

## Review the prototype

Requirements: Node.js 24 and Corepack.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite. Studio is a responsive, dark-mode prototype powered entirely by
typed fixtures in `packages/contracts`; every screen labels that fact. The main path starts with the
Tiny Orders checkout failure in **Inbox**, creates and reviews a Case, reaches a human mutation gate,
and opens the correlated Run Inspector.

The four editable diagrams are available together in the [diagram index](docs/diagrams/README.md):

1. [One-minute overview](docs/diagrams/overview.svg)
2. [Onboarding and binding](docs/diagrams/onboarding.svg)
3. [Universal runtime loop](docs/diagrams/runtime-loop.svg)
4. [Ownership and packaging](docs/diagrams/ownership.svg)

## Workspace

The Stage 0 workspace intentionally has only two projects:

```text
apps/studio/          Fixture-driven React/Vite product prototype
packages/contracts/   Prototype types, fixtures, and review-draft JSON Schemas
```

The documented target architecture stays coarse until implementation creates real cohesion. Nx
orchestrates repository development only; it will never be required in a consumer project.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm setup:browsers
pnpm test:e2e
```

`setup:browsers` is required once on a fresh machine before the Playwright path; it installs the
pinned Playwright release's Chromium build into the local user cache.

## Human control and local data

Triggers may capture, correlate, and propose work automatically; they do not inherit mutation
authority. Mutating Runs require human confirmation by default, and procedure or policy promotion
always retains a human floor. Product truth is recorded independently of display verbosity.
Operational telemetry is local-only by default, optional remote export is disabled, and diagnostic
bundles must be previewed and sanitized before sharing.

The substantive, model-neutral repository instructions live in the
[agent operating contract](docs/engineering/agent-operating-contract.md). `AGENTS.md` and
`CLAUDE.md` are thin pointers only.
