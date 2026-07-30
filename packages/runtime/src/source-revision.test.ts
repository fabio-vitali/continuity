import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { GitSourceRevisionReader } from './source-revision.js';

/**
 * What the workspace a Run targets can say about itself (ADR-0024 D-D), pinned.
 *
 * Two of these are increment 18's standing corrections (ADR-0026 D-C):
 *
 * **F1** — the reader gated HEAD on `/^[0-9a-f]{40}$/`, so a repository created
 * with `--object-format=sha256` (64-hex object ids) was reported as
 * `{untracked: true}` — "there was nothing to look at" — about a repository
 * that plainly exists. That is exactly the confusion the two-branch union was
 * built to make impossible, and the fix is proven here against a **real**
 * sha256-object-format repository, not against a stubbed reader.
 *
 * **F2** — `{head, dirty}` names the repository the workspace *belongs to*,
 * which may be an ancestor directory. The code was always right; ADR-0024's
 * sentence was loose. The nested case is pinned here so the sharpened wording
 * has a test behind it.
 */

const roots: string[] = [];

function git(cwd: string, args: readonly string[]): { status: number; stdout: string } {
  const result = spawnSync('git', [...args], { cwd, encoding: 'utf8' });
  return { status: result.status ?? 1, stdout: result.stdout ?? '' };
}

/**
 * A throwaway git repository. `objectFormat` is passed to `git init` verbatim,
 * so the sha256 case is a real repository with real 64-hex object ids.
 */
function repository(prefix: string, objectFormat: 'sha1' | 'sha256'): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  roots.push(root);
  const initialized = git(root, [
    'init',
    '--quiet',
    `--object-format=${objectFormat}`,
    '--initial-branch=main',
  ]);
  if (initialized.status !== 0) {
    throw new Error(`git init --object-format=${objectFormat} is unsupported by the local git`);
  }
  git(root, ['config', 'user.email', 'consumer@example.invalid']);
  git(root, ['config', 'user.name', 'Source Revision Fixture']);
  writeFileSync(join(root, 'tracked.txt'), 'committed\n', 'utf8');
  git(root, ['add', '-A']);
  git(root, ['commit', '--quiet', '--no-gpg-sign', '-m', 'one commit']);
  return root;
}

function headOf(root: string): string {
  return git(root, ['rev-parse', 'HEAD']).stdout.trim();
}

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

describe('GitSourceRevisionReader', () => {
  it('names the HEAD of an ordinary sha1 repository, and reports a clean tree', async () => {
    const root = repository('continuity-revision-sha1-', 'sha1');
    const revision = await new GitSourceRevisionReader({ cwd: root }).read();
    expect(revision).toEqual({ head: headOf(root), dirty: false });
    expect(headOf(root)).toHaveLength(40);
  });

  it('reports a modified working tree as dirty', async () => {
    const root = repository('continuity-revision-dirty-', 'sha1');
    writeFileSync(join(root, 'tracked.txt'), 'changed\n', 'utf8');
    const revision = await new GitSourceRevisionReader({ cwd: root }).read();
    expect(revision).toEqual({ head: headOf(root), dirty: true });
  });

  // F1. The defect this test was written red against: a repository whose
  // object ids are 64 hex characters was reported as if no repository existed.
  it('names the HEAD of a sha256-object-format repository (F1)', async () => {
    const root = repository('continuity-revision-sha256-', 'sha256');
    const head = headOf(root);
    expect(head).toHaveLength(64);
    const revision = await new GitSourceRevisionReader({ cwd: root }).read();
    expect(revision).toEqual({ head, dirty: false });
    expect(revision).not.toHaveProperty('untracked');
  });

  // F2. The workspace is a plain subdirectory; the repository it belongs to is
  // an ancestor. The reader names that ancestor's HEAD and that ancestor's
  // whole-tree dirty state — which is what git itself answers, and what the
  // Run actually ran against.
  it('names the ancestor repository a nested workspace belongs to (F2)', async () => {
    const root = repository('continuity-revision-nested-', 'sha1');
    const nested = join(root, 'packages', 'inner');
    mkdirSync(nested, { recursive: true });
    const revision = await new GitSourceRevisionReader({ cwd: nested }).read();
    expect(revision).toEqual({ head: headOf(root), dirty: false });
  });

  it('reports a directory that is no repository as untracked', async () => {
    const root = mkdtempSync(join(tmpdir(), 'continuity-revision-none-'));
    roots.push(root);
    const revision = await new GitSourceRevisionReader({ cwd: root }).read();
    expect(revision).toEqual({ untracked: true });
  });

  /**
   * The tightening `C02` made (ADR-0041 D-E). This class started its **own** git
   * child until then, with no `env` of its own: every credential Continuity
   * reads was inherited, and `GIT_TERMINAL_PROMPT=0` was absent, under a comment
   * in `git.ts` that called itself "the one place a git child process is
   * started". The property is structural, so the assertion is: this module
   * starts no child, and the environment rules are `git.ts`'s to prove.
   */
  it('starts no git child of its own — runGit is the one place (ADR-0041 D-E)', () => {
    const source = readFileSync(new URL('./source-revision.ts', import.meta.url), 'utf8');
    expect(source).not.toContain('node:child_process');
    expect(source).not.toContain('spawn(');
    expect(source).toContain("from './git.js'");
  });

  it('reports a repository with no commit yet as untracked', async () => {
    const root = mkdtempSync(join(tmpdir(), 'continuity-revision-empty-'));
    roots.push(root);
    git(root, ['init', '--quiet', '--initial-branch=main']);
    const revision = await new GitSourceRevisionReader({ cwd: root }).read();
    expect(revision).toEqual({ untracked: true });
  });
});
