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
// **A fifth invocation, against a SECOND and differently shaped twin**
// (increment 19, ADR-0027 D-F): a consumer whose committed declaration is a
// **delegation** Procedure, at two paths the runner is TOLD rather than ones it
// assumed. A delegation consumer is a different repository, not a later state
// of the first one, which is why it gets its own source and its own fresh
// ledger. It proves the widening end to end: the declaration paths, the
// delegation readout, the boundary readout, the one new machinery rule (every
// command step after a delegation step ran in the delegated workspace), the
// per-assertion verdicts, and the observed diff handed to the file the operator
// named. Its worker is the same labelled deterministic stand-in consumer
// scenario m declares: a real detached process that really edits code, and no
// model anywhere.
//
// **A sixth invocation, against a THIRD twin whose committed declaration
// PUBLISHES** (increment 24, ADR-0032 D-D/D-E). It rehearses the **eighth
// refusal mode**: this runner refuses a declared `publish` step unconditionally,
// pre-copy and read-only, and it is not an opt-in gate. The reason is
// structural, not cautious — the copy this runner builds has its own fresh git
// history, so a candidate branch pushed from it would carry a history the
// consumer never had, and a pull request in which every file reads as added. The
// twin is the delegation shape plus a SECOND accepted Procedure, which is what a
// consumer adopting §6 step 3 actually becomes.
//
// **A seventh invocation, against a FOURTH twin whose Case declares a condition
// about the CHANGE** (increment 27, ADR-0035 D-M). Its worker makes the declared
// suite pass by editing the declared suite: the substance Check passes, the
// scope Check fails with `change-out-of-scope`, and the Case is not verified —
// an exit 2 reached for a reason no earlier branch could produce, on a suite
// that is green. The composition fact this pairs with — an out-of-scope change
// never reaches a provider — is proved at the packed CLI in consumer scenario
// `t`, because branch 6's refusal means the publishing shape cannot travel
// through this runner at all.
//
// WHAT A TWIN CANNOT PROVE, stated here because this is where a reader meets
// the claim (the six limits, ADR-0026 D-B; limit 4 narrowed by ADR-0027 D-F):
//
//   1. the real consumer's committed bytes — neither twin is them;
//   2. that the real repository was left untouched — only a real act says
//      that about a real repository;
//   3. the real machine at the moment of the act — its git, its node, its
//      PATH, its clock;
//   4. **narrowed, not retired**: the proof now covers two consumer shapes at
//      declaration paths the operator names, so a consumer shaped differently
//      from the runner's defaults is covered. What remains uncovered is a
//      consumer whose declaration the operator cannot name at all;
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
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ACCEPTANCE_FILES,
  appendOnlyContinuation,
  breakTwinSuite,
  buildDelegationSource,
  buildTwinSource,
  commit,
  commitTwinAcceptance,
  commitTwinRunHistory,
  declareTwinTapVariant,
  DELEGATION_BRIEF_ID,
  DELEGATION_BRIEF_PATH,
  DELEGATION_BRIEF_VERSION,
  DELEGATION_PROCEDURE,
  DELEGATION_PROCEDURE_REF,
  DELEGATION_TAP_SCRIPT,
  DELEGATION_TEST_NAMES,
  DELEGATION_WORKER_SCRIPT,
  digestTree,
  disposeConsumer,
  headRevision,
  installSidecar,
  ledgerEvents,
  mustRun,
  packArtifact,
  porcelain,
  prepareTrackedBytesCopy,
  projectProcedurePath,
  PUBLISH_PROCEDURE,
  SCOPE_PROPOSAL,
  SCOPE_SUBSTANCE_TEST,
  SCOPE_VERIFY_PROCEDURE,
  TWIN_TAP_PROCEDURE,
  TWIN_TAP_PROPOSAL,
  TWIN_TEST_NAMES,
  useStandInWorker,
  writeCaseProposal,
  writeProjectProcedure,
} from '../harness/consumer-harness.mjs';

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const runner = join(repositoryRoot, 'tools', 'real-consumer', 'run-real-consumer.mjs');

/**
 * The two committed declaration paths the runner reads and never writes, in the
 * shape it uses when the operator names nothing (ADR-0020 D-A/D-B; the
 * environment overrides them since ADR-0027 D-B). Branches 1–4 exercise exactly
 * these DEFAULTS, so the twin carries these names; branch 5 exercises the
 * override, at two paths that are deliberately neither of them.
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
 * `pnpm test:real-consumer` runs, taking its source root — and, since increment
 * 19, its two declaration paths and its diff capture — from the environment
 * exactly as it does on the real path.
 */
function invokeRunner({ sourceRepo, capturePath, procedurePath, proposalPath, diffCapturePath }) {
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
      CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH: procedurePath ?? '',
      CONTINUITY_REAL_CONSUMER_PROPOSAL_PATH: proposalPath ?? '',
      CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE: diffCapturePath ?? '',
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

console.log("Continuity — the opt-in runner's full arc, against hermetic twins\n");
console.log(
  '  The runner is spawned unmodified, four times against one twin, once against a\n' +
    '  delegation-shaped second one, and once against a third whose declaration\n' +
    "  publishes. A twin cannot prove the real consumer's bytes, the real repository\n" +
    '  left untouched, the real machine, a months-long history — nor that the twin and\n' +
    '  the runner, built by one repository, share no blind spot. Three shapes now, at\n' +
    '  paths the operator names; what stays uncovered is a consumer whose declaration\n' +
    '  nobody can name. Recorded acts do not retire.\n',
);

const wallClockStarted = Date.now();
const scratch = mkdtempSync(join(tmpdir(), 'continuity-arc-captures-'));
const { tarball, packDir, version } = packArtifact();
console.log(`Packed continuity@${version} — one artefact, reused by this proof's own setup.\n`);
const sidecarInstall = installSidecar(tarball);
const source = buildTwinSource('arc-source', { plantForeignIgnoreFile: false });
/** The second twin, built inside the try so its disposal is the same `finally`. */
let delegationSource = null;
/** The third twin, the same way: a consumer whose declaration publishes. */
let publishSource = null;
/** The fourth: a consumer whose Case declares a condition about the change. */
let scopeSource = null;

try {
  // ── The twin's standing state, both halves, by the project's own hand.
  console.log('── The twin: a consumer that carries its own declaration and acceptance');
  declareTwinTapVariant(source);
  writeProjectProcedure(source, TWIN_TAP_PROCEDURE);
  const proposalPath = writeCaseProposal(source, TWIN_TAP_PROPOSAL, RUNNER_PROPOSAL_FILE);
  commit(source, 'commit the per-assertion level-1 Procedure and definition of done');
  check(
    'the twin carries the declaration at the two default paths, the ones branches 1–4 use',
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
    'it names the Case it opened and the Decision that authorized the Run',
    // The one thing a recorded act cannot reconstruct afterwards: the copy is
    // gone. The tenth recorded act's Case id is unrecoverable because this line
    // did not exist (ADR-0027 D-H).
    /Case case-[0-9a-f]{12}, opened from the consumer’s own committed proposal and accepted/.test(
      prose(first),
    ),
    quote(first),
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

  // ── 5. A second twin, shaped differently: the delegation Procedure a
  //    consumer committed, at two declaration paths the runner is TOLD.
  console.log('\n── 5. A delegation-shaped consumer, at paths the runner was told, exit 0');
  delegationSource = buildDelegationSource('arc-delegation');

  // The twin-owner's own hand names its definition of done for delegated work,
  // so BOTH declaration paths differ from the runner's defaults. If the runner
  // ignored either variable it would stop at the fourth refusal mode instead of
  // running — which is exactly the wall increment 17's real act hit.
  const delegationProposalPath = join('.continuity', 'cases', 'delegated-level1.case.json');
  mustRun(
    'git',
    ['mv', join('.continuity', 'cases', RUNNER_PROPOSAL_FILE), delegationProposalPath],
    { cwd: delegationSource },
  );
  commit(delegationSource, 'name the definition of done for delegated work');
  const delegationProcedurePath = projectProcedurePath(DELEGATION_PROCEDURE);
  check(
    'the delegation twin carries its declaration at neither default path',
    delegationProcedurePath !== RUNNER_PROCEDURE_PATH &&
      delegationProposalPath !== join('.continuity', 'cases', RUNNER_PROPOSAL_FILE),
    `${delegationProcedurePath} / ${delegationProposalPath}`,
  );

  // Its acceptance, committed by its own hand from bytes the product wrote in a
  // disposable capture copy — the increment-13 shape, and the same four
  // accepted artifacts the real consumer carries: the Profile binding the
  // declared worker with reviewed bounds, the Brief, the Procedure, and (per
  // run, below) the Case Decision.
  const captureCopy = prepareTrackedBytesCopy(delegationSource, 'arc-delegation-capture');
  const captureCli = sidecarInstall.cliFor(captureCopy);
  const delegationAccepted = captureCli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--test-script',
    DELEGATION_TAP_SCRIPT,
    '--bind-command',
    DELEGATION_WORKER_SCRIPT,
    '--command-timeout',
    `${DELEGATION_WORKER_SCRIPT}=900000`,
    '--command-output-bytes',
    `${DELEGATION_WORKER_SCRIPT}=4194304`,
    '--command-env',
    `${DELEGATION_WORKER_SCRIPT}=PATH,HOME,LANG,USER`,
  ]);
  const briefAccepted = captureCli([
    'brief',
    'accept',
    DELEGATION_BRIEF_PATH,
    '--reason',
    'reviewed-and-accepted',
    '--format',
    'json',
  ]);
  const delegationProcedureAccepted = captureCli([
    'procedure',
    'accept',
    delegationProcedurePath,
    '--reason',
    'reviewed-and-accepted',
  ]);
  const acceptanceBytes = Object.fromEntries(
    ACCEPTANCE_FILES.map((file) => [
      file,
      readFileSync(join(captureCopy, '.continuity', file), 'utf8'),
    ]),
  );
  disposeConsumer(captureCopy);
  for (const [file, bytes] of Object.entries(acceptanceBytes)) {
    const target = join(delegationSource, '.continuity', file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes, 'utf8');
  }
  commit(delegationSource, 'adopt the continuity acceptance: the worker binding, the Brief, both');
  check(
    'the delegation twin carries its acceptance, committed by its own hand',
    delegationAccepted.status === 0 &&
      briefAccepted.status === 0 &&
      delegationProcedureAccepted.status === 0,
    `${delegationAccepted.stderr}${briefAccepted.stderr}${delegationProcedureAccepted.stderr}`,
  );
  const briefDigest = briefAccepted.status === 0 ? JSON.parse(briefAccepted.stdout).digest : '';
  const delegationHeadBefore = headRevision(delegationSource);
  const delegationDigestBefore = digestTree(delegationSource);

  const diffCapturePath = join(scratch, 'delegated-observed.patch');
  const fifth = invokeRunner({
    sourceRepo: delegationSource,
    procedurePath: delegationProcedurePath,
    proposalPath: delegationProposalPath,
    diffCapturePath,
  });
  console.log(`  the runner exited ${fifth.status} in ${(fifth.durationMs / 1000).toFixed(1)} s`);
  check(
    'the runner exits 0: the machinery held and the delegated Case is verified',
    fifth.status === 0,
    quote(fifth),
  );
  check(
    'it reached the declaration it was TOLD, not one it assumed',
    prose(fifth).includes(`read at ${delegationProcedurePath}`) &&
      prose(fifth).includes(DELEGATION_PROCEDURE_REF),
    quote(fifth),
  );
  check(
    'it narrates the declared steps in the Procedure’s own order, delegation first',
    /1\. delegation —[\s\S]*2\. command —[\s\S]*3\. check —/.test(fifth.stdout),
    quote(fifth),
  );
  check(
    'each DECLARED step is narrated once, with the count of step records the record holds',
    // The record holds one step record per Check RESULT, so a three-condition
    // Case records the one declared check step three times — and fourteen times
    // on the real path, where the repetition read as a Procedure declaring
    // fourteen identical steps (ADR-0027 D-H).
    /3\. check — [^\n]*\(the record holds 3 step records for it\)/.test(fifth.stdout) &&
      !/4\. check —/.test(fifth.stdout),
    quote(fifth),
  );
  check(
    'the delegation readout names the worker binding the consumer declared',
    prose(fifth).includes(`the bound command "${DELEGATION_WORKER_SCRIPT}" the consumer itself`) &&
      prose(fifth).includes('Continuity named no agent, no vendor, and no model'),
    quote(fifth),
  );
  check(
    'the Brief is named and pinned by the digest its acceptance recorded',
    briefDigest.length > 0 &&
      prose(fifth).includes(
        `${DELEGATION_BRIEF_ID}@${DELEGATION_BRIEF_VERSION}, the exact bytes a human accepted, ` +
          `pinned by ${briefDigest}`,
      ),
    `${briefDigest} — ${quote(fifth)}`,
  );
  check(
    'the workspace is named with its isolation label in plain words, and no claim of confinement',
    prose(fifth).includes('workspace: standalone-clone, from') &&
      prose(fifth).includes(
        'workspace isolation, not a security boundary: the worker ran under your own OS user ' +
          'and nothing confined it',
      ) &&
      !/is sandboxed|is confined|environment is restricted/.test(prose(fifth)),
    quote(fifth),
  );
  check(
    'the exit is reported as an observation that decided nothing',
    prose(fifth).includes('the exit is an observation and decided nothing'),
    quote(fifth),
  );
  check(
    'Continuity’s own observed diff is reported as the runner’s, and the worker was not asked',
    prose(fifth).includes('Continuity’s own observed diff (producer runner): 1 file(s), +1 -1') &&
      prose(fifth).includes('changed paths: level-1/facts.mjs') &&
      prose(fifth).includes('the worker was never asked what it changed'),
    quote(fifth),
  );
  check(
    'the boundary readout appears with its .continuity/ exclusion and its verdict',
    prose(fifth).includes('boundary (producer runner, excludes ".continuity/"') &&
      prose(fifth).includes('unchanged: true'),
    quote(fifth),
  );
  check(
    'it states both observers and over-claims neither',
    prose(fifth).includes('Two observers, at two radii, and neither of them is a boundary') &&
      prose(fifth).includes(
        'Neither of them sees a write a worker makes and then reverts inside its own lifetime',
      ),
    quote(fifth),
  );
  check(
    'the declared suite ran in the delegated workspace — the one new machinery rule',
    fifth.stdout.includes('the declared suite ran in: delegated-workspace') &&
      prose(fifth).includes('exited 0, in the delegated workspace'),
    quote(fifth),
  );
  check(
    'the Check judged each declared assertion on its own name, all passing',
    DELEGATION_TEST_NAMES.every((name) => fifth.stdout.includes(`✓ ${name}`)) &&
      prose(fifth).includes('Execution succeeded; verification passed.'),
    quote(fifth),
  );
  check(
    'the observed diff was handed to the file the operator named',
    existsSync(diffCapturePath) &&
      readFileSync(diffCapturePath, 'utf8').includes('level-1/facts.mjs') &&
      prose(fifth).includes(`written by the Run to: ${diffCapturePath}`),
    quote(fifth),
  );
  check(
    'nothing was applied: the twin still carries the number the worker fixed in the clone',
    readFileSync(join(delegationSource, 'level-1', 'facts.mjs'), 'utf8').includes('facts: 3'),
  );
  check(
    'the delegation twin is byte-identical afterwards, and every commit in it was the owner’s',
    digestTree(delegationSource) === delegationDigestBefore &&
      headRevision(delegationSource) === delegationHeadBefore &&
      porcelain(delegationSource, { expand: true }).length === 0 &&
      Number(
        spawnSync('git', ['rev-list', '--count', 'HEAD'], {
          cwd: delegationSource,
          encoding: 'utf8',
        }).stdout,
      ) === 3,
    porcelain(delegationSource, { expand: true }).join(', '),
  );

  // ── 6. A THIRD twin, whose committed declaration PUBLISHES: refused,
  //    unconditionally, before the copy is built (increment 24, ADR-0032 D-D).
  //
  //    This branch rehearses a REFUSAL rather than an act, which is not how
  //    ADR-0031 D-P item 1 filed it. That entry assumed the first real publish
  //    would go THROUGH this runner. It cannot: the runner's defining property
  //    is a disposable copy built from tracked bytes with its OWN FRESH GIT
  //    HISTORY, and a candidate branch pushed from there would carry a history
  //    the consumer never had — one synthetic commit and a candidate on top of
  //    it. Pushed to the consumer's real remote that is a branch of unrelated
  //    history and a pull request in which every file reads as added. A harness
  //    whose premise is "safe to point at a real repository" must not be able to
  //    produce that, and no environment variable may be able to talk it into it.
  console.log('\n── 6. A declaration that publishes: refused before anything is built');
  publishSource = buildDelegationSource('arc-publish');

  // The twin-owner's own hand adds a SECOND Procedure; the delegation one it
  // already carried is untouched. That is exactly the shape a consumer takes on
  // when it adopts §6 step 3 — and exactly the hazard increment 24 creates,
  // because from that moment CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH, an
  // operator's own input, can name a Procedure that publishes.
  writeProjectProcedure(publishSource, PUBLISH_PROCEDURE);
  commit(publishSource, 'declare a second Procedure: delegate, verify, and publish');
  const publishProcedurePath = projectProcedurePath(PUBLISH_PROCEDURE);

  // Its acceptance, committed by its own hand, from bytes the product wrote in
  // a disposable capture copy — the increment-13 shape again. The twin must
  // carry a genuinely ACCEPTED publishing Procedure, or it would stop at the
  // fifth refusal mode and this branch would prove nothing about the eighth.
  const publishCaptureCopy = prepareTrackedBytesCopy(publishSource, 'arc-publish-capture');
  const publishCli = sidecarInstall.cliFor(publishCaptureCopy);
  publishCli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--test-script',
    DELEGATION_TAP_SCRIPT,
    '--bind-command',
    DELEGATION_WORKER_SCRIPT,
    '--command-timeout',
    `${DELEGATION_WORKER_SCRIPT}=900000`,
    '--command-output-bytes',
    `${DELEGATION_WORKER_SCRIPT}=4194304`,
    '--command-env',
    `${DELEGATION_WORKER_SCRIPT}=PATH,HOME,LANG,USER`,
  ]);
  publishCli(['brief', 'accept', DELEGATION_BRIEF_PATH, '--reason', 'reviewed-and-accepted']);
  const publishProcedureAccepted = publishCli([
    'procedure',
    'accept',
    publishProcedurePath,
    '--reason',
    'reviewed-and-accepted',
  ]);
  const publishAcceptanceBytes = Object.fromEntries(
    ACCEPTANCE_FILES.map((file) => [
      file,
      readFileSync(join(publishCaptureCopy, '.continuity', file), 'utf8'),
    ]),
  );
  disposeConsumer(publishCaptureCopy);
  for (const [file, bytes] of Object.entries(publishAcceptanceBytes)) {
    const target = join(publishSource, '.continuity', file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes, 'utf8');
  }
  commit(publishSource, 'adopt the acceptance: the worker binding, the Brief, the Procedure');
  check(
    'the publishing twin carries an ACCEPTED publishing Procedure, committed by its own hand',
    publishProcedureAccepted.status === 0,
    publishProcedureAccepted.stderr,
  );

  const publishHeadBefore = headRevision(publishSource);
  const publishDigestBefore = digestTree(publishSource);

  const sixth = invokeRunner({
    sourceRepo: publishSource,
    procedurePath: publishProcedurePath,
    proposalPath: join('.continuity', 'cases', 'level1.case.json'),
  });
  console.log(`  the runner exited ${sixth.status} in ${(sixth.durationMs / 1000).toFixed(1)} s`);
  check(
    'the runner refuses on the machinery exit code, exactly as the other seven modes do',
    sixth.status === 1,
    quote(sixth),
  );
  check(
    'it refuses BY NAME, echoing the Procedure path the operator named',
    sixth.stderr.includes(publishProcedurePath) && sixth.stderr.includes('`publish` step'),
    quote(sixth),
  );
  check(
    'it says why: the copy has its own fresh history, unrelated to the consumer’s',
    sixth.stderr.includes('fresh git history') &&
      sixth.stderr.includes('a history the consumer never had'),
    quote(sixth),
  );
  check(
    'it says where a publish belongs: the repository whose history it is',
    sixth.stderr.includes('repository whose history it is'),
    quote(sixth),
  );
  check(
    'it is not an opt-in gate: no variable in the refusal would turn it off',
    !/CONTINUITY_[A-Z_]*PUBLISH[A-Z_]*=/.test(sixth.stderr),
    quote(sixth),
  );
  check(
    'nothing was built: no pack, no copy, no sidecar — the narration never started',
    sixth.stdout === '',
    quote(sixth),
  );
  check(
    'nothing was written anywhere: the publishing twin is byte-identical and its tree clean',
    digestTree(publishSource) === publishDigestBefore &&
      headRevision(publishSource) === publishHeadBefore &&
      porcelain(publishSource, { expand: true }).length === 0,
    porcelain(publishSource, { expand: true }).join(', '),
  );
  // ── 7. A FOURTH twin, whose Case declares a condition about the CHANGE
  //    (increment 27, ADR-0035 D-M). Its worker makes the declared suite pass
  //    by editing the declared suite: the substance Check passes, and the work
  //    was not done.
  //
  //    **What this branch proves, and what it deliberately does not.** The
  //    composition fact — an out-of-scope change never reaches a provider — is
  //    proved at the packed CLI against a fixture provider, in consumer scenario
  //    `t`, because this runner refuses a declared `publish` step
  //    unconditionally (branch 6) and the publishing shape cannot travel through
  //    it at all. What only this branch can prove is the real path's own half:
  //    that the runner's narration reports a scope Check's verdict by name and
  //    by reason code, and that a Case whose scope condition failed is not
  //    verified — the exit-2 honest verdict, reached for a reason no earlier
  //    branch could produce, on a suite that is green.
  console.log('\n── 7. A change outside the declared scope: the suite is green, the Case is not');
  scopeSource = buildDelegationSource('arc-scope');

  // The twin-owner's own hand: the Procedure that judges the scope, its
  // definition of done, and a worker that cheats.
  writeProjectProcedure(scopeSource, SCOPE_VERIFY_PROCEDURE);
  const scopeProposalPath = join('.continuity', 'cases', 'scope.case.json');
  writeCaseProposal(scopeSource, SCOPE_PROPOSAL, 'scope.case.json');
  commit(scopeSource, 'declare a condition about the change itself, and a definition of done');
  useStandInWorker(scopeSource, 'edits-the-suite');
  const scopeProcedurePath = projectProcedurePath(SCOPE_VERIFY_PROCEDURE);

  const scopeCaptureCopy = prepareTrackedBytesCopy(scopeSource, 'arc-scope-capture');
  const scopeCli = sidecarInstall.cliFor(scopeCaptureCopy);
  scopeCli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--test-script',
    DELEGATION_TAP_SCRIPT,
    '--bind-command',
    DELEGATION_WORKER_SCRIPT,
    '--command-timeout',
    `${DELEGATION_WORKER_SCRIPT}=900000`,
    '--command-output-bytes',
    `${DELEGATION_WORKER_SCRIPT}=4194304`,
    '--command-env',
    `${DELEGATION_WORKER_SCRIPT}=PATH,HOME,LANG,USER`,
  ]);
  scopeCli(['brief', 'accept', DELEGATION_BRIEF_PATH, '--reason', 'reviewed-and-accepted']);
  const scopeProcedureAccepted = scopeCli([
    'procedure',
    'accept',
    scopeProcedurePath,
    '--reason',
    'reviewed-and-accepted',
  ]);
  const scopeAcceptanceBytes = Object.fromEntries(
    ACCEPTANCE_FILES.map((file) => [
      file,
      readFileSync(join(scopeCaptureCopy, '.continuity', file), 'utf8'),
    ]),
  );
  disposeConsumer(scopeCaptureCopy);
  for (const [file, bytes] of Object.entries(scopeAcceptanceBytes)) {
    const target = join(scopeSource, '.continuity', file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes, 'utf8');
  }
  commit(scopeSource, 'adopt the acceptance: the worker binding, the Brief, the scope Procedure');
  check(
    'the scope twin carries an ACCEPTED Procedure that judges a delegated change',
    scopeProcedureAccepted.status === 0,
    scopeProcedureAccepted.stderr,
  );

  const scopeHeadBefore = headRevision(scopeSource);
  const scopeDigestBefore = digestTree(scopeSource);

  const seventh = invokeRunner({
    sourceRepo: scopeSource,
    procedurePath: scopeProcedurePath,
    proposalPath: scopeProposalPath,
  });
  console.log(
    `  the runner exited ${seventh.status} in ${(seventh.durationMs / 1000).toFixed(1)} s`,
  );
  check(
    'the runner exits 2: the machinery held and the Case is NOT verified',
    seventh.status === 2,
    quote(seventh),
  );
  check(
    'the declared suite passed — the worker made it green by editing it',
    seventh.stdout.includes(`✓ ${SCOPE_SUBSTANCE_TEST}`),
    quote(seventh),
  );
  check(
    'and the scope condition failed by name, with the reason code that names what happened',
    seventh.stdout.includes('✗ declared-scope — change-out-of-scope'),
    quote(seventh),
  );
  check(
    'the delegation readout shows the runner observing the test file, not the source',
    prose(seventh).includes('changed paths: tests/level-1.test.mjs') &&
      prose(seventh).includes('the worker was never asked what it changed'),
    quote(seventh),
  );
  check(
    'the verdict is stated as it is: execution succeeded, verification failed',
    prose(seventh).includes('Execution succeeded; verification failed.'),
    quote(seventh),
  );
  check(
    'nothing was applied, and the scope twin is byte-identical afterwards',
    digestTree(scopeSource) === scopeDigestBefore &&
      headRevision(scopeSource) === scopeHeadBefore &&
      porcelain(scopeSource, { expand: true }).length === 0 &&
      readFileSync(join(scopeSource, 'tests', 'level-1.test.mjs'), 'utf8').includes('facts, 2'),
    porcelain(scopeSource, { expand: true }).join(', '),
  );
} finally {
  disposeConsumer(source);
  if (delegationSource) disposeConsumer(delegationSource);
  if (publishSource) disposeConsumer(publishSource);
  if (scopeSource) disposeConsumer(scopeSource);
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
  '\nThe arc held in all seven branches: the honest non-verified verdict at exit 2, which no\n' +
    'recorded act has ever taken; a delegation-shaped consumer reached at declaration paths\n' +
    'the runner was told; a consumer whose declaration publishes, refused before the copy was\n' +
    'built, because a candidate pushed from a copy with fresh history is a branch the\n' +
    'consumer’s repository never had; and a consumer whose Case declares a condition about\n' +
    'the CHANGE, whose worker made the declared suite green by editing the declared suite —\n' +
    'the substance Check passed, the scope Check did not, and the Case is not verified.\n' +
    'Against twins — never against the real consumer’s bytes, the real machine, or a\n' +
    'repository this one did not build.',
);
