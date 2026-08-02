import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import {
  chmod,
  mkdir,
  mkdtemp,
  open,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';

import {
  UsageError,
  type CollectCandidatesRequest,
  type DelegatedWorkspace,
  type DelegatedWorkspacePort,
  type RestoreCandidateRequest,
  type SourceObservation,
  type StoreCandidateRequest,
  type StoredCandidate,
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
  /**
   * Where durable candidate artifacts live: `.continuity/candidates/`, derived
   * by the storage package with every other path this product may write. It is
   * passed in rather than computed here because that derivation has one home,
   * and this package does not depend on it.
   */
  readonly candidatesDir: string;
  /** Bounded so a wedged git can never hold a Run open. */
  readonly timeoutMs?: number;
  /** How many changed paths a record may name before it says it stopped counting. */
  readonly maxPaths?: number;
  /** The per-artifact cap. See {@link CANDIDATE_ARTIFACT_MAX_BYTES}. */
  readonly maxArtifactBytes?: number;
  /** The directory-total cap. See {@link CANDIDATES_DIRECTORY_MAX_BYTES}. */
  readonly maxCandidatesBytes?: number;
}

const DEFAULT_TIMEOUT_MS = 60000;
const DEFAULT_MAX_PATHS = 50;

/**
 * The two candidate caps: **product constants with recorded defaults**
 * (ADR-0039 D-F). A candidate is one commit's worth of a consumer's own source,
 * so 64 MiB is generous by a wide margin and 256 MiB holds many of them.
 *
 * They are constructor options for exactly one reason — a proof that a cap
 * refuses must be able to reach one without writing 64 MiB — and the composition
 * root overrides neither. **Neither is a Profile field and neither is in a
 * schema:** a limit is not reviewed configuration, and making it one would put
 * an operational number into portable truth.
 */
export const CANDIDATE_ARTIFACT_MAX_BYTES = 64 * 1024 * 1024;
export const CANDIDATES_DIRECTORY_MAX_BYTES = 256 * 1024 * 1024;

/** The directory whose change during a Run is Continuity's own, not the worker's. */
const RECORD_DIR = '.continuity/';

const BUNDLE_SUFFIX = '.bundle';
const STAGING_SUFFIX = '.staging';

/**
 * The candidates directory ignores **itself**, and that is a decision rather
 * than a trick (ADR-0046 D-E).
 *
 * ADR-0039 D-F expected a line in `.continuity/.gitignore`. That file is written
 * if absent and **never rewritten**, its bytes are frozen, and a consumer may own
 * it outright — so a line added to the template would reach no consumer that
 * already exists, and every one of them would carry an untracked
 * `.continuity/candidates/` in `git status` forever. A `*` inside the directory
 * matches every file in it including this one, is created with the directory, and
 * therefore reaches every consumer, old and new.
 */
const CANDIDATES_GITIGNORE = `# Written by Continuity with the directory itself.
# Durable candidate artifacts are local, verified by digest, and collected when
# nothing on the record needs them. Nothing here ever enters a git history.
*
`;

export class GitCloneWorkspace implements DelegatedWorkspacePort {
  readonly #root: string;
  readonly #candidatesDir: string;
  readonly #timeoutMs: number;
  readonly #maxPaths: number;
  readonly #maxArtifactBytes: number;
  readonly #maxCandidatesBytes: number;

  constructor(options: GitCloneWorkspaceOptions) {
    this.#root = options.root;
    this.#candidatesDir = options.candidatesDir;
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#maxPaths = options.maxPaths ?? DEFAULT_MAX_PATHS;
    this.#maxArtifactBytes = options.maxArtifactBytes ?? CANDIDATE_ARTIFACT_MAX_BYTES;
    this.#maxCandidatesBytes = options.maxCandidatesBytes ?? CANDIDATES_DIRECTORY_MAX_BYTES;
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
   * Persist the candidate as a **single-commit git bundle**, content-addressed
   * (ADR-0039 D-F, ADR-0046 D-B).
   *
   * The bundle's tip is the candidate commit and its only prerequisite is the
   * base revision, so it carries **exactly the one commit the base does not
   * have** — the property {@link commitObserved} already guarantees, inherited
   * rather than re-argued. The worker's own commits are unreachable from the
   * candidate, so they are not in it at all.
   *
   * `git bundle create` requires a **ref**, not a sha, so the candidate commit is
   * given one — and the one it is given is the candidate ref itself, which makes
   * the file self-describing: `git bundle list-heads` prints the ref and the
   * commit, the two halves of the identity, without the ledger. The ref is
   * written in the clone, which is Continuity's own directory and is destroyed
   * with the Run; HEAD is not moved, and nothing enters the consumer repository.
   *
   * **Atomic, and persisted before it is claimed.** git writes a staging file in
   * the same directory; the bytes are then hashed, given mode `0600`, flushed to
   * disk, and renamed to their own digest. A process killed anywhere in here
   * leaves either nothing or a staging file, and never a `.bundle` at a
   * content-addressed name that is not what its name says.
   */
  async storeCandidate(request: StoreCandidateRequest): Promise<StoredCandidate> {
    const staging = join(this.#candidatesDir, `${request.stagingKey}${STAGING_SUFFIX}`);
    try {
      await mkdir(this.#candidatesDir, { recursive: true, mode: 0o700 });
      await writeFile(join(this.#candidatesDir, '.gitignore'), CANDIDATES_GITIGNORE, {
        encoding: 'utf8',
        flag: 'wx',
      });
    } catch (error) {
      // An existing ignore file is the normal case and is left exactly as it is;
      // anything else means the directory cannot be prepared.
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
        throw notStored('the candidates directory could not be prepared', error);
      }
    }

    try {
      await rm(staging, { force: true });
      const named = await this.#git(request.workspace.path, [
        'update-ref',
        request.ref,
        request.commit,
      ]);
      if (!named.ok) {
        throw notStored('the candidate commit could not be named in the workspace', named.stderr);
      }
      const created = await this.#git(request.workspace.path, [
        'bundle',
        'create',
        '--quiet',
        staging,
        request.ref,
        '--not',
        request.workspace.baseRevision,
      ]);
      if (!created.ok) throw notStored('git could not write the bundle', created.stderr);

      const bytes = (await stat(staging)).size;
      if (bytes > this.#maxArtifactBytes) {
        throw notStored(
          `it is ${bytes} bytes and the per-artifact limit is ${this.#maxArtifactBytes}`,
        );
      }
      const held = await this.#candidatesDirectoryBytes();
      if (held + bytes > this.#maxCandidatesBytes) {
        throw notStored(
          `the candidates directory already holds ${held} bytes and the total limit is ` +
            `${this.#maxCandidatesBytes}`,
        );
      }

      const payload = await readFile(staging);
      const hex = createHash('sha256').update(payload).digest('hex');
      await chmod(staging, 0o600);
      // Flushed before the rename, so the name a later process finds is the name
      // of bytes that reached the disk.
      const handle = await open(staging, 'r');
      try {
        await handle.sync();
      } finally {
        await handle.close();
      }
      await rename(staging, join(this.#candidatesDir, `${hex}${BUNDLE_SUFFIX}`));
      return { kind: 'git-bundle', digest: `sha256:${hex}`, bytes };
    } catch (error) {
      // No half-written artifact, whichever way this failed.
      await rm(staging, { force: true });
      throw error instanceof UsageError
        ? error
        : notStored('the artifact could not be written', error);
    }
  }

  /**
   * Rebuild the exact candidate from the record and the artifact, in a fresh
   * workspace, and verify at every step that it is the recorded one
   * (ADR-0046 D-F).
   *
   * The layers are ordered so that the cheapest and most decisive comes first
   * and nothing is half-done: the file, then its digest, then the consumer's own
   * possession of the base revision — all three **before** a clone is made — and
   * only then the unbundling and the sha comparison.
   *
   * `git bundle verify` is deliberately not the integrity check. It reads the
   * header and answers whether a repository holds the prerequisites; a bundle
   * truncated into its pack passes it. The recorded SHA-256 is the integrity
   * answer, and the fetch plus the comparison is what closes the rest.
   */
  async restoreCandidate(request: RestoreCandidateRequest): Promise<DelegatedWorkspace> {
    const hex = request.artifact.digest.slice('sha256:'.length);
    const artifact = join(this.#candidatesDir, `${hex}${BUNDLE_SUFFIX}`);

    let payload: Buffer;
    try {
      payload = await readFile(artifact);
    } catch {
      throw new UsageError(
        `The durable artifact this candidate was recorded against (${request.artifact.digest}) is ` +
          'not in this project’s candidates directory, so the candidate cannot be rebuilt. It ' +
          'grants nothing and it is not required for anything already recorded: the delegated ' +
          'work is redone instead, exactly as it is when no artifact was ever made.',
        'candidate-artifact-missing',
        { digest: request.artifact.digest },
      );
    }
    const actual = createHash('sha256').update(payload).digest('hex');
    if (actual !== hex) {
      throw new UsageError(
        `The durable artifact at ${request.artifact.digest} does not hash to the digest the ` +
          `record pinned: its bytes are sha256:${actual}. Something changed the file after it was ` +
          'recorded, so nothing is restored from it and the delegated work is redone. Continuity ' +
          'never trusts an artifact by its name.',
        'candidate-artifact-altered',
        { digest: request.artifact.digest, observed: `sha256:${actual}` },
      );
    }

    const base = await this.#git(this.#root, [
      'cat-file',
      '-e',
      `${request.baseRevision}^{commit}`,
    ]);
    if (!base.ok) {
      throw new UsageError(
        `The revision the candidate was built on (${request.baseRevision}) is no longer in this ` +
          'repository, so the artifact — which carries only the one commit that revision does ' +
          'not have — has nothing to be applied to. This refuses rather than restoring part of a ' +
          'candidate. The delegated work is redone.',
        'candidate-base-revision-missing',
        { baseRevision: request.baseRevision },
      );
    }

    const into = await mkdtemp(join(tmpdir(), 'continuity-delegated-'));
    try {
      const cloned = await this.#git(this.#root, [
        'clone',
        '--quiet',
        '--no-hardlinks',
        '--local',
        '--',
        this.#root,
        into,
      ]);
      if (!cloned.ok) throw unverifiable(request, 'the repository could not be cloned', cloned);
      const verified = await this.#git(into, ['bundle', 'verify', artifact]);
      if (!verified.ok) throw unverifiable(request, 'git refused the bundle', verified);
      const fetched = await this.#git(into, [
        'fetch',
        '--quiet',
        artifact,
        `+${request.ref}:${request.ref}`,
      ]);
      if (!fetched.ok) throw unverifiable(request, 'the bundle could not be unpacked', fetched);
      const at = await this.#git(into, ['rev-parse', request.ref]);
      if (!at.ok || at.stdout.trim() !== request.commit) {
        throw unverifiable(
          request,
          `it produced ${at.ok ? at.stdout.trim() : 'nothing'} rather than the recorded commit`,
          at,
        );
      }
      const checkedOut = await this.#git(into, ['checkout', '--quiet', request.ref]);
      if (!checkedOut.ok)
        throw unverifiable(request, 'the candidate could not be checked out', checkedOut);
      // The same identity {@link create} configures, for the same reason: this is
      // Continuity's own directory and no provider account is ever implied.
      await this.#git(into, ['config', 'user.email', 'delegated-worker@continuity.invalid']);
      await this.#git(into, ['config', 'user.name', 'Continuity delegated worker']);
      return { path: into, baseRevision: request.baseRevision };
    } catch (error) {
      await rm(into, { recursive: true, force: true });
      throw error;
    }
  }

  /**
   * Unlink what nothing needs, and nothing more (ADR-0039 D-F, ADR-0046 D-H).
   *
   * **One rule:** an artifact something on the record still needs is kept, and
   * everything else goes once it is older than the grace. An artifact the record
   * has finished with, an artifact no record ever named, and the staging residue
   * of an interrupted write are treated identically, because they are identical
   * in the only way that matters — nothing needs any of them, and none of them
   * may be restored from.
   *
   * The directory's own `.gitignore` is none of those and is never touched.
   */
  async collectCandidates(request: CollectCandidatesRequest): Promise<number> {
    let entries: string[];
    try {
      entries = await readdir(this.#candidatesDir);
    } catch {
      // No directory is the normal state of every consumer that has never
      // published, and it is not a failure.
      return 0;
    }
    const retain = new Set(request.retain.map((digest) => digest.replace(/^sha256:/, '')));
    const cutoff = Date.parse(request.cutoff);

    let removed = 0;
    for (const entry of [...entries].sort()) {
      if (removed >= request.limit) break;
      const isBundle = entry.endsWith(BUNDLE_SUFFIX);
      if (!isBundle && !entry.endsWith(STAGING_SUFFIX)) continue;
      if (isBundle && retain.has(entry.slice(0, -BUNDLE_SUFFIX.length))) continue;
      const path = join(this.#candidatesDir, entry);
      try {
        if ((await stat(path)).mtimeMs >= cutoff) continue;
      } catch {
        continue;
      }
      await rm(path, { force: true });
      removed += 1;
    }
    return removed;
  }

  /** What the candidates directory already holds, counting artifacts alone. */
  async #candidatesDirectoryBytes(): Promise<number> {
    let entries: string[];
    try {
      entries = await readdir(this.#candidatesDir);
    } catch {
      return 0;
    }
    let total = 0;
    for (const entry of entries) {
      if (!entry.endsWith(BUNDLE_SUFFIX)) continue;
      try {
        total += (await stat(join(this.#candidatesDir, entry))).size;
      } catch {
        // A file that vanished between the listing and the stat counts as gone.
      }
    }
    return total;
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

/**
 * One code for every way creation can fail, and ADR-0046 D-I says why: the
 * program's own fault matrix judges those rows by the step's status, the ledger
 * and the directory's contents rather than by a code, and splitting a quota from
 * a permission would put an operational condition into product truth. The
 * sentence says which; the code says that no artifact exists.
 */
function notStored(why: string, detail?: unknown): UsageError {
  const said =
    typeof detail === 'string'
      ? detail.trim()
      : detail instanceof Error
        ? detail.message
        : detail === undefined
          ? ''
          : String(detail);
  return new UsageError(
    `The candidate this delegation produced could not be stored durably: ${why}` +
      `${said ? `. ${said}` : ''}. The Run is failed rather than continuing to a publish step ` +
      'with a candidate that has no durable form, and nothing was left half-written.',
    'candidate-artifact-not-stored',
  );
}

/**
 * The artifact is the bytes the record pinned and git still cannot produce the
 * recorded commit from them. That is a different fact from "somebody changed the
 * file": it points at the creation path or at the disk, and it is the more
 * alarming of the two.
 */
function unverifiable(
  request: RestoreCandidateRequest,
  why: string,
  outcome?: GitOutcome,
): UsageError {
  const said = outcome?.stderr.trim() ?? '';
  return new UsageError(
    `The durable artifact at ${request.artifact.digest} hashes to exactly the digest the record ` +
      `pinned, and the candidate still could not be rebuilt from it: ${why}` +
      `${said ? `. ${said}` : ''}. Nothing is restored from an artifact that cannot produce ` +
      `${request.commit}, so the delegated work is redone.`,
    'candidate-artifact-unverifiable',
    { digest: request.artifact.digest, commit: request.commit },
  );
}
