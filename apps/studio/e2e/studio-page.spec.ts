import { execFileSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * The Studio page, end to end, over **this repository's own `.continuity/`**
 * (ADR-0031 D-M).
 *
 * The binding rule: **no input to any Studio test is hand-authored.** The page
 * under test is produced here by running the product against the repository
 * that has been its own consumer since increment 2, and it is loaded over
 * `file://` because it is a file. The config carries no `webServer`, so a page
 * that needed one could not be tested at all — which is a structural check on
 * "self-contained" rather than an assertion about it.
 */

const here = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = resolve(here, '../../..');
const reviewScreenshots = resolve(workspaceRoot, 'docs/review/screenshots');
const artifact = resolve(workspaceRoot, '.continuity/diagnostics/studio.html');

/**
 * Screenshot capture is review output, not a behavioural assertion, and it stays
 * decoupled from the assertions exactly as it was before this increment: a
 * capture that misbehaves records an annotation and lets the test carry on.
 */
async function capture(
  page: Page,
  file: string,
  options: { fullPage?: boolean; of?: Locator } = {},
) {
  try {
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    // A screenshot named for a view must show that view. When one is named, the
    // element is captured directly rather than the viewport after a scroll —
    // the scroll reset that made the old captures deterministic also made three
    // of them pictures of the top of the page under three different names.
    if (options.of) {
      await options.of.screenshot({ path: resolve(reviewScreenshots, file) });
      return;
    }
    await page.evaluate(() => {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      window.scrollTo(0, 0);
    });
    await page.screenshot({
      path: resolve(reviewScreenshots, file),
      ...(options.fullPage === undefined ? {} : { fullPage: options.fullPage }),
    });
  } catch (error) {
    test.info().annotations.push({
      type: 'screenshot-not-captured',
      description: `${file}: ${(error as Error).message}`,
    });
  }
}

/** Ask the product for a page of its own records, then open the file it wrote. */
async function generateAndOpen(page: Page): Promise<string> {
  execFileSync('node', [resolve(workspaceRoot, 'apps/continuity/dist/continuity.js'), 'studio'], {
    cwd: workspaceRoot,
    stdio: 'ignore',
  });
  await page.goto(pathToFileURL(artifact).href);
  await page.addStyleTag({
    content: '*, *::before, *::after { scroll-behavior: auto !important; }',
  });
  return artifact;
}

test.beforeAll(async () => {
  await mkdir(reviewScreenshots, { recursive: true });
  // The page under test is the one this build produces, so the suite is
  // runnable on its own as well as after `pnpm build`.
  execFileSync('node', [resolve(workspaceRoot, 'apps/continuity/build.mjs')], {
    cwd: workspaceRoot,
    stdio: 'ignore',
  });
});

test('the record has a second reader: four views over this repository’s own ledger', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await generateAndOpen(page);

  // The page renders, from real records, with nothing thrown.
  await expect(page.getByRole('heading', { name: /Continuity Studio/ })).toBeVisible();
  expect(errors).toEqual([]);

  // Rule 10: it says what it is, and never reads as live.
  await expect(page.getByText('not a live view')).toBeVisible();
  await expect(page.getByText('records no Decision, starts no Run')).toBeVisible();

  // The four views, each a labelled region.
  for (const name of ['Cases', 'Runs', 'Signals', 'Project']) {
    await expect(page.getByRole('region', { name })).toBeVisible();
  }
  await capture(page, '01-studio-cases.png');

  // It names this repository's real ids — the same ones the CLI reports.
  const runs = JSON.parse(
    execFileSync(
      'node',
      [
        resolve(workspaceRoot, 'apps/continuity/dist/continuity.js'),
        'list',
        'runs',
        '--format',
        'json',
      ],
      { cwd: workspaceRoot, encoding: 'utf8' },
    ),
  ) as { run_id: string }[];
  expect(runs.length).toBeGreaterThan(0);
  const body = await page.evaluate(() => document.body.textContent ?? '');
  for (const run of runs) expect(body).toContain(run.run_id);
});

test('every view is keyboard reachable, and every status carries a word', async ({ page }) => {
  await generateAndOpen(page);

  // The skip link is the first focusable thing, and it is visible when focused.
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to the Cases view' });
  await expect(skip).toBeFocused();
  const outline = await skip.evaluate((element) => getComputedStyle(element).outlineStyle);
  expect(outline).not.toBe('none');

  // Every view is reachable by keyboard from the navigation.
  for (const name of ['Cases', 'Runs', 'Signals', 'Project']) {
    const link = page.getByRole('navigation', { name: 'Views' }).getByRole('link', { name });
    await link.focus();
    await expect(link).toBeFocused();
    await link.press('Enter');
    await expect(page.getByRole('region', { name })).toBeInViewport();
  }
  await capture(page, '02-studio-runs.png', {
    of: page.getByRole('region', { name: 'Runs' }).locator('article').first(),
  });

  // Rule 10: no state is distinguished by colour alone. Every chip on the page
  // carries a word — including the ones inside a closed disclosure, which is
  // why this reads text content rather than what happens to be on screen.
  const chips = await page.locator('.chip').allTextContents();
  expect(chips.length).toBeGreaterThan(0);
  for (const chip of chips) expect(chip.trim().length).toBeGreaterThan(0);

  // A disclosure opens with the keyboard and needs no JavaScript of its own.
  const disclosure = page.locator('details > summary').first();
  await disclosure.focus();
  await disclosure.press('Enter');
  await expect(page.locator('details[open]').first()).toBeVisible();
  await capture(page, '03-studio-run-detail.png', {
    of: page.locator('details[open]').first(),
  });
});

test('the page decides nothing, and prints what a person would type', async ({ page }) => {
  await generateAndOpen(page);

  // No control that could record anything, because there are no controls.
  expect(await page.locator('form').count()).toBe(0);
  expect(await page.locator('button').count()).toBe(0);
  expect(await page.locator('input, select, textarea').count()).toBe(0);

  // Rule 2: "verified" appears as a Check result and never as a bare claim.
  const body = await page.evaluate(() => document.body.textContent ?? '');
  expect(body).toContain('A Check result is the only thing on this page that says');

  // Rule 3: the recorded revision, never compared.
  expect(body).toContain('is not compared with the tree as it is now');
  expect(body).not.toContain('current tree differs');

  // Rule 12: every actor is qualified.
  expect(body).toContain('a display claim Continuity does not authenticate');

  // Rule 15: no control anywhere offers to continue a Run — this page has no
  // controls at all, and a continuation is work rather than a judgment.
  expect(body.toLowerCase()).not.toContain('resume this run');
  expect(await page.locator('button, input[type=submit]').count()).toBe(0);

  // Rule 18: the page separates the record from the authority, on a page
  // generated from this repository's own `.continuity/` (ADR-0037 D-E item 3).
  const projectRegion = page.getByRole('region', { name: 'Project' });
  const registerNote = await projectRegion.textContent();
  expect(registerNote).toContain('A deterministic fact and a bound command are different kinds');
  expect(registerNote).toContain('a record of a moment');
  expect(registerNote).toContain('it is the only thing that ever looks');
  // And it never turns that into a staleness claim.
  //
  // Scoped to this region on purpose, and the reason is the module's own: **the
  // rules constrain the page's own words, never a record it shows.** The
  // increment-29 Case's recorded intended outcome contains the words "out of
  // date" — inside the sentence saying no surface ever says them — and the ledger
  // is append-only, so it is there for good. A page that hid it would be lying
  // about the record. Rule 18 is about the surface that renders a Profile, and
  // this is that surface.
  expect(registerNote).not.toMatch(/stale|no longer valid|out of date|needs a rescan/i);

  await capture(page, '04-studio-project.png', {
    of: page.getByRole('region', { name: 'Project' }),
  });
});

test('the artifact is self-contained, and carries no machine path', async ({ page }) => {
  const file = await generateAndOpen(page);
  const html = await readFile(file, 'utf8');

  expect(html).not.toContain('<script src=');
  expect(html).not.toContain('src="/assets/');
  expect(html).not.toContain('href="/assets/');
  expect(html).not.toContain('<link rel=');
  expect(html).not.toMatch(/<img[^>]+src="(?!data:)/);
  // The needles are assembled from fragments on purpose, exactly as the boundary
  // guards assemble theirs: written out whole, this file would trip guard 9,
  // which bans a network reach anywhere under `apps/` — including in the test
  // that asserts there is none.
  for (const reach of [['fetch', '('].join(''), 'XMLHttp' + 'Request', 'Web' + 'Socket']) {
    expect(html).not.toContain(reach);
  }
  expect(html).not.toContain('<form');
  expect(html).not.toContain(workspaceRoot);

  // Nothing was requested while it rendered: it is a file, and it stays one.
  const requests: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('file://')) requests.push(request.url());
  });
  await page.reload();
  await expect(page.getByRole('region', { name: 'Cases' })).toBeVisible();
  expect(requests).toEqual([]);

  await capture(page, '05-studio-signals.png', {
    of: page.getByRole('region', { name: 'Signals' }).locator('article').first(),
  });
});
