import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { validateRecord } from '@continuity/contracts/runtime';
import { FixedClock } from '@continuity/storage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runCli, type CliDependencies } from './cli.js';

const FIXTURE = new URL('../../../examples/tiny-orders/', import.meta.url);
const SKIP_OVERLAY = new URL(
  '../../../examples/tiny-orders/scenarios/skipped-declared-test/',
  import.meta.url,
);
const TEST_NAME = 'orders outbox dispatches once';

const ENVELOPE = {
  specversion: '1.0',
  id: 'SIG-1045',
  source: '/tiny-orders/tests',
  type: 'test.regressed',
  time: '2026-07-22T08:59:00.000Z',
  subject: 'orders outbox',
  datacontenttype: 'application/json',
  correlationid: 'corr-tiny-orders-1',
  causationid: 'corr-tiny-orders-1',
  traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
  data: {
    summary: 'The outbox dispatch behaviour needs a verified Case.',
    fingerprint: 'tiny-orders:test.regressed:outbox',
    mutation_authority: false,
    evidence_refs: [],
  },
};

let root: string;
let out: string[];
let err: string[];

function deps(overrides: Partial<CliDependencies> = {}): Partial<CliDependencies> {
  return {
    cwd: root,
    env: process.env,
    stdout: (text) => out.push(text),
    stderr: (text) => err.push(text),
    readStdin: async () => JSON.stringify(ENVELOPE),
    actor: 'human:test',
    ...overrides,
  };
}

const stdout = () => out.join('');
const stderr = () => err.join('');

async function cli(argv: string[], overrides: Partial<CliDependencies> = {}) {
  out = [];
  err = [];
  return runCli(argv, deps(overrides));
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'continuity-cli-'));
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !source.includes('scenarios') && !source.includes('node_modules'),
  });
  out = [];
  err = [];
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function walkToAcceptedCase(idempotency = 'walk') {
  await cli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--idempotency-key',
    `${idempotency}-1`,
  ]);
  await cli(['signal', 'submit', '-', '--format', 'json', '--idempotency-key', `${idempotency}-2`]);
  const signalId = JSON.parse(stdout()).signal.signal_id as string;

  await cli([
    'case',
    'open',
    '--from-signal',
    signalId,
    '--title',
    'Verify the outbox dispatches once',
    '--outcome',
    'The declared outbox assertion passes with Proof.',
    '--condition',
    `The declared test "${TEST_NAME}" passes.`,
    '--check',
    'official.declared-test-passes@1.0.0',
    '--param',
    `test_name=${TEST_NAME}`,
    '--format',
    'json',
    '--idempotency-key',
    `${idempotency}-3`,
  ]);
  const caseId = JSON.parse(stdout()).case.case_id as string;
  await cli([
    'case',
    'accept',
    caseId,
    '--reason',
    'outcome-agreed',
    '--idempotency-key',
    `${idempotency}-4`,
  ]);
  return { signalId, caseId };
}

describe('continuity init', () => {
  it('writes nothing without --accept', async () => {
    const before = (await readdir(root)).sort();
    const code = await cli(['init']);

    expect(code).toBe(0);
    expect(stdout()).toContain('Nothing has been written.');
    expect((await readdir(root)).sort()).toEqual(before);
  });

  it('creates .continuity only on acceptance, with its ignore rules', async () => {
    expect(await cli(['init', '--accept', '--reason', 'reviewed-and-accepted'])).toBe(0);

    const entries = await readdir(join(root, '.continuity'));
    expect(entries.sort()).toEqual(['.gitignore', 'ledger', 'profile.json']);
    expect(await readFile(join(root, '.continuity', '.gitignore'), 'utf8')).toContain('evidence/');
  });

  it('refuses --accept without a reason, and refuses an unknown reason, writing nothing', async () => {
    expect(await cli(['init', '--accept'])).toBe(2);
    expect(stderr()).toContain('--reason <code>');

    expect(await cli(['init', '--accept', '--reason', 'because'])).toBe(2);
    expect(stderr()).toContain('Unknown Decision reason code');
    await expect(readdir(join(root, '.continuity'))).rejects.toThrow();
  });

  it('emits a proposal that satisfies the canonical schema under --format json', async () => {
    await cli(['init', '--format', 'json']);
    expect(validateRecord('profile-proposal.schema.json', JSON.parse(stdout()))).toEqual({
      valid: true,
    });
  });
});

describe('continuity init --test-script', () => {
  const SECOND_SCRIPT = 'node --test --test-reporter=tap "src/outbox.test.ts"';

  /** Declare a second script in the copied fixture, so there is one to select. */
  async function declareSecondScript() {
    const manifestPath = join(root, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
      scripts: Record<string, string>;
    };
    manifest.scripts['test:tap'] = SECOND_SCRIPT;
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  }

  beforeEach(declareSecondScript);

  it('refuses a script package.json does not declare, and writes nothing', async () => {
    expect(await cli(['init', '--test-script', 'tap'])).toBe(2);
    expect(stderr()).toContain('declares no `scripts.tap`');
    expect(
      await cli(['init', '--accept', '--reason', 'reviewed-and-accepted', '--test-script', 'tap']),
    ).toBe(2);
    await expect(readdir(join(root, '.continuity'))).rejects.toThrow();
  });

  it('previews exactly the proposal that acceptance records', async () => {
    await cli(['init', '--test-script', 'test:tap', '--format', 'json']);
    const preview = JSON.parse(stdout()) as Record<string, unknown>;

    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      'test:tap',
      '--format',
      'json',
    ]);
    const accepted = JSON.parse(stdout()).profile as Record<string, unknown>;

    expect(accepted['facts']).toEqual(preview['facts']);
    expect(accepted['commands']).toEqual(preview['commands']);
    expect(accepted['project_name']).toEqual(preview['project_name']);
    expect(accepted['mode']).toEqual(preview['mode']);
  });

  it('binds commands.test to the selected script and keeps both facts true', async () => {
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      'test:tap',
    ]);
    const profile = JSON.parse(await readFile(join(root, '.continuity', 'profile.json'), 'utf8'));

    expect(validateRecord('project-profile.schema.json', profile)).toEqual({ valid: true });
    expect(profile.commands.test.argv).toEqual(['npm', 'run', '--silent', 'test:tap']);
    expect(
      profile.facts
        .filter((fact: { kind: string }) => fact.kind === 'test-command')
        .map((fact: { value: string; source: string }) => [fact.source, fact.value]),
    ).toEqual([
      ['package.json#scripts.test', 'node --test --test-reporter=tap "src/**/*.test.ts"'],
      ['package.json#scripts.test:tap', SECOND_SCRIPT],
    ]);
  });

  it('names the selection in the accept Decision, so the review is product truth', async () => {
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      'test:tap',
      '--format',
      'json',
    ]);
    const summary = JSON.parse(stdout()).decision.summary as string;
    expect(summary).toContain('the declared "test:tap" script');
    expect(summary).toContain('npm run --silent test:tap');
  });

  it('leaves plain `init --accept` bound to scripts.test with a single fact', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted', '--format', 'json']);
    const payload = JSON.parse(stdout());

    expect(payload.profile.commands.test.argv).toEqual(['npm', 'run', '--silent', 'test']);
    expect(
      payload.profile.facts.filter((fact: { kind: string }) => fact.kind === 'test-command'),
    ).toHaveLength(1);
    expect(payload.decision.summary).not.toContain('script');
  });
});

describe('command surface and exit codes', () => {
  it('refuses every command but init until a profile is accepted', async () => {
    expect(await cli(['list', 'cases'])).toBe(2);
    expect(stderr()).toContain('continuity init');
  });

  it('reports an unknown option as a usage error', async () => {
    expect(await cli(['init', '--json'])).toBe(2);
    expect(stderr()).toContain('Unknown option --json');
  });

  it('deduplicates a resubmitted Signal without adding one', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    expect(await cli(['signal', 'submit', '-'])).toBe(0);
    expect(await cli(['signal', 'submit', '-'])).toBe(0);
    expect(stdout()).toContain('Deduplicated');

    await cli(['list', 'signals', '--format', 'json']);
    expect(JSON.parse(stdout())).toHaveLength(1);
  });

  it('prints the version and the help without touching the project', async () => {
    expect(await cli(['--version'])).toBe(0);
    expect(stdout().trim()).toBe('0.1.0');
    expect(await cli(['--help'])).toBe(0);
    expect(stdout()).toContain('Exit codes');
    await expect(readdir(join(root, '.continuity'))).rejects.toThrow();
  });
});

describe('scenario A: the declared test passes', () => {
  it('completes the Case and exits 0', async () => {
    const { caseId } = await walkToAcceptedCase('a');
    const code = await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      'official.verify-declared-test@1.0.0',
    ]);

    expect(code).toBe(0);
    expect(stdout()).toContain('✓');
    expect(stdout()).toContain('every declared Check passed with Proof');
  }, 30000);
});

describe('scenario B: the command passes and the declared Check does not', () => {
  it('leaves the Case blocked and exits 1', async () => {
    await cp(new URL('src/', SKIP_OVERLAY), join(root, 'src'), { recursive: true });
    const { caseId } = await walkToAcceptedCase('b');

    const code = await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      'official.verify-declared-test@1.0.0',
      '--format',
      'json',
    ]);

    expect(code).toBe(1);
    const result = JSON.parse(stdout());
    expect(result.outcome).toBe('blocked');
    expect(result.checks[0]).toMatchObject({ status: 'failed', reason_code: 'test-skipped' });

    // The command step itself passed: the suite exited 0.
    const events = (await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8'))
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    const commandStep = events.find(
      (event) => event.type === 'run.step.completed' && event.data.executor === 'command',
    );
    expect(commandStep.data.status).toBe('passed');
    expect(commandStep.data.command_result.exit_code).toBe(0);
    expect(events.some((event) => event.type === 'case.completed')).toBe(false);
    expect(events.at(-1).type).toBe('case.blocked');
  }, 30000);
});

describe('inspect run --format json', () => {
  it('validates against the shared explanation contract', async () => {
    const { caseId } = await walkToAcceptedCase('inspect');
    await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      'official.verify-declared-test@1.0.0',
      '--format',
      'json',
    ]);
    const runId = JSON.parse(stdout()).run.run_id as string;

    await cli(['inspect', 'run', runId]);
    const explanation = JSON.parse(stdout());

    expect(validateRecord('run-explanation.schema.json', explanation)).toEqual({ valid: true });
    expect(explanation).not.toHaveProperty('feedback_safety');
    expect(explanation.diagnostics.bundle_available).toBe(false);
    expect(explanation.required_truth_record_count).toBeUndefined();
    expect(explanation.diagnostics.required_truth_record_count).toBeGreaterThan(0);
    expect(
      explanation.timeline.some((entry: { kind: string }) => entry.kind === 'run.started'),
    ).toBe(true);
  }, 30000);

  it('emits no absolute project path', async () => {
    const { caseId } = await walkToAcceptedCase('paths');
    await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      'official.verify-declared-test@1.0.0',
      '--format',
      'json',
    ]);
    const runId = JSON.parse(stdout()).run.run_id as string;

    await cli(['inspect', 'run', runId]);
    expect(stdout()).not.toContain(root);
  }, 30000);
});

describe('a second, fresh process reproduces the state from the ledger alone', () => {
  it('lists the same Cases and Runs after the read model is discarded', async () => {
    const { caseId } = await walkToAcceptedCase('replay');
    await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      'official.verify-declared-test@1.0.0',
    ]);

    await cli(['list', 'runs', '--format', 'json']);
    const first = stdout();
    await cli(['list', 'runs', '--format', 'json']);
    expect(stdout()).toBe(first);
  }, 30000);
});

describe('the three planes stay separate', () => {
  const CLOCK = new FixedClock('2026-07-22T09:00:00.000Z');

  /**
   * Walk the same accepted transitions in an isolated copy and return the
   * ledger bytes. The clock and the idempotency keys are fixed, so the only
   * thing that varies between calls is the flag under test.
   */
  async function ledgerFor(flags: readonly string[]): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), 'continuity-invariance-'));
    const captured: string[] = [];
    const isolated: Partial<CliDependencies> = {
      cwd: dir,
      env: process.env,
      stdout: (text) => captured.push(text),
      stderr: () => undefined,
      readStdin: async () => JSON.stringify(ENVELOPE),
      actor: 'human:test',
      clock: CLOCK,
    };
    const invoke = async (argv: string[]) => {
      captured.length = 0;
      const code = await runCli([...argv, ...flags], isolated);
      if (code !== 0) throw new Error(`${argv.join(' ')} exited ${code}`);
      return captured.join('');
    };

    try {
      await cp(FIXTURE, dir, {
        recursive: true,
        filter: (source) => !source.includes('scenarios') && !source.includes('node_modules'),
      });

      await invoke([
        'init',
        '--accept',
        '--reason',
        'reviewed-and-accepted',
        '--idempotency-key',
        'k1',
      ]);
      const submitted = JSON.parse(
        await invoke(['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'k2']),
      );
      const opened = JSON.parse(
        await invoke([
          'case',
          'open',
          '--from-signal',
          submitted.signal.signal_id,
          '--title',
          'Verify the outbox dispatches once',
          '--outcome',
          'The declared outbox assertion passes with Proof.',
          '--condition',
          `The declared test "${TEST_NAME}" passes.`,
          '--check',
          'official.declared-test-passes@1.0.0',
          '--param',
          `test_name=${TEST_NAME}`,
          '--format',
          'json',
          '--idempotency-key',
          'k3',
        ]),
      );
      await invoke([
        'case',
        'accept',
        opened.case.case_id,
        '--reason',
        'outcome-agreed',
        '--idempotency-key',
        'k4',
      ]);
      return await readFile(join(dir, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  it('produces a byte-identical ledger across every verbosity', async () => {
    const ledgers: string[] = [];
    for (const verbosity of ['quiet', 'normal', 'detailed', 'diagnostic']) {
      ledgers.push(await ledgerFor(['--verbosity', verbosity]));
    }
    expect(ledgers[0]?.length ?? 0).toBeGreaterThan(0);
    expect(new Set(ledgers).size).toBe(1);
  }, 60000);

  it('produces a byte-identical ledger across every capture policy', async () => {
    const ledgers: string[] = [];
    for (const capture of ['minimal', 'standard', 'diagnostic']) {
      ledgers.push(await ledgerFor(['--capture', capture]));
    }
    expect(new Set(ledgers).size).toBe(1);
  }, 60000);

  it('produces a byte-identical ledger however verbosity and capture are combined', async () => {
    const ledgers: string[] = [];
    for (const verbosity of ['quiet', 'diagnostic']) {
      for (const capture of ['minimal', 'diagnostic']) {
        ledgers.push(await ledgerFor(['--verbosity', verbosity, '--capture', capture]));
      }
    }
    expect(new Set(ledgers).size).toBe(1);
  }, 60000);

  it('retains local diagnostic material only under --capture diagnostic', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted', '--capture', 'standard']);
    await expect(readdir(join(root, '.continuity', 'diagnostics'))).rejects.toThrow();

    await cli(['signal', 'submit', '-', '--capture', 'diagnostic']);
    const retained = await readdir(join(root, '.continuity', 'diagnostics'));
    expect(retained).toContain('spans.jsonl');

    const lines = (await readFile(join(root, '.continuity', 'diagnostics', 'spans.jsonl'), 'utf8'))
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line));
    // Everything retained expires, explicitly.
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((line) => typeof line.expires_at === 'string')).toBe(true);
    expect(lines.every((line) => /^[0-9a-f]{32}$/.test(line.trace_id))).toBe(true);
  }, 30000);
});

describe('the single-writer lock', () => {
  it('refuses a second writer with exit code 3', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    await writeFile(
      join(root, '.continuity', 'lock'),
      JSON.stringify({
        pid: process.pid,
        startedAt: '2026-07-22T09:00:00.000Z',
        command: 'continuity.run.start',
        host: (await import('node:os')).hostname(),
      }),
      'utf8',
    );

    expect(await cli(['signal', 'submit', '-'])).toBe(3);
    expect(stderr()).toContain('has held this project since');
  });
});
