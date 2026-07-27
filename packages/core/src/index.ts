/**
 * The domain. It declares ports, owns the Case Engine and the pure projection,
 * and composes application commands and queries. It imports no `node:*`
 * builtin: every filesystem, process, clock, and telemetry concern lives in a
 * package that implements one of the ports declared here.
 */
export {
  assertDecisionReasonCode,
  DECISION_REASON_CODES,
  engineContext,
  readState,
  requireAcceptedProfile,
  withWriteSession,
  type CommandEnvelope,
  type MutatingSession,
} from './application/context.js';
export {
  acceptCaseCommand,
  openCaseCommand,
  openCaseFromProposal,
  type AcceptCaseResult,
  type OpenCaseFromProposalInput,
  type OpenCaseInput,
  type OpenCaseResult,
} from './application/cases.js';
export {
  inferenceBrief,
  submitAgentAnswer,
  type InferenceBriefInput,
  type InferenceBriefResult,
  type InferenceBriefStep,
  type SubmitAgentAnswerInput,
  type SubmitAgentAnswerResult,
} from './application/agent.js';
export {
  acceptProfileProposal,
  previewProfile,
  proposeProfile,
  type AcceptProfileResult,
  type ProfilePreview,
} from './application/onboarding.js';
export {
  acceptProjectBrief,
  assertAcceptableBrief,
  MAX_BRIEF_BYTES,
  type AcceptBriefInput,
  type AcceptBriefResult,
} from './application/briefs.js';
export {
  acceptProjectProcedure,
  assertCommandRefsBound,
  assertWorkerRefsBound,
  TEST_COMMAND_REF,
  type AcceptProcedureInput,
  type AcceptProcedureResult,
  type ProjectProcedureValidator,
} from './application/procedures.js';
export {
  explainRun,
  inspectCase,
  inspectSignal,
  listCases,
  listRuns,
  listSignals,
  type ListedCase,
  type ListedRun,
  type ListedSignal,
  type RunExplanationOptions,
} from './application/queries.js';
export { startRunCommand, type StartRunInput, type StartRunResult } from './application/runs.js';
export { submitSignal, type SubmitSignalResult } from './application/signals.js';
export {
  acceptBrief,
  acceptCase,
  acceptProcedureDefinition,
  acceptProfile,
  captureSignal,
  assessCompletion,
  completeRun,
  failRun,
  interruptRun,
  openCase,
  recordCheck,
  recordStep,
  startRun,
  type CompletionAssessment,
  type ConditionAssessment,
  type EngineContext,
} from './engine.js';
export {
  AgentUnavailableError,
  ContinuityError,
  DomainOutcomeError,
  LockHeldError,
  ModelMismatchError,
  PersistenceError,
  TransitionRejectedError,
  UsageError,
  type ExitCode,
  type FailureCategory,
} from './errors.js';
export { assertModeSupported, assertProcedureAllowed, SUPPORTED_MODES } from './policy.js';
export {
  boundScriptName,
  diffProfile,
  summarizeProfileDiff,
  type ProfileDiffInput,
} from './profile-diff.js';
export type {
  AnswerSubmissionStorePort,
  ApplicationPorts,
  BriefSourcePort,
  CheckEvaluation,
  CheckEvaluationRequest,
  CheckEvaluatorPort,
  Clock,
  CommandOutcome,
  CommandRunnerPort,
  CommandRunOptions,
  ContextSlice,
  DefinitionSourcePort,
  DelegatedWorkspace,
  DelegatedWorkspacePort,
  DiagnosticsStorePort,
  DiagnosticsSummary,
  DigestPort,
  EvidencePutRequest,
  EvidenceStorePort,
  IdGenerator,
  IdKind,
  LedgerPort,
  LockHandle,
  LockHolder,
  LockPort,
  ModelInvocationPort,
  ModelInvocationRequest,
  ModelInvocationResult,
  ModelInvocationUsage,
  ProfileStorePort,
  ProjectScannerPort,
  ProjectScanOptions,
  ResolvedBrief,
  ResolvedDefinition,
  SourceObservation,
  SourceRevisionPort,
  SpanAttributes,
  SpanHandle,
  SpanOptions,
  TelemetryPort,
  TestReportPort,
  WorkspaceDiff,
} from './ports.js';
export {
  emptyProjection,
  project,
  projectionFingerprint,
  reduce,
  type AcceptedBrief,
  type AcceptedProcedure,
  type AcceptedProfile,
  type CaseState,
  type ProjectionState,
  type RunState,
} from './projection.js';
