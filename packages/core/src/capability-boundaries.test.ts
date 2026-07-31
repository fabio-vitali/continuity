import { describe, expect, it } from 'vitest';

import { acceptCaseCommand } from './application/cases.js';
import { actOnPublication } from './application/publication-act.js';
import type { PublicationIdentity, PullRequestText } from './application/publication-act.js';
import type { ReadSession } from './application/read-session.js';
import {
  type runCheckStep,
  type runCommandStep,
  type runDelegationStep,
  type runInferenceStep,
  type runPublishStep,
} from './application/runs.js';
import { type readStudioSnapshot } from './application/studio.js';
import { type pollTracker } from './application/tracker.js';
import type { ApplicationPorts } from './ports.js';
import { createTestPorts, TEST_ENVELOPE } from './test-doubles.js';

/**
 * **`C10`'s proofs: capability claims match type-level reachability** (ADR-0049).
 *
 * Review finding R5 is that three modules claim, in their own words, that a
 * capability they must not have is *structurally* absent, while each is handed
 * `ApplicationPorts` — which has every capability on it. The claim was held by
 * a string denylist and by nothing else.
 *
 * **A proof about compilation cannot be run by a test runner**, so it is stated
 * the way this repository already states one, at `procedure-compiler.test.ts`:
 * a `@ts-expect-error` directive **is** the assertion, and `pnpm typecheck` is
 * what executes it. It fails in both directions — take the property away and
 * the directive becomes unused, which TypeScript reports as an error of its own.
 *
 * **Three rules every fixture here follows.**
 *
 * 1. **It points at a live signature**, never at a type alias:
 *    `Parameters<typeof pollTracker>[0]`, `ReadSession['ports']`. Widening the
 *    real entry point back to the aggregate therefore breaks the fixture, which
 *    a fixture written against the alias would not.
 * 2. **Every negative has a positive control beside it** — the same expression
 *    against a capability the surface *does* hold, compiled and, where it can
 *    be, executed below. That is what stops a fixture from passing for the
 *    wrong reason: a renamed export, a mistyped member or a broken import takes
 *    the positive control down with it and `pnpm typecheck` goes red, rather
 *    than the negative quietly erroring for a reason nobody meant.
 * 3. **The erroring expression is one line.** `@ts-expect-error` suppresses the
 *    errors reported on the line that follows it and no others, so an argument
 *    on a continuation line would not be covered by it.
 *
 * **What no type can hold** is a cast: `ports as unknown as ApplicationPorts`
 * defeats every fixture in this file. The last group below proves that widening
 * requires one, and guards 13 and 16 are what refuse the cast itself
 * (ADR-0049 D-H).
 */

// --------------------------------------------------------------- the poll --

/** The ports `continuity poll` is handed, read off the live signature. */
type PollSurface = Parameters<typeof pollTracker>[0];

/**
 * **A poll attempts to accept a Case** — the program's first named fixture.
 *
 * `tracker.ts` says a poll "has no access to `openCaseCommand`,
 * `acceptCaseCommand`, or `startRunCommand`". Until `C10` that sentence was
 * about imports; this is the same sentence about capability.
 */
async function pollAcceptsCase(ports: PollSurface): Promise<unknown> {
  const input = { caseId: 'case-000000000001', reasonCode: 'reviewed-and-accepted' };
  // @ts-expect-error - C10: the poll's surface cannot satisfy `acceptCaseCommand`
  return await acceptCaseCommand(ports, TEST_ENVELOPE, input);
}

/** The same claim about the port rather than about the command, and its control. */
function pollReach(ports: PollSurface): string {
  // @ts-expect-error - C10: a poll holds no publication capability
  void ports.publication;
  // The positive control: the one port a poll exists to read.
  return typeof ports.tracker.observeOpenIssues;
}

// ------------------------------------------------------------- the Studio --

/** The ports the served surface's one act is handed. */
type StudioActSurface = Parameters<typeof acceptCaseCommand>[0];
/** The ports the Studio document is built from. */
type StudioReadSurface = Parameters<typeof readStudioSnapshot>[0];

declare const SOME_IDENTITY: PublicationIdentity;
declare const SOME_TEXT: PullRequestText;

/**
 * **Studio attempts to publish** — the program's second named fixture.
 *
 * Accepting a Case with `--may-publish` resolves the grant's target from the
 * repository's own remote, so this surface genuinely reads the publication
 * port. What it may not do is write through it.
 */
async function studioPublishes(ports: StudioActSurface): Promise<unknown> {
  // @ts-expect-error - C10: the served surface's publication capability is one read
  return await actOnPublication(ports, SOME_IDENTITY, '', SOME_TEXT);
}

/** The two halves of the same boundary: the read is held, the writes are not. */
async function studioActReach(ports: StudioActSurface): Promise<string> {
  // @ts-expect-error - C10: the served surface cannot push a candidate
  void ports.publication.pushCandidate;
  // @ts-expect-error - C10: the served surface cannot open a pull request
  void ports.publication.openPullRequest;
  // The positive control: a grant names where, and the where is resolved.
  return (await ports.publication.resolveTarget()).container;
}

/** A read that builds a page reaches no provider and runs no command. */
function studioReadReach(ports: StudioReadSurface): string {
  // @ts-expect-error - C10: a Studio read holds no publication capability
  void ports.publication;
  // @ts-expect-error - C10: a Studio read holds no command runner
  void ports.commands;
  // The positive control: the definitions a rendered Run's executors come from.
  return typeof ports.definitions.loadProcedure;
}

// ---------------------------------------------------------- the executors --

/**
 * **A non-publication executor requests provider credentials** — the program's
 * third named fixture, once per executor that is not `publish`.
 */
function commandStepReach(ports: Parameters<typeof runCommandStep>[0]): string {
  // @ts-expect-error - C10: a command step holds no provider credential
  ports.publication.assertPublishCredential();
  return typeof ports.commands.run;
}

function delegationStepReach(ports: Parameters<typeof runDelegationStep>[0]): string {
  // @ts-expect-error - C10: a delegation step holds no provider credential
  ports.publication.assertPublishCredential();
  return typeof ports.workspace.create;
}

function inferenceStepReach(ports: Parameters<typeof runInferenceStep>[0]): string {
  // @ts-expect-error - C10: an inference step holds no provider credential
  ports.publication.assertPublishCredential();
  return typeof ports.models.invoke;
}

function checkStepReach(ports: Parameters<typeof runCheckStep>[0]): string {
  // @ts-expect-error - C10: a check step holds no provider credential
  ports.publication.assertPublishCredential();
  return typeof ports.checks.evaluate;
}

/**
 * The publish step is the one that does hold it — and holds nothing else it
 * does not need. Its positive control is the credential itself; its negatives
 * are the capabilities the other four arms have and it must not.
 */
function publishStepReach(ports: Parameters<typeof runPublishStep>[0]): string {
  // @ts-expect-error - C10: a publish step runs no command
  void ports.commands;
  // @ts-expect-error - C10: a publish step touches no workspace
  void ports.workspace;
  // @ts-expect-error - C10: a publish step invokes no model
  void ports.models;
  return typeof ports.publication.assertPublishCredential;
}

// ------------------------------------------------ the read session's ports --

/**
 * **`ReadSession` stops being a service locator** (ADR-0049 D-D).
 *
 * `C03` introduced the session so that one command reads one state; it carried
 * `ports: ApplicationPorts`, so every query that received a session received
 * the whole port surface with it. "A read appends no event and writes no file"
 * was proven behaviourally by `C04` and was never true structurally.
 */
function sessionReach(ports: ReadSession['ports']): string {
  // @ts-expect-error - C10: a read session carries no publication port
  void ports.publication;
  // @ts-expect-error - C10: a read session carries no command runner
  void ports.commands;
  // @ts-expect-error - C10: a read session carries no tracker
  void ports.tracker;
  // @ts-expect-error - C10: a read session takes no lock
  void ports.lock;
  return typeof ports.evidence.read;
}

// ------------------------------------ no widening, and therefore no locator --

/**
 * **The clause that stops every fixture above from being satisfied by a cast.**
 *
 * A narrowed surface does not widen back to the aggregate on its own: getting
 * the capability back requires writing `as unknown as ApplicationPorts`, which
 * is a thing a reviewer can see and a guard can refuse. No type can forbid the
 * cast; what a type can do is make it necessary, and these are what say it is.
 */
function widenPoll(ports: PollSurface): ApplicationPorts {
  // @ts-expect-error - C10: a narrowed surface does not widen back without a cast
  return ports;
}

function widenStudio(ports: StudioActSurface): ApplicationPorts {
  // @ts-expect-error - C10: a narrowed surface does not widen back without a cast
  return ports;
}

function widenCommandStep(ports: Parameters<typeof runCommandStep>[0]): ApplicationPorts {
  // @ts-expect-error - C10: a narrowed surface does not widen back without a cast
  return ports;
}

function widenSession(ports: ReadSession['ports']): ApplicationPorts {
  // @ts-expect-error - C10: a narrowed surface does not widen back without a cast
  return ports;
}

/**
 * The direction that must keep working, and it is the whole of the migration
 * cost: a composition root hands one constructed object to every entry point,
 * exactly as it does today, and no call site casts.
 */
function narrowsFromTheAggregate(ports: ApplicationPorts): readonly unknown[] {
  const poll: PollSurface = ports;
  const studioAct: StudioActSurface = ports;
  const studioRead: StudioReadSurface = ports;
  const session: ReadSession['ports'] = ports;
  const command: Parameters<typeof runCommandStep>[0] = ports;
  const delegation: Parameters<typeof runDelegationStep>[0] = ports;
  const inference: Parameters<typeof runInferenceStep>[0] = ports;
  const check: Parameters<typeof runCheckStep>[0] = ports;
  const publish: Parameters<typeof runPublishStep>[0] = ports;
  return [poll, studioAct, studioRead, session, command, delegation, inference, check, publish];
}

// ------------------------------------------------------ what runs at runtime --

describe('C10: capability claims match type-level reachability', () => {
  const ports = createTestPorts();

  it('lets the poll reach the tracker it exists to read', () => {
    expect(pollReach(ports)).toBe('function');
  });

  it('lets the served act resolve the target a grant names', async () => {
    expect(typeof (await studioActReach(ports))).toBe('string');
  });

  it('lets a Studio read load the definitions a page renders', () => {
    expect(studioReadReach(ports)).toBe('function');
  });

  it('gives each executor the port its own work needs', () => {
    expect(commandStepReach(ports)).toBe('function');
    expect(delegationStepReach(ports)).toBe('function');
    expect(inferenceStepReach(ports)).toBe('function');
    expect(checkStepReach(ports)).toBe('function');
    expect(publishStepReach(ports)).toBe('function');
  });

  it('lets a read session read evidence', () => {
    expect(sessionReach(ports)).toBe('function');
  });

  it('narrows from one constructed aggregate, with no cast at any call site', () => {
    expect(narrowsFromTheAggregate(ports)).toHaveLength(9);
  });

  it('states the negative fixtures the type checker executes', () => {
    // These exist to be compiled, not called: each carries a `@ts-expect-error`
    // that is the assertion. Naming them here is what keeps them from being
    // deleted as unused, and what makes the count visible.
    expect(
      [
        pollAcceptsCase,
        studioPublishes,
        widenPoll,
        widenStudio,
        widenCommandStep,
        widenSession,
      ].map((fixture) => typeof fixture),
    ).toEqual(['function', 'function', 'function', 'function', 'function', 'function']);
  });
});
