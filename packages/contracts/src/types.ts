export type EntityId = string;
export type IsoDateTime = string;

export type PresentationVerbosity = 'quiet' | 'normal' | 'detailed' | 'diagnostic';
export type CapturePolicy = 'minimal' | 'standard' | 'diagnostic';
export type CaseStage = 'proposed' | 'ready' | 'running' | 'verifying' | 'blocked' | 'complete';
export type RunStatus =
  'awaiting-decision' | 'running' | 'paused' | 'interrupted' | 'verifying' | 'failed' | 'complete';
export type DecisionStatus = 'pending' | 'approved' | 'rejected';
export type CheckStatus = 'pending' | 'passed' | 'failed';
export type Severity = 'info' | 'warning' | 'critical';

export interface CorrelationContext {
  signalId: EntityId;
  caseId: EntityId;
  runId: EntityId;
  procedureId: EntityId;
  procedureVersion: string;
  decisionId: EntityId;
  traceId: string;
  correlationId: string;
  causationId: string;
}

export interface EvidenceReference {
  id: EntityId;
  kind: 'test-report' | 'command-output' | 'diff' | 'screenshot' | 'structured-record';
  label: string;
  digest: string;
  retained: boolean;
  sanitized: boolean;
  availability: 'retained' | 'not-retained' | 'expired' | 'missing' | 'corrupt';
  retentionReason: string;
  expiresAt?: IsoDateTime;
  payloadBytes: number;
  truncated: boolean;
}

export interface SignalEnvelope {
  specversion: '1.0';
  id: EntityId;
  source: string;
  type: string;
  time: IsoDateTime;
  subject: string;
  datacontenttype: 'application/json';
  correlationid: string;
  causationid: string;
  traceparent: string;
  data: {
    summary: string;
    fingerprint: string;
    mutation_authority: false;
    evidence_refs: EntityId[];
  };
}

export interface Signal {
  id: EntityId;
  type: 'test.failed' | 'project.drift' | 'run.feedback';
  source: string;
  summary: string;
  description: string;
  receivedAt: IsoDateTime;
  status: 'new' | 'reviewed' | 'accepted' | 'deduplicated';
  severity: Severity;
  fingerprint: string;
  duplicateCount: number;
  duplicateOf?: EntityId;
  origin: 'integration-test' | 'project-scan' | 'continuity-check';
  correlationId: string;
  causationId: string;
  evidenceIds: EntityId[];
  mutationAuthority: false;
  envelope: SignalEnvelope;
}

export interface Decision {
  id: EntityId;
  kind:
    | 'case-acceptance'
    | 'mutation-approval'
    | 'profile-change'
    | 'scope-change'
    | 'unsafe-action'
    | 'promotion'
    | 'exception';
  status: DecisionStatus;
  target: {
    // 'context-pack' names a reviewed guardrail library (e.g. an exemplar re-pin
    // proposed by a verified Case); the runtime that applies one is deferred.
    type: 'case' | 'run' | 'project-profile' | 'procedure' | 'policy' | 'context-pack';
    id: EntityId;
  };
  basis: { id: string; version: string };
  scope: string[];
  requestedBy: string;
  requestedAt: IsoDateTime;
  decidedAt?: IsoDateTime;
  reasonCode: string;
  summary: string;
  actor?: string;
}

// ── Per-step execution & composable context ──
// Stage 0 models these concepts in typed fixtures and Studio UI only; no runtime
// composes context, resolves a model, or estimates real cost. They are supporting
// records under progressive disclosure and do not change the primary vocabulary.

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export type ContextPackLayer = 'core' | 'extension' | 'project';

// Area is a first-class entity referenced by id everywhere; never a bare string.
export interface Area {
  id: EntityId;
  label: string;
  paths?: string[];
}

// Model Catalog entry. Environment-resolved and replaceable; the core never
// branches on `id` (neutrality). costRelative baseline: 1 = cheapest in the catalog.
export interface AvailableModel {
  id: string; // concrete real model id, treated as opaque by the core
  label: string;
  costRelative: number; // 1 = cheapest … N
  effortSupported: Effort[];
  capabilities: string[]; // coarse strings, e.g. ['code','long-context','judgment']
}

// Context Pack — reusable, versioned, layered library entry.
export interface ContextPack {
  id: string; // 'namespace.name@semver'
  layer: ContextPackLayer;
  title: string;
  summary: string;
  areaId?: EntityId; // project packs bind to an Area
  source: 'official' | 'org' | 'project';
  confidence?: number; // required when layer === 'project' (invariant 8)
  reviewed?: boolean; // required when layer === 'project'; composition rejects an unreviewed project pack (runtime)
  digest: string; // demo fingerprint in Stage 0 (version/provenance marker)
  // `path@digest` when the pack is a pinned reference to native consumer/org content —
  // an architecture doc, a generated Skill, or an exemplary code region — discovered by
  // scan and tagged by Area, not rewritten. Absent for product-shipped core packs.
  sourceRef?: string;
}

// Context Recipe — the reusable "how to compose" template; catalogued by id.
export interface ContextRecipe {
  id: string;
  packRefs: string[]; // expected Context Pack ids
  scopeAreaIds: EntityId[]; // expected Area ids
}

// Composed Context — the immutable instance formed for one executor:'agent' step of a Run.
export interface ContextPackRef {
  id: string;
  layer: ContextPackLayer;
  digest: string; // pinned at compose
}
export interface ContextSlice {
  type: 'test-report' | 'diff' | 'profile-fact' | 'guidance' | 'case-scope' | 'evidence';
  ref: EntityId; // resolvable within the fixture; for type 'guidance' → the source ContextPack.id
  label: string;
  bytes: number;
  areaId?: EntityId;
}
export interface ContextExclusion {
  label: string;
  reason: string;
}
export interface ComposedContext {
  recipeOf?: string; // id of the ContextRecipe applied (provenance)
  objective: string;
  scopeAreaIds: EntityId[];
  packs: ContextPackRef[]; // activated libraries (locked by digest)
  included: ContextSlice[]; // concrete slices fed in (with size)
  excluded: ContextExclusion[];
  estTokens: number; // size estimate → cost driver
  rationale: string;
}

// Execution — purely the Run-step instance. Retry re-executes with the same
// execution/context; escalation to more power is a NEW Run via Run.priorRunId.
export interface StepExecution {
  modelId: string; // MUST reference a modelCatalog[].id
  effort: Effort;
  justification: string; // one-line cheapest-adequate
  selectedBy?: 'human' | 'policy' | 'agent-proposed'; // authority of the choice
  escalated?: boolean; // escalation → a new Run via Run.priorRunId
  composedContext?: ComposedContext;
}

// ProcedureStep is SHARED by Procedure.steps (template) and Run.steps (instance).
// Convention (documented, enforced by fixture, not by a type split yet):
//   • template steps (Procedure.steps) populate recipeRef + modelDefault, NOT execution;
//   • instance steps (Run.steps) populate execution, NOT recipeRef/modelDefault;
//   • a future runtime splits ProcedureStepDef vs RunStep.
export interface ProcedureStep {
  id: EntityId;
  title: string;
  executor: 'agent' | 'command' | 'check';
  status: 'pending' | 'running' | 'passed' | 'failed' | 'skipped';
  startedAt?: IsoDateTime;
  durationMs?: number;
  action: string;
  boundedOutput?: string;
  retry?: number;
  effectIds: EntityId[];
  checkId?: EntityId;
  recipeRef?: string; // TEMPLATE: id of the ContextRecipe
  modelDefault?: {
    // TEMPLATE: design-time replaceable default alongside a neutral requirement
    modelId?: string;
    effort?: Effort;
    requirementCapabilities?: string[];
  };
  execution?: StepExecution; // INSTANCE (Run.steps), executor:'agent' only
}

export interface Procedure {
  id: EntityId;
  name: string;
  version: string;
  description: string;
  mutating: boolean;
  source: 'official' | 'project';
  lastRunAt?: IsoDateTime;
  status: 'available' | 'paused';
  steps: ProcedureStep[];
}

export interface CheckResult {
  resultId: EntityId;
  id: EntityId;
  name: string;
  checkVersion: string;
  status: CheckStatus;
  completionConditionIds: EntityId[];
  proofIds: EntityId[];
  durationMs: number;
  reasonCode: string;
  feedbackSignalId?: EntityId;
}

export interface Effect {
  id: EntityId;
  type: 'file-change' | 'command' | 'none';
  summary: string;
  reversible: boolean;
  files?: string[];
}

export interface TimelineEvent {
  id: EntityId;
  at: IsoDateTime;
  kind: 'state' | 'decision' | 'step' | 'effect' | 'check' | 'retry' | 'feedback';
  title: string;
  detail: string;
  tone: 'neutral' | 'positive' | 'warning' | 'critical';
  causationId: EntityId;
  reasonCode?: string;
  stepId?: EntityId;
}

export interface TypedFailure {
  code: string;
  category: 'test-assertion' | 'executor' | 'policy';
  message: string;
  retryable: boolean;
  stepId: EntityId;
}

export interface Run {
  id: EntityId;
  caseId: EntityId;
  signalId: EntityId;
  procedureId: EntityId;
  procedureVersion: string;
  status: RunStatus;
  attempt: number;
  startedAt?: IsoDateTime;
  durationMs?: number;
  decisionId: EntityId;
  capturePolicy: CapturePolicy;
  diagnosticExpiresAt?: IsoDateTime;
  context: CorrelationContext;
  steps: ProcedureStep[];
  checks: CheckResult[];
  effects: Effect[];
  timeline: TimelineEvent[];
  failures: TypedFailure[];
  priorRunId?: EntityId; // attempt/escalation chain (escalation = a new Run)
}

export interface CaseRelationship {
  type: 'caused-by' | 'blocks' | 'feedback-from' | 'duplicate-of';
  targetId: EntityId;
  label: string;
}

export interface CompletionCondition {
  id: EntityId;
  statement: string;
  checkIds: EntityId[];
}

export interface Case {
  id: EntityId;
  title: string;
  outcome: string;
  scope: string[];
  completionConditions: CompletionCondition[];
  priority: 'low' | 'medium' | 'high';
  stage: CaseStage;
  createdAt: IsoDateTime;
  signalIds: EntityId[];
  runIds: EntityId[];
  checkIds: EntityId[];
  decisionIds: EntityId[];
  relationships: CaseRelationship[];
}

export interface ProjectFact {
  id: EntityId;
  label: string;
  value: string;
  source: string;
  confidence: number;
  reviewed: boolean;
}

export interface ProfileDiffEntry {
  id: EntityId;
  operation: 'add' | 'change' | 'remove';
  path: string;
  before?: string;
  after?: string;
  source: string;
  confidence: number;
  status: 'proposed' | 'accepted' | 'rejected';
}

export interface ProjectProfile {
  projectName: string;
  root: string;
  mode: 'observe' | 'guide' | 'execute';
  lastScanAt: IsoDateTime;
  facts: ProjectFact[];
  proposedDiffDecisionId: EntityId;
  proposedDiff: ProfileDiffEntry[];
  areas?: Area[]; // the consumer's area taxonomy
}

export interface DiagnosticBundlePreview {
  runId: EntityId;
  generatedAt: IsoDateTime;
  expiresAt: IsoDateTime;
  capturePolicy: CapturePolicy;
  presentationVerbosity: PresentationVerbosity;
  requiredTruthRecordCount: number;
  optionalTelemetryRecordCount: number;
  payloadLimitBytes: number;
  estimatedBytes: number;
  truncatedRecordCount: number;
  retentionAction: string;
  included: string[];
  excluded: string[];
  redactions: Array<{ path: string; replacement: string; reason: string }>;
  sanitizedPreview: string;
}

export interface FeedbackGuard {
  originRunId: EntityId;
  feedbackDepth: number;
  maximumDepth: number;
  deduplicationWindow: string;
  rateLimit: string;
  circuitBreaker: 'closed' | 'open';
  mutationAuthority: false;
}

export interface ActivityItem {
  id: EntityId;
  at: IsoDateTime;
  title: string;
  detail: string;
  kind: 'signal' | 'decision' | 'run' | 'scan' | 'check';
  relatedId: EntityId;
}

export interface StudioFixture {
  fixtureLabel: string;
  generatedAt: IsoDateTime;
  project: ProjectProfile;
  signals: Signal[];
  cases: Case[];
  runs: Run[];
  procedures: Procedure[];
  decisions: Decision[];
  evidence: EvidenceReference[];
  diagnosticBundle: DiagnosticBundlePreview;
  feedbackGuard: FeedbackGuard;
  activity: ActivityItem[];
  modelCatalog: AvailableModel[];
  contextPacks: ContextPack[];
  contextRecipes: ContextRecipe[];
}
