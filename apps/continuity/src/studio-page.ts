import { mkdir, open, readFile, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { StudioSurface } from '@continuity/contracts/runtime';
import { PersistenceError, UsageError } from '@continuity/core';

/**
 * The page the product writes (ADR-0031 D-C).
 *
 * `continuity studio` produces a **self-contained HTML file** — every byte of
 * markup, style, script and data inlined, no external reference of any kind —
 * and a person opens it over `file://`. There is no server, no socket, and no
 * network reach: a read-only socket and a read-only file answer identical
 * questions, and only one of them creates a path an attacker did not have.
 *
 * The template is produced at build time by `apps/continuity/build.mjs`, which
 * inlines Studio's single script and single stylesheet, and it ships beside the
 * bundle in `dist/`. Assembling the page is a **pure function** of the template
 * and the snapshot, which is what lets the escaping trap below be tested
 * without a build.
 */

export const SNAPSHOT_PLACEHOLDER = '__CONTINUITY_SNAPSHOT__';

/**
 * Where the transport document goes (ADR-0033 D-O). It is a **second** element,
 * not a field on the snapshot, for two reasons: the CSRF token is transport and
 * must never reach a payload `--format json` prints, and keeping the two apart
 * leaves the snapshot **byte-identical in both modes**, so "one payload, two
 * renderings" stays literally true after the page learned to act.
 */
export const SURFACE_PLACEHOLDER = '__CONTINUITY_SURFACE__';

/**
 * Rule 10, amended (ADR-0033 D-K): the page says **which mode** it is. Nothing
 * may read as live in either, and the served page states that the only thing
 * that produces a newer one is a navigation the person caused.
 */
export const FILE_SURFACE: StudioSurface = {
  mode: 'file',
  mode_note:
    'This page is a file Continuity wrote at the moment named above. Nothing is listening, ' +
    'nothing is served, and no socket was opened to produce it. It records nothing: where the ' +
    'record shows something awaiting a person, the line they would type is printed for them.',
};

export const SERVED_MODE_NOTE =
  'This page was produced by a server Continuity is running in a terminal you can see, from the ' +
  'record as it read it at the moment named above. Nothing here is live: no updates arrive, and ' +
  'the only thing that produces a newer page is a navigation you cause. The server ends when that ' +
  'command ends.';

/**
 * Assemble the page. Pure, and deliberately so.
 *
 * **The escaping trap, handled rather than discovered:** the snapshot is inlined
 * into a `<script>` element, and a `</script` sequence inside any recorded
 * string — a Case title, a step's bounded output, a Check's name — would end
 * that element early and leave the rest of the record loose in the document. The
 * transport document goes through the same escape, because a refusal quotes what
 * a request said.
 * Escaping every less-than sign as its `\u003c` JSON escape closes it: the
 * escape is valid JSON, `JSON.parse` returns exactly the same value, and no raw
 * `<` survives to start a tag.
 *
 * The replacement is applied through a function, not a string, because
 * `String.prototype.replace` treats `$&` and friends in a string replacement as
 * substitution patterns — and a record may legitimately contain one.
 */
export function assembleStudioPage(
  template: string,
  snapshot: unknown,
  surface: StudioSurface,
): string {
  for (const placeholder of [SNAPSHOT_PLACEHOLDER, SURFACE_PLACEHOLDER]) {
    if (!template.includes(placeholder)) {
      throw new PersistenceError(
        `The page template carries no ${placeholder} placeholder, so nothing was written rather ` +
          'than something partial. Rebuild Continuity.',
      );
    }
  }
  const inline = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c');
  return template
    .replace(SNAPSHOT_PLACEHOLDER, () => inline(snapshot))
    .replace(SURFACE_PLACEHOLDER, () => inline(surface));
}

/**
 * Where the template lives. Two candidates, because the bundle runs from two
 * places: `dist/continuity.js` in an installed package, with the template
 * beside it, and `src/` under the workspace's own test runner, with `dist/` one
 * level up. Neither is a search path — both are exact, and absence is a
 * refusal rather than a fallback.
 */
export async function readStudioTemplate(): Promise<string> {
  const candidates = [
    fileURLToPath(new URL('./studio.template.html', import.meta.url)),
    fileURLToPath(new URL('../dist/studio.template.html', import.meta.url)),
  ];
  for (const candidate of candidates) {
    try {
      return await readFile(candidate, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  throw new PersistenceError(
    'This build carries no Studio page, so nothing was written. The page is produced at build ' +
      'time; `continuity studio --format json` prints the same snapshot without one.',
  );
}

/**
 * Write the page atomically: beside its target, synchronised, then renamed over
 * it. A half-written page a browser opens is a bad outcome for a product whose
 * subject is honest records, and a write that cannot finish leaves whatever was
 * there before exactly where it was.
 */
export async function writeStudioPage(file: string, html: string): Promise<void> {
  let existing: Awaited<ReturnType<typeof stat>> | null = null;
  try {
    existing = await stat(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  if (existing?.isDirectory()) {
    throw new UsageError(
      `--out names a directory (${file}). Give it the path of the file to write, for example ` +
        `${join(file, 'studio.html')}.`,
    );
  }

  const directory = dirname(file);
  const temporary = join(directory, `.${basename(file)}.${process.pid}.tmp`);
  try {
    await mkdir(directory, { recursive: true });
    const handle = await open(temporary, 'w');
    try {
      await handle.writeFile(html, 'utf8');
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temporary, file);
  } catch (error) {
    await rm(temporary, { force: true });
    throw new PersistenceError(
      `The Studio page could not be written, so nothing partial was left behind. ` +
        `${(error as Error).message}`,
      error,
    );
  }
}
