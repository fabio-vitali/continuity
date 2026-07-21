// GENERATED FILE — do not edit by hand.
// Source of truth: packages/contracts/schemas/*.schema.json
// Regenerate with `pnpm contracts:generate`; `pnpm contracts:check` fails on drift.
/* eslint-disable @typescript-eslint/no-empty-object-type */

/**
 * One accepted domain event. The ledger stores exactly one envelope per line; `seq` is assigned by the ledger and is monotonic.
 */
export type EventEnvelope = {
  schema_version: '0.1.0';
  seq: number;
  event_id: string;
  at: string;
  type:
    | 'decision.recorded'
    | 'profile.accepted'
    | 'signal.accepted'
    | 'signal.deduplicated'
    | 'case.opened'
    | 'case.accepted'
    | 'run.started'
    | 'run.step.completed'
    | 'check.evaluated'
    | 'run.completed'
    | 'run.failed'
    | 'run.interrupted'
    | 'case.completed'
    | 'case.blocked';
  actor: string;
  correlation_id: string;
  causation_id: string;
  trace_id: string;
  data: {};
} & (
  | EnvelopeDecisionRecorded
  | EnvelopeProfileAccepted
  | EnvelopeSignalAccepted
  | EnvelopeSignalDeduplicated
  | EnvelopeCaseOpened
  | EnvelopeCaseAccepted
  | EnvelopeRunStarted
  | EnvelopeRunStepCompleted
  | EnvelopeCheckEvaluated
  | EnvelopeRunCompleted
  | EnvelopeRunFailed
  | EnvelopeRunInterrupted
  | EnvelopeCaseCompleted
  | EnvelopeCaseBlocked
);

export interface ContinuityRecordBundle {
  EventEnvelope: EventEnvelope;
  Case: Case;
  Run: Run;
  Decision: Decision;
  SignalRecord: SignalRecord;
  ProjectProfile: ProjectProfile;
  ProfileProposal: ProjectProfileProposal;
  ProjectFact: ProjectFact;
  CommandSpec: CommandSpec;
  CheckResult: CheckResult;
  CheckDefinition: CheckDefinition;
  EvidenceReference: EvidenceReference;
  ProcedureDefinition: ProcedureDefinition;
}
export interface EnvelopeDecisionRecorded {
  type: 'decision.recorded';
  data: DecisionRecordedData;
}
export interface DecisionRecordedData {
  decision: Decision;
}
/**
 * A durable statement of human authority. Only approved Decisions are recorded in this version; rejection is deferred.
 */
export interface Decision {
  decision_id: string;
  kind: 'profile-change' | 'case-acceptance';
  status: 'approved';
  target: {
    type: 'project-profile' | 'case';
    id: string;
  };
  basis: {
    id: 'human-review';
    version: string;
  };
  /**
   * @minItems 1
   */
  scope: [string, ...string[]];
  requested_by: string;
  requested_at: string;
  actor: string;
  decided_at: string;
  summary: string;
  reason_code:
    | 'reviewed-and-accepted'
    | 'matches-observed-facts'
    | 'outcome-agreed'
    | 'scope-confirmed'
    | 'check-passed'
    | 'test-failed'
    | 'test-skipped'
    | 'test-missing'
    | 'report-unparseable'
    | 'output-truncated'
    | 'checks-passed'
    | 'check-failed'
    | 'command-failed'
    | 'step-timeout'
    | 'process-exit-detected'
    | 'mode-forbids-mutation'
    | 'duplicate-fingerprint'
    | 'other';
}
export interface EnvelopeProfileAccepted {
  type: 'profile.accepted';
  data: ProfileAcceptedData;
}
export interface ProfileAcceptedData {
  profile_id: string;
  project_name: string;
  decision_id: string;
  mode: 'observe' | 'guide' | 'execute';
  profile_digest: string;
  accepted_at: string;
}
export interface EnvelopeSignalAccepted {
  type: 'signal.accepted';
  data: SignalAcceptedData;
}
export interface SignalAcceptedData {
  signal: SignalRecord;
}
/**
 * An accepted Signal. It carries bounded facts and a digest of its envelope; it never carries mutation authority.
 */
export interface SignalRecord {
  signal_id: string;
  /**
   * The id carried by the submitted envelope, kept as provenance.
   */
  envelope_id: string;
  envelope_digest: string;
  type: string;
  source: string;
  subject: string;
  summary: string;
  fingerprint: string;
  mutation_authority: false;
  received_at: string;
  correlation_id: string;
  causation_id: string;
  trace_id: string;
  evidence_refs: string[];
}
export interface EnvelopeSignalDeduplicated {
  type: 'signal.deduplicated';
  data: SignalDeduplicatedData;
}
export interface SignalDeduplicatedData {
  fingerprint: string;
  duplicate_of_signal_id: string;
  envelope_id: string;
  envelope_digest: string;
  received_at: string;
}
export interface EnvelopeCaseOpened {
  type: 'case.opened';
  data: CaseOpenedData;
}
export interface CaseOpenedData {
  case: Case;
}
/**
 * The primary unit of reviewable work. Every completion condition names the Checks that verify it: an unverifiable completion condition is a validation error.
 */
export interface Case {
  case_id: string;
  title: string;
  intended_outcome: string;
  stage: 'proposed' | 'ready' | 'running' | 'complete' | 'blocked';
  /**
   * @minItems 1
   */
  signal_ids: [string, ...string[]];
  /**
   * @minItems 1
   */
  completion_conditions: [
    {
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    },
    ...{
      condition_id: string;
      statement: string;
      /**
       * @minItems 1
       */
      checks: [
        {
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        },
        ...{
          check_id: string;
          version: string;
          /**
           * Opaque Check parameters, validated against the Check definition.
           */
          params: {};
        }[],
      ];
    }[],
  ];
  created_at: string;
  created_by: string;
  acceptance_decision_id?: string;
}
export interface EnvelopeCaseAccepted {
  type: 'case.accepted';
  data: CaseAcceptedData;
}
export interface CaseAcceptedData {
  case_id: string;
  decision_id: string;
  accepted_at: string;
}
export interface EnvelopeRunStarted {
  type: 'run.started';
  data: RunStartedData;
}
export interface RunStartedData {
  run: Run;
}
/**
 * One durable execution attempt bound to exact Procedure and Check definition digests. Presentation verbosity and capture policy are deliberately absent: neither may enter product truth.
 */
export interface Run {
  run_id: string;
  case_id: string;
  attempt: number;
  procedure_id: string;
  procedure_version: string;
  procedure_digest: string;
  /**
   * @minItems 1
   */
  resolved_checks: [
    {
      check_id: string;
      version: string;
      digest: string;
    },
    ...{
      check_id: string;
      version: string;
      digest: string;
    }[],
  ];
  status: 'running' | 'complete' | 'failed' | 'interrupted';
  started_at: string;
  started_by: string;
  decision_id: string;
  signal_id: string;
  trace_id: string;
  correlation_id: string;
  causation_id: string;
}
export interface EnvelopeRunStepCompleted {
  type: 'run.step.completed';
  data: RunStepCompletedData;
}
export interface RunStepCompletedData {
  run_id: string;
  case_id: string;
  step_id: string;
  step_index: number;
  title: string;
  executor: 'command' | 'check';
  status: 'passed' | 'failed';
  action: string;
  started_at: string;
  duration_ms: number;
  command_result?: {
    exit_code: number | null;
    signal: string | null;
    timed_out: boolean;
    stdout: EvidenceReference;
    stderr: EvidenceReference;
  };
  check_result_id?: string;
  effects: {
    effect_id: string;
    type: 'none';
    summary: string;
    reversible: boolean;
  }[];
}
/**
 * A bounded, content-addressed reference to Proof. The payload is never embedded in a portable record.
 */
export interface EvidenceReference {
  evidence_id: string;
  digest: string;
  kind: 'command-stdout' | 'command-stderr';
  bytes: number;
  truncated: boolean;
  sanitized: boolean;
  availability: 'retained' | 'not-retained';
  retention_reason: string;
}
export interface EnvelopeCheckEvaluated {
  type: 'check.evaluated';
  data: CheckEvaluatedData;
}
export interface CheckEvaluatedData {
  run_id: string;
  case_id: string;
  step_id: string;
  result: CheckResult;
}
/**
 * The evaluated result of one Check, with its Proof references and bounded reason code.
 */
export interface CheckResult {
  result_id: string;
  check_id: string;
  version: string;
  digest: string;
  name: string;
  status: 'passed' | 'failed';
  /**
   * @minItems 1
   */
  completion_condition_ids: [string, ...string[]];
  params: {};
  /**
   * @minItems 1
   */
  proof: [EvidenceReference, ...EvidenceReference[]];
  duration_ms: number;
  reason_code:
    | 'reviewed-and-accepted'
    | 'matches-observed-facts'
    | 'outcome-agreed'
    | 'scope-confirmed'
    | 'check-passed'
    | 'test-failed'
    | 'test-skipped'
    | 'test-missing'
    | 'report-unparseable'
    | 'output-truncated'
    | 'checks-passed'
    | 'check-failed'
    | 'command-failed'
    | 'step-timeout'
    | 'process-exit-detected'
    | 'mode-forbids-mutation'
    | 'duplicate-fingerprint'
    | 'other';
  detail: string;
}
export interface EnvelopeRunCompleted {
  type: 'run.completed';
  data: RunCompletedData;
}
export interface RunCompletedData {
  run_id: string;
  case_id: string;
  completed_at: string;
  duration_ms: number;
  checks_passed: boolean;
}
export interface EnvelopeRunFailed {
  type: 'run.failed';
  data: RunFailedData;
}
export interface RunFailedData {
  run_id: string;
  case_id: string;
  failed_at: string;
  reason_code:
    | 'reviewed-and-accepted'
    | 'matches-observed-facts'
    | 'outcome-agreed'
    | 'scope-confirmed'
    | 'check-passed'
    | 'test-failed'
    | 'test-skipped'
    | 'test-missing'
    | 'report-unparseable'
    | 'output-truncated'
    | 'checks-passed'
    | 'check-failed'
    | 'command-failed'
    | 'step-timeout'
    | 'process-exit-detected'
    | 'mode-forbids-mutation'
    | 'duplicate-fingerprint'
    | 'other';
  message: string;
  step_id?: string;
}
export interface EnvelopeRunInterrupted {
  type: 'run.interrupted';
  data: RunInterruptedData;
}
export interface RunInterruptedData {
  run_id: string;
  case_id: string;
  detected_at: string;
  reason_code: 'process-exit-detected';
}
export interface EnvelopeCaseCompleted {
  type: 'case.completed';
  data: CaseCompletedData;
}
export interface CaseCompletedData {
  case_id: string;
  run_id: string;
  completed_at: string;
  /**
   * @minItems 1
   */
  verified_by: [string, ...string[]];
}
export interface EnvelopeCaseBlocked {
  type: 'case.blocked';
  data: CaseBlockedData;
}
export interface CaseBlockedData {
  case_id: string;
  run_id: string;
  blocked_at: string;
  reason_code:
    | 'reviewed-and-accepted'
    | 'matches-observed-facts'
    | 'outcome-agreed'
    | 'scope-confirmed'
    | 'check-passed'
    | 'test-failed'
    | 'test-skipped'
    | 'test-missing'
    | 'report-unparseable'
    | 'output-truncated'
    | 'checks-passed'
    | 'check-failed'
    | 'command-failed'
    | 'step-timeout'
    | 'process-exit-detected'
    | 'mode-forbids-mutation'
    | 'duplicate-fingerprint'
    | 'other';
  summary: string;
}
/**
 * The reviewed binding between Continuity and one consumer project.
 */
export interface ProjectProfile {
  schema_version: '0.1.0';
  profile_id: string;
  project_name: string;
  mode: 'observe' | 'guide' | 'execute';
  /**
   * @minItems 1
   */
  facts: [ProjectFact, ...ProjectFact[]];
  commands: {
    test: CommandSpec;
  };
  accepted_at: string;
  accepted_by: string;
  decision_id: string;
}
/**
 * A sourced, confidence-rated onboarding observation. Facts are proposed, never applied.
 */
export interface ProjectFact {
  fact_id: string;
  kind:
    | 'project-name'
    | 'package-manager'
    | 'test-command'
    | 'module-system'
    | 'language'
    | 'node-version'
    | 'version-control';
  value: string;
  /**
   * Where the value was observed, as a project-relative locator.
   */
  source: string;
  confidence: number;
  /**
   * Only deterministic discovery exists in this version. Semantic suggestions are deferred and would carry their own labelled method.
   */
  method: 'deterministic';
}
/**
 * A declared consumer command, executed as an argv array and never as a shell string.
 */
export interface CommandSpec {
  /**
   * @minItems 1
   */
  argv: [string, ...string[]];
  timeout_ms: number;
  max_output_bytes: number;
  env_allowlist: string[];
}
/**
 * The proposed binding printed by `continuity init`. It is never persisted: only an accepted proposal becomes a reviewed Project Profile.
 */
export interface ProjectProfileProposal {
  schema_version: '0.1.0';
  project_name: string;
  mode: 'observe' | 'guide' | 'execute';
  /**
   * @minItems 1
   */
  facts: [ProjectFact, ...ProjectFact[]];
  commands: {
    test: CommandSpec;
  };
}
/**
 * A versioned verification rule, immutable by id and version.
 */
export interface CheckDefinition {
  schema_version: '0.1.0';
  check_id: string;
  version: string;
  title: string;
  provenance: 'product' | 'project';
  evidence_source: 'preceding-command-stdout';
  params_schema: {};
}
/**
 * A reusable, versioned way to perform work through a small set of typed executors. Immutable by id and version.
 */
export interface ProcedureDefinition {
  schema_version: '0.1.0';
  procedure_id: string;
  version: string;
  title: string;
  provenance: 'product' | 'project';
  mutating: boolean;
  /**
   * @minItems 1
   */
  steps: [
    ProcedureCommandStep | ProcedureCheckStep,
    ...(ProcedureCommandStep | ProcedureCheckStep)[],
  ];
}
export interface ProcedureCommandStep {
  step_id: string;
  title: string;
  executor: 'command';
  command_ref: 'test';
}
export interface ProcedureCheckStep {
  step_id: string;
  title: string;
  executor: 'check';
  check_id: string;
  check_version: string;
}
