import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { ProfileDiff, ProjectProfile } from '@continuity/contracts/runtime';
import { canonicalJson, toDomain } from '@continuity/contracts/runtime';
import {
  boundScriptName,
  carryAcceptedBounds,
  diffProfile,
  summarizeProfileDiff,
} from '@continuity/core';
import { DeterministicProjectScanner } from '@continuity/project';
import { describe, expect, it } from 'vitest';

import { unwrapLedger } from './ledger.js';

/**
 * The increment's own facts, published as named TAP assertions.
 *
 * This is the general fact channel D5 rests on: anything a deterministic script
 * can decide is published here as a named assertion, and the shipped
 * `official.declared-test-passes` Check reads it. The rung-1 Case names each of
 * these descriptions as a completion condition, so Continuity — not the
 * session's word — decides these facts and blocks the Case by name when one is
 * false.
 *
 * Two rules these assertions inherit from `records.test.ts`, both load-bearing:
 * they **read and never write**, and they **never spawn a `continuity`
 * command** — they run inside a Run, which holds the run lock, so a spawned
 * `continuity run start` would be refused at exit 3 and any command that wrote
 * would be writing inside the Run judging it. Since C3 (ADR-0030) the writer
 * lock is no longer held while a step executes, so the hazard is no longer a
 * deadlock — it is a test that reads its own subject. The rule is unchanged.
 * Spawning `node` (the guard script) or `git` is fine.
 *
 * The decision behind each assertion is a pure function, so the fixture tests
 * below can prove it fails when its fact is false — a negative test over a
 * fixture, never over the real repository. An assertion that cannot be shown to
 * fail is decoration, and shipping it would be exactly the ceremony this
 * increment exists to avoid.
 */

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

interface Verdict {
  readonly ok: boolean;
  readonly detail: string;
}

interface CaseContent {
  readonly title?: unknown;
  readonly intended_outcome?: unknown;
  readonly completion_conditions?: unknown;
}

// ------------------------------------------------------- decision functions --

/** The runtime increment named in the operating contract's Current phase. */
export function currentIncrement(contractText: string): number | null {
  const match = /^## Current phase: Runtime increment (\d+)\b/m.exec(contractText);
  return match ? Number(match[1]) : null;
}

/**
 * The ADR that records the current phase, read from the phase section itself.
 *
 * **This replaced an arithmetic, and the arithmetic did not fail loudly.** Until
 * `C14` these checks computed the ADR as `increment + 8` — runtime increment 1
 * is ADR-0009 — which held for thirty increments and stopped holding when
 * consolidation ADRs took numbers from the same sequence. With the phase heading
 * naming increment 31, `31 + 8` resolves to ADR-0039, the consolidation
 * programme's own record, which is at status `Proposed` and contains the
 * sentence "Runtime increment 31 returns to the normal loop" — so **both facts
 * passed while naming the wrong record**. A check that silently agrees is worse
 * than one that fails (ADR-0053 D-B).
 *
 * So the mapping is recorded where the phase's own facts belong — in the phase
 * section, on one line — and read from there. What stops that from being a
 * session naming whichever ADR suits it is {@link latestAdrNumber}: the phase's
 * record must be the newest in the sequence, which is a derivation and not a
 * declaration.
 */
export function phaseAdrNumber(contractText: string): number | null {
  const match = /Phase decision record:\s*ADR-(\d{4})/.exec(contractText);
  return match ? Number(match[1]) : null;
}

/** The highest ADR number `docs/decisions/` holds. An ADR takes the next one. */
export function latestAdrNumber(fileNames: readonly string[]): number | null {
  const numbers = fileNames
    .map((name) => /^(\d{4})-.*\.md$/.exec(name)?.[1])
    .filter((prefix): prefix is string => prefix !== undefined)
    .map(Number);
  return numbers.length === 0 ? null : Math.max(...numbers);
}

/** Fact: the active index carries a row for an ADR, so the record is indexed. */
export function indexListsAdr(indexText: string, adr: number): boolean {
  const prefix = String(adr).padStart(4, '0');
  return new RegExp(`\\[${prefix}\\]\\(${prefix}-`).test(indexText);
}

/**
 * Fact: the ADR the phase names is the newest one, and the index carries it.
 * This is what the deleted arithmetic used to buy — that the record a phase
 * points at cannot be chosen — and it buys it by derivation instead.
 */
export function phaseAdrIsTheNewestAndIndexed(
  named: number | null,
  latest: number | null,
  indexed: boolean,
): Verdict {
  if (named === null) return { ok: false, detail: 'the phase section names no decision record' };
  if (latest === null) return { ok: false, detail: 'docs/decisions/ holds no numbered ADR' };
  if (named !== latest) {
    return {
      ok: false,
      detail: `the phase names ADR-${String(named).padStart(4, '0')}, and the newest ADR is ${String(latest).padStart(4, '0')}`,
    };
  }
  return {
    ok: indexed,
    detail: indexed
      ? `the phase names ADR-${String(named).padStart(4, '0')}, which is the newest and is indexed`
      : `the active index carries no row for ADR-${String(named).padStart(4, '0')}`,
  };
}

/** Fact: the increment's ADR is present and at the status a live increment expects. */
export function adrAtExpectedStatus(adrText: string | null, expected = 'Proposed'): Verdict {
  if (adrText === null) return { ok: false, detail: 'the increment ADR is absent' };
  const status = /^- Status:\s*\*\*([^*]+)\*\*/m.exec(adrText)?.[1]?.trim() ?? '';
  // "Accepted" is what the *next* increment records once Fabio approves; while
  // the increment is under way its own ADR is Proposed.
  return {
    ok: status.startsWith(expected),
    detail: `the increment ADR status is "${status || 'unreadable'}", expected "${expected}"`,
  };
}

/** Fact: the ADR and the current phase name the same increment. */
export function adrNamesIncrement(adrText: string | null, increment: number): Verdict {
  if (adrText === null) return { ok: false, detail: 'the increment ADR is absent' };
  const names = new RegExp(`increment[- ]${increment}\\b`, 'i').test(adrText);
  return {
    ok: names,
    detail: `the ADR ${names ? 'names' : 'does not name'} increment ${increment}`,
  };
}

/** Fact: nothing outside `.continuity/` is uncommitted (the decidable, weakened form). */
export function nothingOutsideContinuityUncommitted(porcelainLines: readonly string[]): Verdict {
  const outside = porcelainLines
    .map((line) => line.slice(3).trim())
    .map((path) => (path.includes(' -> ') ? (path.split(' -> ')[1] ?? path) : path))
    .filter((path) => path.length > 0 && !path.startsWith('.continuity/'));
  return {
    ok: outside.length === 0,
    detail:
      outside.length === 0 ? 'clean outside .continuity/' : `uncommitted: ${outside.join(', ')}`,
  };
}

/** Fact: the branch has no upstream and no tag points at its head. */
export function branchNotPublished(upstreamExitCode: number, tagOutput: string): Verdict {
  const hasUpstream = upstreamExitCode === 0;
  const tags = tagOutput
    .split('\n')
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
  const ok = !hasUpstream && tags.length === 0;
  return {
    ok,
    detail: ok
      ? 'no upstream, no tag at HEAD'
      : `upstream=${hasUpstream}, tags=[${tags.join(', ')}]`,
  };
}

/** Fact: the guard script exited zero. Its teeth are the guards' own violation proofs. */
export function guardsPass(exitCode: number | null): boolean {
  return exitCode === 0;
}

/** Fact: every committed Case proposal matches the Case the ledger opened from it. */
export function caseProposalsMatchLedger(
  proposals: readonly { readonly path: string; readonly document: CaseContent }[],
  openedCases: readonly CaseContent[],
): Verdict {
  const same = (left: CaseContent, right: CaseContent) =>
    left.title === right.title &&
    left.intended_outcome === right.intended_outcome &&
    JSON.stringify(left.completion_conditions) === JSON.stringify(right.completion_conditions);
  const unmatched = proposals.filter(
    (proposal) => !openedCases.some((opened) => same(proposal.document, opened)),
  );
  return {
    ok: unmatched.length === 0,
    detail:
      unmatched.length === 0
        ? 'every committed Case matches an opened Case'
        : `no ledger Case matches: ${unmatched.map((proposal) => proposal.path).join(', ')}`,
  };
}

/**
 * Fact: the committed Project Profile's canonical digest equals the latest
 * `profile.accepted` event's `profile_digest` — the profile-side twin of the
 * Procedure drift fact. It reads committed state, never this Run's outcome.
 */
export function profileMatchesAcceptance(
  profileDigest: string,
  latestAcceptedDigest: string | null,
): Verdict {
  if (latestAcceptedDigest === null) {
    return { ok: false, detail: 'the ledger records no profile acceptance' };
  }
  const ok = profileDigest === latestAcceptedDigest;
  return {
    ok,
    detail: ok
      ? 'the committed profile still hashes to its accepted digest'
      : `the committed profile hashes to ${profileDigest}, but the latest acceptance recorded ${latestAcceptedDigest}`,
  };
}

/**
 * Fact: a fresh deterministic scan, compared through the same pure diff the
 * rescan renders, proposes no change to the accepted Project Profile. This is
 * the declaration-staleness tripwire: if a later increment changes what the
 * scanner reads without a reviewed rescan, the increment Case blocks by this
 * condition's name.
 */
export function rescanProposesNoChange(diff: ProfileDiff): Verdict {
  return {
    ok: !diff.changed,
    detail: diff.changed
      ? `the rescan proposes: ${summarizeProfileDiff(diff)}`
      : 'a fresh deterministic scan proposes no change',
  };
}

// ----------------------------------------------------------- real-repo reads --

async function readOrThrow(path: string, what: string): Promise<string> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    // A missing record is a failure, never a skip — the increment-2 rule.
    throw new Error(`${what} is missing at ${path}. (${(error as Error).message})`);
  }
}

async function readIncrementAdr(): Promise<{
  increment: number;
  adr: number | null;
  adrText: string | null;
  names: readonly string[];
}> {
  const contract = await readOrThrow(
    join(repositoryRoot, 'docs', 'engineering', 'agent-operating-contract.md'),
    'The operating contract',
  );
  const increment = currentIncrement(contract);
  if (increment === null) {
    throw new Error('The operating contract does not name a current runtime increment.');
  }
  const adr = phaseAdrNumber(contract);
  const decisionsDir = join(repositoryRoot, 'docs', 'decisions');
  const names = await readdir(decisionsDir);
  if (adr === null) return { increment, adr, adrText: null, names };
  const prefix = String(adr).padStart(4, '0');
  const file = names.find((name) => name.startsWith(`${prefix}-`) && name.endsWith('.md'));
  const adrText = file ? await readFile(join(decisionsDir, file), 'utf8') : null;
  return { increment, adr, adrText, names };
}

async function readOpenedCases(): Promise<CaseContent[]> {
  const ledger = await readOrThrow(
    join(repositoryRoot, '.continuity', 'ledger', 'events.jsonl'),
    'The accepted-event ledger',
  );
  return unwrapLedger(ledger)
    .map((event) => event as { type: string; data: { case?: CaseContent } })
    .filter((event) => event.type === 'case.opened')
    .map((event) => event.data.case ?? {});
}

async function readCommittedProposals(): Promise<{ path: string; document: CaseContent }[]> {
  const casesDir = join(repositoryRoot, '.continuity', 'cases');
  if (!existsSync(casesDir)) return [];
  const names = (await readdir(casesDir)).filter((name) => name.endsWith('.case.json'));
  const proposals: { path: string; document: CaseContent }[] = [];
  for (const name of names) {
    const document = JSON.parse(await readFile(join(casesDir, name), 'utf8')) as CaseContent;
    proposals.push({ path: `.continuity/cases/${name}`, document });
  }
  return proposals;
}

async function readAcceptedProfile(): Promise<{
  profile: ProjectProfile;
  digest: string;
  latestAcceptedDigest: string | null;
}> {
  const raw = await readOrThrow(
    join(repositoryRoot, '.continuity', 'profile.json'),
    'The reviewed Project Profile',
  );
  const record: unknown = JSON.parse(raw);
  const digest = `sha256:${createHash('sha256').update(canonicalJson(record)).digest('hex')}`;
  const ledger = await readOrThrow(
    join(repositoryRoot, '.continuity', 'ledger', 'events.jsonl'),
    'The accepted-event ledger',
  );
  const latestAcceptedDigest =
    unwrapLedger(ledger)
      .map((event) => event as { type: string; data: { profile_digest?: string } })
      .filter((event) => event.type === 'profile.accepted')
      .at(-1)?.data.profile_digest ?? null;
  return { profile: toDomain<ProjectProfile>(record), digest, latestAcceptedDigest };
}

const git = (args: string[]) => spawnSync('git', args, { cwd: repositoryRoot, encoding: 'utf8' });

// ------------------------------------ the named facts, decided over this repo --

describe('self-hosting: the increment decides its own facts', () => {
  it('every committed Case proposal matches the Case the ledger opened from it', async () => {
    const verdict = caseProposalsMatchLedger(
      await readCommittedProposals(),
      await readOpenedCases(),
    );
    expect(verdict.ok, verdict.detail).toBe(true);
  });

  it('the increment ADR is present and at the status this increment expects', async () => {
    const { adrText } = await readIncrementAdr();
    const verdict = adrAtExpectedStatus(adrText);
    expect(verdict.ok, verdict.detail).toBe(true);
  });

  it('the operating contract phase and the increment ADR name the same increment', async () => {
    const { increment, adrText } = await readIncrementAdr();
    const verdict = adrNamesIncrement(adrText, increment);
    expect(verdict.ok, verdict.detail).toBe(true);
  });

  // Added by `C14`. This is what the deleted `increment + 8` used to buy: that
  // the record a phase points at is not one somebody chose (ADR-0053 D-B).
  it('the decision record the phase names is the newest ADR, and the index carries it', async () => {
    const { adr, names } = await readIncrementAdr();
    const index = await readOrThrow(
      join(repositoryRoot, 'docs', 'decisions', 'README.md'),
      'The active decision index',
    );
    const verdict = phaseAdrIsTheNewestAndIndexed(
      adr,
      latestAdrNumber(names),
      adr !== null && indexListsAdr(index, adr),
    );
    expect(verdict.ok, verdict.detail).toBe(true);
  });

  it('the boundary guards pass over the committed repository', () => {
    const result = spawnSync('node', ['tools/guards/check-boundaries.mjs'], {
      cwd: repositoryRoot,
      encoding: 'utf8',
    });
    expect(guardsPass(result.status), `${result.stdout}${result.stderr}`).toBe(true);
  });

  it('nothing outside .continuity is uncommitted in the working tree', () => {
    const status = git(['status', '--porcelain']);
    expect(status.status, status.stderr).toBe(0);
    const lines = status.stdout.split('\n').filter((line) => line.length > 0);
    const verdict = nothingOutsideContinuityUncommitted(lines);
    expect(verdict.ok, verdict.detail).toBe(true);
  });

  it('the increment branch has no upstream and no tag at its head', () => {
    const upstream = git(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{upstream}']);
    const tags = git(['tag', '--points-at', 'HEAD']);
    const verdict = branchNotPublished(upstream.status ?? 1, tags.stdout);
    expect(verdict.ok, verdict.detail).toBe(true);
  });

  it('the committed Project Profile still matches its acceptance', async () => {
    const { digest, latestAcceptedDigest } = await readAcceptedProfile();
    const verdict = profileMatchesAcceptance(digest, latestAcceptedDigest);
    expect(verdict.ok, verdict.detail).toBe(true);
  });

  // The scanner runs in-process against this repository — it reads and never
  // writes, and no `continuity` command is spawned. The accepted selections
  // AND the accepted bounds are derived from the accepted profile, through the
  // product's own `carryAcceptedBounds`, which is exactly what a rescan
  // re-applies. Deriving the selections alone made this fact report a diff on
  // any binding a human reviewed at anything but the defaults — a difference
  // between the fact and the command it claims to speak for (ADR-0056).
  it('a fresh deterministic scan proposes no change to the accepted Project Profile', async () => {
    const { profile } = await readAcceptedProfile();
    const scanner = new DeterministicProjectScanner({ root: repositoryRoot });
    const bindCommands = Object.keys(profile.commands).filter((name) => name !== 'test');
    const proposal = await scanner.scan({
      testScript: boundScriptName(profile.commands.test),
      ...(bindCommands.length === 0 ? {} : { bindCommands }),
      commandBounds: carryAcceptedBounds(profile, undefined),
    });
    const verdict = rescanProposesNoChange(diffProfile({ accepted: profile, proposal }));
    expect(verdict.ok, verdict.detail).toBe(true);
  });
});

// -------------------------- each fact assertion fails when its fact is false --

describe('self-hosting: each fact assertion fails when its fact is false', () => {
  it('the ADR-status decision fails on a missing ADR and on the wrong status', () => {
    expect(adrAtExpectedStatus(null).ok).toBe(false);
    expect(adrAtExpectedStatus('- Status: **Accepted** (2026-07-24)').ok).toBe(false);
    expect(adrAtExpectedStatus('- Status: **Proposed** (2026-07-24)').ok).toBe(true);
  });

  it('the phase-record decision reads the ADR the phase names, and nothing else', () => {
    expect(phaseAdrNumber('**Phase decision record: ADR-0053.**')).toBe(53);
    // A line prettier wrapped is the same statement.
    expect(phaseAdrNumber('Phase decision record:\nADR-0009')).toBe(9);
    // An ADR mentioned in passing is not the phase's record.
    expect(phaseAdrNumber('recorded in ADR-0039 and specified in the program')).toBeNull();
    expect(phaseAdrNumber('## Current phase: Runtime increment 31')).toBeNull();
  });

  it('the newest-ADR decision fails on a phase pointing anywhere but at the newest record', () => {
    const names = ['0001-a.md', '0052-b.md', '0053-c.md', 'README.md'];
    expect(latestAdrNumber(names)).toBe(53);
    expect(latestAdrNumber(['README.md'])).toBeNull();
    // The failure this exists for: the arithmetic used to resolve ADR-0039, and
    // ADR-0039 is `Proposed` and names increment 31, so both older facts passed.
    expect(phaseAdrIsTheNewestAndIndexed(39, 53, true).ok).toBe(false);
    expect(phaseAdrIsTheNewestAndIndexed(39, 53, true).detail).toContain('0039');
    expect(phaseAdrIsTheNewestAndIndexed(null, 53, true).ok).toBe(false);
    expect(phaseAdrIsTheNewestAndIndexed(53, null, true).ok).toBe(false);
    // Newest, and still not indexed, is still a failure.
    expect(phaseAdrIsTheNewestAndIndexed(53, 53, false).ok).toBe(false);
    expect(phaseAdrIsTheNewestAndIndexed(53, 53, true).ok).toBe(true);
  });

  it('the index decision sees a linked row and not a mention', () => {
    const index =
      '| [0053](0053-the-closing-audit.md) | The closing audit | `C14` | **Proposed** |';
    expect(indexListsAdr(index, 53)).toBe(true);
    expect(indexListsAdr(index, 52)).toBe(false);
    expect(indexListsAdr('ADR-0053 is the closing audit', 53)).toBe(false);
  });

  it('the ADR-agreement decision fails when the ADR names a different increment', () => {
    const adr =
      '# ADR-0014\n\n- Scope: increment 6 — the increment holds its own definition of done.';
    expect(adrNamesIncrement(adr, 6).ok).toBe(true);
    expect(adrNamesIncrement(adr, 5).ok).toBe(false);
    expect(adrNamesIncrement(null, 6).ok).toBe(false);
  });

  it('the uncommitted decision fails outside .continuity and ignores changes within it', () => {
    expect(nothingOutsideContinuityUncommitted([' M packages/core/src/x.ts']).ok).toBe(false);
    expect(nothingOutsideContinuityUncommitted(['?? tools/new-file.ts']).ok).toBe(false);
    // A change *inside* .continuity is the Run's own writing, and is excluded —
    // "the working tree is clean" is not decidable inside a Run (ADR-0014 D7.3).
    expect(nothingOutsideContinuityUncommitted([' M .continuity/ledger/events.jsonl']).ok).toBe(
      true,
    );
    expect(nothingOutsideContinuityUncommitted([]).ok).toBe(true);
  });

  it('the not-published decision fails on an upstream and on a tag at head', () => {
    expect(branchNotPublished(0, '').ok).toBe(false);
    expect(branchNotPublished(1, 'v1.0.0\n').ok).toBe(false);
    expect(branchNotPublished(1, '').ok).toBe(true);
  });

  it('the guard decision fails on a non-zero guard exit', () => {
    expect(guardsPass(0)).toBe(true);
    expect(guardsPass(1)).toBe(false);
    expect(guardsPass(null)).toBe(false);
  });

  it('the profile-acceptance decision fails on a drifted digest and on a missing acceptance', () => {
    const digest = `sha256:${'a'.repeat(64)}`;
    expect(profileMatchesAcceptance(digest, `sha256:${'b'.repeat(64)}`).ok).toBe(false);
    expect(profileMatchesAcceptance(digest, null).ok).toBe(false);
    expect(profileMatchesAcceptance(digest, digest).ok).toBe(true);
  });

  it('the rescan decision fails on a non-empty diff, naming what the rescan proposes', () => {
    const changed: ProfileDiff = {
      schemaVersion: '0.1.0',
      changed: true,
      facts: {
        added: [
          {
            factId: 'fact-000000000001',
            kind: 'node-version',
            value: '25.0.0',
            source: '.node-version',
            confidence: 1,
            method: 'deterministic',
          },
        ],
        removed: [],
      },
      commands: [],
    };
    const verdict = rescanProposesNoChange(changed);
    expect(verdict.ok).toBe(false);
    expect(verdict.detail).toContain('node-version');
    expect(
      rescanProposesNoChange({
        schemaVersion: '0.1.0',
        changed: false,
        facts: { added: [], removed: [] },
        commands: [],
      }).ok,
    ).toBe(true);
  });

  it('the Case-matches-ledger decision fails on a committed Case the ledger never opened', () => {
    const proposal: CaseContent = {
      title: 'A committed Case',
      intended_outcome: 'It is opened somewhere in the ledger.',
      completion_conditions: [{ condition_id: 'a', statement: 's', checks: [] }],
    };
    const differentInLedger: CaseContent = {
      ...proposal,
      completion_conditions: [{ condition_id: 'b', statement: 's', checks: [] }],
    };
    expect(
      caseProposalsMatchLedger([{ path: 'x.case.json', document: proposal }], [differentInLedger])
        .ok,
    ).toBe(false);
    expect(
      caseProposalsMatchLedger([{ path: 'x.case.json', document: proposal }], [proposal]).ok,
    ).toBe(true);
    // No committed Case files yet is vacuously satisfied — there is nothing that
    // could mismatch. The teeth are the mismatch case above.
    expect(caseProposalsMatchLedger([], []).ok).toBe(true);
  });
});
