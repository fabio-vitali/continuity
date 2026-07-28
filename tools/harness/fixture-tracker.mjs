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
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverScript = join(dirname(fileURLToPath(import.meta.url)), 'fixture-tracker-server.mjs');

/** Everything about this tracker is visibly a fixture, including what it says. */
export const FIXTURE_TRACKER_LABEL = 'a fixture tracker running on this machine';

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
 * Start a fixture tracker on `127.0.0.1` at an ephemeral port, in its own
 * process. `state` is `{container, page, forcedAnswer?, nextPageExists?}` and a
 * scenario rewrites it between polls with `setState`.
 */
export async function startFixtureTracker(state) {
  const dir = mkdtempSync(join(tmpdir(), 'continuity-fixture-tracker-'));
  const stateFile = join(dir, 'state.json');
  const requestsFile = join(dir, 'requests.jsonl');
  writeFileSync(stateFile, JSON.stringify(state), 'utf8');
  writeFileSync(requestsFile, '', 'utf8');

  const child = spawn(process.execPath, [serverScript, stateFile, requestsFile], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });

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
    stop: () => {
      child.kill();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
