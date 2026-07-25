import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterAll, describe, expect, it } from 'vitest';

/**
 * The opt-in runner's three refusal modes, proven hermetically (ADR-0019
 * D-E). Every mode refuses loudly — never silently skips — before touching
 * anything: no pack, no scan, no repository read happens ahead of the gate.
 * The runner takes the source repository from the environment only; no
 * default path exists, and its refusals name the variables, never a path
 * into an evidence repository.
 */

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const runner = join(repositoryRoot, 'tools', 'real-consumer', 'run-real-consumer.mjs');

const notARepository = mkdtempSync(join(tmpdir(), 'continuity-refusal-'));
afterAll(() => rmSync(notARepository, { recursive: true, force: true }));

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

  it('never names a path into an evidence repository in any refusal', () => {
    const refusals = [
      invoke({}),
      invoke({ CONTINUITY_REAL_CONSUMER: '1' }),
      invoke({ CONTINUITY_REAL_CONSUMER: '1', CONTINUITY_REAL_CONSUMER_ROOT: notARepository }),
    ];
    for (const result of refusals) {
      expect(result.stderr).not.toContain('WebstormProjects');
      // A refusal writes nothing to stdout: the narration belongs to a run
      // that was actually allowed to start.
      expect(result.stdout).toBe('');
    }
  });
});
