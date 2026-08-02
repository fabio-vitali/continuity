// A fixture tracker: a bounded HTTP server on loopback, serving canned
// GitHub-shaped JSON (ADR-0028 D-K). This is the parent-side half; the server
// itself is `fixture-tracker-server.mjs`, in its own process.
//
// **It is a real server on a real socket, and that is deliberate.** The
// alternative — a "recorded tracker" channel reading a consumer file, mirroring
// `recorded-answers.json` — was considered and rejected: it would put a fixture
// channel into the **product**, and an adapter proven against a stub is proven
// against the stub. A fake over a real socket proves the request the product
// actually makes: the path, the query string, the headers, the credential, the
// status handling, and the `Link` header.
//
// **The consequence, said plainly:** `pnpm verify` now makes real HTTP requests
// to `127.0.0.1`, and still makes **zero** external requests. The chain remains
// runnable on a machine with no network.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverScript = join(dirname(fileURLToPath(import.meta.url)), 'fixture-tracker-server.mjs');

/** Everything about this tracker is visibly a fixture, including what it says. */
export const FIXTURE_TRACKER_LABEL = 'a fixture tracker running on this machine';

/** The same fixture, named for the half a publishing scenario uses (ADR-0029 D-M). */
export const FIXTURE_PROVIDER_LABEL = 'a fixture provider running on this machine';

/**
 * One canned issue, in the provider's own response shape — including the fields
 * the adapter must discard structurally, so the discard is proven rather than
 * assumed.
 */
export function fixtureIssue({
  nodeId,
  number,
  title,
  body = 'Reported by a person, in the tracker, in their own words.',
  pullRequest = false,
  container = 'octo/tiny-orders',
}) {
  return {
    node_id: nodeId,
    number,
    title,
    body,
    html_url: `https://github.invalid/${container}/issues/${number}`,
    state: 'open',
    user: { login: 'a-person', id: 1 },
    labels: [{ name: 'needs-triage' }],
    assignees: [],
    milestone: null,
    comments: 2,
    ...(pullRequest ? { pull_request: { url: `https://api.github.invalid/pulls/${number}` } } : {}),
  };
}

/**
 * Start a fixture provider on `127.0.0.1` at an ephemeral port, in its own
 * process. `state` is `{container, page, forcedAnswer?, nextPageExists?,
 * forcedPullsAnswer?}` and a scenario rewrites it between commands with
 * `setState`.
 *
 * It serves all three halves a real provider does — issues to read, a pulls
 * endpoint to post to, and git smart HTTP to push to — because a fixture with a
 * shape no real provider has proves less than nothing (ADR-0029 D-M). A caller
 * that only polls simply never asks for the other two.
 */
export async function startFixtureTracker(state) {
  const dir = mkdtempSync(join(tmpdir(), 'continuity-fixture-tracker-'));
  const stateFile = join(dir, 'state.json');
  const requestsFile = join(dir, 'requests.jsonl');
  const pullsFile = join(dir, 'pulls.jsonl');
  const gitRoot = join(dir, 'git');
  writeFileSync(stateFile, JSON.stringify(state), 'utf8');
  writeFileSync(requestsFile, '', 'utf8');
  writeFileSync(pullsFile, '', 'utf8');
  mkdirSync(gitRoot, { recursive: true });

  const child = spawn(
    process.execPath,
    [serverScript, stateFile, requestsFile, gitRoot, pullsFile],
    {
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );

  const port = await new Promise((resolve, reject) => {
    let buffered = '';
    const timer = setTimeout(() => reject(new Error('the fixture tracker did not start')), 10_000);
    child.stdout.on('data', (chunk) => {
      buffered += String(chunk);
      const line = buffered.split('\n')[0];
      if (buffered.includes('\n')) {
        clearTimeout(timer);
        resolve(Number(line));
      }
    });
    child.on('error', reject);
  });

  return {
    /** What `CONTINUITY_GITHUB_API_BASE` is set to. Loopback, and http on purpose. */
    apiBase: `http://127.0.0.1:${port}`,
    setState: (next) => writeFileSync(stateFile, JSON.stringify(next), 'utf8'),
    /** Every request the product actually made, in order. */
    requests: () =>
      readFileSync(requestsFile, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line)),
    /** Every pull request the product asked for: its headers, and its whole body. */
    pulls: () =>
      readFileSync(pullsFile, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line)),
    /**
     * Create the bare repository a container's candidates are pushed into, with
     * `http.receivepack` enabled, and return the URL a consumer's `origin` takes.
     */
    createRepository: (container) => {
      const bare = join(gitRoot, `${container}.git`);
      mkdirSync(dirname(bare), { recursive: true });
      mustRun('git', ['init', '--bare', '--quiet', '--initial-branch=main', bare]);
      mustRun('git', ['config', 'http.receivepack', 'true'], { cwd: bare });
      // A real provider holds the base branch already, and the fixture must
      // too: without it the happy arc could not be told apart from the "the
      // base branch does not exist on the remote" refusal.
      return { bare, url: `http://127.0.0.1:${port}/${container}.git` };
    },
    /** What the bare repository actually holds at a ref, read with plain git. */
    refSha: (container, ref) => {
      const bare = join(gitRoot, `${container}.git`);
      const listed = spawnSync('git', ['rev-parse', '--verify', '--quiet', ref], {
        cwd: bare,
        encoding: 'utf8',
      });
      return listed.status === 0 ? listed.stdout.trim() : null;
    },
    /** The tree a ref points at, as `<mode> <type> <sha>\t<path>` lines. */
    treeAt: (container, ref) => {
      const bare = join(gitRoot, `${container}.git`);
      const listed = spawnSync('git', ['ls-tree', '-r', ref], { cwd: bare, encoding: 'utf8' });
      return listed.status === 0 ? listed.stdout.trim() : '';
    },
    /** Every branch the bare repository holds, so a scenario can say what did not appear. */
    branches: (container) => {
      const bare = join(gitRoot, `${container}.git`);
      const listed = spawnSync('git', ['for-each-ref', '--format=%(refname)', 'refs/heads/'], {
        cwd: bare,
        encoding: 'utf8',
      });
      return listed.status === 0
        ? listed.stdout
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
        : [];
    },
    /**
     * Every commit in a range, inside the bare repository. It is how a scenario
     * asks the provider itself "how many commits did that push carry, and whose
     * were they?" rather than believing what Continuity said (ADR-0036 D-E).
     */
    commitsIn: (container, range) => {
      const bare = join(gitRoot, `${container}.git`);
      const listed = spawnSync('git', ['rev-list', range], { cwd: bare, encoding: 'utf8' });
      return listed.status === 0
        ? listed.stdout
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
        : [];
    },
    /** Each commit in a range as `<author name>|<subject>`, for the same reason. */
    commitLinesIn: (container, range) => {
      const bare = join(gitRoot, `${container}.git`);
      const shown = spawnSync('git', ['log', '--format=%an|%s', range], {
        cwd: bare,
        encoding: 'utf8',
      });
      return shown.status === 0
        ? shown.stdout
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
        : [];
    },
    /** The blob at a path in a ref, so a scenario can read what was published. */
    fileAt: (container, ref, path) => {
      const bare = join(gitRoot, `${container}.git`);
      const shown = spawnSync('git', ['show', `${ref}:${path}`], { cwd: bare, encoding: 'utf8' });
      return shown.status === 0 ? shown.stdout : null;
    },
    stop: () => {
      child.kill();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Run a command that must succeed, or fail loudly with what it said. */
function mustRun(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed: ${result.stderr || result.stdout}`);
  }
  return result;
}
