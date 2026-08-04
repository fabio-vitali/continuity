// The declarative scenarios both ladders drive (ADR-0040 D-B).
//
// A scenario is plain data: an identity, a fixture setup, an ordered drive of
// typed steps from the engine's closed set, the narration the demo reads, and
// the expectation **values** each ladder judges for itself.
//
// **There is no verdict in this file and there never may be.** No comparison, no
// assertion, no `expect`, no reason for one ladder's judgment to become the
// other's. Expected values are shared because a scenario means one thing; the
// judging is not, because two ladders that judge identically stop checking each
// other (ADR-0040 D-C).
//
// A step may carry `modes` to restrict it to one ladder. That is not a
// concession: the two ladders genuinely drive different things — the consumer
// test inspects and lists, the demo commits and corrects the fixture — and
// naming the difference here is what stopped it being buried in two
// hand-cloned functions.
import {
  AGENT_CASE,
  CASE,
  DELEGATION_BRIEF_PATH,
  DELEGATION_TAP_SCRIPT,
  DELEGATION_WORKER_SCRIPT,
  INTENDED_PROCEDURE_PROPOSAL,
  MULTI_CASE_PROCEDURE,
  MULTI_CASE_PROPOSAL,
  NESTFOLIO_TEST_SCRIPT,
  PUBLISH_CONTAINER,
  PUBLISH_PROCEDURE,
  PUBLISH_PROCEDURE_REF,
  SIGNAL_ENVELOPE,
  TEST_NAME,
  TRACKER_CONTAINER,
  TRACKER_ISSUES,
  TRACKER_PULL_REQUEST,
} from './consumer-harness.mjs';

/**
 * The walk every rung-1 scenario takes: onboarding, one Signal, the
 * human-authored Case, one authorized Run — then what each ladder needs to see
 * afterwards. Written once here instead of twice per scenario in two files.
 *
 * @param {object} caseSpec the Case a person writes down
 * @param {string} procedureRef which Procedure the Run is bound to
 */
const walkTheCaseDrive = (caseSpec) => [
  { kind: 'init', as: 'proposal', format: 'json' },
  { kind: 'porcelain', as: 'statusAfterInit' },
  { kind: 'accept-profile', as: 'accepted', reason: 'reviewed-and-accepted' },
  { kind: 'submit-signal', as: 'submitted', envelope: SIGNAL_ENVELOPE },
  { kind: 'open-case', as: 'opened', signal: 'submitted', caseSpec },
  { kind: 'accept-case', as: 'acceptedCase', case: 'opened', reason: 'outcome-agreed' },
  { kind: 'start-run', as: 'started', case: 'opened', procedure: caseSpec.procedure },

  // What the consumer test reads, in the order it read it before the port: the
  // Observe boundary, then portable state, then the public explanation, then a
  // second fresh process, and only then the evidence directory is removed.
  { kind: 'porcelain', as: 'touched', modes: ['assert'] },
  { kind: 'read-profile', as: 'profile' },
  { kind: 'read-ledger', as: 'ledger', modes: ['assert'] },
  { kind: 'read-produced-files', as: 'producedFiles', modes: ['assert'] },
  { kind: 'inspect', as: 'inspected', target: 'run', ref: 'started', modes: ['assert'] },
  { kind: 'list', as: 'firstList', what: 'cases', format: 'json', modes: ['assert'] },
  { kind: 'list', as: 'secondList', what: 'cases', format: 'json', modes: ['assert'] },
  { kind: 'drop-evidence', modes: ['assert'] },
  { kind: 'inspect', as: 'afterClone', target: 'run', ref: 'started', modes: ['assert'] },

  // The demo asks git the same question, spelled out: `--untracked-files=all`,
  // so a whole new directory is named file by file rather than collapsed.
  { kind: 'porcelain', as: 'touched', expand: true, modes: ['narrate'] },
];

export const ENGINE_SCENARIOS = [
  {
    id: 'a',
    consumerTitle: 'the declared test passes, so the Case completes',
    demoId: 'a',
    demoHeadline: 'the declared test really runs, and passes',
    setup: { overlay: null, commitMessage: 'tiny-orders fixture' },
    drive: walkTheCaseDrive(CASE),
    narration: { difference: null, tellTheSetup: true, tellTheCase: false },
    expected: {
      exit: 0,
      verification: 'passed',
      checkReasonCode: 'check-passed',
      commandExit: 0,
      events: [
        'decision.recorded',
        'profile.accepted',
        'signal.captured',
        'case.opened',
        'case.accepted',
        'run.started',
        'run.step.completed',
        'check.evaluated',
        'run.completed',
        'case.completed',
      ],
      forbiddenEvents: ['case.blocked', 'run.failed', 'run.interrupted'],
    },
  },
  {
    id: 'b',
    consumerTitle: 'the declared test is skipped, so the command passes and the Check does not',
    demoId: 'b',
    demoHeadline: 'the declared test is skipped',
    setup: {
      overlay: 'skipped-declared-test',
      commitMessage: 'tiny-orders fixture',
    },
    drive: walkTheCaseDrive(CASE),
    narration: {
      difference:
        `A fresh copy of the same project, with one difference: the test named ` +
        `"${TEST_NAME}" has been marked as skipped, the way a hurried developer might ` +
        'leave it.',
      tellTheSetup: false,
      tellTheCase: false,
    },
    expected: {
      exit: 1,
      verification: 'failed',
      checkReasonCode: 'test-skipped',
      commandExit: 0,
      events: ['run.completed'],
      // A failed verification closes nothing: the Case is left open by schema
      // construction, and `case.blocked` left the write path (ADR-0024 D-C).
      forbiddenEvents: ['case.completed', 'case.blocked'],
    },
  },
  {
    id: 'c',
    consumerTitle: 'the agent step cites real assertions, so the Case completes',
    demoId: 'c',
    demoHeadline: 'a step is answered from outside the product, and the answer holds up',
    setup: { overlay: 'grounded-agent-answer', commitMessage: 'tiny-orders fixture' },
    drive: walkTheCaseDrive(AGENT_CASE),
    narration: {
      difference:
        'A third copy of the project, unchanged. This time the Case asks a different ' +
        'question — not "does one named test pass?" but "which of this project\'s tests ' +
        'actually stand behind this outcome?" That question is answered by a step outside ' +
        'the product, and Continuity refuses to take the answer on trust.',
      tellTheSetup: false,
      tellTheCase: true,
    },
    expected: {
      exit: 0,
      verification: 'passed',
      checkReasonCode: 'check-passed',
      commandExit: 0,
      citations: ['orders outbox dispatches once', 'orders outbox rejects an unknown message'],
      events: ['run.started', 'run.step.completed', 'check.evaluated', 'case.completed'],
      forbiddenEvents: ['case.blocked', 'run.failed', 'run.interrupted'],
    },
  },
  {
    id: 'd',
    consumerTitle: 'the agent step cites a test that does not exist, so the Case stays open',
    demoId: 'd',
    demoHeadline: 'the same step invents a test that does not exist',
    setup: { overlay: 'invented-agent-answer', commitMessage: 'tiny-orders fixture' },
    drive: walkTheCaseDrive(AGENT_CASE),
    narration: {
      difference:
        'A fourth copy, the same Case, and one difference in the answer: it names ' +
        '"orders outbox retries a failed dispatch". That test does not exist. The name is ' +
        'plausible, it is well formed, and it is wrong — which is exactly the shape a ' +
        'confident invention takes.',
      tellTheSetup: false,
      tellTheCase: false,
    },
    expected: {
      exit: 1,
      verification: 'failed',
      checkReasonCode: 'citation-ungrounded',
      commandExit: 0,
      citations: ['orders outbox dispatches once', 'orders outbox retries a failed dispatch'],
      events: ['run.completed'],
      // A failed verification closes nothing: the Case is left open by schema
      // construction, and `case.blocked` left the write path (ADR-0024 D-C).
      forbiddenEvents: ['case.completed', 'case.blocked'],
    },
  },

  /**
   * The multi-condition rung: a definition of done committed as a file, opened
   * with `case open --from`, whose conditions carry different parameters.
   *
   * This is the scenario that shows why `modes` exists. The consumer test stops
   * at the blocked Run and asserts that each condition was judged on its own
   * parameters. The demo goes on: it commits the definition of done, corrects
   * the fixture, and asks for the same definition to be checked again — because
   * a story needs the ending where it passes. One declaration, one drive, two
   * legitimately different lengths.
   */
  {
    id: 'f',
    consumerTitle: 'a definition of done with several completion conditions',
    demoId: 'g',
    demoHeadline: 'a definition of done with several parts, one not yet true',
    setup: {
      overlay: 'skipped-declared-test',
      commitMessage: 'tiny-orders fixture, with one test skipped',
    },
    drive: [
      { kind: 'accept-profile', as: 'accepted', reason: 'reviewed-and-accepted' },
      { kind: 'submit-signal', as: 'submitted', envelope: SIGNAL_ENVELOPE },
      { kind: 'write-case-proposal', as: 'proposalPath', proposal: MULTI_CASE_PROPOSAL },

      { kind: 'commit', message: 'commit the definition of done', modes: ['narrate'] },

      { kind: 'open-case', as: 'opened', signal: 'submitted', from: 'proposalPath' },
      { kind: 'accept-case', as: 'acceptedCase', case: 'opened', reason: 'outcome-agreed' },
      { kind: 'start-run', as: 'started', case: 'opened', procedure: MULTI_CASE_PROCEDURE },
      { kind: 'read-ledger', as: 'ledger', modes: ['assert'] },

      // The project fixes the skipped test and commits it, then asks for the
      // same definition of done to be checked again.
      { kind: 'copy-fixture-file', path: 'src/outbox.test.ts', modes: ['narrate'] },
      { kind: 'commit', message: 'un-skip the declared test', modes: ['narrate'] },
      {
        kind: 'open-case',
        as: 'openedB',
        signal: 'submitted',
        from: 'proposalPath',
        modes: ['narrate'],
      },
      {
        kind: 'accept-case',
        as: 'acceptedCaseB',
        case: 'openedB',
        reason: 'outcome-agreed',
        modes: ['narrate'],
      },
      {
        kind: 'start-run',
        as: 'startedB',
        case: 'openedB',
        procedure: MULTI_CASE_PROCEDURE,
        modes: ['narrate'],
      },

      { kind: 'porcelain', as: 'touched', expand: true },
    ],
    narration: { conditions: MULTI_CASE_PROPOSAL.completion_conditions },
    expected: {
      exit: 1,
      verification: 'failed',
      conditionCount: 3,
      falseCondition: 'dispatches',
      falseConditionReasonCode: 'test-skipped',
      trueConditions: ['rejects', 'sums'],
      secondExit: 0,
      secondVerification: 'passed',
    },
  },

  /**
   * The resident poll (ADR-0057 D-A): §6 step 4's second half, packaging. One
   * short command, fired on an interval in the foreground, against a real
   * loopback tracker, until the drive stops it the way a person's Ctrl-C
   * would. The first firing records both asks; every later firing observes
   * the same asks again and records nothing new — which is the whole of what
   * a schedule may do unattended, and why this is the one command that got
   * one.
   *
   * Driven in assert mode only. The demo's timer story is scenario R's — the
   * crontab line, the exit codes, the bound — and the resident form is that
   * story with the timer packaged; a second telling would narrate the same
   * facts, so no demo ending is added for it (ADR-0057 D-E).
   */
  {
    id: 'x',
    consumerTitle: 'the resident poll: one short command on an interval, until a person stops it',
    demoId: null,
    demoHeadline: null,
    setup: {
      overlay: null,
      commitMessage: 'tiny-orders fixture',
      tracker: {
        container: TRACKER_CONTAINER,
        issues: TRACKER_ISSUES,
        pullRequest: TRACKER_PULL_REQUEST,
      },
    },
    drive: [
      { kind: 'accept-profile', as: 'accepted', reason: 'reviewed-and-accepted' },
      { kind: 'read-ledger', as: 'ledgerBefore' },
      {
        kind: 'poll-resident',
        as: 'resident',
        container: TRACKER_CONTAINER,
        everySeconds: 5,
        firings: 2,
      },
      { kind: 'read-ledger', as: 'ledgerAfter' },
      { kind: 'porcelain', as: 'touched' },
    ],
    narration: { difference: null, tellTheSetup: false, tellTheCase: false },
    expected: {
      exit: 0,
      firings: 2,
      firstFiringEvents: ['signal.captured', 'signal.captured'],
      laterFiringEvents: ['signal.deduplicated', 'signal.deduplicated'],
    },
  },

  /**
   * The base a candidate is opened against (ADR-0059 D-A, D-D). A publishing
   * Run whose base branch nobody has put on the provider refuses **before
   * anything is spent** — no worker, nothing appended, nothing written to the
   * provider — where until increment 36 it spent a coding agent's minutes,
   * pushed a branch, and only then discovered it.
   *
   * The state is **driven rather than forced**: the provider's repository is
   * real and empty, because the person never pushed their branch to it, which
   * is exactly the state increment 35's own real Run was in.
   *
   * Driven in assert mode only. The demo already tells the publishing story
   * (scenario Q) and a refusal that costs nothing is not an ending; what this
   * scenario is for is the exit code, the empty ledger, and the untouched
   * provider, which are assertions rather than narration.
   */
  {
    id: 'y',
    consumerTitle: 'the base a candidate is opened against, before anything is spent',
    demoId: null,
    demoHeadline: null,
    setup: {
      fixture: 'delegation',
      overlay: null,
      commitMessage: 'commit the Procedure that delegates, verifies, and publishes',
      procedure: PUBLISH_PROCEDURE,
      // Real, and empty: nobody pushed a branch here.
      provider: { container: PUBLISH_CONTAINER, pushBaseBranch: false },
    },
    drive: [
      {
        kind: 'accept-profile',
        as: 'accepted',
        reason: 'reviewed-and-accepted',
        testScript: DELEGATION_TAP_SCRIPT,
        bindCommand: DELEGATION_WORKER_SCRIPT,
        commandTimeout: `${DELEGATION_WORKER_SCRIPT}=900000`,
      },
      { kind: 'accept-brief', path: DELEGATION_BRIEF_PATH, reason: 'reviewed-and-accepted' },
      { kind: 'accept-procedure', definition: PUBLISH_PROCEDURE, reason: 'reviewed-and-accepted' },
      { kind: 'submit-signal', as: 'submitted', envelope: SIGNAL_ENVELOPE },
      {
        kind: 'open-case',
        as: 'opened',
        signal: 'submitted',
        proposalFile: '.continuity/cases/level1.case.json',
      },
      {
        kind: 'accept-case',
        as: 'granted',
        case: 'opened',
        reason: 'outcome-agreed',
        mayPublish: true,
      },
      { kind: 'read-ledger', as: 'ledgerBefore' },
      { kind: 'start-run', as: 'refused', case: 'opened', procedure: PUBLISH_PROCEDURE_REF },
      { kind: 'read-ledger', as: 'ledgerAfter' },
      { kind: 'porcelain', as: 'touched', expand: true },
    ],
    narration: { difference: null, tellTheSetup: false, tellTheCase: false },
    expected: {
      exit: 2,
      refusalNeedles: [
        'reports no ref at refs/heads/main',
        'silently retarget the change',
        'will not spend',
        'Nothing ran, and nothing was recorded.',
      ],
      // What it must never say: a prediction about somebody else's server.
      forbiddenNeedles: ['would fail', 'would be rejected', 'would refuse'],
    },
  },
  {
    id: 'z',
    consumerTitle: 'the Procedure a Case’s committed proposal names for its first Run',
    demoId: null,
    demoHeadline: null,
    setup: { fixture: 'tiny-orders', overlay: null, commitMessage: null },
    drive: [
      { kind: 'init', as: 'proposal', format: 'json' },
      { kind: 'accept-profile', as: 'accepted', reason: 'reviewed-and-accepted' },
      { kind: 'submit-signal', as: 'submitted', envelope: SIGNAL_ENVELOPE },
      {
        kind: 'write-case-proposal',
        as: 'written',
        proposal: INTENDED_PROCEDURE_PROPOSAL,
        filename: 'first-run.case.json',
      },
      { kind: 'open-case', as: 'opened', signal: 'submitted', from: 'written' },
      { kind: 'inspect', as: 'inspected', target: 'case', ref: 'opened' },
      { kind: 'studio-snapshot', as: 'beforeAcceptance' },
      { kind: 'accept-case', as: 'acceptedCase', case: 'opened', reason: 'outcome-agreed' },
      { kind: 'studio-snapshot', as: 'afterAcceptance' },
      { kind: 'start-run', as: 'started', case: 'opened', procedure: CASE.procedure },
      { kind: 'studio-snapshot', as: 'afterRun' },
      { kind: 'porcelain', as: 'touched', expand: true },
    ],
    narration: { difference: null, tellTheSetup: false, tellTheCase: false },
    expected: {
      intendedProcedure: INTENDED_PROCEDURE_PROPOSAL.intended_procedure,
      inspectionVersion: '0.2.0',
      procedureRef: CASE.procedure,
      act: 'run-start',
      // What the offered line's own sentence owes its reader.
      noteNeedles: ['committed proposal', 'Decision already recorded for this Case'],
      // The intention is never a permission, and never a pin.
      forbiddenNeedles: ['digest the intention pinned', 'grants a publish'],
    },
  },
  {
    // The alphabet ran out at increment 37: the bespoke ladder already prints a
    // scenario for every letter, and two of them print "Scenario w". Engine ids
    // continue with two letters rather than colliding with a printed heading.
    id: 'aa',
    consumerTitle: 'the project stops declaring the script its accepted Profile binds',
    demoId: null,
    demoHeadline: null,
    setup: { fixture: 'nestfolio-shaped', overlay: null, commitMessage: null },
    drive: [
      // The acceptance selects a script out of a multi-script declaration —
      // which is the only way a binding can later stop resolving, and the state
      // ADR-0061 D-2(b)'s unfired trigger names.
      { kind: 'init', as: 'proposal', format: 'json' },
      {
        kind: 'accept-profile',
        as: 'accepted',
        reason: 'reviewed-and-accepted',
        testScript: NESTFOLIO_TEST_SCRIPT,
        format: 'json',
      },
      { kind: 'studio-snapshot', as: 'beforeDrift' },
      { kind: 'drop-declared-script', as: 'dropped', script: NESTFOLIO_TEST_SCRIPT },
      { kind: 'studio-snapshot', as: 'afterDrift' },
      { kind: 'read-profile', as: 'profile' },
      { kind: 'porcelain', as: 'touched', expand: true },
    ],
    narration: { difference: null, tellTheSetup: false, tellTheCase: false },
    expected: {
      testScript: NESTFOLIO_TEST_SCRIPT,
      // What the scanner says, and the page quotes without adding to it.
      refusalNeedles: [
        `declares no \`scripts.${NESTFOLIO_TEST_SCRIPT}\``,
        'Continuity selects among the scripts the project already declares',
      ],
      command: 'continuity init --accept --reason <reason-code> --test-script <name>',
      // Rule 14: why it is a line and not a control.
      printedOnlyNeedles: [
        'this page cannot fill it in either mode',
        'the record proposes no such act',
      ],
      // What no surface may say about a Profile that still loads, and what a
      // refused scan has no diff to sort into.
      forbiddenNeedles: [
        'What moved in the record',
        'What moved in this project’s authority',
        'no longer loads',
        'out of date',
      ],
    },
  },
  {
    id: 'ab',
    consumerTitle: 'a Run whose process is gone, and what the page may say about it',
    demoId: null,
    demoHeadline: null,
    setup: { fixture: 'tiny-orders', overlay: null, commitMessage: null },
    drive: [
      { kind: 'init', as: 'proposal', format: 'json' },
      { kind: 'accept-profile', as: 'accepted', reason: 'reviewed-and-accepted' },
      { kind: 'submit-signal', as: 'submitted', envelope: SIGNAL_ENVELOPE },
      { kind: 'open-case', as: 'opened', signal: 'submitted', caseSpec: CASE },
      { kind: 'accept-case', as: 'acceptedCase', case: 'opened', reason: 'outcome-agreed' },

      // Before anything is broken: nothing holds the lock, and the page says so.
      { kind: 'studio-snapshot', as: 'beforeTheRun' },

      // A real process group, killed while its declared command holds the Run
      // open. What is left is `run.started` with no terminal event and a run
      // lock naming a process that no longer exists.
      { kind: 'start-run-and-kill', as: 'killed', case: 'opened', procedure: CASE.procedure },

      { kind: 'studio-snapshot', as: 'afterTheKill' },
      // Read again, and nothing has changed: a read never sweeps, which is why
      // this state outlives page loads (ADR-0062 D-5.4).
      { kind: 'studio-snapshot', as: 'readAgain' },

      // One bystander write session — capture, not judgment — and the sweep it
      // is owed happens in its prologue.
      {
        kind: 'submit-signal',
        as: 'bystander',
        envelope: {
          ...SIGNAL_ENVELOPE,
          id: 'SIG-3900',
          data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'tiny-orders:test.regressed:bystander' },
        },
      },
      { kind: 'studio-snapshot', as: 'afterTheSweep' },
      { kind: 'read-ledger', as: 'ledger' },
      { kind: 'porcelain', as: 'touched', expand: true },
    ],
    narration: { difference: null, tellTheSetup: false, tellTheCase: false },
    expected: {
      // The three answers `LockPort.inspect` gives, in the order this drive
      // produces them.
      states: { before: 'none', afterKill: 'stale', afterSweep: 'none' },
      // What the observation says, and what it may never say.
      staleNeedles: [
        'that process was not running when this reading was taken',
        'recorded interrupted by the next command that opens a write session',
      ],
      noteNeedles: ['never a Run', 'Reading this page records nothing and reclaims nothing'],
      // What the grouping may say about a record with no ending, and what the
      // three sentences increment 39 removed said instead.
      pendingNeedles: ['the ledger does not tell those apart', 'nothing here guesses which'],
      forbiddenNeedles: ['active right now', 'still active', 'under way', 'right now'],
    },
  },
];

/** Look one up by the id the consumer ladder calls it. */
export function engineScenario(id) {
  const found = ENGINE_SCENARIOS.find((scenario) => scenario.id === id);
  if (!found) throw new Error(`no engine scenario with id ${id}`);
  return found;
}
