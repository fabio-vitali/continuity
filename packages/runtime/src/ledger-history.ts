import type { LedgerHistoryPort } from '@continuity/core';

import { runGit } from './git.js';

/**
 * The committed revisions of a project's own ledger, read from git
 * (ADR-0052 D-G).
 *
 * Two bounded, read-only questions, and nothing else: which commits touched
 * `.continuity/ledger/events.jsonl`, oldest first, and what the file's bytes
 * were at each of them. It writes nothing, checks out nothing, and never
 * touches the working tree — a verification that mutated what it verifies would
 * be worth nothing.
 *
 * A directory that is not a repository answers `null` rather than an empty
 * list. The command tells the two apart, because "there is no history here" and
 * "this history is empty" call for different sentences and only one of them is
 * a mistake a consumer can fix by committing.
 */
export interface GitLedgerHistoryReaderOptions {
  readonly cwd: string;
  /** The committed path, relative to the repository root. */
  readonly ledgerPath: string;
  /** Bounded so a wedged git can never hold the command open. */
  readonly timeoutMs?: number;
  /**
   * A ledger revision is text and grows by one line per transition. The bound
   * is generous and stated: a revision past it is not silently truncated into a
   * verdict, it fails the read.
   */
  readonly maxRevisionBytes?: number;
}

const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_REVISION_BYTES = 64 * 1024 * 1024;

export class GitLedgerHistoryReader implements LedgerHistoryPort {
  readonly #cwd: string;
  readonly #ledgerPath: string;
  readonly #timeoutMs: number;
  readonly #maxRevisionBytes: number;

  constructor(options: GitLedgerHistoryReaderOptions) {
    this.#cwd = options.cwd;
    this.#ledgerPath = options.ledgerPath;
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#maxRevisionBytes = options.maxRevisionBytes ?? DEFAULT_MAX_REVISION_BYTES;
  }

  async revisions(): Promise<readonly string[] | null> {
    const inside = await runGit({
      cwd: this.#cwd,
      args: ['rev-parse', '--is-inside-work-tree'],
      timeoutMs: this.#timeoutMs,
    });
    if (!inside.ok || inside.stdout.trim() !== 'true') return null;

    const log = await runGit({
      cwd: this.#cwd,
      args: ['log', '--reverse', '--format=%H', '--', this.#ledgerPath],
      timeoutMs: this.#timeoutMs,
    });
    if (!log.ok) return null;

    const commits = log.stdout.split('\n').filter((line) => line.trim().length > 0);
    const revisions: string[] = [];
    for (const commit of commits) {
      const shown = await runGit({
        cwd: this.#cwd,
        args: ['show', `${commit}:${this.#ledgerPath}`],
        timeoutMs: this.#timeoutMs,
        stdoutLimit: this.#maxRevisionBytes,
      });
      // A commit that renamed or removed the path answers non-zero; the history
      // of a path that has been renamed is a different question, and answering
      // it wrongly would be worse than refusing.
      if (!shown.ok) return null;
      revisions.push(shown.stdout);
    }
    return revisions;
  }
}
