import { createHash, randomBytes } from 'node:crypto';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { STUDIO_ACT_KINDS, type StudioActKind } from '@continuity/contracts/runtime';
import * as capability from '@continuity/contracts/studio-capability';
import {
  SERVED_SURFACE_CAN_ACCEPT,
  SERVED_SURFACE_CAN_OPEN,
  SERVED_SURFACE_CAN_RECORD_SIGNAL,
  SERVED_SURFACE_CAN_START_RUN,
  SERVED_SURFACE_WRITES_NO_FILE,
} from '@continuity/contracts/studio-capability';
import { FixedClock, newIdempotencyKey } from '@continuity/storage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runCli, type CliDependencies } from './cli.js';
import { compose } from './composition.js';
import {
  ACCEPTANCE_FIELDS,
  ACCEPTANCE_ROUTE,
  BRIEF_ACCEPTANCE_FIELDS,
  BRIEF_ACCEPTANCE_ROUTE,
  CASE_OPENING_FIELDS,
  CASE_OPENING_ROUTE,
  constantTimeEqual,
  createStudioHandler,
  PROCEDURE_ACCEPTANCE_FIELDS,
  PROCEDURE_ACCEPTANCE_ROUTE,
  PROFILE_ACCEPTANCE_FIELDS,
  PROFILE_ACCEPTANCE_ROUTE,
  RUN_START_FIELDS,
  RUN_START_ROUTE,
  SIGNAL_RECORDING_FIELDS,
  SIGNAL_RECORDING_ROUTE,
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
const SKIP_OVERLAY = fileURLToPath(
  new URL('../../../examples/tiny-orders/scenarios/skipped-declared-test/', import.meta.url),
);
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
let signalId: string;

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
      validateProjectProcedure: composition.validateProjectProcedure,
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
  signalId = JSON.parse(out.join('')).signal.signal_id as string;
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

  it(`refuses \`--serve\` with \`--out\`, because served mode ${SERVED_SURFACE_WRITES_NO_FILE}`, async () => {
    errors = [];
    const code = await runCli(['studio', '--serve', '--out', join(root, 'page.html')], deps());

    expect(code).toBe(2);
    expect(errors.join('')).toContain(SERVED_SURFACE_WRITES_NO_FILE);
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
            validateProjectProcedure: composition.validateProjectProcedure,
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

  it('has exactly nine routes, and everything else is 404', async () => {
    const handler = handlerFor();

    // Eight until increment 34, when Run start entered on its fired trigger
    // (ADR-0057 D-C); the literal moved with the admission and what this pins
    // is unchanged — the route set is closed.
    expect(STUDIO_ROUTES).toHaveLength(9);
    for (const path of ['/runs', '/index.html', '/assets/app.js', '/decision', '/favicon.ico']) {
      expect((await handler.handle(get(path))).status).toBe(404);
    }
    expect((await handler.handle(get(ACCEPTANCE_ROUTE))).status).toBe(404);
    // Run start lives at its one route under /run/ and nowhere under
    // `/decision/`, because starting a Run records no Decision (ADR-0057
    // D-C). Signal recording lives at its one route for the same reason
    // (ADR-0056 D-B).
    expect((await handler.handle(acceptance({ url: '/decision/run-start' }))).status).toBe(404);
    expect((await handler.handle(acceptance({ url: '/decision/signal-recording' }))).status).toBe(
      404,
    );
    expect((await handler.handle(acceptance({ url: '/case/run' }))).status).toBe(404);
  });

  /**
   * **The acts and the routes, related one to one** (ADR-0065 D-5).
   *
   * Three lists enumerated the served acts and nothing related any two of them:
   * `STUDIO_ACT_KINDS`, the `POST` half of {@link STUDIO_ROUTES}, and the prose
   * of `SERVED_SURFACE_CAN`. **An eighth act would have left every one of them
   * green while a shipped sentence went silently short** — which is not
   * hypothetical, because it is what happened to `args.ts` between increments 25
   * and 34, in user-facing output, with no test naming the string.
   *
   * **This is an assertion and not a derivation, and the reason is named.**
   * `tools/self-host/doc-claims.test.ts` reads `STUDIO_ROUTES` **lexically**,
   * with a regex requiring a literal array of quoted entries, and it is the
   * authority for both served counts in every maintained document (ADR-0063
   * D-7). Deriving the route table from the acts would hand that instrument zero
   * routes and zero acts and turn every one of those counts wrong. So both lists
   * stay literal and the relation between them is stated here, once, where a
   * relation belongs.
   *
   * The table below **reads the route constants rather than copying their
   * paths**, so it names a route by the value the server exports and not by a
   * string of its own. Adding a route without an act, or an act without a route,
   * goes red — and the `Record` type takes the second half down at compile time
   * before this ever runs.
   *
   * **What it now decides beside it**: which words state each act.
   * `SERVED_SURFACE_CAN` is composed from its own four fragments since
   * increment 43, and `FRAGMENT_PER_ACT` below relates the seven acts to the
   * four — the cut ADR-0065 D-5 recorded, closed by ADR-0066 D-7.
   */
  const ROUTE_PER_ACT: Readonly<Record<StudioActKind, string>> = {
    'case-acceptance': `POST ${ACCEPTANCE_ROUTE}`,
    'procedure-acceptance': `POST ${PROCEDURE_ACCEPTANCE_ROUTE}`,
    'brief-acceptance': `POST ${BRIEF_ACCEPTANCE_ROUTE}`,
    'profile-acceptance': `POST ${PROFILE_ACCEPTANCE_ROUTE}`,
    'case-opening': `POST ${CASE_OPENING_ROUTE}`,
    'signal-recording': `POST ${SIGNAL_RECORDING_ROUTE}`,
    'run-start': `POST ${RUN_START_ROUTE}`,
  };

  it('has one route per served act, and one served act per POST route', () => {
    const postRoutes = STUDIO_ROUTES.filter((route) => route.startsWith('POST '));

    expect(
      Object.keys(ROUTE_PER_ACT).sort(),
      'an act the enumeration declares performs no route, or a route performs an act nothing declares',
    ).toEqual([...STUDIO_ACT_KINDS].sort());

    expect(
      Object.values(ROUTE_PER_ACT).sort(),
      'a POST route performs no enumerated act, or an enumerated act names a route the server does not serve',
    ).toEqual([...postRoutes].sort());

    // Stated so the failure above reads as a count as well as a set: an eighth
    // act arrives here before it arrives anywhere a person reads.
    expect(STUDIO_ACT_KINDS).toHaveLength(postRoutes.length);
  });

  /**
   * **The acts and the words, related seven to four** (ADR-0066 D-7).
   *
   * `SERVED_SURFACE_CAN` is composed from its own four fragments — four rather
   * than seven, because the four Decision acceptances share one verb — and this
   * map names which fragment states each act, in `ROUTE_PER_ACT`'s own idiom:
   * the `Record` demands an answer for an eighth act at compile time, before
   * any assertion runs.
   *
   * What the map buys is the moment: an act cannot enter `STUDIO_ACT_KINDS`
   * without somebody deciding which words state it. What it does not buy is
   * that the words are right — a total map can send a new act to the wrong
   * fragment and stay green, which is true of every total-map pin, and the
   * value is the one ADR-0065 D-6 names.
   */
  const FRAGMENT_PER_ACT: Readonly<Record<StudioActKind, string>> = {
    'case-acceptance': SERVED_SURFACE_CAN_ACCEPT,
    'procedure-acceptance': SERVED_SURFACE_CAN_ACCEPT,
    'brief-acceptance': SERVED_SURFACE_CAN_ACCEPT,
    'profile-acceptance': SERVED_SURFACE_CAN_ACCEPT,
    'case-opening': SERVED_SURFACE_CAN_OPEN,
    'signal-recording': SERVED_SURFACE_CAN_RECORD_SIGNAL,
    'run-start': SERVED_SURFACE_CAN_START_RUN,
  };

  it('maps every served act onto a fragment of the capability sentence, and orphans none', () => {
    // The fragment population is read from the module's own export list, the
    // way the copy proof reads its sentences, so a fifth fragment is covered
    // without this file being touched.
    const fragments = Object.entries(capability)
      .filter(
        ([name, value]) => name.startsWith('SERVED_SURFACE_CAN_') && typeof value === 'string',
      )
      .map(([, value]) => value);

    expect(fragments.length, 'the module declares no fragment').toBeGreaterThan(0);

    // No fragment is orphaned: a clause that quietly stopped describing any
    // act would survive every other assertion, and this is the one to notice.
    expect(new Set(Object.values(FRAGMENT_PER_ACT))).toEqual(new Set(fragments));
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

  it(`${SERVED_SURFACE_WRITES_NO_FILE}: the project is byte-identical after it has been serving`, async () => {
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

describe('the Case acceptance: what it records', () => {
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

  it('accepts only the exact fields each form posts, and none could carry a grant', () => {
    expect([...ACCEPTANCE_FIELDS]).toEqual(['csrf_token', 'case_id', 'reason_code']);
    expect([...PROCEDURE_ACCEPTANCE_FIELDS]).toEqual([
      'csrf_token',
      'procedure_id',
      'version',
      'digest',
      'reason_code',
    ]);
    expect([...BRIEF_ACCEPTANCE_FIELDS]).toEqual([
      'csrf_token',
      'brief_id',
      'version',
      'digest',
      'reason_code',
    ]);
    expect([...PROFILE_ACCEPTANCE_FIELDS]).toEqual([
      'csrf_token',
      'proposal_digest',
      'reason_code',
    ]);
    expect([...CASE_OPENING_FIELDS]).toEqual(['csrf_token', 'proposal_digest', 'signal_id']);
    expect([...SIGNAL_RECORDING_FIELDS]).toEqual(['csrf_token', 'envelope_digest']);
    // No endpoint has a parameter that could grant a publish, name an actor,
    // or carry domain content: the allowlists are the whole write surface.
    const every = [
      ...ACCEPTANCE_FIELDS,
      ...PROCEDURE_ACCEPTANCE_FIELDS,
      ...BRIEF_ACCEPTANCE_FIELDS,
      ...PROFILE_ACCEPTANCE_FIELDS,
      ...CASE_OPENING_FIELDS,
      ...SIGNAL_RECORDING_FIELDS,
    ];
    for (const field of every) {
      expect(field).not.toContain('publish');
      expect(field).not.toContain('actor');
      expect(field).not.toContain('title');
      expect(field).not.toContain('outcome');
      expect(field).not.toContain('summary');
      expect(field).not.toContain('fingerprint');
    }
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

    // Two moments a second reading is allowed to move, and no third
    // (ADR-0062 D-5): when the document was stamped, and when the run lock was
    // read. The observation's own **value** is left compared on purpose — it is
    // what makes "one document, two modes" still a claim about every field
    // these two readings could disagree on.
    const withoutObservedMoments = (document: Record<string, unknown>) => {
      const header = document['snapshot'] as Record<string, unknown>;
      const runLock = header['run_lock'] as Record<string, unknown>;
      return {
        ...document,
        snapshot: { ...header, generated_at: '', run_lock: { ...runLock, observed_at: '' } },
      };
    };
    expect(withoutObservedMoments(served)).toEqual(withoutObservedMoments(fileMode));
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
          validateProjectProcedure: composition.validateProjectProcedure,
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

/**
 * **The four acts increment 32 admits** (ADR-0055 D-C, D-D): the three
 * artefact acceptances and Case opening, each through the same application
 * command the CLI calls, each under the rule the increment is built on — the
 * record proposes, the page echoes, the server re-derives.
 *
 * Every committed artefact below is written the way a consumer writes one — a
 * file in the project's own tree — and every digest a form echoes is read off
 * the served page itself, because that is exactly what the real page does.
 * Each refusal is the accepted request minus one thing, asserted twice: the
 * response refused, and the ledger did not move by a byte.
 */
describe('the four acts increment 32 admits', () => {
  const PROJECT_PROCEDURE_DOCUMENT = {
    schema_version: '0.4.0',
    procedure_id: 'project.verify-the-declared-test',
    version: '1.0.0',
    title: 'Verify the declared test',
    provenance: 'project',
    mutating: false,
    steps: [
      {
        step_id: 'run-declared-test',
        title: 'Run the declared test command',
        executor: 'command',
        command_ref: 'test',
      },
      {
        step_id: 'evaluate-declared-test',
        title: 'Evaluate the declared-test Check',
        executor: 'check',
        check_id: 'official.declared-test-passes',
        check_version: '1.0.0',
      },
    ],
  };
  const PROCEDURE_FILE = 'project.verify-the-declared-test.1.0.0.procedure.json';
  const BRIEF_FILE = 'project.fix-the-outbox.1.0.0.brief.md';
  const BRIEF_TEXT = 'Fix the failing outbox test without changing the declared suite.\n';
  const CASE_PROPOSAL_FILE = 'verify-outbox-again.case.json';
  const CASE_PROPOSAL_DOCUMENT = {
    title: 'Verify the outbox dispatches once, again',
    intended_outcome: 'The declared outbox assertion passes with Proof, again.',
    completion_conditions: [
      {
        condition_id: 'declared-completion',
        statement: `The declared test "${TEST_NAME}" passes.`,
        checks: [
          {
            check_id: 'official.declared-test-passes',
            version: '1.0.0',
            params: { test_name: TEST_NAME },
          },
        ],
      },
    ],
  };
  const SECOND_ENVELOPE = {
    ...ENVELOPE,
    id: 'SIG-2502',
    subject: 'orders retry',
    data: {
      ...ENVELOPE.data,
      summary: 'The retry behaviour needs a verified Case.',
      fingerprint: 'tiny-orders:test.regressed:retry',
    },
  };

  async function commitProcedure(at: string = root): Promise<void> {
    await mkdir(join(at, '.continuity', 'procedures'), { recursive: true });
    await writeFile(
      join(at, '.continuity', 'procedures', PROCEDURE_FILE),
      `${JSON.stringify(PROJECT_PROCEDURE_DOCUMENT, null, 2)}\n`,
      'utf8',
    );
  }

  async function commitBrief(at: string = root): Promise<void> {
    await mkdir(join(at, '.continuity', 'briefs'), { recursive: true });
    await writeFile(join(at, '.continuity', 'briefs', BRIEF_FILE), BRIEF_TEXT, 'utf8');
  }

  async function commitCaseProposal(at: string = root): Promise<void> {
    await mkdir(join(at, '.continuity', 'cases'), { recursive: true });
    await writeFile(
      join(at, '.continuity', 'cases', CASE_PROPOSAL_FILE),
      `${JSON.stringify(CASE_PROPOSAL_DOCUMENT, null, 2)}\n`,
      'utf8',
    );
  }

  /** A second ask no Case answers, so the record holds one open Signal. */
  async function openSignal(key = 'k9'): Promise<string> {
    out = [];
    errors = [];
    const code = await runCli(
      ['signal', 'submit', '-', '--format', 'json', '--idempotency-key', key],
      deps({ readStdin: async () => JSON.stringify(SECOND_ENVELOPE) }),
    );
    if (code !== 0) throw new Error(`signal submit exited ${code}: ${errors.join('')}`);
    return JSON.parse(out.join('')).signal.signal_id as string;
  }

  interface ServedProposals {
    readonly procedures: readonly Record<string, unknown>[];
    readonly briefs: readonly Record<string, unknown>[];
    readonly profile: Record<string, unknown> | null;
    readonly cases: readonly Record<string, unknown>[];
    readonly signals: readonly Record<string, unknown>[];
    readonly open_signals: readonly Record<string, unknown>[];
  }

  /** What the served page itself proposes — the source of every echoed digest. */
  async function servedProposals(handler: StudioHandler): Promise<ServedProposals> {
    return snapshotOf(await handler.handle(get('/')))['proposals'] as ServedProposals;
  }

  function post(
    url: string,
    fields: Readonly<Record<string, string>>,
    overrides: Partial<StudioRequest> = {},
  ): StudioRequest {
    return {
      method: 'POST',
      url,
      headers: {
        host: AUTHORITY,
        origin: ORIGIN,
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/x-www-form-urlencoded',
        cookie: `${STUDIO_SESSION_COOKIE}=${SESSION}`,
      },
      body: new URLSearchParams({ csrf_token: CSRF, ...fields }).toString(),
      ...overrides,
    };
  }

  it('accepts a committed Procedure the page proposed, records the Decision, and stops proposing it', async () => {
    await commitProcedure();
    const handler = handlerFor();

    const before = await servedProposals(handler);
    expect(before.procedures).toHaveLength(1);
    const proposal = before.procedures[0] as {
      id: string;
      version: string;
      digest: string;
      next_command: { act: string; complete: boolean };
    };
    expect(proposal.next_command).toMatchObject({ act: 'procedure-acceptance', complete: true });

    const ledgerBefore = await ledger();
    const response = await handler.handle(
      post(PROCEDURE_ACCEPTANCE_ROUTE, {
        procedure_id: proposal.id,
        version: proposal.version,
        digest: proposal.digest,
        reason_code: 'reviewed-and-accepted',
      }),
    );

    expect(response.status).toBe(303);
    const after = await ledger();
    expect(after.startsWith(ledgerBefore)).toBe(true);
    expect(after).toContain('"procedure.accepted"');
    expect(after).toContain('"kind":"procedure-acceptance"');
    expect(printed.join('\n')).toContain('Recorded Decision');
    expect(printed.join('\n')).toContain(`Procedure ${proposal.id}@${proposal.version} accepted`);

    // The receipt is the record: the page stops proposing what the ledger holds.
    expect((await servedProposals(handler)).procedures).toEqual([]);
  });

  it('refuses to accept a Procedure twice: an artefact already accepted is never superseded from a browser', async () => {
    await commitProcedure();
    const handler = handlerFor();
    const proposal = (await servedProposals(handler)).procedures[0] as {
      id: string;
      version: string;
      digest: string;
    };
    const fields = {
      procedure_id: proposal.id,
      version: proposal.version,
      digest: proposal.digest,
      reason_code: 'reviewed-and-accepted',
    };
    expect((await handler.handle(post(PROCEDURE_ACCEPTANCE_ROUTE, fields))).status).toBe(303);
    const before = await ledger();

    const response = await handler.handle(post(PROCEDURE_ACCEPTANCE_ROUTE, fields));

    expect(response.status).toBe(200);
    const refusal = surfaceOf(response)['refusal'] as Record<string, unknown>;
    expect(String(refusal['message'])).toContain('awaiting');
    expect(refusal['proposal_ref']).toBe(`${proposal.id}@${proposal.version}`);
    expect(await ledger()).toBe(before);
  });

  it('refuses a Procedure whose committed bytes moved after the page was served', async () => {
    await commitProcedure();
    const handler = handlerFor();
    const proposal = (await servedProposals(handler)).procedures[0] as {
      id: string;
      version: string;
      digest: string;
    };
    // The consumer edits the file between the page and the post.
    await writeFile(
      join(root, '.continuity', 'procedures', PROCEDURE_FILE),
      `${JSON.stringify({ ...PROJECT_PROCEDURE_DOCUMENT, title: 'Verify the declared test, edited' }, null, 2)}\n`,
      'utf8',
    );
    const before = await ledger();

    const response = await handler.handle(
      post(PROCEDURE_ACCEPTANCE_ROUTE, {
        procedure_id: proposal.id,
        version: proposal.version,
        digest: proposal.digest,
        reason_code: 'reviewed-and-accepted',
      }),
    );

    expect(response.status).toBe(200);
    expect(
      String((surfaceOf(response)['refusal'] as Record<string, unknown>)['message']),
    ).toContain('no longer match');
    expect(await ledger()).toBe(before);
  });

  it('accepts a committed Brief the page proposed, with its bytes shown whole', async () => {
    await commitBrief();
    const handler = handlerFor();

    const before = await servedProposals(handler);
    expect(before.briefs).toHaveLength(1);
    const proposal = before.briefs[0] as {
      id: string;
      version: string;
      digest: string;
      text: string;
      next_command: { act: string };
    };
    expect(proposal.text).toBe(BRIEF_TEXT);
    expect(proposal.next_command.act).toBe('brief-acceptance');

    const response = await handler.handle(
      post(BRIEF_ACCEPTANCE_ROUTE, {
        brief_id: proposal.id,
        version: proposal.version,
        digest: proposal.digest,
        reason_code: 'reviewed-and-accepted',
      }),
    );

    expect(response.status).toBe(303);
    const after = await ledger();
    expect(after).toContain('"brief.accepted"');
    expect(after).toContain('"kind":"brief-acceptance"');
    expect(printed.join('\n')).toContain(`Brief ${proposal.id}@${proposal.version} accepted`);
    expect((await servedProposals(handler)).briefs).toEqual([]);

    // A second post is a refusal, and the ledger does not move by a byte.
    const settled = await ledger();
    const again = await handler.handle(
      post(BRIEF_ACCEPTANCE_ROUTE, {
        brief_id: proposal.id,
        version: proposal.version,
        digest: proposal.digest,
        reason_code: 'reviewed-and-accepted',
      }),
    );
    expect(again.status).toBe(200);
    expect(await ledger()).toBe(settled);
  });

  it('accepts a pending Profile proposal as proposed, and refuses a digest the rescan no longer proposes', async () => {
    // The project moves under the accepted Profile: the deterministic rescan
    // now proposes a change.
    const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')) as Record<
      string,
      unknown
    >;
    await writeFile(
      join(root, 'package.json'),
      `${JSON.stringify({ ...manifest, name: 'tiny-orders-renamed' }, null, 2)}\n`,
      'utf8',
    );
    const handler = handlerFor();

    const before = await servedProposals(handler);
    expect(before.profile).not.toBeNull();
    const proposal = before.profile as {
      proposal_digest: string;
      change_summary: string;
      next_command: { act: string };
    };
    expect(proposal.next_command.act).toBe('profile-acceptance');

    // A digest the rescan does not propose is refused before anything else.
    const ledgerBefore = await ledger();
    const stale = await handler.handle(
      post(PROFILE_ACCEPTANCE_ROUTE, {
        proposal_digest: `sha256:${'0'.repeat(64)}`,
        reason_code: 'reviewed-and-accepted',
      }),
    );
    expect(stale.status).toBe(200);
    expect(String((surfaceOf(stale)['refusal'] as Record<string, unknown>)['message'])).toContain(
      'no longer proposes',
    );
    expect(await ledger()).toBe(ledgerBefore);

    // The act, as proposed: no selection travels, and the acceptance
    // supersedes by id exactly as the CLI's does.
    const response = await handler.handle(
      post(PROFILE_ACCEPTANCE_ROUTE, {
        proposal_digest: proposal.proposal_digest,
        reason_code: 'reviewed-and-accepted',
      }),
    );
    expect(response.status).toBe(303);
    const after = await ledger();
    expect(after).toContain('"profile.accepted"');
    expect(after).toContain('"supersedes_profile_id"');
    expect(printed.join('\n')).toContain('accepted as proposed');
    expect(printed.join('\n')).toContain('superseding');

    // Accepted, so the rescan proposes nothing and the page says so.
    expect((await servedProposals(handler)).profile).toBeNull();

    // …and a repeat of the same post is a refusal over an unmoved ledger.
    const settled = await ledger();
    const again = await handler.handle(
      post(PROFILE_ACCEPTANCE_ROUTE, {
        proposal_digest: proposal.proposal_digest,
        reason_code: 'reviewed-and-accepted',
      }),
    );
    expect(again.status).toBe(200);
    expect(await ledger()).toBe(settled);
  });

  it('opens a committed Case proposal from the record’s own open Signals, and records no Decision', async () => {
    await commitCaseProposal();
    const signalId = await openSignal();
    const handler = handlerFor();

    const before = await servedProposals(handler);
    expect(before.cases).toHaveLength(1);
    const proposal = before.cases[0] as {
      digest: string;
      next_command: { act: string; complete: boolean };
    };
    expect(proposal.next_command).toMatchObject({ act: 'case-opening', complete: true });
    expect(before.open_signals.map((signal) => signal['signal_id'])).toEqual([signalId]);

    const ledgerBefore = await ledger();
    const response = await handler.handle(
      post(CASE_OPENING_ROUTE, { proposal_digest: proposal.digest, signal_id: signalId }),
    );

    expect(response.status).toBe(303);
    const after = await ledger();
    expect(after.startsWith(ledgerBefore)).toBe(true);
    const opened = after.slice(ledgerBefore.length);
    expect(opened).toContain('"case.opened"');
    // Opening is authorship, not acceptance: no Decision enters the ledger.
    expect(opened).not.toContain('"decision.recorded"');
    expect(printed.join('\n')).toContain('Opened Case');
    expect(printed.join('\n')).toContain('No Decision was recorded');

    // The opened Case immediately proposes its own acceptance, and the
    // proposal and the Signal leave the derivations.
    const now = await servedProposals(handler);
    expect(now.cases).toEqual([]);
    expect(now.open_signals).toEqual([]);
    const snapshot = snapshotOf(await handler.handle(get('/')));
    const cases = snapshot['cases'] as {
      title: string;
      next_command: { act: string } | null;
    }[];
    const openedCase = cases.find((entry) => entry.title === CASE_PROPOSAL_DOCUMENT.title);
    expect(openedCase?.next_command?.act).toBe('case-acceptance');
  });

  it('refuses to open the same proposal twice, and refuses a Signal that is not open', async () => {
    await commitCaseProposal();
    const signalId = await openSignal();
    const handler = handlerFor();
    const proposal = (await servedProposals(handler)).cases[0] as { digest: string };

    // A Signal the record holds but a Case already answers is not open, and
    // is refused by name — never accepted as "recorded, close enough".
    const answered = await ledger();
    const notOpen = await handler.handle(
      post(CASE_OPENING_ROUTE, {
        proposal_digest: proposal.digest,
        signal_id: (
          JSON.parse(
            (await handler.handle(get('/'))).body.match(
              /id="continuity-snapshot">(.*?)<\/script>/s,
            )?.[1] ?? '{}',
          ) as { signals: { signal_id: string }[] }
        ).signals
          .map((signal) => signal.signal_id)
          .find((id) => id !== signalId) as string,
      }),
    );
    expect(notOpen.status).toBe(200);
    expect(String((surfaceOf(notOpen)['refusal'] as Record<string, unknown>)['message'])).toContain(
      'open Signals',
    );
    expect(await ledger()).toBe(answered);

    expect(
      (
        await handler.handle(
          post(CASE_OPENING_ROUTE, { proposal_digest: proposal.digest, signal_id: signalId }),
        )
      ).status,
    ).toBe(303);
    const settled = await ledger();

    const again = await handler.handle(
      post(CASE_OPENING_ROUTE, { proposal_digest: proposal.digest, signal_id: signalId }),
    );
    expect(again.status).toBe(200);
    expect(String((surfaceOf(again)['refusal'] as Record<string, unknown>)['message'])).toContain(
      'opened',
    );
    expect(await ledger()).toBe(settled);
  });

  it('refuses an unknown proposal digest, so a request can never name a path', async () => {
    await commitCaseProposal();
    await openSignal();
    const handler = handlerFor();
    const before = await ledger();

    const response = await handler.handle(
      post(CASE_OPENING_ROUTE, {
        proposal_digest: '../../etc/passwd',
        signal_id: 'sig-000000000000',
      }),
    );

    expect(response.status).toBe(200);
    expect(
      String((surfaceOf(response)['refusal'] as Record<string, unknown>)['message']),
    ).toContain('No committed Case proposal matches');
    expect(await ledger()).toBe(before);
  });

  describe('the act increment 33 admits: Signal recording (ADR-0056 D-B)', () => {
    const SIGNAL_FILE = 'orders-retry.signal.json';
    const THIRD_ENVELOPE = {
      ...ENVELOPE,
      id: 'SIG-3301',
      subject: 'orders retry timing',
      data: {
        ...ENVELOPE.data,
        summary: 'The retry timing behaviour needs a verified Case.',
        fingerprint: 'tiny-orders:test.regressed:retry-timing',
      },
    };

    async function commitSignalEnvelope(
      document: unknown = THIRD_ENVELOPE,
      at: string = root,
    ): Promise<void> {
      await mkdir(join(at, '.continuity', 'signals'), { recursive: true });
      await writeFile(
        join(at, '.continuity', 'signals', SIGNAL_FILE),
        `${JSON.stringify(document, null, 2)}\n`,
        'utf8',
      );
    }

    it('records a committed envelope the page proposed through the one ingress, and records no Decision', async () => {
      await commitSignalEnvelope();
      const handler = handlerFor();

      const before = await servedProposals(handler);
      expect(before.signals).toHaveLength(1);
      const proposal = before.signals[0] as {
        digest: string;
        summary: string;
        fingerprint: string;
        next_command: { act: string; complete: boolean };
      };
      // The envelope travels whole, so it is on the screen when the choice is
      // made — and the line is complete, because the file is the whole input.
      expect(proposal.summary).toBe(THIRD_ENVELOPE.data.summary);
      expect(proposal.fingerprint).toBe(THIRD_ENVELOPE.data.fingerprint);
      expect(proposal.next_command).toMatchObject({ act: 'signal-recording', complete: true });

      const ledgerBefore = await ledger();
      const response = await handler.handle(
        post(SIGNAL_RECORDING_ROUTE, { envelope_digest: proposal.digest }),
      );

      expect(response.status).toBe(303);
      const after = await ledger();
      expect(after.startsWith(ledgerBefore)).toBe(true);
      const recorded = after.slice(ledgerBefore.length);
      expect(recorded).toContain('"signal.captured"');
      expect(recorded).toContain(THIRD_ENVELOPE.data.fingerprint);
      // Recording a Signal records no Decision: capture is not judgment
      // (invariant 3), and the Signal enters with no authority.
      expect(recorded).not.toContain('"decision.recorded"');
      expect(recorded).toContain('"mutation_authority":false');
      expect(printed.join('\n')).toContain('Recorded Signal');
      expect(printed.join('\n')).toContain('No Decision was recorded');

      // The receipt is the record: the recorded ask stops being proposed, and
      // the Signal is now one of the record's own open Signals.
      const now = await servedProposals(handler);
      expect(now.signals).toEqual([]);
      expect(now.open_signals.map((signal) => signal['summary'])).toContain(
        THIRD_ENVELOPE.data.summary,
      );
    });

    it('refuses an ask that is already recorded, over a ledger unmoved by a byte', async () => {
      await commitSignalEnvelope();
      const handler = handlerFor();
      const proposal = (await servedProposals(handler)).signals[0] as { digest: string };
      expect(
        (await handler.handle(post(SIGNAL_RECORDING_ROUTE, { envelope_digest: proposal.digest })))
          .status,
      ).toBe(303);
      const before = await ledger();

      const again = await handler.handle(
        post(SIGNAL_RECORDING_ROUTE, { envelope_digest: proposal.digest }),
      );

      expect(again.status).toBe(200);
      const refusal = surfaceOf(again)['refusal'] as Record<string, unknown>;
      expect(String(refusal['message'])).toContain('already recorded');
      expect(await ledger()).toBe(before);
    });

    it('refuses an envelope whose committed bytes moved after the page was served', async () => {
      await commitSignalEnvelope();
      const handler = handlerFor();
      const proposal = (await servedProposals(handler)).signals[0] as { digest: string };
      // The consumer edits the file between the page and the post.
      await commitSignalEnvelope({
        ...THIRD_ENVELOPE,
        data: { ...THIRD_ENVELOPE.data, summary: 'The retry timing ask, reworded.' },
      });
      const before = await ledger();

      const response = await handler.handle(
        post(SIGNAL_RECORDING_ROUTE, { envelope_digest: proposal.digest }),
      );

      expect(response.status).toBe(200);
      expect(
        String((surfaceOf(response)['refusal'] as Record<string, unknown>)['message']),
      ).toContain('No committed Signal envelope matches');
      expect(await ledger()).toBe(before);
    });

    it('refuses an unknown envelope digest, so a request can never name a path', async () => {
      await commitSignalEnvelope();
      const handler = handlerFor();
      const before = await ledger();

      const response = await handler.handle(
        post(SIGNAL_RECORDING_ROUTE, { envelope_digest: '../../etc/passwd' }),
      );

      expect(response.status).toBe(200);
      expect(
        String((surfaceOf(response)['refusal'] as Record<string, unknown>)['message']),
      ).toContain('No committed Signal envelope matches');
      expect(await ledger()).toBe(before);
    });

    it('proposes nothing for an envelope that fails schema validation', async () => {
      await commitSignalEnvelope({ specversion: '1.0', id: 'SIG-BAD', data: {} });
      const handler = handlerFor();

      expect((await servedProposals(handler)).signals).toEqual([]);
    });

    it('records byte-identical transitions for the same envelope, CLI and served', async () => {
      // The CLI records the same committed file in a twin project with the
      // same key and clock; the transition each surface appends is compared
      // byte for byte (ADR-0033 D-H, extended to the fifth act).
      const other = await mkdtemp(join(tmpdir(), 'continuity-serve-signal-'));
      try {
        await cp(FIXTURE, other, {
          recursive: true,
          filter: (source) => !source.includes('scenarios') && !source.includes('node_modules'),
        });
        const clock = new FixedClock('2026-08-02T10:00:00.000Z');
        const otherDeps = { ...deps({ cwd: other }), clock };
        const run = async (argv: string[]) => {
          out = [];
          errors = [];
          const code = await runCli(argv, otherDeps);
          if (code !== 0) throw new Error(`${argv.join(' ')} exited ${code}: ${errors.join('')}`);
        };
        // The same walk the beforeEach performed here, with the same keys, so
        // both projects reach the same state with the same sequence numbers.
        await run([
          'init',
          '--accept',
          '--reason',
          'reviewed-and-accepted',
          '--idempotency-key',
          'k1',
        ]);
        out = [];
        const submitted = await runCli(
          ['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'k2'],
          otherDeps,
        );
        expect(submitted).toBe(0);
        const twinSignalId = JSON.parse(out.join('')).signal.signal_id as string;
        await run([
          'case',
          'open',
          '--from-signal',
          twinSignalId,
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
          '--idempotency-key',
          'k3',
        ]);
        await commitSignalEnvelope(THIRD_ENVELOPE, other);
        await run([
          'signal',
          'submit',
          join('.continuity', 'signals', SIGNAL_FILE),
          '--actor',
          'human:test',
          '--idempotency-key',
          's1',
        ]);

        await commitSignalEnvelope();
        const served = createStudioHandler({
          openSession: () => {
            const composition = compose({
              projectRoot: root,
              capturePolicy: 'standard',
              idempotencyKey: 's1',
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
                correlationId: 's1',
                causationId: 's1',
                idempotencyKey: 's1',
              },
              validateProjectProcedure: composition.validateProjectProcedure,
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
        const proposal = (snapshotOf(await served.handle(get('/')))['proposals'] as ServedProposals)
          .signals[0] as { digest: string };
        expect(
          (await served.handle(post(SIGNAL_RECORDING_ROUTE, { envelope_digest: proposal.digest })))
            .status,
        ).toBe(303);

        const lastTransition = async (project: string) => {
          const content = await readFile(
            join(project, '.continuity', 'ledger', 'events.jsonl'),
            'utf8',
          );
          return content.split('\n').filter(Boolean).at(-1);
        };
        expect(await lastTransition(root)).toBe(await lastTransition(other));
        expect(await lastTransition(root)).toContain('"signal.captured"');
      } finally {
        await rm(other, { recursive: true, force: true });
      }
    });
  });

  it('applies every transport refusal to every new endpoint unchanged', async () => {
    await commitProcedure();
    await commitBrief();
    await commitCaseProposal();
    const signalId = await openSignal();
    const handler = handlerFor();
    const proposals = await servedProposals(handler);
    const procedure = proposals.procedures[0] as { id: string; version: string; digest: string };
    const brief = proposals.briefs[0] as { id: string; version: string; digest: string };
    const caseProposal = proposals.cases[0] as { digest: string };

    const posts: readonly (readonly [string, Readonly<Record<string, string>>])[] = [
      [
        PROCEDURE_ACCEPTANCE_ROUTE,
        {
          procedure_id: procedure.id,
          version: procedure.version,
          digest: procedure.digest,
          reason_code: 'reviewed-and-accepted',
        },
      ],
      [
        BRIEF_ACCEPTANCE_ROUTE,
        {
          brief_id: brief.id,
          version: brief.version,
          digest: brief.digest,
          reason_code: 'reviewed-and-accepted',
        },
      ],
      [
        PROFILE_ACCEPTANCE_ROUTE,
        { proposal_digest: `sha256:${'9'.repeat(64)}`, reason_code: 'reviewed-and-accepted' },
      ],
      [CASE_OPENING_ROUTE, { proposal_digest: caseProposal.digest, signal_id: signalId }],
      [SIGNAL_RECORDING_ROUTE, { envelope_digest: `sha256:${'8'.repeat(64)}` }],
    ];

    for (const [route, fields] of posts) {
      const before = await ledger();
      const accepted = post(route, fields);

      // 1. No session cookie.
      const noCookie = await handler.handle({
        ...accepted,
        headers: { ...accepted.headers, cookie: undefined },
      });
      expect(noCookie.status, `${route} without a session`).toBe(403);
      // 2. A foreign Origin.
      const foreign = await handler.handle({
        ...accepted,
        headers: { ...accepted.headers, origin: 'https://an-attacker.example' },
      });
      expect(foreign.status, `${route} with a foreign origin`).toBe(403);
      // 3. A wrong Host.
      const host = await handler.handle({
        ...accepted,
        headers: { ...accepted.headers, host: 'localhost:54321' },
      });
      expect(host.status, `${route} with localhost`).toBe(403);
      // 4. A missing Sec-Fetch-Site.
      const site = await handler.handle({
        ...accepted,
        headers: { ...accepted.headers, 'sec-fetch-site': undefined },
      });
      expect(site.status, `${route} without sec-fetch-site`).toBe(403);
      // 5. A wrong CSRF field.
      const csrf = await handler.handle({
        ...accepted,
        body: new URLSearchParams({ ...fields, csrf_token: 'q'.repeat(64) }).toString(),
      });
      expect(csrf.status, `${route} with a wrong csrf token`).toBe(403);
      // 6. An unknown field — including the one that asks for a permission.
      const asked = ['may', 'publish'].join('_');
      const unknown = await handler.handle({
        ...accepted,
        body: `${accepted.body}&${asked}=true`,
      });
      expect(unknown.status, `${route} with ${asked}`).toBe(400);
      expect(unknown.body).toContain(asked);
      // 7. A repeated field.
      const [firstField] = Object.keys(fields);
      const repeated = await handler.handle({
        ...accepted,
        body: `${accepted.body}&${firstField}=${fields[firstField ?? '']}`,
      });
      expect(repeated.status, `${route} with a repeated field`).toBe(400);
      // 8. A content type that is not the native form post.
      const json = await handler.handle({
        ...accepted,
        headers: { ...accepted.headers, 'content-type': 'application/json' },
        body: JSON.stringify(fields),
      });
      expect(json.status, `${route} as JSON`).toBe(400);

      expect(await ledger(), `${route} moved the ledger`).toBe(before);
    }
  });

  it('refuses an invalid reason code on each acceptance endpoint, through the product’s own validator', async () => {
    await commitProcedure();
    await commitBrief();
    const handler = handlerFor();
    const proposals = await servedProposals(handler);
    const procedure = proposals.procedures[0] as { id: string; version: string; digest: string };
    const brief = proposals.briefs[0] as { id: string; version: string; digest: string };

    const posts: readonly (readonly [string, Readonly<Record<string, string>>])[] = [
      [
        PROCEDURE_ACCEPTANCE_ROUTE,
        {
          procedure_id: procedure.id,
          version: procedure.version,
          digest: procedure.digest,
          reason_code: 'looks-good',
        },
      ],
      [
        BRIEF_ACCEPTANCE_ROUTE,
        {
          brief_id: brief.id,
          version: brief.version,
          digest: brief.digest,
          reason_code: 'looks-good',
        },
      ],
      [
        PROFILE_ACCEPTANCE_ROUTE,
        { proposal_digest: `sha256:${'9'.repeat(64)}`, reason_code: 'looks-good' },
      ],
    ];

    for (const [route, fields] of posts) {
      const before = await ledger();
      const response = await handler.handle(post(route, fields));
      expect(response.status, route).toBe(200);
      const refusal = surfaceOf(response)['refusal'] as Record<string, unknown>;
      expect(refusal['field'], route).toBe('reason_code');
      expect(String(refusal['message'])).toContain('looks-good');
      expect(await ledger(), route).toBe(before);
    }
  });

  it('records byte-identical transitions for each artefact acceptance, CLI and served', async () => {
    const other = await mkdtemp(join(tmpdir(), 'continuity-serve-acts-'));
    try {
      await cp(FIXTURE, other, {
        recursive: true,
        filter: (source) => !source.includes('scenarios') && !source.includes('node_modules'),
      });
      const clock = new FixedClock('2026-08-01T10:00:00.000Z');
      const otherDeps = { ...deps({ cwd: other }), clock };
      const run = async (argv: string[]) => {
        out = [];
        errors = [];
        const code = await runCli(argv, otherDeps);
        if (code !== 0) throw new Error(`${argv.join(' ')} exited ${code}: ${errors.join('')}`);
      };
      // The same walk the shared beforeEach performed on `root`, with the same
      // keys, so both projects reach the same state at the same sequence.
      await run([
        'init',
        '--accept',
        '--reason',
        'reviewed-and-accepted',
        '--idempotency-key',
        'k1',
      ]);
      await run(['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'k2']);
      const twinSignalId = JSON.parse(out.join('')).signal.signal_id as string;
      await run([
        'case',
        'open',
        '--from-signal',
        twinSignalId,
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
      await commitProcedure();
      await commitProcedure(other);
      await commitBrief();
      await commitBrief(other);

      // The CLI's act, in the twin project.
      await run([
        'procedure',
        'accept',
        `.continuity/procedures/${PROCEDURE_FILE}`,
        '--reason',
        'reviewed-and-accepted',
        '--idempotency-key',
        'pa1',
      ]);
      await run([
        'brief',
        'accept',
        `.continuity/briefs/${BRIEF_FILE}`,
        '--reason',
        'reviewed-and-accepted',
        '--idempotency-key',
        'ba1',
      ]);

      // The served acts, in this project, with the same keys, clock and actor.
      const served = (key: string) =>
        createStudioHandler({
          openSession: () => {
            const composition = compose({
              projectRoot: root,
              capturePolicy: 'standard',
              idempotencyKey: key,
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
                correlationId: key,
                causationId: key,
                idempotencyKey: key,
              },
              validateProjectProcedure: composition.validateProjectProcedure,
              shutdown: composition.shutdown,
            };
          },
          template: TEMPLATE,
          projectRoot: root,
          capturePolicy: 'standard',
          continuityVersion: '0.1.0',
          actor: 'human:test',
          print: () => {
            /* this test is about the record */
          },
          authority: AUTHORITY,
          bootstrapToken: BOOTSTRAP,
          sessionToken: SESSION,
          csrfToken: CSRF,
        });

      const proposals = await servedProposals(served('read'));
      const procedure = proposals.procedures[0] as { id: string; version: string; digest: string };
      const brief = proposals.briefs[0] as { id: string; version: string; digest: string };
      expect(
        (
          await served('pa1').handle(
            post(PROCEDURE_ACCEPTANCE_ROUTE, {
              procedure_id: procedure.id,
              version: procedure.version,
              digest: procedure.digest,
              reason_code: 'reviewed-and-accepted',
            }),
          )
        ).status,
      ).toBe(303);
      expect(
        (
          await served('ba1').handle(
            post(BRIEF_ACCEPTANCE_ROUTE, {
              brief_id: brief.id,
              version: brief.version,
              digest: brief.digest,
              reason_code: 'reviewed-and-accepted',
            }),
          )
        ).status,
      ).toBe(303);

      const transitionsOf = async (project: string) => {
        const content = await readFile(
          join(project, '.continuity', 'ledger', 'events.jsonl'),
          'utf8',
        );
        return content.split('\n').filter(Boolean);
      };
      const ours = await transitionsOf(root);
      const theirs = await transitionsOf(other);
      // The two acceptance transitions, byte for byte: Decision id, scope,
      // summary, digest, trace and sequence position included.
      expect(ours.at(-2)).toBe(theirs.at(-2));
      expect(ours.at(-1)).toBe(theirs.at(-1));
      expect(ours.at(-2)).toContain('"kind":"procedure-acceptance"');
      expect(ours.at(-1)).toContain('"kind":"brief-acceptance"');
    } finally {
      await rm(other, { recursive: true, force: true });
    }
  });
});

/**
 * The under-lock half of ADR-0055 D-D clause 3, provable only by interleaving:
 * the pre-lock reading is a reading, and an act that lands between it and the
 * writer lock must turn the POST into a refusal — never into a repeat, a
 * supersession, or a twin. The seam is the C04 matrix's, applied to the two
 * new acts whose sequential repeats the preflight already refuses.
 */
describe('the four acts: a stale page is never authority under the lock either', () => {
  const PROCEDURE_FILE = 'project.verify-the-declared-test.1.0.0.procedure.json';
  const CASE_PROPOSAL_FILE = 'verify-outbox-again.case.json';

  function seamedHandler(seam: () => Promise<void>): StudioHandler {
    let interleaved = false;
    return createStudioHandler({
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
        const fire = async () => {
          if (interleaved) return;
          interleaved = true;
          await seam();
        };
        return {
          ports: {
            ...composition.ports,
            ledger: {
              read: async () => {
                const events = await ledgerPort.read();
                await fire();
                return events;
              },
              replay: async () => {
                const replayed = await ledgerPort.replay();
                await fire();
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
          validateProjectProcedure: composition.validateProjectProcedure,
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
  }

  it('refuses when the Procedure is accepted between the preflight and the lock', async () => {
    await mkdir(join(root, '.continuity', 'procedures'), { recursive: true });
    await writeFile(
      join(root, '.continuity', 'procedures', PROCEDURE_FILE),
      `${JSON.stringify(
        {
          schema_version: '0.4.0',
          procedure_id: 'project.verify-the-declared-test',
          version: '1.0.0',
          title: 'Verify the declared test',
          provenance: 'project',
          mutating: false,
          steps: [
            {
              step_id: 'run-declared-test',
              title: 'Run the declared test command',
              executor: 'command',
              command_ref: 'test',
            },
            {
              step_id: 'evaluate-declared-test',
              title: 'Evaluate the declared-test Check',
              executor: 'check',
              check_id: 'official.declared-test-passes',
              check_version: '1.0.0',
            },
          ],
        },
        null,
        2,
      )}\n`,
      'utf8',
    );
    const reader = handlerFor();
    const snapshot = snapshotOf(await reader.handle(get('/')));
    const proposal = (snapshot['proposals'] as { procedures: Record<string, unknown>[] })
      .procedures[0] as { id: string; version: string; digest: string };

    const handler = seamedHandler(async () => {
      await cli([
        'procedure',
        'accept',
        `.continuity/procedures/${PROCEDURE_FILE}`,
        '--reason',
        'reviewed-and-accepted',
        '--idempotency-key',
        'x2',
      ]);
    });

    const response = await handler.handle({
      method: 'POST',
      url: PROCEDURE_ACCEPTANCE_ROUTE,
      headers: {
        host: AUTHORITY,
        origin: ORIGIN,
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/x-www-form-urlencoded',
        cookie: `${STUDIO_SESSION_COOKIE}=${SESSION}`,
      },
      body: new URLSearchParams({
        csrf_token: CSRF,
        procedure_id: proposal.id,
        version: proposal.version,
        digest: proposal.digest,
        reason_code: 'reviewed-and-accepted',
      }).toString(),
    });

    const after = await ledger();
    // The interleaved acceptance is on the record; the POST's is not. One
    // Decision, and no repeat or supersession the page never proposed.
    expect(response.status).toBe(200);
    expect(after.match(/"kind":"procedure-acceptance"/g) ?? []).toHaveLength(1);
    expect(
      String((surfaceOf(response)['refusal'] as Record<string, unknown>)['message']),
    ).toContain('awaiting');
  });

  it('refuses when the proposal is opened between the preflight and the lock', async () => {
    await mkdir(join(root, '.continuity', 'cases'), { recursive: true });
    await writeFile(
      join(root, '.continuity', 'cases', CASE_PROPOSAL_FILE),
      `${JSON.stringify(
        {
          title: 'Verify the outbox dispatches once, again',
          intended_outcome: 'The declared outbox assertion passes with Proof, again.',
          completion_conditions: [
            {
              condition_id: 'declared-completion',
              statement: `The declared test "${TEST_NAME}" passes.`,
              checks: [
                {
                  check_id: 'official.declared-test-passes',
                  version: '1.0.0',
                  params: { test_name: TEST_NAME },
                },
              ],
            },
          ],
        },
        null,
        2,
      )}\n`,
      'utf8',
    );
    out = [];
    errors = [];
    const submitted = await runCli(
      ['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'x8'],
      deps({
        readStdin: async () =>
          JSON.stringify({
            ...ENVELOPE,
            id: 'SIG-2503',
            data: { ...ENVELOPE.data, fingerprint: 'tiny-orders:test.regressed:seam' },
          }),
      }),
    );
    expect(submitted).toBe(0);
    const signalId = JSON.parse(out.join('')).signal.signal_id as string;

    const reader = handlerFor();
    const snapshot = snapshotOf(await reader.handle(get('/')));
    const proposal = (snapshot['proposals'] as { cases: Record<string, unknown>[] }).cases[0] as {
      digest: string;
    };

    const handler = seamedHandler(async () => {
      await cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--from',
        `.continuity/cases/${CASE_PROPOSAL_FILE}`,
        '--format',
        'json',
        '--idempotency-key',
        'x3',
      ]);
    });

    const response = await handler.handle({
      method: 'POST',
      url: CASE_OPENING_ROUTE,
      headers: {
        host: AUTHORITY,
        origin: ORIGIN,
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/x-www-form-urlencoded',
        cookie: `${STUDIO_SESSION_COOKIE}=${SESSION}`,
      },
      body: new URLSearchParams({
        csrf_token: CSRF,
        proposal_digest: proposal.digest,
        signal_id: signalId,
      }).toString(),
    });

    const after = await ledger();
    // The interleaved opening is on the record; the POST opened no twin.
    expect(response.status).toBe(200);
    expect(after.match(/"case.opened"/g) ?? []).toHaveLength(2);
    expect(
      String((surfaceOf(response)['refusal'] as Record<string, unknown>)['message']),
    ).toContain('already open');
  });
});

/**
 * The seventh act: Run start from the page (ADR-0057 D-C). The record
 * proposes, the page echoes only the act's identity, the server re-derives —
 * and the Run proceeds in the serving process: the 303 lands when
 * `run.started` is durable, and the receipt is the record.
 */
describe('run start: the seventh act, and what a page-started Run may not carry', () => {
  const RUN_START_ROUTE_PATH = '/run/start';

  function runStartRequest(body: string): StudioRequest {
    return acceptance({ url: RUN_START_ROUTE_PATH, body });
  }

  const freshBody = (target: string, ref: string) =>
    `csrf_token=${CSRF}&case_id=${target}&procedure_ref=${encodeURIComponent(ref)}&resume_run_id=`;

  /** Wait, bounded, for the run the handler started in this process to end. */
  async function untilRunEnds(): Promise<void> {
    const deadline = Date.now() + 60_000;
    while (!printed.some((line) => line.includes('ended:'))) {
      if (Date.now() > deadline)
        throw new Error(`the page-started Run never ended:\n${printed.join('\n')}`);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  it('names the ninth route, under /run/ and never /decision/', () => {
    expect(STUDIO_ROUTES).toHaveLength(9);
    expect(STUDIO_ROUTES.join(' ')).toContain('POST /run/start');
    expect(RUN_START_ROUTE).toBe(RUN_START_ROUTE_PATH);
    // Starting a Run records run.started — work, not judgment — so the route
    // lives beside Case opening and Signal recording, not under /decision/.
    expect(RUN_START_ROUTE_PATH.startsWith('/decision/')).toBe(false);
  });

  it('has no field through which an actor, a Procedure choice, a reason code, a path, or a publish could arrive', () => {
    expect([...RUN_START_FIELDS]).toEqual([
      'csrf_token',
      'case_id',
      'procedure_ref',
      'resume_run_id',
    ]);
  });

  it('starts the fresh attempt the record proposes: 303 on run.started, and the Run proceeds here', async () => {
    await cli(['case', 'accept', caseId, '--reason', 'outcome-agreed', '--idempotency-key', 'k4']);
    // The first Run measures the declared conditions failing, so the Case
    // stays open and the record proposes a fresh attempt; the project then
    // fixes the test, and the attempt the page starts completes the Case.
    const testFile = join(root, 'src', 'outbox.test.ts');
    const passing = await readFile(testFile, 'utf8');
    await writeFile(testFile, await readFile(join(SKIP_OVERLAY, 'src', 'outbox.test.ts'), 'utf8'));
    out = [];
    errors = [];
    await runCli(
      [
        'run',
        'start',
        '--case',
        caseId,
        '--procedure',
        'official.verify-declared-test@1.0.0',
        '--idempotency-key',
        'k5',
      ],
      deps(),
    );
    await writeFile(testFile, passing);
    const before = await ledger();
    const handler = handlerFor();

    const response = await handler.handle(
      runStartRequest(freshBody(caseId, 'official.verify-declared-test@1.0.0')),
    );

    // Post/Redirect/Get, and the receipt is the record: by the time the 303
    // landed, run.started was durable.
    expect(response.status).toBe(303);
    expect(response.headers['Location']).toBe('/');
    expect(await ledger()).not.toBe(before);
    expect(printed.some((line) => line.includes('Started Run'))).toBe(true);

    // The Run proceeds in the serving process — the residence the trigger
    // anticipated: work outlives the request that started it.
    await untilRunEnds();
    const events = (await ledger())
      .split('\n')
      .filter(Boolean)
      .slice(1)
      .flatMap((line) => JSON.parse(line) as { type: string }[])
      .map((event) => event.type);
    expect(events.filter((type) => type === 'run.started')).toHaveLength(2);
    expect(events.at(-1)).toBe('case.completed');
  });

  it('refuses a body naming both identities, or neither, and records nothing', async () => {
    await cli(['case', 'accept', caseId, '--reason', 'outcome-agreed', '--idempotency-key', 'k4']);
    const before = await ledger();
    const handler = handlerFor();

    const both = await handler.handle(
      runStartRequest(
        `csrf_token=${CSRF}&case_id=${caseId}&procedure_ref=x%401.0.0&resume_run_id=run-0123456789ab`,
      ),
    );
    expect(both.status).toBe(400);
    const neither = await handler.handle(
      runStartRequest(`csrf_token=${CSRF}&case_id=&procedure_ref=&resume_run_id=`),
    );
    expect(neither.status).toBe(400);
    const half = await handler.handle(
      runStartRequest(`csrf_token=${CSRF}&case_id=${caseId}&procedure_ref=&resume_run_id=`),
    );
    expect(half.status).toBe(400);
    expect(await ledger()).toBe(before);
  });

  it('refuses a first Run: the record proposes only a template, and naming the Procedure is a person’s', async () => {
    await cli(['case', 'accept', caseId, '--reason', 'outcome-agreed', '--idempotency-key', 'k4']);
    const before = await ledger();
    const response = await handlerFor().handle(
      runStartRequest(freshBody(caseId, 'official.verify-declared-test@1.0.0')),
    );
    expect(response.status).toBe(200);
    expect(response.body).toContain('naming it is yours, at a terminal');
    expect(await ledger()).toBe(before);
  });

  it('refuses a Procedure the record did not propose, naming what the latest Run used', async () => {
    await cli(['case', 'accept', caseId, '--reason', 'outcome-agreed', '--idempotency-key', 'k4']);
    const testFile = join(root, 'src', 'outbox.test.ts');
    await writeFile(testFile, await readFile(join(SKIP_OVERLAY, 'src', 'outbox.test.ts'), 'utf8'));
    out = [];
    errors = [];
    await runCli(
      [
        'run',
        'start',
        '--case',
        caseId,
        '--procedure',
        'official.verify-declared-test@1.0.0',
        '--idempotency-key',
        'k5',
      ],
      deps(),
    );
    const before = await ledger();
    const response = await handlerFor().handle(
      runStartRequest(freshBody(caseId, 'official.name-verifying-tests@1.0.0')),
    );
    expect(response.status).toBe(200);
    expect(response.body).toContain('official.verify-declared-test@1.0.0');
    expect(response.body).toContain('Re-open the page');
    expect(await ledger()).toBe(before);
  });

  it('refuses a continuation of a Run that finished, with the product’s own sentence', async () => {
    await cli(['case', 'accept', caseId, '--reason', 'outcome-agreed', '--idempotency-key', 'k4']);
    await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      'official.verify-declared-test@1.0.0',
      '--idempotency-key',
      'k5',
    ]);
    out = [];
    await cli(['list', 'runs', '--format', 'json']);
    const runId = (JSON.parse(out.join('')) as { run_id: string }[])[0]?.run_id ?? '';
    const before = await ledger();
    const response = await handlerFor().handle(
      runStartRequest(`csrf_token=${CSRF}&case_id=&procedure_ref=&resume_run_id=${runId}`),
    );
    expect(response.status).toBe(200);
    expect(response.body).toContain('cannot be continued');
    expect(await ledger()).toBe(before);
  });

  it('inherits every transport refusal through the one shared preflight', async () => {
    const before = await ledger();
    const response = await handlerFor().handle(
      runStartRequest(freshBody(caseId, 'official.verify-declared-test@1.0.0')).headers.cookie ===
        undefined
        ? runStartRequest('')
        : {
            ...runStartRequest(freshBody(caseId, 'official.verify-declared-test@1.0.0')),
            headers: {
              host: AUTHORITY,
              origin: ORIGIN,
              'sec-fetch-site': 'same-origin',
              'content-type': 'application/x-www-form-urlencoded',
            },
          },
    );
    expect(response.status).toBe(403);
    expect(await ledger()).toBe(before);
  });
});

/**
 * The first Run, re-derived at the endpoint (ADR-0060 D-E).
 *
 * When the Case has **no** Run, the ref the record proposes is the Case's own
 * `intended_procedure`, and the endpoint asks the three conditions freshly
 * against a ledger replayed at that moment. `startRunCommand` is unchanged and
 * the route's four-field allowlist already carries what a first Run needs —
 * nothing new was added to do any of this.
 */
describe('run start: a Case’s first Run, when its own proposal named the Procedure', () => {
  const RUN_START_ROUTE_PATH = '/run/start';

  const freshBody = (target: string, ref: string) =>
    `csrf_token=${CSRF}&case_id=${target}&procedure_ref=${encodeURIComponent(ref)}&resume_run_id=`;

  /**
   * A second Case, opened from a committed proposal that names the Procedure
   * its first Run should use, and accepted. It is the shape a person authors:
   * a reviewed file, not eight flags on a command line.
   */
  async function caseNaming(intended: { procedure_id: string; version: string } | null) {
    const document = {
      title: 'A Case whose proposal names its first Procedure',
      intended_outcome: 'The declared outbox assertion passes with Proof.',
      ...(intended === null ? {} : { intended_procedure: intended }),
      completion_conditions: [
        {
          condition_id: 'declared-completion',
          statement: `The declared test "${TEST_NAME}" passes.`,
          checks: [
            {
              check_id: 'official.declared-test-passes',
              version: '1.0.0',
              params: { test_name: TEST_NAME },
            },
          ],
        },
      ],
    };
    await mkdir(join(root, '.continuity', 'cases'), { recursive: true });
    const location = join('.continuity', 'cases', 'first-run.case.json');
    await writeFile(join(root, location), `${JSON.stringify(document, null, 2)}\n`, 'utf8');
    out = [];
    errors = [];
    const code = await runCli(
      [
        'case',
        'open',
        '--from',
        location,
        '--from-signal',
        signalId,
        '--format',
        'json',
        '--idempotency-key',
        'kfirst',
      ],
      deps(),
    );
    if (code !== 0) throw new Error(`case open exited ${code}: ${errors.join('')}`);
    const target = JSON.parse(out.join('')).case.case_id as string;
    await cli([
      'case',
      'accept',
      target,
      '--reason',
      'outcome-agreed',
      '--idempotency-key',
      'kfirstaccept',
    ]);
    return target;
  }

  it('starts it: the ref comes from the Case’s own proposal, and the 303 lands on run.started', async () => {
    const target = await caseNaming({
      procedure_id: 'official.verify-declared-test',
      version: '1.0.0',
    });
    const before = await ledger();
    const handler = handlerFor();

    const response = await handler.handle(
      acceptance({
        url: RUN_START_ROUTE_PATH,
        body: freshBody(target, 'official.verify-declared-test@1.0.0'),
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers['Location']).toBe('/');
    expect(await ledger()).not.toBe(before);
    expect(printed.some((line) => line.includes('Started Run'))).toBe(true);
  });

  it('refuses any other Procedure, naming the one the proposal named', async () => {
    const target = await caseNaming({
      procedure_id: 'official.verify-declared-test',
      version: '1.0.0',
    });
    const before = await ledger();

    const response = await handlerFor().handle(
      acceptance({
        url: RUN_START_ROUTE_PATH,
        body: freshBody(target, 'official.name-verifying-tests@1.0.0'),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.body).toContain('official.verify-declared-test@1.0.0');
    expect(response.body).toContain('Re-open the page');
    expect(await ledger()).toBe(before);
  });

  it('refuses when the named Procedure does not load here, and predicts nothing', async () => {
    const target = await caseNaming({ procedure_id: 'project.not-here-yet', version: '9.9.9' });
    const before = await ledger();

    const response = await handlerFor().handle(
      acceptance({
        url: RUN_START_ROUTE_PATH,
        body: freshBody(target, 'project.not-here-yet@9.9.9'),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.body).toContain('does not load here');
    // The hardest thing in this increment is the difference between what was
    // observed and what would happen (ADR-0059 deviation 7's discipline).
    for (const prediction of ['would fail', 'would be rejected', 'would refuse']) {
      expect(response.body.toLowerCase()).not.toContain(prediction);
    }
    expect(await ledger()).toBe(before);
  });

  it('keeps refusing a Case whose proposal named none, in the words it already used', async () => {
    const target = await caseNaming(null);
    const before = await ledger();

    const response = await handlerFor().handle(
      acceptance({
        url: RUN_START_ROUTE_PATH,
        body: freshBody(target, 'official.verify-declared-test@1.0.0'),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.body).toContain('naming it is yours, at a terminal');
    expect(await ledger()).toBe(before);
  });
});
