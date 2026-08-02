import { describe, expect, it } from 'vitest';

import { baseBranchRelationLines, type CandidateBaseFacts } from './publication-text.js';

/**
 * The one sentence four surfaces say, derived from the record and stored
 * nowhere (ADR-0036 D-D, D-F).
 *
 * It answers exactly one question — **is what a person is being asked to review
 * the change that was verified?** — and it stops there. It never states what a
 * pull request's diff shows, how many files it lists, or that a page shows "only
 * the verified change": a provider pins its own comparison point and renders on
 * its own rules, and modelling those rules is claiming more than was observed
 * (wording rule 17).
 */
const said = (observed: CandidateBaseFacts['observed']): string =>
  baseBranchRelationLines({
    host: 'github.com',
    container: 'octo/tiny-orders',
    baseBranch: 'main',
    baseRevision: '7458c23c3beefe517b70b9c7ed313b4188910a44',
    observed,
  }).join(' ');

describe('what a published candidate says about how much of it was verified', () => {
  it('says nothing travelled when the base branch already contained the base revision', () => {
    const text = said({
      sha: 'c54f2edf3e1b0a8d4c7b6f5e2a9d8c7b6a5f4e3d',
      containsBaseRevision: true,
      commitsNotOnBaseBranch: 0,
    });
    expect(text).toContain('7458c23c3bee');
    expect(text).toContain('c54f2edf3e1b');
    expect(text).toContain('already contains it');
    expect(text).toContain('exactly one commit');
    // The limit, in every state: this is a statement about what was published,
    // never about what a provider will draw.
    expect(text).toContain('it may show more than this');
    expect(text).not.toMatch(/only the verified change|files changed|the diff you see/i);
  });

  it('names the number of commits that came along, and that no Check judged them', () => {
    const text = said({
      sha: 'c18c6e2e1d0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b',
      containsBaseRevision: false,
      commitsNotOnBaseBranch: 2,
    });
    expect(text).toContain('does not contain it');
    expect(text).toContain('2 commits');
    expect(text).toContain('no Check here judged any of them');
    // What a person may do about it, phrased as what they may do — never as an
    // instruction, and never as a promise about a page already open.
    expect(text).toContain('before you start a Run');
    expect(text).toContain('does not change a pull request that is already open');
  });

  /**
   * One is the ordinary case, and it is the one the first real act produced.
   * That act's readout read "1 commit … travels with the candidate, and no Check
   * here judged any of them" — a sentence about one thing, written for several.
   */
  it('says one commit, singular, when exactly one came along — and stays singular after', () => {
    const text = said({
      sha: 'c18c6e2e1d0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b',
      containsBaseRevision: false,
      commitsNotOnBaseBranch: 1,
    });
    expect(text).toContain('1 commit already in this repository travels');
    expect(text).toContain('no Check here judged it. Counting it is not verifying it.');
    expect(text).not.toContain('any of them');
    expect(text).not.toContain('Counting them');
  });

  /**
   * Unknown is a recorded value and never a zero. Where the relationship could
   * not be determined the surface says so and names the one read-only command a
   * person can run — never a number it guessed.
   */
  it('prints no number when this repository does not hold what the provider reported', () => {
    const text = said({
      sha: 'c18c6e2e1d0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b',
      containsBaseRevision: null,
      commitsNotOnBaseBranch: null,
    });
    expect(text).toContain('could not be determined');
    expect(text).toContain(
      'git rev-list --count c18c6e2e1d0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b..' +
        '7458c23c3beefe517b70b9c7ed313b4188910a44',
    );
    expect(text).not.toMatch(/\b\d+ commits?\b/);
  });

  it('says the provider reported no such branch when it reported none', () => {
    const text = said({ sha: null, containsBaseRevision: null, commitsNotOnBaseBranch: null });
    expect(text).toContain('reported no ref at main');
    expect(text).toContain('could not be determined');
    expect(text).not.toMatch(/\b\d+ commits?\b/);
  });

  /**
   * Every publication recorded before this increment carries no such
   * observation. Absence is a fact about the record, not a licence to invent
   * one — and it is certainly not a zero.
   */
  it('says it did not observe it, rather than nothing, on a record written before it existed', () => {
    const text = said(null);
    expect(text).toContain('did not observe');
    expect(text).not.toMatch(/\b\d+ commits?\b/);
  });
});
