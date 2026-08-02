import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { UsageError, type DelegatedWorkspace, type StoredCandidate } from '@continuity/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GitCloneWorkspace } from './delegated-workspace.js';

/**
 * **The durable candidate carrier, against real git and a real filesystem**
 * (ADR-0039 D-F and D-G, implemented by ADR-0046).
 *
 * The premise this file exists to answer, and it is asserted rather than
 * assumed: a delegated Run's candidate is a commit that lives in a directory the
 * Run destroys, so once the Run ends the commit exists **nowhere** — not in the
 * consumer's repository, not on any ref, not in any record. Everything below is
 * about the one file that changes that, and about every way it can fail.
 *
 * The rule the whole design turns on: **no Run outcome depends on the carrier's
 * presence.** A missing, altered or unusable artifact produces exactly one
 * consequence — a refusal by name, and the delegated work is redone, which is
 * what happens today every time.
 */

const RUN_ID = 'run-0123456789ab';
const CANDIDATE_REF = `refs/heads/continuity/candidate/${RUN_ID}`;

let source: string;
const created: string[] = [];

const git = (args: string[], cwd: string): string => {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout.trim();
};

const candidatesDir = (): string => join(source, '.continuity', 'candidates');

const port = (options: { maxArtifactBytes?: number; maxCandidatesBytes?: number } = {}) =>
  new GitCloneWorkspace({ root: source, candidatesDir: candidatesDir(), ...options });

/** A delegated Run, up to and including the candidate commit, without the Run. */
async function delegate(
  what: { file: string; content: string } = { file: 'kept.txt', content: 'fixed by the worker\n' },
): Promise<{ workspace: DelegatedWorkspace; commit: string }> {
  const workspace = await port().create();
  created.push(workspace.path);
  await writeFile(join(workspace.path, what.file), what.content, 'utf8');
  await port().diff(workspace, 1048576);
  const commit = await port().commitObserved(workspace, 'candidate: what the worker changed');
  return { workspace, commit };
}

const artifactsIn = async (): Promise<string[]> => {
  try {
    return (await readdir(candidatesDir())).sort();
  } catch {
    return [];
  }
};

beforeEach(async () => {
  source = await mkdtemp(join(tmpdir(), 'continuity-candidate-source-'));
  await writeFile(join(source, 'kept.txt'), 'the tracked bytes\n', 'utf8');
  git(['init', '--quiet', '--initial-branch=main'], source);
  git(['config', 'user.email', 'owner@example.invalid'], source);
  git(['config', 'user.name', 'The Owner'], source);
  git(['add', '-A'], source);
  git(['commit', '--quiet', '--no-gpg-sign', '-m', 'the project, by its own hand'], source);
});

afterEach(async () => {
  for (const path of created.splice(0)) await rm(path, { recursive: true, force: true });
  await chmod(join(source, '.continuity'), 0o700).catch(() => undefined);
  await rm(source, { recursive: true, force: true });
});

describe('the candidate survives the workspace', () => {
  it('is a commit that exists nowhere once the clone is gone — the premise', async () => {
    const { workspace, commit } = await delegate();
    await port().dispose(workspace);

    // Not on a ref, not in the object store, not anywhere a later process could
    // look. This assertion is true before this session and after it: it is what
    // makes the artifact necessary rather than convenient.
    expect(
      spawnSync('git', ['cat-file', '-e', `${commit}^{commit}`], { cwd: source }).status,
    ).not.toBe(0);
    expect(existsSync(workspace.path)).toBe(false);
  });

  it('stores exactly one commit, at its own digest, readable by its owner alone', async () => {
    const { workspace, commit } = await delegate();
    const artifact = await port().storeCandidate({
      workspace,
      commit,
      ref: CANDIDATE_REF,
      stagingKey: `${RUN_ID}.delegate`,
    });

    expect(artifact.kind).toBe('git-bundle');
    expect(await artifactsIn()).toEqual(['.gitignore', `${artifact.digest.slice(7)}.bundle`]);

    const path = join(candidatesDir(), `${artifact.digest.slice(7)}.bundle`);
    const bytes = await readFile(path);
    // Content-addressed: the name **is** the digest of what is in the file.
    expect(`sha256:${createHash('sha256').update(bytes).digest('hex')}`).toBe(artifact.digest);
    expect(artifact.bytes).toBe(bytes.length);
    expect((await stat(path)).mode & 0o777).toBe(0o600);

    // Self-describing: the artifact names the candidate ref and the candidate
    // commit, so both halves of the identity are readable without the ledger.
    expect(git(['bundle', 'list-heads', path], source)).toBe(`${commit} ${CANDIDATE_REF}`);
  });

  it('carries the one commit the base does not have, and none of the worker’s own', async () => {
    const workspace = await port().create();
    created.push(workspace.path);
    // A worker that commits its own history in the clone, with its own messages.
    await writeFile(join(workspace.path, 'kept.txt'), 'a first attempt\n', 'utf8');
    git(['add', '-A'], workspace.path);
    git(['commit', '--quiet', '--no-gpg-sign', '-m', 'the worker narrates itself'], workspace.path);
    await writeFile(join(workspace.path, 'kept.txt'), 'the worker’s final answer\n', 'utf8');

    await port().diff(workspace, 1048576);
    const commit = await port().commitObserved(workspace, 'candidate: the observed tree');
    const artifact = await port().storeCandidate({
      workspace,
      commit,
      ref: CANDIDATE_REF,
      stagingKey: `${RUN_ID}.delegate`,
    });

    const restored = await port().restoreCandidate({
      artifact,
      commit,
      ref: CANDIDATE_REF,
      baseRevision: workspace.baseRevision,
    });
    created.push(restored.path);
    // One commit past the base, and its parent is the base itself. The worker's
    // own commit is unreachable from the candidate, so it is not in the artifact
    // at all, and no message it wrote travels.
    expect(
      git(['rev-list', '--count', `${workspace.baseRevision}..${commit}`], restored.path),
    ).toBe('1');
    expect(git(['rev-parse', `${commit}^`], restored.path)).toBe(workspace.baseRevision);
    expect(git(['log', '--format=%s', `${workspace.baseRevision}..${commit}`], restored.path)).toBe(
      'candidate: the observed tree',
    );
  });

  it('nothing in the candidates directory ever reaches the consumer’s history', async () => {
    const { workspace, commit } = await delegate();
    await port().storeCandidate({
      workspace,
      commit,
      ref: CANDIDATE_REF,
      stagingKey: `${RUN_ID}.delegate`,
    });

    // The consumer here has no `.continuity/.gitignore` at all — which is the
    // state of a project whose ignore file is its own, and of every consumer
    // that onboarded before this directory existed. The directory ignores
    // itself, so git sees nothing (ADR-0046 D-E).
    expect(git(['status', '--porcelain', '--untracked-files=all'], source)).toBe('');
    expect(existsSync(join(source, '.continuity', '.gitignore'))).toBe(false);
  });
});

describe('a fresh process reconstructs the exact candidate', () => {
  it('rebuilds the identical commit and the identical tree, the clone gone', async () => {
    const { workspace, commit } = await delegate();
    const artifact = await port().storeCandidate({
      workspace,
      commit,
      ref: CANDIDATE_REF,
      stagingKey: `${RUN_ID}.delegate`,
    });
    await port().dispose(workspace);

    // A **new** adapter, holding nothing from the one that wrote the artifact.
    const restored = await port().restoreCandidate({
      artifact,
      commit,
      ref: CANDIDATE_REF,
      baseRevision: workspace.baseRevision,
    });
    created.push(restored.path);

    expect(git(['rev-parse', 'HEAD'], restored.path)).toBe(commit);
    expect(await readFile(join(restored.path, 'kept.txt'), 'utf8')).toBe('fixed by the worker\n');
    expect(restored.baseRevision).toBe(workspace.baseRevision);
  });

  it('needs nothing from this process: another one rebuilds it from the record alone', async () => {
    const { workspace, commit } = await delegate();
    const artifact = await port().storeCandidate({
      workspace,
      commit,
      ref: CANDIDATE_REF,
      stagingKey: `${RUN_ID}.delegate`,
    });
    await port().dispose(workspace);

    // Given only what the ledger records — the consumer's path, the artifact's
    // digest and the candidate ref — a separate OS process derives the
    // artifact's own location, re-hashes it, clones, fetches, and prints what it
    // holds. It runs git rather than Continuity, so what it proves is that the
    // **record and the artifact are sufficient**; that the product's own restore
    // does exactly this is the test above.
    const script = [
      "const {spawnSync}=require('node:child_process');",
      "const {mkdtempSync,readFileSync}=require('node:fs');",
      "const {createHash}=require('node:crypto');",
      "const {tmpdir}=require('node:os');",
      "const {join}=require('node:path');",
      'const [consumer,hex,ref]=process.argv.slice(1);',
      "const bundle=join(consumer,'.continuity','candidates',hex+'.bundle');",
      "if(createHash('sha256').update(readFileSync(bundle)).digest('hex')!==hex)",
      "{console.log('digest-mismatch');process.exit(0)}",
      "const into=mkdtempSync(join(tmpdir(),'continuity-fresh-'));",
      "const git=(a,cwd)=>spawnSync('git',a,{cwd,encoding:'utf8'});",
      "git(['clone','--quiet','--no-hardlinks','--local','--',consumer,into],tmpdir());",
      "git(['fetch','--quiet',bundle,'+'+ref+':'+ref],into);",
      "console.log(git(['rev-parse',ref],into).stdout.trim()+' '+into);",
    ].join('');
    const fresh = spawnSync(
      process.execPath,
      ['-e', script, source, artifact.digest.slice(7), CANDIDATE_REF],
      { encoding: 'utf8', cwd: tmpdir() },
    );
    const [rebuilt, directory] = fresh.stdout.trim().split(' ');
    if (directory) created.push(directory);
    expect(rebuilt, fresh.stderr).toBe(commit);
  });
});

describe('corruption and absence fail closed, by name', () => {
  async function stored(): Promise<{
    workspace: DelegatedWorkspace;
    commit: string;
    artifact: StoredCandidate;
    path: string;
  }> {
    const { workspace, commit } = await delegate();
    const artifact = await port().storeCandidate({
      workspace,
      commit,
      ref: CANDIDATE_REF,
      stagingKey: `${RUN_ID}.delegate`,
    });
    await port().dispose(workspace);
    return {
      workspace,
      commit,
      artifact,
      path: join(candidatesDir(), `${artifact.digest.slice(7)}.bundle`),
    };
  }

  const restore = (subject: Awaited<ReturnType<typeof stored>>, artifact?: StoredCandidate) =>
    port().restoreCandidate({
      artifact: artifact ?? subject.artifact,
      commit: subject.commit,
      ref: CANDIDATE_REF,
      baseRevision: subject.workspace.baseRevision,
    });

  const refusalCode = async (promise: Promise<unknown>): Promise<string> => {
    try {
      await promise;
      return 'no refusal at all';
    } catch (error) {
      return error instanceof UsageError ? String(error.reasonCode) : `not a refusal: ${error}`;
    }
  };

  it('refuses a deleted artifact by name, and the delegated work is redone', async () => {
    const subject = await stored();
    await rm(subject.path);
    expect(await refusalCode(restore(subject))).toBe('candidate-artifact-missing');
    // Nothing was attempted: no workspace was made in order to find that out.
    expect((await readdir(tmpdir())).filter((e) => e.startsWith('continuity-delegated-'))).toEqual(
      [],
    );
  });

  it('refuses one altered byte, before it clones anything', async () => {
    const subject = await stored();
    const bytes = await readFile(subject.path);
    bytes[bytes.length - 1] = bytes[bytes.length - 1]! ^ 0xff;
    await writeFile(subject.path, bytes);
    expect(await refusalCode(restore(subject))).toBe('candidate-artifact-altered');
  });

  it('refuses a bundle git cannot use even when its digest is exactly right', async () => {
    // The digest is the integrity answer and `git bundle verify` is not: a
    // bundle truncated into its pack passes that command with exit 0
    // (ADR-0046 D-F). So this proof records the digest of the **truncated**
    // bytes, layer 2 passes, and layer 3 is the one that has to speak.
    const subject = await stored();
    const truncated = (await readFile(subject.path)).subarray(0, 200);
    await writeFile(subject.path, truncated);
    const rehashed: StoredCandidate = {
      kind: 'git-bundle',
      digest: `sha256:${createHash('sha256').update(truncated).digest('hex')}`,
      bytes: truncated.length,
    };
    await rm(subject.path);
    await writeFile(join(candidatesDir(), `${rehashed.digest.slice(7)}.bundle`), truncated);

    expect(await refusalCode(restore(subject, rehashed))).toBe('candidate-artifact-unverifiable');
    // And nothing is left behind by the attempt.
    expect((await readdir(tmpdir())).filter((e) => e.startsWith('continuity-delegated-'))).toEqual(
      [],
    );
  });

  it('refuses when the base revision has left the consumer repository', async () => {
    const subject = await stored();
    const gone = 'f'.repeat(40);
    expect(
      await refusalCode(
        port().restoreCandidate({
          artifact: subject.artifact,
          commit: subject.commit,
          ref: CANDIDATE_REF,
          baseRevision: gone,
        }),
      ),
    ).toBe('candidate-base-revision-missing');
  });

  it('cannot be substituted: a consumer-controlled ref carrying other bytes does not stand in', async () => {
    const subject = await stored();
    // The consumer plants a commit of their own at exactly the candidate ref's
    // name, in their own repository, before the restore. A clone carries every
    // ref, so it arrives in the restored workspace — and it does not survive.
    await writeFile(join(source, 'kept.txt'), 'bytes nobody delegated\n', 'utf8');
    git(['add', '-A'], source);
    const forged = git(
      [
        'commit-tree',
        git(['write-tree'], source),
        '-p',
        subject.workspace.baseRevision,
        '-m',
        'mine',
      ],
      source,
    );
    git(['update-ref', CANDIDATE_REF, forged], source);
    git(['reset', '--hard', '--quiet', subject.workspace.baseRevision], source);
    expect(forged).not.toBe(subject.commit);

    const restored = await restore(subject);
    created.push(restored.path);
    expect(git(['rev-parse', CANDIDATE_REF], restored.path)).toBe(subject.commit);
    expect(await readFile(join(restored.path, 'kept.txt'), 'utf8')).toBe('fixed by the worker\n');
  });
});

describe('creation refuses, and never leaves a half-written artifact', () => {
  const stagingKey = `${RUN_ID}.delegate`;

  const storeWith = async (
    options: { maxArtifactBytes?: number; maxCandidatesBytes?: number },
    subject?: { workspace: DelegatedWorkspace; commit: string },
  ): Promise<string> => {
    const made = subject ?? (await delegate());
    try {
      await port(options).storeCandidate({ ...made, ref: CANDIDATE_REF, stagingKey });
      return 'stored';
    } catch (error) {
      return error instanceof UsageError ? String(error.reasonCode) : `not a refusal: ${error}`;
    }
  };

  it('refuses an artifact over the per-artifact cap, and the directory stays empty of bundles', async () => {
    expect(await storeWith({ maxArtifactBytes: 1 })).toBe('candidate-artifact-not-stored');
    expect((await artifactsIn()).filter((entry) => entry.endsWith('.bundle'))).toEqual([]);
    expect((await artifactsIn()).filter((entry) => entry.endsWith('.staging'))).toEqual([]);
  });

  it('refuses when the directory total would be exceeded, and keeps what is already there', async () => {
    const first = await delegate();
    const held = await port().storeCandidate({ ...first, ref: CANDIDATE_REF, stagingKey });

    const second = await delegate({ file: 'added.txt', content: 'a second candidate\n' });
    expect(await storeWith({ maxCandidatesBytes: held.bytes + 1 }, second)).toBe(
      'candidate-artifact-not-stored',
    );
    // The one that was already stored is untouched, and no second one appeared.
    expect(await artifactsIn()).toEqual(['.gitignore', `${held.digest.slice(7)}.bundle`]);
  });

  it.skipIf(process.getuid?.() === 0)(
    'refuses when the candidates directory cannot be written',
    async () => {
      const made = await delegate();
      await mkdir(join(source, '.continuity'), { recursive: true });
      await chmod(join(source, '.continuity'), 0o500);
      expect(await storeWith({}, made)).toBe('candidate-artifact-not-stored');
      await chmod(join(source, '.continuity'), 0o700);
      expect(await artifactsIn()).toEqual([]);
    },
  );

  it('never mistakes the residue of an interrupted write for an artifact', async () => {
    // What a process killed between git's write and the rename leaves behind:
    // a staging file, and **no `.bundle` at a content-addressed name**. It is
    // real bundle bytes, so nothing about its content gives it away — only its
    // name, and its absence from the record.
    const { workspace, commit } = await delegate();
    const artifact = await port().storeCandidate({
      workspace,
      commit,
      ref: CANDIDATE_REF,
      stagingKey,
    });
    const path = join(candidatesDir(), `${artifact.digest.slice(7)}.bundle`);
    const bytes = await readFile(path);
    await rm(path);
    await writeFile(join(candidatesDir(), `${stagingKey}.staging`), bytes);

    expect((await artifactsIn()).filter((entry) => entry.endsWith('.bundle'))).toEqual([]);
    // The record names a digest, and nothing at that name exists. The residue is
    // never found, never verified, never used.
    await expect(
      port().restoreCandidate({
        artifact,
        commit,
        ref: CANDIDATE_REF,
        baseRevision: workspace.baseRevision,
      }),
    ).rejects.toMatchObject({ reasonCode: 'candidate-artifact-missing' });

    // And a later store at the same key is not confused by it.
    const again = await port().storeCandidate({
      workspace,
      commit,
      ref: CANDIDATE_REF,
      stagingKey,
    });
    expect(again.digest).toBe(artifact.digest);
    expect(await artifactsIn()).toEqual(['.gitignore', `${artifact.digest.slice(7)}.bundle`]);
  });
});

describe('collection is bounded, and only ever unlinks', () => {
  const stagingKey = `${RUN_ID}.delegate`;
  /** Inside the grace: nothing written by this test is older than it. */
  const withinGrace = (): string => new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  /** Past the grace: everything written by this test is older than it. */
  const pastGrace = (): string => new Date(Date.now() + 60_000).toISOString();

  async function twoArtifacts(): Promise<StoredCandidate[]> {
    const first = await delegate();
    const kept = await port().storeCandidate({ ...first, ref: CANDIDATE_REF, stagingKey });
    const second = await delegate({ file: 'added.txt', content: 'a second candidate\n' });
    const other = await port().storeCandidate({
      ...second,
      ref: CANDIDATE_REF,
      stagingKey: `${RUN_ID}.second`,
    });
    return [kept, other];
  }

  it('keeps what the record needs, whatever its age', async () => {
    const [kept, finished] = await twoArtifacts();
    expect(
      await port().collectCandidates({ retain: [kept!.digest], cutoff: pastGrace(), limit: 8 }),
    ).toBe(1);
    expect(await artifactsIn()).toEqual(['.gitignore', `${kept!.digest.slice(7)}.bundle`]);
    void finished;
  });

  it('leaves everything nothing needs inside the grace, and takes it after', async () => {
    await twoArtifacts();
    await writeFile(join(candidatesDir(), `${stagingKey}.staging`), 'residue');
    const before = await artifactsIn();

    // The record needs none of these — two finished artifacts and the residue of
    // an interrupted write. Inside the grace they all stay, which is what keeps
    // the ledger from naming a file that has already gone.
    expect(await port().collectCandidates({ retain: [], cutoff: withinGrace(), limit: 8 })).toBe(0);
    expect(await artifactsIn()).toEqual(before);

    // And once they are older than it, all three go — while the directory's own
    // ignore file, which is none of the three, is never touched.
    expect(await port().collectCandidates({ retain: [], cutoff: pastGrace(), limit: 8 })).toBe(3);
    expect(await artifactsIn()).toEqual(['.gitignore']);
  });

  it('never removes more than its limit in one session', async () => {
    await twoArtifacts();
    expect(await port().collectCandidates({ retain: [], cutoff: pastGrace(), limit: 1 })).toBe(1);
    expect((await artifactsIn()).filter((entry) => entry.endsWith('.bundle'))).toHaveLength(1);
  });

  it('answers zero, and does nothing, when the directory does not exist', async () => {
    expect(await port().collectCandidates({ retain: [], cutoff: withinGrace(), limit: 8 })).toBe(0);
    expect(existsSync(candidatesDir())).toBe(false);
  });
});
