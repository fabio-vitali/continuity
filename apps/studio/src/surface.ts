import type { StudioSurface } from '@continuity/contracts/runtime';

/**
 * How the page in front of the reader was reached (ADR-0033 D-O).
 *
 * It travels in its **own** inlined element, beside the snapshot and not inside
 * it, for two reasons: the CSRF token is transport and must never enter a
 * payload `continuity studio --format json` prints, and keeping them apart
 * leaves the snapshot byte-identical in both modes — so "one payload, two
 * renderings" stays literally true now that one of the renderings can act.
 *
 * Like the snapshot, a missing element is a loud failure rather than a
 * default. A page that quietly assumed file mode would render a record with no
 * control on a surface that has one, which is the same class of lie as a page
 * that rendered nothing for a project with something in it.
 */
export const SURFACE_ELEMENT_ID = 'continuity-surface';

export function readSurface(doc: Document): StudioSurface {
  const element = doc.getElementById(SURFACE_ELEMENT_ID);
  if (!element) {
    throw new Error(
      `This page does not say how it was reached: no #${SURFACE_ELEMENT_ID} element. Regenerate ` +
        'it with `continuity studio`.',
    );
  }
  try {
    return JSON.parse(element.textContent ?? '') as StudioSurface;
  } catch (error) {
    throw new Error(
      "This page's surface document is not valid JSON, so nothing is rendered rather than " +
        'something partial. Regenerate it with `continuity studio`.',
      { cause: error },
    );
  }
}
