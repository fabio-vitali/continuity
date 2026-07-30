import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { FORBIDDEN_CLAIMS, findForbiddenClaims } from './studio-wording.js';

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
 * These tests pin the falsity **against data**, so that nobody can reinstate
 * the claim by re-reading a comment. They read this repository's own committed
 * Case proposals — the exact bytes `case open --from` copies into the ledger,
 * which is append-only, so what is here is here for good.
 *
 * They are deliberately **not** a rule about how a Case may be written. A
 * Case's intended outcome is the human's own words, and a product that refused
 * a person's sentence because it contained a phrase would be deciding what they
 * may say. The rules constrain a surface's own words; that is the whole of it.
 */
const casesDir = new URL('../../../../.continuity/cases/', import.meta.url);

interface RecordedOutcome {
  readonly file: string;
  readonly text: string;
}

function recordedIntendedOutcomes(): RecordedOutcome[] {
  return readdirSync(casesDir)
    .filter((name) => name.endsWith('.case.json'))
    .sort()
    .map((name) => {
      const parsed = JSON.parse(readFileSync(new URL(name, casesDir), 'utf8')) as {
        intended_outcome?: string;
      };
      return { file: name, text: parsed.intended_outcome ?? '' };
    });
}

describe('the forbidden claims, over recorded content', () => {
  it('reads this repository’s own committed Case proposals', () => {
    const outcomes = recordedIntendedOutcomes();
    expect(outcomes.length).toBeGreaterThan(0);
    for (const outcome of outcomes) expect(outcome.text.length).toBeGreaterThan(0);
  });

  it('at least one recorded intended outcome contains a phrase from the list', () => {
    const offenders = recordedIntendedOutcomes()
      .map((entry) => ({ file: entry.file, claims: findForbiddenClaims(entry.text) }))
      .filter((entry) => entry.claims.length > 0);

    // The property the old comment asserted would make this list empty. It is
    // not, and it cannot become empty: the ledger these proposals were copied
    // into is append-only.
    expect(offenders.length).toBeGreaterThan(0);
  });

  it('names the phrases a record actually carries, so the finding stays concrete', () => {
    const carried = new Set(
      recordedIntendedOutcomes().flatMap((entry) =>
        findForbiddenClaims(entry.text).map((claim) => claim.phrase),
      ),
    );

    expect(carried.has('out of date')).toBe(true);
    expect(carried.has('the ask was answered')).toBe(true);
    // Every phrase a record carries is still a phrase on the list: the finding
    // is about what a clean assertion proves, never about the list's contents,
    // which increment 30 did not change.
    for (const phrase of carried) {
      expect(FORBIDDEN_CLAIMS.map((claim) => claim.phrase)).toContain(phrase);
    }
  });

  it('still finds nothing in text that is the product’s own words', () => {
    // The other half of the corrected property: where every word is the
    // product's, a clean result means what it always meant.
    expect(findForbiddenClaims('Run run-1 verified two of three declared Checks.')).toEqual([]);
    expect(
      findForbiddenClaims('The candidate branch was pushed; Continuity may not merge.'),
    ).toEqual([]);
  });
});
