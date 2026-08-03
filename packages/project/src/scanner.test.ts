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

describe('reviewed test-script selection', () => {
  const MANIFEST = {
    name: 'tiny-orders',
    packageManager: 'pnpm@10.30.3',
    scripts: {
      test: 'nx run-many -t test',
      'test:tap': 'vitest run --reporter=tap packages tools',
      build: 'nx run-many -t build',
    },
  };

  it('binds the selected script through the detected package manager', async () => {
    await writeManifest(MANIFEST);
    const proposal = await new DeterministicProjectScanner({ root }).scan({
      testScript: 'test:tap',
    });
    expect(proposal.commands.test.argv).toEqual(['pnpm', 'run', '--silent', 'test:tap']);
    // The selection changes which script runs, never the bounds it runs under.
    expect(proposal.commands.test.timeoutMs).toBe(120_000);
    expect(proposal.commands.test.maxOutputBytes).toBe(1_048_576);
    expect(proposal.commands.test.envAllowlist).toEqual(['PATH', 'HOME', 'LANG']);
  });

  it('records the selected script as its own fact, with its true source', async () => {
    await writeManifest(MANIFEST);
    const proposal = await new DeterministicProjectScanner({ root }).scan({
      testScript: 'test:tap',
    });
    const testCommands = proposal.facts.filter((fact) => fact.kind === 'test-command');
    expect(testCommands).toEqual([
      expect.objectContaining({
        value: 'nx run-many -t test',
        source: 'package.json#scripts.test',
        confidence: 1,
        method: 'deterministic',
      }),
      expect.objectContaining({
        value: 'vitest run --reporter=tap packages tools',
        source: 'package.json#scripts.test:tap',
        confidence: 1,
        method: 'deterministic',
      }),
    ]);
  });

  it('refuses a script the manifest does not declare, and names the ones it does', async () => {
    await writeManifest(MANIFEST);
    const scanning = new DeterministicProjectScanner({ root }).scan({ testScript: 'tap' });
    await expect(scanning).rejects.toThrow(UsageError);
    await expect(scanning).rejects.toThrow(/declares no `scripts.tap`/);
    await expect(scanning).rejects.toThrow(/build, test, test:tap/);
  });

  it('selecting `test` explicitly is the unchanged default, with no duplicated fact', async () => {
    await writeManifest(MANIFEST);
    const scanner = new DeterministicProjectScanner({ root });
    const selected = await scanner.scan({ testScript: 'test' });
    const plain = await scanner.scan();
    expect(JSON.stringify(selected)).toBe(JSON.stringify(plain));
  });

  it('still produces a proposal that satisfies the canonical schema', async () => {
    await writeManifest(MANIFEST);
    const proposal = await new DeterministicProjectScanner({ root }).scan({
      testScript: 'test:tap',
    });
    expect(
      validateRecord('profile-proposal.schema.json', {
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
      }),
    ).toEqual({ valid: true });
  });
});

describe('reviewed additional bound commands', () => {
  const MANIFEST = {
    name: 'tiny-orders',
    scripts: {
      test: 'node --test',
      'test:hermetic': 'node scripts/hermetic.mjs',
      'lint:gate': 'node scripts/lint-gate.mjs',
      'check:types': 'tsc --noEmit',
      build: 'tsc -b',
    },
  };

  const scanWith = (options: Parameters<DeterministicProjectScanner['scan']>[0]) =>
    new DeterministicProjectScanner({ root }).scan(options);

  it('binds a selected second command by its script name, verbatim, beside `test`', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({ bindCommands: ['lint:gate'] });

    expect(Object.keys(proposal.commands).sort()).toEqual(['lint:gate', 'test']);
    expect(proposal.commands['lint:gate']?.argv).toEqual(['npm', 'run', '--silent', 'lint:gate']);
    // The binding is a sourced fact of its own kind, beside `test-command`.
    expect(proposal.facts.filter((fact) => fact.kind === 'bound-command')).toEqual([
      expect.objectContaining({
        value: 'node scripts/lint-gate.mjs',
        source: 'package.json#scripts.lint:gate',
        confidence: 1,
        method: 'deterministic',
      }),
    ]);
  });

  it('binds several commands in a stable sorted order, deduplicating repeats', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({
      bindCommands: ['lint:gate', 'check:types', 'lint:gate'],
    });
    expect(Object.keys(proposal.commands)).toEqual(['test', 'check:types', 'lint:gate']);
  });

  it('refuses a script the manifest does not declare, with the selection refusal shape', async () => {
    await writeManifest(MANIFEST);
    const scanning = scanWith({ bindCommands: ['deploy'] });
    await expect(scanning).rejects.toThrow(UsageError);
    await expect(scanning).rejects.toThrow(/declares no `scripts.deploy`/);
    await expect(scanning).rejects.toThrow(/does not invent one/);
  });

  it('refuses to rebind the test through --bind-command', async () => {
    await writeManifest(MANIFEST);
    await expect(scanWith({ bindCommands: ['test'] })).rejects.toThrow(
      /already the reviewed test binding/,
    );
    await expect(
      scanWith({ testScript: 'test:hermetic', bindCommands: ['test:hermetic'] }),
    ).rejects.toThrow(/already the reviewed test binding/);
  });

  it('refuses a name outside the bound-command name shape', async () => {
    await writeManifest({
      name: 'tiny-orders',
      scripts: { test: 'node --test', Deploy: 'echo no' },
    });
    await expect(scanWith({ bindCommands: ['Deploy'] })).rejects.toThrow(
      /cannot be a bound command name/,
    );
  });

  it('produces a proposal that satisfies the widened canonical schema', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({ testScript: 'test:hermetic', bindCommands: ['lint:gate'] });
    const spec = (name: string) => ({
      argv: proposal.commands[name]?.argv,
      timeout_ms: proposal.commands[name]?.timeoutMs,
      max_output_bytes: proposal.commands[name]?.maxOutputBytes,
      env_allowlist: proposal.commands[name]?.envAllowlist,
    });
    expect(
      validateRecord('profile-proposal.schema.json', {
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
        commands: { test: spec('test'), 'lint:gate': spec('lint:gate') },
      }),
    ).toEqual({ valid: true });
  });
});

/**
 * The reviewed bounds (ADR-0026 D-D). `command-spec` has carried `argv`,
 * `timeout_ms`, `max_output_bytes` and `env_allowlist` since increment 1, and
 * the ceilings have always permitted what a coding agent needs. What was
 * missing was the review — and, because these are **scan inputs**, every
 * refusal below is the same refusal `init` and `init --accept` both give.
 */
describe('reviewed bounds, per binding', () => {
  const MANIFEST = {
    name: 'tiny-orders',
    scripts: {
      test: 'node --test',
      'delegated-worker': 'some-agent --print',
    },
  };

  const scanWith = (options: Parameters<DeterministicProjectScanner['scan']>[0]) =>
    new DeterministicProjectScanner({ root }).scan(options);

  it('applies a reviewed timeout, output cap and environment to the binding it names', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({
      bindCommands: ['delegated-worker'],
      commandBounds: {
        'delegated-worker': {
          timeoutMs: 900_000,
          maxOutputBytes: 4_194_304,
          envAllowlist: ['PATH', 'HOME', 'LANG', 'USER'],
        },
      },
    });

    expect(proposal.commands['delegated-worker']).toEqual({
      // argv is never settable: it is the project's own declared script.
      argv: ['npm', 'run', '--silent', 'delegated-worker'],
      timeoutMs: 900_000,
      maxOutputBytes: 4_194_304,
      envAllowlist: ['PATH', 'HOME', 'LANG', 'USER'],
    });
    // Reviewing one binding leaves every other one exactly as it was.
    expect(proposal.commands.test).toEqual({
      argv: ['npm', 'run', '--silent', 'test'],
      timeoutMs: 120_000,
      maxOutputBytes: 1_048_576,
      envAllowlist: ['PATH', 'HOME', 'LANG'],
    });
  });

  it('reviews the `test` binding by the same surface, with no worker vocabulary anywhere', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({ commandBounds: { test: { timeoutMs: 600_000 } } });
    expect(proposal.commands.test.timeoutMs).toBe(600_000);
    // The two bounds not named stay the scanner's defaults: a review states
    // what it changed, not what it left alone.
    expect(proposal.commands.test.maxOutputBytes).toBe(1_048_576);
    expect(proposal.commands.test.envAllowlist).toEqual(['PATH', 'HOME', 'LANG']);
  });

  it('refuses a binding the scan does not produce, by name', async () => {
    await writeManifest(MANIFEST);
    const scanning = scanWith({ commandBounds: { 'delegated-worker': { timeoutMs: 900_000 } } });
    await expect(scanning).rejects.toThrow(UsageError);
    await expect(scanning).rejects.toThrow(/No bound command is named "delegated-worker"/);
    await expect(scanning).rejects.toThrow(/This scan binds: test/);
  });

  it('refuses a value outside command-spec’s ceilings, quoting the bound', async () => {
    await writeManifest(MANIFEST);
    await expect(scanWith({ commandBounds: { test: { timeoutMs: 3_600_001 } } })).rejects.toThrow(
      /between 1000 and 3600000; --command-timeout received 3600001/,
    );
    await expect(scanWith({ commandBounds: { test: { timeoutMs: 999 } } })).rejects.toThrow(
      /between 1000 and 3600000/,
    );
    await expect(
      scanWith({ commandBounds: { test: { maxOutputBytes: 67_108_865 } } }),
    ).rejects.toThrow(/between 1024 and 67108864/);
    await expect(scanWith({ commandBounds: { test: { timeoutMs: 1_000.5 } } })).rejects.toThrow(
      /whole number of milliseconds/,
    );
  });

  it('does not move a ceiling: the maxima themselves are still accepted', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({
      commandBounds: { test: { timeoutMs: 3_600_000, maxOutputBytes: 67_108_864 } },
    });
    expect(proposal.commands.test.timeoutMs).toBe(3_600_000);
    expect(proposal.commands.test.maxOutputBytes).toBe(67_108_864);
  });

  it('refuses an environment entry that is not a variable name', async () => {
    await writeManifest(MANIFEST);
    await expect(
      scanWith({ commandBounds: { test: { envAllowlist: ['PATH', 'anthropic_api_key'] } } }),
    ).rejects.toThrow(/"anthropic_api_key", which is not an environment variable name/);
    // The refusal says what is and is not read, because an allowlist invites
    // the reader to think otherwise.
    await expect(
      scanWith({ commandBounds: { test: { envAllowlist: ['PATH=x'] } } }),
    ).rejects.toThrow(/never reads, prints, or records a value/);
  });

  /**
   * §4.6's clause "never enter … any agent's environment", turned from prose
   * into a rule a consumer cannot break by review (ADR-0028 D-H). A command's
   * environment is built from the reviewed allowlist, so the allowlist is the
   * only door — and the door is shut by name for the credentials Continuity
   * itself reads.
   */
  it('refuses to hand over a credential Continuity itself reads, quoting it and the rule', async () => {
    await writeManifest(MANIFEST);
    for (const name of ['CONTINUITY_GITHUB_TOKEN', 'GITHUB_TOKEN', 'ANTHROPIC_API_KEY']) {
      await expect(
        scanWith({ commandBounds: { test: { envAllowlist: ['PATH', name] } } }),
        name,
      ).rejects.toThrow(new RegExp(`"${name}"`));
      await expect(
        scanWith({ commandBounds: { test: { envAllowlist: [name] } } }),
        name,
      ).rejects.toThrow(/never enter[^]*any agent’s environment/);
    }
  });

  it('refuses it identically wherever the review arrives from, and leaves the default scan alone', async () => {
    await writeManifest(MANIFEST);
    // The same refusal on the `test` binding and on a second bound command:
    // there is no binding for which the door is open.
    await expect(
      scanWith({
        bindCommands: ['delegated-worker'],
        commandBounds: { 'delegated-worker': { envAllowlist: ['PATH', 'GITHUB_TOKEN'] } },
      }),
    ).rejects.toThrow(/"GITHUB_TOKEN"/);
    // And a scan nobody reviewed is untouched: the refusal fires only on a
    // reviewed list an operator supplied, so no default proposal moves.
    const untouched = await scanWith({});
    expect(untouched.commands.test.envAllowlist).toEqual(['PATH', 'HOME', 'LANG']);
  });

  it('replaces the reviewed environment rather than adding to it, and deduplicates', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({
      commandBounds: { test: { envAllowlist: ['USER', 'USER'] } },
    });
    // PATH, HOME and LANG are gone: a review states what is handed over in
    // full, readable off one line.
    expect(proposal.commands.test.envAllowlist).toEqual(['USER']);
  });

  it('accepts an empty reviewed environment: hand over nothing, said explicitly', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({ commandBounds: { test: { envAllowlist: [] } } });
    expect(proposal.commands.test.envAllowlist).toEqual([]);
  });

  it('produces a proposal that still satisfies the canonical schema, with no new field', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({
      bindCommands: ['delegated-worker'],
      commandBounds: {
        'delegated-worker': { timeoutMs: 900_000, envAllowlist: ['PATH', 'HOME', 'LANG', 'USER'] },
      },
    });
    const spec = (name: string) => ({
      argv: proposal.commands[name]?.argv,
      timeout_ms: proposal.commands[name]?.timeoutMs,
      max_output_bytes: proposal.commands[name]?.maxOutputBytes,
      env_allowlist: proposal.commands[name]?.envAllowlist,
    });
    expect(
      validateRecord('profile-proposal.schema.json', {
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
        commands: { test: spec('test'), 'delegated-worker': spec('delegated-worker') },
      }),
    ).toEqual({ valid: true });
  });

  it('is deterministic: the same reviewed bounds scan to the same proposal', async () => {
    await writeManifest(MANIFEST);
    const options = {
      bindCommands: ['delegated-worker'],
      commandBounds: { 'delegated-worker': { timeoutMs: 900_000 } },
    };
    expect(JSON.stringify(await scanWith(options))).toBe(JSON.stringify(await scanWith(options)));
  });
});

/**
 * **The worker declaration, judged for shape and never for meaning** (ADR-0058
 * D-D, D-E).
 *
 * The scanner assembles what a person typed into the one nested object the
 * contract carries, and refuses the two things it can decide without a catalog:
 * a declaration on the role-named `test` binding, and a reviewed environment
 * naming a variable Continuity supplies itself. Whether the tier is one this
 * build ships, and whether it supports the effort, needs the Model Catalog —
 * which this module does not have and does not acquire.
 *
 * **And it infers nothing.** The manifest below declares a worker script whose
 * text names a model; the proposal records that text as a `bound-command` fact
 * and the binding declares no model at all until a person says one. Recovering
 * a model from a script string is a semantic inference, and putting one in the
 * register that is authority is exactly what invariant 8 keeps deterministic.
 */
describe('the reviewed worker declaration', () => {
  const MANIFEST = {
    name: 'tiny-orders',
    scripts: {
      test: 'node --test',
      'delegated-worker': 'some-agent --print --model sonnet',
    },
  };

  const scanWith = (options: Parameters<DeterministicProjectScanner['scan']>[0]) =>
    new DeterministicProjectScanner({ root }).scan(options);

  const DECLARED = {
    workerModelCatalogId: 'anthropic.claude-sonnet',
    workerModelEffort: 'high',
    workerModelJustification: 'The cheapest tier that has finished this Brief unaided.',
  };

  it('assembles the three reviewed parts into the binding’s declaration', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({
      bindCommands: ['delegated-worker'],
      commandBounds: { 'delegated-worker': DECLARED },
    });
    expect(proposal.commands['delegated-worker']?.workerModel).toEqual({
      selection: { catalogId: 'anthropic.claude-sonnet', effort: 'high' },
      justification: 'The cheapest tier that has finished this Brief unaided.',
    });
    // The argv is untouched: the declaration reaches the worker through the
    // environment, and Continuity composes no command line from it.
    expect(proposal.commands['delegated-worker']?.argv).toEqual([
      'npm',
      'run',
      '--silent',
      'delegated-worker',
    ]);
  });

  it('declares nothing when nobody reviewed one, however the script reads', async () => {
    await writeManifest(MANIFEST);
    const proposal = await scanWith({ bindCommands: ['delegated-worker'] });
    expect(proposal.commands['delegated-worker']?.workerModel).toBeUndefined();
    expect(proposal.commands.test.workerModel).toBeUndefined();
    // The script's own text is on the record as a fact — a reading of the
    // project's declaration — and the scanner reads no model out of it.
    const declaration = proposal.facts.find((fact) => fact.kind === 'bound-command');
    expect(declaration?.value).toContain('--model sonnet');
    expect(declaration?.method).toBe('deterministic');
  });

  it('refuses a declaration on the role-named `test` binding', async () => {
    await writeManifest(MANIFEST);
    await expect(scanWith({ commandBounds: { test: DECLARED } })).rejects.toThrow(UsageError);
    await expect(scanWith({ commandBounds: { test: DECLARED } })).rejects.toThrow(
      /role-named "test" binding cannot declare a worker model/,
    );
  });

  it('refuses a partial triple, naming the flags that are missing', async () => {
    await writeManifest(MANIFEST);
    for (const [omitted, flag] of [
      ['workerModelCatalogId', '--worker-model'],
      ['workerModelEffort', '--worker-effort'],
      ['workerModelJustification', '--worker-model-justification'],
    ] as const) {
      const partial = Object.fromEntries(
        Object.entries(DECLARED).filter(([key]) => key !== omitted),
      );
      await expect(
        scanWith({
          bindCommands: ['delegated-worker'],
          commandBounds: { 'delegated-worker': partial },
        }),
        omitted,
      ).rejects.toThrow(new RegExp(flag));
    }
  });

  it('refuses a shape no catalog id or effort could have, and says whose job the rest is', async () => {
    await writeManifest(MANIFEST);
    const scanDeclaring = (extra: Record<string, string>) =>
      scanWith({
        bindCommands: ['delegated-worker'],
        commandBounds: { 'delegated-worker': { ...DECLARED, ...extra } },
      });
    await expect(scanDeclaring({ workerModelCatalogId: 'claude-sonnet' })).rejects.toThrow(
      /is not a Model Catalog id/,
    );
    await expect(scanDeclaring({ workerModelEffort: 'extreme' })).rejects.toThrow(
      /is not an effort/,
    );
    await expect(scanDeclaring({ workerModelJustification: '   ' })).rejects.toThrow(
      /needs a reason in words/,
    );
    // The refusals say where the catalog half is decided, so a person is not
    // left thinking the scanner checked something it cannot check.
    await expect(scanDeclaring({ workerModelCatalogId: 'claude-sonnet' })).rejects.toThrow(
      /decided when the Profile is accepted/,
    );
  });

  it('refuses a reviewed environment naming a variable Continuity supplies', async () => {
    await writeManifest(MANIFEST);
    for (const name of ['CONTINUITY_WORKER_MODEL', 'CONTINUITY_WORKER_EFFORT']) {
      const scanning = scanWith({
        bindCommands: ['delegated-worker'],
        commandBounds: { 'delegated-worker': { envAllowlist: ['PATH', name] } },
      });
      await expect(scanning, name).rejects.toThrow(new RegExp(`"${name}"`));
      await expect(scanning, name).rejects.toThrow(/which Continuity supplies itself/);
    }
    // And it is refused for a reason of its own: not secrecy, but that the
    // ambient value would stand in for what a person reviewed.
    await expect(
      scanWith({
        bindCommands: ['delegated-worker'],
        commandBounds: { 'delegated-worker': { envAllowlist: ['CONTINUITY_WORKER_MODEL'] } },
      }),
    ).rejects.toThrow(/this is not about secrecy/);
  });
});
