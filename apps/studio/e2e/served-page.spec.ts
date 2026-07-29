import { execFileSync, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';

/**
 * The **served** surface, end to end, in a real browser (ADR-0033 D-P item 2).
 *
 * Two things about how this suite is arranged, and both are the increment's own
 * discipline rather than convenience:
 *
 * - **it starts the real server itself, per test**, against a **temporary
 *   project the runtime produced**. Never against this repository's own
 *   `.continuity/`: a test must not record a Decision in it, and a suite that
 *   could would be one bad assertion away from doing so;
 * - **the Playwright config still has no `webServer`.** The file-mode spec loads
 *   its artifact over `file://` and that absence is what proves the file is
 *   self-contained. This suite starting its own server is the product's server,
 *   not the harness's, and the distinction is the whole point.
 *
 * No input here is hand-authored: the project is built by the packed CLI, the
 * snapshot the page renders is produced by the real application layer, and the
 * act the form posts is the same application command `continuity case accept`
 * calls.
 */

const here = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = resolve(here, '../../..');
const cli = resolve(workspaceRoot, 'apps/continuity/dist/continuity.js');
const fixture = resolve(workspaceRoot, 'examples/tiny-orders');

const SIGNAL = {
  specversion: '1.0',
  id: 'SIG-E2E-25',
  source: '/tiny-orders/tests',
  type: 'test.regressed',
  time: '2026-07-29T09:00:00.000Z',
  subject: 'orders outbox',
  datacontenttype: 'application/json',
  correlationid: 'corr-served-e2e',
  causationid: 'corr-served-e2e',
  traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
  data: {
    summary: 'The outbox dispatch behaviour needs a verified Case.',
    fingerprint: 'served-e2e:test.regressed:outbox',
    mutation_authority: false,
    evidence_refs: [],
  },
};

const TEST_NAME = 'orders outbox dispatches once';

let project: string;
let caseId: string;
let server: ChildProcessWithoutNullStreams | null = null;

function run(argv: string[]): string {
  return execFileSync('node', [cli, ...argv], { cwd: project, encoding: 'utf8' });
}

/** A project the runtime produced, with one Case awaiting a person's judgment. */
function buildProject(): void {
  project = mkdtempSync(join(tmpdir(), 'continuity-e2e-served-'));
  cpSync(fixture, project, {
    recursive: true,
    filter: (source) => !source.includes('scenarios') && !source.includes('node_modules'),
  });
  run(['init', '--accept', '--reason', 'reviewed-and-accepted']);
  writeFileSync(join(project, 'signal.json'), JSON.stringify(SIGNAL), 'utf8');
  const signalId = (
    JSON.parse(run(['signal', 'submit', 'signal.json', '--format', 'json'])) as {
      signal: { signal_id: string };
    }
  ).signal.signal_id;
  caseId = (
    JSON.parse(
      run([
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
      ]),
    ) as { case: { case_id: string } }
  ).case.case_id;
}

/** The product's own foreground server, and the one-time link it prints. */
async function serve(): Promise<{ url: string; origin: string; console: () => string }> {
  const child = spawn('node', [cli, 'studio', '--serve', '--actor', 'human:the-operator'], {
    cwd: project,
  });
  server = child;
  let printed = '';
  const url = await new Promise<string>((settle, fail) => {
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      printed += chunk;
      const match = /http:\/\/127\.0\.0\.1:\d+\/\?k=[0-9a-f]+/.exec(printed);
      if (match) settle(match[0]);
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => (printed += chunk));
    child.on('exit', (code) => fail(new Error(`the server exited ${code}: ${printed}`)));
    setTimeout(() => fail(new Error(`no link was printed: ${printed}`)), 20000);
  });
  return { url, origin: new URL(url).origin, console: () => printed };
}

function ledger(): string {
  return readFileSync(join(project, '.continuity/ledger/events.jsonl'), 'utf8');
}

test.beforeAll(() => {
  if (
    !existsSync(cli) ||
    !existsSync(resolve(workspaceRoot, 'apps/continuity/dist/studio.template.html'))
  ) {
    execFileSync('node', [resolve(workspaceRoot, 'apps/continuity/build.mjs')], {
      cwd: workspaceRoot,
      stdio: 'ignore',
    });
  }
});

test.beforeEach(() => buildProject());

test.afterEach(() => {
  server?.kill('SIGINT');
  server = null;
  rmSync(project, { recursive: true, force: true });
});

test('a person records the Decision that accepts a Case, from a browser', async ({ page }) => {
  const violations: string[] = [];
  page.on('pageerror', (error) => violations.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') violations.push(message.text());
  });

  const { url, origin, console: printed } = await serve();
  const before = ledger();

  // The bootstrap link, once. It redirects, and the token leaves the address bar.
  await page.goto(url);
  expect(page.url()).toBe(`${origin}/`);

  // Rule 10, amended: the page says which mode it is, and that nothing is live.
  await expect(page.getByRole('heading', { name: /Continuity Studio/ })).toBeVisible();
  const body = () => page.evaluate(() => document.body.textContent ?? '');
  expect(await body()).toContain(
    'the only thing that produces a newer page is a navigation you cause',
  );
  expect(await body()).toContain('thing awaits a person');

  // Rule 13: the control does not exist until a reason is chosen.
  const form = page.locator('form');
  await expect(form).toHaveCount(1);
  expect(await page.locator('button').count()).toBe(0);
  const radios = page.getByRole('radio');
  await expect(radios).toHaveCount(4);
  for (const radio of await radios.all()) await expect(radio).not.toBeChecked();

  // The target is on the screen when the choice is made: the id verbatim, the
  // outcome, and every completion condition with the Check that decides it.
  expect(await body()).toContain(caseId);
  expect(await body()).toContain('The declared outbox assertion passes with Proof.');
  expect(await body()).toContain(`The declared test "${TEST_NAME}" passes.`);
  expect(await body()).toContain('official.declared-test-passes');

  // Chosen with the keyboard, because every control on this page is reachable
  // with one.
  await radios.nth(2).focus();
  await page.keyboard.press('Space');
  await expect(radios.nth(2)).toBeChecked();

  const control = page.getByRole('button');
  await expect(control).toHaveText('Record this Decision');
  const label = (await control.textContent())?.toLowerCase() ?? '';
  for (const forbidden of ['approve', 'accept', 'confirm', 'ok', 'looks good', 'done']) {
    expect(label).not.toContain(forbidden);
  }

  await control.click();
  await page.waitForURL(`${origin}/`);

  // The receipt is the record, not a message: after the redirect the Case shows
  // accepted, with the Decision id the ledger now carries.
  const after = ledger();
  expect(after.startsWith(before)).toBe(true);
  expect(after).toContain('"kind":"case-acceptance"');
  const decisionId = /"decision_id":"(dec-[0-9a-f]+)","kind":"case-acceptance"/.exec(after)?.[1];
  expect(decisionId).toBeTruthy();
  expect(await body()).toContain(decisionId ?? 'no decision');
  expect(await body()).toContain('acceptance: accepted');
  // No control remains: the record no longer proposes the act.
  expect(await page.locator('form').count()).toBe(0);

  // The grant that was never asked for, and could not have been.
  expect(after).not.toContain(['publish', 'github'].join(':'));

  // The operator's own console said what was recorded, and named the Decision.
  expect(printed()).toContain('Recorded Decision');
  expect(printed()).toContain(caseId);

  // Nothing on the page reported a Content-Security-Policy violation or threw.
  expect(violations).toEqual([]);
});

test('the page fetches nothing: every request is a navigation a person caused', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() !== 'document')
      requests.push(`${request.resourceType()} ${request.url()}`);
  });

  const { url } = await serve();
  await page.goto(url);
  await expect(page.getByRole('region', { name: 'Cases' })).toBeVisible();

  // A pause long enough for a poller to have polled, if there were one.
  await page.waitForTimeout(1500);
  await expect(page.getByRole('region', { name: 'Cases' })).toBeVisible();

  expect(requests).toEqual([]);
});

test('rule 14: an act this surface cannot perform stays a printed line', async ({ page }) => {
  const { url, origin } = await serve();
  await page.goto(url);

  // Accept the Case, so the record's next act becomes one this surface may not
  // perform: starting a Run.
  await page.getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Record this Decision' }).click();
  await page.waitForURL(`${origin}/`);

  const body = await page.evaluate(() => document.body.textContent ?? '');
  expect(body).toContain(`continuity run start --case ${caseId}`);
  expect(body).toContain('records a judgment; it does not perform work');
  expect(body).toContain('does not authorise an effect outside this machine');
  expect(await page.locator('form').count()).toBe(0);
});

/**
 * **Rule 15**, on the surface that acts (ADR-0034 D-N, D-L).
 *
 * The semantics became real in increment 26, and that is deliberately **not**
 * what keeps a resume control off this page: what keeps it off is ADR-0033's own
 * cut, unchanged and with its own trigger — a resumed Run is a Run, and a Run is
 * work rather than a Decision. A future session reading "the semantics are real"
 * must not read it as permission, so the assertion is about the control and not
 * about the mechanism.
 */
test('rule 15: a continuation is a line to type, never a control on this page', async ({
  page,
}) => {
  const { url } = await serve();
  await page.goto(url);
  await expect(page.getByRole('region', { name: 'Runs' })).toBeVisible();

  // The one control this surface has records a Decision. Nothing here starts a
  // Run, and a continuation is a Run.
  for (const control of await page.locator('button, input[type=submit]').all()) {
    const label =
      ((await control.textContent()) ?? '') + ((await control.getAttribute('value')) ?? '');
    expect(label.toLowerCase()).not.toContain('resume');
    expect(label.toLowerCase()).not.toContain('continue');
  }
  const body = await page.evaluate(() => document.body.textContent ?? '');
  // And the word never appears over an act that would redo everything: where a
  // Run cannot be continued, the page prints the fresh-attempt line instead.
  if (body.includes('--resume')) {
    expect(body).toContain('It carries');
    expect(body).toContain('A fresh attempt is still available');
  }
});

test('a second browser is refused, and the refusal says to restart the command', async ({
  browser,
}) => {
  const { url, origin } = await serve();

  const first = await browser.newContext();
  const firstPage = await first.newPage();
  await firstPage.goto(url);
  await expect(firstPage.getByRole('region', { name: 'Cases' })).toBeVisible();

  // A second browser has neither the session nor an unspent link.
  const second = await browser.newContext();
  const secondPage = await second.newPage();
  await secondPage.goto(url);
  const refused = await secondPage.evaluate(() => document.body.textContent ?? '');
  expect(refused).toContain('has been used');
  expect(refused).toContain('restart');
  expect(await secondPage.locator('form').count()).toBe(0);

  // And a browser that never had the link at all is refused the page itself.
  await secondPage.goto(`${origin}/`);
  const plain = await secondPage.evaluate(() => document.body.textContent ?? '');
  expect(plain).toContain('has not opened this server’s link');
  expect(await secondPage.locator('form').count()).toBe(0);
  expect(plain).not.toContain(caseId);

  await first.close();
  await second.close();
});

test('the server writes no file, and dies with the command', async ({ page }) => {
  const { url, origin } = await serve();
  const before = ledger();
  await page.goto(url);
  await expect(page.getByRole('region', { name: 'Cases' })).toBeVisible();

  expect(ledger()).toBe(before);
  expect(existsSync(join(project, '.continuity/diagnostics/studio.html'))).toBe(false);

  const stopped = new Promise<number | null>((settle) => server?.on('exit', settle));
  server?.kill('SIGINT');
  expect(await stopped).toBe(0);
  server = null;

  // Nothing is listening afterwards: the page cannot be loaded again.
  const response = await page.goto(`${origin}/`).catch(() => null);
  expect(response).toBeNull();
});
