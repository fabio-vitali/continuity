import { mkdir, open, readFile, rm } from 'node:fs/promises';
import { hostname } from 'node:os';
import { dirname } from 'node:path';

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
  /**
   * What a live holder's refusal says. Two locks share this mechanism and they
   * refuse for different reasons, so the words are the one thing that differs:
   * the writer lock names a **command**, the run lock names a **Run**
   * (ADR-0030 D-B, D-D).
   */
  readonly describeHeld?: (holder: LockHolder) => string;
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

/** The single-writer lock's refusal: another command holds the project right now. */
export function writerLockHeldMessage(holder: LockHolder): string {
  return (
    `Another Continuity command (${holder.command}, pid ${holder.pid}) ` +
    `has held this project since ${holder.startedAt}. Wait for it to finish.`
  );
}

/**
 * The run lock's refusal (ADR-0030 D-D). It names a **Run**, not a command, and
 * it says the thing an operator on a timer needs to know: ordinary commands are
 * not blocked by an executing Run any more — only another Run is.
 */
export function runLockHeldMessage(holder: LockHolder): string {
  return (
    `A Run has been executing in this project since ${holder.startedAt} (pid ${holder.pid}). ` +
    'Continuity runs one Run at a time, so this one will not start. Other commands are not ' +
    'blocked by it — only another Run is.'
  );
}

function staleWarning(holder: LockHolder): string {
  return (
    `Taking over a stale lock left by pid ${holder.pid} (${holder.command}); ` +
    'that process is no longer running.'
  );
}

const UNREADABLE_HOLDER: LockHolder = {
  pid: -1,
  startedAt: 'unknown',
  command: 'unknown',
  host: 'unknown',
};

/**
 * A PID lock file. Two of them exist and they are the **same mechanism, not two
 * kinds of thing** (ADR-0030 D-B):
 *
 * - the **single-writer lock**, taken for one transition at a time. A live
 *   holder means the command refuses with exit code 3;
 * - the **run lock**, held by a Run for its whole duration. It is what carries a
 *   Run's liveness once the writer lock stopped spanning the Run, and it is what
 *   keeps one Run at a time.
 *
 * Both are deliberately blunt, and neither is a lease: there is no renewal, no
 * fence, and no expiry. A holder whose process is gone is taken over with a
 * warning rather than left to wedge the project forever, and a holder on another
 * machine is never called alive, because `kill(pid, 0)` says nothing about it.
 *
 * **Why a lock file and not a field on a record.** ADR-0023 D-C refused a
 * persisted pid, and it was right: a pid on the Run record outlives the process,
 * is subject to pid reuse, and can never be removed because the ledger is
 * append-only. A pid in a lock file has the opposite lifetime — created when
 * execution starts, removed when it ends, reclaimed when the OS says the holder
 * is gone. The objection was to *persisting* pid evidence, never to pid evidence.
 */
export class FileLock implements LockPort {
  readonly #file: string;
  readonly #clock: Clock;
  readonly #warn: (message: string) => void;
  readonly #isAlive: (pid: number) => boolean;
  readonly #pid: number;
  readonly #host: string;
  readonly #describeHeld: (holder: LockHolder) => string;

  constructor(options: FileLockOptions) {
    this.#file = options.file;
    this.#clock = options.clock;
    this.#warn = options.warn ?? noop;
    this.#isAlive = options.isAlive ?? defaultIsAlive;
    this.#pid = options.pid ?? process.pid;
    this.#host = options.host ?? hostname();
    this.#describeHeld = options.describeHeld ?? writerLockHeldMessage;
  }

  async acquire(command: string): Promise<LockHandle> {
    await this.#ensureDirectory();
    const existing = await this.inspect();
    if (existing) {
      if (existing.alive) throw this.#heldError(existing.holder);
      this.#warn(staleWarning(existing.holder));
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

  inspect(): Promise<{ holder: LockHolder; alive: boolean } | null> {
    return this.#read(this.#file);
  }

  /**
   * Remove a lock file whose holder is gone, warning exactly as an acquisition
   * would, and answer with the holder that was reclaimed. A live holder is left
   * alone, and an absent file is not an error.
   *
   * This exists because the run lock is *read* by commands that must not take
   * it: a bystander that finds a Run pending and its run lock dead records the
   * Run interrupted (ADR-0030 D-C), and leaving the dead file behind would mean
   * the next reader repeats the same discovery. Every caller holds the writer
   * lock while it runs, and so does every acquisition of the run lock, so the
   * two are serialized against each other rather than racing.
   */
  async reclaimIfStale(): Promise<LockHolder | null> {
    const existing = await this.inspect();
    if (!existing || existing.alive) return null;
    this.#warn(staleWarning(existing.holder));
    await rm(this.#file, { force: true });
    return existing.holder;
  }

  #heldError(holder: LockHolder): LockHeldError {
    return new LockHeldError(this.#describeHeld(holder), {
      pid: String(holder.pid),
      command: holder.command,
      startedAt: holder.startedAt,
    });
  }

  /**
   * Both locks live inside `.continuity/lock/`, a directory (ADR-0030 D-B).
   *
   * The one transitional edge is handled here rather than surfacing as a
   * filesystem error: before increment 22 the writer lock **was** the file
   * `.continuity/lock`, so a pre-C3 process that crashed can have left one
   * exactly where the directory belongs. It is a lock, so it is judged by the
   * lock's own rule — a live holder refuses, a dead one is reclaimed loudly.
   */
  async #ensureDirectory(): Promise<void> {
    const dir = dirname(this.#file);
    try {
      await mkdir(dir, { recursive: true });
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'EEXIST' && code !== 'ENOTDIR') throw error;
    }

    const legacy = await this.#read(dir);
    if (legacy?.alive) throw this.#heldError(legacy.holder);
    if (legacy) this.#warn(staleWarning(legacy.holder));
    await rm(dir, { force: true });
    await mkdir(dir, { recursive: true });
  }

  async #read(path: string): Promise<{ holder: LockHolder; alive: boolean } | null> {
    let content: string;
    try {
      content = await readFile(path, 'utf8');
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      // ENOTDIR is the transitional shape: `.continuity/lock` is still a file
      // from a pre-C3 process, so nothing can live beneath it yet.
      if (code === 'ENOENT' || code === 'ENOTDIR' || code === 'EISDIR') return null;
      throw error;
    }

    let holder: LockHolder;
    try {
      holder = JSON.parse(content) as LockHolder;
    } catch {
      // An unreadable lock file cannot prove a live writer, and refusing every
      // command forever would be worse than reclaiming it loudly.
      this.#warn('The lock file is unreadable and will be reclaimed.');
      return { holder: UNREADABLE_HOLDER, alive: false };
    }

    // Liveness is only meaningful for a pid on this machine.
    const alive = holder.host === this.#host && this.#isAlive(holder.pid);
    return { holder, alive };
  }
}
