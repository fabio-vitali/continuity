# Continuity

Continuity is a local-first foundation that makes AI-assisted work on a codebase dependable over
time. It observes a project and its toolchain, turns signals into reviewable Cases, lets humans and
coding agents execute those Cases durably, verifies outcomes with proof, and proposes human-reviewed
maturation of the project's own guardrails — with no autonomous learning and no model memory.

> **Runtime increment 1 — Observe mode.** The first executable slice is implemented: onboarding, one
> complete path from an accepted Signal to a verified Case, and the isolated consumer ladder against
> the Tiny Orders fixture. Its headline deliverable is a safety property, not a feature set —
> **Continuity writes nothing outside `.continuity/`** — asserted by `git status` inside an isolated
> consumer copy. There is still no `agent` step, no model invocation, no feedback loop, no Run
> resume, no rescan, no HTTP/SSE/MCP surface, and no SQLite read model. Studio remains a Stage 0
> fixture prototype and is not wired to the runtime. See
> [ADR-0009](docs/decisions/0009-first-runtime-increment-and-observe-boundary.md).
>
> **Runtime increment 2 — self-hosting Observe.** This repository is now its own first consumer:
> `.continuity/profile.json` and `.continuity/ledger/events.jsonl` are committed here and end in a
> verified Case about this repository's own records. `pnpm demo` tells the whole story in plain
> sentences. Self-hosting is the Observe stage only and runs the built public bundle in place rather
> than an npm-installed package, so it claims no ADR-0006 rung-2 promotion evidence. See
> [ADR-0010](docs/decisions/0010-self-hosting-observe-and-the-demo.md).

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

## See it work

```sh
pnpm install --frozen-lockfile
pnpm demo
```

`pnpm demo` packs the real artefact, installs it into two throwaway copies of the Tiny Orders
fixture, and narrates what happens: a Signal arrives, a human writes and accepts a Case, one
authorized Run executes the project's own declared test command, and a Check decides the outcome.
In the first copy the test passes and the Case is **verified**. In the second the test is skipped,
so the command still exits 0 while the Check fails and the Case is **blocked**. Both endings close
with `git status`, showing that nothing outside `.continuity/` was written. The demo exits non-zero
if either ending differs from the story it tells.

## Run the CLI against the fixture

`examples/tiny-orders` is a zero-dependency consumer fixture. Copy it somewhere outside this
repository, then drive the whole path through the built CLI:

```sh
pnpm install --frozen-lockfile
pnpm build

cp -R examples/tiny-orders /tmp/tiny-orders && cd /tmp/tiny-orders
git init && git add -A && git commit -m "fixture"

CONTINUITY="node $OLDPWD/apps/continuity/dist/continuity.js"

$CONTINUITY init                       # proposes a Project Profile and writes nothing
$CONTINUITY init --accept --reason reviewed-and-accepted

$CONTINUITY signal submit - <<'JSON'
{ "specversion": "1.0", "id": "SIG-1045", "source": "/tiny-orders/tests",
  "type": "test.regressed", "time": "2026-07-22T08:59:00.000Z", "subject": "orders outbox",
  "datacontenttype": "application/json", "correlationid": "c-1", "causationid": "c-1",
  "traceparent": "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01",
  "data": { "summary": "The outbox dispatch behaviour needs a verified Case.",
            "fingerprint": "tiny-orders:test.regressed:outbox",
            "mutation_authority": false, "evidence_refs": [] } }
JSON

$CONTINUITY case open --from-signal <signal-id> \
  --title "Verify the outbox dispatches once" \
  --outcome "The declared outbox assertion passes with Proof." \
  --condition 'The declared test "orders outbox dispatches once" passes.' \
  --check official.declared-test-passes@1.0.0 \
  --param 'test_name=orders outbox dispatches once'

$CONTINUITY case accept <case-id> --reason outcome-agreed
$CONTINUITY run start --case <case-id> --procedure official.verify-declared-test@1.0.0
$CONTINUITY inspect run <run-id>

git status --porcelain      # only .continuity/ paths
```

`pnpm test:consumer` performs exactly this, twice, in a throwaway directory against the packed
artefact: once where the declared test passes and the Case completes, and once where the declared
test is **skipped** so the command still exits 0 while the Check fails and the Case does not
complete. Set `CONTINUITY_KEEP_FIXTURE=1` to keep the temporary consumer for inspection. `pnpm demo`
drives the same machinery and narrates it instead of asserting on it.

## Continuity watching Continuity

This repository is a consumer of itself, in Observe mode. `.continuity/profile.json` binds the
reviewed test command to the `test:tap` script — a bounded vitest slice in TAP form, selected by a
human with `continuity init --test-script test:tap` from the scripts `package.json` already declares
— and `.continuity/ledger/events.jsonl` records one Signal, one human-authored Case, one authorized
Run, and one Check, ending in a verified Case over
[`tools/self-host/records.test.ts`](tools/self-host/records.test.ts).

```sh
pnpm continuity list cases      # runs a fresh build of the public bundle, then that bundle
pnpm continuity inspect run <run-id>
```

Two honest limits. Self-hosting runs the **built bundle in place**, not an npm-installed package:
the packed-and-installed path is proven by the isolated consumer harness, not by self-hosting. And
the self-hosted Case verifies one vitest slice — `pnpm verify` remains this repository's actual
quality gate and is not what the Case verifies.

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

Each package exists because the current increment needs the working code in it:

```text
packages/contracts/   Canonical JSON Schemas, generated types, validators, semconv
packages/core/        Domain: ports, Case Engine, pure projection, application commands
packages/project/     Deterministic project mapper
packages/runtime/     Typed executors, TAP parser, product-owned Procedure and Check
packages/storage/     Ledger, lock, evidence, reviewed profile, diagnostic capture
apps/continuity/      Composition root: the CLI and the single publishable artefact
apps/studio/          Fixture-driven React/Vite product prototype (Stage 0)
examples/tiny-orders/ Zero-dependency consumer fixture and one scenario overlay
tools/harness/        The ADR-0006 pack, install, and run machinery, shared by the two runners
tools/consumer-test/  The isolated ladder's assertions
tools/demo/           The same ladder, narrated (`pnpm demo`)
tools/self-host/      The declared assertion over this repository's own committed records
tools/guards/         Boundary guards a type checker cannot express
```

Dependencies point inward — `contracts` ← `core` ← {`project`, `runtime`, `storage`} ← apps — and
Nx lint rules enforce it. `core` imports no `node:*` builtin. All `packages/*` are private; only
`apps/continuity` is published, as a single bundled file with the canonical schemas beside it. Nx
orchestrates repository development only; it will never be required in a consumer project.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm contracts:check
pnpm test
pnpm test:tap
pnpm build
pnpm setup:browsers
pnpm test:e2e
pnpm test:consumer
pnpm guards
pnpm demo
```

`pnpm verify` runs all of these except the install and `setup:browsers`.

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
