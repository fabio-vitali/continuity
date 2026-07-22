#!/usr/bin/env node
// The ADR-0006 isolated consumer ladder.
//
// The machinery — pack, copy the fixture, git init, install the tarball, drive
// the installed binary — lives in `tools/harness/consumer-harness.mjs` and is
// shared with `pnpm demo`. This file owns the assertions and nothing else.
//
// The headline assertion is one line of Git: after the whole path has run,
// `git status --porcelain` in the consumer lists only `.continuity/` paths.
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  createValidator,
  digestTree,
  disposeConsumer,
  fixtureRoot,
  gitInit,
  headRevision,
  installPackedArtifact,
  listFiles,
  packArtifact,
  porcelain,
  prepareConsumer,
  walkTheCase,
  workspaceRoot,
} from '../harness/consumer-harness.mjs';

const KEEP = process.env['CONTINUITY_KEEP_FIXTURE'] === '1';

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

// -------------------------------------------------------------- the ladder --

function runScenario(scenario, tarball) {
  console.log(`\n── Scenario ${scenario.id}: ${scenario.title}`);
  const consumer = prepareConsumer(scenario.id, scenario.overlay);

  // The fixture is committed first, so the reported revision identifies exactly
  // what was exercised…
  gitInit(consumer, 'tiny-orders fixture');
  const fixtureRevision = headRevision(consumer);

  // …then Continuity is installed and committed, so the Observe assertion
  // measures what Continuity wrote and not what npm did.
  const cli = installPackedArtifact(consumer, tarball);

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

  // 1–4. Onboarding, one Signal, the human-authored Case, one authorized Run.
  const walk = walkTheCase(consumer, cli);

  check('`continuity init` succeeds', walk.proposal.status === 0, walk.proposal.stderr);
  check(
    '`continuity init` proposes a schema-valid Project Profile',
    validate('profile-proposal.schema.json', JSON.parse(walk.proposal.stdout)) === null,
  );
  check('`continuity init` writes nothing', walk.statusAfterInit.length === 0);
  check('`continuity init --accept` succeeds', walk.accepted.status === 0, walk.accepted.stderr);
  check(
    '`continuity signal submit` accepts the envelope',
    walk.submitted.status === 0,
    walk.submitted.stderr,
  );
  check('`continuity case open` succeeds', walk.opened.status === 0, walk.opened.stderr);
  check(
    '`continuity case accept` records the human-floor Decision',
    walk.acceptedCase.status === 0,
  );
  check(
    `\`continuity run start\` exits ${scenario.expectedExit}`,
    walk.started.status === scenario.expectedExit,
    `exited ${walk.started.status}: ${walk.started.stderr}`,
  );
  const runResult = walk.runResult;
  check(
    `the Case outcome is "${scenario.expectedOutcome}"`,
    runResult.outcome === scenario.expectedOutcome,
  );
  scenario.assertRun(runResult, check);

  // 5. The Observe boundary, asserted from outside the product.
  const touched = porcelain(consumer);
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
    disposeConsumer(consumer);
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
  console.log('Packing the single publishable artefact…');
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
