import { open, readFile, rm } from 'node:fs/promises';
import { hostname } from 'node:os';

import {
  LockHeldError,
  type Clock,
  type LockHandle,
  type LockHolder,
  type LockPort,
} from '@continuity/core';

export interface FileLockOptions {
  readonly file: string;
  readonly clock: Clock;
  readonly warn?: (message: string) => void;
  /** Injectable for tests; defaults to a `kill(pid, 0)` liveness probe. */
  readonly isAlive?: (pid: number) => boolean;
  readonly pid?: number;
  readonly host?: string;
}

function noop(): void {
  return;
}

function defaultIsAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * The single-writer lock. Multi-writer concurrency is out of scope, so the
 * contract is deliberately blunt: a live holder means the command refuses with
 * exit code 3, and a holder whose process is gone is taken over with a warning
 * rather than left to wedge the project forever.
 */
export class FileLock implements LockPort {
  readonly #file: string;
  readonly #clock: Clock;
  readonly #warn: (message: string) => void;
  readonly #isAlive: (pid: number) => boolean;
  readonly #pid: number;
  readonly #host: string;

  constructor(options: FileLockOptions) {
    this.#file = options.file;
    this.#clock = options.clock;
    this.#warn = options.warn ?? noop;
    this.#isAlive = options.isAlive ?? defaultIsAlive;
    this.#pid = options.pid ?? process.pid;
    this.#host = options.host ?? hostname();
  }

  async acquire(command: string): Promise<LockHandle> {
    const existing = await this.inspect();
    if (existing) {
      if (existing.alive) {
        throw new LockHeldError(
          `Another Continuity command (${existing.holder.command}, pid ${existing.holder.pid}) ` +
            `has held this project since ${existing.holder.startedAt}. Wait for it to finish.`,
          {
            pid: String(existing.holder.pid),
            command: existing.holder.command,
            startedAt: existing.holder.startedAt,
          },
        );
      }
      this.#warn(
        `Taking over a stale lock left by pid ${existing.holder.pid} (${existing.holder.command}); ` +
          'that process is no longer running.',
      );
      await rm(this.#file, { force: true });
    }

    const holder: LockHolder = {
      pid: this.#pid,
      startedAt: this.#clock.now(),
      command,
      host: this.#host,
    };

    let handle;
    try {
      handle = await open(this.#file, 'wx');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
        throw new LockHeldError(
          'Another Continuity command took this project between the check and the claim. Retry.',
        );
      }
      throw error;
    }
    try {
      await handle.write(`${JSON.stringify(holder, null, 2)}\n`);
      await handle.sync();
    } finally {
      await handle.close();
    }

    return {
      release: async () => {
        await rm(this.#file, { force: true });
      },
    };
  }

  async inspect(): Promise<{ holder: LockHolder; alive: boolean } | null> {
    let content: string;
    try {
      content = await readFile(this.#file, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }

    let holder: LockHolder;
    try {
      holder = JSON.parse(content) as LockHolder;
    } catch {
      // An unreadable lock file cannot prove a live writer, and refusing every
      // command forever would be worse than reclaiming it loudly.
      this.#warn('The lock file is unreadable and will be reclaimed.');
      return {
        holder: { pid: -1, startedAt: 'unknown', command: 'unknown', host: 'unknown' },
        alive: false,
      };
    }

    // Liveness is only meaningful for a pid on this machine.
    const alive = holder.host === this.#host && this.#isAlive(holder.pid);
    return { holder, alive };
  }
}
