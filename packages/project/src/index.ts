/**
 * The deterministic project mapper: scan, sourced and confidence-rated Facts, a
 * proposed Project Profile.
 *
 * **Both halves of invariant 8 ship**, and this scanner is what a rescan runs.
 * A rescan proposes a diff against the accepted Profile and never rewrites it;
 * a superseding acceptance is what changes it, recorded as its own Decision
 * (increment 8, ADR-0016). This header said rescans and diffs were deferred for
 * twenty-two increments after they landed.
 */
export { CONTINUITY_CREDENTIAL_VARIABLES, DeterministicProjectScanner } from './scanner.js';
