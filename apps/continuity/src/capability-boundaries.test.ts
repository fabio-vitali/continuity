import { describe, expect, it } from 'vitest';

import type { ApplicationPorts } from '@continuity/core';

import type { StudioServerSession } from './studio-server.js';

/**
 * **The served surface's own half of `C10`** (ADR-0049).
 *
 * Guard 16 says this module "reaches nothing that publishes", and holds it with
 * an import allowlist. What the allowlist could never say is what the surface
 * may *do* with the ports it is handed: `StudioServerSession.ports` was
 * `ApplicationPorts`, so the request handler could push a candidate branch
 * without importing anything at all.
 *
 * **Corrected in increment 40** (ADR-0063 D-8.7). This quoted the guard's
 * increment-25 wording — _"reaches nothing that runs, publishes, or accepts an
 * artefact"_ — **two narrowings out of date**, in the present tense: the
 * artefact acceptances entered in increment 32 and Run start in increment 34,
 * each narrowing the guard's own claim as the admission. A quotation of a live
 * claim is a copy like any other, and nothing related this one to its source.
 *
 * It lives here rather than in `packages/core` because the claim is about this
 * app's own session object, and `tsc -p apps/continuity/tsconfig.json` is what
 * executes it. The rules are `capability-boundaries.test.ts`'s in `core`: point
 * at the live declaration, keep a positive control beside every negative, and
 * put the erroring expression on one line.
 */

/** What one request's session is handed, read off the live declaration. */
type ServedSurface = StudioServerSession['ports'];

function servedReach(ports: ServedSurface): string {
  // @ts-expect-error - C10: the served surface cannot push a candidate branch
  void ports.publication.pushCandidate;
  // @ts-expect-error - C10: the served surface cannot open a pull request
  void ports.publication.openPullRequest;
  // The run capability joined the surface in increment 34 (ADR-0057 D-C):
  // a page-started Run may run commands and invoke a model, because a
  // reviewed Procedure and a recorded acceptance authorized exactly that work
  // before the click. Two positive controls now, where until increment 34
  // each was a negative fixture — the same conversion the scanner's line
  // records below.
  void ports.commands.run;
  void ports.models.invoke;
  // @ts-expect-error - C10: the served surface reads no tracker
  void ports.tracker;
  // @ts-expect-error - C10: the served surface accepts no submitted answer
  void ports.submissions;
  // The scanner joined the read surface in increment 32 (ADR-0055 D-D clause
  // 1): the pending Profile proposal is derived by the same deterministic
  // rescan the CLI previews. A scan is a reading, and the port has no write —
  // so this line is a positive control now, where until increment 32 it was a
  // negative fixture.
  void ports.scanner.scan;
  // The positive control: the acts this surface may send need the target a
  // grant names, the record it renders needs the ledger, and the proposals it
  // echoes need the committed-artefact listings.
  return typeof ports.publication.resolveTarget === 'function' &&
    typeof ports.ledger.read === 'function' &&
    typeof ports.artifacts.listProcedures === 'function'
    ? 'reads'
    : 'unreachable';
}

/** Getting the aggregate back requires a cast, which guard 16 refuses. */
function widenServed(ports: ServedSurface): ApplicationPorts {
  // @ts-expect-error - C10: a narrowed surface does not widen back without a cast
  return ports;
}

/** The direction that keeps working: one composed object, no cast at the call site. */
function narrowsFromTheAggregate(ports: ApplicationPorts): ServedSurface {
  return ports;
}

describe('C10: the served surface reaches what its type says', () => {
  it('states the negative fixtures the type checker executes', () => {
    expect([servedReach, widenServed, narrowsFromTheAggregate].map((f) => typeof f)).toEqual([
      'function',
      'function',
      'function',
    ]);
  });
});
