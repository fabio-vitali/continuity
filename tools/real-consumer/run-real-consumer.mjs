#!/usr/bin/env node
// The opt-in real-consumer runner (increment 10, ADR-0018; per-assertion
// shape since increment 11, ADR-0019; reading the consumer's own committed
// declaration since increment 12, ADR-0020; reading its committed acceptance
// since increment 13, ADR-0021).
//
// It drives the exact machinery consumer-test scenarios k and l assert and
// demo scenarios L and M narrate — the tracked-bytes archive copy, the
// sidecar install, the rescan preview against the committed acceptance, the
// per-assertion Case judged by the test Check, the append-only coexistence
// proof, the opt-in ledger capture, disposal — against the REAL consumer
// repository.
//
// Since increment 19 (ADR-0027 D-B) the operator names the consumer's two
// DECLARATION PATHS at the moment of use, with today's constants as the
// defaults, exactly as the source root and the capture path are named. There
// is deliberately NO MODE SELECTOR and no classification of Procedures into
// kinds: a Procedure is a list of steps and the executor of each step is
// already in the record, so this runner narrates WHAT THE RUN RECORDED, in the
// record's own order, and asserts only what the record actually contains. A
// tool that classifies would be deciding; this one reads.
//
// **Continuity invokes no model here and this runner spends nothing itself.** A
// `delegation` step runs the consumer's OWN declared worker, which on a real
// repository may be a real coding agent spending the owner's own budget — that
// is the consumer's declaration and the consumer's cost, never this runner's
// choice. A Procedure carrying an `inference` step, which would have Continuity
// itself invoke a model and spend, is refused by name before anything is built
// (the seventh refusal mode, ADR-0027 D-D).
//
// **And this runner never publishes.** A Procedure carrying a `publish` step is
// refused by name, unconditionally and with no opt-in, before anything is built
// (the eighth refusal mode, ADR-0032 D-D). The copy below has its own fresh git
// history, so a candidate branch pushed from it would be a branch the consumer's
// repository never had. A publish belongs in the repository whose history it is.
//
// Both halves of the consumer's standing state are read from its own tracked
// bytes at HEAD, committed by its owner-authorized hand: the DECLARATION
// (a Procedure and the definition of done, since ADR-0020)
// and the ACCEPTANCE (the accepted Project Profile binding the TAP variant,
// and the committed ledger the per-run history appends after, since
// ADR-0021). This runner writes no declaration, performs no acceptance act,
// and selects nothing: it reads. The only thing it accepts is the per-run
// human-floor Case Decision. If the source does not carry either half, the
// runner refuses loudly — it never quietly writes or re-accepts anything on
// the consumer's behalf. Since ADR-0022 the operator may also name a fresh
// file OUTSIDE the source repository to receive the post-run ledger's bytes
// before disposal — the record whose committing is the owner's choice and
// the owner's hand, never this runner's; unset, the record evaporates with
// the copy, and that evaporation stays the default.
//
// It is NEVER part of `verify`, `test`, `test:consumer`, or `demo`. It is
// gated exactly as the live test is gated: it refuses loudly unless
// CONTINUITY_REAL_CONSUMER=1 is set and CONTINUITY_REAL_CONSUMER_ROOT names
// an existing git repository. The operator names the source at the moment of
// use; no default path exists (ADR-0019 D-E). The declaration paths and the
// two capture paths are named the same way, and every one of them is judged
// before anything is packed, copied or installed.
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
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, normalize, resolve, sep } from 'node:path';

import { EXIT_MACHINERY, runnerExitCode } from './exit-codes.mjs';

import {
  appendOnlyContinuation,
  digestContinuityFiles,
  disposeConsumer,
  installSidecar,
  ledgerEvents,
  mustRun,
  packArtifact,
  porcelain,
  prepareTrackedBytesCopy,
  run,
} from '../harness/consumer-harness.mjs';

/**
 * The consumer's committed declaration — two relative product paths this
 * runner reads and never writes (ADR-0020 D-A/D-B): a Procedure and the
 * definition of done, committed in the consumer's own tree by its
 * owner-authorized hand. The Procedure reference passed to the Run and the
 * completion-condition count come from these files' own content; the runner
 * performs no byte or content check of them against anything — the product's
 * own validation (`case open --from`, the acceptance digest pinned at load) is
 * the gate, and whose declaration this is stays the consumer's.
 *
 * These two constants are the DEFAULTS since increment 19 (ADR-0027 D-B): the
 * operator may name either path in the environment, and unset behaves
 * byte-identically to the two hard-coded names the runner carried before.
 * A consumer with two accepted Procedures — as the real one now has — can be
 * driven through either without a hand-written driver outside this repository,
 * which is what the first real delegated run needed and did not have.
 */
const DEFAULT_PROCEDURE_PATH =
  '.continuity/procedures/project.verify-declared-level1-tests.1.0.0.procedure.json';
const DEFAULT_PROPOSAL_PATH = '.continuity/cases/level1.case.json';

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

/**
 * Where a `command` step ran, in the record's own vocabulary, spelled out. The
 * field is absent on a step for which the question does not arise, and this
 * says so rather than guessing a default.
 */
function whereItRan(step) {
  if (step.workspace === 'delegated-workspace') return 'the delegated workspace';
  if (step.workspace === 'consumer-root') return 'the consumer’s own tree (this disposable copy)';
  return 'a tree the record does not name';
}

/** The isolation label the record carries, in plain words rather than as a slug. */
function isolationInPlainWords(isolation) {
  return isolation === 'workspace-isolation-not-a-security-boundary'
    ? 'workspace isolation, not a security boundary: the worker ran under your own OS user and ' +
        'nothing confined it'
    : `the record labels this workspace "${isolation}"`;
}

/**
 * The delegation readout (ADR-0027 D-B): everything `delegation_result` carries,
 * printed in this runner's own voice, and nothing this runner inferred. Every
 * line here is an OBSERVATION — the exit code included — and the declared Checks
 * are the only verdict (invariant 6).
 */
function narrateDelegation(step) {
  const observed = step.delegation_result;
  if (!observed) {
    say('       the record carries no delegation observation for this step.');
    return;
  }
  say(
    `       worker: the bound command "${observed.worker_ref}" the consumer itself declared — ` +
      'Continuity named no agent, no vendor, and no model.',
  );
  say(
    `       Brief: ${observed.brief.brief_id}@${observed.brief.version}, the exact bytes a ` +
      `human accepted, pinned by ${observed.brief.digest}`,
  );
  say(`       workspace: ${observed.workspace.kind}, from ${observed.workspace.base_revision}`);
  say(`         ${isolationInPlainWords(observed.workspace.isolation)}.`);
  say(
    `       exit ${observed.exit_code ?? 'none'}, signal ${observed.signal ?? 'none'}, timed out ` +
      `${observed.timed_out}, ${observed.duration_ms} ms`,
  );
  say('         the exit is an observation and decided nothing.');
  say(
    `       what the worker printed: ${observed.stdout.bytes} bytes of stdout and ` +
      `${observed.stderr.bytes} bytes of stderr, producer ${observed.stdout.producer} — ` +
      'recorded as Proof and read by nothing.',
  );
  say(
    `       Continuity’s own observed diff (producer ${observed.diff.producer}): ` +
      `${observed.diff.files_changed} file(s), +${observed.diff.insertions} ` +
      `-${observed.diff.deletions}`,
  );
  say(
    wrap(
      `changed paths: ${observed.diff.changed_paths.join(', ') || '(none)'}` +
        `${observed.diff.paths_truncated ? ' (the path list was truncated)' : ''}`,
      '         ',
    ),
  );
  say(
    `         patch evidence: ${observed.diff.patch.digest} (${observed.diff.patch.bytes} bytes, ` +
      `truncated ${observed.diff.patch.truncated})`,
  );
  say('         the worker was never asked what it changed.');
  say(
    `       boundary (producer ${observed.boundary.producer}, excludes ` +
      `${JSON.stringify(observed.boundary.excludes)} — the Run writes its own record there):`,
  );
  for (const [when, reading] of [
    ['before', observed.boundary.before],
    ['after ', observed.boundary.after],
  ]) {
    say(
      `         ${when}: HEAD ${reading.head}, changed ` +
        `${JSON.stringify(reading.changed_paths)}` +
        `${reading.paths_truncated ? ' (truncated)' : ''}`,
    );
  }
  say(`         unchanged: ${observed.boundary.unchanged}`);
  say();
  say(
    wrap(
      'Two observers, at two radii, and neither of them is a boundary. The product’s boundary ' +
        'observation above watches THIS DISPOSABLE COPY across the worker’s lifetime. This ' +
        'runner’s own coexistence proof and its source-untouched checks below watch the REAL ' +
        'consumer repository across the whole run — which the product cannot see at all, ' +
        'because the product is running against the copy. Neither of them sees a write a worker ' +
        'makes and then reverts inside its own lifetime.',
      '       ',
    ),
  );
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

/**
 * A declaration path the operator named (ADR-0027 D-B), judged before anything
 * is packed, copied or installed. Two rules about its shape, each refused by
 * name: it is **relative to the consumer's own root**, so an absolute path is
 * refused, and it may not climb out with `..` — this runner reads a consumer's
 * TRACKED BYTES AT HEAD, and a path that escapes that is not a declaration.
 * Existence at HEAD is the fourth refusal mode's business, below.
 *
 * Unlike the capture refusals — whose whole point is never echoing a path —
 * these name the path the operator typed. A declaration path is their own input
 * about their own repository, and a refusal that hides it is unusable.
 */
function declarationPath(variable, value, fallback) {
  const named = (value ?? '').trim();
  if (named.length === 0) return fallback;
  if (isAbsolute(named)) {
    console.error(
      `${variable} must name a path relative to the consumer’s own root, and “${named}” is ` +
        'absolute. This runner reads the consumer’s tracked bytes at HEAD, so a declaration is ' +
        'always a path inside that repository — name it the way the consumer’s own tree does, ' +
        'e.g. .continuity/procedures/<id>.<version>.procedure.json. This runner refuses loudly ' +
        'rather than skipping.',
    );
    process.exit(EXIT_MACHINERY);
  }
  const normalized = normalize(named);
  if (normalized.split(sep).some((segment) => segment === '..')) {
    console.error(
      `${variable} must name a path inside the consumer’s own root, and “${named}” climbs out ` +
        'of it. This runner reads the consumer’s tracked bytes at HEAD; a path that leaves that ' +
        'tree names no declaration this runner could read. This runner refuses loudly rather ' +
        'than skipping.',
    );
    process.exit(EXIT_MACHINERY);
  }
  return normalized;
}

const procedurePath = declarationPath(
  'CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH',
  process.env['CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH'],
  DEFAULT_PROCEDURE_PATH,
);
const proposalPath = declarationPath(
  'CONTINUITY_REAL_CONSUMER_PROPOSAL_PATH',
  process.env['CONTINUITY_REAL_CONSUMER_PROPOSAL_PATH'],
  DEFAULT_PROPOSAL_PATH,
);

/**
 * The rules both capture paths obey, in one place (ADR-0022 D-A, extended to
 * the diff capture by ADR-0027 D-C). A capture target must not resolve inside
 * the source repository — the runner must never gain a way to write into the
 * consumer's tree, and that is the line between the product's hand and the
 * owner's — and it must not already exist, because the operator names a fresh
 * file per run and no captured record silently replaces another. Both forms of
 * the path are checked, resolved and realpath, so a symlinked parent cannot
 * smuggle a target back inside. Returns the rule that was broken, or `null`.
 */
function captureTargetProblem(value) {
  const realIfPossible = (path) => {
    try {
      return realpathSync(path);
    } catch {
      return null;
    }
  };
  const sourceRootForms = [resolve(sourceRepo), realIfPossible(sourceRepo)].filter(Boolean);
  const target = resolve(value);
  const parentReal = realIfPossible(dirname(target));
  const forms = [target, ...(parentReal ? [join(parentReal, basename(target))] : [])];
  const insideSource = forms.some((candidate) =>
    sourceRootForms.some((root) => candidate === root || candidate.startsWith(`${root}${sep}`)),
  );
  if (insideSource) return 'inside-source';
  if (existsSync(target)) return 'already-exists';
  return null;
}

// The capture surface (ADR-0022 D-A), opt-in and the owner's choice: when
// the operator names a file here, the post-run ledger's bytes are handed
// over before disposal — the record the owner may then choose to commit,
// by the owner's own hand. When unset, nothing changes: the post-run
// ledger evaporates with the copy, and that evaporation stays the default.
// The path is validated pre-copy, in the same family as the refusals
// around it. The refusals name the rule and never echo a path.
const capturePath = process.env['CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE'];
const captureRequested = capturePath !== undefined && capturePath.length > 0;
if (captureRequested) {
  const problem = captureTargetProblem(capturePath);
  if (problem === 'inside-source') {
    console.error(
      'CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE must name a file outside the source repository. ' +
        'The capture hands the post-run ledger to the operator; committing it into the ' +
        'consumer’s tree is the owner’s choice and the owner’s hand, and this runner never ' +
        'gains a way to write into that tree — that line stays. Name a fresh file somewhere ' +
        'else. This runner refuses loudly rather than skipping.',
    );
    process.exit(EXIT_MACHINERY);
  }
  if (problem === 'already-exists') {
    console.error(
      'CONTINUITY_REAL_CONSUMER_LEDGER_CAPTURE names a file that already exists. The capture ' +
        'never overwrites: the operator names a fresh file per run, so no captured record can ' +
        'silently replace another. Name a file that does not exist yet. This runner refuses ' +
        'loudly rather than skipping.',
    );
    process.exit(EXIT_MACHINERY);
  }
}

// The diff capture (ADR-0027 D-C), opt-in the same way: when the operator
// names a file here, `--diff-out` is passed through to the Run, so a
// delegated run driven by this runner can leave the owner the one thing they
// can actually use. Its path rules are the ledger capture's, through the same
// helper and for the same reasons; one rule it adds — mirroring `--diff-out`'s
// own (ADR-0025 D-K) — is that asking for it against a Procedure with no
// delegation step is refused outright rather than silently ignored, which is
// judged below, as soon as the declared Procedure has been read.
//
// The asymmetry between the two captures is real and named rather than
// smoothed away: the ledger capture is THIS RUNNER's act, and it is gated on
// this runner's machinery holding — never hand the owner bytes from a broken
// boundary. The diff capture is the PRODUCT's act, gated by the product's own
// rule (it is written only after the boundary observation held), and this
// runner does not second-guess it: it narrates where the diff went and does
// not pretend to own that gate. Unset, the diff evaporates with the clone.
const diffCapturePath = process.env['CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE'];
const diffCaptureRequested = diffCapturePath !== undefined && diffCapturePath.length > 0;
if (diffCaptureRequested) {
  const problem = captureTargetProblem(diffCapturePath);
  if (problem === 'inside-source') {
    console.error(
      'CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE must name a file outside the source repository. ' +
        'The diff a delegated run observed is handed to the operator, outside the tree it was ' +
        'observed from; this runner never gains a way to write into the consumer’s tree, and ' +
        'nothing applies a diff anywhere. Name a fresh file somewhere else. This runner refuses ' +
        'loudly rather than skipping.',
    );
    process.exit(EXIT_MACHINERY);
  }
  if (problem === 'already-exists') {
    console.error(
      'CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE names a file that already exists. The capture ' +
        'never overwrites: the operator names a fresh file per run, so no observed diff can ' +
        'silently replace another. Name a file that does not exist yet. This runner refuses ' +
        'loudly rather than skipping.',
    );
    process.exit(EXIT_MACHINERY);
  }
}

// The fourth refusal mode (ADR-0020 D-B), pre-copy and read-only: this
// runner reads the consumer's own committed declaration and never writes it.
// The check reads the source's HEAD tree only — never the index, never the
// working tree — with the same read-only git commands the runner already
// uses. No fallback path exists: the played hand is retired from the real
// side, not kept in reserve.
const missingDeclaration = [procedurePath, proposalPath].filter((path) => {
  const listed = run('git', ['ls-tree', '--name-only', 'HEAD', '--', path], { cwd: sourceRepo });
  return listed.status !== 0 || listed.stdout.trim().length === 0;
});
if (missingDeclaration.length > 0) {
  console.error(
    'This runner reads the consumer’s own committed declaration — the Procedure ' +
      'and the definition of done — and writes no declaration itself. The source repository at ' +
      `HEAD does not carry: ${missingDeclaration.join(', ')}. Commit the declaration in the ` +
      'consumer’s own tree — or, if the consumer carries it under other names, name them with ' +
      'CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH and CONTINUITY_REAL_CONSUMER_PROPOSAL_PATH — then ' +
      'run again. This runner refuses loudly rather than skipping, and it never writes the ' +
      'declaration as a played hand.',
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

// The sixth refusal mode (ADR-0024 D-B), pre-copy and read-only: the
// committed acceptance ledger must be in the second format — a format
// header line, then one transition per line. A first-epoch file (one bare
// envelope per line, no header) is recognized by its first committed line
// and refused by name before anything is built: the packed runtime reads
// only format 2, and the conversion is the owner's one deliberate act,
// never something a runner performs on the consumer's behalf.
const committedLedgerAtHead = run('git', ['show', `HEAD:${REAL_LEDGER_PATH}`], { cwd: sourceRepo });
const committedFirstLine = (committedLedgerAtHead.stdout ?? '').split('\n', 1)[0] ?? '';
let firstEpochLedger = false;
try {
  const parsedFirstLine = JSON.parse(committedFirstLine);
  firstEpochLedger =
    typeof parsedFirstLine === 'object' &&
    parsedFirstLine !== null &&
    'type' in parsedFirstLine &&
    'seq' in parsedFirstLine;
} catch {
  firstEpochLedger = false;
}
if (firstEpochLedger) {
  console.error(
    'The committed acceptance ledger is in the first-epoch format: one event per line, with no ' +
      'format header. The packed runtime reads only ledger format 2 — a header line, then one ' +
      'transition per line. Convert the ledger once, by the owner’s own hand, with the ' +
      'conversion tool (tools/convert-ledger), and commit the converted file in the consumer’s ' +
      'own tree; the seam and its guarantees are recorded in ADR-0024. This runner refuses ' +
      'loudly rather than skipping, and it never converts on the consumer’s behalf.',
  );
  process.exit(EXIT_MACHINERY);
}

// The seventh refusal mode (ADR-0027 D-D), pre-copy and read-only: a Procedure
// whose steps include an `inference` executor is refused by name. The moment
// the Procedure path became an operator's input, this runner's own promise —
// that Continuity invokes no model and spends nothing here — became something
// an operator could falsify by accident, against a real repository, from a tool
// whose entire premise is that it is safe to point at one.
//
// The declared Procedure is read from the source's HEAD with `git show`, exactly
// as the ledger's first committed line is. Its executors are also what tells
// this runner whether the Procedure delegates at all, which is the one thing
// the diff capture needs to know before anything is built. Every other executor
// is narrated later rather than judged here: refusing one that does not exist
// yet would be guessing.
const declaredProcedureAtHead = run('git', ['show', `HEAD:${procedurePath}`], { cwd: sourceRepo });
let declaredSteps;
try {
  const parsed = JSON.parse(declaredProcedureAtHead.stdout ?? '');
  declaredSteps = Array.isArray(parsed?.steps) ? parsed.steps : [];
} catch {
  // Unparseable bytes are not this runner's business to judge: the product's
  // own validation refuses an invalid Procedure at `procedure accept` and again
  // at load, by name and with its own words. Nothing is assumed about the
  // executors of a file this runner could not read.
  declaredSteps = [];
}
const declaredExecutors = declaredSteps.map((step) => step?.executor).filter(Boolean);
const declarationDelegates = declaredExecutors.includes('delegation');
if (declaredExecutors.includes('inference')) {
  console.error(
    `The declared Procedure at ${procedurePath} carries an \`inference\` step. This runner ` +
      'spends nothing and invokes no model: an inference step has Continuity itself call a ' +
      'model and spend money, against a real repository, from a tool whose whole premise is ' +
      'that pointing it at one is safe. A Procedure with an inference step is not something it ' +
      'will drive. Name a Procedure whose steps are command, delegation and check with ' +
      'CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH, or drive the inference path deliberately ' +
      'elsewhere. This runner refuses loudly rather than skipping.',
  );
  process.exit(EXIT_MACHINERY);
}

// The eighth refusal mode (ADR-0032 D-D), pre-copy and read-only: a Procedure
// whose steps include a `publish` executor is refused by name, UNCONDITIONALLY.
// It is not an opt-in gate, and deliberately so: no environment variable turns
// it off, because the reason is structural rather than cautious.
//
// This runner's defining property is that the consumer is never touched: it
// builds a disposable copy from the TRACKED BYTES AT HEAD — `git archive`, never
// `cp` — WITH ITS OWN FRESH GIT HISTORY. A candidate branch pushed from that copy
// would carry a history the consumer never had: one synthetic commit, and a
// candidate on top of it. Pushed to the consumer's real remote, that is a branch
// of unrelated history and a pull request in which every file reads as added. A
// harness whose whole premise is "safe to point at a real repository" must not
// be able to produce that, and no operator input should be able to talk it into
// it.
//
// Increment 24 is what makes this reachable: the moment a real consumer's tree
// carries a publishing Procedure, CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH — an
// operator's own input — can name it. Without this refusal the runner drives the
// whole machinery anyway and stops only at the product's own preflight, which
// reads here as a MACHINERY DEVIATION: exit 1 and a deviation list, this
// runner's words for "the boundary broke", for a run in which nothing broke at
// all. A publish belongs in the repository whose history it is, performed there
// deliberately, and never from a copy that is about to be destroyed.
if (declaredExecutors.includes('publish')) {
  console.error(
    `The declared Procedure at ${procedurePath} carries a \`publish\` step. This runner will ` +
      'not drive one, under any setting: it builds a disposable copy of the consumer’s tracked ' +
      'bytes with its own fresh git history, so a candidate branch pushed from here would carry ' +
      'a history the consumer never had — one synthetic commit and a candidate on top of it, ' +
      'which on the consumer’s real remote is a branch of unrelated history and a pull request ' +
      'in which every file reads as added. A publish belongs in the repository whose history it ' +
      'is: run the publishing Procedure in the consumer’s own tree, with the packed CLI, under a ' +
      'Case accepted with `--may-publish`. Name a Procedure whose steps are command, delegation ' +
      'and check with CONTINUITY_REAL_CONSUMER_PROCEDURE_PATH to drive one here. This runner ' +
      'refuses loudly rather than skipping, and this refusal has no opt-in.',
  );
  process.exit(EXIT_MACHINERY);
}

// The diff capture's one added rule (ADR-0027 D-C), mirroring `--diff-out`'s own
// (ADR-0025 D-K): a Procedure with no delegation step observes no diff, so
// asking for one is refused outright rather than silently ignored.
if (diffCaptureRequested && !declarationDelegates) {
  console.error(
    'CONTINUITY_REAL_CONSUMER_DIFF_CAPTURE names the file that receives the diff a delegated ' +
      `run observed, and the declared Procedure at ${procedurePath} has no delegation step. ` +
      'There is no diff to hand over. Leave the variable unset, or name a Procedure that ' +
      'delegates. This runner refuses loudly rather than ignoring the ask.',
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

/**
 * The Run's verification outcome — the verdict the exit status reports. The
 * Run carries two facts since ADR-0024 D-C, and this runner reports the one
 * the exit contract has always been about: whether the declared Checks passed.
 */
let caseVerification;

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
          ledgerEvents(committedLedger).length
        } committed events are the prefix every per-run event must append after.`,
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

  const declaredProcedure = JSON.parse(readFileSync(join(copy, procedurePath), 'utf8'));
  const declaredProposal = JSON.parse(readFileSync(join(copy, proposalPath), 'utf8'));
  const declaredProcedureRef = `${declaredProcedure.procedure_id}@${declaredProcedure.version}`;
  const conditionCount = (declaredProposal.completion_conditions ?? []).length;

  say();
  say("── The standing state, committed by the consumer's own hand — both halves");
  say();
  say(
    wrap(
      'This runner wrote no declaration and played no hand: the Procedure ' +
        `(${declaredProcedureRef}), read at ${procedurePath}, and the definition of done ` +
        `naming its ${conditionCount} declared completion conditions were read from the ` +
        "consumer's own tracked bytes at HEAD, exactly as the profile and the ledger were. The " +
        'Procedure was accepted once, in the committed ledger, its digest pinned at load; ' +
        'nothing is re-accepted per run. The only thing accepted below is the per-run ' +
        'human-floor Case Decision.',
      '  ',
    ),
  );
  say();
  say("  the declared steps, in the Procedure's own order:");
  for (const [index, step] of (declaredProcedure.steps ?? []).entries()) {
    say(`    ${index + 1}. ${step.executor} — ${step.title ?? step.step_id}`);
  }
  say();
  say(
    wrap(
      'This runner drives whatever the Procedure declares and classifies nothing: the executor ' +
        'of each step is already in the record, and every step below is narrated in its own ' +
        'executor’s words. There is no mode here to select. The one exception is an ' +
        '`inference` step, refused before anything was built: this runner spends nothing and ' +
        'invokes no model, and a delegation step spends only what the consumer’s own declared ' +
        'worker spends.',
      '  ',
    ),
  );

  // THE SIGNAL'S ONE LIMIT, written down where it lives (ADR-0027 D-E). This
  // runner submits ONE envelope with ONE fingerprint —
  // `real-consumer:onboarding:level1` — whatever Procedure it was told to
  // drive, and that is correct rather than sloppy: a Signal is the **ask**, a
  // Procedure is the **method**. Two Procedures that answer the same
  // definition of done (as the real consumer's two do: both open from the same
  // committed proposal, the same declared conditions) are two methods for one
  // ask, so deduplicating the second against the first is designed behaviour —
  // a remembered ask is still only an ask, and it gains no authority either
  // way.
  //
  // The condition that would fire a change: one consumer carrying **two
  // genuinely different definitions of done** — the day this runner is pointed
  // at two different proposal paths in one repository, the ask stops being one
  // ask and the fingerprint has to follow the proposal, not the constant above.
  // Nothing has reached that yet.
  const submitted = cli(['signal', 'submit', '-', '--format', 'json'], {
    input: JSON.stringify(REAL_SIGNAL),
  });
  machinery(
    '`continuity signal submit` accepts or deduplicates the envelope',
    submitted.status === 0,
    submitted.stderr,
  );
  // Once a run's history is committed, this ask's fingerprint already lives
  // in the committed prefix, and the Signal Gateway deduplicates — yielding
  // the ORIGINAL signal id, recording `signal.deduplicated`, and granting
  // no authority (invariant 3, visible on the real path). Both outcomes are
  // designed behavior — the same shape scenario l pins hermetically — and
  // the arc continues on the id either way.
  const submission = JSON.parse(submitted.stdout);
  const signalId =
    submission.outcome === 'deduplicated'
      ? submission.duplicate_of_signal_id
      : submission.signal.signal_id;
  if (submission.outcome === 'deduplicated') {
    say();
    say(
      wrap(
        'The Signal Gateway recognized this ask: its fingerprint already lives in the ' +
          `committed history, so it was deduplicated to ${signalId} — the committed run's own ` +
          'Signal — recording signal.deduplicated and gaining no authority. A remembered ask ' +
          'is still only an ask.',
        '  ',
      ),
    );
  }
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
  // The one thing a recorded act cannot reconstruct afterwards. A run's whole
  // record lives in a copy that is about to be destroyed, so whatever this
  // runner does not say here is unrecoverable — and the tenth recorded act's
  // Case id was lost exactly that way, because this line did not exist
  // (ADR-0027 D-H).
  say();
  say(
    wrap(
      `Case ${caseId}, opened from the consumer’s own committed proposal and accepted by the ` +
        'per-run human-floor Decision — the only thing this runner accepts.',
      '  ',
    ),
  );

  // ------------------------------------------------------- the real run --

  say();
  say('── The Run: the real declared suite, and what the record says about each step');
  say();
  const started = cli([
    'run',
    'start',
    '--case',
    caseId,
    '--procedure',
    declaredProcedureRef,
    ...(diffCaptureRequested ? ['--diff-out', resolve(diffCapturePath)] : []),
    '--format',
    'json',
  ]);
  const result = started.stdout ? JSON.parse(started.stdout) : { checks: [], steps: [] };
  caseVerification = result.verification;
  const recordedSteps = result.steps ?? [];
  const checkResults = result.checks ?? [];

  // The record's own order, each step in its own executor's words. Nothing here
  // assumes a shape: no "the interesting step", no count, no kind. A step whose
  // executor this runner has nothing to say about is named and left alone,
  // because inventing an observation is worse than admitting there is none.
  //
  // One record-shaped subtlety the real path taught this runner (ADR-0027 D-H):
  // the Run's log can hold SEVERAL step records for ONE declared step. A `check`
  // step is recorded once per Check result, so a fourteen-condition Case records
  // the single declared check step fourteen times. Printing each record made the
  // narration read as a Procedure that declared fourteen identical steps, which
  // is false about the consumer's own declaration. Consecutive records sharing a
  // step_id are therefore narrated as the one declared step they belong to, with
  // the count of records the record actually holds — grouped, never collapsed:
  // nothing is hidden and nothing is repeated.
  const declaredStepGroups = [];
  for (const step of recordedSteps) {
    const current = declaredStepGroups.at(-1);
    if (current && current.stepId === step.step_id && current.executor === step.executor) {
      current.records.push(step);
    } else {
      declaredStepGroups.push({
        stepId: step.step_id,
        executor: step.executor,
        title: step.title ?? step.step_id,
        records: [step],
      });
    }
  }
  for (const [index, group] of declaredStepGroups.entries()) {
    say(
      `  ${index + 1}. ${group.executor} — ${group.title}` +
        (group.records.length > 1
          ? ` (the record holds ${group.records.length} step records for it)`
          : ''),
    );
    if (group.executor === 'check') {
      say('       the declared Check ran; its verdicts are below, one per declared condition.');
      continue;
    }
    for (const step of group.records) {
      if (step.executor === 'command') {
        say(
          `       the bound command exited ${step.command_result?.exit_code ?? 'unknown'}` +
            `${step.command_result?.timed_out ? ' (it timed out)' : ''}, in ${whereItRan(step)}.`,
        );
      } else if (step.executor === 'delegation') {
        narrateDelegation(step);
      } else {
        say(
          `       recorded as ${step.status ?? 'unrecorded'}. This runner has nothing specific ` +
            `to say about a ${step.executor} step and invents nothing.`,
        );
      }
    }
  }

  // The one new machinery rule delegation earns (ADR-0027 D-B), and the only
  // delegation property nothing else in this runner's machinery already covers:
  // a Run with a delegation step must run every LATER command step in the
  // delegated workspace. Without it the declared suite judged the wrong tree,
  // and "the Checks verified the agent's work" is false. A boundary breach needs
  // no rule of its own — it fails the Run inside the product, so the standing
  // "the Run produced a verdict rather than failing to run" rule already fires.
  const delegationIndex = recordedSteps.findIndex((step) => step.executor === 'delegation');
  if (delegationIndex >= 0) {
    const laterCommandSteps = recordedSteps.filter(
      (step, index) => index > delegationIndex && step.executor === 'command',
    );
    say();
    say(
      laterCommandSteps.length === 0
        ? '  no command step follows the delegation step, so nothing judged the workspace’s tree.'
        : `  the declared suite ran in: ${[
            ...new Set(laterCommandSteps.map((step) => step.workspace ?? 'unrecorded')),
          ].join(', ')}`,
    );
    machinery(
      'every command step after a delegation step ran in the delegated workspace',
      laterCommandSteps.every((step) => step.workspace === 'delegated-workspace'),
      laterCommandSteps
        .map((step) => `${step.step_id}=${step.workspace ?? 'unrecorded'}`)
        .join(', '),
    );
  }

  say();
  say(`  the declared Check judged each of the ${conditionCount} declared conditions by name:`);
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
  say(
    `  Execution ${result.execution ?? 'unrecorded'}; verification ` +
      `${result.verification ?? 'unrecorded'}. Run ${result.run?.run_id ?? '(none)'}.`,
  );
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
    result.verification === 'passed' || result.verification === 'failed',
    `execution=${result.execution}, verification=${result.verification}, stderr=${started.stderr}`,
  );
  machinery(
    'one verdict arrived per declared completion condition',
    checkResults.length === conditionCount,
    `${checkResults.length} verdicts for ${conditionCount} declared completion conditions`,
  );

  // ------------------------------------------- the diff, if one was asked for --

  // The product's act, not this runner's, and this runner does not pretend to
  // own the gate (ADR-0027 D-C): `--diff-out` is written by the Run itself and
  // only after the boundary observation held. What this runner does is narrate
  // where the diff went — or that the product wrote none, and why that is the
  // product's rule holding rather than a machinery deviation here.
  if (diffCaptureRequested) {
    say();
    say('── The observed diff, handed over at the operator’s ask');
    say();
    if (result.diff_captured_to) {
      say(wrap(`written by the Run to: ${result.diff_captured_to}`, '  '));
      say(
        wrap(
          'Those bytes are Continuity’s own observation of what changed in a clone that no ' +
            'longer exists — never the worker’s account of its work. Applying them is the ' +
            'owner’s hand: nothing here applies a diff, and the product has no way to apply, ' +
            'push, or open anything.',
          '  ',
        ),
      );
    } else {
      say(
        wrap(
          'The Run recorded no diff handover. That is the product’s own rule, not a deviation ' +
            'here: the diff is written only after the boundary observation held, and a Run that ' +
            'failed before or at its delegation step hands over nothing. Whatever the record ' +
            'above says is what happened.',
          '  ',
        ),
      );
    }
  }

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
  const postRunLedger = readFileSync(join(copy, REAL_LEDGER_PATH), 'utf8');
  const continuation = appendOnlyContinuation(committedLedger, postRunLedger);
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

  // ------------------------------------------------- the capture, last act --

  // The capture is the machinery's last act, gated on the machinery alone
  // (ADR-0022 D-A): only after every check above held, after the
  // source-untouched checks, before disposal. The verdict is not a gate — a
  // verified (exit 0) and an honestly non-verified (exit 2) record are
  // equally the owner's to keep. A machinery deviation captures nothing:
  // never hand the owner bytes from a broken boundary. A failure to write
  // the capture file is itself a machinery deviation. The bytes are exactly
  // what `appendOnlyContinuation` just judged — the byte-exact continuation
  // of the committed prefix.
  if (captureRequested) {
    if (deviations.length === 0) {
      say();
      say('── The capture: the post-run ledger, handed to the owner’s keeping');
      say();
      try {
        writeFileSync(resolve(capturePath), postRunLedger, { encoding: 'utf8', flag: 'wx' });
        const captureDigest = createHash('sha256').update(postRunLedger).digest('hex');
        say(wrap(`written to: ${resolve(capturePath)}`, '  '));
        say(
          wrap(
            `${Buffer.byteLength(postRunLedger, 'utf8')} bytes — ` +
              `${continuation.prefixEventCount} committed events, ` +
              `${continuation.appendedCount} appended by this run — sha256:${captureDigest}`,
            '  ',
          ),
        );
        say(
          wrap(
            'Committing these bytes into the consumer’s tree is the owner’s choice and the ' +
              'owner’s hand, never this runner’s. They hold the byte-exact continuation of ' +
              'the committed prefix this run just proved; left uncommitted, the record simply ' +
              'expires with the operator’s file — the default did not move.',
            '  ',
          ),
        );
      } catch (error) {
        machinery('the capture file was written', false, error.message);
      }
    } else {
      say();
      say(
        wrap(
          'The capture was requested, but the machinery deviated, so nothing was captured: ' +
            'never hand the owner bytes from a broken boundary.',
          '  ',
        ),
      );
    }
  }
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
      'per-run history after its committed prefix in a copy that no longer exists — unless ' +
      "the operator asked for the capture, in which case that ledger's bytes left first, to " +
      "the owner's keeping: committing run history is the owner's per-run choice, nothing " +
      'here commits, and evaporation stays the default. This runner accepted nothing but ' +
      'the per-run Case Decision. The verdict reported above is the record; this runner ' +
      'reports it as its documented exit status (0 verified, 2 otherwise) without changing ' +
      'it.',
    '',
  ),
);
process.exit(runnerExitCode({ deviationCount: deviations.length, verification: caseVerification }));
