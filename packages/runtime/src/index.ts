/**
 * The Procedure and Check runtime: two typed executors, the bounded TAP-subset
 * parser they rely on, and the product-owned definitions. Executors report
 * facts and effects; they never write lifecycle state around the Case Engine.
 */
export {
  ChildProcessCommandRunner,
  type ChildProcessCommandRunnerOptions,
} from './command-executor.js';
export { DeclaredTestPassesCheck, DECLARED_TEST_PASSES_ID } from './declared-test-check.js';
export { OfficialDefinitionSource, type OfficialDefinitionSourceOptions } from './definitions.js';
export {
  isParseableTap,
  parseTap,
  type TapAssertion,
  type TapPlan,
  type TapReport,
} from './tap.js';
