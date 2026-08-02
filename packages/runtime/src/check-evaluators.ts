import type { CheckDefinitionJson } from '@continuity/contracts/runtime';
import { assertRecord } from '@continuity/contracts/runtime';
import {
  UsageError,
  type CheckEvaluation,
  type CheckEvaluationRequest,
  type CheckEvaluatorPort,
} from '@continuity/core';

import { OFFICIAL_CHECKS } from './official-checks.js';

/**
 * The product-owned Check evaluators, routed by the identity the Case declared.
 *
 * This is a closed lookup over versioned definitions, not a plugin bus: adding
 * a Check means shipping a definition and an evaluator together, and a Case may
 * only name a Check this build resolves.
 *
 * Since `C12` the table is built from {@link OFFICIAL_CHECKS} and keyed by **the
 * shipped document's own `check_id`**, so a Check's identity is written once —
 * in its JSON — rather than once there and once as a constant here (ADR-0051
 * D-D). The `*_ID` constants stay where they belong: inside each evaluator, for
 * its own self-check and its own messages.
 */
export class OfficialCheckEvaluators implements CheckEvaluatorPort {
  readonly #byId: ReadonlyMap<string, CheckEvaluatorPort> = new Map(
    OFFICIAL_CHECKS.map((check) => [
      assertRecord<CheckDefinitionJson>('check-definition.schema.json', check.document).check_id,
      check.evaluator,
    ]),
  );

  async evaluate(request: CheckEvaluationRequest): Promise<CheckEvaluation> {
    const evaluator = this.#byId.get(request.definition.checkId);
    // **Proven and unreached** since `C12`: every definition this build resolves
    // came from a row that carries its evaluator, so `loadCheck` succeeding
    // implies this lookup succeeds. It stays because the port's type admits any
    // definition, and an honest refusal is better than an assertion — the same
    // register as `C08`'s `matching` arms and `C11`'s historical decoder.
    if (!evaluator) {
      throw new UsageError(
        `No evaluator implements ${request.definition.checkId}. This version evaluates: ` +
          `${[...this.#byId.keys()].join(', ')}.`,
      );
    }
    return evaluator.evaluate(request);
  }
}
