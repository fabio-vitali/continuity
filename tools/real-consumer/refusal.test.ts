import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it } from 'vitest';

/**
 * The opt-in runner's four refusal modes, proven hermetically (ADR-0019 D-E;
 * the fourth since ADR-0020 D-B). Every mode refuses loudly — never silently
 * skips — before building anything: no pack, no copy, no scan happens ahead
 * of the gate. The runner takes the source repository from the environment
 * only; no default path exists, and its refusals name the variables (or the
 * two relative declaration paths), never a path into an evidence repository.
 */

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const runner = join(repositoryRoot, 'tools', 'real-consumer', 'run-real-consumer.mjs');

const notARepository = mkdtempSync(join(tmpdir(), 'continuity-refusal-'));

// A tiny throwaway git repository with one commit and no `.continuity/`
// declaration — the fourth mode's source: a real repository whose HEAD does
// not carry the consumer's committed declaration.
const undeclaredRepository = mkdtempSync(join(tmpdir(), 'continuity-refusal-undeclared-'));
const inRepo = (args: string[]) =>
  spawnSync('git', args, { cwd: undeclaredRepository, encoding: 'utf8' });
inRepo(['init', '--quiet', '--initial-branch=main']);
inRepo(['config', 'user.email', 'consumer@example.invalid']);
inRepo(['config', 'user.name', 'Undeclared Consumer']);
inRepo(['commit', '--quiet', '--no-gpg-sign', '--allow-empty', '-m', 'one commit, no declaration']);

afterAll(() => {
  rmSync(notARepository, { recursive: true, force: true });
  rmSync(undeclaredRepository, { recursive: true, force: true });
});

function invoke(env: Record<string, string>) {
  return spawnSync('node', [runner], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    // Blank both gate variables first, so the proof holds on a machine where
    // an operator exported them; each mode then sets exactly what it needs.
    env: {
      ...process.env,
      CONTINUITY_REAL_CONSUMER: '',
      CONTINUITY_REAL_CONSUMER_ROOT: '',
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
      CONTINUITY_REAL_CONSUMER_ROOT: undeclaredRepository,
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

  it('never names a path into an evidence repository in any refusal', () => {
    const refusals = [
      invoke({}),
      invoke({ CONTINUITY_REAL_CONSUMER: '1' }),
      invoke({ CONTINUITY_REAL_CONSUMER: '1', CONTINUITY_REAL_CONSUMER_ROOT: notARepository }),
      invoke({
        CONTINUITY_REAL_CONSUMER: '1',
        CONTINUITY_REAL_CONSUMER_ROOT: undeclaredRepository,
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
