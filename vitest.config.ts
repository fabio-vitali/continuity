import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vitest/config';

// @ts-expect-error — the lane manifest is plain JavaScript and `tools/` is not
// typechecked. It is the one authority for which proof runs in which lane
// (ADR-0052 D-B); this config reads it rather than keeping a second copy.
import { LANES } from './tools/lanes/lanes.mjs';

const source = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Workspace packages are consumed from source: the CLI bundle is produced by
// esbuild straight from TypeScript, so there is no intermediate `dist` that
// tests could go stale against. Studio keeps its own config.
const alias = {
  // Each on its own subpath, aliased before the bare one so that a prefix
  // match cannot swallow it (ADR-0041 D-G, ADR-0064 D-4).
  '@continuity/contracts/studio-capability': source(
    './packages/contracts/src/studio-capability.ts',
  ),
  '@continuity/contracts/studio-surface-text': source(
    './packages/contracts/src/studio-surface-text.ts',
  ),
  '@continuity/contracts/runtime': source('./packages/contracts/src/runtime/index.ts'),
  '@continuity/contracts': source('./packages/contracts/src/index.ts'),
  '@continuity/core': source('./packages/core/src/index.ts'),
  '@continuity/project': source('./packages/project/src/index.ts'),
  '@continuity/runtime': source('./packages/runtime/src/index.ts'),
  '@continuity/storage': source('./packages/storage/src/index.ts'),
};

/**
 * One vitest project per verification lane that owns files here, named by the
 * lane's id. `pnpm lane:N-<id>` runs `vitest run --project <id>`, so a lane's
 * command executes exactly the files the manifest gives it and no others —
 * which is what makes "a failure in a lane is attributable to that lane alone"
 * a property of the configuration rather than a convention (ADR-0052 D-B).
 *
 * The manifest lists files one by one, never by a directory glob, so a new
 * proof cannot join a lane by accident; `tools/lanes/lane-assignment.test.ts`
 * fails when one belongs to two lanes or to none.
 */
const projects = (LANES as { id: string; include: readonly string[] }[])
  .filter((lane) => lane.include.length > 0)
  .map((lane) => ({
    resolve: { alias },
    test: {
      name: lane.id,
      root: fileURLToPath(new URL('.', import.meta.url)),
      include: [...lane.include],
    },
  }));

export default defineConfig({
  resolve: { alias },
  test: { projects },
});
