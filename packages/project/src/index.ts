/**
 * The deterministic project mapper: scan, sourced and confidence-rated Facts, a
 * proposed Project Profile. Rescans and Project Profile diffs are deferred, so
 * only the accept branch of invariant 8 exists here.
 */
export { DeterministicProjectScanner } from './scanner.js';
