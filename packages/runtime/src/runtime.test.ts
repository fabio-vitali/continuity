import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import type {
  CheckDefinition,
  CommandSpec,
  ProcedureDefinition,
} from '@continuity/contracts/runtime';
import {
  AgentUnavailableError,
  UsageError,
  type ModelInvocationPort,
  type ModelInvocationRequest,
} from '@continuity/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AgentSubmissionSource } from './agent-submission-source.js';
import { CatalogRoutedAnswerSource } from './catalog-routed-source.js';
import { OfficialCheckEvaluators } from './check-evaluators.js';
import { CitationsAreGroundedCheck } from './citations-are-grounded-check.js';
import { ChildProcessCommandRunner } from './command-executor.js';
import { DeclaredTestPassesCheck } from './declared-test-check.js';
import { assertModelsAreCatalogued, OfficialDefinitionSource } from './definitions.js';
import { RecordedAnswerSource } from './recorded-answers.js';
import { parseTap, TapTestReport } from './tap.js';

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
    const evaluation = await evaluate('build failed before any test ran\n');
    expect(evaluation).toMatchObject({
      status: 'failed',
      reasonCode: 'report-unparseable',
    });
    // The signpost (ADR-0019 D-F): the refusal names today's most common
    // cause and the consumer's own one-line fix. Presentation within 1.0.0 —
    // the reason code above is the contract, this wording is not.
    expect(evaluation.detail).toContain('spec reporter');
    expect(evaluation.detail).toContain('--test-reporter=tap');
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

  it('ships three Procedures, four Checks, and six catalogued models, validated at load', () => {
    expect(source.catalogue()).toEqual({
      procedures: [
        'official.verify-declared-test@1.0.0',
        'official.name-verifying-tests@1.0.0',
        'official.name-verifying-tests@1.1.0',
      ],
      checks: [
        'official.declared-test-passes@1.0.0',
        'official.declared-command-succeeds@1.0.0',
        'official.citations-are-grounded@1.0.0',
        // The fourth, and the first that judges a delegated change rather than
        // a report or an answer (ADR-0035 D-D).
        'official.change-matches-declared-scope@1.0.0',
      ],
      models: [
        'recorded.no-model-invoked',
        'external.agent-supplied',
        'anthropic.claude-haiku-4-5',
        'anthropic.claude-sonnet',
        'anthropic.claude-opus',
        'anthropic.claude-fable',
      ],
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

  /**
   * The increment-2 definitions are immutable instances. Widening their schemas
   * must not touch their bytes, because this repository's committed ledger cites
   * their digests: a changed digest would silently invalidate accepted history
   * (ADR-0011, D6).
   */
  it('leaves the two increment-2 definitions at 0.1.0, with the digests the ledger cites', async () => {
    const procedure = await source.loadProcedure('official.verify-declared-test', '1.0.0');
    const check = await source.loadCheck('official.declared-test-passes', '1.0.0');

    expect(procedure.definition.schemaVersion).toBe('0.1.0');
    expect(check.definition.schemaVersion).toBe('0.1.0');
    expect(procedure.digest).toBe(
      'sha256:0ff9713dad4d5f48ee29e2667da054799813df8d86c047e48c1bcb01351408a3',
    );
    expect(check.digest).toBe(
      'sha256:b909210da5d203c32afac1e4eaf8fa3aed52f2165492592ad9b7e9769313b0aa',
    );
  });

  it('publishes the inference Procedure at 0.2.0, naming its model and objective in the definition', async () => {
    const resolved = await source.loadProcedure('official.name-verifying-tests', '1.0.0');
    expect(resolved.definition.schemaVersion).toBe('0.2.0');
    expect(resolved.definition.steps.map((step) => step.executor)).toEqual([
      'command',
      'inference',
      'check',
    ]);
    const agentStep = resolved.definition.steps[1];
    if (agentStep?.executor !== 'inference') throw new Error('expected an inference step');
    expect(agentStep.model).toEqual({ catalogId: 'recorded.no-model-invoked', effort: 'low' });
    expect(agentStep.answerRef).toBe('cited-assertions');
    expect(agentStep.evidenceRef).toBe('preceding-command-stdout');
  });

  it('declares per entry how it is answered, so no reader can mistake a replay for a call', async () => {
    const catalog = (await source.loadModelCatalog()).definition;
    expect(catalog.version).toBe('1.2.0');
    expect(
      catalog.models.map((model) => ({ id: model.id, answeredVia: model.answeredVia })),
    ).toEqual([
      { id: 'recorded.no-model-invoked', answeredVia: { channel: 'replay' } },
      { id: 'external.agent-supplied', answeredVia: { channel: 'agent-submission' } },
      {
        id: 'anthropic.claude-haiku-4-5',
        answeredVia: { channel: 'anthropic-messages', wireModelId: 'claude-haiku-4-5' },
      },
      {
        id: 'anthropic.claude-sonnet',
        answeredVia: { channel: 'anthropic-messages', wireModelId: 'claude-sonnet-5' },
      },
      {
        id: 'anthropic.claude-opus',
        answeredVia: { channel: 'anthropic-messages', wireModelId: 'claude-opus-5' },
      },
      {
        id: 'anthropic.claude-fable',
        answeredVia: { channel: 'anthropic-messages', wireModelId: 'claude-fable-5' },
      },
    ]);

    // The Messages API rejects the effort parameter on Haiku 4.5, so the
    // catalog must not advertise efforts the adapter cannot map; the three
    // tiered entries take all five (confirmed against the Messages API's own
    // effort documentation, not assumed from Opus 4.8's prior behavior).
    // Neither non-model channel entry pretends to run at an effort.
    const efforts = new Map(catalog.models.map((model) => [model.id, model.supportedEfforts]));
    expect(efforts.get('anthropic.claude-haiku-4-5')).toEqual(['low']);
    for (const tierId of [
      'anthropic.claude-sonnet',
      'anthropic.claude-opus',
      'anthropic.claude-fable',
    ]) {
      expect(efforts.get(tierId)).toEqual(['low', 'medium', 'high', 'xhigh', 'max']);
    }

    // Haiku 4.5 remains the cheapest entry: `offered: false` only hides it from
    // a future default listing, it does not change cost ordering.
    const modelBacked = catalog.models.filter((model) => model.costRelative > 0);
    expect(Math.min(...modelBacked.map((model) => model.costRelative))).toBe(1);
    expect(catalog.models.find((model) => model.id === 'anthropic.claude-haiku-4-5')?.offered).toBe(
      false,
    );

    // The labels carry the honesty: the external channel's reported model is a
    // claim, and its zero relative cost means "billed elsewhere", not "free".
    const external = catalog.models.find((model) => model.id === 'external.agent-supplied');
    expect(external?.label).toMatch(/not verified/);
    expect(external?.label).toMatch(/billed to the answering agent's own subscription/);
    expect(external?.costRelative).toBe(0);
  });

  /**
   * A Procedure names a model in its definition, so a name the catalog does not
   * list is a defect in the definition and is refused when the definitions load
   * — not a surprise a Run discovers halfway through.
   */
  it('refuses at load a Procedure naming an uncatalogued model or an unsupported effort', async () => {
    const catalog = (await source.loadModelCatalog()).definition;
    type Selection = { catalogId: string; effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max' };
    const withModel = (model: Selection, requested?: Selection): ProcedureDefinition => ({
      schemaVersion: '0.3.0',
      procedureId: 'project.made-up',
      version: '1.0.0',
      title: 'A Procedure naming a model this build does not ship',
      provenance: 'project',
      mutating: false,
      steps: [
        {
          stepId: 'ask',
          title: 'Ask',
          executor: 'inference',
          objective: 'Name something.',
          model,
          ...(requested ? { requested } : {}),
          justification: 'Cheapest adequate.',
          answerRef: 'cited-assertions',
          evidenceRef: 'preceding-command-stdout',
        },
      ],
    });

    expect(() =>
      assertModelsAreCatalogued(
        withModel({ catalogId: 'vendor.some-model', effort: 'low' }),
        catalog,
      ),
    ).toThrow(/Model Catalog does not list/);
    expect(() =>
      assertModelsAreCatalogued(
        withModel({ catalogId: 'recorded.no-model-invoked', effort: 'max' }),
        catalog,
      ),
    ).toThrow(/catalog does not list for it/);

    // The advisory request is held to the same load-time rule as the binding
    // selection: advisory means the answerer may ignore it, never that a
    // definition may name what this build does not ship.
    const external: Selection = { catalogId: 'external.agent-supplied', effort: 'low' };
    expect(() =>
      assertModelsAreCatalogued(
        withModel(external, { catalogId: 'vendor.some-model', effort: 'low' }),
        catalog,
      ),
    ).toThrow(/advisory model vendor\.some-model/);
    expect(() =>
      assertModelsAreCatalogued(
        withModel(external, { catalogId: 'anthropic.claude-haiku-4-5', effort: 'max' }),
        catalog,
      ),
    ).toThrow(/catalog does not list for it/);
    expect(() =>
      assertModelsAreCatalogued(
        withModel(external, { catalogId: 'anthropic.claude-haiku-4-5', effort: 'low' }),
        catalog,
      ),
    ).not.toThrow();
  });

  /**
   * ADR-0007's neutrality claim, made falsifiable: the domain treats a model id
   * as opaque, so changing a model changes a versioned definition rather than
   * product logic.
   */
  it('keeps every catalogued model id out of the domain', () => {
    const catalogued = JSON.parse(
      readFileSync(new URL('../models/model-catalog.1.2.0.json', import.meta.url), 'utf8'),
    ) as { models: { id: string }[] };
    const coreDir = new URL('../../core/src/', import.meta.url);

    const sources: string[] = [];
    const walk = (dir: URL) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const child = new URL(entry.isDirectory() ? `${entry.name}/` : entry.name, dir);
        if (entry.isDirectory()) walk(child);
        // Tests and their in-memory stand-ins name a model on purpose: they
        // stand in for the definitions that carry the choice. The domain itself
        // is what must not.
        else if (
          entry.name.endsWith('.ts') &&
          !entry.name.endsWith('.test.ts') &&
          entry.name !== 'test-doubles.ts'
        )
          sources.push(readFileSync(child, 'utf8'));
      }
    };
    walk(coreDir);

    expect(sources.length).toBeGreaterThan(0);
    for (const model of catalogued.models) {
      expect(sources.some((content) => content.includes(model.id))).toBe(false);
    }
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

  it('terminates the whole process tree a timed-out command started, and does not wait on a survivor', async () => {
    // Every real consumer command is a package script that spawns its own
    // children. Signalling only the direct child would leave grandchildren
    // running while the Run record said the command was terminated — the
    // product saying something that is not what happened.
    const survivedMarker = 'grandchild-outlived-the-deadline.txt';
    const markerPath = join(cwd, survivedMarker);
    const markerAfterMs = 3000;
    const resolveBoundMs = 8000;

    await writeFile(
      join(cwd, 'grandchild.cjs'),
      // Writes its marker after the deadline, then holds far longer than any
      // bound this test waits for, so a survivor is visible twice over: by the
      // file it leaves and by the piped stdio it never releases.
      'const { writeFileSync } = require("node:fs");\n' +
        'setTimeout(() => writeFileSync(process.argv[2], "the grandchild outlived the deadline\\n"), Number(process.argv[3]));\n' +
        'setTimeout(() => {}, 30000);\n',
      'utf8',
    );
    await writeFile(
      join(cwd, 'parent.cjs'),
      // `stdio: "inherit"` hands the grandchild this command's own stdout and
      // stderr pipes: it is what keeps the executor's `close` event from
      // arriving while the grandchild lives.
      'const { spawn } = require("node:child_process");\n' +
        'const { join } = require("node:path");\n' +
        'spawn(process.execPath, [join(__dirname, "grandchild.cjs"), process.argv[2], process.argv[3]], { stdio: "inherit" });\n' +
        'setTimeout(() => {}, 30000);\n',
      'utf8',
    );

    const runner = new ChildProcessCommandRunner({ cwd, killGraceMs: 200 });
    const startedAt = Date.now();
    const outcome = await Promise.race([
      runner.run(
        spec([process.execPath, join(cwd, 'parent.cjs'), markerPath, String(markerAfterMs)], {
          timeoutMs: 1000,
        }),
      ),
      new Promise<never>((_, reject) => {
        const bound = setTimeout(
          () =>
            reject(
              new Error(
                `run() did not resolve within ${resolveBoundMs}ms: a surviving grandchild still ` +
                  'holds the piped stdio open.',
              ),
            ),
          resolveBoundMs,
        );
        bound.unref?.();
      }),
    ]);

    expect(outcome.timedOut).toBe(true);
    expect(Date.now() - startedAt).toBeLessThan(resolveBoundMs);

    // Falsifiable: had the grandchild survived, it would have written its marker
    // after the deadline. Wait past that moment, then look.
    await sleep(Math.max(0, startedAt + markerAfterMs + 1500 - Date.now()));
    await expect(readdir(cwd)).resolves.not.toContain(survivedMarker);
  }, 20000);

  it('gives a worker its Brief on stdin, in a directory the caller names', async () => {
    // The Brief reaches a worker on stdin and nowhere else: never as an
    // interpolated argument, never as a file planted in the workspace (which
    // would pollute the diff), never through the environment (ADR-0025 D-A).
    const workspace = await mkdtemp(join(tmpdir(), 'continuity-worker-cwd-'));
    try {
      const runner = new ChildProcessCommandRunner({ cwd });
      const outcome = await runner.run(
        spec([
          process.execPath,
          '-e',
          'let brief = "";' +
            'process.stdin.on("data", (c) => { brief += c; });' +
            'process.stdin.on("end", () => { process.stdout.write(process.cwd() + "|" + brief); });',
        ]),
        { cwd: workspace, stdin: '# the Brief a human accepted\n' },
      );
      const [reportedCwd, brief] = outcome.stdout.split('|');
      expect(await realpath(reportedCwd ?? '')).toBe(await realpath(workspace));
      expect(brief).toBe('# the Brief a human accepted\n');
    } finally {
      await rm(workspace, { recursive: true, force: true });
    }
  });

  it('does not fail a worker that never reads the Brief it was given', async () => {
    // A worker closing its stdin unread is its own choice, not an error in the
    // observation: the pipe's EPIPE must never fail a Run.
    const runner = new ChildProcessCommandRunner({ cwd });
    const outcome = await runner.run(
      spec([process.execPath, '-e', 'process.stdout.write("ignored the brief")']),
      { stdin: 'x'.repeat(200000) },
    );
    expect(outcome.exitCode).toBe(0);
    expect(outcome.stdout).toBe('ignored the brief');
  });

  it('terminates the whole process tree a timed-out worker started', async () => {
    // The same discipline the command executor already applies, exercised
    // through the worker path: one implementation, so the two executors cannot
    // drift (ADR-0025 D-G). A coding agent spawns compilers, test runners and
    // language servers; a timeout that left them running would make the record
    // say something that is not what happened.
    const workspace = await mkdtemp(join(tmpdir(), 'continuity-worker-tree-'));
    const survivedMarker = 'worker-grandchild-outlived-the-deadline.txt';
    const markerPath = join(workspace, survivedMarker);
    const markerAfterMs = 3000;
    const resolveBoundMs = 8000;

    await writeFile(
      join(workspace, 'grandchild.cjs'),
      'const { writeFileSync } = require("node:fs");\n' +
        'setTimeout(() => writeFileSync(process.argv[2], "the grandchild outlived the deadline\\n"), Number(process.argv[3]));\n' +
        'setTimeout(() => {}, 30000);\n',
      'utf8',
    );
    await writeFile(
      join(workspace, 'worker.cjs'),
      // A worker that reads its Brief, spawns a child that outlives it, and
      // then hangs — the shape of a coding agent that wedges.
      'const { spawn } = require("node:child_process");\n' +
        'const { join } = require("node:path");\n' +
        'process.stdin.resume();\n' +
        'spawn(process.execPath, [join(__dirname, "grandchild.cjs"), process.argv[2], process.argv[3]], { stdio: "inherit" });\n' +
        'setTimeout(() => {}, 30000);\n',
      'utf8',
    );

    try {
      const runner = new ChildProcessCommandRunner({ cwd, killGraceMs: 200 });
      const startedAt = Date.now();
      const outcome = await Promise.race([
        runner.run(
          spec(
            [process.execPath, join(workspace, 'worker.cjs'), markerPath, String(markerAfterMs)],
            { timeoutMs: 1000 },
          ),
          { cwd: workspace, stdin: '# a Brief the worker never finishes reading\n' },
        ),
        new Promise<never>((_, reject) => {
          const bound = setTimeout(
            () => reject(new Error('run() did not resolve: a surviving grandchild holds stdio.')),
            resolveBoundMs,
          );
          bound.unref?.();
        }),
      ]);

      expect(outcome.timedOut).toBe(true);
      expect(Date.now() - startedAt).toBeLessThan(resolveBoundMs);

      // Falsifiable: had the worker's grandchild survived its process group's
      // termination, it would have written this marker after the deadline.
      await sleep(Math.max(0, startedAt + markerAfterMs + 1500 - Date.now()));
      await expect(readdir(workspace)).resolves.not.toContain(survivedMarker);
    } finally {
      await rm(workspace, { recursive: true, force: true });
    }
  }, 20000);

  /**
   * ADR-0026 D-M — the reviewed value reaches the executor, proven where it is
   * cheap to prove rather than in the consumer chain (a third fixture twin
   * would cost a pack and an install for a plumbing property).
   *
   * The reviewed timeout is set to the schema's own floor, 1 000 ms, against a
   * worker that would run for thirty seconds. **Falsifiable by construction:**
   * the scanner's default is 120 000 ms, so an executor that ignored the
   * reviewed value would not time out at all and this test would hang past its
   * own bound. It is verified in the "larger than default" direction by the
   * record and the render (scenario m), never by a stopwatch — nothing here
   * makes the chain wait.
   */
  it('honours the reviewed timeout a human set, not the scanner’s default', async () => {
    const runner = new ChildProcessCommandRunner({ cwd, killGraceMs: 200 });
    const startedAt = Date.now();
    const outcome = await runner.run(
      spec([process.execPath, '-e', 'process.stdin.resume(); setTimeout(() => {}, 30000)'], {
        timeoutMs: 1000,
      }),
      { cwd, stdin: '# a Brief a human accepted\n' },
    );
    const elapsed = Date.now() - startedAt;

    expect(outcome.timedOut).toBe(true);
    // Comfortably inside the default: had the default been used, this would
    // still be running two minutes from now.
    expect(elapsed).toBeLessThan(10_000);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  }, 20000);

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

describe('official.citations-are-grounded@1.0.0', () => {
  const definition: CheckDefinition = {
    schemaVersion: '0.2.0',
    checkId: 'official.citations-are-grounded',
    version: '1.0.0',
    title: 'Every cited assertion appears verbatim in the report',
    provenance: 'product',
    evidenceSource: 'preceding-agent-answer',
    paramsSchema: {},
  };
  const REPORT = `TAP version 13\nok 1 - ${TEST_NAME}\nok 2 - orders sum their totals\n1..2\n`;
  const check = new CitationsAreGroundedCheck();
  const evaluate = (citedAssertions: string[], report = REPORT, reportTruncated = false) =>
    check.evaluate({
      definition,
      params: {},
      report,
      reportTruncated,
      agentAnswer: { citedAssertions },
    });

  it('passes when every citation appears verbatim in the report', async () => {
    const passed = await evaluate([TEST_NAME, 'orders sum their totals']);
    expect(passed).toMatchObject({ status: 'passed', reasonCode: 'check-passed' });
    // It claims exactly what it verified, and nothing more.
    expect(passed.detail).toContain('does not confirm that the answer is complete or useful');
  });

  it('fails with citation-ungrounded on an assertion the report never published', async () => {
    const failed = await evaluate([TEST_NAME, 'orders outbox retries on failure']);
    expect(failed).toMatchObject({ status: 'failed', reasonCode: 'citation-ungrounded' });
    expect(failed.detail).toContain('orders outbox retries on failure');
    expect(failed.detail).toContain('is not evidence');
  });

  it('catches a citation that differs only in wording from a real assertion', async () => {
    await expect(evaluate(['orders outbox dispatches Once'])).resolves.toMatchObject({
      reasonCode: 'citation-ungrounded',
    });
  });

  it('fails with citations-empty when the answer names nothing', async () => {
    await expect(evaluate([])).resolves.toMatchObject({
      status: 'failed',
      reasonCode: 'citations-empty',
    });
  });

  it('fails closed on a truncated report, before comparing anything', async () => {
    const failed = await evaluate([TEST_NAME], REPORT, true);
    expect(failed).toMatchObject({ status: 'failed', reasonCode: 'output-truncated' });
    expect(failed.detail).toContain('cannot be told apart from an invented one');
  });

  it('fails with report-unparseable when there is no report to check against', async () => {
    await expect(
      evaluate([TEST_NAME], 'the build broke before any test ran\n'),
    ).resolves.toMatchObject({ status: 'failed', reasonCode: 'report-unparseable' });
  });

  it('refuses to evaluate without the answer it declares it reads', async () => {
    await expect(
      check.evaluate({ definition, params: {}, report: REPORT, reportTruncated: false }),
    ).rejects.toThrow(/was given none/);
  });

  it('is reachable through the product-owned evaluator router, by identity alone', async () => {
    const evaluators = new OfficialCheckEvaluators();
    await expect(
      evaluators.evaluate({
        definition,
        params: {},
        report: REPORT,
        reportTruncated: false,
        agentAnswer: { citedAssertions: [TEST_NAME] },
      }),
    ).resolves.toMatchObject({ status: 'passed' });
    await expect(
      evaluators.evaluate({
        definition: { ...definition, checkId: 'project.invented' },
        params: {},
        report: REPORT,
        reportTruncated: false,
      }),
    ).rejects.toThrow(/No evaluator implements/);
  });
});

describe('the recorded-answer adapter', () => {
  const OBJECTIVE = 'Name the assertions that bear on this Case.';
  const request: ModelInvocationRequest = {
    objective: OBJECTIVE,
    modelId: 'recorded.no-model-invoked',
    effort: 'low',
    answerRef: 'cited-assertions',
    caseId: 'case-0123456789ab',
    evidence: [],
  };
  const sourceFor = (document: string | null) =>
    new RecordedAnswerSource({ readDocument: async () => document });

  it('replays exactly the answer a human committed', async () => {
    const source = sourceFor(
      JSON.stringify({
        schema_version: '0.1.0',
        answers: { [OBJECTIVE]: { cited_assertions: [TEST_NAME] } },
      }),
    );
    await expect(source.invoke(request)).resolves.toEqual({
      answer: { citedAssertions: [TEST_NAME] },
    });
  });

  it('fails closed when the file is absent, rather than improvising an answer', async () => {
    await expect(sourceFor(null).invoke(request)).rejects.toThrow(AgentUnavailableError);
  });

  it('fails closed on a file that is not valid JSON', async () => {
    await expect(sourceFor('{ not json').invoke(request)).rejects.toThrow(/not valid JSON/);
  });

  it('fails closed on a file that does not satisfy its published schema', async () => {
    const source = sourceFor(
      JSON.stringify({
        schema_version: '0.1.0',
        answers: { [OBJECTIVE]: { cited_assertions: [TEST_NAME], summary: 'my view' } },
      }),
    );
    await expect(source.invoke(request)).rejects.toThrow(/does not satisfy its published schema/);
  });

  it('fails closed when no answer is recorded for this objective', async () => {
    const source = sourceFor(
      JSON.stringify({
        schema_version: '0.1.0',
        answers: { 'A different objective entirely.': { cited_assertions: [TEST_NAME] } },
      }),
    );
    await expect(source.invoke(request)).rejects.toThrow(/records no answer for the objective/);
  });
});

describe('the agent-submission adapter', () => {
  const OBJECTIVE = 'Name the assertions that bear on this Case.';
  const CASE_ID = 'case-0123456789ab';
  const PROVENANCE = {
    submitted_by: 'agent:claude-code',
    reported_model_id: 'claude-fable-5',
    submitted_at: '2026-07-23T10:00:00.000Z',
  };
  const request: ModelInvocationRequest = {
    objective: OBJECTIVE,
    modelId: 'external.agent-supplied',
    effort: 'low',
    answerRef: 'cited-assertions',
    caseId: CASE_ID,
    evidence: [],
  };
  const sourceFor = (document: string | null) =>
    new AgentSubmissionSource({ readDocument: async () => document });

  it('replays the submission bound to this Case, with its provenance', async () => {
    const source = sourceFor(
      JSON.stringify({
        schema_version: '0.2.0',
        answers: {},
        submissions: {
          [CASE_ID]: {
            [OBJECTIVE]: { answer: { cited_assertions: [TEST_NAME] }, provenance: PROVENANCE },
          },
        },
      }),
    );
    await expect(source.invoke(request)).resolves.toEqual({
      answer: { citedAssertions: [TEST_NAME] },
      provenance: {
        submittedBy: 'agent:claude-code',
        reportedModelId: 'claude-fable-5',
        submittedAt: '2026-07-23T10:00:00.000Z',
      },
    });
  });

  it('never serves one Case a submission bound to another', async () => {
    const source = sourceFor(
      JSON.stringify({
        schema_version: '0.2.0',
        answers: {},
        submissions: {
          'case-ffffffffffff': {
            [OBJECTIVE]: { answer: { cited_assertions: [TEST_NAME] }, provenance: PROVENANCE },
          },
        },
      }),
    );
    await expect(source.invoke(request)).rejects.toThrow(/no submission for this Case/);
  });

  it('never falls back to the objective-keyed answers of the recorded channel', async () => {
    const source = sourceFor(
      JSON.stringify({
        schema_version: '0.2.0',
        answers: { [OBJECTIVE]: { cited_assertions: [TEST_NAME] } },
      }),
    );
    await expect(source.invoke(request)).rejects.toThrow(AgentUnavailableError);
  });

  it('fails closed when the file is absent', async () => {
    await expect(sourceFor(null).invoke(request)).rejects.toThrow(AgentUnavailableError);
  });

  it('fails closed on a file that does not satisfy its published schema', async () => {
    const source = sourceFor(
      JSON.stringify({
        schema_version: '0.2.0',
        answers: {},
        submissions: {
          [CASE_ID]: { [OBJECTIVE]: { answer: { cited_assertions: [TEST_NAME] } } },
        },
      }),
    );
    await expect(source.invoke(request)).rejects.toThrow(/does not satisfy its published schema/);
  });
});

describe('the catalog-routed answer source', () => {
  const answered = (channel: string): { invoke: ModelInvocationPort['invoke']; calls: number } => {
    const port = {
      calls: 0,
      invoke: async () => {
        port.calls += 1;
        return { answer: { citedAssertions: [channel] } };
      },
    };
    return port;
  };
  const requestFor = (modelId: string): ModelInvocationRequest => ({
    objective: 'Name something.',
    modelId,
    effort: 'low',
    answerRef: 'cited-assertions',
    caseId: 'case-0123456789ab',
    evidence: [],
  });
  const definitions = new OfficialDefinitionSource({ sha256 });

  it('routes each entry on its declared channel, never on the id', async () => {
    const replay = answered('replay');
    const submission = answered('agent-submission');
    const live = answered('anthropic-messages');
    const router = new CatalogRoutedAnswerSource({ definitions, replay, submission, live });

    await expect(router.invoke(requestFor('recorded.no-model-invoked'))).resolves.toEqual({
      answer: { citedAssertions: ['replay'] },
      catalogVersion: '1.2.0',
    });
    await expect(router.invoke(requestFor('external.agent-supplied'))).resolves.toEqual({
      answer: { citedAssertions: ['agent-submission'] },
      catalogVersion: '1.2.0',
    });
    await expect(router.invoke(requestFor('anthropic.claude-haiku-4-5'))).resolves.toEqual({
      answer: { citedAssertions: ['anthropic-messages'] },
      catalogVersion: '1.2.0',
    });
    expect([replay.calls, submission.calls, live.calls]).toEqual([1, 1, 1]);
  });

  it("captures the catalog's own version at the routed invoke, not just the channel", async () => {
    const router = new CatalogRoutedAnswerSource({
      definitions,
      replay: answered('replay'),
      submission: answered('agent-submission'),
    });
    const result = await router.invoke(requestFor('recorded.no-model-invoked'));
    expect(result.catalogVersion).toBe('1.2.0');
  });

  it('fails a live entry closed when no live adapter is composed, with no fallback', async () => {
    const replay = answered('replay');
    const submission = answered('agent-submission');
    const router = new CatalogRoutedAnswerSource({ definitions, replay, submission });

    await expect(router.invoke(requestFor('anthropic.claude-haiku-4-5'))).rejects.toThrow(
      AgentUnavailableError,
    );
    await expect(router.invoke(requestFor('anthropic.claude-opus'))).rejects.toThrow(
      /ANTHROPIC_API_KEY/,
    );
    // Fail-closed means fail closed: neither replay channel was consulted.
    expect([replay.calls, submission.calls]).toEqual([0, 0]);
  });

  it('refuses an uncatalogued id rather than inferring a channel', async () => {
    const router = new CatalogRoutedAnswerSource({
      definitions,
      replay: answered('replay'),
      submission: answered('agent-submission'),
    });
    await expect(router.invoke(requestFor('vendor.some-model'))).rejects.toThrow(UsageError);
  });
});

describe('the domain view of a test report', () => {
  it('yields the assertion descriptions and drops everything else', () => {
    const reader = new TapTestReport();
    expect(
      reader.assertionDescriptions(
        `TAP version 13\nok 1 - ${TEST_NAME}\n# at /Users/someone/orders.test.ts\n` +
          `not ok 2 - orders sum their totals\n1..2\n`,
      ),
    ).toEqual([TEST_NAME, 'orders sum their totals']);
  });
});
