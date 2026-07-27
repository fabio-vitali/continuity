import { describe, expect, it } from 'vitest';

import { EXIT_MACHINERY, EXIT_NOT_VERIFIED, EXIT_VERIFIED, runnerExitCode } from './exit-codes.mjs';

/**
 * The opt-in runner's exit-code contract (ADR-0020 D-C), proven hermetically:
 * 0 — machinery held and the Case is verified; 1 — refusal or machinery
 * deviation (the boundary, never the verdict); 2 — machinery held and the Run
 * produced an honest verdict that is not verified. The mapping is a pure
 * function in an import-safe module beside the runner; the runner imports it.
 */
describe('the opt-in runner’s documented exit-code contract', () => {
  it('exits 0 only when the machinery held and the verdict is verified', () => {
    expect(runnerExitCode({ deviationCount: 0, verification: 'passed' })).toBe(EXIT_VERIFIED);
  });

  it('exits 2 on an honest non-verified verdict — a blocked Case is a valid demonstration', () => {
    expect(runnerExitCode({ deviationCount: 0, verification: 'failed' })).toBe(EXIT_NOT_VERIFIED);
  });

  it('exits 1 on any machinery deviation, whatever the verdict says', () => {
    expect(runnerExitCode({ deviationCount: 1, verification: 'passed' })).toBe(EXIT_MACHINERY);
    expect(runnerExitCode({ deviationCount: 3, verification: 'failed' })).toBe(EXIT_MACHINERY);
  });

  it('a run that produced no verdict at all arrives with a deviation counted, and exits 1', () => {
    // The runner's own machinery check ("the Run produced a verdict rather
    // than failing to run") guarantees deviationCount > 0 whenever the
    // the verification is missing; the mapping honours that invariant.
    expect(runnerExitCode({ deviationCount: 1, verification: undefined })).toBe(EXIT_MACHINERY);
  });

  it('the three values are distinct and documented: 0, 1, 2', () => {
    expect(EXIT_VERIFIED).toBe(0);
    expect(EXIT_MACHINERY).toBe(1);
    expect(EXIT_NOT_VERIFIED).toBe(2);
  });
});
