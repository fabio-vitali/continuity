#!/usr/bin/env node
// Bundles the conversion tool the same way the CLI is bundled: workspace
// packages from source, one runnable artifact, no intermediate dist to go
// stale against. The tool is never packed, never published, and never part
// of a consumer path — it is run by hand, twice, at the two conversions.
import { mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const toolRoot = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = dirname(dirname(toolRoot));

const source = (path) => join(workspaceRoot, path);
const outDir = join(toolRoot, 'dist');

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

await build({
  entryPoints: [join(toolRoot, 'main.ts')],
  outfile: join(outDir, 'convert-ledger.js'),
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  banner: { js: '#!/usr/bin/env node' },
  legalComments: 'none',
  sourcemap: false,
  minify: false,
  alias: {
    '@continuity/contracts/runtime': source('packages/contracts/src/runtime/index.ts'),
    '@continuity/contracts': source('packages/contracts/src/index.ts'),
    '@continuity/core': source('packages/core/src/index.ts'),
    '@continuity/storage': source('packages/storage/src/index.ts'),
  },
});

console.log('convert-ledger built — tools/convert-ledger/dist/convert-ledger.js');
