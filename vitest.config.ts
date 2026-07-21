import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vitest/config';

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Workspace packages are consumed from source: the CLI bundle is produced by
// esbuild straight from TypeScript, so there is no intermediate `dist` that
// tests could go stale against. Studio keeps its own config.
export default defineConfig({
  resolve: {
    alias: {
      '@continuity/contracts/runtime': source('./packages/contracts/src/runtime/index.ts'),
      '@continuity/contracts': source('./packages/contracts/src/index.ts'),
      '@continuity/core': source('./packages/core/src/index.ts'),
      '@continuity/project': source('./packages/project/src/index.ts'),
      '@continuity/runtime': source('./packages/runtime/src/index.ts'),
      '@continuity/storage': source('./packages/storage/src/index.ts'),
    },
  },
  test: {
    include: ['{packages,apps,tools}/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/e2e/**', 'apps/studio/**'],
  },
});
