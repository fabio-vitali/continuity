import type { Decision } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import {
  publishGrantSentence,
  publishScopeEntry,
  PUBLISH_SCOPE_PREFIX,
  readPublishGrant,
} from './publication.js';
import { CASE_DECISION } from './test-doubles.js';

const withScope = (scope: readonly string[]): Decision => ({ ...CASE_DECISION, scope: [...scope] });

/**
 * The grant is a second entry in the Decision's existing `scope` array, and
 * nothing else (ADR-0029 D-B). These tests pin the two halves that matter: what
 * the entry looks like, and what is **not** read as a permission.
 */
describe('the publish grant rides the Decision’s existing scope', () => {
  it('is written as one entry naming the provider and the container', () => {
    expect(publishScopeEntry('fabio-vitali/nestfolio')).toBe(
      'publish:github:fabio-vitali/nestfolio',
    );
    expect(publishScopeEntry('octo/tiny-orders').startsWith(PUBLISH_SCOPE_PREFIX)).toBe(true);
  });

  it('reads the grant back beside the Case entry the acceptance always carries', () => {
    const decision = withScope(['case:case-000000000001', publishScopeEntry('octo/tiny-orders')]);
    expect(readPublishGrant(decision)).toEqual({
      provider: 'github',
      container: 'octo/tiny-orders',
      entry: 'publish:github:octo/tiny-orders',
    });
  });

  it('reports no grant on the acceptance every Case has had since increment 1', () => {
    expect(readPublishGrant(withScope(['case:case-000000000001']))).toBeNull();
  });

  /**
   * An unreadable approval can never widen into a permission. Each of these is
   * a `publish:` entry that does not name a provider and a container, and each
   * reads as **absent** rather than as "publish anywhere".
   */
  it('refuses to read a malformed entry as a permission', () => {
    for (const entry of [
      'publish:',
      'publish:github',
      'publish:github:',
      'publish::octo/tiny-orders',
      'publish:gitlab:octo/tiny-orders',
    ]) {
      expect(readPublishGrant(withScope(['case:case-000000000001', entry])), entry).toBeNull();
    }
  });

  it('says what it permits and what it refuses, in one sentence', () => {
    const sentence = publishGrantSentence('github.com', 'octo/tiny-orders');
    expect(sentence).toBe(
      'A Run of this Case may publish a candidate branch to github.com/octo/tiny-orders and open ' +
        'a pull request there; it may not merge.',
    );
    // The wording guard, at the one place the permission is stated.
    for (const forbidden of ['merged', 'reviewed', 'approved', 'shipped', 'ready', 'safe']) {
      expect(sentence.toLowerCase().includes(forbidden), forbidden).toBe(false);
    }
  });
});
