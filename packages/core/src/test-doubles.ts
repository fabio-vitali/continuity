/**
 * In-memory port implementations used by this package's own tests. They are not
 * exported from the package entry point and never reach a build: the domain has
 * no infrastructure, so exercising it needs stand-ins rather than a filesystem.
 */
import type {
  Case,
  CheckDefinition,
  CheckResult,
  Decision,
  DomainEvent,
  EvidenceReference,
  PendingEvent,
  ProcedureDefinition,
  ProjectProfile,
  ProjectProfileProposal,
} from '@continuity/contracts/runtime';
import { decodeEvent, encodeEvent } from '@continuity/contracts/runtime';

import type { EngineContext } from './engine.js';
import { PersistenceError, UsageError } from './errors.js';
import type {
  ApplicationPorts,
  CheckEvaluation,
  CheckEvaluationRequest,
  CheckEvaluatorPort,
  Clock,
  CommandOutcome,
  CommandRunnerPort,
  DefinitionSourcePort,
  DiagnosticsStorePort,
  DigestPort,
  EvidencePutRequest,
  EvidenceStorePort,
  IdGenerator,
  IdKind,
  LedgerPort,
  LockPort,
  ProfileStorePort,
  ProjectScannerPort,
  SpanHandle,
  TelemetryPort,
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
  private readonly ids: IdGenerator;
  private readonly clock: Clock;

  constructor(options: { ids: IdGenerator; clock: Clock }) {
    this.ids = options.ids;
    this.clock = options.clock;
  }

  async read(): Promise<DomainEvent[]> {
    return this.records.map((record) => decodeEvent(record));
  }

  async append(events: readonly PendingEvent[]): Promise<DomainEvent[]> {
    const at = this.clock.now();
    const encoded = events.map((event, index) =>
      encodeEvent({
        ...event,
        schemaVersion: '0.1.0',
        seq: this.records.length + index + 1,
        eventId: this.ids.next('event'),
        at,
      }),
    );
    this.records.push(...encoded);
    return encoded.map((record) => decodeEvent(record));
  }
}

/** Proves the fail-closed rule: an append that cannot happen fails the transition. */
export class FailingLedger implements LedgerPort {
  constructor(private readonly delegate: LedgerPort) {}
  read(): Promise<DomainEvent[]> {
    return this.delegate.read();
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
}

export class FakeTelemetry implements TelemetryPort {
  readonly spans: { name: string; attributes: Record<string, unknown> }[] = [];
  constructor(private readonly traceId = '0af7651916cd43dd8448eb211c80319c') {}

  startSpan(name: string): SpanHandle {
    const record = { name, attributes: {} as Record<string, unknown> };
    this.spans.push(record);
    return {
      traceId: this.traceId,
      setAttributes: (attributes) => Object.assign(record.attributes, attributes),
      recordFailure: (reasonCode, message) => {
        record.attributes['failure'] = `${reasonCode}: ${message}`;
      },
      end: () => {
        record.attributes['ended'] = true;
      },
    };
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

export class StubDefinitions implements DefinitionSourcePort {
  constructor(
    private readonly procedure: ProcedureDefinition = OFFICIAL_PROCEDURE,
    private readonly check: CheckDefinition = OFFICIAL_CHECK,
  ) {}

  async loadProcedure(id: string, version: string) {
    if (id !== this.procedure.procedureId || version !== this.procedure.version) {
      throw new UsageError(`Unknown Procedure: ${id}@${version}`);
    }
    return { definition: this.procedure, digest: `sha256:${'1'.repeat(64)}` };
  }
  async loadCheck(id: string, version: string) {
    if (id !== this.check.checkId || version !== this.check.version) {
      throw new UsageError(`Unknown Check: ${id}@${version}`);
    }
    return { definition: this.check, digest: `sha256:${'2'.repeat(64)}` };
  }
}

export class StubCommandRunner implements CommandRunnerPort {
  calls = 0;
  constructor(private readonly outcome: Partial<CommandOutcome> = {}) {}
  async run(): Promise<CommandOutcome> {
    this.calls += 1;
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
  schemaVersion: '0.1.0',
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

export interface TestPortsOverrides {
  readonly ids?: IdGenerator;
  readonly ledger?: LedgerPort;
  readonly commands?: CommandRunnerPort;
  readonly checks?: CheckEvaluatorPort;
  readonly definitions?: DefinitionSourcePort;
  readonly scanner?: ProjectScannerPort;
  readonly clock?: Clock;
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
    lock: new NoopLock(),
    telemetry: new FakeTelemetry(),
    diagnostics: new NoDiagnostics(),
    scanner: overrides.scanner ?? new StubScanner(),
    definitions: overrides.definitions ?? new StubDefinitions(),
    commands: overrides.commands ?? new StubCommandRunner(),
    checks: overrides.checks ?? new StubCheckEvaluator(),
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

export const CASE: Case = {
  caseId: 'case-000000000001',
  title: 'Verify the declared outbox test',
  intendedOutcome: 'The declared outbox test passes with Proof.',
  stage: 'proposed',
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
  status: 'running' as const,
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
