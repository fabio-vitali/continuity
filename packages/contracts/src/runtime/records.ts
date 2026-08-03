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
  CaseInspection as CaseInspectionJson,
  CaseThrough03 as CaseThrough03Json,
  CaseAcceptedData as CaseAcceptedDataJson,
  CaseBlockedData as CaseBlockedDataJson,
  CaseCompletedData as CaseCompletedDataJson,
  CaseOpenedData as CaseOpenedDataJson,
  CaseOpenedDataThrough03 as CaseOpenedDataThrough03Json,
  BriefAcceptedData as BriefAcceptedDataJson,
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
  ProcedureDelegationStep as ProcedureDelegationStepJson,
  ProcedurePublishStep as ProcedurePublishStepJson,
  ProcedureAcceptedData as ProcedureAcceptedDataJson,
  ProcedureDefinition as ProcedureDefinitionJson,
  ProfileAcceptedData as ProfileAcceptedDataJson,
  ProfileAcceptedDataThrough03 as ProfileAcceptedDataThrough03Json,
  ProfileDiff as ProfileDiffJson,
  ProjectFact as ProjectFactJson,
  ProjectProfile as ProjectProfileJson,
  ProjectProfileProposal as ProjectProfileProposalJson,
  RecordedAnswers as RecordedAnswersJson,
  Run as RunJson,
  RunExplanation as RunExplanationJson,
  RunExplanationThrough02 as RunExplanationThrough02Json,
  RunExplanationStepDetails as RunExplanationStepDetailsJson,
  RunExplanationCommandDetails as RunExplanationCommandDetailsJson,
  RunExplanationDelegationDetails as RunExplanationDelegationDetailsJson,
  RunExplanationInferenceDetails as RunExplanationInferenceDetailsJson,
  RunExplanationCheckDetails as RunExplanationCheckDetailsJson,
  RunExplanationPublishDetails as RunExplanationPublishDetailsJson,
  RunThrough03 as RunThrough03Json,
  SourceRevision as SourceRevisionJson,
  RunCompletedData as RunCompletedDataJson,
  RunCompletedDataThrough03 as RunCompletedDataThrough03Json,
  RunFailedData as RunFailedDataJson,
  RunInterruptedData as RunInterruptedDataJson,
  RunStartedData as RunStartedDataJson,
  RunStartedDataThrough03 as RunStartedDataThrough03Json,
  RunStepCompletedData as RunStepCompletedDataJson,
  RunStepCompletedDataThrough03 as RunStepCompletedDataThrough03Json,
  SignalAcceptedData as SignalAcceptedDataJson,
  SignalCapturedData as SignalCapturedDataJson,
  SignalDeduplicatedData as SignalDeduplicatedDataJson,
  SignalInspection as SignalInspectionJson,
  SignalRecord as SignalRecordJson,
  StepExecution as StepExecutionJson,
} from './generated/records.js';

export type {
  AgentAnswerJson,
  AnswerProvenanceJson,
  CaseJson,
  CaseInspectionJson,
  CaseThrough03Json,
  CaseAcceptedDataJson,
  CaseBlockedDataJson,
  CaseCompletedDataJson,
  CaseOpenedDataJson,
  CaseOpenedDataThrough03Json,
  BriefAcceptedDataJson,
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
  ProcedureDelegationStepJson,
  ProcedurePublishStepJson,
  ProcedureAcceptedDataJson,
  ProcedureDefinitionJson,
  ProfileAcceptedDataJson,
  ProfileAcceptedDataThrough03Json,
  ProfileDiffJson,
  ProjectFactJson,
  ProjectProfileJson,
  ProjectProfileProposalJson,
  RecordedAnswersJson,
  RunJson,
  RunExplanationJson,
  RunExplanationThrough02Json,
  RunThrough03Json,
  SourceRevisionJson,
  RunCompletedDataJson,
  RunCompletedDataThrough03Json,
  RunFailedDataJson,
  RunInterruptedDataJson,
  RunStartedDataJson,
  RunStartedDataThrough03Json,
  RunStepCompletedDataJson,
  RunStepCompletedDataThrough03Json,
  SignalAcceptedDataJson,
  SignalCapturedDataJson,
  SignalDeduplicatedDataJson,
  SignalInspectionJson,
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
/** The Case as the first epoch recorded it: one fused `stage`. Decoded, never written. */
export type CaseThrough03 = Camelize<CaseThrough03Json>;
export type CaseCompletionCondition = Case['completionConditions'][number];
export type CaseCheckReference = CaseCompletionCondition['checks'][number];
/** Whether a human has accepted the Case. Never fused with its lifecycle. */
export type CaseAcceptance = Case['acceptance'];
/** Whether the Case is still open. A failed verification leaves it `open`. */
export type CaseLifecycle = Case['lifecycle'];
/** The retired fused enum, readable only on first-epoch records. */
export type CaseStageThrough03 = CaseThrough03['stage'];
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
export type ProcedureDelegationStep = Camelize<ProcedureDelegationStepJson>;
export type ProcedurePublishStep = Camelize<ProcedurePublishStepJson>;
/** What a delegated run observed. Every field is an observation; none is a verdict. */
export type DelegationResult = NonNullable<RunStepCompletedData['delegationResult']>;
/** An effect's three facts: what was authorized, what was attempted, what the provider answered. */
export type PublicationResult = NonNullable<RunStepCompletedData['publicationResult']>;
/**
 * What the provider held at the base branch when the candidate was pushed, and
 * what this repository could say about it. Absent on every publication recorded
 * before envelope 0.9.0, and absence is never a zero.
 */
export type PublicationBaseBranch = NonNullable<PublicationResult['observed']['baseBranch']>;
/** Which tree a `command` step ran in: the consumer's, or the delegated clone. */
export type StepWorkspace = NonNullable<RunStepCompletedData['workspace']>;
/** Who produced an observation: the runner's own evaluator, or a delegated worker. */
export type EvidenceProducer = NonNullable<EvidenceReference['producer']>;
/** The rescan's typed comparison. Rendered and exchanged, never persisted. */
export type ProfileDiff = Camelize<ProfileDiffJson>;
export type ProfileDiffCommandChange = ProfileDiff['commands'][number];
export type ProjectFact = Camelize<ProjectFactJson>;
export type ProjectMode = ProjectProfile['mode'];
export type ProjectProfile = Camelize<ProjectProfileJson>;

/**
 * The version every newly accepted Project Profile declares, stated apart from
 * what the schema accepts — the same separation
 * {@link CURRENT_EVENT_SCHEMA_VERSION} has. A Profile is decoded back out of
 * every `profile.accepted` event, so the schema keeps accepting `0.1.0`; what
 * this runtime writes is `0.2.0`, the version that carries a binding's reviewed
 * worker declaration (ADR-0058 D-A).
 */
export const CURRENT_PROJECT_PROFILE_VERSION = '0.2.0' satisfies ProjectProfile['schemaVersion'];
export type ProjectProfileProposal = Camelize<ProjectProfileProposalJson>;
export type RecordedAnswers = Camelize<RecordedAnswersJson>;
export type Run = Camelize<RunJson>;
/** The Run as the first epoch recorded it: one fused `status`, no source revision. */
export type RunThrough03 = Camelize<RunThrough03Json>;
/** How the attempt ended. Never fused with what the Checks said. */
export type RunExecution = Run['execution'];
/** What the declared Checks said. `pending` when they never ran. */
export type RunVerification = Run['verification'];
/** What a Run ran against: a git revision, or an explicit "not a repository". */
export type SourceRevision = Camelize<SourceRevisionJson>;

/**
 * The shared structured explanation of one Run (ADR-0050). Derived at read time
 * from the ledger and persisted nowhere: it is what Studio, the CLI and
 * read-only inspection each ask for, so that three surfaces cannot answer the
 * same question differently.
 */
export type RunExplanation = Camelize<RunExplanationJson>;
/** The retired explanation shape: one fused `status`. Decoded, never written. */
export type RunExplanationThrough02 = Camelize<RunExplanationThrough02Json>;
export type RunExplanationStep = RunExplanation['steps'][number];
/**
 * A step's own facts, discriminated on `kind` — never on the free-string
 * `executor` beside it. The set is closed: a sixth member is a sixth executor
 * kind, which is a product decision and not an extension point.
 */
export type RunExplanationStepDetails = Camelize<RunExplanationStepDetailsJson>;
export type RunExplanationCommandDetails = Camelize<RunExplanationCommandDetailsJson>;
export type RunExplanationDelegationDetails = Camelize<RunExplanationDelegationDetailsJson>;
export type RunExplanationInferenceDetails = Camelize<RunExplanationInferenceDetailsJson>;
export type RunExplanationCheckDetails = Camelize<RunExplanationCheckDetailsJson>;
export type RunExplanationPublishDetails = Camelize<RunExplanationPublishDetailsJson>;
/** Every explanation version this schema accepts. `0.1.0` and `0.2.0` are the retired shape. */
export type RunExplanationVersion =
  RunExplanationThrough02Json['schema_version'] | RunExplanationJson['schema_version'];

/**
 * The version every newly written explanation declares, stated apart from what
 * the schema accepts — the same separation `CURRENT_EVENT_SCHEMA_VERSION` has.
 * Until 2026-07-31 the two were one `const`, and every version this product had
 * ever emitted stopped being readable the moment the next one shipped.
 */
export const CURRENT_RUN_EXPLANATION_VERSION = '0.8.0' satisfies RunExplanationVersion;

/** Every version that has ever shipped, oldest first. Nothing else is accepted. */
export const RUN_EXPLANATION_VERSIONS: readonly RunExplanationVersion[] = [
  '0.1.0',
  '0.2.0',
  '0.3.0',
  '0.4.0',
  '0.5.0',
  '0.6.0',
  '0.7.0',
  '0.8.0',
];
/** The retired fused enum, readable only on first-epoch records. */
export type RunStatusThrough03 = RunThrough03['status'];
export type SignalRecord = Camelize<SignalRecordJson>;
export type StepExecution = Camelize<StepExecutionJson>;

/**
 * The two inspection documents (ADR-0055 D-B). Derived at read time from the
 * ledger and persisted nowhere, exactly as the run explanation is: what
 * `continuity inspect signal|case --format json` prints and the Studio snapshot
 * composes from. Each was born versioned at `0.1.0`; nothing ever decodes one
 * back, so each `CURRENT_*` constant is the whole version story — no version
 * range, no `-through-` companion, no decoder. When one of these documents
 * changes shape its `const` simply moves, which is what the Case inspection did
 * at `0.2.0` (ADR-0060 D-I): there is no earlier shape to keep accepting,
 * because there is no reader that could present one.
 */
export type SignalInspection = Camelize<SignalInspectionJson>;
export type CaseInspection = Camelize<CaseInspectionJson>;

/** The version every newly composed Signal inspection declares — and the only one. */
export const CURRENT_SIGNAL_INSPECTION_VERSION =
  '0.1.0' satisfies SignalInspectionJson['schema_version'];

/** The version every newly composed Case inspection declares — and the only one. */
export const CURRENT_CASE_INSPECTION_VERSION =
  '0.2.0' satisfies CaseInspectionJson['schema_version'];

export type BriefAcceptedData = Camelize<BriefAcceptedDataJson>;
export type CaseAcceptedData = Camelize<CaseAcceptedDataJson>;
export type CaseBlockedData = Camelize<CaseBlockedDataJson>;
export type CaseCompletedData = Camelize<CaseCompletedDataJson>;
export type CaseOpenedData = Camelize<CaseOpenedDataJson>;
export type CaseOpenedDataThrough03 = Camelize<CaseOpenedDataThrough03Json>;
export type CheckEvaluatedData = Camelize<CheckEvaluatedDataJson>;
export type DecisionRecordedData = Camelize<DecisionRecordedDataJson>;
export type ProcedureAcceptedData = Camelize<ProcedureAcceptedDataJson>;
export type ProfileAcceptedData = Camelize<ProfileAcceptedDataJson>;
export type ProfileAcceptedDataThrough03 = Camelize<ProfileAcceptedDataThrough03Json>;
export type RunCompletedData = Camelize<RunCompletedDataJson>;
export type RunCompletedDataThrough03 = Camelize<RunCompletedDataThrough03Json>;
export type RunFailedData = Camelize<RunFailedDataJson>;
export type RunInterruptedData = Camelize<RunInterruptedDataJson>;
export type RunStartedData = Camelize<RunStartedDataJson>;
export type RunStartedDataThrough03 = Camelize<RunStartedDataThrough03Json>;
export type RunStepCompletedData = Camelize<RunStepCompletedDataJson>;
export type RunStepCompletedDataThrough03 = Camelize<RunStepCompletedDataThrough03Json>;
export type SignalAcceptedData = Camelize<SignalAcceptedDataJson>;
export type SignalCapturedData = Camelize<SignalCapturedDataJson>;
export type SignalDeduplicatedData = Camelize<SignalDeduplicatedDataJson>;

/**
 * What a transition may emit: the current vocabulary, and nothing retired.
 *
 * `signal.accepted` and `case.blocked` are deliberately absent (ADR-0024 D-C,
 * D-E). The engine cannot write them because this type does not admit them —
 * "the engine stops emitting it" is a compiler guarantee rather than a
 * convention someone has to remember.
 */
export type PendingEventPayload =
  | { type: 'decision.recorded'; data: DecisionRecordedData }
  | { type: 'profile.accepted'; data: ProfileAcceptedData }
  | { type: 'procedure.accepted'; data: ProcedureAcceptedData }
  | { type: 'brief.accepted'; data: BriefAcceptedData }
  | { type: 'signal.captured'; data: SignalCapturedData }
  | { type: 'signal.deduplicated'; data: SignalDeduplicatedData }
  | { type: 'case.opened'; data: CaseOpenedData }
  | { type: 'case.accepted'; data: CaseAcceptedData }
  | { type: 'run.started'; data: RunStartedData }
  | { type: 'run.step.completed'; data: RunStepCompletedData }
  | { type: 'check.evaluated'; data: CheckEvaluatedData }
  | { type: 'run.completed'; data: RunCompletedData }
  | { type: 'run.failed'; data: RunFailedData }
  | { type: 'run.interrupted'; data: RunInterruptedData }
  | { type: 'case.completed'; data: CaseCompletedData };

/**
 * What the first epoch wrote and this runtime still reads. Every one of these
 * shapes is decodable forever at the versions that wrote it, and none of them
 * is writable: accepted history is never rewritten, and never re-minted either.
 */
export type HistoricalEventPayload =
  | { type: 'profile.accepted'; data: ProfileAcceptedDataThrough03 }
  | { type: 'signal.accepted'; data: SignalAcceptedData }
  | { type: 'case.blocked'; data: CaseBlockedData }
  | { type: 'case.opened'; data: CaseOpenedDataThrough03 }
  | { type: 'run.started'; data: RunStartedDataThrough03 }
  | { type: 'run.step.completed'; data: RunStepCompletedDataThrough03 }
  | { type: 'run.completed'; data: RunCompletedDataThrough03 };

/**
 * The domain event set. Increment 1 closed at fourteen; increment 5 added the
 * fifteenth — `procedure.accepted`. Increment 16 renamed one and retired one
 * without adding a concept: `signal.captured` replaced `signal.accepted`, and
 * `case.blocked` left the write path. Increment 17 added the sixteenth,
 * `brief.accepted`, with the ninth noun it records (ADR-0025 D-B). A
 * seventeenth type is a scope signal.
 */
export type DomainEventPayload = PendingEventPayload | HistoricalEventPayload;

export type DomainEventType = DomainEventPayload['type'];

/**
 * The event-envelope versions this product understands.
 *
 * A schema whose instances are immutable must accept every version it has ever
 * written: the twelve lines increment 2 committed stay `0.1.0` and stay valid,
 * the lines increments 3 and 4 wrote stay `0.2.0`, the lines increments 5–15
 * wrote stay `0.3.0`, the lines increment 16 wrote stay `0.4.0` — the version
 * that split the Case's and the Run's fused enums, named the Run's source
 * revision, and spoke `signal.captured` and `inference` — and every event
 * written by increments 17–19 declares `0.5.0`, the version that speaks
 * `brief.accepted` and `delegation` — and every event written from increment 20
 * onwards declares `0.6.0`, the version at which a Signal may carry the
 * immutable external reference a poll observed — and every event written from
 * increment 21 onwards declares `0.7.0`, the version that speaks the `publish`
 * executor and the three facts of an effect — and every event written from
 * increment 26 onwards declares `0.8.0`, the version at which a Run may name the
 * interrupted Run it continues and a step may say its answer was replayed from
 * another Run's record — and every event written from increment 28 onwards
 * declares `0.9.0`, the version at which a publication says what the provider
 * held at the base branch when the candidate was pushed, and how much of what a
 * person is asked to review no Check judged — and every event written from
 * consolidation session `C07` onwards declares `0.10.0`, the version at which a
 * delegation step names the candidate it produced and the durable artifact that
 * candidate survives in. Nothing already written is
 * rewritten or re-validated against a narrower contract (ADR-0011 D6, ADR-0024
 * D-A): the envelope scopes each shape to the versions that wrote it, so retired
 * vocabulary stays readable without staying writable. 0.5.0 through 0.13.0 are
 * all **additive only**, so each widened the current shapes' version range rather
 * than freezing them (ADR-0025, ADR-0028, ADR-0029, ADR-0034, ADR-0036, ADR-0046,
 * ADR-0047, ADR-0058, ADR-0060): nothing became unreadable, and nothing retired
 * became writable. `0.13.0` is the Procedure a Case's author means its first Run
 * to use, recorded on the Case at `case.opened` as an **intention** and never as
 * a binding.
 */
export type EventSchemaVersion = EventEnvelopeJson['schema_version'];

/** The version every newly written event declares. */
export const CURRENT_EVENT_SCHEMA_VERSION = '0.13.0' satisfies EventSchemaVersion;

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

/** One accepted domain event, in memory — current or historical. */
export type DomainEvent = EventEnvelopeHeader & DomainEventPayload;

/**
 * A domain event before the ledger has assigned `seq`, `eventId`, and `at`.
 * Only the current vocabulary: a transition cannot propose a retired shape.
 */
export type PendingEvent = PendingEventPayload & {
  actor: string;
  correlationId: string;
  causationId: string;
  traceId: string;
};

export const DOMAIN_EVENT_TYPES: readonly DomainEventType[] = [
  'decision.recorded',
  'profile.accepted',
  'procedure.accepted',
  'brief.accepted',
  'signal.accepted',
  'signal.captured',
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
