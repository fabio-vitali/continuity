import { createHash } from 'node:crypto';

import type { CheckDefinitionJson } from '@continuity/contracts/runtime';
import { assertRecord } from '@continuity/contracts/runtime';
import type { CheckEvaluatorPort } from '@continuity/core';
import { describe, expect, it } from 'vitest';

import { OfficialCheckEvaluators } from './check-evaluators.js';
import { OfficialDefinitionSource } from './definitions.js';
import { OFFICIAL_CHECKS, type OfficialCheck } from './official-checks.js';

/**
 * **`C12`'s registry proofs** (ADR-0051 D-D, D-E).
 *
 * At this session's baseline a product-owned Check lived in **two** unrelated
 * lists — the definition documents in `definitions.ts` and the evaluators in
 * `check-evaluators.ts` — keyed by the same identities and related by nothing.
 * A definition shipped without its evaluator resolved at acceptance, compiled,
 * passed `assertProcedureChecksAreDeclared`, and then threw from inside
 * `runCheckStep` **after `run.started`**, leaving a Run with no recorded
 * outcome. That is the defect class ADR-0045 D-F closed everywhere a single
 * registry could reach.
 *
 * One row now carries both halves, so the two cannot come apart.
 */

const sha256 = (input: string) => `sha256:${createHash('sha256').update(input).digest('hex')}`;

/** Each row's identity, read from the shipped document rather than retyped. */
function identityOf(check: OfficialCheck): { checkId: string; version: string } {
  const record = assertRecord<CheckDefinitionJson>('check-definition.schema.json', check.document);
  return { checkId: record.check_id, version: record.version };
}

// ------------------------------------------------- the type-level fixtures --

/**
 * **A Check definition cannot be registered without its evaluator**, and an
 * evaluator cannot be registered without its definition.
 *
 * Written the way `C10` established (ADR-0049): the `@ts-expect-error` directive
 * **is** the assertion, `pnpm typecheck` executes it, the erroring expression is
 * one line, and every negative has a positive control beside it. The fixtures
 * point at the live `OfficialCheck` declaration, never at a copy of it.
 */
// @ts-expect-error - C12: a definition with no evaluator is exactly what two unrelated registries allowed
const definitionWithoutEvaluator: OfficialCheck = { document: {} };

/** And the other direction: an evaluator no shipped definition names. */
// @ts-expect-error - C12: an evaluator with no definition is the same split, read from the other side
const evaluatorWithoutDefinition: OfficialCheck = { evaluator: {} as CheckEvaluatorPort };

/** The positive control: a row carrying both is the only row there is. */
const completeRow: OfficialCheck = { document: {}, evaluator: {} as CheckEvaluatorPort };

describe('the one product-owned Check registry', () => {
  it('states the negative fixtures the type checker executes', () => {
    // These exist to be compiled, not used: each carries a `@ts-expect-error`
    // that is the assertion. Naming them here is what keeps them from being
    // deleted as unused, and what makes the count visible.
    const fixtures = [definitionWithoutEvaluator, evaluatorWithoutDefinition, completeRow];
    expect(fixtures).toHaveLength(3);
    expect(completeRow.evaluator).toBeDefined();
    expect(completeRow.document).toBeDefined();
  });

  /**
   * Exhaustive over the closed registry: for **every** row, the definition
   * resolves through the definition source, the evaluator its row pairs it with
   * accepts it, and the catalogue reports it. Nothing here enumerates a Check by
   * name — the registry is the population.
   */
  it('pairs every shipped definition with the evaluator that implements it', async () => {
    const definitions = new OfficialDefinitionSource({ sha256 });
    const evaluators = new OfficialCheckEvaluators();
    const catalogued = definitions.catalogue().checks;

    expect(OFFICIAL_CHECKS.length).toBe(catalogued.length);
    expect(OFFICIAL_CHECKS.length).toBeGreaterThan(0);

    for (const check of OFFICIAL_CHECKS) {
      const { checkId, version } = identityOf(check);
      const resolved = await definitions.loadCheck(checkId, version);
      expect(resolved.definition.checkId).toBe(checkId);
      expect(catalogued).toContain(`${checkId}@${version}`);

      // Routing and pairing, judged by the two refusals that would say they
      // disagree: `No evaluator implements …` from the registry, and `This
      // evaluator implements X, not Y` from the evaluator's own self-check.
      // Anything else — a parameter refusal, or a verdict — means they agree.
      const failure = await evaluators
        .evaluate({
          definition: resolved.definition,
          params: {},
          report: '',
          reportTruncated: false,
        })
        .then(
          () => null,
          (error: unknown) => (error as Error).message,
        );
      if (failure !== null) {
        expect(failure).not.toMatch(/No evaluator implements/);
        expect(failure).not.toMatch(/This evaluator implements/);
      }
    }
  });
});
