#!/usr/bin/env node
// The fixture tracker's server half: a bounded HTTP server on `127.0.0.1`,
// serving canned GitHub-shaped JSON (ADR-0028 D-K).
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
// real HTTP requests to loopback, and still makes **zero** external requests.
import { appendFileSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const [, , stateFile, requestsFile] = process.argv;

const server = createServer((request, response) => {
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

  let state;
  try {
    state = JSON.parse(readFileSync(stateFile, 'utf8'));
  } catch {
    state = {};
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
