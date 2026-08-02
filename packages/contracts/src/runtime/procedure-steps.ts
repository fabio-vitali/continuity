/**
 * The frozen executor alias, in one predicate (ADR-0041 D-H).
 *
 * `agent` is the name the executor kind was born with. Increment 16 renamed it
 * to `inference` and **froze the old spelling as an alias** (ADR-0024 D-E): the
 * Procedure schema still admits both so that one digest-pinned artifact keeps
 * loading, and the two are dispatched identically.
 *
 * Five call sites spelled `executor === 'inference' || executor === 'agent'` by
 * hand, so a sixth was one forgotten disjunct away from dispatching an `agent`
 * step as an unknown executor. There is one spelling now, and it is a type
 * guard, so a caller keeps the narrowing the hand-written comparison gave it.
 *
 * **This is about a Procedure *definition* step.** A step read back off the
 * **record** never carries `agent`: the projection upcasts it to `inference` on
 * the way in, so a recorded step's executor is always the current spelling.
 */

/** Both spellings the Procedure schema admits for one executor kind. */
export const INFERENCE_EXECUTORS: readonly string[] = ['inference', 'agent'];

/** Whether a declared Procedure step is the inference executor, under either spelling. */
export function isInferenceStep<Step extends { readonly executor: string }>(
  step: Step,
): step is Extract<Step, { executor: 'inference' | 'agent' }> {
  return step.executor === 'inference' || step.executor === 'agent';
}
