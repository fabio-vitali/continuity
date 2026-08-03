import type {
  AnswerProvenance,
  CaseProposal,
  CheckDefinition,
  CommandSpec,
  ContinuityAttributeKey,
  DomainEvent,
  Effort,
  EvidenceReference,
  ModelCatalog,
  PendingEvent,
  ProcedureDefinition,
  ProjectProfile,
  ProjectProfileProposal,
  SourceRevision,
} from '@continuity/contracts/runtime';

/**
 * The ports the domain declares. Every filesystem, process, clock, and
 * telemetry concern lives behind one of these; `core` itself imports no
 * `node:*` builtin, which the lint configuration enforces.
 */

export interface Clock {
  /** The current instant as an RFC 3339 timestamp. */
  now(): string;
}

/** Identity kinds. The prefix is part of the identifier and is never fabricated. */
export type IdKind =
  'signal' | 'case' | 'run' | 'decision' | 'event' | 'check-result' | 'effect' | 'profile';

export interface IdGenerator {
  /**
   * Mint the next identifier of a kind. A generator seeded from a command's
   * idempotency key produces the same sequence for a retried command, which is
   * what makes a retry land on the engine's existing-state guards instead of
   * creating a second record.
   */
  next(kind: IdKind): string;
}

/**
 * One replay, with the two counts that are different facts about it: how many
 * accepted **events** the ledger holds, and how many accepted **transitions**
 * appended them (ADR-0042 D-D). A transition is one `append` — one line in the
 * JSONL ledger — and the events inside it carry nothing that distinguishes them
 * from the events of the append that followed, so the count cannot be derived
 * downstream and the ledger has to say it.
 */
export interface LedgerReplay {
  readonly events: readonly DomainEvent[];
  readonly transitionCount: number;
}

export interface LedgerPort {
  /** Replay every accepted event in `seq` order. */
  read(): Promise<DomainEvent[]>;
  /**
   * The same replay, with the transition count. `read()` stays because almost
   * every caller wants the events alone; both are one implementation.
   */
  replay(): Promise<LedgerReplay>;
  /**
   * Append one accepted transition. All events of a transition are serialized
   * into a single buffer and written with one append plus `fsync`, so a
   * transition can never be partially applied.
   */
  append(events: readonly PendingEvent[]): Promise<DomainEvent[]>;
}

export interface DigestPort {
  /** Content address of a UTF-8 string, as `sha256:<hex>`. */
  sha256(input: string): string;
}

export interface ProfileStorePort {
  read(): Promise<ProjectProfile | null>;
  write(profile: ProjectProfile): Promise<void>;
  exists(): Promise<boolean>;
}

export interface EvidencePutRequest {
  readonly kind: EvidenceReference['kind'];
  readonly payload: string;
  readonly truncated: boolean;
  readonly retentionReason: string;
  /**
   * Who produced this observation (ADR-0025 D-E). Absent means `runner`, which
   * is what it always meant: before delegation there was no second possible
   * producer. A delegated run states it explicitly on every observation it
   * records, which is what makes an unenforced boundary observable.
   */
  readonly producer?: NonNullable<EvidenceReference['producer']>;
}

export interface EvidenceStorePort {
  put(request: EvidencePutRequest): Promise<EvidenceReference>;
  /** Read a retained payload, or `null` when it is absent — as in a fresh clone. */
  read(digest: string): Promise<string | null>;
  has(digest: string): Promise<boolean>;
}

export interface LockHolder {
  readonly pid: number;
  readonly startedAt: string;
  readonly command: string;
  readonly host: string;
}

export interface LockHandle {
  release(): Promise<void>;
}

/**
 * A PID lock. Two instances of the same mechanism exist (ADR-0030 D-B): the
 * single-writer lock, taken for one transition at a time, and the run lock, held
 * by a Run for its whole duration. The domain names neither path — both arrive
 * composed.
 */
export interface LockPort {
  /** Take the lock, or throw {@link LockHeldError} when a live holder has it. */
  acquire(command: string): Promise<LockHandle>;
  /** The recorded holder, and whether that process is still alive. */
  inspect(): Promise<{ holder: LockHolder; alive: boolean } | null>;
  /**
   * Remove a lock whose holder is gone, warning as an acquisition would, and
   * answer with the holder that was reclaimed. A live holder is left alone.
   *
   * The run lock needs this because it is *read* by commands that must not take
   * it: a bystander that finds a Run pending and its run lock dead records the
   * Run interrupted, and the dead file goes with it.
   */
  reclaimIfStale(): Promise<LockHolder | null>;
}

export interface CommandOutcome {
  readonly exitCode: number | null;
  readonly signal: string | null;
  readonly timedOut: boolean;
  readonly stdout: string;
  readonly stderr: string;
  readonly stdoutTruncated: boolean;
  readonly stderrTruncated: boolean;
  readonly durationMs: number;
}

export interface CommandRunOptions {
  /**
   * Where to execute. Absent means the consumer root. A Run that has a
   * delegation step runs every subsequent `command` step in the delegated
   * workspace instead, so that the declared Checks judge the agent's work
   * rather than the wrong tree (ADR-0025 D-C).
   */
  readonly cwd?: string;
  /**
   * Bounded text written to the child's stdin, which is then closed. It is how
   * an accepted Brief reaches a worker: never as an interpolated argument,
   * never as a file planted in the workspace (which would pollute the diff),
   * never through the environment.
   */
  readonly stdin?: string;
  /**
   * Variables Continuity **supplies** to this invocation, on top of the ones
   * the reviewed `env_allowlist` hands over from the ambient environment
   * (ADR-0058 D-C).
   *
   * There is exactly one caller and exactly one thing to supply: a delegation
   * step, giving a worker the model tier and effort its binding declared. A
   * `command` step supplies nothing, because a binding that declares a model
   * can never be a `command_ref`. Absent — which is every invocation before a
   * declaration exists, and every one after it where none does — the child's
   * environment is byte-identical to what it always was.
   *
   * **The names are the product's own and the allowlist may not carry them**,
   * so a supplied value can never be an ambient one wearing a reviewed name.
   * Nothing here reaches `argv`: Continuity composes no command line and learns
   * no vendor's flag spelling.
   */
  readonly supplied?: Readonly<Record<string, string>>;
}

export interface CommandRunnerPort {
  /**
   * Execute a declared command as an argv array, bounded by its own spec. The
   * same executor runs a `command` step and a `delegation` step's worker: the
   * process-group discipline, the output caps and the timeout are one
   * implementation on purpose, so the two executors cannot drift apart.
   */
  run(spec: CommandSpec, options?: CommandRunOptions): Promise<CommandOutcome>;
}

/** The disposable clone a delegated run works in. */
export interface DelegatedWorkspace {
  readonly path: string;
  /** The commit the clone started from — the Run's own source revision. */
  readonly baseRevision: string;
}

/** Continuity's own observation of what changed in the workspace. */
export interface WorkspaceDiff {
  readonly changedPaths: readonly string[];
  readonly pathsTruncated: boolean;
  readonly filesChanged: number;
  readonly insertions: number;
  readonly deletions: number;
  readonly patch: string;
  readonly patchTruncated: boolean;
}

/** One bounded, read-only reading of the consumer repository itself. */
export interface SourceObservation {
  readonly head: string;
  readonly changedPaths: readonly string[];
  readonly pathsTruncated: boolean;
}

/**
 * The durable form of a candidate: a single-commit git bundle, content-addressed
 * (ADR-0039 D-F, ADR-0046 D-B). Exactly the `artifact` object the delegation step
 * records, so the port's answer is the record's field and nothing has to be
 * assembled from it.
 */
export interface StoredCandidate {
  readonly kind: 'git-bundle';
  /** `sha256:<hex>` of the artifact's bytes, which is also its file name. */
  readonly digest: string;
  readonly bytes: number;
}

export interface StoreCandidateRequest {
  /** The clone the candidate commit was made in. Read; never modified beyond one ref. */
  readonly workspace: DelegatedWorkspace;
  /** The candidate commit, exactly as {@link DelegatedWorkspacePort.commitObserved} returned it. */
  readonly commit: string;
  /**
   * The one ref the artifact carries, anchored to the **origin** Run of the
   * continuation chain (ADR-0039 D-G). A bundle must contain a ref rather than a
   * bare sha, so giving it the identity's own name makes the file
   * self-describing: `git bundle list-heads` prints both halves.
   */
  readonly ref: string;
  /**
   * What distinguishes this step's staging file from any other's. Filename-safe
   * by construction — a Run id and a step id, both of which are.
   */
  readonly stagingKey: string;
}

export interface RestoreCandidateRequest {
  readonly artifact: StoredCandidate;
  /** What the restored workspace must hold. Compared, never assumed. */
  readonly commit: string;
  readonly ref: string;
  /** The revision the bundle is a delta against, and which the consumer must still hold. */
  readonly baseRevision: string;
}

export interface CollectCandidatesRequest {
  /** Artifact digests something on the record still needs. Never removed. */
  readonly retain: readonly string[];
  /**
   * Everything else is removed **only if it is older than this** — an artifact
   * the record has finished with, an artifact no record ever named, and the
   * staging residue of an interrupted write alike (ADR-0046 D-H).
   *
   * The grace is what keeps a record from naming a file that is not there. An
   * event is immutable and names its artifact forever; collecting the instant a
   * Case completes would make "the ledger points at nothing" ordinary rather than
   * exceptional. It also leaves a crash diagnosable, and it is what makes it safe
   * for a collector to run on the write path at all.
   */
  readonly cutoff: string;
  /** At most this many deletions per session. Cleanup never becomes a job. */
  readonly limit: number;
}

/**
 * The delegated workspace: a standalone clone Continuity makes and destroys,
 * what it observed about it, and the one place an observed diff may leave.
 *
 * Continuity mutates no working tree. This port is the whole of the exception
 * and its boundary: the directory it creates is Continuity's own, in temporary
 * space, and it is disposed at the end of the Run. The consumer repository is
 * read — cloned, and asked two bounded read-only questions before and after the
 * worker runs — and never written.
 */
export interface DelegatedWorkspacePort {
  /**
   * Clone the consumer repository at HEAD into a fresh temporary directory.
   * Ignored and untracked files structurally cannot reach it, which is the same
   * guarantee (and the same reason) the real-consumer runner's tracked-bytes
   * copy makes.
   */
  create(): Promise<DelegatedWorkspace>;
  /** The consumer repository's own HEAD and changed paths, with `.continuity/` excluded. */
  observeSource(): Promise<SourceObservation>;
  /** What changed in the workspace, computed by Continuity and never asked of the worker. */
  diff(workspace: DelegatedWorkspace, maxPatchBytes: number): Promise<WorkspaceDiff>;
  dispose(workspace: DelegatedWorkspace): Promise<void>;
  /**
   * Refuse a diff-capture target before anything runs: it must not resolve
   * inside the source repository, and it must not already exist. The refusals
   * name the rule and never echo a path (ADR-0022's capture rules, reused).
   */
  assertCaptureTarget(path: string): Promise<void>;
  /** Hand the observed diff to the operator, at a fresh path, never overwriting. */
  captureDiff(path: string, patch: string): Promise<void>;
  /**
   * Commit what {@link diff} just observed, in Continuity's own clone, and
   * return the commit (ADR-0029 D-E).
   *
   * **This is what makes "what is published is what was verified" structural
   * rather than asserted.** The diff is observed immediately after the worker
   * exits, and the declared suite then runs in the same clone and can write
   * into it. Committing at the moment of observation means the published tree
   * *is* the tree the declared commands were executed against — nothing can
   * drift between the two, and no comparison has to be got right.
   *
   * It is called **only when the Procedure declares a publish step**, so a plain
   * delegated run's record does not grow a commit nobody asked for. It writes
   * inside the disposable clone and nowhere else: Continuity still mutates no
   * repository's working tree, and the commit carries the clone's own
   * `.invalid` identity, so no provider account is ever implied.
   */
  /**
   * Commit the tree {@link diff} just observed, with the workspace's own base
   * revision as its **only** parent, and return the commit (ADR-0036 D-E).
   *
   * Whatever the worker did to the clone's own history stays in the clone: the
   * published branch carries exactly one commit its base revision does not, by
   * construction. The tree is byte-identical to the one the observed diff
   * described; nothing about what changed is lost, only the worker's narration
   * of it.
   */
  commitObserved(workspace: DelegatedWorkspace, message: string): Promise<string>;
  /**
   * Persist the candidate commit durably, and answer with what the ledger will
   * record about it (ADR-0039 D-F, ADR-0046).
   *
   * **This is what makes a delegated Run's product outlive its workspace.** The
   * commit exists only inside a clone that is destroyed when the Run ends, so
   * until this existed a Run interrupted between the delegation step and the
   * publish step left no trace of the candidate at all.
   *
   * The artifact is written to a staging name in its own directory, hashed,
   * given mode `0600`, flushed and renamed — **persisted before the event that
   * claims it**, so the only failure mode is an orphan file and never a ledger
   * entry pointing at nothing. It refuses, by name, when a product cap or the
   * filesystem says no; the caller fails the delegation step closed.
   */
  storeCandidate(request: StoreCandidateRequest): Promise<StoredCandidate>;
  /**
   * Rebuild the exact candidate in a fresh workspace, from the record and the
   * artifact and nothing else.
   *
   * Three verifications, in order, each with its own refusal (ADR-0046 D-F): the
   * artifact is there; its bytes are the ones the record pinned; and git accepts
   * the pack and produces **the recorded commit**. The recorded base revision is
   * checked in the consumer repository first, so a base that has left the
   * repository refuses rather than half-restoring.
   *
   * The returned workspace is disposed by its caller, exactly as
   * {@link create}'s is.
   */
  restoreCandidate(request: RestoreCandidateRequest): Promise<DelegatedWorkspace>;
  /**
   * Remove artifacts nothing needs, and answer with how many went.
   *
   * Called from the prologue of a write session that already sweeps abandoned
   * Runs, **never from a read path**, and bounded so that cleanup never becomes
   * a job. It unlinks and does nothing else: no daemon, no reaper, no background
   * process.
   */
  collectCandidates(request: CollectCandidatesRequest): Promise<number>;
}

export interface ResolvedDefinition<T> {
  readonly definition: T;
  readonly digest: string;
}

export interface DefinitionSourcePort {
  loadProcedure(id: string, version: string): Promise<ResolvedDefinition<ProcedureDefinition>>;
  loadCheck(id: string, version: string): Promise<ResolvedDefinition<CheckDefinition>>;
  /**
   * The product-shipped Model Catalog. It is resolved like any other versioned
   * definition, and the domain treats every id in it as opaque: nothing here
   * branches on which model an `agent` step names.
   */
  loadModelCatalog(): Promise<ResolvedDefinition<ModelCatalog>>;
}

/** One accepted Brief, resolved: its bytes and the digest they hash to. */
export interface ResolvedBrief {
  readonly briefId: string;
  readonly version: string;
  /** The reviewed Markdown, verbatim. It reaches a worker on stdin and nowhere else. */
  readonly text: string;
  readonly digest: string;
  readonly bytes: number;
}

/**
 * Where a digest-pinned Brief comes from: the consumer's own committed file
 * under `.continuity/briefs/`, loaded only while its bytes still hash to the
 * digest the acceptance recorded. Continuity never writes one, so there is no
 * write method here and nowhere for one to be added (ADR-0025 D-B).
 */
export interface BriefSourcePort {
  loadBrief(id: string, version: string): Promise<ResolvedBrief>;
}

/**
 * A committed project Procedure definition, as it stands in the tree at this
 * reading. `document` is the parsed file exactly as acceptance would receive
 * it; `digest` is the canonical digest an acceptance would pin.
 */
export interface CommittedProcedureArtifact {
  readonly definition: ProcedureDefinition;
  readonly document: unknown;
  readonly digest: string;
  /** `.continuity/procedures/<id>.<version>.procedure.json`, for messages and printed lines. */
  readonly location: string;
}

/** A committed Brief, identified by its file name as every Brief is. */
export interface CommittedBriefArtifact {
  readonly briefId: string;
  readonly version: string;
  /** The reviewed Markdown, verbatim — what an acceptance pins the digest of. */
  readonly text: string;
  readonly digest: string;
  readonly bytes: number;
  readonly location: string;
}

/** A committed Case proposal document, with the digest of its exact bytes. */
export interface CommittedCaseProposalArtifact {
  readonly proposal: CaseProposal;
  readonly document: unknown;
  /** Digest of the file's bytes: the identity a surface echoes, never a path. */
  readonly digest: string;
  readonly location: string;
}

/**
 * A committed Signal envelope, as `continuity signal submit <file>` would read
 * it (ADR-0056 D-B): a person-authored ask in the project's own tree, in the
 * exact shape `signal.schema.json` defines. `document` is the parsed file
 * exactly as the ingress would receive it; the named fields are what a surface
 * shows whole before the choice is made.
 */
export interface CommittedSignalEnvelopeArtifact {
  readonly document: unknown;
  readonly summary: string;
  readonly source: string;
  readonly subject: string;
  readonly type: string;
  readonly fingerprint: string;
  /** Digest of the file's bytes: the identity a surface echoes, never a path. */
  readonly digest: string;
  readonly location: string;
}

/**
 * The reviewed artefacts a person has committed in the project's own tree
 * (ADR-0055 D-D clause 1). **Reading these grants nothing**: a committed file
 * has no authority by presence, and this port exists so the record can
 * propose the acceptance or opening a person may then perform — through the
 * same application commands, wherever they sit.
 *
 * Each listing returns only artefacts the corresponding acceptance would not
 * refuse on sight: a file that fails validation is not listed, because a
 * proposal to perform an act that must refuse is not a proposal. The
 * acceptance path itself still names every refusal reason — this port never
 * replaces it, and never loads with any authority a loader's digest rule
 * confers.
 */
export interface ProjectArtifactSourcePort {
  listProcedures(): Promise<readonly CommittedProcedureArtifact[]>;
  listBriefs(): Promise<readonly CommittedBriefArtifact[]>;
  listCaseProposals(): Promise<readonly CommittedCaseProposalArtifact[]>;
  /**
   * The committed Signal envelopes (ADR-0056 D-B). An envelope that fails
   * schema validation is not listed — a proposal to perform an act that must
   * refuse is not a proposal — and whether its fingerprint is already
   * captured is the record's question, answered by the derivation, not here.
   */
  listSignalEnvelopes(): Promise<readonly CommittedSignalEnvelopeArtifact[]>;
}

/**
 * A bounded test report, read as the assertions it published rather than as
 * text. The parser lives in the package that owns the report format, so the
 * domain can split a report into the slice an `agent` step may see without
 * knowing how to parse one.
 */
export interface TestReportPort {
  /** The assertion descriptions the report published, in order. */
  assertionDescriptions(report: string): readonly string[];
}

/** One slice of the context composed for an `agent` step. */
export interface ContextSlice {
  readonly type: string;
  readonly label: string;
  readonly text: string;
}

export interface ModelInvocationRequest {
  /** System-authored, taken verbatim from the versioned Procedure. */
  readonly objective: string;
  /** Opaque. The domain never branches on it. */
  readonly modelId: string;
  readonly effort: Effort;
  readonly answerRef: 'cited-assertions';
  /**
   * The Case this Run verifies. An externally submitted answer is bound to one
   * Case, so the adapter that replays submissions needs to know which one: two
   * Cases running the same Procedure share one objective string, and an answer
   * selected for one must never silently serve the other.
   */
  readonly caseId: string;
  readonly evidence: readonly ContextSlice[];
}

/** Actual token counts of one live invocation, as the provider reported them. */
export interface ModelInvocationUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

/**
 * There is deliberately no `raw`, `text`, `prompt`, or `reasoning` field here.
 * A prompt, a response, and a chain of thought have nowhere to go, so keeping
 * them out of every record is a property of the shape rather than a rule
 * somebody has to remember.
 */
export interface ModelInvocationResult {
  /** Validated by the domain against the canonical answer schema before use. */
  readonly answer: unknown;
  /**
   * Present only when the answer came through the submission surface. The
   * reported model id inside is the submitter's claim — every surface that
   * shows it says "reported, not verified".
   */
  readonly provenance?: AnswerProvenance;
  /**
   * Present only when a live call was made. Operational telemetry: it reaches
   * span attributes under a `diagnostic` capture policy and nothing else —
   * never the ledger, never the explanation. Adding this field is increment
   * 4's deliberate decision; its absence was increment 3's (ADR-0011).
   */
  readonly usage?: ModelInvocationUsage;
  /**
   * The Model Catalog version that resolved this invocation's channel,
   * reported by the router at the actual routed invoke — not by Procedure
   * load-time validation, which reads the same file today but is a distinct
   * earlier read. Product truth: it becomes part of `StepExecution`.
   */
  readonly catalogVersion?: string;
}

export interface ModelInvocationPort {
  invoke(request: ModelInvocationRequest): Promise<ModelInvocationResult>;
}

/**
 * One open issue, as a provider-neutral bounded record (ADR-0028 D-C).
 *
 * There is deliberately no `body`, `state`, `labels`, `assignees`, `author`, or
 * `comments` field. The tracker owns the discussion; what a Signal needs is the
 * ask and a way to point at it. The body reaches this record only as part of
 * `contentDigest`, which is what makes "the same ask, and its content has
 * changed" sayable without the content ever being stored.
 */
export interface ObservedIssue {
  /** The provider's immutable node id. The identity, and the whole fingerprint. */
  readonly itemId: string;
  /** The issue number as a string. Mutable, and labelled as such wherever it appears. */
  readonly displayKey: string;
  /** The title as the provider reported it — sanitized and bounded, and always **observed**. */
  readonly title: string;
  readonly url: string;
  /** sha256 over the material fields the provider reported, canonically joined. */
  readonly contentDigest: string;
}

/** One bounded read of one tracker container. */
export interface TrackerObservation {
  readonly provider: 'github';
  /** The `<owner>/<repo>` the human named. Mutable display, never an identity. */
  readonly container: string;
  /**
   * The host the credential was actually sent to. Every readout names it, so no
   * poll is ambiguous about where the operator's credential went.
   */
  readonly host: string;
  /** The open issues, in ascending immutable-id order. */
  readonly issues: readonly ObservedIssue[];
  /** How many items the one page held, issues and pull requests alike. */
  readonly itemsRead: number;
  /**
   * Items the provider returned that are **not issues**. The REST issues
   * endpoint returns pull requests as issues; they are skipped and counted, and
   * the count is stated. Getting this wrong silently is how a front door
   * becomes a noise source.
   */
  readonly pullRequestsSkipped: number;
  /**
   * Whether more than this one bounded page exists. It errs toward "yes": a
   * full page with no `next` link is reported as "there may be more", because
   * a silent cap is the one thing a bounded read may never be.
   */
  readonly morePagesExist: boolean;
}

/**
 * What a tracker can be asked about itself (ADR-0028 D-C).
 *
 * One method, and it **reads**. There is no `plan_effect`, no `apply_effect`,
 * no `reconcile`, and no `health`: writing a tracker is §6 step 3's, and the
 * observation machinery around it is deferral entry 8's. A port with one
 * read method is what makes "the poll opens, accepts and authorizes nothing"
 * structural rather than policed.
 *
 * It is called **before any write lock is taken**. A poll that cannot read
 * records nothing, and no lock is ever held across a network call.
 */
export interface TrackerObservationPort {
  observeOpenIssues(container: string): Promise<TrackerObservation>;
}

/**
 * Where a candidate branch and its pull request would go (ADR-0029 D-D).
 *
 * It is **resolved, never declared**: it comes from the consumer repository's
 * own remote and from the branch its HEAD is on, read read-only. No Profile
 * field, no Procedure field, and no flag can move any of it, which is what makes
 * "the publish step declares nothing" true rather than merely stated.
 *
 * The remote URL itself is deliberately absent. A git remote URL can carry
 * userinfo, so it stays inside the adapter that read it and reaches no domain
 * type, no record, and no message.
 */
export interface PublicationTarget {
  readonly provider: 'github';
  /** `<owner>/<repo>`, derived from the remote. Mutable display, never an identity. */
  readonly container: string;
  /** The host a push would reach. Every surface that shows the grant names it. */
  readonly host: string;
  /**
   * The branch the consumer repository's HEAD is on — the base a candidate
   * targets. `null` on a detached HEAD, which the preflight refuses by name:
   * opening a candidate against anything but the branch the work was based on
   * would silently retarget the change.
   */
  readonly baseBranch: string | null;
}

/**
 * What Continuity may do at a provider (ADR-0029 D-D, D-G).
 *
 * The port is where "may not merge" stops being a promise in prose. It declares
 * **exactly two operations that change anything at the provider** — create the
 * candidate ref, and open the pull request — beside reads that change nothing.
 * There is no merge, no close, no delete, no comment, no review, no label, and
 * nowhere for one to be added; a boundary guard refuses one in any tracked
 * source.
 *
 * The credential is never here. It is read in a composition root at the moment
 * of use, handed to the adapter as an opaque value, and placed only in a request
 * header.
 */
export interface PublicationPort {
  /** Read: where a candidate would go, from the consumer repository's own remote. */
  resolveTarget(): Promise<PublicationTarget>;
  /**
   * Read: refuse now, by name, if the credential the pull request needs is
   * absent. It reports presence and never the value.
   */
  assertPublishCredential(): void;
  /**
   * Read: the sha the remote reports at a ref, or `null` when it has none.
   *
   * It is used twice, for two different reasons. At preflight it proves the
   * candidate ref does not already exist **and** that git can reach and
   * authenticate to the remote, before an agent spends a minute. After the
   * push it is the **observation**: `git push` exiting 0 is a claim, and this
   * is what the provider actually says it holds.
   */
  remoteRefSha(target: PublicationTarget, ref: string): Promise<string | null>;
  /**
   * Read: the sha the provider reports at **the base branch this target already
   * resolved**, or `null` when it has none (ADR-0036 D-D).
   *
   * It is the fourth read and it changes nothing: **the write surface is still
   * exactly two operations**, and this method has no way to become a third. It
   * exists because the scope Check and a pull request measure different things —
   * the Check bounds what the worker changed inside Continuity's own clone,
   * against the revision that clone was made from, and a pull request is a diff
   * against whatever the provider's base branch holds.
   *
   * The ref it may read is not a parameter: it is `refs/heads/` plus the
   * `baseBranch` on the target it was handed, which the adapter resolved from
   * the consumer repository's own HEAD. Anything else is refused by name, so
   * "Continuity reads one branch it did not choose" is a property of the code.
   */
  baseBranchSha(target: PublicationTarget): Promise<string | null>;
  /**
   * Read: one bounded read-only git question, asked in the **consumer's own
   * repository** and never in the clone (ADR-0036 D-D).
   *
   * Does the revision the provider reported contain the revision the candidate
   * was built on, and if not, how many commits does the second have that the
   * first does not. The consumer's repository is where the operator's own
   * knowledge of their remote lives and no worker ever touched it.
   *
   * When the repository does not hold `baseBranchSha`, the answer is **unknown**
   * in both fields. Unknown is a recorded value and never a zero.
   */
  baseBranchRelation(baseBranchSha: string, baseRevision: string): Promise<BaseBranchRelation>;
  /**
   * Read: the pull request the provider already holds for this candidate's head,
   * or `null` when it holds none (ADR-0047 D-E).
   *
   * **The fifth read, and it changes nothing.** The write surface is still
   * exactly two operations, and this method has no way to become a third: it
   * asks a question and discards everything but four fields. It exists because
   * reconciling a pull request requires reading pull requests, and a recovery
   * that could not ask would have to *attempt* the write and parse the refusal —
   * which performs a provider write on the one path whose whole requirement is
   * that it performs none, and which cannot tell "already open, and it is mine"
   * from "already open, against a different base".
   *
   * The head it may ask about is not free: it is the candidate ref, in the
   * reserved namespace, and an adapter refuses anything else by name — the same
   * discipline {@link baseBranchSha} follows for the base branch.
   */
  pullRequestForHead(target: PublicationTarget, ref: string): Promise<ObservedPullRequest | null>;
  /**
   * **The first of two operations that change anything at the provider.**
   *
   * One explicit refspec, one ref, into one reserved namespace. Never forced,
   * never `--all`, never `--tags`, and never to the clone's own `origin` —
   * which is the operator's repository, and one Continuity only ever reads.
   * It carries no Continuity credential: git authenticates the way the operator
   * already pushes.
   */
  pushCandidate(request: PushCandidateRequest): Promise<PushOutcome>;
  /**
   * **The second, and the last.** There is no merge, no close, no delete, no
   * comment, no review and no label — not disabled, absent.
   */
  openPullRequest(request: OpenPullRequestRequest): Promise<PullRequestOutcome>;
}

/**
 * What one bounded read-only git question in the consumer's own repository could
 * say about two revisions (ADR-0036 D-D). Both fields are `null` together when
 * the repository does not hold what the provider reported: the product says it
 * could not tell rather than guessing a number.
 */
export interface BaseBranchRelation {
  /** Whether the base branch's revision contains the one the candidate was built on. */
  readonly containsBaseRevision: boolean | null;
  /** How many commits already in this repository travel with the candidate. */
  readonly commitsNotOnBaseBranch: number | null;
}

/**
 * A pull request the provider already holds, structurally discarded to the four
 * fields a reconciliation can act on (ADR-0047 D-E). Its `base` is the fourth,
 * and it is the one the other three do not give: a pull request for this head
 * against a **different** base is a conflict, and retargeting it would silently
 * move somebody's review.
 */
export interface ObservedPullRequest {
  readonly number: number;
  readonly url: string;
  readonly state: string;
  /** The branch it is open against, as the provider names it. */
  readonly base: string;
}

export interface PushCandidateRequest {
  /** Continuity's own disposable clone, which holds the candidate commit. */
  readonly workspacePath: string;
  readonly target: PublicationTarget;
  /** `refs/heads/continuity/candidate/<run-id>`, computed and unique per Run. */
  readonly ref: string;
  /** The candidate commit, created when the diff was observed. */
  readonly commit: string;
}

export interface PushOutcome {
  /** What git's exit code claimed. A claim, never the observation. */
  readonly reportedSuccess: boolean;
  readonly host: string;
  readonly refspec: string;
  readonly durationMs: number;
  /** Git's own message, sanitized and bounded. Never a credential, at any depth. */
  readonly detail?: string;
}

export interface OpenPullRequestRequest {
  readonly target: PublicationTarget;
  /** The candidate branch, as the provider names a head in its own repository. */
  readonly head: string;
  readonly base: string;
  /** System-authored, from the record. Nothing a worker or a model wrote. */
  readonly title: string;
  readonly body: string;
}

export interface PullRequestOutcome {
  readonly status: number;
  readonly host: string;
  readonly durationMs: number;
  /**
   * The provider's own response, structurally discarded to these three fields.
   * `null` when the request did not produce one.
   */
  readonly pullRequest: {
    readonly number: number;
    readonly url: string;
    readonly state: string;
  } | null;
  readonly detail?: string;
}

/**
 * The consumer answers file, as text. Reading serves every replay channel;
 * writing exists for exactly one command — `continuity agent submit` — which
 * writes the Case-bound `submissions` section on behalf of an external coding
 * agent. A submission is consumer input, not product truth: no ledger event
 * accompanies a write.
 */
export interface AnswerSubmissionStorePort {
  /** The file's contents, or `null` when it is absent. */
  read(): Promise<string | null>;
  /** Replace the file wholesale with the given serialized document. */
  write(content: string): Promise<void>;
}

export interface CheckEvaluationRequest {
  readonly definition: CheckDefinition;
  readonly params: Readonly<Record<string, unknown>>;
  /** The bounded report the Check reads, and whether it was cut short. */
  readonly report: string;
  readonly reportTruncated: boolean;
  /**
   * The preceding command step's identity and exit code — which profile
   * binding it referenced, verbatim, and how the process ended. This is what
   * the exit-code Check judges; a port widening, not a public contract.
   */
  readonly command?: {
    readonly ref: string;
    readonly exitCode: number | null;
  };
  /**
   * The preceding `agent` step's validated answer, present only for a Check
   * whose `evidence_source` is `preceding-agent-answer`. Grounding is a
   * comparison, so such a Check receives both the answer and the report the
   * answer was composed from; `evidence_source` names the primary subject.
   */
  readonly agentAnswer?: unknown;
  /**
   * What the nearest preceding `delegation` step recorded about the change,
   * present only for a Check whose `evidence_source` is
   * `preceding-delegation-diff` (ADR-0035 D-D).
   *
   * **Two fields, and they are the two the runner observed.** Continuity
   * computed them itself, with bounded read-only git commands, after the worker
   * exited; they are product truth on the step's own event. The worker's own
   * account of its work is recorded beside them and reaches no Check — a
   * boundary guard holds that, because until now nothing in the product *could*
   * read it and so nothing ever had to be stopped from doing so.
   *
   * `pathsTruncated` is here rather than inferred from a count: a list cut short
   * at the cap cannot rule out what it never contained, and a Check that could
   * not tell the difference would pass on evidence nobody read.
   */
  readonly delegationDiff?: {
    readonly changedPaths: readonly string[];
    readonly pathsTruncated: boolean;
  };
}

export interface CheckEvaluation {
  readonly status: 'passed' | 'failed';
  readonly reasonCode: string;
  readonly detail: string;
}

export interface CheckEvaluatorPort {
  evaluate(request: CheckEvaluationRequest): Promise<CheckEvaluation>;
}

export interface DiagnosticsSummary {
  /** Spans retained locally for this Run under a `diagnostic` capture policy. */
  readonly retainedSpanCount: number;
  /** When that retained material expires, or `null` when nothing is retained. */
  readonly expiresAt: string | null;
}

export interface DiagnosticsStorePort {
  summarize(runId: string): Promise<DiagnosticsSummary>;
}

/**
 * The bounds a human reviewed for one binding (ADR-0026 D-D). Every field is
 * optional: an absent one keeps the scanner's default, so a review states what
 * it changed rather than restating what it did not.
 *
 * **`argv` is deliberately absent and will stay absent.** It comes from the
 * project's own declared script. The scanner narrows a project's declarations;
 * it never extends them, and a field that composed a command would break that
 * line.
 */
export interface ReviewedCommandBounds {
  readonly timeoutMs?: number;
  readonly maxOutputBytes?: number;
  /**
   * The environment variable **names** handed to the command, replacing the
   * reviewed list rather than adding to it: a review states what is handed
   * over, in full, readable off one line.
   *
   * It bounds what Continuity **hands over**. It has never been a boundary —
   * a script that runs can compute anything the owner's user can compute.
   */
  readonly envAllowlist?: readonly string[];
  /**
   * The worker declaration's three parts, **flat and separately overridable**
   * (ADR-0058 D-E). The persisted shape is one nested object, and it is nested
   * there because that is what a review reads; here it is three fields for the
   * same reason every other bound is one field — so that
   * `carryAcceptedBounds`' per-bound merge keeps ADR-0026 D-E's property: an
   * override that names a tier leaves that binding's reviewed effort and reason
   * exactly as they were accepted.
   *
   * All three are assembled or none is. A selection with no named reason is
   * what ADR-0007's cheapest-adequate rule refuses, and a reason with no
   * selection reviews nothing, so the scanner refuses a partial triple by name.
   */
  readonly workerModelCatalogId?: string;
  readonly workerModelEffort?: string;
  readonly workerModelJustification?: string;
}

export interface ProjectScanOptions {
  /**
   * The name of a script the manifest already declares, selected by a human as
   * the command the declared-test Check should read. It narrows the choice to
   * the project's own declarations: Continuity still never invents a command.
   */
  readonly testScript?: string;
  /**
   * Additional script names a human selected as reviewed bound commands,
   * beside the role-named `test` binding. Each must be a script the manifest
   * already declares — the scanner still proposes exactly one bound command on
   * its own, and a second one enters only by human selection.
   */
  readonly bindCommands?: readonly string[];
  /**
   * Reviewed bounds, keyed by the binding name the scan produces — `test`
   * included, because a worker is not a type in this product: it is a binding
   * a Procedure happens to name as `worker_ref`, and a worker-only surface
   * would be the worker profile deferral entry 4 keeps deferred.
   *
   * These are **scan inputs**, exactly as `testScript` and `bindCommands` are,
   * so `init` and `init --accept` see the identical proposal. A name the scan
   * does not produce is refused by name; a value outside `command-spec`'s
   * existing bounds is refused with the ceiling quoted. No ceiling moves.
   */
  readonly commandBounds?: Readonly<Record<string, ReviewedCommandBounds>>;
}

export interface ProjectScannerPort {
  /** Deterministic discovery only. Semantic suggestions are deferred. */
  scan(options?: ProjectScanOptions): Promise<ProjectProfileProposal>;
}

export type SpanAttributes = Partial<Record<ContinuityAttributeKey, string | undefined>>;

export interface SpanHandle {
  /** The W3C trace identifier this span belongs to. */
  readonly traceId: string;
  /**
   * This span's own W3C `traceparent`, so work that opens a further span keeps
   * one trace. A Run needs it: since C3 each transition opens its own write
   * session and therefore its own span, and a Run whose events landed on
   * different traces would be a Run nobody can follow (ADR-0030 D-E).
   */
  readonly traceparent: string;
  setAttributes(attributes: SpanAttributes): void;
  recordFailure(reasonCode: string, message: string): void;
  end(): void;
}

export interface SpanOptions {
  readonly attributes?: SpanAttributes;
  /**
   * A W3C `traceparent` to continue. Signal ingress passes the submitted
   * envelope's value so that an accepted Signal keeps the trace of whatever
   * produced it, rather than starting an unrelated one.
   */
  readonly parentTraceparent?: string;
}

/**
 * Operational telemetry. Retention or export failure must never change a Run
 * outcome, so every implementation swallows its own errors.
 */
export interface TelemetryPort {
  startSpan(name: string, options?: SpanOptions): SpanHandle;
}

/**
 * What the workspace a Run targets can say about itself (ADR-0024 D-D).
 *
 * It reads and never writes — Continuity mutates no working tree — and it
 * answers with a fact or with an explicit "this is not a git repository".
 * There is no third answer: a Run that could not tell would be a Run whose
 * "verified" is bound to a moment and nothing else, which is what C4 exists
 * to end.
 */
export interface SourceRevisionPort {
  read(): Promise<SourceRevision>;
}

/**
 * What a project's own version control can say about its committed ledger
 * (ADR-0052 D-G).
 *
 * It reads and never writes, and it answers with the ledger file's committed
 * revisions **oldest first** — the bytes at each commit that touched it — or
 * `null` when the project is not a repository at all. There is no third answer:
 * an empty array means "a repository that has never committed the ledger",
 * which is a different thing from "no repository", and the command says so
 * differently.
 */
export interface LedgerHistoryPort {
  revisions(): Promise<readonly string[] | null>;
}

/** Everything the application layer composes. Apps are the only composition roots. */
export interface ApplicationPorts {
  readonly clock: Clock;
  readonly ids: IdGenerator;
  readonly digest: DigestPort;
  readonly ledger: LedgerPort;
  readonly profiles: ProfileStorePort;
  readonly evidence: EvidenceStorePort;
  /**
   * The single-writer lock. Since C3 (ADR-0030 D-B) it is taken for **one
   * transition at a time** and never across a step: no child process, no network
   * request, and no model call happens while it is held.
   */
  readonly lock: LockPort;
  /**
   * The lock a Run holds for its whole duration — the same mechanism, a second
   * instance. It is what carries a Run's liveness once the writer lock stopped
   * spanning the Run, so `recordInterruptedRuns` can ask "is any Run live"
   * rather than inferring it from a lock nobody holds; and it is what keeps one
   * Run at a time (ADR-0030 D-C, D-D).
   */
  readonly runLock: LockPort;
  readonly telemetry: TelemetryPort;
  readonly diagnostics: DiagnosticsStorePort;
  readonly scanner: ProjectScannerPort;
  readonly definitions: DefinitionSourcePort;
  readonly briefs: BriefSourcePort;
  /** The committed artefacts the record may propose acts over (ADR-0055 D-D). */
  readonly artifacts: ProjectArtifactSourcePort;
  readonly commands: CommandRunnerPort;
  readonly workspace: DelegatedWorkspacePort;
  readonly checks: CheckEvaluatorPort;
  readonly reports: TestReportPort;
  readonly models: ModelInvocationPort;
  readonly submissions: AnswerSubmissionStorePort;
  readonly sourceRevision: SourceRevisionPort;
  /** The committed revisions of this project's own ledger, for `verify-history`. */
  readonly ledgerHistory: LedgerHistoryPort;
  /** The one tracker a poll may read. Present always; it refuses when it has no credential. */
  readonly tracker: TrackerObservationPort;
  /**
   * Where a granted publish step may act. Present always; every refusal it owes
   * — no remote, an inadmissible one, no credential — is named rather than
   * expressed as a missing port.
   */
  readonly publication: PublicationPort;
  /**
   * Where the application reports something it did that the operator did not
   * ask for and should still know about — the same channel the ledger and the
   * lock already use for a recovered tail and a taken-over stale lock.
   */
  readonly warn?: (message: string) => void;
}
