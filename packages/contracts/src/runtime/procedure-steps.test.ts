import { describe, expect, it } from 'vitest';

import { INFERENCE_EXECUTORS, isInferenceStep } from './procedure-steps.js';

/**
 * The frozen alias, decided in one place (ADR-0041 D-H).
 *
 * Five sites spelled this comparison by hand. The risk was never that one of
 * them was wrong today — it is that a sixth site would be written with one
 * disjunct, and an `agent` step would be dispatched as an unknown executor by
 * exactly one code path.
 */
describe('the inference executor, under either spelling', () => {
  it('recognises both spellings and nothing else', () => {
    expect(isInferenceStep({ executor: 'inference' })).toBe(true);
    expect(isInferenceStep({ executor: 'agent' })).toBe(true);
    for (const executor of ['command', 'check', 'delegation', 'publish', 'inferences', '']) {
      expect(isInferenceStep({ executor }), executor).toBe(false);
    }
  });

  it('names the same two spellings the Procedure schema admits', () => {
    expect([...INFERENCE_EXECUTORS]).toEqual(['inference', 'agent']);
  });

  it('narrows a discriminated step union for its caller', () => {
    const steps: (
      { executor: 'command'; argv: string[] } | { executor: 'agent'; model: string }
    )[] = [
      { executor: 'command', argv: ['pnpm', 'test'] },
      { executor: 'agent', model: 'catalog:tier-2' },
    ];
    const models = steps.filter(isInferenceStep).map((step) => step.model);
    expect(models).toEqual(['catalog:tier-2']);
  });
});
