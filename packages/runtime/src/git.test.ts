import { describe, expect, it } from 'vitest';

import { gitChildEnvironment, STRIPPED_CREDENTIAL_VARIABLES } from './git.js';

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
});
