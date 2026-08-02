import type { PublicationTarget } from '@continuity/core';
import { describe, expect, it } from 'vitest';

import type { GitOutcome } from './git.js';
import { GitHubIssuesSource } from './github-issues-source.js';
import { GitHubPublicationSource } from './github-publication.js';

/**
 * **The characterization** the shared GitHub plumbing had to preserve (ADR-0041
 * D-F).
 *
 * Two functions named `readBoundedJson` lived in two adapters with **opposite
 * error semantics**: the tracker throws a named `UsageError` for a body it
 * cannot read, a body over the cap, and a body that is not JSON; the
 * publication path answers `null` for all three, because there "the status and
 * the read-back are what the record leans on, not the prose". Both are right,
 * and merging them would have changed one.
 *
 * These assertions are **green before and after** the unification, and that is
 * what a characterization test is for. Their teeth point at exactly one risk:
 * if the shared function ever collapses the two behaviours into one, the
 * divergence assertions below go red. They are written through each adapter's
 * public surface rather than against the private function, so they pin the
 * behaviour a caller sees.
 */

const CONTAINER = 'octo/tiny-orders';

/** A response whose body cannot be read at all — the socket died mid-body. */
const unreadable = (): Response =>
  ({
    ok: true,
    status: 200,
    headers: new Headers(),
    text: () => Promise.reject(new Error('the socket closed mid-body')),
    json: () => Promise.reject(new Error('the socket closed mid-body')),
  }) as unknown as Response;

/** A body one byte past the megabyte cap both adapters carry. */
const oversized = (status = 200) =>
  new Response(`"${'a'.repeat(1_048_576)}"`, {
    status,
    headers: { 'content-type': 'application/json' },
  });

const notJson = (status = 200) =>
  new Response('<html>a proxy said no</html>', {
    status,
    headers: { 'content-type': 'text/html' },
  });

const tracker = (response: () => Response) =>
  new GitHubIssuesSource({
    token: 'opaque',
    apiBase: 'https://api.github.test',
    fetchImpl: () => Promise.resolve(response()),
  });

const stubGit = async (_cwd: string, args: readonly string[]): Promise<GitOutcome> =>
  args[0] === 'config'
    ? { ok: true, stdout: 'https://github.com/octo/tiny-orders.git\n', stderr: '' }
    : { ok: true, stdout: 'refs/heads/main\n', stderr: '' };

const publication = (response: () => Response) =>
  new GitHubPublicationSource({
    root: '/nowhere',
    token: 'opaque',
    apiBase: 'https://api.github.com',
    gitImpl: stubGit,
    fetchImpl: () => Promise.resolve(response()),
  });

const TARGET: PublicationTarget = {
  provider: 'github',
  container: CONTAINER,
  host: 'github.com',
  baseBranch: 'main',
};

const openPullRequest = (response: () => Response) =>
  publication(response).openPullRequest({
    target: TARGET,
    head: 'continuity/candidate/run-000000000001',
    base: 'main',
    title: 'A candidate',
    body: 'What it changes.',
  });

describe('the tracker refuses a malformed body by name', () => {
  it('refuses a body it could not read', async () => {
    await expect(tracker(unreadable).observeOpenIssues(CONTAINER)).rejects.toThrow(
      /body that could not be read/,
    );
  });

  it('refuses a body past the cap, unparsed, and says the cap', async () => {
    await expect(tracker(oversized).observeOpenIssues(CONTAINER)).rejects.toThrow(
      /larger than this command reads[\s\S]*against a cap of 1048576/,
    );
  });

  it('refuses a body that is not JSON', async () => {
    await expect(tracker(notJson).observeOpenIssues(CONTAINER)).rejects.toThrow(/is not JSON/);
  });

  /**
   * Every refusal says what was not recorded, and the unparseable body says it
   * in its own words — "The malformed body was discarded, not recorded" — which
   * is characterized here rather than smoothed, because prose a person reads is
   * part of what a refusal is.
   */
  it('says what was not recorded, every time', async () => {
    for (const response of [unreadable, oversized, notJson]) {
      await expect(tracker(response).observeOpenIssues(CONTAINER)).rejects.toThrow(
        /not recorded|[Nn]othing was recorded/,
      );
    }
  });
});

describe('the publication path answers rather than throwing', () => {
  it('reports a pull request it cannot read as absent, and does not throw', async () => {
    for (const response of [unreadable, oversized, notJson]) {
      const outcome = await openPullRequest(response);
      expect(outcome.status).toBe(200);
      expect(outcome.pullRequest).toBeNull();
      expect(outcome.detail).toMatch(/without a pull request number, url and state/);
    }
  });

  it('carries the provider’s status through a refusal whose body is unreadable', async () => {
    const outcome = await openPullRequest(() => notJson(422));
    expect(outcome.status).toBe(422);
    expect(outcome.pullRequest).toBeNull();
    // No message could be recovered, so none is invented.
    expect(outcome.detail).toBeUndefined();
  });
});

describe('the two error modes stay two', () => {
  it('one adapter throws and the other answers, for the same malformed body', async () => {
    const thrown = await tracker(notJson)
      .observeOpenIssues(CONTAINER)
      .then(
        () => null,
        (error: unknown) => error,
      );
    expect(thrown).toBeInstanceOf(Error);

    const answered = await openPullRequest(notJson);
    expect(answered.pullRequest).toBeNull();
  });
});
