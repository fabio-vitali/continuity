import { mkdtemp, readFile, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { assembleStudioPage, SNAPSHOT_PLACEHOLDER, writeStudioPage } from './studio-page.js';

/**
 * The page assembly, which is pure, and the write, which is atomic.
 *
 * The escaping cases below are not hypothetical. Both were found on this
 * increment's own seam: a `$&` in a replacement string spliced a matched
 * `<script src=…>` tag back into the middle of the inlined bundle, and a
 * `</script` inside a recorded string is the ordinary way an inlined payload
 * escapes its element.
 */

const TEMPLATE = `<!doctype html><html><body><script type="application/json" id="continuity-snapshot">${SNAPSHOT_PLACEHOLDER}</script></body></html>`;

describe('assembling the page', () => {
  it('inlines the snapshot where the placeholder was', () => {
    const page = assembleStudioPage(TEMPLATE, { snapshot: { event_count: 3 } });
    expect(page).not.toContain(SNAPSHOT_PLACEHOLDER);
    expect(page).toContain('"event_count":3');
  });

  it('escapes a recorded `</script` so it cannot end the element that carries it', () => {
    const page = assembleStudioPage(TEMPLATE, {
      cases: [{ title: 'Handle </script><img onerror=alert(1)> in a title' }],
    });

    // Exactly one closing tag for the payload element: the recorded one is escaped.
    expect(page.match(/<\/script>/g)).toHaveLength(1);
    expect(page).not.toContain('<img onerror');
    expect(page).toContain('\\u003c/script');

    // And it survives the round trip unchanged, which is the point: the record
    // is shown exactly as it was recorded.
    const payload = /id="continuity-snapshot">(.*?)<\/script>/s.exec(page)?.[1] ?? '';
    expect(JSON.parse(payload)).toEqual({
      cases: [{ title: 'Handle </script><img onerror=alert(1)> in a title' }],
    });
  });

  it('does not treat `$&` in a recorded string as a substitution pattern', () => {
    const page = assembleStudioPage(TEMPLATE, { cases: [{ title: 'a $& b $` c' }] });
    const payload = /id="continuity-snapshot">(.*?)<\/script>/s.exec(page)?.[1] ?? '';
    expect(JSON.parse(payload)).toEqual({ cases: [{ title: 'a $& b $` c' }] });
  });

  it('refuses a template with no placeholder rather than writing something partial', () => {
    expect(() => assembleStudioPage('<!doctype html><html></html>', {})).toThrow(
      /no snapshot placeholder/,
    );
  });
});

describe('writing the page', () => {
  it('writes it, and replaces it whole on the next run', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'continuity-studio-'));
    try {
      const file = join(dir, 'nested', 'studio.html');
      await writeStudioPage(file, '<html>first</html>');
      expect(await readFile(file, 'utf8')).toBe('<html>first</html>');
      await writeStudioPage(file, '<html>second</html>');
      expect(await readFile(file, 'utf8')).toBe('<html>second</html>');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('refuses a path that is an existing directory, and says what to give instead', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'continuity-studio-'));
    try {
      await mkdir(join(dir, 'out'));
      await expect(writeStudioPage(join(dir, 'out'), '<html></html>')).rejects.toThrow(
        /names a directory/,
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
