import { createHash } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { CheckDefinition, CommandSpec } from '@continuity/contracts/runtime';
import { UsageError } from '@continuity/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ChildProcessCommandRunner } from './command-executor.js';
import { DeclaredTestPassesCheck } from './declared-test-check.js';
import { OfficialDefinitionSource } from './definitions.js';
import { parseTap } from './tap.js';

const TEST_NAME = 'orders outbox dispatches once';
const sha256 = (input: string) => `sha256:${createHash('sha256').update(input).digest('hex')}`;

describe('bounded TAP-subset parser', () => {
  it('reads a version, a plan, and passing assertions', () => {
    const report = parseTap(`TAP version 13\nok 1 - ${TEST_NAME}\n1..1\n`);
    expect(report.version).toBe('13');
    expect(report.plan).toEqual({ start: 1, end: 1 });
    expect(report.assertions).toEqual([
      { ok: true, number: 1, description: TEST_NAME, directive: null, directiveText: '', depth: 0 },
    ]);
  });

  it('reads a failing assertion', () => {
    const report = parseTap(`TAP version 13\nnot ok 1 - ${TEST_NAME}\n1..1\n`);
    expect(report.assertions[0]).toMatchObject({ ok: false, description: TEST_NAME });
  });

  it('reads SKIP and TODO directives, whatever their case', () => {
    const report = parseTap(
      `TAP version 13\nok 1 - a # SKIP seeded drift\nok 2 - b # todo later\nok 3 - c\n1..3\n`,
    );
    expect(report.assertions.map((assertion) => assertion.directive)).toEqual([
      'skip',
      'todo',
      null,
    ]);
    expect(report.assertions[0]?.directiveText).toBe('seeded drift');
  });

  it('unescapes a description containing an escaped hash or backslash', () => {
    const report = parseTap(String.raw`ok 1 - counts \# of items \\ safely`);
    expect(report.assertions[0]?.description).toBe(String.raw`counts # of items \ safely`);
    expect(report.assertions[0]?.directive).toBeNull();
  });

  it('keeps the indentation depth of a subtest assertion', () => {
    const report = parseTap(`TAP version 13\n    ok 1 - nested\nok 1 - outer\n`);
    expect(report.assertions.map((assertion) => assertion.depth)).toEqual([4, 0]);
  });

  it('reports an empty document as unparseable rather than as an empty pass', () => {
    expect(parseTap('')).toEqual({ version: null, plan: null, assertions: [] });
    expect(parseTap('some unrelated output\n')).toEqual({
      version: null,
      plan: null,
      assertions: [],
    });
  });
});

describe('official.declared-test-passes@1.0.0', () => {
  const definition: CheckDefinition = {
    schemaVersion: '0.1.0',
    checkId: 'official.declared-test-passes',
    version: '1.0.0',
    title: 'Declared test passes',
    provenance: 'product',
    evidenceSource: 'preceding-command-stdout',
    paramsSchema: {},
  };
  const check = new DeclaredTestPassesCheck();
  const evaluate = (report: string, reportTruncated = false) =>
    check.evaluate({ definition, params: { test_name: TEST_NAME }, report, reportTruncated });

  it('passes on an ok assertion with no directive', async () => {
    await expect(evaluate(`TAP version 13\nok 1 - ${TEST_NAME}\n1..1\n`)).resolves.toMatchObject({
      status: 'passed',
      reasonCode: 'check-passed',
    });
  });

  it('fails with test-failed on a not ok assertion', async () => {
    await expect(
      evaluate(`TAP version 13\nnot ok 1 - ${TEST_NAME}\n1..1\n`),
    ).resolves.toMatchObject({ status: 'failed', reasonCode: 'test-failed' });
  });

  it('fails with test-skipped when the declared assertion did not run', async () => {
    const skipped = await evaluate(
      `TAP version 13\nok 1 - ${TEST_NAME} # SKIP seeded drift\n1..1\n`,
    );
    expect(skipped).toMatchObject({ status: 'failed', reasonCode: 'test-skipped' });
    expect(skipped.detail).toContain('completion follows the Check, not the exit code');

    await expect(
      evaluate(`TAP version 13\nok 1 - ${TEST_NAME} # TODO\n1..1\n`),
    ).resolves.toMatchObject({ status: 'failed', reasonCode: 'test-skipped' });
  });

  it('fails with test-missing when the declared assertion is absent', async () => {
    await expect(evaluate('TAP version 13\nok 1 - some other test\n1..1\n')).resolves.toMatchObject(
      {
        status: 'failed',
        reasonCode: 'test-missing',
      },
    );
  });

  it('fails with report-unparseable when nothing resembling TAP arrived', async () => {
    await expect(evaluate('build failed before any test ran\n')).resolves.toMatchObject({
      status: 'failed',
      reasonCode: 'report-unparseable',
    });
  });

  it('fails closed on a truncated report, before parsing it', async () => {
    await expect(
      evaluate(`TAP version 13\nok 1 - ${TEST_NAME}\n1..1\n`, true),
    ).resolves.toMatchObject({ status: 'failed', reasonCode: 'output-truncated' });
  });

  it('refuses to evaluate a Check it does not implement', async () => {
    await expect(
      check.evaluate({
        definition: { ...definition, checkId: 'official.something-else' },
        params: { test_name: TEST_NAME },
        report: '',
        reportTruncated: false,
      }),
    ).rejects.toThrow(UsageError);
  });

  it('requires the declared parameter rather than guessing', async () => {
    await expect(
      check.evaluate({ definition, params: {}, report: '', reportTruncated: false }),
    ).rejects.toThrow(/requires a non-empty "test_name"/);
  });
});

describe('product-owned definitions', () => {
  const source = new OfficialDefinitionSource({ sha256 });

  it('ships exactly one Procedure and one Check, both validated at load', () => {
    expect(source.catalogue()).toEqual({
      procedures: ['official.verify-declared-test@1.0.0'],
      checks: ['official.declared-test-passes@1.0.0'],
    });
  });

  it('resolves the Procedure with a digest over its canonical form', async () => {
    const resolved = await source.loadProcedure('official.verify-declared-test', '1.0.0');
    expect(resolved.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(resolved.definition.mutating).toBe(false);
    expect(resolved.definition.steps.map((step) => step.executor)).toEqual(['command', 'check']);
  });

  it('resolves the Check with its declared parameter schema', async () => {
    const resolved = await source.loadCheck('official.declared-test-passes', '1.0.0');
    expect(resolved.definition.paramsSchema).toMatchObject({ required: ['test_name'] });
  });

  it('refuses an unknown definition rather than falling back to a default', async () => {
    await expect(source.loadProcedure('official.verify-declared-test', '2.0.0')).rejects.toThrow(
      /Unknown Procedure/,
    );
    await expect(source.loadCheck('project.custom', '1.0.0')).rejects.toThrow(/Unknown Check/);
  });
});

describe('the command executor', () => {
  let cwd: string;

  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'continuity-command-'));
  });
  afterEach(async () => {
    await rm(cwd, { recursive: true, force: true });
  });

  const spec = (argv: string[], overrides: Partial<CommandSpec> = {}): CommandSpec => ({
    argv,
    timeoutMs: 5000,
    maxOutputBytes: 1024,
    envAllowlist: ['PATH', 'HOME', 'LANG'],
    ...overrides,
  });

  it('captures stdout, stderr, and the exit code separately', async () => {
    const runner = new ChildProcessCommandRunner({ cwd });
    const outcome = await runner.run(
      spec([
        process.execPath,
        '-e',
        'process.stdout.write("TAP version 13\\n"); process.stderr.write("noise\\n"); process.exit(3);',
      ]),
    );

    expect(outcome.exitCode).toBe(3);
    expect(outcome.stdout).toBe('TAP version 13\n');
    expect(outcome.stderr).toBe('noise\n');
    expect(outcome.timedOut).toBe(false);
    expect(outcome.stdoutTruncated).toBe(false);
  });

  it('passes argv verbatim, so a shell metacharacter is never interpreted', async () => {
    const runner = new ChildProcessCommandRunner({ cwd });
    const outcome = await runner.run(
      spec([process.execPath, '-e', 'process.stdout.write(process.argv[1] ?? "")', '; rm -rf /']),
    );

    expect(outcome.stdout).toBe('; rm -rf /');
    expect(outcome.exitCode).toBe(0);
    // Nothing was interpreted, so nothing was created or removed here.
    await expect(readdir(cwd)).resolves.toEqual([]);
  });

  it('passes only the allowlisted environment', async () => {
    const runner = new ChildProcessCommandRunner({
      cwd,
      env: { PATH: process.env['PATH'], SECRET_TOKEN: 'must-not-leak', LANG: 'C' },
    });
    const outcome = await runner.run(
      spec([
        process.execPath,
        '-e',
        'process.stdout.write(Object.keys(process.env).sort().join(","))',
      ]),
    );

    expect(outcome.stdout.split(',')).not.toContain('SECRET_TOKEN');
    expect(outcome.stdout.split(',')).toContain('LANG');
  });

  it('caps output and says that it did', async () => {
    const runner = new ChildProcessCommandRunner({ cwd });
    const outcome = await runner.run(
      spec([process.execPath, '-e', 'process.stdout.write("x".repeat(5000))'], {
        maxOutputBytes: 1024,
      }),
    );

    expect(outcome.stdout).toHaveLength(1024);
    expect(outcome.stdoutTruncated).toBe(true);
  });

  it('terminates a command that overruns its declared timeout', async () => {
    const runner = new ChildProcessCommandRunner({ cwd, killGraceMs: 200 });
    const outcome = await runner.run(
      spec([process.execPath, '-e', 'setTimeout(() => {}, 10000)'], { timeoutMs: 1000 }),
    );

    expect(outcome.timedOut).toBe(true);
    expect(outcome.exitCode === null || outcome.exitCode !== 0).toBe(true);
  }, 15000);

  it('reports a command that cannot be started as a usage error', async () => {
    const runner = new ChildProcessCommandRunner({ cwd });
    await expect(runner.run(spec(['definitely-not-a-real-binary-xyz']))).rejects.toThrow(
      UsageError,
    );
  });

  it('refuses an empty declared command', async () => {
    const runner = new ChildProcessCommandRunner({ cwd });
    expect(() => runner.run(spec([]))).toThrow(/empty test command/);
  });
});
