import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it } from 'vitest';

/**
 * The opt-in runner's refusal modes, proven hermetically: the six standing
 * modes (ADR-0019 D-E; the fourth since ADR-0020 D-B, the fifth since
 * ADR-0021 D-B, the sixth — a first-epoch committed ledger, refused by name —
 * since ADR-0024 D-B) plus the two capture-path refusals of the opt-in
 * ledger capture (ADR-0022 D-A — the named file must not resolve inside the
 * source repository and must not already exist). Every mode refuses loudly —
 * never silently skips — before building anything: no pack, no copy, no scan
 * happens ahead of the gate. The runner takes the source repository and the
 * capture path from the environment only; no default path exists, and its
 * refusals name the variables (or the relative product paths of the missing
 * half, or the capture rule, or the format conversion), never a path into an
 * evidence repository and never an echoed operator path.
 */

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const runner = join(repositoryRoot, 'tools', 'real-consumer', 'run-real-consumer.mjs');

const notARepository = mkdtempSync(join(tmpdir(), 'continuity-refusal-'));

function tinyRepository(prefix: string): { root: string; git: (args: string[]) => void } {
  const root = mkdtempSync(join(tmpdir(), prefix));
  const git = (args: string[]) => {
    spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  };
  git(['init', '--quiet', '--initial-branch=main']);
  git(['config', 'user.email', 'consumer@example.invalid']);
  git(['config', 'user.name', 'Tiny Consumer']);
  return { root, git };
}

// A tiny throwaway git repository with one commit and no `.continuity/`
// declaration — the fourth mode's source: a real repository whose HEAD does
// not carry the consumer's committed declaration.
const undeclared = tinyRepository('continuity-refusal-undeclared-');
undeclared.git([
  'commit',
  '--quiet',
  '--no-gpg-sign',
  '--allow-empty',
  '-m',
  'one commit, no declaration',
]);

// A tiny throwaway repository whose HEAD carries both declaration files
// (dummy bytes suffice — the gate is `ls-tree` existence, pre-copy) but no
// committed profile or ledger — the fifth mode's source: a consumer that
// declared what done means but never committed its acceptance.
const declaredOnly = tinyRepository('continuity-refusal-declared-only-');
mkdirSync(join(declaredOnly.root, '.continuity', 'procedures'), { recursive: true });
mkdirSync(join(declaredOnly.root, '.continuity', 'cases'), { recursive: true });
writeFileSync(
  join(
    declaredOnly.root,
    '.continuity',
    'procedures',
    'project.verify-declared-level1-tests.1.0.0.procedure.json',
  ),
  '{}\n',
);
writeFileSync(join(declaredOnly.root, '.continuity', 'cases', 'level1.case.json'), '{}\n');
declaredOnly.git(['add', '-A']);
declaredOnly.git([
  'commit',
  '--quiet',
  '--no-gpg-sign',
  '-m',
  'the declaration, but no acceptance',
]);

// A tiny throwaway repository whose HEAD carries declaration and acceptance
// paths but whose committed ledger is in the first-epoch format — one bare
// envelope per line, no format header — the sixth mode's source. Dummy bytes
// suffice everywhere but the ledger's first line, whose shape is the gate.
const firstEpoch = tinyRepository('continuity-refusal-first-epoch-');
mkdirSync(join(firstEpoch.root, '.continuity', 'procedures'), { recursive: true });
mkdirSync(join(firstEpoch.root, '.continuity', 'cases'), { recursive: true });
mkdirSync(join(firstEpoch.root, '.continuity', 'ledger'), { recursive: true });
writeFileSync(
  join(
    firstEpoch.root,
    '.continuity',
    'procedures',
    'project.verify-declared-level1-tests.1.0.0.procedure.json',
  ),
  '{}\n',
);
writeFileSync(join(firstEpoch.root, '.continuity', 'cases', 'level1.case.json'), '{}\n');
writeFileSync(join(firstEpoch.root, '.continuity', 'profile.json'), '{}\n');
writeFileSync(
  join(firstEpoch.root, '.continuity', 'ledger', 'events.jsonl'),
  '{"type":"decision.recorded","seq":1}\n',
);
firstEpoch.git(['add', '-A']);
firstEpoch.git(['commit', '--quiet', '--no-gpg-sign', '-m', 'a first-epoch acceptance']);

// A scratch directory outside every repository, holding one pre-existing
// file — the already-exists capture refusal's target.
const captureScratch = mkdtempSync(join(tmpdir(), 'continuity-refusal-capture-'));
const existingCaptureFile = join(captureScratch, 'already-there.jsonl');
writeFileSync(existingCaptureFile, 'occupied\n');

afterAll(() => {
  rmSync(notARepository, { recursive: true, force: true });
  rmSync(undeclared.root, { recursive: true, force: true });
  rmSync(declaredOnly.root, { recursive: true, force: true });
  rmSync(firstEpoch.root, { recursive: true, force: true });
  rmSync(captureScratch, { recursive: true, force: true });
});

function invoke(env: Record<string, string>) {
  return spawnSync('node', [runner], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    // Blank the gate variables first, so the proof holds on a machine where
    // an operator exported them; each mode then sets exactly what it needs.
    env: {
      ...process.env,
      CONTINUITY_REAL_CONSUMER: '',
      CONTINUITY_REAL_CONSUMER_ROOT: '',
      CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: '',
      ...env,
    },
  });
}

describe('the opt-in real-consumer runner refuses loudly', () => {
  it('without CONTINUITY_REAL_CONSUMER=1, naming the variable', () => {
    const result = invoke({});
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER=1');
    expect(result.stderr).toContain('never silently skips');
  });

  it('without CONTINUITY_REAL_CONSUMER_ROOT, naming the variable and no real path', () => {
    const result = invoke({ CONTINUITY_REAL_CONSUMER: '1' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_ROOT is not set');
    expect(result.stderr).toContain('from the environment only');
  });

  it('with a root that is not a git repository', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: notARepository,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('does not point at a git repository');
  });

  it('with a source whose HEAD carries no committed declaration, naming the two product paths', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      '.continuity/procedures/project.verify-declared-level1-tests.1.0.0.procedure.json',
    );
    expect(result.stderr).toContain('.continuity/cases/level1.case.json');
    expect(result.stderr).toContain('reads the consumer’s own committed declaration');
    // The played hand is retired, not kept in reserve: the refusal says so.
    expect(result.stderr).toContain('never writes the declaration as a played hand');
  });

  it('with a source whose HEAD carries no committed acceptance, naming the two product paths', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: declaredOnly.root,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('.continuity/profile.json');
    expect(result.stderr).toContain('.continuity/ledger/events.jsonl');
    expect(result.stderr).toContain('reads the consumer’s own committed acceptance');
    expect(result.stderr).toContain('Commit the accepted profile and the acceptance ledger');
    // The per-run acceptance acts are retired, not kept in reserve.
    expect(result.stderr).toContain('never re-accepts in the copy');
  });

  it('with a committed ledger in the first-epoch format, naming the epoch and the conversion', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: firstEpoch.root,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('first-epoch format');
    expect(result.stderr).toContain('reads only ledger format 2');
    expect(result.stderr).toContain('tools/convert-ledger');
    expect(result.stderr).toContain('ADR-0024');
    // The conversion is the owner's one deliberate act, never the runner's.
    expect(result.stderr).toContain('never converts on the consumer’s behalf');
    expect(result.stderr).not.toContain('corrupt');
  });

  it('with a capture path inside the source repository, naming the rule and echoing no path', () => {
    const insidePath = join(undeclared.root, 'captured-ledger.jsonl');
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
      CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: insidePath,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE');
    expect(result.stderr).toContain('outside the source repository');
    // The line between the product's hand and the owner's: the runner never
    // gains a way to write into the consumer's tree.
    expect(result.stderr).toContain('never gains a way to write into');
    // The refusal names the rule, not the operator's path.
    expect(result.stderr).not.toContain(insidePath);
    expect(result.stdout).toBe('');
  });

  it('with a capture path that already exists, refusing to overwrite', () => {
    const result = invoke({
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
      CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: existingCaptureFile,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE');
    expect(result.stderr).toContain('already exists');
    expect(result.stderr).toContain('never overwrites');
    expect(result.stderr).not.toContain(existingCaptureFile);
    expect(result.stdout).toBe('');
  });

  it('never names a path into an evidence repository in any refusal', () => {
    const refusals = [
      invoke({}),
      invoke({ CONTINUITY_REAL_CONSUMER: '1' }),
      invoke({ CONTINUITY_REAL_CONSUMER: '1', CONTINUITY_REAL_CONSUMER_ROOT: notARepository }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: declaredOnly.root,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: firstEpoch.root,
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
        CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: join(undeclared.root, 'captured.jsonl'),
      }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: undeclared.root,
        CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: existingCaptureFile,
      }),
    ];
    for (const result of refusals) {
      expect(result.stderr).not.toContain('WebstormProjects');
      // A refusal writes nothing to stdout: the narration belongs to a run
      // that was actually allowed to start.
      expect(result.stdout).toBe('');
    }
  });
});
