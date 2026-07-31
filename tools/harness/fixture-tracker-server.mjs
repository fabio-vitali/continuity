#!/usr/bin/env node
// The fixture provider's server half: a bounded HTTP server on `127.0.0.1`
// (ADR-0028 D-K, ADR-0029 D-M).
//
// **It serves both halves, because that is what GitHub is.** A tracker to read
// issues from, an API to open a pull request at, and git smart HTTP to push a
// branch to — one host, one process. Splitting them would make the fixture a
// shape no real provider has.
//
// **It runs as its own process, and it has to.** Both runners drive the packed
// binary with `spawnSync`, which blocks the parent's event loop for the whole
// of a child's life — so a server living in the parent could never answer the
// request the child makes. The state it serves is a file the parent rewrites
// between polls, and the requests it received are a file the parent reads.
//
// It lives in `tools/`, which guard 9 does not scan and never has
// (`tools/live-test` is the precedent): the ban on `node:http` is a rule about
// the **product**, and this is a test fixture. `pnpm verify` therefore makes
// real HTTP requests to loopback — and, from increment 21, a real `git push` to
// loopback — and still makes **zero** external requests.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';

const [, , stateFile, requestsFile, gitRoot, pullsFile] = process.argv;

/** Every git smart-HTTP route, and nothing else, reaches `git http-backend`. */
const GIT_ROUTE = /\.git\/(?:info\/refs|git-upload-pack|git-receive-pack|HEAD|objects\/)/;

/**
 * Hand one request to `git http-backend` as a CGI script. The bare repository
 * lives under `gitRoot`, has `http.receivepack` enabled, and `GIT_HTTP_EXPORT_ALL`
 * makes it servable without a `git-daemon-export-ok` marker.
 */
function serveGit(request, response, url) {
  const child = spawn('git', ['http-backend'], {
    env: {
      PATH: process.env['PATH'] ?? '',
      GIT_PROJECT_ROOT: gitRoot,
      GIT_HTTP_EXPORT_ALL: '1',
      REQUEST_METHOD: request.method ?? 'GET',
      PATH_INFO: url.pathname,
      QUERY_STRING: url.search.replace(/^\?/, ''),
      CONTENT_TYPE: request.headers['content-type'] ?? '',
      CONTENT_LENGTH: request.headers['content-length'] ?? '',
      HTTP_CONTENT_ENCODING: request.headers['content-encoding'] ?? '',
      REMOTE_USER: 'fixture',
      REMOTE_ADDR: '127.0.0.1',
      GIT_COMMITTER_NAME: 'Continuity fixture provider',
      GIT_COMMITTER_EMAIL: 'fixture-provider@continuity.invalid',
    },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  request.pipe(child.stdin);

  // CGI: headers, a blank line, then the body. The status arrives as a
  // `Status:` header when it is not 200.
  let buffered = Buffer.alloc(0);
  let headersSent = false;
  child.stdout.on('data', (chunk) => {
    if (headersSent) {
      response.write(chunk);
      return;
    }
    buffered = Buffer.concat([buffered, chunk]);
    const split = buffered.indexOf('\r\n\r\n');
    if (split === -1) return;
    const headers = {};
    let status = 200;
    for (const line of buffered.subarray(0, split).toString('utf8').split('\r\n')) {
      const colon = line.indexOf(':');
      if (colon === -1) continue;
      const name = line.slice(0, colon).trim();
      const value = line.slice(colon + 1).trim();
      if (name.toLowerCase() === 'status') status = Number.parseInt(value, 10) || 200;
      else headers[name] = value;
    }
    headersSent = true;
    response.writeHead(status, headers);
    response.write(buffered.subarray(split + 4));
  });
  child.on('close', () => {
    if (!headersSent) response.writeHead(500, { 'content-type': 'text/plain' });
    response.end();
  });
  child.on('error', (error) => {
    if (!headersSent) response.writeHead(500, { 'content-type': 'text/plain' });
    response.end(String(error.message));
  });
}

/**
 * `POST /repos/{owner}/{repo}/pulls`. The request body is written where the
 * parent can read it, so a scenario can assert the head, the base, the title and
 * every word of the body Continuity composed.
 */
function servePulls(request, response, state) {
  let body = '';
  request.setEncoding('utf8');
  request.on('data', (chunk) => {
    if (body.length < 1_000_000) body += chunk;
  });
  request.on('end', () => {
    let parsed = null;
    try {
      parsed = JSON.parse(body);
    } catch {
      parsed = { unparseable: body.slice(0, 200) };
    }
    // Every request is recorded, refused ones included, so a scenario can assert
    // what Continuity asked for whatever the answer was. `opened` is what tells
    // them apart — and it is what the `GET` half below reads, so the fixture
    // never reports a pull request it refused to create.
    const record = (opened) =>
      appendFileSync(
        pullsFile,
        `${JSON.stringify({
          authorization: request.headers['authorization'] ?? null,
          contentType: request.headers['content-type'] ?? null,
          body: parsed,
          opened,
        })}\n`,
      );

    // A scenario may make this half fail while the push half succeeds, which is
    // the whole of the half-failure proof.
    const forced = state.forcedPullsAnswer;
    if (forced) {
      record(false);
      response.writeHead(forced.status ?? 422, { 'content-type': 'application/json' });
      response.end(
        typeof forced.body === 'string' ? forced.body : JSON.stringify(forced.body ?? {}),
      );
      return;
    }

    // A real provider refuses a pull request whose base it does not hold, and so
    // does this one. It is what makes "the base branch does not exist on the
    // remote" a thing a scenario can drive rather than force (ADR-0029 D-M).
    const bare = join(gitRoot ?? '', `${state.container}.git`);
    const base = spawnSync(
      'git',
      ['rev-parse', '--verify', '--quiet', `refs/heads/${parsed?.base}`],
      {
        cwd: bare,
        encoding: 'utf8',
      },
    );
    if (base.status !== 0) {
      record(false);
      response.writeHead(422, { 'content-type': 'application/json' });
      response.end(
        JSON.stringify({
          message: 'Validation Failed',
          errors: [{ resource: 'PullRequest', field: 'base', code: 'invalid' }],
        }),
      );
      return;
    }
    record(true);
    const number = (state.nextPullNumber ?? 1) + (state.pullsOpened ?? 0);
    response.writeHead(201, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify({
        number,
        html_url: `https://github.invalid/${state.container}/pull/${number}`,
        state: 'open',
        // Fields the adapter must discard structurally, so the discard is
        // proven rather than assumed.
        merged: false,
        mergeable: true,
        user: { login: 'a-fixture', id: 2 },
        head: { ref: parsed?.head ?? '' },
        base: { ref: parsed?.base ?? '' },
      }),
    );
  });
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1');

  let state;
  try {
    state = JSON.parse(readFileSync(stateFile, 'utf8'));
  } catch {
    state = {};
  }

  // Git smart HTTP first: it is a different protocol on the same host, and it
  // is never a candidate for the forced-answer mechanism below.
  if (gitRoot && GIT_ROUTE.test(url.pathname)) {
    appendFileSync(
      requestsFile,
      `${JSON.stringify({
        method: request.method,
        url: request.url,
        git: true,
        // Whether git was handed a credential. Continuity hands it none: the
        // push authenticates the way the operator already pushes, and a
        // scenario asserts that this is always null.
        authorization: request.headers['authorization'] ?? null,
      })}\n`,
    );
    serveGit(request, response, url);
    return;
  }

  appendFileSync(
    requestsFile,
    `${JSON.stringify({
      method: request.method,
      url: request.url,
      authorization: request.headers['authorization'] ?? null,
      accept: request.headers['accept'] ?? null,
      userAgent: request.headers['user-agent'] ?? null,
    })}\n`,
  );

  if (
    pullsFile &&
    request.method === 'POST' &&
    url.pathname === `/repos/${state.container}/pulls`
  ) {
    servePulls(request, response, state);
    return;
  }

  // `GET /repos/{owner}/{repo}/pulls?head=…` — the fifth provider read
  // (ADR-0047 D-E). The fixture answers it from the pull requests it has
  // actually been asked to open, so a scenario that reconciles sees what a
  // provider would show it and never a value the harness invented.
  if (pullsFile && request.method === 'GET' && url.pathname === `/repos/${state.container}/pulls`) {
    const head = url.searchParams.get('head') ?? '';
    const branch = head.includes(':') ? head.slice(head.indexOf(':') + 1) : head;
    const opened = readFileSync(pullsFile, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
      .filter((entry) => entry.opened === true && entry.body?.head === branch);
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify(
        opened.map((entry, index) => ({
          number: (state.nextPullNumber ?? 1) + index,
          html_url: `https://github.invalid/${state.container}/pull/${(state.nextPullNumber ?? 1) + index}`,
          state: 'open',
          head: { ref: entry.body?.head ?? '' },
          base: { ref: entry.body?.base ?? '' },
        })),
      ),
    );
    return;
  }

  // A scenario may force any answer it likes — a status, a raw body, a header.
  // Everything a real provider can do that a test needs to see, and nothing more.
  const forced = state.forcedAnswer;
  if (forced) {
    response.writeHead(forced.status ?? 200, {
      'content-type': 'application/json',
      ...(forced.headers ?? {}),
    });
    response.end(typeof forced.body === 'string' ? forced.body : JSON.stringify(forced.body ?? {}));
    return;
  }

  const path = (request.url ?? '').split('?')[0];
  if (path !== `/repos/${state.container}/issues`) {
    response.writeHead(404, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ message: 'Not Found' }));
    return;
  }

  response.writeHead(200, {
    'content-type': 'application/json',
    ...(state.nextPageExists ? { link: '<http://127.0.0.1/next>; rel="next"' } : {}),
  });
  response.end(JSON.stringify(state.page ?? []));
});

server.listen(0, '127.0.0.1', () => {
  // The parent waits for this line, then knows where to point the product.
  process.stdout.write(`${server.address().port}\n`);
});
