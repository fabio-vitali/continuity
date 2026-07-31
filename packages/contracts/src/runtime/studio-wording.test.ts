import { describe, expect, it } from 'vitest';

import { findForbiddenClaims } from './studio-wording.js';

/**
 * What {@link FORBIDDEN_CLAIMS} does and does not license (ADR-0038 D-M).
 *
 * Until increment 30 the constant's own comment claimed that none of its
 * phrases could appear in a Decision, a Case title, a step action, a Check name
 * or any bounded output — and concluded that asserting the list over a whole
 * artifact is therefore always a legitimate check. **The property is false**,
 * and it was found the way such things are found: an end-to-end assertion
 * written over a whole page failed on this repository's own recorded content
 * (ADR-0037, deviation 10).
 *
 * **The falsity is pinned against data, and the data is not here.** Until `C13`
 * this file read `.continuity/cases/` — this repository's own committed Case
 * proposals — from a contracts-package unit test, which made a package's
 * correctness depend on this repository's Case history and made the proof
 * unrunnable in any other clone. The three assertions that read those records
 * moved to the self-host lane, in `tools/self-host/doc-claims.test.ts`, where
 * reading this repository's own record is the lane's whole subject
 * (ADR-0052 D-A.4). Nothing they assert changed.
 *
 * What stays here is the predicate's own behaviour on the product's own words.
 * These are deliberately **not** a rule about how a Case may be written: a
 * Case's intended outcome is the human's own words, and a product that refused
 * a person's sentence because it contained a phrase would be deciding what they
 * may say. The rules constrain a surface's own words; that is the whole of it.
 */
describe('the forbidden claims, over the product’s own words', () => {
  it('still finds nothing in text that is the product’s own words', () => {
    // The other half of the corrected property: where every word is the
    // product's, a clean result means what it always meant.
    expect(findForbiddenClaims('Run run-1 verified two of three declared Checks.')).toEqual([]);
    expect(
      findForbiddenClaims('The candidate branch was pushed; Continuity may not merge.'),
    ).toEqual([]);
  });
});
