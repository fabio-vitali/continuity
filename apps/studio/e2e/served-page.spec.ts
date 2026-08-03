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

  // The navigation survives the Post/Redirect/Get: every view still has its
  // anchor, and every anchor still resolves to the region it names (the owner's
  // ask of 2026-08-02, ADR-0056 D-E — a link that worked before the post must
  // still work after it). The fragment itself is never sent to a server and is
  // not preserved by the redirect; what must survive is the link.
  const nav = page.getByRole('navigation', { name: 'Views' });
  for (const name of ['Cases', 'Runs', 'Signals', 'Project']) {
    const link = nav.getByRole('link', { name });
    await link.focus();
    await link.press('Enter');
    await expect(page.getByRole('region', { name })).toBeInViewport();
  }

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

test('rule 14: a first Run whose Procedure no committed proposal named stays a printed line', async ({
  page,
}) => {
  const { url, origin } = await serve();
  await page.goto(url);

  // Accept the Case. This one was opened with the flag form, so its record
  // names no intended Procedure and the line that would start a first Run
  // stays a template (amended in increment 34, when Run start entered on its
  // fired trigger; and again in increment 37, when a Case's own committed
  // proposal became able to name the Procedure its first Run should use —
  // this Case names none, which is the state rule 14 still keeps printed).
  await page.getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Record this Decision' }).click();
  await page.waitForURL(`${origin}/`);

  const body = await page.evaluate(() => document.body.textContent ?? '');
  expect(body).toContain(`continuity run start --case ${caseId}`);
  expect(body).toContain('A Run is started from this page only where the record proposes');
  expect(body).toContain('Starting a Run names a Procedure');
  expect(await page.locator('form').count()).toBe(0);
});

/**
 * The seventh act, in a real browser (ADR-0057 D-C): the record proposes the
 * complete fresh-attempt line, one control starts it in the serving process,
 * the 303 lands when `run.started` is durable, and a later page load — a
 * navigation the person causes — shows the record as it is.
 */
test('the fresh attempt the record proposes is started from the page, and the Run completes here', async ({
  page,
}) => {
  // The first Run measures the declared test failing, so the Case stays open
  // and the record proposes a fresh attempt; the project then fixes the test.
  const testFile = join(project, 'src', 'outbox.test.ts');
  const passing = readFileSync(testFile, 'utf8');
  writeFileSync(
    testFile,
    readFileSync(
      join(fixture, 'scenarios', 'skipped-declared-test', 'src', 'outbox.test.ts'),
      'utf8',
    ),
  );
  run(['case', 'accept', caseId, '--reason', 'outcome-agreed']);
  try {
    run(['run', 'start', '--case', caseId, '--procedure', 'official.verify-declared-test@1.0.0']);
  } catch {
    // Exit 1: the declared Check failed, which is the point — the Case is open.
  }
  writeFileSync(testFile, passing);

  const { url, origin } = await serve();
  await page.goto(url);

  await page.getByRole('button', { name: 'Start this Run' }).first().click();
  await page.waitForURL(`${origin}/`);

  // The receipt is the record, and there are no live updates: the person
  // refreshes, and each load is a fresh snapshot. Poll by navigation, bounded.
  await expect
    .poll(
      async () => {
        await page.goto(`${origin}/`);
        return page.evaluate(() => document.body.textContent ?? '');
      },
      { timeout: 60_000, intervals: [1000] },
    )
    .toContain('attempt 2');
  await expect
    .poll(
      async () => {
        await page.goto(`${origin}/`);
        return page.evaluate(() => document.body.textContent ?? '');
      },
      { timeout: 60_000, intervals: [1000] },
    )
    .toContain('lifecycle: completed');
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

/**
 * **Increment 32's acts, in a real browser** (ADR-0055 D-C, D-D): a committed
 * Brief accepted from the served page, and a committed Case proposal opened
 * from it, pairing the proposal with a Signal chosen from the record's own
 * open Signals — both driven with the keyboard, in a temporary project the
 * runtime produced, never against this repository's `.continuity/`.
 */
test('a person accepts a committed Brief, opens a committed Case proposal, and starts the first Run it names', async ({
  page,
}) => {
  // The consumer commits a Brief and a Case proposal, and a second ask arrives
  // that no Case answers — the record now proposes three acts.
  const briefDir = join(project, '.continuity/briefs');
  const casesDir = join(project, '.continuity/cases');
  execFileSync('mkdir', ['-p', briefDir, casesDir]);
  writeFileSync(
    join(briefDir, 'project.fix-the-outbox.1.0.0.brief.md'),
    'Fix the failing outbox test without changing the declared suite.\n',
    'utf8',
  );
  writeFileSync(
    join(casesDir, 'verify-outbox-again.case.json'),
    JSON.stringify(
      {
        title: 'Verify the outbox dispatches once, again',
        intended_outcome: 'The declared outbox assertion passes with Proof, again.',
        // The Procedure this Case's author means its first Run to use
        // (ADR-0060 D-B). It travels in the reviewed file, beside the intended
        // outcome, and the page never originates it.
        intended_procedure: {
          procedure_id: 'official.verify-declared-test',
          version: '1.0.0',
        },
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
    ),
    'utf8',
  );
  writeFileSync(
    join(project, 'second-signal.json'),
    JSON.stringify({
      ...SIGNAL,
      id: 'SIG-E2E-32',
      data: { ...SIGNAL.data, fingerprint: 'served-e2e:test.regressed:again' },
    }),
    'utf8',
  );
  const openSignalId = (
    JSON.parse(run(['signal', 'submit', 'second-signal.json', '--format', 'json'])) as {
      signal: { signal_id: string };
    }
  ).signal.signal_id;

  const { url, origin, console: printed } = await serve();
  const before = ledger();
  await page.goto(url);
  const body = () => page.evaluate(() => document.body.textContent ?? '');

  // The Brief's own bytes are on the screen when the choice is made (D-E).
  expect(await body()).toContain(
    'Fix the failing outbox test without changing the declared suite.',
  );

  // The Brief acceptance, with the keyboard: a reason chosen with none
  // pre-selected, then a control that reads exactly the recording label.
  const briefForm = page.locator('form[action="/decision/brief-acceptance"]');
  await expect(briefForm).toHaveCount(1);
  expect(await briefForm.locator('button').count()).toBe(0);
  const reasons = briefForm.getByRole('radio');
  await expect(reasons).toHaveCount(4);
  await reasons.first().focus();
  await page.keyboard.press('Space');
  const briefControl = briefForm.getByRole('button');
  await expect(briefControl).toHaveText('Record this Decision');
  await briefControl.focus();
  // The keyboard submits; the wait is for the POST itself, because the page is
  // already at `/` and a URL wait would resolve before the act lands.
  await Promise.all([
    page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/decision/brief-acceptance',
    ),
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/' && response.request().method() === 'GET',
    ),
    page.keyboard.press('Enter'),
  ]);
  await page.waitForURL(`${origin}/`);
  await page.waitForLoadState();

  const afterBrief = ledger();
  expect(afterBrief.startsWith(before)).toBe(true);
  expect(afterBrief).toContain('"kind":"brief-acceptance"');
  expect(afterBrief).toContain('"brief.accepted"');
  expect(printed()).toContain('Brief project.fix-the-outbox@1.0.0 accepted');
  // The record no longer proposes it, so the control is gone. A web-first
  // assertion, because the redirected document may still be swapping in.
  await expect(page.locator('form[action="/decision/brief-acceptance"]')).toHaveCount(0);

  // The Case opening, with the keyboard: the Signal chosen from the record's
  // own open Signals — never typed — and a control that names the write.
  const openingForm = page.locator('form[action="/case/opening"]');
  await expect(openingForm).toHaveCount(1);
  const signals = openingForm.getByRole('radio');
  await expect(signals).toHaveCount(1);
  await expect(signals.first()).not.toBeChecked();
  expect(await body()).toContain(openSignalId);
  await signals.first().focus();
  await page.keyboard.press('Space');
  const openControl = openingForm.getByRole('button');
  await expect(openControl).toHaveText('Open this Case');
  await openControl.focus();
  await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === '/case/opening'),
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/' && response.request().method() === 'GET',
    ),
    page.keyboard.press('Enter'),
  ]);
  await page.waitForURL(`${origin}/`);
  await page.waitForLoadState();

  const afterOpen = ledger();
  expect(afterOpen.startsWith(afterBrief)).toBe(true);
  const openedTransition = afterOpen.slice(afterBrief.length);
  expect(openedTransition).toContain('"case.opened"');
  // Opening is authorship, not acceptance: no Decision entered the ledger.
  expect(openedTransition).not.toContain('"decision.recorded"');
  expect(printed()).toContain('Opened Case');
  expect(printed()).toContain('No Decision was recorded');

  // The opened Case immediately proposes its own acceptance, like every other.
  await expect(page.locator('body')).toContainText('Verify the outbox dispatches once, again');
  const acceptForm = page.locator('form[action="/decision/case-acceptance"]').first();
  await expect(acceptForm).toBeVisible();

  // **Increment 37's own act, in a real browser** (ADR-0060 D-F): the Procedure
  // the proposal named is on the screen, whole, at the moment the acceptance is
  // recorded — its steps included, inside the same disclosure the form opens.
  const shown = await body();
  expect(shown).toContain('official.verify-declared-test@1.0.0');
  expect(shown).toContain('The intended Procedure’s own steps, whole');
  expect(shown).toContain('an intention its author wrote down');

  const caseReasons = acceptForm.getByRole('radio');
  await caseReasons.first().focus();
  await page.keyboard.press('Space');
  const acceptControl = acceptForm.getByRole('button');
  await expect(acceptControl).toHaveText('Record this Decision');
  await acceptControl.focus();
  await Promise.all([
    page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/decision/case-acceptance',
    ),
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/' && response.request().method() === 'GET',
    ),
    page.keyboard.press('Enter'),
  ]);
  await page.waitForURL(`${origin}/`);
  await page.waitForLoadState();

  // **The proof**: after the acceptance the record proposes the FIRST Run whole,
  // so the page shows a control rather than a template — the state ADR-0057 D-C
  // bounded, reached by satisfying the bound rather than excepting it.
  const startForm = page.locator('form[action="/run/start"]').first();
  await expect(startForm).toBeVisible();
  await expect(startForm.getByRole('button')).toHaveText('Start this Run');
  await expect(startForm.locator('input[name="procedure_ref"]')).toHaveValue(
    'official.verify-declared-test@1.0.0',
  );

  const afterAccept = ledger();
  await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === '/run/start'),
    startForm.getByRole('button').click(),
  ]);
  await page.waitForURL(`${origin}/`);

  const afterStart = ledger();
  expect(afterStart.startsWith(afterAccept)).toBe(true);
  expect(afterStart.slice(afterAccept.length)).toContain('"run.started"');
  expect(printed()).toContain('Started Run');
});

/**
 * **Increment 33's act, in a real browser** (ADR-0056 D-B): a committed Signal
 * envelope recorded from the served page, driven with the keyboard, in a
 * temporary project the runtime produced — never against this repository's
 * `.continuity/`. Recording a Signal records no Decision, and the assertion
 * reads that off the ledger rather than off a message.
 */
test('a person records a committed Signal envelope, from a browser, with the keyboard', async ({
  page,
}) => {
  // The consumer commits an ask as an envelope file, beside the Case
  // proposals: the exact shape `continuity signal submit <file>` reads.
  const signalsDir = join(project, '.continuity/signals');
  execFileSync('mkdir', ['-p', signalsDir]);
  writeFileSync(
    join(signalsDir, 'retry-ask.signal.json'),
    JSON.stringify(
      {
        ...SIGNAL,
        id: 'SIG-E2E-33',
        subject: 'orders retry',
        data: {
          ...SIGNAL.data,
          summary: 'The retry behaviour needs a verified Case.',
          fingerprint: 'served-e2e:test.regressed:retry',
        },
      },
      null,
      2,
    ),
    'utf8',
  );

  const { url, origin, console: printed } = await serve();
  const before = ledger();
  await page.goto(url);
  const body = () => page.evaluate(() => document.body.textContent ?? '');

  // The envelope is on the screen whole when the choice is made: summary,
  // fingerprint, and where it is committed.
  expect(await body()).toContain('Committed Signal envelope awaiting recording');
  expect(await body()).toContain('The retry behaviour needs a verified Case.');
  expect(await body()).toContain('served-e2e:test.regressed:retry');
  expect(await body()).toContain('.continuity/signals/retry-ask.signal.json');

  // The control exists plainly — the committed file is the act's whole input —
  // and it reads exactly the write it performs (rule 13, amended).
  const form = page.locator('form[action="/signal/recording"]');
  await expect(form).toHaveCount(1);
  const control = form.getByRole('button');
  await expect(control).toHaveText('Record this Signal');

  // Driven with the keyboard, because every control on this page is reachable
  // with one.
  await control.focus();
  await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === '/signal/recording'),
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/' && response.request().method() === 'GET',
    ),
    page.keyboard.press('Enter'),
  ]);
  await page.waitForURL(`${origin}/`);
  await page.waitForLoadState();

  // The receipt is the record: one signal.captured, no Decision, no authority.
  const after = ledger();
  expect(after.startsWith(before)).toBe(true);
  const recorded = after.slice(before.length);
  expect(recorded).toContain('"signal.captured"');
  expect(recorded).toContain('served-e2e:test.regressed:retry');
  expect(recorded).not.toContain('"decision.recorded"');
  expect(recorded).toContain('"mutation_authority":false');
  expect(printed()).toContain('Recorded Signal');
  expect(printed()).toContain('No Decision was recorded');

  // The recorded ask stops being proposed, and the Signal is on the page as
  // an ask with no authority — one of the record's own open Signals now.
  await expect(page.locator('form[action="/signal/recording"]')).toHaveCount(0);
  expect(await body()).not.toContain('Committed Signal envelope awaiting recording');
  expect(await body()).toContain('The retry behaviour needs a verified Case.');
});
