import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, test, type Page } from '@playwright/test';

// Resolved from this file, not from `process.cwd()`: the working directory depends
// on how the task is invoked, and a cwd-relative path silently writes a second,
// diverging screenshot set.
const reviewScreenshots = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../docs/review/screenshots',
);

/**
 * Screenshot capture is review output, not a behavioural assertion, and it is
 * decoupled here so that it cannot fail the verification chain. The same
 * scroll-position poll failed transiently once per increment for three
 * increments (ADR-0011 dev. 9, ADR-0012 dev. 11), each time turning a green
 * product into a red chain over a PNG.
 *
 * Two changes end that. The scroll is made deterministic rather than waited
 * for — smooth scrolling is disabled once at page load, and the reset is
 * written through the document, the body, and the window — and a capture that
 * still misbehaves records an annotation and lets the test carry on. The
 * assertions above and below every call still hold; only the picture is
 * optional.
 */
async function capture(page: Page, file: string, options: { fullPage?: boolean } = {}) {
  try {
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      window.scrollTo(0, 0);
    });
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 5_000 }).toBe(0);
    await page.screenshot({ path: resolve(reviewScreenshots, file), ...options });
  } catch (error) {
    test.info().annotations.push({
      type: 'screenshot-not-captured',
      description: `${file}: ${(error as Error).message}`,
    });
  }
}

test('Tiny Orders Signal-to-Run guided replay and explanation', async ({ page }) => {
  await mkdir(reviewScreenshots, { recursive: true });
  await page.goto('/');
  // Smooth scrolling is what made the capture's scroll reset racy.
  await page.addStyleTag({
    content: '*, *::before, *::after { scroll-behavior: auto !important; }',
  });

  await expect(page.getByText('Guided fixture replay')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Good morning, Fabio' })).toBeVisible();
  await expect(page.getByText('Execution plan')).toBeVisible();
  await expect(page.getByText('Derived Run total')).toBeVisible();
  await capture(page, '01-now.png', { fullPage: true });

  await page
    .getByRole('navigation', { name: 'Primary views' })
    .getByRole('button', { name: /Inbox/ })
    .click();
  await page.getByRole('button', { name: 'Review Signal' }).click();
  await page.getByRole('button', { name: 'Deduplicate 2 matches' }).click();
  await page.getByRole('button', { name: 'Accept as Case' }).click();
  await expect(page.getByText('DEC-CASE-42 recorded', { exact: true })).toBeVisible();
  await capture(page, '02-inbox-case-accepted.png', { fullPage: true });

  await page.getByRole('button', { name: 'Open CASE-42' }).click();
  await page.getByRole('button', { name: 'Review Decision' }).click();
  await page.getByRole('button', { name: 'Approve & start Run' }).click();
  await expect(page.getByText('Running').first()).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Paused').first()).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.getByRole('button', { name: 'Interrupt' }).click();
  await expect(page.getByText('Interrupted').first()).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();

  await page.getByRole('button', { name: 'Inspect previous terminal Run' }).click();
  const inspector = page.getByRole('dialog', { name: /Restore checkout confirmation flow/ });
  await expect(inspector).toBeVisible();
  await expect(
    inspector.getByText('EVID-CMD-02').or(inspector.getByText('Bounded E2E stderr')),
  ).toBeVisible();
  await expect(inspector.getByText('Per-step execution')).toBeVisible();
  await expect(inspector.getByText('Composed context').first()).toBeVisible();
  await expect(inspector.getByText('Haiku 4.5').first()).toBeVisible();
  await capture(page, '03-run-inspector.png');

  await page.getByRole('combobox', { name: 'Presentation verbosity' }).selectOption('diagnostic');
  await inspector.getByRole('button', { name: /Structured records/ }).click();
  await expect(inspector.getByText('policy_basis')).toBeVisible();
  await capture(page, '04-run-structured-records.png');

  await inspector.getByRole('button', { name: 'Preview diagnostic bundle' }).click();
  const bundle = page.getByRole('dialog', { name: 'Diagnostic bundle' });
  await expect(bundle.getByText('fixture · no real export')).toBeVisible();
  await expect(bundle.getByText('Payload bound')).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1080 });
  await page.waitForTimeout(250);
  await capture(page, '05-diagnostic-bundle.png');
  await bundle.getByRole('button', { name: 'Close preview' }).click();
  await page.setViewportSize({ width: 1440, height: 960 });
  await inspector.getByRole('button', { name: 'Close Run Inspector' }).click();

  await page
    .getByRole('navigation', { name: 'Primary views' })
    .getByRole('button', { name: /Project/ })
    .click();
  await page.getByRole('button', { name: 'Rescan Project' }).click();
  await expect(page.getByText(/Fixture rescan complete/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Project areas' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Area guidance packs' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Promotion proposals' })).toBeVisible();
  await capture(page, '06-project-profile-diff.png', { fullPage: true });

  await page
    .getByRole('navigation', { name: 'Primary views' })
    .getByRole('button', { name: /Automations/ })
    .click();
  await page.getByRole('button', { name: 'Run Checkout Check' }).click();
  await expect(page.getByText(/proposed feedback SIG-1048/)).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Model Catalog' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Context Packs/ })).toBeVisible();
});
