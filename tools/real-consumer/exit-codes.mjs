// The opt-in runner's documented exit-code contract (ADR-0020 D-C).
//
// Three values, each meaning one thing:
//
//   0 — the machinery held AND the Case outcome is `verified`.
//   1 — a refusal or a machinery deviation: the boundary, never the verdict.
//       A run that produces no verdict at all is a machinery deviation, so a
//       missing outcome always arrives here with a deviation counted.
//   2 — the machinery held and the Run produced an honest verdict that is
//       not `verified` (a blocked Case). Exit 2 is NOT a failure of the
//       runner: the verdict is the record, and a blocked real Case is a
//       valid demonstration.
//
// The mapping lives here, import-safe, because the runner itself gates at
// import (it refuses before anything else runs) and so cannot be imported by
// a test. Invariant 6 is about never treating a consumer command's exit code
// as completion; it does not forbid the runner from *emitting* a documented
// status. Refusals and machinery deviations stay merged at 1 deliberately:
// both mean "the machinery did not complete cleanly".

export const EXIT_VERIFIED = 0;
export const EXIT_MACHINERY = 1;
export const EXIT_NOT_VERIFIED = 2;

/**
 * Map a completed run to the runner's documented exit status.
 *
 * The Run carries two facts since ADR-0024 D-C, and the exit contract reports
 * the one it has always been about: whether the declared Checks passed.
 *
 * @param {{ deviationCount: number, verification: string | undefined }} run
 * @returns {0 | 1 | 2}
 */
export function runnerExitCode({ deviationCount, verification }) {
  if (deviationCount > 0) return EXIT_MACHINERY;
  return verification === 'passed' ? EXIT_VERIFIED : EXIT_NOT_VERIFIED;
}
