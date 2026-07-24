import type {
  Case,
  CaseStage,
  CheckResult,
  Decision,
  DomainEvent,
  RunStepCompletedData,
  Run,
  RunStatus,
  SignalRecord,
} from '@continuity/contracts/runtime';

/**
 * The read model. It is rebuilt by replaying the ledger at the start of every
 * command — there is no second store that could silently diverge from portable
 * truth, and no snapshot that could be stale. The reducer below is pure, which
 * is what makes replay determinism a property a test can assert.
 */

export interface AcceptedProfile {
  readonly profileId: string;
  readonly projectName: string;
  readonly mode: 'observe' | 'guide' | 'execute';
  readonly digest: string;
  readonly decisionId: string;
  readonly acceptedAt: string;
}

/**
 * One consumer-owned Procedure definition a human accepted, as the ledger
 * recorded it. The digest is the whole point: it pins the exact bytes that
 * were reviewed, so a definition file that has changed since acceptance no
 * longer loads. Continuity holds no copy of the definition — the file is the
 * consumer's, committed in their repository, and this record is what gives it
 * authority.
 */
export interface AcceptedProcedure {
  readonly procedureId: string;
  readonly version: string;
  readonly provenance: 'project';
  readonly digest: string;
  readonly decisionId: string;
  readonly acceptedAt: string;
}

export interface CaseState {
  readonly record: Case;
  readonly stage: CaseStage;
  readonly runIds: readonly string[];
  readonly decisionIds: readonly string[];
  readonly outcome:
    | { readonly kind: 'completed'; readonly at: string; readonly verifiedBy: readonly string[] }
    | {
        readonly kind: 'blocked';
        readonly at: string;
        readonly reasonCode: string;
        readonly summary: string;
      }
    | null;
}

export interface RunState {
  readonly record: Run;
  readonly status: RunStatus;
  readonly steps: readonly RunStepCompletedData[];
  readonly checkResults: readonly CheckResult[];
  readonly endedAt: string | null;
  readonly checksPassed: boolean | null;
  readonly failure: {
    readonly reasonCode: string;
    readonly message: string;
    readonly stepId?: string;
  } | null;
}

export interface ProjectionState {
  readonly lastSeq: number;
  readonly profile: AcceptedProfile | null;
  /** Keyed `id@version`: a Procedure version is accepted, never a Procedure. */
  readonly acceptedProcedures: ReadonlyMap<string, AcceptedProcedure>;
  readonly signals: ReadonlyMap<string, SignalRecord>;
  readonly signalIdByFingerprint: ReadonlyMap<string, string>;
  readonly cases: ReadonlyMap<string, CaseState>;
  readonly runs: ReadonlyMap<string, RunState>;
  readonly decisions: ReadonlyMap<string, Decision>;
  readonly events: readonly DomainEvent[];
}

export const emptyProjection: ProjectionState = {
  lastSeq: 0,
  profile: null,
  acceptedProcedures: new Map(),
  signals: new Map(),
  signalIdByFingerprint: new Map(),
  cases: new Map(),
  runs: new Map(),
  decisions: new Map(),
  events: [],
};

function withEntry<V>(
  source: ReadonlyMap<string, V>,
  key: string,
  value: V,
): ReadonlyMap<string, V> {
  const next = new Map(source);
  next.set(key, value);
  return next;
}

function requireCase(state: ProjectionState, caseId: string): CaseState {
  const found = state.cases.get(caseId);
  if (!found) throw new Error(`Ledger references an unknown Case: ${caseId}`);
  return found;
}

function requireRun(state: ProjectionState, runId: string): RunState {
  const found = state.runs.get(runId);
  if (!found) throw new Error(`Ledger references an unknown Run: ${runId}`);
  return found;
}

function withCaseStage(
  state: ProjectionState,
  caseId: string,
  stage: CaseStage,
  patch: Partial<CaseState> = {},
): ReadonlyMap<string, CaseState> {
  const current = requireCase(state, caseId);
  return withEntry(state.cases, caseId, { ...current, ...patch, stage });
}

/**
 * The pure reducer. It rejects a ledger that references records it has not
 * seen: replaying corrupt or reordered history must fail loudly rather than
 * produce a plausible-looking projection.
 */
export function reduce(state: ProjectionState, event: DomainEvent): ProjectionState {
  const base = { ...state, lastSeq: event.seq, events: [...state.events, event] };

  switch (event.type) {
    case 'decision.recorded': {
      const { decision } = event.data;
      const decisions = withEntry(state.decisions, decision.decisionId, decision);
      if (decision.target.type !== 'case') return { ...base, decisions };
      const caseId = decision.target.id;
      const current = state.cases.get(caseId);
      if (!current) return { ...base, decisions };
      return {
        ...base,
        decisions,
        cases: withEntry(state.cases, caseId, {
          ...current,
          decisionIds: [...current.decisionIds, decision.decisionId],
        }),
      };
    }

    case 'profile.accepted':
      return {
        ...base,
        profile: {
          profileId: event.data.profileId,
          projectName: event.data.projectName,
          mode: event.data.mode,
          digest: event.data.profileDigest,
          decisionId: event.data.decisionId,
          acceptedAt: event.data.acceptedAt,
        },
      };

    // Acceptance is per version and is never replaced: a changed definition is
    // a new version, so the map only ever grows.
    case 'procedure.accepted':
      return {
        ...base,
        acceptedProcedures: withEntry(
          state.acceptedProcedures,
          `${event.data.procedureId}@${event.data.version}`,
          {
            procedureId: event.data.procedureId,
            version: event.data.version,
            provenance: event.data.provenance,
            digest: event.data.procedureDigest,
            decisionId: event.data.decisionId,
            acceptedAt: event.data.acceptedAt,
          },
        ),
      };

    case 'signal.accepted': {
      const { signal } = event.data;
      return {
        ...base,
        signals: withEntry(state.signals, signal.signalId, signal),
        signalIdByFingerprint: withEntry(
          state.signalIdByFingerprint,
          signal.fingerprint,
          signal.signalId,
        ),
      };
    }

    // A duplicate is recorded so that the Inbox can explain why nothing was
    // added; it creates no Signal and changes no other state.
    case 'signal.deduplicated':
      return base;

    case 'case.opened': {
      const record = event.data.case;
      return {
        ...base,
        cases: withEntry(state.cases, record.caseId, {
          record,
          stage: record.stage,
          runIds: [],
          decisionIds: [],
          outcome: null,
        }),
      };
    }

    case 'case.accepted':
      return { ...base, cases: withCaseStage(state, event.data.caseId, 'ready') };

    case 'run.started': {
      const run = event.data.run;
      const runs = withEntry(state.runs, run.runId, {
        record: run,
        status: 'running',
        steps: [],
        checkResults: [],
        endedAt: null,
        checksPassed: null,
        failure: null,
      });
      const current = requireCase(state, run.caseId);
      return {
        ...base,
        runs,
        cases: withEntry(state.cases, run.caseId, {
          ...current,
          stage: 'running',
          runIds: [...current.runIds, run.runId],
        }),
      };
    }

    case 'run.step.completed': {
      const run = requireRun(state, event.data.runId);
      return {
        ...base,
        runs: withEntry(state.runs, run.record.runId, {
          ...run,
          steps: [...run.steps, event.data],
        }),
      };
    }

    case 'check.evaluated': {
      const run = requireRun(state, event.data.runId);
      return {
        ...base,
        runs: withEntry(state.runs, run.record.runId, {
          ...run,
          checkResults: [...run.checkResults, event.data.result],
        }),
      };
    }

    case 'run.completed': {
      const run = requireRun(state, event.data.runId);
      return {
        ...base,
        runs: withEntry(state.runs, run.record.runId, {
          ...run,
          status: 'complete',
          endedAt: event.data.completedAt,
          checksPassed: event.data.checksPassed,
        }),
      };
    }

    case 'run.failed': {
      const run = requireRun(state, event.data.runId);
      return {
        ...base,
        runs: withEntry(state.runs, run.record.runId, {
          ...run,
          status: 'failed',
          endedAt: event.data.failedAt,
          checksPassed: false,
          failure: {
            reasonCode: event.data.reasonCode,
            message: event.data.message,
            ...(event.data.stepId === undefined ? {} : { stepId: event.data.stepId }),
          },
        }),
      };
    }

    // Resume is deferred: an interrupted Run is terminal, and its Case returns
    // to `ready` so that a fresh attempt remains possible.
    case 'run.interrupted': {
      const run = requireRun(state, event.data.runId);
      return {
        ...base,
        runs: withEntry(state.runs, run.record.runId, {
          ...run,
          status: 'interrupted',
          endedAt: event.data.detectedAt,
        }),
        cases: withCaseStage(state, event.data.caseId, 'ready'),
      };
    }

    case 'case.completed':
      return {
        ...base,
        cases: withCaseStage(state, event.data.caseId, 'complete', {
          outcome: {
            kind: 'completed',
            at: event.data.completedAt,
            verifiedBy: event.data.verifiedBy,
          },
        }),
      };

    case 'case.blocked':
      return {
        ...base,
        cases: withCaseStage(state, event.data.caseId, 'blocked', {
          outcome: {
            kind: 'blocked',
            at: event.data.blockedAt,
            reasonCode: event.data.reasonCode,
            summary: event.data.summary,
          },
        }),
      };
  }
}

/** Rebuild the read model from portable truth alone. */
export function project(events: readonly DomainEvent[]): ProjectionState {
  return events.reduce(reduce, emptyProjection);
}

/** A stable serialization of the projection, used to assert replay determinism. */
export function projectionFingerprint(state: ProjectionState): string {
  const sortedEntries = <V>(map: ReadonlyMap<string, V>): [string, V][] =>
    [...map.entries()].sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return JSON.stringify({
    lastSeq: state.lastSeq,
    profile: state.profile,
    acceptedProcedures: sortedEntries(state.acceptedProcedures),
    signals: sortedEntries(state.signals),
    signalIdByFingerprint: sortedEntries(state.signalIdByFingerprint),
    cases: sortedEntries(state.cases),
    runs: sortedEntries(state.runs),
    decisions: sortedEntries(state.decisions),
    eventIds: state.events.map((event) => `${event.seq}:${event.eventId}:${event.type}`),
  });
}
