import type { ProcedureDefinition, ProjectMode } from '@continuity/contracts/runtime';

import { DomainOutcomeError, UsageError } from './errors.js';

/** The only mode this version implements. `guide` and `execute` are schema-valid, not supported. */
export const SUPPORTED_MODES: readonly ProjectMode[] = ['observe'];

/**
 * A profile may legitimately request a mode this version cannot honour. Failing
 * loudly is the point: silently degrading `execute` into `observe` would make
 * the reviewed binding a lie.
 */
export function assertModeSupported(mode: ProjectMode): void {
  if (SUPPORTED_MODES.includes(mode)) return;
  throw new UsageError(
    `Project Profile requests mode "${mode}", which is not supported in this version. ` +
      'Only "observe" is implemented; Continuity will not degrade a requested mode silently.',
    'other',
    { mode },
  );
}

/**
 * Observe mode's engine-side half: no Run whose Procedure declares a mutation
 * may start. The other half — that Continuity writes nothing outside
 * `.continuity/` — is asserted from outside, by the consumer test.
 */
export function assertProcedureAllowed(mode: ProjectMode, procedure: ProcedureDefinition): void {
  if (!procedure.mutating) return;
  if (mode === 'observe') {
    throw new DomainOutcomeError(
      `Procedure ${procedure.procedureId}@${procedure.version} declares a mutation, which ` +
        'the reviewed Project Profile forbids in observe mode.',
      'mode-forbids-mutation',
      { procedure: `${procedure.procedureId}@${procedure.version}`, mode },
    );
  }
  throw new UsageError(
    `Mutating Procedures are not supported in this version (mode "${mode}").`,
    'other',
    { procedure: `${procedure.procedureId}@${procedure.version}`, mode },
  );
}
