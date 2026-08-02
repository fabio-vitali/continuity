import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Reading this repository's own ledger, in one place.
 *
 * Three files in this lane unwrapped the format-2 file themselves — the same
 * four lines, written three times. That is the defect `C02` exists to remove,
 * and writing a fourth copy for the claims check would have been the session
 * committing it while naming it.
 */

export const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

/**
 * Unwrap a format-2 ledger file: skip the header line, flatten transitions.
 *
 * The header carries the digest of the format-1 file this one was converted
 * from, so it is a line and not an event; every other line is a JSON array of
 * the events one transition appended.
 */
export function unwrapLedger(content: string): unknown[] {
  return content
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .slice(1)
    .flatMap((line) => JSON.parse(line) as unknown[]);
}
