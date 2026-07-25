#!/usr/bin/env node
// The opt-in real-consumer runner (increment 10, ADR-0018).
//
// It drives the exact machinery consumer-test scenario i asserts and demo
// scenario J narrates — the tracked-bytes archive copy, the sidecar install,
// the real scan, the reviewed acceptance, the one-condition Case judged by
// the exit-code Check, the coexistence proof, disposal — against the REAL
// consumer repository. It spends nothing and invokes no model: every step is
// command + check only.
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
// recorded an honest verdict on real evidence. This runner exits non-zero
// only when the machinery itself deviates: a boundary violated, a foreign
// file changed, a write outside `.continuity/`.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  TWIN_PROCEDURE,
  TWIN_PROCEDURE_REF,
  TWIN_PROPOSAL,
  commit,
  digestContinuityFiles,
  disposeConsumer,
  installSidecar,
  mustRun,
  packArtifact,
  porcelain,
  prepareTrackedBytesCopy,
  run,
  writeCaseProposal,
  writeProjectProcedure,
} from '../harness/consumer-harness.mjs';

/** The real declared script a human selects at acceptance — the honest slice. */
const REAL_TEST_SCRIPT = 'test:continuity-level1';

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
  process.exit(1);
}
if (sourceRepo === undefined || sourceRepo.length === 0) {
  console.error(
    'CONTINUITY_REAL_CONSUMER_ROOT is not set. This runner takes the source repository from ' +
      'the environment only — nothing in this repository encodes a path into an evidence ' +
      'repository — so name it at the moment of use, e.g. ' +
      'CONTINUITY_REAL_CONSUMER_ROOT=/path/to/the-real-consumer. This runner refuses loudly ' +
      'rather than skipping.',
  );
  process.exit(1);
}
if (!existsSync(join(sourceRepo, '.git'))) {
  console.error(
    'CONTINUITY_REAL_CONSUMER_ROOT does not point at a git repository. Point it at the real ' +
      'consumer repository’s root. This runner refuses loudly rather than skipping.',
  );
  process.exit(1);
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

  // ----------------------------- the definition of done, the played hand --

  say();
  say('── The definition of done, committed by the played project hand');
  say();
  say(
    wrap(
      'Continuity never edits a consumer, so the files a real project would commit are written ' +
        'here by this runner, playing the project hand and labelled as such: the exit-code ' +
        'Procedure and the one-condition Case proposal. The suite emits the spec reporter, not ' +
        'TAP, so per-assertion conditions are not available for this declaration; the honest ' +
        'judge is the exit-code check.',
      '  ',
    ),
  );
  const definitionPath = writeProjectProcedure(copy, TWIN_PROCEDURE);
  const proposalPath = writeCaseProposal(copy, TWIN_PROPOSAL, 'level1.case.json');
  commit(copy, 'commit the level-1 Procedure and definition of done (played project hand)');
  const procedureAccepted = cli([
    'procedure',
    'accept',
    definitionPath,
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
    proposalPath,
    '--format',
    'json',
  ]);
  machinery('`continuity case open --from` succeeds', opened.status === 0, opened.stderr);
  const caseId = opened.status === 0 ? JSON.parse(opened.stdout).case.case_id : '';
  cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);

  // ------------------------------------------------------- the real run --

  say();
  say('── The Run: the real declared level-1 suite, judged by its exit code');
  say();
  const started = cli([
    'run',
    'start',
    '--case',
    caseId,
    '--procedure',
    TWIN_PROCEDURE_REF,
    '--format',
    'json',
  ]);
  const result = started.stdout ? JSON.parse(started.stdout) : { checks: [], steps: [] };
  const commandStep = (result.steps ?? []).find((step) => step.executor === 'command');
  const verdict = result.checks?.[0];

  say(`  the bound command exited ${commandStep?.command_result?.exit_code ?? 'unknown'}.`);
  say(`  the exit-code check ${verdict?.status ?? 'produced no verdict'}:`);
  say(wrap(verdict?.detail ?? '(no detail)', '    '));
  if ((verdict?.proof ?? []).length > 0) {
    say(
      `  evidence digests: ${verdict.proof.map((proof) => `${proof.digest.slice(0, 23)}…`).join(', ')}`,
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

  // ------------------------------------------------- the coexistence proof --

  say();
  say('── The coexistence proof, over the real foreign .continuity/');
  say();
  const foreignAfter = digestContinuityFiles(copy);
  const changedForeign = Object.entries(foreignBefore).filter(
    ([file, digest]) => foreignAfter[file] !== digest,
  );
  const PRODUCT_PATHS =
    /^(\.gitignore|profile\.json|ledger\/events\.jsonl|lock|evidence\/|diagnostics\/)/;
  const PLAYED_HAND_PATHS = /^(procedures|cases)\//;
  const unaccounted = Object.keys(foreignAfter).filter(
    (file) =>
      !(file in foreignBefore) && !PRODUCT_PATHS.test(file) && !PLAYED_HAND_PATHS.test(file),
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
  process.exit(1);
}
say();
say(
  wrap(
    'The machinery held: source untouched, secrets structurally excluded, foreign files ' +
      'byte-identical, writes confined to .continuity/ in a copy that no longer exists. The ' +
      'verdict reported above is the record.',
    '',
  ),
);
