import {
  UsageError,
  type CheckEvaluation,
  type CheckEvaluationRequest,
  type CheckEvaluatorPort,
} from '@continuity/core';

import {
  ChangeMatchesDeclaredScopeCheck,
  CHANGE_MATCHES_DECLARED_SCOPE_ID,
} from './change-scope-check.js';
import {
  CitationsAreGroundedCheck,
  CITATIONS_ARE_GROUNDED_ID,
} from './citations-are-grounded-check.js';
import {
  DeclaredCommandSucceedsCheck,
  DECLARED_COMMAND_SUCCEEDS_ID,
} from './declared-command-check.js';
import { DeclaredTestPassesCheck, DECLARED_TEST_PASSES_ID } from './declared-test-check.js';

/**
 * The product-owned Check evaluators, routed by the identity the Case declared.
 *
 * This is a closed lookup over versioned definitions, not a plugin bus: adding
 * a Check means shipping a definition and an evaluator together, and a Case may
 * only name a Check this build resolves.
 */
export class OfficialCheckEvaluators implements CheckEvaluatorPort {
  readonly #byId: ReadonlyMap<string, CheckEvaluatorPort> = new Map<string, CheckEvaluatorPort>([
    [DECLARED_TEST_PASSES_ID, new DeclaredTestPassesCheck()],
    [DECLARED_COMMAND_SUCCEEDS_ID, new DeclaredCommandSucceedsCheck()],
    [CITATIONS_ARE_GROUNDED_ID, new CitationsAreGroundedCheck()],
    [CHANGE_MATCHES_DECLARED_SCOPE_ID, new ChangeMatchesDeclaredScopeCheck()],
  ]);

  async evaluate(request: CheckEvaluationRequest): Promise<CheckEvaluation> {
    const evaluator = this.#byId.get(request.definition.checkId);
    if (!evaluator) {
      throw new UsageError(
        `No evaluator implements ${request.definition.checkId}. This version evaluates: ` +
          `${[...this.#byId.keys()].join(', ')}.`,
      );
    }
    return evaluator.evaluate(request);
  }
}
