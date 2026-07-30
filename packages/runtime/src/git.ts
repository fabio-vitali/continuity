import { spawn } from 'node:child_process';

import {
  CONTINUITY_CREDENTIAL_VARIABLES,
  couldAuthenticateGit,
  isContinuitysOwn,
} from '@continuity/core';

/**
 * The one place a git child process is started — and since `C02` that is true
 * rather than aspirational: `source-revision.ts` spawned a second one, with no
 * environment of its own, until ADR-0041 D-E moved it here.
 *
 * Two rules live here rather than in each caller, because a rule kept in two
 * places is a rule that drifts (ADR-0029 D-D).
 *
 * **No git child ever receives a credential that could authenticate a git
 * operation for it.** Continuity reads its own credentials in a composition
 * root, at the moment of use, and hands them on as opaque values; a child that
 * inherited one would be a second, unreviewed door. The publish path depends on
 * this being structural: the push must not be able to authenticate with the
 * pull request's credential, whatever the operator's shell happens to hold.
 *
 * **The operator's own ecosystem variables are left exactly alone.** Git's
 * credential helper is theirs, some helpers read `GITHUB_TOKEN`, and stripping
 * it would silently break a working push setup in order to defend a boundary
 * Continuity does not own.
 */

/**
 * The credential variables removed from every git child's environment: the
 * authority in `@continuity/core`, filtered by **two stated rules** rather than
 * enumerated (ADR-0041 D-D). A fifth credential is classified when it is added,
 * not forgotten.
 *
 * The headline above used to read "every credential variable Continuity itself
 * reads", and the list carried two of the four. One exclusion had a recorded
 * reason and one did not:
 *
 * - `GITHUB_TOKEN` is the **ecosystem's own** de facto variable. The poll may
 *   read it (ADR-0028 D-G) and git's own helpers may use it, so removing
 *   someone else's working configuration is not a boundary, it is a surprise;
 * - `ANTHROPIC_API_KEY` **cannot authenticate anything git does**. It was
 *   excluded silently; it is excluded by rule now, and the headline says what is
 *   actually true.
 */
export const STRIPPED_CREDENTIAL_VARIABLES: readonly string[] =
  CONTINUITY_CREDENTIAL_VARIABLES.filter(
    (name) => couldAuthenticateGit(name) && isContinuitysOwn(name),
  );

export interface GitOutcome {
  readonly ok: boolean;
  readonly stdout: string;
  readonly stderr: string;
}

export interface RunGitOptions {
  readonly cwd: string;
  readonly args: readonly string[];
  /** Bounded so a wedged git can never hold a Run open. */
  readonly timeoutMs: number;
  /** The environment to derive the child's from. Defaults to this process's. */
  readonly source?: Readonly<Record<string, string | undefined>>;
  /** How much of stderr to keep for a refusal message. */
  readonly stderrLimit?: number;
  /**
   * How much of stdout to keep, for a caller whose answer is known to be tiny.
   * Unset means unbounded, which is what every caller reading a ref or a remote
   * URL wants. `source-revision.ts` sets it, because it asks `git status
   * --porcelain` a question it answers with `length > 0` and a runaway answer is
   * not worth reading (ADR-0041 D-E).
   */
  readonly stdoutLimit?: number;
}

/**
 * The environment a git child gets: the caller's, minus every credential
 * Continuity reads, plus `GIT_TERMINAL_PROMPT=0`.
 *
 * The prompt setting is what makes a missing credential **fail closed instead
 * of hanging a Run on a prompt nobody is there to answer**. It is not a
 * capability: git still authenticates exactly the way the operator already
 * pushes, through whatever helper their OS holds.
 */
export function gitChildEnvironment(
  source: Readonly<Record<string, string | undefined>> = process.env,
): Record<string, string> {
  const child: Record<string, string> = {};
  for (const [name, value] of Object.entries(source)) {
    if (value !== undefined) child[name] = value;
  }
  for (const name of STRIPPED_CREDENTIAL_VARIABLES) delete child[name];
  child['GIT_TERMINAL_PROMPT'] = '0';
  return child;
}

/**
 * Run one git command. `shell: false` and an argv array throughout: nothing here
 * is interpolated into a shell, so no value a repository carries can become a
 * command.
 */
export function runGit(options: RunGitOptions): Promise<GitOutcome> {
  const stderrLimit = options.stderrLimit ?? 4096;
  return new Promise((settleOuter) => {
    const child = spawn('git', [...options.args], {
      cwd: options.cwd,
      env: gitChildEnvironment(options.source),
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const settle = (outcome: GitOutcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      settleOuter(outcome);
    };
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      settle({ ok: false, stdout: '', stderr: 'git did not answer within its bound' });
    }, options.timeoutMs);
    timer.unref?.();

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      if (options.stdoutLimit === undefined || stdout.length < options.stdoutLimit) stdout += chunk;
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      if (stderr.length < stderrLimit) stderr += chunk;
    });
    child.on('error', (error) => settle({ ok: false, stdout: '', stderr: error.message }));
    child.on('close', (code) => settle({ ok: code === 0, stdout, stderr }));
  });
}
