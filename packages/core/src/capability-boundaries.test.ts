import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, type openCaseCommand } from './application/cases.js';
import { type acceptProfileProposal } from './application/onboarding.js';
import { type acceptProjectProcedure } from './application/procedures.js';
import { actOnPublication } from './application/publication-act.js';
import type { PublicationIdentity, PullRequestText } from './application/publication-act.js';
import type { ReadSession } from './application/read-session.js';
import {
  type runCheckStep,
  type startRunCommand,
  type runCommandStep,
  type runDelegationStep,
  type runInferenceStep,
  type runPublishStep,
} from './application/runs.js';
import {
  type readStudioCaseAct,
  type readStudioProposals,
  type readStudioRunStart,
  type readStudioSnapshot,
} from './application/studio.js';
import { type pollTracker } from './application/tracker.js';
import type { StudioSurfacePorts } from './capabilities.js';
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

/**
 * The ports the Case acceptance is handed — one of the served surface's seven
 * acts, and the one this file's publish fixtures below are about.
 *
 * **Corrected in increment 40** (ADR-0063 D-8.4): this read "the served
 * surface's one act", which was true when it was written and stopped being true
 * at increment 32.
 */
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

/**
 * **The document build observes the run lock and can never take or clear one**
 * (ADR-0062 D-6).
 *
 * Increment 39 gave the page one fact from outside the record: whether a
 * process held this project's run lock at the moment the document was produced.
 * The bound is the `Pick` on the sources parameter — `inspect` and nothing
 * else — so a page that tried to acquire the lock, or to reclaim a dead one and
 * thereby sweep a Run, does not compile. `reclaimIfStale` is the sharper of the
 * two: it is what a bystander command uses **before** recording a Run
 * interrupted, and a read that could call it would be a read with a write's
 * consequences.
 */
function studioReadLockReach(ports: StudioReadSurface): string {
  // @ts-expect-error - increment 39: a document build cannot take the run lock
  void ports.runLock.acquire;
  // @ts-expect-error - increment 39: a document build cannot reclaim a dead run lock
  void ports.runLock.reclaimIfStale;
  // The positive control: the one reading the page's observation is.
  return typeof ports.runLock.inspect;
}

/**
 * **And the act preflights hold no lock port at all**, which is the other half
 * of the same claim (ADR-0062 D-6).
 *
 * `readStudioCaseAct` and `readStudioRunStart` decide whether an act may
 * proceed. They take `QueryPorts`, which has no lock member, so the surfaces
 * that judge an act are structurally unable to observe process liveness — and
 * a session that widened one of them to reach the lock would take a fixture
 * down with it.
 *
 * **Corrected in increment 40** (ADR-0063 D-8.6). This comment said "the **two**
 * act preflights" and compiled **one**: `readStudioRunStart` was covered only by
 * the incidental fact that its parameter is spelled `QueryPorts` too, so
 * widening that one alone took nothing down. ADR-0062 D-6's stronger sentence —
 * _"**Every** surface that decides whether an act may proceed is structurally
 * unable to observe process liveness"_ — was true and proved for two of three.
 * Each preflight now has its own fixture, pointed at its own live signature, so
 * the proof follows a declaration rather than a spelling.
 */
function caseActPreflightHoldsNoLock(ports: Parameters<typeof readStudioCaseAct>[0]): string {
  // @ts-expect-error - increment 39: an act preflight carries no lock port
  void ports.runLock;
  // The positive control: the replayed record every preflight answers from.
  return typeof ports.ledger.replay;
}

/** The third preflight, compiled in increment 40 rather than assumed (ADR-0063 D-8.6). */
function runStartPreflightHoldsNoLock(ports: Parameters<typeof readStudioRunStart>[0]): string {
  // @ts-expect-error - increment 40: the Run-start preflight carries no lock port
  void ports.runLock;
  return typeof ports.ledger.replay;
}

/**
 * **And the third preflight, which is the one this nearly got wrong.**
 *
 * `readStudioProposals` is the served endpoints' proposal preflight, and it
 * takes the artefact sources the document build also takes. Giving the run lock
 * to that **shared** type would have handed it to this surface as a side effect
 * of a decision about a different one — a widening nobody would have written
 * down and no fixture would have caught. `StudioDocumentSources` exists so the
 * document build can hold it and this cannot.
 */
function proposalPreflightHoldsNoLock(ports: Parameters<typeof readStudioProposals>[0]): string {
  // @ts-expect-error - increment 39: the proposal preflight carries no lock port
  void ports.runLock;
  // The positive control: the committed artefacts the derivations read.
  return typeof ports.artifacts.listCaseProposals;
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

// ------------------------- which of guard 13's clauses the compiler now holds --

/**
 * **Guard 13's four strings, one fixture each** (ADR-0049 D-H).
 *
 * The guard forbids `tracker.ts` from importing four modules. Three of those
 * refusals are now the compiler's as well, and each is refused **because of a
 * capability the poll does not hold** — which is what makes the guard redundant
 * rather than load-bearing for them. The fourth is different, and its comment
 * says how.
 *
 * The shape is assignability rather than a call, because a call long enough to
 * wrap puts the error on a line the directive above it does not cover.
 */
function pollCannotOpenACase(ports: PollSurface): void {
  // @ts-expect-error - C10: a poll resolves no Check definition, so it opens no Case
  const asCaseOpen: Parameters<typeof openCaseCommand>[0] = ports;
  void asCaseOpen;
}

function pollCannotStartARun(ports: PollSurface): void {
  // @ts-expect-error - C10: a poll holds none of what a Run executes with
  const asRunStart: Parameters<typeof startRunCommand>[0] = ports;
  void asRunStart;
}

function pollCannotAcceptAProcedure(ports: PollSurface): void {
  // @ts-expect-error - C10: a poll resolves no Check definition, so it accepts no Procedure
  const asProcedureAccept: Parameters<typeof acceptProjectProcedure>[0] = ports;
  void asProcedureAccept;
}

/**
 * **The fourth string, and the one that has now been both things — which is
 * the honest way to say what a capability type can and cannot hold.**
 *
 * Until increment 32 this was a negative fixture with a caveat: the refusal
 * came from `acceptProfileProposal` declaring `ApplicationPorts` — a
 * declaration wider than its need — and the fixture's own comment said that
 * the day somebody narrowed it, the directive would report itself unused and
 * **guard 13's `./onboarding.js` clause would become the only thing holding
 * the property**. Increment 32 narrowed it (ADR-0055 gave the acceptance a
 * second surface, and a command with two callers is typed by what it does):
 * the poll structurally held `profiles`, `ids`, `digest` and one write
 * session, because it must read the accepted Profile and record a Signal — so
 * it compiled, deliberately, and guard 13 was the boundary, exactly as `C10`
 * filed it (ADR-0049 D-H).
 *
 * **Increment 35 turned it back into a negative, and not by widening a
 * declaration.** Accepting a Profile now needs the shipped Model Catalog,
 * because a binding may declare a model tier and an id this build does not
 * ship must refuse at the moment the declaration becomes authority (ADR-0058
 * D-D). `ProfileAcceptPorts` therefore holds `definitions`, and a poll holds
 * none — so the compiler refuses this again, and guard 13's clause has
 * stopped being the only thing holding the property.
 *
 * The general point survives, because `C10`'s finding was right and this does
 * not overturn it: a type separates two commands **exactly when their port
 * needs differ**, and what changed here is not the type's power but the
 * command's need. Guard 13's clause stays where it is — it is what would hold
 * the property if the need ever narrowed again.
 */
function pollCannotAcceptAProfile(ports: PollSurface): void {
  // @ts-expect-error - increment 35: a poll resolves no Model Catalog, so it accepts no Profile
  const asProfileAccept: Parameters<typeof acceptProfileProposal>[0] = ports;
  void asProfileAccept;
}

// ------------------------- which of guard 16's clauses the compiler now holds --

/**
 * **The served surface's allowlist, judged the same way** (ADR-0049 D-H).
 *
 * `StudioSurfacePorts` is one composed read and the seven acts the record may
 * propose (ADR-0055 D-C, ADR-0056 D-B, ADR-0057 D-C), so a **publishing** Run,
 * a poll and a publication are refused by capability. What the type does **not**
 * refuse is a command that needs only the ports the surface legitimately holds —
 * recording a Signal needs a write session and nothing else, which is why its
 * admission in increment 33 changed no type — and that stays guard 16's
 * allowlist's own work: the allowlist is what admitted `submitSignal`, and it is
 * what refuses the next command of that shape.
 *
 * **Corrected in increment 40** (ADR-0063 D-8.4). This said "the six acts" and
 * "a Run", and Run start landed as the seventh act in increment 34: the surface
 * holds the run capability, and what the type refuses is the publication member
 * a publishing Run needs.
 */
type ServedSurface = StudioSurfacePorts;

/**
 * **Renamed and re-reasoned in increment 40, and the old reason had been false
 * since increment 34** (ADR-0063 D-8.5, from the wide look's F4).
 *
 * It was called `servedCannotStartARun`, and its reason read _"a page holds none
 * of what a Run executes with"_. `StudioSurfacePorts` has included
 * `ServedRunPorts = Omit<RunStartPorts, 'publication'>` since increment 34, so
 * the page holds **every member a Run executes with**. The reason was false by
 * type algebra, not by interpretation.
 *
 * **What it actually proves is worth proving**, and it is ADR-0057 D-C's real
 * bound: the page's `publication` is `Pick<PublicationPort, 'resolveTarget'>` —
 * one read — while `RunStartPorts` wants the whole port, so what does not
 * compile is starting a Run **that would publish**. The compiler says exactly
 * that when the directive is removed: _`Pick<PublicationPort, "resolveTarget">`
 * is missing the following properties from type `PublicationPort`:
 * `assertPublishCredential`, `remoteRefSha`, …_
 *
 * **It bites on the same member as `servedCannotPublish` below**, and the record
 * says so rather than letting two fixtures read as independent boundaries where
 * there is one mechanism. `servedCannotPoll`, by contrast, is genuinely its own:
 * `tracker` is **absent**, not narrowed.
 *
 * The general lesson is F4's and it is not about this fixture: **a
 * `@ts-expect-error` whose error changes cause is invisible to every instrument
 * this repository has.** The typecheck stayed green, the fixture count never
 * moved, no guard reads comments, and increment 34 revisited this very file —
 * correctly converting the two directives that **stopped** erroring, and unable
 * to see the one that **kept erroring for a new reason**.
 */
function servedCannotStartAPublishingRun(ports: ServedSurface): void {
  // @ts-expect-error - increment 40: a page holds one publication read, and a Run's own is the whole port
  const asRunStart: Parameters<typeof startRunCommand>[0] = ports;
  void asRunStart;
}

function servedCannotPoll(ports: ServedSurface): void {
  // @ts-expect-error - C10: a page reads no tracker
  const asPoll: Parameters<typeof pollTracker>[0] = ports;
  void asPoll;
}

function servedCannotPublish(ports: ServedSurface): void {
  // @ts-expect-error - C10: a page holds one publication read and neither write
  const asPublication: Parameters<typeof actOnPublication>[0] = ports;
  void asPublication;
}

/**
 * **This compiles, and since increment 32 that is no longer a gap the
 * allowlist defends — it is the capability the surface uses.** Until then this
 * fixture said: nothing in the type system keeps `studio-server.ts` from
 * opening a Case, and guard 16's import allowlist is the whole of what does.
 * Case opening then entered on the owner's recorded decision (ADR-0055 D-C),
 * `openCaseFromProposal` joined the allowlist deliberately, and the compiling
 * line stopped being a warning and became the admission's own positive
 * control.
 */
function servedCouldOpenACase(ports: ServedSurface): Parameters<typeof openCaseCommand>[0] {
  return ports;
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

  it('lets a document build inspect the run lock, and all three preflights replay', () => {
    expect(studioReadLockReach(ports)).toBe('function');
    expect(caseActPreflightHoldsNoLock(ports)).toBe('function');
    expect(runStartPreflightHoldsNoLock(ports)).toBe('function');
    expect(proposalPreflightHoldsNoLock(ports)).toBe('function');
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
    const fixtures = [
      pollAcceptsCase,
      studioPublishes,
      pollCannotOpenACase,
      pollCannotStartARun,
      pollCannotAcceptAProcedure,
      pollCannotAcceptAProfile,
      servedCannotStartAPublishingRun,
      servedCannotPoll,
      servedCannotPublish,
      servedCouldOpenACase,
      widenPoll,
      widenStudio,
      widenCommandStep,
      widenSession,
    ];
    expect(fixtures.every((fixture) => typeof fixture === 'function')).toBe(true);
    expect(fixtures).toHaveLength(14);
  });
});
