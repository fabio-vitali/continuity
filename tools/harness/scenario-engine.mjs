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
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  buildDelegationSource,
  commit,
  disposeConsumer,
  fixtureRoot,
  gitInit,
  headRevision,
  installPackedArtifact,
  ledgerEvents,
  listFiles,
  mustRun,
  nestfolioFixtureRoot,
  porcelain,
  prepareConsumer,
  prepareTrackedBytesCopy,
  projectProcedurePath,
  rendezvousSuiteScript,
  startAndDoNotWait,
  waitForFile,
  writeCaseProposal,
  writeProjectProcedure,
} from './consumer-harness.mjs';
import { fixtureIssue, startFixtureTracker } from './fixture-tracker.mjs';

/** The two output modes a scenario may be driven in. */
export const MODES = ['assert', 'narrate'];

/**
 * Which example project a scenario's throwaway copy is made from.
 *
 * The first two are directories in this repository. The third is **built at
 * test time** by the same helper the bespoke delegation scenarios use — a
 * project whose declared level-1 suite fails at HEAD, whose declared worker is a
 * deterministic stand-in that invokes no model, and which is labelled a fixture
 * in its own `package.json`. It is here so that a scenario about a *publishing*
 * Run can be declared rather than cloned.
 */
const FIXTURES = {
  'tiny-orders': () => fixtureRoot,
  'nestfolio-shaped': () => nestfolioFixtureRoot,
  delegation: (scenarioId) => buildDelegationSource(`engine-${scenarioId}`),
};

/**
 * The closed set of drive steps. Adding a kind here is how the apparatus grows;
 * cloning a scenario function is not.
 */
export const SCENARIO_STEP_KINDS = [
  'init',
  'accept-profile',
  'accept-brief',
  'accept-procedure',
  'submit-signal',
  'write-case-proposal',
  'open-case',
  'accept-case',
  'start-run',
  'inspect',
  'studio-snapshot',
  'list',
  'porcelain',
  'read-profile',
  'read-ledger',
  'read-produced-files',
  'drop-evidence',
  'commit',
  'copy-fixture-file',
  'drop-declared-script',
  'poll-resident',
  'start-run-and-kill',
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

    // The reviewed bounds are the human's, so a scenario that needs one states
    // it here rather than depending on what a scan proposed. Each flag is the
    // one the CLI already has; none is invented for the engine.
    case 'accept-profile':
      return invoke(observation, [
        'init',
        '--accept',
        '--reason',
        step.reason,
        ...(step.testScript ? ['--test-script', step.testScript] : []),
        ...(step.bindCommand ? ['--bind-command', step.bindCommand] : []),
        ...(step.commandTimeout ? ['--command-timeout', step.commandTimeout] : []),
        ...(step.format ? ['--format', step.format] : []),
      ]);

    case 'accept-brief':
      return invoke(observation, ['brief', 'accept', step.path, '--reason', step.reason]);

    case 'accept-procedure':
      return invoke(observation, [
        'procedure',
        'accept',
        projectProcedurePath(step.definition),
        '--reason',
        step.reason,
      ]);

    case 'submit-signal':
      return invoke(observation, ['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(step.envelope),
      });

    case 'write-case-proposal':
      return writeCaseProposal(consumer, step.proposal, step.filename);

    case 'open-case': {
      const signalId = signalIdFrom(observation, step.signal);
      // Either a proposal an earlier step wrote, or one the project committed
      // itself — which is what a fixture built at test time already carries.
      const from = step.from ? observation.steps[step.from] : (step.proposalFile ?? null);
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

    // `--may-publish` is the only door a grant enters by, and it is a human
    // typing it — which is exactly what a declared step is a stand-in for.
    // Recording one resolves the container from the consumer's own remote, so it
    // needs the same environment the Run will use.
    case 'accept-case':
      return invoke(
        observation,
        [
          'case',
          'accept',
          caseIdFrom(observation, step.case),
          '--reason',
          step.reason,
          ...(step.mayPublish ? ['--may-publish'] : []),
        ],
        step.mayPublish ? { env: observation.publishEnv } : {},
      );

    case 'start-run':
      return invoke(
        observation,
        [
          'run',
          'start',
          '--case',
          caseIdFrom(observation, step.case),
          '--procedure',
          step.procedure,
          '--format',
          'json',
        ],
        observation.publishEnv ? { env: observation.publishEnv } : {},
      );

    case 'inspect': {
      const referenced = observation.steps[step.ref].json;
      const id = step.target === 'run' ? referenced.run.run_id : referenced.case.case_id;
      return invoke(observation, ['inspect', step.target, id]);
    }

    // The page's own document, printed rather than written: `--format json` is
    // the same snapshot the served page and the file page carry, and it is what
    // lets a packed-consumer scenario judge a **derivation** rather than only a
    // record (ADR-0060 D-D). It writes nothing at all.
    case 'studio-snapshot':
      return invoke(observation, ['studio', '--format', 'json']);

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

    // The project stops declaring one of its own scripts — the drift an
    // accepted binding cannot survive (ADR-0061 D-6). It is the consumer's own
    // edit of its own manifest, which is why it is a step and not a fixture: no
    // overlay can express "after the acceptance", and the acceptance is the
    // whole point. What is returned is the manifest as it now reads, raw.
    case 'drop-declared-script': {
      const manifestPath = join(consumer, 'package.json');
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      delete manifest.scripts[step.script];
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
      return { scripts: Object.keys(manifest.scripts) };
    }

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

    // A Run whose process is **gone**, left exactly as a crash leaves it
    // (ADR-0062 D-4). It is the one state a component test cannot reach
    // honestly, and the only way to reach it is to kill a real process group.
    //
    // **No sleep stands in for anything.** The declared suite announces itself
    // by writing its pid to a rendezvous outside the consumer's own tree and
    // then blocks; the wait is on that file, with a deadline, exactly as the
    // bespoke resume scenario does it (ADR-0034 D-P). Continuity resolves a
    // bound command **by name** at the moment the Run starts and never reads
    // what the script became, so repointing the declared `test` script here is
    // an ordinary thing for a project to do and moves no binding.
    //
    // What is left behind is what a crash leaves: `run.started` with no
    // terminal event, and a run lock naming a process that no longer exists.
    // Everything this step borrowed — the script, the manifest entry, the
    // rendezvous — is put back before it returns, so the consumer's tree is
    // what it was and the orphaned suite is reaped rather than leaked.
    case 'start-run-and-kill': {
      const bin = join(consumer, 'node_modules', '.bin', 'continuity');
      const manifestPath = join(consumer, 'package.json');
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      const declaredTest = manifest.scripts.test;

      const rendezvous = mkdtempSync(join(tmpdir(), 'continuity-engine-kill-'));
      const running = join(rendezvous, 'running');
      mkdirSync(join(consumer, 'tools'), { recursive: true });
      const scriptPath = join(consumer, 'tools', 'rendezvous-suite.mjs');
      writeFileSync(scriptPath, rendezvousSuiteScript(rendezvous), 'utf8');
      manifest.scripts.test = 'node tools/rendezvous-suite.mjs';
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

      let holder = null;
      let lockPresent = false;
      try {
        const doomed = startAndDoNotWait(
          bin,
          [
            'run',
            'start',
            '--case',
            caseIdFrom(observation, step.case),
            '--procedure',
            step.procedure,
          ],
          { cwd: consumer },
        );
        await waitForFile(running, {
          timeoutMs: step.timeoutMs ?? 60_000,
          what: 'the declared suite to announce it had started',
        });
        const lockFile = join(continuityDir, 'lock', 'run');
        lockPresent = existsSync(lockFile);
        holder = lockPresent ? JSON.parse(readFileSync(lockFile, 'utf8')) : null;

        doomed.kill('SIGKILL');
        await doomed.settled;
        // The declared command is spawned detached (C7), so killing the Run
        // leaves it running exactly as a real crash would. A scenario that
        // kills a Run leaves nothing behind.
        try {
          process.kill(Number(readFileSync(running, 'utf8')), 'SIGKILL');
        } catch {
          // Already gone: the outcome this wanted.
        }
      } finally {
        manifest.scripts.test = declaredTest;
        writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
        rmSync(scriptPath, { force: true });
        rmSync(join(consumer, 'tools'), { recursive: true, force: true });
        rmSync(rendezvous, { recursive: true, force: true });
      }

      return {
        lockPresent,
        holder,
        lockStillPresent: existsSync(join(continuityDir, 'lock', 'run')),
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
 * `observation.dispose()` — it also stops the fixture tracker and the fixture
 * provider, when the scenario's setup declared them.
 */
export async function driveScenario(scenario, { tarball, mode }) {
  if (!MODES.includes(mode)) throw new Error(`unknown scenario output mode "${mode}"`);

  const fixtureName = scenario.setup.fixture ?? 'tiny-orders';
  const fixtureSource = (FIXTURES[fixtureName] ?? FIXTURES['tiny-orders'])(scenario.id);

  // A fixture built at test time is already a git repository, so the copy is
  // made from its **tracked bytes at HEAD** rather than by copying a working
  // tree — the same rule the bespoke delegation scenarios follow, and the reason
  // an ignored file structurally cannot travel.
  const builtAtTestTime = fixtureName === 'delegation';
  const consumer = builtAtTestTime
    ? prepareTrackedBytesCopy(fixtureSource, `${mode}-${scenario.id}`)
    : prepareConsumer(`${mode}-${scenario.id}`, scenario.setup.overlay, fixtureSource);

  // A publishing scenario's Procedure is the consumer's own committed file.
  if (scenario.setup.procedure) writeProjectProcedure(consumer, scenario.setup.procedure);

  // The fixture is committed first, so the reported revision identifies exactly
  // what was exercised…
  if (builtAtTestTime) commit(consumer, scenario.setup.commitMessage);
  else gitInit(consumer, scenario.setup.commitMessage);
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

  // The loopback fixture **provider** a publishing scenario declares: the same
  // process, serving git smart HTTP and the pulls endpoint, which is the shape a
  // real provider has. `pushBaseBranch` is the person's own act of putting their
  // branch there, and a scenario that declares `false` is declaring the state
  // ADR-0059 refuses — a base nobody has pushed.
  const provider = scenario.setup.provider
    ? await startFixtureTracker({ container: scenario.setup.provider.container, page: [] })
    : null;
  if (provider) {
    const { url } = provider.createRepository(scenario.setup.provider.container);
    mustRun('git', ['remote', 'add', 'origin', url], { cwd: consumer });
    if (scenario.setup.provider.pushBaseBranch) {
      mustRun('git', ['push', '--quiet', 'origin', 'HEAD:refs/heads/main'], { cwd: consumer });
    }
  }

  const observation = {
    scenarioId: scenario.id,
    mode,
    consumer,
    continuityDir: join(consumer, '.continuity'),
    provider,
    /** Present exactly when a provider is declared; the credential is assembled here. */
    publishEnv: provider
      ? {
          CONTINUITY_GITHUB_PUBLISH_TOKEN: `${['github', 'pat', '11ENGINE'].join('_')}${'0123456789'.repeat(4)}`,
          CONTINUITY_GITHUB_TOKEN: '',
          GITHUB_TOKEN: '',
          CONTINUITY_GITHUB_API_BASE: provider.apiBase,
        }
      : null,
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
      if (provider) provider.stop();
      if (fixtureName === 'delegation') rmSync(fixtureSource, { recursive: true, force: true });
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
