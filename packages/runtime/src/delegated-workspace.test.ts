import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { CommandSpec } from '@continuity/contracts/runtime';
import { UsageError } from '@continuity/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ChildProcessCommandRunner } from './command-executor.js';
import { GitCloneWorkspace } from './delegated-workspace.js';

/**
 * The delegated workspace, against real git. Two properties carry the whole
 * design (ADR-0025 D-C, D-E, D-F): the consumer repository is read and never
 * written, and the diff is Continuity's own rather than the worker's account of
 * its work.
 */

let source: string;
const created: string[] = [];

const git = (args: string[], cwd: string) => {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  }
  return result.stdout.trim();
};

/** Exactly where the composition root points it: inside the consumer's own `.continuity/`. */
const candidatesDir = (): string => join(source, '.continuity', 'candidates');

beforeEach(async () => {
  source = await mkdtemp(join(tmpdir(), 'continuity-source-'));
  await writeFile(join(source, '.gitignore'), 'ignored.txt\nnode_modules/\n', 'utf8');
  await writeFile(join(source, 'kept.txt'), 'the tracked bytes\n', 'utf8');
  git(['init', '--quiet', '--initial-branch=main'], source);
  git(['config', 'user.email', 'owner@example.invalid'], source);
  git(['config', 'user.name', 'The Owner'], source);
  git(['add', '-A'], source);
  git(['commit', '--quiet', '--no-gpg-sign', '-m', 'the project, by its own hand'], source);
  // Written after the commit and ignored by the project's own rules: present at
  // the source, structurally absent from any clone.
  await writeFile(join(source, 'ignored.txt'), 'A_SECRET=never-in-the-clone\n', 'utf8');
});

afterEach(async () => {
  for (const path of created.splice(0)) await rm(path, { recursive: true, force: true });
  await rm(source, { recursive: true, force: true });
});

describe('the delegated workspace is a standalone clone, and the source is only read', () => {
  it('clones the tracked bytes at HEAD and leaves ignored files behind', async () => {
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    const workspace = await port.create();
    created.push(workspace.path);

    expect(workspace.baseRevision).toBe(git(['rev-parse', 'HEAD'], source));
    expect(await readFile(join(workspace.path, 'kept.txt'), 'utf8')).toBe('the tracked bytes\n');
    // The guarantee is structural, not a rule somebody remembers: a clone
    // carries the object store, and an ignored file was never in it.
    expect(existsSync(join(workspace.path, 'ignored.txt'))).toBe(false);
    // The source is untouched by the act of cloning it: its ignored file is
    // still there, and nothing else appeared.
    expect(existsSync(join(source, 'ignored.txt'))).toBe(true);
    expect(git(['status', '--porcelain'], source)).toBe('');
  });

  it('observes what a worker changed, including a file it created', async () => {
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    const workspace = await port.create();
    created.push(workspace.path);

    // A worker at work: it edits a tracked file and adds a new one.
    await writeFile(join(workspace.path, 'kept.txt'), 'the tracked bytes, fixed\n', 'utf8');
    await writeFile(join(workspace.path, 'added.txt'), 'a file the worker wrote\n', 'utf8');

    const diff = await port.diff(workspace, 1048576);
    expect([...diff.changedPaths]).toEqual(['added.txt', 'kept.txt']);
    expect(diff.filesChanged).toBe(2);
    expect(diff.insertions).toBe(2);
    expect(diff.deletions).toBe(1);
    expect(diff.patch).toContain('the tracked bytes, fixed');
    expect(diff.patchTruncated).toBe(false);
  });

  it('sees a change a worker committed rather than left in the working tree', async () => {
    // A coding agent that commits its own work is normal, and a diff taken
    // against `HEAD` would report nothing at all. The baseline is the Run's own
    // source revision, so committing changes nothing about what is observed.
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    const workspace = await port.create();
    created.push(workspace.path);

    await writeFile(join(workspace.path, 'kept.txt'), 'committed by the worker\n', 'utf8');
    git(['add', '-A'], workspace.path);
    git(['commit', '--quiet', '--no-gpg-sign', '-m', 'the worker commits'], workspace.path);

    const diff = await port.diff(workspace, 1048576);
    expect([...diff.changedPaths]).toEqual(['kept.txt']);
    expect(diff.patch).toContain('committed by the worker');
  });

  it('bounds the patch it keeps, and says that it did', async () => {
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    const workspace = await port.create();
    created.push(workspace.path);
    await writeFile(join(workspace.path, 'huge.txt'), `${'x'.repeat(20000)}\n`, 'utf8');

    const diff = await port.diff(workspace, 1024);
    expect(diff.patchTruncated).toBe(true);
    expect(Buffer.byteLength(diff.patch, 'utf8')).toBeLessThanOrEqual(1024);
  });

  it('refuses to work in a directory that is not a git repository', async () => {
    const plain = await mkdtemp(join(tmpdir(), 'continuity-not-a-repo-'));
    created.push(plain);
    const port = new GitCloneWorkspace({
      root: plain,
      candidatesDir: join(plain, '.continuity', 'candidates'),
    });
    await expect(port.create()).rejects.toThrow(/not a git repository with a commit to clone/);
  });
});

/**
 * The candidate commit, and the one thing about it a worker cannot influence
 * (ADR-0036 D-E).
 *
 * A worker that commits its own work is normal. Until increment 28 the candidate
 * commit was made with `git commit`, so its parent was whatever the clone's HEAD
 * happened to be — and a worker's own commits, with messages and author names it
 * may set itself, travelled to the operator's provider under Continuity's own
 * branch. Now the parent is the base revision, always.
 */
describe('the candidate commit is built on the base revision and on nothing else', () => {
  it('carries the observed tree, on the base revision, when the worker committed nothing', async () => {
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    const workspace = await port.create();
    created.push(workspace.path);

    await writeFile(join(workspace.path, 'kept.txt'), 'the worker edited this\n', 'utf8');
    const diff = await port.diff(workspace, 1048576);
    const commit = await port.commitObserved(
      workspace,
      'Candidate for case-1: the observed change',
    );

    expect(
      git(['rev-list', '--count', `${workspace.baseRevision}..${commit}`], workspace.path),
    ).toBe('1');
    expect(git(['rev-parse', `${commit}^`], workspace.path)).toBe(workspace.baseRevision);
    // The commit's tree is the one the observation described: the diff from the
    // base revision to the candidate is exactly the diff that was recorded.
    expect(
      git(['diff', '--name-only', workspace.baseRevision, commit, '--'], workspace.path).split(
        '\n',
      ),
    ).toEqual([...diff.changedPaths]);
    expect(git(['show', `${commit}:kept.txt`], workspace.path)).toBe('the worker edited this');
    expect([...diff.changedPaths]).toEqual(['kept.txt']);
  });

  /**
   * The one that matters. Three of the worker's own commits, and none of them is
   * an ancestor of the candidate: the branch a push would create carries exactly
   * one commit, and the worker's narration of its own work stays in the clone.
   */
  it('leaves every commit the worker made behind, however many it made', async () => {
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    const workspace = await port.create();
    created.push(workspace.path);

    const workerCommits: string[] = [];
    for (const step of ['first', 'second', 'third']) {
      await writeFile(join(workspace.path, 'kept.txt'), `the worker's ${step} pass\n`, 'utf8');
      git(['add', '-A'], workspace.path);
      git(
        [
          'commit',
          '--quiet',
          '--no-gpg-sign',
          '--author',
          'Somebody Else <somebody@example.invalid>',
          '-m',
          `the worker's own account of its ${step} pass`,
        ],
        workspace.path,
      );
      workerCommits.push(git(['rev-parse', 'HEAD'], workspace.path));
    }

    await port.diff(workspace, 1048576);
    const commit = await port.commitObserved(
      workspace,
      'Candidate for case-1: the observed change',
    );

    expect(
      git(['rev-list', '--count', `${workspace.baseRevision}..${commit}`], workspace.path),
    ).toBe('1');
    expect(git(['rev-parse', `${commit}^`], workspace.path)).toBe(workspace.baseRevision);
    // Nothing the worker wrote about itself is reachable from the candidate.
    const reachable = git(['rev-list', commit], workspace.path).split('\n');
    for (const workerCommit of workerCommits) {
      expect(reachable, workerCommit).not.toContain(workerCommit);
    }
    expect(git(['log', '--format=%an%s', commit], workspace.path)).not.toContain('Somebody Else');
    // And the content is the worker's final tree, unchanged: what is lost is the
    // narration, never the change.
    expect(git(['show', `${commit}:kept.txt`], workspace.path)).toBe("the worker's third pass");
    // HEAD is deliberately not moved: the declared suite runs in this clone next.
    expect(git(['rev-parse', 'HEAD'], workspace.path)).toBe(workerCommits.at(-1));
  });
});

describe('the boundary observation: what a diff of the clone cannot see', () => {
  it('reports the source unchanged, and reports it changed when something crosses back', async () => {
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    const before = await port.observeSource();
    expect(before.head).toBe(git(['rev-parse', 'HEAD'], source));
    expect([...before.changedPaths]).toEqual([]);

    // A worker that reached back into the tree it was cloned from. Nothing
    // prevented it — there is no sandbox — and this is the observation that
    // makes deferral entry 5's trigger something reality can fire.
    await writeFile(join(source, 'kept.txt'), 'the worker reached back\n', 'utf8');
    const after = await port.observeSource();
    expect([...after.changedPaths]).toEqual(['kept.txt']);
    expect(after.head).toBe(before.head);
  });

  it('excludes .continuity/, because a change there is the Run’s own record', async () => {
    await mkdir(join(source, '.continuity', 'ledger'), { recursive: true });
    await writeFile(join(source, '.continuity', 'ledger', 'events.jsonl'), '{}\n', 'utf8');
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    expect([...(await port.observeSource()).changedPaths]).toEqual([]);
  });
});

describe('handing the observed diff to the operator', () => {
  it('refuses a target inside the repository it is reading', async () => {
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    await expect(port.assertCaptureTarget(join(source, 'observed.patch'))).rejects.toThrow(
      UsageError,
    );
    await expect(port.assertCaptureTarget(join(source, 'observed.patch'))).rejects.toThrow(
      /outside this repository/,
    );
  });

  it('refuses a target that already exists, and never overwrites', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'continuity-capture-'));
    created.push(outside);
    const target = join(outside, 'observed.patch');
    await writeFile(target, 'an earlier observation\n', 'utf8');

    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    await expect(port.assertCaptureTarget(target)).rejects.toThrow(/never overwrites/);
    await expect(port.captureDiff(target, 'a second observation\n')).rejects.toThrow();
    expect(await readFile(target, 'utf8')).toBe('an earlier observation\n');
  });

  it('writes the observed diff to a fresh file outside the repository', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'continuity-capture-'));
    created.push(outside);
    const target = join(outside, 'observed.patch');

    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    await port.assertCaptureTarget(target);
    await port.captureDiff(target, 'diff --git a/kept.txt b/kept.txt\n');
    expect(await readFile(target, 'utf8')).toBe('diff --git a/kept.txt b/kept.txt\n');
  });

  it('never echoes the path it refused', async () => {
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    const secret = join(source, 'a-path-the-operator-typed.patch');
    const message = await port.assertCaptureTarget(secret).then(
      () => '',
      (error: unknown) => (error as Error).message,
    );
    expect(message).not.toContain('a-path-the-operator-typed');
  });
});

/**
 * **The hermetic proof that a supplied declaration arrives** (ADR-0058 D-J).
 *
 * Everything here is real: a real git repository, a real clone the product
 * made, a real detached child process, and the **runner's own diff** as the
 * observer. That last part is the point. The worker writes what its environment
 * holds into a file in its own clone, and what this test believes is not the
 * worker's account of itself — it is what Continuity observed changing, taken
 * with the same bounded read-only git commands every delegated Run uses.
 *
 * Beside it, the two negatives: nothing is supplied when nothing is declared,
 * and the spawned `argv` is **identical** to the reviewed argv when something
 * is. The second is what keeps model neutrality structural rather than
 * asserted — Continuity composes no command line and learns no vendor's flag
 * spelling, so the mapping from a supplied value to a flag stays the consumer's
 * own script forever.
 *
 * What none of this proves, and no test can: that the worker ran on the model.
 * Continuity is not the caller.
 */
describe('a reviewed worker declaration reaches the worker, and nothing else does', () => {
  const REVIEWED_ARGV = ['node', 'report-environment.mjs', 'a-reviewed-argument'];

  const spec = (): CommandSpec => ({
    argv: [...REVIEWED_ARGV],
    timeoutMs: 30_000,
    maxOutputBytes: 1_048_576,
    envAllowlist: ['PATH', 'HOME', 'LANG'],
  });

  /**
   * A worker that writes its own environment into its clone — a deterministic
   * stand-in, labelled as such, invoking no model and spending nothing. What is
   * real about it is what matters: it is a separate process, and what it writes
   * is observed by the product rather than reported by it.
   */
  const REPORTING_WORKER = `#!/usr/bin/env node
// A DETERMINISTIC STAND-IN FOR A CODING AGENT — fixture behaviour, labelled as
// such. It invokes no model and spends nothing. It writes what Continuity put
// in its environment into a file in the workspace it was given, so that the
// runner's own diff can observe that the value arrived.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

writeFileSync(
  join(process.cwd(), 'what-arrived.txt'),
  [
    \`model=\${process.env.CONTINUITY_WORKER_MODEL ?? '(nothing)'}\`,
    \`effort=\${process.env.CONTINUITY_WORKER_EFFORT ?? '(nothing)'}\`,
    // Everything after the script itself: what the reviewed argv asked for and
    // nothing else, whatever Continuity supplied.
    \`arguments=\${JSON.stringify(process.argv.slice(2))}\`,
  ].join('\\n') + '\\n',
  'utf8',
);
`;

  beforeEach(async () => {
    await writeFile(join(source, 'report-environment.mjs'), REPORTING_WORKER, 'utf8');
    git(['add', '-A'], source);
    git(['commit', '--quiet', '--no-gpg-sign', '-m', 'the project declares its worker'], source);
  });

  const runInAClone = async (supplied?: Readonly<Record<string, string>>) => {
    const port = new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir() });
    const workspace = await port.create();
    created.push(workspace.path);
    const runner = new ChildProcessCommandRunner({ cwd: source });
    const outcome = await runner.run(spec(), {
      cwd: workspace.path,
      stdin: 'the Brief, which still travels on stdin and nowhere else',
      ...(supplied === undefined ? {} : { supplied }),
    });
    return { outcome, diff: await port.diff(workspace, 1_048_576) };
  };

  it('arrives, and the runner observes it in its own diff', async () => {
    const { outcome, diff } = await runInAClone({
      CONTINUITY_WORKER_MODEL: 'claude-sonnet-5',
      CONTINUITY_WORKER_EFFORT: 'high',
    });

    expect(outcome.exitCode).toBe(0);
    // Continuity's own observation, taken in the clone after the worker exited.
    // The worker was never asked what it changed.
    expect(diff.changedPaths).toContain('what-arrived.txt');
    expect(diff.patch).toContain('model=claude-sonnet-5');
    expect(diff.patch).toContain('effort=high');
  });

  it('supplies nothing when the binding declares nothing', async () => {
    const { outcome, diff } = await runInAClone();

    expect(outcome.exitCode).toBe(0);
    // Absence is what the worker sees, and the record's absence means the same
    // thing: this binding declared no model.
    expect(diff.patch).toContain('model=(nothing)');
    expect(diff.patch).toContain('effort=(nothing)');
    expect(diff.patch).not.toContain('claude');
  });

  it('spawns the reviewed argv unchanged, whether or not it supplies anything', async () => {
    // **The property that keeps model neutrality structural**, and it is asserted
    // from inside the child rather than about the object handed to it: what the
    // worker reports as its own arguments is observed by the runner's diff, and
    // it is exactly what the reviewed binding declared. A supplied declaration
    // changes the environment and never the command line, so Continuity never
    // learns one vendor's flag spelling and the mapping stays the consumer's
    // own script.
    const supplied = await runInAClone({
      CONTINUITY_WORKER_MODEL: 'claude-sonnet-5',
      CONTINUITY_WORKER_EFFORT: 'high',
    });
    const declared = await runInAClone();

    const expected = `arguments=${JSON.stringify(REVIEWED_ARGV.slice(2))}`;
    expect(supplied.diff.patch).toContain(expected);
    expect(declared.diff.patch).toContain(expected);
    // Nothing about the tier reached the command line, under either spelling a
    // vendor might use.
    expect(supplied.diff.patch).not.toContain('--model');
    expect(supplied.diff.patch).not.toContain('arguments=["a-reviewed-argument","');
  });
});
