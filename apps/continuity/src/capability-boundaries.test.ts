import { describe, expect, it } from 'vitest';

import type { ApplicationPorts } from '@continuity/core';

import type { StudioServerSession } from './studio-server.js';

/**
 * **The served surface's own half of `C10`** (ADR-0049).
 *
 * Guard 16 says this module "reaches nothing that runs, publishes, or accepts
 * an artefact", and holds it with an import allowlist. What the allowlist could
 * never say is what the surface may *do* with the ports it is handed:
 * `StudioServerSession.ports` was `ApplicationPorts`, so the request handler
 * could push a candidate branch without importing anything at all.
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
  // @ts-expect-error - C10: the served surface runs no command
  void ports.commands;
  // @ts-expect-error - C10: the served surface reads no tracker
  void ports.tracker;
  // @ts-expect-error - C10: the served surface invokes no model
  void ports.models;
  // @ts-expect-error - C10: the served surface accepts no submitted answer
  void ports.submissions;
  // @ts-expect-error - C10: the served surface scans no project
  void ports.scanner;
  // The positive control: the one act this surface may send needs the target a
  // grant names, and the record it renders needs the ledger.
  return typeof ports.publication.resolveTarget === 'function' &&
    typeof ports.ledger.read === 'function'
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
