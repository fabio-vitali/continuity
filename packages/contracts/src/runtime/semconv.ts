/**
 * `continuity.semconv/0.4.0` — the allowlisted Continuity semantic convention.
 *
 * Derived from the review-draft table in `docs/architecture/target-architecture.md`
 * and enforced here rather than merely documented: {@link continuityAttributes}
 * throws on any attribute key outside the allowlist, so telemetry cannot grow ad
 * hoc names. OpenTelemetry's own semantic conventions take precedence wherever
 * they already describe a value; Continuity creates no aliases for them — which
 * is why the token-usage attributes carry OpenTelemetry's own `gen_ai.*` names
 * rather than a `continuity.*` synonym. 0.2.0 added those two keys and the
 * `model-mismatch` reason code; 0.3.0 added `workspace-boundary-crossed`; 0.4.0
 * adds the scope Check's two reason codes. Every earlier name is unchanged at
 * every version — this convention has only ever grown.
 */

export const SEMCONV_VERSION = 'continuity.semconv/0.4.0';

/** Where an attribute may legitimately appear. */
export type AttributeSurface = 'event' | 'span' | 'log' | 'metric';

export interface AttributeDefinition {
  /** `string` is opaque free-form; `string-enum` is bounded by `values`. */
  readonly type: 'string' | 'string-enum';
  readonly surfaces: readonly AttributeSurface[];
  /** An opaque identity. Identifiers are never permitted as metric dimensions. */
  readonly identifier: boolean;
  readonly values?: readonly string[];
}

/**
 * Telemetry speaks the two facts a Run carries, exactly as product truth does:
 * a span that reported one fused word would be a surface re-fusing what the
 * record splits (ADR-0024 D-C). 0.3.0 retires `continuity.run.status`.
 */
export const RUN_EXECUTION_VALUES = ['pending', 'succeeded', 'failed', 'interrupted'] as const;
export const RUN_VERIFICATION_VALUES = ['pending', 'passed', 'failed'] as const;
export const CHECK_STATUS_VALUES = ['passed', 'failed'] as const;

export const REASON_CODE_VALUES = [
  'reviewed-and-accepted',
  'matches-observed-facts',
  'outcome-agreed',
  'scope-confirmed',
  'check-passed',
  'test-failed',
  'test-skipped',
  'test-missing',
  'report-unparseable',
  'output-truncated',
  'checks-passed',
  'check-failed',
  'command-failed',
  'step-timeout',
  'process-exit-detected',
  'mode-forbids-mutation',
  'duplicate-fingerprint',
  'citations-empty',
  'citation-ungrounded',
  'agent-unavailable',
  'agent-answer-invalid',
  'model-mismatch',
  // The most serious failure this product can record used to report `other`
  // (ADR-0025, deviation 3). The name says what was **observed**, never a rule
  // that was enforced: this product's whole claim is that there is no boundary
  // to violate, only an observation after the fact (ADR-0026 D-J).
  'workspace-boundary-crossed',
  // The scope Check's two verdicts, and they are two different facts rather
  // than one graded one (ADR-0035 D-D). `change-missing` says a declared path
  // that had to change did not: the worker did not do part of the work.
  // `change-out-of-scope` says a path changed that no declared entry admits:
  // the worker did more than the work, and this is the code that fires when a
  // worker edits the suite that judges it. One code would blur the two.
  'change-missing',
  'change-out-of-scope',
  // The durable candidate carrier's five (ADR-0046 D-F, D-I). One code covers
  // every way creation can fail, because the program's own fault matrix decides
  // those rows by step status, the ledger and the directory's contents rather
  // than by a code — and splitting a quota from a permission would put an
  // operational condition into product truth. The four restore refusals get one
  // each, because that matrix decides *those* rows by the code, and because
  // they are four different facts: the artifact is not there; its bytes are not
  // the ones the record pinned; its bytes ARE and git cannot use them, which
  // points at the creation path rather than at a later writer; and the base
  // revision the artifact is a delta against has left the repository, which is
  // not about the artifact at all.
  'candidate-artifact-not-stored',
  'candidate-artifact-missing',
  'candidate-artifact-altered',
  'candidate-artifact-unverifiable',
  'candidate-base-revision-missing',
  // The half-applied publication (ADR-0047's dated note of 2026-07-31,
  // implemented by ADR-0048 D-F). It is the one state in which a Run that
  // verified everything the Case declares must **not** complete it: the branch
  // is on somebody else's server and the pull request the same human act
  // authorised is not, and completing would make that permanent — a completed
  // Case refuses every future Run. The code names what is true rather than what
  // failed: the publication is not settled, and a continuation settles it.
  'publication-unsettled',
  'other',
] as const;

export type ReasonCode = (typeof REASON_CODE_VALUES)[number];

const IDENTIFIER_SURFACES: readonly AttributeSurface[] = ['event', 'span', 'log'];

const identifier = (): AttributeDefinition => ({
  type: 'string',
  surfaces: IDENTIFIER_SURFACES,
  identifier: true,
});

export const continuityAttributeAllowlist = {
  'continuity.signal.id': identifier(),
  'continuity.case.id': identifier(),
  'continuity.run.id': identifier(),
  'continuity.step.id': identifier(),
  'continuity.procedure.id': identifier(),
  'continuity.procedure.version': identifier(),
  'continuity.check.id': identifier(),
  'continuity.check.version': identifier(),
  'continuity.check.result.id': identifier(),
  'continuity.decision.id': identifier(),
  'continuity.correlation.id': identifier(),
  'continuity.causation.id': identifier(),
  'continuity.reason_code': {
    type: 'string-enum',
    surfaces: ['event', 'span', 'log', 'metric'],
    identifier: false,
    values: REASON_CODE_VALUES,
  },
  'continuity.run.execution': {
    type: 'string-enum',
    surfaces: ['event', 'span', 'log', 'metric'],
    identifier: false,
    values: RUN_EXECUTION_VALUES,
  },
  'continuity.run.verification': {
    type: 'string-enum',
    surfaces: ['event', 'span', 'log', 'metric'],
    identifier: false,
    values: RUN_VERIFICATION_VALUES,
  },
  'continuity.check.status': {
    type: 'string-enum',
    surfaces: ['event', 'span', 'log', 'metric'],
    identifier: false,
    values: CHECK_STATUS_VALUES,
  },
  // Actual token usage of one live model invocation, under OpenTelemetry's own
  // GenAI attribute names. Operational telemetry only: retained like any other
  // span attribute, never part of the ledger or the explanation, and never a
  // cost — nothing multiplies these counts by a price.
  'gen_ai.usage.input_tokens': {
    type: 'string',
    surfaces: ['span'],
    identifier: false,
  },
  'gen_ai.usage.output_tokens': {
    type: 'string',
    surfaces: ['span'],
    identifier: false,
  },
} as const satisfies Readonly<Record<string, AttributeDefinition>>;

export type ContinuityAttributeKey = keyof typeof continuityAttributeAllowlist;

export class SemanticConventionError extends Error {
  constructor(message: string) {
    super(`${SEMCONV_VERSION}: ${message}`);
    this.name = 'SemanticConventionError';
  }
}

/** Definition lookup that fails loudly instead of tolerating an unknown key. */
export function attributeDefinition(key: string): AttributeDefinition {
  const definition = (
    continuityAttributeAllowlist as Readonly<Record<string, AttributeDefinition>>
  )[key];
  if (!definition) throw new SemanticConventionError(`attribute "${key}" is not allowlisted`);
  return definition;
}

/**
 * Build a bounded attribute record for a span, event, or structured log.
 * Throws on a key outside the allowlist, on a non-string value, and on a value
 * outside a bounded enum. Keys whose value is `undefined` are omitted, so a
 * caller never has to fabricate an identifier merely to fill a field.
 */
export function continuityAttributes(
  input: Partial<Record<ContinuityAttributeKey, string | undefined>>,
  surface: AttributeSurface = 'span',
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    const definition = attributeDefinition(key);
    if (typeof value !== 'string') {
      throw new SemanticConventionError(`attribute "${key}" must be a string`);
    }
    if (!definition.surfaces.includes(surface)) {
      throw new SemanticConventionError(`attribute "${key}" is not permitted on a ${surface}`);
    }
    if (definition.identifier && surface === 'metric') {
      throw new SemanticConventionError(`identifier "${key}" may never be a metric dimension`);
    }
    if (definition.values && !definition.values.includes(value)) {
      throw new SemanticConventionError(`attribute "${key}" has an out-of-allowlist value`);
    }
    result[key] = value;
  }
  return result;
}

/** Map an unrecognised reason code onto the bounded allowlist, as the convention requires. */
export function boundedReasonCode(code: string): ReasonCode {
  return (REASON_CODE_VALUES as readonly string[]).includes(code) ? (code as ReasonCode) : 'other';
}
