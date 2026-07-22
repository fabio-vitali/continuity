import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateRecord } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

/**
 * Continuity watching Continuity.
 *
 * This repository is its own consumer: `.continuity/profile.json` and
 * `.continuity/ledger/events.jsonl` are committed here, and this test is the
 * declared assertion the self-hosted Case names in its completion condition.
 *
 * It asserts **schema-validity only, never an outcome**. Asserting that a
 * verified Case exists would make the Run's own Check circular: the Check reads
 * this test's result, so this test must not read the Check's.
 *
 * It reads and never writes. It must also never spawn a `continuity` command:
 * it runs inside a Run that holds the single-writer lock.
 */

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const continuityDir = join(repositoryRoot, '.continuity');

async function readOrExplain(path: string, what: string): Promise<string> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    // A missing record is a failure, never a skip. A skipped declared test is
    // exactly what the declared-test Check exists to catch, and treating this
    // one as skippable would hand the Case a pass it never earned.
    throw new Error(
      `${what} is missing at ${path}. This repository commits its own Continuity records; ` +
        `restore them or re-run onboarding. (${(error as Error).message})`,
    );
  }
}

describe('self-hosting records', () => {
  it('the committed self-hosting records validate against the published schemas', async () => {
    const profile: unknown = JSON.parse(
      await readOrExplain(join(continuityDir, 'profile.json'), 'The reviewed Project Profile'),
    );
    expect(validateRecord('project-profile.schema.json', profile)).toEqual({ valid: true });

    const ledger = await readOrExplain(
      join(continuityDir, 'ledger', 'events.jsonl'),
      'The accepted-event ledger',
    );
    const events = ledger
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line) as unknown);

    expect(events.length).toBeGreaterThan(0);
    for (const event of events) {
      expect(validateRecord('event-envelope.schema.json', event)).toEqual({ valid: true });
    }

    // The ledger is append-only and sequential: a gap or a repeat would mean a
    // record was lost or rewritten, which no schema can express.
    expect(events.map((event) => (event as { seq: number }).seq)).toEqual(
      events.map((_, index) => index + 1),
    );
  });
});
