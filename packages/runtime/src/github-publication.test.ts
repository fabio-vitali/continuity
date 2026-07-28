import { describe, expect, it } from 'vitest';

import type { GitOutcome } from './git.js';
import { GitHubPublicationSource } from './github-publication.js';

const ok = (stdout: string): GitOutcome => ({ ok: true, stdout, stderr: '' });
const failed: GitOutcome = { ok: false, stdout: '', stderr: 'not a git repository' };

/**
 * A git stand-in: `remote.origin.url` answers with the given remote, and
 * `symbolic-ref` with the given branch (or refuses, which is a detached HEAD).
 */
function stubGit(remote: string | null, branch: string | null) {
  const calls: string[][] = [];
  const impl = async (_cwd: string, args: readonly string[]): Promise<GitOutcome> => {
    calls.push([...args]);
    if (args[0] === 'config') return remote === null ? failed : ok(`${remote}\n`);
    if (args[0] === 'symbolic-ref') return branch === null ? failed : ok(`${branch}\n`);
    return failed;
  };
  return { impl, calls };
}

const source = (remote: string | null, branch: string | null = 'main', apiBase?: string) =>
  new GitHubPublicationSource({
    root: '/nowhere',
    token: 'opaque',
    gitImpl: stubGit(remote, branch).impl,
    ...(apiBase === undefined ? {} : { apiBase }),
  });

describe('resolving where a candidate would go', () => {
  it('reads the container and the base branch from the repository’s own remote', async () => {
    await expect(
      source('https://github.com/octo/tiny-orders.git').resolveTarget(),
    ).resolves.toEqual({
      provider: 'github',
      container: 'octo/tiny-orders',
      host: 'github.com',
      baseBranch: 'main',
    });
  });

  it('accepts every remote form git itself accepts for the provider', async () => {
    for (const remote of [
      'https://github.com/octo/tiny-orders.git',
      'https://github.com/octo/tiny-orders',
      'ssh://git@github.com/octo/tiny-orders.git',
      'git@github.com:octo/tiny-orders.git',
      'git@github.com:octo/tiny-orders',
    ]) {
      const target = await source(remote).resolveTarget();
      expect(target.container, remote).toBe('octo/tiny-orders');
      expect(target.host, remote).toBe('github.com');
    }
  });

  /**
   * The same bounding the tracker read already has: `http://` reaches a
   * loopback host and nothing else, which is how a fixture provider is reached
   * without the rule being widened for it.
   */
  it('accepts loopback http only when the configured API base is there too', async () => {
    const target = await source(
      'http://127.0.0.1:4599/octo/tiny-orders.git',
      'main',
      'http://127.0.0.1:4599',
    ).resolveTarget();
    expect(target).toEqual({
      provider: 'github',
      container: 'octo/tiny-orders',
      host: '127.0.0.1:4599',
      baseBranch: 'main',
    });
  });

  it('refuses a repository with no origin, and says there is nowhere to publish', async () => {
    await expect(source(null).resolveTarget()).rejects.toThrow(/no `origin` remote/);
  });

  it('refuses a remote a recorded permission could not name', async () => {
    for (const remote of [
      'file:///home/someone/mirror.git',
      'git://github.com/octo/tiny-orders.git',
      '/home/someone/mirror.git',
      '../a-sibling-checkout',
      'http://example.com/octo/tiny-orders.git',
    ]) {
      await expect(source(remote).resolveTarget(), remote).rejects.toThrow(
        /not one a candidate can be published to/,
      );
    }
  });

  /**
   * Pushing a branch to one provider and opening a pull request at another is
   * not one effect, so it is refused rather than split.
   */
  it('refuses a host that is neither the provider’s nor the configured API’s', async () => {
    await expect(
      source('https://gitlab.example/octo/tiny-orders.git').resolveTarget(),
    ).rejects.toThrow(/points at gitlab.example, and this version publishes only to/);
  });

  it('refuses a remote that does not name one repository', async () => {
    await expect(source('https://github.com/octo').resolveTarget()).rejects.toThrow(
      /not one a candidate can be published to/,
    );
    await expect(source('https://github.com/octo/deep/nested.git').resolveTarget()).rejects.toThrow(
      /not one a candidate can be published to/,
    );
  });

  /**
   * A detached HEAD is not refused here. A grant can legitimately be recorded
   * from one; the Run that would have to choose a base is where it refuses.
   */
  it('reports a detached HEAD as no base branch, and resolves anyway', async () => {
    const target = await source('https://github.com/octo/tiny-orders.git', null).resolveTarget();
    expect(target.baseBranch).toBeNull();
    expect(target.container).toBe('octo/tiny-orders');
  });

  it('reads the remote read-only, and nothing else', async () => {
    const git = stubGit('https://github.com/octo/tiny-orders.git', 'main');
    await new GitHubPublicationSource({
      root: '/nowhere',
      token: 'opaque',
      gitImpl: git.impl,
    }).resolveTarget();
    expect(git.calls).toEqual([
      ['config', '--get', 'remote.origin.url'],
      ['symbolic-ref', '--quiet', '--short', 'HEAD'],
    ]);
  });
});

describe('the pull request’s credential', () => {
  it('passes silently when the environment carries one', () => {
    expect(() =>
      source('https://github.com/octo/tiny-orders.git').assertPublishCredential(),
    ).not.toThrow();
  });

  /**
   * The refusal has to name the least privilege in the provider's own
   * vocabulary, say why the ambient CI variable is not accepted, and say that
   * the push needs no credential from Continuity at all (ADR-0029 D-G).
   */
  it('refuses by name, and names the least privilege it needs', () => {
    const absent = new GitHubPublicationSource({ root: '/nowhere', token: '' });
    expect(() => absent.assertPublishCredential()).toThrow(/CONTINUITY_GITHUB_PUBLISH_TOKEN/);
    let message = '';
    try {
      absent.assertPublishCredential();
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain('Pull requests: read and write');
    expect(message).toContain('GITHUB_TOKEN is not accepted here');
    expect(message).toContain('Continuity hands git no credential at all');
    expect(message).toContain('Nothing was published.');
  });
});
