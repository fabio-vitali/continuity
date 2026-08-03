import {
  CANDIDATE_REF_PREFIX,
  UsageError,
  type BaseBranchRelation,
  type ObservedPullRequest,
  type OpenPullRequestRequest,
  type PublicationPort,
  type PublicationTarget,
  type PullRequestOutcome,
  type PushCandidateRequest,
  type PushOutcome,
} from '@continuity/core';

import { runGit, type GitOutcome } from './git.js';
import {
  bounded as boundedText,
  CONTAINER_PATTERN,
  GITHUB_PUBLIC_API_BASE,
  LOOPBACK_HOSTS,
  readBoundedJson,
  resolveApiBase as resolveSharedApiBase,
} from './github-plumbing.js';

/**
 * The publication adapter: the **only** file in this product that can change
 * anything at a provider (ADR-0029 D-D, D-G).
 *
 * It has two operations that write and several that read, and the asymmetry is
 * the design. What writes is exactly: create the candidate ref, and open the
 * pull request. There is no merge call, no mergeability read, no branch
 * deletion, no pull-request close, no comment, no label, no review request, and
 * no status or check-run write — not disabled, absent, with nowhere for one to
 * be added. Guard 14 refuses one in any tracked source, so "may not merge" is a
 * fact about the code rather than a promise in prose.
 *
 * **Two credentials, two powers, named apart.**
 *
 * - The **push carries no Continuity credential at all**. Git authenticates the
 *   way the operator already pushes — an SSH key, a keychain helper, whatever
 *   their OS holds — and every credential Continuity itself reads is stripped
 *   from the git child's environment (`git.ts`), so the push structurally cannot
 *   use the pull request's credential. `GIT_TERMINAL_PROMPT=0` makes a missing
 *   credential fail closed instead of hanging a Run on a prompt.
 * - The **pull request reads `CONTINUITY_GITHUB_PUBLISH_TOKEN`, and nothing
 *   else**. No `GITHUB_TOKEN` fallback: inside GitHub Actions that variable is
 *   an ambient write token, which is exactly the configuration in which a
 *   fallback would let an unattended process publish. No `CONTINUITY_GITHUB_TOKEN`
 *   either: one variable for both powers would hand the read-only poll a
 *   credential that can write. The value arrives from a composition root as an
 *   opaque string and is placed only in the request's Authorization header — it
 *   enters no port type, no event, no evidence payload, no span attribute, no
 *   error message, and no URL.
 */

/** The provider's own public host. Where a candidate may be pushed is bounded
 * by {@link LOOPBACK_HOSTS} and the configured API base, both shared with the
 * tracker adapter (`github-plumbing.ts`). */
const GITHUB_HOST = 'github.com';

/** Bounded so a wedged git can never hold a Run open. */
const DEFAULT_GIT_TIMEOUT_MS = 60_000;

/** One bounded request. No retries, no backoff, no streaming. */
const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Provider or git text, sanitized, bounded and **trimmed** — the one difference
 * from the tracker's call, and it is a parameter rather than a second function:
 * this text lands inside a recorded sentence.
 */
function bounded(text: string): string {
  return boundedText(text, { trim: true });
}

/** `git@host:owner/repo(.git)` — the scp-like form git accepts and `URL` does not. */
const SCP_LIKE = /^(?:[A-Za-z0-9._-]+@)?([A-Za-z0-9._:-]+):(.+)$/;

export interface GitHubPublicationSourceOptions {
  /** The consumer repository. Read-only to this class, always. */
  readonly root: string;
  /** The owner's credential for the pull request, opaque, from a composition root. */
  readonly token: string;
  /**
   * Where the provider's API lives. It bounds the hosts a candidate may be
   * pushed to as well: pushing to one provider and opening a pull request at
   * another is not one effect.
   */
  readonly apiBase?: string;
  readonly gitTimeoutMs?: number;
  /** Injected by tests; defaults to the real git child. */
  readonly gitImpl?: (cwd: string, args: readonly string[]) => Promise<GitOutcome>;
  /** Injected by tests; defaults to the platform fetch. */
  readonly fetchImpl?: typeof globalThis.fetch;
}

export class GitHubPublicationSource implements PublicationPort {
  readonly #root: string;
  readonly #token: string;
  readonly #apiBase: string;
  readonly #gitTimeoutMs: number;
  readonly #gitImpl: ((cwd: string, args: readonly string[]) => Promise<GitOutcome>) | undefined;
  readonly #fetch: typeof globalThis.fetch;

  constructor(options: GitHubPublicationSourceOptions) {
    this.#root = options.root;
    this.#token = options.token;
    this.#apiBase = options.apiBase ?? GITHUB_PUBLIC_API_BASE;
    this.#gitTimeoutMs = options.gitTimeoutMs ?? DEFAULT_GIT_TIMEOUT_MS;
    this.#gitImpl = options.gitImpl;
    this.#fetch = options.fetchImpl ?? globalThis.fetch;
  }

  async resolveTarget(): Promise<PublicationTarget> {
    const remote = await this.#git(['config', '--get', 'remote.origin.url']);
    const url = remote.ok ? remote.stdout.trim() : '';
    if (url.length === 0) {
      throw new UsageError(
        'This repository has no `origin` remote, so there is nowhere to publish a candidate ' +
          'branch. Continuity publishes to the repository’s own remote and to nothing else: it ' +
          'never invents a destination, and it never pushes into a repository you only pointed ' +
          'it at. Add the remote you already push to, then try again.',
      );
    }

    const parsed = parseRemote(url);
    if (!parsed) {
      throw new UsageError(
        'This repository’s `origin` remote is not one a candidate can be published to. ' +
          'Continuity accepts an https:// remote, an ssh:// or git@host:owner/repo remote, or ' +
          'http:// on a loopback host — the same bounding the tracker read already has. A local ' +
          'path or a git:// remote is refused: an unauthenticated or unbounded destination is ' +
          'not one a recorded permission can name.',
      );
    }
    const allowedHosts = this.#allowedHosts();
    if (!allowedHosts.has(parsed.host)) {
      throw new UsageError(
        `This repository’s \`origin\` remote points at ${parsed.host}, and this version publishes ` +
          `only to ${[...allowedHosts].sort().join(' or ')}. Pushing a branch to one provider and ` +
          'opening a pull request at another is not one effect, so it is refused rather than ' +
          'split. Nothing was published.',
      );
    }
    if (!CONTAINER_PATTERN.test(parsed.container)) {
      throw new UsageError(
        `This repository’s \`origin\` remote does not name a repository the provider would ` +
          'recognise — a candidate is published to one container in the provider’s own shape, ' +
          '<owner>/<repo>. Nothing was published.',
      );
    }

    // A detached HEAD is not refused here: a grant can be recorded from one, and
    // the preflight is where a Run that would have to choose a base refuses.
    const branch = await this.#git(['symbolic-ref', '--quiet', '--short', 'HEAD']);
    const baseBranch = branch.ok && branch.stdout.trim().length > 0 ? branch.stdout.trim() : null;

    return { provider: 'github', container: parsed.container, host: parsed.host, baseBranch };
  }

  assertPublishCredential(): void {
    if (this.#token.length > 0) return;
    throw new UsageError(
      'Opening a pull request needs the owner’s credential, and none is in the environment. Set ' +
        'CONTINUITY_GITHUB_PUBLISH_TOKEN. It is deliberately its own variable: the token that ' +
        'reads a tracker should not be one that can write, and GITHUB_TOKEN is not accepted here ' +
        'at all, because inside a CI runner that name is an ambient write token and a fallback ' +
        'would let an unattended process publish.\n' +
        'It needs one permission on the one repository being published to: a fine-grained token ' +
        'scoped to that repository, with Pull requests: read and write, and nothing else. It ' +
        'never needs write access to contents — Continuity hands git no credential at all, and ' +
        'the push authenticates the way you already push.\n' +
        'Continuity stores no credential: it reads the variable at the moment of use and keeps it ' +
        'out of the ledger, the Profile, logs, prompts, and any agent’s environment.\n' +
        'Nothing was published.',
    );
  }

  async remoteRefSha(target: PublicationTarget, ref: string): Promise<string | null> {
    assertCandidateRef(ref);
    return this.#lsRemote(target, ref);
  }

  /**
   * The base branch's own sha (ADR-0036 D-D), asked at **two** moments since
   * ADR-0059 D-A: once in the preflight, before anything is spent, and once at
   * the moment of publishing, where it always was.
   *
   * The ref is **not** a parameter: it is built here from the `baseBranch` the
   * passed target itself resolved, so a caller cannot name one. `null` means the
   * provider reports no ref there; a remote that could not be read **throws**,
   * because "the provider reported no such branch" and "Continuity could not
   * ask" are two different facts and everything downstream now decides on the
   * difference (ADR-0059 D-C).
   */
  async baseBranchSha(target: PublicationTarget): Promise<string | null> {
    return this.#lsRemote(target, assertBaseBranchRef(target));
  }

  /**
   * **One discriminator, two reads, stated once** (ADR-0059 D-C).
   *
   * `--exit-code` answers 2 for "no matching ref" with empty stderr, which is a
   * fact rather than a failure; an unreachable or refusing remote answers with
   * stderr text, and that is a refusal a caller must be able to tell apart from
   * an absent ref. Until increment 36 only the candidate-ref read held the
   * distinction and the base-branch read collapsed both into `null` — while its
   * own docstring claimed otherwise. It lives here so that a later change cannot
   * move one read without the other.
   *
   * Which refs each caller may ask about stays each caller's own assertion: this
   * method is reached only after one of them has run.
   */
  async #lsRemote(target: PublicationTarget, ref: string): Promise<string | null> {
    const remote = await this.#remoteUrl();
    const listed = await this.#git(['ls-remote', '--exit-code', '--', remote, ref]);
    if (!listed.ok && listed.stdout.trim().length === 0) {
      const detail = bounded(listed.stderr);
      if (detail.length > 0) {
        throw new UsageError(
          `The remote at ${target.host} could not be read for ${target.container}: ${detail}\n` +
            'Continuity hands git no credential: it authenticates the way you already push, and ' +
            'it will not stop to prompt. Check that your own git configuration can reach this ' +
            'remote. Nothing was published.',
        );
      }
      return null;
    }
    const sha = listed.stdout.trim().split(/\s+/)[0] ?? '';
    return /^[0-9a-f]{40,64}$/.test(sha) ? sha : null;
  }

  /**
   * One bounded read-only git question in the **consumer's own repository**
   * (ADR-0036 D-D): does what the provider reported contain what the candidate
   * was built on, and if not, how many commits does the second have that the
   * first does not.
   *
   * A revision this repository does not hold is answered **unknown** in both
   * fields, and so is a git that could not be run. Unknown is a recorded value;
   * a zero would be a claim nobody observed.
   */
  async baseBranchRelation(
    baseBranchSha: string,
    baseRevision: string,
  ): Promise<BaseBranchRelation> {
    const unknown: BaseBranchRelation = {
      containsBaseRevision: null,
      commitsNotOnBaseBranch: null,
    };
    const held = await this.#git(['cat-file', '-e', `${baseBranchSha}^{commit}`]);
    if (!held.ok) return unknown;
    const contains = await this.#git(['merge-base', '--is-ancestor', baseRevision, baseBranchSha]);
    if (contains.ok) return { containsBaseRevision: true, commitsNotOnBaseBranch: 0 };
    const counted = await this.#git([
      'rev-list',
      '--count',
      `${baseBranchSha}..${baseRevision}`,
      '--',
    ]);
    if (!counted.ok) return unknown;
    const carried = Number.parseInt(counted.stdout.trim(), 10);
    return Number.isInteger(carried) && carried >= 0
      ? { containsBaseRevision: false, commitsNotOnBaseBranch: carried }
      : unknown;
  }

  /**
   * The **fifth** provider read, and it changes nothing (ADR-0047 D-E): the pull
   * request this provider already holds for the candidate's head, or `null`.
   *
   * The head is not free — `assertCandidateRef` refuses anything outside the
   * reserved namespace, exactly as the base branch is refused as a parameter —
   * and the response is structurally discarded to four fields. Everything else
   * the provider says about a pull request dies here.
   *
   * A `GET` on the same collection the one `POST` writes to. The write surface
   * is still exactly two operations and this method has no way to become a
   * third.
   */
  async pullRequestForHead(
    target: PublicationTarget,
    ref: string,
  ): Promise<ObservedPullRequest | null> {
    assertCandidateRef(ref);
    const owner = target.container.split('/')[0] ?? '';
    const head = `${owner}:${ref.replace(/^refs\/heads\//, '')}`;
    const base = resolveApiBase(this.#apiBase);
    const url = new URL(
      `${base.pathname.replace(/\/$/, '')}/repos/${target.container}/pulls`,
      base,
    );
    url.searchParams.set('head', head);
    url.searchParams.set('state', 'all');
    url.searchParams.set('per_page', '1');
    let response: Response;
    try {
      response = await this.#fetch(url, {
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
        `The pull requests at ${base.host} could not be read for ${target.container}: ` +
          `${bounded((error as Error).message)}\nNothing was published.`,
      );
    }
    if (!response.ok) {
      throw new UsageError(
        `The pull requests at ${base.host} could not be read for ${target.container}: the ` +
          `provider answered ${response.status}.\nNothing was published.`,
      );
    }
    const payload = await readBoundedJson(response, { kind: 'answer-null' });
    if (!Array.isArray(payload)) return null;
    for (const item of payload) {
      if (item === null || typeof item !== 'object') continue;
      const record = item as Record<string, unknown>;
      const number = record['number'];
      const baseRef = (record['base'] as { ref?: unknown } | undefined)?.ref;
      if (typeof number !== 'number' || !Number.isInteger(number) || number < 1) continue;
      return {
        number,
        url: typeof record['html_url'] === 'string' ? record['html_url'] : '',
        state: typeof record['state'] === 'string' ? record['state'] : 'unknown',
        base: typeof baseRef === 'string' ? baseRef : '',
      };
    }
    return null;
  }

  /**
   * **The first of two operations that change anything at the provider.**
   *
   * One explicit refspec, one ref, into one reserved namespace. The refspec is
   * built from the commit and the ref alone — there is no place for a flag, a
   * pattern, or a leading `+`, so a force push is not disabled, it is
   * unrepresentable.
   */
  async pushCandidate(request: PushCandidateRequest): Promise<PushOutcome> {
    assertCandidateRef(request.ref);
    const remote = await this.#remoteUrl();
    const refspec = `${request.commit}:${request.ref}`;
    const startedAt = Date.now();
    // The push runs in Continuity's own clone and names the consumer's remote by
    // URL, never by the clone's `origin`: the clone's origin is a local path
    // into the operator's own repository, and writing refs there would put
    // Continuity inside a repository it only ever reads.
    const pushed = await this.#gitIn(request.workspacePath, ['push', '--', remote, refspec]);
    const detail = bounded(pushed.ok ? '' : pushed.stderr);
    return {
      reportedSuccess: pushed.ok,
      host: request.target.host,
      refspec,
      durationMs: Math.max(0, Date.now() - startedAt),
      ...(detail.length === 0 ? {} : { detail }),
    };
  }

  /**
   * **The second, and the last.** One `POST`, bounded, with the credential in a
   * header and nowhere else. The response is structurally discarded to three
   * fields: everything the provider says about the pull request beyond its
   * number, its url and its state dies here.
   */
  async openPullRequest(request: OpenPullRequestRequest): Promise<PullRequestOutcome> {
    const base = resolveApiBase(this.#apiBase);
    const url = new URL(
      `${base.pathname.replace(/\/$/, '')}/repos/${request.target.container}/pulls`,
      base,
    );
    const startedAt = Date.now();
    let response: Response;
    try {
      response = await this.#fetch(url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.#token}`,
          accept: 'application/vnd.github+json',
          'content-type': 'application/json',
          'x-github-api-version': '2022-11-28',
          'user-agent': 'continuity',
        },
        body: JSON.stringify({
          title: request.title,
          head: request.head,
          base: request.base,
          body: request.body,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      return {
        status: 0,
        host: base.host,
        durationMs: Math.max(0, Date.now() - startedAt),
        pullRequest: null,
        detail: `the provider could not be reached: ${bounded((error as Error).message)}`,
      };
    }

    const durationMs = Math.max(0, Date.now() - startedAt);
    // A body that cannot be read or parsed answers `null`: the status and the
    // read-back are what the record leans on, not the prose.
    const payload = await readBoundedJson(response, { kind: 'answer-null' });
    if (!response.ok) {
      const message =
        payload !== null && typeof payload === 'object' && 'message' in payload
          ? bounded(String((payload as { message: unknown }).message))
          : '';
      return {
        status: response.status,
        host: base.host,
        durationMs,
        pullRequest: null,
        ...(message.length === 0 ? {} : { detail: message }),
      };
    }

    const opened = toPullRequest(payload);
    return {
      status: response.status,
      host: base.host,
      durationMs,
      pullRequest: opened,
      ...(opened === null
        ? { detail: 'the provider answered without a pull request number, url and state' }
        : {}),
    };
  }

  /** The remote URL, read fresh. It stays inside this class and reaches no record. */
  async #remoteUrl(): Promise<string> {
    const remote = await this.#git(['config', '--get', 'remote.origin.url']);
    const url = remote.ok ? remote.stdout.trim() : '';
    if (url.length === 0) {
      throw new UsageError(
        'This repository has no `origin` remote, so there is nowhere to publish a candidate ' +
          'branch. Nothing was published.',
      );
    }
    return url;
  }

  /** The hosts a candidate may be pushed to: the provider's own, and the configured API's. */
  #allowedHosts(): Set<string> {
    const hosts = new Set<string>([GITHUB_HOST]);
    try {
      hosts.add(new URL(this.#apiBase).host);
    } catch {
      // An unusable API base is the pull request's problem, not the push's; it
      // is reported when a request is actually built.
    }
    return hosts;
  }

  #git(args: readonly string[]): Promise<GitOutcome> {
    return this.#gitIn(this.#root, args);
  }

  #gitIn(cwd: string, args: readonly string[]): Promise<GitOutcome> {
    if (this.#gitImpl) return this.#gitImpl(cwd, args);
    return runGit({ cwd, args, timeoutMs: this.#gitTimeoutMs });
  }
}

/**
 * Every ref this adapter **writes**, and every ref it reads about a candidate,
 * lives in the reserved candidate namespace. Unreachable in practice — the ref
 * is computed from the Run id — and asserted anyway, because "Continuity never
 * pushes outside its own namespace" should be a property of the code and not of
 * its callers.
 *
 * From increment 28 the adapter also **reads one ref outside that namespace**:
 * the base branch, through {@link baseBranchSha}, under its own assertion
 * (ADR-0036 D-D). The two are kept apart on purpose. This one still guards
 * everything the push touches and is not weakened by a byte; the other admits
 * exactly one ref, which the target itself resolved and no caller can name.
 */
function assertCandidateRef(ref: string): void {
  if (ref.startsWith(CANDIDATE_REF_PREFIX) && ref.length > CANDIDATE_REF_PREFIX.length) return;
  throw new UsageError(
    `Continuity publishes only into ${CANDIDATE_REF_PREFIX}, and "${ref}" is outside it. ` +
      'Nothing was published.',
  );
}

/** An ordinary branch name: no leading dash, no path tricks, no whitespace. */
const BRANCH_NAME = /^(?!-)[A-Za-z0-9._\-/]{1,255}$/;

/**
 * The one ref outside the candidate namespace this adapter may read, and it is
 * not a parameter (ADR-0036 D-D): it is `refs/heads/` plus the `baseBranch` the
 * passed target itself resolved from the consumer repository's own HEAD.
 *
 * A detached HEAD, an empty name, or a name that is not an ordinary branch is
 * refused **by name** rather than read. The read changes nothing at the
 * provider, and it still refuses: a read that could be pointed anywhere is a
 * read somebody will eventually point somewhere.
 */
function assertBaseBranchRef(target: PublicationTarget): string {
  const branch = target.baseBranch;
  if (
    branch === null ||
    branch.length === 0 ||
    branch.includes('..') ||
    !BRANCH_NAME.test(branch)
  ) {
    throw new UsageError(
      'Continuity reads exactly one branch it did not choose — the one this repository’s HEAD is ' +
        `on — and "${branch ?? 'a detached HEAD'}" is not one it can name. Nothing was read, and ` +
        'nothing was published.',
    );
  }
  return `refs/heads/${branch}`;
}

/** The provider's answer, reduced to the three fields a record may carry. */
function toPullRequest(payload: unknown): { number: number; url: string; state: string } | null {
  if (payload === null || typeof payload !== 'object') return null;
  const entry = payload as Record<string, unknown>;
  const number = entry['number'];
  const url = entry['html_url'];
  const state = entry['state'];
  if (typeof number !== 'number' || typeof url !== 'string' || typeof state !== 'string') {
    return null;
  }
  return { number, url, state };
}

/** The shared rule, with this adapter's own closing sentence. */
const resolveApiBase = (value: string): URL =>
  resolveSharedApiBase(value, 'Nothing was published.');

/**
 * A git remote URL, reduced to the two facts a publication needs: the host, and
 * `<owner>/<repo>`. The URL itself goes no further than this function — it can
 * carry userinfo, and a value that can carry a credential belongs in no record.
 */
function parseRemote(url: string): { host: string; container: string } | null {
  const container = (path: string): string | null => {
    const trimmed = path
      .replace(/^\/+/, '')
      .replace(/\/+$/, '')
      .replace(/\.git$/, '');
    const segments = trimmed.split('/');
    return segments.length === 2 && segments[0] && segments[1]
      ? `${segments[0]}/${segments[1]}`
      : null;
  };

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return null;
    }
    const admissible =
      parsed.protocol === 'https:' ||
      parsed.protocol === 'ssh:' ||
      (parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname));
    if (!admissible) return null;
    const named = container(parsed.pathname);
    return named ? { host: parsed.host, container: named } : null;
  }

  const scp = SCP_LIKE.exec(url);
  if (!scp) return null;
  const [, host, path] = scp;
  if (!host || !path) return null;
  const named = container(path);
  return named ? { host, container: named } : null;
}
