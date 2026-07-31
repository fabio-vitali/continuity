import { canonicalJson } from '@continuity/contracts/runtime';

import { UsageError } from './errors.js';
import type { DigestPort, LedgerHistoryPort } from './ports.js';

/**
 * **The append-only history rule, as a product command** (ADR-0052 D-G).
 *
 * A Continuity ledger is portable accepted truth, committed to the consumer's
 * own repository. What makes it truth rather than a file is that it only ever
 * grows: given its committed revisions in history order, each must be a
 * **byte-prefix** of its successor within its format epoch. A revision that is
 * not is a rewrite, a truncation or an edit, whatever the commit message says.
 *
 * This repository has asserted that about **itself** since increment 14
 * (ADR-0022 D-F, taught its one seam by ADR-0024 D-G). It asserted it in
 * `tools/`, which no consumer receives — so the product's headline integrity
 * claim was checkable only inside the repository that made it, which is review
 * finding **V4**. This module is the rule, and `continuity verify-history` is
 * the command that runs it in any clone.
 *
 * **What it is not.** It is not a ledger hash chain: that would put a link in
 * the envelope, and the consolidation program says in `C13`'s own work package
 * that such a chain "touches the envelope and remains its own recorded
 * decision, not a side effect of this session". This reads git and bytes; it
 * changes no record and writes nothing.
 *
 * **And it is not the self-host lane's implementation.** `tools/self-host/`
 * keeps its own copy of this rule, deliberately, because a lane that judged
 * this repository through the product's own code would stop being an
 * independent judgment of it — the common-mode false pass the consolidation
 * program's risk table names by that name. One rule, two implementations, one
 * of them adversarial.
 */

/** What one committed revision of the ledger file looked like. */
export interface LedgerHistoryVerdict {
  /** Whether every revision is a byte-prefix of its successor within its epoch. */
  readonly ok: boolean;
  /** How many committed revisions were read. */
  readonly revisions: number;
  /** How many format-epoch seams the history crosses. At most one is legal. */
  readonly seams: number;
  /** One sentence, naming the first violation or describing the history. */
  readonly detail: string;
}

/** Which epoch a committed revision's bytes belong to, by its first line. */
function revisionFormat(revision: string): 'first-epoch' | 'format-2' | 'unknown' {
  const firstLine = revision.split('\n', 1)[0] ?? '';
  try {
    const parsed: unknown = JSON.parse(firstLine);
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      if (record['ledger_format'] === 2) return 'format-2';
      if ('type' in record && 'seq' in record) return 'first-epoch';
    }
  } catch {
    // Fall through: an unreadable first line is no known format.
  }
  return 'unknown';
}

/** Every event a format-2 revision carries, one per transition line. */
function unwrap(revision: string): unknown[] {
  return revision
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .slice(1)
    .flatMap((line) => JSON.parse(line) as unknown[]);
}

/**
 * The seam check: the successor's header must name the predecessor's exact
 * final bytes, and its events, unwrapped, must be value-identical to the
 * predecessor's parse — same count, same values, nothing dropped or altered.
 */
function seamIsValuePreserving(
  predecessor: string,
  successor: string,
  digest: DigestPort,
): { ok: boolean; detail: string } {
  let provenance: { digest?: unknown; events?: unknown } | undefined;
  try {
    const header = JSON.parse(successor.split('\n', 1)[0] ?? '') as Record<string, unknown>;
    provenance = header['converted_from'] as { digest?: unknown; events?: unknown } | undefined;
  } catch {
    provenance = undefined;
  }
  if (provenance === undefined) {
    return { ok: false, detail: 'the seam successor’s header names no conversion provenance' };
  }
  if (provenance.digest !== digest.sha256(predecessor)) {
    return {
      ok: false,
      detail:
        'the seam header’s digest does not match the final first-epoch revision’s exact bytes',
    };
  }
  const before = predecessor
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as unknown);
  if (provenance.events !== before.length) {
    return {
      ok: false,
      detail: `the seam header counts ${String(provenance.events)} events where the final first-epoch revision carried ${before.length}`,
    };
  }
  const after = unwrap(successor);
  if (after.length !== before.length) {
    return {
      ok: false,
      detail: `the seam revision unwraps to ${after.length} events where the final first-epoch revision carried ${before.length} — the conversion carries the converted ledger exactly`,
    };
  }
  for (const [index, event] of before.entries()) {
    if (canonicalJson(after[index]) !== canonicalJson(event)) {
      return {
        ok: false,
        detail: `event ${index + 1} is not value-identical across the seam — the conversion preserves every accepted fact or it is a rewrite`,
      };
    }
  }
  return { ok: true, detail: 'the seam is digest-linked and value-preserving' };
}

/**
 * Judge a ledger's committed revisions, oldest first. Pure: it is handed bytes
 * and a digest, reads nothing, and writes nothing.
 */
export function verifyLedgerRevisions(
  revisions: readonly string[],
  digest: DigestPort,
): LedgerHistoryVerdict {
  for (const [index, revision] of revisions.entries()) {
    if (revisionFormat(revision) === 'unknown') {
      return {
        ok: false,
        revisions: revisions.length,
        seams: 0,
        detail: `committed revision ${index + 1} is in no known ledger format`,
      };
    }
  }
  const kinds = revisions.map(revisionFormat);
  let seams = 0;
  for (let index = 1; index < revisions.length; index += 1) {
    const previous = kinds[index - 1]!;
    const current = kinds[index]!;
    if (previous === 'format-2' && current === 'first-epoch') {
      return {
        ok: false,
        revisions: revisions.length,
        seams,
        detail: `committed revision ${index + 1} returns to the first-epoch format after the seam — history was rewritten`,
      };
    }
    if (previous === 'first-epoch' && current === 'format-2') {
      seams += 1;
      if (seams > 1) {
        return {
          ok: false,
          revisions: revisions.length,
          seams,
          detail:
            'the history contains more than one format seam — a ledger is converted exactly once',
        };
      }
      const seam = seamIsValuePreserving(revisions[index - 1]!, revisions[index]!, digest);
      if (!seam.ok) {
        return { ok: false, revisions: revisions.length, seams, detail: seam.detail };
      }
      continue;
    }
    if (!revisions[index]!.startsWith(revisions[index - 1]!)) {
      return {
        ok: false,
        revisions: revisions.length,
        seams,
        detail: `committed revision ${index} is not a byte-prefix of revision ${index + 1} within its format epoch — history was rewritten or truncated`,
      };
    }
  }
  return {
    ok: true,
    revisions: revisions.length,
    seams,
    detail:
      `${revisions.length} committed revisions, each a byte-prefix of its successor within its ` +
      `format epoch${seams === 1 ? ', across one digest-linked, value-preserving seam' : ''}`,
  };
}

/** The two ports the command holds, and nothing else (ADR-0049). */
export interface LedgerHistoryPorts {
  readonly digest: DigestPort;
  readonly ledgerHistory: LedgerHistoryPort;
}

/**
 * Read this project's committed ledger revisions and judge them.
 *
 * A project whose ledger was never committed is a **usage** failure, not a
 * verdict: there is nothing to verify, and saying "ok" about it would be the
 * kind of vacuous pass this session exists to remove.
 */
export async function verifyLedgerHistory(
  ports: LedgerHistoryPorts,
): Promise<LedgerHistoryVerdict> {
  const revisions = await ports.ledgerHistory.revisions();
  if (revisions === null) {
    throw new UsageError(
      'This project is not a git repository, so it has no committed ledger history to verify. ' +
        'Continuity’s accepted-event ledger is portable truth because it is committed: ' +
        'initialise a repository and commit .continuity/ledger/events.jsonl.',
      'other',
    );
  }
  if (revisions.length === 0) {
    throw new UsageError(
      'No commit in this repository touches .continuity/ledger/events.jsonl, so there is no ' +
        'committed history to verify. Commit the ledger, and every later commit of it is checked ' +
        'against the one before.',
      'other',
    );
  }
  return verifyLedgerRevisions(revisions, ports.digest);
}
