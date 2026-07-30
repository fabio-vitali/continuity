import { createHash } from 'node:crypto';

import { canonicalJson, sanitizeText } from '@continuity/contracts/runtime';
import {
  UsageError,
  type ObservedIssue,
  type TrackerObservation,
  type TrackerObservationPort,
} from '@continuity/core';

import {
  bounded,
  CONTAINER_PATTERN,
  GITHUB_PUBLIC_API_BASE as PUBLIC_API_BASE,
  readBoundedJson,
  resolveApiBase as resolveSharedApiBase,
} from './github-plumbing.js';

/**
 * The tracker adapter: **one bounded, authenticated `GET`** of a repository's
 * open issues, made with the platform's own `fetch`. It is the second of the
 * two files in the product that may reach the network, and a guard enforces
 * exactly that. It is built to `anthropic-messages-source.ts`'s pattern, for
 * the same reasons.
 *
 * **REST, not GraphQL.** One request, reading each item's `node_id` — the same
 * immutable global identity GraphQL exposes as `id`. No query language, no
 * GraphQL error envelope, no SDK: the published bundle declares zero runtime
 * dependencies and this is one bounded request.
 *
 * **Structural discard.** The response is parsed into exactly the fields
 * {@link ObservedIssue} declares, and everything else dies here: the body, the
 * labels, the assignees, the author, the milestone, the comment count — there
 * is no field for any of them to land in. The issue **body never leaves this
 * adapter except as a digest**, which is ADR-0025 D-B's reasoning for the Brief
 * applied again: free text that can carry kilobytes per poll, and the tracker
 * owns the discussion.
 *
 * **The credential is opaque.** It arrives from a composition root, is placed
 * in the request header, and appears in nothing else: no port type, no event,
 * no evidence payload, no span attribute, no error message. Errors are built
 * from the HTTP status and the provider's own bounded, sanitized message;
 * request headers are never serialized.
 *
 * **Nothing here writes.** There is no `POST`, no `PATCH`, no method parameter,
 * and nowhere for one to be added: writing a tracker is §6 step 3's, and a poll
 * that could write would be that increment arriving by accident.
 */
export const GITHUB_PUBLIC_API_BASE = PUBLIC_API_BASE;

/** The provider's own maximum page size. One page, and the readout says so. */
const PAGE_SIZE = 100;

/** One bounded request. No retries, no backoff, no streaming. */
const REQUEST_TIMEOUT_MS = 30_000;

/** How much of an observed title survives into a Signal's summary. */
const MAX_TITLE_LENGTH = 300;

export interface GitHubIssuesSourceOptions {
  /** The owner's credential, handed in as an opaque value by a composition root. */
  readonly token: string;
  /**
   * Where the provider lives. Defaults to the public endpoint. It exists
   * independently of testing — GitHub Enterprise Server is a real deployment
   * and every GitHub client has this setting — and it is bounded: an absolute
   * `https://` URL, or `http://` restricted to a loopback host.
   */
  readonly apiBase?: string;
  /** Injected by tests; defaults to the platform fetch. */
  readonly fetchImpl?: typeof globalThis.fetch;
}

const sha256 = (input: string) => `sha256:${createHash('sha256').update(input).digest('hex')}`;

export class GitHubIssuesSource implements TrackerObservationPort {
  readonly #token: string;
  readonly #apiBase: string;
  readonly #fetch: typeof globalThis.fetch;

  constructor(options: GitHubIssuesSourceOptions) {
    this.#token = options.token;
    this.#apiBase = options.apiBase ?? GITHUB_PUBLIC_API_BASE;
    this.#fetch = options.fetchImpl ?? globalThis.fetch;
  }

  async observeOpenIssues(container: string): Promise<TrackerObservation> {
    // Everything refusable is refused before a request is built, so a poll that
    // cannot read has read nothing rather than half of something.
    assertContainer(container);
    const base = resolveApiBase(this.#apiBase);
    if (!this.#token) {
      throw new UsageError(
        'Reading a tracker needs the owner’s credential, and none is in the environment. Set ' +
          'CONTINUITY_GITHUB_TOKEN, or GITHUB_TOKEN — whichever you already use. Continuity ' +
          'stores no credential: it reads the variable at the moment of use and keeps it out of ' +
          'the ledger, the Profile, logs, prompts, and any agent’s environment.\n' +
          `This command needs read access to issues on ${container} and nothing else: a ` +
          'fine-grained token scoped to that one repository, with Issues: read. A broad ' +
          'account-wide token buys you nothing here.\n' +
          'Nothing was read and nothing was recorded.',
      );
    }

    const url = new URL(`${base.pathname.replace(/\/$/, '')}/repos/${container}/issues`, base);
    url.search = new URLSearchParams({
      state: 'open',
      per_page: String(PAGE_SIZE),
      sort: 'created',
      direction: 'asc',
    }).toString();

    let response: Response;
    try {
      response = await this.#fetch(url, {
        method: 'GET',
        headers: {
          authorization: `Bearer ${this.#token}`,
          accept: 'application/vnd.github+json',
          'x-github-api-version': '2022-11-28',
          'user-agent': 'continuity',
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new UsageError(
        `The tracker at ${base.host} could not be reached: ${bounded((error as Error).message)}. ` +
          'Nothing was recorded, and nothing falls back.',
      );
    }

    if (!response.ok) {
      const providerError = await readProviderError(response);
      throw new UsageError(
        `The tracker at ${base.host} refused the read of ${container} (HTTP ${response.status}` +
          `${providerError ? `; ${providerError}` : ''}). Nothing was recorded.`,
      );
    }

    const payload = await readBoundedJson(response, {
      kind: 'refuse',
      subject: `The tracker at ${base.host}`,
    });
    if (!Array.isArray(payload)) {
      throw new UsageError(
        `The tracker at ${base.host} answered with something that is not a page of issues, so ` +
          'nothing could be read. Nothing was recorded.',
      );
    }

    const issues: ObservedIssue[] = [];
    let pullRequestsSkipped = 0;
    for (const item of payload) {
      if (item === null || typeof item !== 'object') {
        throw new UsageError(
          `The tracker at ${base.host} answered with a page whose entries are not issues. ` +
            'Nothing was recorded.',
        );
      }
      const entry = item as Record<string, unknown>;
      // The REST issues endpoint returns pull requests as issues. A pull
      // request is not an ask, so it is skipped — and counted, and named in the
      // readout. Getting this wrong silently is how a front door becomes a
      // noise source.
      if (entry['pull_request'] !== undefined) {
        pullRequestsSkipped += 1;
        continue;
      }
      issues.push(toObservedIssue(entry, base.host));
    }

    // Ascending immutable-id order, never the provider's response order and
    // never a timestamp: a poll of unchanged issues reads identically twice.
    issues.sort((left, right) =>
      left.itemId < right.itemId ? -1 : left.itemId > right.itemId ? 1 : 0,
    );

    return {
      provider: 'github',
      container,
      host: base.host,
      issues,
      itemsRead: payload.length,
      pullRequestsSkipped,
      // A `next` link is the provider's own answer. A full page without one is
      // ambiguous, and the ambiguity resolves toward "there may be more":
      // reporting "that is all" would be a silent cap.
      morePagesExist: hasNextLink(response) || payload.length >= PAGE_SIZE,
    };
  }
}

function toObservedIssue(entry: Record<string, unknown>, host: string): ObservedIssue {
  const itemId = entry['node_id'];
  const number = entry['number'];
  const title = entry['title'];
  const url = entry['html_url'];
  if (
    typeof itemId !== 'string' ||
    itemId.length === 0 ||
    typeof number !== 'number' ||
    typeof title !== 'string' ||
    typeof url !== 'string'
  ) {
    throw new UsageError(
      `The tracker at ${host} answered with an issue missing the fields an observation needs ` +
        '(its immutable node id, its number, its title, and its url). Nothing was recorded.',
    );
  }
  // The body is read here and dies here: it exists only inside the digest, so
  // "the same ask, and its content has changed" is sayable without the content
  // ever being stored.
  const body = typeof entry['body'] === 'string' ? entry['body'] : '';
  return {
    itemId,
    displayKey: String(number),
    title: sanitizeText(title, { maxLength: MAX_TITLE_LENGTH }).text,
    url,
    contentDigest: sha256(canonicalJson({ body, title })),
  };
}

/** The shared rule, with this command's own closing sentence. */
const resolveApiBase = (value: string): URL => resolveSharedApiBase(value, 'Nothing was read.');

function assertContainer(container: string): void {
  if (CONTAINER_PATTERN.test(container)) return;
  throw new UsageError(
    `"${container}" is not a repository. A poll names one container in the provider’s own ` +
      'shape — <owner>/<repo>, for example octo/tiny-orders — using the characters GitHub ' +
      'permits. Nothing was read.',
  );
}

/** Whether the provider says another page exists. A header read, not pagination. */
function hasNextLink(response: Response): boolean {
  const link = response.headers.get('link');
  return link !== null && /<[^>]+>;\s*rel="next"/.test(link);
}

/** The provider's own message, sanitized and bounded — never the headers. */
async function readProviderError(response: Response): Promise<string | null> {
  try {
    const payload = (await response.json()) as { message?: unknown };
    return typeof payload.message === 'string' ? bounded(payload.message) : null;
  } catch {
    return null;
  }
}
