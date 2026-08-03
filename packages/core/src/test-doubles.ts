/**
 * In-memory port implementations used by this package's own tests. They are not
 * exported from the package entry point and never reach a build: the domain has
 * no infrastructure, so exercising it needs stand-ins rather than a filesystem.
 */
import type {
  Case,
  CheckDefinition,
  CheckResult,
  CommandSpec,
  Decision,
  DomainEvent,
  EvidenceReference,
  ModelCatalog,
  ModelSelection,
  PendingEvent,
  ProcedureDefinition,
  ProjectProfile,
  ProjectProfileProposal,
} from '@continuity/contracts/runtime';
import {
  CURRENT_EVENT_SCHEMA_VERSION,
  decodeEvent,
  encodeEvent,
} from '@continuity/contracts/runtime';

import type { EngineContext } from './engine.js';
import { AgentUnavailableError, LockHeldError, PersistenceError, UsageError } from './errors.js';
import type {
  AnswerSubmissionStorePort,
  ApplicationPorts,
  BriefSourcePort,
  CheckEvaluation,
  CheckEvaluationRequest,
  CheckEvaluatorPort,
  BaseBranchRelation,
  Clock,
  CommandOutcome,
  CommandRunnerPort,
  CommandRunOptions,
  CommittedBriefArtifact,
  CommittedCaseProposalArtifact,
  CommittedProcedureArtifact,
  CommittedSignalEnvelopeArtifact,
  CollectCandidatesRequest,
  DefinitionSourcePort,
  DelegatedWorkspace,
  DelegatedWorkspacePort,
  DiagnosticsStorePort,
  DigestPort,
  EvidencePutRequest,
  EvidenceStorePort,
  IdGenerator,
  IdKind,
  LedgerHistoryPort,
  LedgerPort,
  LedgerReplay,
  LockHolder,
  LockPort,
  ModelInvocationPort,
  ModelInvocationRequest,
  ModelInvocationResult,
  ObservedIssue,
  ProfileStorePort,
  ProjectArtifactSourcePort,
  ProjectScannerPort,
  ProjectScanOptions,
  ObservedPullRequest,
  OpenPullRequestRequest,
  PublicationPort,
  PublicationTarget,
  PullRequestOutcome,
  PushCandidateRequest,
  PushOutcome,
  ResolvedBrief,
  RestoreCandidateRequest,
  SourceObservation,
  SpanHandle,
  StoreCandidateRequest,
  StoredCandidate,
  TelemetryPort,
  TestReportPort,
  TrackerObservation,
  TrackerObservationPort,
  WorkspaceDiff,
} from './ports.js';

export class FixedClock implements Clock {
  constructor(private readonly instant = '2026-07-22T09:00:00.000Z') {}
  now(): string {
    return this.instant;
  }
}

const PREFIXES: Readonly<Record<IdKind, string>> = {
  signal: 'sig',
  case: 'case',
  run: 'run',
  decision: 'dec',
  event: 'evt',
  'check-result': 'res',
  effect: 'eff',
  profile: 'prof',
};

export function countingIds(seed = 0): IdGenerator {
  let counter = seed;
  return {
    next(kind) {
      counter += 1;
      return `${PREFIXES[kind]}-${counter.toString(16).padStart(12, '0')}`;
    },
  };
}

export class FakeDigest implements DigestPort {
  sha256(input: string): string {
    // A deterministic, non-cryptographic stand-in with the right shape.
    let hash = 0x811c9dc5;
    for (let index = 0; index < input.length; index += 1) {
      hash = Math.imul(hash ^ input.charCodeAt(index), 0x01000193) >>> 0;
    }
    return `sha256:${hash.toString(16).padStart(8, '0').repeat(8)}`;
  }
}

export class InMemoryLedger implements LedgerPort {
  readonly records: unknown[] = [];
  /** One per accepted transition, exactly as the JSONL ledger writes one line per append. */
  private transitions = 0;
  private readonly ids: IdGenerator;
  private readonly clock: Clock;

  constructor(options: { ids: IdGenerator; clock: Clock }) {
    this.ids = options.ids;
    this.clock = options.clock;
  }

  async read(): Promise<DomainEvent[]> {
    return this.records.map((record) => decodeEvent(record));
  }

  async replay(): Promise<LedgerReplay> {
    return { events: await this.read(), transitionCount: this.transitions };
  }

  async append(events: readonly PendingEvent[]): Promise<DomainEvent[]> {
    if (events.length === 0) return [];
    const at = this.clock.now();
    const encoded = events.map((event, index) =>
      encodeEvent({
        ...event,
        schemaVersion: CURRENT_EVENT_SCHEMA_VERSION,
        seq: this.records.length + index + 1,
        eventId: this.ids.next('event'),
        at,
      }),
    );
    this.records.push(...encoded);
    this.transitions += 1;
    return encoded.map((record) => decodeEvent(record));
  }
}

/** Proves the fail-closed rule: an append that cannot happen fails the transition. */
export class FailingLedger implements LedgerPort {
  constructor(private readonly delegate: LedgerPort) {}
  read(): Promise<DomainEvent[]> {
    return this.delegate.read();
  }
  replay(): Promise<LedgerReplay> {
    return this.delegate.replay();
  }
  async append(): Promise<DomainEvent[]> {
    throw new PersistenceError('The ledger is unavailable.');
  }
}

export class InMemoryProfileStore implements ProfileStorePort {
  profile: ProjectProfile | null = null;
  async read(): Promise<ProjectProfile | null> {
    return this.profile;
  }
  async write(profile: ProjectProfile): Promise<void> {
    this.profile = profile;
  }
  async exists(): Promise<boolean> {
    return this.profile !== null;
  }
}

export class InMemoryEvidenceStore implements EvidenceStorePort {
  readonly payloads = new Map<string, string>();
  constructor(private readonly digest: DigestPort = new FakeDigest()) {}

  async put(request: EvidencePutRequest): Promise<EvidenceReference> {
    const digest = this.digest.sha256(request.payload);
    this.payloads.set(digest, request.payload);
    return {
      evidenceId: `ev-${digest.slice(7, 19)}`,
      digest,
      kind: request.kind,
      bytes: request.payload.length,
      truncated: request.truncated,
      sanitized: false,
      availability: 'retained',
      retentionReason: request.retentionReason,
      // Absent means `runner`, which is what it always meant; a delegated run
      // states it on every observation it records (ADR-0025 D-E).
      ...(request.producer ? { producer: request.producer } : {}),
    };
  }
  async read(digest: string): Promise<string | null> {
    return this.payloads.get(digest) ?? null;
  }
  async has(digest: string): Promise<boolean> {
    return this.payloads.has(digest);
  }
}

export class NoopLock implements LockPort {
  acquired = 0;
  released = 0;
  async acquire() {
    this.acquired += 1;
    return {
      release: async () => {
        this.released += 1;
      },
    };
  }
  async inspect() {
    return null;
  }
  async reclaimIfStale() {
    return null;
  }
}

/**
 * A lock that remembers what it did, and behaves like the file lock it stands in
 * for: a live holder refuses, a dead one is reclaimed loudly, and a release
 * leaves nothing behind. Both instances the product composes use it — the writer
 * lock, taken per transition, and the run lock a Run holds for its duration.
 *
 * It is what lets a test pin C3's premise rather than leave it to a comment: no
 * step executes while the writer lock is held, and the interruption rule reads a
 * live run lock rather than inferring liveness from a lock nobody holds
 * (ADR-0030 D-B, D-F).
 */
export class RecordingLock implements LockPort {
  acquired = 0;
  released = 0;
  readonly operations: string[] = [];
  /** Whether the recorded holder's process is alive. A test sets it to drive a crash. */
  holderAlive = true;
  /** Every holder this lock reclaimed because its process was gone. */
  readonly reclaimed: LockHolder[] = [];
  #holder: LockHolder | null = null;

  constructor(
    private readonly pid = 4242,
    private readonly host = 'test-host',
    private readonly startedAt = '2026-07-22T09:00:00.000Z',
  ) {}

  get held(): boolean {
    return this.acquired > this.released;
  }

  /** Plant a holder no process in this test ever took — a crashed Run's leftovers. */
  plant(holder: Partial<LockHolder> = {}): void {
    this.#holder = {
      pid: this.pid,
      startedAt: this.startedAt,
      command: 'continuity.run.start',
      host: this.host,
      ...holder,
    };
  }

  async acquire(operation: string) {
    const existing = await this.inspect();
    if (existing?.alive) {
      throw new LockHeldError(
        `Held by pid ${existing.holder.pid} since ${existing.holder.startedAt}.`,
        {
          pid: String(existing.holder.pid),
          command: existing.holder.command,
          startedAt: existing.holder.startedAt,
        },
      );
    }
    if (existing) this.reclaimed.push(existing.holder);
    this.acquired += 1;
    this.operations.push(`acquire:${operation}`);
    this.plant({ command: operation });
    return {
      release: async () => {
        this.released += 1;
        this.operations.push(`release:${operation}`);
        this.#holder = null;
      },
    };
  }

  async inspect() {
    return this.#holder ? { holder: this.#holder, alive: this.holderAlive } : null;
  }

  async reclaimIfStale() {
    const existing = await this.inspect();
    if (!existing || existing.alive) return null;
    this.reclaimed.push(existing.holder);
    this.operations.push(`reclaim:${existing.holder.command}`);
    this.#holder = null;
    return existing.holder;
  }
}

/**
 * Spans, with real trace propagation. A root span mints a fresh trace id and a
 * span started from a `traceparent` continues it, which is what makes "every
 * event of a Run is on one trace" an assertion rather than a tautology
 * (ADR-0030 D-E).
 */
export class FakeTelemetry implements TelemetryPort {
  readonly spans: { name: string; traceId: string; attributes: Record<string, unknown> }[] = [];
  #minted = 0;
  #roots = 0;

  constructor(private readonly rootTraceId = '0af7651916cd43dd8448eb211c80319c') {}

  startSpan(name: string, options?: { parentTraceparent?: string }): SpanHandle {
    const inherited = options?.parentTraceparent?.split('-')[1];
    const traceId = inherited && /^[0-9a-f]{32}$/.test(inherited) ? inherited : this.#mintTraceId();
    this.#minted += 1;
    const spanId = this.#minted.toString(16).padStart(16, '0');
    const record = { name, traceId, attributes: {} as Record<string, unknown> };
    this.spans.push(record);
    return {
      traceId,
      traceparent: `00-${traceId}-${spanId}-01`,
      setAttributes: (attributes) => Object.assign(record.attributes, attributes),
      recordFailure: (reasonCode, message) => {
        record.attributes['failure'] = `${reasonCode}: ${message}`;
      },
      end: () => {
        record.attributes['ended'] = true;
      },
    };
  }

  /** The first root span keeps the fixture's trace id; later roots get their own. */
  #mintTraceId(): string {
    this.#roots += 1;
    return this.#roots === 1
      ? this.rootTraceId
      : `${this.#roots.toString(16).padStart(4, '0')}${this.rootTraceId.slice(4)}`;
  }
}

export class NoDiagnostics implements DiagnosticsStorePort {
  async summarize() {
    return { retainedSpanCount: 0, expiresAt: null };
  }
}

export const OFFICIAL_PROCEDURE: ProcedureDefinition = {
  schemaVersion: '0.1.0',
  procedureId: 'official.verify-declared-test',
  version: '1.0.0',
  title: 'Verify the declared test',
  provenance: 'product',
  mutating: false,
  steps: [
    {
      stepId: 'run-declared-test',
      title: 'Run the declared test command',
      executor: 'command',
      commandRef: 'test',
    },
    {
      stepId: 'evaluate-declared-test',
      title: 'Evaluate the declared-test Check',
      executor: 'check',
      checkId: 'official.declared-test-passes',
      checkVersion: '1.0.0',
    },
  ],
};

/**
 * A consumer-owned Procedure with a delegation step: the worker runs first in a
 * standalone clone, then the declared test runs **in that clone**, then the
 * Check judges the report the test published there. The order is the point —
 * a test that ran anywhere else would judge the wrong tree (ADR-0025 D-C).
 */
export const DELEGATION_PROCEDURE: ProcedureDefinition = {
  schemaVersion: '0.4.0',
  procedureId: 'project.delegate-then-verify',
  version: '1.0.0',
  title: 'Delegate the work, then verify it with the declared test',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      stepId: 'delegate',
      title: 'Delegate to the declared worker',
      executor: 'delegation',
      workerRef: 'worker',
      briefRef: { briefId: 'project.stand-in', version: '1.0.0' },
    },
    {
      stepId: 'run-declared-test',
      title: 'Run the declared test command',
      executor: 'command',
      commandRef: 'test',
    },
    {
      stepId: 'evaluate-declared-test',
      title: 'Evaluate the declared-test Check',
      executor: 'check',
      checkId: 'official.declared-test-passes',
      checkVersion: '1.0.0',
    },
  ],
};

/** The reviewed worker binding a human bound beside `test`. */
export const WORKER_COMMAND: CommandSpec = {
  argv: ['npm', 'run', '--silent', 'agent'],
  timeoutMs: 600000,
  maxOutputBytes: 1048576,
  envAllowlist: ['PATH', 'HOME', 'LANG'],
};

export const OFFICIAL_CHECK: CheckDefinition = {
  schemaVersion: '0.1.0',
  checkId: 'official.declared-test-passes',
  version: '1.0.0',
  title: 'Declared test passes',
  provenance: 'product',
  evidenceSource: 'preceding-command-stdout',
  paramsSchema: {
    type: 'object',
    required: ['test_name'],
    properties: { test_name: { type: 'string', minLength: 1 } },
    additionalProperties: false,
  },
};

/**
 * The scope Check, as the product ships it. `packages/core` may not import
 * `packages/runtime`, so the identity, the evidence source and the params shape
 * are restated here. The shipped definition file is the source of truth; this is
 * a stand-in for the domain's own tests, exactly as {@link OFFICIAL_CHECK} is.
 */
export const SCOPE_CHECK: CheckDefinition = {
  schemaVersion: '0.3.0',
  checkId: 'official.change-matches-declared-scope',
  version: '1.0.0',
  title: 'The delegated change touched every declared path and nothing outside the declared scope',
  provenance: 'product',
  evidenceSource: 'preceding-delegation-diff',
  paramsSchema: {
    type: 'object',
    properties: {
      must_change: { type: 'array', items: { type: 'string', minLength: 1 } },
      may_change: { type: 'array', items: { type: 'string', minLength: 1 } },
    },
    additionalProperties: false,
  },
};

export const AGENT_PROCEDURE: ProcedureDefinition = {
  schemaVersion: '0.2.0',
  procedureId: 'official.name-verifying-tests',
  version: '1.0.0',
  title: 'Name the tests that verify the Case',
  provenance: 'product',
  mutating: false,
  steps: [
    {
      stepId: 'run-declared-test',
      title: 'Run the declared test command',
      executor: 'command',
      commandRef: 'test',
    },
    {
      stepId: 'name-verifying-tests',
      title: 'Name the assertions that bear on the intended outcome',
      executor: 'inference',
      objective:
        "Name the assertions in the declared test report that bear on this Case's intended " +
        'outcome.',
      model: { catalogId: 'recorded.no-model-invoked', effort: 'low' },
      justification:
        'Quoting names out of a bounded report needs no more than the cheapest model at low ' +
        'effort.',
      answerRef: 'cited-assertions',
      evidenceRef: 'preceding-command-stdout',
    },
    {
      stepId: 'evaluate-citations',
      title: 'Evaluate the grounding Check',
      executor: 'check',
      checkId: 'official.citations-are-grounded',
      checkVersion: '1.0.0',
    },
  ],
};

export const GROUNDING_CHECK: CheckDefinition = {
  schemaVersion: '0.2.0',
  checkId: 'official.citations-are-grounded',
  version: '1.0.0',
  title: 'Every cited assertion is in the report the answer was composed from',
  provenance: 'product',
  evidenceSource: 'preceding-agent-answer',
  paramsSchema: { type: 'object', properties: {}, additionalProperties: false },
};

export const MODEL_CATALOG: ModelCatalog = {
  schemaVersion: '0.2.0',
  catalogId: 'official.model-catalog',
  version: '1.1.0',
  models: [
    {
      // Deliberately without `answeredVia`: the absent declaration means the
      // replay channel, which is what every 0.1.0 catalog meant.
      id: 'recorded.no-model-invoked',
      label: 'Recorded answer — no model was invoked',
      costRelative: 0,
      supportedEfforts: ['low'],
    },
    {
      id: 'external.agent-supplied',
      label:
        'Answer supplied by an external coding agent through the Continuity CLI — model ' +
        'chosen and reported by that agent, not verified.',
      costRelative: 0,
      supportedEfforts: ['low'],
      answeredVia: { channel: 'agent-submission' },
    },
    {
      id: 'anthropic.claude-haiku-4-5',
      label: 'Claude Haiku 4.5 — a live call to the Anthropic Messages API',
      costRelative: 1,
      supportedEfforts: ['low'],
      answeredVia: { channel: 'anthropic-messages', wireModelId: 'claude-haiku-4-5' },
    },
  ],
};

/**
 * The 1.1.0 shape of the agent Procedure: the same step, answered by an
 * external coding agent through the submission surface, with an advisory
 * request the answerer may honor.
 */
export const EXTERNAL_AGENT_PROCEDURE: ProcedureDefinition = {
  ...AGENT_PROCEDURE,
  schemaVersion: '0.3.0',
  version: '1.1.0',
  steps: AGENT_PROCEDURE.steps.map((step) =>
    step.executor === 'inference'
      ? {
          ...step,
          model: { catalogId: 'external.agent-supplied', effort: 'low' as const },
          requested: { catalogId: 'anthropic.claude-haiku-4-5', effort: 'low' as const },
        }
      : step,
  ),
};

/** An in-memory consumer answers file for the submission surface. */
export class InMemorySubmissionStore implements AnswerSubmissionStorePort {
  content: string | null;
  writes = 0;
  constructor(content: string | null = null) {
    this.content = content;
  }
  async read(): Promise<string | null> {
    return this.content;
  }
  async write(content: string): Promise<void> {
    this.writes += 1;
    this.content = content;
  }
}

export class StubDefinitions implements DefinitionSourcePort {
  readonly #checks: readonly CheckDefinition[];

  constructor(
    private readonly procedure: ProcedureDefinition = OFFICIAL_PROCEDURE,
    /**
     * One Check, or several. A Procedure that evaluates two Checks needs both
     * resolvable, and a double that could only hold one would make the scope
     * Check untestable beside the declared-test Check it stands next to.
     */
    checks: CheckDefinition | readonly CheckDefinition[] = OFFICIAL_CHECK,
    private readonly catalog: ModelCatalog = MODEL_CATALOG,
  ) {
    this.#checks = Array.isArray(checks) ? checks : [checks as CheckDefinition];
  }

  async loadProcedure(id: string, version: string) {
    if (id !== this.procedure.procedureId || version !== this.procedure.version) {
      throw new UsageError(`Unknown Procedure: ${id}@${version}`);
    }
    return { definition: this.procedure, digest: `sha256:${'1'.repeat(64)}` };
  }
  async loadCheck(id: string, version: string) {
    const found = this.#checks.find((check) => check.checkId === id && check.version === version);
    if (!found) throw new UsageError(`Unknown Check: ${id}@${version}`);
    return { definition: found, digest: `sha256:${'2'.repeat(64)}` };
  }
  async loadModelCatalog() {
    return { definition: this.catalog, digest: `sha256:${'5'.repeat(64)}` };
  }
}

/**
 * A Brief source with one accepted Brief in it. It applies the same digest-pin
 * the real source applies, so a test that edits the text sees the drift refusal
 * rather than a convenient stub.
 */
export class StubBriefSource implements BriefSourcePort {
  #briefs = new Map<string, string>();

  constructor(
    entries: Readonly<Record<string, string>> = { 'project.stand-in@1.0.0': STUB_BRIEF },
  ) {
    for (const [key, text] of Object.entries(entries)) this.#briefs.set(key, text);
  }

  async loadBrief(id: string, version: string): Promise<ResolvedBrief> {
    const text = this.#briefs.get(`${id}@${version}`);
    if (text === undefined) throw new UsageError(`Unknown Brief: ${id}@${version}`);
    return {
      briefId: id,
      version,
      text,
      digest: `sha256:${'b'.repeat(64)}`,
      bytes: text.length,
    };
  }
}

/**
 * A delegated workspace that exists only in memory. It reports a clone that
 * changed nothing and a consumer repository that did not move, so a test has to
 * ask for a boundary breach or a diff deliberately.
 */
export class StubWorkspace implements DelegatedWorkspacePort {
  #created = 0;
  #disposed = 0;
  readonly captured: { path: string; patch: string }[] = [];
  /** Every candidate commit message. Empty means no publish step asked for one. */
  readonly commits: string[] = [];
  /** Every artifact this stub was asked to store, keyed by the digest it answered with. */
  readonly stored = new Map<string, StoreCandidateRequest & { artifact: StoredCandidate }>();
  /**
   * Every restore this stub was asked for, in order. It is what lets a proof say
   * a continuation rebuilt the candidate **from the artifact the record names**
   * rather than from anything else it could have reached for.
   */
  readonly restores: RestoreCandidateRequest[] = [];
  /** Every collection this stub was asked for, in order. */
  readonly collections: CollectCandidatesRequest[] = [];

  constructor(
    private readonly options: {
      readonly diff?: Partial<WorkspaceDiff>;
      readonly before?: SourceObservation;
      readonly after?: SourceObservation;
      readonly refuseCapture?: string;
      /**
       * Refuse to store the candidate, with this sentence. It is how a proof
       * reaches the four creation failures from the application side without a
       * filesystem: what the delegation step does about a cap, a permission and
       * an interrupted write is one code path (ADR-0046 D-I).
       */
      readonly refuseStore?: string;
      /** Refuse to restore, with this reason code and sentence. */
      readonly refuseRestore?: { readonly reasonCode: string; readonly message: string };
    } = {},
  ) {}

  get createdCount(): number {
    return this.#created;
  }
  get disposedCount(): number {
    return this.#disposed;
  }

  async create(): Promise<DelegatedWorkspace> {
    this.#created += 1;
    return { path: `/tmp/continuity-workspace-${this.#created}`, baseRevision: 'a'.repeat(40) };
  }

  async observeSource(): Promise<SourceObservation> {
    const seen = this.#created === 0;
    const observation = seen ? this.options.before : this.options.after;
    return observation ?? { head: 'a'.repeat(40), changedPaths: [], pathsTruncated: false };
  }

  async diff(): Promise<WorkspaceDiff> {
    return {
      changedPaths: [],
      pathsTruncated: false,
      filesChanged: 0,
      insertions: 0,
      deletions: 0,
      patch: '',
      patchTruncated: false,
      ...this.options.diff,
    };
  }

  async dispose(): Promise<void> {
    this.#disposed += 1;
  }

  async assertCaptureTarget(path: string): Promise<void> {
    if (this.options.refuseCapture) throw new UsageError(this.options.refuseCapture);
    if (path.length === 0) throw new UsageError('--diff-out expects a path.');
  }

  async captureDiff(path: string, patch: string): Promise<void> {
    this.captured.push({ path, patch });
  }

  async commitObserved(_workspace: DelegatedWorkspace, message: string): Promise<string> {
    this.commits.push(message);
    return 'c'.repeat(40);
  }

  /**
   * A durable artifact that exists only in this object. The digest is a
   * deterministic function of the commit, exactly as the real one is a function
   * of the bundle's bytes, so a test can predict it without hashing anything.
   */
  async storeCandidate(request: StoreCandidateRequest): Promise<StoredCandidate> {
    if (this.options.refuseStore !== undefined) {
      throw new UsageError(this.options.refuseStore, 'candidate-artifact-not-stored');
    }
    const artifact: StoredCandidate = {
      kind: 'git-bundle',
      digest: `sha256:${`${request.commit}${'d'.repeat(64)}`.slice(0, 64)}`,
      bytes: 512,
    };
    this.stored.set(artifact.digest, { ...request, artifact });
    return artifact;
  }

  async restoreCandidate(request: RestoreCandidateRequest): Promise<DelegatedWorkspace> {
    this.restores.push(request);
    const refusal = this.options.refuseRestore;
    if (refusal) throw new UsageError(refusal.message, refusal.reasonCode);
    if (!this.stored.has(request.artifact.digest)) {
      throw new UsageError(
        `No artifact at ${request.artifact.digest}.`,
        'candidate-artifact-missing',
      );
    }
    this.#created += 1;
    return {
      path: `/tmp/continuity-restored-${this.#created}`,
      baseRevision: request.baseRevision,
    };
  }

  async collectCandidates(request: CollectCandidatesRequest): Promise<number> {
    this.collections.push(request);
    return 0;
  }
}

export const STUB_BRIEF =
  '# Make the declared suite pass\n\nA stand-in Brief, used by tests only.\n';

/** The assertion descriptions of a TAP report, without depending on the parser. */
export class StubTestReport implements TestReportPort {
  assertionDescriptions(report: string): readonly string[] {
    return report
      .split('\n')
      .map((line) => /^(?:not )?ok(?:\s+\d+)?\s*-?\s*(.*)$/.exec(line)?.[1]?.trim())
      .filter(
        (description): description is string => description !== undefined && description !== '',
      )
      .map((description) => description.split('#')[0]?.trim() ?? description);
  }
}

/**
 * A stand-in for whatever answers an `agent` step. It returns exactly what it
 * was handed and records what it was asked, so a test can assert on the context
 * the domain composed as well as on the answer.
 */
export class StubModelInvocation implements ModelInvocationPort {
  lastRequest: ModelInvocationRequest | null = null;
  constructor(
    private readonly answer: unknown = { citedAssertions: ['orders outbox dispatches once'] },
  ) {}
  async invoke(request: ModelInvocationRequest): Promise<ModelInvocationResult> {
    this.lastRequest = request;
    if (this.answer === undefined) {
      throw new AgentUnavailableError(
        `No recorded answer exists for the objective "${request.objective}".`,
      );
    }
    return { answer: this.answer };
  }
}

/** Fails the way the recorded adapter fails: closed, and without improvising. */
export class UnavailableModelInvocation implements ModelInvocationPort {
  async invoke(request: ModelInvocationRequest): Promise<ModelInvocationResult> {
    throw new AgentUnavailableError(
      `No recorded answer exists for the objective "${request.objective}".`,
    );
  }
}

export class StubCommandRunner implements CommandRunnerPort {
  calls = 0;
  /** Every invocation, so a test can assert where a step ran and what it was given. */
  readonly invocations: { argv: readonly string[]; options: CommandRunOptions }[] = [];
  constructor(
    private readonly outcome: Partial<CommandOutcome> = {},
    /** Keyed by the binding's first argv element, for a Run with more than one command. */
    private readonly byArgv: Readonly<Record<string, Partial<CommandOutcome>>> = {},
  ) {}
  async run(spec: CommandSpec, options: CommandRunOptions = {}): Promise<CommandOutcome> {
    this.calls += 1;
    this.invocations.push({ argv: spec.argv, options });
    return {
      exitCode: 0,
      signal: null,
      timedOut: false,
      stdout: 'TAP version 13\nok 1 - orders outbox dispatches once\n1..1\n',
      stderr: '',
      stdoutTruncated: false,
      stderrTruncated: false,
      durationMs: 0,
      ...this.outcome,
      ...(this.byArgv[spec.argv[0] ?? ''] ?? {}),
    };
  }
}

export class StubCheckEvaluator implements CheckEvaluatorPort {
  lastRequest: CheckEvaluationRequest | null = null;
  constructor(
    private readonly evaluation: CheckEvaluation = {
      status: 'passed',
      reasonCode: 'check-passed',
      detail: 'The declared assertion passed.',
    },
  ) {}
  async evaluate(request: CheckEvaluationRequest): Promise<CheckEvaluation> {
    this.lastRequest = request;
    return this.evaluation;
  }
}

export const PROPOSAL: ProjectProfileProposal = {
  schemaVersion: '0.2.0',
  projectName: 'tiny-orders',
  mode: 'observe',
  facts: [
    {
      factId: 'fact-000000000001',
      kind: 'test-command',
      value: 'node --test',
      source: 'package.json#scripts.test',
      confidence: 1,
      method: 'deterministic',
    },
  ],
  commands: {
    test: {
      argv: ['npm', 'run', '--silent', 'test'],
      timeoutMs: 120000,
      maxOutputBytes: 1048576,
      envAllowlist: ['PATH', 'HOME', 'LANG'],
    },
  },
};

export class StubScanner implements ProjectScannerPort {
  constructor(private readonly proposal: ProjectProfileProposal = PROPOSAL) {}
  async scan(): Promise<ProjectProfileProposal> {
    return this.proposal;
  }
}

/**
 * A scanner whose project has **stopped declaring** one of the scripts an
 * accepted Profile binds — the drift state, from the application layer's point
 * of view (ADR-0061 D-6).
 *
 * It refuses the way the real scanner refuses (`#selectedScript`): a selection
 * the manifest does not declare is a {@link UsageError} naming the script and
 * listing what is declared, because the selection **narrows** the project's own
 * declarations and never extends them. A rescan re-applies the accepted
 * selection, so the refusal arrives with nobody having typed anything — which
 * is exactly what makes it a diff rather than a usage error.
 */
export class DroppedScriptScanner implements ProjectScannerPort {
  constructor(
    private readonly dropped: string,
    private readonly declared: readonly string[] = ['build', 'lint'],
  ) {}

  async scan(options: ProjectScanOptions = {}): Promise<ProjectProfileProposal> {
    const selected = [options.testScript ?? 'test', ...(options.bindCommands ?? [])];
    if (selected.includes(this.dropped)) {
      throw new UsageError(
        `package.json declares no \`scripts.${this.dropped}\`. Continuity selects among the ` +
          'scripts the project already declares; it does not invent one. Declared scripts: ' +
          `${[...this.declared].sort().join(', ')}.`,
      );
    }
    return PROPOSAL;
  }
}

/**
 * A scanner that behaves like the real one where the reviewed bounds are
 * concerned: it mints the scanner's defaults on every scan, and honours
 * `commandBounds` when a caller passes them. It remembers the options it was
 * given, so a test can assert what the rescan re-applied and not merely what
 * came out (ADR-0026 D-E).
 *
 * A double that simply echoed a fixed proposal would make the carry-forward
 * property untestable — the defect it guards against is precisely the scanner
 * re-minting its defaults, which a fixed proposal cannot do.
 */
export class BoundsHonouringScanner implements ProjectScannerPort {
  readonly seen: ProjectScanOptions[] = [];

  constructor(private readonly bindings: readonly string[] = ['test']) {}

  async scan(options: ProjectScanOptions = {}): Promise<ProjectProfileProposal> {
    this.seen.push(options);
    const names = [...new Set([...this.bindings, ...(options.bindCommands ?? [])])];
    const commands = Object.fromEntries(
      names.map((name) => {
        const reviewed = options.commandBounds?.[name];
        return [
          name,
          {
            argv: [
              'npm',
              'run',
              '--silent',
              name === 'test' ? (options.testScript ?? 'test') : name,
            ],
            timeoutMs: reviewed?.timeoutMs ?? 120000,
            maxOutputBytes: reviewed?.maxOutputBytes ?? 1048576,
            envAllowlist: [...(reviewed?.envAllowlist ?? ['PATH', 'HOME', 'LANG'])],
            // The worker declaration has no default: a binding nobody declared
            // one for carries none. The real scanner refuses a partial triple;
            // this double assembles what it is given, because what it stands in
            // for here is the carry, not the shape refusal.
            ...(reviewed?.workerModelCatalogId === undefined ||
            reviewed.workerModelEffort === undefined ||
            reviewed.workerModelJustification === undefined
              ? {}
              : {
                  workerModel: {
                    selection: {
                      catalogId: reviewed.workerModelCatalogId,
                      effort: reviewed.workerModelEffort as ModelSelection['effort'],
                    },
                    justification: reviewed.workerModelJustification,
                  },
                }),
          },
        ];
      }),
    ) as ProjectProfileProposal['commands'];
    return { ...PROPOSAL, commands };
  }
}

/**
 * `StubDefinitions`, counting the catalog reads it answers.
 *
 * A Profile with no worker declaration must resolve no catalog at all: the
 * ordinary path is unchanged, and "unchanged" is an executed count rather than
 * a claim about a code path (ADR-0058 D-D).
 */
export class CountingDefinitions extends StubDefinitions {
  catalogReads = 0;

  override async loadModelCatalog() {
    this.catalogReads += 1;
    return super.loadModelCatalog();
  }
}

/**
 * A tracker that has nothing to say. The default: a domain test that does not
 * poll must not be able to observe anything by accident, and one that does
 * hands in its own double.
 */
export class StubTracker implements TrackerObservationPort {
  constructor(private readonly issues: readonly ObservedIssue[] = []) {}

  async observeOpenIssues(container: string): Promise<TrackerObservation> {
    return {
      provider: 'github',
      container,
      host: 'tracker.invalid',
      issues: this.issues,
      itemsRead: this.issues.length,
      pullRequestsSkipped: 0,
      morePagesExist: false,
    };
  }
}

/**
 * A publication target that resolves, with no credential unless a test asks for
 * one. The default refuses the pull-request credential, so a test that means to
 * publish has to say so — the same discipline {@link StubTracker} follows.
 */
export class StubPublication implements PublicationPort {
  /** Every ref that was pushed, and every pull request that was requested. */
  readonly pushes: PushCandidateRequest[] = [];
  readonly pullRequests: OpenPullRequestRequest[] = [];
  /** Refs the "remote" holds. The preflight reads it, and so does the read-back. */
  readonly remoteRefs = new Map<string, string>();
  /** Pull requests the "remote" holds, by head ref — what the fifth read answers. */
  readonly openPullRequests = new Map<string, ObservedPullRequest>();

  constructor(
    private readonly options: {
      readonly target?: Partial<PublicationTarget>;
      /** A refusal to raise instead of resolving, for the preflight tests. */
      readonly refuseTarget?: string;
      readonly credential?: boolean;
      /**
       * The remote already holds the candidate ref, so the preflight refuses.
       * The ref is a pure function of the Run id, so a test cannot name it
       * before the Run exists — this says "whatever it would be".
       */
      readonly refAlreadyExists?: boolean;
      /** The push fails: git reports non-zero and the remote gains no ref. */
      readonly pushFails?: boolean;
      /** The provider refuses the pull request after the push succeeded. */
      readonly pullRequestStatus?: number;
      /**
       * What the "provider" holds at the base branch, and what this repository
       * can say about it (ADR-0036 D-D). The default is the ordinary case a
       * fixture stages: the base branch already contains the base revision, so
       * nothing else travels with the candidate.
       *
       * `'unreadable'` is the third answer this read learned to give in
       * increment 36 (ADR-0059 D-C) — a remote that could not be asked, which is
       * not an absent branch. **A list is answered call by call, its last entry
       * repeating**, which is how a fixture stages the one race the preflight
       * leaves open: readable when the Run started, gone by the time it acts.
       */
      readonly baseBranchSha?:
        string | null | 'unreadable' | readonly (string | null | 'unreadable')[];
      readonly baseBranchRelation?: BaseBranchRelation;
    } = {},
  ) {}

  async resolveTarget(): Promise<PublicationTarget> {
    if (this.options.refuseTarget) throw new UsageError(this.options.refuseTarget);
    return {
      provider: 'github',
      container: 'octo/tiny-orders',
      host: 'github.com',
      baseBranch: 'main',
      ...this.options.target,
    };
  }

  assertPublishCredential(): void {
    if (this.options.credential !== false) return;
    throw new UsageError('Opening a pull request needs the owner’s credential, and none is set.');
  }

  async remoteRefSha(_target: PublicationTarget, ref: string): Promise<string | null> {
    if (this.options.refAlreadyExists) return 'e'.repeat(40);
    return this.remoteRefs.get(ref) ?? null;
  }

  /** How many times the base branch has been read: the preflight, then the act. */
  baseBranchReads = 0;
  /** What every later read answers, once a person has put the branch there. */
  #stagedBaseBranch: string | null | 'unreadable' | undefined;

  /**
   * The person's own act: the base branch is on the provider from now on. It
   * replaces the staged sequence rather than extending it, because what a person
   * did to their remote is not one more answer in a queue.
   */
  stageBaseBranch(sha: string | null): void {
    this.#stagedBaseBranch = sha;
  }

  async baseBranchSha(_target: PublicationTarget): Promise<string | null> {
    this.baseBranchReads += 1;
    if (this.#stagedBaseBranch !== undefined) {
      if (this.#stagedBaseBranch === 'unreadable') {
        throw new UsageError('The remote at github.com could not be read for octo/tiny-orders.');
      }
      return this.#stagedBaseBranch;
    }
    const staged =
      this.options.baseBranchSha === undefined ? 'f'.repeat(40) : this.options.baseBranchSha;
    const answers = Array.isArray(staged) ? staged : [staged as string | null | 'unreadable'];
    const answer = answers[Math.min(this.baseBranchReads - 1, answers.length - 1)] ?? null;
    if (answer === 'unreadable') {
      throw new UsageError('The remote at github.com could not be read for octo/tiny-orders.');
    }
    return answer;
  }

  async baseBranchRelation(
    _baseBranchSha: string,
    _baseRevision: string,
  ): Promise<BaseBranchRelation> {
    return (
      this.options.baseBranchRelation ?? { containsBaseRevision: true, commitsNotOnBaseBranch: 0 }
    );
  }

  async pullRequestForHead(
    _target: PublicationTarget,
    ref: string,
  ): Promise<ObservedPullRequest | null> {
    return this.openPullRequests.get(ref) ?? null;
  }

  async pushCandidate(request: PushCandidateRequest): Promise<PushOutcome> {
    this.pushes.push(request);
    if (this.options.pushFails) {
      return {
        reportedSuccess: false,
        host: request.target.host,
        refspec: `${request.commit}:${request.ref}`,
        durationMs: 1,
        detail: 'the remote refused the push',
      };
    }
    this.remoteRefs.set(request.ref, request.commit);
    return {
      reportedSuccess: true,
      host: request.target.host,
      refspec: `${request.commit}:${request.ref}`,
      durationMs: 1,
    };
  }

  async openPullRequest(request: OpenPullRequestRequest): Promise<PullRequestOutcome> {
    this.pullRequests.push(request);
    const status = this.options.pullRequestStatus ?? 201;
    if (status >= 300) {
      return {
        status,
        host: request.target.host,
        durationMs: 1,
        pullRequest: null,
        detail: 'the provider refused the pull request',
      };
    }
    const pullRequest = {
      number: 7,
      url: `https://${request.target.host}/${request.target.container}/pull/7`,
      state: 'open',
    };
    // The "provider" now holds it, so a second act at the same identity observes
    // it rather than opening another.
    this.openPullRequests.set(`refs/heads/${request.head}`, { ...pullRequest, base: request.base });
    return { status, host: request.target.host, durationMs: 1, pullRequest };
  }
}

/**
 * The committed artefacts a test's project tree carries (ADR-0055 D-D). Empty
 * by default: a project need not commit any. A test that stages one plays the
 * person who committed the file — the artefacts are consumer-authored in real
 * life too, and the snapshot a test renders is still produced by the runtime.
 */
export class StubArtifacts implements ProjectArtifactSourcePort {
  readonly #procedures: readonly CommittedProcedureArtifact[];
  readonly #briefs: readonly CommittedBriefArtifact[];
  readonly #caseProposals: readonly CommittedCaseProposalArtifact[];
  readonly #signalEnvelopes: readonly CommittedSignalEnvelopeArtifact[];

  constructor(
    options: {
      readonly procedures?: readonly CommittedProcedureArtifact[];
      readonly briefs?: readonly CommittedBriefArtifact[];
      readonly caseProposals?: readonly CommittedCaseProposalArtifact[];
      readonly signalEnvelopes?: readonly CommittedSignalEnvelopeArtifact[];
    } = {},
  ) {
    this.#procedures = options.procedures ?? [];
    this.#briefs = options.briefs ?? [];
    this.#caseProposals = options.caseProposals ?? [];
    this.#signalEnvelopes = options.signalEnvelopes ?? [];
  }

  async listProcedures(): Promise<readonly CommittedProcedureArtifact[]> {
    return this.#procedures;
  }

  async listBriefs(): Promise<readonly CommittedBriefArtifact[]> {
    return this.#briefs;
  }

  async listCaseProposals(): Promise<readonly CommittedCaseProposalArtifact[]> {
    return this.#caseProposals;
  }

  async listSignalEnvelopes(): Promise<readonly CommittedSignalEnvelopeArtifact[]> {
    return this.#signalEnvelopes;
  }
}

export interface TestPortsOverrides {
  readonly ids?: IdGenerator;
  readonly ledger?: LedgerPort;
  readonly lock?: LockPort;
  readonly runLock?: LockPort;
  readonly commands?: CommandRunnerPort;
  readonly checks?: CheckEvaluatorPort;
  readonly definitions?: DefinitionSourcePort;
  readonly briefs?: BriefSourcePort;
  readonly artifacts?: ProjectArtifactSourcePort;
  readonly workspace?: DelegatedWorkspacePort;
  readonly scanner?: ProjectScannerPort;
  readonly clock?: Clock;
  readonly models?: ModelInvocationPort;
  readonly submissions?: AnswerSubmissionStorePort;
  readonly telemetry?: TelemetryPort;
  readonly tracker?: TrackerObservationPort;
  readonly publication?: PublicationPort;
  readonly ledgerHistory?: LedgerHistoryPort;
}

export function createTestPorts(overrides: TestPortsOverrides = {}): ApplicationPorts {
  const clock = overrides.clock ?? new FixedClock();
  const ids = overrides.ids ?? countingIds();
  const ledger = overrides.ledger ?? new InMemoryLedger({ ids: countingIds(1000), clock });
  return {
    clock,
    ids,
    digest: new FakeDigest(),
    ledger,
    profiles: new InMemoryProfileStore(),
    evidence: new InMemoryEvidenceStore(),
    lock: overrides.lock ?? new NoopLock(),
    runLock: overrides.runLock ?? new RecordingLock(),
    telemetry: overrides.telemetry ?? new FakeTelemetry(),
    diagnostics: new NoDiagnostics(),
    scanner: overrides.scanner ?? new StubScanner(),
    definitions: overrides.definitions ?? new StubDefinitions(),
    briefs: overrides.briefs ?? new StubBriefSource(),
    artifacts: overrides.artifacts ?? new StubArtifacts(),
    workspace: overrides.workspace ?? new StubWorkspace(),
    commands: overrides.commands ?? new StubCommandRunner(),
    checks: overrides.checks ?? new StubCheckEvaluator(),
    reports: new StubTestReport(),
    models: overrides.models ?? new StubModelInvocation(),
    sourceRevision: { read: async () => ({ head: 'f'.repeat(40), dirty: false }) },
    // A project with no committed ledger history at all — the honest default
    // for a domain test that never asks. A test that means to verify a history
    // hands in its own revisions.
    ledgerHistory: overrides.ledgerHistory ?? { revisions: async () => [] },
    submissions: overrides.submissions ?? new InMemorySubmissionStore(),
    tracker: overrides.tracker ?? new StubTracker(),
    publication: overrides.publication ?? new StubPublication(),
  };
}

export const TEST_ENVELOPE = {
  actor: 'human:fabio',
  correlationId: 'corr-000000000001',
  causationId: 'corr-000000000001',
  idempotencyKey: 'idem-000000000001',
};

export const SIGNAL_ENVELOPE = {
  specversion: '1.0',
  id: 'SIG-1045',
  source: '/tiny-orders/tests',
  type: 'test.regressed',
  time: '2026-07-22T08:59:00.000Z',
  subject: 'orders outbox',
  datacontenttype: 'application/json',
  correlationid: 'corr-000000000001',
  causationid: 'corr-000000000001',
  traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
  data: {
    summary: 'The declared outbox test needs verification.',
    fingerprint: 'tiny-orders:test.regressed:outbox',
    mutation_authority: false,
    evidence_refs: [],
  },
};

// --------------------------------------------------- shared sample records --

export const CONTEXT: EngineContext = {
  actor: 'human:fabio',
  correlationId: 'corr-000000000001',
  causationId: 'corr-000000000001',
  traceId: '0af7651916cd43dd8448eb211c80319c',
  at: '2026-07-22T09:00:00.000Z',
};

export const DECISION: Decision = {
  decisionId: 'dec-000000000001',
  kind: 'profile-change',
  status: 'approved',
  target: { type: 'project-profile', id: 'prof-000000000001' },
  basis: { id: 'human-review', version: '1.0.0' },
  scope: ['project-profile'],
  requestedBy: 'human:fabio',
  requestedAt: CONTEXT.at,
  actor: 'human:fabio',
  decidedAt: CONTEXT.at,
  summary: 'Accept the proposed Project Profile.',
  reasonCode: 'reviewed-and-accepted',
};

export const CASE_DECISION: Decision = {
  ...DECISION,
  decisionId: 'dec-000000000002',
  kind: 'case-acceptance',
  target: { type: 'case', id: 'case-000000000001' },
  scope: ['case:case-000000000001'],
  summary: 'Accept the Case.',
  reasonCode: 'outcome-agreed',
};

export const SIGNAL = {
  signalId: 'sig-000000000001',
  envelopeId: 'SIG-1045',
  envelopeDigest: `sha256:${'a'.repeat(64)}`,
  type: 'test.regressed',
  source: '/tiny-orders/tests',
  subject: 'orders outbox',
  summary: 'The declared outbox test needs verification.',
  fingerprint: 'tiny-orders:test.regressed:outbox',
  mutationAuthority: false as const,
  receivedAt: CONTEXT.at,
  correlationId: CONTEXT.correlationId,
  causationId: CONTEXT.causationId,
  traceId: CONTEXT.traceId,
  evidenceRefs: [],
};

/** The accepted form of {@link PROPOSAL}: what an acceptance event now carries. */
export const ACCEPTED_PROFILE: ProjectProfile = {
  schemaVersion: '0.1.0',
  profileId: 'prof-000000000001',
  projectName: PROPOSAL.projectName,
  mode: PROPOSAL.mode,
  facts: PROPOSAL.facts,
  commands: PROPOSAL.commands,
  acceptedAt: CONTEXT.at,
  acceptedBy: 'human:fabio',
  decisionId: 'dec-000000000001',
};

export const CASE: Case = {
  caseId: 'case-000000000001',
  title: 'Verify the declared outbox test',
  intendedOutcome: 'The declared outbox test passes with Proof.',
  acceptance: 'proposed',
  lifecycle: 'open',
  signalIds: ['sig-000000000001'],
  completionConditions: [
    {
      conditionId: 'declared-completion',
      statement: 'The declared test passes.',
      checks: [
        {
          checkId: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: 'orders outbox dispatches once' },
        },
      ],
    },
  ],
  createdAt: CONTEXT.at,
  createdBy: 'human:fabio',
};

export const RUN = {
  runId: 'run-000000000001',
  caseId: CASE.caseId,
  attempt: 1,
  procedureId: 'official.verify-declared-test',
  procedureVersion: '1.0.0',
  procedureDigest: `sha256:${'1'.repeat(64)}`,
  resolvedChecks: [
    {
      checkId: 'official.declared-test-passes',
      version: '1.0.0',
      digest: `sha256:${'2'.repeat(64)}`,
    },
  ],
  execution: 'pending' as const,
  verification: 'pending' as const,
  // The double runs nowhere in particular, and says so rather than naming a
  // revision it does not have (ADR-0024 D-D).
  sourceRevision: { untracked: true as const },
  startedAt: CONTEXT.at,
  startedBy: 'human:fabio',
  decisionId: CASE_DECISION.decisionId,
  signalId: SIGNAL.signalId,
  traceId: CONTEXT.traceId,
  correlationId: CONTEXT.correlationId,
  causationId: CONTEXT.causationId,
};

export const PASSING_RESULT: CheckResult = {
  resultId: 'res-000000000001',
  checkId: 'official.declared-test-passes',
  version: '1.0.0',
  digest: `sha256:${'2'.repeat(64)}`,
  name: 'Declared test passes',
  status: 'passed',
  completionConditionIds: ['declared-completion'],
  params: { test_name: 'orders outbox dispatches once' },
  proof: [
    {
      evidenceId: 'ev-000000000001',
      digest: `sha256:${'3'.repeat(64)}`,
      kind: 'command-stdout',
      bytes: 42,
      truncated: false,
      sanitized: false,
      availability: 'retained',
      retentionReason: 'required-by-completion-rule',
    },
  ],
  durationMs: 1,
  reasonCode: 'check-passed',
  detail: 'The declared assertion passed.',
};
