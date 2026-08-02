import type {
  Case,
  CaseAcceptance,
  CaseLifecycle,
  CaseOpenedData,
  CaseOpenedDataThrough03,
  CheckResult,
  Decision,
  DomainEvent,
  RunCompletedData,
  RunCompletedDataThrough03,
  RunExecution,
  RunStartedData,
  RunStartedDataThrough03,
  RunStepCompletedData,
  RunStepCompletedDataThrough03,
  ProjectProfile,
  Run,
  RunVerification,
  SignalRecord,
} from '@continuity/contracts/runtime';

/**
 * The read model. It is rebuilt by replaying the ledger at the start of every
 * command — there is no second store that could silently diverge from portable
 * truth, and no snapshot that could be stale. The reducer below is pure, which
 * is what makes replay determinism a property a test can assert.
 *
 * It is also where the first epoch is read (ADR-0024 D-C). Events written
 * before envelope 0.4.0 carry the fused `Case.stage` and `Run.status`, and are
 * never rewritten; the upcasts below map them into the two-fact vocabulary the
 * read model speaks. The mapping is one-way and total: every historical shape
 * has a reading, and no reading invents a fact the record does not carry.
 */

export interface AcceptedProfile {
  readonly profileId: string;
  readonly projectName: string;
  readonly mode: 'observe' | 'guide' | 'execute';
  readonly digest: string;
  readonly decisionId: string;
  readonly acceptedAt: string;
  /**
   * The accepted Profile itself, from envelope 0.4.0 on (ADR-0024 D-F). Absent
   * on the one acceptance each repository recorded in the first epoch, which
   * carried only a digest — and for which the completion rule therefore never
   * applies. Nothing is backfilled.
   */
  readonly profile?: ProjectProfile;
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

/**
 * One consumer-owned Brief a human accepted, as the ledger recorded it. The
 * digest pins the exact bytes that were reviewed; the Brief loads afterwards
 * only while the file still hashes to it. Continuity holds no copy of the text
 * — the file is the consumer's, committed in their repository, and this record
 * is what gives it authority (ADR-0025 D-B).
 */
export interface AcceptedBrief {
  readonly briefId: string;
  readonly version: string;
  readonly provenance: 'project';
  readonly digest: string;
  readonly bytes: number;
  readonly decisionId: string;
  readonly acceptedAt: string;
}

export interface CaseState {
  /** Normalized to the current vocabulary, whichever epoch opened it. */
  readonly record: Case;
  readonly acceptance: CaseAcceptance;
  readonly lifecycle: CaseLifecycle;
  readonly runIds: readonly string[];
  readonly decisionIds: readonly string[];
  /** Set only by `case.completed`. Attention is derived, never stored here. */
  readonly completion: {
    readonly at: string;
    readonly verifiedBy: readonly string[];
  } | null;
}

export interface RunState {
  /** Normalized to the current vocabulary, with the two outcomes kept current. */
  readonly record: Run;
  readonly execution: RunExecution;
  readonly verification: RunVerification;
  readonly steps: readonly RunStepCompletedData[];
  readonly checkResults: readonly CheckResult[];
  readonly endedAt: string | null;
  readonly failure: {
    readonly reasonCode: string;
    readonly message: string;
    readonly stepId?: string;
  } | null;
}

export interface ProjectionState {
  readonly lastSeq: number;
  readonly profile: AcceptedProfile | null;
  /**
   * Every Profile digest this project has ever accepted. It is what lets an
   * interrupted acceptance be told apart from a human edit: bytes matching one
   * of these are a revision somebody reviewed, and bytes matching none are not.
   */
  readonly acceptedProfileDigests: ReadonlySet<string>;
  /** Keyed `id@version`: a Procedure version is accepted, never a Procedure. */
  readonly acceptedProcedures: ReadonlyMap<string, AcceptedProcedure>;
  /** Keyed `id@version`, on the same rule: a Brief version is accepted, never a Brief. */
  readonly acceptedBriefs: ReadonlyMap<string, AcceptedBrief>;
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
  acceptedProfileDigests: new Set(),
  acceptedProcedures: new Map(),
  acceptedBriefs: new Map(),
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

function withCase(
  state: ProjectionState,
  caseId: string,
  patch: Partial<CaseState>,
): ReadonlyMap<string, CaseState> {
  const current = requireCase(state, caseId);
  return withEntry(state.cases, caseId, { ...current, ...patch });
}

// ------------------------------------------------- reading the first epoch --

/**
 * The Case as the read model speaks it, from either epoch's record.
 *
 * The fused stage mixed two facts, so reading it means saying what each one
 * was. `running` is not a lifecycle at all — an active Run is the Run's fact —
 * and `blocked` was never anything but an open Case with a failed Run behind
 * it, which is why it becomes a derived attention reason rather than a state.
 */
function readCase(data: CaseOpenedData | CaseOpenedDataThrough03): Case {
  const record = data.case;
  if (!('stage' in record)) return record;
  const { stage, ...rest } = record;
  const acceptance: CaseAcceptance = stage === 'proposed' ? 'proposed' : 'accepted';
  const lifecycle: CaseLifecycle = stage === 'complete' ? 'completed' : 'open';
  return { ...rest, acceptance, lifecycle };
}

/**
 * The Run as the read model speaks it, from either epoch's record. A
 * first-epoch Run names no source revision, and none is invented: the field
 * stays absent, which is the true statement that the record does not say.
 */
function readRun(data: RunStartedData | RunStartedDataThrough03): Run {
  const record = data.run;
  if (!('status' in record)) return record;
  const { status, ...rest } = record;
  const execution: RunExecution =
    status === 'running' ? 'pending' : status === 'complete' ? 'succeeded' : status;
  return { ...rest, execution, verification: 'pending' };
}

/**
 * The verification outcome a completion event states or implies. From 0.4.0 it
 * is recorded outright; a first-epoch event carries the `checks_passed`
 * boolean the engine assessed, which is better evidence than re-deriving from
 * the Check results (it also accounts for a condition that got no result at
 * all). A completion with no results at all never reached a verdict, so it
 * reads `pending` rather than `failed`.
 */
function readVerification(
  data: RunCompletedData | RunCompletedDataThrough03,
  results: readonly CheckResult[],
): RunVerification {
  if ('verification' in data) return data.verification;
  if (results.length === 0) return 'pending';
  return data.checksPassed ? 'passed' : 'failed';
}

/** The step as the read model speaks it: the retired `agent` executor is `inference`. */
function readStep(
  data: RunStepCompletedData | RunStepCompletedDataThrough03,
): RunStepCompletedData {
  // The two shapes are identical but for the executor's name, which is the
  // only thing being read here — the cast asserts exactly that and nothing
  // more. Every other field is carried across untouched.
  return (
    data.executor === 'agent' ? { ...data, executor: 'inference' } : data
  ) as RunStepCompletedData;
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

    case 'profile.accepted': {
      const digests = new Set(state.acceptedProfileDigests);
      digests.add(event.data.profileDigest);
      return {
        ...base,
        acceptedProfileDigests: digests,
        profile: {
          profileId: event.data.profileId,
          projectName: event.data.projectName,
          mode: event.data.mode,
          digest: event.data.profileDigest,
          decisionId: event.data.decisionId,
          acceptedAt: event.data.acceptedAt,
          ...('profile' in event.data ? { profile: event.data.profile } : {}),
        },
      };
    }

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

    // The same rule, one noun later: a Brief version is accepted once, and the
    // map only ever grows (ADR-0025 D-B).
    case 'brief.accepted':
      return {
        ...base,
        acceptedBriefs: withEntry(
          state.acceptedBriefs,
          `${event.data.briefId}@${event.data.version}`,
          {
            briefId: event.data.briefId,
            version: event.data.version,
            provenance: event.data.provenance,
            digest: event.data.briefDigest,
            bytes: event.data.bytes,
            decisionId: event.data.decisionId,
            acceptedAt: event.data.acceptedAt,
          },
        ),
      };

    // `signal.accepted` is the first epoch's name for exactly this fact
    // (ADR-0024 D-E). Both read as a capture; neither confers authority.
    case 'signal.captured':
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
      const record = readCase(event.data);
      return {
        ...base,
        cases: withEntry(state.cases, record.caseId, {
          record,
          acceptance: record.acceptance,
          lifecycle: record.lifecycle,
          runIds: [],
          decisionIds: [],
          completion: null,
        }),
      };
    }

    case 'case.accepted': {
      const current = requireCase(state, event.data.caseId);
      return {
        ...base,
        cases: withCase(state, event.data.caseId, {
          acceptance: 'accepted',
          record: { ...current.record, acceptance: 'accepted' },
        }),
      };
    }

    // An active Run is the Run's fact, not a Case state: the Case stays open
    // and its acceptance is untouched.
    case 'run.started': {
      const run = readRun(event.data);
      const runs = withEntry(state.runs, run.runId, {
        record: run,
        execution: 'pending',
        verification: 'pending',
        steps: [],
        checkResults: [],
        endedAt: null,
        failure: null,
      });
      const current = requireCase(state, run.caseId);
      return {
        ...base,
        runs,
        cases: withEntry(state.cases, run.caseId, {
          ...current,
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
          steps: [...run.steps, readStep(event.data)],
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

    // Execution succeeded. Whether verification passed is the other fact, and
    // the completing transition states it rather than leaving it to be joined.
    case 'run.completed': {
      const run = requireRun(state, event.data.runId);
      const verification = readVerification(event.data, run.checkResults);
      return {
        ...base,
        runs: withEntry(state.runs, run.record.runId, {
          ...run,
          record: { ...run.record, execution: 'succeeded', verification },
          execution: 'succeeded',
          verification,
          endedAt: event.data.completedAt,
        }),
      };
    }

    // The attempt could not continue, so its Checks never reached a verdict:
    // verification is `pending`, which is what actually happened, rather than
    // `failed`, which would claim a verification nobody ran.
    case 'run.failed': {
      const run = requireRun(state, event.data.runId);
      return {
        ...base,
        runs: withEntry(state.runs, run.record.runId, {
          ...run,
          record: { ...run.record, execution: 'failed', verification: 'pending' },
          execution: 'failed',
          verification: 'pending',
          endedAt: event.data.failedAt,
          failure: {
            reasonCode: event.data.reasonCode,
            message: event.data.message,
            ...(event.data.stepId === undefined ? {} : { stepId: event.data.stepId }),
          },
        }),
      };
    }

    // An interrupted Run is **terminal, and stays terminal after resume**
    // (ADR-0034 D-C). Its Case was already open and accepted, and stays so.
    //
    // A continuation does not reopen this record: `continuity run start
    // --resume` opens a **new** Run carrying `resumesRunId`, so every fact this
    // one states — when the attempt ended, who ran it, which revision it ran
    // against — stays exactly as true as it was. On an append-only ledger that
    // is not the smaller choice but the only honest one, and it is why the
    // projection's shape did not have to change at all.
    case 'run.interrupted': {
      const run = requireRun(state, event.data.runId);
      return {
        ...base,
        runs: withEntry(state.runs, run.record.runId, {
          ...run,
          record: { ...run.record, execution: 'interrupted', verification: 'pending' },
          execution: 'interrupted',
          verification: 'pending',
          endedAt: event.data.detectedAt,
        }),
      };
    }

    case 'case.completed': {
      const current = requireCase(state, event.data.caseId);
      return {
        ...base,
        cases: withCase(state, event.data.caseId, {
          lifecycle: 'completed',
          record: { ...current.record, lifecycle: 'completed' },
          completion: { at: event.data.completedAt, verifiedBy: event.data.verifiedBy },
        }),
      };
    }

    // First-epoch only, and never emitted again (ADR-0024 D-C). It recorded no
    // state the read model needs: the Case it names stays open, and the
    // attention it announced is derived from the Run that caused it.
    case 'case.blocked':
      return base;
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
    acceptedBriefs: sortedEntries(state.acceptedBriefs),
    signals: sortedEntries(state.signals),
    signalIdByFingerprint: sortedEntries(state.signalIdByFingerprint),
    cases: sortedEntries(state.cases),
    runs: sortedEntries(state.runs),
    decisions: sortedEntries(state.decisions),
    eventIds: state.events.map((event) => `${event.seq}:${event.eventId}:${event.type}`),
  });
}
