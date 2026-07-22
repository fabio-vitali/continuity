import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type {
  CheckDefinition,
  CommandSpec,
  ProcedureDefinition,
} from '@continuity/contracts/runtime';
import { AgentUnavailableError, UsageError, type ModelInvocationRequest } from '@continuity/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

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

  it('ships two Procedures, two Checks, and one catalogued model, validated at load', () => {
    expect(source.catalogue()).toEqual({
      procedures: ['official.verify-declared-test@1.0.0', 'official.name-verifying-tests@1.0.0'],
      checks: ['official.declared-test-passes@1.0.0', 'official.citations-are-grounded@1.0.0'],
      models: ['recorded.no-model-invoked'],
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

  it('publishes the agent Procedure at 0.2.0, naming its model and objective in the definition', async () => {
    const resolved = await source.loadProcedure('official.name-verifying-tests', '1.0.0');
    expect(resolved.definition.schemaVersion).toBe('0.2.0');
    expect(resolved.definition.steps.map((step) => step.executor)).toEqual([
      'command',
      'agent',
      'check',
    ]);
    const agentStep = resolved.definition.steps[1];
    if (agentStep?.executor !== 'agent') throw new Error('expected an agent step');
    expect(agentStep.model).toEqual({ catalogId: 'recorded.no-model-invoked', effort: 'low' });
    expect(agentStep.answerRef).toBe('cited-assertions');
    expect(agentStep.evidenceRef).toBe('preceding-command-stdout');
  });

  it('names the recorded catalog entry so no reader can mistake a replay for a call', async () => {
    const catalog = await source.loadModelCatalog();
    expect(catalog.definition.models).toEqual([
      {
        id: 'recorded.no-model-invoked',
        label: 'Recorded answer — no model was invoked',
        costRelative: 0,
        supportedEfforts: ['low'],
        capabilities: [],
      },
    ]);
  });

  /**
   * A Procedure names a model in its definition, so a name the catalog does not
   * list is a defect in the definition and is refused when the definitions load
   * — not a surprise a Run discovers halfway through.
   */
  it('refuses at load a Procedure naming an uncatalogued model or an unsupported effort', async () => {
    const catalog = (await source.loadModelCatalog()).definition;
    const withModel = (model: {
      catalogId: string;
      effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
    }): ProcedureDefinition => ({
      schemaVersion: '0.2.0',
      procedureId: 'project.made-up',
      version: '1.0.0',
      title: 'A Procedure naming a model this build does not ship',
      provenance: 'project',
      mutating: false,
      steps: [
        {
          stepId: 'ask',
          title: 'Ask',
          executor: 'agent',
          objective: 'Name something.',
          model,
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
  });

  /**
   * ADR-0007's neutrality claim, made falsifiable: the domain treats a model id
   * as opaque, so changing a model changes a versioned definition rather than
   * product logic.
   */
  it('keeps every catalogued model id out of the domain', () => {
    const catalogued = JSON.parse(
      readFileSync(new URL('../models/model-catalog.1.0.0.json', import.meta.url), 'utf8'),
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
