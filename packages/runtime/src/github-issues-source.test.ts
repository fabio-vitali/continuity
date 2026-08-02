import { createHash } from 'node:crypto';

import { canonicalJson } from '@continuity/contracts/runtime';
import { UsageError } from '@continuity/core';
import { describe, expect, it } from 'vitest';

import { GITHUB_PUBLIC_API_BASE, GitHubIssuesSource } from './github-issues-source.js';

/**
 * The adapter, hermetically, with an injected `fetchImpl` — exactly as
 * `anthropic-messages-source.test.ts` does. What is asserted here is the
 * request Continuity actually makes, the fields it keeps, the far larger set it
 * discards, and every refusal (ADR-0028 D-C, D-I).
 */

// Assembled at runtime so no tracked file carries a token-shaped literal; the
// value still looks exactly like a real credential to guard 8 and to the
// masking layer.
const TOKEN = `${['github', 'pat', '11ABCDEFG'].join('_')}${'0123456789'.repeat(4)}`;

interface RecordedCall {
  readonly url: string;
  readonly init: RequestInit;
}

function issue(overrides: Record<string, unknown> = {}) {
  return {
    node_id: 'I_kwDOAbCdEf4AbCdE',
    number: 41,
    title: 'The outbox dispatches twice under retry',
    body: 'Steps to reproduce…',
    html_url: 'https://github.com/octo/tiny-orders/issues/41',
    state: 'open',
    // Everything below is what the adapter must discard structurally.
    user: { login: 'someone', id: 7 },
    labels: [{ name: 'bug' }],
    assignees: [{ login: 'someone' }],
    milestone: { title: 'v2' },
    comments: 4,
    reactions: { '+1': 3 },
    ...overrides,
  };
}

function respondingWith(payload: unknown, init: { status?: number; link?: string } = {}) {
  const calls: RecordedCall[] = [];
  const impl: typeof globalThis.fetch = async (input, requestInit) => {
    calls.push({ url: String(input), init: requestInit ?? {} });
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (init.link !== undefined) headers['link'] = init.link;
    return new Response(typeof payload === 'string' ? payload : JSON.stringify(payload), {
      status: init.status ?? 200,
      headers,
    });
  };
  return { impl, calls };
}

const sourceWith = (
  impl: typeof globalThis.fetch,
  options: { token?: string; apiBase?: string } = {},
) =>
  new GitHubIssuesSource({
    token: options.token ?? TOKEN,
    ...(options.apiBase === undefined ? {} : { apiBase: options.apiBase }),
    fetchImpl: impl,
  });

describe('the GitHub issues adapter', () => {
  it('makes one bounded, deterministic GET of the named container', async () => {
    const { impl, calls } = respondingWith([issue()]);
    await sourceWith(impl).observeOpenIssues('octo/tiny-orders');

    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? '');
    expect(`${url.origin}${url.pathname}`).toBe(
      `${GITHUB_PUBLIC_API_BASE}/repos/octo/tiny-orders/issues`,
    );
    // Bounded and deterministic: open only, one page at the provider's maximum,
    // and an order that does not depend on when the poll happened to run.
    expect(url.searchParams.get('state')).toBe('open');
    expect(url.searchParams.get('per_page')).toBe('100');
    expect(url.searchParams.get('sort')).toBe('created');
    expect(url.searchParams.get('direction')).toBe('asc');
    expect(calls[0]?.init.method ?? 'GET').toBe('GET');
    // No retries, no backoff, no streaming — and a bounded request timeout,
    // which is the one place this adapter is stricter than the model adapter.
    expect(calls[0]?.init.signal).toBeDefined();
  });

  it('sends the credential in the header and nowhere else', async () => {
    const { impl, calls } = respondingWith([issue()]);
    await sourceWith(impl).observeOpenIssues('octo/tiny-orders');

    const headers = new Headers(calls[0]?.init.headers);
    expect(headers.get('authorization')).toBe(`Bearer ${TOKEN}`);
    expect(headers.get('accept')).toBe('application/vnd.github+json');
    expect(calls[0]?.url).not.toContain(TOKEN);
  });

  it('reads the immutable node id, and keeps nothing the record has no field for', async () => {
    const { impl } = respondingWith([issue()]);
    const observation = await sourceWith(impl).observeOpenIssues('octo/tiny-orders');

    expect(observation.issues).toEqual([
      {
        itemId: 'I_kwDOAbCdEf4AbCdE',
        displayKey: '41',
        title: 'The outbox dispatches twice under retry',
        url: 'https://github.com/octo/tiny-orders/issues/41',
        contentDigest: `sha256:${createHash('sha256')
          .update(
            canonicalJson({
              body: 'Steps to reproduce…',
              title: 'The outbox dispatches twice under retry',
            }),
          )
          .digest('hex')}`,
      },
    ]);
    // Structural discard: the body, the labels, the assignees, the author, the
    // milestone and the comment count die here, because there is no field for
    // them to land in.
    const serialized = JSON.stringify(observation);
    for (const discarded of ['Steps to reproduce', 'bug', 'someone', 'v2', 'reactions']) {
      expect(serialized, discarded).not.toContain(discarded);
    }
  });

  it('names the host it reached, so no poll is ambiguous about where the credential went', async () => {
    const { impl } = respondingWith([]);
    const observation = await sourceWith(impl, {
      apiBase: 'http://127.0.0.1:8123',
    }).observeOpenIssues('octo/tiny-orders');
    expect(observation.host).toBe('127.0.0.1:8123');
    expect(observation.provider).toBe('github');
    expect(observation.container).toBe('octo/tiny-orders');
  });

  it('skips pull requests and counts them, because a pull request is not an ask', async () => {
    const { impl } = respondingWith([
      issue({ node_id: 'I_a', number: 1 }),
      issue({
        node_id: 'PR_b',
        number: 2,
        pull_request: { url: 'https://api.github.com/repos/octo/tiny-orders/pulls/2' },
      }),
      issue({ node_id: 'I_c', number: 3 }),
    ]);
    const observation = await sourceWith(impl).observeOpenIssues('octo/tiny-orders');

    expect(observation.itemsRead).toBe(3);
    expect(observation.pullRequestsSkipped).toBe(1);
    expect(observation.issues.map((entry) => entry.itemId)).toEqual(['I_a', 'I_c']);
  });

  it('orders by immutable id, never by the provider’s response order', async () => {
    const { impl } = respondingWith([
      issue({ node_id: 'I_c', number: 3 }),
      issue({ node_id: 'I_a', number: 1 }),
      issue({ node_id: 'I_b', number: 2 }),
    ]);
    const observation = await sourceWith(impl).observeOpenIssues('octo/tiny-orders');
    expect(observation.issues.map((entry) => entry.itemId)).toEqual(['I_a', 'I_b', 'I_c']);
  });

  it('says when more than one page exists, and never caps silently', async () => {
    const single = respondingWith([issue()]);
    expect((await sourceWith(single.impl).observeOpenIssues('octo/x')).morePagesExist).toBe(false);

    const linked = respondingWith([issue()], {
      link: '<https://api.github.com/repositories/1/issues?page=2>; rel="next"',
    });
    expect((await sourceWith(linked.impl).observeOpenIssues('octo/x')).morePagesExist).toBe(true);

    // A full page with no `next` link is ambiguous, and the ambiguity resolves
    // toward "there may be more". Reporting "that is all" would be the silent
    // cap this adapter may never make.
    const full = respondingWith(
      Array.from({ length: 100 }, (_, index) => issue({ node_id: `I_${index}`, number: index })),
    );
    expect((await sourceWith(full.impl).observeOpenIssues('octo/x')).morePagesExist).toBe(true);
  });

  it('sanitizes and bounds the observed title', async () => {
    const { impl } = respondingWith([
      issue({ title: `token: ${TOKEN} in /Users/someone/secret/notes.md` }),
    ]);
    const observation = await sourceWith(impl).observeOpenIssues('octo/x');
    const title = observation.issues[0]?.title ?? '';
    expect(title).not.toContain(TOKEN);
    expect(title).not.toContain('/Users/someone');

    const long = respondingWith([issue({ title: 'x'.repeat(5000) })]);
    const bounded = await sourceWith(long.impl).observeOpenIssues('octo/x');
    expect((bounded.issues[0]?.title ?? '').length).toBeLessThan(1000);
  });

  it('refuses with no credential, naming both variables and the least privilege', async () => {
    const { impl, calls } = respondingWith([issue()]);
    await expect(sourceWith(impl, { token: '' }).observeOpenIssues('octo/x')).rejects.toThrow(
      UsageError,
    );
    await expect(sourceWith(impl, { token: '' }).observeOpenIssues('octo/x')).rejects.toThrowError(
      /CONTINUITY_GITHUB_TOKEN[\s\S]*GITHUB_TOKEN/,
    );
    await expect(sourceWith(impl, { token: '' }).observeOpenIssues('octo/x')).rejects.toThrowError(
      /Issues: read/,
    );
    // Fails closed: nothing was read.
    expect(calls).toHaveLength(0);
  });

  it('refuses a container that is not <owner>/<repo>, before anything is built', async () => {
    const { impl, calls } = respondingWith([issue()]);
    for (const container of [
      'octo',
      'octo/tiny-orders/extra',
      '/tiny-orders',
      'octo/',
      'octo/../../etc',
      'octo/tiny orders',
      'https://github.com/octo/tiny-orders',
      '',
    ]) {
      await expect(sourceWith(impl).observeOpenIssues(container), container).rejects.toThrow(
        UsageError,
      );
    }
    expect(calls).toHaveLength(0);
  });

  it('refuses an API base that is neither https nor loopback http', async () => {
    const { impl, calls } = respondingWith([issue()]);
    for (const apiBase of [
      'http://api.github.com',
      'http://192.168.1.10:9000',
      'ftp://example.invalid',
      'file:///etc/passwd',
      'not a url',
    ]) {
      await expect(
        sourceWith(impl, { apiBase }).observeOpenIssues('octo/x'),
        apiBase,
      ).rejects.toThrow(UsageError);
    }
    // …and admits the two forms it does: real HTTPS, and a loopback fixture.
    const https = respondingWith([]);
    await sourceWith(https.impl, {
      apiBase: 'https://ghe.example.invalid/api/v3',
    }).observeOpenIssues('octo/x');
    const loopback = respondingWith([]);
    await sourceWith(loopback.impl, { apiBase: 'http://localhost:9999' }).observeOpenIssues(
      'octo/x',
    );
    expect(calls).toHaveLength(0);
  });

  it('refuses a non-2xx answer with the status and the provider’s own bounded text', async () => {
    for (const status of [401, 403, 404, 429, 500]) {
      const { impl } = respondingWith({ message: 'Bad credentials' }, { status });
      const error = await sourceWith(impl)
        .observeOpenIssues('octo/x')
        .catch((thrown: unknown) => thrown);
      expect(error, String(status)).toBeInstanceOf(UsageError);
      expect((error as Error).message).toContain(String(status));
      expect((error as Error).message).toContain('Bad credentials');
      expect((error as Error).message).not.toContain(TOKEN);
      expect((error as Error).message).toContain('Nothing was recorded');
    }
  });

  it('refuses a body that is not the shape it requires', async () => {
    for (const payload of [
      'not json at all',
      { message: 'an object, not a page' },
      [{ nope: 1 }],
    ]) {
      const { impl } = respondingWith(payload);
      await expect(
        sourceWith(impl).observeOpenIssues('octo/x'),
        JSON.stringify(payload),
      ).rejects.toThrow(UsageError);
    }
  });

  it('refuses a body over its cap, rather than reading an unbounded one', async () => {
    const oversized = `[${'{"padding":"' + 'x'.repeat(2_000_000) + '"}'}]`;
    const { impl } = respondingWith(oversized);
    const error = await sourceWith(impl)
      .observeOpenIssues('octo/x')
      .catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(UsageError);
    expect((error as Error).message).toMatch(/larger than/);
  });

  it('refuses an unreachable provider without falling back to anything', async () => {
    const impl: typeof globalThis.fetch = async () => {
      throw new TypeError(`connect ECONNREFUSED 127.0.0.1:443 (using ${TOKEN})`);
    };
    const error = await sourceWith(impl)
      .observeOpenIssues('octo/x')
      .catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(UsageError);
    expect((error as Error).message).not.toContain(TOKEN);
    expect((error as Error).message).toContain('Nothing was recorded');
  });
});
