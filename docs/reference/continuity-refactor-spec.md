# Continuity Refactoring Specification

> Status: **Review Draft — reference catalog. This document is NOT the plan of
> record.** It entered the repository at increment 15 (ADR-0023 D-E) for one
> reason: `docs/product/continuity-core-spec.md`, which _is_ the direction
> document, cites this catalog eighteen times by section number, and those
> citations would dangle the day a deferral trigger fired.
>
> Consult it **only** when a trigger in the core spec's deferral ledger (§7 there)
> fires, and then only for the mechanism whose trigger fired. One section is
> exempt and standing: §16.2's baseline-hazard table is a read of the _shipped_
> code, tied to no trigger, and is where several of the core spec's adopted
> course corrections came from; re-read it whenever the shipped code near one of
> its rows changes.
>
> Nothing here is accepted, and nothing here authorizes implementation. Where this
> catalog and the core spec disagree — most sharply on where accepted state lives
> (R1 §6 replaces the in-tree JSONL ledger; the core spec and
> `docs/architecture/target-architecture.md` both keep it) — the core spec is the
> direction and this document is the reference.

> **Currency trigger** (`C02`, `doc-currency-inventory.md` row 15): none, and
> that is deliberate. This catalog makes no claim about this repository — it is
> a description of something else — so it is **never swept for currency**. It is
> opened only for the section a fired trigger names, plus standing §16.2.

- **Status:** Review Draft; reference catalog, not the plan of record; not an accepted ADR and not an implementation authorization
- **Entered this repository:** increment 15, 2026-07-26 (ADR-0023 D-E)
- **Date:** 2026-07-26
- **Continuity baseline:** `cae26ff21ca9774ff0a0f62cb6417838051e7530`
- **Factory baseline:** [`5b02f811894cad27feb5f5a995ff47a3a44a9484`](https://github.com/owainlewis/factory/tree/5b02f811894cad27feb5f5a995ff47a3a44a9484)
- **Scope:** the intended completed Continuity product, not a comparison between Factory and Continuity's current development increment
- **Repository effect:** none. This design session intentionally leaves the Continuity repository unchanged.

## 1. Executive decision

Continuity should not become a larger Factory, a second Jira, or a generic agent-workflow platform.

It should preserve the part of its architecture that is stronger than Factory—the Case Engine, explicit Decisions, version-bound Procedures and Checks, and completion through Proof—while adding the part Factory currently demonstrates more clearly: a small, durable operational supervisor with queues, claims, leases, isolated workspaces, cancellation, recovery, and external work-item intake.

The proposed completed-product shape is:

1. **One local host supervisor is the sole accepted-state writer.** CLI, HTTP, MCP, and Studio all submit the same commands to it. Long-running work never holds the domain write lock.
2. **Accepted product truth remains Git-native but moves off the developer's active source branch and object store.** A supervisor-owned bare Git state repository stores one crash-atomic accepted transition per commit. When replication is configured, that exact linear history is pushed to an ordinary protected branch such as `continuity/state/<project-id>` in the source repository or to a separate private Git remote. It never changes the checkout or source index.
3. **SQLite is split by data semantics.** Projection tables are disposable and rebuildable. Queue claims, connector cursors, worker leases, workspace ownership, command receipts, and outbox attempts are local operational state: they are not Case truth, but they are recovery-critical and must not be described or reset as disposable.
4. **Case acceptance and execution authorization are separated.** An immutable Case specification revision says what outcome is accepted. An immutable Run Plan says exactly what source, Procedure, Checks, policy, worker, isolation, budget, and capability envelope may be used. A Decision or reviewed policy authorizes that exact plan digest.
5. **The current `agent` executor is split.** `inference` is a bounded model or externally submitted answer. `delegation` is a long-running coding actor in an isolated workspace, backed by a worker runtime. A successful worker exit is an execution observation, never verification.
6. **External trackers remain collaboration and planning systems.** GitHub Issues, GitHub Projects, and Jira create bounded Signals and receive typed projections. They do not own Case truth, grant mutation authority, or silently change accepted scope.
7. **External writes pass through a typed Effect Broker and outbox.** Workers receive narrowly brokered capabilities rather than raw tracker or repository credentials. Exactly-once network effects are never claimed; uncertain results are reconciled.
8. **Studio becomes a runtime client and is substantially simplified.** Its primary destinations become Attention, Cases, Runs, and Projects, with Audit and Settings secondary. The fixture-owned state machine and the giant modal Run Inspector are replaced by canonical API projections and deep-linkable routes.

This is a significant refactor, but it is not a microservice rewrite. The target remains a local-first modular monolith on one host.

### 1.1 The product position

> External trackers coordinate what teams want to do. Continuity records what was accepted, what was authorized, what actually ran, and why the result is or is not verified.

That sentence is the boundary for the backlog, the runtime, and Studio.

### 1.2 What this specification deliberately supersedes

If accepted, this direction requires new ADRs that supersede parts of the current target, especially:

- the hot `.continuity/ledger/events.jsonl` file in the active source checkout;
- the description of all SQLite state as a disposable read model;
- the use of Case acceptance as sufficient authority to start a Run;
- the single `agent` executor for both semantic inference and external coding work;
- a single Case/Run status axis that mixes lifecycle, execution, verification, and attention;
- the Stage-0 Studio navigation and fixture-specific type universe.

The current source, tests, ledger fixtures, ADRs, and screenshots remain migration evidence. They are not to be rewritten to make the new design look cleaner.

## 2. Basis and method

This specification was produced from:

- the full repository operating contract and development loop;
- the product vision, concept model, target architecture, diagrams, relevant ADRs, current phase contract, and existing increment-15 handoff;
- the canonical runtime schemas, Case Engine, application commands, projection, storage, executors, composition root, CLI, self-hosting and real-consumer harnesses;
- the complete Studio shell, six views, Run Inspector, fixture contracts, Playwright flow, CSS, and review screenshots;
- a source-level review of Factory at the pinned commit above, including its daemon, source boundary, SQLite state, workspace ownership, worktree and Docker Sandbox modes, cancellation, recovery, Jira example, and success classification;
- current primary documentation for Git, GitHub, Jira, SQLite, Docker Sandboxes, MCP, CloudEvents, OpenTelemetry, Temporal, and the transactional outbox pattern;
- three independent adversarial reviews focused on architecture, Studio/product design, and migration/security, followed by targeted second-pass challenges.

At the baseline commit, `pnpm verify` passed. The current implementation is therefore treated as a green migration origin, not as disposable prototype code.

### 2.1 Completed Continuity, not present-day feature counting

Factory is not scored against increment 14. Features already specified in Continuity's completed target—Signals, durable Run resume, feedback, HTTP/MCP, SQLite projections, Studio on the runtime, and controlled execution—are assumed to exist conceptually. Current code is cited only when it exposes a migration seam, a contract collision, or a correctness issue that must be resolved before the target can be safe.

## 3. What Factory changes—and what it does not

Factory's useful abstraction is a small operational loop:

```text
Source → Trigger → Workflow → Worker → branch / pull request → human merge
```

Continuity's stronger semantic loop remains:

```text
Signal → Case specification → Decision → Run Plan → Run → Checks + Proof
```

The refactor combines them without merging their authority.

At the pinned Factory commit, its own repository uses GitHub Project fields for priority and delivery status, but the documented default source adapter deliberately polls ordinary issue state and labels; workflows update Project fields after they have work. Jira is an example command-backed adapter, while Factory v1 officially supports one GitHub source. See Factory's [ticket classification](https://github.com/owainlewis/factory/blob/5b02f811894cad27feb5f5a995ff47a3a44a9484/docs/labels.md), [local v1 source contract](https://github.com/owainlewis/factory/blob/5b02f811894cad27feb5f5a995ff47a3a44a9484/docs/local-v1.md), and [Jira adapter note](https://github.com/owainlewis/factory/blob/5b02f811894cad27feb5f5a995ff47a3a44a9484/docs/jira.md). GitHub Project is therefore a useful planning/status surface in Factory's operating practice, not the daemon's complete internal queue, claim, lease, or outcome database.

| Factory lesson                                                                                                 | Continuity response                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cheap polling and matching should not invoke a model.                                                          | Intake, deduplication, correlation policy, eligibility, and claim-time revalidation are deterministic.                                                          |
| Queueing, leases, concurrency, cancellation, workspace ownership, and recovery need durable operational state. | Add a supervisor and recovery-critical local SQLite tables outside the worker boundary.                                                                         |
| External issues are a practical shared backlog.                                                                | Treat GitHub/Jira work items as provider-owned collaboration records linked to Cases, not as Cases themselves.                                                  |
| Revalidate immediately before worker launch.                                                                   | Revalidate the exact material source revision, repository baseline, plan digest, and authority—not merely the presence of a label or status.                    |
| Markdown is an ergonomic way to brief a coding agent.                                                          | Allow a digest-pinned Markdown Brief referenced by a typed Procedure; do not replace Procedures, Checks, or policies with prompt files.                         |
| Isolated workspaces and explicit cleanup are product features.                                                 | Make workspace ownership, containment class, retention, reconciliation, and cleanup visible in Runs and Studio.                                                 |
| Process exit is easy to observe.                                                                               | Record it as execution outcome only. Completion still requires independent Checks and Proof.                                                                    |
| Provider-neutral source commands are flexible.                                                                 | Prefer typed built-in connectors. Keep an executable adapter only as explicitly trusted compatibility code with no inherited secrets and hard streaming bounds. |
| The worker can use `git`, `gh`, or Jira tools directly.                                                        | High-assurance workers cannot receive raw external credentials. Typed effects go through a broker.                                                              |

Factory's current code also provides negative requirements:

- successful agent termination becomes `RunOutcome::Succeeded` in [`src/daemon.rs`](https://github.com/owainlewis/factory/blob/5b02f811894cad27feb5f5a995ff47a3a44a9484/src/daemon.rs#L2363-L2388), without Continuity-style independent completion proof;
- [issue #80](https://github.com/owainlewis/factory/issues/80) demonstrates how stale and newer external revisions can be consumed incorrectly;
- [issue #81](https://github.com/owainlewis/factory/issues/81) demonstrates why checking a SQLite path only during validation is insufficient when normal opens can follow a symlink;
- [issue #82](https://github.com/owainlewis/factory/issues/82) demonstrates why checking a source-output cap after buffering is not a real memory bound;
- Factory itself states that a worktree is not a security sandbox in its [operations documentation](https://github.com/owainlewis/factory/blob/5b02f811894cad27feb5f5a995ff47a3a44a9484/docs/operations.md).

Continuity should implement stricter versions of Factory's operational seams, not copy them literally.

## 4. Target invariants

These invariants are non-negotiable across all proposals in this document.

1. **Observation is not authority.** A Signal, webhook, label, tracker status, schedule, priority, model answer, or worker report cannot authorize a mutation or complete a Case.
2. **Accepted intent is immutable and versioned.** A Case Run always names the exact accepted Case specification revision and digest.
3. **Execution authority is exact.** A mutating Run requires a Decision or policy result bound to the exact Run Plan digest, principal, scope, capabilities, source revision, repository baseline, definitions, worker profile, expiry, and revocation state.
4. **The Case Engine is the sole transition authority.** Surfaces, connectors, workers, executors, effects, and telemetry submit observations or commands; they never write accepted events.
5. **No external work occurs inside a domain transaction.** Filesystem scanning, model calls, commands, workers, network calls, verification, and effect dispatch happen after a short accepted transition and outside the state-writer critical section.
6. **Verification is independent of execution success.** A worker's prose, exit code, generated TAP, PR existence, or branch push cannot by itself satisfy a completion condition.
7. **Failure remains recoverable without erasure.** A failed or interrupted Run remains in history; the accepted Case can be replanned unless it was explicitly completed or cancelled.
8. **What was reviewed is what runs.** Profiles, Procedures, Checks, policies, Briefs, worker profiles, and context recipes are content-addressed snapshots at acceptance and exact references in a Run Plan.
9. **Assurance claims match enforceable containment.** Autonomous delegation, untrusted candidate code, and high-assurance verification run behind an OS-enforced identity/mount or VM boundary that denies the state repository, operational database, canonical checkout, unrelated repositories, host home, raw credentials, and host sockets/network by default, with exactly one sanctioned channel—the supervisor-issued per-Run broker endpoint, explicitly injected into the sandbox and named in the Run Plan. A same-user standalone clone is only workspace isolation and is labelled trusted/lower-assurance; it cannot satisfy this invariant.
10. **External synchronization is asymmetric.** Inbound changes are Signals; outbound changes are typed projections/effects with idempotency and echo suppression. There is no generic bidirectional field mirror.
11. **One host supervisor writes a project.** Multiple workers may execute concurrently, but multiple independent supervisors or multi-machine writers are out of scope. A remote state fork is detected and never auto-merged.
12. **Truth, operations, and telemetry remain distinct.** Loss of telemetry cannot change a Run result; loss of projections cannot lose accepted facts; loss of operational state forces reconciliation rather than blind replay.

## 5. Target architecture

```mermaid
flowchart LR
  EXT[GitHub / Jira / CI / schedules] --> INTAKE[Signal intake and connectors]
  INTAKE --> ENGINE[Case Engine and Run Planner]
  SURF[CLI / HTTP / MCP / Studio] --> ENGINE
  ENGINE --> STATE[(Private Git state channel: accepted truth)]
  STATE --> PROJECTOR[Streaming projector]
  PROJECTOR --> LOCAL[(Local SQLite)]
  LOCAL --> SURF

  ENGINE --> QUEUE[Operational supervisor]
  QUEUE --> WORKSPACE[Workspace and worker manager]
  WORKSPACE --> WORKER[Contained coding actor]
  WORKER --> HANDOFF[Structured handoff and candidate tree]
  HANDOFF --> VERIFY[Independent verifier]
  VERIFY --> ENGINE
  HANDOFF --> EFFECTS[Typed Effect Broker and outbox]
  EFFECTS --> EXT

  LOCAL -. queue / leases / cursors / outbox .-> QUEUE
  LOCAL -. projections .-> PROJECTOR
```

### 5.1 Modules

The completed modular monolith contains these modules:

1. Project and Integration Registry
2. Command Gateway and authenticated principal resolution
3. Signal Intake and typed connectors
4. Case Engine, Case specification revisions, Run Planner, and policy evaluation
5. Git State Channel and accepted-artifact store
6. Streaming projector and query models
7. Operational Supervisor, scheduler, leases, fencing, and reconciliation
8. Workspace and Worker Manager
9. Inference Runtime and independent Verification Runtime
10. Effect Broker and outbox
11. Evidence, retention, diagnostics, and telemetry
12. Shared CLI, HTTP/OpenAPI, SSE, MCP, and Studio surfaces

They start in one process and one trust domain on one host. Package boundaries exist to enforce dependencies and testability, not to imply separately deployed services.

### 5.2 Data classification

| Data class                                                | Default location                                                                                                       | Authority and recovery contract                                                                                                                                            |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authored candidate configuration                          | Consumer source branch under `.continuity/`                                                                            | Git-reviewed input, but not runtime authority until accepted                                                                                                               |
| Accepted product truth and accepted artifact snapshots    | Supervisor-owned bare Git state repository; exact replica on an ordinary protected remote state branch when configured | Authoritative, append-only transition history; remote sync explicit and never an export rewrite                                                                            |
| Query projections                                         | Host-local SQLite `projection_*` tables                                                                                | Disposable; accepted facets fully rebuildable from the state branch; operational/health Attention facets re-derived from recovery-critical operational state after rebuild |
| Operational coordination                                  | Host-local SQLite `operations_*`, `inbox_*`, `outbox_*`, and `command_receipt` tables                                  | Not Case authority, but recovery-critical; migrated, backed up, and reconciled                                                                                             |
| Workspaces, local evidence, diagnostics, bounded activity | Supervisor-owned host data root                                                                                        | Local and policy-retained; never mounted into another worker                                                                                                               |
| Credentials                                               | OS secret store or credential broker                                                                                   | Never in Project Profile, state branch, logs, prompts, or worker environment                                                                                               |
| External issue, Project item, PR, CI, deployment          | Provider                                                                                                               | Referenced by stable native identity and exact observed revision                                                                                                           |
| Telemetry                                                 | Local/exported OpenTelemetry pipeline                                                                                  | Operational only; failure or expiry cannot change accepted outcomes                                                                                                        |

Calling all SQLite data a “disposable read model” is no longer correct. A projection rebuild may delete only projection tables. Resetting operational state is a separate destructive operation that refuses active workers, retained workspaces, unresolved effects, or unacknowledged deliveries.

## 6. Refactor R1 — replace the hot JSONL ledger with a Git state channel

### 6.1 Decision

Use a supervisor-owned bare Git repository as the local state channel and publish its linear head, when configured, to a dedicated ordinary protected branch such as `continuity/state/<project-id>`. The bare repository is under the private Continuity data root, has no checkout, uses no consumer Git configuration, and is never visible to a worker. A separate private Git remote is the recommended replica; a branch in the source repository is a convenience profile only after privacy, repository-size, and ruleset review.

The branch is updated without a checkout:

1. Read the current state ref and prove a legal domain snapshot at that exact head. If SQLite's `projection_head` differs, replay the missing canonical transitions before validation; an older projection is never used.
2. Validate one command against that exact legal state and its expected aggregate versions/digests.
3. Encode one canonical transition batch containing all events in the transition.
4. Write candidate artifact blobs, the batch blob, and the new tree through sanitized Git plumbing.
5. Create a commit whose parent is the prior state commit.
6. atomically run `git update-ref --no-deref <local-state-ref> <new> <expected-old>`;
7. re-read the ref and validate the new commit and semantic transition against the parent state; acknowledge acceptance only after compare-and-swap succeeds;
8. project the new head into SQLite idempotently.

Git documents the expected-old compare-and-swap behavior of [`git update-ref`](https://git-scm.com/docs/git-update-ref.html). A crash before the ref update leaves unreachable objects that grant no authority. A crash after it exposes the complete commit. The active source checkout and index are never changed.

This is a deliberate architectural change from “the owner may commit an appended source-branch ledger.” A state commit is a storage transaction, not a source-code authorship act. The actor and authority live in the canonical transition; the Git committer is a stable Continuity machine identity. Remote replication pushes those same commits; it is not a regenerated export or a second authority. Pushing state remains a separate, explicitly configured external effect.

### 6.2 State tree

The head tree is cumulative and reviewable:

```text
manifest.json
legacy/
  events.jsonl                         # exact v1 bytes at migration genesis only
  migration.json
transitions/
  000/000/000/000/000/
    041-000000000000000042-<batch-digest>.json
artifacts/
  sha256/<prefix>/<digest>.json        # accepted Profile/Procedure/Check/policy/Brief
proof/
  sha256/<prefix>/<digest>             # bounded portable Proof only when policy requires it
```

The transition path uses a fixed-width sequence split into bounded radix directories; no directory grows without a configured fan-out limit. A date bucket with an ever-growing tree is forbidden because rewriting a growing Git tree on every append creates quadratic pre-pack work. Connector observations are accepted in bounded semantic batches when possible, reducing commit count without weakening individual Signal identity.

Genesis has zero parents; every later state commit has exactly one parent equal to the prior state ref. A legal commit changes only the manifest/current pointers, adds exactly one bounded transition document plus newly referenced immutable artifacts/Proof, and never changes or deletes an older transition/artifact. Tree validation rejects extra parents, merges, symlinks, gitlinks, executable/special modes, oversized blobs, unexpected paths, old-entry mutation, or more than the configured batch/artifact bounds.

Each transition batch contains:

```text
format_version
transition_id
project_id
first_sequence / last_sequence
previous_batch_digest
recorded_at
authenticated_principal
correlation_id / causation_id
command_type
idempotency_key_hash
canonical_request_digest
expected_aggregate_versions
events[]
artifact_references[]
batch_digest
```

One batch is one JSON document. A multi-event transition is never represented as several independently acceptable lines. The Git commit hash is a storage address, not the domain identity; canonical SHA-256 digests remain stable across Git object formats.

`Continuity Canonical JSON v1` is a versioned protocol based on the [JSON Canonicalization Scheme](https://www.rfc-editor.org/rfc/rfc8785), narrowed to the authoritative schemas. Inputs reject duplicate keys, invalid Unicode, non-finite or unsafe numeric representations, and non-canonical timestamps before domain validation. Authoritative quantities use bounded integers or decimal strings; timestamps use one UTC RFC 3339 form. Human content strings are preserved rather than silently Unicode-normalized, so canonically equivalent but byte-distinct content remains a material change. The batch digest is SHA-256 over the canonical UTF-8 batch with `batch_digest` omitted; the final encoded object carries that digest. Every other canonical request/artifact digest defines its included and omitted fields equally precisely.

One pure, version-aware primitive is the legality boundary:

```text
validateAndApplyAcceptedTransition(previous_state, transition, artifact_resolver)
  -> next_state | typed integrity_or_legality_failure
```

Live acceptance, incremental projection, full replay, remote fetch/sync, fresh attach, state bundle restore, and migration equivalence all use it. It validates commit parent/topology and storage diff, sequence/digest continuity, expected aggregate versions, complete multi-event invariants, Decision/grant applicability, artifact/subject references, Proof predicates, Effect causation, and legal state transitions. Historical transition protocol versions dispatch to immutable validators/upcasters; new policy is not applied retroactively.

The transition retains a bounded canonical command certificate with command kind, authenticated principal, exact material preconditions, review/Decision/grant references, validator protocol version, and safe causation data—enough to validate legality without retaining secrets. The v1 migration genesis is the only special importer transition and is explicitly typed as such. A schema-valid, digest-valid but semantically impossible commit freezes attach/replay.

Projection checkpoints, if later needed, are rebuild accelerators and not authority. The first implementation keeps them local rather than adding checkpoint-only state commits.

### 6.3 Accepted artifact snapshots

Candidate Profile, Procedure, Check, policy, Brief, and context files remain on the source branch for ordinary review. Acceptance:

1. validates and canonicalizes the candidate;
2. writes its content-addressed artifact into the candidate state tree;
3. records the Decision and acceptance event in the same transition commit;
4. makes the artifact authoritative only when the state ref CAS succeeds.

An unreachable artifact is a harmless orphan. A referenced artifact is reconstructible even if the candidate file is later edited or removed. Runs resolve the accepted snapshot rather than mutable working-tree bytes.

Each artifact envelope records media type, schema/canonicalization version, original-byte digest where relevant, authoritative-byte digest, byte length, and source provenance. Structured JSON authority uses Canonical JSON; Markdown Briefs and opaque bounded files use exact bytes. Line-ending or encoding conversion is never implicit during acceptance.

This removes the current profile dual-write window in which the ledger can accept a digest before `profile.json` is durably replaced.

### 6.4 Remote synchronization and forks

Remote synchronization is explicit:

- fetch the configured ordinary remote `continuity/state/<project-id>` branch;
- verify its canonical digest chain;
- push only a fast-forward;
- never force-push accepted state;
- never use an ordinary Git merge to reconcile a semantic state fork;
- expose the canonical replication-state union of 13.6—`not_configured`, `synced`, `ahead`, `remote_unavailable`, `diverged`—in CLI and Studio.

Concurrent supervisors on different hosts are unsupported. Safe handoff requires state synchronization before another host becomes writer. A non-fast-forward preserves both heads under immutable local quarantine refs and verified bundles and freezes all new accepted transitions and operation/effect claims. Operational emergency controls may still fence/stop workers and suspend external dispatch; their accepted audit record waits for state recovery. Version 1 has no in-product lineage merge or resolution command.

Lineage recovery requires its own later ADR. A safe design must create a new state epoch/ref that names both preserved heads and explicitly selects a canonical lineage without rewinding, deleting, force-pushing, or merging either old ref. Until that design is accepted, divergence is a read-only incident with diagnostics/export, not a recoverable Studio transition.

A full clone normally fetches ordinary branches, but shallow, single-branch, archive, and ZIP workflows may omit the state branch. `continuity attach` explicitly fetches and validates it into the private local state repository. `continuity state bundle` creates an offline portable backup. Restoring a bundle never overwrites or rewinds existing local state for the same lineage: an existing state repository is attached, not replaced, and a bundle whose head is behind any known head for the lineage is quarantined rather than installed. Remote synchronization must diagnose branch rules, signing requirements, and permissions; it never weakens repository rules silently. Replicating into the source repository also makes state objects part of normal clone/storage cost; the setup preview estimates that cost and recommends a separate private state remote for non-trivial or sensitive histories.

Fresh attach needs a trust anchor, not only a self-consistent digest chain. The anchor is two one-way bindings created in order. First, the pre-genesis reviewed source descriptor revision records `project_id`, `state_lineage_id`, and safe remote identity—but no genesis digest—and state creation binds that exact descriptor revision digest into genesis. Second, after genesis exists, a follow-up reviewed source anchor record—a descriptor amendment or a dedicated `state-anchor` file—records the genesis batch digest and is committed through the normal human source workflow. Fresh attach verifies both directions: genesis's bound descriptor digest matches the pre-genesis descriptor revision reachable in source history, and the current source anchor's recorded genesis digest matches the fetched genesis. Alternatively, an operator verifies an independent state-bundle fingerprint. A missing/unreachable branch never triggers empty initialization for an existing descriptor. Clone/second worktree keeps the lineage; `continuity fork-project` creates a new project ID and genesis that references the origin lineage; an ambiguous repository-identity mismatch fails for an explicit choice.

The Git object format is selected before genesis and cannot change within a lineage. Preflight proves compatibility with the configured remote; an exact commit cannot be assumed portable between SHA-1 and SHA-256 Git repositories. Canonical domain digests remain SHA-256 regardless of Git's object format. Changing Git object format is a new lineage migration/ADR.

A protected remote plus source anchor detects accidental rewrite and most ordinary forks; it is not cryptographic proof against an administrator able to rewrite both source anchors and remote history. Continuity does not claim that stronger team-grade tamper resistance.

### 6.5 System-wide consequences

- **Domain/contracts:** `LedgerPort.append(events)` becomes `StateChannel.accept(transition, expectedHead)`. Commands carry expected versions and stable command receipts. Total order comes from the state branch parent chain and sequence fields.
- **Storage:** the active checkout and its `.git` object store no longer contain hot local writes. Git object durability, tree construction, compare-and-swap, digest validation, GC behavior, and remote ref health become first-class responsibilities of the private bare state repository.
- **Runtime:** exactly one supervisor owns the ref. Workers and verifiers receive neither the state branch nor the canonical repository object database.
- **CLI/API/MCP:** add `state status`, `state log`, `state show`, `state diff`, `state sync`, `state bundle`, and `attach`. Accepted command responses include the new state head and transition ID.
- **Studio:** Project health separately shows local accepted head, remote replica head, last verified independent backup bundle, divergence, and replay integrity. A replica is never labelled backup merely because it is remote. Audit renders semantic transition diffs rather than asking users to inspect raw Git commits.
- **Security/privacy:** remote state sync may expose accepted Case content and is therefore a reviewed connection policy. Git plumbing runs with sanitized configuration and no hooks, filters, credential inheritance, or user-controlled aliases.
- **Migration:** legacy bytes are preserved exactly in the genesis commit. The old source-branch ledger receives a permanent forward-write barrier; old binaries fail closed instead of creating split truth.
- **Cost:** this adds Git plumbing, remote-sync, and fork UX. It is accepted because leaving an unattended hot ledger in the code checkout conflates source branch state with product state and makes clean local development unreliable.

### 6.6 Mandatory state-channel spike

The architectural choice is the private Git state channel with an exact ordinary-branch replica, but implementation is gated on a short spike. Fatal gates are:

- `commit-tree` plus CAS `update-ref` leaves checkout and index byte-identical;
- crash injection before and after every plumbing boundary produces either the old complete head or the new complete head;
- two appenders produce exactly one winner;
- Git runs with system/global configuration disabled, a private empty hooks path, no alternates, no inherited Git environment, and no signing or credential prompts during local acceptance;
- `core.fsync=all` and the chosen durable fsync method survive sudden-power-loss tests on every supported OS/filesystem; Git's defaults are not assumed sufficient;
- reference-transaction hooks cannot influence acceptance, and GC/repack/maintenance are serialized with object creation through ref visibility;
- an ambiguous Git exit is resolved by re-reading and validating the state ref before acknowledgment;
- Git GC preserves all reachable state and safely removes abandoned objects;
- Linux and macOS behavior agrees;
- a standard GitHub push and fresh `continuity attach` reproduce the same projection;
- fresh attach rejects a wrong lineage/genesis anchor in either direction of the two-record binding and every schema/digest-valid but semantically illegal transition fixture;
- selected Git object format is fixed before genesis and proven compatible with every supported remote;
- fast-forward sync succeeds and divergence is reliably rejected;
- representative GitHub rulesets either work or fail with a precise diagnostic;
- worktrees, submodules, shallow clones, repository renames, and a pre-existing similarly named branch are handled safely;
- migration from every legacy ledger fixture produces an identical projection;
- deleting host SQLite and rebuilding from the state branch loses no accepted fact.
- representative 10k, 100k, and target-maximum transition histories meet explicit budgets for acceptance, replay, `fsck`, incremental push, fresh attach, GC, and disk amplification; the target maximum is fixed in the ADR before implementation;
- fresh attach can use verified checkpoints/bundles as an acceleration without rewriting or truncating authoritative history.

If CAS atomicity, ordinary Git transport, deterministic reconstruction, or reliable fork detection fails, implementation stops for a new architecture decision. Immutable transition segments in the active checkout are an interim fallback only; host-side SQLite authority is not.

## 7. Refactor R2 — introduce the sole-writer supervisor and three-state persistence contract

### 7.1 Decision

Add one long-lived local supervisor that manages all registered projects on one host. It is the only writer of accepted state. CLI, Studio, HTTP, and MCP are clients. Direct CLI writes and daemon writes never coexist.

The current synchronous shape holds the single-writer session while commands and model calls execute. In a completed unattended system that would serialize unrelated Decisions and Signals for the duration of a worker, make cancellation ineffective, and cause another process to misclassify active Runs as interrupted.

The target command flow is:

1. Gateway authenticates the principal, validates bounds, and canonicalizes the command.
2. A persistent command receipt checks `(project_id, principal_id, idempotency_key_hash)`.
3. The Case Engine obtains a validated domain snapshot whose `at_head` equals the just-read state ref, validates material target state, and creates one transition.
4. The Git state channel atomically accepts that transition.
5. The projector catches up or is marked degraded; accepted truth is already safe.
6. The supervisor creates or updates operational jobs idempotently from the accepted transition.
7. Long-running work proceeds under a lease outside the domain transaction.
8. Worker/verifier/effect observations return as new commands and new short transitions.

`run start` becomes plan/authorize/enqueue and returns a Run identifier. CLI may follow it for compatibility, but the accepted command is not an hours-long request.

Acceptance is always `read H → obtain/validate S@H → build transition → independently validate candidate → CAS(H,new)`. Any CAS loss discards that complete candidate and re-evaluates from the new head; a transition is never merely reparented. A stale, absent, or rebuilding SQLite projection cannot supply command state.

### 7.2 Local data root

Use an OS-appropriate supervisor-owned data root, not paths controlled by the consumer repository:

```text
<continuity-data>/
  registry.sqlite3
  projects/<project-id>/<instance-id>/
    state.git/
    local-state.sqlite3
    blobs/
    diagnostics/
    activity/
    workspaces/
    backups/
```

The stable `project_id` is committed in the source-branch project descriptor and repeated in the state history. The registry binds it to a canonical repository identity and one active writer instance; additional checkouts may attach read-only. Copying/forking a repository does not silently reuse or initialize state: attachment verifies repository identity and lineage, and an intentional product fork records a new project ID through an explicit command.

The registry is recovery-critical local state. Owner-verified manifests beneath this one private data root permit conservative inventory after registry damage, but Continuity never scans a home directory for repositories. Source locations and credentials may still require explicit reattachment.

The data root is private (`0700` directories, `0600` files where supported), refuses symlink/hardlink/device/FIFO targets, uses no-follow and regular-file checks at every shared open path, and is never mounted into a coding or verification worker.

### 7.3 SQLite semantics

One local database may hold both classes physically, but every table and maintenance operation has an explicit class:

**Rebuildable projections**

```text
projection_meta
projection_case
projection_run
projection_decision
projection_check
projection_external_ref
projection_attention                   # accepted-fact facets only; see below
projection_activity
```

**Recovery-critical operations**

```text
command_receipt
inbox_delivery
connector_cursor
job
job_dependency
capacity_reservation
worker_lease
worker_checkpoint
workspace_ownership
cancellation_request
effect_outbox
effect_delivery_attempt
notification_offset
materializer_cursor
```

Projection rebuild creates shadow tables, streams every accepted batch, validates the final head/digest, and atomically swaps generations. Production replay does not retain every event or copy every Map per event. A pure reducer remains for semantics and property testing.

`projection_attention` holds only Attention facets derived from accepted transitions. Attention items derived from operational or health facts—connector auth/delivery failure, operation reconciliation, worker heartbeat, state sync incidents, projection rebuild failure, supervisor degradation—are not projection rows: the Attention query composes the accepted-fact projection with supervisor-evaluated operational and health items at read time, mirroring the operational-snapshot separation in 8.1. `projection_rebuild_failed` and supervisor-degraded items are served from the health/recovery surface that 12.3 defines as independent of normal projection tables. After a rebuild, operationally derived Attention items are re-derived from current operational and health state before an Attention query may report itself complete.

Each deterministic consumer has its own cursor: query projector, job materializer, outbox materializer, notification producer, and later retention/index workers. Derived-row upserts and that consumer's cursor advancement occur in one SQLite transaction with unique `(project_id, transition_id, derived_id)` identities. A query projection head never proves that a job or outbox row was materialized.

Operational loss never loses accepted Case truth, but it can make in-flight outcomes unknown. Recovery stops claims, inventories workspaces and external effects, reconstructs what it can from accepted plans and real resources, and emits Attention items. Every queued/active Run and every authorized Effect Intent lacking an accepted terminal observation starts as `unknown/needs_reconciliation`; it is never rematerialized into a runnable/dispatchable queue. Only resource/provider reconciliation plus a new accepted retry/dispatch authorization can proceed.

SQLite WAL is suitable only for processes on the same host and permits one writer at a time, which matches the supervisor boundary. The implementation must pin a SQLite version containing the WAL reset fix—SQLite documents the fix in 3.51.3 and selected backports in its current [WAL documentation](https://www.sqlite.org/wal.html)—and assert the linked runtime version at startup.

Recovery-critical commits use an explicit, read-back durability profile on supported local filesystems: `journal_mode=WAL`, `synchronous=FULL`, foreign keys enabled, bounded busy policy, supervisor-owned checkpointing, and the Stage-0 decision on macOS full-fsync support. Unknown/ignored PRAGMAs or an unexpected linked SQLite version are fatal. Query-only transactions may use a weaker performance profile only when they cannot advance an operational cursor or acknowledge an inbox/effect fact.

Live backup uses SQLite's backup/snapshot API, not file copying, and records database generation, accepted-state head, per-consumer cursors, and operations epoch. A missing, corrupt, or stale-restored operations database beside non-empty accepted state enters quarantine/reconciliation rather than normal empty initialization.

### 7.4 Scheduling, exclusion, leases, fencing, cancellation, and recovery

Scheduling inputs are accepted and inspectable:

```text
scheduling_class
reviewed_priority
capacity_pool
exclusion_scopes[]
enqueued_transition_sequence
```

External tracker priority is observation only until a reviewed Case/Project policy maps it. Within a capacity pool, ordering is deterministic FIFO by accepted enqueue sequence, with bounded reviewed class weights/aging so low-priority work cannot starve indefinitely.

Mutation exclusion scopes are typed—for example Case, repository candidate publication, provider item, branch, or deployment environment. Same-Case and same-repository mutating Runs default to one active operation unless the Run Plans explicitly establish disjoint scopes. Claims acquire capacity and exclusion scopes in the same SQLite transaction. A queued projection states the exact wait reason and position/capacity snapshot; it never displays an unexplained generic queue.

Each claim has:

```text
lease_id
fencing_epoch
project_id
run_id
execution_epoch_id
worker_identity
workspace_id
claimed_at
heartbeat_at
expires_at
```

Every late report, checkpoint, effect request, and workspace mutation compares the current fence. A stale worker cannot finish a Run after its lease was replaced.

Fencing and execution epochs are monotonic across operational-database loss, restore, and re-creation: recovery derives an epoch floor from the maximum execution epoch recorded in accepted transitions plus a restore-generation counter recorded in the operations backup manifest and in the first post-recovery accepted transition; every newly issued lease, fence, and execution epoch must exceed that floor.

PID is diagnostic only. Process identity also includes start identity and sandbox/container/cgroup identity where available. Cancellation has `requested` and `confirmed` states. Pause is allowed only at Procedure-declared safe boundaries. A lost heartbeat means liveness is unknown until reconciliation; Studio does not render “running” as certainty.

An execution may remain in the same Run only when the immutable plan and durable checkpoint remain valid. A crash during a non-idempotent command or effect yields `outcome_unknown` and `needs_reconciliation`. Changed source, plan, worker power, or model escalation creates a new linked Run.

### 7.5 Command idempotency

The current order-sensitive seeded ID counter is replaced by:

- 128-bit or stronger public identifiers;
- one portable command receipt summary in the accepted transition;
- one indexed local command receipt;
- a canonical request digest;
- the rule that the same key plus the same request returns the same accepted result, while the same key plus different bytes is a structured conflict.

The raw idempotency key is not written to portable truth. Its bounded hash is scoped by project, principal, and command type. Idempotency survives projection rebuild and loss of the local database because the accepted transition contains the receipt identity.

### 7.6 System-wide consequences

- **Domain/contracts:** commands become asynchronous where appropriate and carry exact target aggregate versions/digests, canonical request digest, and idempotency key. The current global state head is an internal CAS input, not a user approval target. Workers report observations; the supervisor constructs domain inputs.
- **Storage:** the file lock and in-repository lock path disappear from the completed runtime. State-ref CAS serializes accepted transitions; SQLite transactions serialize claims.
- **Runtime:** multiple Runs and Checks may execute concurrently while unrelated Decisions and Signals continue to be recorded.
- **CLI/API/MCP:** accepted async commands return `202`-style results with resource IDs; `--wait`/follow is optional. Structured `409` responses describe stale state, duplicate-key mismatch, stale authorization, or state-fork conflicts.
- **Studio:** queue, capacity, heartbeat, cancellation, workspace, and effect delivery are operational snapshots with `observed_at`, distinct from accepted Run truth.
- **Security:** one local supervisor narrows the write boundary. Local loopback is not treated as authentication; details are specified in R7.
- **Migration:** the supervisor first runs in read-only shadow mode and compares projections with current CLI results. Only after parity does it become the sole writer and install the legacy direct-write barrier.
- **Cost:** the local database is now backup- and migration-relevant for operational recovery. Documentation and reset UX must stop calling it wholly disposable.

### 7.7 Acceptance gates

- Two unrelated Runs execute concurrently while a Decision and new Signal are accepted.
- No model, process, network, verifier, or workspace call runs under the state write critical section.
- Two claimers cannot own one job or workspace.
- A stale fenced worker cannot record a result.
- Supervisor suspension, PID reuse, wall-clock changes, lease expiry, cancellation/completion races, and inherited process pipes have deterministic outcomes.
- Deleting projection tables rebuilds with no accepted fact loss.
- Losing operational tables stops execution and produces explicit recovery work; it does not claim automatic safe resume.
- A same-key retry after crash returns the original accepted result; a changed request is rejected.
- Database migrations are checksummed, backed up, refuse newer schemas, and leave a visible dirty state after interruption.

## 8. Refactor R3 — version accepted intent and authorize an immutable Run Plan

### 8.1 Decision

Split the current overloaded Case and Run state into three explicit contracts:

1. **Case specification revision:** the reviewed outcome, scope, completion conditions, planning priority, material source snapshot, and relationships.
2. **Run Plan:** the exact immutable execution and verification proposal.
3. **Operational snapshot:** the current queue, lease, worker, workspace, connector, and effect delivery observation.

A Case remains a primary product noun. `CaseSpecRevision` and `RunPlan` are supporting immutable records, not new primary navigation destinations.

### 8.2 Case specification revisions

One Case identity may have several proposed revisions, but only an exact revision can be accepted:

```text
case_id
revision
spec_digest
title
outcome
scope[]
completion_conditions[]
reviewed_priority
external_refs[]
material_source_snapshots[]
relationships[]
proposed_at / proposed_by
```

Case acceptance targets `(case_id, revision, spec_digest)`. A tracker edit or new Signal may propose a revision; it never rewrites the accepted one. Existing Runs continue to name the revision they used.

Replace the single Case-stage enum with:

- **acceptance:** proposed, accepted, rejected;
- **lifecycle:** open, completed, cancelled;
- **derived attention facets:** needs review, needs authorization, queued, running, verification failed, stale, recovery required, connector degraded, or none.

A failed Check or interrupted worker leaves the accepted Case open. It does not move the Case into a dead-end `blocked` state. A later Decision may approve a new plan without erasing the failed Run. `completed` remains an accepted historical transition tied to exact passing Checks and subject digests; later drift is shown as “verified at X; current target differs,” not as silent history rewriting.

Canonical product language is fixed:

| Fact                                                                 | Phrase                                                     |
| -------------------------------------------------------------------- | ---------------------------------------------------------- |
| worker/process ended successfully                                    | process/execution finished                                 |
| one Run's required verification predicate passed at an exact subject | Run verification passed / subject verified at `<revision>` |
| every accepted Case completion condition is satisfied                | Case completed                                             |
| operator temporarily stops queue/dispatch                            | operation/project queue held; not a Case lifecycle         |
| external ticket is closed                                            | provider item closed; not a Continuity status              |

There is no Case `paused`, `resumed`, `closed`, or generic `verified` lifecycle state. A tracker closure can propose a specification change, cancellation Decision, or completion review, but never maps to an undefined state.

### 8.3 Run Plan

A Run Plan binds every material input:

```text
plan_id
project_id
case_id / case_revision / case_spec_digest
source:
  repository_identity
  base_commit
  base_tree
  dirty_state_policy
external_revisions[]
profile_snapshot_digest
procedure_id / version / digest
check_snapshots[]
policy_snapshot_digest
brief_and_context_digests[]
worker_profile_digest
isolation_profile
capability_envelope
scheduling_policy_digest / class / exclusion_scopes[]
verification_plan
resource_and_model_budget
retention_profile
created_at
expires_at
plan_digest
```

The plan contains an enforceable capability envelope, not fictitious predictions of the exact files an adaptive coding agent will change. Actual changes and effects are compared with the envelope.

Case acceptance answers, “Do we accept this intended outcome?” A separate `run-authorization` or `mutation-approval` Decision answers, “May this exact plan be queued under these capabilities?” A reviewed policy may produce an equivalent recorded authorization for explicitly allowed low-risk plans. Case acceptance never substitutes for it.

The engine calculates Decision applicability. It does not merely check that a cited Decision ID exists or choose the last Case Decision. Applicability includes:

- approved status;
- authenticated principal and actor mapping;
- exact target version and plan digest;
- Procedure, Check, Profile, policy, worker, and isolation digests;
- material external revisions and source baseline;
- allowed effect classes and resource ceilings;
- expiry, revocation, and single-use rules.

API, MCP, connectors, and workers never submit a preconstructed arbitrary Decision object. They request a Decision or submit a bounded observation; the engine constructs the accepted record.

Every human Decision targets a canonical server-generated `ReviewPackage`, not a loose collection of UI fields:

```text
review_package_id / digest
decision_kind
target identity / version / digest
plain outcome and consequence
material changes from prior accepted/authorized target
capability additions, removals, and unchanged grants
concrete known effects and containment
effect classes that may be requested later
source/external freshness
required Checks and assurance predicates
budget / expiry
policy-required rationale?
technical references under progressive disclosure
```

The plain summary is produced from bounded structured facts and versioned templates; technical digests remain available. A Decision binds the exact review-package digest as well as the target. A plan approval covers a concrete effect already shown and unchanged when policy permits; Studio must not routinely ask again. A later effect needs a separate Decision only when it was not concrete at plan time, materially changed, is higher risk, or policy explicitly requires dispatch-time confirmation.

The primary action states its consequence, for example:

> **Approve and enqueue**  
> Permits the selected worker to modify an isolated clone and request branch publication. It may start immediately. It cannot merge or deploy. Authorization expires in two hours.

### 8.4 Live authorization-context revalidation

Immediately before claim and again before every external effect, recompute an authorization-context digest over all material fields. If it differs:

- the worker does not launch, or the pending effect does not dispatch;
- the Run Plan becomes stale;
- the reason and field-level semantic diff enter Attention;
- a new plan and, when required, a new Decision are created.

An unrelated comment need not invalidate authority if the reviewed connector mapping classifies it as non-material. Title, body/acceptance criteria, source revision, base commit, scope, Procedure, Checks, policy, capability envelope, and isolation are material by default.

An external priority does not control queue priority directly. A reviewed mapping or Case revision must make it effective; otherwise an untrusted tracker user could starve other work.

### 8.5 Run state axes and execution epochs

A Run should not use one ever-growing status enum. Record:

- **lifecycle:** planned, queued, active, finished, cancelled;
- **execution outcome:** pending, succeeded, failed, interrupted, unknown;
- **verification outcome:** pending, passed, failed, inconclusive;
- **attention:** derived from accepted and operational facts.

Each worker claim creates an `execution_epoch_id` and fencing epoch. The same `run_id` survives a process restart only when:

- the plan digest is unchanged;
- the last checkpoint is durable and declared resumable;
- the workspace and candidate tree reconcile;
- the worker session can be resumed or restarted without repeating unknown effects;
- authority is still applicable.

Changed source, Procedure, policy, capability, model escalation, or semantic retry creates a new Run linked by `prior_run_id`. A transport recovery within the same immutable plan may create a new execution epoch inside the same Run. A crash mid-command or mid-effect is `unknown`, not automatically retryable.

### 8.6 Event and schema changes

The v2 event family should include at least:

```text
signal.captured
signal.correlated
case.spec.proposed
case.spec.accepted
case.cancelled
run.plan.created
run.queued
run.execution.started
run.checkpoint.recorded
run.execution.finished
run.cancellation.requested
check.evaluated
effect.intent.recorded
effect.observed
run.verification.recorded
case.completed
decision.recorded
artifact.accepted
```

`signal.captured` replaces the misleading future use of `signal.accepted`: capture is a durable observation with no mutation authority. Legacy `signal.accepted` remains replayable as its historical schema and is upcast semantically for projections.

The stable transition envelope version is separate from per-event payload versions. A decoder registry ties event type to supported versions and deterministic upcasters. Unknown required events fail with transition, state head, and sequence context; projections never return plausible partial state.

### 8.7 System-wide consequences

- **Domain/contracts:** add Case specification, Run Plan, authorization-context, state-axis, and typed attention schemas. Split template step definitions from Run step instances.
- **Core:** engine functions accept bounded requests and authenticated principal context, validate applicability and all cross-record identity constraints, and construct records internally. Worker-reported IDs, condition mappings, and effects are never trusted.
- **Storage:** plans and accepted definitions are immutable artifacts in the state channel. Projection tables index current revision and historical versions.
- **Runtime:** a Run can be planned without invoking a model or preparing a workspace. Claim-time staleness is deterministic and cheap.
- **CLI/API/MCP:** `run plan`, `case decide`, `run decide`, `run enqueue`, `run follow`, and `run reconcile` become distinct commands/capabilities. Each human intent maps to one atomic application command. A compatibility `run start --wait` may compose planning/enqueue only when an exact authorization already exists or an interactive policy flow explicitly obtains it; it cannot infer a Decision.
- **Studio:** Decision panels show the exact plan diff, source SHA, external revision, definitions, isolation, capabilities, budget, expiry, and stale reason. “Approve & start” becomes “Approve and enqueue” unless immediate claim is guaranteed.
- **Security:** Case acceptance can no longer accidentally authorize mutation. Revocation and staleness apply at every effect boundary.
- **Migration:** every legacy Case becomes revision 1. Legacy failed/blocked Cases project as accepted/open plus an attention facet. Existing Runs remain historical; their Case-acceptance Decision cannot authorize a new mutating plan.
- **Cost:** more explicit records and UI are required. The gain is that authority becomes enforceable and inspectable instead of inferred from lifecycle position.

### 8.8 Acceptance gates

- A Decision for plan A cannot authorize changed source, base, Procedure, Check, policy, worker, isolation, budget, or capabilities.
- A material tracker revision observed after approval prevents claim.
- Case acceptance alone cannot start a mutating Run.
- Failed verification leaves the Case open and permits a reviewed new plan.
- A same-plan recovery preserves Run identity; model escalation or semantic retry creates a linked Run.
- A worker cannot forge Case, Check, condition, result, effect, or step identities.
- Studio explains every stale plan by field, not only by opaque digest.

## 9. Refactor R4 — separate inference, delegation, workspace management, and independent verification

### 9.1 Decision

Keep Procedures typed and sequential, but split the current `agent` concept:

```text
command       bounded, reviewed command reference
inference     one bounded structured answer from a model/replay/submission channel
delegation    long-running coding actor in a managed workspace
check         versioned independent evaluation against an exact subject
```

Do not introduce a general workflow DAG. Failure stops the current semantic path; remediation or escalation is a new Run. Internally, independent Checks may execute in parallel when their declared dependencies allow it.

### 9.2 Definition and instance contracts

The current shared `ProcedureStep` shape mixes template fields with runtime status. Replace it with:

- `ProcedureStepDefinition`, a tagged union with no runtime status;
- `RunStep`, the immutable resolved instance;
- `StepAttempt` or execution epoch data in operational state;
- named typed inputs and outputs rather than “the preceding command/agent step.”

Each step definition declares:

```text
step_id
executor
input_bindings
output_schema
timeout
resource_limit
retry_class
required_capabilities
safe_pause_boundary
on_failure
```

Retries are restricted to transport or explicitly idempotent operational attempts. A failed Check, changed plan, or request for more capability is a semantic event and generally a new Run.

### 9.3 Pinned Markdown Briefs

Factory's plain Markdown workflow is useful ergonomically but too weak as authority. A `delegation` step may reference an accepted Markdown Brief:

```text
brief_id
version
digest
objective
constraints
handoff_schema
```

The Procedure remains the typed executable contract. The Brief supplies human- and agent-readable guidance and is snapshotted with the other accepted artifacts. It cannot override capabilities, worker settings, Checks, policy, or timeout.

### 9.4 Inference versus worker catalogs

Replace one ambiguous Model Catalog surface with:

- **Inference Route Catalog:** bounded direct model, replay, or external-submission channels; exact requested model/effort/context recipe and provider-reported usage.
- **Worker Profile Registry:** Codex CLI, Claude Code, human, or another coding runtime; adapter version, requested model/effort where meaningful, isolation backend, template digest, capability compatibility, and resume support.

For an external worker, the actual model may be a reported claim rather than independently enforceable. Product truth records requested, reported, and verification status separately. Mutable pricing and relative cost labels remain estimates/telemetry, not immutable truth.

The existing `agent` steps migrate to `inference`; they must never be silently reinterpreted as coding workers.

### 9.5 Workspace and worker boundary

Never run a coding actor or project command in the developer's canonical checkout.

Containment profiles:

1. **Trusted-host workspace isolation:** a standalone managed clone for explicitly trusted local commands and migration. Continuity does not intentionally inject state or credentials, but a process under the same OS user can discover host resources. It is visibly lower-assurance and is not an autonomous-delegation or untrusted-verifier boundary.
2. **Enforced sandbox:** minimum completed profile for autonomous delegation, untrusted candidate code, and high-assurance verification. It uses a separate OS identity plus an enforceable mount/MAC/namespace boundary, or a microVM, with a private clone/home, no state or data-root access, no host sockets or network by default—with exactly one sanctioned channel, the supervisor-issued per-Run broker endpoint (run-scoped MCP and structured handoff), explicitly injected into the sandbox (bind-mounted socket, vsock, or pinned loopback allow) and named in the Run Plan's capability envelope and isolation profile—brokered credentials, and CPU/memory/disk/inode/time limits.
3. **Stronger attested sandbox:** optional profile with a separate kernel, reproducible image/environment identity, measured policy, and independently validated attestation.

A linked worktree and a standalone same-user clone are workspace separation, not security sandboxes. A worktree also shares the repository object database. Neither is a high-assurance worker boundary.

Docker's current [sandbox isolation documentation](https://docs.docker.com/ai/sandboxes/security/isolation/) is useful evidence for separate kernels, clone mode, network policy, and credential proxying, but Continuity must not assume Docker's direct-mount default is safe. The workspace mode, product version, template digest, network policy, and credential policy are pinned in the Run Plan.

Git itself is an execution boundary. Supervisor and verifier operations use:

- sanitized system/global Git configuration;
- disabled hooks, filters, aliases, fsmonitor, and unsafe protocol helpers;
- explicit submodule policy;
- no local-clone hard links, object alternates, replace refs, or inherited object database;
- no SSH agent or credential inheritance;
- exact managed-root and symlink/path checks;
- object-based candidate import where practical.

### 9.6 Structured handoff

A delegation worker returns observations, not authority:

```text
candidate_commit / tree_digest
structured_summary
named_artifacts[]
reported_changed_paths[]
requested_effects[]
checkpoint
runtime/session metadata
bounded activity tail
```

The supervisor independently computes the candidate diff and tree identity. Out-of-envelope changes pause before publication and request new authority. Worker prose remains diagnostic.

### 9.7 Independent verifier

After worker handoff:

1. stop or fence the worker;
2. import the exact candidate commit/tree;
3. create a fresh verifier workspace or sandbox;
4. use the accepted Check definitions and verifier environment;
5. deny network and credentials unless a Check explicitly requires a brokered capability;
6. bind every Check result and Proof reference to the candidate digest, Check digest, and verifier profile;
7. let the Case Engine decide completion.

Repository test commands are untrusted code too. They run inside the verifier boundary. An agent-authored TAP/report cannot be the sole completion proof.

### 9.8 System-wide consequences

- **Domain/contracts:** add `DelegationStepDefinition`, `WorkerProfile`, `WorkerSnapshot`, `StructuredHandoff`, named step bindings, verifier profile, and Proof assurance fields. Rename legacy `agent` semantics to `inference`.
- **Storage:** worker sessions, process IDs, heartbeats, activity tails, and workspace ownership are operational. Candidate tree, exact handoff facts, Check results, and required Proof references are accepted truth.
- **Runtime:** introduce `WorkerRuntimePort`, `WorkspacePort`, `VerifierPort`, process-group/cgroup supervision, streaming output caps, and resource quotas. The current command executor must terminate and reap descendant processes, not only the parent.
- **CLI/API/MCP:** expose worker status and recovery as queries/actions. A run-scoped MCP broker gives the delegated actor only the current plan resources and allowed tools.
- **Studio:** Run detail shows worker runtime, isolation, effective capabilities, lease/epoch, last activity, timeout, checkpoint, candidate SHA, resume eligibility, and independent verification separately.
- **Security:** enforced-sandbox workers cannot read the state repository, operational DB, host home, unrelated repos, host sockets other than the sanctioned per-Run broker endpoint, or raw tokens. A verifier executing candidate/repository code is at least as isolated as the worker. Trusted-host mode makes no contrary claim.
- **Migration:** current command/check behavior can remain as adapters during the split. Trusted in-place execution is removed from the completed default, not silently upgraded.
- **Cost:** standalone clones and microVMs consume disk and startup time. Capacity and cleanup become user-visible operational concerns.

### 9.9 Acceptance gates

- Enforced-sandbox worker attempts to read or mutate state, operational DB, canonical checkout, host home, credentials, host sockets other than the sanctioned per-Run broker endpoint, or unrelated repos are denied by the OS/VM boundary and tested; trusted-host mode is never credited with that gate.
- Hostile Git hooks/config/filters/submodules cannot execute in the supervisor.
- Descendant processes, inherited pipes, stdout/stderr floods, fork bombs, disk and inode exhaustion, and timeout races are bounded.
- Verification runs against the exact candidate tree in a fresh environment.
- Exit zero plus failed Check remains unverified.
- PR head drift after verification renders “verified at SHA; current head differs.”
- A retained workspace can be inspected, reconciled, and cleaned only by exact recorded identity under the managed root.

## 10. Refactor R5 — replace ambient mutation with capability grants and a typed Effect Broker

### 10.1 Decision

Make all high-assurance external mutations supervisor-mediated.

The Procedure declares required effect classes; the Run Plan resolves them into a bounded envelope; the Decision or policy authorizes that exact envelope; the worker may request concrete effects; the engine validates them; and the Effect Broker dispatches them from an outbox.

Representative capability classes:

```text
project.read
workspace.write:<path-scope>
process.execute:<bound-command>
network.connect:<destination>
vcs.publish_candidate:<repository>/<ref-namespace>
vcs.open_or_update_pr:<repository>
tracker.comment:<connection/container/item>
tracker.transition:<connection/container/item/allowed-state>
ci.request:<pipeline>
deployment.request:<environment>
```

A publish grant pins an exact ref or a reserved candidate namespace (e.g. `refs/heads/continuity/candidate/<run_id>/*`). The Effect Broker refuses publication to the state-replica namespace (`continuity/state/*`), the default branch, and any protected or deployment-bound branch. Because a push causes the provider to execute CI workflows defined in the pushed tree under repository credentials, candidate changes beneath CI-configuration paths (e.g. `.github/workflows/`) constitute a distinct effect class (`ci.config.change`) outside the default publish envelope and require their own Decision.

Grants include principal/worker, Run Plan digest, source baseline, resource scope, limits, expiry, revocation, fencing epoch, and whether additional human confirmation is required.

Friendly Observe/Guide/Execute modes may remain as UI presets, but they are not the stored authority model. `observe` migrates to an explicit safe capability set. Existing `guide` and `execute` configurations require review; they never silently become broad grants.

### 10.2 Effect lifecycle

```text
planned
authorized
dispatching
observed_applied
failed
needs_reconciliation
cancelled
```

The accepted effect intent and its authorization are recorded together. SQLite projects the intent into the outbox. Dispatch:

1. claims with a fencing token;
2. revalidates current authority and external revision;
3. reads external state before writing;
4. durably records the delivery attempt in `effect_delivery_attempt`—including the exact provider idempotency key or marker that will be used—before any network call; recovery and any authorized retry reuse that exact key and never mint a fresh key for the same Effect Intent;
5. uses provider idempotency where available;
6. applies the narrow operation;
7. observes the result;
8. records an accepted `effect.observed` or reconciliation-required transition.

A network call may succeed while its acknowledgment is lost. Exactly-once is impossible in general. Recovery searches for an effect marker, candidate branch, PR, comment, status, or deployment using stable provider identity and Continuity effect ID. It adopts an observed result or requests human reconciliation; it does not blindly call again.

The transactional outbox is used to avoid the database/update dual-write problem, while accepting at-least-once delivery and idempotent consumers as described in the [AWS transactional outbox guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html). In Continuity, the authoritative intent is the Git transition; SQLite is its dispatch projection.

### 10.3 Local and external effects

Workspace edits are contained candidate changes, not yet external repository effects. The supervisor records the independently observed diff. Publishing a branch, opening/updating a PR, changing a tracker, requesting CI, or deploying is an external effect.

The human merge boundary remains external and independent. A Procedure may Check that a PR or CI result exists at an exact revision, but Continuity does not bypass branch protection or infer verification from mergeability.

An opt-in “agent-managed external effects” compatibility profile may exist, but it is explicitly lower assurance:

- the worker's effect is reported, not broker-enforced;
- reconciliation is mandatory;
- raw credentials are still minimized;
- Studio never displays it as equivalent to brokered execution.

### 10.4 MCP and credentials

The run-scoped MCP server is a capability broker, not a token proxy. It:

- derives the worker principal and Run from the session;
- exposes only allowed tools/resources;
- checks plan digest, fence, expiry, and scope on every call;
- never passes through a client-supplied downstream token;
- records elevation and effect causation.

MCP's current security guidance explicitly forbids token passthrough and recommends progressive least-privilege scopes in its [security best practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices). Connector credentials remain in the supervisor/keychain and are injected only for the exact brokered request.

### 10.5 System-wide consequences

- **Domain/contracts:** add Capability Envelope, Grant, Effect Intent, Effect Observation, Reconciliation, and revocation schemas. Decisions target exact plan/effect digests.
- **Storage:** effect intent/receipt is accepted truth; claims, attempts, rate limits, and backoff are operational.
- **Runtime:** Effect Broker owns provider clients and idempotency/reconciliation strategies. Workers lose ambient `gh`, Jira, deploy, and raw Git-push authority in high-assurance mode.
- **CLI/API/MCP:** external actions become typed commands with dry-run/preview where meaningful. Human-only grants are absent from agent MCP scopes.
- **Studio:** approval shows containment and rollback semantics by effect, not one misleading “reversible” badge. Effect timelines distinguish pending, applied, failed, and unknown.
- **Security:** revocation is checked at claim and every dispatch boundary. Credential values never enter Project Profile, state, logs, prompts, evidence, or worker environment.
- **Migration:** read-only and workspace-only paths ship before external effects. The first brokered provider action must prove call-success/result-persist-failure recovery before connectors can mutate.
- **Cost:** typed providers are more work than asking an agent to run a CLI. The benefit is enforceable authority, auditability, and bounded credentials.

### 10.6 Acceptance gates

- An out-of-envelope worker request cannot dispatch.
- Authority revoked after worker launch prevents later effects.
- Effect success followed by persistence failure is discovered and adopted without duplicate mutation.
- Provider without idempotency produces `needs_reconciliation`, not an exactly-once claim.
- Webhook echo from an outbound effect does not loop.
- Manual external edits racing the outbox are detected by expected revision.
- Agents cannot invoke human-only Decisions or obtain raw provider tokens.
- A worker candidate that adds or modifies CI-configuration paths cannot publish under the default envelope; publication pauses for its own `ci.config.change` Decision.
- The broker refuses publication to the state-replica namespace, the default branch, and protected or deployment-bound branches.
- Direct merge, protected-branch bypass, and unrestricted deployment are absent from the high-assurance worker surface.

## 11. Refactor R6 — make external backlogs collaboration surfaces, not Continuity's database

### 11.1 Decision

Continuity should support GitHub Issues and Projects first and Jira second, but it should not replace its accepted domain truth with either provider's object model. Nor should it create an independent, manually curated second backlog.

The boundary is:

| Concern                                                                          | System of record                                      |
| -------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Issue title/body, discussion, assignee, sprint, provider labels, provider status | External tracker                                      |
| Accepted outcome, scope, constraints, required Checks, risk and success criteria | Versioned Continuity Case Specification               |
| Authorization to act                                                             | Continuity Decision over an exact Run Plan            |
| Run, effect, Check, and Proof facts                                              | Continuity state channel                              |
| Branch, pull request, CI, deployment, and release state                          | Their native providers, referenced at exact revisions |
| Tracker-facing progress/comment/status                                           | Derived outbound Continuity effect                    |
| Webhook receipt, delivery attempt, cursor, lease, rate limit                     | Local operational state                               |
| Cross-project search and summary                                                 | Rebuildable Studio federation index                   |

This makes an external item a source, discussion venue, and delivery surface. It does not let a mutable label or board column silently redefine an accepted Case. A person may explicitly accept a proposed Case Specification revision derived from a tracker change.

Factory's useful lesson is the operational shape of a Source and its cursor, not that GitHub should become universal product truth. Factory currently treats supported GitHub issues as triggerable work and includes Jira as an illustrative source; its daemon still needs internal claim, lease, and execution state. Continuity has a stronger domain boundary because it must preserve accepted intent, authorization, independent verification, and Proof.

### 11.2 Stable external references

Add a closed `ExternalWorkItemRef` contract:

```text
provider                    github | jira
connection_id               local credential/configuration identity
account_or_site_id          stable provider tenant identity
container_id                repository, project, or board identity
item_id                     immutable provider object identity
display_key                 mutable human-facing number/key
url                         display/navigation only
role                        origin | discussion | delivery | evidence
observed_revision           provider revision token when one exists
observed_content_digest     canonical digest of material mapped fields
```

Case identity remains a Continuity URI and is never derived only from `owner/repo#number`, a Jira key, title, URL, or board position.

The cardinality is many-to-many:

- one Case may cite an issue, a design discussion, a pull request, and a deployment;
- one issue may motivate more than one Case;
- one GitHub issue may appear as multiple Project items with different field values;
- a Jira issue key may change while its immutable item ID remains stable.

GitHub's issue node ID and Project item ID are distinct. Project fields belong to the Project item, not to the issue itself. The connector must preserve that distinction rather than flattening it into one generic ticket record. GitHub documents both the GraphQL Project API and separate Project item webhook events in its [Projects automation documentation](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-api-to-manage-projects).

### 11.3 Connector contract

A typed connector implements only these ports:

```text
observe_changes(cursor, filter) -> ObservationPage
fetch_item(stable_ref)          -> WorkItemSnapshot
validate_mapping(mapping)       -> MappingDiagnostics
plan_effect(intent)             -> ProviderEffectPreview
apply_effect(grant, preview)    -> ProviderEffectReceipt
reconcile_effect(effect_id)     -> ReconciliationObservation
health()                        -> ConnectorHealth
```

Provider code returns provider-neutral records plus an explicitly retained provider extension. It cannot emit Case transitions, grant itself authority, invoke a worker, or write state directly.

The first supported connector is deliberately narrow:

1. GitHub Issue observation by immutable node ID;
2. GitHub webhook plus polling reconciliation;
3. optional read-only GitHub Project field observation;
4. namespaced comments and Checks/statuses as typed outbound effects;
5. only then reviewed status/field projection;
6. Jira observation and comments;
7. only after the same reconciliation tests, limited Jira status projection.

An arbitrary executable “connector command” is not a first-class trusted extension. If retained for advanced deployments, it runs out of process with a versioned JSON protocol, no inherited credentials, strict output and time limits, and the lowest assurance label.

### 11.4 Inbound observation flow

Webhook delivery is an optimization, not the only source of truth:

```text
provider delivery
    -> authenticate and bound body
    -> durable local inbox receipt
    -> immediate success response
    -> parse/normalize
    -> fetch authoritative current provider state when required
    -> accepted Signal observation
    -> deterministic correlate/propose
    -> Attention item if human judgment is required
```

GitHub recommends responding rapidly, processing asynchronously, using the delivery identifier, and supporting redelivery in its [webhook best practices](https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks). Jira provides webhook registration and failed-delivery behavior through its [webhook APIs](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-webhooks/). Continuity should still poll because deliveries can be delayed, disabled, filtered, or lost and because local-first installations may have no publicly reachable endpoint.

The durable inbox is recovery-critical local operational state. It is size-bounded, encrypted or permission-isolated according to policy, and stores only what is needed to retry normalization. Once accepted, the canonical Signal and the digest/reference of any retained raw payload enter the Git state channel. A `2xx` is sent only after the receipt is durable.

Use a CloudEvents-shaped observation envelope:

```text
spec_version
observation_id
source
provider_delivery_id?
subject
type
occurred_at?
received_at
connection_id
mapping_version
provider_item_id
provider_revision?
material_digest
raw_evidence_ref?
actor_claim?
```

CloudEvents defines `source` plus `id` as a uniqueness boundary and expects consumers to handle duplicates; see the [CloudEvents specification](https://github.com/cloudevents/spec). Continuity's stronger deduplication key is scoped by connector, tenant, stable item, provider revision or material digest, target Case, and mapping version. A repeated delivery can therefore be recorded diagnostically without producing a second proposal.

Polling cursors must distinguish:

- a complete page from a partial or rate-limited page;
- high-water time from provider revision;
- provider deletion/permission loss from an empty result;
- successful scan from stale or unavailable scan.

A cursor advances only after the corresponding observations are durably accepted. Full reconciliation periodically revisits an overlap window.

### 11.5 Correlation and proposal policy

Inbound changes are Signals. They never transition a Case or authorize a Run by themselves.

Deterministic mappings may:

- attach an exact external reference;
- update a non-authoritative observed snapshot;
- suppress an exact duplicate;
- propose a new Case;
- propose a Case Specification revision;
- propose a reviewed Case cancellation or, when exact completion policy is already satisfied, completion;
- create an Attention item when correlation is ambiguous.

They may not:

- turn a label into execution authority;
- mark a Case verified because a board column changed;
- overwrite accepted success criteria;
- auto-close a Case because a remote issue closed;
- select one of multiple plausible Cases silently.

Mapping rules are versioned project configuration accepted into the state channel. A remapping replays observations into a preview and shows the delta before acceptance. Changes to external mutable content do not retroactively change an already authorized Run Plan.

### 11.6 Outbound projection and loop prevention

Outbound updates are Effect Intents handled by R5. Each mapping names:

- the Continuity transition that may propose the update;
- the exact target connection/container/item/field;
- the rendered value or namespaced comment schema;
- expected provider revision;
- required capability and human-confirmation policy;
- idempotency marker and reconciliation query;
- whether a remote manual edit wins, blocks, or creates Attention.

Prefer additive, namespaced surfaces: a Continuity Check, one updatable status comment, a link to the Case, or dedicated provider fields. Do not repeatedly rewrite the issue body or appropriate generic labels by default.

Every outbound artifact carries a stable Continuity effect identity where the provider permits it. The inbound connector recognizes that identity and records the provider observation without producing a causation loop. Digest equality is only a fallback; it is not enough when another actor can independently produce the same value.

`Run/subject verification passed` or `Case completed` must not automatically mean `issue Done`. The mapping may propose that effect, but policy determines whether it requires confirmation. A Run's exact subject can be verified while other Case completion conditions or rollout work remain open; an issue can be closed administratively without meeting Continuity's Case completion policy.

### 11.7 GitHub Projects and Jira product behavior

GitHub Projects support should be presented as a mapping and view:

- choose organization/project and query;
- preview matched items and field schema;
- map selected fields into observed metadata or outbound projections;
- show permission, cursor, webhook, and polling health;
- require review before any write mapping is enabled.

It is not a mandatory runtime dependency and does not convert the Project board into the Continuity Case Engine.

Jira support follows the same contract. Status transitions need explicit transition IDs and revision checks; Jira keys are display values; site identity and immutable issue ID are retained. Unsupported workflow transitions become reconciliation/Attention, not an inferred “nearest” status. Connector-specific richness is allowed behind typed extensions, but common semantics must not be weakened to the least-common denominator.

### 11.8 Cross-project federation

Continuity Studio needs an all-project workbench without creating a global domain ledger.

The supervisor maintains a local project registry and rebuildable federation index:

```text
project_id
display_name
source_worktree_location
state_repository_location
remote_state_replica?
profile_revision
last_projection_revision
last_observation_at
health/freshness
```

Each Case has exactly one home Continuity Project and one authoritative state history. An all-project query merges projections and always carries `project_id`, state revision, health, freshness, requested-project count, current-project count, unavailable-project identities, and coverage time. Scope is explicit in the URL and response. A known zero is distinct from unknown because one Project did not answer.

Cross-project relationships use typed Case references only in this refactor; there is no coordinator lifecycle, global ledger, or atomic multi-repository transition. A future coordinator Case is deferred until concrete semantics exist for child staleness, cancellation, completion, and partial availability.

This is intentionally not a shared server. The completed local-first target has one user's supervisor and credentials. A future team product would require a separate identity, authorization, tenancy, and availability design; a remotely accessible Studio is not smuggled into this refactor.

### 11.9 System-wide consequences

- **Domain/contracts:** add external reference, observation envelope, mapping revision, provider snapshot, connector health, and federation DTOs. Signal correlation retains exact mapping/version provenance.
- **State:** accepted Signals, mappings, external references, and effect receipts are portable. Inbox bodies, polling cursors, delivery attempts, rate-limit state, and federation indexes are local.
- **Runtime:** connectors are supervisor services. They cannot call the Case Engine except through validated application commands.
- **Project configuration:** declarative mapping candidates may live in the consumer repository, but an accepted digest is used at runtime. Credentials and tenant secrets never do.
- **CLI/API:** expose connection test, mapping preview, reconcile, cursor reset preview, and effect reconciliation. A reset cannot erase accepted observations.
- **Studio:** show tracker ownership and freshness; link out for discussion; never render external mutable fields as accepted scope without a clear “observed” label.
- **Security/privacy:** validate webhook signatures before parsing; cap compressed and expanded bodies; redact tokens and private item data from diagnostics; scope credentials by provider operation.
- **Operations:** use jittered backoff, provider rate-limit budgets, bounded overlap polling, dead-letter Attention, and explicit disabled/expired-auth states.
- **Migration:** existing source fingerprints become imported observation provenance, not global deduplication identity. Existing Cases remain valid without any tracker.
- **Cost:** a typed GitHub connector is a product, not a weekend adapter. Shipping it in layers protects the Case Engine from provider-driven complexity.

### 11.10 Acceptance gates

- Duplicate, reordered, delayed, and redelivered webhook events produce at most one material proposal.
- A webhook acknowledged immediately before process termination is recovered from the inbox.
- A missed webhook is found by polling without duplicating an already accepted observation.
- A GitHub issue in two Projects retains two Project-item identities.
- A Jira key change does not create a second external item.
- Changing a remote title, label, board field, status, or closure cannot mutate accepted Case scope or authorize execution.
- An outbound success with a lost response is reconciled without repeating a non-idempotent mutation.
- A user edit racing an outbound projection creates the configured conflict behavior.
- A connector lacking permission or returning a partial page cannot advance its cursor as healthy.
- Cross-project Studio results expose unavailable and stale projects and never pretend a partial result is complete.
- A project with no connector remains fully usable.

## 12. Refactor R7 — put one authenticated application API behind CLI, Studio, and MCP

### 12.1 Decision

The supervisor exposes one versioned application boundary. CLI, Studio, and operator MCP use the same query and command handlers; none reimplements domain transitions.

The transport topology is:

| Client            | Default transport                                | Identity source                                          |
| ----------------- | ------------------------------------------------ | -------------------------------------------------------- |
| CLI               | Unix-domain socket; named pipe on Windows        | local OS peer plus supervisor session                    |
| Studio            | supervisor-served loopback HTTP on a random port | short-lived same-origin session                          |
| Operator MCP      | local stdio or Unix socket                       | local OS peer plus configured operator grant             |
| Run-scoped MCP    | private per-Run endpoint                         | supervisor-issued worker session and Capability Envelope |
| Connector webhook | isolated connector ingress only                  | provider signature/installation identity                 |

The general operator API is never exposed merely to receive a webhook. A remotely reachable relay, if introduced, terminates into the narrow connector-ingress contract and has no Case command surface.

### 12.2 Principal and attribution

Every accepted command carries a server-derived principal:

```text
principal_id
principal_kind            human_local | worker | connector | system
authentication_method
session_id
delegated_by?
run_id?
grant_id?
display_claim?
```

The existing `--actor` value becomes an optional display claim. It cannot select a principal, acquire authority, impersonate a human, or satisfy a Decision policy.

Human Decisions additionally record:

- authenticated principal;
- decision type and exact target digest/version;
- presented risk/effect summary digest;
- interaction/session identity;
- decision timestamp assigned by the supervisor;
- optional rationale;
- expiry or invalidation condition.

For the local single-user product, OS-user possession is the human authentication boundary. The product must say that plainly. It must not imply team-grade non-repudiation or shared approval separation.

### 12.3 Versioned query and command surface

Use generated JSON Schema and OpenAPI documents under `/v1`. Queries return explicit projection revision, accepted-state revision, freshness, and partiality metadata.

Representative query routes:

```text
GET /v1/attention
GET /v1/projects
GET /v1/projects/{project_id}
GET /v1/projects/{project_id}/cases
GET /v1/projects/{project_id}/cases/{case_id}
GET /v1/projects/{project_id}/runs
GET /v1/projects/{project_id}/runs/{run_id}
GET /v1/projects/{project_id}/integrations
GET /v1/projects/{project_id}/state-health
GET /v1/audit
GET /v1/health
GET /v1/recovery/actions
```

`/v1/health` and the bounded emergency/recovery surface do not depend on normal projection tables. Query aggregates include server-evaluated `ActionAvailability` records; clients never infer permission or safety from status strings.

Mutations are application commands, not resource-shaped CRUD:

```text
POST /v1/commands/record-observation
POST /v1/commands/propose-case-spec
POST /v1/commands/decide-case-spec
POST /v1/commands/plan-run
POST /v1/commands/decide-run-plan
POST /v1/commands/enqueue-authorized-run
POST /v1/commands/decide-effect
POST /v1/commands/decide-artifact-promotion
POST /v1/commands/revoke-authorization
POST /v1/commands/cancel-run
POST /v1/commands/recover-run
POST /v1/commands/review-proof
POST /v1/commands/configure-connector
POST /v1/commands/reconcile-effect
POST /v1/commands/sync-state
```

Every mutation envelope includes:

```text
command_id                 caller-stable idempotency key
project_id
expected_targets[]         aggregate identity plus exact version/digest
review_package_digest?     required for a reviewed Decision
observed_state_revision?   diagnostic only; not a global concurrency lock
payload
client_context?            presentation provenance only
```

`accept-case-spec` is removed as a separate public intent; `decide-case-spec` records approve/reject and, on approval, accepts that exact revision in one transition. `decide-run-plan` records the Decision and exact authorization atomically. `decide-effect` does the same for a separately reviewed Effect Intent. There is no caller-constructible generic `record-decision`. `start-run` exists only as a CLI compatibility composition over explicit commands and cannot infer or manufacture authority.

`record-observation` durably captures a human Signal (`signal.captured`) per 13.4's **Record observation** entry. `propose-case-spec` records a Case Specification revision proposal (`case.spec.proposed`); it is the command behind 13.4's **Propose Case** entry and the shared handler invoked internally, under a connector principal, for connector-derived proposals. `plan-run` constructs and records the immutable Run Plan (`run.plan.created`) from an accepted Case revision—the command 8.7's distinct `run plan` verb maps onto—so `decide-case-spec` and `decide-run-plan` always have a server-constructed target and ReviewPackage to bind. `decide-artifact-promotion` records the reviewed acceptance of a Procedure, Check, policy, or Brief artifact per 6.3 and 19.11. When the state channel is healthy, `revoke-authorization` records a revocation Decision transition against an exact grant or plan digest; affected plans surface as `stale_authorization` Attention items. This enumeration is the complete v1 accepted-transition command surface; the authoritative machine-readable enumeration, including the operational command family below, is the generated OpenAPI manifest of 15.2.

The response contains:

- one disposition: `accepted`, `already_applied`, `conflict`, or `rejected`;
- transition ID/new revision or original receipt when applicable;
- typed error/recovery details when not accepted;
- an optional scheduled-operation ID/status.

Acceptance and a pending operation are therefore not mutually exclusive.

Distinct from accepted-transition commands, an explicitly operational command family remains available while accepted transitions are frozen:

```text
POST /v1/operations/emergency-stop      # fence/stop one worker or all workers
POST /v1/operations/hold-dispatch
POST /v1/operations/release-dispatch
```

These commands write recovery-critical operational state only—fences, claim suspension, outbox suspension—and record no accepted transition. Their responses use a distinct disposition set: `applied_operationally`, `already_applied_operationally`, or `rejected`. Their idempotency receipts live in the recovery-critical `operations_*` tables rather than in an accepted transition, and the family remains available in every accepted-write-frozen condition of the 13.11 gating table; `cancel-run` degrades to this operational path when the state channel is frozen. Per 13.11, these operational receipts are the records reconciled into canonical Audit after state safety returns.

No HTTP request holds a domain write transaction across a model call, command execution, provider request, or Check. Long work is scheduled after the short accepted transition and observed by subsequent transitions.

`review-proof` records a human acknowledgment, dispute, or request for re-verification. It cannot create a Proof fact, change a Check outcome, strengthen an assurance dimension, or complete a Case. A fenced verifier uses a separate authenticated internal `record-check-observation` command; the engine validates exact subject, definition, principal, fence, and assurance evidence, constructs the Proof fact, and evaluates completion policy. An exception changes policy/Case intent through its own exact Decision—it never masquerades as Proof.

### 12.4 Errors and concurrency

Define stable error families:

```text
validation/*
not_found/*
conflict/stale_revision
conflict/stale_plan
authority/missing
authority/expired
authority/revoked
state/diverged
state/unsynced_policy
operation/already_claimed
operation/reconciliation_required
projection/rebuilding
connector/unavailable
evidence/missing
evidence/corrupt
```

HTTP status is a transport mapping, not the client contract. Studio and CLI render the stable code and supplied recovery actions. Unknown errors receive a correlation ID; secrets, command output, prompts, and provider bodies are absent.

ETags may optimize query caching. Mutation concurrency uses exact target versions/digests and command ID; a projection revision is never accepted as domain authority. The server builds a transition against the current global head and performs the Git CAS. If an unrelated transition wins first, it reloads, proves that all target aggregates, review package, authorization context, and policy inputs are unchanged, and retries within a bound. A material target change produces a conflict. Users do not lose a reviewed approval merely because an unrelated connector or Run advanced the global head.

### 12.5 Live updates

Studio uses Server-Sent Events only as invalidation hints:

```text
event_id
project_id?
resource_kind
resource_id?
accepted_state_revision?
projection_revision
```

On an event, reconnect, gap, supervisor restart, or `Last-Event-ID` mismatch, Studio refetches canonical queries. It does not build an authoritative client-side event projection. Updates are coalesced and bounded so a noisy Run cannot starve keyboard or screen-reader interaction.

The session credential is never placed in an SSE URL. SSE is same-origin and uses the same short-lived session.

### 12.6 Local HTTP security

The Studio server:

- binds only to loopback and a random port by default;
- serves the exact built Studio assets itself;
- establishes a short-lived, `HttpOnly`, `SameSite=Strict` session through a one-time bootstrap;
- enforces an exact Origin allowlist and CSRF token on commands;
- rejects wildcard CORS and DNS-rebinding Host values;
- sets a restrictive Content Security Policy;
- rate-limits bootstrap and mutation routes;
- never persists the session secret in the consumer project or browser local storage.

The bootstrap capability is generated with high entropy and stored only in the supervisor data root with owner-only permissions. The implementation spike must choose a launch/exchange flow that does not leave reusable credentials in shell history, process lists, browser history, logs, or referrers.

If a user explicitly enables a fixed port or LAN access, the supervisor fails closed until a different, documented TLS and authentication profile exists. That profile is outside the scope of this refactor.

### 12.7 MCP surfaces

Operator MCP exposes bounded query and command tools appropriate to the authenticated local human. Run-scoped MCP exposes only the resources and effects in the Capability Envelope.

Run-scoped tools never include:

- accepting or changing a human Decision;
- changing a Case Specification;
- issuing a new grant to themselves;
- reading unrelated Projects/Cases/Runs;
- raw credential retrieval;
- arbitrary host command or path access;
- disabling Check or Proof policy.

Every tool schema includes expected revision/digest where concurrency matters. Tool results distinguish requested, accepted, dispatched, observed, and verified. A natural-language “done” response from an MCP client has no transition semantics.

### 12.8 CLI behavior

The CLI becomes a thin, scriptable API client:

- machine-readable JSON is stable and versioned;
- human output is a presentation layer over the same DTO;
- exit codes map to stable error families;
- `--wait` observes an operation and never keeps the writer lock;
- all mutation commands require or discover the same supervisor;
- completion and shell integration query metadata without mutating.

A clearly named `continuity inspect --offline` may read a verified state-channel revision when the supervisor is unavailable. It is read-only, does not use SQLite projections, reports that operational state may be missing, and cannot be extended into an alternate writer.

### 12.9 System-wide consequences

- **Domain/application:** command handlers become the only public transition path. Transport identity and domain authority remain separate types.
- **Contracts:** generate request, response, query, error, SSE, and MCP schemas from one canonical package. Ban hand-written Studio replicas of domain enums.
- **Storage:** API responses expose accepted revision and projection freshness. Sessions and command-response caches are local operational records.
- **Runtime:** command handling records a short transition and enqueues work; operations report back through validated internal commands.
- **CLI:** direct construction of `ContinuityApp` and direct ledger writes are removed after cutover.
- **Studio:** fixture callbacks and in-browser lifecycle simulation disappear. Optimistic UI is allowed only for reversible presentation state; commands remain pending until accepted.
- **Connectors:** provider ingress is physically and logically narrower than operator ingress.
- **Security:** principal is derived by the server; loopback is not treated as authentication; MCP worker scope is per Run.
- **Compatibility:** support an API compatibility window and explicit schema negotiation. Do not maintain two domain implementations to preserve old CLI internals.
- **Operations:** `doctor` reports socket/session permissions, state/projection revision lag, SSE connectivity, and connector ingress separately.

### 12.10 Acceptance gates

- CLI, Studio, and operator MCP produce byte-equivalent command payloads for the same operation and reach the same handler.
- Supplying another name through `--actor` cannot change the authenticated principal.
- A stale target aggregate, review package, or authorization-context digest yields a conflict and cannot partially apply; an unrelated global-head advance may be retried transparently.
- Reusing a command ID with the same digest returns the original result; reusing it with a different digest is rejected.
- Killing a request during a long operation does not leave the domain writer locked.
- Studio reload and SSE gap reconstruct the same view from queries.
- A malicious website cannot issue a loopback command through CORS, CSRF, DNS rebinding, or a leaked reusable URL.
- A run-scoped MCP client cannot enumerate or mutate another Run.
- Connector ingress cannot invoke an operator command.
- Offline inspection cannot create a transition, claim an operation, or imply current operational health.

## 13. Refactor R8 — rebuild Studio as an attention and assurance workbench

### 13.1 Decision

The current Studio is valuable design evidence and a rich scenario library, but it should not be incrementally wired to production. Its fixture types, local callbacks, presentation modes, and simulated transitions currently form a second product model. The completed Studio should be rebuilt against the canonical API and retain only deliberately reviewed visual components and scenarios.

The primary navigation becomes:

```text
Attention
Cases
Runs
Projects
─────────
Audit
Settings
```

Global search, saved views, and a command palette are deferred utilities, not requirements for the runtime rewrite. Ship typed filters and route navigation first; add them only after privacy, indexing, scope, and action-availability contracts are stable. The primary information architecture answers six questions:

1. What requires my judgment or recovery action?
2. What outcomes have we accepted?
3. What is executing, verifying, interrupted, or complete?
4. Which project configuration and integrations govern this?
5. What accepted fact explains the current state?
6. Is the local system and its portable state healthy?

It is not a generic project-management dashboard and does not reproduce every issue from every connected tracker.

### 13.2 Migration of current Studio concepts

| Current concept                | Target                                                                               | Reason                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Now                            | removed as a destination; actionable content moves to Attention, active work to Runs | “Now” mixes urgency, activity, and progress                                    |
| Inbox                          | Attention filters; raw Signal history moves to Audit                                 | an inbox is a transport metaphor, not a domain lifecycle                       |
| Cases                          | retained and federated                                                               | Cases are accepted outcomes, not tickets                                       |
| Project                        | Projects index plus project route                                                    | multi-project work needs explicit scope and health                             |
| Automations                    | Project → Guardrails and Runtime                                                     | “automation” obscures Procedure, policy, capability, and executor distinctions |
| History                        | object Activity tabs plus global Audit                                               | users normally ask why this object changed                                     |
| Run Inspector modal            | full Run route with a bookmarkable local URL                                         | a large nested modal cannot carry recovery, Proof, and accessibility well      |
| Observe/Guide/Execute selector | policy presets during configuration; stored grants remain explicit                   | presentation presets cannot be authority                                       |
| presentation/detail mode       | local density and progressive-disclosure preference                                  | it must not change domain meaning                                              |
| global quick actions           | contextual commands plus command palette                                             | available authority depends on object/revision                                 |

The existing screens and fixtures become visual-regression and domain-scenario inputs. They do not remain imports in the runtime Studio bundle.

### 13.3 Attention is a typed decision queue

Attention contains only items with a meaningful action, deadline, risk, or blocked recovery path. Supported item kinds include:

```text
signal_correlation
case_spec_proposal
case_spec_revision_proposal
run_plan_approval
effect_approval
unsafe_or_ambiguous_decision
stale_authorization
required_check_unresolved
proof_review
evidence_policy_violation
run_interrupted
operation_reconciliation
profile_or_procedure_change
connector_auth_or_delivery_failure
state_unsynced
state_diverged
projection_rebuild_failed
capability_or_definition_promotion
```

`required_check_unresolved` covers failed, indeterminate, and error outcomes of a required Check; card copy distinguishes the outcome. `evidence_policy_violation` covers an expired, missing, or corrupt payload that retention policy requires; its `underlying_fact_refs` cite the Proof fact and the storage reconciliation observation, and its resolution actions are the 13.5 payload acknowledgment and a `review-proof` request for re-verification (12.3).

Attention is a deterministic projection, never a second entity or backlog with its own domain lifecycle:

```text
attention_key = project_id + kind + subject_identity + triggering_revision_or_reason
active_since
occurrence_count
underlying_fact_refs[]
severity_class
available_resolution_actions[]
```

An item becomes active or resolved only because its underlying accepted or operational facts changed. “Resolve” invokes an action on the Case, Run, connector, state incident, operation, or policy; it never edits an Attention status. Safety/recovery items are non-dismissible. A local snooze may hide a non-critical item for one user until a bounded expiry, but it does not change action availability, counts, Audit, or global coverage. Repeated identical conditions coalesce under one key with count and oldest occurrence. After a projection rebuild, operationally derived Attention items are re-derived before the Attention query may report itself complete; a rebuild can never silently retire a safety/recovery item.

Transient replica lag, polling delay, or projection catch-up remains health status until a reviewed threshold makes action necessary. Deterministic ordering is: state/security/recovery; expiring or invalidated authority; human scope/plan/effect decisions; failed required verification; degraded integrations; reviewed improvement proposals.

Each card/row shows:

- plain-language required judgment;
- home Project and Case/Run;
- why it appeared and which accepted fact triggered it;
- risk and deadline, if real;
- exact target revision/digest;
- freshness and any degraded dependency;
- the narrow actions currently permitted.

Opening an item shows a focused decision surface:

```text
Proposed change or action
Accepted current state
Material diff
Effects and containment
Required Checks / expected Proof
Source and provenance
Uncertainty / stale inputs
Decision controls
```

The default action is never chosen by color or position alone. Reject, defer, inspect, approve, and—for already-granted authority—revoke have explicit labels. Approval requires the same exact plan/spec/effect and review-package digest shown in the review. Only a material change to that review package disables controls; unrelated state events do not. Focus remains in place, the change is announced accessibly, the semantic delta is shown, and explicit re-review is required before the old decision can land on a new target.

There is no global “Accept all.” Bulk operations are allowed only for homogeneous, non-authorizing triage such as dismissing exact duplicates or assigning a reviewed correlation. Bulk approval of Case revisions, Run Plans, external effects, Proof, or definition promotion is excluded.

An empty Attention page has typed states:

- **All clear:** complete and fresh query, no actionable items;
- **Still loading/rebuilding:** result is not yet complete;
- **Projects unavailable:** list affected projects and last known revision;
- **Connectors stale:** local truth is available but external observation is incomplete;
- **Supervisor degraded:** mutations disabled with a recovery route.

“No rows” is never used for all five.

Global Attention, Cases, Runs, and Audit keep a persistent scope/coverage header, for example:

> 3 Continuity Projects selected · 2 current · 1 unavailable · observations current through 14:32

Scope is encoded in the URL. “All clear” is legal only for the current subset and must continue, “One selected Project is unavailable.” Project routes lock scope to one and omit redundant Project columns.

### 13.4 Cases index and Case route

The Cases index is a projection of Cases by acceptance facet across selected Projects; the default scope is accepted Cases, and a clearly labeled Proposed filter shows Case identities whose current revision is proposed and undecided—the same items that appear as `case_spec_proposal` Attention entries. Default columns:

```text
Case / accepted outcome
Project
lifecycle
execution facet
verification facet
attention reason?
active Run count / latest Run
external references
accepted revision
freshness
```

Lifecycle, execution, and verification are separate visual fields. A “blocked” execution does not erase accepted lifecycle; a completed execution does not imply verification.

Saved views are local presentation preferences over typed filters. Useful defaults include:

- proposed (current revision undecided; the Proposed facet);
- ready for planning;
- awaiting authorization;
- running or recovering;
- awaiting verification;
- verification failed;
- completed;
- cancelled;
- stale external references.

“Completed” means every accepted Case completion condition is satisfied per the 8.2 canonical-language table; Run-level verification remains visible only in the separate verification-facet column. The first runtime release ships these as built-in filters, not editable saved-view management. User-defined saved views may follow without gaining domain meaning.

The index does not ingest every tracker item by default. A connector discovery view may show candidate external work, clearly outside the accepted Case list.

Connector-free use has one explicit project-scoped entry:

- **Propose Case** creates a direct Case Specification proposal;
- **Record observation** optionally captures a human Signal before correlation/proposal.

Neither accepts a Case or creates planning fields, assignees, comments, or a native board. Both enter the same review path as connector-derived proposals.

The canonical route is:

```text
/projects/{project_id}/cases/{case_id}
```

Its sections are:

1. **Summary** — accepted outcome, constraints, status facets, exact spec revision, external references;
2. **Specification** — revision history and material diffs;
3. **Runs** — plans, authorization, attempts, current operation;
4. **Verification** — required Checks, results, Proof availability and assurance;
5. **Activity** — accepted transitions with filters and provenance.

A proposed tracker-derived change appears beside the accepted specification as a diff; it does not overwrite the Summary before acceptance.

### 13.5 Runs index and Run route

Runs deserve a first-class index because operation and recovery do not fit inside a Case table:

```text
Run
Case / Project
Plan revision / provenance
execution status
verification status
operation/epoch
queue wait reason / capacity?
worker/executor
started / elapsed
attention or recovery state
```

The Run route replaces the current inspector modal:

```text
/projects/{project_id}/runs/{run_id}
```

It is summary-first and grouped into **Overview**, **Plan & authorization**, **Execution**, **Verification**, **Effects**, and **Activity & diagnostics**, with landmark/anchor navigation and independently loaded sections. Digests, leases, and fences remain under progressive disclosure unless they explain a current exception. It contains:

- accepted Run Plan and authorizing Decision;
- source baseline and workspace identity;
- current operation, lease/fence, execution epoch, heartbeat and cancellation state;
- chronological operation timeline;
- structured worker handoff and independently observed result;
- Check instances, exact inputs, outputs, and verifier identity;
- Effect Intents and reconciliation;
- Proof facts, payload availability, and retention;
- safe diagnostics and raw-output access when policy permits;
- recovery actions with consequences.

Use a stable summary header and in-page sections, not nested modals. Visual logs may be virtualized and remain bounded, paused by default for assistive technology, and separate stdout/stderr safely. Every log also has a non-virtualized paginated text mode with stable line numbers, explicit next-page control, search/stream selection, authorized bounded download, no focus movement on arrival, and a static completion summary. Material diffs provide both a side-by-side visual view and a linear semantic alternative.

A Run that has requested cancellation says “Cancellation requested” until the process tree is actually observed stopped. A stale heartbeat says “Unresponsive/lease expired,” not “failed,” until recovery classifies it.

Initial recovery commands are limited to semantics already proven:

- fence/stop a worker and confirm the physical boundary;
- retry an operation in a new workspace/epoch only when idempotency and reconciliation prove eligibility;
- quarantine or retain the old workspace;
- abandon the operation while preserving the Run;
- reconcile an unknown external effect;
- revoke an already-granted authorization; affected plans surface as `stale_authorization`;
- create and authorize a revised Run Plan;
- cancel pending work;
- export diagnostics;
- acknowledge a missing/corrupt payload only after a verified storage reconciliation recorded the observation.

Worker reattachment/adoption is deferred until an authenticated worker session can prove exact plan, checkpoint, workspace, process/sandbox identity, and current fence under a dedicated recovery ADR. A human never manufactures payload absence.

The UI never offers “resume” unless the definition and executor advertise a compatible checkpoint and the supervisor verifies it.

### 13.6 Projects and system health

With no attached Project, Studio opens a Project onboarding route with four mutually exclusive flows:

1. **Create new Continuity Project** — only when no descriptor/remote lineage exists;
2. **Attach existing Project** — verify descriptor, repository identity, project ID, and both directions of the two-record genesis/lineage anchor (6.4), then fetch exact state;
3. **Recover from state bundle** — verify bundle lineage/head, select source location, then attach;
4. **Migrate legacy ledger** — run the read-only preflight, privacy/barrier/rollback review, then hand off to the controlled migration command.

Restore refuses to install a bundle when a local state repository for the same lineage already exists; existing local state is attached, never overwritten. When the bundle head is behind any known head for the lineage—local, remote replica, or recorded in the registry or an owner-verified data-root manifest—restore quarantines the bundle instead of installing it; installing a bundle can never rewind an existing state ref.

Every flow shows source repository identity, `project_id`, local instance/writer role, detected remote replica, accepted lineage anchor, privacy exposure, downgrade/barrier status, and final health checks. “State missing,” remote unavailable, or permission denied never offers empty initialization for a descriptor that claims an existing identity.

The Projects index shows:

```text
Project
accepted profile revision
state: not_configured/synced/ahead/remote_unavailable/diverged
projection: current/rebuilding/stale
active Runs
Attention count by kind
connector health
last observed
```

Project detail sections:

1. **Overview** — scope, Cases/Runs, accepted profile;
2. **Integrations** — connections, mappings, cursor/webhook/poll health, preview and reconcile;
3. **Guardrails** — accepted Procedures, Check policy, capability presets, promotion status;
4. **Runtime** — executor availability, worker catalog, limits, data root health;
5. **State & recovery** — local accepted history, remote replica, unsynced transitions, divergence, projection rebuild, independent backup/restore diagnostics;
6. **Audit** — project-scoped transitions and administrative actions.

Overview and Integrations are primary local sections; Guardrails, Runtime, State & recovery, and Audit use secondary navigation. Top-level Settings owns only local-user/supervisor concerns: global provider connections/credentials, display/accessibility preferences, resource defaults, update policy, and diagnostics. A Continuity Project's Integrations own mappings; Guardrails own accepted policy/configuration; Runtime is health/capacity. The same setting is never editable in two places.

UI copy always qualifies ambiguous provider nouns: **Continuity Project**, **GitHub Project board**, **GitHub repository**, and **Jira project**.

State language must be precise. The canonical replication-state union is `not_configured | synced | ahead | remote_unavailable | diverged` and is used everywhere replication state appears:

- **Accepted locally** means the local state ref committed successfully.
- **Not configured** means no remote replica is configured; accepted work is local by design.
- **Synced** means the exact commit is present at the configured remote replica.
- **Ahead** means accepted work exists only locally; “unsynced” in prose always names this state.
- **Remote unavailable** means the configured replica cannot currently be confirmed; the newest confirmed replicated revision is shown.
- **Diverged** means the remote ref is neither the expected ancestor nor descendant; new domain transitions are frozen.
- **Projection rebuilding** concerns SQLite only and does not question the accepted Git state.

State & recovery presents three separate durability facts: local accepted history, the exact remote replica and its last revision, and an independently retained/verified backup bundle with its own failure domain. Remote replication is not called backup unless retention and independence have actually been configured and verified.

Never label a local commit “saved to the project” when it lives in the supervisor-owned state repository. If the replica is a branch in a public source repository, configuration and every sync preview warn that Case facts, decisions, metadata, and retained Proof may become public. The default recommendation is a private replica.

Divergence has no “use mine,” “use theirs,” merge, or resolve button. The incident view identifies heads, common ancestor, exact missing commits, quarantine refs/bundles, and safe operational suspension/export actions. Studio cannot select a lineage or synthesize an auditable recovery transition until the separate state-epoch recovery ADR and implementation exist.

### 13.7 Audit and explanations

Every object page has a concise Activity view. Global Audit is for cross-object investigation and exports.

An explanation is assembled from accepted structured facts:

```text
current state
transition that established it
validated preconditions
decision and target digest
source observations
executor/verifier/effect receipts
schema and software versions
```

Do not store or display hidden chain-of-thought, raw model reasoning, or invented narrative. Model-produced rationale is labeled as submitted content; domain explanations are deterministic and cite their facts.

Audit filters include principal, Case/Run, transition kind, capability, effect, connector, schema version, and time. Export preserves stable IDs and digests and marks unavailable payloads. Audit is not another lifecycle and has no mutation controls except narrowly scoped recovery navigation.

### 13.8 Metrics and confidence language

Remove global “proof percentage,” “average confidence,” “100% exact,” and similar summary claims unless the denominator, policy, freshness, and sample count make them meaningful.

Permitted examples:

- `7 of 8 required Checks passed; 1 failed`;
- `Proof payload retained for 6 of 7 passed Checks`;
- `3 Runs completed in this filter; p50 12m, p90 unavailable (n=3)`;
- `external observation last reconciled 18 minutes ago`;
- `2 accepted transitions are waiting to replicate`.

Model confidence is not verification. It may appear on an inference proposal with calibration/provenance, never as a substitute for Check outcome or Proof assurance. Do not rank people by accept/reject rate, speed, or model-generated score.

### 13.9 Canonical frontend contracts

Delete the independent fixture-domain enums from the production path. Generate or consume:

- query DTO types;
- command input/result types;
- stable error codes;
- state facets;
- Attention item kinds;
- connector and state health unions;
- semantic severity/consequence, terminology keys, and server-evaluated action availability.

Domain enums are exhaustive in reducers and renderers. An unknown future value produces an explicit “Unsupported by this Studio version” state and preserves raw safe metadata; it never falls through to a success color.

Icons, color, layout, localized labels, and other presentation metadata remain Studio concerns.

Frontend state is limited to:

- query cache;
- form drafts;
- filters, sort, density, dismissed local help;
- ephemeral command status;
- route/focus state.

It does not own Case lifecycle, synthesize Runs, mutate fixtures to simulate acceptance, compute domain completion, or infer authority.

### 13.10 Interaction and accessibility baseline

The completed Studio targets WCAG 2.2 AA:

- default body text is at least 14–16 CSS pixels depending on role; critical facts are not rendered as microcopy;
- text and non-text contrast meet the applicable threshold in every status theme;
- status never depends on color alone;
- interactive targets are appropriately sized and spaced;
- every action is keyboard reachable with a visible focus indicator;
- dialogs are rare, correctly labelled, focus-contained, and never nested;
- tables have semantic headers, captions/accessible names, and a usable narrow-screen alternative;
- live regions announce accepted/rejected command results, not continuous log noise;
- motion honors reduced-motion preferences;
- layouts remain operable at 400% zoom and reflow without two-dimensional scrolling except genuine data tables/logs;
- timestamps offer absolute and relative forms;
- destructive and authorizing controls state their consequence in text.

The design system should reduce the current proliferation of tiny status chips, low-contrast secondary text, and dense card chrome. Visual polish remains, but information hierarchy is based on decision importance, not the number of available metrics.

### 13.11 Degraded and adversarial states

Every page must have reviewed scenarios for:

- supervisor unavailable/restarting;
- state channel unsynced/diverged/corrupt;
- SQLite projection absent/rebuilding/behind;
- one Project unavailable within a federated query;
- connector auth expired/rate-limited/partial/stale;
- command accepted but operation not yet claimed;
- effect outcome unknown;
- worker heartbeat stale;
- required Proof payload expired/missing/corrupt;
- schema newer than Studio;
- authorization invalidated while a review is open;
- data too large for one response/log viewport;
- permissions changed externally;
- clock skew or missing provider timestamps.

These are first-class product states, not toast-only errors.

The supervisor, not each component, returns canonical availability for every contextual action:

```text
action
available
blocking_reasons[]
required_target_versions_or_digests[]
recovery_action?
observed_at
```

A minimal health/recovery endpoint remains available without projection tables. Baseline gating:

| Condition                   | Read accepted state                            | Approve/accept transition                              | Emergency stop/fence         | Start/claim work                   | Dispatch effect                      | Repair/export          |
| --------------------------- | ---------------------------------------------- | ------------------------------------------------------ | ---------------------------- | ---------------------------------- | ------------------------------------ | ---------------------- |
| healthy/current             | yes                                            | per policy                                             | yes                          | per policy                         | per policy                           | yes                    |
| projection rebuilding       | state/minimal queries; aggregate views partial | disabled in Studio until exact review query is current | yes                          | existing supervisor policy only    | no new dispatch                      | rebuild/export         |
| connector stale             | local truth yes                                | only actions independent of stale material input       | yes                          | only if plan does not depend on it | dependent effects blocked            | reconcile connector    |
| remote replica unsynced     | yes                                            | per local acceptance policy                            | yes                          | per policy                         | only if replication fence policy met | sync/bundle            |
| state diverged/corrupt      | verified readable prefix/incident only         | no                                                     | yes, operationally           | no                                 | suspend/no new dispatch              | quarantine/export only |
| operational DB lost/corrupt | accepted truth yes                             | conservative non-operational decisions only            | physical inventory/stop path | no                                 | no                                   | inventory/recover      |

The Emergency stop/fence column is implemented by the operational command family of 12.3 (`/v1/operations/*`), which writes recovery-critical operational state only. Emergency operational actions taken while accepted-state writes are frozen are retained in recovery-critical diagnostics and reconciled into canonical Audit only after state safety returns.

### 13.12 System-wide consequences

- **Domain:** no change is accepted merely because Studio displays or edits it. Every control invokes an application command at an exact revision.
- **API:** purpose-built aggregate DTOs are needed; exposing raw event streams would leak projection complexity into the browser.
- **Contracts/build:** generated canonical types replace `packages/contracts` fixture semantics in the production bundle. Scenario builders remain test-only.
- **State/runtime:** state sync, projection, connector, operation, and evidence health must be queryable independently.
- **CLI:** terminology and status facets match Studio; a CLI user can reach every recovery action without relying on a hidden UI-only transition.
- **Connectors:** external mutable content is visually labeled observed; outbound projection previews show exact target and conflict policy.
- **Security:** Studio receives no provider/worker credentials and no raw prompt/log by default. Sensitive payload access is a separate, audited query.
- **Accessibility:** component acceptance includes keyboard, focus, zoom/reflow, reduced motion, and screen-reader behavior, not only screenshots.
- **Migration:** current fixtures become golden scenarios; current local state callbacks are deleted when each route becomes runtime-backed.
- **Product scope:** Studio becomes useful with zero connectors and one Project, then scales through federation. It does not claim collaborative multi-user semantics.

### 13.13 Acceptance gates

- Every visible lifecycle, execution, verification, state-sync, and connector status comes from a canonical DTO and links to supporting accepted facts.
- Attention contains no passive activity and omits no defined actionable failure class.
- An authorization target changed while open cannot be approved from the stale screen.
- Every authorizing control renders the canonical Review Package, highlights material/capability changes, and names the action's consequence; the UI cannot assemble or omit its own risk summary.
- Case completion cannot be inferred from Run process exit, PR existence, tracker status, or model confidence.
- A Run can be inspected and recovered without opening a modal or parsing raw JSON.
- All clear, empty, partial, stale, unavailable, and rebuilding states are visually and semantically distinct.
- A user can determine whether an accepted transition is only local or remotely replicated.
- Unknown enum/schema values fail visibly and safely.
- Critical user journeys pass automated accessibility checks plus keyboard-only and screen-reader smoke tests.
- At 400% zoom, Attention review, Case inspection, Run cancellation, and state recovery remain operable.
- No production Studio test passes by mutating fixtures instead of exercising the API.

## 14. Refactor R9 — make Proof assurance, availability, retention, and telemetry explicit

### 14.1 Decision

Continuity must separate four things that are easy to collapse:

1. a Check was requested against exact inputs;
2. an executor reported an outcome;
3. an independent verifier established a structured Proof fact;
4. the supporting payload is currently available under a retention policy.

The accepted Proof fact is portable domain truth. Large, sensitive, or reproducible payloads may remain in the private local blob store. A policy may require selected payloads to be embedded content-addressably in the Git state channel; only bounded reviewed payloads are eligible.

Process exit, worker declaration, PR presence, CI green at an unpinned revision, or model confidence is never itself sufficient Proof.

### 14.2 Proof contract

Add a canonical `ProofRecord`:

```text
proof_id
case_id / run_id
check_instance_id
check_definition_digest
subject_revision
input_digests[]
outcome                     passed | failed | indeterminate | error
assurance_profile
verifier_principal
verifier_software_digest
started_at / recorded_at
structured_observations[]
payload_refs[]
retention_policy_id
validity_window?
external_attestation?
causation_id
```

Assurance is a closed multidimensional profile, not a floating confidence score or a total order:

```text
producer_relationship       same_worker | supervisor | independent_verifier | external_provider
subject_binding             exact_digest | provider_revision | claimed_revision | unbound
identity_validation         local_session | authenticated_service | signed_attestation | unvalidated
execution_isolation         none | host_process | isolated_workspace | microvm | provider_managed
attestation_validation      not_applicable | validated | failed | unknown
reproducibility             deterministic | reproducible_with_artifacts | non_reproducible | unknown
```

The Check definition states a predicate over these dimensions plus payload/retention requirements. There is no generic “at least this assurance” comparison: an external attestation is not automatically stronger than an independent local verifier, and a microVM does not compensate for binding the wrong subject. A worker's structured report can be useful evidence input, but its `producer_relationship` cannot satisfy a requirement for `independent_verifier`.

Payload availability is an orthogonal state:

```text
retained_local
portable
not_retained
expired
missing
corrupt
redacted
unavailable_remote
```

A passed Proof fact with an expired reproducible log remains a historical accepted fact if policy allowed that retention. If policy required durable raw payload, expiration creates a policy violation and Attention; the UI cannot continue to call it fully assured. Time-based revalidation is scheduled and accepted as a new transition rather than silently rewriting history when a clock crosses a threshold.

### 14.3 Evidence store

Use a supervisor-owned content-addressed blob store under the private data root:

```text
blobs/sha256/<prefix>/<digest>
blob-metadata/<digest>.json
quarantine/
```

Writes:

1. create a new file with no-follow and exclusive-create semantics;
2. stream through byte and expanded-content limits while hashing;
3. fsync the payload and containing directory according to the durability profile;
4. atomically publish by digest;
5. verify the digest before creating a Proof reference.

Reads open beneath the configured root without following symlinks, require a regular file owned/permissioned according to policy, enforce size bounds, and verify the digest. Paths supplied by Procedures, workers, adapters, provider payloads, archives, and manifests are never joined and trusted directly.

Archive extraction, if supported, rejects absolute paths, `..`, device files, hard links, symlinks, sparse expansion beyond quota, excessive file counts, and compression bombs. MIME labels are advisory. Rendered HTML, SVG, Markdown, ANSI, and source maps are sanitized or downloaded rather than executed in Studio.

The current pattern of accepting raw arbitrary evidence paths and reading them later must be removed before worker execution is enabled.

### 14.4 Retention profiles

Ship three policy templates, expressed as explicit fields rather than opaque modes:

| Template     | Structured facts | Raw outputs                        | Reproducible build/test artifacts | Required portable Proof            |
| ------------ | ---------------- | ---------------------------------- | --------------------------------- | ---------------------------------- |
| Minimal      | portable         | short local TTL                    | not retained by default           | only small policy-mandated records |
| Reproducible | portable         | bounded local TTL                  | retain exact manifests/results    | selected verification payloads     |
| Audit        | portable         | longer encrypted/private retention | retain selected artifacts         | reviewed portable subset           |

Projects may derive a policy but must specify:

- per-kind size and lifetime;
- total quota and eviction order;
- whether encryption at rest is required;
- whether remote state replication may carry the kind;
- legal/privacy classification;
- whether missing payload blocks completion;
- whether a digest without payload is useful;
- export and deletion behavior.

Quota exhaustion never evicts payload that policy says is required for an accepted in-progress transition. It blocks before execution or records a typed storage failure. Eviction is itself an audited operational action and updates availability; it does not delete the accepted Proof fact.

Deletion requests distinguish:

- removing a local non-authoritative payload;
- redacting a remotely replicated portable payload, which cannot rewrite history silently;
- cryptographic erasure/key destruction;
- source-provider deletion;
- deletion of generated diagnostics.

The state-channel/privacy design must acknowledge that Git history is intentionally difficult to erase. Sensitive content is local-only by default; portable Proof should be structured and minimal.

### 14.5 Command, model, and worker output

Command and worker execution capture:

- exact executable definition and arguments after safe templating;
- working-tree/source revision;
- sanitized environment-name allowlist, never secret values;
- start/end/exit/signal/timeout/process-tree termination facts;
- bounded stdout and stderr as separate streams;
- truncation, dropped-byte count, and encoding status;
- resource-limit observations where supported.

Output is streamed to bounded storage rather than fully buffered before limits. Secret scanners/redactors operate before optional telemetry/export, but redaction is not treated as proof that arbitrary output is safe. Studio gets a structured summary by default and requires an audited payload request for raw content.

Model calls retain:

- model/provider identity and configured parameters;
- canonical input artifact and policy digests;
- token/cost/latency facts when available;
- schema validation and retry outcomes;
- structured returned proposal/report.

Do not retain hidden chain-of-thought. Prompts and responses follow the same classified evidence policy and are excluded from remote state unless explicitly reviewed.

### 14.6 Product truth, diagnostics, and telemetry

Maintain three non-overlapping channels:

| Channel                      | Purpose                                                | Authority                | Default retention |
| ---------------------------- | ------------------------------------------------------ | ------------------------ | ----------------- |
| Accepted state               | explain Cases, Decisions, Runs, Checks, Proof, Effects | authoritative            | portable policy   |
| Local diagnostics/operations | recover and debug supervisor work                      | non-authoritative        | bounded local     |
| OpenTelemetry                | aggregate performance/reliability operations           | non-authoritative export | opt-in/configured |

OpenTelemetry attributes must be allowlisted. Its security guidance warns that sensitive information can be collected in telemetry and recommends data minimization, access control, and sanitization; see [Handling sensitive data](https://opentelemetry.io/docs/security/handling-sensitive-data/).

Never export by default:

- Case body/specification;
- prompt or model response;
- source code/diff;
- raw command output;
- provider item body/comment;
- credential, URL query, header, cookie, or environment value;
- local absolute path or username;
- worker-generated arbitrary labels.

Use low-cardinality stable attributes such as software version, executor kind, operation kind, success class, and duration bucket. Project/Case/Run IDs are opt-in pseudonymous identifiers. Error correlations are locally resolvable without sending their payload.

Metrics have defined denominator, sample count, time window, freshness, and null behavior. Percentiles are hidden below a configured minimum sample. Reliability metrics measure the system—claim latency, replay time, reconciliation count, crash recovery—not human productivity.

### 14.7 System-wide consequences

- **Domain/contracts:** split Check request/result, Proof fact, assurance, payload reference, availability, and retention policy.
- **State:** structured Proof and content digests are accepted truth. Only policy-approved portable blobs enter `proof/` in the state tree.
- **Storage:** add a safe private blob store, quotas, metadata, quarantine, integrity scan, and retention worker. SQLite indexes blobs but does not establish their identity.
- **Runtime:** verifiers, not workers, create high-assurance Proof. Execution preflights required retention capacity and class.
- **API/MCP/CLI:** raw payload retrieval is a distinct authorized operation. Queries return availability and assurance separately.
- **Studio:** show exact required/passed/failed/indeterminate Checks, which assurance predicates were or were not met, and payload state; remove global confidence/proof scores.
- **Connectors:** external CI/deployment facts are fetched and pinned to exact provider revision and attestation identity.
- **Security/privacy:** prevent path traversal/symlink/archive attacks, apply least retention, and keep sensitive payloads out of Git and telemetry by default.
- **Migration:** existing evidence receives an exact imported assurance profile—usually same-worker or supervisor producer relationship with its actual subject/isolation knowledge. Missing legacy dimensions remain `unknown`; nothing is upgraded.
- **Cost:** safe blob lifecycle and independent verification are material features; they are part of Continuity's assurance claim, not optional infrastructure polish.

### 14.8 Acceptance gates

- A worker cannot mint an independent producer relationship, validated external attestation, stronger identity, or isolation fact.
- A human Proof review cannot change Check outcome, assurance, subject binding, or completion; only a validated fenced verifier observation can create the corresponding fact.
- A passed command exit without its required semantic result cannot complete a Case.
- Proof at revision A cannot satisfy a Run Plan pinned to revision B.
- Missing, truncated, expired, corrupt, redacted, and not-retained payloads render differently.
- A required-payload quota failure occurs before destructive work where possible and never silently evicts accepted required evidence.
- Symlink, traversal, hard-link, archive bomb, oversized, and digest-mismatch fixtures fail closed.
- Huge stdout/stderr cannot exhaust supervisor memory before the configured cap.
- Sensitive fixtures do not appear in logs, Studio default queries, state replication, or exported telemetry.
- Deleting SQLite does not lose accepted Proof facts or portable payloads.
- Retention and revalidation change current assurance through explicit accepted transitions, not an unrecorded clock-derived mutation.

## 15. Refactor R10 — reshape the modular monolith around authority boundaries

### 15.1 Decision

Continuity should remain a TypeScript modular monolith. The refactor needs a stronger dependency graph, not microservices, a generic plugin bus, or one package per noun.

Target packages and applications:

```text
packages/contracts      canonical schemas, generated types, validators, compatibility
packages/core           pure domain state, policy, transitions, application commands
packages/project        candidate source/config scanning and deterministic diffs
packages/storage        Git state channel, SQLite stores, blob store, migration
packages/runtime        operations, workspaces, workers, inference, verification, processes
packages/supervisor     sole-writer coordination, scheduler, API handlers, health
packages/connectors     created only when the typed GitHub connector ships
apps/continuity         process composition and thin CLI/server entry points
apps/studio             runtime-backed React client and test-only scenarios
```

This is one deployable local product. Package boundaries exist to make authority and dependency violations testable.

Allowed production dependencies:

```text
contracts
   ↑
core       project       storage       runtime       connectors
   ↑            ↑             ↑             ↑              ↑
   └────────────┴──────── supervisor/application ───────────┘
                              ↑
                       apps/continuity

contracts ← apps/studio
```

More precisely:

- `core` depends only on `contracts`;
- `project`, `storage`, `runtime`, and `connectors` depend on contracts and the narrow core ports/types they implement;
- sibling infrastructure packages do not import one another to orchestrate;
- `supervisor` composes them through application ports;
- Studio depends on generated client contracts, never `core`, `storage`, or `runtime`;
- provider SDKs do not enter core, runtime, or Studio.

### 15.2 Canonical contracts

Today canonical schemas are copied into the application distribution and Studio also has fixture-oriented TypeScript domain types. Replace this with one schema pipeline:

1. versioned JSON Schemas in `packages/contracts/schemas`;
2. generated TypeScript types and discriminated unions;
3. precompiled or cached Ajv validators;
4. generated OpenAPI components and MCP tool schemas;
5. generated fixture builders only in test exports;
6. a signed/digested schema manifest copied as a build artifact, never hand-maintained.

Accepted records retain their original schema version. Pure upcasters create the current in-memory representation and are golden-tested. Upcasting never rewrites historical state or changes a canonical digest. Unknown future records stop projection with a typed compatibility error rather than being skipped.

Schemas should be added by cohesive protocol:

- state transition/batch/manifest;
- Case Specification and revision;
- Run Plan, axes, operation, epoch, lease/fence observation;
- principal, Decision, grant/capability;
- executor definition and instance;
- worker Brief, report, workspace result;
- Check instance, Proof, payload, retention;
- Effect Intent/receipt/reconciliation;
- connector observation/mapping/health;
- query, command, error, Attention, federation, SSE.

Do not create generic `Record<string, unknown>` extension points in authoritative records. Provider- or executor-specific extensions use namespaced, versioned, size-bounded schemas.

### 15.3 Core split

`packages/core` should contain:

```text
domain/
  case-spec.ts
  case-state.ts
  run-plan.ts
  run-state.ts
  decision.ts
  capability.ts
  check-proof.ts
  effect.ts
  signal.ts
  policy.ts
  transition.ts
application/
  commands/
  queries/
  attention.ts
  errors.ts
ports/
  state-channel.ts
  projection.ts
  operation-queue.ts
  artifact-store.ts
  clock.ts
  identity.ts
```

The pure transition function consumes current aggregate state plus one validated command and returns either a complete transition batch or a typed rejection. It performs no I/O and does not generate time, identity, randomness, model output, or provider state internally.

Replace `withWriteSession` with:

```text
acceptCommand(envelope):
  load exact accepted head and legal state snapshot carrying at_head
  validate identity, authority, expected versions, and policy
  build complete transition
  validateAndApplyAcceptedTransition against that state
  CAS accept through StateChannel
  on unrelated CAS loss, reload/revalidate/rebuild; never reparent
  return durable receipt
```

Long operations are not callbacks inside this function. `start-run` accepts a Run and schedules its first operation in two short steps joined by replay-safe projection logic; the operation supervisor later reports observations through internal commands.

The production projection reducer must not clone all maps for every event. Use a mutable builder scoped to one replay/incremental batch, expose immutable snapshots at its boundary, and benchmark linear replay. Query indexes belong to SQLite, not the domain reducer.

### 15.4 Storage split

Retire these present responsibilities after migration:

| Current seam                             | Target                                                              |
| ---------------------------------------- | ------------------------------------------------------------------- |
| `packages/storage/src/ledger.ts`         | read-only legacy importer plus new `GitStateChannel`                |
| `lock.ts` PID writer lock                | supervisor singleton ownership; SQLite leases/fences for operations |
| `profile.ts` dual file/ledger acceptance | content-addressed artifact accepted in the same state commit        |
| `evidence.ts` path-based storage         | safe content-addressed Blob Store                                   |
| `workspace.ts` project-local paths       | private data-root registry and managed workspace roots              |
| `identity.ts` seeded/order-sensitive IDs | injected cryptographic ID generator; order is explicit sequence     |

Use UUIDv7 or an equivalently collision-resistant, time-friendly identifier with CSPRNG entropy, but never derive domain order from lexical ID order. Tests inject deterministic identity and clock ports. Imported IDs retain exact values.

`packages/storage` has three independently testable implementations:

1. `GitStateChannel` — authoritative CAS acceptance and exact remote replication;
2. `SqliteProjectionStore` and `SqliteOperationStore` — rebuildable views plus recovery-critical coordination;
3. `BlobStore` — classified content-addressed payloads.

One SQLite database file may host projection and operation tables initially, but migrations, backup/export, deletion behavior, and table ownership distinguish them. Rebuilding projection tables cannot truncate inbox, claims, effect attempts, or checkpoints.

### 15.5 Runtime split

`packages/runtime` supplies operations, never domain authority:

```text
operations/
  inference-operation
  worker-operation
  check-operation
  effect-preparation-operation
executors/
  command
  inference-provider
  delegated-worker
  verifier
workspace/
  standalone-clone
  microvm
  snapshot-and-diff
process/
  groups
  limits
  cancellation
  bounded-streams
```

The present `agent` application concept is migrated explicitly:

- proposal/model use becomes `InferenceOperation`;
- an external actor that edits a workspace becomes `DelegatedWorkerOperation`;
- a submitted report is input to validation, not a Case transition;
- a Check executor is independent from the worker whose output it verifies.

Process execution uses an argv vector, not shell concatenation by default. It owns a process group/job object, closes inherited descriptors, applies environment/path allowlists, bounds output while streaming, and terminates descendants on timeout/cancel. Unsupported containment is reported as an executor assurance limitation.

`packages/runtime/procedures` may continue to ship built-in definitions, but definitions are accepted artifacts and instances are Run Plan nodes. Filesystem discovery never makes a new definition authoritative by presence alone.

### 15.6 Supervisor package

The new `packages/supervisor` owns:

- one process-level writer lifecycle;
- project attachment and state-channel registry;
- command application and idempotency receipts;
- operation claiming, fencing, heartbeat, cancellation, and recovery;
- projection updates and rebuild;
- connector polling/inbox orchestration;
- Effect Broker dispatch/reconciliation;
- retention and integrity jobs;
- API query aggregation and health;
- ordered shutdown and crash recovery.

It does not contain provider-specific mapping, worker implementation, domain transition rules, or React presentation logic.

Loops are independently backpressured. A noisy connector cannot starve Run cancellation; telemetry cannot block state acceptance; a projection rebuild cannot acquire domain authority. Each loop has a bounded queue, concurrency limit, retry classification, and health state.

The supervisor is single-host and single-writer by contract. A second process must fail with owner diagnostics; it does not “steal” merely because a PID is old. Recovery verifies process identity, ownership epoch, state head, and SQLite operation fences.

### 15.7 Connector package threshold

Do not create `packages/backlog`, `packages/plugins`, or an abstract marketplace. Create `packages/connectors` when the GitHub implementation exists and proves the R6 port. Structure by stable protocol plus provider:

```text
protocol/
github/
jira/        # only when implemented
testing/
```

A second provider may reveal the correct shared abstractions. Jira should not be forced through names invented only from GitHub labels, nor should GitHub lose Project-item richness to fit Jira. Provider SDK/version and API behavior remain adapter details.

### 15.8 Application and Studio reshaping

Split the current large CLI into:

```text
apps/continuity/src/
  main.ts
  server.ts
  client.ts
  commands/
  renderers/
  composition.ts
```

`composition.ts` constructs concrete ports and supervisor services. Command modules parse/validate arguments and call the client. Renderers contain human output only. No CLI command imports `JsonlLedger`, writes a profile, acquires the old lock, or runs a model directly.

Studio should be reorganized by route/feature rather than the current view-plus-fixture controller:

```text
apps/studio/src/
  app/
  api/generated/
  features/attention/
  features/cases/
  features/runs/
  features/projects/
  features/audit/
  components/
  scenarios/          # test-only
```

Large pages load route-level data and delegate to accessible semantic components. `RunInspector` is decomposed into route sections. The global stylesheet is reduced into tokens, primitives, and feature styles; component behavior remains testable without pixel-only assertions.

### 15.9 Architecture enforcement

Add automated boundaries:

- Nx tags and ESLint import constraints;
- forbidden-import tests for core/provider, Studio/core, worker/storage, connector/domain-engine;
- one schema-manifest consistency check;
- API compatibility and unknown-enum tests;
- no filesystem/network/process APIs in core;
- no Git state/data-root path in worker input;
- no credential type serializable into accepted state;
- no production import from Studio scenarios;
- package cycle detection;
- bundle scan for provider SDKs/secrets in Studio.

Architecture Decision Records must precede implementation for:

1. state classes and local bare Git state channel;
2. local/remote commit point and divergence policy;
3. supervisor sole-writer and SQLite coordination;
4. Case Specification/Run Plan/Decision relationship;
5. operation, worker, verifier, and Effect Broker boundaries;
6. external work ownership and connector contract;
7. identity and local transport security;
8. Proof/retention/telemetry;
9. Studio information architecture and status language;
10. migration barrier and downgrade policy.

These ADRs replace conflicting target prose; they do not merely add another layer of documentation.

### 15.10 System-wide consequences

- **Build:** schema generation becomes an explicit dependency; packages gain boundary checks and contract fixtures.
- **Domain:** pure state transitions become easier to property-test, but application commands must supply every source of nondeterminism explicitly.
- **Storage/runtime:** existing convenient cross-package calls are replaced by ports and accepted observations.
- **CLI/API/MCP:** share command handlers and schemas; behavior drift becomes a failing test.
- **Studio:** runtime rewrite is unavoidable; trying to preserve fixture callbacks would retain a second engine.
- **Migration:** the old app stays as a read-only importer/compatibility client only for a bounded window. New and old writers never coexist.
- **Operations:** a persistent supervisor adds lifecycle, upgrade, diagnostics, and safe-shutdown responsibilities.
- **Developer experience:** more formal boundaries, but fewer special execution paths and no need to keep hot product state in a clean source checkout.
- **Scope:** six infrastructure packages plus one optional connector package are enough. Microservices, dynamic plugin loading, and workflow DAG infrastructure are excluded.

### 15.11 Acceptance gates

- Import constraints make every documented forbidden dependency fail CI.
- One canonical schema change updates validators, TypeScript clients, OpenAPI, MCP, and fixtures or fails generation.
- Core transition property tests require no filesystem, SQLite, Git, process, network, or model.
- Replaying one million representative events is linear within a recorded performance budget and bounded memory profile.
- Starting a Run returns after a short accepted transition; model/command/worker duration does not extend the writer critical section.
- A second supervisor cannot write, and a crashed supervisor cannot leave an unfenced operation writable by the old epoch.
- Studio production bundle contains no scenario data, provider SDK, storage implementation, or domain engine.
- CLI has no mutation path when the API/supervisor is unavailable.
- Legacy ledger code is unreachable from new acceptance after the migration barrier.

## 16. Migration and cutover specification

### 16.1 Migration principles

The migration is a lineage change, not a storage copy. It must preserve the exact legacy evidence while ensuring that only one format can accept new truth.

Rules:

1. no domain dual-write;
2. no best-effort import that drops unknown records;
3. no in-place rewriting of legacy accepted events;
4. no new writer until projection equivalence is demonstrated;
5. no old writer after the cutover barrier;
6. no downgrade or state-ref rewind after the first v2 transition;
7. operational records are migrated only when their recovery meaning is known;
8. every irreversible step has a preflight, explicit acknowledgment, and durable receipt.

A temporary dual-read period is allowed: the new projector may read v1 and compare it with the current implementation. It may not accept v2 transitions while v1 remains writable.

### 16.2 Baseline hazards that must be fixed or isolated

The current green baseline still has migration-relevant hazards:

| Seam                                                     | Risk                                                                                                 | Required treatment                                                                             |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `packages/storage/src/ledger.ts`                         | a multi-event append relies on one file write; partial tails and missing final newline are ambiguous | freeze writer, verify exact bytes, import only through a dedicated strict reader               |
| `packages/storage/src/profile.ts` plus ledger acceptance | crash can accept a digest before profile replacement completes                                       | migration verifies/captures referenced bytes; v2 accepts artifact and event atomically         |
| `packages/core/src/application/context.ts`               | writer session encloses callback work                                                                | v2 writer path built separately; do not retrofit migration into the long session               |
| `packages/core/src/application/runs.ts`                  | model/commands may run while writer lock is held                                                     | no v2 operation launch until short-command/supervisor path exists                              |
| `packages/storage/src/lock.ts`                           | PID file is not an operation lease/fence                                                             | use only to stop the legacy writer during cutover; never translate it into a live v2 claim     |
| `packages/storage/src/identity.ts`                       | deterministic order-sensitive IDs are unsafe after persistent restart/concurrency                    | preserve imported IDs; generate new v2 IDs through the new port                                |
| `packages/storage/src/evidence.ts` and project paths     | symlink/path/payload provenance may be unsafe                                                        | quarantine and inspect before blob import; never follow an untrusted legacy path automatically |
| `packages/core/src/projection.ts`                        | repeated whole-map copying makes large replay expensive                                              | compare with a linear v2 projector before scale cutover                                        |
| `apps/continuity/src/cli.ts --actor`                     | actor is a claim, not authenticated identity                                                         | import as `legacy_actor_claim`, never upgrade to a human principal                             |
| fixture-only Studio                                      | its states do not prove runtime migration                                                            | use only as scenario coverage; cut over after canonical API queries                            |

The migration tool is a versioned, tested program. It must not be an ad hoc script or a sequence of manual shell edits.

### 16.3 Preflight

`continuity migrate-state --check` performs no writes and reports:

- exact source repository identity and legacy ledger path;
- whether the file is tracked, ignored, symlinked, hard-linked, or outside the expected root;
- byte length, final-newline state, SHA-256, event count, sequence range, and schema versions;
- duplicate IDs, sequence gaps, digest mismatches, unknown event types, malformed lines, and partial-tail classification;
- projection digest under the legacy projector and candidate v2 upcasters;
- every referenced Profile, Procedure, Check, evidence, and external path with digest/availability;
- current legacy lock/process ownership;
- free space and permission checks for backup, bare state repository, SQLite, and blob store;
- Git executable/version/config isolation, hooks, object format, fsync capability, and remote rules;
- whether a state branch or state repository already exists;
- source working-tree/index status and whether the one-time barrier will change a tracked file;
- remote replication privacy and downgrade/fork risk;
- exact rollback boundary and actions.

Any malformed event, unexplained sequence, digest mismatch, unsafe path, unknown schema, ambiguous tail, or pre-existing divergent state is fatal. Repair is a separate reviewed operation that preserves original bytes and records what was reclassified; migration does not guess.

The tool creates a private, fsynced backup containing the exact original bytes, metadata, and verification report before changing anything. Backup location and digest are displayed and written into the migration receipt.

### 16.4 Atomic v1 seal and v2 genesis

The cutover uses a migration ID and an old-reader barrier.

Under exclusive legacy-writer ownership:

1. re-read and verify the exact preflight ledger digest;
2. construct a complete sealed v1 file in a sibling temporary file;
3. copy the exact original bytes, normalizing nothing;
4. if the original lacked a final newline, refuse automatic sealing until the tail has been explicitly classified;
5. append one syntactically valid canonical `StorageMigrated` record that the closed v1 event validator does not recognize and therefore rejects;
6. terminate and fsync the sealed candidate, prove with the current v1 decoder that it fails closed, and build an unreachable v2 genesis commit containing those exact candidate bytes and a migration manifest;
7. atomically replace the legacy ledger with the sealed candidate and fsync its directory;
8. re-read it and prove again that the current v1 application fails closed before reaching any write path;
9. CAS-create the new local state ref from the null object ID;
10. re-read and validate the ref, canonical digest chain, and full projection;
11. initialize SQLite from that accepted head and compare projection digests;
12. write a migration receipt outside the source repository.

The genesis migration manifest contains:

```text
migration_id
source_repository_identity
legacy_path
original_byte_digest / length / event_count
sealed_byte_digest / length / event_count
legacy_projector_version
v2_importer_version
schema/upcaster manifest digest
imported projection digest
artifact import manifest
missing/quarantined payload manifest
created_at / authenticated principal
rollback_allowed_until_first_v2_transition
```

`StorageMigrated` is a barrier marker, not a domain Case event. Its migration ID and sealed digest bind it to the genesis manifest. It must be introduced through full-file atomic replacement, never a raw append whose partial tail an old writer might ignore. `rollback_allowed_until_first_v2_transition` names the outer bound of the rollback window only; publication of the barrier commit (16.5, 16.8) closes the window earlier even when no v2 transition has been accepted.

A crash after the sealed file replacement but before the genesis ref is visible leaves the project stopped but recoverable. The migration tool either verifies and finishes the exact candidate or, if no v2 transition exists, restores the exact preflight bytes. It never starts a fresh unrelated import.

### 16.5 Tracked-ledger and remote-fork rule

If the legacy ledger is tracked, the one-time sealed barrier is intentionally the last state change in the source checkout. Before remote state replication is enabled and before any v2 transition that another host could observe:

1. the barrier diff is reviewed;
2. the source commit containing the barrier and v2 minimum-version guard is created through the normal human source workflow;
3. that commit is published to every supported source branch;
4. branch/CI policy rejects the old writer version where feasible;
5. Studio/CLI show that downgrade protection is active.

This cannot prevent an indefinitely isolated old clone from writing a private fork. On later attachment that lineage is detected and quarantined; it is never merged automatically.

If the ledger is untracked, the local barrier still remains in place and the state replica carries its exact sealed bytes. Handoff to another host requires the v2 state bundle/attach flow, not copying the old ledger.

### 16.6 Legacy semantic mapping

Migration preserves provenance and avoids upgrading assurance:

| Legacy concept                                             | v2 representation                                                                                                       |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Case accepted fields                                       | synthesized `CaseSpecRevision 1` with an `imported_legacy` provenance block                                             |
| legacy Case Decision                                       | historical Decision over the imported Case revision; not authority for a new v2 Run Plan                                |
| existing Run                                               | imported historical Run with a synthetic immutable `LegacyRunPlan` describing only what is provable                     |
| `blocked` Case status                                      | lifecycle preserved; execution facet `blocked`; typed Attention reason requiring review                                 |
| `agent` used for bounded answer                            | inference definition/instance                                                                                           |
| externally submitted agent work                            | legacy delegated-worker observation with actual containment marked unknown                                              |
| Observe                                                    | explicit reviewed read-only/safe capability set                                                                         |
| Guide/Execute                                              | disabled candidate capability set pending human review                                                                  |
| actor string                                               | unauthenticated `legacy_actor_claim`                                                                                    |
| accepted Procedure/Check/Profile digest with bytes present | exact accepted artifact snapshot                                                                                        |
| accepted digest with bytes missing/mismatched              | retained missing/corrupt artifact fact; future use disabled                                                             |
| Check outcome produced by same executor                    | assurance profile records same-worker/supervisor relationship and only the subject/isolation facts actually established |
| evidence path and bytes safely available                   | digested local payload with imported provenance and policy                                                              |
| evidence path unsafe/missing                               | quarantined/missing payload state; no fabricated digest                                                                 |
| source fingerprint                                         | legacy observation provenance, not a cross-connector dedup key                                                          |

Imported history remains queryable under its original semantic limitations. New execution against an imported Case requires accepting a current Case Specification revision, building a real Run Plan, and recording a new exact Decision.

### 16.7 Runtime cutover

The new supervisor first runs in shadow/read-only mode:

1. import every canonical fixture;
2. replay the real local ledger;
3. compare Case/Decision/Run/Check/Proof projections field by field;
4. compare CLI query output through a compatibility normalizer;
5. crash and restart projection repeatedly;
6. benchmark the largest representative history;
7. produce a signed/digested equivalence report.

After the genesis/barrier:

- old mutation commands exit with `storage/migrated`;
- new CLI mutation commands require the supervisor;
- direct file writer symbols are unreachable in the production composition root;
- Studio remains on fixtures until the corresponding runtime route is complete, then moves route by route;
- no external effect is enabled merely because historical Runs were imported;
- connector cursors start with a reviewed overlap/full reconciliation, not an assumed “now.”

### 16.8 Rollback and forward recovery

Before the first accepted v2 transition, rollback may:

1. stop the v2 supervisor;
2. verify that the state ref still points to genesis and no operation/effect was dispatched;
3. preserve the failed migration repository and reports for diagnosis;
4. atomically restore the exact original legacy bytes from the verified backup;
5. fsync and verify;
6. record the rollback outside the v1 ledger.

For a tracked ledger, publication of the 16.5 barrier commit is the point of no return. Rollback is additionally permitted only while no source commit containing the barrier is present on any published branch, and a permitted rollback must also discard or revert the local barrier commit so no barrier remains reachable in source history. Once the barrier commit is published to any supported source branch, recovery is forward-only even when no v2 transition exists: restoring the original bytes would resume a v1 writer behind a live published barrier, split perception across clones that fail closed on the sealed file, and make the next committed ledger revision shrink rather than byte-extend the sealed revision, breaking the append-only committed-prefix coexistence contract current binaries and consumers rely on (ADR-0022).

After the first v2 transition, downgrade is forbidden. Recovery fixes forward by repairing software/projection/operations while retaining the accepted state head. Never:

- delete or rewind the local state ref;
- force-push the replica;
- reconstruct a shorter “equivalent” history;
- remove the v1 barrier;
- start an old writer;
- regenerate a remote state branch from SQLite.

If an accepted local commit has not yet replicated and the host is lost, it is lost unless a state bundle/backup exists. Studio must expose that risk continuously; this architecture improves portability but does not manufacture remote durability.

### 16.9 Migration acceptance gates

- Every canonical v1 fixture and the real baseline ledger either imports with an exact report or fails before writes.
- Original and sealed bytes are independently digest-verifiable from the genesis state.
- Current v1 binaries demonstrably fail closed on the barrier.
- Crash injection at every seal/genesis/projection step yields a deterministic finish-or-pre-v2-rollback path.
- No test can make both v1 and v2 accept a post-genesis domain transition.
- Imported projection matches all supported legacy facts and labels every semantic downgrade/unknown.
- Missing artifacts/evidence never become accepted content or stronger assurance dimensions.
- The first v2 command cannot run until state, projection, supervisor, identity, and downgrade guards are healthy.
- Before the first v2 transition and while no barrier commit is published, rollback restores byte-identical v1 state; afterward every downgrade attempt fails visibly.
- For a tracked ledger, a rollback attempted after the barrier commit is published to any supported source branch fails visibly; a permitted rollback leaves no barrier commit reachable in source history.
- A tracked barrier must be present on the required source branch before state replication/new-host handoff is declared safe.
- A stale old clone is detected as a separate legacy lineage, never auto-merged.

## 17. Delivery strategy and dependency-ordered backlog

### 17.1 Program rule

Do not implement this as one refactor branch. Each stage is a separately accepted increment with one migration boundary, fault tests, documentation delta, and explicit stop condition. The old behavior remains the tested reference until the atomic cutover; it does not remain a parallel writer afterward.

The dependency spine is:

```text
R1 state channel
    └── R2 supervisor / state classes
          ├── R3 CaseSpec / RunPlan / Decision
          │     ├── R4 operations / workers / verifier
          │     │     └── R5 Effect Broker / run-scoped MCP
          │     └── R6 correlation and tracker mapping
          └── R7 canonical API / identity
                 └── R8 runtime Studio

R9 Proof / retention / telemetry constrains R1, R4, R5, R6, and R8.
R10 package boundaries are applied only as each vertical slice moves.
```

### 17.2 Stage 0 — decisions and fatal spikes

**Goal:** decide whether the architecture is implementable before changing the product model.

Deliver:

- the ten ADRs listed in R10;
- state/threat/data-classification models;
- the isolated Git state-channel spike from R1;
- local API bootstrap/CSRF/peer-identity spike;
- SQLite durability/version decision, including WAL recovery tests on supported versions;
- representative state volume, blob volume, and replay benchmark corpus;
- exact v1 migration fixtures and a read-only verifier;
- a decision matrix comparing the three state-location alternatives;
- updated product glossary and Studio status-language prototype.

Fatal exits:

- Git acceptance cannot meet crash/power-loss/determinism gates;
- ordinary protected-branch replication cannot preserve exact state commits;
- v1 cannot be sealed so old writers fail closed;
- local browser authentication cannot avoid reusable leaked credentials;
- the product is actually required to support simultaneous multi-host writers.

No production writer, Studio route, connector, or worker ships in this stage.

### 17.3 Stage 1 — canonical v2 contracts and pure domain

**Goal:** make the semantic target executable without changing storage authority.

Deliver:

- canonical schema generation and compatibility harness;
- Case Specification revisions;
- Run Plan and exact Decisions;
- split Run state axes and operation epochs;
- principals, capability grants, Check/Proof assurance, Effect Intents;
- pure transition and incremental projection builders;
- v1-to-v2 upcasters and golden semantic mapping;
- property/model tests for transition legality and stale authorization;
- import-boundary enforcement in CI.

Exit:

- every existing canonical ledger fixture has a reviewed v2 projection;
- old CLI behavior remains green;
- new types have no production write path;
- one million-event replay meets the budget.

### 17.4 Stage 2 — state channel, storage, and read-only supervisor

**Goal:** build all persistence surfaces and prove reconstruction while v1 remains the only writer.

Deliver:

- `GitStateChannel` behind its port;
- private data-root/project registry;
- SQLite schema separated into projection and operational ownership;
- safe Blob Store;
- read-only supervisor lifecycle and health;
- projection rebuild from v1 import and candidate genesis;
- state log/diff/status/bundle/attach in read-only form;
- migration preflight and equivalence report;
- fault-injection harness for Git, SQLite, filesystem, and process death.

Exit:

- deleting SQLite rebuilds all accepted candidate state;
- deleting projection tables preserves recovery-critical ops fixtures;
- the source checkout/index remain byte-identical through state tests;
- the supervisor can restart at every injected boundary;
- no mutation command uses the new components.

### 17.5 Stage 3 — sole-writer cutover and canonical API

**Goal:** cross the only domain-authority migration boundary.

Deliver:

- authenticated local transports and canonical `/v1` commands/queries;
- command idempotency receipts and expected revisions;
- migration seal/genesis/rollback tooling;
- one controlled self-host cutover;
- thin CLI client and explicit offline inspection;
- old-writer composition removal and minimum-version guard;
- remote replication/status/divergence freeze;
- `doctor` and operator recovery documentation.

Rollout:

1. synthetic repositories;
2. canonical fixtures;
3. disposable real-consumer clone;
4. Continuity self-hosting copy;
5. the primary Continuity checkout only after verified backup.

Exit:

- v1 and v2 cannot both accept;
- all existing CLI query semantics have mapped replacements;
- crash recovery and pre-first-transition rollback pass;
- after the first v2 transition, downgrade tests fail closed;
- remote unavailable and divergence behavior is visible.

### 17.6 Stage 4 — asynchronous operations and independent verification

**Goal:** prove real work without holding domain authority or exposing external credentials.

Deliver in this order:

1. command operation in a standalone clone with bounded process-tree control;
2. inference operation with typed output;
3. Check operation and independent verifier;
4. delegated worker protocol with pinned Brief and structured report;
5. leases, fences, heartbeats, cancellation, recovery, new epochs;
6. workspace diff/commit observation and retention;
7. one hermetic real-consumer scenario through the public CLI/API.

The useful acceptance-harness intent of the existing `inc15-design.md` belongs here. If this specification is accepted, do not execute that handoff unchanged: its direct committed-run-history assumptions must be revised around the supervisor, Run Plan, standalone workspace, and verifier.

Exit:

- process success cannot complete a Case;
- stale worker/lease reports cannot land;
- cancellation terminates descendants;
- crash/restart can recover or explicitly abandon every operation state;
- no worker can access the state repository or consumer credentials.

### 17.7 Stage 5 — Effect Broker and run-scoped MCP

**Goal:** permit bounded mutation without ambient authority.

Deliver:

- capability evaluator and revocation;
- typed local Git candidate/publish effects;
- transactional projection to outbox;
- provider-independent effect state and reconciliation;
- run-scoped MCP broker;
- unknown-outcome crash tests;
- human confirmation UI/CLI through the canonical API.

Start with an idempotent local or fake provider. Branch publication and PR creation follow only after result-observation tests. Deployment remains excluded until separately specified.

Exit:

- capability, revision, fence, and expiry are enforced at dispatch;
- success/persist-failure recovers without duplicate effect;
- raw tokens never reach workers;
- uncertain non-idempotent effects block for reconciliation.

### 17.8 Stage 6 — runtime-backed Studio

**Goal:** replace the second fixture engine with the workbench in R8.

Route slices:

1. Projects and State & recovery;
2. Cases index/detail;
3. Runs index/detail and cancellation/recovery;
4. Attention review/approval;
5. Proof/Effect views;
6. Audit and Settings;
7. delete production fixture controller and old navigation.

Each route ships only with complete query, loading, empty, partial, stale, unavailable, error, and accessibility scenarios. The old fixture Studio may remain as a separate design-story target during the transition, never as a mixed runtime route.

Exit:

- every production route uses generated contracts;
- all defined degraded states are exercised;
- canonical CLI and Studio agree on state language;
- keyboard/screen-reader/zoom gates pass;
- no simulated domain mutation remains.

### 17.9 Stage 7 — GitHub intake and projection

**Goal:** add useful shared-backlog integration without changing authority.

Slices:

1. credential/connection health;
2. Issue polling and stable references;
3. durable webhook inbox plus polling reconciliation;
4. deterministic correlation/proposal;
5. read-only Project field mapping;
6. namespaced outbound comment/Check;
7. reviewed status/field projection;
8. federation health and cross-project Studio filters.

Exit:

- provider adversarial event matrix passes;
- a connector can be disabled/removed without damaging Cases;
- no provider field can bypass Case Specification or Run Plan review;
- inbound/outbound loops and races reconcile.

### 17.10 Stage 8 — Jira and broader federation

**Goal:** validate that the connector contract is genuinely provider-neutral.

Deliver Jira observation, stable ID/key handling, webhook/poll recovery, comments, and only then reviewed status transitions. Refactor the shared protocol only when two concrete implementations justify it.

Cross-project coordinator Cases are not part of this program. They require a later product decision after typed references, partial-availability, child staleness/cancellation/completion, and no-cross-repository-transaction semantics are proven. A team server, marketplace, or general-purpose orchestration DAG remains separate too.

### 17.11 Stage 9 — stronger containment and policy automation

**Goal:** increase assurance without changing completed-product semantics.

Candidates:

- microVM/Docker Sandbox worker profile;
- reproducible environment attestations;
- selected policy-reviewed unattended effects;
- definition/policy promotion workflows;
- remote connector relay;
- richer external attestations.

Each is optional. The default completed Continuity is useful and honest with standalone clones, human-reviewed effects, and a local supervisor.

### 17.12 Definition of done for every stage

Every increment must include:

- contract/schema compatibility and unknown-version behavior;
- normal, duplicate, stale, crash, cancel, timeout, corruption, permission, and resource-exhaustion tests appropriate to the slice;
- migration or explicit proof that no persistent format changed;
- CLI/API/Studio consequences, even when one surface is intentionally deferred;
- threat/privacy review;
- operator diagnostics and recovery path;
- Linux and macOS evidence for filesystem/process-sensitive behavior;
- self-host plus isolated real-consumer verification;
- documentation and superseded-prose update;
- an adversarial review that is resolved, accepted as risk, or blocks shipping.

## 18. Verification, fault-injection, and security matrix

### 18.1 Test oracles

Tests must assert semantic outcomes, not just exit status:

- accepted head is exactly old or exactly new;
- projection equals replay of the accepted head;
- a command is accepted once or rejected completely;
- authority and exact input revision are still valid at the effect boundary;
- every operation has one current fence and one classified outcome;
- every completion claim is supported by required Proof at sufficient assurance;
- every degraded dependency is visible and prevents only the unsafe actions;
- the active source checkout/index and unrelated user files remain unchanged.

Fault injection is placed before and after each durable write, fsync, rename, ref CAS, SQLite commit, process spawn, provider call, provider response, result observation, and accepted follow-up transition.

### 18.2 State channel and filesystem

| Scenario                                                            | Expected result                                                                                                                                                  |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| crash before object write                                           | old head; no accepted transition                                                                                                                                 |
| crash after blobs/tree/commit but before CAS                        | old head; unreachable objects only                                                                                                                               |
| crash/ambiguous exit during CAS                                     | re-read determines old or new complete head                                                                                                                      |
| crash after CAS before response/projection                          | retry returns original transition; projection catches up                                                                                                         |
| competing same-parent CAS                                           | one winner; loser gets stale-head conflict                                                                                                                       |
| short write, ENOSPC, EIO, read-only filesystem                      | no visible incomplete head; precise degraded state                                                                                                               |
| power loss under supported filesystem                               | old/new head according to durability contract; never referenced missing object                                                                                   |
| Git hook/global config/system config/alias/filter/signing injection | ignored or fatal before acceptance; never executed                                                                                                               |
| alternates/replace objects/grafts/environment injection             | ignored or rejected                                                                                                                                              |
| concurrent GC/repack/maintenance                                    | serialized or safely concurrent; reachable objects remain                                                                                                        |
| malicious source symlink/hard link/device/FIFO                      | no-follow/type/ownership rejection                                                                                                                               |
| state object corruption                                             | integrity failure freezes writes/effects and identifies first bad transition                                                                                     |
| SHA-256 domain-digest mismatch despite valid Git objects            | integrity failure                                                                                                                                                |
| remote unavailable                                                  | local acceptance follows configured durability policy; visible ahead state plus a distinct remote-unavailable health condition                                   |
| remote non-fast-forward/divergence                                  | all transitions and new operation/effect claims freeze; emergency stop/fence remains operational; both heads are quarantined and no v1 lineage resolution exists |
| shallow/single-branch/ZIP attach                                    | explicit fetch/diagnostic; no false “state absent” initialization                                                                                                |
| remote branch deleted/force-rewritten                               | local truth preserved; replica incident/Attention                                                                                                                |
| stale state bundle restored over newer local accepted state         | refused/quarantined; local head preserved                                                                                                                        |
| public remote selected                                              | explicit content/privacy preview and acceptance                                                                                                                  |

Git process tests run with environment and file-descriptor capture to prove that no worker/provider-controlled configuration is inherited. The spike must cite and test the actual behavior of [Git configuration scopes](https://git-scm.com/docs/git-config), [hooks](https://git-scm.com/docs/githooks), and [garbage collection/maintenance](https://git-scm.com/docs/git-gc), not assume plumbing is inert.

### 18.3 Domain and state-machine properties

Generate commands, events, retries, stale versions, schema versions, and clock observations. Invariants:

- sequence and previous-digest chain are contiguous;
- one Case revision is immutable after acceptance;
- one Run Plan digest resolves every referenced accepted artifact;
- Decision target and effective plan are identical;
- authority revocation/expiry blocks the next privileged boundary;
- lifecycle, execution, verification, and attention axes change only through allowed transitions;
- a failed/indeterminate required Check cannot yield verified;
- worker success alone cannot yield verified;
- no imported assurance dimension becomes stronger without a new verified observation;
- cancel/complete and lease-expire/report races have one legal result;
- effect observed cannot precede accepted intent;
- stale fence observations cannot change current execution;
- unknown schemas never disappear from replay.

Canonical serialization is byte-identical across supported Node versions, OSes, locales, time zones, and key insertion orders. Unicode normalization fixtures prove the documented preserve/distinguish rule; numeric edge fixtures prove unsafe or non-portable values are rejected.

### 18.4 Supervisor and SQLite

| Scenario                                                                       | Expected result                                                                                   |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| two supervisor starts                                                          | one owner; second reports exact owner/state                                                       |
| PID reuse or stale owner record                                                | process/start identity plus epoch prevents unsafe takeover                                        |
| suspend beyond lease then resume                                               | old fence rejected; operation reconciled                                                          |
| wall clock moves backward/forward                                              | monotonic lease timing or conservative expiration; accepted timestamps remain ordered by sequence |
| crash before/after claim commit                                                | zero or one owner; replayable claim                                                               |
| crash after process spawn before PID/resource receipt                          | workspace/process inventory reconciles; no blind second spawn                                     |
| SQLite WAL/checkpoint interruption                                             | database recovers or supervisor stops with repair path                                            |
| SQLite newer/dirty migration                                                   | fail closed; no automatic downgrade                                                               |
| delete projection tables                                                       | shadow rebuild and atomic generation swap                                                         |
| delete/corrupt operational tables                                              | all execution/effects stop; inventory and Attention, no “disposable reset”                        |
| operational DB restored or recreated while a previously leased worker survives | all new epochs exceed every previously issued epoch; the survivor's late reports are fenced out   |
| inbox body at quota/rate limit                                                 | reject before acknowledgment or accept bounded receipt; never ack-and-drop                        |
| noisy Project/connector                                                        | per-loop limits preserve Decision/cancel latency                                                  |
| orderly shutdown timeout                                                       | stop new claims, request/record handoff, retain recoverable ownership                             |

Run the WAL tests against the exact linked SQLite library and every supported filesystem. Never infer the runtime SQLite version from a package-lock declaration alone.

### 18.5 API, identity, and local web security

Test:

- forged `--actor`, principal fields, forwarded headers, and worker Run IDs;
- Unix-socket/named-pipe permission mismatch;
- expired/reused bootstrap and session credentials;
- cross-origin form, fetch, websocket/SSE, DNS rebinding Host, wildcard/null Origin;
- CSRF token fixation and same-site navigation;
- token leakage through URL, referrer, log, crash report, process list, browser storage, and telemetry;
- stale expected revision and replayed command ID;
- same command ID with changed body/canonicalization;
- oversized JSON, deep nesting, duplicate JSON keys, invalid Unicode, decompression bomb, slow body;
- API client/server schema skew and unknown enum;
- SSE reconnect, gap, duplicate, reorder, and event flood;
- connector ingress attempting operator routes;
- run-scoped MCP attempting operator/human/grant/other-project calls;
- MCP confused-deputy and downstream token-passthrough attempts.

The threat model is honest: a fully malicious process running as the same OS user can often inspect or manipulate that user's local resources. Loopback/session controls defend browser cross-origin attacks, accidental exposure, and lower-privilege boundaries; they are not advertised as protection from a compromised user account.

### 18.6 Runtime, worker, and verifier

| Scenario                                                 | Expected result                                                            |
| -------------------------------------------------------- | -------------------------------------------------------------------------- |
| shell metacharacters in templated argument               | literal argv or validation failure, not shell expansion                    |
| child forks/grandchildren/keeps pipe open                | timeout/cancel controls complete process tree and returns                  |
| stdout/stderr exceeds cap immediately                    | streaming cap, bounded memory, truncation fact                             |
| worker edits outside workspace through symlink           | containment violation; no adopted diff                                     |
| worker accesses state/data root                          | mount/path denial; security failure                                        |
| worker modifies `.git`, hooks, submodules, sparse config | independent snapshot classifies or rejects                                 |
| source changes between plan and launch                   | stale plan; no worker launch                                               |
| source changes while worker runs                         | isolated baseline remains exact; adoption requires reviewed reconciliation |
| worker report references unknown file/commit/Check       | validation failure                                                         |
| stale worker reports after lease replacement             | fence rejection                                                            |
| model returns valid schema with malicious strings/paths  | treated as untrusted data; downstream validation                           |
| verifier uses worker-generated expected output           | assurance fails unless Check definition explicitly permits it              |
| Check times out/errors/indeterminate                     | never coerced to failed or passed                                          |
| sandbox unavailable                                      | policy blocks or visibly uses approved lower-assurance executor            |
| checkpoint from different plan/executor version          | resume rejected; new Run/operation required                                |

Factory's current issue reports are useful regression prompts: revalidate material revision at launch ([#80](https://github.com/owainlewis/factory/issues/80)), reject symlinked state stores ([#81](https://github.com/owainlewis/factory/issues/81)), and enforce output limits while streaming rather than after buffering ([#82](https://github.com/owainlewis/factory/issues/82)).

### 18.7 Effects and connectors

Provider simulators must generate:

- duplicate, reordered, delayed, missing, malformed, and forged webhooks;
- webhook before provider read consistency and provider state ahead of webhook;
- full/partial/rate-limited pages and cursor invalidation;
- item deletion, transfer, key/number change, permission loss, repository rename;
- one issue in multiple GitHub Projects;
- manual edit between preview and apply;
- apply succeeded/response lost;
- apply failed definitely;
- timeout with unknown provider outcome;
- idempotency marker removed or duplicated;
- webhook echo before/after accepted effect observation;
- credential expiration/revocation/rotation;
- provider outage during supervisor restart;
- mapping version change during an observation page;
- connector disabled with queued effects;
- external content containing HTML/script/ANSI/secret-like values.

Expected rules:

- signatures and bounds precede parse/ack;
- cursor advances only for a durable complete prefix;
- the current item/revision is re-read before material outbound mutation;
- exact outbound identity is reconciled before retry;
- a crash between the pre-call attempt record and the provider response is reconciled using the recorded key; no retry may proceed with a key different from the recorded one;
- a worker candidate that adds or modifies CI workflow files and requests publish pauses publication for explicit authorization;
- a worker publish request targeting `continuity/state/<project-id>` or the default branch is denied by the broker;
- loops are suppressed by causation identity, not only content;
- provider content never becomes authority without an explicit Case/Decision transition;
- disabling a connector preserves all accepted Cases and references;
- no worker receives the connector credential.

### 18.8 Proof, blob, privacy, and telemetry

Test every payload class against traversal, symlink, hard link, TOCTOU replacement, device/FIFO, sparse file, archive nesting, compression ratio, excessive entry count, oversized metadata, digest collision fixture, corruption, quota, expiry, and concurrent eviction/read.

Seed canary secrets in:

- environment variables;
- command output;
- source paths;
- prompts/model responses;
- provider payloads;
- HTTP headers/query;
- exception messages;
- Git remote URLs.

Assert absence from state commits, remote replica, default API DTOs, Studio DOM, diagnostics, telemetry, test snapshots, and support bundles unless a specific reviewed policy requires a redacted/local representation.

### 18.9 Migration and upgrade

Test matrix dimensions:

```text
legacy schema version
empty/small/large ledger
final newline present/absent
partial tail / malformed line / unknown event
tracked/untracked ledger
clean/dirty source checkout
artifact present/missing/mismatched
safe/unsafe evidence path
remote configured/unconfigured/diverged
crash boundary
v1/v2 binary order
barrier commit absent / local-only / published × rollback attempt
same-host/new-host attach
SQLite schema version
Git object format and supported OS/filesystem
```

Golden assertions include exact original/sealed byte digest, event/projection digest, imported assurance, barrier rejection by v1, rollback before first v2 transition, downgrade rejection after it, and stale-clone quarantine.

### 18.10 Studio journeys

For every route, exercise:

- first load, slow load, empty complete, partial federation, stale, reconnect, schema skew, authorization invalidation;
- mouse, keyboard only, screen-reader smoke, reduced motion, high contrast, 200% and 400% zoom;
- narrow and wide viewport without hiding critical status/actions;
- long unbroken IDs/paths, localized number/date, missing timestamp, huge lists/logs;
- command accepted/rejected/conflicted/pending, then page refresh;
- deep link and browser back/forward;
- focus restoration after an error or route transition;
- no-JavaScript failure message and server unavailable.

Core end-to-end scenarios:

1. observe GitHub item → correlate → accept Case Specification;
2. review exact Run Plan → authorize → run in isolated workspace;
3. cancel and confirm process-tree stop;
4. independently verify → record the fenced Proof fact → let completion policy evaluate;
5. lose provider response → reconcile effect;
6. restart supervisor mid-operation;
7. delete/rebuild projection while accepted state remains available;
8. view unsynced then sync exact state;
9. detect divergence and freeze;
10. inspect partial all-project results without a false all-clear.

### 18.11 Release evidence

Each stage publishes a machine-readable test manifest containing:

- baseline and candidate commit;
- schema and migration manifest digests;
- exact OS, filesystem, Node, Git, and SQLite versions;
- fault points exercised;
- self-host and real-consumer results;
- accessibility tools plus manual smoke checklist;
- known skipped environments and accepted risks;
- performance/volume corpus and measurements.

“All tests passed” without this context is insufficient for the storage, process, migration, and accessibility claims in this specification.

## 19. Deliberate simplifications and rejected alternatives

### 19.1 State-location decision

The adversarial review compared four credible placements:

| Alternative                                                                                                         | Strength                                                                                        | Fatal or material weakness                                                                                                                                                                 | Decision                                                                   |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| A. Immutable segments committed directly on the consumer source branch                                              | ordinary Git portability and review                                                             | runtime authors source commits, dirties/noises developer history, creates source/state merge pressure, exposes private facts                                                               | reject as completed default; useful only as a temporary migration fallback |
| B. Private supervisor-owned bare Git repository with exact fast-forward replication to an ordinary protected branch | local crash-atomic CAS, no checkout mutation, portable exact history, SQLite remains derivative | requires explicit sync/privacy/fork UX and a hard Git durability spike                                                                                                                     | **selected**                                                               |
| C. Host SQLite as domain authority with generated Git export                                                        | mature local transactions and simple queries                                                    | export is a second representation/authority, portable truth can lag or be regenerated incorrectly, contradicts Git-native accepted truth                                                   | reject                                                                     |
| D. Custom/hidden ref in the consumer repository object database                                                     | avoids visible source branch                                                                    | shares untrusted repository config/object lifecycle, workers/source tooling can interact with it, custom refs are omitted by normal clone, still writes hot objects into source repository | reject                                                                     |

Alternative B remains conditional on Stage-0 fatal gates. If Git cannot meet them, write a new ADR rather than quietly falling back to C.

### 19.2 No second backlog

Do not add editable Continuity-native fields for sprint, assignee, estimate, arbitrary status workflow, comments, or board position merely to mirror GitHub/Jira. A Case is the accepted outcome and assurance lifecycle. Studio links to and observes provider collaboration data.

Reconsider only if users need to operate with no external tracker and explicitly ask Continuity to become their planning product. That would be a product expansion, not connector work.

### 19.3 No generic bidirectional synchronization

There is no “keep these two records in sync” engine. Each inbound mapping is an observation/proposal rule; each outbound mapping is a typed Effect with ownership and conflict policy. Fields without declared ownership are not synchronized.

This removes an entire class of echo loops, accidental scope changes, lossy common models, and conflict-resolution UI.

### 19.4 No external trigger as authority

A GitHub label, Project column, Jira transition, comment command, or webhook never grants execution. It may propose/correlate a Case or request review. Claim requires an applicable Continuity Decision over the exact Run Plan.

Factory-style trigger convenience is retained as deterministic intake and eligibility, not as Continuity's authorization model.

### 19.5 No workflow-DAG platform

A Procedure may define an ordered, typed set of inference, worker, Check, and effect operations with explicit safe dependencies. Continuity does not ship a general DAG scheduler, expression language, fan-out DSL, arbitrary compensation framework, or visual workflow builder.

If a future Procedure needs richer structure, add the smallest closed construct justified by concrete verification semantics. Do not turn the Case Engine into Airflow/Temporal. Temporal's useful distinction is conceptual: deterministic durable workflow state versus retryable, idempotent external Activities, documented in its [Workflow](https://docs.temporal.io/workflows) and [Activity](https://docs.temporal.io/activities) guidance.

### 19.6 No generic plugin marketplace

Definitions are versioned data; executors and connectors are reviewed code behind closed protocols. There is no in-process arbitrary JavaScript plugin loader, marketplace, lifecycle API, or permission model in this refactor.

An advanced executable adapter stays out of process, untrusted, and lower-assurance. A real ecosystem would require signing, isolation, compatibility, revocation, distribution, and support policies that are not justified yet.

### 19.7 No ambient worker agency

Workers do not receive broad `gh`, Jira, cloud, deployment, Git push, state, or host filesystem credentials in the high-assurance path. They produce a candidate workspace result and request typed brokered effects.

An opt-in compatibility profile may allow more agency, but it is visibly lower assurance and cannot be the basis for strong “Continuity enforced this” claims.

### 19.8 No completion by process, pull request, merge, or model report

Factory's operational success is useful for deciding that a worker process finished. Continuity's Case completion still requires the configured independent Checks and Proof at the exact subject revision. PR creation and human merge remain external facts, not universal completion semantics.

### 19.9 No multi-host or multi-writer state

The completed scope supports one active supervisor for a Project. Git replication supports backup/portability and deliberate handoff, not distributed consensus. Divergence freezes.

Simultaneous team writers would require remote identity, authorization, leases/consensus, availability, conflict, audit, secret, and tenancy redesign. Do not infer it from a network-accessible Studio or a shared remote branch.

### 19.10 No automatic semantic merge of state

Accepted state is a linear semantic history. A Git merge commit cannot establish which competing Decision/effect/Case transition won. Version 1 only quarantines both lineages and freezes; it does not select, restore, or replay either side. A later explicit state-epoch ADR must define how a new lineage can reference both preserved heads, select one history, and re-submit reviewed intentions without rewriting either old ref.

Force push and “use mine/theirs” are never normal recovery.

### 19.11 No automatic learning in the critical path

Run outcomes may propose Procedure, Check, mapping, policy, or worker-definition changes. Promotion is a reviewed accepted artifact transition with independent evaluation. Continuity does not silently tune production prompts, policies, capabilities, or connectors from acceptance statistics.

This preserves the future feedback ambition while removing an unsafe self-modifying control loop from the refactor's critical path.

### 19.12 No extra top-level product nouns without authority

“Context Packs,” “Areas,” model catalogs, executor catalogs, external sources, and evidence stores can be useful configuration, artifacts, or filters. They do not each receive a lifecycle engine and primary navigation destination.

Likewise, a Check not bound to an exact subject and verification request is a definition/test utility, not standalone Proof. This keeps the product centered on Attention, Cases, Runs, and Projects.

### 19.13 No global assurance score

Do not aggregate heterogeneous Checks, missing payloads, model confidence, connector freshness, and historical Runs into one percentage. Show the concrete policy predicate, matched assurance dimensions, availability, sample size, and stale dependencies.

### 19.14 No mandatory vendor-specific microVM, but enforceable isolation is mandatory

Continuity does not require one Docker/vendor backend. It does require an OS-enforced separate identity/mount boundary or VM before autonomous delegation or untrusted code verification. Same-user standalone clones remain useful for explicitly trusted work but cannot satisfy high-assurance containment.

A microVM/attested profile raises assurance further. Docker documents that its Sandbox architecture isolates the model in a microVM while mounting or cloning workspace content differently; that distinction should inform, not dictate, Continuity's profiles in the [Docker Sandboxes isolation documentation](https://docs.docker.com/ai/sandboxes/security/isolation/).

### 19.15 No autonomous source merge or deployment

Continuity may prepare a branch/PR and verify exact facts. Human merge remains governed by the provider's branch protection and review. Deployment requires a separate typed effect and policy; it is not inferred from “execute mode.”

### 19.16 No false team-product language

Studio is a local workbench. `principal_id`, Decisions, and Audit are rigorous within the local security boundary, but are not described as organization-wide identity, separation of duties, or tamper-proof human non-repudiation. Those claims require a future server architecture.

## 20. Cross-system change map and risk register

### 20.1 Refactors must land as complete vertical contracts

| Refactor                   | Primary gain                                                 | Unavoidable cost                                  | Unsafe partial implementation                               |
| -------------------------- | ------------------------------------------------------------ | ------------------------------------------------- | ----------------------------------------------------------- |
| R1 Git state channel       | crash-atomic portable accepted truth without checkout writes | Git durability/sync/divergence engineering        | writing both JSONL and Git, or exporting Git from SQLite    |
| R2 supervisor/three states | short transactions, concurrency, recovery                    | persistent process and recovery-critical local DB | calling all SQLite disposable or keeping direct CLI writes  |
| R3 CaseSpec/RunPlan        | exact scope and authority                                    | more explicit records/review UI                   | retaining “latest Case Decision starts anything”            |
| R4 worker/verifier split   | real coding work without equating exit to success            | workspace/process/check protocol                  | letting worker reports construct domain outcomes            |
| R5 Effect Broker           | enforceable least authority and reconciliation               | typed provider effects                            | handing workers tokens while showing broker assurance       |
| R6 tracker boundary        | shared collaboration without losing domain meaning           | provider-specific observation/mapping             | generic two-way field sync or tracker-trigger authority     |
| R7 canonical API/identity  | one behavior across CLI/Studio/MCP                           | local session/transport security                  | trusting loopback or caller-supplied actor                  |
| R8 Studio rewrite          | actionable, truthful workbench                               | route/data/accessibility rebuild                  | wiring fixture state piecemeal into runtime                 |
| R9 Proof/retention         | honest assurance and payload lifecycle                       | safe blob/retention/telemetry work                | storing arbitrary raw output in Git or scoring “confidence” |
| R10 modular boundaries     | testable authority graph                                     | package/build migration                           | reorganizing directories without changing ownership paths   |

### 20.2 Risk register

| Risk                                                            |              Severity | Control / gate                                                                       | Residual truth that the product must show                         |
| --------------------------------------------------------------- | --------------------: | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Git acknowledges a ref whose objects are not power-loss durable |              critical | Stage-0 fsync/power-loss spike; pinned supported Git/filesystem matrix               | unsupported environments cannot enable the writer                 |
| local accepted commits are lost before replication/backup       |                  high | continuous sync/backup status and policy before external effects                     | local-only means local-only                                       |
| remote state exposes sensitive Case/Proof data                  |                  high | private default, content preview/classification, minimal portable payload            | Git history is not an erasable secret store                       |
| remote divergence or old clone creates a fork                   |              critical | fast-forward only, barrier, version guard, freeze/recovery                           | no automatic semantic merge                                       |
| recovery-critical SQLite loss causes duplicate unknown work     |                  high | backup where appropriate, fences, resource/effect reconciliation                     | accepted truth survives, operation outcome may remain unknown     |
| malicious same-user process accesses local session/data         |                  high | OS permissions, short sessions, no credential leakage                                | same OS user is the trust boundary, not a hostile-tenant boundary |
| worker escapes process/workspace containment                    | critical for mutation | capabilities, no credentials/state mount, standalone clone; stronger sandbox profile | baseline containment is lower assurance than microVM              |
| provider behavior defeats idempotency/revision assumptions      |                  high | typed provider simulation, read-before-write, reconciliation                         | some effects remain `unknown` and require human action            |
| migration barrier is not propagated to an old clone             |                  high | tracked barrier publish rule, attach lineage checks                                  | indefinitely isolated v1 forks cannot be prevented                |
| Studio hides partial/stale/degraded state                       |                  high | canonical health DTOs and required scenario/accessibility matrix                     | all-clear is valid only for complete fresh scope                  |
| schema/upcaster defect changes historical meaning               |              critical | golden original/version fixtures, digest-stable upcasters, unknown fail-closed       | historical bytes remain available for repair                      |
| supervisor/project scale causes slow replay or attention        |           medium/high | incremental projection, SQLite indexes, volume budgets, per-loop backpressure        | freshness and partiality are visible                              |
| scope expands into orchestration/platform work                  |                  high | explicit cuts in section 19 and stage exit criteria                                  | new platform asks require new product decisions                   |

### 20.3 Configuration policies that remain explicit

The architecture is fixed by this specification; these deployment values are deliberately selected and recorded per installation/project:

- supported Git, SQLite, Node, OS, and filesystem matrix;
- whether remote state replication is configured and which private/protected branch;
- whether local acceptance may proceed while remote is unavailable;
- whether external effects require the accepted head to be replicated first;
- retention/quota/encryption/export policy by payload class;
- approved worker isolation profiles and their assurance labels;
- permitted connector mappings and external effect classes;
- local operation concurrency and resource budgets.

Defaults:

- local acceptance may proceed while the remote is unavailable, but the result is visibly unsynced;
- external mutating effects require the accepted intent/Decision to meet the project's replication policy;
- remote state is private unless explicitly reviewed otherwise;
- sensitive/raw payloads remain local;
- workers have no external credentials;
- human confirmation is required for mutation;
- only one host may write.

Changing one of these policies is itself an accepted versioned configuration transition when it can affect authority, Proof, retention, or external effects.

### 20.4 Success criteria for the whole refactor

The refactor is complete only when:

1. a fresh consumer can accept, replicate, query, and rebuild a Case without modifying its source checkout;
2. a Case-derived coding Run can be planned, exactly authorized, executed concurrently in containment, cancelled/recovered, independently verified, and explained after restart;
3. GitHub/Jira observations can propose work and receive reviewed projections without becoming authority;
4. deleting projections does not lose accepted truth and losing operational state never causes blind replay;
5. every accepted external effect is capability-bound and reconciled;
6. Studio can operate the lifecycle and all degraded states through the same API as CLI/MCP;
7. migration preserves all legacy bytes/facts and makes split writers impossible;
8. the product makes local-only, lower-assurance, stale, missing, unknown, and unsynced conditions explicit;
9. the repository remains a modular monolith with enforceable authority boundaries;
10. self-hosting and an isolated real consumer pass the full fault-aware release evidence.
