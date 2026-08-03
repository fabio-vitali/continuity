import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { CANDIDATE_REF_PREFIX, type PublicationTarget } from '@continuity/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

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

/**
 * The fourth provider read, and the one bounded local git question beside it
 * (ADR-0036 D-D).
 *
 * The provider read is bounded at its only entry point: the ref is built from
 * the `baseBranch` the passed target itself resolved, so a caller cannot name
 * one, and anything that is not an ordinary branch name is refused **by name**.
 * The write surface is untouched — `pushCandidate` keeps the strict
 * candidate-only assertion it has always had.
 */
describe('what the base branch held, and what this repository can say about it', () => {
  const target = (baseBranch: string | null): PublicationTarget => ({
    provider: 'github',
    container: 'octo/tiny-orders',
    host: 'github.com',
    baseBranch,
  });

  /** A git stand-in that answers `ls-remote` and records every argv it saw. */
  function remoteGit(answer: GitOutcome) {
    const calls: string[][] = [];
    const impl = async (_cwd: string, args: readonly string[]): Promise<GitOutcome> => {
      calls.push([...args]);
      if (args[0] === 'config') return ok('https://github.com/octo/tiny-orders.git\n');
      if (args[0] === 'ls-remote') return answer;
      return failed;
    };
    return { impl, calls };
  }

  const reader = (answer: GitOutcome) => {
    const git = remoteGit(answer);
    return {
      git,
      port: new GitHubPublicationSource({ root: '/nowhere', token: 'opaque', gitImpl: git.impl }),
    };
  };

  it('reads exactly the branch the target resolved, and nothing a caller could name', async () => {
    const { git, port } = reader(ok(`${'c'.repeat(40)}\trefs/heads/main\n`));
    await expect(port.baseBranchSha(target('main'))).resolves.toBe('c'.repeat(40));
    expect(git.calls.at(-1)).toEqual([
      'ls-remote',
      '--exit-code',
      '--',
      'https://github.com/octo/tiny-orders.git',
      'refs/heads/main',
    ]);
  });

  it('answers null when the provider reports no such ref, and never as a failure', async () => {
    const { port } = reader({ ok: false, stdout: '', stderr: '' });
    await expect(port.baseBranchSha(target('main'))).resolves.toBeNull();
  });

  /**
   * Its negative twin (ADR-0059 D-C). `--exit-code` answers 2 for "no matching
   * ref" with empty stderr; an unreachable remote answers 128 with stderr text.
   * Both used to become `null`, while this method's own docstring and ADR-0036
   * D-D said the opposite — "the provider reported no such branch" and
   * "Continuity could not ask" are two different facts, and everything that
   * decides anything downstream now depends on telling them apart.
   */
  it('throws when the remote could not be read, and never reports it as an absent branch', async () => {
    const { port } = reader({
      ok: false,
      stdout: '',
      stderr: 'fatal: could not read Username for https://github.com: terminal prompts disabled',
    });
    await expect(port.baseBranchSha(target('main'))).rejects.toThrow(/could not be read/);
  });

  /**
   * One discriminator, two reads, stated once: the base branch and the
   * candidate ref answer the same `ls-remote` outcome the same way, so a later
   * change cannot move one of them without the other.
   */
  it('tells absent from unreadable exactly as the candidate-ref read does', async () => {
    const candidate = `${CANDIDATE_REF_PREFIX}run-1`;
    const absent = reader({ ok: false, stdout: '', stderr: '' });
    await expect(absent.port.baseBranchSha(target('main'))).resolves.toBeNull();
    await expect(absent.port.remoteRefSha(target('main'), candidate)).resolves.toBeNull();

    const unreadable = reader({ ok: false, stdout: '', stderr: 'fatal: repository not found' });
    await expect(unreadable.port.baseBranchSha(target('main'))).rejects.toThrow(
      /could not be read/,
    );
    await expect(unreadable.port.remoteRefSha(target('main'), candidate)).rejects.toThrow(
      /could not be read/,
    );
  });

  it('refuses a detached HEAD and anything that is not an ordinary branch, by name', async () => {
    const { git, port } = reader(ok(`${'c'.repeat(40)}\trefs/heads/main\n`));
    for (const branch of [null, '', '--upload-pack=evil', '../../refs/heads/main', 'a branch']) {
      await expect(port.baseBranchSha(target(branch)), String(branch)).rejects.toThrow(
        /exactly one branch it did not choose/,
      );
    }
    // Refused before anything was read: no `ls-remote` was ever issued.
    expect(git.calls.filter((argv) => argv[0] === 'ls-remote')).toEqual([]);
  });

  /**
   * The relation, at every edge. `R` is what the provider reported and `B` is
   * what the candidate was built on; the question is whether `R` contains `B`,
   * and if not, how many commits `B` has that `R` does not.
   */
  describe('the relation, against real git', () => {
    let repository: string;
    const created: string[] = [];

    const run = (args: string[], cwd: string): string => {
      const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
      if (result.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
      return result.stdout.trim();
    };
    const commit = (message: string): string => {
      writeFileSync(join(repository, 'file.txt'), `${message}\n`, 'utf8');
      run(['add', '-A'], repository);
      run(['commit', '--quiet', '--no-gpg-sign', '-m', message], repository);
      return run(['rev-parse', 'HEAD'], repository);
    };

    beforeEach(() => {
      repository = mkdtempSync(join(tmpdir(), 'continuity-relation-'));
      created.push(repository);
      run(['init', '--quiet', '--initial-branch=main'], repository);
      run(['config', 'user.email', 'owner@example.invalid'], repository);
      run(['config', 'user.name', 'The Owner'], repository);
    });

    afterEach(() => {
      for (const path of created.splice(0)) rmSync(path, { recursive: true, force: true });
    });

    const port = () => new GitHubPublicationSource({ root: repository, token: 'opaque' });

    it('reports nothing carried when the two revisions are the same', async () => {
      const only = commit('one');
      await expect(port().baseBranchRelation(only, only)).resolves.toEqual({
        containsBaseRevision: true,
        commitsNotOnBaseBranch: 0,
      });
    });

    it('reports nothing carried when the base branch is ahead of the base revision', async () => {
      const base = commit('one');
      const ahead = commit('two');
      await expect(port().baseBranchRelation(ahead, base)).resolves.toEqual({
        containsBaseRevision: true,
        commitsNotOnBaseBranch: 0,
      });
    });

    /** The real case, and the one the whole increment exists for. */
    it('counts what travels when the base branch is behind the base revision', async () => {
      const behind = commit('one');
      commit('two');
      const head = commit('three');
      await expect(port().baseBranchRelation(behind, head)).resolves.toEqual({
        containsBaseRevision: false,
        commitsNotOnBaseBranch: 2,
      });
    });

    it('counts only what the base branch lacks when the two have diverged', async () => {
      const shared = commit('one');
      const theirs = commit('theirs');
      run(['checkout', '--quiet', '-b', 'side', shared], repository);
      commit('ours-one');
      const ours = commit('ours-two');
      await expect(port().baseBranchRelation(theirs, ours)).resolves.toEqual({
        containsBaseRevision: false,
        commitsNotOnBaseBranch: 2,
      });
    });

    /**
     * Unknown is a recorded value, and never a zero. This is the state a real
     * operator reaches by not fetching: the provider named a revision this
     * repository has never seen.
     */
    it('answers unknown, in both fields, when this repository does not hold what the provider named', async () => {
      const head = commit('one');
      await expect(port().baseBranchRelation('d'.repeat(40), head)).resolves.toEqual({
        containsBaseRevision: null,
        commitsNotOnBaseBranch: null,
      });
    });

    it('answers unknown when the revision the candidate was built on is gone too', async () => {
      const head = commit('one');
      await expect(port().baseBranchRelation(head, 'd'.repeat(40))).resolves.toEqual({
        containsBaseRevision: null,
        commitsNotOnBaseBranch: null,
      });
    });
  });
});
