/**
 * The persisted record types (`*Json`, generated from the canonical schemas)
 * and their in-memory camelCase counterparts, derived mechanically so that a
 * schema change cannot leave a hand-written domain type behind.
 */
import type { Camelize } from './case-conversion.js';
import type {
  Case as CaseJson,
  CaseAcceptedData as CaseAcceptedDataJson,
  CaseBlockedData as CaseBlockedDataJson,
  CaseCompletedData as CaseCompletedDataJson,
  CaseOpenedData as CaseOpenedDataJson,
  CheckDefinition as CheckDefinitionJson,
  CheckEvaluatedData as CheckEvaluatedDataJson,
  CheckResult as CheckResultJson,
  CommandSpec as CommandSpecJson,
  Decision as DecisionJson,
  DecisionRecordedData as DecisionRecordedDataJson,
  EventEnvelope as EventEnvelopeJson,
  EvidenceReference as EvidenceReferenceJson,
  ProcedureCheckStep as ProcedureCheckStepJson,
  ProcedureCommandStep as ProcedureCommandStepJson,
  ProcedureDefinition as ProcedureDefinitionJson,
  ProfileAcceptedData as ProfileAcceptedDataJson,
  ProjectFact as ProjectFactJson,
  ProjectProfile as ProjectProfileJson,
  ProjectProfileProposal as ProjectProfileProposalJson,
  Run as RunJson,
  RunCompletedData as RunCompletedDataJson,
  RunFailedData as RunFailedDataJson,
  RunInterruptedData as RunInterruptedDataJson,
  RunStartedData as RunStartedDataJson,
  RunStepCompletedData as RunStepCompletedDataJson,
  SignalAcceptedData as SignalAcceptedDataJson,
  SignalDeduplicatedData as SignalDeduplicatedDataJson,
  SignalRecord as SignalRecordJson,
} from './generated/records.js';

export type {
  CaseJson,
  CaseAcceptedDataJson,
  CaseBlockedDataJson,
  CaseCompletedDataJson,
  CaseOpenedDataJson,
  CheckDefinitionJson,
  CheckEvaluatedDataJson,
  CheckResultJson,
  CommandSpecJson,
  DecisionJson,
  DecisionRecordedDataJson,
  EventEnvelopeJson,
  EvidenceReferenceJson,
  ProcedureCheckStepJson,
  ProcedureCommandStepJson,
  ProcedureDefinitionJson,
  ProfileAcceptedDataJson,
  ProjectFactJson,
  ProjectProfileJson,
  ProjectProfileProposalJson,
  RunJson,
  RunCompletedDataJson,
  RunFailedDataJson,
  RunInterruptedDataJson,
  RunStartedDataJson,
  RunStepCompletedDataJson,
  SignalAcceptedDataJson,
  SignalDeduplicatedDataJson,
  SignalRecordJson,
};

/**
 * Optional telemetry retention. It changes what is kept, never required truth
 * or execution, so it is deliberately absent from every persisted record.
 */
export type CapturePolicy = 'minimal' | 'standard' | 'diagnostic';

/**
 * Rendering only. It never reaches the application layer, which is the
 * strongest available form of "verbosity never changes execution or capture".
 */
export type PresentationVerbosity = 'quiet' | 'normal' | 'detailed' | 'diagnostic';

export type Case = Camelize<CaseJson>;
export type CaseCompletionCondition = Case['completionConditions'][number];
export type CaseCheckReference = CaseCompletionCondition['checks'][number];
export type CaseStage = Case['stage'];
export type CheckDefinition = Camelize<CheckDefinitionJson>;
export type CheckResult = Camelize<CheckResultJson>;
export type CheckStatus = CheckResult['status'];
export type CommandSpec = Camelize<CommandSpecJson>;
export type Decision = Camelize<DecisionJson>;
export type DecisionKind = Decision['kind'];
export type EvidenceReference = Camelize<EvidenceReferenceJson>;
export type ProcedureDefinition = Camelize<ProcedureDefinitionJson>;
export type ProcedureStep = ProcedureDefinition['steps'][number];
export type ProcedureCommandStep = Camelize<ProcedureCommandStepJson>;
export type ProcedureCheckStep = Camelize<ProcedureCheckStepJson>;
export type ProjectFact = Camelize<ProjectFactJson>;
export type ProjectMode = ProjectProfile['mode'];
export type ProjectProfile = Camelize<ProjectProfileJson>;
export type ProjectProfileProposal = Camelize<ProjectProfileProposalJson>;
export type Run = Camelize<RunJson>;
export type RunStatus = Run['status'];
export type SignalRecord = Camelize<SignalRecordJson>;

export type CaseAcceptedData = Camelize<CaseAcceptedDataJson>;
export type CaseBlockedData = Camelize<CaseBlockedDataJson>;
export type CaseCompletedData = Camelize<CaseCompletedDataJson>;
export type CaseOpenedData = Camelize<CaseOpenedDataJson>;
export type CheckEvaluatedData = Camelize<CheckEvaluatedDataJson>;
export type DecisionRecordedData = Camelize<DecisionRecordedDataJson>;
export type ProfileAcceptedData = Camelize<ProfileAcceptedDataJson>;
export type RunCompletedData = Camelize<RunCompletedDataJson>;
export type RunFailedData = Camelize<RunFailedDataJson>;
export type RunInterruptedData = Camelize<RunInterruptedDataJson>;
export type RunStartedData = Camelize<RunStartedDataJson>;
export type RunStepCompletedData = Camelize<RunStepCompletedDataJson>;
export type SignalAcceptedData = Camelize<SignalAcceptedDataJson>;
export type SignalDeduplicatedData = Camelize<SignalDeduplicatedDataJson>;

/** The complete increment-1 domain event set. A fifteenth type is a scope signal. */
export type DomainEventPayload =
  | { type: 'decision.recorded'; data: DecisionRecordedData }
  | { type: 'profile.accepted'; data: ProfileAcceptedData }
  | { type: 'signal.accepted'; data: SignalAcceptedData }
  | { type: 'signal.deduplicated'; data: SignalDeduplicatedData }
  | { type: 'case.opened'; data: CaseOpenedData }
  | { type: 'case.accepted'; data: CaseAcceptedData }
  | { type: 'run.started'; data: RunStartedData }
  | { type: 'run.step.completed'; data: RunStepCompletedData }
  | { type: 'check.evaluated'; data: CheckEvaluatedData }
  | { type: 'run.completed'; data: RunCompletedData }
  | { type: 'run.failed'; data: RunFailedData }
  | { type: 'run.interrupted'; data: RunInterruptedData }
  | { type: 'case.completed'; data: CaseCompletedData }
  | { type: 'case.blocked'; data: CaseBlockedData };

export type DomainEventType = DomainEventPayload['type'];

/** Envelope fields the ledger assigns, separated from the caller-supplied ones. */
export interface EventEnvelopeHeader {
  schemaVersion: '0.1.0';
  seq: number;
  eventId: string;
  at: string;
  actor: string;
  correlationId: string;
  causationId: string;
  traceId: string;
}

/** One accepted domain event, in memory. */
export type DomainEvent = EventEnvelopeHeader & DomainEventPayload;

/** A domain event before the ledger has assigned `seq`, `eventId`, and `at`. */
export type PendingEvent = DomainEventPayload & {
  actor: string;
  correlationId: string;
  causationId: string;
  traceId: string;
};

export const DOMAIN_EVENT_TYPES: readonly DomainEventType[] = [
  'decision.recorded',
  'profile.accepted',
  'signal.accepted',
  'signal.deduplicated',
  'case.opened',
  'case.accepted',
  'run.started',
  'run.step.completed',
  'check.evaluated',
  'run.completed',
  'run.failed',
  'run.interrupted',
  'case.completed',
  'case.blocked',
];
