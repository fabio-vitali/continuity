// The shared ADR-0006 consumer harness.
//
// Two runners drive the same machinery: `tools/consumer-test` asserts the
// isolation ladder, and `tools/demo` narrates it. Both pack the single
// publishable artefact, copy the Tiny Orders fixture into a fresh temporary
// directory, initialize a separate Git repository there, install only the
// packed tarball, and drive the complete path through the installed
// `continuity` binary alone.
//
// Nothing here asserts and nothing here narrates: keeping the machinery in one
// place is what lets the demo tell exactly the story the test proves.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

export const workspaceRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
export const fixtureRoot = join(workspaceRoot, 'examples', 'tiny-orders');
const appRoot = join(workspaceRoot, 'apps', 'continuity');

/** The declared assertion the Case's completion condition names. */
export const TEST_NAME = 'orders outbox dispatches once';

export const SIGNAL_ENVELOPE = {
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

/** The human-authored Case. A person writes this; nothing infers it. */
export const CASE = {
  title: 'Verify the outbox dispatches once',
  outcome: 'The declared outbox assertion passes with Proof.',
  condition: `The declared test "${TEST_NAME}" passes.`,
  check: 'official.declared-test-passes@1.0.0',
  params: [`test_name=${TEST_NAME}`],
  procedure: 'official.verify-declared-test@1.0.0',
};

/**
 * The Case whose Procedure contains an `agent` step. Its completion condition
 * is about grounding, not about any one test: the Check compares every string
 * the step returned against the report the step was given.
 */
export const AGENT_CASE = {
  title: 'Name the declared tests that stand behind the outbox outcome',
  outcome:
    "A Run names, from the project's own declared test report, the assertions that stand " +
    'behind the outbox behaviour — every name checked against the report rather than taken on ' +
    'trust.',
  condition: 'Every assertion the agent step cited appears verbatim in the declared test report.',
  check: 'official.citations-are-grounded@1.0.0',
  params: [],
  procedure: 'official.name-verifying-tests@1.0.0',
};

/**
 * The same Case on the external-agent channel: the 1.1.0 Procedure's agent
 * step is answered by a Case-bound submission made through the public CLI,
 * not by the committed answers file.
 */
export const EXTERNAL_AGENT_CASE = {
  ...AGENT_CASE,
  procedure: 'official.name-verifying-tests@1.1.0',
};

/** The objective the agent Procedure declares, and the key its answer is filed under. */
export const AGENT_OBJECTIVE =
  "Name the assertions in the declared test report that bear on this Case's intended outcome.";

export const PROCEDURE = CASE.procedure;

// ----------------------------------------------------------------- process --

export function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    ...options,
    env: { ...process.env, ...(options.env ?? {}) },
  });
  if (result.error) throw result.error;
  return result;
}

export function mustRun(command, args, options = {}) {
  const result = run(command, args, options);
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} exited ${result.status}\n${result.stdout}\n${result.stderr}`,
    );
  }
  return result;
}

// ------------------------------------------------------------------- files --

export function listFiles(root, prefix = '') {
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
export function digestTree(root) {
  const hash = createHash('sha256');
  for (const file of listFiles(root)) {
    hash.update(file);
    hash.update(readFileSync(join(root, file)));
  }
  return hash.digest('hex');
}

export function createValidator(schemasDir) {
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

// ------------------------------------------------------------- the ladder --

/** Build the public bundle and pack it exactly as `npm publish` would. */
export function packArtifact() {
  mustRun('node', [join(appRoot, 'build.mjs')], { cwd: workspaceRoot });
  const packDir = mkdtempSync(join(tmpdir(), 'continuity-pack-'));
  const packed = mustRun('npm', ['pack', '--json', '--pack-destination', packDir], {
    cwd: appRoot,
  });
  const [entry] = JSON.parse(packed.stdout);
  return { tarball: join(packDir, entry.filename), packDir, version: entry.version };
}

/** Copy the fixture into a fresh temporary directory, optionally over an overlay. */
export function prepareConsumer(scenarioId, overlay = null) {
  const consumer = mkdtempSync(join(tmpdir(), `continuity-consumer-${scenarioId}-`));
  cpSync(fixtureRoot, consumer, {
    recursive: true,
    filter: (source) => {
      const rel = relative(fixtureRoot, source);
      return !rel.startsWith('scenarios') && !rel.split(sep).includes('node_modules');
    },
  });
  if (overlay) {
    cpSync(join(fixtureRoot, 'scenarios', overlay), consumer, {
      recursive: true,
      filter: (source) => !source.endsWith('README.md'),
    });
  }
  return consumer;
}

export function gitInit(consumer, message) {
  mustRun('git', ['init', '--quiet', '--initial-branch=main'], { cwd: consumer });
  mustRun('git', ['config', 'user.email', 'consumer@example.invalid'], { cwd: consumer });
  mustRun('git', ['config', 'user.name', 'Tiny Orders'], { cwd: consumer });
  commit(consumer, message);
}

export function commit(consumer, message) {
  mustRun('git', ['add', '-A'], { cwd: consumer });
  mustRun('git', ['commit', '--quiet', '--no-gpg-sign', '-m', message], { cwd: consumer });
  return mustRun('git', ['rev-parse', 'HEAD'], { cwd: consumer }).stdout.trim();
}

export function headRevision(consumer) {
  return mustRun('git', ['rev-parse', 'HEAD'], { cwd: consumer }).stdout.trim();
}

/**
 * The paths `git status --porcelain` reports, without their status letters.
 * `expand` asks Git to name every untracked file rather than collapsing a whole
 * new directory to one entry — the same truth, spelled out.
 */
export function porcelain(consumer, { expand = false } = {}) {
  const args = ['status', '--porcelain', ...(expand ? ['--untracked-files=all'] : [])];
  return run('git', args, { cwd: consumer })
    .stdout.split('\n')
    .filter(Boolean)
    .map((line) => line.slice(3).trim());
}

/**
 * Install the packed tarball and commit it, so a later Observe assertion
 * measures what Continuity wrote and not what npm did. Returns a function that
 * invokes the installed binary — the only surface either runner uses.
 */
export function installPackedArtifact(consumer, tarball) {
  mustRun('npm', ['install', '--no-audit', '--no-fund', '--silent', tarball], { cwd: consumer });
  commit(consumer, 'install continuity from the packed artefact');
  const bin = join(consumer, 'node_modules', '.bin', 'continuity');
  return (args, options = {}) => run(bin, args, { cwd: consumer, ...options });
}

/**
 * The whole path, through the installed binary: propose, review, accept; one
 * Signal; a human-authored Case and its acceptance; one authorized Run. It
 * returns every raw result so a caller can assert on it or narrate it, and
 * asserts nothing itself.
 *
 * `hooks.beforeRun({ consumer, cli, caseId })` runs between Case acceptance
 * and the Run — the answer-before-Run seam where an external agent submits
 * its answer. Whatever it returns comes back as `beforeRun`.
 */
export function walkTheCase(consumer, cli, caseSpec = CASE, hooks = {}) {
  const proposal = cli(['init', '--format', 'json']);
  const statusAfterInit = porcelain(consumer);
  const accepted = cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);

  const submitted = cli(['signal', 'submit', '-', '--format', 'json'], {
    input: JSON.stringify(SIGNAL_ENVELOPE),
  });
  const signalId = JSON.parse(submitted.stdout).signal.signal_id;

  const opened = cli([
    'case',
    'open',
    '--from-signal',
    signalId,
    '--title',
    caseSpec.title,
    '--outcome',
    caseSpec.outcome,
    '--condition',
    caseSpec.condition,
    '--check',
    caseSpec.check,
    ...caseSpec.params.flatMap((param) => ['--param', param]),
    '--format',
    'json',
  ]);
  const caseId = JSON.parse(opened.stdout).case.case_id;

  const acceptedCase = cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);
  const beforeRun = hooks.beforeRun ? hooks.beforeRun({ consumer, cli, caseId }) : undefined;
  const started = cli([
    'run',
    'start',
    '--case',
    caseId,
    '--procedure',
    caseSpec.procedure,
    '--format',
    'json',
  ]);

  return {
    proposal,
    statusAfterInit,
    accepted,
    submitted,
    signalId,
    opened,
    caseId,
    acceptedCase,
    beforeRun,
    started,
    runResult: JSON.parse(started.stdout),
  };
}

export function disposeConsumer(consumer) {
  rmSync(consumer, { recursive: true, force: true });
}
