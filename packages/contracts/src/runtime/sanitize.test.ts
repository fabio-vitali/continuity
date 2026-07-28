import { describe, expect, it } from 'vitest';

import { sanitizeText } from './sanitize.js';

/**
 * The redaction layer, against the credential shapes this product can actually
 * meet. Written because increment 20 found it failing on one: a GitHub token
 * uses `_` where the existing needle required `-`, so a tracker's own error
 * text — or a worker's stdout, or a test's log — could carry one straight into
 * a preview (ADR-0028, deviation 1).
 *
 * Every literal here is assembled at runtime. Written out whole, this file
 * would trip the guard that scans tracked files for credential-shaped strings.
 */

const SHAPES = [
  ['the model provider’s key', `${['sk', 'ant', 'api03'].join('-')}-${'abcdef0123'.repeat(3)}`],
  [
    'a GitHub fine-grained token',
    `${['github', 'pat', ''].join('_')}11ABCDE${'0123456789'.repeat(3)}`,
  ],
  ['a GitHub personal-access token', `${['ghp', ''].join('_')}${'abcdefghij0123456789'.repeat(2)}`],
  ['a GitHub OAuth token', `${['gho', ''].join('_')}${'abcdefghij0123456789'.repeat(2)}`],
  ['a GitHub installation token', `${['ghs', ''].join('_')}${'abcdefghij0123456789'.repeat(2)}`],
  ['a GitHub refresh token', `${['ghr', ''].join('_')}${'abcdefghij0123456789'.repeat(2)}`],
] as const;

describe('redacting untrusted output', () => {
  it('redacts every credential shape this product can meet, wherever it appears', () => {
    for (const [what, credential] of SHAPES) {
      const sanitized = sanitizeText(`the provider said: ${credential} — retry?`);
      expect(sanitized.text, what).not.toContain(credential);
      expect(sanitized.redactionCount, what).toBeGreaterThan(0);
    }
  });

  it('leaves ordinary text alone, so a redaction count means something', () => {
    const sanitized = sanitizeText('The outbox dispatches twice under retry.');
    expect(sanitized.text).toBe('The outbox dispatches twice under retry.');
    expect(sanitized.redactionCount).toBe(0);
    expect(sanitized.truncated).toBe(false);
  });

  it('still masks a machine-identifying path and still bounds the preview', () => {
    const sanitized = sanitizeText('failed at /Users/someone/secret/notes.md');
    expect(sanitized.text).not.toContain('/Users/someone');
    expect(sanitizeText('x'.repeat(50), { maxLength: 10 }).truncated).toBe(true);
  });
});
