/**
 * The persisted record types (`*Json`, generated from the canonical schemas)
 * and their in-memory camelCase counterparts, derived mechanically so that a
 * schema change cannot leave a hand-written domain type behind.
 */
import type { Camelize } from './case-conversion.js';
import type {
  AgentAnswer as AgentAnswerJson,
  AnswerProvenance as AnswerProvenanceJson,
  Case as CaseJson,
  CaseAcceptedData as CaseAcceptedDataJson,
  CaseBlockedData as CaseBlockedDataJson,
  CaseCompletedData as CaseCompletedDataJson,
  CaseOpenedData as CaseOpenedDataJson,
  CaseProposal as CaseProposalJson,
  CheckDefinition as CheckDefinitionJson,
  CheckEvaluatedData as CheckEvaluatedDataJson,
  CheckResult as CheckResultJson,
  CommandSpec as CommandSpecJson,
  ComposedContext as ComposedContextJson,
  Decision as DecisionJson,
  DecisionRecordedData as DecisionRecordedDataJson,
  EventEnvelope as EventEnvelopeJson,
  EvidenceReference as EvidenceReferenceJson,
  ModelCatalog as ModelCatalogJson,
  ModelSelection as ModelSelectionJson,
  ProcedureAgentStep as ProcedureAgentStepJson,
  ProcedureCheckStep as ProcedureCheckStepJson,
  ProcedureCommandStep as ProcedureCommandStepJson,
  ProcedureAcceptedData as ProcedureAcceptedDataJson,
  ProcedureDefinition as ProcedureDefinitionJson,
  ProfileAcceptedData as ProfileAcceptedDataJson,
  ProfileDiff as ProfileDiffJson,
  ProjectFact as ProjectFactJson,
  ProjectProfile as ProjectProfileJson,
  ProjectProfileProposal as ProjectProfileProposalJson,
  RecordedAnswers as RecordedAnswersJson,
  Run as RunJson,
  RunCompletedData as RunCompletedDataJson,
  RunFailedData as RunFailedDataJson,
  RunInterruptedData as RunInterruptedDataJson,
  RunStartedData as RunStartedDataJson,
  RunStepCompletedData as RunStepCompletedDataJson,
  SignalAcceptedData as SignalAcceptedDataJson,
  SignalDeduplicatedData as SignalDeduplicatedDataJson,
  SignalRecord as SignalRecordJson,
  StepExecution as StepExecutionJson,
} from './generated/records.js';

export type {
  AgentAnswerJson,
  AnswerProvenanceJson,
  CaseJson,
  CaseAcceptedDataJson,
  CaseBlockedDataJson,
  CaseCompletedDataJson,
  CaseOpenedDataJson,
  CaseProposalJson,
  CheckDefinitionJson,
  CheckEvaluatedDataJson,
  CheckResultJson,
  CommandSpecJson,
  ComposedContextJson,
  DecisionJson,
  DecisionRecordedDataJson,
  EventEnvelopeJson,
  EvidenceReferenceJson,
  ModelCatalogJson,
  ModelSelectionJson,
  ProcedureAgentStepJson,
  ProcedureCheckStepJson,
  ProcedureCommandStepJson,
  ProcedureAcceptedDataJson,
  ProcedureDefinitionJson,
  ProfileAcceptedDataJson,
  ProfileDiffJson,
  ProjectFactJson,
  ProjectProfileJson,
  ProjectProfileProposalJson,
  RecordedAnswersJson,
  RunJson,
  RunCompletedDataJson,
  RunFailedDataJson,
  RunInterruptedDataJson,
  RunStartedDataJson,
  RunStepCompletedDataJson,
  SignalAcceptedDataJson,
  SignalDeduplicatedDataJson,
  SignalRecordJson,
  StepExecutionJson,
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

export type AgentAnswer = Camelize<AgentAnswerJson>;
export type Case = Camelize<CaseJson>;
export type CaseCompletionCondition = Case['completionConditions'][number];
export type CaseCheckReference = CaseCompletionCondition['checks'][number];
export type CaseStage = Case['stage'];
/** A consumer-authored Case document, in its in-memory camelCase shape. */
export type CaseProposal = Camelize<CaseProposalJson>;
export type CheckDefinition = Camelize<CheckDefinitionJson>;
export type CheckResult = Camelize<CheckResultJson>;
export type CheckStatus = CheckResult['status'];
export type CommandSpec = Camelize<CommandSpecJson>;
export type ComposedContext = Camelize<ComposedContextJson>;
export type Decision = Camelize<DecisionJson>;
export type DecisionKind = Decision['kind'];
export type Effort = StepExecution['effort'];
export type EvidenceReference = Camelize<EvidenceReferenceJson>;
export type AnswerProvenance = Camelize<AnswerProvenanceJson>;
export type ModelSelection = Camelize<ModelSelectionJson>;
export type ModelCatalog = Camelize<ModelCatalogJson>;
export type CatalogModel = ModelCatalog['models'][number];
/** How a catalog entry is answered; absent on an entry means `replay`. */
export type CatalogAnsweredVia = NonNullable<CatalogModel['answeredVia']>;
export type ProcedureDefinition = Camelize<ProcedureDefinitionJson>;
export type ProcedureStep = ProcedureDefinition['steps'][number];
export type ProcedureCommandStep = Camelize<ProcedureCommandStepJson>;
export type ProcedureCheckStep = Camelize<ProcedureCheckStepJson>;
export type ProcedureAgentStep = Camelize<ProcedureAgentStepJson>;
/** The rescan's typed comparison. Rendered and exchanged, never persisted. */
export type ProfileDiff = Camelize<ProfileDiffJson>;
export type ProfileDiffCommandChange = ProfileDiff['commands'][number];
export type ProjectFact = Camelize<ProjectFactJson>;
export type ProjectMode = ProjectProfile['mode'];
export type ProjectProfile = Camelize<ProjectProfileJson>;
export type ProjectProfileProposal = Camelize<ProjectProfileProposalJson>;
export type RecordedAnswers = Camelize<RecordedAnswersJson>;
export type Run = Camelize<RunJson>;
export type RunStatus = Run['status'];
export type SignalRecord = Camelize<SignalRecordJson>;
export type StepExecution = Camelize<StepExecutionJson>;

export type CaseAcceptedData = Camelize<CaseAcceptedDataJson>;
export type CaseBlockedData = Camelize<CaseBlockedDataJson>;
export type CaseCompletedData = Camelize<CaseCompletedDataJson>;
export type CaseOpenedData = Camelize<CaseOpenedDataJson>;
export type CheckEvaluatedData = Camelize<CheckEvaluatedDataJson>;
export type DecisionRecordedData = Camelize<DecisionRecordedDataJson>;
export type ProcedureAcceptedData = Camelize<ProcedureAcceptedDataJson>;
export type ProfileAcceptedData = Camelize<ProfileAcceptedDataJson>;
export type RunCompletedData = Camelize<RunCompletedDataJson>;
export type RunFailedData = Camelize<RunFailedDataJson>;
export type RunInterruptedData = Camelize<RunInterruptedDataJson>;
export type RunStartedData = Camelize<RunStartedDataJson>;
export type RunStepCompletedData = Camelize<RunStepCompletedDataJson>;
export type SignalAcceptedData = Camelize<SignalAcceptedDataJson>;
export type SignalDeduplicatedData = Camelize<SignalDeduplicatedDataJson>;

/**
 * The domain event set. Increment 1 closed at fourteen; increment 5 adds the
 * fifteenth — `procedure.accepted`, the product truth behind a consumer-owned
 * Procedure definition. A sixteenth type is a scope signal.
 */
export type DomainEventPayload =
  | { type: 'decision.recorded'; data: DecisionRecordedData }
  | { type: 'profile.accepted'; data: ProfileAcceptedData }
  | { type: 'procedure.accepted'; data: ProcedureAcceptedData }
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

/**
 * The event-envelope versions this product understands.
 *
 * A schema whose instances are immutable must accept every version it has ever
 * written: the twelve lines increment 2 committed stay `0.1.0` and stay valid,
 * the lines increments 3 and 4 wrote stay `0.2.0`, and every event written from
 * increment 5 onwards declares `0.3.0` — the version whose envelope admits
 * `procedure.accepted`. Nothing already written is rewritten or re-validated
 * against a narrower contract (ADR-0011, D6).
 */
export type EventSchemaVersion = EventEnvelopeJson['schema_version'];

/** The version every newly written event declares. */
export const CURRENT_EVENT_SCHEMA_VERSION = '0.3.0' satisfies EventSchemaVersion;

/** Envelope fields the ledger assigns, separated from the caller-supplied ones. */
export interface EventEnvelopeHeader {
  schemaVersion: EventSchemaVersion;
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
  'procedure.accepted',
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
