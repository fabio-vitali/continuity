import { toDomain } from './case-conversion.js';
import {
  CURRENT_RUN_EXPLANATION_VERSION,
  RUN_EXPLANATION_VERSIONS,
  type RunExplanation,
  type RunExplanationThrough02,
  type RunExplanationVersion,
} from './records.js';
import { SchemaValidationError, validateRecord } from './validators.js';

/**
 * **Reading an explanation somebody else wrote** (ADR-0050 D-F).
 *
 * A run explanation is derived at read time and persisted nowhere, so there are
 * no old bytes of one on this machine. There may be old bytes on somebody
 * else's: this is the contract Studio, the CLI and read-only inspection share,
 * and a third party may hold a document a previous version of this product
 * wrote. `consolidation-program.md` §7 forbids making that document unreadable,
 * and this module is what stops it.
 *
 * **It checks nothing a schema can check.** Two canonical schemas describe the
 * two shapes this contract has had — `run-explanation.schema.json` from `0.3.0`,
 * and `run-explanation-through-0-2.schema.json` before it — so a document is
 * validated against whichever its own version selects, and what is left here is
 * the one thing a schema cannot express: that the retired fused `status` is two
 * facts, and which two.
 *
 * That mapping is not invented here either. It is the same one `projection.ts`
 * applies to a first-epoch Run record, for the same reason (ADR-0024 D-C).
 */

const THROUGH_0_2: readonly RunExplanationVersion[] = ['0.1.0', '0.2.0'];

/**
 * The internal form every surface works in: the current shape, **remembering
 * which version wrote it**.
 *
 * The one widening over {@link RunExplanation} is `schemaVersion`, and it earns
 * its place. A `0.1.0` document decoded into a value claiming to be `0.3.0`
 * would be this product telling a reader something untrue about a record, which
 * is the one thing it exists not to do — and the version is also what a renderer
 * asks when a step carries no typed `details`: not "the parse failed" but "this
 * was written before typed details existed" (ADR-0050 D-G).
 */
export type DecodedRunExplanation = Omit<RunExplanation, 'schemaVersion'> & {
  readonly schemaVersion: RunExplanationVersion;
};

export type { RunExplanation };

export { CURRENT_RUN_EXPLANATION_VERSION, RUN_EXPLANATION_VERSIONS };

/** A document that is not a run explanation this product has ever written. */
export class RunExplanationVersionError extends Error {
  readonly declared: unknown;

  constructor(message: string, declared: unknown) {
    super(message);
    this.name = 'RunExplanationVersionError';
    this.declared = declared;
  }
}

function declaredVersion(document: unknown): RunExplanationVersion {
  if (document === null || typeof document !== 'object' || Array.isArray(document)) {
    throw new RunExplanationVersionError(
      'A run explanation is a JSON object, and this is not one. Nothing was decoded.',
      document,
    );
  }
  const declared = (document as Record<string, unknown>)['schema_version'];
  const known = RUN_EXPLANATION_VERSIONS.find((version) => version === declared);
  if (known) return known;
  // A version this build does not know is refused rather than read optimisti-
  // cally. A **later** one may have moved a field this code would then read
  // under its old meaning, which is the failure mode a version number exists to
  // prevent; an unrecognised one was written by something that is not this
  // product. Both are the same refusal, and neither guesses.
  throw new RunExplanationVersionError(
    `This run explanation declares schema_version ${JSON.stringify(declared)}, and this build ` +
      `reads ${RUN_EXPLANATION_VERSIONS.join(', ')}. It was not decoded: a version that is not ` +
      'on that list either predates this contract or postdates this build, and reading it under ' +
      `the rules of ${CURRENT_RUN_EXPLANATION_VERSION} would be a guess about what its fields ` +
      'mean.',
    declared,
  );
}

/**
 * The retired shape's one fused word, read as the two facts that replaced it.
 *
 * `complete` said the attempt ended **and** that the declared Checks passed;
 * `running` said neither had happened yet. Splitting it is not a re-derivation —
 * it is what those documents already meant, said in the vocabulary that
 * replaced them.
 */
function splitFusedStatus(status: string): {
  readonly execution: RunExplanation['execution'];
  readonly verification: RunExplanation['verification'];
} {
  if (status === 'complete') return { execution: 'succeeded', verification: 'passed' };
  if (status === 'running') return { execution: 'pending', verification: 'pending' };
  if (status === 'failed') return { execution: 'failed', verification: 'failed' };
  if (status === 'interrupted') return { execution: 'interrupted', verification: 'pending' };
  // The field was a free string in those versions, so an unrecognised word is
  // possible and is reported as what it is: the attempt's end is unknown, and
  // nothing is claimed about the Checks.
  return { execution: 'pending', verification: 'pending' };
}

/**
 * Decode a run explanation at any version this product has ever written.
 *
 * Refuses by name, and never partially: an unknown version, a document that is
 * not an object, and a document whose shape its own version's schema rejects
 * each throw, and nothing half-decoded is returned.
 *
 * **What it does not do is fill gaps.** A document written before `0.6.0`
 * carries no typed `details`, and the absence travels: reconstructing a publish
 * step's facts out of the three labelled lines that version wrote would be
 * exactly the round-trip ADR-0050 removes. A surface renders the record whole
 * instead, and says that is what it is doing.
 */
export function decodeRunExplanation(document: unknown): DecodedRunExplanation {
  const version = declaredVersion(document);
  if (!THROUGH_0_2.includes(version)) {
    const validation = validateRecord('run-explanation.schema.json', document);
    if (!validation.valid) {
      throw new SchemaValidationError('run-explanation.schema.json', validation.errors);
    }
    return toDomain<RunExplanation>(document);
  }

  const validation = validateRecord('run-explanation-through-0-2.schema.json', document);
  if (!validation.valid) {
    throw new SchemaValidationError('run-explanation-through-0-2.schema.json', validation.errors);
  }
  const retired: Partial<RunExplanationThrough02> = toDomain<RunExplanationThrough02>(document);
  const status = retired.status ?? '';
  // `priorRunId` is dropped rather than mapped onto `resumesRunId`: nothing ever
  // emitted it and it carried no description at all, so mapping it would be an
  // invention about a Run nobody recorded (ADR-0034 D-O). `status` goes with it,
  // replaced by the two facts it fused.
  delete retired.priorRunId;
  delete retired.status;
  return {
    ...(retired as Omit<RunExplanationThrough02, 'status' | 'priorRunId'>),
    ...splitFusedStatus(status),
  };
}
