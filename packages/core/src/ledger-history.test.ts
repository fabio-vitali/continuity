import { describe, expect, it } from 'vitest';

import { UsageError } from './errors.js';
import { verifyLedgerHistory, verifyLedgerRevisions } from './ledger-history.js';
import type { DigestPort } from './ports.js';
import { FakeDigest } from './test-doubles.js';

/**
 * The append-only history rule, as the product ships it (ADR-0052 D-G).
 *
 * Every clause is proven to **fail** on a fabricated history, because a rule
 * that has only ever been run against a history satisfying it is a rule nobody
 * has checked. The fabrications are tiny: the decision parses events as raw
 * JSON, so minimal envelopes suffice.
 *
 * This mirrors, deliberately and not by import, what `tools/self-host/` asserts
 * about this repository's own ledger. The self-host lane keeps its own
 * implementation so that a defect here cannot make that lane agree with it —
 * the common-mode false pass the consolidation program's risk table names.
 */

/**
 * The domain imports no node builtin, tests included (guard 4), so the seam's
 * digest comes from the same deterministic stand-in every other domain test
 * uses. What the rule needs is that two equal inputs hash equally and two
 * different ones do not; which function computes it is the composition root's.
 */
const digest: DigestPort = new FakeDigest();

const e1 = { seq: 1, type: 'a' };
const e2 = { seq: 2, type: 'b' };
const e3 = { seq: 3, type: 'c' };

/** A first-epoch revision: one event per line, no header. */
const v1 = (events: readonly { seq: number; type: string }[]) =>
  `${events.map((event) => JSON.stringify(event)).join('\n')}\n`;

const header = (predecessor: string, events: number) =>
  `${JSON.stringify({
    ledger_format: 2,
    converted_from: { digest: digest.sha256(predecessor), events },
  })}\n`;

/** A format-2 revision: the header line, then one transition per line. */
const v2 = (headerLine: string, events: readonly { seq: number; type: string }[]) =>
  `${headerLine}${events.map((event) => `[${JSON.stringify(event)}]`).join('\n')}\n`;

describe('the append-only history rule holds on the designed shapes', () => {
  it('accepts growth by appends within one epoch', () => {
    const verdict = verifyLedgerRevisions([v1([e1]), v1([e1, e2]), v1([e1, e2, e3])], digest);
    expect(verdict.ok, verdict.detail).toBe(true);
    expect(verdict.revisions).toBe(3);
    expect(verdict.seams).toBe(0);
  });

  it('accepts the designed seam: converted, digest-linked, value-identical, then grown', () => {
    const predecessor = v1([e1, e2]);
    const seam = v2(header(predecessor, 2), [e1, e2]);
    const grown = `${seam}[${JSON.stringify(e3)}]\n`;
    const verdict = verifyLedgerRevisions([v1([e1]), predecessor, seam, grown], digest);
    expect(verdict.ok, verdict.detail).toBe(true);
    expect(verdict.seams).toBe(1);
    expect(verdict.detail).toMatch(/one digest-linked, value-preserving seam/);
  });

  it('accepts a history with nothing to violate', () => {
    expect(verifyLedgerRevisions([v1([e1])], digest).ok).toBe(true);
    expect(verifyLedgerRevisions([], digest).ok).toBe(true);
  });
});

describe('the append-only history rule fails when the history is not', () => {
  it('names a rewritten beginning', () => {
    const verdict = verifyLedgerRevisions([v1([e1]), v1([{ seq: 1, type: 'x' }, e2])], digest);
    expect(verdict.ok).toBe(false);
    expect(verdict.detail).toMatch(/is not a byte-prefix/);
  });

  it('names a truncated successor', () => {
    expect(verifyLedgerRevisions([v1([e1, e2]), v1([e1])], digest).ok).toBe(false);
  });

  it('names an edited middle line, even at equal length', () => {
    expect(
      verifyLedgerRevisions([v1([e1, e2, e3]), v1([e1, { seq: 2, type: 'X' }, e3])], digest).ok,
    ).toBe(false);
  });

  it('names a return to the first epoch after the seam', () => {
    const first = v1([e1]);
    const seam = v2(header(first, 1), [e1]);
    const verdict = verifyLedgerRevisions([first, seam, v1([e1, e2])], digest);
    expect(verdict.ok).toBe(false);
    expect(verdict.detail).toMatch(/returns to the first-epoch format/);
  });

  it('names a second conversion', () => {
    const first = v1([e1]);
    const seamOne = v2(header(first, 1), [e1]);
    const backToV1 = v1([e1, e2]);
    const seamTwo = v2(header(backToV1, 2), [e1, e2]);
    const verdict = verifyLedgerRevisions([first, seamOne, backToV1, seamTwo], digest);
    expect(verdict.ok).toBe(false);
  });

  it('names a seam whose header digest does not match the predecessor', () => {
    const predecessor = v1([e1, e2]);
    const verdict = verifyLedgerRevisions(
      [predecessor, v2(header(`${predecessor}tampered`, 2), [e1, e2])],
      digest,
    );
    expect(verdict.ok).toBe(false);
    expect(verdict.detail).toMatch(/digest does not match/);
  });

  it('names a seam that drops or alters an event', () => {
    const predecessor = v1([e1, e2]);
    expect(verifyLedgerRevisions([predecessor, v2(header(predecessor, 2), [e1])], digest).ok).toBe(
      false,
    );
    const altered = verifyLedgerRevisions(
      [predecessor, v2(header(predecessor, 2), [e1, { seq: 2, type: 'ALTERED' }])],
      digest,
    );
    expect(altered.ok).toBe(false);
    expect(altered.detail).toMatch(/not value-identical/);
  });

  it('names bytes in no known ledger format', () => {
    const verdict = verifyLedgerRevisions(['not a ledger at all\n'], digest);
    expect(verdict.ok).toBe(false);
    expect(verdict.detail).toMatch(/in no known ledger format/);
  });
});

describe('the command tells an absent repository from an empty history', () => {
  it('refuses when the project is not a repository, and says what to do', async () => {
    await expect(
      verifyLedgerHistory({ digest, ledgerHistory: { revisions: async () => null } }),
    ).rejects.toBeInstanceOf(UsageError);
  });

  it('refuses when no commit has ever touched the ledger', async () => {
    await expect(
      verifyLedgerHistory({ digest, ledgerHistory: { revisions: async () => [] } }),
    ).rejects.toThrow(/no committed history to verify/);
  });

  it('judges the revisions the port answered with, and nothing else', async () => {
    const verdict = await verifyLedgerHistory({
      digest,
      ledgerHistory: { revisions: async () => [v1([e1]), v1([e1, e2])] },
    });
    expect(verdict).toEqual({
      ok: true,
      revisions: 2,
      seams: 0,
      detail: '2 committed revisions, each a byte-prefix of its successor within its format epoch',
    });
  });
});
