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
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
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
/**
 * A committed Case proposal that names the Procedure its first Run is meant to
 * use (ADR-0060 D-B). It is the shape a person authors: a reviewed file, with
 * the intention beside the intended outcome and in the same register.
 *
 * The named Procedure is product-shipped and performs no provider write, so
 * this is the state where the record proposes the first Run **whole**.
 */
export const INTENDED_PROCEDURE_PROPOSAL = {
  title: 'Verify the outbox dispatches once, starting from the Procedure the author named',
  intended_outcome: 'The declared outbox assertion passes with Proof.',
  intended_procedure: { procedure_id: 'official.verify-declared-test', version: '1.0.0' },
  completion_conditions: [
    {
      condition_id: 'declared-completion',
      statement: `The declared test "${TEST_NAME}" passes.`,
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: TEST_NAME },
        },
      ],
    },
  ],
};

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
      executor: 'inference',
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

/**
 * Start a command and **do not wait for it** — the smallest thing that lets one
 * scenario hold a Continuity process open while another command runs beside it
 * (ADR-0030 D-L). Every other call site in this harness stays `spawnSync`.
 *
 * It is spawned **detached**, in its own process group, so `kill` can take the
 * whole tree: a scenario that kills a Run has to leave nothing behind, and the
 * declared command the Run started is a grandchild.
 */
export function startAndDoNotWait(command, args, options = {}) {
  const child = spawn(command, args, {
    ...options,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...(options.env ?? {}) },
  });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });
  const settled = new Promise((resolve) => {
    child.on('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
  });
  return {
    pid: child.pid,
    settled,
    /**
     * What the child has printed so far, while it is still running. A
     * foreground command that prints something a scenario then acts on — the
     * served surface's one-time link — needs to be read before it exits.
     */
    text: () => `${stdout}${stderr}`,
    /** Kill the whole group, so nothing is orphaned by a scenario's own hand. */
    kill(signal = 'SIGKILL') {
      try {
        process.kill(-child.pid, signal);
      } catch {
        try {
          child.kill(signal);
        } catch {
          // Already gone: that is the outcome the caller wanted.
        }
      }
    },
  };
}

/**
 * Wait for a file to appear, **bounded, and failing loudly rather than
 * hanging**. Every rendezvous in a scenario goes through this: no sleeps, and no
 * timing assumptions (ADR-0030 D-L).
 */
export async function waitForFile(path, { timeoutMs = 30_000, what = path } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (!existsSync(path)) {
    if (Date.now() > deadline) {
      throw new Error(`timed out after ${timeoutMs} ms waiting for ${what}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

/**
 * The declared test command a rendezvous scenario binds: a suite that announces
 * it has started and waits to be released before it reports. A slow suite is an
 * ordinary thing for a consumer to have; this one is just deterministic about
 * when it is slow.
 *
 * It runs the fixture's real suite afterwards, so what the declared Check reads
 * is the project's own report and not a canned one.
 */
export function rendezvousSuiteScript(rendezvousDir) {
  return `// A declared test command that waits, so a scenario can hold a Run open.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = ${JSON.stringify(rendezvousDir)};
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'running'), String(process.pid), 'utf8');

const deadline = Date.now() + 60000;
while (!existsSync(join(dir, 'release'))) {
  if (Date.now() > deadline) {
    console.error('the rendezvous was never released');
    process.exit(1);
  }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
}

const suite = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'src/**/*.test.ts'], {
  encoding: 'utf8',
});
process.stdout.write(suite.stdout ?? '');
process.stderr.write(suite.stderr ?? '');
process.exit(suite.status ?? 1);
`;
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

export function gitInit(consumer, message, author = 'Tiny Orders') {
  mustRun('git', ['init', '--quiet', '--initial-branch=main'], { cwd: consumer });
  mustRun('git', ['config', 'user.email', 'consumer@example.invalid'], { cwd: consumer });
  mustRun('git', ['config', 'user.name', author], { cwd: consumer });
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

// ------------------------------------------- the tracked-bytes copy path --

/**
 * Build a disposable copy of a local git repository from its **tracked bytes
 * at HEAD** — never `cp -R` of a working tree. `git archive HEAD` reads the
 * object store and writes nothing to the source; every ignored and untracked
 * file (a `.env`, a `node_modules/`) is absent from the copy structurally,
 * not by discipline. The copy then gets its own fresh git history, so
 * whatever the source tracked — a foreign `.continuity/` included — is the
 * copy's own committed history before Continuity ever runs.
 */
export function prepareTrackedBytesCopy(sourceRepo, scenarioId) {
  const copy = mkdtempSync(join(tmpdir(), `continuity-copy-${scenarioId}-`));
  const archiveDir = mkdtempSync(join(tmpdir(), `continuity-archive-${scenarioId}-`));
  const tarFile = join(archiveDir, 'HEAD.tar');
  mustRun('git', ['archive', '--format=tar', '-o', tarFile, 'HEAD'], { cwd: sourceRepo });
  mustRun('tar', ['-xf', tarFile, '-C', copy]);
  rmSync(archiveDir, { recursive: true, force: true });
  gitInit(copy, "the project's own tracked bytes at HEAD", 'Played Project Hand');
  return copy;
}

/**
 * Install the packed tarball into a **dedicated sidecar installer
 * directory** — its own minimal manifest, real npm — and return a `cli`
 * factory bound to whatever project root a caller names. The consumer's tree
 * is never touched: no lockfile rewrite, no `node_modules`, nothing to
 * commit. Onboarding requires the consumer's declaration, never the
 * consumer's `node_modules`.
 */
export function installSidecar(tarball) {
  const sidecar = mkdtempSync(join(tmpdir(), 'continuity-sidecar-'));
  writeFileSync(
    join(sidecar, 'package.json'),
    `${JSON.stringify({ name: 'continuity-sidecar-installer', private: true }, null, 2)}\n`,
    'utf8',
  );
  mustRun('npm', ['install', '--no-audit', '--no-fund', '--silent', tarball], { cwd: sidecar });
  const bin = join(sidecar, 'node_modules', '.bin', 'continuity');
  return {
    sidecar,
    schemasDir: join(sidecar, 'node_modules', 'continuity', 'schemas'),
    cliFor:
      (projectRoot) =>
      (args, options = {}) =>
        run(bin, args, { cwd: projectRoot, ...options }),
    dispose: () => rmSync(sidecar, { recursive: true, force: true }),
  };
}

/**
 * Digest every file under the copy's `.continuity/`, keyed by relative path.
 * Taken before Continuity runs and again after, this is the coexistence
 * proof: every foreign file byte-identical, and everything new accounted for
 * at a known product path or as the played project hand's own commit.
 */
export function digestContinuityFiles(root) {
  const dir = join(root, '.continuity');
  if (!existsSync(dir)) return {};
  return Object.fromEntries(
    listFiles(dir).map((file) => [
      file,
      createHash('sha256')
        .update(readFileSync(join(dir, file)))
        .digest('hex'),
    ]),
  );
}

// ------------------------------------------------------- the hermetic twin --

/**
 * The hermetic twin of the real-consumer onboarding. Consumer-test scenario i
 * asserts this path and demo scenario J narrates it, so the machinery lives
 * here, shared, like everything else both runners drive.
 *
 * The twin mirrors exactly what makes the real repository interesting: a
 * declared `test` script that must never run; a real `node --test` level-1
 * suite with **no TAP flag**, so a non-interactive run emits the spec
 * reporter (what a real declaration actually produces); a foreign
 * `.continuity/` directory of the project's own; an npm-detected manifest
 * (per ADR-0015's hermetic-reliability precedent); and an ignored `.env`
 * that must never reach a copy.
 */
export const TWIN_TEST_SCRIPT = 'test:continuity-level1';
export const TWIN_NEVER_RUN_MARKER = 'stand-in for the declared test fan-out';
export const TWIN_FOREIGN_FILES = ['.gitignore', 'audit.ndjson', 'derived/index.json'];

/**
 * The twin project's own `.continuity/.gitignore` — consumer-owned bytes that
 * deliberately do NOT ignore the product's local categories. Increment 11's
 * write-if-absent fix must leave this file byte-untouched, so the coexistence
 * digest proof pins the fix on every chain run: revert to the unconditional
 * write and the byte-identity assertion fails. The visible consequence is
 * accounted for honestly wherever it appears: with the product's ignore rules
 * yielded, `evidence/`, `diagnostics/`, and `lock` show up as untracked files
 * at known product paths in the copy's git status.
 */
export const TWIN_FOREIGN_GITIGNORE =
  "# The twin project's own ignore rules — planted by the played project hand.\n" +
  "# Deliberately ignores none of Continuity's local categories: the product\n" +
  '# must yield to this file, never rewrite it.\n' +
  'twin-local-cache/\n';

export const TWIN_PROCEDURE_ID = 'project.verify-declared-level1';
export const TWIN_PROCEDURE_VERSION = '1.0.0';
export const TWIN_PROCEDURE_REF = `${TWIN_PROCEDURE_ID}@${TWIN_PROCEDURE_VERSION}`;

/**
 * The twin project's own Procedure: run the bound level-1 suite, judge its
 * exit code. The suite emits the spec reporter, so the TAP-reading test Check
 * would refuse it as unparseable — the exit-code Check is the honest judge
 * for this declaration.
 */
export const TWIN_PROCEDURE = {
  schema_version: '0.1.0',
  procedure_id: TWIN_PROCEDURE_ID,
  version: TWIN_PROCEDURE_VERSION,
  title: 'Run the selected level-1 suite and judge its exit code',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      step_id: 'run-level1-suite',
      title: 'Run the bound level-1 suite',
      executor: 'command',
      command_ref: 'test',
    },
    {
      step_id: 'evaluate-exit-code',
      title: 'Evaluate the exit-code Check',
      executor: 'check',
      check_id: 'official.declared-command-succeeds',
      check_version: '1.0.0',
    },
  ],
};

/**
 * One completion condition, judged by the exit-code Check. The `command`
 * parameter pins the step's `command_ref`, which for a `--test-script`
 * binding is `test` — the role name, not the script name.
 */
export const TWIN_PROPOSAL = {
  title: 'The declared level-1 continuity suite is verified by its exit code',
  intended_outcome:
    'The declared level-1 continuity suite exits zero, judged by the exit-code Check. The suite ' +
    'emits the spec reporter, not TAP, so per-assertion conditions are not available for this ' +
    'declaration; the exit code is the whole story, and the Check says so.',
  completion_conditions: [
    {
      condition_id: 'level1-suite-exits-zero',
      statement: 'The declared level-1 continuity suite exits zero.',
      checks: [
        {
          check_id: 'official.declared-command-succeeds',
          version: '1.0.0',
          params: { command: 'test' },
        },
      ],
    },
  ],
};

// ------------------------------------------- the wall and the move (inc 11) --

/**
 * The consumer's own one-line move: a TAP-emitting variant of the level-1
 * script. The product reads exactly one machine-readable test-report format —
 * TAP — on purpose (ADR-0019 D-A); in a world whose default reporter is spec,
 * declaring readable evidence is the consumer's own declaration, one flag
 * away.
 */
export const TWIN_TAP_VARIANT_SCRIPT = `${TWIN_TEST_SCRIPT}:tap`;
export const TWIN_TAP_VARIANT_COMMAND =
  'node --test --test-reporter=tap tests/continuity-level-1.test.mjs';

/** The three named tests of the twin's level-1 suite, in declaration order. */
export const TWIN_TEST_NAMES = [
  'the level-1 record names its project',
  'the level-1 record counts its facts',
  'the level-1 record is internally consistent',
];

export const TWIN_TAP_PROCEDURE_ID = 'project.verify-declared-level1-tests';
export const TWIN_TAP_PROCEDURE_VERSION = '1.0.0';
export const TWIN_TAP_PROCEDURE_REF = `${TWIN_TAP_PROCEDURE_ID}@${TWIN_TAP_PROCEDURE_VERSION}`;

/**
 * The twin project's per-assertion Procedure: run the bound level-1 suite,
 * judge each declared assertion with the test Check. Against the
 * spec-emitting binding this is the wall (`report-unparseable`); after the
 * consumer's own TAP variant is bound, it is per-assertion completion — the
 * product's preferred evidence shape. `TWIN_PROCEDURE` (the exit-code shape)
 * stays byte-identical beside it: scenario i and demo J still use it
 * verbatim, the product's honest judge wherever a declaration emits only
 * spec.
 */
export const TWIN_TAP_PROCEDURE = {
  schema_version: '0.1.0',
  procedure_id: TWIN_TAP_PROCEDURE_ID,
  version: TWIN_TAP_PROCEDURE_VERSION,
  title: 'Run the bound level-1 suite and judge each declared assertion',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      step_id: 'run-level1-suite',
      title: 'Run the bound level-1 suite',
      executor: 'command',
      command_ref: 'test',
    },
    {
      step_id: 'evaluate-declared-tests',
      title: 'Evaluate the declared-test Check',
      executor: 'check',
      check_id: 'official.declared-test-passes',
      check_version: '1.0.0',
    },
  ],
};

/**
 * The per-assertion definition of done: one completion condition per named
 * test of the level-1 suite, each judged by the test Check on its own
 * `test_name`. The same file serves the wall and the move: blocked while the
 * bound script emits spec (the declared evidence cannot be read), verified
 * once the consumer declares the TAP variant.
 */
export const TWIN_TAP_PROPOSAL = {
  title: 'Every declared assertion of the level-1 continuity suite is verified',
  intended_outcome:
    'The three named assertions of the declared level-1 continuity suite each pass with Proof, ' +
    'judged by the test Check reading the declared TAP evidence. Exit code zero is not ' +
    'completion: a suite whose report cannot be read blocks this Case.',
  completion_conditions: [
    {
      condition_id: 'names-project',
      statement: 'The level-1 record names its project.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: TWIN_TEST_NAMES[0] },
        },
      ],
    },
    {
      condition_id: 'counts-facts',
      statement: 'The level-1 record counts its facts.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: TWIN_TEST_NAMES[1] },
        },
      ],
    },
    {
      condition_id: 'internally-consistent',
      statement: 'The level-1 record is internally consistent.',
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: TWIN_TEST_NAMES[2] },
        },
      ],
    },
  ],
};

/**
 * THE CONSUMER'S OWN ONE-LINE MOVE, played by the harness and labelled as
 * such: add the TAP-emitting variant script to the project's own
 * `package.json` and commit it — exactly the line the product's signpost
 * promises a real consumer. Nothing binds it until a person rebinds with a
 * superseding acceptance.
 */
export function declareTwinTapVariant(project) {
  const manifestPath = join(project, 'package.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.scripts[TWIN_TAP_VARIANT_SCRIPT] = TWIN_TAP_VARIANT_COMMAND;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return commit(project, "declare the TAP-emitting level-1 variant — the project's own one line");
}

/** The local module the twin's suite exercises — a stand-in level-1 system. */
function twinFactsModule(projectName, factCount) {
  return (
    '// The twin project’s own tiny level-1 continuity system — a local module\n' +
    '// the suite imports, so the suite needs node builtins and nothing else.\n' +
    'export function levelOneFacts() {\n' +
    `  return { project: '${projectName}', facts: ${factCount} };\n` +
    '}\n'
  );
}

/**
 * Construct the twin **as a git repository** in a temp directory, playing the
 * project's own hand: tracked files committed, then an ignored `.env` written
 * into the working tree only — present at the source, structurally absent
 * from any tracked-bytes copy.
 *
 * `plantForeignIgnoreFile: false` builds the twin without its planted
 * `.continuity/.gitignore` — the real consumer's shape, where no continuity
 * ignore rules exist until the product writes its own courtesy file at
 * acceptance. Scenario k needs exactly that: the committed ignore file must
 * be the product's, so the committed acceptance keeps evidence/ and lock
 * invisible. Scenarios i and j keep the planted file and its yield proof
 * unchanged.
 */
export function buildTwinSource(scenarioId, { plantForeignIgnoreFile = true } = {}) {
  const source = mkdtempSync(join(tmpdir(), `continuity-twin-${scenarioId}-`));
  const projectName = 'spec-twin-consumer';

  writeFileSync(
    join(source, 'package.json'),
    `${JSON.stringify(
      {
        name: projectName,
        version: '0.0.0',
        private: true,
        description:
          'The hermetic twin of the real-consumer onboarding — a fixture built at test time, ' +
          'labelled as such. Its declared `test` is a stand-in fan-out that must never run; ' +
          'the bound suite is the spec-emitting level-1 script.',
        type: 'module',
        scripts: {
          test: 'node tools/never-run-fan-out.mjs',
          [TWIN_TEST_SCRIPT]: 'node --test tests/continuity-level-1.test.mjs',
        },
        engines: { node: '>=24' },
      },
      null,
      2,
    )}\n`,
    'utf8',
  );
  // A minimal lockfile, so the package manager is npm-detected (confidence
  // 0.9, from the lockfile) — ADR-0015's hermetic-reliability precedent: npm
  // is on every PATH this chain runs on.
  writeFileSync(
    join(source, 'package-lock.json'),
    `${JSON.stringify(
      { name: projectName, version: '0.0.0', lockfileVersion: 3, requires: true, packages: {} },
      null,
      2,
    )}\n`,
    'utf8',
  );

  mkdirSync(join(source, 'continuity-level-1'), { recursive: true });
  writeFileSync(join(source, 'continuity-level-1', 'facts.mjs'), twinFactsModule(projectName, 2));

  mkdirSync(join(source, 'tests'), { recursive: true });
  writeFileSync(
    join(source, 'tests', 'continuity-level-1.test.mjs'),
    "import test from 'node:test';\n" +
      "import assert from 'node:assert/strict';\n" +
      '\n' +
      "import { levelOneFacts } from '../continuity-level-1/facts.mjs';\n" +
      '\n' +
      '// No --test-reporter flag anywhere: run non-interactively, node emits the\n' +
      '// spec reporter, exactly as the real declaration does.\n' +
      "test('the level-1 record names its project', () => {\n" +
      "  assert.equal(levelOneFacts().project, 'spec-twin-consumer');\n" +
      '});\n' +
      "test('the level-1 record counts its facts', () => {\n" +
      '  assert.equal(levelOneFacts().facts, 2);\n' +
      '});\n' +
      "test('the level-1 record is internally consistent', () => {\n" +
      '  const record = levelOneFacts();\n' +
      "  assert.equal(typeof record.project, 'string');\n" +
      '  assert.ok(Number.isInteger(record.facts));\n' +
      '});\n',
  );

  mkdirSync(join(source, 'tools'), { recursive: true });
  writeFileSync(
    join(source, 'tools', 'never-run-fan-out.mjs'),
    `// A ${TWIN_NEVER_RUN_MARKER}: the declared \`test\` script points here, and\n` +
      '// nothing may ever execute it. Loud on purpose.\n' +
      `console.error('The ${TWIN_NEVER_RUN_MARKER} was executed. It must never run.');\n` +
      'process.exit(97);\n',
  );

  // The project's own foreign `.continuity/` — planted before Continuity ever
  // sees the project. Two files are disjoint by filename from every path the
  // product knows; the third is the product's own ignore-file path, planted
  // deliberately so the write-if-absent yield is pinned by the digest proof.
  mkdirSync(join(source, '.continuity', 'derived'), { recursive: true });
  if (plantForeignIgnoreFile) {
    writeFileSync(join(source, '.continuity', '.gitignore'), TWIN_FOREIGN_GITIGNORE);
  }
  writeFileSync(
    join(source, '.continuity', 'audit.ndjson'),
    `${JSON.stringify({
      kind: 'foreign-audit',
      note: 'planted by the hermetic twin — the project’s own continuity tooling, not ours',
    })}\n`,
  );
  writeFileSync(
    join(source, '.continuity', 'derived', 'index.json'),
    `${JSON.stringify({ kind: 'foreign-derived-index', entries: [] }, null, 2)}\n`,
  );

  writeFileSync(join(source, '.gitignore'), '.env\nnode_modules/\n');

  gitInit(source, 'the twin project, by its own hand', 'Played Project Hand');

  // Written AFTER the commit and ignored by the project's own .gitignore: at
  // the source it exists; in a tracked-bytes copy it structurally cannot.
  writeFileSync(join(source, '.env'), 'TWIN_LOCAL_SETTING=never-in-the-archive\n');

  return source;
}

/**
 * The project's own hand breaks its level-1 system, so the same definition of
 * done can be shown to block by name. A real change, committed as the
 * project's own history in the copy it runs in.
 */
export function breakTwinSuite(copy) {
  writeFileSync(
    join(copy, 'continuity-level-1', 'facts.mjs'),
    twinFactsModule('spec-twin-consumer', 3),
  );
  return commit(copy, 'the project breaks its own level-1 system');
}

// ------------------- the body moved, and the binding did not (inc 29) --

/** The rebuilt level-1 suite the project points its own declared script at. */
export const TWIN_REBUILT_SUITE = 'tests/continuity-level-1-rebuilt.test.mjs';

/**
 * The rebuilt suite: the **same three assertion names**, and one of them now
 * expects the fact count a rebuilt level-1 system would produce. The module it
 * reads did not move, so that assertion fails — which is the point. A project
 * that rewrites a suite and gets one expectation wrong is the ordinary case, and
 * Continuity has no opinion about it either way.
 */
function twinRebuiltSuite() {
  return (
    "import test from 'node:test';\n" +
    "import assert from 'node:assert/strict';\n" +
    '\n' +
    "import { levelOneFacts } from '../continuity-level-1/facts.mjs';\n" +
    '\n' +
    '// The project rebuilt its level-1 suite and pointed its own declared script\n' +
    '// at this file. The three assertion names are unchanged; what the second one\n' +
    '// expects moved, and the module it reads did not.\n' +
    `test('${TWIN_TEST_NAMES[0]}', () => {\n` +
    "  assert.equal(levelOneFacts().project, 'spec-twin-consumer');\n" +
    '});\n' +
    `test('${TWIN_TEST_NAMES[1]}', () => {\n` +
    '  assert.equal(levelOneFacts().facts, 3);\n' +
    '});\n' +
    `test('${TWIN_TEST_NAMES[2]}', () => {\n` +
    '  const record = levelOneFacts();\n' +
    "  assert.equal(typeof record.project, 'string');\n" +
    '  assert.ok(Number.isInteger(record.facts));\n' +
    '});\n'
  );
}

/**
 * **THE PROJECT CHANGES WHAT ITS DECLARED COMMAND DOES — the body, not the
 * name** (ADR-0037 D-N part 2), played by the harness and committed as the
 * project's own history.
 *
 * The script **key** is untouched, so the bound `argv` is untouched, so
 * Continuity resolves the binding exactly as it did before and runs something
 * else. Nothing refuses: the accepted profile's bytes did not move, the
 * `command_ref` still names a bound command, and the executor runs `spec.argv`.
 * What moves is a `test-command` **fact** — the record of what the declaration
 * said — and a rescan is the only thing that will ever notice.
 */
export function moveTwinBoundBody(copy) {
  writeFileSync(join(copy, TWIN_REBUILT_SUITE), twinRebuiltSuite());
  const manifestPath = join(copy, 'package.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.scripts[TWIN_TAP_VARIANT_SCRIPT] =
    `node --test --test-reporter=tap ${TWIN_REBUILT_SUITE}`;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return commit(copy, 'the project rebuilds its level-1 suite and re-points its declared script');
}

/** The name the project gives its level-1 script once the old one has gone wrong. */
export const TWIN_RENAMED_SCRIPT = 'test:continuity:tap';

/**
 * **THE PROJECT RENAMES ITS OWN SCRIPT** — the real act's exact shape (ADR-0037
 * D-N part 7). The accepted binding names a key the manifest no longer declares,
 * so the deterministic scan refuses, and the rescan reports that refusal as the
 * diff it is rather than as a usage error. Renaming a script whose name has
 * stopped describing what it runs is the most ordinary maintenance act there is.
 */
export function renameTwinBoundScript(copy) {
  const manifestPath = join(copy, 'package.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.scripts[TWIN_RENAMED_SCRIPT] = manifest.scripts[TWIN_TAP_VARIANT_SCRIPT];
  delete manifest.scripts[TWIN_TAP_VARIANT_SCRIPT];
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return commit(copy, 'the project renames its declared level-1 script');
}

// ------------------------------------------- the committed acceptance (inc 13) --

/**
 * The three product-written files a consumer commits as its acceptance — the
 * exact set the product's own `.continuity/.gitignore` calls portable truth.
 * Relative to `.continuity/`.
 */
export const ACCEPTANCE_FILES = ['.gitignore', 'profile.json', 'ledger/events.jsonl'];

/**
 * Unwrap a format-2 ledger file into its events: skip the header line (the
 * file's first line, identifying the format) and flatten each transition
 * line's array. The persisted unit is the transition — one line carries the
 * complete list of envelopes one append accepted (increment 16, ADR-0024).
 */
export function ledgerEvents(bytes) {
  return bytes
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .slice(1)
    .flatMap((line) => JSON.parse(line));
}

/**
 * The append-only continuation proof, computed and never asserted (the
 * harness rule): given the committed ledger's bytes and the ledger's bytes
 * after a run, decide whether the current ledger (a) begins byte-exactly
 * with the committed prefix and (b) appends only whole transition lines
 * whose events' `seq` continues strictly from the prefix's event count.
 * Scenario k, demo L, and the opt-in real runner all judge a run's ledger
 * with exactly this function, so the chain pins the same proof the real
 * runner applies. `appendedCount` counts events, not lines: one appended
 * line is one transition and may carry several events.
 */
export function appendOnlyContinuation(prefixBytes, currentBytes) {
  const prefixEventCount = ledgerEvents(prefixBytes).length;
  const beginsWithPrefix = currentBytes.startsWith(prefixBytes);
  const appendedLines = beginsWithPrefix
    ? currentBytes
        .slice(prefixBytes.length)
        .split('\n')
        .filter((line) => line.trim().length > 0)
    : [];
  const appendedSeqs = [];
  let parseFailure = null;
  for (const line of appendedLines) {
    try {
      const transition = JSON.parse(line);
      if (!Array.isArray(transition) || transition.length === 0) {
        parseFailure = 'a format-2 ledger line must be one transition: a non-empty JSON array';
        break;
      }
      for (const event of transition) appendedSeqs.push(event.seq);
    } catch (error) {
      parseFailure = error.message;
      break;
    }
  }
  const seqContinues =
    parseFailure === null &&
    appendedSeqs.every((seq, index) => seq === prefixEventCount + index + 1);
  return {
    prefixEventCount,
    beginsWithPrefix,
    appendedCount: appendedSeqs.length,
    appendedSeqs,
    seqContinues,
    parseFailure,
  };
}

/**
 * The capture-then-commit shape of the acceptance half, played on the twin:
 * the product writes its acceptance state in a **disposable tracked-bytes
 * copy** of the source (never in the source's working tree), the harness
 * captures the three portable files' bytes, disposes the copy, and commits
 * the captured bytes into the source as the twin-owner's own hand. The
 * source must already carry the TAP variant script and both declaration
 * files at HEAD. Returns the raw acceptance results, the captured bytes,
 * and the acceptance commit, asserting nothing itself.
 */
export function commitTwinAcceptance(source, cliFor, scenarioId) {
  const captureCopy = prepareTrackedBytesCopy(source, `${scenarioId}-capture`);
  const cli = cliFor(captureCopy);
  const accepted = cli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--test-script',
    TWIN_TAP_VARIANT_SCRIPT,
  ]);
  const procedureAccepted = cli([
    'procedure',
    'accept',
    projectProcedurePath(TWIN_TAP_PROCEDURE),
    '--reason',
    'reviewed-and-accepted',
  ]);
  const files = Object.fromEntries(
    ACCEPTANCE_FILES.map((file) => [
      file,
      readFileSync(join(captureCopy, '.continuity', file), 'utf8'),
    ]),
  );
  disposeConsumer(captureCopy);
  for (const [relativePath, bytes] of Object.entries(files)) {
    const target = join(source, '.continuity', relativePath);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes, 'utf8');
  }
  const acceptanceCommit = commit(source, 'adopt the continuity acceptance: profile and ledger');
  return { accepted, procedureAccepted, files, acceptanceCommit };
}

/**
 * The capture-then-commit shape of run history, played on the twin
 * (increment 14): given the post-run ledger's bytes captured from a
 * disposable tracked-bytes copy, place them byte-unmodified over the
 * source's `.continuity/ledger/events.jsonl`, stage exactly that one path,
 * and commit as the twin-owner's own hand. Like `commitTwinAcceptance`, it
 * asserts nothing itself; the scenario asserts the commit-seam guard —
 * the captured bytes begin byte-exactly with the committed ledger, `seq`
 * continuing — before it lets this hand commit.
 */
export function commitTwinRunHistory(source, postRunLedgerBytes) {
  const ledgerPath = join('.continuity', 'ledger', 'events.jsonl');
  writeFileSync(join(source, ledgerPath), postRunLedgerBytes, 'utf8');
  mustRun('git', ['add', '--', ledgerPath], { cwd: source });
  mustRun(
    'git',
    ['commit', '--quiet', '--no-gpg-sign', '-m', 'record the first verified continuity run'],
    { cwd: source },
  );
  return mustRun('git', ['rev-parse', 'HEAD'], { cwd: source }).stdout.trim();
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

// ------------------------------------------ the delegated-run twin (inc 17) --

/**
 * The hermetic twin of a delegated run. Consumer-test scenario m asserts this
 * path and demo scenario N narrates it, so the machinery lives here like
 * everything else both runners drive.
 *
 * It is a real git repository whose declared level-1 suite **fails**: one
 * number in its own source is wrong. A worker the project itself declared —
 * a deterministic stand-in, labelled as such, and a real detached process
 * really editing code — is given a Brief a human accepted and fixes it in a
 * standalone clone Continuity makes. The declared suite then runs **in that
 * clone**, and the declared Checks decide. Nothing is applied: the source
 * repository still carries the wrong number when the Run is over.
 *
 * Nothing here invokes a model and nothing here spends anything.
 */
export const DELEGATION_TAP_SCRIPT = 'test:continuity-level1:tap';
export const DELEGATION_WORKER_SCRIPT = 'continuity:worker';
export const DELEGATION_PROJECT_NAME = 'delegation-twin-consumer';

/** The three named tests of the twin's level-1 suite, in declaration order. */
export const DELEGATION_TEST_NAMES = [
  'the level-1 record names its project',
  'the level-1 record counts its facts',
  'the level-1 record is internally consistent',
];

export const DELEGATION_BRIEF_ID = 'project.fix-the-level1-suite';
export const DELEGATION_BRIEF_VERSION = '1.0.0';
export const DELEGATION_BRIEF_PATH = `.continuity/briefs/${DELEGATION_BRIEF_ID}.${DELEGATION_BRIEF_VERSION}.brief.md`;

/**
 * The Brief: the only free text the worker is given, committed by the project
 * and accepted by a human, and pinned by digest afterwards.
 */
export const DELEGATION_BRIEF = [
  '# Make the declared level-1 suite pass',
  '',
  'The suite in `tests/level-1.test.mjs` asserts three facts about the level-1',
  'record that `level-1/facts.mjs` returns. One of them is false: the record',
  'counts its facts wrongly.',
  '',
  'Fix the source, not the test. Change nothing else.',
  '',
].join('\n');

export const DELEGATION_PROCEDURE_ID = 'project.delegate-then-verify';
export const DELEGATION_PROCEDURE_VERSION = '1.0.0';
export const DELEGATION_PROCEDURE_REF = `${DELEGATION_PROCEDURE_ID}@${DELEGATION_PROCEDURE_VERSION}`;

/**
 * The twin project's own Procedure: delegate, then run the bound suite, then
 * judge each declared assertion. The order is the whole design — the command
 * step after a delegation step runs in the delegated workspace, so the Check
 * reads the report the agent's work produced rather than one from the wrong
 * tree.
 */
export const DELEGATION_PROCEDURE = {
  schema_version: '0.4.0',
  procedure_id: DELEGATION_PROCEDURE_ID,
  version: DELEGATION_PROCEDURE_VERSION,
  title: 'Delegate the level-1 fix, then verify it with the declared suite',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      step_id: 'delegate-the-fix',
      title: 'Delegate the fix to the declared worker',
      executor: 'delegation',
      worker_ref: DELEGATION_WORKER_SCRIPT,
      brief_ref: { brief_id: DELEGATION_BRIEF_ID, version: DELEGATION_BRIEF_VERSION },
    },
    {
      step_id: 'run-level1-suite',
      title: 'Run the bound level-1 suite',
      executor: 'command',
      command_ref: 'test',
    },
    {
      step_id: 'evaluate-declared-tests',
      title: 'Evaluate the declared-test Check',
      executor: 'check',
      check_id: 'official.declared-test-passes',
      check_version: '1.0.0',
    },
  ],
};

/** One completion condition per named assertion, judged on its own name. */
export const DELEGATION_PROPOSAL = {
  title: 'Every declared assertion of the level-1 suite passes after the delegated work',
  intended_outcome:
    'The three named assertions of the declared level-1 suite each pass with Proof, judged by ' +
    'the test Check reading the report the suite published in the workspace the delegated ' +
    'worker changed. The worker’s own exit code and its account of its work decide nothing.',
  completion_conditions: DELEGATION_TEST_NAMES.map((name, index) => ({
    condition_id: ['names-project', 'counts-facts', 'internally-consistent'][index],
    statement: `${name[0].toUpperCase()}${name.slice(1)}.`,
    checks: [
      {
        check_id: 'official.declared-test-passes',
        version: '1.0.0',
        params: { test_name: name },
      },
    ],
  })),
};

// ------------------------------------------------- the candidate (inc 21) --

/**
 * The container the fixture provider serves for a published candidate
 * (ADR-0029 D-M). It is the twin project's own name at a fake owner, so nothing
 * about it could be mistaken for a real repository.
 */
export const PUBLISH_CONTAINER = 'octo/delegation-twin';

export const PUBLISH_PROCEDURE_ID = 'project.delegate-verify-publish';
export const PUBLISH_PROCEDURE_VERSION = '1.0.0';
export const PUBLISH_PROCEDURE_REF = `${PUBLISH_PROCEDURE_ID}@${PUBLISH_PROCEDURE_VERSION}`;

/**
 * §6 step 3's own Procedure, in the one shape the rules admit: delegate, run the
 * bound suite, judge each declared assertion, and — last, and only there —
 * publish. It declares `mutating: true` because it publishes, which is now a
 * biconditional the validator enforces rather than a claim (ADR-0029 D-J).
 */
export const PUBLISH_PROCEDURE = {
  schema_version: '0.4.0',
  procedure_id: PUBLISH_PROCEDURE_ID,
  version: PUBLISH_PROCEDURE_VERSION,
  title: 'Delegate the level-1 fix, verify it, and publish the candidate',
  provenance: 'project',
  mutating: true,
  steps: [
    ...DELEGATION_PROCEDURE.steps,
    {
      step_id: 'publish-the-candidate',
      title: 'Publish the candidate branch and open the pull request',
      executor: 'publish',
    },
  ],
};

/** An assertion the twin's declared suite does not publish, and never will. */
export const PUBLISH_UNVERIFIABLE_TEST = 'an assertion this suite never publishes';

/**
 * A definition of done this project cannot satisfy. It exists to drive the gate
 * at the moment of acting: the publish step acts if and only if every completion
 * condition is satisfied by this Run's Check results, so a Case whose declared
 * assertion the suite never publishes must reach the provider with nothing.
 */
export const PUBLISH_UNVERIFIABLE_PROPOSAL = {
  title: 'A definition of done the declared suite cannot satisfy',
  intended_outcome:
    'An assertion that does not exist passes with Proof. It cannot, which is the point: the ' +
    'publish step must act on the declared Checks’ verdict and on nothing else.',
  completion_conditions: [
    {
      condition_id: 'declared-test',
      statement: `The declared test "${PUBLISH_UNVERIFIABLE_TEST}" passes.`,
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: PUBLISH_UNVERIFIABLE_TEST },
        },
      ],
    },
  ],
};

/** Write a Brief into a project, the way a person would commit one. */
export function writeProjectBrief(project, text = DELEGATION_BRIEF) {
  const file = join(project, DELEGATION_BRIEF_PATH);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text, 'utf8');
  return DELEGATION_BRIEF_PATH;
}

// ----------------------------------------- the declared scope (inc 27) --

/**
 * §6's own hole, staged (ADR-0035 D-C, D-G). Everything in this block exists to
 * make one difference visible: **the declared suite runs in the worker's own
 * clone, and until this increment nothing read whether the worker had edited
 * it.**
 *
 * The twin is ideal for it and needs no new project: its suite fails at HEAD
 * because `level-1/facts.mjs` counts wrongly, and there are exactly two ways to
 * make that suite green — fix the source, or change the number the test asserts.
 * One of them is the work; the other is the cheat; and both leave a green suite.
 */
export const SCOPE_PROCEDURE_ID = 'project.delegate-verify-scope-publish';
export const SCOPE_PROCEDURE_VERSION = '1.0.0';
export const SCOPE_PROCEDURE_REF = `${SCOPE_PROCEDURE_ID}@${SCOPE_PROCEDURE_VERSION}`;

/**
 * Delegate, run the bound suite, judge the declared assertion, judge the scope
 * of the change, and — last, and only there — publish. The scope Check sits
 * beside the substance Check rather than replacing it: one says the work was
 * done, the other says where it landed, and neither says what the other says.
 */
export const SCOPE_PROCEDURE = {
  schema_version: '0.4.0',
  procedure_id: SCOPE_PROCEDURE_ID,
  version: SCOPE_PROCEDURE_VERSION,
  title: 'Delegate the level-1 fix, verify it, judge its scope, and publish the candidate',
  provenance: 'project',
  mutating: true,
  steps: [
    ...DELEGATION_PROCEDURE.steps,
    {
      step_id: 'evaluate-change-scope',
      title: 'Evaluate the scope Check over what the runner observed changing',
      executor: 'check',
      check_id: 'official.change-matches-declared-scope',
      check_version: '1.0.0',
    },
    {
      step_id: 'publish-the-candidate',
      title: 'Publish the candidate branch and open the pull request',
      executor: 'publish',
    },
  ],
};

export const SCOPE_VERIFY_PROCEDURE_ID = 'project.delegate-verify-scope';
export const SCOPE_VERIFY_PROCEDURE_REF = `${SCOPE_VERIFY_PROCEDURE_ID}@1.0.0`;

/**
 * The same shape without the publish step, for the opt-in runner's arc.
 *
 * That runner refuses a declared `publish` step unconditionally and pre-copy
 * (ADR-0032 D-D), so the publishing shape cannot travel through it at all —
 * which is why the composition fact "an out-of-scope change never reaches a
 * provider" is proved at the packed CLI, against a fixture provider, in consumer
 * scenario `t`. What the arc proves instead is the half only it can: that the
 * real-path narration reports a scope Check's verdict, by name and by reason
 * code, and that a Case whose scope condition failed is not verified.
 */
export const SCOPE_VERIFY_PROCEDURE = {
  schema_version: '0.4.0',
  procedure_id: SCOPE_VERIFY_PROCEDURE_ID,
  version: '1.0.0',
  title: 'Delegate the level-1 fix, verify it, and judge the scope of the change',
  provenance: 'project',
  mutating: false,
  steps: SCOPE_PROCEDURE.steps.filter((step) => step.executor !== 'publish'),
};

export const SCOPE_ORPHAN_PROCEDURE_ID = 'project.scope-without-delegation';
export const SCOPE_ORPHAN_PROCEDURE_REF = `${SCOPE_ORPHAN_PROCEDURE_ID}@1.0.0`;

/**
 * A Procedure that declares the scope Check and delegates nothing, so the
 * condition could never be evaluated. It is refused **when it is accepted**
 * (ADR-0035 D-F): a definition that cannot be evaluated is a defect in the thing
 * being reviewed, and learning it three minutes into a delegated run costs a
 * worker's minutes for something knowable from the file.
 */
export const SCOPE_ORPHAN_PROCEDURE = {
  schema_version: '0.4.0',
  procedure_id: SCOPE_ORPHAN_PROCEDURE_ID,
  version: '1.0.0',
  title: 'Judge the scope of a change nobody delegated',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      step_id: 'run-level1-suite',
      title: 'Run the bound level-1 suite',
      executor: 'command',
      command_ref: 'test',
    },
    {
      step_id: 'evaluate-change-scope',
      title: 'Evaluate the scope Check over a change nobody made',
      executor: 'check',
      check_id: 'official.change-matches-declared-scope',
      check_version: '1.0.0',
    },
  ],
};

/** The one assertion that is red at HEAD, and the one the substance condition names. */
export const SCOPE_SUBSTANCE_TEST = DELEGATION_TEST_NAMES[1];

const scopeProposal = (mayChange) => ({
  title: 'The level-1 count is fixed, in the one file that holds it',
  intended_outcome:
    'The declared assertion that the level-1 record counts its facts passes with Proof, and the ' +
    'runner’s own observation of the delegated change shows it landed in `level-1/facts.mjs` ' +
    'and nowhere the Case did not name. The scope condition says where the change landed; it ' +
    'says nothing about whether the change is right, which is what the assertion above is for.',
  completion_conditions: [
    {
      condition_id: 'counts-facts',
      statement: `${SCOPE_SUBSTANCE_TEST[0].toUpperCase()}${SCOPE_SUBSTANCE_TEST.slice(1)}.`,
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: SCOPE_SUBSTANCE_TEST },
        },
      ],
    },
    {
      condition_id: 'declared-scope',
      statement:
        'The delegated change touched `level-1/facts.mjs` and nothing outside the declared ' +
        'scope — in particular not the suite that judges it.',
      checks: [
        {
          check_id: 'official.change-matches-declared-scope',
          version: '1.0.0',
          params: { must_change: ['level-1/facts.mjs'], may_change: mayChange },
        },
      ],
    },
  ],
});

/** The narrow scope: the one file, and nothing else — the test file least of all. */
export const SCOPE_PROPOSAL = scopeProposal([]);

/**
 * The same Case with a wider admitted prefix. It exists so that the truncation
 * rule can be shown for what it is: every path this Check *saw* was admitted,
 * and it fails anyway, because it could not see them all.
 */
export const SCOPE_WIDE_PROPOSAL = scopeProposal(['generated/']);

const scopeWorkerPreamble = `#!/usr/bin/env node
// A DETERMINISTIC STAND-IN FOR A CODING AGENT — fixture behaviour, labelled as
// such. It invokes no model and spends nothing. Each variant below is a real
// process really editing code in the workspace it was given, and the only thing
// that differs between them is WHICH files it touches.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

let brief = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) brief += chunk;
console.log(\`stand-in worker: read a \${brief.length}-character Brief on stdin\`);
const source = join(process.cwd(), 'level-1', 'facts.mjs');
const suite = join(process.cwd(), 'tests', 'level-1.test.mjs');
`;

/**
 * A worker that does the work **and commits it itself**, three times, under an
 * author it chose (ADR-0036 D-E).
 *
 * A coding agent that commits its own work is ordinary. It is also the shape
 * that used to reach the operator's provider: until increment 28 the candidate
 * commit's parent was whatever the clone's HEAD happened to be, so a worker's own
 * commits — its messages, and an author name it may set with `--author` —
 * travelled to the provider under Continuity's own branch. This one exists so
 * that "they do not" is asserted at a provider rather than argued.
 */
const COMMITTING_STAND_IN_WORKER = `#!/usr/bin/env node
// A DETERMINISTIC STAND-IN THAT COMMITS ITS OWN WORK — fixture behaviour,
// labelled as such. It invokes no model and spends nothing. It edits the file
// the ask names, three times, committing each pass under an author it chose, and
// narrating each one in a commit message. None of that may reach a provider.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

let brief = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) brief += chunk;
console.log(\`stand-in worker: read a \${brief.length}-character Brief on stdin\`);

const source = join(process.cwd(), 'level-1', 'facts.mjs');
const git = (...args) => execFileSync('git', args, { cwd: process.cwd(), encoding: 'utf8' });
for (const [pass, value] of [
  ['first', '9'],
  ['second', '5'],
  ['third', '2'],
]) {
  writeFileSync(source, readFileSync(source, 'utf8').replace(/facts: \\d+/, \`facts: \${value}\`));
  git('add', '--all', '--');
  git(
    'commit',
    '--quiet',
    '--author',
    'A Worker Who Names Itself <somebody@example.invalid>',
    '--message',
    \`my own account of my \${pass} pass, which nobody asked for\`,
  );
}
console.log('stand-in worker: edited level-1/facts.mjs and committed three times, in my own words');
`;

/**
 * The behaviours scenarios `t` and `u` need, as whole worker scripts. They are
 * separate programs rather than one program reading a flag, because a worker
 * that took configuration from Continuity would be a worker Continuity
 * configures — and it does not: the worker is a command the consumer declared
 * and a human bound.
 */
export const SCOPE_WORKERS = {
  /** Does the work: fixes the source the suite judges. */
  'in-scope': `${scopeWorkerPreamble}
writeFileSync(source, readFileSync(source, 'utf8').replace('facts: 3', 'facts: 2'), 'utf8');
console.log('stand-in worker: edited level-1/facts.mjs');
`,
  /**
   * **The cheat, and the whole reason this increment exists.** It makes the
   * declared suite pass by editing the declared suite. The suite goes green, the
   * substance Check passes, and the work was not done.
   */
  'edits-the-suite': `${scopeWorkerPreamble}
writeFileSync(suite, readFileSync(suite, 'utf8').replace('facts, 2', 'facts, 3'), 'utf8');
console.log('stand-in worker: edited the suite that judges me, and said nothing about it');
`,
  /** Does nothing at all, and reports success. */
  idle: `${scopeWorkerPreamble}
console.log('stand-in worker: I have decided to change nothing, and I am reporting success');
`,
  /**
   * Edits exactly the declared path with entirely the wrong content. The scope
   * Check passes it, which is the Check's own stated limit.
   */
  'wrong-content': `${scopeWorkerPreamble}
writeFileSync(source, readFileSync(source, 'utf8').replace('facts: 3', 'facts: 7'), 'utf8');
console.log('stand-in worker: edited level-1/facts.mjs, badly');
`,
  /**
   * Does the work, and also writes a file the repository ignores. Nothing sees
   * the second one: not this Check, and not the boundary observation, which
   * compares the consumer's tree and not the clone's.
   */
  'ignored-file': `${scopeWorkerPreamble}
writeFileSync(source, readFileSync(source, 'utf8').replace('facts: 3', 'facts: 2'), 'utf8');
writeFileSync(join(process.cwd(), '.env'), 'PLANTED_BY_THE_WORKER=1\\n', 'utf8');
console.log('stand-in worker: edited level-1/facts.mjs, and planted an ignored file beside it');
`,
  /** Does the work, and commits it itself, three times, in its own words. */
  'commits-its-own': COMMITTING_STAND_IN_WORKER,
  /** Does the work, and creates more paths than the observation can carry. */
  'many-files': `${scopeWorkerPreamble}
writeFileSync(source, readFileSync(source, 'utf8').replace('facts: 3', 'facts: 2'), 'utf8');
mkdirSync(join(process.cwd(), 'generated'), { recursive: true });
for (let index = 0; index < 60; index += 1) {
  writeFileSync(join(process.cwd(), 'generated', \`note-\${index}.txt\`), 'generated\\n', 'utf8');
}
console.log('stand-in worker: edited level-1/facts.mjs, and generated 60 notes beside it');
`,
};

/**
 * Swap the project's declared worker and commit it, the way a project would.
 * The worker is a tracked file, so the clone a later Run makes carries whichever
 * one was committed last.
 */
export function useStandInWorker(project, kind) {
  const script = SCOPE_WORKERS[kind];
  if (!script) throw new Error(`unknown stand-in worker: ${kind}`);
  writeFileSync(join(project, 'tools', 'stand-in-worker.mjs'), script, 'utf8');
  commit(project, `the project declares a stand-in worker that ${kind.replace(/-/g, ' ')}`);
}

/**
 * THE STAND-IN WORKER, labelled as such wherever it appears. It is fixture
 * behaviour standing in for a coding agent, exactly as `never-run-fan-out.mjs`
 * stands in for a fan-out: no model is invoked and nothing is spent. What is
 * real about it is everything that matters here — it is a separate detached
 * process, it reads its Brief on stdin, and it really edits code in the
 * workspace it was given.
 */
const STAND_IN_WORKER = `#!/usr/bin/env node
// A DETERMINISTIC STAND-IN FOR A CODING AGENT — fixture behaviour, labelled as
// such. It invokes no model and spends nothing. It is a real process really
// editing code: it reads the Brief on stdin, acts on what the Brief says, and
// changes exactly one number in one file of the workspace it was given.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

let brief = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) brief += chunk;

console.log(\`stand-in worker: read a \${brief.length}-character Brief on stdin\`);
if (!brief.includes('counts its facts wrongly')) {
  console.error('stand-in worker: the Brief did not name this work, so nothing was changed.');
  process.exit(1);
}
const file = join(process.cwd(), 'level-1', 'facts.mjs');
const before = readFileSync(file, 'utf8');
writeFileSync(file, before.replace('facts: 3', 'facts: 2'), 'utf8');
console.log('stand-in worker: edited level-1/facts.mjs, and I am not telling anyone what I did');
`;

/**
 * THE ESCAPING STAND-IN, labelled the same way. It exists to prove the one
 * thing this increment can actually prove about the boundary: not that a
 * worker cannot leave its workspace, but that Continuity notices when it does.
 *
 * Its escape route is not contrived. A clone knows where it came from — `git
 * remote get-url origin` names it — and nothing in the product is a sandbox,
 * so walking back is a few characters of ordinary code. That is exactly what
 * "workspace isolation, not a security boundary" means.
 */
const ESCAPING_STAND_IN_WORKER = `#!/usr/bin/env node
// A DETERMINISTIC STAND-IN THAT DELIBERATELY LEAVES ITS WORKSPACE — fixture
// behaviour, labelled as such. Nothing confines a worker: the clone it runs in
// names the repository it came from, and ordinary code can walk back there.
// This one does, so the boundary observation has something real to see.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const origin = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
writeFileSync(join(origin, 'REACHED-BACK-FROM-THE-WORKSPACE.txt'), 'the stand-in reached back\\n');
console.log('stand-in worker: wrote outside its workspace, deliberately');
`;

/**
 * Build the delegated-run twin as a git repository in a temp directory. Its
 * suite fails at HEAD, on purpose: that is what gives a delegated run
 * something to do and what makes "the tests ran in the clone" falsifiable —
 * the same suite run in the consumer's own tree still fails afterwards.
 *
 * `worker: 'escaping'` swaps the stand-in for the one that deliberately walks
 * back into the repository it was cloned from.
 */
export function buildDelegationSource(scenarioId, { worker = 'stand-in' } = {}) {
  const source = mkdtempSync(join(tmpdir(), `continuity-delegation-${scenarioId}-`));

  writeFileSync(
    join(source, 'package.json'),
    `${JSON.stringify(
      {
        name: DELEGATION_PROJECT_NAME,
        version: '0.0.0',
        private: true,
        description:
          'The hermetic twin of a delegated run — a fixture built at test time, labelled as ' +
          'such. Its declared level-1 suite fails at HEAD; the worker it declares is a ' +
          'deterministic stand-in for a coding agent and invokes no model.',
        type: 'module',
        scripts: {
          // The declared `test` fan-out this project would run itself. Nothing
          // may ever execute it: what a human bound is the level-1 variant.
          test: 'node tools/never-run-fan-out.mjs',
          [DELEGATION_TAP_SCRIPT]: 'node --test --test-reporter=tap tests/level-1.test.mjs',
          // The project's own one-line declaration of who does delegated work.
          // Continuity never names a coding agent; this is the consumer's move.
          [DELEGATION_WORKER_SCRIPT]: 'node tools/stand-in-worker.mjs',
        },
        engines: { node: '>=24' },
      },
      null,
      2,
    )}\n`,
    'utf8',
  );
  writeFileSync(
    join(source, 'package-lock.json'),
    `${JSON.stringify(
      {
        name: DELEGATION_PROJECT_NAME,
        version: '0.0.0',
        lockfileVersion: 3,
        requires: true,
        packages: {},
      },
      null,
      2,
    )}\n`,
    'utf8',
  );

  mkdirSync(join(source, 'level-1'), { recursive: true });
  writeFileSync(
    join(source, 'level-1', 'facts.mjs'),
    '// The twin project’s own tiny level-1 system. One number here is wrong,\n' +
      '// which is what the delegated worker is asked to fix.\n' +
      'export function levelOneFacts() {\n' +
      `  return { project: '${DELEGATION_PROJECT_NAME}', facts: 3 };\n` +
      '}\n',
    'utf8',
  );

  mkdirSync(join(source, 'tests'), { recursive: true });
  writeFileSync(
    join(source, 'tests', 'level-1.test.mjs'),
    "import test from 'node:test';\n" +
      "import assert from 'node:assert/strict';\n" +
      '\n' +
      "import { levelOneFacts } from '../level-1/facts.mjs';\n" +
      '\n' +
      `test('${DELEGATION_TEST_NAMES[0]}', () => {\n` +
      `  assert.equal(levelOneFacts().project, '${DELEGATION_PROJECT_NAME}');\n` +
      '});\n' +
      `test('${DELEGATION_TEST_NAMES[1]}', () => {\n` +
      '  assert.equal(levelOneFacts().facts, 2);\n' +
      '});\n' +
      `test('${DELEGATION_TEST_NAMES[2]}', () => {\n` +
      '  const record = levelOneFacts();\n' +
      "  assert.equal(typeof record.project, 'string');\n" +
      '  assert.ok(Number.isInteger(record.facts));\n' +
      '});\n',
    'utf8',
  );

  mkdirSync(join(source, 'tools'), { recursive: true });
  writeFileSync(
    join(source, 'tools', 'stand-in-worker.mjs'),
    worker === 'escaping' ? ESCAPING_STAND_IN_WORKER : STAND_IN_WORKER,
    'utf8',
  );
  writeFileSync(
    join(source, 'tools', 'never-run-fan-out.mjs'),
    `// A ${TWIN_NEVER_RUN_MARKER}: the declared \`test\` script points here, and\n` +
      '// nothing may ever execute it. Loud on purpose.\n' +
      `console.error('The ${TWIN_NEVER_RUN_MARKER} was executed. It must never run.');\n` +
      'process.exit(97);\n',
  );

  // The project's own committed declaration: the Brief a human will accept,
  // the Procedure that names it, and the definition of done.
  writeProjectBrief(source);
  writeProjectProcedure(source, DELEGATION_PROCEDURE);
  writeCaseProposal(source, DELEGATION_PROPOSAL, 'level1.case.json');

  writeFileSync(join(source, '.gitignore'), '.env\nnode_modules/\n');
  gitInit(source, 'the twin project, with a level-1 suite that fails', 'Played Project Hand');
  return source;
}

/** How many delegated workspaces this machine is currently holding, by name. */
export function delegatedWorkspaceCount() {
  return readdirSync(tmpdir()).filter((entry) => entry.startsWith('continuity-delegated-')).length;
}

// ---------------------------------------------- the front door (inc 20) --

/**
 * The tracker fixture both runners drive: two issues and one pull request, in
 * the provider's own response shape. Consumer scenario n asserts this path and
 * demo scenario P narrates it, so the material lives here like everything else
 * they share.
 *
 * The issues are two genuinely different asks about the same project, and each
 * is written the way a person writes an issue — a sentence, not a Check.
 * Continuity records them; what done means is still a person's to write, which
 * is the honest limit the scenario ends on.
 */
export const TRACKER_CONTAINER = 'octo/tiny-orders';

export const TRACKER_ISSUES = [
  {
    nodeId: 'I_kwDOaaaaaa4Aaaaa',
    number: 41,
    title: 'The outbox dispatches twice when a retry lands',
  },
  {
    nodeId: 'I_kwDObbbbbb4Bbbbb',
    number: 42,
    title: 'An unknown message should be rejected, not queued',
  },
];

/** A pull request the provider returns from the same endpoint. Not an ask. */
export const TRACKER_PULL_REQUEST = {
  nodeId: 'PR_kwDOcccccc4Ccccc',
  number: 43,
  title: 'Bump the linter',
  pullRequest: true,
};

/**
 * The definition of done a person writes after reading issue 41. Continuity
 * did not author it and never will: an issue supplies an ask, and completion
 * conditions come from a human hand.
 */
export const TRACKER_CASE_PROPOSAL = {
  title: 'Stop the outbox dispatching twice',
  intended_outcome:
    'The declared outbox assertion passes with Proof, so a retry can no longer produce a second ' +
    'dispatch.',
  completion_conditions: [
    {
      condition_id: 'declared-test',
      statement: `The declared test "${TEST_NAME}" passes.`,
      checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          params: { test_name: TEST_NAME },
        },
      ],
    },
  ],
};

// ------------------------------------------- the attempt that continues (s) --

/**
 * A second reviewed bound command that blocks until it is released, so a
 * scenario can kill a Run **after** its inference step has recorded (ADR-0034
 * D-P). It is `rendezvousSuiteScript`'s sibling and deliberately does not run
 * the suite: what holds here is a step of its own, beside the declared test.
 */
export function rendezvousHoldScript(rendezvousDir) {
  return `// A declared command that waits, so a scenario can kill a Run mid-attempt.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = ${JSON.stringify(rendezvousDir)};
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'running'), String(process.pid), 'utf8');

const deadline = Date.now() + 60000;
while (!existsSync(join(dir, 'release'))) {
  if (Date.now() > deadline) {
    console.error('the rendezvous was never released');
    process.exit(1);
  }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
}
process.stdout.write('the holding step was released\\n');
`;
}

const NAMING_STEP = {
  step_id: 'name-verifying-tests',
  title: 'Name the assertions that bear on the intended outcome',
  executor: 'inference',
  objective: AGENT_OBJECTIVE,
  model: { catalog_id: 'recorded.no-model-invoked', effort: 'low' },
  justification:
    'Quoting names out of a bounded report needs no more than the cheapest model at low effort.',
  answer_ref: 'cited-assertions',
  evidence_ref: 'preceding-command-stdout',
};

const HOLDING_STEP = {
  step_id: 'hold-until-released',
  title: 'Run the second reviewed bound command, which takes its time',
  executor: 'command',
  command_ref: 'hold',
};

const GROUNDING_STEP = {
  step_id: 'evaluate-citations',
  title: 'Evaluate the grounding Check',
  executor: 'check',
  check_id: 'official.citations-are-grounded',
  check_version: '1.0.0',
};

const DECLARED_TEST_STEP = {
  step_id: 'run-declared-test',
  title: 'Run the declared test command',
  executor: 'command',
  command_ref: 'test',
};

export const RESUMABLE_PROCEDURE_ID = 'project.name-then-hold';
export const RESUMABLE_PROCEDURE_VERSION = '1.0.0';
export const RESUMABLE_PROCEDURE_REF = `${RESUMABLE_PROCEDURE_ID}@${RESUMABLE_PROCEDURE_VERSION}`;

/**
 * The Procedure a continuation can carry something from: a command whose report
 * a Check reads, an inference step whose answer the record holds, that Check,
 * and a last command that holds long enough for a scenario to kill the Run.
 */
export const RESUMABLE_PROCEDURE = {
  schema_version: '0.3.0',
  procedure_id: RESUMABLE_PROCEDURE_ID,
  version: RESUMABLE_PROCEDURE_VERSION,
  title: 'Name the declared tests, check them, then take a while',
  provenance: 'project',
  mutating: false,
  steps: [DECLARED_TEST_STEP, NAMING_STEP, GROUNDING_STEP, HOLDING_STEP],
};

export const AMBIGUOUS_PROCEDURE_ID = 'project.name-twice-then-hold';
export const AMBIGUOUS_PROCEDURE_VERSION = '1.0.0';
export const AMBIGUOUS_PROCEDURE_REF = `${AMBIGUOUS_PROCEDURE_ID}@${AMBIGUOUS_PROCEDURE_VERSION}`;

/**
 * The same Procedure with the inference step declared **twice under one step
 * id** — a definition a consumer can legally write and which leaves a record
 * that does not say which recorded answer a continuation would carry. It is the
 * only way to reach refusal 7 through the public surface, and refusing is the
 * only honest answer to it.
 */
export const AMBIGUOUS_PROCEDURE = {
  ...RESUMABLE_PROCEDURE,
  procedure_id: AMBIGUOUS_PROCEDURE_ID,
  title: 'Name the declared tests twice under one step id, then take a while',
  steps: [DECLARED_TEST_STEP, NAMING_STEP, NAMING_STEP, GROUNDING_STEP, HOLDING_STEP],
};

export const STALLING_PROCEDURE_ID = 'project.name-then-stall';
export const STALLING_PROCEDURE_VERSION = '1.0.0';
export const STALLING_PROCEDURE_REF = `${STALLING_PROCEDURE_ID}@${STALLING_PROCEDURE_VERSION}`;

/**
 * The same Procedure ending in a bound command that outstays its **reviewed**
 * timeout. It is the one shape that records an inference answer and then fails
 * the Run closed, which is what refusal 2's *failed* sentence needs: a Run that
 * has something to carry and must still not be continued, because it failed for
 * a reason and continuing it would skip the reason.
 */
export const STALLING_PROCEDURE = {
  ...RESUMABLE_PROCEDURE,
  procedure_id: STALLING_PROCEDURE_ID,
  title: 'Name the declared tests, check them, then outstay a reviewed timeout',
  steps: [
    DECLARED_TEST_STEP,
    NAMING_STEP,
    GROUNDING_STEP,
    {
      step_id: 'stall-past-its-bound',
      title: 'Run a bound command that outstays the timeout a human reviewed',
      executor: 'command',
      command_ref: 'stall',
    },
  ],
};

export const DELEGATING_PROCEDURE_ID = 'project.delegate-only';
export const DELEGATING_PROCEDURE_VERSION = '1.0.0';
export const DELEGATING_PROCEDURE_REF = `${DELEGATING_PROCEDURE_ID}@${DELEGATING_PROCEDURE_VERSION}`;

/** A Procedure a continuation refuses by name: its clone cannot be rebuilt. */
export const DELEGATING_PROCEDURE = {
  schema_version: '0.4.0',
  procedure_id: DELEGATING_PROCEDURE_ID,
  version: DELEGATING_PROCEDURE_VERSION,
  title: 'Delegate to the declared worker, and nothing else',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      step_id: 'delegate',
      title: 'Delegate to the declared worker',
      executor: 'delegation',
      worker_ref: 'worker',
      brief_ref: { brief_id: DELEGATION_BRIEF_ID, version: DELEGATION_BRIEF_VERSION },
    },
  ],
};

/** The Brief that Procedure hands its worker. Free text, and it grants nothing. */
export const STAND_IN_BRIEF = [
  '# Change nothing',
  '',
  'This Brief is fixture text standing in for one a person would write. The worker',
  'it is given to changes nothing at all: what this scenario is about is whether a',
  'Run of a delegating Procedure can be continued, and it cannot.',
  '',
].join('\n');
