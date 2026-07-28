import type { PollTrackerResult } from '@continuity/core';
import { describe, expect, it } from 'vitest';

import { renderPoll } from './render.js';

/**
 * The poll's readout, as a pure function of what the poll observed.
 *
 * The wording guard is binding here (ADR-0028 D-J), and so is the rule that a
 * sentence must be about what actually happened. The empty-page cases below
 * were written after the **one real poll** produced a line about pull requests
 * on a page that held nothing at all (ADR-0028 D-M).
 */

const base: PollTrackerResult = {
  provider: 'github',
  container: 'octo/tiny-orders',
  host: 'api.github.invalid',
  itemsRead: 0,
  pullRequestsSkipped: 0,
  morePagesExist: false,
  issues: [],
  recorded: 0,
  remembered: 0,
};

const anIssue = {
  itemId: 'I_kwDOAbCdEf4AbCdE',
  displayKey: '41',
  observedTitle: 'The outbox dispatches twice under retry',
  url: 'https://github.invalid/octo/tiny-orders/issues/41',
  fingerprint: 'github:issue:I_kwDOAbCdEf4AbCdE',
  envelope: {},
  outcome: 'recorded' as const,
  signalId: 'sig-0123456789ab',
  correlation: {
    kind: 'no-case' as const,
    openCommand: 'continuity case open --from-signal sig-0123456789ab --from <path/to/proposal>',
    candidateProposals: [],
  },
};

describe('the poll’s readout', () => {
  it('says a page held nothing without mentioning what was not on it', () => {
    const text = renderPoll(base);
    expect(text).toContain('One page: nothing at all.');
    expect(text).toContain('No open issues. That is a complete observation of nothing');
    // The real poll of an empty tracker produced "0 items, of which 0 are
    // issues and 0 are pull requests, skipped — a pull request is not an ask",
    // which is true and about nothing. A readout says what happened.
    expect(text).not.toContain('pull request');
    expect(text).not.toContain('0 items');
  });

  it('names pull requests only when the page held one', () => {
    const withoutPullRequests = renderPoll({
      ...base,
      itemsRead: 1,
      issues: [anIssue],
      recorded: 1,
    });
    expect(withoutPullRequests).toContain('One page: 1 item, and it is an issue.');
    expect(withoutPullRequests).not.toContain('pull request');

    const withOne = renderPoll({
      ...base,
      itemsRead: 2,
      pullRequestsSkipped: 1,
      issues: [anIssue],
      recorded: 1,
    });
    expect(withOne).toContain(
      'One page: 2 items, of which 1 is an issue and 1 is a pull request, skipped',
    );
    expect(withOne).toContain('a pull request is not an ask');
  });

  it('never says an ask is tracked, linked, in scope, or verified', () => {
    const text = renderPoll({ ...base, itemsRead: 1, issues: [anIssue], recorded: 1 });
    expect(/is tracked|now scope|is linked|verified/i.test(text)).toBe(false);
    expect(text).toContain('observed title');
    expect(text).toContain('which the tracker may change');
    expect(text).toContain('Nothing was opened, accepted, or authorized');
  });

  it('never caps silently: it says when more may exist', () => {
    expect(renderPoll({ ...base, morePagesExist: true })).toContain('There may be more');
    expect(renderPoll(base)).toContain('That is every open issue the provider reported');
  });
});
