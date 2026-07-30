#!/usr/bin/env node
// The declarative scenario engine (ADR-0040 D-B).
//
// One engine drives a scenario declaration in one of two output modes —
// `assert` for the consumer test, `narrate` for the demo — and returns one
// Observation.
//
// **It judges nothing.** It is handed no `check` and no `expect` function, it
// returns no verdict, and it compares nothing to an expectation. Verdict logic
// belongs to the ladder that owns it (ADR-0040 D-C), and that separation is
// what keeps the demo an independent check on the consumer test rather than a
// second reading of the same oracle.

/** The two output modes a scenario may be driven in. */
export const MODES = ['assert', 'narrate'];

export function driveScenario() {
  throw new Error(
    'the scenario engine does not drive anything yet: ADR-0040 D-B is designed and not implemented',
  );
}
