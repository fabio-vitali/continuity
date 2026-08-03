import type {
  ApplicationPorts,
  DelegatedWorkspacePort,
  PublicationPort,
  ProfileStorePort,
} from './ports.js';

/**
 * **Who may hold which port** (ADR-0049).
 *
 * `ports.ts` declares what the domain needs from the world. This file declares
 * which part of it each surface and each executor may reach, and it is the only
 * place that policy is written down.
 *
 * **Every type here is a `Pick` over {@link ApplicationPorts}**, so the aggregate
 * is structurally assignable to all of them. A composition root therefore keeps
 * constructing exactly one object and handing it to everything, as it always
 * has: the narrowing costs one annotation at the callee and zero runtime bytes.
 * There is no container, no registry, no factory and no service locator — a
 * capability is a parameter, and a capability nobody passed is one nobody has.
 *
 * **What this cannot do, stated rather than discovered** (ADR-0049 D-H). A
 * narrowed type keeps a command out of a surface exactly when the command needs
 * a port the surface does not hold. Two commands that need the *same* ports are
 * indistinguishable to a structural type — accepting a Project Profile needs
 * nothing `continuity poll` does not already hold — so guards 13 and 16 keep the
 * clauses that cover those, and only those.
 *
 * **And it cannot forbid a cast.** `ports as unknown as ApplicationPorts` gets
 * every capability back. What a type can do is make the cast *necessary*, which
 * is what `capability-boundaries.test.ts`'s widening fixtures prove; refusing
 * the cast itself is the guards' remaining job.
 */

/**
 * Reading the record, and nothing else: the accepted Profile's bytes and one
 * replay. It is what {@link ReadSession} is resolved from.
 */
export type RecordReadPorts = Pick<ApplicationPorts, 'digest' | 'ledger' | 'profiles'>;

/**
 * What every read-only query answers from, and what a {@link ReadSession}
 * carries.
 *
 * Until `C10` the session carried the aggregate, so a query that received one
 * received the publication port, the command runner and the writer lock with it
 * (ADR-0049 D-D). What is left here is the four ports a readout genuinely needs:
 * the definitions a Run's executors are named by, the diagnostics summary, the
 * evidence a Proof cites, and the clock a rendered document is stamped with.
 *
 * **The residue, said plainly:** `LedgerPort` declares `append`, so this type
 * still technically reaches it. Splitting the ledger port read from write is a
 * change to the one authority every transition goes through and belongs to a
 * session whose subject is the ledger; until then the behavioural proof
 * ADR-0043 D-F built — a read appends no event and writes no file, checked at
 * read/write granularity — is what holds it.
 */
export type QueryPorts = RecordReadPorts &
  Pick<ApplicationPorts, 'clock' | 'definitions' | 'diagnostics' | 'evidence'>;

/**
 * Opening one write session: the single-writer lock, the sweep that records
 * abandoned Runs, and the collection that removes orphaned candidate artifacts.
 *
 * `workspace` is narrowed to `collectCandidates` alone. The prologue's whole
 * business with the workspace is that collection (ADR-0046 D-H); a surface that
 * opens a write session does not thereby acquire the ability to clone a
 * repository, run a worker in it, or restore one from an artifact.
 */
export type RecordWritePorts = RecordReadPorts &
  Pick<ApplicationPorts, 'clock' | 'lock' | 'runLock' | 'telemetry' | 'warn'> & {
    readonly workspace: Pick<DelegatedWorkspacePort, 'collectCandidates'>;
  };

/** The Signal Gateway: one write session, and the identifiers a record needs. */
export type SignalIngressPorts = RecordWritePorts & Pick<ApplicationPorts, 'ids'>;

/**
 * `continuity poll` (ADR-0028 D-E).
 *
 * **This type is what makes propose-only structural.** The module's own comment
 * has claimed it since increment 20, and until `C10` it was a claim about
 * imports: `pollTracker` was handed the aggregate, so `ports.publication.
 * pushCandidate` was reachable in its body with no import at all. What it may
 * reach is one tracker read and one Signal ingress; a Run, a Case, a Procedure,
 * a Brief, a model and a provider are absent from the type rather than absent
 * from the import list.
 */
export type PollPorts = SignalIngressPorts & Pick<ApplicationPorts, 'tracker'>;

/** Opening a Case: the Checks its completion conditions name must resolve. */
export type CaseOpenPorts = SignalIngressPorts & Pick<ApplicationPorts, 'definitions'>;

/**
 * Accepting a consumer-owned Procedure definition: one write session, the
 * identifiers a Decision needs, and the Checks the definition's steps name.
 * Narrowed in increment 32, when the acceptance gained a second surface
 * (ADR-0055 D-C) — a command that had only the CLI could keep the aggregate;
 * one with two callers is typed by what it does.
 */
export type ProcedureAcceptPorts = SignalIngressPorts & Pick<ApplicationPorts, 'definitions'>;

/** Accepting a consumer-owned Brief: one write session and the identifiers a Decision needs. */
export type BriefAcceptPorts = SignalIngressPorts;

/**
 * Accepting a Profile proposal: one write session, the identifiers a Decision
 * needs, the profile store's write — which `RecordReadPorts`' `profiles` member
 * already declares, exactly as the ledger port declares `append` — and, since
 * increment 35, the definitions the shipped Model Catalog is read from.
 *
 * The catalog is here because a binding may now declare a model **tier**, and
 * accepting the Profile is where that declaration becomes authority: an id this
 * build does not ship, an effort the entry does not support, or an entry that
 * resolves to no concrete model each refuse by name at exactly this moment, and
 * again where a Run resolves its bindings (ADR-0058 D-D).
 */
export type ProfileAcceptPorts = SignalIngressPorts & Pick<ApplicationPorts, 'definitions'>;

/**
 * Accepting a Case — the one act the served surface may send (ADR-0033 D-J).
 *
 * The publication port is here, and it is narrowed to **one read**. A grant
 * names where, and the where comes from the repository's own remote rather than
 * from an argument, so `--may-publish` genuinely resolves a target. Pushing a
 * branch and opening a pull request are absent: the two operations that change
 * anything at a provider are reachable from {@link PublicationPorts} and from
 * nowhere else in the product.
 */
export type CaseAcceptPorts = CaseOpenPorts & {
  readonly publication: Pick<PublicationPort, 'resolveTarget'>;
};

/**
 * Everything `startRunCommand` reaches, and the one member it may hold as an
 * absence (ADR-0057 D-C). Until increment 34 the command took the aggregate;
 * this is `C10`'s recipe applied to it — a Pick of what the plan resolution,
 * the write sessions and the five executor arms actually use — plus one
 * member that is a capability **or its stated absence**:
 *
 * `publication` is `PublicationPort | null`. The CLI passes the aggregate,
 * whose publication port satisfies it; the served surface passes `null`,
 * because the served run capability has no publication member — and a
 * resolved plan that would need one is refused **by name, before any lock**,
 * with a sentence composed beside every other publish sentence in core. A
 * capability nobody passed is one nobody has, and here the absence is written
 * where a reader can see it.
 */
export type RunStartPorts = Pick<
  ApplicationPorts,
  | 'briefs'
  | 'checks'
  | 'clock'
  | 'commands'
  | 'definitions'
  | 'diagnostics'
  | 'digest'
  | 'evidence'
  | 'ids'
  | 'ledger'
  | 'lock'
  | 'models'
  | 'profiles'
  | 'reports'
  | 'runLock'
  | 'sourceRevision'
  | 'telemetry'
  | 'warn'
  | 'workspace'
> & {
  readonly publication: PublicationPort | null;
};

/**
 * Starting a Run from the served page (ADR-0057 D-C): the run capability with
 * **no publication member at all**. The endpoint passes `publication: null`
 * beside it, so the one Run the page can start is one whose plan performs no
 * provider write — held here by the type, and by guard 16's clause where a
 * type cannot hold it (`C10`'s finding about indistinguishable port needs).
 */
export type ServedRunPorts = Omit<RunStartPorts, 'publication'>;

/**
 * The whole of what the served Studio surface is handed: one composed read —
 * which since increment 32 includes the proposal derivations' two sources, the
 * committed-artefact listings and the deterministic scanner (ADR-0055 D-D
 * clause 1) — the six acts increments 25 through 33 admitted (ADR-0055 D-C,
 * ADR-0056 D-B): the Case acceptance, the three artefact acceptances, Case
 * opening, and Signal recording — whose ingress, `submitSignal`, needs only
 * the write session and ids every acceptance already holds, so the type gains
 * no member for it and guard 16's allowlist is the boundary (ADR-0049 D-H's
 * own finding, applied) — and, since increment 34, the seventh act's run
 * capability (ADR-0057 D-C): the runner, the workspace, the model channel and
 * their neighbours, because a page-started Run may run commands, invoke a
 * model, or pay a worker — a reviewed Procedure and a recorded acceptance
 * authorized exactly that work before the click. What is absent stays absent:
 * no tracker, no submission store, and a publication capability of exactly
 * one read — the served run capability has no publication member, so what a
 * page-started Run can never do is publish.
 *
 * It is deliberately a union of named surfaces rather than a list of its own,
 * so that what Studio reaches is a sentence a reader can check against the
 * type.
 */
export type StudioSurfacePorts = QueryPorts &
  CaseAcceptPorts &
  ProcedureAcceptPorts &
  BriefAcceptPorts &
  ProfileAcceptPorts &
  ServedRunPorts &
  Pick<ApplicationPorts, 'artifacts' | 'scanner'>;

/**
 * **The publication coordinator's whole surface, and nothing else in the product
 * holds it** (ADR-0049 D-E).
 *
 * `C08` put the publish arm in one module and `C09` left it there. This is what
 * turns that module into a coordinator rather than a file: the preflight, the
 * observation and the two conditional writes all take this type, and every other
 * executor's type has no `publication` member at all.
 */
export type PublicationPorts = Pick<ApplicationPorts, 'publication'>;

/**
 * What a `command` step is handed: the runner, the evidence its output is stored
 * as, and the identifiers its recorded effect needs.
 */
export type CommandStepPorts = Pick<ApplicationPorts, 'commands' | 'evidence' | 'ids'>;

/**
 * What a `delegation` step is handed. It holds the workspace port whole —
 * creating, observing, diffing, committing, storing and restoring are all its
 * work — and it is the only executor that does.
 */
export type DelegationStepPorts = Pick<
  ApplicationPorts,
  'clock' | 'commands' | 'evidence' | 'ids' | 'workspace'
>;

/** What an `inference` step is handed: the model channel, and the report it reads. */
export type InferenceStepPorts = Pick<
  ApplicationPorts,
  'clock' | 'evidence' | 'ids' | 'models' | 'reports'
>;

/** What a `check` step is handed: the evaluator, and nothing that produces evidence. */
export type CheckStepPorts = Pick<ApplicationPorts, 'checks' | 'clock' | 'ids'>;

/**
 * What a `publish` step is handed: the provider, and one lockless replay.
 *
 * The replay is the grant re-read at the moment of acting (ADR-0030 D-E), which
 * is why `ledger` is here and why nothing else about a Run's execution is.
 */
export type PublishStepPorts = PublicationPorts &
  Pick<ApplicationPorts, 'clock' | 'ids' | 'ledger'>;

/**
 * The two members no narrowed surface above holds, named so that the map is
 * readable as a whole: `scanner` and `submissions`. Onboarding and answer
 * submission are CLI-only commands with no second surface to keep them from, so
 * they keep the aggregate and this type is their documentation rather than their
 * parameter.
 */
export type CliOnlyPorts = Pick<ApplicationPorts, 'scanner' | 'submissions'>;

/**
 * The profile store, read-only. Not used as a parameter anywhere today: a write
 * session's prologue repairs an interrupted materialization, so every surface
 * that records anything holds `write` by construction (ADR-0042 D-C). It is
 * declared here because ADR-0049 D-H's finding is about exactly that, and the
 * type is what makes the finding checkable if the repair ever moves.
 */
export type ProfileReadPort = Pick<ProfileStorePort, 'read' | 'exists'>;
