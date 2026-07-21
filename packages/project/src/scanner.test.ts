import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { validateRecord } from '@continuity/contracts/runtime';
import { UsageError } from '@continuity/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DeterministicProjectScanner } from './scanner.js';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'continuity-scan-'));
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function writeManifest(manifest: Record<string, unknown>) {
  await writeFile(join(root, 'package.json'), JSON.stringify(manifest, null, 2), 'utf8');
}

const scan = () => new DeterministicProjectScanner({ root }).scan();

describe('deterministic project scan', () => {
  it('proposes a profile from what it observed, with a source and a confidence', async () => {
    await writeManifest({
      name: 'tiny-orders',
      type: 'module',
      scripts: { test: 'node --test --test-reporter=tap "src/**/*.test.ts"' },
      engines: { node: '>=24 <25' },
    });
    await writeFile(join(root, 'package-lock.json'), '{}', 'utf8');
    await writeFile(join(root, 'tsconfig.json'), '{}', 'utf8');
    await mkdir(join(root, '.git'));

    const proposal = await scan();

    expect(proposal.projectName).toBe('tiny-orders');
    expect(proposal.mode).toBe('observe');
    expect(proposal.commands.test.argv).toEqual(['npm', 'run', '--silent', 'test']);
    expect(proposal.facts.map((fact) => fact.kind)).toEqual([
      'language',
      'module-system',
      'node-version',
      'package-manager',
      'project-name',
      'test-command',
      'version-control',
    ]);
    expect(proposal.facts.every((fact) => fact.method === 'deterministic')).toBe(true);
    expect(proposal.facts.every((fact) => fact.source.length > 0)).toBe(true);
    expect(proposal.facts.every((fact) => /^fact-[0-9a-f]{12}$/.test(fact.factId))).toBe(true);
  });

  it('produces a proposal that satisfies the canonical schema', async () => {
    await writeManifest({ name: 'tiny-orders', scripts: { test: 'node --test' } });
    const proposal = await scan();
    const record = {
      schema_version: proposal.schemaVersion,
      project_name: proposal.projectName,
      mode: proposal.mode,
      facts: proposal.facts.map((fact) => ({
        fact_id: fact.factId,
        kind: fact.kind,
        value: fact.value,
        source: fact.source,
        confidence: fact.confidence,
        method: fact.method,
      })),
      commands: {
        test: {
          argv: proposal.commands.test.argv,
          timeout_ms: proposal.commands.test.timeoutMs,
          max_output_bytes: proposal.commands.test.maxOutputBytes,
          env_allowlist: proposal.commands.test.envAllowlist,
        },
      },
    };
    expect(validateRecord('profile-proposal.schema.json', record)).toEqual({ valid: true });
  });

  it('is deterministic: the same project scans to the same proposal', async () => {
    await writeManifest({ name: 'tiny-orders', scripts: { test: 'node --test' } });
    const first = await scan();
    const second = await scan();
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it('rates an implied package manager below a declared one', async () => {
    await writeManifest({ name: 'a', scripts: { test: 'node --test' } });
    await writeFile(join(root, 'pnpm-lock.yaml'), '', 'utf8');
    const implied = await scan();
    expect(implied.facts.find((fact) => fact.kind === 'package-manager')).toMatchObject({
      value: 'pnpm',
      source: 'pnpm-lock.yaml',
      confidence: 0.9,
    });

    await writeManifest({
      name: 'a',
      packageManager: 'pnpm@10.30.3',
      scripts: { test: 'node --test' },
    });
    const declared = await scan();
    expect(declared.facts.find((fact) => fact.kind === 'package-manager')).toMatchObject({
      source: 'package.json#packageManager',
      confidence: 1,
    });
  });

  it('labels a default it assumed rather than observed', async () => {
    await writeManifest({ name: 'a', scripts: { test: 'node --test' } });
    const proposal = await scan();
    expect(proposal.facts.find((fact) => fact.kind === 'module-system')).toMatchObject({
      value: 'commonjs',
      confidence: 0.8,
    });
  });

  it('refuses to invent a test command the project does not declare', async () => {
    await writeManifest({ name: 'a', scripts: {} });
    await expect(scan()).rejects.toThrow(/declares no `scripts.test`/);
  });

  it('refuses a project it cannot map instead of guessing', async () => {
    await expect(scan()).rejects.toThrow(UsageError);
    await writeFile(join(root, 'package.json'), '{ not json', 'utf8');
    await expect(scan()).rejects.toThrow(/not valid JSON/);
  });

  it('writes nothing while scanning', async () => {
    await writeManifest({ name: 'a', scripts: { test: 'node --test' } });
    await scan();
    const { readdir } = await import('node:fs/promises');
    await expect(readdir(root)).resolves.toEqual(['package.json']);
  });
});
