import type { CommandSpec, ModelCatalog, ModelSelection } from '@continuity/contracts/runtime';

import { UsageError } from '../errors.js';

/**
 * **What a reviewed worker declaration resolves to, and what refuses it**
 * (ADR-0058 D-B, D-D).
 *
 * A binding may declare a model **tier** and an effort. This module is the one
 * place that declaration is judged against the shipped Model Catalog and turned
 * into the concrete value the runner supplies, and it is deliberately small:
 * everything else about the declaration is shape, which the scanner judges, or
 * placement, which the Procedure compiler judges.
 *
 * **The entry is read for exactly two things.** Its **identity**, which is what
 * a human reviewed — a catalog id names a tier, not a generation (ADR-0017 D1) —
 * and its **`answered_via.wire_model_id`**, which is the only value a consumer's
 * own CLI can use. It is **not** read for its channel: a channel says how an
 * *inference step* is answered, and a delegated worker answers no inference
 * step. `development-loop.md` §"Choosing the model and effort" already uses
 * catalog ids as pure tier names for sessions nobody bills to an API account;
 * this is the same reading, applied by code.
 *
 * **Nothing here enforces anything.** Continuity spawns the consumer's own
 * declared command and is never the caller of the model. What this module
 * produces is a value the runner puts in an environment, and the consumer's
 * script decides whether to read it at all.
 */

/** What the runner supplies, and what the record then carries verbatim. */
export interface RequestedWorkerModel {
  /** The tier a human reviewed and accepted. */
  readonly catalogId: string;
  readonly effort: ModelSelection['effort'];
  /** The concrete model id, resolved from the tier at the moment of the invocation. */
  readonly wireModelId: string;
}

/**
 * Resolve one binding's declaration, or refuse it by name.
 *
 * Three refusals live here, and each needs the catalog — which is why none of
 * them is the scanner's (ADR-0058 D-D): an id the shipped catalog does not
 * list, an effort the entry does not support, and an entry that resolves to no
 * concrete model at all. The third is stated as the rule rather than as the two
 * ids it happens to name today, so a future entry inherits it.
 */
export function resolveWorkerModel(
  binding: string,
  spec: CommandSpec,
  catalog: ModelCatalog,
  consequence: string,
): RequestedWorkerModel | null {
  const declared = spec.workerModel;
  if (!declared) return null;

  const { catalogId, effort } = declared.selection;
  const entry = catalog.models.find((model) => model.id === catalogId);
  if (!entry) {
    throw new UsageError(
      `The bound command "${binding}" declares worker model ${catalogId}, which this version's ` +
        `Model Catalog does not list, ${consequence}. ` +
        `Available: ${catalog.models.map((model) => model.id).join(', ')}.`,
    );
  }
  if (!entry.supportedEfforts.includes(effort)) {
    throw new UsageError(
      `The bound command "${binding}" asks ${entry.id} for "${effort}" effort, which the catalog ` +
        `does not list for it, ${consequence}. Supported: ${entry.supportedEfforts.join(', ')}.`,
    );
  }

  // **Asked for by presence, never by channel.** The schema ties
  // `wire_model_id` to the channel, so the generated type is a union; this asks
  // whether the entry carries a concrete model, which is the one thing a worker
  // declaration needs, and never which channel it is — a channel says how an
  // inference step would be answered, and a delegated worker answers none
  // (D-B). Read the discriminant here and the core would be branching on how a
  // model is billed in order to decide what to hand a process.
  const wireModelId =
    entry.answeredVia !== undefined && 'wireModelId' in entry.answeredVia
      ? entry.answeredVia.wireModelId
      : undefined;
  if (wireModelId === undefined || wireModelId.length === 0) {
    throw new UsageError(
      `The bound command "${binding}" declares worker model ${entry.id}, which declares no ` +
        `concrete model, ${consequence}. A worker declaration is supplied to a process as a ` +
        'value, so an entry that resolves to nothing leaves nothing to supply. Entries that ' +
        'declare no model of their own describe how an inference step is answered — a recorded ' +
        'answer, or an external agent supplying its own — and a delegated worker answers no ' +
        'inference step.',
    );
  }

  return { catalogId, effort, wireModelId };
}

/**
 * Every binding's declaration, resolved once, keyed by binding name.
 *
 * Called where the Profile is proposed and accepted, and again where a Run
 * resolves its bindings — the same two-place pattern the `worker_ref` refusals
 * use, and for the same reason: a later Profile version, or a later build's
 * catalog, may have moved underneath what a Procedure still names.
 */
export function resolveWorkerModels(
  commands: Readonly<Record<string, CommandSpec>>,
  catalog: ModelCatalog,
  consequence: string,
): ReadonlyMap<string, RequestedWorkerModel> {
  const resolved = new Map<string, RequestedWorkerModel>();
  for (const [binding, spec] of Object.entries(commands)) {
    const requested = resolveWorkerModel(binding, spec, catalog, consequence);
    if (requested) resolved.set(binding, requested);
  }
  return resolved;
}
