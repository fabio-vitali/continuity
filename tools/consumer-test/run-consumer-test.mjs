#!/usr/bin/env node
// The ADR-0006 isolated consumer ladder.
//
// Pack the single publishable artefact, copy the fixture into a fresh temporary
// directory, initialize a separate Git repository there, install only the
// packed tarball, and drive the complete path through the installed
// `continuity` binary alone. Nothing in the consumer may see a workspace
// package, Nx, or a monorepo path.
//
// The headline assertion is one line of Git: after the whole path has run,
// `git status --porcelain` in the consumer lists only `.continuity/` paths.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const workspaceRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const fixtureRoot = join(workspaceRoot, 'examples', 'tiny-orders');
const appRoot = join(workspaceRoot, 'apps', 'continuity');
const KEEP = process.env['CONTINUITY_KEEP_FIXTURE'] === '1';

const TEST_NAME = 'orders outbox dispatches once';
const SIGNAL_ENVELOPE = {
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

// ------------------------------------------------------------- assertions --

let checks = 0;
const failures = [];

function check(description, condition, detail = '') {
  checks += 1;
  if (condition) {
    console.log(`  ✓ ${description}`);
    return;
  }
  failures.push(`${description}${detail ? ` — ${detail}` : ''}`);
  console.log(`  ✗ ${description}${detail ? ` — ${detail}` : ''}`);
}

// ----------------------------------------------------------------- helpers --

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    ...options,
    env: { ...process.env, ...(options.env ?? {}) },
  });
  if (result.error) throw result.error;
  return result;
}

function mustRun(command, args, options = {}) {
  const result = run(command, args, options);
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} exited ${result.status}\n${result.stdout}\n${result.stderr}`,
    );
  }
  return result;
}

function listFiles(root, prefix = '') {
  const entries = [];
  for (const entry of readdirSync(join(root, prefix), { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : 1,
  )) {
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    if (entry.isDirectory()) entries.push(...listFiles(root, relativePath));
    else entries.push(relativePath);
  }
  return entries;
}

/** A digest over the whole tree, used to prove the fixture template is never mutated. */
function digestTree(root) {
  const hash = createHash('sha256');
  for (const file of listFiles(root)) {
    hash.update(file);
    hash.update(readFileSync(join(root, file)));
  }
  return hash.digest('hex');
}

function createValidator(schemasDir) {
  const ajv = new Ajv2020({ strict: true, allErrors: true });
  addFormats(ajv);
  for (const name of readdirSync(schemasDir).filter((file) => file.endsWith('.schema.json'))) {
    ajv.addSchema(JSON.parse(readFileSync(join(schemasDir, name), 'utf8')));
  }
  return (name, value) => {
    const validate = ajv.getSchema(`https://continuity.local/schemas/${name}`);
    if (!validate) throw new Error(`The installed package ships no ${name}`);
    return validate(value) ? null : JSON.stringify(validate.errors);
  };
}

// -------------------------------------------------------------- the ladder --

function packArtifact() {
  console.log('Packing the single publishable artefact…');
  mustRun('node', [join(appRoot, 'build.mjs')], { cwd: workspaceRoot });
  const packDir = mkdtempSync(join(tmpdir(), 'continuity-pack-'));
  const packed = mustRun('npm', ['pack', '--json', '--pack-destination', packDir], {
    cwd: appRoot,
  });
  const [entry] = JSON.parse(packed.stdout);
  return { tarball: join(packDir, entry.filename), packDir, version: entry.version };
}

function prepareConsumer(scenario) {
  const consumer = mkdtempSync(join(tmpdir(), `continuity-consumer-${scenario.id}-`));
  cpSync(fixtureRoot, consumer, {
    recursive: true,
    filter: (source) => {
      const rel = relative(fixtureRoot, source);
      return !rel.startsWith('scenarios') && !rel.split(sep).includes('node_modules');
    },
  });
  if (scenario.overlay) {
    cpSync(join(fixtureRoot, 'scenarios', scenario.overlay), consumer, {
      recursive: true,
      filter: (source) => !source.endsWith('README.md'),
    });
  }
  return consumer;
}

function gitInit(consumer, message) {
  mustRun('git', ['init', '--quiet', '--initial-branch=main'], { cwd: consumer });
  mustRun('git', ['config', 'user.email', 'consumer@example.invalid'], { cwd: consumer });
  mustRun('git', ['config', 'user.name', 'Tiny Orders'], { cwd: consumer });
  commit(consumer, message);
}

function commit(consumer, message) {
  mustRun('git', ['add', '-A'], { cwd: consumer });
  mustRun('git', ['commit', '--quiet', '--no-gpg-sign', '-m', message], { cwd: consumer });
  return mustRun('git', ['rev-parse', 'HEAD'], { cwd: consumer }).stdout.trim();
}

function runScenario(scenario, tarball) {
  console.log(`\n── Scenario ${scenario.id}: ${scenario.title}`);
  const consumer = prepareConsumer(scenario);

  // The fixture is committed first, so the reported revision identifies exactly
  // what was exercised…
  gitInit(consumer, 'tiny-orders fixture');
  const fixtureRevision = mustRun('git', ['rev-parse', 'HEAD'], { cwd: consumer }).stdout.trim();

  // …then Continuity is installed and committed, so the Observe assertion
  // measures what Continuity wrote and not what npm did.
  mustRun('npm', ['install', '--no-audit', '--no-fund', '--silent', tarball], { cwd: consumer });
  commit(consumer, 'install continuity from the packed artefact');

  const bin = join(consumer, 'node_modules', '.bin', 'continuity');
  const cli = (args, options = {}) => run(bin, args, { cwd: consumer, ...options });

  const installedManifest = JSON.parse(
    readFileSync(join(consumer, 'node_modules', 'continuity', 'package.json'), 'utf8'),
  );
  const manifestText = JSON.stringify(installedManifest);
  check(
    'the installed manifest contains no `workspace:` specifier',
    !manifestText.includes('workspace:'),
  );
  check(
    'the installed manifest depends on no private package',
    !manifestText.includes('@continuity/'),
    manifestText.includes('@continuity/') ? manifestText : '',
  );
  check(
    'the installed package ships the canonical schemas as a public contract',
    readdirSync(join(consumer, 'node_modules', 'continuity', 'schemas')).length > 20,
  );

  const validate = createValidator(join(consumer, 'node_modules', 'continuity', 'schemas'));

  // 1. Onboarding: propose, review, accept.
  const proposal = cli(['init', '--format', 'json']);
  check('`continuity init` succeeds', proposal.status === 0, proposal.stderr);
  check(
    '`continuity init` proposes a schema-valid Project Profile',
    validate('profile-proposal.schema.json', JSON.parse(proposal.stdout)) === null,
  );
  check(
    '`continuity init` writes nothing',
    run('git', ['status', '--porcelain'], { cwd: consumer }).stdout.trim() === '',
  );

  const accepted = cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
  check('`continuity init --accept` succeeds', accepted.status === 0, accepted.stderr);

  // 2. A Signal proposes attention.
  const submitted = cli(['signal', 'submit', '-', '--format', 'json'], {
    input: JSON.stringify(SIGNAL_ENVELOPE),
  });
  check(
    '`continuity signal submit` accepts the envelope',
    submitted.status === 0,
    submitted.stderr,
  );
  const signalId = JSON.parse(submitted.stdout).signal.signal_id;

  // 3. A human authors the Case and its completion condition.
  const opened = cli([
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
  ]);
  check('`continuity case open` succeeds', opened.status === 0, opened.stderr);
  const caseId = JSON.parse(opened.stdout).case.case_id;

  const acceptedCase = cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);
  check('`continuity case accept` records the human-floor Decision', acceptedCase.status === 0);

  // 4. One authorized Run.
  const started = cli([
    'run',
    'start',
    '--case',
    caseId,
    '--procedure',
    'official.verify-declared-test@1.0.0',
    '--format',
    'json',
  ]);
  check(
    `\`continuity run start\` exits ${scenario.expectedExit}`,
    started.status === scenario.expectedExit,
    `exited ${started.status}: ${started.stderr}`,
  );
  const runResult = JSON.parse(started.stdout);
  check(
    `the Case outcome is "${scenario.expectedOutcome}"`,
    runResult.outcome === scenario.expectedOutcome,
  );
  scenario.assertRun(runResult, check);

  // 5. The Observe boundary, asserted from outside the product.
  const status = run('git', ['status', '--porcelain'], { cwd: consumer }).stdout;
  const touched = status
    .split('\n')
    .filter(Boolean)
    .map((line) => line.slice(3).trim());
  check(
    'git status in the consumer lists only .continuity/ paths',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
    touched.join(', '),
  );
  check(
    "the fixture's own working tree is otherwise unchanged after its test command ran",
    touched.every((path) => path.startsWith('.continuity')),
  );

  // 6. Portable state is schema-valid and free of any monorepo path.
  const continuityDir = join(consumer, '.continuity');
  const profile = JSON.parse(readFileSync(join(continuityDir, 'profile.json'), 'utf8'));
  check(
    '.continuity/profile.json satisfies the published schema',
    validate('project-profile.schema.json', profile) === null,
    String(validate('project-profile.schema.json', profile)),
  );

  const ledgerLines = readFileSync(join(continuityDir, 'ledger', 'events.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const invalidEvent = ledgerLines
    .map((event) => validate('event-envelope.schema.json', event))
    .find((error) => error !== null);
  check(
    'every ledger event satisfies the published envelope schema',
    !invalidEvent,
    String(invalidEvent),
  );
  check(
    'the ledger records the expected accepted transitions',
    scenario.expectedEvents.every((type) => ledgerLines.some((event) => event.type === type)),
    ledgerLines.map((event) => event.type).join(', '),
  );
  check(
    'the ledger never records a transition this scenario forbids',
    scenario.forbiddenEvents.every((type) => !ledgerLines.some((event) => event.type === type)),
  );

  const producedFiles = listFiles(continuityDir).map((file) => join(continuityDir, file));
  const leakingFile = producedFiles.find((file) =>
    readFileSync(file, 'utf8').includes(workspaceRoot),
  );
  check('no produced file contains a monorepo path', !leakingFile, leakingFile ?? '');

  // 7. The structured explanation, through the public surface.
  const runId = runResult.run.run_id;
  const inspected = cli(['inspect', 'run', runId]);
  check('`continuity inspect run` succeeds', inspected.status === 0, inspected.stderr);
  const explanation = JSON.parse(inspected.stdout);
  check(
    'the explanation validates against the published run-explanation schema',
    validate('run-explanation.schema.json', explanation) === null,
    String(validate('run-explanation.schema.json', explanation)),
  );
  check('the explanation is at schema_version 0.2.0', explanation.schema_version === '0.2.0');
  check(
    'the explanation omits feedback_safety, because no FeedbackGuard exists',
    !('feedback_safety' in explanation),
  );
  check(
    'the explanation reports no diagnostic bundle',
    explanation.diagnostics.bundle_available === false,
  );
  check(
    'the explanation states that verbosity does not change truth',
    explanation.diagnostics.verbosity_changes_truth === false,
  );
  check('the explanation contains no monorepo path', !inspected.stdout.includes(workspaceRoot));

  // 8. A second, fresh process reproduces identical state from the ledger alone.
  const firstList = cli(['list', 'cases', '--format', 'json']);
  const secondList = cli(['list', 'cases', '--format', 'json']);
  check(
    'a second, fresh process reproduces identical state by replay',
    firstList.stdout === secondList.stdout && firstList.status === 0,
  );

  // 9. A fresh clone has no evidence payloads: that is visible, and it never
  //    rewrites the historical Check result.
  rmSync(join(continuityDir, 'evidence'), { recursive: true, force: true });
  const afterClone = cli(['inspect', 'run', runId]);
  check('inspection still works without retained evidence payloads', afterClone.status === 0);
  const clonedExplanation = JSON.parse(afterClone.stdout);
  const proofs = clonedExplanation.checks.flatMap((entry) => entry.proof);
  check(
    'a missing payload reads as not-retained rather than disappearing',
    proofs.length > 0 && proofs.every((proof) => proof.availability === 'not-retained'),
  );
  check(
    'the recorded Check result is unchanged by the missing payload',
    JSON.stringify(clonedExplanation.checks.map((entry) => entry.status)) ===
      JSON.stringify(explanation.checks.map((entry) => entry.status)),
  );

  console.log(`  fixture revision ${fixtureRevision.slice(0, 12)}`);
  if (KEEP) {
    console.log(`  CONTINUITY_KEEP_FIXTURE=1 — preserved at ${consumer}`);
  } else {
    rmSync(consumer, { recursive: true, force: true });
  }
  return fixtureRevision;
}

const SCENARIOS = [
  {
    id: 'a',
    title: 'the declared test passes, so the Case completes',
    overlay: null,
    expectedExit: 0,
    expectedOutcome: 'verified',
    expectedEvents: [
      'decision.recorded',
      'profile.accepted',
      'signal.accepted',
      'case.opened',
      'case.accepted',
      'run.started',
      'run.step.completed',
      'check.evaluated',
      'run.completed',
      'case.completed',
    ],
    forbiddenEvents: ['case.blocked', 'run.failed', 'run.interrupted'],
    assertRun(result, assert) {
      assert('the declared Check passed', result.checks[0].status === 'passed');
      assert('the Check attached Proof', result.checks[0].proof.length > 0);
      assert(
        'the Proof is content-addressed',
        /^sha256:[0-9a-f]{64}$/.test(result.checks[0].proof[0].digest),
      );
    },
  },
  {
    id: 'b',
    title: 'the declared test is skipped, so the command passes and the Check does not',
    overlay: 'skipped-declared-test',
    expectedExit: 1,
    expectedOutcome: 'blocked',
    expectedEvents: ['run.completed', 'case.blocked'],
    forbiddenEvents: ['case.completed'],
    assertRun(result, assert) {
      assert(
        'the declared Check failed with test-skipped',
        result.checks[0].reason_code === 'test-skipped',
      );
      // The sharpest form of invariant 6: the command succeeded and the Case
      // still did not complete.
      const commandStep = result.steps.find((step) => step.executor === 'command');
      assert('the command step passed', commandStep?.status === 'passed');
      assert('the declared command exited 0', commandStep?.command_result.exit_code === 0);
    },
  },
];

async function main() {
  console.log('Continuity — isolated consumer test (ADR-0006)\n');

  const fixtureDigestBefore = digestTree(fixtureRoot);
  const { tarball, packDir, version } = packArtifact();
  console.log(`Packed continuity@${version}\n`);

  let fixtureRevision = 'unknown';
  try {
    for (const scenario of SCENARIOS) {
      fixtureRevision = runScenario(scenario, tarball);
    }
  } finally {
    rmSync(packDir, { recursive: true, force: true });
  }

  const fixtureDigestAfter = digestTree(fixtureRoot);
  console.log('\n── Isolation');
  check(
    'examples/tiny-orders is byte-identical before and after',
    fixtureDigestBefore === fixtureDigestAfter,
    `${fixtureDigestBefore.slice(0, 12)} → ${fixtureDigestAfter.slice(0, 12)}`,
  );

  console.log(
    `\nInstalled Continuity version: ${version}\nFixture revision: ${fixtureRevision.slice(0, 12)}\n` +
      `${checks - failures.length}/${checks} assertions passed`,
  );

  if (failures.length > 0) {
    console.error(`\n${failures.length} assertion(s) failed:`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
}

mkdirSync(tmpdir(), { recursive: true });
statSync(fixtureRoot);
await main();
