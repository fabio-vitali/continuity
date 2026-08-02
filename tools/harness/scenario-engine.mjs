// The declarative scenario engine (ADR-0040 D-B).
//
// One engine drives a scenario declaration in one of two output modes —
// `assert` for the consumer test, `narrate` for the demo — and returns one
// Observation.
//
// **It judges nothing.** It is handed no `check` and no `expect` function, it
// returns no verdict, and it compares nothing to an expectation. Verdict logic
// belongs to the ladder that owns it (ADR-0040 D-C), and that separation is
// what keeps the demo an independent check on the consumer test rather than a
// second reading of the same oracle. The word `expect` does not appear below
// this comment, and neither does any comparison against a declared expectation.
//
// The step vocabulary is **closed**. An unrestricted "run this argv" step would
// make the format a callback with extra syntax and the consolidation a rename;
// a scenario the vocabulary cannot express is not ported, and the ratchet guard
// in `tools/guards/check-boundaries.mjs` says which those are.
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import {
  commit,
  disposeConsumer,
  fixtureRoot,
  gitInit,
  headRevision,
  installPackedArtifact,
  ledgerEvents,
  listFiles,
  nestfolioFixtureRoot,
  porcelain,
  prepareConsumer,
  startAndDoNotWait,
  writeCaseProposal,
} from './consumer-harness.mjs';
import { fixtureIssue, startFixtureTracker } from './fixture-tracker.mjs';

/** The two output modes a scenario may be driven in. */
export const MODES = ['assert', 'narrate'];

/** Which example project a scenario's throwaway copy is made from. */
const FIXTURES = {
  'tiny-orders': () => fixtureRoot,
  'nestfolio-shaped': () => nestfolioFixtureRoot,
};

/**
 * The closed set of drive steps. Adding a kind here is how the apparatus grows;
 * cloning a scenario function is not.
 */
export const SCENARIO_STEP_KINDS = [
  'init',
  'accept-profile',
  'submit-signal',
  'write-case-proposal',
  'open-case',
  'accept-case',
  'start-run',
  'inspect',
  'list',
  'porcelain',
  'read-profile',
  'read-ledger',
  'read-produced-files',
  'drop-evidence',
  'commit',
  'copy-fixture-file',
  'poll-resident',
];

/** What one CLI invocation is remembered as. Raw: no field here is a verdict. */
function invoke(observation, argv, options = {}) {
  const result = observation.cli(argv, options);
  let json;
  try {
    json = result.stdout ? JSON.parse(result.stdout) : undefined;
  } catch {
    json = undefined;
  }
  return { argv, status: result.status, stdout: result.stdout, stderr: result.stderr, json };
}

/** The Signal a step names, taken from the step that submitted it. */
const signalIdFrom = (observation, name) => observation.steps[name].json.signal.signal_id;

/** The Case a step names, taken from the step that opened it. */
const caseIdFrom = (observation, name) => observation.steps[name].json.case.case_id;

async function executeStep(step, observation) {
  const { consumer, continuityDir } = observation;

  switch (step.kind) {
    case 'init':
      return invoke(observation, ['init', ...(step.format ? ['--format', step.format] : [])]);

    case 'accept-profile':
      return invoke(observation, [
        'init',
        '--accept',
        '--reason',
        step.reason,
        ...(step.format ? ['--format', step.format] : []),
      ]);

    case 'submit-signal':
      return invoke(observation, ['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(step.envelope),
      });

    case 'write-case-proposal':
      return writeCaseProposal(consumer, step.proposal, step.filename);

    case 'open-case': {
      const signalId = signalIdFrom(observation, step.signal);
      const from = step.from ? observation.steps[step.from] : null;
      const spec = step.caseSpec;
      return invoke(observation, [
        'case',
        'open',
        '--from-signal',
        signalId,
        ...(from
          ? ['--from', from]
          : [
              '--title',
              spec.title,
              '--outcome',
              spec.outcome,
              '--condition',
              spec.condition,
              '--check',
              spec.check,
              ...spec.params.flatMap((param) => ['--param', param]),
            ]),
        '--format',
        'json',
      ]);
    }

    case 'accept-case':
      return invoke(observation, [
        'case',
        'accept',
        caseIdFrom(observation, step.case),
        '--reason',
        step.reason,
      ]);

    case 'start-run':
      return invoke(observation, [
        'run',
        'start',
        '--case',
        caseIdFrom(observation, step.case),
        '--procedure',
        step.procedure,
        '--format',
        'json',
      ]);

    case 'inspect': {
      const referenced = observation.steps[step.ref].json;
      const id = step.target === 'run' ? referenced.run.run_id : referenced.case.case_id;
      return invoke(observation, ['inspect', step.target, id]);
    }

    case 'list':
      return invoke(observation, ['list', step.what, '--format', step.format]);

    case 'porcelain':
      return porcelain(consumer, { expand: step.expand ?? false });

    case 'read-profile':
      return JSON.parse(readFileSync(join(continuityDir, 'profile.json'), 'utf8'));

    case 'read-ledger':
      return ledgerEvents(readFileSync(join(continuityDir, 'ledger', 'events.jsonl'), 'utf8'));

    // Contents as well as paths, and deliberately: a later step drops the
    // evidence directory, so a path recorded now may be gone by the time the
    // ladder judges it. What was observed is what the product had written at
    // this point in the drive.
    case 'read-produced-files':
      return listFiles(continuityDir).map((file) => ({
        path: join(continuityDir, file),
        text: readFileSync(join(continuityDir, file), 'utf8'),
      }));

    case 'drop-evidence':
      rmSync(join(continuityDir, 'evidence'), { recursive: true, force: true });
      return undefined;

    case 'commit':
      return commit(consumer, step.message);

    case 'copy-fixture-file':
      cpSync(join(observation.fixtureSource, step.path), join(consumer, step.path));
      return undefined;

    // The resident poll (ADR-0057 D-A), driven for real: the packed binary is
    // started in the foreground with `--every`, watched until it has printed
    // the declared number of firings, and stopped by the same signal a
    // person's Ctrl-C sends its process group. What is returned is raw — the
    // exit, the streams, the count — and the ladder judges it.
    case 'poll-resident': {
      if (!observation.tracker) {
        throw new Error('a poll-resident step needs the scenario setup to declare a tracker');
      }
      const bin = join(consumer, 'node_modules', '.bin', 'continuity');
      const child = startAndDoNotWait(
        bin,
        ['poll', step.container, '--every', String(step.everySeconds)],
        {
          cwd: consumer,
          env: {
            CONTINUITY_GITHUB_TOKEN: observation.trackerToken,
            GITHUB_TOKEN: '',
            CONTINUITY_GITHUB_API_BASE: observation.tracker.apiBase,
          },
        },
      );
      // Bounded, and failing loudly rather than hanging: every wait in a
      // scenario carries a deadline (ADR-0030 D-L). No sleeps stand in for
      // the interval — the count of printed firing lines is the rendezvous.
      const firingsPrinted = () =>
        (child.text().match(/— firing \d+ ended with exit code/g) ?? []).length;
      const deadline = Date.now() + (step.timeoutMs ?? 120_000);
      while (firingsPrinted() < step.firings) {
        if (Date.now() > deadline) {
          child.kill();
          throw new Error(
            `timed out waiting for ${step.firings} resident-poll firings:\n${child.text()}`,
          );
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      child.kill('SIGINT');
      const ended = await Promise.race([
        child.settled,
        new Promise((resolve) => setTimeout(() => resolve(null), 30_000)),
      ]);
      if (ended === null) {
        child.kill();
        throw new Error('the resident poll did not stop on SIGINT');
      }
      return {
        status: ended.status,
        signal: ended.signal,
        stdout: ended.stdout,
        stderr: ended.stderr,
        firingsObserved: firingsPrinted(),
      };
    }

    default:
      throw new Error(
        `unknown scenario step kind "${step.kind}" — the vocabulary is closed (ADR-0040 D-B)`,
      );
  }
}

/**
 * Drive one declared scenario and return what was observed.
 *
 * The fixture is **not** disposed of here: a ladder reads produced files while
 * it judges, and only the ladder knows when it has finished looking. Call
 * `observation.dispose()` — it also stops the fixture tracker, when the
 * scenario's setup declared one.
 */
export async function driveScenario(scenario, { tarball, mode }) {
  if (!MODES.includes(mode)) throw new Error(`unknown scenario output mode "${mode}"`);

  const fixtureName = scenario.setup.fixture ?? 'tiny-orders';
  const fixtureSource = (FIXTURES[fixtureName] ?? FIXTURES['tiny-orders'])();

  // The fixture is committed first, so the reported revision identifies exactly
  // what was exercised…
  const consumer = prepareConsumer(`${mode}-${scenario.id}`, scenario.setup.overlay, fixtureSource);
  gitInit(consumer, scenario.setup.commitMessage);
  const fixtureRevision = headRevision(consumer);

  // …then Continuity is installed and committed, so the Observe assertion
  // measures what Continuity wrote and not what npm did.
  const cli = installPackedArtifact(consumer, tarball);
  const installedRoot = join(consumer, 'node_modules', 'continuity');

  // The loopback fixture tracker a polling scenario declares. The credential is
  // assembled here so no tracked file carries a token-shaped literal, and it is
  // token-shaped so the redaction layer sees exactly what it would see live.
  const tracker = scenario.setup.tracker
    ? await startFixtureTracker({
        container: scenario.setup.tracker.container,
        page: [
          ...scenario.setup.tracker.issues.map((issue) =>
            fixtureIssue({ ...issue, container: scenario.setup.tracker.container }),
          ),
          ...(scenario.setup.tracker.pullRequest
            ? [
                fixtureIssue({
                  ...scenario.setup.tracker.pullRequest,
                  container: scenario.setup.tracker.container,
                }),
              ]
            : []),
        ],
      })
    : null;

  const observation = {
    scenarioId: scenario.id,
    mode,
    consumer,
    continuityDir: join(consumer, '.continuity'),
    fixtureSource,
    fixtureRevision,
    cli,
    installedManifest: JSON.parse(readFileSync(join(installedRoot, 'package.json'), 'utf8')),
    schemasDir: join(installedRoot, 'schemas'),
    tracker,
    trackerToken: `${['github', 'pat', '11FIXTURE'].join('_')}${'0123456789'.repeat(4)}`,
    steps: {},
    dispose: () => {
      if (tracker) tracker.stop();
      disposeConsumer(consumer);
    },
  };

  for (const step of scenario.drive) {
    if (step.modes && !step.modes.includes(mode)) continue;
    const outcome = await executeStep(step, observation);
    if (step.as) observation.steps[step.as] = outcome;
  }

  return observation;
}
