import { spawn } from 'node:child_process';

import type { CommandSpec } from '@continuity/contracts/runtime';
import { UsageError, type CommandOutcome, type CommandRunnerPort } from '@continuity/core';

/**
 * The `command` executor. It runs the consumer's own declared command as an
 * argv array — never a shell string, never string interpolation — from the
 * consumer root, with an allowlisted environment, a timeout, and a hard output
 * cap.
 *
 * It does not sandbox that command. Observe mode guarantees what *Continuity*
 * writes; a consumer command that writes files will write them, and Continuity
 * neither prevents nor conceals that.
 */
export interface ChildProcessCommandRunnerOptions {
  readonly cwd: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Grace period between SIGTERM and SIGKILL when a command overruns. */
  readonly killGraceMs?: number;
  readonly now?: () => number;
}

const DEFAULT_KILL_GRACE_MS = 5000;

function allowlistedEnv(
  spec: CommandSpec,
  source: Readonly<Record<string, string | undefined>>,
): Record<string, string> {
  const env: Record<string, string> = {};
  for (const name of spec.envAllowlist) {
    const value = source[name];
    if (value !== undefined) env[name] = value;
  }
  return env;
}

/** Accumulate a stream up to a hard cap, then keep draining without keeping more. */
class BoundedStream {
  #chunks: Buffer[] = [];
  #bytes = 0;
  #truncated = false;

  readonly #limit: number;

  constructor(limit: number) {
    this.#limit = limit;
  }

  append(chunk: Buffer): void {
    if (this.#bytes >= this.#limit) {
      this.#truncated = true;
      return;
    }
    const remaining = this.#limit - this.#bytes;
    if (chunk.byteLength <= remaining) {
      this.#chunks.push(chunk);
      this.#bytes += chunk.byteLength;
      return;
    }
    this.#chunks.push(chunk.subarray(0, remaining));
    this.#bytes = this.#limit;
    this.#truncated = true;
  }

  get text(): string {
    return Buffer.concat(this.#chunks).toString('utf8');
  }

  get truncated(): boolean {
    return this.#truncated;
  }
}

export class ChildProcessCommandRunner implements CommandRunnerPort {
  readonly #cwd: string;
  readonly #env: Readonly<Record<string, string | undefined>>;
  readonly #killGraceMs: number;
  readonly #now: () => number;

  constructor(options: ChildProcessCommandRunnerOptions) {
    this.#cwd = options.cwd;
    this.#env = options.env ?? process.env;
    this.#killGraceMs = options.killGraceMs ?? DEFAULT_KILL_GRACE_MS;
    this.#now = options.now ?? Date.now;
  }

  run(spec: CommandSpec): Promise<CommandOutcome> {
    const [command, ...args] = spec.argv;
    if (!command) {
      throw new UsageError('The reviewed Project Profile declares an empty test command.');
    }

    const startedAt = this.#now();
    const stdout = new BoundedStream(spec.maxOutputBytes);
    const stderr = new BoundedStream(spec.maxOutputBytes);

    return new Promise<CommandOutcome>((resolve, reject) => {
      const child = spawn(command, args, {
        cwd: this.#cwd,
        env: allowlistedEnv(spec, this.#env),
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let timedOut = false;
      let killTimer: NodeJS.Timeout | undefined;
      const timeout = setTimeout(() => {
        timedOut = true;
        child.kill('SIGTERM');
        killTimer = setTimeout(() => child.kill('SIGKILL'), this.#killGraceMs);
        killTimer.unref?.();
      }, spec.timeoutMs);
      timeout.unref?.();

      child.stdout?.on('data', (chunk: Buffer) => stdout.append(chunk));
      child.stderr?.on('data', (chunk: Buffer) => stderr.append(chunk));

      const finish = (exitCode: number | null, signal: NodeJS.Signals | null) => {
        clearTimeout(timeout);
        if (killTimer) clearTimeout(killTimer);
        resolve({
          exitCode,
          signal,
          timedOut,
          stdout: stdout.text,
          stderr: stderr.text,
          stdoutTruncated: stdout.truncated,
          stderrTruncated: stderr.truncated,
          durationMs: Math.max(0, this.#now() - startedAt),
        });
      };

      child.on('error', (error) => {
        clearTimeout(timeout);
        if (killTimer) clearTimeout(killTimer);
        reject(
          new UsageError(
            `The declared test command could not be started: ${error.message}. Check ` +
              '`commands.test.argv` in the reviewed Project Profile.',
            'command-failed',
            { argv: spec.argv.join(' ') },
          ),
        );
      });
      child.on('close', finish);
    });
  }
}
