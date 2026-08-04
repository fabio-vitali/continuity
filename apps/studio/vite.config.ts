import { execFileSync } from 'node:child_process';
import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vitest/config';

const workspaceRoot = fileURLToPath(new URL('../..', import.meta.url));
const source = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * `pnpm dev` renders **real records** (ADR-0031 D-M). No input to any Studio
 * surface is hand-authored — not in a test, and not in the development server
 * either, because a hand-authored dev snapshot is exactly the fixture model
 * this increment retired, wearing a different name.
 *
 * So the dev server asks the product: it builds the CLI (without rebuilding
 * Studio, which is what is being served) and runs `continuity studio --format
 * json` against this repository, which has been its own consumer since
 * increment 2.
 */
function realRecordsInDevelopment(): Plugin {
  return {
    name: 'continuity-real-records',
    apply: 'serve',
    transformIndexHtml(html) {
      execFileSync('node', [source('../continuity/build.mjs'), '--skip-studio'], {
        cwd: workspaceRoot,
        stdio: 'ignore',
      });
      const snapshot = execFileSync(
        'node',
        [
          source('../continuity/dist/continuity.js'),
          'studio',
          '--format',
          'json',
          '--project',
          workspaceRoot,
        ],
        { cwd: workspaceRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
      );
      // `pnpm dev` is file mode: it renders real records and offers no control,
      // because the development server is Vite's and not the product's. The
      // served surface is exercised by the end-to-end suite and by consumer
      // scenario r, both against the real server.
      const surface = JSON.stringify({
        mode: 'file',
        mode_note:
          'This page is Studio’s development server rendering this repository’s own real ' +
          'records. It is not the product’s served mode: nothing here records anything, and ' +
          'the line a person would type is printed for them.',
      });
      return html
        .replace('__CONTINUITY_SNAPSHOT__', () => snapshot.replaceAll('<', '\\u003c'))
        .replace('__CONTINUITY_SURFACE__', () => surface.replaceAll('<', '\\u003c'));
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react(), realRecordsInDevelopment()],
  resolve: {
    alias: {
      // The **values** the bundle imports from a package, each at its own
      // subpath so that nothing else in `@continuity/contracts` is pulled in
      // with it: the capability sentence the page and the CLI banner both
      // state (ADR-0041 D-G), and the page's own sentences (ADR-0064 D-4).
      // Neither module imports anything, so the bundle gains strings and not a
      // module graph — and neither is `@continuity/contracts/runtime`, whose
      // forbidden-claim vocabulary a page that shipped it would match.
      '@continuity/contracts/studio-capability': source(
        '../../packages/contracts/src/studio-capability.ts',
      ),
      '@continuity/contracts/studio-surface-text': source(
        '../../packages/contracts/src/studio-surface-text.ts',
      ),
      '@continuity/contracts/runtime': source('../../packages/contracts/src/runtime/index.ts'),
      '@continuity/contracts': source('../../packages/contracts/src/index.ts'),
      // The component tests build their inputs with the real engine, and they
      // live outside `src/` so that guard 15's claim about the bundle stays a
      // claim about the bundle (ADR-0031 D-M).
      '@continuity/core/test-doubles': source('../../packages/core/src/test-doubles.ts'),
      '@continuity/core': source('../../packages/core/src/index.ts'),
    },
  },
  build: {
    outDir: fileURLToPath(new URL('../../dist/apps/studio', import.meta.url)),
    emptyOutDir: true,
    // The artifact inlines the output, so it must be **one** script and at most
    // one stylesheet. The build fails rather than silently emitting a page with
    // a reference the artifact cannot carry.
    rollupOptions: { output: { codeSplitting: false } },
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    modulePreload: { polyfill: false },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'test-support/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test-setup.ts'],
  },
});
