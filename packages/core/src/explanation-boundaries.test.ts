import type { ProcedureStep, RunExplanationStepDetails } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { CONTINUATION_OF, type ContinuationDisposition } from './application/resume-plan.js';
import { renderStepDetails } from './explanation-text.js';

/**
 * **`C11`'s type-level proofs** (ADR-0050 D-I), written the way `C10`
 * established at `capability-boundaries.test.ts` and ADR-0049 recorded.
 *
 * **A proof about compilation cannot be run by a test runner**, so the
 * `@ts-expect-error` directive **is** the assertion and `pnpm typecheck` is what
 * executes it. It fails in both directions: take the property away and the
 * directive becomes unused, which TypeScript reports as an error of its own.
 *
 * The same three rules apply here as there.
 *
 * 1. **Each fixture points at a live declaration**, never at a copy of one —
 *    `ProcedureStep['executor']`, `RunExplanationStepDetails['kind']`,
 *    `typeof CONTINUATION_OF`. Widening the real thing breaks the fixture,
 *    which a fixture written against a hand-typed union would not.
 * 2. **Every negative has a positive control beside it**, compiled and, where it
 *    can be, executed below — so a renamed export or a broken import takes the
 *    control down with it and `pnpm typecheck` goes red, rather than the
 *    negative quietly erroring for a reason nobody meant.
 * 3. **The erroring expression is one line**, because `@ts-expect-error`
 *    suppresses only what is reported on the line that follows it.
 */

// ------------------------------------------- a sixth executor kind, resumed --

/**
 * The executor set as it would be with a sixth kind added — the program's own
 * fourth proof. Nothing declares this; it exists to be refused.
 */
type WithSixthExecutor = ProcedureStep['executor'] | 'reconcile';

/**
 * **A sixth executor kind has no continuation disposition**, and there is
 * exactly one place to give it one.
 *
 * `CONTINUATION_OF` is the rule of ADR-0034 D-B as a total function over the
 * executor set (ADR-0048). If a sixth kind could be admitted without deciding
 * what a continuation does with it, the rule would be a list again — and a list
 * admits a future executor by omission, which is what that ADR refused.
 */
// @ts-expect-error - C11: a sixth executor kind has no disposition, and only CONTINUATION_OF can give it one
const sixthKindHasNoDisposition: Readonly<Record<WithSixthExecutor, ContinuationDisposition>> =
  CONTINUATION_OF;

/** The positive control: the table **is** total over the executor set it declares. */
const dispositionsAreTotal: Readonly<Record<ProcedureStep['executor'], ContinuationDisposition>> =
  CONTINUATION_OF;

/**
 * And the other direction: the dispositions are a closed set too, so a sixth
 * *answer* — "what a continuation does with a step" — is as much a product
 * decision as a sixth executor.
 */
// @ts-expect-error - C11: 'deferred' is not a continuation disposition, and inventing one is a product decision
const noSixthDisposition: ContinuationDisposition = 'deferred';

// --------------------------------------- exhaustive rendering per variant --

/** The detail variants as they would be with a sixth. Nothing declares this either. */
type WithSixthDetail = RunExplanationStepDetails | { readonly kind: 'reconcile' };

/**
 * **Rendering is exhaustive per executor detail variant.**
 *
 * `renderStepDetails` closes over the union with a `never` arm, so a sixth
 * variant stops it compiling rather than falling through to a default that
 * would render a fact nobody wrote a sentence for.
 */
declare const SIXTH_DETAIL: WithSixthDetail;

function renderingIsClosed(): readonly string[] {
  // @ts-expect-error - C11: a sixth detail variant has no rendering, and the renderer is closed
  return renderStepDetails(SIXTH_DETAIL);
}

/** The positive control: every declared variant renders. */
declare const DECLARED_DETAIL: RunExplanationStepDetails;
const declaredVariantRenders = (): readonly string[] => renderStepDetails(DECLARED_DETAIL);

/**
 * The one thing no type holds: a cast. `SIXTH_DETAIL as RunExplanationStepDetails`
 * defeats every fixture above, exactly as ADR-0049 D-H records for the capability
 * fixtures, and the same guards refuse the cast itself.
 */
describe('C11: the type-level proofs are executed by pnpm typecheck, and named here', () => {
  it('holds the executor set and the disposition set closed', () => {
    // The fixtures above are the assertions. These lines keep them from being
    // deleted as unused, and check the one thing a type cannot: the values.
    expect(Object.keys(dispositionsAreTotal).sort()).toEqual(
      ['agent', 'check', 'command', 'delegation', 'inference', 'publish'].sort(),
    );
    expect(sixthKindHasNoDisposition).toBe(CONTINUATION_OF);
    expect(noSixthDisposition).toBe('deferred');
    expect(typeof renderingIsClosed).toBe('function');
    expect(typeof declaredVariantRenders).toBe('function');
  });
});
