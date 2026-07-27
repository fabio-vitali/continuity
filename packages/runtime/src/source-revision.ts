import { spawn } from 'node:child_process';

import type { SourceRevision } from '@continuity/contracts/runtime';
import type { SourceRevisionPort } from '@continuity/core';

/**
 * What the workspace a Run targets can say about itself (ADR-0024 D-D).
 *
 * It asks git two bounded, read-only questions — what is HEAD, and does the
 * working tree differ from it — and never writes anything anywhere. A
 * directory that is not a git repository is reported as exactly that: an
 * explicit `untracked` marker, so a reader can tell "there was no revision to
 * name" from "nobody looked".
 *
 * A copy names the copy's own HEAD. That is what the Run actually ran against,
 * and the record claims no more than that. So does a nested workspace: the
 * revision named is the one of the repository the directory *belongs to*, which
 * may be an ancestor, and the dirty flag is that whole repository's — which is
 * what git itself answers (ADR-0024 D-D, sharpened by ADR-0026 D-C's F2).
 */
export interface GitSourceRevisionReaderOptions {
  readonly cwd: string;
  /** Bounded so a wedged git can never hold a Run open. */
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 5000;
/**
 * An object id, in either hash the repository may have been created with:
 * 40 hex characters under git's default sha1 object format, 64 under
 * `--object-format=sha256`. Gating on 40 alone reported a plainly existing
 * sha256 repository as `{untracked: true}` — "there was nothing to look at"
 * about something that was there (ADR-0026 D-C, F1). The shape is still
 * checked rather than trusted: an id is what git prints for a resolved HEAD,
 * and anything else means there was no revision to name.
 */
const HEAD_PATTERN = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

interface GitOutcome {
  readonly ok: boolean;
  readonly stdout: string;
}

export class GitSourceRevisionReader implements SourceRevisionPort {
  readonly #cwd: string;
  readonly #timeoutMs: number;

  constructor(options: GitSourceRevisionReaderOptions) {
    this.#cwd = options.cwd;
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async read(): Promise<SourceRevision> {
    const head = await this.#git(['rev-parse', 'HEAD']);
    const revision = head.stdout.trim();
    // No HEAD means no repository, or a repository with no commit yet. Either
    // way there is no revision to name, and saying so is the honest answer.
    if (!head.ok || !HEAD_PATTERN.test(revision)) return { untracked: true };

    const status = await this.#git(['status', '--porcelain']);
    // A status that could not be read is not evidence of a clean tree. The
    // safe reading is that the tree may differ, and `dirty` says so.
    const dirty = status.ok ? status.stdout.trim().length > 0 : true;
    return { head: revision, dirty };
  }

  #git(args: readonly string[]): Promise<GitOutcome> {
    return new Promise((resolve) => {
      const child = spawn('git', [...args], {
        cwd: this.#cwd,
        // Read-only, argv verbatim, no shell — the same rules the declared
        // command executor works under.
        shell: false,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      let stdout = '';
      let settled = false;
      const settle = (outcome: GitOutcome) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(outcome);
      };
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        settle({ ok: false, stdout: '' });
      }, this.#timeoutMs);

      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        // Both answers are tiny; a runaway one is not worth reading.
        if (stdout.length < 4096) stdout += chunk;
      });
      child.on('error', () => settle({ ok: false, stdout: '' }));
      child.on('close', (code) => settle({ ok: code === 0, stdout }));
    });
  }
}
