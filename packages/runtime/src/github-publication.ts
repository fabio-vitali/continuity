import { UsageError, type PublicationPort, type PublicationTarget } from '@continuity/core';

import { runGit, type GitOutcome } from './git.js';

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

/** Where a candidate may be pushed. Everything else is refused by name. */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

/** The provider's own public host, and the default the poll already uses. */
const GITHUB_HOST = 'github.com';
const GITHUB_PUBLIC_API_BASE = 'https://api.github.com';

/** Bounded so a wedged git can never hold a Run open. */
const DEFAULT_GIT_TIMEOUT_MS = 60_000;

/**
 * `<owner>/<repo>`, in the characters the provider permits — the same shape the
 * tracker adapter judges a polled container by.
 */
const CONTAINER_PATTERN =
  /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}\/[A-Za-z0-9._-]{1,100}$/;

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
}

export class GitHubPublicationSource implements PublicationPort {
  readonly #root: string;
  readonly #token: string;
  readonly #apiBase: string;
  readonly #gitTimeoutMs: number;
  readonly #gitImpl: ((cwd: string, args: readonly string[]) => Promise<GitOutcome>) | undefined;

  constructor(options: GitHubPublicationSourceOptions) {
    this.#root = options.root;
    this.#token = options.token;
    this.#apiBase = options.apiBase ?? GITHUB_PUBLIC_API_BASE;
    this.#gitTimeoutMs = options.gitTimeoutMs ?? DEFAULT_GIT_TIMEOUT_MS;
    this.#gitImpl = options.gitImpl;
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
    if (this.#gitImpl) return this.#gitImpl(this.#root, args);
    return runGit({ cwd: this.#root, args, timeoutMs: this.#gitTimeoutMs });
  }
}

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
