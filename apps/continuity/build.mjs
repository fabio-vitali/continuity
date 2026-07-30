#!/usr/bin/env node
// Builds the single publishable artefact.
//
// The workspace packages are private and are bundled from source, so the
// published manifest declares no dependency at all — no `workspace:` specifier
// can survive into a consumer, and there is no intermediate `dist` for the
// packages that tests could go stale against.
//
// From increment 23 it also produces the **page template** `continuity studio`
// writes (ADR-0031 D-C): Studio is built with Vite, and its single script and
// single stylesheet are inlined into one self-contained HTML file with a
// placeholder where the snapshot goes. The template ships beside the bundle in
// `dist/`, which is what the published `files` list already carries.
import { spawnSync } from 'node:child_process';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const appRoot = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = dirname(dirname(appRoot));

const source = (path) => join(workspaceRoot, path);

const outDir = join(appRoot, 'dist');
const schemasDir = join(appRoot, 'schemas');

// `--skip-studio` exists for one caller: Studio's own development server, which
// needs the CLI in order to ask the product for real records, and must not
// rebuild the thing it is serving.
const skipStudio = process.argv.includes('--skip-studio');

// `--skip-studio` must leave the page template where it is: it exists so that
// Studio's own development server can build the CLI in order to ask the product
// for real records, and a build that deleted the page would leave the working
// tree with a CLI that refuses to write one.
if (skipStudio) {
  await rm(join(outDir, 'continuity.js'), { force: true });
} else {
  await rm(outDir, { recursive: true, force: true });
}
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
    '@continuity/contracts/studio-capability': source(
      'packages/contracts/src/studio-capability.ts',
    ),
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

let templateNote = 'studio template skipped';
if (!skipStudio) {
  const templateBytes = await buildStudioTemplate();
  templateNote = `studio page template ${(templateBytes / 1024).toFixed(0)} KiB`;
}

console.log(
  `continuity build — ${(bytes / 1024).toFixed(0)} KiB bundled, schemas copied, ${templateNote}`,
);

/**
 * Build Studio and inline its output into one self-contained template.
 *
 * Every reference a browser could follow is refused here rather than asserted
 * later: exactly one script and at most one stylesheet must be emitted, and
 * anything else fails the build. That is what makes "no `<script src=`, no
 * stylesheet `href=`, no external anything" a property of how the page is
 * produced.
 */
async function buildStudioTemplate() {
  const studioOut = join(workspaceRoot, 'dist', 'apps', 'studio');
  const vite = spawnSync(
    'node',
    [
      join(workspaceRoot, 'node_modules', 'vite', 'bin', 'vite.js'),
      'build',
      '--config',
      join(workspaceRoot, 'apps', 'studio', 'vite.config.ts'),
      '--logLevel',
      'warn',
    ],
    { cwd: workspaceRoot, stdio: 'inherit' },
  );
  if (vite.status !== 0) throw new Error('Studio did not build, so no page template was produced.');

  const assets = await readdir(join(studioOut, 'assets'));
  const scripts = assets.filter((name) => name.endsWith('.js'));
  const styles = assets.filter((name) => name.endsWith('.css'));
  if (scripts.length !== 1) {
    throw new Error(
      `The page must inline exactly one script; Studio emitted ${scripts.length}. A second chunk ` +
        'would mean a reference the artifact cannot carry.',
    );
  }
  if (styles.length > 1) {
    throw new Error(
      `The page must inline at most one stylesheet; Studio emitted ${styles.length}.`,
    );
  }

  let html = await readFile(join(studioOut, 'index.html'), 'utf8');
  const script = await readFile(join(studioOut, 'assets', scripts[0]), 'utf8');
  // Both replacements go through a **function**, never a replacement string:
  // `$&` and its siblings are substitution patterns in a string replacement,
  // and minified JavaScript is full of them. The first version of this build
  // used a string and spliced the matched `<script src=…>` tag back into the
  // middle of React — which is exactly the class of defect the CLI's own
  // escaping guard was written for, found on the other side of the same seam.
  html = html.replace(
    new RegExp(`<script[^>]*src="[^"]*${escapeForRegExp(scripts[0])}"[^>]*></script>`),
    () => `<script type="module">${escapeForScriptElement(script)}</script>`,
  );
  if (styles.length === 1) {
    const style = await readFile(join(studioOut, 'assets', styles[0]), 'utf8');
    html = html.replace(
      new RegExp(`<link[^>]*href="[^"]*${escapeForRegExp(styles[0])}"[^>]*>`),
      () => `<style>${style}</style>`,
    );
  }

  for (const forbidden of ['src="/assets/', 'href="/assets/', '<script src=', '<link rel=']) {
    if (html.includes(forbidden)) {
      throw new Error(`The page template still carries an external reference: ${forbidden}`);
    }
  }
  for (const placeholder of ['__CONTINUITY_SNAPSHOT__', '__CONTINUITY_SURFACE__']) {
    if (!html.includes(placeholder)) {
      throw new Error(`The page template lost its ${placeholder} placeholder.`);
    }
  }

  await writeFile(join(outDir, 'studio.template.html'), html, 'utf8');
  return Buffer.byteLength(html, 'utf8');
}

function escapeForRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * `</script` inside inlined JavaScript would end the element that carries it.
 * The replacement is valid everywhere the sequence can legitimately appear in
 * JavaScript — inside a string, a template literal, a regular expression, or a
 * comment — and the CLI applies the same discipline to the JSON payload.
 */
function escapeForScriptElement(js) {
  return js.replaceAll('</script', '<\\/script');
}
