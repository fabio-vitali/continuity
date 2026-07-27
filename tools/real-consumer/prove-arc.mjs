#!/usr/bin/env node
// The opt-in runner's full arc, proven hermetically (increment 18, ADR-0026
// D-B).
//
// `tools/real-consumer/run-real-consumer.mjs` is the only machinery in this
// repository that runs on the real path and was, until this file, proven
// nowhere. Its trigger fired three times: increment 14's untaught
// deduplication branch, increment 16's retired-vocabulary narration (the
// eighth recorded act's exit 1), and increment 17, whose real act could not
// use the runner at all. Three defects, none catchable by a green chain,
// because the runner sat outside every chain script.
//
// The shape: spawn that runner **unmodified**, as a process, against a
// hermetic twin built here at test time — the pattern `refusal.test.ts` has
// used since increment 12, extended past the gate. **Four invocations against
// one twin**, each adding one branch:
//
//   1. an accepted Signal, a per-assertion Case, the coexistence proof, the
//      capture written, exit 0; then the twin-owner commits the captured
//      ledger;
//   2. a deduplicated Signal and the moving prefix, capture unset, exit 0;
//      then the twin-owner commits a stale manifest;
//   3. the rescan proposing a change — the consumer's visible staleness, not
//      a machinery deviation — exit 0; then the twin-owner breaks the suite;
//   4. an honest non-verified verdict with the machinery holding, **exit 2** —
//      a branch no recorded act has ever exercised.
//
// WHAT A TWIN CANNOT PROVE, stated here because this is where a reader meets
// the claim (the six limits, ADR-0026 D-B):
//
//   1. the real consumer's committed bytes — this twin is not them;
//   2. that the real repository was left untouched — only a real act says
//      that about a real repository;
//   3. the real machine at the moment of the act — its git, its node, its
//      PATH, its clock;
//   4. any consumer shaped differently from the two hard-coded declaration
//      paths the runner reads;
//   5. a history a human committed over months, rather than one built in a
//      temporary directory seconds ago;
//   6. and the sharpest: the twin is built by the **same repository** that
//      builds the runner, so an assumption both share is invisible to both.
//      Only a foreign repository breaks that symmetry — which is why recorded
//      acts against the real consumer do not retire, and why this proof is an
//      addition to them and never a replacement.
//
// It is deliberately a `.mjs` script and not a `*.test.ts`: anything under
// `tools/` matching the test glob enters `test:tap`, which the self-hosting
// Run executes under the command executor's 120 s / 1 MiB bounds. It has its
// own chain script, `pnpm test:runner-arc`, which `pnpm verify` runs after
// `pnpm test:consumer`. It spends nothing and invokes no model.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  appendOnlyContinuation,
  breakTwinSuite,
  buildTwinSource,
  commit,
  commitTwinAcceptance,
  commitTwinRunHistory,
  declareTwinTapVariant,
  digestTree,
  disposeConsumer,
  headRevision,
  installSidecar,
  ledgerEvents,
  packArtifact,
  porcelain,
  projectProcedurePath,
  TWIN_TAP_PROCEDURE,
  TWIN_TAP_PROPOSAL,
  TWIN_TEST_NAMES,
  writeCaseProposal,
  writeProjectProcedure,
} from '../harness/consumer-harness.mjs';

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const runner = join(repositoryRoot, 'tools', 'real-consumer', 'run-real-consumer.mjs');

/**
 * The two committed declaration paths the runner reads and never writes. They
 * are hard-coded there (ADR-0020 D-A/D-B; widening them is filed for increment
 * 19), so the twin must carry exactly these names for the runner to reach it.
 */
const RUNNER_PROCEDURE_PATH =
  '.continuity/procedures/project.verify-declared-level1-tests.1.0.0.procedure.json';
const RUNNER_PROPOSAL_FILE = 'level1.case.json';
const LEDGER_PATH = join('.continuity', 'ledger', 'events.jsonl');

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

/**
 * Spawn the runner as its own process, with the gate variables blanked first
 * so the proof holds on a machine where an operator exported them. Nothing
 * about the runner is imported, stubbed, or monkey-patched: this is the file
 * `pnpm test:real-consumer` runs, taking its source root from the environment
 * exactly as it does on the real path.
 */
function invokeRunner({ sourceRepo, capturePath }) {
  const started = Date.now();
  const result = spawnSync('node', [runner], {
    cwd: repositoryRoot,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    env: {
      ...process.env,
      CONTINUITY_REAL_CONSUMER: '1',
      CONTINUITY_REAL_CONSUMER_ROOT: sourceRepo,
      CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE: capturePath ?? '',
    },
  });
  return {
    status: result.status,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    durationMs: Date.now() - started,
  };
}

/**
 * The runner's own words, when an expectation about them fails. Its stderr is
 * where the deviation list lives and is short, so it is never truncated; the
 * narration is long, so its tail is kept — a failure is almost always about
 * how the run ended.
 */
function quote(result) {
  const stderr = result.stderr.trim();
  return [
    `exit ${result.status}`,
    stderr ? `stderr:\n${stderr}` : 'stderr: (empty)',
    `stdout (tail):\n${result.stdout.slice(-2500)}`,
  ].join('\n');
}

/**
 * The runner wraps its prose at 74 columns, so a sentence a reader sees as one
 * line may carry a newline anywhere inside it. Assertions about prose match
 * against this collapsed form; assertions about the runner's single-line
 * output (verdict lines, the coexistence numbers) match the raw text.
 */
function prose(result) {
  return result.stdout.replace(/\s+/g, ' ');
}

// ------------------------------------------------------------- the twin --

console.log("Continuity — the opt-in runner's full arc, against a hermetic twin\n");
console.log(
  '  The runner is spawned unmodified, four times, against one twin. A twin cannot\n' +
    "  prove the real consumer's bytes, the real repository left untouched, the real\n" +
    '  machine, a differently shaped consumer, a months-long history — nor that the\n' +
    '  twin and the runner, built by one repository, share no blind spot. Recorded\n' +
    '  acts do not retire.\n',
);

const wallClockStarted = Date.now();
const scratch = mkdtempSync(join(tmpdir(), 'continuity-arc-captures-'));
const { tarball, packDir, version } = packArtifact();
console.log(`Packed continuity@${version} — one artefact, reused by this proof's own setup.\n`);
const sidecarInstall = installSidecar(tarball);
const source = buildTwinSource('arc-source', { plantForeignIgnoreFile: false });

try {
  // ── The twin's standing state, both halves, by the project's own hand.
  console.log('── The twin: a consumer that carries its own declaration and acceptance');
  declareTwinTapVariant(source);
  writeProjectProcedure(source, TWIN_TAP_PROCEDURE);
  const proposalPath = writeCaseProposal(source, TWIN_TAP_PROPOSAL, RUNNER_PROPOSAL_FILE);
  commit(source, 'commit the per-assertion level-1 Procedure and definition of done');
  check(
    'the twin carries the declaration at the two paths the runner reads',
    projectProcedurePath(TWIN_TAP_PROCEDURE) === RUNNER_PROCEDURE_PATH &&
      proposalPath === join('.continuity', 'cases', RUNNER_PROPOSAL_FILE),
    `${projectProcedurePath(TWIN_TAP_PROCEDURE)} / ${proposalPath}`,
  );
  const acceptance = commitTwinAcceptance(source, sidecarInstall.cliFor, 'arc');
  check(
    'the twin carries its acceptance, committed by its own hand',
    acceptance.accepted.status === 0 && acceptance.procedureAccepted.status === 0,
    `${acceptance.accepted.stderr}${acceptance.procedureAccepted.stderr}`,
  );
  const committedLedgerAtStart = readFileSync(join(source, LEDGER_PATH), 'utf8');
  const acceptanceEvents = ledgerEvents(committedLedgerAtStart).length;
  console.log(`  the committed acceptance holds ${acceptanceEvents} events`);

  const sourceHeadBefore = headRevision(source);
  const sourceDigestBefore = digestTree(source);

  // ── 1. The verified run, with the capture.
  console.log('\n── 1. The verified arc: an accepted Signal, a Case judged per assertion, exit 0');
  const capturePath = join(scratch, 'first-run-ledger.jsonl');
  const first = invokeRunner({ sourceRepo: source, capturePath });
  console.log(`  the runner exited ${first.status} in ${(first.durationMs / 1000).toFixed(1)} s`);
  check(
    'the runner exits 0: the machinery held and the Case is verified',
    first.status === 0,
    quote(first),
  );
  check(
    'it read the committed acceptance and proposed no change',
    first.stdout.includes('the committed acceptance is current — the rescan proposes no change.'),
    quote(first),
  );
  check(
    'it played no hand: no declaration written, no acceptance act, only the Case Decision',
    prose(first).includes('This runner wrote no declaration and played no hand') &&
      prose(first).includes('This runner performed no acceptance act'),
  );
  check(
    'the Signal was accepted rather than deduplicated on a fresh committed history',
    !prose(first).includes('The Signal Gateway recognized this ask'),
  );
  check(
    'the test Check judged each declared assertion on its own name, all passing',
    TWIN_TEST_NAMES.every((name) => first.stdout.includes(`✓ ${name}`)),
    quote(first),
  );
  check(
    'it narrates the two facts separately — the words the eighth recorded act got wrong',
    prose(first).includes('Execution succeeded; verification passed.') &&
      !prose(first).includes('The Case is unrecorded'),
    quote(first),
  );
  check(
    'the coexistence proof held: every foreign file byte-identical but the ledger',
    /foreign files byte-identical: (\d+)\/\1\b/.test(first.stdout) &&
      first.stdout.includes('(every committed file except the ledger)'),
    quote(first),
  );
  check(
    'the appended ledger continued the committed prefix without a gap',
    prose(first).includes('still the byte-exact prefix') &&
      prose(first).includes('continuing without a gap'),
    quote(first),
  );
  check(
    'the source was left exactly as it was',
    prose(first).includes('source after: HEAD unchanged, working tree exactly as it was.'),
    quote(first),
  );
  check(
    'the copy, the sidecar and the pack directory are disposed',
    prose(first).includes('The copy, the sidecar, and the pack directory are disposed.'),
    quote(first),
  );
  check(
    'the capture was written to the file the operator named',
    existsSync(capturePath),
    capturePath,
  );

  const capturedBytes = existsSync(capturePath) ? readFileSync(capturePath, 'utf8') : '';
  const capturedContinuation = appendOnlyContinuation(committedLedgerAtStart, capturedBytes);
  check(
    'the captured bytes begin byte-exactly with the committed prefix, seq continuing',
    capturedContinuation.beginsWithPrefix &&
      capturedContinuation.appendedCount > 0 &&
      capturedContinuation.seqContinues,
    JSON.stringify(capturedContinuation),
  );
  check(
    'the twin source is byte-identical after the run: the runner reads and never writes',
    digestTree(source) === sourceDigestBefore &&
      headRevision(source) === sourceHeadBefore &&
      porcelain(source, { expand: true }).length === 0,
  );

  // The owner's own hand, never the runner's: the captured record is committed
  // because a person chose to keep it. The seam is checked above, before the
  // hand commits — the increment-14 discipline.
  const historyCommit = commitTwinRunHistory(source, capturedBytes);
  const committedAfterFirst = readFileSync(join(source, LEDGER_PATH), 'utf8');
  console.log(
    `  the owner committed the captured record as ${historyCommit.slice(0, 12)} — ` +
      `${ledgerEvents(committedAfterFirst).length} events now committed`,
  );

  // ── 2. The remembered ask, and the moving prefix.
  console.log('\n── 2. The remembered ask: the Signal deduplicated, capture unset, exit 0');
  const second = invokeRunner({ sourceRepo: source });
  console.log(`  the runner exited ${second.status} in ${(second.durationMs / 1000).toFixed(1)} s`);
  check(
    'the runner exits 0 against the grown committed history',
    second.status === 0,
    quote(second),
  );
  check(
    'the Signal Gateway recognized the ask and deduplicated it, granting no authority',
    prose(second).includes('The Signal Gateway recognized this ask') &&
      prose(second).includes('A remembered ask is still only an ask.'),
    quote(second),
  );
  check(
    'the prefix moved: the committed record now includes the first run',
    prose(second).includes(`from event ${ledgerEvents(committedAfterFirst).length}.`),
    quote(second),
  );
  check(
    'the Case is verified again, per assertion, on the grown history',
    prose(second).includes('Execution succeeded; verification passed.') &&
      TWIN_TEST_NAMES.every((name) => second.stdout.includes(`✓ ${name}`)),
    quote(second),
  );
  check(
    'nothing was captured, and the record evaporated with the copy — the default did not move',
    !prose(second).includes('handed to the owner’s keeping'),
    quote(second),
  );

  // The owner's own hand again: the manifest moves on and the committed
  // acceptance goes stale. A consumer-plausible change — the project raises
  // its node floor — and nothing else.
  const manifestPath = join(source, 'package.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.engines = { node: '>=24.15.0' };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  commit(source, 'raise the declared node floor — the acceptance has not caught up');

  // ── 3. The consumer's visible staleness.
  console.log("\n── 3. The rescan proposes a change: the consumer's own staleness, exit 0");
  const third = invokeRunner({ sourceRepo: source });
  console.log(`  the runner exited ${third.status} in ${(third.durationMs / 1000).toFixed(1)} s`);
  check(
    'the runner exits 0: a stale acceptance is the consumer’s fact, not a machinery deviation',
    third.status === 0,
    quote(third),
  );
  check(
    'the staleness is shown verbatim rather than smoothed over',
    prose(third).includes('THE RESCAN PROPOSES A CHANGE'),
    quote(third),
  );
  check(
    'nothing was re-accepted to make the mismatch go away',
    prose(third).includes('This runner performed no acceptance act') &&
      !prose(third).includes('Accepted Project Profile'),
    quote(third),
  );
  check(
    'the Run still verified: a stale profile fact is not a failing suite',
    prose(third).includes('Execution succeeded; verification passed.'),
    quote(third),
  );

  // The owner's own hand once more: the project breaks its own level-1 system.
  breakTwinSuite(source);

  // ── 4. The honest non-verified verdict.
  console.log('\n── 4. The honest verdict: the suite fails, the machinery holds, exit 2');
  const fourth = invokeRunner({ sourceRepo: source });
  console.log(`  the runner exited ${fourth.status} in ${(fourth.durationMs / 1000).toFixed(1)} s`);
  check(
    'the runner exits 2: the machinery held and the verdict is honestly not verified',
    fourth.status === 2,
    quote(fourth),
  );
  check(
    'the failing assertion is named, and the passing ones still pass',
    fourth.stdout.includes('✗ the level-1 record counts its facts') &&
      fourth.stdout.includes(`✓ ${TWIN_TEST_NAMES[0]}`) &&
      fourth.stdout.includes(`✓ ${TWIN_TEST_NAMES[2]}`),
    quote(fourth),
  );
  check(
    'the verdict is reported as the record, not repaired',
    prose(fourth).includes('Execution succeeded; verification failed.') &&
      prose(fourth).includes('This runner does not retry, mask, or fix'),
    quote(fourth),
  );
  check(
    'the machinery is reported as having held — exit 2 is not a runner failure',
    prose(fourth).includes('The machinery held: source untouched') &&
      !fourth.stderr.includes('The machinery deviated'),
    quote(fourth),
  );
  check(
    'the coexistence proof held on the non-verified run too',
    prose(fourth).includes('still the byte-exact prefix') &&
      prose(fourth).includes('source after: HEAD unchanged, working tree exactly as it was.'),
    quote(fourth),
  );

  // ── The twin, after four invocations.
  console.log('\n── The twin afterwards');
  check(
    'the twin’s working tree is clean: four runs, and not one wrote into it',
    porcelain(source, { expand: true }).length === 0,
    porcelain(source, { expand: true }).join(', '),
  );
  check(
    'every commit in the twin was the owner’s hand, never the runner’s',
    Number(
      spawnSync('git', ['rev-list', '--count', 'HEAD'], { cwd: source, encoding: 'utf8' }).stdout,
    ) === 7,
    spawnSync('git', ['log', '--oneline'], { cwd: source, encoding: 'utf8' }).stdout,
  );
} finally {
  disposeConsumer(source);
  sidecarInstall.dispose();
  disposeConsumer(packDir);
  rmSync(scratch, { recursive: true, force: true });
}

const wallClock = (Date.now() - wallClockStarted) / 1000;
console.log(
  `\n${checks - failures.length}/${checks} assertions passed — ${wallClock.toFixed(1)} s wall clock`,
);
if (failures.length > 0) {
  console.error(`\n${failures.length} assertion(s) failed:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(
  '\nThe arc held in all four branches, including the honest non-verified verdict at exit 2,\n' +
    'which no recorded act has ever taken. Against a twin — never against the real\n' +
    "consumer's bytes, the real machine, or a repository this one did not build.",
);
