/**
 * Runtime contracts: the canonical schemas, the types generated from them, the
 * Ajv validators, the `snake_case`/camelCase boundary, and the allowlisted
 * Continuity semantic convention.
 *
 * Kept separate from the Stage 0 fixture entry point (`@continuity/contracts`),
 * which stays a hand-maintained prototype model and is not a second authority.
 */
export { canonicalJson } from './canonical-json.js';
export { toDomain, toRecord, type Camelize, type SnakeToCamel } from './case-conversion.js';
export { decodeEvent, encodeEvent, EVENT_ENVELOPE_SCHEMA } from './event-codec.js';
export * from './records.js';
export { INFERENCE_EXECUTORS, isInferenceStep } from './procedure-steps.js';
export {
  decodeRunExplanation,
  RunExplanationVersionError,
  type DecodedRunExplanation,
} from './run-explanation.js';
export { sanitizeText, type SanitizedText, type SanitizeOptions } from './sanitize.js';
export type * from './studio-snapshot.js';
export {
  FORBIDDEN_CLAIMS,
  FORBIDDEN_CONTROL_LABELS,
  findForbiddenClaims,
  OPENING_CONTROL_LABEL,
  RECORDING_CONTROL_LABEL,
  RUN_START_CONTROL_LABEL,
  SIGNAL_CONTROL_LABEL,
  STUDIO_REGISTERS,
  STUDIO_WORDING_RULES,
  type ForbiddenClaim,
  type StudioWordingRule,
} from './studio-wording.js';
export {
  attributeDefinition,
  boundedReasonCode,
  CHECK_STATUS_VALUES,
  continuityAttributeAllowlist,
  continuityAttributes,
  REASON_CODE_VALUES,
  RUN_EXECUTION_VALUES,
  RUN_VERIFICATION_VALUES,
  SemanticConventionError,
  SEMCONV_VERSION,
  type AttributeDefinition,
  type AttributeSurface,
  type ContinuityAttributeKey,
  type ReasonCode,
} from './semconv.js';
export {
  assertAgainstInlineSchema,
  assertRecord,
  canonicalSchemas,
  SchemaValidationError,
  validateRecord,
  type CanonicalSchemaName,
  type JsonSchemaDocument,
} from './validators.js';
