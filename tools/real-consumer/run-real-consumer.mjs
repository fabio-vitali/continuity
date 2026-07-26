#!/usr/bin/env node
// The opt-in real-consumer runner (increment 10, ADR-0018; per-assertion
// shape since increment 11, ADR-0019; reading the consumer's own committed
// declaration since increment 12, ADR-0020; reading its committed acceptance
// since increment 13, ADR-0021).
//
// It drives the exact machinery consumer-test scenario k asserts and demo
// scenario L narrates — the tracked-bytes archive copy, the sidecar install,
// the rescan preview against the committed acceptance, the per-assertion
// Case judged by the test Check, the append-only coexistence proof,
// disposal — against the REAL consumer repository. It spends nothing and
// invokes no model: every step is command + check only.
//
// Both halves of the consumer's standing state are read from its own tracked
// bytes at HEAD, committed by its owner-authorized hand: the DECLARATION
// (the per-assertion Procedure and the definition of done, since ADR-0020)
// and the ACCEPTANCE (the accepted Project Profile binding the TAP variant,
// and the acceptance ledger, since ADR-0021). This runner writes no
// declaration, performs no acceptance act, and selects nothing: it reads.
// The only thing it accepts is the per-run human-floor Case Decision. If the
// source does not carry either half, the runner refuses loudly — it never
// quietly writes or re-accepts anything on the consumer's behalf.
//
// It is NEVER part of `verify`, `test`, `test:consumer`, or `demo`. It is
// gated exactly as the live test is gated: it refuses loudly unless
// CONTINUITY_REAL_CONSUMER=1 is set and CONTINUITY_REAL_CONSUMER_ROOT names
// an existing git repository. The operator names the source at the moment of
// use; no default path exists (ADR-0019 D-E).
//
// The boundary, stated once and enforced structurally: the only commands ever
// run against the source repository are read-only (`git rev-parse`,
// `git status`, `git archive`, `git ls-files`, `git ls-tree`). The copy is a
// `git archive` extraction of tracked bytes at HEAD — never `cp -R` of the
// working tree — so `.env` and every other ignored or untracked file cannot
// reach it.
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
  appendOnlyContinuation,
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
 * The consumer's committed declaration — two relative product paths this
 * runner reads and never writes (ADR-0020 D-A/D-B): the per-assertion
 * Procedure and the definition of done, committed in the consumer's own tree
 * by its owner-authorized hand. The Procedure reference passed to the Run
 * and the completion-condition count come from these files' own content; the
 * runner performs no byte or content check of them against anything — the
 * product's own validation (`case open --from`, the acceptance digest pinned
 * at load) is the gate, and whose declaration this is stays the consumer's.
 */
const REAL_PROCEDURE_PATH =
  '.continuity/procedures/project.verify-declared-level1-tests.1.0.0.procedure.json';
const REAL_PROPOSAL_PATH = '.continuity/cases/level1.case.json';

/**
 * The consumer's committed acceptance — two relative product paths this
 * runner reads and never writes (ADR-0021 D-A/D-B): the accepted Project
 * Profile (which binds the operator's selected test script, so the runner
 * no longer selects one) and the acceptance ledger the per-run history
 * appends after. The product's own gates hold: the profile is validated on
 * read, the ledger replay fails closed on corruption, and the Procedure
 * digest is pinned at load. The `.gitignore` beside them is hygiene, not
 * acceptance state, and is not required at HEAD.
 */
const REAL_PROFILE_PATH = '.continuity/profile.json';
const REAL_LEDGER_PATH = '.continuity/ledger/events.jsonl';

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

// The fifth refusal mode (ADR-0021 D-B), pre-copy and read-only: this runner
// reads the consumer's own committed acceptance and performs no acceptance
// act itself. Same `git ls-tree` against the source's HEAD tree only. No
// fallback path exists: the per-run acceptance acts are retired, not kept in
// reserve — on a drifted tree a per-run `init --accept` would silently mint
// an unreviewed superseding profile inside the copy, masking the consumer's
// staleness behind a script's acceptance.
const missingAcceptance = [REAL_PROFILE_PATH, REAL_LEDGER_PATH].filter((path) => {
  const listed = run('git', ['ls-tree', '--name-only', 'HEAD', '--', path], { cwd: sourceRepo });
  return listed.status !== 0 || listed.stdout.trim().length === 0;
});
if (missingAcceptance.length > 0) {
  console.error(
    'This runner reads the consumer’s own committed acceptance — the accepted Project Profile ' +
      'and the acceptance ledger — and performs no acceptance act itself. The source ' +
      `repository at HEAD does not carry: ${missingAcceptance.join(', ')}. Commit the accepted ` +
      'profile and the acceptance ledger in the consumer’s own tree, then run again. This ' +
      'runner refuses loudly rather than skipping, and it never re-accepts in the copy on the ' +
      'consumer’s behalf.',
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

  // The committed ledger's bytes, captured before the first product command:
  // the coexistence proof holds this file to the append-only class — the
  // post-run ledger must begin byte-exactly with this prefix, `seq`
  // continuing strictly — while every other foreign file keeps byte-identity.
  const foreignBefore = digestContinuityFiles(copy);
  const committedLedger = readFileSync(join(copy, REAL_LEDGER_PATH), 'utf8');
  say(
    wrap(
      `The project's own foreign .continuity/ rode along in the tracked bytes: ` +
        `${Object.keys(foreignBefore).length} files, digested before Continuity runs. The ` +
        `committed ledger's ${
          committedLedger.split('\n').filter(Boolean).length
        } acceptance events are the prefix every per-run event must append after.`,
      '  ',
    ),
  );

  // -------------------- the committed acceptance, and the rescan preview --

  const committedProfile = JSON.parse(readFileSync(join(copy, REAL_PROFILE_PATH), 'utf8'));
  const boundCommand = (committedProfile.commands?.test?.argv ?? []).join(' ');

  say();
  say('── The committed acceptance, and the rescan preview');
  say();
  say(
    wrap(
      'This runner performed no acceptance act: the accepted Project Profile and the ' +
        "acceptance ledger were read from the consumer's own tracked bytes at HEAD, committed " +
        'by its owner-authorized hand. The bound test command comes from the committed ' +
        `profile: ${boundCommand}. The declared \`test\` fan-out stays a fact on the profile ` +
        'and is never run.',
      '  ',
    ),
  );

  const rescan = cli(['init', '--format', 'json']);
  machinery(
    '`continuity init` (the rescan preview) succeeds against the committed acceptance',
    rescan.status === 0,
    rescan.stderr,
  );
  const rescanPayload = rescan.status === 0 ? JSON.parse(rescan.stdout) : {};
  const proposed = rescanPayload.proposal ?? { facts: [], commands: {} };
  say();
  say('  The rescan preview re-applied the accepted selections and proposed:');
  say(`    project: ${proposed.project_name}`);
  for (const fact of proposed.facts ?? []) {
    say(
      `    fact: ${fact.kind} = ${JSON.stringify(fact.value)}  (${fact.source}, confidence ${fact.confidence})`,
    );
  }
  say(`    bound test command: ${proposed.commands?.test?.argv.join(' ')}`);
  say();
  if (rescanPayload.diff?.changed === false) {
    say('  the committed acceptance is current — the rescan proposes no change.');
  } else {
    // A proposed diff is the consumer's visible staleness, never a machinery
    // deviation: the committed acceptance no longer matches the declaration,
    // and the owner sees it here, verbatim.
    say("  THE RESCAN PROPOSES A CHANGE — the consumer's own staleness, verbatim:");
    say(wrap(JSON.stringify(rescanPayload.diff), '    '));
  }

  // ------------------ the definition of done, the consumer's own commit --

  const declaredProcedure = JSON.parse(readFileSync(join(copy, REAL_PROCEDURE_PATH), 'utf8'));
  const declaredProposal = JSON.parse(readFileSync(join(copy, REAL_PROPOSAL_PATH), 'utf8'));
  const declaredProcedureRef = `${declaredProcedure.procedure_id}@${declaredProcedure.version}`;
  const conditionCount = (declaredProposal.completion_conditions ?? []).length;

  say();
  say("── The standing state, committed by the consumer's own hand — both halves");
  say();
  say(
    wrap(
      'This runner wrote no declaration and played no hand: the per-assertion Procedure ' +
        `(${declaredProcedureRef}) and the definition of done naming the suite's ` +
        `${conditionCount} declared tests were read from the consumer's own tracked bytes at ` +
        'HEAD, exactly as the profile and the ledger were. The Procedure was accepted once, ' +
        'in the committed ledger, its digest pinned at load; nothing is re-accepted per run. ' +
        'The only thing accepted below is the per-run human-floor Case Decision.',
      '  ',
    ),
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
  say('── The coexistence proof: byte-identity, and the ledger that appends');
  say();
  // The committed declaration and the committed acceptance ride along in the
  // tracked bytes, so they sit in `foreignBefore` and the byte-identity
  // assertion covers them — with exactly one designed exception: the
  // committed ledger belongs to the append-only class. The product appends
  // per-run history after the committed prefix, so the proof for that one
  // file is the shared continuation proof, the same one scenario k pins
  // hermetically. Everything new under `.continuity/` must sit at a known
  // product path — no played-hand category exists any more (ADR-0020 D-B).
  const foreignAfter = digestContinuityFiles(copy);
  const changedForeign = Object.entries(foreignBefore).filter(
    ([file, digest]) => file !== 'ledger/events.jsonl' && foreignAfter[file] !== digest,
  );
  const continuation = appendOnlyContinuation(
    committedLedger,
    readFileSync(join(copy, REAL_LEDGER_PATH), 'utf8'),
  );
  const PRODUCT_PATHS =
    /^(\.gitignore|profile\.json|ledger\/events\.jsonl|lock|evidence\/|diagnostics\/)/;
  const unaccounted = Object.keys(foreignAfter).filter(
    (file) => !(file in foreignBefore) && !PRODUCT_PATHS.test(file),
  );
  const identityCount = Object.keys(foreignBefore).length - 1;
  say(
    `  foreign files byte-identical: ${identityCount - changedForeign.length}/${identityCount}` +
      (changedForeign.length > 0
        ? ` — CHANGED: ${changedForeign.map(([file]) => file).join(', ')}`
        : ' (every committed file except the ledger)'),
  );
  say(
    wrap(
      `the committed ledger: ${continuation.beginsWithPrefix ? 'still the byte-exact prefix' : 'PREFIX BROKEN'}` +
        `, ${continuation.appendedCount} events appended, seq ` +
        `${continuation.seqContinues ? 'continuing without a gap' : 'BROKEN'} from event ` +
        `${continuation.prefixEventCount}.`,
      '  ',
    ),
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
  machinery(
    'every foreign .continuity/ file except the ledger is byte-identical',
    changedForeign.length === 0,
  );
  machinery(
    'the post-run ledger begins byte-exactly with the committed prefix',
    continuation.beginsWithPrefix,
  );
  machinery(
    "every appended ledger event continues seq strictly from the committed prefix's count",
    continuation.appendedCount > 0 && continuation.seqContinues,
    JSON.stringify(continuation),
  );
  machinery(
    'everything the product wrote sits at a known product path',
    unaccounted.length === 0,
    unaccounted.join(', '),
  );

  // The run's entire visible footprint in the consumer's tree, honestly: one
  // appended file. The committed ignore file keeps the product's local
  // categories out of git status; untracked additions at known product paths
  // remain legitimate either way.
  const statusLines = run('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: copy })
    .stdout.split('\n')
    .filter(Boolean);
  const modifiedTracked = statusLines
    .filter((line) => !line.startsWith('??'))
    .map((line) => line.slice(3).trim());
  const untrackedAdditions = statusLines
    .filter((line) => line.startsWith('??'))
    .map((line) => line.slice(3).trim());
  const touched = porcelain(copy, { expand: true });
  say(wrap(`git status in the copy reports: ${touched.join(', ')}`, '  '));
  say("  the run's entire visible footprint is one appended file: the ledger.");
  machinery(
    'the only modified tracked path in the copy is the ledger',
    JSON.stringify(modifiedTracked) === JSON.stringify(['.continuity/ledger/events.jsonl']),
    modifiedTracked.join(', '),
  );
  machinery(
    'every untracked addition sits at a known product path under .continuity/',
    untrackedAdditions.every(
      (path) =>
        path.startsWith('.continuity/') && PRODUCT_PATHS.test(path.slice('.continuity/'.length)),
    ),
    untrackedAdditions.join(', '),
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
    'The machinery held: source untouched, secrets structurally excluded, both halves of the ' +
      "consumer's standing state — declaration and acceptance — read from its own tracked " +
      'bytes at HEAD, every committed file byte-identical except the ledger, which appended ' +
      'per-run history after its committed prefix in a copy that no longer exists. This ' +
      'runner accepted nothing but the per-run Case Decision. The verdict reported above is ' +
      'the record; this runner reports it as its documented exit status (0 verified, 2 ' +
      'otherwise) without changing it.',
    '',
  ),
);
process.exit(runnerExitCode({ deviationCount: deviations.length, outcome: caseOutcome }));
