import type { StudioSnapshot } from '@continuity/contracts/runtime';

/**
 * Where the page finds its payload.
 *
 * The snapshot is inlined into the artifact as one `application/json` element,
 * because the page is **self-contained**: it fetches nothing, and there is
 * nothing it could fetch from. `readSnapshot` fails loudly rather than
 * rendering an empty page — a page that showed nothing would look exactly like
 * a project with nothing in it, which is the one lie a record viewer must not
 * tell.
 */
export const SNAPSHOT_ELEMENT_ID = 'continuity-snapshot';

export function readSnapshot(doc: Document): StudioSnapshot {
  const element = doc.getElementById(SNAPSHOT_ELEMENT_ID);
  if (!element) {
    throw new Error(
      `This page carries no snapshot: no #${SNAPSHOT_ELEMENT_ID} element. Regenerate it with ` +
        '`continuity studio`.',
    );
  }
  const raw = element.textContent ?? '';
  try {
    return JSON.parse(raw) as StudioSnapshot;
  } catch (error) {
    throw new Error(
      "This page's snapshot is not valid JSON, so nothing is rendered rather than something " +
        'partial. Regenerate it with `continuity studio`.',
      { cause: error },
    );
  }
}
