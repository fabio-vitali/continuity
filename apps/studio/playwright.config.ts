import { defineConfig, devices } from '@playwright/test';

/**
 * The end-to-end suite loads the artifact over `file://` (ADR-0031 D-M).
 *
 * **There is no `webServer`, and its absence is a structural check rather than
 * a claim**: if the page needed a server to be tested, it would not be
 * self-contained, and the suite would fail to load it at all. That is the
 * cheapest possible proof of the increment's central sentence — Studio serves
 * nothing and opens no socket.
 *
 * `baseURL` is gone with it: every test resolves the artifact's own path.
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: '../../test-results/studio',
  // Every test reads the same artifact — one file the product wrote — so they
  // run one at a time. Parallel workers would each regenerate it underneath the
  // others, which is a race about a file rather than about the product.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { outputFolder: '../../playwright-report/studio', open: 'never' }]],
  use: {
    colorScheme: 'dark',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 960 },
      },
    },
  ],
});
