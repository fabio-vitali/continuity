import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalJson, validateRecord } from '@continuity/contracts/runtime';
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

/**
 * The across-commits append-only decision (increment 14, ADR-0022 D-F): given
 * the ledger's committed revisions in history order, every revision must be a
 * byte-prefix of its successor. This is a different fact from the first one
 * above — that one judges the CURRENT bytes (schema validity, strict `seq`);
 * no other fact reads git history. It is exactly the property the opt-in
 * runner's design assigns to the consumer's own concern, exercised here by
 * this repository as its own consumer — the pattern a consumer may copy. Pure
 * on purpose, so the falsifiability test below can prove it fails on a
 * fabricated non-prefix sequence without touching real history.
 */
export function ledgerRevisionsGrowAppendOnly(revisions: readonly string[]): {
  ok: boolean;
  detail: string;
} {
  for (let index = 1; index < revisions.length; index += 1) {
    if (!revisions[index]!.startsWith(revisions[index - 1]!)) {
      return {
        ok: false,
        detail: `committed revision ${index} is not a byte-prefix of revision ${index + 1} — history was rewritten or truncated`,
      };
    }
  }
  return {
    ok: true,
    detail: `${revisions.length} committed revisions, each a byte-prefix of its successor`,
  };
}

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

  /**
   * Increment 8 widened `commands`, `command_ref`, and the fact-kind enum. The
   * widenings were pre-verified additive twice (ADR-0014 D9, ADR-0015 D4);
   * this asserts it: every committed instance still validates against the
   * widened schemas and still hashes to the digest its acceptance recorded —
   * byte-identical, not merely still valid.
   */
  it('the schema widenings leave every committed instance at its accepted digest', async () => {
    const profile: unknown = JSON.parse(
      await readOrExplain(join(continuityDir, 'profile.json'), 'The reviewed Project Profile'),
    );
    expect(validateRecord('project-profile.schema.json', profile)).toEqual({ valid: true });

    const ledger = await readOrExplain(
      join(continuityDir, 'ledger', 'events.jsonl'),
      'The accepted-event ledger',
    );
    const acceptances = ledger
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line) as { type: string; data: Record<string, string> })
      .filter((event) => event.type === 'profile.accepted');
    expect(acceptances.length).toBeGreaterThan(0);

    const digest = `sha256:${createHash('sha256').update(canonicalJson(profile)).digest('hex')}`;
    expect(acceptances.at(-1)?.data['profile_digest']).toBe(digest);
    // The committed procedure files are held to the same rule by the
    // acceptance-digest assertions below, now running against the widened
    // procedure-definition schema.
  });

  /**
   * From increment 5 this repository commits a third portable category: its own
   * project-provenance Procedure definitions. Each is held to the rule that
   * gives it authority in the first place — the ledger recorded the digest of
   * the bytes a human read, and the file must still hash to it.
   */
  it('every committed project Procedure is valid, non-mutating, and still matches its acceptance', async () => {
    const proceduresDir = join(continuityDir, 'procedures');
    const names = (await readdir(proceduresDir)).filter((name) => name.endsWith('.procedure.json'));
    expect(names.length).toBeGreaterThan(0);

    const ledger = await readOrExplain(
      join(continuityDir, 'ledger', 'events.jsonl'),
      'The accepted-event ledger',
    );
    const accepted = new Map(
      ledger
        .split('\n')
        .filter((line) => line.trim().length > 0)
        .map((line) => JSON.parse(line) as { type: string; data: Record<string, string> })
        .filter((event) => event.type === 'procedure.accepted')
        .map((event) => [`${event.data['procedure_id']}@${event.data['version']}`, event.data]),
    );

    for (const name of names) {
      const document: unknown = JSON.parse(
        await readOrExplain(join(proceduresDir, name), `The project Procedure ${name}`),
      );
      expect(validateRecord('procedure-definition.schema.json', document)).toEqual({ valid: true });

      const definition = document as {
        procedure_id: string;
        version: string;
        provenance: string;
        mutating: boolean;
      };
      expect(name).toBe(`${definition.procedure_id}.${definition.version}.procedure.json`);
      expect(definition.provenance).toBe('project');
      expect(definition.procedure_id.startsWith('project.')).toBe(true);
      // Invariant 4 held structurally: no mutation-approval gate exists, so a
      // mutating Procedure has nowhere to be confirmed.
      expect(definition.mutating).toBe(false);

      const record = accepted.get(`${definition.procedure_id}@${definition.version}`);
      expect(record, `${name} has no acceptance in the ledger`).toBeDefined();
      const digest = `sha256:${createHash('sha256').update(canonicalJson(document)).digest('hex')}`;
      expect(record?.['procedure_digest'], `${name} has drifted since it was accepted`).toBe(
        digest,
      );
    }
  });

  /**
   * The eleventh fact (increment 14, ADR-0022 D-F). It reads git history —
   * `git log --reverse` over the one committed ledger path, then each
   * revision's bytes — and never writes; spawning `git` is fine inside a Run
   * (the increment-facts rule), and no `continuity` command is spawned.
   */
  it('every committed revision of the ledger is a byte-prefix of its successor', () => {
    const log = spawnSync(
      'git',
      ['log', '--reverse', '--format=%H', '--', '.continuity/ledger/events.jsonl'],
      { cwd: repositoryRoot, encoding: 'utf8' },
    );
    expect(log.status, log.stderr).toBe(0);
    const hashes = log.stdout.split('\n').filter((line) => line.trim().length > 0);
    expect(hashes.length).toBeGreaterThan(0);
    const revisions = hashes.map((hash) => {
      const shown = spawnSync('git', ['show', `${hash}:.continuity/ledger/events.jsonl`], {
        cwd: repositoryRoot,
        encoding: 'utf8',
      });
      expect(shown.status, shown.stderr).toBe(0);
      return shown.stdout;
    });
    const verdict = ledgerRevisionsGrowAppendOnly(revisions);
    expect(verdict.ok, verdict.detail).toBe(true);
  });
});

describe('self-hosting records: the fact assertion fails when its fact is false', () => {
  it('the append-only-history decision fails on a fabricated non-prefix sequence', () => {
    // Growing by appends is the designed history.
    expect(ledgerRevisionsGrowAppendOnly(['a\n', 'a\nb\n', 'a\nb\nc\n']).ok).toBe(true);
    // A rewritten beginning is not append-only.
    expect(ledgerRevisionsGrowAppendOnly(['a\n', 'x\nb\n']).ok).toBe(false);
    // A truncated successor is not append-only.
    expect(ledgerRevisionsGrowAppendOnly(['a\nb\n', 'a\n']).ok).toBe(false);
    // An edited middle line is not append-only, even at equal length.
    expect(ledgerRevisionsGrowAppendOnly(['a\nb\nc\n', 'a\nX\nc\n']).ok).toBe(false);
    // A single revision (or none) has no successor to violate.
    expect(ledgerRevisionsGrowAppendOnly(['a\n']).ok).toBe(true);
    expect(ledgerRevisionsGrowAppendOnly([]).ok).toBe(true);
  });
});
