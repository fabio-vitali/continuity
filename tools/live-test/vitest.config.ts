import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vitest/config';

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * The opt-in live test's own configuration. Its include pattern matches
 * `*.livetest.ts` and nothing else, and the root configuration's include
 * matches only `*.test.ts` — so `pnpm test`, `pnpm test:tap`, and `pnpm
 * verify` can never pick the live test up, and `pnpm test:live` picks up
 * nothing hermetic. The two sets are disjoint by construction.
 */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: {
    alias: {
      '@continuity/contracts/runtime': source('../../packages/contracts/src/runtime/index.ts'),
      '@continuity/contracts': source('../../packages/contracts/src/index.ts'),
      '@continuity/core': source('../../packages/core/src/index.ts'),
      '@continuity/project': source('../../packages/project/src/index.ts'),
      '@continuity/runtime': source('../../packages/runtime/src/index.ts'),
      '@continuity/storage': source('../../packages/storage/src/index.ts'),
    },
  },
  test: {
    include: ['*.livetest.ts'],
    testTimeout: 300000,
  },
});
