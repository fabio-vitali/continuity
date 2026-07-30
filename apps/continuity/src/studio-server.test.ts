import { createHash, randomBytes } from 'node:crypto';
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FixedClock, newIdempotencyKey } from '@continuity/storage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runCli, type CliDependencies } from './cli.js';
import { compose } from './composition.js';
import {
  ACCEPTANCE_FIELDS,
  ACCEPTANCE_ROUTE,
  constantTimeEqual,
  createStudioHandler,
  startStudioServer,
  STUDIO_ROUTES,
  STUDIO_SESSION_COOKIE,
  studioContentSecurityPolicy,
  type StudioHandler,
  type StudioRequest,
  type StudioResponse,
  type StudioServerSession,
} from './studio-server.js';

/**
 * The served surface, refusal by refusal (ADR-0033 D-D, D-P item 4).
 *
 * **No input here is hand-authored but the page shell.** The project is built by
 * the real CLI in a temporary directory, the snapshot every response carries is
 * produced by the real application layer over the ledger the real engine wrote,
 * and the acceptance the endpoint records is the same application command
 * `continuity case accept` calls. What is synthetic is the HTML template — the
 * page's shell, produced at build time and irrelevant to every property below.
 *
 * Each refusal is isolated: one request differs from the accepted one in exactly
 * one way, and the assertion is that **nothing was recorded**. Five of them are
 * independent, and each alone would be sufficient against the attack that
 * matters — a page the operator happened to visit posting to this socket.
 */

const FIXTURE = new URL('../../../examples/tiny-orders/', import.meta.url);
const TEST_NAME = 'orders outbox dispatches once';
const AUTHORITY = '127.0.0.1:54321';
const ORIGIN = `http://${AUTHORITY}`;

const BOOTSTRAP = 'b'.repeat(64);
const SESSION = 's'.repeat(64);
const CSRF = 'c'.repeat(64);

const TEMPLATE = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Continuity Studio</title>',
  '<style>body{color:#dbe3f4}</style></head><body><div id="root"></div>',
  '<script type="application/json" id="continuity-snapshot">__CONTINUITY_SNAPSHOT__</script>',
  '<script type="application/json" id="continuity-surface">__CONTINUITY_SURFACE__</script>',
  '<script type="module">globalThis.studio = 1;</script></body></html>',
].join('');

const ENVELOPE = {
  specversion: '1.0',
  id: 'SIG-2501',
  source: '/tiny-orders/tests',
  type: 'test.regressed',
  time: '2026-07-29T08:59:00.000Z',
  subject: 'orders outbox',
  datacontenttype: 'application/json',
  correlationid: 'corr-studio-serve-1',
  causationid: 'corr-studio-serve-1',
  traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
  data: {
    summary: 'The outbox dispatch behaviour needs a verified Case.',
    fingerprint: 'tiny-orders:test.regressed:outbox',
    mutation_authority: false,
    evidence_refs: [],
  },
};

let root: string;
let out: string[];
let errors: string[];
let printed: string[];
let caseId: string;

function deps(overrides: Partial<CliDependencies> = {}): Partial<CliDependencies> {
  return {
    cwd: root,
    env: process.env,
    stdout: (text) => out.push(text),
    stderr: (text) => errors.push(text),
    readStdin: async () => JSON.stringify(ENVELOPE),
    actor: 'human:test',
    ...overrides,
  };
}

async function cli(argv: string[]): Promise<number> {
  out = [];
  errors = [];
  const code = await runCli(argv, deps());
  if (code !== 0) throw new Error(`${argv.join(' ')} exited ${code}: ${errors.join('')}`);
  return code;
}

/** The ledger's transition lines, so "nothing was recorded" is a byte fact. */
async function ledger(): Promise<string> {
  return readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
}

const sha256Base64 = (input: string) => createHash('sha256').update(input, 'utf8').digest('base64');

/** One application session per request, with its own idempotency key, as the CLI wires it. */
function sessionFactory(): () => StudioServerSession {
  return () => {
    const key = newIdempotencyKey();
    const composition = compose({
      projectRoot: root,
      capturePolicy: 'standard',
      idempotencyKey: key,
      env: process.env,
      warn: () => {
        /* a warning is a presentation concern, and these tests read records */
      },
    });
    return {
      ports: composition.ports,
      envelope: {
        actor: 'human:the-operator',
        correlationId: key,
        causationId: key,
        idempotencyKey: key,
      },
      shutdown: composition.shutdown,
    };
  };
}

function handlerFor(): StudioHandler {
  printed = [];
  return createStudioHandler({
    openSession: sessionFactory(),
    template: TEMPLATE,
    projectRoot: root,
    capturePolicy: 'standard',
    continuityVersion: '0.1.0',
    actor: 'human:the-operator',
    print: (line) => printed.push(line),
    authority: AUTHORITY,
    bootstrapToken: BOOTSTRAP,
    sessionToken: SESSION,
    csrfToken: CSRF,
  });
}

/** The request the operator's own page makes: every refusal below is this, minus one thing. */
function acceptance(overrides: Partial<StudioRequest> = {}): StudioRequest {
  return {
    method: 'POST',
    url: ACCEPTANCE_ROUTE,
    headers: {
      host: AUTHORITY,
      origin: ORIGIN,
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/x-www-form-urlencoded',
      cookie: `${STUDIO_SESSION_COOKIE}=${SESSION}`,
    },
    body: `csrf_token=${CSRF}&case_id=${caseId}&reason_code=outcome-agreed`,
    ...overrides,
  };
}

function get(path: string, overrides: Partial<StudioRequest> = {}): StudioRequest {
  return {
    method: 'GET',
    url: path,
    headers: { host: AUTHORITY, cookie: `${STUDIO_SESSION_COOKIE}=${SESSION}` },
    body: '',
    ...overrides,
  };
}

/** The snapshot a served response carries, read back out of the page. */
function snapshotOf(response: StudioResponse): Record<string, unknown> {
  const match = /id="continuity-snapshot">(.*?)<\/script>/s.exec(response.body);
  if (!match?.[1]) throw new Error('the response carried no snapshot');
  return JSON.parse(match[1]) as Record<string, unknown>;
}

function surfaceOf(response: StudioResponse): Record<string, unknown> {
  const match = /id="continuity-surface">(.*?)<\/script>/s.exec(response.body);
  if (!match?.[1]) throw new Error('the response carried no surface document');
  return JSON.parse(match[1]) as Record<string, unknown>;
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'continuity-serve-'));
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !source.includes('scenarios') && !source.includes('node_modules'),
  });
  out = [];
  errors = [];
  printed = [];

  await cli(['init', '--accept', '--reason', 'reviewed-and-accepted', '--idempotency-key', 'k1']);
  await cli(['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'k2']);
  const signalId = JSON.parse(out.join('')).signal.signal_id as string;
  await cli([
    'case',
    'open',
    '--from-signal',
    signalId,
    '--title',
    'Verify the outbox dispatches once',
    '--outcome',
    'The declared outbox assertion passes with Proof.',
    '--condition',
    `The declared test "${TEST_NAME}" passes.`,
    '--check',
    'official.declared-test-passes@1.0.0',
    '--param',
    `test_name=${TEST_NAME}`,
    '--format',
    'json',
    '--idempotency-key',
    'k3',
  ]);
  caseId = JSON.parse(out.join('')).case.case_id as string;
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('three modes, and they are three acts rather than three encodings', () => {
  it('refuses `--serve` with `--format json`, saying they are different acts', async () => {
    errors = [];
    const code = await runCli(['studio', '--serve', '--format', 'json'], deps());

    expect(code).toBe(2);
    expect(errors.join('')).toContain('two different acts');
  });

  it('refuses `--serve` with `--out`, because served mode writes no file at all', async () => {
    errors = [];
    const code = await runCli(['studio', '--serve', '--out', join(root, 'page.html')], deps());

    expect(code).toBe(2);
    expect(errors.join('')).toContain('writes no file at all');
  });

  it('adds no CLI verb: `--serve` is a flag on the verb increment 23 added', async () => {
    errors = [];
    const code = await runCli(['serve'], deps());

    expect(code).toBe(2);
    expect(errors.join('')).toContain('Unknown command "serve"');
  });
});

describe('one application layer: the CLI and the served surface reach the same handler', () => {
  /**
   * ADR-0033 D-H, and R7 §12.10's first acceptance gate in the only form this
   * product needs it.
   *
   * The two surfaces are given the **same inputs** — the same project, the same
   * Case, the same reason, the same actor, the same idempotency key and the same
   * clock — and the assertion is that the ledgers they produce are **byte-
   * identical**. Ids are seeded from the idempotency key and timestamps come
   * from the clock, so identical bytes is exactly the claim "the same command,
   * with the same inputs, recording the same fact", with nothing left to
   * interpretation.
   */
  it('records byte-identical ledgers for the same act, given the same inputs', async () => {
    const other = await mkdtemp(join(tmpdir(), 'continuity-serve-cli-'));
    try {
      await cp(FIXTURE, other, {
        recursive: true,
        filter: (source) => !source.includes('scenarios') && !source.includes('node_modules'),
      });
      const clock = new FixedClock('2026-07-29T10:00:00.000Z');
      const otherDeps = { ...deps({ cwd: other }), clock };
      const run = async (argv: string[]) => {
        out = [];
        errors = [];
        const code = await runCli(argv, otherDeps);
        if (code !== 0) throw new Error(`${argv.join(' ')} exited ${code}: ${errors.join('')}`);
      };

      // The same walk, with the same keys, so both projects reach the same
      // state with the same ids.
      await run([
        'init',
        '--accept',
        '--reason',
        'reviewed-and-accepted',
        '--idempotency-key',
        'k1',
      ]);
      await run(['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'k2']);
      const signalId = JSON.parse(out.join('')).signal.signal_id as string;
      await run([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--title',
        'Verify the outbox dispatches once',
        '--outcome',
        'The declared outbox assertion passes with Proof.',
        '--condition',
        `The declared test "${TEST_NAME}" passes.`,
        '--check',
        'official.declared-test-passes@1.0.0',
        '--param',
        `test_name=${TEST_NAME}`,
        '--format',
        'json',
        '--idempotency-key',
        'k3',
      ]);
      const otherCaseId = JSON.parse(out.join('')).case.case_id as string;
      expect(otherCaseId).toBe(caseId);

      // One act, at a terminal.
      await run([
        'case',
        'accept',
        caseId,
        '--reason',
        'outcome-agreed',
        '--idempotency-key',
        'a1',
      ]);

      // The same act, from the served page, with the same key, clock and actor.
      const served = createStudioHandler({
        openSession: () => {
          const composition = compose({
            projectRoot: root,
            capturePolicy: 'standard',
            idempotencyKey: 'a1',
            env: process.env,
            warn: () => {
              /* a served read is silent */
            },
            clock,
          });
          return {
            ports: composition.ports,
            envelope: {
              actor: 'human:test',
              correlationId: 'a1',
              causationId: 'a1',
              idempotencyKey: 'a1',
            },
            shutdown: composition.shutdown,
          };
        },
        template: TEMPLATE,
        projectRoot: root,
        capturePolicy: 'standard',
        continuityVersion: '0.1.0',
        actor: 'human:test',
        print: () => {
          /* the printed line is asserted elsewhere; this test is about the record */
        },
        authority: AUTHORITY,
        bootstrapToken: BOOTSTRAP,
        sessionToken: SESSION,
        csrfToken: CSRF,
      });
      expect((await served.handle(acceptance())).status).toBe(303);

      // The transition each surface appended, byte for byte. Everything before
      // it was written by the same commands at different wall-clock moments, so
      // the act is what is compared — and the act is identical, down to the
      // Decision id, the scope, the summary, the trace and the sequence number.
      const lastTransition = async (project: string) => {
        const content = await readFile(
          join(project, '.continuity', 'ledger', 'events.jsonl'),
          'utf8',
        );
        return content.split('\n').filter(Boolean).at(-1);
      };

      expect(await lastTransition(root)).toBe(await lastTransition(other));
      expect(await lastTransition(root)).toContain('"kind":"case-acceptance"');
      expect(await lastTransition(root)).toContain('"case.accepted"');
      // And no permission to publish entered either, on either surface.
      expect(await lastTransition(root)).not.toContain(['publish', 'github'].join(':'));
    } finally {
      await rm(other, { recursive: true, force: true });
    }
  });
});

describe('the served surface: what it serves', () => {
  it('serves the page from a freshly built snapshot, and the record proposes the one act', async () => {
    const response = await handlerFor().handle(get('/'));

    expect(response.status).toBe(200);
    const snapshot = snapshotOf(response);
    const cases = snapshot['cases'] as { case_id: string; next_command: Record<string, unknown> }[];
    const entry = cases.find((one) => one.case_id === caseId);
    expect(entry?.next_command['act']).toBe('case-acceptance');
    expect(entry?.next_command['complete']).toBe(true);
  });

  it('carries the served mode in the transport document, and never the CSRF token in the snapshot', async () => {
    const response = await handlerFor().handle(get('/'));

    expect(surfaceOf(response)['mode']).toBe('served');
    expect(surfaceOf(response)['csrf_token']).toBe(CSRF);
    expect(JSON.stringify(snapshotOf(response))).not.toContain(CSRF);
  });

  it('has exactly three routes, and everything else is 404', async () => {
    const handler = handlerFor();

    expect(STUDIO_ROUTES).toHaveLength(3);
    for (const path of ['/runs', '/index.html', '/assets/app.js', '/decision', '/favicon.ico']) {
      expect((await handler.handle(get(path))).status).toBe(404);
    }
    expect((await handler.handle(get(ACCEPTANCE_ROUTE))).status).toBe(404);
    expect((await handler.handle(acceptance({ url: '/decision/run-start' }))).status).toBe(404);
  });

  it('joins no request value to a path: a traversal is an address, and there is nothing there', async () => {
    const handler = handlerFor();

    for (const path of [
      '/../../../etc/passwd',
      '/%2e%2e%2f%2e%2e%2fetc%2fpasswd',
      '/.continuity/ledger/events.jsonl',
      '/..%5c..%5cwindows',
    ]) {
      const response = await handler.handle(get(path));
      expect(response.status).toBe(404);
      expect(response.body).not.toContain('root:');
    }
  });

  it('imports no filesystem or path module at all, which is why the check above cannot regress', async () => {
    const source = await readFile(
      fileURLToPath(new URL('./studio-server.ts', import.meta.url)),
      'utf8',
    );

    expect(source).not.toMatch(/from 'node:fs/);
    expect(source).not.toMatch(/from 'node:path'/);
  });

  it('answers a browser that never exchanged the bootstrap link with a page carrying no record', async () => {
    const response = await handlerFor().handle(get('/', { headers: { host: AUTHORITY } }));

    expect(response.status).toBe(403);
    expect(response.body).not.toContain('continuity-snapshot');
    expect(response.body).not.toContain('<form');
    expect(response.body).toContain('restart');
  });

  it('emits no CORS header on any response, so nothing can read one cross-origin', async () => {
    const handler = handlerFor();
    const responses = [
      await handler.handle(get(`/?k=${BOOTSTRAP}`)),
      await handler.handle(get('/')),
      await handler.handle(get('/nowhere')),
      await handler.handle(acceptance()),
    ];

    for (const response of responses) {
      const names = Object.keys(response.headers).map((name) => name.toLowerCase());
      expect(names.filter((name) => name.startsWith('access-control-'))).toEqual([]);
      expect(names).not.toContain('timing-allow-origin');
    }
  });
});

describe('the Content-Security-Policy: a hash, and no origin at all', () => {
  it('admits the page’s own inline script and style by hash, and nothing else', async () => {
    const page = (await handlerFor().handle(get('/'))).body;

    const policy = studioContentSecurityPolicy(page, sha256Base64);

    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("connect-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("form-action 'self'");
    expect(policy).toContain("base-uri 'none'");
    expect(policy).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+'/);
    expect(policy).toMatch(/style-src 'sha256-[A-Za-z0-9+/=]+'/);
    expect(policy).not.toContain('http');
    expect(policy).not.toContain("'unsafe-inline'");
    expect(policy).not.toContain('*');
  });

  it('is a pure function of the page, so assembly needs no per-response nonce', async () => {
    const page = (await handlerFor().handle(get('/'))).body;

    expect(studioContentSecurityPolicy(page, sha256Base64)).toBe(
      studioContentSecurityPolicy(page, sha256Base64),
    );
  });
});

describe('the real socket: loopback, a random port, and a foreground process', () => {
  /**
   * The round trip over the socket is proven at the packed CLI, by consumer
   * scenario r, and in a real browser by the served-mode end-to-end suite.
   * It is deliberately **not** proven here: guard 9's outbound-call allowlist
   * is three named live adapters and stays there, so a test beside this module
   * may not become the fourth. What is asserted here is what needs no request —
   * where it binds, what it prints as a link, and that it writes nothing.
   */
  function serving() {
    return startStudioServer({
      openSession: sessionFactory(),
      template: TEMPLATE,
      projectRoot: root,
      capturePolicy: 'standard',
      continuityVersion: '0.1.0',
      actor: 'human:the-operator',
      print: (line) => printed.push(line),
      mintToken: () => randomBytes(32).toString('hex'),
      sha256Base64,
    });
  }

  it('binds 127.0.0.1 on a port the operating system chose, and hands back one link', async () => {
    printed = [];
    const running = await serving();

    try {
      expect(running.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/\?k=[0-9a-f]{64}$/);
      expect(running.port).toBeGreaterThan(0);
      expect(running.url).toContain(`127.0.0.1:${running.port}`);
    } finally {
      await running.close();
    }
  });

  it('mints a different bootstrap link every time, so a spent one is spent for good', async () => {
    printed = [];
    const first = await serving();
    const second = await serving();

    try {
      expect(first.url).not.toBe(second.url);
      expect(first.port).not.toBe(second.port);
    } finally {
      await first.close();
      await second.close();
    }
  });

  it('writes no file at all: the project is byte-identical after it has been serving', async () => {
    printed = [];
    const before = await ledger();
    const listedBefore = await readdir(join(root, '.continuity'));
    const running = await serving();

    try {
      expect(running.port).toBeGreaterThan(0);
    } finally {
      await running.close();
    }

    expect(await readdir(join(root, '.continuity'))).toEqual(listedBefore);
    expect(await ledger()).toBe(before);
    expect(await readdir(join(root, '.continuity', 'diagnostics')).catch(() => [])).not.toContain(
      'studio.html',
    );
  });
});

describe('the bootstrap: one shot, and no second token', () => {
  it('exchanges the token for a session, redirects to /, and leaves the token out of the address bar', async () => {
    const response = await handlerFor().handle(
      get(`/?k=${BOOTSTRAP}`, { headers: { host: AUTHORITY } }),
    );

    expect(response.status).toBe(303);
    expect(response.headers['Location']).toBe('/');
    expect(response.headers['Set-Cookie']).toContain('HttpOnly');
    expect(response.headers['Set-Cookie']).toContain('SameSite=Strict');
    // `same-origin`, not `no-referrer`: the second would make a browser send
    // `Origin: null` on this page's own form post, and refuse the one request
    // the exact-Origin check exists to admit.
    expect(response.headers['Referrer-Policy']).toBe('same-origin');
  });

  it('spends the token: the same link a second time is refused and says to restart the command', async () => {
    const handler = handlerFor();
    const first = await handler.handle(get(`/?k=${BOOTSTRAP}`, { headers: { host: AUTHORITY } }));
    const second = await handler.handle(get(`/?k=${BOOTSTRAP}`, { headers: { host: AUTHORITY } }));

    expect(first.status).toBe(303);
    expect(second.status).toBe(403);
    expect(second.body).toContain('restart');
    expect(second.body).not.toContain(SESSION);
  });

  it('refuses a wrong token without setting anything', async () => {
    const response = await handlerFor().handle(
      get(`/?k=${'x'.repeat(64)}`, { headers: { host: AUTHORITY } }),
    );

    expect(response.status).toBe(403);
    expect(response.headers['Set-Cookie']).toBeUndefined();
  });

  it('compares in constant time, and a length mismatch is answered without a byte comparison', () => {
    expect(constantTimeEqual(BOOTSTRAP, BOOTSTRAP)).toBe(true);
    expect(constantTimeEqual(BOOTSTRAP, `${BOOTSTRAP}x`)).toBe(false);
    expect(constantTimeEqual(BOOTSTRAP, '')).toBe(false);
    expect(constantTimeEqual('a'.repeat(64), `b${'a'.repeat(63)}`)).toBe(false);
    expect(constantTimeEqual('', '')).toBe(true);
  });
});

describe('the one act: what it records', () => {
  it('records the Decision through the same application command the CLI calls, and redirects', async () => {
    const before = await ledger();
    const handler = handlerFor();

    const response = await handler.handle(acceptance());

    expect(response.status).toBe(303);
    expect(response.headers['Location']).toBe('/');
    const after = await ledger();
    expect(after.startsWith(before)).toBe(true);
    expect(after).toContain('"decision.recorded"');
    expect(after).toContain('"case.accepted"');
    expect(printed.join('\n')).toContain('Recorded Decision');
  });

  it('grants no permission to publish, because the endpoint has no parameter that could', async () => {
    await handlerFor().handle(acceptance());
    const events = await ledger();

    const decision = /"kind":"case-acceptance".*?"scope":(\[[^\]]*\])/s.exec(events);
    expect(decision).not.toBeNull();
    expect(JSON.parse(decision?.[1] ?? '[]')).toEqual([`case:${caseId}`]);
    expect(events).not.toContain(['publish', 'github'].join(':'));
  });

  it('records the actor the command was started with, never one a request named', async () => {
    await handlerFor().handle(
      acceptance({ body: `csrf_token=${CSRF}&case_id=${caseId}&reason_code=outcome-agreed` }),
    );

    const events = await ledger();
    expect(events).toContain('human:the-operator');
    expect(events).not.toContain('human:whoever-asked');
  });

  it('accepts only the three fields the one form posts', () => {
    expect([...ACCEPTANCE_FIELDS]).toEqual(['csrf_token', 'case_id', 'reason_code']);
  });
});

describe('the five refusals, each alone sufficient', () => {
  async function refused(request: StudioRequest, expectations: (response: StudioResponse) => void) {
    const before = await ledger();
    const response = await handlerFor().handle(request);
    expectations(response);
    expect(await ledger()).toBe(before);
  }

  it('1. refuses a request carrying no session cookie', async () => {
    await refused(
      acceptance({ headers: { ...acceptance().headers, cookie: undefined } }),
      (response) => {
        expect(response.status).toBe(403);
      },
    );
  });

  it('1b. refuses a session cookie that is not this session', async () => {
    await refused(
      acceptance({
        headers: { ...acceptance().headers, cookie: `${STUDIO_SESSION_COOKIE}=${'z'.repeat(64)}` },
      }),
      (response) => expect(response.status).toBe(403),
    );
  });

  it('2. refuses a foreign Origin', async () => {
    await refused(
      acceptance({ headers: { ...acceptance().headers, origin: 'https://an-attacker.example' } }),
      (response) => expect(response.status).toBe(403),
    );
    await refused(
      acceptance({ headers: { ...acceptance().headers, origin: undefined } }),
      (response) => expect(response.status).toBe(403),
    );
  });

  it('3. refuses every Host but the exact one it bound, localhost included', async () => {
    for (const host of ['localhost:54321', 'studio.example.com', '127.0.0.1:1', undefined]) {
      await refused(acceptance({ headers: { ...acceptance().headers, host } }), (response) =>
        expect(response.status).toBe(403),
      );
    }
  });

  it('4. refuses a missing Sec-Fetch-Site, and every value but same-origin', async () => {
    for (const value of [undefined, 'cross-site', 'same-site', 'none']) {
      await refused(
        acceptance({ headers: { ...acceptance().headers, 'sec-fetch-site': value } }),
        (response) => expect(response.status).toBe(403),
      );
    }
  });

  it('5. refuses a missing or wrong CSRF field', async () => {
    await refused(
      acceptance({
        body: `csrf_token=${'q'.repeat(64)}&case_id=${caseId}&reason_code=outcome-agreed`,
      }),
      (response) => expect(response.status).toBe(403),
    );
    await refused(
      acceptance({ body: `case_id=${caseId}&reason_code=outcome-agreed` }),
      (response) => expect(response.status).toBe(400),
    );
  });
});

describe('the body: an allowlist, not an ignore list', () => {
  async function refused(request: StudioRequest): Promise<StudioResponse> {
    const before = await ledger();
    const response = await handlerFor().handle(request);
    expect(await ledger()).toBe(before);
    return response;
  }

  it('refuses a body asking for a permission this endpoint does not have, and says why', async () => {
    const asked = ['may', 'publish'].join('_');
    const response = await refused(
      acceptance({
        body: `csrf_token=${CSRF}&case_id=${caseId}&reason_code=outcome-agreed&${asked}=true`,
      }),
    );

    expect(response.status).toBe(400);
    expect(response.body).toContain(asked);
    expect(printed.join('\n')).toContain('Refused');
  });

  it('refuses any unknown field, not only that one', async () => {
    const response = await refused(
      acceptance({
        body: `csrf_token=${CSRF}&case_id=${caseId}&reason_code=outcome-agreed&actor=someone`,
      }),
    );

    expect(response.status).toBe(400);
    expect(response.body).toContain('actor');
  });

  it('refuses a repeated field rather than choosing one of the two values', async () => {
    const response = await refused(
      acceptance({
        body: `csrf_token=${CSRF}&case_id=${caseId}&reason_code=outcome-agreed&reason_code=scope-confirmed`,
      }),
    );

    expect(response.status).toBe(400);
  });

  it('refuses a content type that is not the native form post', async () => {
    const response = await refused(
      acceptance({
        headers: { ...acceptance().headers, 'content-type': 'application/json' },
        body: JSON.stringify({ case_id: caseId, reason_code: 'outcome-agreed' }),
      }),
    );

    expect(response.status).toBe(400);
  });
});

describe('the record refuses: the page answers, beside the Case it refused', () => {
  it('refuses an invalid reason code through the application command, and does not bypass it', async () => {
    const before = await ledger();
    const handler = handlerFor();

    const response = await handler.handle(
      acceptance({ body: `csrf_token=${CSRF}&case_id=${caseId}&reason_code=looks-good` }),
    );

    expect(response.status).toBe(200);
    const refusal = surfaceOf(response)['refusal'] as Record<string, unknown>;
    expect(refusal['case_id']).toBe(caseId);
    expect(refusal['field']).toBe('reason_code');
    expect(String(refusal['message'])).toContain('looks-good');
    expect(await ledger()).toBe(before);
  });

  it('refuses an unknown Case, and the page still renders the record', async () => {
    const before = await ledger();

    const response = await handlerFor().handle(
      acceptance({
        body: `csrf_token=${CSRF}&case_id=case-000000000000&reason_code=outcome-agreed`,
      }),
    );

    expect(response.status).toBe(200);
    expect(
      String((surfaceOf(response)['refusal'] as Record<string, unknown>)['message']),
    ).toContain('case-000000000000');
    expect(snapshotOf(response)['cases']).toBeDefined();
    expect(await ledger()).toBe(before);
  });

  it('re-derives the act from a freshly replayed ledger, so a Case already accepted is refused', async () => {
    const handler = handlerFor();
    await handler.handle(acceptance());
    const before = await ledger();

    const response = await handler.handle(acceptance());

    expect(response.status).toBe(200);
    const refusal = surfaceOf(response)['refusal'] as Record<string, unknown>;
    expect(String(refusal['message'])).toContain('awaiting');
    expect(await ledger()).toBe(before);
  });
});

/**
 * `C04`'s proofs for the served surface (ADR-0043), and the two rows of the
 * consolidation program's §6 matrix this module owns.
 */
describe('C04: one document, and a page that is never authority', () => {
  /**
   * ADR-0043 D-A. The two modes are two renderings of one document, and this is
   * the form of that claim a test can decide: the same project, read by the CLI
   * arm and by the served GET, produces domain data that is equal field for
   * field. `generated_at` is the one thing a second reading may move.
   */
  it('serves the same document file mode writes, through the one construction', async () => {
    out = [];
    const code = await runCli(['studio', '--format', 'json'], deps());
    expect(code).toBe(0);
    const fileMode = JSON.parse(out.join('')) as Record<string, unknown>;

    const served = snapshotOf(await handlerFor().handle(get('/')));

    const withoutGeneratedAt = (document: Record<string, unknown>) => ({
      ...document,
      snapshot: { ...(document['snapshot'] as Record<string, unknown>), generated_at: '' },
    });
    expect(withoutGeneratedAt(served)).toEqual(withoutGeneratedAt(fileMode));
  });

  /**
   * The matrix's "served accept" row: **a stale page is never authority**.
   *
   * The seam is deterministic — a ledger wrapper that, after the POST's own
   * preflight replay and before any lock is taken, accepts the Case through the
   * real CLI in a separate composition. The endpoint must then refuse: what it
   * read before the lock is a reading, and the record under the lock is the
   * authority.
   */
  it('refuses when the Case is accepted between the preflight and the lock', async () => {
    let interleaved = false;
    const seam = async () => {
      if (interleaved) return;
      interleaved = true;
      await cli([
        'case',
        'accept',
        caseId,
        '--reason',
        'outcome-agreed',
        '--idempotency-key',
        'x1',
      ]);
    };

    const handler = createStudioHandler({
      openSession: () => {
        const key = newIdempotencyKey();
        const composition = compose({
          projectRoot: root,
          capturePolicy: 'standard',
          idempotencyKey: key,
          env: process.env,
          warn: () => {
            /* these tests read records */
          },
        });
        const ledgerPort = composition.ports.ledger;
        return {
          ports: {
            ...composition.ports,
            ledger: {
              read: async () => {
                const events = await ledgerPort.read();
                await seam();
                return events;
              },
              replay: async () => {
                const replayed = await ledgerPort.replay();
                await seam();
                return replayed;
              },
              append: (events) => ledgerPort.append(events),
            },
          },
          envelope: {
            actor: 'human:the-operator',
            correlationId: key,
            causationId: key,
            idempotencyKey: key,
          },
          shutdown: composition.shutdown,
        };
      },
      template: TEMPLATE,
      projectRoot: root,
      capturePolicy: 'standard',
      continuityVersion: '0.1.0',
      actor: 'human:the-operator',
      print: (line) => printed.push(line),
      authority: AUTHORITY,
      bootstrapToken: BOOTSTRAP,
      sessionToken: SESSION,
      csrfToken: CSRF,
    });

    const response = await handler.handle(acceptance());
    const after = await ledger();

    expect(interleaved).toBe(true);
    // The interleaved acceptance is on the record; the POST's is not. One
    // Decision, from the command a person ran, and no supersession the page
    // never proposed.
    expect(response.status).toBe(200);
    expect(after.match(/"kind":"case-acceptance"/g) ?? []).toHaveLength(1);
    expect(
      String((surfaceOf(response)['refusal'] as Record<string, unknown>)['message']),
    ).toContain('awaiting');
  });

  /**
   * ADR-0043 D-D. The CLI's own closing line states a count and labels it, and
   * the label was the wrong noun: what `event_count` carries is accepted
   * events, and the ledger's transitions are fewer.
   */
  it('names the count it prints for what it is: accepted events', async () => {
    out = [];
    const code = await runCli(['studio', '--out', join(root, 'page.html')], deps());
    expect(code).toBe(0);

    const line = out.join('');
    const lines = (await ledger()).split('\n').filter(Boolean);
    // Line one is the format header; every other line is one accepted
    // transition, holding one or more accepted events.
    const transitions = lines.length - 1;
    const events = lines
      .slice(1)
      .reduce((total, entry) => total + (JSON.parse(entry) as unknown[]).length, 0);

    expect(transitions).toBeLessThan(events);
    expect(line).toContain(`from ${events} recorded events`);
    expect(line).not.toContain('recorded transitions');
  });
});
