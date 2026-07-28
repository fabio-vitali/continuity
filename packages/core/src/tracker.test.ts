import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { submitSignal } from './application/signals.js';
import { pollTracker } from './application/tracker.js';
import { UsageError } from './errors.js';
import type { ApplicationPorts, ObservedIssue, TrackerObservationPort } from './ports.js';
import { project } from './projection.js';
import { createTestPorts, StubTracker, TEST_ENVELOPE } from './test-doubles.js';

/**
 * `continuity poll`, at the application layer (ADR-0028 D-B, D-E).
 *
 * The load-bearing assertion here is the **ledger footprint**: whatever a poll
 * observes, everything it appends is a signal event. That is invariant 2 stated
 * as a fact about the record rather than as a claim about the code.
 */

const ISSUE: ObservedIssue = {
  itemId: 'I_kwDOAbCdEf4AbCdE',
  displayKey: '41',
  title: 'The outbox dispatches twice under retry',
  url: 'https://github.invalid/octo/tiny-orders/issues/41',
  contentDigest: `sha256:${'1'.repeat(64)}`,
};

const SECOND: ObservedIssue = {
  itemId: 'I_zzzzzzzzzzzz',
  displayKey: '42',
  title: 'The outbox drops a message when the queue is full',
  url: 'https://github.invalid/octo/tiny-orders/issues/42',
  contentDigest: `sha256:${'2'.repeat(64)}`,
};

/** A tracker whose answer a test can change between polls, as a real one does. */
class ScriptedTracker implements TrackerObservationPort {
  issues: readonly ObservedIssue[];
  readonly containers: string[] = [];

  constructor(issues: readonly ObservedIssue[]) {
    this.issues = issues;
  }

  async observeOpenIssues(container: string) {
    this.containers.push(container);
    return {
      provider: 'github' as const,
      container,
      host: 'tracker.invalid',
      issues: this.issues,
      itemsRead: this.issues.length,
      pullRequestsSkipped: 0,
      morePagesExist: false,
    };
  }
}

async function acceptedProject(tracker: TrackerObservationPort): Promise<ApplicationPorts> {
  const ports = createTestPorts({ tracker });
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal: await proposeProfile(ports),
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

const typesAppendedBy = async (ports: ApplicationPorts, before: number) =>
  (await ports.ledger.read()).slice(before).map((event) => event.type);

describe('a poll records asks and nothing else', () => {
  it('records one Signal per observed issue, and its entire footprint is signal events', async () => {
    const ports = await acceptedProject(new ScriptedTracker([ISSUE, SECOND]));
    const before = (await ports.ledger.read()).length;

    const result = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });

    expect(result.recorded).toBe(2);
    expect(result.remembered).toBe(0);
    // The whole of invariant 2, as a fact about the ledger: nothing a poll can
    // reach opens, accepts, or authorizes anything, so nothing else appears.
    expect(await typesAppendedBy(ports, before)).toEqual(['signal.captured', 'signal.captured']);
  });

  it('fingerprints by the immutable id alone, so the container may be renamed', async () => {
    const tracker = new ScriptedTracker([ISSUE]);
    const ports = await acceptedProject(tracker);
    const first = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });
    expect(first.issues[0]?.fingerprint).toBe('github:issue:I_kwDOAbCdEf4AbCdE');

    // The same issue, read through a renamed repository. A node id is already
    // globally unique, so including a mutable `owner/repo` would mint a second
    // ask for the same issue.
    const renamed = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/orders' });
    expect(renamed.issues[0]?.outcome).toBe('remembered');
    expect(renamed.issues[0]?.signalId).toBe(first.issues[0]?.signalId);
  });

  it('is idempotent across polls of an unchanged tracker', async () => {
    const ports = await acceptedProject(new ScriptedTracker([ISSUE, SECOND]));
    await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });
    const before = (await ports.ledger.read()).length;

    const again = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });

    expect(again.recorded).toBe(0);
    expect(again.remembered).toBe(2);
    expect(again.issues.every((issue) => issue.contentChanged === false)).toBe(true);
    expect(await typesAppendedBy(ports, before)).toEqual([
      'signal.deduplicated',
      'signal.deduplicated',
    ]);
    // Two Signals, still — the front door is not a noise source.
    expect(project(await ports.ledger.read()).signals.size).toBe(2);
  });

  it('says an edited issue is the same ask, and that its content moved', async () => {
    const tracker = new ScriptedTracker([ISSUE]);
    const ports = await acceptedProject(tracker);
    const first = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });

    tracker.issues = [
      { ...ISSUE, title: 'The outbox dispatches twice', contentDigest: `sha256:${'9'.repeat(64)}` },
    ];
    const after = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });

    expect(after.issues[0]?.outcome).toBe('remembered');
    expect(after.issues[0]?.signalId).toBe(first.issues[0]?.signalId);
    expect(after.issues[0]?.contentChanged).toBe(true);
    // The record keeps the ask as first observed: no second SignalRecord, and
    // the remembered summary is the title the first poll saw.
    const state = project(await ports.ledger.read());
    expect(state.signals.size).toBe(1);
    expect(state.signals.get(after.issues[0]?.signalId ?? '')?.summary).toBe(ISSUE.title);
  });

  it('carries the external reference onto the accepted record', async () => {
    const ports = await acceptedProject(new ScriptedTracker([ISSUE]));
    const result = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });
    const signal = project(await ports.ledger.read()).signals.get(result.issues[0]?.signalId ?? '');

    expect(signal?.externalRef).toEqual({
      provider: 'github',
      container: 'octo/tiny-orders',
      itemId: ISSUE.itemId,
      displayKey: ISSUE.displayKey,
      url: ISSUE.url,
      observedContentDigest: ISSUE.contentDigest,
    });
    expect(signal?.mutationAuthority).toBe(false);
  });

  it('submits an envelope a human could have typed, through the one gateway', async () => {
    const ports = await acceptedProject(new ScriptedTracker([ISSUE]));
    const result = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });
    const envelope = result.issues[0]?.envelope;

    // The proof that a poll has no privileged ingress: the very envelope it
    // submitted, resubmitted by hand, deduplicates.
    const resubmitted = await submitSignal(ports, TEST_ENVELOPE, { envelope });
    expect(resubmitted.outcome).toBe('deduplicated');
  });

  it('proposes for an uncited ask, names the one Case that cites it, and reports ambiguity', async () => {
    const ports = await acceptedProject(new ScriptedTracker([ISSUE]));
    const first = await pollTracker(ports, TEST_ENVELOPE, {
      container: 'octo/tiny-orders',
      candidateProposals: ['.continuity/cases/level1.case.json'],
    });

    const uncited = first.issues[0]?.correlation;
    expect(uncited?.kind).toBe('no-case');
    if (uncited?.kind === 'no-case') {
      expect(uncited.openCommand).toContain(`--from-signal ${first.issues[0]?.signalId}`);
      expect(uncited.candidateProposals).toEqual(['.continuity/cases/level1.case.json']);
    }

    const signalId = first.issues[0]?.signalId ?? '';
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: signalId,
      title: 'Stop the outbox dispatching twice',
      intendedOutcome: 'The declared outbox test passes with Proof.',
      conditionStatement: 'The declared test "orders outbox dispatches once" passes.',
      checkId: 'official.declared-test-passes',
      checkVersion: '1.0.0',
      params: { test_name: 'orders outbox dispatches once' },
    });
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
    });

    const second = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });
    const cited = second.issues[0]?.correlation;
    expect(cited).toMatchObject({
      kind: 'one-case',
      caseId: opened.case.caseId,
      acceptance: 'accepted',
      lifecycle: 'open',
    });

    // A second Case citing the same ask is ambiguity, and ambiguity is
    // reported, never resolved.
    await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: signalId,
      title: 'Also handle the queue-full case',
      intendedOutcome: 'A different definition of done for the same ask.',
      conditionStatement: 'The declared test "orders outbox rejects an unknown message" passes.',
      checkId: 'official.declared-test-passes',
      checkVersion: '1.0.0',
      params: { test_name: 'orders outbox rejects an unknown message' },
    });
    const third = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });
    expect(third.issues[0]?.correlation.kind).toBe('many-cases');
  });

  it('succeeds and records nothing when the tracker has no open issues', async () => {
    const ports = await acceptedProject(new StubTracker([]));
    const before = (await ports.ledger.read()).length;

    const result = await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });

    expect(result.issues).toEqual([]);
    expect(result.recorded).toBe(0);
    expect(await typesAppendedBy(ports, before)).toEqual([]);
  });

  it('refuses without an accepted Profile, and reads nothing', async () => {
    const tracker = new ScriptedTracker([ISSUE]);
    const ports = createTestPorts({ tracker });
    await expect(
      pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' }),
    ).rejects.toThrow(UsageError);
    // The refusal comes before the read: a poll with no reviewed configuration
    // does not reach the provider at all.
    expect(tracker.containers).toEqual([]);
  });
});
