import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { GitLedgerHistoryReader } from './ledger-history.js';

/**
 * What a project's own version control can say about its committed ledger
 * (ADR-0052 D-G), against real repositories rather than a stub.
 *
 * `verify-history` is the one command this session adds, and V4 is the finding
 * it answers: the append-only property was checkable only inside the repository
 * that claimed it. So the adapter is proven where a consumer would meet it — a
 * fresh repository, an ordinary sequence of commits, and the two shapes that
 * are not a verdict: a directory that is no repository, and a repository that
 * has never committed the file.
 */

const roots: string[] = [];
const LEDGER_PATH = join('.continuity', 'ledger', 'events.jsonl');

function git(cwd: string, args: readonly string[]): number {
  return spawnSync('git', [...args], { cwd, encoding: 'utf8' }).status ?? 1;
}

/** A throwaway repository with an identity, so a commit can be made in it. */
function repository(prefix: string): string {
  const root = mkdtempSync(join(tmpdir(), prefix));
  roots.push(root);
  expect(git(root, ['init', '--quiet'])).toBe(0);
  expect(git(root, ['config', 'user.email', 'test@example.invalid'])).toBe(0);
  expect(git(root, ['config', 'user.name', 'Continuity Test'])).toBe(0);
  return root;
}

/** Write the ledger's bytes and commit exactly that file. */
function commitLedger(root: string, contents: string, message: string): void {
  mkdirSync(join(root, '.continuity', 'ledger'), { recursive: true });
  writeFileSync(join(root, LEDGER_PATH), contents, 'utf8');
  expect(git(root, ['add', LEDGER_PATH])).toBe(0);
  expect(git(root, ['commit', '--quiet', '-m', message])).toBe(0);
}

const reader = (root: string) => new GitLedgerHistoryReader({ cwd: root, ledgerPath: LEDGER_PATH });

afterAll(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

describe('the committed revisions of a project’s own ledger', () => {
  it('answers them oldest first, one per commit that touched the file', async () => {
    const root = repository('continuity-history-');
    commitLedger(root, 'one\n', 'accept');
    commitLedger(root, 'one\ntwo\n', 'a run');
    commitLedger(root, 'one\ntwo\nthree\n', 'another run');

    expect(await reader(root).revisions()).toEqual(['one\n', 'one\ntwo\n', 'one\ntwo\nthree\n']);
  });

  it('ignores commits that do not touch the ledger', async () => {
    const root = repository('continuity-history-other-');
    commitLedger(root, 'one\n', 'accept');
    writeFileSync(join(root, 'README.md'), '# a project\n', 'utf8');
    expect(git(root, ['add', 'README.md'])).toBe(0);
    expect(git(root, ['commit', '--quiet', '-m', 'unrelated'])).toBe(0);

    expect(await reader(root).revisions()).toEqual(['one\n']);
  });

  it('answers null for a directory that is not a repository', async () => {
    const root = mkdtempSync(join(tmpdir(), 'continuity-history-bare-'));
    roots.push(root);
    mkdirSync(join(root, '.continuity', 'ledger'), { recursive: true });
    writeFileSync(join(root, LEDGER_PATH), 'one\n', 'utf8');

    expect(await reader(root).revisions()).toBeNull();
  });

  it('answers an empty list for a repository that never committed the ledger', async () => {
    const root = repository('continuity-history-empty-');
    writeFileSync(join(root, 'README.md'), '# a project\n', 'utf8');
    expect(git(root, ['add', 'README.md'])).toBe(0);
    expect(git(root, ['commit', '--quiet', '-m', 'first'])).toBe(0);

    expect(await reader(root).revisions()).toEqual([]);
  });

  it('reads and changes nothing: the working tree is untouched afterwards', async () => {
    const root = repository('continuity-history-readonly-');
    commitLedger(root, 'one\n', 'accept');
    writeFileSync(join(root, LEDGER_PATH), 'one\ntwo-uncommitted\n', 'utf8');

    const before = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
    await reader(root).revisions();
    const after = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });

    expect(after.stdout).toBe(before.stdout);
    // And the revision it answered with is the committed one, never the file
    // in front of it: a verification that read the working tree would judge
    // whatever somebody had just typed.
    expect(await reader(root).revisions()).toEqual(['one\n']);
  });
});
