/**
 * Portable state and local evidence. Everything here writes inside
 * `.continuity/` and nowhere else; `paths.ts` is the single place that derives
 * a writable location, which is what makes Observe mode reviewable rather than
 * merely asserted.
 */
export {
  FileDiagnosticsStore,
  NoDiagnosticsStore,
  type RetainedSpanRecord,
} from './diagnostics.js';
export { ContentAddressedEvidenceStore, Sha256Digest } from './evidence.js';
export { createIdGenerator, FixedClock, newIdempotencyKey, SystemClock } from './identity.js';
export {
  JsonlLedger,
  LEDGER_FORMAT,
  ledgerHeaderLine,
  ledgerTransitionLine,
  parseLedgerHeader,
  type JsonlLedgerOptions,
  type LedgerConversionProvenance,
} from './ledger.js';
export {
  FileLock,
  runLockHeldMessage,
  writerLockHeldMessage,
  type FileLockOptions,
} from './lock.js';
export {
  CONTINUITY_GITIGNORE,
  continuityPaths,
  projectBriefFile,
  projectProcedureFile,
  type ContinuityPaths,
} from './paths.js';
export { JsonProfileStore } from './profile.js';
export {
  initializeWorkspace,
  listConsumerFiles,
  readConsumerFile,
  writeConsumerFile,
  type WorkspaceInitialization,
} from './workspace.js';
