import { existsSync, realpathSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';

import {
  UsageError,
  type DelegatedWorkspace,
  type DelegatedWorkspacePort,
  type SourceObservation,
  type WorkspaceDiff,
} from '@continuity/core';

import { runGit, type GitOutcome } from './git.js';

/**
 * The delegated workspace: a standalone `git clone` of the consumer repository
 * that Continuity creates in temporary space and destroys when the Run ends
 * (ADR-0025 D-C).
 *
 * Two properties are the whole point.
 *
 * **The consumer repository is read and never written.** The clone is made
 * from its object store; every question asked of it afterwards is one of two
 * bounded read-only git commands. Ignored and untracked files — a `.env` among
 * them — structurally cannot reach the clone, which is the same guarantee the
 * real-consumer runner's tracked-bytes copy makes and for the same reason.
 *
 * **The diff is Continuity's own.** After the worker exits, the diff is
 * computed here with bounded read-only commands in the clone. The worker is
 * never asked what it changed, and nothing it printed is parsed.
 *
 * This is **workspace isolation, not a security boundary**. The worker runs
 * under the owner's OS user; nothing here prevents it from reading or writing
 * outside the directory it was given. What this class adds is the ability to
 * *observe* that it did — {@link observeSource} — which is what makes deferral
 * entry 5's trigger something reality can fire.
 */
export interface GitCloneWorkspaceOptions {
  /** The consumer repository. Read-only to this class, always. */
  readonly root: string;
  /** Bounded so a wedged git can never hold a Run open. */
  readonly timeoutMs?: number;
  /** How many changed paths a record may name before it says it stopped counting. */
  readonly maxPaths?: number;
}

const DEFAULT_TIMEOUT_MS = 60000;
const DEFAULT_MAX_PATHS = 50;

/** The directory whose change during a Run is Continuity's own, not the worker's. */
const RECORD_DIR = '.continuity/';

export class GitCloneWorkspace implements DelegatedWorkspacePort {
  readonly #root: string;
  readonly #timeoutMs: number;
  readonly #maxPaths: number;

  constructor(options: GitCloneWorkspaceOptions) {
    this.#root = options.root;
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#maxPaths = options.maxPaths ?? DEFAULT_MAX_PATHS;
  }

  async create(): Promise<DelegatedWorkspace> {
    const head = await this.#git(this.#root, ['rev-parse', 'HEAD']);
    if (!head.ok) {
      throw new UsageError(
        'A delegated Run works in a standalone clone of this repository, and this project is ' +
          'not a git repository with a commit to clone. Delegation needs one: the clone is what ' +
          'keeps a worker out of your own tree, and the Run’s own source revision is what its ' +
          'diff is taken against.',
      );
    }
    const baseRevision = head.stdout.trim();

    const path = await mkdtemp(join(tmpdir(), 'continuity-delegated-'));
    // `--no-hardlinks` keeps the clone's object store its own: a local clone
    // would otherwise share objects with the repository it came from, which is
    // exactly the kind of quiet coupling a workspace boundary must not have.
    const cloned = await this.#git(this.#root, [
      'clone',
      '--quiet',
      '--no-hardlinks',
      '--local',
      '--',
      this.#root,
      path,
    ]);
    if (!cloned.ok) {
      await rm(path, { recursive: true, force: true });
      throw new UsageError(
        `The delegated workspace could not be created: git clone failed. ${cloned.stderr.trim()}`,
      );
    }
    // The clone is Continuity's own directory and the worker may commit in it,
    // so it gets an identity of its own rather than inheriting whatever the
    // host happens to have configured.
    await this.#git(path, ['config', 'user.email', 'delegated-worker@continuity.invalid']);
    await this.#git(path, ['config', 'user.name', 'Continuity delegated worker']);
    return { path, baseRevision };
  }

  async observeSource(): Promise<SourceObservation> {
    const head = await this.#git(this.#root, ['rev-parse', 'HEAD']);
    const status = await this.#git(this.#root, ['status', '--porcelain', '--untracked-files=all']);
    // A status that could not be read is not evidence of a clean tree, so the
    // reading says so rather than claiming nothing changed.
    const paths = status.ok
      ? status.stdout
          .split('\n')
          .filter((line) => line.trim().length > 0)
          .map((line) => line.slice(3).trim())
          .map((path) => (path.includes(' -> ') ? (path.split(' -> ')[1] ?? path) : path))
          // `.continuity/` is where the Run is writing its own record. A
          // difference there is Continuity's act, not the worker's, and the
          // record says so in the `excludes` field beside this observation.
          .filter((path) => path.length > 0 && !path.startsWith(RECORD_DIR))
          .sort()
      : ['<the working-tree status could not be read>'];
    return {
      head: head.ok ? head.stdout.trim() : '0'.repeat(40),
      changedPaths: paths.slice(0, this.#maxPaths),
      pathsTruncated: paths.length > this.#maxPaths,
    };
  }

  async diff(workspace: DelegatedWorkspace, maxPatchBytes: number): Promise<WorkspaceDiff> {
    // Staging is what makes a file the worker created visible to `git diff`;
    // it respects the project's own ignore rules, so ignored build output stays
    // out of the observation. It writes the clone's index and no working file.
    await this.#git(workspace.path, ['add', '--all', '--']);

    const base = workspace.baseRevision;
    const names = await this.#git(workspace.path, ['diff', '--cached', '--name-only', base, '--']);
    const stat = await this.#git(workspace.path, ['diff', '--cached', '--numstat', base, '--']);
    const patch = await this.#git(workspace.path, ['diff', '--cached', base, '--']);

    const changedPaths = names.stdout
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .sort();
    let insertions = 0;
    let deletions = 0;
    for (const line of stat.stdout.split('\n')) {
      const [added, removed] = line.split('\t');
      insertions += Number.parseInt(added ?? '', 10) || 0;
      deletions += Number.parseInt(removed ?? '', 10) || 0;
    }

    const full = patch.stdout;
    const truncated = Buffer.byteLength(full, 'utf8') > maxPatchBytes;
    return {
      changedPaths: changedPaths.slice(0, this.#maxPaths),
      pathsTruncated: changedPaths.length > this.#maxPaths,
      filesChanged: changedPaths.length,
      insertions,
      deletions,
      patch: truncated
        ? Buffer.from(full, 'utf8').subarray(0, maxPatchBytes).toString('utf8')
        : full,
      patchTruncated: truncated,
    };
  }

  /**
   * Commit what {@link diff} just observed, in Continuity's own clone, **on the
   * base revision and on nothing else** (ADR-0029 D-E, strengthened by
   * ADR-0036 D-E).
   *
   * `diff` has already run `git add --all`, so the index at this moment is
   * exactly the tree the observation described. Committing it here is what makes
   * "what is published is what was verified" structural: the declared suite runs
   * in this clone next and can write into it, and nothing it writes can reach a
   * commit that already exists.
   *
   * **The parent is `workspace.baseRevision`, always, whatever the worker did to
   * the clone's HEAD.** Until increment 28 this ran `git commit`, so the parent
   * was whatever HEAD happened to be — and a worker that made its own commits
   * got them pushed to the operator's provider, under Continuity's own branch,
   * with messages and author names it may have set itself. That is the worker's
   * own account of its own work, published by a product whose stated posture is
   * that a worker's account is recorded and never believed (ADR-0025 D-E).
   *
   * So the tree is written from the index and the commit object is built on the
   * base revision directly. Two properties follow **by construction** rather
   * than by a comparison somebody has to get right: the published branch carries
   * exactly one commit its base revision does not, and that commit's tree is
   * byte-identical to the one the observed diff described. Nothing about *what*
   * changed is lost — only the worker's narration of it, and the observed patch
   * is still retained locally as evidence.
   *
   * HEAD is deliberately **not** moved. The commit exists as an object, which is
   * all a push needs; the declared suite runs next in this same clone, and
   * nothing it writes can reach an object that already exists.
   *
   * The identity is the clone's own — `Continuity delegated worker
   * <delegated-worker@continuity.invalid>`, configured at {@link create}. `.invalid`
   * is a reserved TLD, so no provider account is ever implied, and Continuity
   * never authors a commit under the operator's name.
   *
   * A clone carries no hooks (`git clone` does not copy `.git/hooks`), so
   * nothing in the consumer's repository runs here.
   */
  async commitObserved(workspace: DelegatedWorkspace, message: string): Promise<string> {
    const tree = await this.#git(workspace.path, ['write-tree']);
    if (!tree.ok || tree.stdout.trim().length === 0) {
      throw new UsageError(
        'The tree the observed change describes could not be written in the delegated workspace, ' +
          `so nothing was published. ${tree.stderr.trim()}`,
      );
    }
    const committed = await this.#git(workspace.path, [
      'commit-tree',
      tree.stdout.trim(),
      '-p',
      workspace.baseRevision,
      '-m',
      message,
    ]);
    if (!committed.ok || committed.stdout.trim().length === 0) {
      throw new UsageError(
        'The candidate commit could not be created in the delegated workspace, so nothing was ' +
          `published. ${committed.stderr.trim()}`,
      );
    }
    return committed.stdout.trim();
  }

  async dispose(workspace: DelegatedWorkspace): Promise<void> {
    await rm(workspace.path, { recursive: true, force: true });
  }

  /**
   * ADR-0022's capture rules, reused verbatim and for the same reasons: the
   * target must not resolve inside the source repository — the product never
   * gains a way to write into the tree it is reading — and it must not already
   * exist, so no observation can silently replace another. Neither refusal
   * echoes the path back.
   */
  async assertCaptureTarget(path: string): Promise<void> {
    if (path.trim().length === 0) {
      throw new UsageError('--diff-out expects the path of a file that does not exist yet.');
    }
    const realIfPossible = (candidate: string): string | null => {
      try {
        return realpathSync(candidate);
      } catch {
        return null;
      }
    };
    const target = resolve(path);
    const parentReal = realIfPossible(dirname(target));
    const forms = [target, ...(parentReal ? [join(parentReal, basename(target))] : [])];
    const roots = [resolve(this.#root), realIfPossible(this.#root)].filter(
      (root): root is string => root !== null,
    );
    if (forms.some((form) => roots.some((root) => form === root || form.startsWith(root + sep)))) {
      throw new UsageError(
        '--diff-out must name a file outside this repository. The capture hands you what a ' +
          'delegated worker changed; putting it into the tree Continuity is reading would make ' +
          'the product write there, and that line stays. Name a fresh file somewhere else.',
      );
    }
    if (existsSync(target)) {
      throw new UsageError(
        '--diff-out names a file that already exists. The capture never overwrites: name a ' +
          'fresh file per run, so no observed diff can silently replace another.',
      );
    }
  }

  async captureDiff(path: string, patch: string): Promise<void> {
    await writeFile(resolve(path), patch, { encoding: 'utf8', flag: 'wx' });
  }

  /**
   * Read-only where it matters, argv verbatim, no shell — the same rules the
   * declared command executor works under, and the same credential-stripped
   * environment every git child in this product gets (ADR-0029 D-D).
   */
  #git(cwd: string, args: readonly string[]): Promise<GitOutcome> {
    return runGit({ cwd, args, timeoutMs: this.#timeoutMs });
  }
}
