import type { CheckEvaluatorPort } from '@continuity/core';

import changeMatchesDeclaredScopeCheck from '../procedures/official/change-matches-declared-scope.1.0.0.check.json' with { type: 'json' };
import citationsAreGroundedCheck from '../procedures/official/citations-are-grounded.1.0.0.check.json' with { type: 'json' };
import declaredCommandSucceedsCheck from '../procedures/official/declared-command-succeeds.1.0.0.check.json' with { type: 'json' };
import declaredTestPassesCheck from '../procedures/official/declared-test-passes.1.0.0.check.json' with { type: 'json' };

import { ChangeMatchesDeclaredScopeCheck } from './change-scope-check.js';
import { CitationsAreGroundedCheck } from './citations-are-grounded-check.js';
import { DeclaredCommandSucceedsCheck } from './declared-command-check.js';
import { DeclaredTestPassesCheck } from './declared-test-check.js';

/**
 * **The product-owned Checks, in one list** (ADR-0051 D-D).
 *
 * A Check is two things that must arrive together: a versioned **definition** a
 * Case names and a human reviews, and the **evaluator** that judges it. Until
 * `C12` those lived in two unrelated arrays — the documents in `definitions.ts`,
 * the evaluators in `check-evaluators.ts` — keyed by the same identities and
 * related by nothing at all.
 *
 * That split had a consequence beyond tidiness. A definition shipped without its
 * evaluator resolved at acceptance, compiled, passed the Case's declared-Check
 * assertion, and only then threw from inside the `check` arm — **after
 * `run.started`**, on a path with no `catch`, leaving a Run with no recorded
 * outcome until a later sweep called it `interrupted`. That is the defect class
 * ADR-0045 D-F closed everywhere a single registry could reach.
 *
 * One row carries both halves, so the two cannot come apart: a row missing
 * either fails to compile, and `pnpm typecheck` executes that assertion
 * (`official-checks.test.ts`).
 *
 * **This is a closed list, not a plugin bus.** Adding a Check means shipping a
 * definition and an evaluator together, in this file, in a release — and a Case
 * may only name a Check this build resolves. Nothing registers at runtime and
 * nothing is discovered from disk.
 */
export interface OfficialCheck {
  /** The shipped definition document, exactly as its file contains it. */
  readonly document: unknown;
  /** The code that judges it. A definition ships with its evaluator or not at all. */
  readonly evaluator: CheckEvaluatorPort;
}

/**
 * The order is the order `catalogue()` reports and `--help` reads: the two that
 * judge a command's report, the one that judges an agent's answer, and the one
 * that judges a delegated change (ADR-0035 D-D).
 */
export const OFFICIAL_CHECKS: readonly OfficialCheck[] = [
  { document: declaredTestPassesCheck, evaluator: new DeclaredTestPassesCheck() },
  { document: declaredCommandSucceedsCheck, evaluator: new DeclaredCommandSucceedsCheck() },
  { document: citationsAreGroundedCheck, evaluator: new CitationsAreGroundedCheck() },
  { document: changeMatchesDeclaredScopeCheck, evaluator: new ChangeMatchesDeclaredScopeCheck() },
];
