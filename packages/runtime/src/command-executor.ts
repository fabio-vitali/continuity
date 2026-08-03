import { spawn } from 'node:child_process';

import type { CommandSpec } from '@continuity/contracts/runtime';
import {
  UsageError,
  type CommandOutcome,
  type CommandRunOptions,
  type CommandRunnerPort,
} from '@continuity/core';

/**
 * The `command` executor — and the `delegation` executor's worker, which is the
 * same thing with a Brief on its stdin and a different working directory. It
 * runs a reviewed declared command as an argv array — never a shell string,
 * never string interpolation — with an allowlisted environment, a timeout, and
 * a hard output cap, all taken from the binding's own reviewed spec.
 *
 * The two executors share one implementation deliberately (ADR-0025 D-G): the
 * process-group discipline, the output caps and the timeout are the guarantees
 * a delegated worker most needs, and two copies of them would drift.
 *
 * It sandboxes nothing. Observe mode guarantees what *Continuity* writes; a
 * consumer command that writes files will write them, a delegated worker will
 * write in the workspace it was given and can read whatever the owner's OS user
 * can read, and Continuity neither prevents nor conceals either. That is
 * **workspace isolation, not a security boundary**, and the product claims no
 * containment it does not enforce.
 */
export interface ChildProcessCommandRunnerOptions {
  readonly cwd: string;
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Grace period between SIGTERM and SIGKILL when a command overruns. */
  readonly killGraceMs?: number;
  readonly now?: () => number;
}

const DEFAULT_KILL_GRACE_MS = 5000;

/**
 * How long the executor waits for the piped stdio to reach end-of-file after a
 * hard kill before it resolves anyway. A survivor that outlived its process
 * group must not hold the caller: the record would then be silent about a
 * command that had already been terminated.
 */
const STDIO_SETTLE_MS = 1000;

/**
 * A timeout has to terminate everything the declared command started, not only
 * the process it started directly — every real consumer command is a package
 * script that spawns its own children. POSIX gives that as a unit: spawn the
 * child detached so it leads its own process group, then signal the group.
 * Windows has no equivalent here, so there the executor falls back to
 * signalling the direct child and claims nothing more.
 */
const TERMINATES_PROCESS_GROUP = process.platform !== 'win32';

/**
 * The child's whole environment: the reviewed allowlist, read from the ambient
 * environment by name, plus whatever this invocation **supplies**.
 *
 * The two are different in kind and the code keeps them apart. The allowlist
 * says which of the operator's own variables are handed over, and Continuity
 * never reads or records a value. The supplied set is Continuity's own — today
 * a worker's declared model tier and effort (ADR-0058 D-C) — and the scanner
 * refuses an allowlist that names one of them, so the ambient environment can
 * never masquerade as a reviewed declaration and this merge cannot be a
 * collision.
 *
 * Neither reaches `argv`. Composing a command line from a supplied value would
 * mean learning one vendor's flag spelling, and the mapping stays the
 * consumer's own script forever.
 */
function childEnv(
  spec: CommandSpec,
  source: Readonly<Record<string, string | undefined>>,
  supplied: Readonly<Record<string, string>> | undefined,
): Record<string, string> {
  const env: Record<string, string> = {};
  for (const name of spec.envAllowlist) {
    const value = source[name];
    if (value !== undefined) env[name] = value;
  }
  return { ...env, ...supplied };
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

  run(spec: CommandSpec, options: CommandRunOptions = {}): Promise<CommandOutcome> {
    const [command, ...args] = spec.argv;
    if (!command) {
      throw new UsageError('The reviewed Project Profile declares an empty test command.');
    }

    const startedAt = this.#now();
    const stdout = new BoundedStream(spec.maxOutputBytes);
    const stderr = new BoundedStream(spec.maxOutputBytes);

    return new Promise<CommandOutcome>((resolve, reject) => {
      const child = spawn(command, args, {
        cwd: options.cwd ?? this.#cwd,
        env: childEnv(spec, this.#env, options.supplied),
        shell: false,
        // A worker is given its Brief on stdin and nothing else; a command
        // step is given nothing at all, exactly as before.
        stdio: [options.stdin === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
        // Not a sandbox and not a widening: the child leads its own process
        // group so a timeout — or a Ctrl-C — can terminate the tree it started
        // as a unit. The bounds are untouched.
        detached: TERMINATES_PROCESS_GROUP,
      });

      let timedOut = false;
      let settled = false;
      let exitCode: number | null = null;
      let exitSignal: NodeJS.Signals | null = null;
      let killTimer: NodeJS.Timeout | undefined;
      let settleTimer: NodeJS.Timeout | undefined;

      /** Signal the command's whole process group, or the child alone where a group cannot be. */
      const terminate = (signal: NodeJS.Signals) => {
        const { pid } = child;
        if (TERMINATES_PROCESS_GROUP && pid !== undefined) {
          try {
            process.kill(-pid, signal);
            return;
          } catch {
            // The group is already gone, or this host refuses the signal. Fall
            // back to the direct child rather than claiming more happened.
          }
        }
        child.kill(signal);
      };

      /**
       * A Ctrl-C that leaves a coding agent running is a real hazard, and
       * closing it is part of cancel basics (ADR-0025 D-G). The listener
       * terminates the child's process group and then re-raises the signal
       * with the default behaviour restored, so the CLI still dies exactly the
       * way it would have.
       */
      const onInterrupt = (signal: NodeJS.Signals) => {
        terminate(signal);
        detachInterrupt();
        process.kill(process.pid, signal);
      };
      const detachInterrupt = () => {
        process.removeListener('SIGINT', onInterrupt);
        process.removeListener('SIGTERM', onInterrupt);
      };
      process.on('SIGINT', onInterrupt);
      process.on('SIGTERM', onInterrupt);

      const clearTimers = () => {
        detachInterrupt();
        clearTimeout(timeout);
        if (killTimer) clearTimeout(killTimer);
        if (settleTimer) clearTimeout(settleTimer);
      };

      const timeout = setTimeout(() => {
        timedOut = true;
        terminate('SIGTERM');
        killTimer = setTimeout(() => {
          terminate('SIGKILL');
          // Whatever outlived the hard kill — a descendant that left the group,
          // or a host where the group cannot be signalled — must not keep the
          // caller waiting on stdio it still holds open.
          settleTimer = setTimeout(() => finish(exitCode, exitSignal), STDIO_SETTLE_MS);
          settleTimer.unref?.();
        }, this.#killGraceMs);
        killTimer.unref?.();
      }, spec.timeoutMs);
      timeout.unref?.();

      child.stdout?.on('data', (chunk: Buffer) => stdout.append(chunk));
      child.stderr?.on('data', (chunk: Buffer) => stderr.append(chunk));

      if (options.stdin !== undefined && child.stdin) {
        // A worker that never reads its stdin must not fail the Run: the pipe
        // is closed either way, and an EPIPE here is the worker's choice, not
        // an error in the observation.
        child.stdin.on('error', () => undefined);
        child.stdin.end(options.stdin, 'utf8');
      }

      const finish = (code: number | null, signal: NodeJS.Signals | null) => {
        if (settled) return;
        settled = true;
        clearTimers();
        resolve({
          exitCode: code,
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
        if (settled) return;
        settled = true;
        clearTimers();
        reject(
          new UsageError(
            `The declared test command could not be started: ${error.message}. Check ` +
              '`commands.test.argv` in the reviewed Project Profile.',
            'command-failed',
            { argv: spec.argv.join(' ') },
          ),
        );
      });
      child.on('exit', (code, signal) => {
        exitCode = code;
        exitSignal = signal;
      });
      child.on('close', finish);
    });
  }
}
