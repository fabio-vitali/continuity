import { describe, expect, it } from 'vitest';

import {
  gitChildEnvironment,
  runGit,
  STRIPPED_CREDENTIAL_VARIABLES,
  type RunGitOptions,
} from './git.js';

/**
 * "The runner, never the agent" has a second half nobody states: the runner's
 * own children (ADR-0029 D-D). A git child that inherited the pull request's
 * credential could authenticate a push with it, which would make the two powers
 * one again.
 */
describe('the environment every git child gets', () => {
  const source = {
    PATH: '/usr/bin',
    CONTINUITY_GITHUB_PUBLISH_TOKEN: 'the-publish-credential',
    CONTINUITY_GITHUB_TOKEN: 'the-tracker-credential',
    GITHUB_TOKEN: 'the-operator’s-own',
    HOME: '/home/someone',
    GIT_TERMINAL_PROMPT: '1',
  };

  it('removes every credential Continuity itself reads', () => {
    const child = gitChildEnvironment(source);
    for (const name of STRIPPED_CREDENTIAL_VARIABLES) {
      expect(Object.hasOwn(child, name), name).toBe(false);
    }
    // Nothing else went with them.
    expect(child['PATH']).toBe('/usr/bin');
    expect(child['HOME']).toBe('/home/someone');
  });

  /**
   * The other half, and it is a decision rather than an oversight: git's
   * credential helper is the operator's, some helpers read `GITHUB_TOKEN`, and
   * removing it would break a working push setup to defend a boundary
   * Continuity does not own.
   */
  it('leaves the operator’s own ecosystem variable alone', () => {
    expect(gitChildEnvironment(source)['GITHUB_TOKEN']).toBe('the-operator’s-own');
    expect(STRIPPED_CREDENTIAL_VARIABLES).not.toContain('GITHUB_TOKEN');
  });

  /**
   * A missing credential must fail closed rather than hang a Run on a prompt
   * nobody is there to answer. It overrides whatever the caller had set.
   */
  it('makes git fail closed instead of prompting', () => {
    expect(gitChildEnvironment(source)['GIT_TERMINAL_PROMPT']).toBe('0');
  });

  it('drops variables the source left undefined rather than passing "undefined"', () => {
    expect(gitChildEnvironment({ PATH: '/usr/bin', EMPTY: undefined })).toEqual({
      PATH: '/usr/bin',
      GIT_TERMINAL_PROMPT: '0',
    });
  });

  /**
   * The credential that cannot authenticate git is excluded by **rule**, not by
   * omission (ADR-0041 D-D). Before `C02` it was absent from a hand-written list
   * under a headline that claimed every credential Continuity reads was
   * stripped, so the headline was false of one of the four.
   */
  it('strips what could authenticate a git operation, and only that', () => {
    expect([...STRIPPED_CREDENTIAL_VARIABLES]).toEqual([
      'CONTINUITY_GITHUB_PUBLISH_TOKEN',
      'CONTINUITY_GITHUB_TOKEN',
    ]);
    const child = gitChildEnvironment({ ...source, ANTHROPIC_API_KEY: 'the-model-credential' });
    expect(child['ANTHROPIC_API_KEY']).toBe('the-model-credential');
  });
});

/**
 * The stdout bound `source-revision.ts` carries (ADR-0041 D-E). It is optional
 * and unset for every other caller: a ref, a remote URL and an `ls-remote`
 * answer are read whole.
 */
describe('the stdout bound a caller may ask for', () => {
  const echo = (bytes: number, options: Partial<RunGitOptions> = {}) =>
    runGit({
      cwd: process.cwd(),
      args: ['-c', `alias.spew=!printf '%${bytes}s' ''`, 'spew'],
      timeoutMs: 10_000,
      ...options,
    });

  const LONG = 1_000_000;

  it('reads a long answer whole when no bound is asked for', async () => {
    const outcome = await echo(LONG);
    expect(outcome.ok).toBe(true);
    expect(outcome.stdout.length).toBe(LONG);
  });

  /**
   * The bound stops accumulation once it is passed; it does not cut a chunk in
   * half. That is the semantics the private spawner had, carried across
   * unchanged — the point is that a runaway answer cannot be held whole in
   * memory, not that the answer is truncated to an exact byte.
   */
  it('stops accumulating past the bound a caller sets', async () => {
    const outcome = await echo(LONG, { stdoutLimit: 4096 });
    expect(outcome.ok).toBe(true);
    expect(outcome.stdout.length).toBeGreaterThan(0);
    expect(outcome.stdout.length).toBeLessThan(LONG / 2);
  });
});
