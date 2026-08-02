import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  canonicalJson,
  findForbiddenClaims,
  FORBIDDEN_CLAIMS,
  validateRecord,
} from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { unwrapLedger } from './ledger.js';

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
 * it runs inside a Run, which holds the run lock, and a test that wrote through
 * the product would be writing inside the Run judging it.
 *
 * The committed ledger is a format-2 file (increment 16, ADR-0024): its first
 * line is the format header, and every subsequent line carries one transition
 * — a JSON array of envelopes. These readers parse the file directly, **never
 * through the runtime**, so that a defect in the product's own decoder cannot
 * make this lane agree with it. The unwrap is therefore the lane's own, and
 * since `C02` it is the lane's **one** unwrap, in `ledger.ts`, rather than the
 * same four lines written in three files.
 */

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const continuityDir = join(repositoryRoot, '.continuity');

interface RevisionVerdict {
  readonly ok: boolean;
  readonly seams: number;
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

/** The seam check: the successor's header must name the predecessor's exact
 * final bytes, and its events, unwrapped, must be value-identical to the
 * predecessor's parse — same count, same values, nothing dropped or altered. */
function seamIsValuePreserving(
  predecessor: string,
  successor: string,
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
  const digest = `sha256:${createHash('sha256').update(predecessor, 'utf8').digest('hex')}`;
  if (provenance.digest !== digest) {
    return {
      ok: false,
      detail:
        'the seam header’s digest does not match the final first-epoch revision’s exact bytes',
    };
  }
  const predecessorEvents = predecessor
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as unknown);
  if (provenance.events !== predecessorEvents.length) {
    return {
      ok: false,
      detail: `the seam header counts ${String(provenance.events)} events where the final first-epoch revision carried ${predecessorEvents.length}`,
    };
  }
  const successorEvents = unwrapLedger(successor);
  if (successorEvents.length !== predecessorEvents.length) {
    return {
      ok: false,
      detail: `the seam revision unwraps to ${successorEvents.length} events where the final first-epoch revision carried ${predecessorEvents.length} — the conversion commit carries the converted ledger exactly`,
    };
  }
  for (const [index, event] of predecessorEvents.entries()) {
    if (canonicalJson(successorEvents[index]) !== canonicalJson(event)) {
      return {
        ok: false,
        detail: `event ${index + 1} is not value-identical across the seam — the conversion preserves every accepted fact or it is a rewrite`,
      };
    }
  }
  return { ok: true, detail: 'the seam is digest-linked and value-preserving' };
}

/**
 * Every named blob's bytes, in one `git` child (ADR-0056, the correction slot).
 *
 * Until 2026-08-02 the caller spawned one `git show` per committed ledger
 * revision. That worked while there were a handful and became a **flake** as
 * the history grew: on this repository, at 47 revisions and with the rest of
 * `test:tap` running beside it, `spawnSync` returned `status: null` — a child
 * that never ran — in two runs out of six, and the fact failed on machine load
 * rather than on its subject. `git cat-file --batch` reads every revision in
 * one child instead of one per revision, so the load the fact creates no longer
 * scales with the history it is asserting about.
 *
 * The bytes are read as a **Buffer** and sliced by the byte length the batch
 * header states, because that header counts bytes and the ledger is UTF-8: a
 * character-indexed slice would be wrong the moment a record carries a
 * non-ASCII byte, and this repository's own records now do.
 */
function readBlobs(names: readonly string[], assert: typeof expect): string[] {
  const batch = spawnSync('git', ['cat-file', '--batch'], {
    cwd: repositoryRoot,
    input: `${names.join('\n')}\n`,
    maxBuffer: 512 * 1024 * 1024,
  });
  assert(batch.status, String(batch.stderr)).toBe(0);
  const out = batch.stdout;
  const blobs: string[] = [];
  let offset = 0;
  for (const name of names) {
    const newline = out.indexOf(0x0a, offset);
    assert(newline, `git cat-file returned no header for ${name}`).toBeGreaterThan(-1);
    const header = out.subarray(offset, newline).toString('utf8').split(' ');
    assert(header[1], `git cat-file did not resolve ${name}: ${header.join(' ')}`).toBe('blob');
    const size = Number(header[2]);
    const start = newline + 1;
    blobs.push(out.subarray(start, start + size).toString('utf8'));
    // The batch writes one newline after each object's bytes.
    offset = start + size + 1;
  }
  return blobs;
}

/**
 * The across-commits append-only decision, in its taught form (increment 14,
 * ADR-0022 D-F; taught its one seam by increment 16, ADR-0024 D-G): given the
 * ledger's committed revisions in history order, every revision must be a
 * byte-prefix of its successor **within its format epoch**; the history
 * contains **at most one seam** (this repository's history, after the
 * conversion, exactly one — asserted below); and at the seam the successor's
 * header must name the SHA-256 and event count of the predecessor's exact
 * final bytes, with the successor's events value-identical to the
 * predecessor's parse. The seam data is read from the committed file's own
 * header and git history — no external registry. Pure on purpose, so the
 * falsifiability tests below can prove every clause fails on fabricated
 * history without touching the real one.
 */
export function ledgerRevisionsGrowAppendOnly(revisions: readonly string[]): RevisionVerdict {
  for (const [index, revision] of revisions.entries()) {
    if (revisionFormat(revision) === 'unknown') {
      return {
        ok: false,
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
        seams,
        detail: `committed revision ${index + 1} returns to the first-epoch format after the seam — history was rewritten`,
      };
    }
    if (previous === 'first-epoch' && current === 'format-2') {
      seams += 1;
      if (seams > 1) {
        return {
          ok: false,
          seams,
          detail:
            'the history contains more than one format seam — a ledger is converted exactly once',
        };
      }
      const seam = seamIsValuePreserving(revisions[index - 1]!, revisions[index]!);
      if (!seam.ok) return { ok: false, seams, detail: seam.detail };
      continue;
    }
    if (!revisions[index]!.startsWith(revisions[index - 1]!)) {
      return {
        ok: false,
        seams,
        detail: `committed revision ${index} is not a byte-prefix of revision ${index + 1} within its format epoch — history was rewritten or truncated`,
      };
    }
  }
  return {
    ok: true,
    seams,
    detail:
      `${revisions.length} committed revisions, each a byte-prefix of its successor within its ` +
      `format epoch${seams === 1 ? ', across one digest-linked, value-preserving seam' : ''}`,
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
    // The file is self-describing: the first line must be the format-2 header.
    const firstLine: unknown = JSON.parse(ledger.split('\n', 1)[0] ?? '');
    expect((firstLine as Record<string, unknown>)['ledger_format']).toBe(2);
    const events = unwrapLedger(ledger);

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
    const acceptances = unwrapLedger(ledger)
      .map((event) => event as { type: string; data: Record<string, string> })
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
  it('every committed project Procedure is valid, declares mutating exactly when it publishes, and still matches its acceptance', async () => {
    const proceduresDir = join(continuityDir, 'procedures');
    const names = (await readdir(proceduresDir)).filter((name) => name.endsWith('.procedure.json'));
    expect(names.length).toBeGreaterThan(0);

    const ledger = await readOrExplain(
      join(continuityDir, 'ledger', 'events.jsonl'),
      'The accepted-event ledger',
    );
    const accepted = new Map(
      unwrapLedger(ledger)
        .map((event) => event as { type: string; data: Record<string, string> })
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
        steps?: { executor: string }[];
      };
      expect(name).toBe(`${definition.procedure_id}.${definition.version}.procedure.json`);
      expect(definition.provenance).toBe('project');
      expect(definition.procedure_id.startsWith('project.')).toBe(true);
      // `mutating` is a derived fact, not a claim (ADR-0029 D-J): a Procedure
      // declares `true` if and only if it has a publish step. Asserted here as
      // the biconditional, so the fact stays true of any Procedure this
      // repository ever commits rather than only of the ones it has.
      const publishes = (definition.steps ?? []).some((step) => step.executor === 'publish');
      expect(definition.mutating, `${name} declares mutating without a publish step`).toBe(
        publishes,
      );
      // The biconditional is the whole of what this fact decides about a
      // publish step, and it is enough: a Procedure that publishes says so, and
      // one that says so publishes. Where the effect may reach is decided
      // elsewhere and by a person — a publish step needs a delegation step
      // before it and must be last (refused at `procedure accept`), the
      // Procedure needs a human acceptance, and every Run of it needs a
      // per-Case Decision carrying `--may-publish`, which is a terminal act.
      //
      // Until increment 33 this assertion also required `publishes` to be
      // `false` on every committed Procedure, under the sentence "this
      // repository publishes nothing". The owner ended that on 2026-08-01 by
      // extending the standing publishing grant to this repository
      // (`development-loop.md` §2, ADR-0054 D-D), and increment 33 exercised
      // it: this repository commits a delegating, publishing Procedure of its
      // own. The property was falsified by a product decision rather than
      // defended elsewhere, and it goes with the sentence (ADR-0056).

      const record = accepted.get(`${definition.procedure_id}@${definition.version}`);
      expect(record, `${name} has no acceptance in the ledger`).toBeDefined();
      const digest = `sha256:${createHash('sha256').update(canonicalJson(document)).digest('hex')}`;
      expect(record?.['procedure_digest'], `${name} has drifted since it was accepted`).toBe(
        digest,
      );
    }
  });

  /**
   * The eleventh fact (increment 14, ADR-0022 D-F; taught its seam by
   * increment 16, ADR-0024 D-G). It reads git history — `git log --reverse`
   * over the one committed ledger path, then each revision's bytes — and
   * never writes; spawning `git` is fine inside a Run (the increment-facts
   * rule), and no `continuity` command is spawned. The seam is read from the
   * committed file's own header and git history — no external registry.
   */
  it('every committed ledger revision is a byte-prefix of its successor within its format epoch, across exactly one digest-linked seam', () => {
    const log = spawnSync(
      'git',
      ['log', '--reverse', '--format=%H', '--', '.continuity/ledger/events.jsonl'],
      { cwd: repositoryRoot, encoding: 'utf8' },
    );
    expect(log.status, log.stderr).toBe(0);
    const hashes = log.stdout.split('\n').filter((line) => line.trim().length > 0);
    expect(hashes.length).toBeGreaterThan(0);
    const revisions = readBlobs(
      hashes.map((hash) => `${hash}:.continuity/ledger/events.jsonl`),
      expect,
    );
    expect(revisions).toHaveLength(hashes.length);
    const verdict = ledgerRevisionsGrowAppendOnly(revisions);
    expect(verdict.ok, verdict.detail).toBe(true);
    // This repository crossed the seam once, in increment 16. "At most one
    // seam" is the pure rule; "exactly one" is this repository's own history,
    // and a second one appearing would be a second conversion nobody decided.
    expect(verdict.seams, verdict.detail).toBe(1);
    // The budget, and why it is named rather than left at the 5 s default
    // (increment 28): this fact reads one blob per committed ledger revision,
    // and it gains one revision per self-hosted Run — 47 by now. What it
    // asserts is unchanged; what changed is that the default stopped being
    // enough while the rest of `test:tap` runs beside it, and a fact that fails
    // on machine load rather than on its subject is a fact nobody can read.
  }, 60000);
});

describe('self-hosting records: the fact assertion fails when its fact is false', () => {
  // Tiny fabricated revisions for the falsifiability proofs. The pure decision
  // parses events as raw JSON, so minimal envelopes suffice.
  const v1 = (events: readonly { seq: number; type: string }[]) =>
    `${events.map((event) => JSON.stringify(event)).join('\n')}\n`;
  const header = (predecessor: string, events: number) =>
    `${JSON.stringify({
      ledger_format: 2,
      converted_from: {
        digest: `sha256:${createHash('sha256').update(predecessor, 'utf8').digest('hex')}`,
        events,
      },
    })}\n`;
  const v2 = (headerLine: string, events: readonly { seq: number; type: string }[]) =>
    `${headerLine}${events.map((event) => `[${JSON.stringify(event)}]`).join('\n')}\n`;

  const e1 = { seq: 1, type: 'a' };
  const e2 = { seq: 2, type: 'b' };
  const e3 = { seq: 3, type: 'c' };

  it('the append-only-history decision holds on the designed shapes', () => {
    // Growing by appends within one epoch is the designed history.
    expect(ledgerRevisionsGrowAppendOnly([v1([e1]), v1([e1, e2]), v1([e1, e2, e3])]).ok).toBe(true);
    // The designed seam: conversion, digest-linked, value-identical, then growth.
    const predecessor = v1([e1, e2]);
    const seam = v2(header(predecessor, 2), [e1, e2]);
    const grown = `${seam}[${JSON.stringify(e3)}]\n`;
    const verdict = ledgerRevisionsGrowAppendOnly([v1([e1]), predecessor, seam, grown]);
    expect(verdict.ok, verdict.detail).toBe(true);
    expect(verdict.seams).toBe(1);
    // A single revision (or none) has no successor to violate.
    expect(ledgerRevisionsGrowAppendOnly([v1([e1])]).ok).toBe(true);
    expect(ledgerRevisionsGrowAppendOnly([]).ok).toBe(true);
  });

  it('fails on rewritten, truncated, or edited history within an epoch', () => {
    // A rewritten beginning is not append-only.
    expect(ledgerRevisionsGrowAppendOnly([v1([e1]), v1([{ seq: 1, type: 'x' }, e2])]).ok).toBe(
      false,
    );
    // A truncated successor is not append-only.
    expect(ledgerRevisionsGrowAppendOnly([v1([e1, e2]), v1([e1])]).ok).toBe(false);
    // An edited middle line is not append-only, even at equal length.
    expect(
      ledgerRevisionsGrowAppendOnly([v1([e1, e2, e3]), v1([e1, { seq: 2, type: 'X' }, e3])]).ok,
    ).toBe(false);
  });

  it('fails on a fabricated second seam', () => {
    const first = v1([e1]);
    const seamOne = v2(header(first, 1), [e1]);
    const backToV1 = v1([e1, e2]);
    // Returning to the first epoch after the seam is a rewrite.
    const returned = ledgerRevisionsGrowAppendOnly([first, seamOne, backToV1]);
    expect(returned.ok).toBe(false);
    expect(returned.detail).toMatch(/returns to the first-epoch format/);
    // Two v1→v2 crossings are two conversions; one is the rule.
    const seamTwo = v2(header(backToV1, 2), [e1, e2]);
    const twice = ledgerRevisionsGrowAppendOnly([first, seamOne, backToV1, seamTwo]);
    expect(twice.ok).toBe(false);
  });

  it('fails on a seam whose header digest does not match the predecessor', () => {
    const predecessor = v1([e1, e2]);
    const wrongDigest = v2(header(`${predecessor}tampered`, 2), [e1, e2]);
    const verdict = ledgerRevisionsGrowAppendOnly([predecessor, wrongDigest]);
    expect(verdict.ok).toBe(false);
    expect(verdict.detail).toMatch(/digest does not match/);
  });

  it('fails on a seam that drops or alters an event', () => {
    const predecessor = v1([e1, e2]);
    const dropped = ledgerRevisionsGrowAppendOnly([predecessor, v2(header(predecessor, 2), [e1])]);
    expect(dropped.ok).toBe(false);
    const altered = ledgerRevisionsGrowAppendOnly([
      predecessor,
      v2(header(predecessor, 2), [e1, { seq: 2, type: 'ALTERED' }]),
    ]);
    expect(altered.ok).toBe(false);
    expect(altered.detail).toMatch(/not value-identical/);
  });
});

describe('self-hosting: the frozen `agent` executor alias', () => {
  /**
   * Moved here by `C13`, unchanged (ADR-0052 D-A.4). It lived in
   * `packages/runtime/src/project-definitions.test.ts` and climbed four
   * directories to this repository's root, which made a runtime-package proof
   * depend on this repository's own committed records and on its own tree.
   * What it asserts is a fact this repository decides about itself.
   */
  /**
   * `inference` is the canonical name of the one bounded model-answered
   * executor (ADR-0024 D-E). `agent` survives as a deprecated alias for one
   * reason and one only: `.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json`
   * is pinned by digest in this repository's committed ledger, so its bytes
   * cannot change without breaking an acceptance a human recorded.
   *
   * This test is the fence around that exemption. Every other procedure
   * definition authored in this repository — the shipped official copies, the
   * harness fixtures, anything added later — must use `inference`, or the
   * alias quietly becomes live vocabulary instead of a frozen one.
   */
  const PINNED = join(
    repositoryRoot,
    '.continuity',
    'procedures',
    'project.name-verifying-tests.1.0.0.procedure.json',
  );

  function procedureFiles(dir: string): string[] {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : procedureFiles(path);
      return entry.name.endsWith('.procedure.json') ? [path] : [];
    });
  }

  function executors(file: string): string[] {
    const document = JSON.parse(readFileSync(file, 'utf8')) as { steps: { executor: string }[] };
    return document.steps.map((step) => step.executor);
  }

  it('is used by exactly one definition in this repository: the digest-pinned one', () => {
    const files = [
      ...procedureFiles(join(repositoryRoot, 'packages')),
      ...procedureFiles(join(repositoryRoot, 'apps')),
      ...procedureFiles(join(repositoryRoot, 'examples')),
      ...procedureFiles(join(repositoryRoot, '.continuity')),
    ];
    expect(files.length).toBeGreaterThan(0);
    const usingTheAlias = files.filter((file) => executors(file).includes('agent'));
    expect(usingTheAlias, 'the alias is frozen: only the pinned artifact may use it').toEqual([
      PINNED,
    ]);
  });

  it('still loads the pinned artifact, which is why it exists', async () => {
    // Invariant 4 across the seam: the bytes a human accepted still load, and
    // still hash to what the acceptance recorded.
    const bytes = readFileSync(PINNED, 'utf8');
    const document = JSON.parse(bytes) as unknown;
    expect(validateRecord('procedure-definition.schema.json', document)).toEqual({ valid: true });
    expect(executors(PINNED)).toContain('agent');
  });
});

describe('self-hosting: the forbidden claims, over this repository’s recorded content', () => {
  /**
   * Moved here by `C13`, unchanged (ADR-0052 D-A.4). These three assertions
   * lived in `packages/contracts/src/runtime/studio-wording.test.ts` and read
   * `.continuity/cases/` — this repository's own committed Case proposals —
   * from a contracts-package unit test. What they pin is a fact about this
   * repository's records, so the self-host lane is where they belong; the
   * predicate's own behaviour on the product's own words stayed in the package.
   *
   * What they pin (ADR-0038 D-M): until increment 30 `FORBIDDEN_CLAIMS`'s own
   * comment claimed that none of its phrases could appear in a Decision, a Case
   * title, a step action, a Check name or any bounded output — and concluded
   * that asserting the list over a whole artifact is therefore always a
   * legitimate check. **The property is false**, and it was found the way such
   * things are found: an end-to-end assertion written over a whole page failed
   * on this repository's own recorded content (ADR-0037, deviation 10). Pinned
   * against data, so that nobody can reinstate the claim by re-reading a
   * comment: the exact bytes `case open --from` copies into the ledger, which
   * is append-only, so what is here is here for good.
   *
   * They are deliberately **not** a rule about how a Case may be written. A
   * Case's intended outcome is the human's own words, and a product that
   * refused a person's sentence because it contained a phrase would be deciding
   * what they may say. The rules constrain a surface's own words; that is the
   * whole of it.
   */
  const casesDir = join(repositoryRoot, '.continuity', 'cases');

  function recordedIntendedOutcomes(): { file: string; text: string }[] {
    return readdirSync(casesDir)
      .filter((name) => name.endsWith('.case.json'))
      .sort()
      .map((name) => {
        const parsed = JSON.parse(readFileSync(join(casesDir, name), 'utf8')) as {
          intended_outcome?: string;
        };
        return { file: name, text: parsed.intended_outcome ?? '' };
      });
  }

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
});
