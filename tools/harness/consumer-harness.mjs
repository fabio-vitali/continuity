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
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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

/**
 * The consumer's own Procedure — hand-authored, exactly as a consumer would
 * write it, and written into the temporary project at test time. It names the
 * external-agent channel, so it spends nothing; the live-bound variant used by
 * the fail-closed proof is generated from it, never tracked (guard 10).
 */
export const PROJECT_PROCEDURE_ID = 'project.name-verifying-tests';
export const PROJECT_PROCEDURE_VERSION = '1.0.0';
export const PROJECT_PROCEDURE_REF = `${PROJECT_PROCEDURE_ID}@${PROJECT_PROCEDURE_VERSION}`;

export const PROJECT_PROCEDURE = {
  schema_version: '0.3.0',
  procedure_id: PROJECT_PROCEDURE_ID,
  version: PROJECT_PROCEDURE_VERSION,
  title: 'Name the declared tests that stand behind the intended outcome (this project)',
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
      executor: 'agent',
      objective: AGENT_OBJECTIVE,
      model: { catalog_id: 'external.agent-supplied', effort: 'low' },
      justification:
        'Quoting names out of a bounded report needs no more than the cheapest model at low ' +
        'effort.',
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
};

/** The Case answered by the consumer's own Procedure. */
export const PROJECT_AGENT_CASE = { ...AGENT_CASE, procedure: PROJECT_PROCEDURE_REF };

/**
 * A reviewed Case proposal with several completion conditions — a definition of
 * done a project commits as a file and opens with `case open --from`. It names
 * three declared assertions of the Tiny Orders suite, each decided by the
 * declared-test Check with that condition's own `test_name`. The shipped
 * command-and-check Procedure runs it, evaluating the Check once per condition.
 */
export const MULTI_CASE_PROCEDURE = 'official.verify-declared-test@1.0.0';

export const MULTI_CASE_PROPOSAL = {
  title: 'The outbox behaviour is fully verified',
  intended_outcome: 'Three declared outbox assertions each pass with Proof.',
  completion_conditions: [
    {
      condition_id: 'dispatches',
      statement: 'The outbox dispatches once.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: 'orders outbox dispatches once' },
        },
      ],
    },
    {
      condition_id: 'rejects',
      statement: 'The outbox rejects an unknown message.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: 'orders outbox rejects an unknown message' },
        },
      ],
    },
    {
      condition_id: 'sums',
      statement: 'Orders sum their totals.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: 'orders sum their totals' },
        },
      ],
    },
  ],
};

// --------------------------------------------- the Nestfolio-shape onboarding --

/**
 * A fixture consumer whose `package.json` mirrors Nestfolio's multi-script shape.
 * Its bound test is a deterministic hermetic stub: Nestfolio's real
 * `nx run-many -t test` fan-out and its AWS/Angular suite are never installed or
 * run. Onboarding a project's *declaration* is not running its *suite*.
 */
export const NESTFOLIO_FIXTURE_NAME = 'nestfolio-shaped-consumer';
export const nestfolioFixtureRoot = join(workspaceRoot, 'examples', NESTFOLIO_FIXTURE_NAME);

/** The `test`-prefixed script a human selects as the bound command at onboarding. */
export const NESTFOLIO_TEST_SCRIPT = 'test:continuity-level1';

/** The shipped command-and-check Procedure the onboarding Case runs on. */
export const NESTFOLIO_ONBOARDING_PROCEDURE = 'official.verify-declared-test@1.0.0';

/**
 * The reviewed rung-1 Case a human writes as this consumer's first definition of
 * done. Three completion conditions, each naming one assertion the hermetic stub
 * emits, each decided on its own `test_name`.
 */
export const NESTFOLIO_ONBOARDING_PROPOSAL = {
  title: 'The onboarding portfolio behaviour is verified',
  intended_outcome:
    'The three declared assertions of the hermetic stub suite each pass with Proof. Nestfolio’s ' +
    'real suite is out of scope and is never run.',
  completion_conditions: [
    {
      condition_id: 'empty-is-zero',
      statement: 'An empty portfolio is worth zero.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: 'an empty portfolio is worth zero' },
        },
      ],
    },
    {
      condition_id: 'sums-holdings',
      statement: 'A portfolio sums its holdings.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: 'a portfolio sums its holdings' },
        },
      ],
    },
    {
      condition_id: 'rejects-negative',
      statement: 'A portfolio rejects a negative holding.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: 'a portfolio rejects a negative holding' },
        },
      ],
    },
  ],
};

// ---------------------------------------------- the grown Nestfolio consumer --

/**
 * The lint-shaped gate the project later binds — a name echoing Nestfolio's
 * real `lint` gate, pointing at a deterministic hermetic stub.
 */
export const NESTFOLIO_GATE_SCRIPT = 'lint:continuity-gate';
export const NESTFOLIO_GATE_FILE = join('tools', 'continuity-lint-gate.mjs');

export const NESTFOLIO_GROWN_PROCEDURE_ID = 'project.verify-test-and-gate';
export const NESTFOLIO_GROWN_PROCEDURE_VERSION = '1.0.0';
export const NESTFOLIO_GROWN_PROCEDURE_REF = `${NESTFOLIO_GROWN_PROCEDURE_ID}@${NESTFOLIO_GROWN_PROCEDURE_VERSION}`;

/**
 * The grown consumer's own Procedure: run the bound test, judge it with the
 * test Check; run the bound gate, judge it with the exit-code Check. Two
 * different Checks in one Run, each strictly on its own evidence.
 */
export const NESTFOLIO_GROWN_PROCEDURE = {
  schema_version: '0.1.0',
  procedure_id: NESTFOLIO_GROWN_PROCEDURE_ID,
  version: NESTFOLIO_GROWN_PROCEDURE_VERSION,
  title: 'Verify the bound hermetic test and the bound lint gate',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      step_id: 'run-declared-test',
      title: 'Run the bound test command',
      executor: 'command',
      command_ref: 'test',
    },
    {
      step_id: 'evaluate-declared-test',
      title: 'Evaluate the declared-test Check',
      executor: 'check',
      check_id: 'official.declared-test-passes',
      check_version: '1.0.0',
    },
    {
      step_id: 'run-lint-gate',
      title: 'Run the bound lint gate',
      executor: 'command',
      command_ref: NESTFOLIO_GATE_SCRIPT,
    },
    {
      step_id: 'evaluate-lint-gate',
      title: 'Evaluate the exit-code Check on the gate',
      executor: 'check',
      check_id: 'official.declared-command-succeeds',
      check_version: '1.0.0',
    },
  ],
};

/**
 * The grown consumer's definition of done: two conditions, two different
 * Checks, each with its own parameters. The distinction is shown, not blurred:
 * `official.declared-test-passes` still guards the test condition, and the
 * exit-code Check judges only the gate.
 */
export const NESTFOLIO_GROWN_PROPOSAL = {
  title: 'The grown project verifies its bound test and its bound gate',
  intended_outcome:
    'The bound hermetic suite still proves its empty-portfolio assertion, and the bound lint ' +
    'gate exits zero — each condition judged by its own Check. The exit-code Check reads an ' +
    'exit code and nothing else, so the test condition stays guarded by the test Check.',
  completion_conditions: [
    {
      condition_id: 'portfolio-test-passes',
      statement: 'The bound hermetic suite passes its empty-portfolio assertion.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: 'an empty portfolio is worth zero' },
        },
      ],
    },
    {
      condition_id: 'lint-gate-exits-zero',
      statement: 'The bound lint gate exits zero.',
      checks: [
        {
          check_id: 'official.declared-command-succeeds',
          version: '1.0.0',
          params: { command: NESTFOLIO_GATE_SCRIPT },
        },
      ],
    },
  ],
};

/** The node pin the project moves to when it grows — the fixture starts at 24.14.0. */
export const NESTFOLIO_GROWN_NODE_VERSION = '24.15.0';

/**
 * THE PROJECT'S OWN DEVELOPMENT, played by the harness and labelled as such:
 * Continuity never edits a consumer, so the growth a rescan observes is
 * written here — the `.node-version` pin moves (a realistic change in
 * Nestfolio's own shape; it carries exactly this file) and a lint-shaped
 * deterministic hermetic gate stub appears, which `package.json` declares but
 * nobody binds yet. Returns the commit that captured the growth as the
 * project's own history.
 */
export function growNestfolioConsumer(consumer) {
  writeFileSync(join(consumer, '.node-version'), `${NESTFOLIO_GROWN_NODE_VERSION}\n`, 'utf8');
  const manifestPath = join(consumer, 'package.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.scripts[NESTFOLIO_GATE_SCRIPT] = `node ${NESTFOLIO_GATE_FILE.split(sep).join('/')}`;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  writeGateStub(consumer, 0);
  return commit(consumer, 'the project grows: move the node pin, declare a lint gate');
}

/**
 * (Re)write the gate stub with the given exit code. `0` is the honest gate;
 * `1` is the fail-when-false proof — the same file, broken by the project's
 * own hand.
 */
export function writeGateStub(consumer, exitCode) {
  const file = join(consumer, NESTFOLIO_GATE_FILE);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    '// A DETERMINISTIC HERMETIC GATE STUB — fixture behaviour, labelled as such.\n' +
      '// It stands in for a lint gate. It emits no report: its exit code is the\n' +
      '// whole story, which is exactly what official.declared-command-succeeds reads.\n' +
      `console.log('continuity lint gate: ${exitCode === 0 ? 'clean' : 'dirty'}');\n` +
      `process.exit(${exitCode});\n`,
    'utf8',
  );
}

/**
 * Write a reviewed Case proposal into the consumer under `.continuity/cases/`,
 * the way a project would commit its own definition of done. Continuity reads it
 * by the explicit path `case open --from` is given; it never writes it.
 */
export function writeCaseProposal(consumer, proposal, filename = 'increment.case.json') {
  const relativePath = join('.continuity', 'cases', filename);
  const file = join(consumer, relativePath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(proposal, null, 2)}\n`, 'utf8');
  return relativePath;
}

/** Where a project Procedure definition of a given identity must live. */
export function projectProcedurePath(definition) {
  return join(
    '.continuity',
    'procedures',
    `${definition.procedure_id}.${definition.version}.procedure.json`,
  );
}

/**
 * Write a candidate definition into the consumer, the way a person would
 * commit one. Continuity never writes a definition file, so every test that
 * needs one puts it there itself.
 */
export function writeProjectProcedure(consumer, definition) {
  const relative = projectProcedurePath(definition);
  const file = join(consumer, relative);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(definition, null, 2)}\n`, 'utf8');
  return relative;
}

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

/**
 * Copy a fixture into a fresh temporary directory, optionally over an overlay.
 * `fixture` defaults to Tiny Orders; the Nestfolio-shape onboarding scenario
 * passes `nestfolioFixtureRoot` instead. The story stays identical: a throwaway
 * copy, a separate Git repository, and only the packed binary driving it.
 */
export function prepareConsumer(scenarioId, overlay = null, fixture = fixtureRoot) {
  const consumer = mkdtempSync(join(tmpdir(), `continuity-consumer-${scenarioId}-`));
  cpSync(fixture, consumer, {
    recursive: true,
    filter: (source) => {
      const rel = relative(fixture, source);
      return !rel.startsWith('scenarios') && !rel.split(sep).includes('node_modules');
    },
  });
  if (overlay) {
    cpSync(join(fixture, 'scenarios', overlay), consumer, {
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
 *
 * `hooks.runArgs` appends flags to the Run alone. The opt-in live test uses it
 * to ask for `--capture diagnostic`, which is the only way the provider's own
 * token counts become readable from outside the product.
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
    ...(hooks.runArgs ?? []),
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
