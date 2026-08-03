import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { findForbiddenClaims, validateRecord } from '@continuity/contracts/runtime';
import { OfficialDefinitionSource } from '@continuity/runtime';
import { FixedClock } from '@continuity/storage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runCli, type CliDependencies } from './cli.js';

const FIXTURE = new URL('../../../examples/tiny-orders/', import.meta.url);
const SKIP_OVERLAY = new URL(
  '../../../examples/tiny-orders/scenarios/skipped-declared-test/',
  import.meta.url,
);
const TEST_NAME = 'orders outbox dispatches once';
const AGENT_PROCEDURE = 'official.name-verifying-tests@1.0.0';
const GROUNDING_CHECK = 'official.citations-are-grounded@1.0.0';
const AGENT_OBJECTIVE =
  "Name the assertions in the declared test report that bear on this Case's intended outcome.";

/**
 * Unwrap a format-2 ledger file into its events: skip the header line and
 * flatten each transition line's array (one line per accepted transition).
 */
function ledgerEvents(content: string) {
  const transitions = content.split('\n').filter(Boolean).slice(1);
  return transitions.flatMap((line) => JSON.parse(line));
}

/** The consumer-owned file an `agent` step is answered from. A human writes it. */
async function recordAnswer(dir: string, citedAssertions: readonly string[]) {
  await mkdir(join(dir, '.continuity'), { recursive: true });
  await writeFile(
    join(dir, '.continuity', 'recorded-answers.json'),
    JSON.stringify(
      {
        schema_version: '0.1.0',
        answers: { [AGENT_OBJECTIVE]: { cited_assertions: citedAssertions } },
      },
      null,
      2,
    ),
    'utf8',
  );
}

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

async function walkToAcceptedAgentCase(idempotency = 'agent') {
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
    'Name the declared tests that stand behind the outbox outcome',
    '--outcome',
    'The assertions that stand behind the outbox behaviour are named from the report.',
    '--condition',
    'Every assertion the agent step cited appears verbatim in the declared test report.',
    '--check',
    GROUNDING_CHECK,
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
  return { caseId };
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

    // `lock/` is the directory both locks live in (ADR-0030 D-B). It outlives
    // the command that created it — removing it on release would race a process
    // about to create a lock inside it — and it is empty, ignored, and therefore
    // invisible to git either way.
    const entries = await readdir(join(root, '.continuity'));
    expect(entries.sort()).toEqual(['.gitignore', 'ledger', 'lock', 'profile.json']);
    expect(await readdir(join(root, '.continuity', 'lock'))).toEqual([]);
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

describe('continuity init --bind-command', () => {
  beforeEach(async () => {
    const manifestPath = join(root, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
      scripts: Record<string, string>;
    };
    manifest.scripts['lint:gate'] = 'node scripts/lint-gate.mjs';
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  });

  it('binds a second reviewed command at first acceptance, named in the Decision', async () => {
    expect(
      await cli([
        'init',
        '--accept',
        '--reason',
        'reviewed-and-accepted',
        '--bind-command',
        'lint:gate',
        '--format',
        'json',
      ]),
    ).toBe(0);
    const payload = JSON.parse(stdout()) as {
      profile: {
        commands: Record<string, { argv: string[] }>;
        facts: { kind: string; source: string }[];
      };
      decision: { summary: string };
    };
    expect(payload.profile.commands['lint:gate']?.argv).toEqual([
      'npm',
      'run',
      '--silent',
      'lint:gate',
    ]);
    expect(payload.profile.facts.some((fact) => fact.kind === 'bound-command')).toBe(true);
    expect(payload.decision.summary).toContain('The reviewed additional bound command "lint:gate"');
  });

  it('re-applies the accepted binding at rescan: an unchanged declaration is no change', async () => {
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--bind-command',
      'lint:gate',
    ]);
    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain('Additional bound command "lint:gate"');
    expect(stdout()).toContain('no change');
  });

  it('refuses an undeclared --bind-command at rescan: explicit input is a usage error, not drift', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    expect(await cli(['init', '--bind-command', 'deploy'])).toBe(2);
    expect(stderr()).toContain('declares no `scripts.deploy`');
  });

  it('still refuses an undeclared script on a widened profile, writing nothing', async () => {
    expect(
      await cli([
        'init',
        '--accept',
        '--reason',
        'reviewed-and-accepted',
        '--bind-command',
        'deploy',
      ]),
    ).toBe(2);
    expect(stderr()).toContain('declares no `scripts.deploy`');
    await expect(readdir(join(root, '.continuity'))).rejects.toThrow();

    // The refusal holds identically after onboarding: the widening did not
    // loosen what a profile may bind.
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    expect(
      await cli([
        'init',
        '--accept',
        '--reason',
        'reviewed-and-accepted',
        '--bind-command',
        'deploy',
      ]),
    ).toBe(2);
    expect(stderr()).toContain('declares no `scripts.deploy`');
  });
});

/**
 * The reviewed bounds, at the public surface (ADR-0026 D-D, D-E, D-F, and F5).
 * A bound command has carried four reviewed values since increment 1, and
 * before this increment the human-readable preview printed one of them by
 * default. A proposal preview is *the* review artifact for invariant 8, and one
 * that hides three of four reviewed values is the defect.
 */
describe('continuity init: the reviewed bounds a human is accepting', () => {
  beforeEach(async () => {
    const manifestPath = join(root, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
      scripts: Record<string, string>;
    };
    manifest.scripts['delegated-worker'] = 'some-agent --print';
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  });

  it('prints every binding’s complete reviewed spec at normal verbosity', async () => {
    expect(await cli(['init', '--bind-command', 'delegated-worker'])).toBe(0);
    const printed = stdout();
    // The test binding, in full — no `--verbosity detailed` needed.
    expect(printed).toContain('Declared test command: npm run --silent test');
    expect(printed).toContain('timeout 120000 ms, output limit 1048576 bytes');
    expect(printed).toContain('environment handed over: PATH, HOME, LANG');
    // And every other binding, in full, by the same rule.
    expect(printed).toContain('Additional bound command "delegated-worker"');
    expect(printed.match(/timeout 120000 ms, output limit 1048576 bytes/g)).toHaveLength(2);
    expect(printed.match(/environment handed over: PATH, HOME, LANG/g)).toHaveLength(2);
  });

  it('says what the environment list is, and refuses to imply containment', async () => {
    await cli(['init']);
    const printed = stdout();
    expect(printed).toContain('bounds what Continuity hands over');
    expect(printed).toContain('It is not a boundary');
    expect(printed).toContain('can compute anything that user can');
    for (const claim of ['restricted', 'sandbox', 'confine', 'isolated from']) {
      expect(printed.toLowerCase(), claim).not.toContain(claim);
    }
  });

  it('reproduces every input that shaped the proposal in the printed accept line (F5)', async () => {
    expect(
      await cli([
        'init',
        '--bind-command',
        'delegated-worker',
        '--command-timeout',
        'delegated-worker=900000',
        '--command-env',
        'delegated-worker=PATH,HOME,LANG,USER',
      ]),
    ).toBe(0);
    const accept = stdout().slice(stdout().indexOf('continuity init --accept'));
    expect(accept).toContain('--reason reviewed-and-accepted');
    expect(accept).toContain('--bind-command delegated-worker');
    expect(accept).toContain('--command-timeout delegated-worker=900000');
    expect(accept).toContain('--command-env delegated-worker=PATH,HOME,LANG,USER');
  });

  it('accepts the reviewed bounds and names them in the Decision', async () => {
    expect(
      await cli([
        'init',
        '--accept',
        '--reason',
        'reviewed-and-accepted',
        '--bind-command',
        'delegated-worker',
        '--command-timeout',
        'delegated-worker=900000',
        '--command-output-bytes',
        'delegated-worker=4194304',
        '--command-env',
        'delegated-worker=PATH,HOME,LANG,USER',
        '--format',
        'json',
      ]),
    ).toBe(0);
    const payload = JSON.parse(stdout()) as {
      profile: {
        commands: Record<
          string,
          { argv: string[]; timeout_ms: number; max_output_bytes: number; env_allowlist: string[] }
        >;
      };
      decision: { summary: string };
    };
    expect(payload.profile.commands['delegated-worker']).toEqual({
      argv: ['npm', 'run', '--silent', 'delegated-worker'],
      timeout_ms: 900000,
      max_output_bytes: 4194304,
      env_allowlist: ['PATH', 'HOME', 'LANG', 'USER'],
    });
    expect(payload.decision.summary).toContain('The reviewed bounds for "delegated-worker"');
    expect(payload.decision.summary).toContain('timeout 900000 ms');
    expect(payload.decision.summary).toContain('output limit 4194304 bytes');
    expect(payload.decision.summary).toContain('environment handed over: PATH, HOME, LANG, USER');
  });

  it('shows the accepted bounds unchanged on a rescan with no flags (D-E)', async () => {
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--bind-command',
      'delegated-worker',
      '--command-timeout',
      'delegated-worker=900000',
      '--command-env',
      'delegated-worker=PATH,HOME,LANG,USER',
    ]);

    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain('no change — a fresh deterministic scan proposes exactly');
    expect(stdout()).toContain('timeout 900000 ms');
    expect(stdout()).toContain('environment handed over: PATH, HOME, LANG, USER');
  });

  it('names the bound that moved, in words, when a flag overrides one', async () => {
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--bind-command',
      'delegated-worker',
      '--command-timeout',
      'delegated-worker=900000',
    ]);

    expect(await cli(['init', '--command-timeout', 'delegated-worker=1800000'])).toBe(0);
    expect(stdout()).toContain('command "delegated-worker" changed:');
    expect(stdout()).toContain('timeout 900000 ms → 1800000 ms');
    // The accept line carries the override, so following it reproduces the
    // diff the human just read.
    expect(stdout()).toContain('--command-timeout delegated-worker=1800000');
  });

  it('refuses a bound naming a binding the scan does not produce, by name', async () => {
    expect(await cli(['init', '--command-timeout', 'deploy=900000'])).toBe(2);
    expect(stderr()).toContain('No bound command is named "deploy"');
    expect(stderr()).toContain('This scan binds: test');
  });

  // Blame assignment on the rescan path: what the human just typed is their
  // usage error, never reported as drift in the accepted profile. The rescan
  // catches a scanner refusal and turns it into a diff, so a reviewed bound
  // has to be probed as the explicit input it is.
  it('blames the human, not the profile, for a refused bound on an onboarded project', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    expect(await cli(['init', '--command-timeout', 'deploy=900000'])).toBe(2);
    expect(stderr()).toContain('No bound command is named "deploy"');
    expect(stdout()).not.toContain('the declaration has drifted');
    expect(await cli(['init', '--command-timeout', 'test=3600001'])).toBe(2);
    expect(stderr()).toContain('between 1000 and 3600000');
  });

  it('refuses a value outside the existing ceilings, and moves no ceiling', async () => {
    expect(await cli(['init', '--command-timeout', 'test=3600001'])).toBe(2);
    expect(stderr()).toContain('between 1000 and 3600000');
    expect(await cli(['init', '--command-output-bytes', 'test=67108865'])).toBe(2);
    expect(stderr()).toContain('between 1024 and 67108864');
  });

  it('refuses a malformed flag, naming the shape it wanted', async () => {
    expect(await cli(['init', '--command-timeout', '900000'])).toBe(2);
    expect(stderr()).toContain('expects <binding>=<value>');
    expect(await cli(['init', '--command-timeout', 'test=soon'])).toBe(2);
    expect(stderr()).toContain('expects a whole number of milliseconds');
  });

  it('refuses to accept when a bound is refused, writing nothing', async () => {
    expect(
      await cli([
        'init',
        '--accept',
        '--reason',
        'reviewed-and-accepted',
        '--command-timeout',
        'test=1',
      ]),
    ).toBe(2);
    await expect(readdir(join(root, '.continuity'))).rejects.toThrow();
  });

  it('offers no way to set a binding’s argv: the command is the project’s declaration', async () => {
    expect(await cli(['init', '--command-argv', 'test=rm -rf /'])).toBe(2);
    expect(stderr()).toContain('Unknown option --command-argv');
  });
});

describe('continuity init on an onboarded project: the rescan', () => {
  it('says plainly that the rescan proposes no change, and writes nothing', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const before = await readFile(join(root, '.continuity', 'profile.json'), 'utf8');

    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain('Rescan of tiny-orders against the accepted Project Profile');
    expect(stdout()).toContain('no change — a fresh deterministic scan proposes exactly');
    expect(stdout()).toContain('Nothing has been written');
    expect(await readFile(join(root, '.continuity', 'profile.json'), 'utf8')).toBe(before);
  });

  it('re-applies the accepted selection by default, comparing like with like', async () => {
    const manifestPath = join(root, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
      scripts: Record<string, string>;
    };
    manifest.scripts['test:tap'] = 'node --test --test-reporter=tap "src/outbox.test.ts"';
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      'test:tap',
    ]);

    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain('re-applied the accepted selection "test:tap"');
    expect(stdout()).toContain('no change');
  });

  it('a new script nobody binds produces no diff — the stated honest limit', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const manifestPath = join(root, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
      scripts: Record<string, string>;
    };
    manifest.scripts['lint'] = 'echo linted';
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain('no change');
    expect(stdout()).toContain('A new script nobody binds produces no diff');
  });

  it('renders a declaration change as a diff, and emits proposal plus diff as JSON', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    await writeFile(join(root, '.node-version'), '25.0.0\n', 'utf8');

    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain(
      'fact changed: node-version "24.14.0" (.node-version) → "25.0.0" (.node-version)',
    );
    expect(stdout()).toContain('Accept this as a new profile version with:');

    await cli(['init', '--format', 'json']);
    const payload = JSON.parse(stdout()) as { proposal: unknown; diff: Record<string, unknown> };
    expect(validateRecord('profile-proposal.schema.json', payload.proposal)).toEqual({
      valid: true,
    });
    expect(validateRecord('profile-diff.schema.json', payload.diff)).toEqual({ valid: true });
    expect(payload.diff['changed']).toBe(true);
  });

  it('reports a vanished bound script as the diff a human must resolve, not a usage error', async () => {
    const manifestPath = join(root, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
      scripts: Record<string, string>;
    };
    manifest.scripts['test:tap'] = 'node --test --test-reporter=tap "src/outbox.test.ts"';
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      'test:tap',
    ]);
    delete manifest.scripts['test:tap'];
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain('The deterministic scan could not produce a proposal');
    expect(stdout()).toContain('declares no `scripts.test:tap`');
    expect(stdout()).toContain('This mismatch is the diff');

    await cli(['init', '--format', 'json']);
    const payload = JSON.parse(stdout()) as { proposal: unknown; diff: Record<string, unknown> };
    expect(payload.proposal).toBeNull();
    expect(validateRecord('profile-diff.schema.json', payload.diff)).toEqual({ valid: true });
    expect(String(payload.diff['scan_refusal'])).toContain('declares no `scripts.test:tap`');

    // Accepting cannot proceed until the human resolves the drift.
    expect(await cli(['init', '--accept', '--reason', 'reviewed-and-accepted'])).toBe(2);
    expect(stderr()).toContain('no longer resolves');
  });

  it('accepts a changed rescan as a new version superseding the first, never a rewrite', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted', '--format', 'json']);
    const first = JSON.parse(stdout()).profile as { profile_id: string };
    await writeFile(join(root, '.node-version'), '25.0.0\n', 'utf8');

    expect(
      await cli(['init', '--accept', '--reason', 'reviewed-and-accepted', '--format', 'json']),
    ).toBe(0);
    const payload = JSON.parse(stdout()) as {
      profile: { profile_id: string };
      decision: { summary: string };
      superseded_profile_id: string;
      already_accepted: boolean;
    };
    expect(payload.already_accepted).toBe(false);
    expect(payload.superseded_profile_id).toBe(first.profile_id);
    expect(payload.profile.profile_id).not.toBe(first.profile_id);
    expect(payload.decision.summary).toContain(`superseding ${first.profile_id}`);
    expect(payload.decision.summary).toContain('node-version');

    const profile = JSON.parse(await readFile(join(root, '.continuity', 'profile.json'), 'utf8'));
    expect(profile.profile_id).toBe(payload.profile.profile_id);

    const ledger = await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
    const acceptances = ledgerEvents(ledger).filter((event) => event.type === 'profile.accepted');
    expect(acceptances).toHaveLength(2);
    expect(acceptances[0]?.data['supersedes_profile_id']).toBeUndefined();
    expect(acceptances[1]?.data['supersedes_profile_id']).toBe(first.profile_id);
  });

  it('accepting an unchanged rescan is the honest no-op', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const before = await readFile(join(root, '.continuity', 'profile.json'), 'utf8');

    expect(await cli(['init', '--accept', '--reason', 'reviewed-and-accepted'])).toBe(0);
    expect(stdout()).toContain('The rescan proposes no change');
    expect(stdout()).toContain('nothing was written');
    expect(await readFile(join(root, '.continuity', 'profile.json'), 'utf8')).toBe(before);
  });

  it('refuses to load a hand-edited profile, naming the drift and the rescan', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const profilePath = join(root, '.continuity', 'profile.json');
    const profile = JSON.parse(await readFile(profilePath, 'utf8')) as {
      commands: { test: { timeout_ms: number } };
    };
    profile.commands.test.timeout_ms += 1;
    await writeFile(profilePath, JSON.stringify(profile, null, 2), 'utf8');

    expect(await cli(['list', 'cases'])).toBe(2);
    expect(stderr()).toContain('changed since it was accepted');
  });
});

/**
 * Wording rule 18 on the two surfaces that render a Profile diff (ADR-0037 D-E).
 *
 * A rescan diff shows two kinds of thing that look identical: what the scan
 * **read**, and what a Run **executes**. Accepting the first changes a record;
 * accepting the second changes what an already-accepted Procedure will run,
 * without that Procedure being re-reviewed. The review says which, and the accept
 * readout says the same thing in the past tense — never a second phrasing.
 */
describe('continuity init: which register moved, and what accepting it does', () => {
  it('says a fact diff changes the record and not what Continuity runs', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    await writeFile(join(root, '.node-version'), '25.0.0\n', 'utf8');

    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain('What moved in the record');
    expect(stdout()).toContain('does not change what Continuity runs');
    expect(stdout()).toContain('by name');
    // Nothing moved in the authority register, so the authority sentence is
    // absent: a person accepting a fact diff has authorized nothing.
    expect(stdout()).not.toContain('every accepted Procedure that names them');
  });

  it('says a binding diff changes what an already-accepted Procedure will execute', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);

    expect(await cli(['init', '--command-timeout', 'test=900000'])).toBe(0);
    expect(stdout()).toContain('What moved in this project’s authority');
    expect(stdout()).toContain('every accepted Procedure that names them');
    expect(stdout()).toContain('No Procedure is re-accepted, and none has to be');
    expect(stdout()).not.toContain('What moved in the record');
  });

  it('says both, separately, when a rename moves a fact’s source and the binding together', async () => {
    const manifestPath = join(root, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
      scripts: Record<string, string>;
    };
    manifest.scripts['test:tap'] = 'node --test --test-reporter=tap "src/outbox.test.ts"';
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      'test:tap',
    ]);

    // The project renames its own script — the real act's exact shape. The
    // fact's value does not move; its source does, and so does the binding.
    manifest.scripts['test:report'] = manifest.scripts['test:tap'] ?? '';
    delete manifest.scripts['test:tap'];
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

    expect(await cli(['init', '--test-script', 'test:report'])).toBe(0);
    expect(stdout()).toContain('What moved in the record');
    expect(stdout()).toContain('What moved in this project’s authority');
    expect(stdout()).toContain('fact changed: test-command');
    expect(stdout()).toContain('command "test" changed:');
  });

  it('says the same claim in the past tense on the accept readout, and never a second one', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    await writeFile(join(root, '.node-version'), '25.0.0\n', 'utf8');

    expect(await cli(['init', '--accept', '--reason', 'reviewed-and-accepted'])).toBe(0);
    expect(stdout()).toContain('What moved in the record');
    expect(stdout()).toContain('Accepting these changed the record');
    expect(stdout()).not.toContain('Accepting these changes the record');
  });

  it('says nothing about registers when the rescan proposes no change', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);

    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain('no change');
    expect(stdout()).not.toContain('What moved in');

    expect(await cli(['init', '--accept', '--reason', 'reviewed-and-accepted'])).toBe(0);
    expect(stdout()).toContain('The rescan proposes no change');
    expect(stdout()).not.toContain('What moved in');
  });

  it('carries the honest limit whole: what the scan cannot see, and what a name cannot bound', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);

    expect(await cli(['init'])).toBe(0);
    expect(stdout()).toContain('A new script nobody binds produces no diff');
    expect(stdout()).toContain('a bound command is run by name');
    expect(stdout()).toContain('nothing required a review of it before a Run');
  });

  it('never claims a Profile is stale, and never a forbidden claim, on either surface', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    await writeFile(join(root, '.node-version'), '25.0.0\n', 'utf8');

    await cli(['init', '--command-timeout', 'test=900000', '--verbosity', 'diagnostic']);
    const review = stdout();
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--command-timeout',
      'test=900000',
    ]);
    const readout = stdout();

    for (const text of [review, readout]) {
      expect(findForbiddenClaims(text)).toEqual([]);
      expect(/stale|no longer valid|no longer true/i.test(text)).toBe(false);
    }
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

/**
 * The surface a continuation gets, and everything it refuses to be combined
 * with (ADR-0034 D-L). What a resumption *does* is proven at the packed CLI, in
 * consumer scenario `s`, against a real SIGKILL; this is the shape of the door.
 */
describe('run start --resume: a flag, alone, on the verb that starts a Run', () => {
  it('is a flag on `run start`, and there is no `run resume` verb', async () => {
    expect(await cli(['run', 'resume', 'run-000000000001'])).toBe(2);
    expect(stderr()).toContain('continuity run start --resume');
    expect(stderr()).toContain('no `run resume` verb');
  });

  it('refuses --case and --procedure beside it, because the record already pins both', async () => {
    const { caseId } = await walkToAcceptedCase('resume-args');
    expect(await cli(['run', 'start', '--resume', 'run-000000000001', '--case', caseId])).toBe(2);
    expect(stderr()).toContain('--case is not used with --resume');
    expect(stderr()).toContain('what was reviewed is what runs');

    expect(
      await cli([
        'run',
        'start',
        '--resume',
        'run-000000000001',
        '--procedure',
        'official.verify-declared-test@1.0.0',
      ]),
    ).toBe(2);
    expect(stderr()).toContain('--procedure is not used with --resume');
  });

  /**
   * Refused by name rather than left silently inert, and the reason moved on
   * 2026-07-31 (ADR-0048 D-L): a delegated Procedure **can** now be continued,
   * and a continuation **restores** its delegation rather than performing it —
   * so no worker runs, no diff is observed, and there is none to hand over. A
   * person who typed it has misunderstood something, and being told beats being
   * ignored.
   */
  it('refuses --diff-out by name rather than accepting it and doing nothing', async () => {
    expect(
      await cli([
        'run',
        'start',
        '--resume',
        'run-000000000001',
        '--diff-out',
        join(root, 'out.patch'),
      ]),
    ).toBe(2);
    expect(stderr()).toContain('a continuation observes none');
    expect(stderr()).toContain('restores the candidate its predecessor recorded');
    // And it names where the diff that *was* observed lives, rather than only
    // saying no.
    expect(stderr()).toContain('inspect run');
  });

  it('refuses a Run the record does not carry, at exit 2, having written nothing', async () => {
    await walkToAcceptedCase('resume-unknown');
    const before = await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
    expect(await cli(['run', 'start', '--resume', 'run-ffffffffffff'])).toBe(2);
    expect(stderr()).toContain('continuity list runs');
    expect(await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8')).toBe(
      before,
    );
  });

  /**
   * Refusal 8, at the public surface: this repository's own shape of Procedure —
   * a command and a Check — has nothing a resumption can carry, and the product
   * says so instead of dressing a fresh attempt up as a resumption.
   */
  it('refuses a Run whose record holds nothing to carry, printing the fresh-attempt line', async () => {
    const { caseId } = await walkToAcceptedCase('resume-nothing');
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

    // Nothing-to-carry is judged from the **lockless** read, and "not
    // interrupted" inside the write session — so this Run earns the first of
    // them even though it also succeeded. That order is deliberate: a refusal
    // that needs no lock waits for nothing.
    expect(await cli(['run', 'start', '--resume', runId])).toBe(2);
    expect(stderr()).toContain('Nothing on this Run’s record can be carried forward');
    expect(stderr()).toContain('A fresh attempt is the same act, and it is the act.');
    expect(stderr()).toContain(
      `continuity run start --case ${caseId} --procedure official.verify-declared-test@1.0.0`,
    );
  });

  it('says in the help what a resumption carries, what it re-runs, and what it refuses', async () => {
    await cli(['--help']);
    const help = stdout();
    expect(help).toContain('continuity run start --resume <run-id>');
    expect(help).toContain('WHAT IT CARRIES');
    expect(help).toContain('WHAT IT RE-RUNS');
    expect(help).toContain('WHAT IT REFUSES');
    // The two dispositions ADR-0048 added, said in the help rather than left for
    // a person to discover from a refusal.
    expect(help).toContain('RESTORED from the durable');
    expect(help).toContain('RECONCILES');
    expect(help).toContain('names no durable candidate');
    expect(help).toContain('LATEST');
  });
});

describe('case open --from: a reviewed proposal with several completion conditions', () => {
  it('opens every condition, and a Run judges each on its own parameters', async () => {
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--idempotency-key',
      'p-1',
    ]);
    await cli(['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'p-2']);
    const signalId = JSON.parse(stdout()).signal.signal_id as string;

    await writeFile(
      join(root, 'increment.case.json'),
      JSON.stringify(
        {
          title: 'Two outbox assertions must hold',
          intended_outcome: 'Both named declared tests pass with Proof.',
          completion_conditions: [
            {
              condition_id: 'dispatches',
              statement: 'The outbox dispatches once.',
              checks: [
                {
                  check_id: 'official.declared-test-passes',
                  version: '1.0.0',
                  params: { test_name: TEST_NAME },
                },
              ],
            },
            {
              condition_id: 'imaginary',
              statement: 'An assertion the suite does not publish.',
              checks: [
                {
                  check_id: 'official.declared-test-passes',
                  version: '1.0.0',
                  params: { test_name: 'orders outbox does something imaginary' },
                },
              ],
            },
          ],
        },
        null,
        2,
      ),
      'utf8',
    );

    const openCode = await cli([
      'case',
      'open',
      '--from-signal',
      signalId,
      '--from',
      'increment.case.json',
      '--format',
      'json',
      '--idempotency-key',
      'p-3',
    ]);
    expect(openCode, stderr()).toBe(0);
    const opened = JSON.parse(stdout());
    expect(opened.case.completion_conditions).toHaveLength(2);
    const caseId = opened.case.case_id as string;

    await cli(['case', 'accept', caseId, '--reason', 'outcome-agreed', '--idempotency-key', 'p-4']);

    const runCode = await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      'official.verify-declared-test@1.0.0',
      '--format',
      'json',
    ]);
    // The dispatches condition is verified; the imaginary one is not, so the
    // Case blocks by name — each condition judged on its own test_name, not on
    // the first condition's, through the real evaluator and the packed surface.
    expect(runCode).toBe(1);
    const result = JSON.parse(stdout());
    expect(result.verification).toBe('failed');
    expect(result.checks).toHaveLength(2);
    const byCondition = Object.fromEntries(
      result.checks.map((check: { completion_condition_ids: string[]; status: string }) => [
        check.completion_condition_ids[0],
        check.status,
      ]),
    );
    expect(byCondition).toEqual({ dispatches: 'passed', imaginary: 'failed' });
  }, 30000);

  it('refuses the flag form mixed with --from, writing nothing', async () => {
    const code = await cli([
      'case',
      'open',
      '--from-signal',
      'sig-000000000001',
      '--from',
      'increment.case.json',
      '--title',
      'A conflicting title',
    ]);
    expect(code).toBe(2);
    expect(stderr()).toContain('not used with --from');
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
  it('leaves the Case open and exits 1', async () => {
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
    expect(result.verification).toBe('failed');
    expect(result.checks[0]).toMatchObject({ status: 'failed', reason_code: 'test-skipped' });

    // The command step itself passed: the suite exited 0.
    const events = ledgerEvents(
      await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8'),
    );
    const commandStep = events.find(
      (event) => event.type === 'run.step.completed' && event.data.executor === 'command',
    );
    expect(commandStep.data.status).toBe('passed');
    expect(commandStep.data.command_result.exit_code).toBe(0);
    expect(events.some((event) => event.type === 'case.completed')).toBe(false);
    expect(events.at(-1).type).toBe('run.completed');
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
   * Two executions of the same Run are never byte-identical, whatever the
   * flags: the declared command takes a different number of milliseconds each
   * time, and its TAP report embeds its own timings, so the report's content
   * address and byte count move with it. That is execution, not presentation.
   *
   * The claim under test is narrower and is what the contract actually says:
   * **verbosity and capture change no required truth**. So exactly those two
   * execution-dependent things are elided — the measured durations, and the
   * evidence reference to the command's own output — and everything else,
   * including the agent step's answer and its content address, is compared
   * byte for byte.
   */
  function withoutExecutionTiming(ledger: string): string {
    const elideEvidence = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(elideEvidence);
      if (value === null || typeof value !== 'object') return value;
      const entry = value as Record<string, unknown>;
      if (entry['kind'] === 'command-stdout' || entry['kind'] === 'command-stderr') {
        return { ...entry, evidence_id: '<measured>', digest: '<measured>', bytes: '<measured>' };
      }
      return Object.fromEntries(
        Object.entries(entry).map(([key, item]) => [
          key,
          key === 'duration_ms' ? '<measured>' : elideEvidence(item),
        ]),
      );
    };
    return ledger
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.stringify(elideEvidence(JSON.parse(line))))
      .join('\n');
  }

  /**
   * Walk the same accepted transitions in an isolated copy and return the
   * ledger bytes. The clock and the idempotency keys are fixed, so the only
   * thing that varies between calls is the flag under test.
   *
   * The walk ends in a Run whose Procedure contains an `agent` step, so the
   * invariance claim covers the executor whose answer comes from outside the
   * product — the one place where a presentation setting leaking into truth
   * would be hardest to notice.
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
      await recordAnswer(dir, [TEST_NAME]);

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
          'Every assertion the agent step cited appears verbatim in the declared test report.',
          '--check',
          GROUNDING_CHECK,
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
      await invoke([
        'run',
        'start',
        '--case',
        opened.case.case_id,
        '--procedure',
        AGENT_PROCEDURE,
        '--idempotency-key',
        'k5',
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
    // The Run really did contain an agent step, so the claim is about that too,
    // and the answer's own content address is compared rather than elided.
    expect(ledgers[0]).toContain('"executor":"inference"');
    expect(ledgers[0]).toContain('"kind":"agent-answer"');
    // The literal is amended in place as the envelope moves, exactly as
    // `canonical-schemas.test.ts` amends its own: what it pins is that a Run
    // writes the current version, and a move that did not mean to happen fails
    // here rather than passing quietly.
    expect(ledgers[0]).toContain('"schema_version":"0.13.0"');
    expect(new Set(ledgers.map(withoutExecutionTiming)).size).toBe(1);
  }, 120000);

  it('produces a byte-identical ledger across every capture policy', async () => {
    const ledgers: string[] = [];
    for (const capture of ['minimal', 'standard', 'diagnostic']) {
      ledgers.push(await ledgerFor(['--capture', capture]));
    }
    expect(new Set(ledgers.map(withoutExecutionTiming)).size).toBe(1);
  }, 120000);

  it('produces a byte-identical ledger however verbosity and capture are combined', async () => {
    const ledgers: string[] = [];
    for (const verbosity of ['quiet', 'diagnostic']) {
      for (const capture of ['minimal', 'diagnostic']) {
        ledgers.push(await ledgerFor(['--verbosity', verbosity, '--capture', capture]));
      }
    }
    expect(new Set(ledgers.map(withoutExecutionTiming)).size).toBe(1);
  }, 120000);

  it('elides only what execution measures, so the comparison stays a real one', async () => {
    const ledger = await ledgerFor(['--verbosity', 'normal']);
    const normalized = withoutExecutionTiming(ledger);

    // The agent step's answer, its content address, and every field of the
    // composed context survive normalization untouched.
    expect(normalized).toContain('"kind":"agent-answer"');
    expect(normalized).toContain(`"cited_assertions":["${TEST_NAME}"]`);
    expect(normalized).toContain('"model_id":"recorded.no-model-invoked"');
    expect(/"kind":"agent-answer","bytes":\d+/.test(normalized)).toBe(true);
    expect(/"digest":"sha256:[0-9a-f]{64}"/.test(normalized)).toBe(true);
    // Only the measured fields became placeholders.
    expect(normalized).not.toContain('"duration_ms":<measured>');
    expect(normalized).toContain('"duration_ms":"<measured>"');
  }, 120000);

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
  const holder = async (command: string, pid = process.pid) =>
    JSON.stringify({
      pid,
      startedAt: '2026-07-22T09:00:00.000Z',
      command,
      host: (await import('node:os')).hostname(),
    });

  it('refuses a second writer with exit code 3', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    await writeFile(
      join(root, '.continuity', 'lock', 'writer'),
      await holder('continuity.run.start'),
      'utf8',
    );

    expect(await cli(['signal', 'submit', '-'])).toBe(3);
    expect(stderr()).toContain('has held this project since');
  });

  /**
   * The one transitional edge C3 creates (ADR-0030 D-B). Before increment 22 the
   * writer lock **was** the file `.continuity/lock`, so a pre-C3 process that
   * crashed can have left one exactly where the directory now belongs. It is a
   * lock, so it is judged by the lock's own rule rather than surfacing as a
   * filesystem error.
   */
  it('refuses a live pre-C3 lock file left where the lock directory belongs', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    await rm(join(root, '.continuity', 'lock'), { recursive: true, force: true });
    await writeFile(
      join(root, '.continuity', 'lock'),
      await holder('continuity.run.start'),
      'utf8',
    );

    expect(await cli(['signal', 'submit', '-'])).toBe(3);
    expect(stderr()).toContain('has held this project since');
  });

  it('reclaims a stale pre-C3 lock file, loudly, and carries on', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    await rm(join(root, '.continuity', 'lock'), { recursive: true, force: true });
    // A pid this machine cannot be running: the holder is gone.
    await writeFile(
      join(root, '.continuity', 'lock'),
      await holder('continuity.run.start', 2147483646),
      'utf8',
    );

    expect(await cli(['signal', 'submit', '-'])).toBe(0);
    expect(stderr()).toContain('Taking over a stale lock');
    expect(await readdir(join(root, '.continuity', 'lock'))).toEqual([]);
  });
});

describe('scenario C and D: the first agent step, through the public surface', () => {
  it('records the model, verifies a grounded answer, and names the replay in words', async () => {
    await recordAnswer(root, [TEST_NAME, 'orders outbox rejects an unknown message']);
    const { caseId } = await walkToAcceptedAgentCase('c');

    const code = await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      AGENT_PROCEDURE,
      '--verbosity',
      'detailed',
    ]);

    expect(code).toBe(0);
    // The reader is told which model answered and that none was called, in words.
    expect(stdout()).toContain('recorded.no-model-invoked');
    expect(stdout()).toContain('No model was invoked');
    expect(stdout()).toContain('.continuity/recorded-answers.json');
    expect(stdout()).toContain('✓');
  }, 30000);

  it('blocks the Case when a returned string is not in the report', async () => {
    await recordAnswer(root, [TEST_NAME, 'orders outbox retries a failed dispatch']);
    const { caseId } = await walkToAcceptedAgentCase('d');

    const code = await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      AGENT_PROCEDURE,
      '--format',
      'json',
    ]);

    expect(code).toBe(1);
    const result = JSON.parse(stdout());
    expect(result.verification).toBe('failed');
    expect(result.checks[0]).toMatchObject({
      status: 'failed',
      reason_code: 'citation-ungrounded',
    });
    // Everything mechanical succeeded; the Case still did not complete.
    const agentStep = result.steps.find(
      (step: { executor: string }) => step.executor === 'inference',
    );
    expect(agentStep.status).toBe('passed');
    expect(agentStep.execution.model_id).toBe('recorded.no-model-invoked');
  }, 30000);

  it('fails the Run closed when no answer is recorded, rather than improvising one', async () => {
    const { caseId } = await walkToAcceptedAgentCase('missing');

    const code = await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      AGENT_PROCEDURE,
      '--format',
      'json',
    ]);

    expect(code).toBe(1);
    expect(JSON.parse(stdout()).execution).toBe('failed');
    const events = ledgerEvents(
      await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8'),
    );
    expect(events.find((event) => event.type === 'run.failed').data.reason_code).toBe(
      'agent-unavailable',
    );
    expect(
      events.some(
        (event) => event.type === 'run.step.completed' && event.data.executor === 'inference',
      ),
    ).toBe(false);
  }, 30000);

  it('emits the execution in an explanation that still satisfies the unchanged contract', async () => {
    await recordAnswer(root, [TEST_NAME]);
    const { caseId } = await walkToAcceptedAgentCase('inspect-agent');
    await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      AGENT_PROCEDURE,
      '--format',
      'json',
    ]);
    const runId = JSON.parse(stdout()).run.run_id as string;

    await cli(['inspect', 'run', runId]);
    const explanation = JSON.parse(stdout());
    expect(validateRecord('run-explanation.schema.json', explanation)).toEqual({ valid: true });

    const agentStep = explanation.steps.find(
      (step: { executor: string }) => step.executor === 'inference',
    );
    expect(agentStep.execution.model.label).toBe('Recorded answer — no model was invoked');
    expect(agentStep.execution.composed_context.packs).toEqual([]);
    expect(agentStep.execution.composed_context.est_tokens).toBeGreaterThan(0);
    expect(agentStep.execution.redaction.contains_model_reasoning).toBe(false);
    expect(stdout()).not.toContain(root);
  }, 30000);

  it('lists the Procedures, the Check, and the answer channels in --help', async () => {
    await cli(['--help']);
    expect(stdout()).toContain(AGENT_PROCEDURE);
    expect(stdout()).toContain('official.name-verifying-tests@1.1.0');
    expect(stdout()).toContain(GROUNDING_CHECK);
    expect(stdout()).toContain('never inferred');
    expect(stdout()).toContain('reported by that agent, not verified');
    expect(stdout()).toContain('nothing falls back');
  });

  /**
   * **`C12`'s first proof** (ADR-0051 D-E), and the disagreement this repository
   * ran on itself.
   *
   * `--help` is the third list of product-owned Checks, hand-written beside the
   * two registries and related to neither.
   * `official.change-matches-declared-scope` shipped in runtime increment 27 and
   * never reached it, so the page told a reader this build evaluates three
   * Checks while it evaluates four — for four increments, with nothing anywhere
   * noticing.
   *
   * The prose stays hand-written on purpose: a definition's `title` is a label
   * and its `description` is a paragraph, and rendering the page from either
   * would make it worse. What is single-sourced is the **identity set**, and
   * this is the relation that keeps it that way — `C02`'s pattern for the
   * credential list, one noun over.
   */
  it('names in --help exactly the Checks this build ships, and no others', async () => {
    await cli(['--help']);
    const page = stdout();
    const shipped = new OfficialDefinitionSource({
      sha256: (input) => `sha256:${createHash('sha256').update(input).digest('hex')}`,
    })
      .catalogue()
      .checks.map((entry) => entry.split('@')[0] ?? '');

    expect(shipped.length).toBeGreaterThan(0);
    for (const checkId of shipped) {
      expect(page, `--help does not name ${checkId}, which this build ships`).toContain(checkId);
    }

    // And nothing the build does not ship: a page naming a retired Check would
    // be as wrong as one missing a current Check, in the other direction.
    for (const named of page.match(/official\.[a-z0-9-]+/g) ?? []) {
      if (named.startsWith('official.name-verifying-tests')) continue;
      if (named.startsWith('official.verify-declared-test')) continue;
      expect(shipped, `--help names ${named}, which this build does not ship`).toContain(named);
    }
  });
});

describe('the inference surface: brief, submit, and the Run that consumes it', () => {
  const EXTERNAL_PROCEDURE = 'official.name-verifying-tests@1.1.0';
  const SECOND_TEST = 'orders outbox rejects an unknown message';

  async function submitAnswer(caseId: string, citations: string[], extra: string[] = []) {
    return cli([
      'agent',
      'submit',
      '--case',
      caseId,
      '--procedure',
      EXTERNAL_PROCEDURE,
      '--reported-model',
      'claude-fable-5',
      ...citations.flatMap((citation) => ['--cite', citation]),
      ...extra,
      '--actor',
      'agent:claude-code',
      '--format',
      'json',
    ]);
  }

  it('signposts the old command name rather than failing as unknown', async () => {
    // The rename resolves a collision the Brief created: `brief` now names the
    // digest-pinned Markdown a delegated worker is given, so the read-only
    // rendering of a pending `inference` step could not keep the word
    // (ADR-0025 D-B). No committed record pins a command name, so there is no
    // alias — only a message that says where the command went.
    const code = await cli(['agent', 'brief', 'case-0123456789ab', '--procedure', AGENT_PROCEDURE]);
    expect(code).toBe(2);
    expect(stderr()).toContain('is now `continuity inference brief`');
  });

  it('briefs the pending step with the objective, the advisory request, and how to submit', async () => {
    const { caseId } = await walkToAcceptedAgentCase('brief');
    const code = await cli(['inference', 'brief', caseId, '--procedure', EXTERNAL_PROCEDURE]);

    expect(code).toBe(0);
    expect(stdout()).toContain(AGENT_OBJECTIVE);
    expect(stdout()).toContain('external.agent-supplied');
    expect(stdout()).toContain('channel: agent-submission');
    expect(stdout()).toContain('anthropic.claude-haiku-4-5 @ low — advisory');
    expect(stdout()).toContain('continuity agent submit');
    expect(stdout()).toContain('npm run --silent test');
    expect(stdout()).toContain('blocking answer');
  });

  it('submits a Case-bound answer with provenance, and never overwrites silently', async () => {
    const { caseId } = await walkToAcceptedAgentCase('submit');
    expect(await submitAnswer(caseId, [TEST_NAME])).toBe(0);

    const written = JSON.parse(
      await readFile(join(root, '.continuity', 'recorded-answers.json'), 'utf8'),
    );
    expect(validateRecord('recorded-answers.schema.json', written)).toEqual({ valid: true });
    expect(written.submissions[caseId][AGENT_OBJECTIVE]).toMatchObject({
      answer: { cited_assertions: [TEST_NAME] },
      provenance: {
        submitted_by: 'agent:claude-code',
        reported_model_id: 'claude-fable-5',
      },
    });

    expect(await submitAnswer(caseId, [TEST_NAME, SECOND_TEST])).toBe(2);
    expect(stderr()).toContain('never silent');

    expect(await submitAnswer(caseId, [TEST_NAME, SECOND_TEST], ['--overwrite'])).toBe(0);
    const replaced = JSON.parse(
      await readFile(join(root, '.continuity', 'recorded-answers.json'), 'utf8'),
    );
    expect(replaced.submissions[caseId][AGENT_OBJECTIVE].answer.cited_assertions).toEqual([
      TEST_NAME,
      SECOND_TEST,
    ]);
  });

  it('runs the Procedure, replays the submission for this Case only, and labels provenance', async () => {
    const { caseId } = await walkToAcceptedAgentCase('external-run');
    await submitAnswer(caseId, [TEST_NAME, SECOND_TEST]);

    const code = await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      EXTERNAL_PROCEDURE,
      '--format',
      'json',
    ]);
    expect(code).toBe(0);
    const result = JSON.parse(stdout());
    expect(result.verification).toBe('passed');
    const agentStep = result.steps.find(
      (step: { executor: string }) => step.executor === 'inference',
    );
    expect(agentStep.execution.model_id).toBe('external.agent-supplied');
    expect(agentStep.execution.provenance).toMatchObject({
      submitted_by: 'agent:claude-code',
      reported_model_id: 'claude-fable-5',
    });
    expect(agentStep.execution.requested).toEqual({
      catalog_id: 'anthropic.claude-haiku-4-5',
      effort: 'low',
    });

    // Provenance display lives on `inspect case`, which reads the ledger and
    // carries its labels with it, and the explanation still says nothing about
    // it. The version literal moved to 0.6.0 in `C11`, to 0.7.0 in increment 34
    // (the candidate identity on the delegation details, ADR-0057 D-D) and to
    // 0.8.0 in increment 35 (what a worker binding asked for, ADR-0058 D-I) —
    // none of the three has anything to do with an answer's provenance. What
    // this pins is unchanged.
    await cli(['inspect', 'run', result.run.run_id]);
    const explanation = JSON.parse(stdout());
    expect(explanation.schema_version).toBe('0.8.0');
    expect(JSON.stringify(explanation.steps)).not.toContain('provenance');
    // And the wire form is `snake_case`, as every exchanged record is: one
    // conversion, at the CLI's own edge (ADR-0050 D-E).
    expect(Object.keys(explanation).every((key) => !/[A-Z]/.test(key))).toBe(true);

    await cli(['inspect', 'case', caseId]);
    const inspected = JSON.parse(stdout());
    expect(inspected.agent_answers).toHaveLength(1);
    expect(inspected.agent_answers[0].answered_by.id).toBe('external.agent-supplied');
    expect(inspected.agent_answers[0].provenance.reported_model_id).toBe('claude-fable-5');
    expect(inspected.agent_answers[0].provenance.reported_model_note).toContain('not verified');
    expect(inspected.agent_answers[0].requested.note).toContain('Advisory');
  }, 30000);

  it('fails the Run closed when the submission is bound to a different Case', async () => {
    const { caseId } = await walkToAcceptedAgentCase('foreign');
    // A submission exists, but for a Case id that is not this one.
    await mkdir(join(root, '.continuity'), { recursive: true });
    await writeFile(
      join(root, '.continuity', 'recorded-answers.json'),
      JSON.stringify(
        {
          schema_version: '0.2.0',
          answers: { [AGENT_OBJECTIVE]: { cited_assertions: [TEST_NAME] } },
          submissions: {
            'case-ffffffffffff': {
              [AGENT_OBJECTIVE]: {
                answer: { cited_assertions: [TEST_NAME] },
                provenance: {
                  submitted_by: 'agent:someone-else',
                  reported_model_id: 'claude-fable-5',
                  submitted_at: '2026-07-23T10:00:00.000Z',
                },
              },
            },
          },
        },
        null,
        2,
      ),
      'utf8',
    );

    const code = await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      EXTERNAL_PROCEDURE,
      '--format',
      'json',
    ]);
    // The objective-keyed answer for the recorded channel is not consulted,
    // and the foreign Case's submission never serves this one.
    expect(code).toBe(1);
    const result = JSON.parse(stdout());
    expect(result.execution).toBe('failed');
    expect(result.summary).toContain('no submission for this Case');
  }, 30000);
});

/**
 * The consumer's own Procedure, through the public surface. A definition file
 * has no authority by presence, so every test here goes through
 * `continuity procedure accept` — or deliberately does not, to prove the
 * refusal.
 */
describe('continuity brief accept: the ninth noun, through the public surface', () => {
  const BRIEF_ID = 'project.fix-the-level1-suite';
  const BRIEF_PATH = `.continuity/briefs/${BRIEF_ID}.1.0.0.brief.md`;
  const BRIEF =
    '# Make the declared suite pass\n\nOne assertion is false. Fix the source, not the test.\n';

  async function writeBrief(text = BRIEF, path = BRIEF_PATH) {
    const file = join(root, path);
    await mkdir(join(file, '..'), { recursive: true });
    await writeFile(file, text, 'utf8');
    return path;
  }

  it('accepts a committed Brief, records the Decision and the event, and writes no file', async () => {
    await walkToAcceptedCase('brief-accept');
    await writeBrief();
    const before = await readdir(join(root, '.continuity'));

    const code = await cli([
      'brief',
      'accept',
      BRIEF_PATH,
      '--reason',
      'reviewed-and-accepted',
      '--format',
      'json',
    ]);
    expect(code, stderr()).toBe(0);
    const accepted = JSON.parse(stdout());
    expect(accepted.brief_id).toBe(BRIEF_ID);
    expect(accepted.version).toBe('1.0.0');
    expect(accepted.provenance).toBe('project');
    expect(accepted.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(accepted.bytes).toBe(Buffer.byteLength(BRIEF, 'utf8'));
    expect(accepted.decision.kind).toBe('brief-acceptance');

    // Acceptance writes the ledger and nothing else: the Brief is the
    // consumer's file, and Continuity never writes one.
    const ledger = await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
    const event = ledgerEvents(ledger).find((entry) => entry.type === 'brief.accepted');
    expect(event?.data).toMatchObject({
      brief_id: BRIEF_ID,
      version: '1.0.0',
      provenance: 'project',
      brief_digest: accepted.digest,
    });
    expect(await readFile(join(root, BRIEF_PATH), 'utf8')).toBe(BRIEF);
    expect((await readdir(join(root, '.continuity'))).sort()).toEqual(
      [...new Set([...before, 'briefs'])].sort(),
    );
  });

  it('refuses a Brief offered from anywhere but the path its name implies', async () => {
    await walkToAcceptedCase('brief-misplaced');
    await writeBrief(BRIEF, `docs/${BRIEF_ID}.1.0.0.brief.md`);
    const code = await cli([
      'brief',
      'accept',
      `docs/${BRIEF_ID}.1.0.0.brief.md`,
      '--reason',
      'reviewed-and-accepted',
    ]);
    expect(code).toBe(2);
    expect(stderr()).toContain('is loaded from the path its own id and version imply');
    expect(stderr()).toContain('never writes a Brief on your behalf');
  });

  it('refuses a file whose name declares no Brief identity', async () => {
    await walkToAcceptedCase('brief-unnamed');
    await mkdir(join(root, '.continuity', 'briefs'), { recursive: true });
    await writeFile(join(root, '.continuity', 'briefs', 'notes.md'), BRIEF, 'utf8');
    const code = await cli([
      'brief',
      'accept',
      '.continuity/briefs/notes.md',
      '--reason',
      'reviewed-and-accepted',
    ]);
    expect(code).toBe(2);
    expect(stderr()).toContain('declares its own id and version in its file name');
  });

  it('refuses an id in the reserved product namespace', async () => {
    await walkToAcceptedCase('brief-namespace');
    await writeBrief(BRIEF, '.continuity/briefs/official.impostor.1.0.0.brief.md');
    const code = await cli([
      'brief',
      'accept',
      '.continuity/briefs/official.impostor.1.0.0.brief.md',
      '--reason',
      'reviewed-and-accepted',
    ]);
    expect(code).toBe(2);
    expect(stderr()).toContain('must begin with "project."');
  });
});

describe('a project Procedure is accepted, pinned, and only then loads', () => {
  const PROJECT_ID = 'project.name-verifying-tests';
  const PROJECT_REF = `${PROJECT_ID}@1.0.0`;
  const PROJECT_PATH = `.continuity/procedures/${PROJECT_ID}.1.0.0.procedure.json`;

  const definition = (overrides: Record<string, unknown> = {}) => ({
    schema_version: '0.3.0',
    procedure_id: PROJECT_ID,
    version: '1.0.0',
    title: 'Name the declared tests that stand behind the intended outcome',
    provenance: 'project',
    mutating: false,
    steps: [
      {
        step_id: 'run-declared-test',
        title: 'Run the declared test command',
        executor: 'command',
        command_ref: 'test',
      },
      {
        step_id: 'name-verifying-tests',
        title: 'Name the assertions that bear on the intended outcome',
        executor: 'inference',
        objective: AGENT_OBJECTIVE,
        model: { catalog_id: 'recorded.no-model-invoked', effort: 'low' },
        justification: 'Quoting names out of a bounded report needs the cheapest model.',
        answer_ref: 'cited-assertions',
        evidence_ref: 'preceding-command-stdout',
      },
      {
        step_id: 'evaluate-citations',
        title: 'Evaluate the grounding Check',
        executor: 'check',
        check_id: 'official.citations-are-grounded',
        check_version: '1.0.0',
      },
    ],
    ...overrides,
  });

  /** Write a candidate definition where its own id and version say it belongs. */
  async function writeDefinition(document: Record<string, unknown>, path = PROJECT_PATH) {
    const file = join(root, path);
    await mkdir(join(file, '..'), { recursive: true });
    await writeFile(file, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
    return path;
  }

  it('refuses to run a definition that was never accepted', async () => {
    const { caseId } = await walkToAcceptedAgentCase('unaccepted');
    await writeDefinition(definition());
    const code = await cli(['run', 'start', '--case', caseId, '--procedure', PROJECT_REF]);
    expect(code).toBe(2);
    expect(stderr()).toContain('has not been accepted');
    expect(stderr()).toContain('no authority by presence');
  });

  it('accepts, records the Decision and the event, and then runs green', async () => {
    const { caseId } = await walkToAcceptedAgentCase('accepted');
    await recordAnswer(root, [TEST_NAME, 'orders outbox rejects an unknown message']);
    await writeDefinition(definition());

    const acceptCode = await cli([
      'procedure',
      'accept',
      PROJECT_PATH,
      '--reason',
      'reviewed-and-accepted',
      '--format',
      'json',
    ]);
    expect(acceptCode, stderr()).toBe(0);
    const accepted = JSON.parse(stdout());
    expect(accepted.procedure_id).toBe(PROJECT_ID);
    expect(accepted.provenance).toBe('project');
    expect(accepted.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(accepted.decision.kind).toBe('procedure-acceptance');
    expect(accepted.already_accepted).toBe(false);

    // Acceptance writes the ledger and nothing else: the definition file is
    // the consumer's, and Continuity never touches it.
    const ledger = await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
    const events = ledgerEvents(ledger);
    const event = events.find((entry) => entry.type === 'procedure.accepted');
    expect(event?.data).toMatchObject({
      procedure_id: PROJECT_ID,
      version: '1.0.0',
      provenance: 'project',
      procedure_digest: accepted.digest,
      decision_id: accepted.decision.decision_id,
    });
    expect(await readFile(join(root, PROJECT_PATH), 'utf8')).toContain('"provenance": "project"');

    const runCode = await cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      PROJECT_REF,
      '--format',
      'json',
    ]);
    expect(runCode, stderr()).toBe(0);
    const result = JSON.parse(stdout());
    expect(result.verification).toBe('passed');
    expect(result.run.procedure_id).toBe(PROJECT_ID);
    expect(result.run.procedure_digest).toBe(accepted.digest);

    // `inspect case` names where the Procedure came from and when a human said so.
    await cli(['inspect', 'case', caseId]);
    const inspected = JSON.parse(stdout());
    expect(inspected.procedures).toHaveLength(1);
    expect(inspected.procedures[0]).toMatchObject({
      id: PROJECT_ID,
      provenance: 'project',
      accepted_at: accepted.accepted_at,
      acceptance_decision_id: accepted.decision.decision_id,
    });
  }, 30000);

  it('re-accepting identical bytes is a friendly no-op, and a changed one is refused', async () => {
    await walkToAcceptedAgentCase('reaccept');
    await writeDefinition(definition());
    await cli(['procedure', 'accept', PROJECT_PATH, '--reason', 'reviewed-and-accepted']);

    const again = await cli([
      'procedure',
      'accept',
      PROJECT_PATH,
      '--reason',
      'reviewed-and-accepted',
      '--format',
      'json',
    ]);
    expect(again, stderr()).toBe(0);
    expect(JSON.parse(stdout()).already_accepted).toBe(true);

    await writeDefinition(definition({ title: 'A title nobody reviewed' }));
    const changed = await cli([
      'procedure',
      'accept',
      PROJECT_PATH,
      '--reason',
      'reviewed-and-accepted',
    ]);
    // A refused acceptance is a usage outcome: nothing was recorded, and the
    // consumer's next move is to publish a new version or restore the bytes.
    expect(changed).toBe(2);
    expect(stderr()).toContain('changed definition is a new version, never a rewrite');
  }, 30000);

  it('stops loading when the accepted file is edited, and names the drift', async () => {
    const { caseId } = await walkToAcceptedAgentCase('drift');
    await recordAnswer(root, [TEST_NAME]);
    await writeDefinition(definition());
    await cli(['procedure', 'accept', PROJECT_PATH, '--reason', 'reviewed-and-accepted']);

    await writeDefinition(definition({ title: 'Edited after review' }));
    const code = await cli(['run', 'start', '--case', caseId, '--procedure', PROJECT_REF]);
    expect(code).toBe(2);
    expect(stderr()).toContain('has changed since it was accepted');
  }, 30000);

  /**
   * `mutating` is a derived fact rather than a claim (ADR-0029 D-J): true if and
   * only if the Procedure has a publish step. A flag claiming a mutation the
   * Procedure cannot perform is refused at acceptance, exactly as before — what
   * changed is the reason, and that there is now one shape it can be true for.
   */
  it('refuses a mutating definition with no publish step, at acceptance time', async () => {
    await walkToAcceptedAgentCase('mutating');
    await writeDefinition(definition({ mutating: true }));
    const code = await cli([
      'procedure',
      'accept',
      PROJECT_PATH,
      '--reason',
      'reviewed-and-accepted',
    ]);
    expect(code).toBe(2);
    expect(stderr()).toContain('"mutating": true and has no publish step');
    // Nothing was recorded: a refused acceptance leaves the ledger alone.
    const ledger = await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
    expect(ledger).not.toContain('procedure.accepted');
  });

  it('refuses an id outside the project namespace', async () => {
    await walkToAcceptedAgentCase('namespace');
    const path = await writeDefinition(
      definition({ procedure_id: 'official.name-verifying-tests' }),
      '.continuity/procedures/official.name-verifying-tests.1.0.0.procedure.json',
    );
    const code = await cli(['procedure', 'accept', path, '--reason', 'reviewed-and-accepted']);
    expect(code).toBe(2);
    expect(stderr()).toContain('must begin with "project."');
  });

  it('refuses a model the shipped catalog does not list', async () => {
    await walkToAcceptedAgentCase('catalog');
    await writeDefinition(
      definition({
        steps: definition().steps.map((step) =>
          step.executor === 'inference'
            ? { ...step, model: { catalog_id: 'vendor.imaginary', effort: 'low' } }
            : step,
        ),
      }),
    );
    const code = await cli([
      'procedure',
      'accept',
      PROJECT_PATH,
      '--reason',
      'reviewed-and-accepted',
    ]);
    expect(code).toBe(2);
    expect(stderr()).toContain('Model Catalog does not list');
  });

  it('refuses a definition offered from anywhere but the path its identity implies', async () => {
    await walkToAcceptedAgentCase('misplaced');
    await writeFile(
      join(root, 'somewhere-else.procedure.json'),
      `${JSON.stringify(definition(), null, 2)}\n`,
      'utf8',
    );
    const code = await cli([
      'procedure',
      'accept',
      'somewhere-else.procedure.json',
      '--reason',
      'reviewed-and-accepted',
    ]);
    expect(code).toBe(2);
    expect(stderr()).toContain('belongs at');
    expect(stderr()).toContain('never writes a definition file on your behalf');
  });
});

/**
 * `continuity poll`, at the surface (ADR-0028 D-I, D-J). Every refusal here is
 * reachable without a tracker of any kind, because each one fires **before** a
 * request is built. The path that actually reads a tracker is proven against a
 * real loopback fixture in the consumer chain, not here.
 */
describe('the front door refuses before it reads', () => {
  /** No credential in this process's environment, whatever the machine carries. */
  const noCredential = {
    env: { ...process.env, CONTINUITY_GITHUB_TOKEN: '', GITHUB_TOKEN: '' },
  };

  it('names the command in the help text, with the token and the least privilege', async () => {
    await cli(['--help']);
    expect(stdout()).toContain('continuity poll <owner>/<repo>');
    expect(stdout()).toContain('CONTINUITY_GITHUB_TOKEN');
    expect(stdout()).toContain('Issues: read');
    expect(stdout()).toContain('it opens,');
  });

  it('refuses without an accepted Profile', async () => {
    const code = await cli(['poll', 'octo/tiny-orders'], noCredential);
    expect(code).toBe(2);
    expect(stderr()).toContain('no reviewed Project Profile');
  });

  it('refuses a container that is not <owner>/<repo>', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const code = await cli(['poll', 'octo'], noCredential);
    expect(code).toBe(2);
    expect(stderr()).toContain('is not a repository');
    expect(stderr()).toContain('Nothing was read');
  });

  it('refuses a second container, rather than quietly reading one of them', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const code = await cli(['poll', 'octo/one', 'octo/two'], noCredential);
    expect(code).toBe(2);
    expect(stderr()).toContain('A poll reads one container');
  });

  it('refuses with no credential, naming both variables and the least privilege', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const code = await cli(['poll', 'octo/tiny-orders'], noCredential);
    expect(code).toBe(2);
    expect(stderr()).toContain('CONTINUITY_GITHUB_TOKEN');
    expect(stderr()).toContain('GITHUB_TOKEN');
    expect(stderr()).toContain('Issues: read');
    expect(stderr()).toContain('Continuity stores no credential');
    // Fails closed: no ledger event, and no `.continuity/` change beyond
    // whatever onboarding already wrote.
    const ledger = await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
    expect(ledgerEvents(ledger).some((event) => String(event.type).startsWith('signal'))).toBe(
      false,
    );
  });

  it('refuses an API base that is neither https nor loopback http', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const code = await cli(['poll', 'octo/tiny-orders'], {
      env: {
        ...process.env,
        CONTINUITY_GITHUB_TOKEN: 'not-a-real-token',
        CONTINUITY_GITHUB_API_BASE: 'http://tracker.example.invalid',
      },
    });
    expect(code).toBe(2);
    expect(stderr()).toContain('CONTINUITY_GITHUB_API_BASE');
    expect(stderr()).toContain('https://');
    expect(stderr()).toContain('Nothing was read');
  });
});

/**
 * The resident form (ADR-0057 D-A): `--every <seconds>` fires the same poll in
 * the foreground once per interval, each firing printing its own outcome under
 * the same exit contract, until the person stops the process. The loop's
 * mechanics are proven here without a tracker — every firing below refuses
 * before a request is built, which is exactly the honest case the loop must
 * survive without a counter or an escalation. The path that reads a real
 * loopback tracker across firings is the consumer chain's (scenario g).
 */
describe('poll --every: the resident process, foreground only', () => {
  /** No credential in this process's environment, whatever the machine carries. */
  const noCredential = {
    env: { ...process.env, CONTINUITY_GITHUB_TOKEN: '', GITHUB_TOKEN: '' },
  };

  /**
   * A resident run the test stops after `waits` intervals have been waited
   * out. The interrupt resolves inside the wait, exactly where a person's
   * Ctrl-C lands while the process sleeps.
   */
  function stopAfter(waits: number): Partial<CliDependencies> {
    let release!: () => void;
    const interrupted = new Promise<void>((resolve) => {
      release = resolve;
    });
    let waited = 0;
    return {
      awaitInterrupt: () => interrupted,
      waitBetweenFirings: async (_ms: number, until: Promise<void>) => {
        waited += 1;
        if (waited >= waits) {
          release();
          await until;
        }
      },
    };
  }

  it('names the flag in the help text, with the floor and the foreground promise', async () => {
    await cli(['--help']);
    expect(stdout()).toContain('--every <seconds>');
    expect(stdout()).toContain('at least 5 seconds');
    expect(stdout()).toContain('FOREGROUND');
  });

  it('refuses an interval that is not a whole number of seconds', async () => {
    const code = await cli(['poll', 'octo/tiny-orders', '--every', 'soon'], noCredential);
    expect(code).toBe(2);
    expect(stderr()).toContain('--every');
    expect(stderr()).toContain('whole number of seconds');
  });

  it('refuses an interval below the floor, naming it', async () => {
    const code = await cli(['poll', 'octo/tiny-orders', '--every', '4'], noCredential);
    expect(code).toBe(2);
    expect(stderr()).toContain('at least 5');
  });

  it('refuses --format json beside it, because they are two different acts', async () => {
    const code = await cli(
      ['poll', 'octo/tiny-orders', '--every', '5', '--format', 'json'],
      noCredential,
    );
    expect(code).toBe(2);
    expect(stderr()).toContain('--format json');
    expect(stderr()).toContain('--every');
  });

  it('fires per interval, prints each outcome, survives a failing firing, and exits 0 when stopped', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const code = await cli(['poll', 'octo/tiny-orders', '--every', '5'], {
      ...noCredential,
      ...stopAfter(2),
    });
    expect(code).toBe(0);
    // Two firings, each refusing exactly as a single poll would. The loop does
    // not stop on a failing firing, and there is no counter and no escalation:
    // the next fires on schedule.
    expect((stderr().match(/CONTINUITY_GITHUB_TOKEN/g) ?? []).length).toBeGreaterThanOrEqual(2);
    // Each firing's closing line names the code the same poll would have
    // exited with alone — the same exit contract, read off a line instead.
    expect(stdout()).toContain('firing 1 ended with exit code 2');
    expect(stdout()).toContain('firing 2 ended with exit code 2');
    // Stopping is the person's, and the closing line says what a stopped
    // schedule leaves behind: nothing.
    expect(stdout()).toContain('Stopped after 2 firings');
    expect(stdout()).toContain('Nothing is scheduled anywhere');
    // The failing firings recorded nothing.
    const ledger = await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
    expect(ledgerEvents(ledger).some((event) => String(event.type).startsWith('signal'))).toBe(
      false,
    );
  });

  it('the banner states the interval and that nothing detaches or is installed', async () => {
    await cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const code = await cli(['poll', 'octo/tiny-orders', '--every', '300'], {
      ...noCredential,
      ...stopAfter(1),
    });
    expect(code).toBe(0);
    expect(stdout()).toContain('every 300 s');
    expect(stdout()).toContain('Nothing detaches, nothing is installed');
    expect(stdout()).toContain('Stopped after 1 firing.');
  });
});

/**
 * The grant, through the public surface (ADR-0029 D-B). It is a second entry in
 * the Decision's existing `scope`, it names a container resolved from the
 * repository's own remote, and it enters only when a human types the flag.
 */
describe('case accept --may-publish: the authority, in the Decision that already exists', () => {
  const git = async (...args: string[]) => {
    const { spawnSync } = await import('node:child_process');
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
    if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`);
  };

  it('names the flag in the help text, with what it grants and what it refuses', async () => {
    await cli(['--help']);
    expect(stdout()).toContain('[--may-publish]');
    expect(stdout()).toContain('it may not merge');
    expect(stdout()).toContain('never typed, never inferred, never a default');
  });

  it('records no grant when the flag is absent', async () => {
    const { caseId } = await walkToAcceptedCase('grantless');
    await cli(['inspect', 'case', caseId]);
    const inspected = JSON.parse(stdout()) as { publish_grant: unknown };
    expect(inspected.publish_grant).toBeNull();
  });

  it('refuses a grant in a repository with no origin, and records nothing', async () => {
    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--idempotency-key',
      'n-1',
    ]);
    await cli(['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'n-2']);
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
      'n-3',
    ]);
    const caseId = JSON.parse(stdout()).case.case_id as string;

    const before = ledgerEvents(
      await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8'),
    ).length;
    const code = await cli([
      'case',
      'accept',
      caseId,
      '--reason',
      'outcome-agreed',
      '--may-publish',
      '--idempotency-key',
      'n-4',
    ]);
    expect(code).toBe(2);
    expect(stderr()).toContain('no `origin` remote');
    const after = ledgerEvents(
      await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8'),
    );
    expect(after.length).toBe(before);
    expect(after.some((event) => String(event.type) === 'case.accepted')).toBe(false);
  });

  it('resolves the container from the remote, and says in words what it permits', async () => {
    await git('init', '--initial-branch=main');
    await git('remote', 'add', 'origin', 'https://github.com/octo/tiny-orders.git');
    await git(
      '-c',
      'user.email=a@b.invalid',
      '-c',
      'user.name=Test',
      'commit',
      '--allow-empty',
      '-m',
      'first',
    );

    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--idempotency-key',
      'g-1',
    ]);
    await cli(['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'g-2']);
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
      'g-3',
    ]);
    const caseId = JSON.parse(stdout()).case.case_id as string;

    const code = await cli([
      'case',
      'accept',
      caseId,
      '--reason',
      'outcome-agreed',
      '--may-publish',
      '--idempotency-key',
      'g-4',
    ]);
    expect(code).toBe(0);
    expect(stdout()).toContain(
      'A Run of this Case may publish a candidate branch to github.com/octo/tiny-orders and open ' +
        'a pull request there; it may not merge.',
    );
    // The bound, said where it is granted (ADR-0030 D-H): one human act, one
    // published candidate, however often a timer fires the line.
    expect(stdout()).toContain('This permission authorises ONE published candidate');
    expect(stdout()).toContain('Continuity cannot see what your credential can do');

    // The array is what binds; the sentence is for the human.
    await cli(['inspect', 'case', caseId]);
    const inspected = JSON.parse(stdout()) as {
      publish_grant: {
        container: string;
        scope_entry: string;
        permits: string;
        standing: string;
        spent_by_run_id: string | null;
      } | null;
    };
    expect(inspected.publish_grant).toMatchObject({
      container: 'octo/tiny-orders',
      scope_entry: 'publish:github:octo/tiny-orders',
      spent_by_run_id: null,
    });
    expect(inspected.publish_grant?.permits).toContain('it may not merge');
    expect(inspected.publish_grant?.standing).toContain('ONE published candidate');
  });

  it('withdraws the grant by accepting again, which supersedes and does not rewrite', async () => {
    await git('init', '--initial-branch=main');
    await git('remote', 'add', 'origin', 'git@github.com:octo/tiny-orders.git');
    await git(
      '-c',
      'user.email=a@b.invalid',
      '-c',
      'user.name=Test',
      'commit',
      '--allow-empty',
      '-m',
      'first',
    );

    await cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--idempotency-key',
      'w-1',
    ]);
    await cli(['signal', 'submit', '-', '--format', 'json', '--idempotency-key', 'w-2']);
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
      'w-3',
    ]);
    const caseId = JSON.parse(stdout()).case.case_id as string;

    await cli([
      'case',
      'accept',
      caseId,
      '--reason',
      'outcome-agreed',
      '--may-publish',
      '--format',
      'json',
      '--idempotency-key',
      'w-4',
    ]);
    const granted = JSON.parse(stdout()) as { decision: { decision_id: string } };

    const code = await cli([
      'case',
      'accept',
      caseId,
      '--reason',
      'scope-confirmed',
      '--format',
      'json',
      '--idempotency-key',
      'w-5',
    ]);
    expect(code).toBe(0);
    const withdrawn = JSON.parse(stdout()) as {
      decision: { decision_id: string; scope: string[] };
      supersedes_decision_id: string;
      publish_grant?: unknown;
    };
    expect(withdrawn.supersedes_decision_id).toBe(granted.decision.decision_id);
    expect(withdrawn.decision.scope).toEqual([`case:${caseId}`]);
    expect(withdrawn.publish_grant).toBeUndefined();

    // The earlier acceptance is still in the ledger, exactly as it was.
    const events = ledgerEvents(
      await readFile(join(root, '.continuity', 'ledger', 'events.jsonl'), 'utf8'),
    );
    const granting = events.find(
      (event) =>
        String(event.type) === 'decision.recorded' &&
        event.data.decision.decision_id === granted.decision.decision_id,
    );
    expect(granting.data.decision.scope).toEqual([
      `case:${caseId}`,
      'publish:github:octo/tiny-orders',
    ]);
    // What binds is the latest: `inspect case` reports no grant now.
    await cli(['inspect', 'case', caseId]);
    expect((JSON.parse(stdout()) as { publish_grant: unknown }).publish_grant).toBeNull();
  });
});
