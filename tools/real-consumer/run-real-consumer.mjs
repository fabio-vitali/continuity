#!/usr/bin/env node
// The opt-in real-consumer runner (increment 10, ADR-0018; per-assertion
// shape since increment 11, ADR-0019; reading the consumer's own committed
// declaration since increment 12, ADR-0020).
//
// It drives the exact machinery consumer-test scenario j asserts and demo
// scenario K narrates — the tracked-bytes archive copy, the sidecar install,
// the real scan, the reviewed acceptance binding the consumer's own declared
// TAP variant, the per-assertion Case judged by the test Check, the
// coexistence proof, disposal — against the REAL consumer repository. It
// spends nothing and invokes no model: every step is command + check only.
//
// This runner writes no declaration and plays no hand. The per-assertion
// Procedure and the definition of done are the consumer's own committed
// files, read from its tracked bytes at HEAD; if the source does not carry
// them, the runner refuses loudly — it never quietly writes them again
// (ADR-0020 D-B). Acceptance remains a per-run human act in the disposable
// copy.
//
// It is NEVER part of `verify`, `test`, `test:consumer`, or `demo`. It is
// gated exactly as the live test is gated: it refuses loudly unless
// CONTINUITY_REAL_CONSUMER=1 is set and CONTINUITY_REAL_CONSUMER_ROOT names
// an existing git repository. The operator names the source at the moment of
// use; no default path exists (ADR-0019 D-E).
//
// The boundary, stated once and enforced structurally: the only commands ever
// run against the source repository are read-only (`git rev-parse`,
// `git status`, `git archive`, `git ls-files`). The copy is a `git archive`
// extraction of tracked bytes at HEAD — never `cp -R` of the working tree —
// so `.env` and every other ignored or untracked file cannot reach it.
//
// The verdict of the real suite is the RECORD, not this runner's pass/fail.
// A genuine failure of the real suite is a valid demonstration — the product
// recorded an honest verdict on real evidence. The exit status reports both
// halves as a documented three-value contract (ADR-0020 D-C): 0 — the
// machinery held and the Case is verified; 1 — a refusal or a machinery
// deviation (a boundary violated, a foreign file changed, a write outside
// `.continuity/`); 2 — the machinery held and the Run produced an honest
// verdict that is not verified, which is not a failure of this runner.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { EXIT_MACHINERY, runnerExitCode } from './exit-codes.mjs';

import {
  digestContinuityFiles,
  disposeConsumer,
  installSidecar,
  mustRun,
  packArtifact,
  porcelain,
  prepareTrackedBytesCopy,
  run,
} from '../harness/consumer-harness.mjs';

/**
 * The real declared script a human selects at acceptance — since increment 11
 * the TAP-emitting variant the consumer's owner declared himself
 * (`node --test --test-reporter=tap tests/continuity-level-1.test.mjs`),
 * exactly the one-line move the product's signpost promises every consumer.
 * With readable declared evidence, the per-assertion shape — the product's
 * preferred evidence — is available on the real project (ADR-0019 D-C).
 */
const REAL_TEST_SCRIPT = 'test:continuity-level1:tap';

/**
 * The consumer's committed declaration — two relative product paths this
 * runner reads and never writes (ADR-0020 D-A/D-B): the per-assertion
 * Procedure and the definition of done, committed in the consumer's own tree
 * by its owner-authorized hand. The Procedure reference passed to the Run
 * and the completion-condition count come from these files' own content; the
 * runner performs no byte or content check of them against anything — the
 * product's own validation (`procedure accept`, `case open --from`) is the
 * gate, and whose declaration this is stays the consumer's.
 */
const REAL_PROCEDURE_PATH =
  '.continuity/procedures/project.verify-declared-level1-tests.1.0.0.procedure.json';
const REAL_PROPOSAL_PATH = '.continuity/cases/level1.case.json';

const say = (line = '') => console.log(line);

const deviations = [];
function machinery(description, condition, detail = '') {
  if (condition) return;
  deviations.push(`${description}${detail ? ` — ${detail}` : ''}`);
}

function wrap(text, indent) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (current.length + word.length + 1 > 74) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines.map((line) => `${indent}${line}`).join('\n');
}

/** A Signal a human submits: the real onboarding asks for a verified Case. */
const REAL_SIGNAL = {
  specversion: '1.0',
  id: 'SIG-REAL-CONSUMER-1',
  source: '/real-consumer/onboarding',
  type: 'consumer.onboarding-requested',
  time: new Date().toISOString(),
  subject: 'the declared level-1 continuity suite',
  datacontenttype: 'application/json',
  correlationid: 'corr-real-consumer-1',
  causationid: 'corr-real-consumer-1',
  traceparent: '00-0af7651916cd43dd8448eb211c80319d-b7ad6b7169203332-01',
  data: {
    summary: "The real consumer's declared level-1 suite needs a verified Case.",
    fingerprint: 'real-consumer:onboarding:level1',
    mutation_authority: false,
    evidence_refs: [],
  },
};

// ------------------------------------------------------------- the gate --

const acknowledged = process.env['CONTINUITY_REAL_CONSUMER'] === '1';
// The source repository is named by the operator at the moment of use, from
// the environment only. Nothing in this repository encodes a path into an
// evidence repository — boundary guard 1 claims exactly that, with zero
// exceptions, and scans this file too (ADR-0019 D-E).
const sourceRepo = process.env['CONTINUITY_REAL_CONSUMER_ROOT'];

if (!acknowledged) {
  console.error(
    'pnpm test:real-consumer runs the real consumer repository’s declared level-1 suite in a ' +
      'disposable tracked-bytes copy, and runs only when CONTINUITY_REAL_CONSUMER=1 is set. ' +
      'It never silently skips: set it to run this, or do not invoke it. It spends nothing ' +
      'and invokes no model, but it is a deliberate act against a real repository’s bytes, ' +
      'so it is opt-in exactly as the live test is.',
  );
  process.exit(EXIT_MACHINERY);
}
if (sourceRepo === undefined || sourceRepo.length === 0) {
  console.error(
    'CONTINUITY_REAL_CONSUMER_ROOT is not set. This runner takes the source repository from ' +
      'the environment only — nothing in this repository encodes a path into an evidence ' +
      'repository — so name it at the moment of use, e.g. ' +
      'CONTINUITY_REAL_CONSUMER_ROOT=/path/to/the-real-consumer. This runner refuses loudly ' +
      'rather than skipping.',
  );
  process.exit(EXIT_MACHINERY);
}
if (!existsSync(join(sourceRepo, '.git'))) {
  console.error(
    'CONTINUITY_REAL_CONSUMER_ROOT does not point at a git repository. Point it at the real ' +
      'consumer repository’s root. This runner refuses loudly rather than skipping.',
  );
  process.exit(EXIT_MACHINERY);
}

// The fourth refusal mode (ADR-0020 D-B), pre-copy and read-only: this
// runner reads the consumer's own committed declaration and never writes it.
// The check reads the source's HEAD tree only — never the index, never the
// working tree — with the same read-only git commands the runner already
// uses. No fallback path exists: the played hand is retired from the real
// side, not kept in reserve.
const missingDeclaration = [REAL_PROCEDURE_PATH, REAL_PROPOSAL_PATH].filter((path) => {
  const listed = run('git', ['ls-tree', '--name-only', 'HEAD', '--', path], { cwd: sourceRepo });
  return listed.status !== 0 || listed.stdout.trim().length === 0;
});
if (missingDeclaration.length > 0) {
  console.error(
    'This runner reads the consumer’s own committed declaration — the per-assertion Procedure ' +
      'and the definition of done — and writes no declaration itself. The source repository at ' +
      `HEAD does not carry: ${missingDeclaration.join(', ')}. Commit the declaration in the ` +
      'consumer’s own tree, then run again. This runner refuses loudly rather than skipping, ' +
      'and it never writes the declaration as a played hand.',
  );
  process.exit(EXIT_MACHINERY);
}

// -------------------------------------------------- the source, read-only --

const readGit = (args) => mustRun('git', args, { cwd: sourceRepo }).stdout.trim();

const headBefore = readGit(['rev-parse', 'HEAD']);
const statusBefore = run('git', ['status', '--porcelain'], { cwd: sourceRepo }).stdout;
const trackedCount = readGit(['ls-files']).split('\n').filter(Boolean).length;
const pnpmOnPath = run('pnpm', ['--version']).stdout.trim();

say('Continuity — the real consumer, once, for real.');
say();
say(wrap(`Source repository: ${sourceRepo}`, ''));
say(`  HEAD: ${headBefore}`);
say(`  working tree: ${statusBefore.trim().length === 0 ? 'clean' : 'dirty'}`);
say(`  tracked files at HEAD: ${trackedCount}`);
say(`  pnpm on PATH: ${pnpmOnPath}`);
say();
say(
  wrap(
    'Everything below happens in a disposable copy built from the tracked bytes at that HEAD — ' +
      '`git archive`, never `cp` — with its own fresh git history. The source repository is ' +
      'read, never written; ignored and untracked files (a `.env` among them) structurally ' +
      'cannot reach the copy.',
    '',
  ),
);

// ------------------------------------------------- the copy and the sidecar --

say();
say('Packing the single publishable artefact…');
const { tarball, packDir, version } = packArtifact();
say(`Packed continuity@${version}`);

const copy = prepareTrackedBytesCopy(sourceRepo, 'real');
const sidecarInstall = installSidecar(tarball);
const cli = sidecarInstall.cliFor(copy);

/** The Case outcome the Run records — the verdict the exit status reports. */
let caseOutcome;

try {
  const envAtSource = existsSync(join(sourceRepo, '.env'));
  const envInCopy = existsSync(join(copy, '.env'));
  say();
  say(
    `  the ignored .env at the source: ${envAtSource ? 'present' : 'absent today (the guarantee is structural either way)'}`,
  );
  say(
    `  the ignored .env in the copy:   ${envInCopy ? 'PRESENT — the boundary failed' : 'absent, structurally'}`,
  );
  machinery('the ignored .env never reaches the copy', !envInCopy);
  machinery(
    'the sidecar install leaves no node_modules in the copy',
    !existsSync(join(copy, 'node_modules')),
  );

  const foreignBefore = digestContinuityFiles(copy);
  say(
    wrap(
      `The project's own foreign .continuity/ rode along in the tracked bytes: ` +
        `${Object.keys(foreignBefore).length} files, digested before Continuity runs.`,
      '  ',
    ),
  );

  // ------------------------------------------------------- the real scan --

  say();
  say('── The real scan, and the reviewed acceptance');
  say();
  const proposal = cli(['init', '--test-script', REAL_TEST_SCRIPT, '--format', 'json']);
  machinery(
    '`continuity init` succeeds against the real declaration',
    proposal.status === 0,
    proposal.stderr,
  );
  const proposed =
    proposal.status === 0 ? JSON.parse(proposal.stdout) : { facts: [], commands: {} };
  say('  Continuity read the real declaration and proposed:');
  say(`    project: ${proposed.project_name}`);
  for (const fact of proposed.facts ?? []) {
    say(
      `    fact: ${fact.kind} = ${JSON.stringify(fact.value)}  (${fact.source}, confidence ${fact.confidence})`,
    );
  }
  say(`    bound test command: ${proposed.commands.test?.argv.join(' ')}`);
  machinery(
    'the proposed bound command is the selected level-1 script, run by pnpm',
    JSON.stringify(proposed.commands.test?.argv) ===
      JSON.stringify(['pnpm', 'run', '--silent', REAL_TEST_SCRIPT]),
    JSON.stringify(proposed.commands.test?.argv),
  );

  const accepted = cli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--test-script',
    REAL_TEST_SCRIPT,
  ]);
  machinery('`continuity init --accept` succeeds', accepted.status === 0, accepted.stderr);
  say();
  say(
    wrap(
      `A person selected "${REAL_TEST_SCRIPT}" from the project's own declared scripts and ` +
        'accepted the profile. The declared `test` fan-out stays a fact on the profile and is ' +
        'never run.',
      '  ',
    ),
  );

  // ------------------ the definition of done, the consumer's own commit --

  const declaredProcedure = JSON.parse(readFileSync(join(copy, REAL_PROCEDURE_PATH), 'utf8'));
  const declaredProposal = JSON.parse(readFileSync(join(copy, REAL_PROPOSAL_PATH), 'utf8'));
  const declaredProcedureRef = `${declaredProcedure.procedure_id}@${declaredProcedure.version}`;
  const conditionCount = (declaredProposal.completion_conditions ?? []).length;

  say();
  say("── The definition of done, committed by the consumer's own hand");
  say();
  say(
    wrap(
      'This runner wrote no declaration and played no hand: the per-assertion Procedure ' +
        `(${declaredProcedureRef}) and the definition of done naming the suite's ` +
        `${conditionCount} declared tests were read from the consumer's own tracked bytes at ` +
        'HEAD, committed by its owner-authorized hand. The consumer declared the TAP variant ' +
        'the same way — the signposted one-line move — so the declared evidence is readable ' +
        'and each assertion is judged by the test Check. Acceptance stays a per-run human act ' +
        'here in the disposable copy.',
      '  ',
    ),
  );
  const procedureAccepted = cli([
    'procedure',
    'accept',
    REAL_PROCEDURE_PATH,
    '--reason',
    'reviewed-and-accepted',
  ]);
  machinery(
    '`continuity procedure accept` succeeds',
    procedureAccepted.status === 0,
    procedureAccepted.stderr,
  );

  const submitted = cli(['signal', 'submit', '-', '--format', 'json'], {
    input: JSON.stringify(REAL_SIGNAL),
  });
  machinery(
    '`continuity signal submit` accepts the envelope',
    submitted.status === 0,
    submitted.stderr,
  );
  const signalId = JSON.parse(submitted.stdout).signal.signal_id;
  const opened = cli([
    'case',
    'open',
    '--from-signal',
    signalId,
    '--from',
    REAL_PROPOSAL_PATH,
    '--format',
    'json',
  ]);
  machinery('`continuity case open --from` succeeds', opened.status === 0, opened.stderr);
  const caseId = opened.status === 0 ? JSON.parse(opened.stdout).case.case_id : '';
  cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);

  // ------------------------------------------------------- the real run --

  say();
  say('── The Run: the real declared level-1 suite, judged per assertion');
  say();
  const started = cli([
    'run',
    'start',
    '--case',
    caseId,
    '--procedure',
    declaredProcedureRef,
    '--format',
    'json',
  ]);
  const result = started.stdout ? JSON.parse(started.stdout) : { checks: [], steps: [] };
  caseOutcome = result.outcome;
  const commandStep = (result.steps ?? []).find((step) => step.executor === 'command');
  const checkResults = result.checks ?? [];

  say(`  the bound command exited ${commandStep?.command_result?.exit_code ?? 'unknown'}.`);
  say(`  the test check judged each of the ${conditionCount} declared assertions on its own name:`);
  for (const verdict of checkResults) {
    say(
      `    ${verdict.status === 'passed' ? '✓' : '✗'} ${verdict.params?.test_name ?? verdict.completion_condition_ids?.[0]}` +
        `${verdict.status === 'passed' ? '' : ` — ${verdict.reason_code}`}`,
    );
  }
  const evidenceDigests = [
    ...new Set(
      checkResults.flatMap((verdict) => (verdict.proof ?? []).map((proof) => proof.digest)),
    ),
  ];
  if (evidenceDigests.length > 0) {
    say(
      `  evidence digests: ${evidenceDigests.map((digest) => `${digest.slice(0, 23)}…`).join(', ')}`,
    );
  }
  say();
  say(`  The Case is ${result.outcome ?? 'unrecorded'}. Run ${result.run?.run_id ?? '(none)'}.`);
  say(
    wrap(
      'Whatever the verdict above says is the record. This runner does not retry, mask, or ' +
        'fix; a genuine failure of the real suite would be a valid demonstration — an honest ' +
        'verdict on real evidence.',
      '  ',
    ),
  );
  machinery(
    'the Run produced a verdict (either way) rather than failing to run',
    result.outcome === 'verified' || result.outcome === 'blocked',
    `outcome=${result.outcome}, stderr=${started.stderr}`,
  );
  machinery(
    'one verdict arrived per declared test of the level-1 suite',
    checkResults.length === conditionCount,
    `${checkResults.length} verdicts for ${conditionCount} declared completion conditions`,
  );

  // ------------------------------------------------- the coexistence proof --

  say();
  say('── The coexistence proof, over the real foreign .continuity/');
  say();
  const foreignAfter = digestContinuityFiles(copy);
  const changedForeign = Object.entries(foreignBefore).filter(
    ([file, digest]) => foreignAfter[file] !== digest,
  );
  // The consumer's committed declaration rides along in the tracked bytes,
  // so it sits in `foreignBefore` and the byte-identity assertion covers it:
  // the product must read it and leave it byte-untouched. Everything new
  // under `.continuity/` must sit at a known product path — no played-hand
  // category exists any more (ADR-0020 D-B).
  const PRODUCT_PATHS =
    /^(\.gitignore|profile\.json|ledger\/events\.jsonl|lock|evidence\/|diagnostics\/)/;
  const unaccounted = Object.keys(foreignAfter).filter(
    (file) => !(file in foreignBefore) && !PRODUCT_PATHS.test(file),
  );
  say(
    `  foreign files byte-identical: ${Object.keys(foreignBefore).length - changedForeign.length}` +
      `/${Object.keys(foreignBefore).length}` +
      (changedForeign.length > 0
        ? ` — CHANGED: ${changedForeign.map(([file]) => file).join(', ')}`
        : ''),
  );
  say(
    wrap(
      `new files under .continuity/: ${Object.keys(foreignAfter)
        .filter((file) => !(file in foreignBefore))
        .sort()
        .join(', ')}`,
      '  ',
    ),
  );
  const touched = porcelain(copy, { expand: true });
  say(wrap(`git status in the copy reports: ${touched.join(', ')}`, '  '));
  machinery('every foreign .continuity/ file is byte-identical', changedForeign.length === 0);
  machinery(
    'everything the product wrote sits at a known product path',
    unaccounted.length === 0,
    unaccounted.join(', '),
  );
  machinery(
    'git status in the copy lists only .continuity/ paths',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
    touched.join(', '),
  );

  // ------------------------------------------------- the source, untouched --

  const headAfter = readGit(['rev-parse', 'HEAD']);
  const statusAfter = run('git', ['status', '--porcelain'], { cwd: sourceRepo }).stdout;
  machinery('the source HEAD is unchanged', headAfter === headBefore);
  machinery('the source working tree is exactly as it was', statusAfter === statusBefore);
  say();
  say(
    `  source after: HEAD ${headAfter === headBefore ? 'unchanged' : 'CHANGED'}, ` +
      `working tree ${statusAfter === statusBefore ? 'exactly as it was' : 'CHANGED'}.`,
  );
} finally {
  disposeConsumer(copy);
  sidecarInstall.dispose();
  disposeConsumer(packDir);
  say();
  say('  The copy, the sidecar, and the pack directory are disposed.');
}

if (deviations.length > 0) {
  console.error('\nThe machinery deviated (this is about the boundary, never the verdict):');
  for (const deviation of deviations) console.error(`  - ${deviation}`);
  process.exit(EXIT_MACHINERY);
}
say();
say(
  wrap(
    'The machinery held: source untouched, secrets structurally excluded, foreign files ' +
      'byte-identical, writes confined to .continuity/ in a copy that no longer exists. The ' +
      'verdict reported above is the record; this runner reports it as its documented exit ' +
      'status (0 verified, 2 otherwise) without changing it.',
    '',
  ),
);
process.exit(runnerExitCode({ deviationCount: deviations.length, outcome: caseOutcome }));
