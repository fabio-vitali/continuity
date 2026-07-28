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
 * What authority a Run carries beyond the mode. It is deliberately one boolean
 * about one effect: a standing Profile-level permission to mutate would be the
 * ambient-authority model §6 explicitly refuses.
 */
export interface RunAuthority {
  /**
   * The authorizing Case Decision carries a `publish:` grant naming the
   * container this repository resolves to (ADR-0029 D-B).
   */
  readonly publishGranted: boolean;
}

/**
 * Observe mode's engine-side half: no Run whose Procedure declares a mutation
 * may start — **with exactly one exception**, and only one (ADR-0029 D-J).
 *
 * A `mutating` Procedure may run in observe mode when its only declared mutation
 * is the publish step **and** the authorizing Decision carries the grant. That
 * is not a widening of the mode: the effect was named in words, before the Run,
 * in a Decision a human recorded, which is where invariant 2 and the operating
 * contract put the human floor. Everything else `mutating: true` could mean stays
 * refused, and `mode-forbids-mutation` is otherwise unchanged.
 *
 * Observe mode's promise, restated: **Continuity writes nothing outside its own
 * record and its own temporary workspace, except a candidate branch and a pull
 * request, in a Run whose Procedure declares that step and whose authorizing
 * Decision granted it in words.** The other half — that nothing else outside
 * `.continuity/` is written — is still asserted from outside, by the consumer
 * test, for every scenario that does not publish.
 */
export function assertProcedureAllowed(
  mode: ProjectMode,
  procedure: ProcedureDefinition,
  authority: RunAuthority = { publishGranted: false },
): void {
  if (!procedure.mutating) return;
  const identity = `${procedure.procedureId}@${procedure.version}`;
  if (mode === 'observe') {
    const publishes = procedure.steps.some((step) => step.executor === 'publish');
    if (publishes && authority.publishGranted) return;
    throw new DomainOutcomeError(
      publishes
        ? `Procedure ${identity} publishes a candidate branch and opens a pull request, and the ` +
            'Decision that authorises this Case does not grant it. The permission is recorded ' +
            'before the Run and names the effect in words: accept the Case again with ' +
            '`continuity case accept <case-id> --reason <code> --may-publish`.'
        : `Procedure ${identity} declares a mutation, which the reviewed Project Profile forbids ` +
            'in observe mode.',
      'mode-forbids-mutation',
      { procedure: identity, mode },
    );
  }
  throw new UsageError(
    `Mutating Procedures are not supported in this version (mode "${mode}").`,
    'other',
    { procedure: identity, mode },
  );
}
