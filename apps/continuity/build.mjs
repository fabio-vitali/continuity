#!/usr/bin/env node
// Builds the single publishable artefact.
//
// The workspace packages are private and are bundled from source, so the
// published manifest declares no dependency at all — no `workspace:` specifier
// can survive into a consumer, and there is no intermediate `dist` for the
// packages that tests could go stale against.
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const appRoot = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = dirname(dirname(appRoot));

const source = (path) => join(workspaceRoot, path);

const outDir = join(appRoot, 'dist');
const schemasDir = join(appRoot, 'schemas');

await rm(outDir, { recursive: true, force: true });
await rm(schemasDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

const result = await build({
  entryPoints: [join(appRoot, 'src', 'main.ts')],
  outfile: join(outDir, 'continuity.js'),
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  banner: {
    // Some bundled dependencies are CommonJS and reach for `require` at load
    // time (OpenTelemetry's async-hooks context manager asks for
    // `node:async_hooks`). An ESM bundle has no `require`, so one is created
    // from this module's own URL.
    js: [
      '#!/usr/bin/env node',
      "import { createRequire as __continuityCreateRequire } from 'node:module';",
      'const require = __continuityCreateRequire(import.meta.url);',
    ].join('\n'),
  },
  legalComments: 'none',
  sourcemap: false,
  minify: false,
  metafile: true,
  alias: {
    '@continuity/contracts/runtime': source('packages/contracts/src/runtime/index.ts'),
    '@continuity/contracts': source('packages/contracts/src/index.ts'),
    '@continuity/core': source('packages/core/src/index.ts'),
    '@continuity/project': source('packages/project/src/index.ts'),
    '@continuity/runtime': source('packages/runtime/src/index.ts'),
    '@continuity/storage': source('packages/storage/src/index.ts'),
  },
});

// The canonical schemas are a public contract and ship with the package.
await cp(source('packages/contracts/schemas'), schemasDir, { recursive: true });

const bundled = Object.keys(result.metafile.outputs)[0];
const bytes = result.metafile.outputs[bundled].bytes;
console.log(`continuity build — ${(bytes / 1024).toFixed(0)} KiB bundled, schemas copied`);
