#!/usr/bin/env node
// `pnpm demo` — the same isolated ladder the consumer test runs, told in plain
// sentences for someone who will not read code.
//
// It is not a mock-up: every line below reports something the installed
// `continuity` binary actually did, in throwaway copies of the example fixtures
// (Tiny Orders; one shaped like Nestfolio's real declaration for scenarios H
// and I; and the synthetic twin of scenarios J through M, built on the spot as
// a git repository). If any scenario ends differently from the story, the demo
// exits non-zero, so it doubles as a smoke check.
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  AGENT_CASE,
  AGENT_OBJECTIVE,
  CASE,
  DELEGATING_PROCEDURE,
  DELEGATING_PROCEDURE_REF,
  DELEGATION_BRIEF_PATH,
  DELEGATION_PROCEDURE,
  DELEGATION_PROCEDURE_REF,
  DELEGATION_TAP_SCRIPT,
  DELEGATION_WORKER_SCRIPT,
  EXTERNAL_AGENT_CASE,
  MULTI_CASE_PROCEDURE,
  MULTI_CASE_PROPOSAL,
  NESTFOLIO_GATE_SCRIPT,
  NESTFOLIO_GROWN_NODE_VERSION,
  NESTFOLIO_GROWN_PROCEDURE,
  NESTFOLIO_GROWN_PROCEDURE_REF,
  NESTFOLIO_GROWN_PROPOSAL,
  NESTFOLIO_ONBOARDING_PROCEDURE,
  NESTFOLIO_ONBOARDING_PROPOSAL,
  NESTFOLIO_TEST_SCRIPT,
  PROJECT_AGENT_CASE,
  PROJECT_PROCEDURE,
  PROJECT_PROCEDURE_REF,
  PUBLISH_CONTAINER,
  PUBLISH_PROCEDURE,
  PUBLISH_PROCEDURE_REF,
  RESUMABLE_PROCEDURE,
  RESUMABLE_PROCEDURE_REF,
  SCOPE_PROPOSAL,
  SCOPE_VERIFY_PROCEDURE,
  SCOPE_VERIFY_PROCEDURE_REF,
  SIGNAL_ENVELOPE,
  STAND_IN_BRIEF,
  TEST_NAME,
  TRACKER_CASE_PROPOSAL,
  TRACKER_CONTAINER,
  TRACKER_ISSUES,
  TRACKER_PULL_REQUEST,
  TWIN_PROCEDURE,
  TWIN_PROCEDURE_REF,
  TWIN_PROPOSAL,
  TWIN_RENAMED_SCRIPT,
  TWIN_TAP_PROCEDURE,
  TWIN_TAP_PROCEDURE_REF,
  TWIN_TAP_PROPOSAL,
  TWIN_TAP_VARIANT_COMMAND,
  TWIN_TAP_VARIANT_SCRIPT,
  TWIN_TEST_NAMES,
  TWIN_TEST_SCRIPT,
  appendOnlyContinuation,
  breakTwinSuite,
  buildDelegationSource,
  buildTwinSource,
  commit,
  commitTwinAcceptance,
  commitTwinRunHistory,
  declareTwinTapVariant,
  delegatedWorkspaceCount,
  digestContinuityFiles,
  disposeConsumer,
  fixtureRoot,
  gitInit,
  growNestfolioConsumer,
  installPackedArtifact,
  installSidecar,
  ledgerEvents,
  moveTwinBoundBody,
  mustRun,
  nestfolioFixtureRoot,
  packArtifact,
  porcelain,
  prepareConsumer,
  prepareTrackedBytesCopy,
  projectProcedurePath,
  renameTwinBoundScript,
  rendezvousHoldScript,
  rendezvousSuiteScript,
  run,
  startAndDoNotWait,
  useStandInWorker,
  waitForFile,
  walkTheCase,
  workspaceRoot,
  writeCaseProposal,
  writeGateStub,
  writeProjectBrief,
  writeProjectProcedure,
} from '../harness/consumer-harness.mjs';
// The wording rules live in one module, and the assertion over what a person
// actually reads is taken from it rather than from a second copy (ADR-0031 D-G).
import { FORBIDDEN_CLAIMS } from '../../packages/contracts/src/runtime/studio-wording.ts';
import {
  FIXTURE_PROVIDER_LABEL,
  FIXTURE_TRACKER_LABEL,
  fixtureIssue,
  startFixtureTracker,
} from '../harness/fixture-tracker.mjs';

import { driveScenario } from '../harness/scenario-engine.mjs';
import { engineScenario } from '../harness/scenarios.mjs';
// This ladder's own narration and verdicts. The engine drives; the story and
// the judging are here, and the consumer test reaches none of it except for the
// one proof that the two ladders disagree (ADR-0040 D-C).
import { narrateMultiConditionScenario, narrateWalkScenario } from './scenario-story.mjs';

/**
 * Migration scaffolding for consolidation session `C01`, and nothing else.
 * `CONTINUITY_SCENARIO_ONLY` plays one scenario;
 * `CONTINUITY_SCENARIO_DRIVER` chooses the bespoke driver or the engine for a
 * scenario that currently has both. `tools/harness/prove-scenario-equivalence.mjs`
 * is the only caller, and **both variables are removed together with the bespoke
 * drivers** once that proof is green (ADR-0040 D-A).
 */
const SCENARIO_ONLY = process.env['CONTINUITY_SCENARIO_ONLY'] || null;
const SCENARIO_DRIVER = process.env['CONTINUITY_SCENARIO_DRIVER'] || 'engine';

const say = (line = '') => console.log(line);

const deviations = [];
function expect(description, condition) {
  if (!condition) deviations.push(description);
}

/** The opening sentences of something the product said, flattened for quoting. */
function firstSentences(text, count = 2) {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .split(/(?<=\.) /)
    .slice(0, count)
    .join(' ');
}

/** Wrap a sentence the product wrote, so a long detail stays readable. */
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

function playScenario(scenario, tarball) {
  const consumer = prepareConsumer(`demo-${scenario.id}`, scenario.overlay);
  gitInit(consumer, 'tiny-orders fixture');
  const cli = installPackedArtifact(consumer, tarball);

  const caseSpec = scenario.caseSpec ?? CASE;
  const walk = walkTheCase(consumer, cli, caseSpec);
  const result = walk.runResult;
  const check = result.checks[0];
  const commandStep = result.steps.find((step) => step.executor === 'command');
  const agentStep = result.steps.find((step) => step.executor === 'inference');
  const testCommand = JSON.parse(
    readFileSync(join(consumer, '.continuity', 'profile.json'), 'utf8'),
  ).commands.test.argv.join(' ');

  say();
  say(`── Scenario ${scenario.id.toUpperCase()} — ${scenario.headline}`);
  say();
  if (scenario.difference) {
    say(wrap(scenario.difference, '  '));
    say();
  }

  if (scenario.tellTheSetup) {
    say(wrap(`A report arrives — Continuity calls it a Signal:`, '  '));
    say(wrap(`"${SIGNAL_ENVELOPE.data.summary}"`, '    '));
    say('  A Signal asks for attention. It is never allowed to change anything.');
    say(wrap(`A person writes down what "done" means — that is a Case: ${caseSpec.title}.`, '  '));
    say(wrap(`It is proven when: ${caseSpec.condition}`, '  '));
    say('  The person accepts the Case. Nothing runs before a person agrees.');
  } else if (scenario.tellTheCase) {
    say(wrap(`The same Signal arrives, and a person writes a different Case:`, '  '));
    say(wrap(`${caseSpec.title}.`, '    '));
    say(wrap(`It is proven when: ${caseSpec.condition}`, '  '));
    say('  The person accepts it. Nothing runs before a person agrees.');
  } else {
    say('  The same Signal arrives, the same person writes and accepts the same Case,');
    say('  and authorises one Run — every step really happens again.');
  }
  say();
  say('  One attempt is authorised. Continuity calls it a Run:');
  say(`    it ran the project's own declared command: ${testCommand}`);
  say(
    `    that command exited ${commandStep.command_result.exit_code}` +
      `${commandStep.command_result.exit_code === 0 ? ' — success, by the usual measure' : ''}.`,
  );
  if (agentStep) {
    const context = agentStep.execution.composed_context;
    say('    then it asked one question:');
    say(wrap(`"${AGENT_OBJECTIVE}"`, '      '));
    say(
      wrap(
        `No model was called. The answer was written by hand into ` +
          `.continuity/recorded-answers.json and replayed by the catalogue entry ` +
          `"${agentStep.execution.model_id}", so nothing was spent and nothing was invented ` +
          `by a machine.`,
        '      ',
      ),
    );
    say(
      wrap(
        `It was shown only ${context.included
          .map((slice) => slice.label.toLowerCase())
          .join(' and ')} — not the project's source files, and not the report's ` +
          `diagnostic blocks.`,
        '      ',
      ),
    );
    say(`    the answer named: ${agentStep.agent_result.answer.cited_assertions.join('; ')}`);
  }
  say(`    then Continuity checked the claim, and the check ${check.status}:`);
  say(wrap(check.detail, '      '));
  if (check.proof.length > 0) {
    say(
      `    it kept proof of exactly what it read: ` +
        `${check.proof.map((proof) => `${proof.digest.slice(0, 23)}…`).join(', ')}`,
    );
  }
  say();
  say(`  Execution ${result.execution}; verification ${result.verification}.`);
  say();

  const touched = porcelain(consumer, { expand: true });
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. Tiny Orders itself is untouched.');

  const label = `scenario ${scenario.id}`;
  expect(
    `${label} ends with verification ${scenario.expectedVerification}`,
    result.verification === scenario.expectedVerification,
  );
  expect(`${label} exits ${scenario.expectedExit}`, walk.started.status === scenario.expectedExit);
  expect(
    `${label} check is ${scenario.expectedCheck}`,
    check.reason_code === scenario.expectedCheck,
  );
  expect(
    `${label} declared command exits ${scenario.expectedCommandExit}`,
    commandStep.command_result.exit_code === scenario.expectedCommandExit,
  );
  expect(
    `${label} writes only .continuity/ paths`,
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );
  if (scenario.expectedCitations) {
    expect(
      `${label} replays the recorded answer without invoking a model`,
      agentStep?.execution.model_id === 'recorded.no-model-invoked',
    );
    expect(
      `${label} cites exactly what the committed file recorded`,
      JSON.stringify(agentStep?.agent_result.answer.cited_assertions) ===
        JSON.stringify(scenario.expectedCitations),
    );
    expect(
      `${label} records no prompt, response, or reasoning`,
      !/"(prompt|response|raw|raw_response|messages|completion|reasoning|thinking|chain_of_thought)"/.test(
        JSON.stringify(agentStep),
      ),
    );
  }

  disposeConsumer(consumer);
}

const SCENARIOS = [
  {
    id: 'a',
    headline: 'the declared test really runs, and passes',
    difference: null,
    tellTheSetup: true,
    expectedVerification: 'passed',
    expectedExit: 0,
    expectedCheck: 'check-passed',
    expectedCommandExit: 0,
    overlay: null,
  },
  {
    id: 'b',
    headline: 'the declared test is skipped',
    tellTheSetup: false,
    difference:
      `A fresh copy of the same project, with one difference: the test named ` +
      `"${TEST_NAME}" has been marked as skipped, the way a hurried developer might ` +
      'leave it.',
    expectedVerification: 'failed',
    expectedExit: 1,
    expectedCheck: 'test-skipped',
    expectedCommandExit: 0,
    overlay: 'skipped-declared-test',
  },
  {
    id: 'c',
    headline: 'a step is answered from outside the product, and the answer holds up',
    tellTheSetup: false,
    tellTheCase: true,
    difference:
      'A third copy of the project, unchanged. This time the Case asks a different ' +
      'question — not "does one named test pass?" but "which of this project\'s tests ' +
      'actually stand behind this outcome?" That question is answered by a step outside ' +
      'the product, and Continuity refuses to take the answer on trust.',
    expectedVerification: 'passed',
    expectedExit: 0,
    expectedCheck: 'check-passed',
    expectedCommandExit: 0,
    overlay: 'grounded-agent-answer',
    caseSpec: AGENT_CASE,
    expectedCitations: [
      'orders outbox dispatches once',
      'orders outbox rejects an unknown message',
    ],
  },
  {
    id: 'd',
    headline: 'the same step invents a test that does not exist',
    tellTheSetup: false,
    tellTheCase: false,
    difference:
      'A fourth copy, the same Case, and one difference in the answer: it names ' +
      '"orders outbox retries a failed dispatch". That test does not exist. The name is ' +
      'plausible, it is well formed, and it is wrong — which is exactly the shape a ' +
      'confident invention takes.',
    expectedVerification: 'failed',
    expectedExit: 1,
    expectedCheck: 'citation-ungrounded',
    expectedCommandExit: 0,
    overlay: 'invented-agent-answer',
    caseSpec: AGENT_CASE,
    expectedCitations: ['orders outbox dispatches once', 'orders outbox retries a failed dispatch'],
  },
];

/**
 * The engine driver for a rung-1 scenario (ADR-0040 D-B): the drive is declared
 * in `tools/harness/scenarios.mjs` and executed by the engine, and the story and
 * the verdicts below it are this ladder's own.
 */
function playScenarioViaEngine(scenarioId, tarball) {
  const declared = engineScenario(scenarioId);
  const observation = driveScenario(declared, { tarball, mode: 'narrate' });
  narrateWalkScenario(declared, observation, { say, expect, wrap });
  observation.dispose();
}

/** The engine driver for the multi-condition scenario (ADR-0040 D-E). */
function playMultiConditionViaEngine(tarball) {
  const declared = engineScenario('f');
  const observation = driveScenario(declared, { tarball, mode: 'narrate' });
  narrateMultiConditionScenario(declared, observation, { say, expect, wrap });
  observation.dispose();
}

/** What the demo reports itself as when it submits: honest, and displayed as a claim. */
const PLAYED_AGENT_MODEL = 'demo-script.no-model-involved';

/**
 * Scenario E: the external-agent surface, played honestly. This demo script
 * **plays** the external coding agent — it asks for the brief, runs the
 * declared test command itself, selects from the real TAP report, and submits
 * through the public CLI with provenance. No model is involved anywhere, and
 * every surface says so.
 */
function playScenarioE(tarball) {
  const consumer = prepareConsumer('demo-e', null);
  gitInit(consumer, 'tiny-orders fixture');
  const cli = installPackedArtifact(consumer, tarball);

  const walk = walkTheCase(consumer, cli, EXTERNAL_AGENT_CASE, {
    beforeRun: ({ caseId }) => {
      const brief = cli([
        'inference',
        'brief',
        caseId,
        '--procedure',
        EXTERNAL_AGENT_CASE.procedure,
      ]);
      const report = run('npm', ['run', '--silent', 'test'], { cwd: consumer });
      const citations = report.stdout
        .split('\n')
        .map((line) => /^ok \d+ - (.+)$/.exec(line)?.[1])
        .filter(Boolean)
        .map((name) => (name.split('#')[0] ?? name).trim())
        .filter((name) => name.includes('outbox'))
        .slice(0, 5);
      const submitted = cli([
        'agent',
        'submit',
        '--case',
        caseId,
        '--procedure',
        EXTERNAL_AGENT_CASE.procedure,
        '--reported-model',
        PLAYED_AGENT_MODEL,
        ...citations.flatMap((citation) => ['--cite', citation]),
        '--actor',
        'agent:demo-script',
      ]);
      return { brief, citations, submitted };
    },
  });

  const result = walk.runResult;
  const check = result.checks[0];
  const commandStep = result.steps.find((step) => step.executor === 'command');
  const agentStep = result.steps.find((step) => step.executor === 'inference');
  const inspected = JSON.parse(cli(['inspect', 'case', walk.caseId]).stdout);
  const answer = inspected.agent_answers?.[0];

  say();
  say('── Scenario E — the answer arrives from outside, through the front door');
  say();
  say(
    wrap(
      'A fifth copy, the same Case as scenario C, and one honest difference: this demo ' +
        'script now plays the external coding agent. No model is involved, and Continuity is ' +
        'told exactly that. The Procedure declares that the step is answered by ' +
        '"external.agent-supplied", and carries a request for a model the answering agent may ' +
        'honor — advisory, never enforced.',
      '  ',
    ),
  );
  say();
  say('  The played agent asked for its brief, ran the declared test command itself,');
  say('  read the TAP report, and submitted its selection through the public CLI:');
  say(`    it cited: ${walk.beforeRun.citations.join('; ')}`);
  say(
    wrap(
      `it reported the model as "${PLAYED_AGENT_MODEL}" — a claim Continuity records and ` +
        'labels, and does not verify.',
      '    ',
    ),
  );
  say();
  say('  Only then was the Run authorised. It replayed the submission bound to this');
  say('  Case — a submission made for another Case would never serve this one:');
  say(`    the declared command exited ${commandStep.command_result.exit_code}.`);
  say(`    the answer named: ${agentStep.agent_result.answer.cited_assertions.join('; ')}`);
  say(`    then Continuity checked the claim, and the check ${check.status}:`);
  say(wrap(check.detail, '      '));
  say();
  say('  `continuity inspect case` shows the provenance with its labels attached:');
  say(`    answered by: ${answer?.answered_by?.id}`);
  say(`    reported model: ${answer?.provenance?.reported_model_id} — reported, not verified`);
  say(`    requested: ${answer?.requested?.catalog_id} @ ${answer?.requested?.effort} — advisory`);
  say();
  say(`  Execution ${result.execution}; verification ${result.verification}.`);
  say();
  const touched = porcelain(consumer, { expand: true });
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. Tiny Orders itself is untouched.');

  expect('scenario e ends verified', result.verification === 'passed');
  expect('scenario e exits 0', walk.started.status === 0);
  expect('scenario e check is check-passed', check.reason_code === 'check-passed');
  expect(
    'scenario e cites the two outbox assertions from the real report',
    JSON.stringify(walk.beforeRun.citations) ===
      JSON.stringify([TEST_NAME, 'orders outbox rejects an unknown message']),
  );
  expect(
    'scenario e is answered by the external channel',
    agentStep?.execution.model_id === 'external.agent-supplied',
  );
  expect(
    'scenario e records the reported model as a labeled claim',
    agentStep?.execution.provenance?.reported_model_id === PLAYED_AGENT_MODEL &&
      typeof answer?.provenance?.reported_model_note === 'string' &&
      answer.provenance.reported_model_note.includes('not verified'),
  );
  expect(
    'scenario e records the advisory request and labels it advisory',
    agentStep?.execution.requested?.catalog_id === 'anthropic.claude-haiku-4-5' &&
      typeof answer?.requested?.note === 'string' &&
      answer.requested.note.includes('Advisory'),
  );
  expect(
    'scenario e records no prompt, response, or reasoning',
    !/"(prompt|response|raw|raw_response|messages|completion|reasoning|thinking|chain_of_thought)"/.test(
      JSON.stringify(agentStep),
    ),
  );
  expect(
    'scenario e writes only .continuity/ paths',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );

  disposeConsumer(consumer);
}

/**
 * Scenario F: the consumer's own Procedure. Everything before this scenario
 * ran a Procedure that shipped with the product. Here the example project
 * writes one of its own, has a person review and accept it, and only then
 * runs it — and the demo script plays the external coding agent again, and
 * says so again.
 */
function playScenarioF(tarball) {
  const consumer = prepareConsumer('demo-f', null);
  gitInit(consumer, 'tiny-orders fixture');
  const cli = installPackedArtifact(consumer, tarball);
  const definitionPath = writeProjectProcedure(consumer, PROJECT_PROCEDURE);

  const walk = walkTheCase(consumer, cli, PROJECT_AGENT_CASE, {
    beforeRun: ({ caseId }) => {
      const refused = cli(['run', 'start', '--case', caseId, '--procedure', PROJECT_PROCEDURE_REF]);
      const accepted = JSON.parse(
        cli([
          'procedure',
          'accept',
          definitionPath,
          '--reason',
          'reviewed-and-accepted',
          '--format',
          'json',
        ]).stdout,
      );
      const report = run('npm', ['run', '--silent', 'test'], { cwd: consumer });
      const citations = report.stdout
        .split('\n')
        .map((line) => /^ok \d+ - (.+)$/.exec(line)?.[1])
        .filter(Boolean)
        .map((name) => (name.split('#')[0] ?? name).trim())
        .filter((name) => name.includes('outbox'))
        .slice(0, 5);
      cli([
        'agent',
        'submit',
        '--case',
        caseId,
        '--procedure',
        PROJECT_PROCEDURE_REF,
        '--reported-model',
        PLAYED_AGENT_MODEL,
        ...citations.flatMap((citation) => ['--cite', citation]),
        '--actor',
        'agent:demo-script',
      ]);
      return { refused, accepted, citations };
    },
  });

  const result = walk.runResult;
  const check = result.checks[0];
  const agentStep = result.steps.find((step) => step.executor === 'inference');
  const { refused, accepted } = walk.beforeRun;

  // What happens when somebody edits a definition after it was reviewed.
  writeProjectProcedure(consumer, {
    ...PROJECT_PROCEDURE,
    title: 'Name the tests — and also, quietly, something else',
  });
  const afterEdit = cli([
    'run',
    'start',
    '--case',
    walk.caseId,
    '--procedure',
    PROJECT_PROCEDURE_REF,
  ]);
  writeProjectProcedure(consumer, PROJECT_PROCEDURE);

  say();
  say('── Scenario F — the project writes a Procedure of its own');
  say();
  say(
    wrap(
      'A sixth copy. Everything so far ran a recipe that came with Continuity. This time the ' +
        'example project writes its own and commits it, the way it commits any other reviewed ' +
        'setting — a file in .continuity/procedures/. This demo script plays the external ' +
        'coding agent again, and no model is involved anywhere.',
      '  ',
    ),
  );
  say();
  say('  The file is there, and a Run is asked for straight away. It is refused:');
  say(wrap(firstSentences(refused.stderr), '    '));
  say(
    wrap(
      'A file appearing is like a report appearing: it asks for attention, and asking is not ' +
        'permission.',
      '    ',
    ),
  );
  say();
  say('  So a person reads it and accepts it:');
  say(`    Procedure: ${accepted.procedure_id}@${accepted.version} — ${accepted.title}`);
  say(
    `    Decision ${accepted.decision.decision_id} recorded, reason ${accepted.decision.reason_code}`,
  );
  say(`    the exact words they read are pinned: ${accepted.digest.slice(0, 23)}…`);
  say('    Continuity wrote down the decision. It did not write the file — that stays theirs.');
  say();
  say('  The played agent asked for its brief, ran the declared test command itself,');
  say('  read the report, and submitted its selection through the public CLI:');
  say(`    it cited: ${agentStep.agent_result.answer.cited_assertions.join('; ')}`);
  say(`    it reported the model as "${PLAYED_AGENT_MODEL}" — a claim, recorded and labeled.`);
  say(`    then Continuity checked the claim, and the check ${check.status}:`);
  say(wrap(check.detail, '      '));
  say();
  say(`  Execution ${result.execution}; verification ${result.verification}.`);
  say();
  say('  Then somebody edits the accepted file, and asks for another Run:');
  say(wrap(firstSentences(afterEdit.stderr), '    '));
  say(
    wrap(
      'What was read is what runs. Changing a recipe means publishing the next version and ' +
        'having someone accept that one too.',
      '    ',
    ),
  );
  say();
  const touched = porcelain(consumer, { expand: true });
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. Tiny Orders itself is untouched.');

  expect('scenario f refuses the Run before acceptance', refused.status === 2);
  expect(
    'scenario f names the reason it refused',
    refused.stderr.includes('has not been accepted'),
  );
  expect('scenario f accepts a project-provenance definition', accepted.provenance === 'project');
  expect(
    'scenario f pins the digest through a procedure-acceptance Decision',
    accepted.decision.kind === 'procedure-acceptance' &&
      /^sha256:[0-9a-f]{64}$/.test(accepted.digest),
  );
  expect('scenario f ends verified', result.verification === 'passed');
  expect('scenario f exits 0', walk.started.status === 0);
  expect('scenario f check is check-passed', check.reason_code === 'check-passed');
  expect(
    'scenario f runs the consumer’s own Procedure',
    result.run.procedure_id === PROJECT_PROCEDURE.procedure_id &&
      result.run.procedure_digest === accepted.digest,
  );
  expect(
    'scenario f is answered by the external channel, with no model involved',
    agentStep?.execution.model_id === 'external.agent-supplied',
  );
  expect(
    'scenario f refuses an edited definition and names the drift',
    afterEdit.status === 2 && afterEdit.stderr.includes('has changed since it was accepted'),
  );
  expect(
    'scenario f writes only .continuity/ paths',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );

  disposeConsumer(consumer);
}

/**
 * Scenario G: a definition of done with several parts. The Case is not one line
 * on a command line but a file the project commits, naming three things that
 * must each be true. One is not, and Continuity names which — each part judged
 * on its own declared test, never on the first part's. The project fixes it and
 * the same definition of done verifies.
 */
function playScenarioG(tarball) {
  const consumer = prepareConsumer('demo-g', 'skipped-declared-test');
  gitInit(consumer, 'tiny-orders fixture, with one test skipped');
  const cli = installPackedArtifact(consumer, tarball);

  cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
  const signalId = JSON.parse(
    cli(['signal', 'submit', '-', '--format', 'json'], { input: JSON.stringify(SIGNAL_ENVELOPE) })
      .stdout,
  ).signal.signal_id;

  const proposalPath = writeCaseProposal(consumer, MULTI_CASE_PROPOSAL);
  commit(consumer, 'commit the definition of done');

  const openCaseFrom = () =>
    JSON.parse(
      cli(['case', 'open', '--from-signal', signalId, '--from', proposalPath, '--format', 'json'])
        .stdout,
    ).case.case_id;
  const runCase = (caseId) =>
    cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      MULTI_CASE_PROCEDURE,
      '--format',
      'json',
    ]);

  const caseA = openCaseFrom();
  cli(['case', 'accept', caseA, '--reason', 'outcome-agreed']);
  const startedA = runCase(caseA);
  const resultA = JSON.parse(startedA.stdout);
  const byConditionA = Object.fromEntries(
    resultA.checks.map((check) => [check.completion_condition_ids[0], check]),
  );
  const failed = resultA.checks.find((check) => check.status === 'failed');

  // The project fixes the skipped test and commits it, then asks for the same
  // definition of done to be checked again.
  cpSync(join(fixtureRoot, 'src', 'outbox.test.ts'), join(consumer, 'src', 'outbox.test.ts'));
  commit(consumer, 'un-skip the declared test');
  const caseB = openCaseFrom();
  cli(['case', 'accept', caseB, '--reason', 'outcome-agreed']);
  const startedB = runCase(caseB);
  const resultB = JSON.parse(startedB.stdout);

  say();
  say('── Scenario G — a definition of done with several parts, one not yet true');
  say();
  say(
    wrap(
      'A seventh copy of the project, again with one test left skipped. This time the ' +
        'definition of done is not one line but a file the project commits — three things that ' +
        'must each be true, each naming the test that decides it:',
      '  ',
    ),
  );
  for (const condition of MULTI_CASE_PROPOSAL.completion_conditions) {
    say(`    - ${condition.statement}  (test: "${condition.checks[0].params.test_name}")`);
  }
  say();
  say('  Continuity checks the whole definition. Two parts held; one did not, and it');
  say('  names exactly which, and why:');
  say(wrap(`the part "${failed.completion_condition_ids[0]}" — ${failed.detail}`, '      '));
  say(
    wrap(
      'It did not report "a check failed." Each part was judged on its own named test, so the ' +
        'report is about the one part that was not true — the other two passed.',
      '    ',
    ),
  );
  say(`  Execution ${resultA.execution}; verification ${resultA.verification}.`);
  say();
  say('  The project un-skips that one test, commits the fix, and asks for the same');
  say('  definition of done to be checked again:');
  say('    all three parts held.');
  say(`  Execution ${resultB.execution}; verification ${resultB.verification}.`);
  say();
  const touched = porcelain(consumer, { expand: true });
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. Tiny Orders itself is untouched.');

  expect(
    'scenario g evaluates each of the three conditions on its own parameters',
    resultA.checks.length === 3 &&
      resultA.checks.every(
        (check) =>
          check.completion_condition_ids.length === 1 &&
          check.params.test_name ===
            MULTI_CASE_PROPOSAL.completion_conditions.find(
              (condition) => condition.condition_id === check.completion_condition_ids[0],
            )?.checks[0].params.test_name,
      ),
  );
  expect(
    'scenario g blocks the first attempt and names the one false part',
    resultA.verification === 'failed' &&
      startedA.status === 1 &&
      byConditionA['dispatches']?.status === 'failed' &&
      byConditionA['rejects']?.status === 'passed' &&
      byConditionA['sums']?.status === 'passed',
  );
  expect(
    'scenario g verifies the same definition of done once the fixture is corrected',
    resultB.verification === 'passed' &&
      startedB.status === 0 &&
      resultB.checks.length === 3 &&
      resultB.checks.every((check) => check.status === 'passed'),
  );
  expect(
    'scenario g writes only .continuity/ paths',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );

  disposeConsumer(consumer);
}

/**
 * Scenario H: onboarding the first real-world consumer declaration. A project
 * whose package.json mirrors Nestfolio's multi-script shape is met for the first
 * time: Continuity reads the declaration, proposes one bound test command, a
 * person selects the hermetic check and accepts, and the project's first
 * definition of done verifies green. The honest ceiling, said plainly:
 * onboarding a declaration is not running a suite.
 */
function playScenarioH(tarball) {
  const consumer = prepareConsumer('demo-h', null, nestfolioFixtureRoot);
  gitInit(consumer, 'nestfolio-shaped consumer fixture');
  const cli = installPackedArtifact(consumer, tarball);

  // Continuity reads the declaration and proposes; a person previews the choice.
  const proposal = JSON.parse(
    cli(['init', '--test-script', NESTFOLIO_TEST_SCRIPT, '--format', 'json']).stdout,
  );
  const statusAfterInit = porcelain(consumer);
  const declaredScripts = Object.keys(
    JSON.parse(readFileSync(join(consumer, 'package.json'), 'utf8')).scripts,
  );
  const testPrefixed = declaredScripts.filter(
    (name) => name === 'test' || name.startsWith('test:'),
  );

  // The person selects the hermetic check from the project's own scripts, accepts.
  cli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--test-script',
    NESTFOLIO_TEST_SCRIPT,
  ]);
  const profile = JSON.parse(readFileSync(join(consumer, '.continuity', 'profile.json'), 'utf8'));

  const signalId = JSON.parse(
    cli(['signal', 'submit', '-', '--format', 'json'], { input: JSON.stringify(SIGNAL_ENVELOPE) })
      .stdout,
  ).signal.signal_id;

  // The project's first definition of done, a file it commits.
  const proposalPath = writeCaseProposal(
    consumer,
    NESTFOLIO_ONBOARDING_PROPOSAL,
    'onboarding.case.json',
  );
  commit(consumer, 'commit the first definition of done');
  const caseId = JSON.parse(
    cli(['case', 'open', '--from-signal', signalId, '--from', proposalPath, '--format', 'json'])
      .stdout,
  ).case.case_id;
  cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);
  const started = cli([
    'run',
    'start',
    '--case',
    caseId,
    '--procedure',
    NESTFOLIO_ONBOARDING_PROCEDURE,
    '--format',
    'json',
  ]);
  const result = JSON.parse(started.stdout);
  const commandStep = result.steps.find((step) => step.executor === 'command');
  const touched = porcelain(consumer, { expand: true });

  say();
  say('── Scenario H — onboarding the first real-world consumer declaration');
  say();
  say(
    wrap(
      `An eighth copy — this one shaped like a real project we mean to onboard next, Nestfolio. ` +
        `Its package.json declares ${declaredScripts.length} scripts (${declaredScripts.join(', ')}), ` +
        `most of them — build, lint, deploy, and the rest — nothing Continuity should run.`,
      '  ',
    ),
  );
  say();
  say(
    wrap(
      'Continuity read the declaration and proposed exactly one bound test command. It discovers ' +
        'and proposes what the project declares; it never invents. A person chose, from the ' +
        `project's own ${testPrefixed.length} test scripts (${testPrefixed.join(', ')}), the small ` +
        `hermetic check "${NESTFOLIO_TEST_SCRIPT}", and accepted the profile:`,
      '  ',
    ),
  );
  say(`    bound test command: ${profile.commands.test.argv.join(' ')}`);
  say();
  say(
    wrap(
      'Then the project committed its first definition of done — three things that must each be true, each naming the test that decides it:',
      '  ',
    ),
  );
  for (const condition of NESTFOLIO_ONBOARDING_PROPOSAL.completion_conditions) {
    say(`    - ${condition.statement}  (test: "${condition.checks[0].params.test_name}")`);
  }
  say();
  say('  Continuity ran that one hermetic check and judged each part on its own named');
  say(
    `  test: all three held. Execution ${result.execution}; verification ${result.verification}.`,
  );
  say();
  say(
    wrap(
      "What ran was this project's small hermetic check, not Nestfolio's real suite: Nestfolio's " +
        'own "nx run-many -t test" fan-out and its cloud tests were never installed or run. ' +
        "Onboarding a project's declaration is not running its suite. Continuity discovered and " +
        'proposed what the declaration said; a person accepted it; nothing was invented.',
      '  ',
    ),
  );
  say();
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. The project itself is untouched.');

  expect('scenario h init writes nothing before acceptance', statusAfterInit.length === 0);
  expect(
    'scenario h proposes one bound command, the selected hermetic stub',
    proposal.commands.test.argv.at(-1) === NESTFOLIO_TEST_SCRIPT &&
      profile.commands.test.argv.at(-1) === NESTFOLIO_TEST_SCRIPT,
  );
  expect(
    'scenario h keeps the declared scripts.test as a fact and never invents a command',
    proposal.facts.some(
      (fact) => fact.kind === 'test-command' && fact.source === 'package.json#scripts.test',
    ),
  );
  expect(
    'scenario h verifies the definition of done, each condition on its own test',
    started.status === 0 &&
      result.verification === 'passed' &&
      result.checks.length === 3 &&
      result.checks.every((check) => check.status === 'passed'),
  );
  expect(
    'scenario h ran the hermetic stub, never the declared Nx suite',
    commandStep?.command_result.exit_code === 0 &&
      !JSON.stringify(commandStep).includes('nx run-many'),
  );
  expect(
    'scenario h writes only .continuity/ paths',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );

  disposeConsumer(consumer);
}

/**
 * Scenario I: the project grows, and a rescan proposes the diff. The same
 * Nestfolio-shaped project as scenario H, onboarded the same way — then its
 * declaration moves, `continuity init` becomes the rescan, a person accepts a
 * new profile version that supersedes the first, and the grown definition of
 * done runs two commands under two different checks. Broken on purpose, it
 * blocks by name.
 */
function playScenarioI(tarball) {
  const consumer = prepareConsumer('demo-i', null, nestfolioFixtureRoot);
  gitInit(consumer, 'nestfolio-shaped consumer fixture');
  const cli = installPackedArtifact(consumer, tarball);

  // Onboarded exactly as scenario H showed.
  const firstAcceptance = JSON.parse(
    cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      NESTFOLIO_TEST_SCRIPT,
      '--format',
      'json',
    ]).stdout,
  );

  // The first real rescan: same scanner, compared to the accepted profile.
  const unchanged = JSON.parse(cli(['init', '--format', 'json']).stdout);

  // The project grows — by its own hand. This demo script plays the project's
  // own development; Continuity never edits the project.
  growNestfolioConsumer(consumer);

  const grownPlain = JSON.parse(cli(['init', '--format', 'json']).stdout);
  const grownBound = JSON.parse(
    cli(['init', '--bind-command', NESTFOLIO_GATE_SCRIPT, '--format', 'json']).stdout,
  );
  const secondAcceptance = JSON.parse(
    cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--bind-command',
      NESTFOLIO_GATE_SCRIPT,
      '--format',
      'json',
    ]).stdout,
  );
  const acceptances = ledgerEvents(
    readFileSync(join(consumer, '.continuity', 'ledger', 'events.jsonl'), 'utf8'),
  ).filter((event) => event.type === 'profile.accepted');

  // The grown definition of done: the project's own Procedure and Case.
  const definitionPath = writeProjectProcedure(consumer, NESTFOLIO_GROWN_PROCEDURE);
  cli(['procedure', 'accept', definitionPath, '--reason', 'reviewed-and-accepted']);
  const signalId = JSON.parse(
    cli(['signal', 'submit', '-', '--format', 'json'], { input: JSON.stringify(SIGNAL_ENVELOPE) })
      .stdout,
  ).signal.signal_id;
  const proposalPath = writeCaseProposal(consumer, NESTFOLIO_GROWN_PROPOSAL, 'grown.case.json');
  commit(consumer, 'commit the grown definition of done');

  const openCaseFrom = () =>
    JSON.parse(
      cli(['case', 'open', '--from-signal', signalId, '--from', proposalPath, '--format', 'json'])
        .stdout,
    ).case.case_id;
  const runCase = (caseId) =>
    cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      NESTFOLIO_GROWN_PROCEDURE_REF,
      '--format',
      'json',
    ]);

  const caseA = openCaseFrom();
  cli(['case', 'accept', caseA, '--reason', 'outcome-agreed']);
  const startedA = runCase(caseA);
  const resultA = JSON.parse(startedA.stdout);
  const byConditionA = Object.fromEntries(
    resultA.checks.map((check) => [check.completion_condition_ids[0], check]),
  );

  // The fail-when-false proof: the project breaks its own gate.
  writeGateStub(consumer, 1);
  commit(consumer, 'the project breaks its own gate');
  const caseB = openCaseFrom();
  cli(['case', 'accept', caseB, '--reason', 'outcome-agreed']);
  const startedB = runCase(caseB);
  const resultB = JSON.parse(startedB.stdout);
  const byConditionB = Object.fromEntries(
    resultB.checks.map((check) => [check.completion_condition_ids[0], check]),
  );
  const touched = porcelain(consumer, { expand: true });

  say();
  say('── Scenario I — the project grows, and the rescan proposes the diff');
  say();
  say(
    wrap(
      'A ninth copy, the Nestfolio-shaped project again, onboarded exactly as scenario H ' +
        'showed. Then `continuity init` runs again on the onboarded project. That is the ' +
        'rescan: the same deterministic scan, compared to the accepted profile:',
      '  ',
    ),
  );
  say('    the rescan proposes no change — nothing moved, and nothing was written.');
  say();
  say(
    wrap(
      'Then the project grows — by its own hand. This demo script plays the project’s own ' +
        `development; Continuity never edits the project. The node pin moves to ` +
        `${NESTFOLIO_GROWN_NODE_VERSION}, and package.json declares a new lint gate — a small ` +
        'hermetic stub standing in for Nestfolio’s real lint.',
      '  ',
    ),
  );
  say();
  say('  The rescan sees exactly what the declaration says:');
  say(
    `    fact changed: node-version "24.14.0" → "${NESTFOLIO_GROWN_NODE_VERSION}" (.node-version)`,
  );
  say(
    wrap(
      'and the new script, which nobody has bound, produces no diff. A rescan reads what the ' +
        'deterministic scanner reads — the declaration and the reviewed selections — not every ' +
        'declared script.',
      '    ',
    ),
  );
  say();
  say(
    wrap(
      `A person binds the gate with --bind-command ${NESTFOLIO_GATE_SCRIPT} and accepts. That ` +
        'is a new profile version with its own Decision, superseding the first — never a ' +
        'rewrite:',
      '  ',
    ),
  );
  say(
    `    ${secondAcceptance.superseded_profile_id} → ${secondAcceptance.profile.profile_id}, ` +
      'and the ledger now holds both acceptances, the second naming the first.',
  );
  say('    the Decision names what changed, in words:');
  say(wrap(`"${secondAcceptance.decision.summary}"`, '      '));
  say();
  say('  The project commits a grown definition of done — two parts, two different checks:');
  say(
    `    - ${NESTFOLIO_GROWN_PROPOSAL.completion_conditions[0].statement}  ` +
      '(the test check, reading the TAP report)',
  );
  say(
    `    - ${NESTFOLIO_GROWN_PROPOSAL.completion_conditions[1].statement}  ` +
      '(the exit-code check, reading the exit code and nothing else)',
  );
  say();
  say('  Continuity ran the bound test and judged its named assertion, then ran the');
  say('  bound gate and judged its exit code:');
  say(wrap(byConditionA['lint-gate-exits-zero']?.detail ?? '', '    '));
  say(`  Execution ${resultA.execution}; verification ${resultA.verification}.`);
  say();
  say('  Then the project breaks its own gate, and asks for the same definition of');
  say('  done to be checked again:');
  say(
    wrap(
      `the part "lint-gate-exits-zero" — ${byConditionB['lint-gate-exits-zero']?.detail ?? ''}`,
      '    ',
    ),
  );
  say('    the test part still held; the block names the gate, not "a check failed".');
  say(`  Execution ${resultB.execution}; verification ${resultB.verification}.`);
  say();
  say(
    wrap(
      'An exit code is thin evidence — a suite whose every test is skipped still exits zero. ' +
        'That is why the test is still judged by the test check, and the exit-code check earns ' +
        'its keep only on the second, non-test command.',
      '  ',
    ),
  );
  say();
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. The project itself is untouched.');

  expect(
    'scenario i rescans the unchanged declaration to "no change"',
    unchanged.diff?.changed === false,
  );
  expect(
    'scenario i sees the node-version fact move once the project grows',
    grownPlain.diff?.changed === true &&
      grownPlain.diff.facts.added.some(
        (fact) => fact.kind === 'node-version' && fact.value === NESTFOLIO_GROWN_NODE_VERSION,
      ),
  );
  expect(
    'scenario i shows no command diff for the declared-but-unbound gate',
    grownPlain.diff?.commands.length === 0,
  );
  expect(
    'scenario i shows the added command once a person binds it',
    grownBound.diff?.commands.some(
      (entry) => entry.name === NESTFOLIO_GATE_SCRIPT && entry.change === 'added',
    ),
  );
  expect(
    'scenario i supersedes the first profile by id, with both acceptances in the ledger',
    secondAcceptance.superseded_profile_id === firstAcceptance.profile.profile_id &&
      acceptances.length === 2 &&
      acceptances[1].data.supersedes_profile_id === firstAcceptance.profile.profile_id,
  );
  expect(
    'scenario i verifies the grown Case: test check and exit-code check, each on its own condition',
    startedA.status === 0 &&
      resultA.verification === 'passed' &&
      byConditionA['portfolio-test-passes']?.check_id === 'official.declared-test-passes' &&
      byConditionA['lint-gate-exits-zero']?.check_id === 'official.declared-command-succeeds' &&
      byConditionA['lint-gate-exits-zero']?.detail.includes(NESTFOLIO_GATE_SCRIPT),
  );
  expect(
    'scenario i blocks the broken gate by that condition’s name',
    startedB.status === 1 &&
      resultB.verification === 'failed' &&
      byConditionB['lint-gate-exits-zero']?.status === 'failed' &&
      byConditionB['lint-gate-exits-zero']?.reason_code === 'command-failed' &&
      byConditionB['portfolio-test-passes']?.status === 'passed',
  );
  expect(
    'scenario i writes only .continuity/ paths',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );

  disposeConsumer(consumer);
}

/**
 * Scenario J: the dress rehearsal for onboarding a real repository. A
 * synthetic twin project is built on the spot as a git repository, and the
 * exact machinery the opt-in real-consumer runner drives — the tracked-bytes
 * archive copy, the sidecar install, the scan and reviewed acceptance, the
 * one-condition Case judged by the exit-code Check, the coexistence proof,
 * the fail-when-false beat, disposal — runs against it, hermetically and for
 * free.
 */
function playScenarioJ(tarball) {
  const source = buildTwinSource('demo-j');
  const copy = prepareTrackedBytesCopy(source, 'demo-j');
  const envAtSource = existsSync(join(source, '.env'));
  const envInCopy = existsSync(join(copy, '.env'));
  const foreignBefore = digestContinuityFiles(copy);

  const sidecarInstall = installSidecar(tarball);
  const cli = sidecarInstall.cliFor(copy);
  const nodeModulesInCopy = existsSync(join(copy, 'node_modules'));

  const acceptance = cli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--test-script',
    TWIN_TEST_SCRIPT,
  ]);
  const profile = JSON.parse(readFileSync(join(copy, '.continuity', 'profile.json'), 'utf8'));

  const definitionPath = writeProjectProcedure(copy, TWIN_PROCEDURE);
  const proposalPath = writeCaseProposal(copy, TWIN_PROPOSAL, 'level1.case.json');
  commit(copy, 'commit the level-1 Procedure and definition of done');
  cli(['procedure', 'accept', definitionPath, '--reason', 'reviewed-and-accepted']);

  const signalId = JSON.parse(
    cli(['signal', 'submit', '-', '--format', 'json'], { input: JSON.stringify(SIGNAL_ENVELOPE) })
      .stdout,
  ).signal.signal_id;
  const openCaseFrom = () =>
    JSON.parse(
      cli(['case', 'open', '--from-signal', signalId, '--from', proposalPath, '--format', 'json'])
        .stdout,
    ).case.case_id;
  const runCase = (caseId) =>
    cli(['run', 'start', '--case', caseId, '--procedure', TWIN_PROCEDURE_REF, '--format', 'json']);

  const caseA = openCaseFrom();
  cli(['case', 'accept', caseA, '--reason', 'outcome-agreed']);
  const startedA = runCase(caseA);
  const resultA = JSON.parse(startedA.stdout);
  const checkA = resultA.checks[0];

  breakTwinSuite(copy);
  const caseB = openCaseFrom();
  cli(['case', 'accept', caseB, '--reason', 'outcome-agreed']);
  const startedB = runCase(caseB);
  const resultB = JSON.parse(startedB.stdout);
  const checkB = resultB.checks[0];

  const foreignAfter = digestContinuityFiles(copy);
  const foreignIntact = Object.entries(foreignBefore).every(
    ([file, digest]) => foreignAfter[file] === digest,
  );
  const touched = porcelain(copy, { expand: true });
  const sourceClean = porcelain(source).length === 0;

  say();
  say(
    '── Scenario J — the dress rehearsal: a tracked-bytes copy, a sidecar, a spec-emitting suite',
  );
  say();
  say(
    wrap(
      'A tenth project — not a copy of a fixture this time, but a small synthetic project this ' +
        'demo script builds on the spot, as a git repository, to twin the real repository we ' +
        'mean to onboard: a declared `test` fan-out that must never run, a real `node --test` ' +
        "level-1 suite that emits the spec reporter (no TAP anywhere), the project's own " +
        'foreign .continuity/ tooling — its own .continuity/.gitignore among it — and an ' +
        'ignored .env.',
      '  ',
    ),
  );
  say();
  say('  Continuity never saw the project itself. The copy it worked in was built from');
  say("  the project's git-tracked bytes at HEAD — `git archive`, never `cp`:");
  say(`    the ignored .env at the source: ${envAtSource ? 'present' : 'MISSING'}`);
  say(
    `    the ignored .env in the copy:   ${envInCopy ? 'PRESENT — the boundary failed' : 'absent, structurally'}`,
  );
  say();
  say(
    wrap(
      'Continuity itself was installed into a sidecar directory, never into the project: no ' +
        `lockfile rewrite, and ${nodeModulesInCopy ? 'A node_modules APPEARED' : 'no node_modules'} in the copy. ` +
        "Onboarding needs the project's declaration, never its dependencies.",
      '  ',
    ),
  );
  say();
  say('  The scan proposed, and a person selected the level-1 script and accepted:');
  say(`    bound test command: ${profile.commands.test.argv.join(' ')}`);
  say('    the declared `test` fan-out stayed a fact on the profile, and was never run.');
  say();
  say(
    wrap(
      'The project already carries a .continuity/.gitignore of its own, and Continuity ' +
        'yielded to it — the acceptance said so out loud:',
      '  ',
    ),
  );
  say(
    wrap(
      `"${acceptance.stdout.split('\n').find((line) => line.includes('.gitignore')) ?? ''}"`,
      '    ',
    ),
  );
  say(
    wrap(
      "The consumer's file ignores none of Continuity's local categories, so the evidence " +
        'payloads Continuity keeps will show up as untracked files at known product paths in ' +
        'git status below — told, not hidden.',
      '  ',
    ),
  );
  say();
  say(
    wrap(
      'The project committed a one-part definition of done. Its suite emits the spec reporter, ' +
        'not TAP, so per-assertion conditions are not available for this declaration — the ' +
        'honest judge is the exit-code check, and the definition of done says so:',
      '  ',
    ),
  );
  say(`    - ${TWIN_PROPOSAL.completion_conditions[0].statement}  (the exit-code check)`);
  say();
  say('  Continuity ran the bound suite and judged its exit code:');
  say(wrap(checkA?.detail ?? '', '    '));
  say(`  Execution ${resultA.execution}; verification ${resultA.verification}.`);
  say();
  say('  Then the project breaks its own level-1 system, and asks again:');
  say(
    wrap(`the part "${checkB?.completion_condition_ids?.[0]}" — ${checkB?.detail ?? ''}`, '    '),
  );
  say(`  Execution ${resultB.execution}; verification ${resultB.verification}.`);
  say();
  say(
    wrap(
      `The coexistence proof: every file of the project's own .continuity/ tooling is ` +
        `${foreignIntact ? 'byte-identical' : 'CHANGED'} after everything above, and everything ` +
        'Continuity wrote sits at its known paths beside them.',
      '  ',
    ),
  );
  say(wrap(`git status in the copy reports: ${touched.join(', ')}`, '  '));
  say(
    `  Only .continuity/ was written. The source repository was never touched` +
      `${sourceClean ? '' : ' — EXCEPT IT WAS'}.`,
  );
  say();
  say(
    wrap(
      'This is the exact machinery the opt-in real-consumer runner drives against the real ' +
        'repository; here it ran against a synthetic twin, hermetically and for free.',
      '  ',
    ),
  );

  expect(
    'scenario j keeps the ignored .env out of the copy, structurally',
    envAtSource && !envInCopy,
  );
  expect('scenario j leaves no node_modules in the copy', !nodeModulesInCopy);
  expect(
    'scenario j binds the level-1 script through npm',
    profile.commands.test.argv.join(' ') === `npm run --silent ${TWIN_TEST_SCRIPT}`,
  );
  expect(
    'scenario j verifies the one condition by the exit-code check',
    startedA.status === 0 &&
      resultA.verification === 'passed' &&
      checkA?.check_id === 'official.declared-command-succeeds' &&
      checkA?.status === 'passed',
  );
  expect(
    'scenario j blocks the broken suite by that condition’s name',
    startedB.status === 1 &&
      resultB.verification === 'failed' &&
      checkB?.reason_code === 'command-failed' &&
      checkB?.completion_condition_ids?.[0] === 'level1-suite-exits-zero',
  );
  expect('scenario j leaves every foreign .continuity/ file byte-identical', foreignIntact);
  expect(
    'scenario j says the ignore-file yield out loud at acceptance',
    acceptance.stdout.includes('Found an existing .continuity/.gitignore and left it untouched'),
  );
  expect(
    "scenario j digested the consumer's own planted .continuity/.gitignore",
    '.gitignore' in foreignBefore,
  );
  expect(
    "scenario j shows the product's local evidence as untracked, and never rewrites the ignore file",
    touched.some((path) => path.startsWith('.continuity/evidence/')) &&
      !touched.includes('.continuity/.gitignore'),
  );
  expect(
    'scenario j writes only .continuity/ paths in the copy',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );
  expect('scenario j never touches the twin source repository', sourceClean);

  disposeConsumer(copy);
  disposeConsumer(source);
  sidecarInstall.dispose();
}

/**
 * Scenario K: the wall and the move. The same synthetic twin as scenario J,
 * but the definition of done asks for what the product actually prefers —
 * one condition per named test, judged by the test Check. Bound to the
 * spec-emitting script that is a wall: the suite exits 0 and the Case blocks,
 * because the declared evidence cannot be read. The move is the consumer's
 * own one line — a TAP-emitting variant script — and a superseding
 * acceptance; the same definition of done then verifies per assertion.
 */
function playScenarioK(tarball) {
  const source = buildTwinSource('demo-k');
  const copy = prepareTrackedBytesCopy(source, 'demo-k');
  const sidecarInstall = installSidecar(tarball);
  const cli = sidecarInstall.cliFor(copy);

  const firstAcceptance = JSON.parse(
    cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      TWIN_TEST_SCRIPT,
      '--format',
      'json',
    ]).stdout,
  );

  const definitionPath = writeProjectProcedure(copy, TWIN_TAP_PROCEDURE);
  const proposalPath = writeCaseProposal(copy, TWIN_TAP_PROPOSAL, 'level1-assertions.case.json');
  commit(copy, 'commit the per-assertion level-1 Procedure and definition of done');
  cli(['procedure', 'accept', definitionPath, '--reason', 'reviewed-and-accepted']);

  const signalId = JSON.parse(
    cli(['signal', 'submit', '-', '--format', 'json'], { input: JSON.stringify(SIGNAL_ENVELOPE) })
      .stdout,
  ).signal.signal_id;
  const openCaseFrom = () =>
    JSON.parse(
      cli(['case', 'open', '--from-signal', signalId, '--from', proposalPath, '--format', 'json'])
        .stdout,
    ).case.case_id;
  const runCase = (caseId) =>
    cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      TWIN_TAP_PROCEDURE_REF,
      '--format',
      'json',
    ]);

  // The wall.
  const wallCaseId = openCaseFrom();
  cli(['case', 'accept', wallCaseId, '--reason', 'outcome-agreed']);
  const wallRun = runCase(wallCaseId);
  const wallResult = JSON.parse(wallRun.stdout);
  const wallCommand = wallResult.steps.find((step) => step.executor === 'command');
  const wallCheck = wallResult.checks[0];

  // The move: the project's own one line, then a superseding acceptance.
  declareTwinTapVariant(copy);
  const rescan = JSON.parse(cli(['init', '--format', 'json']).stdout);
  const rebind = JSON.parse(
    cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      TWIN_TAP_VARIANT_SCRIPT,
      '--format',
      'json',
    ]).stdout,
  );

  const moveCaseId = openCaseFrom();
  cli(['case', 'accept', moveCaseId, '--reason', 'outcome-agreed']);
  const moveRun = runCase(moveCaseId);
  const moveResult = JSON.parse(moveRun.stdout);

  // Fail-when-false: the project breaks its own level-1 system.
  breakTwinSuite(copy);
  const brokenCaseId = openCaseFrom();
  cli(['case', 'accept', brokenCaseId, '--reason', 'outcome-agreed']);
  const brokenRun = runCase(brokenCaseId);
  const brokenResult = JSON.parse(brokenRun.stdout);
  const brokenByCondition = Object.fromEntries(
    brokenResult.checks.map((check) => [check.completion_condition_ids[0], check]),
  );

  say();
  say('── Scenario K — the wall and the move: TAP by the consumer’s own declaration');
  say();
  say(
    wrap(
      'An eleventh project — the same synthetic twin as scenario J, met again. This time the ' +
        'definition of done asks for what Continuity actually prefers: one condition per named ' +
        'test of the level-1 suite, each judged by the test check on its own declared ' +
        'assertion:',
      '  ',
    ),
  );
  for (const condition of TWIN_TAP_PROPOSAL.completion_conditions) {
    say(`    - ${condition.statement}  (test: "${condition.checks[0].params.test_name}")`);
  }
  say();
  say('  First, the wall. The bound script emits the spec reporter, and Continuity');
  say('  reads exactly one machine-readable test-report format — TAP, on purpose:');
  say(
    `    the bound suite exited ${wallCommand.command_result.exit_code} — success, by the usual measure.`,
  );
  say(`    and its verification is ${wallResult.verification} anyway, every part saying why:`);
  say(wrap(wallCheck.detail, '      '));
  say(
    wrap(
      'Exit code zero is not completion when the declared evidence cannot be read. Continuity ' +
        'does not guess at a report format it has no stability contract for; it refuses, and ' +
        'names the reason.',
      '    ',
    ),
  );
  say();
  say(
    wrap(
      "The move belongs to the project, not to Continuity. Node's own test runner emits TAP " +
        'one flag away, so the project adds one line to its own package.json — ' +
        `"${TWIN_TAP_VARIANT_SCRIPT}": "${TWIN_TAP_VARIANT_COMMAND}" — and commits it.`,
      '  ',
    ),
  );
  say('    the rescan shows no diff: a new script nobody binds changes nothing.');
  say(
    wrap(
      `A person rebinds with --test-script ${TWIN_TAP_VARIANT_SCRIPT} and accepts: a new ` +
        `profile version with its own Decision, superseding the first — ` +
        `${rebind.superseded_profile_id} → ${rebind.profile.profile_id}.`,
      '  ',
    ),
  );
  say();
  say('  The same definition of done, checked again — now per assertion:');
  say('    all three named tests held, each with its own proof.');
  say(`  Execution ${moveResult.execution}; verification ${moveResult.verification}.`);
  say();
  say('  Then the project breaks its own level-1 system, and asks again:');
  say(wrap(`the part "counts-facts" — ${brokenByCondition['counts-facts']?.detail ?? ''}`, '    '));
  say('    the other two parts still held; the block names the broken one.');
  say(`  Execution ${brokenResult.execution}; verification ${brokenResult.verification}.`);
  say();
  const touched = porcelain(copy, { expand: true });
  say(wrap(`git status in the copy reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. The source repository was never touched.');

  expect(
    'scenario k blocks the wall although the suite exited zero',
    wallRun.status === 1 &&
      wallResult.verification === 'failed' &&
      wallCommand.command_result.exit_code === 0 &&
      wallResult.checks.length === 3 &&
      wallResult.checks.every((check) => check.reason_code === 'report-unparseable'),
  );
  expect(
    'scenario k rescans the declared-but-unbound variant to "no change"',
    rescan.diff?.changed === false,
  );
  expect(
    'scenario k rebinds through a superseding acceptance',
    rebind.superseded_profile_id === firstAcceptance.profile.profile_id &&
      rebind.profile.commands.test.argv.at(-1) === TWIN_TAP_VARIANT_SCRIPT,
  );
  expect(
    'scenario k verifies per assertion, each condition on its own test',
    moveRun.status === 0 &&
      moveResult.verification === 'passed' &&
      moveResult.checks.length === TWIN_TEST_NAMES.length &&
      moveResult.checks.every((check) => check.status === 'passed'),
  );
  expect(
    'scenario k blocks the broken suite by that condition’s name',
    brokenRun.status === 1 &&
      brokenResult.verification === 'failed' &&
      brokenByCondition['counts-facts']?.reason_code === 'test-failed' &&
      brokenByCondition['names-project']?.status === 'passed',
  );
  expect(
    'scenario k writes only .continuity/ paths in the copy',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );
  expect('scenario k never touches the twin source repository', porcelain(source).length === 0);

  disposeConsumer(copy);
  disposeConsumer(source);
  sidecarInstall.dispose();
}

/**
 * Scenario L: the tree that remembers. The same synthetic twin, whose tree
 * now carries both halves of its standing state: the declaration (scenario
 * K's move) and the acceptance — the reviewed profile binding the TAP
 * variant, the ledger of acceptance events, and the product's own courtesy
 * ignore file — committed by the owner's hand from bytes the product wrote
 * in a disposable copy. A later run reads them from tracked bytes at HEAD
 * and accepts nothing but the Case; its entire visible footprint is one
 * appended file. Then a committed ledger line is hand-corrupted, and the
 * product refuses loudly rather than repairing accepted history.
 */
function playScenarioL(tarball) {
  const source = buildTwinSource('demo-l', { plantForeignIgnoreFile: false });
  const sidecarInstall = installSidecar(tarball);

  // The tree learns to remember: declaration committed, then the acceptance
  // captured from a disposable copy and committed by the owner's hand.
  declareTwinTapVariant(source);
  writeProjectProcedure(source, TWIN_TAP_PROCEDURE);
  const proposalPath = writeCaseProposal(source, TWIN_TAP_PROPOSAL, 'level1-assertions.case.json');
  commit(source, 'commit the per-assertion level-1 Procedure and definition of done');
  const acceptance = commitTwinAcceptance(source, sidecarInstall.cliFor, 'demo-l');
  const acceptanceEventCount = ledgerEvents(acceptance.files['ledger/events.jsonl']).length;

  // The per-run arc, in a fresh copy of the tracked bytes at HEAD.
  const copy = prepareTrackedBytesCopy(source, 'demo-l');
  const cli = sidecarInstall.cliFor(copy);
  const committedLedger = readFileSync(join(copy, '.continuity', 'ledger', 'events.jsonl'), 'utf8');

  const signalId = JSON.parse(
    cli(['signal', 'submit', '-', '--format', 'json'], { input: JSON.stringify(SIGNAL_ENVELOPE) })
      .stdout,
  ).signal.signal_id;
  const caseId = JSON.parse(
    cli(['case', 'open', '--from-signal', signalId, '--from', proposalPath, '--format', 'json'])
      .stdout,
  ).case.case_id;
  cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);
  const runResult = cli([
    'run',
    'start',
    '--case',
    caseId,
    '--procedure',
    TWIN_TAP_PROCEDURE_REF,
    '--format',
    'json',
  ]);
  const result = JSON.parse(runResult.stdout);

  const afterLedger = readFileSync(join(copy, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
  const continuation = appendOnlyContinuation(committedLedger, afterLedger);
  const touched = porcelain(copy, { expand: true });

  // The botched merge: a committed event's seq is rewritten by hand (an
  // event inside the first transition line).
  const lines = afterLedger.split('\n');
  const corrupted = [lines[0], lines[1].replace(/"seq":2\b/, '"seq":99'), ...lines.slice(2)].join(
    '\n',
  );
  writeFileSync(join(copy, '.continuity', 'ledger', 'events.jsonl'), corrupted, 'utf8');
  const refused = cli(['signal', 'submit', '-'], { input: JSON.stringify(SIGNAL_ENVELOPE) });
  const bytesAfterRefusal = readFileSync(
    join(copy, '.continuity', 'ledger', 'events.jsonl'),
    'utf8',
  );

  // The remedy is the message's own advice: restore from version control.
  mustRun('git', ['restore', '--', '.continuity/ledger/events.jsonl'], { cwd: copy });
  const restoredLedger = readFileSync(join(copy, '.continuity', 'ledger', 'events.jsonl'), 'utf8');
  const resubmitted = cli(['signal', 'submit', '-', '--format', 'json'], {
    input: JSON.stringify(SIGNAL_ENVELOPE),
  });
  const recovered = appendOnlyContinuation(
    committedLedger,
    readFileSync(join(copy, '.continuity', 'ledger', 'events.jsonl'), 'utf8'),
  );

  say();
  say('── Scenario L — the tree that remembers: the committed acceptance');
  say();
  say(
    wrap(
      'The same synthetic twin, met one last time. Until now, every run in a fresh copy began ' +
        'by accepting everything again — the profile, the recipe — decided per run and thrown ' +
        "away with the copy. This time the project's own tree remembers. Its owner committed " +
        'the acceptance once: the reviewed profile that binds the TAP variant, the ledger ' +
        `holding the ${acceptanceEventCount} acceptance events and nothing else, and the ignore ` +
        'file Continuity wrote as a courtesy — the exact three files that ignore file itself ' +
        'calls portable truth.',
      '  ',
    ),
  );
  say();
  say('  A fresh copy is made from the tracked bytes at HEAD, and the acceptance is');
  say('  simply there. Nothing accepts anything again — except the Case:');
  say('    a Signal arrives; a Case opens from the committed definition of done;');
  say('    a person accepts the Case — the one per-run human decision left;');
  say(`    one Run, verification ${result.verification}: all three named tests held.`);
  say();
  say("  The run's entire visible footprint in the project's tree is one appended file:");
  say(wrap(`git status in the copy reports exactly: ${touched.join(', ')}`, '    '));
  say(
    wrap(
      `The committed ledger is still the beginning of the new one, byte for byte, and the ` +
        `${continuation.appendedCount} appended events continue its sequence without a gap: ` +
        `${continuation.appendedSeqs.slice(0, 3).join(', ')}, …`,
      '    ',
    ),
  );
  say();
  say('  Then someone botches a merge: a committed line’s sequence number is');
  say('  rewritten by hand. The next command refuses:');
  say(wrap(firstSentences(refused.stderr, 2), '    '));
  say('    the bytes were left exactly as found — refused loudly, never repaired.');
  say();
  say(
    wrap(
      'The remedy is the message’s own advice: restore the file from version control. What ' +
        'comes back is exactly the committed history — the un-committed per-run events are ' +
        'what is lost, which is why an owner may later choose to commit run history too. The ' +
        'next command then succeeds, continuing the sequence from the committed prefix.',
      '  ',
    ),
  );

  expect(
    'scenario l commits the product-written acceptance files',
    acceptance.accepted.status === 0 && acceptance.procedureAccepted.status === 0,
  );
  expect(
    'scenario l verifies per assertion with no per-run acceptance act',
    runResult.status === 0 && result.verification === 'passed' && result.checks.length === 3,
  );
  expect(
    'scenario l appends after the committed prefix, seq continuing strictly',
    continuation.beginsWithPrefix && continuation.appendedCount > 0 && continuation.seqContinues,
  );
  expect(
    'scenario l touches exactly one tracked path: the ledger',
    JSON.stringify(touched) === JSON.stringify(['.continuity/ledger/events.jsonl']),
  );
  expect(
    'scenario l refuses the corrupt ledger loudly, naming line and remedy',
    refused.status === 2 &&
      refused.stderr.includes('The ledger is corrupt at line 2') &&
      refused.stderr.includes('restore the file from version control'),
  );
  expect('scenario l repairs nothing on refusal', bytesAfterRefusal === corrupted);
  expect(
    'scenario l recovers the committed history and continues after the restore',
    restoredLedger === committedLedger &&
      resubmitted.status === 0 &&
      recovered.beginsWithPrefix &&
      recovered.seqContinues,
  );
  expect('scenario l never touches the twin source repository', porcelain(source).length === 0);

  disposeConsumer(copy);
  disposeConsumer(source);
  sidecarInstall.dispose();
}

/**
 * Scenario M: the record moves forward. The same synthetic twin, whose tree
 * carries declaration and acceptance; now its owner chooses to remember a
 * run. The first run's post-run ledger is captured from the disposable copy
 * before disposal, the commit seam is checked — the captured bytes begin
 * byte-exactly with what the tree already carries — and the owner's hand
 * commits them. The second run then starts from a tree that remembers more:
 * the repeated ask is deduplicated against the committed history, a fresh
 * Case opens from the same committed definition of done, and the
 * append-only proof simply moves its prefix. A restore now recovers the
 * first run's record too — what is lost is only what was never committed.
 */
function playScenarioM(tarball) {
  const source = buildTwinSource('demo-m', { plantForeignIgnoreFile: false });
  const sidecarInstall = installSidecar(tarball);
  const ledgerPath = join('.continuity', 'ledger', 'events.jsonl');

  // Declaration and acceptance committed, exactly as scenario L showed.
  declareTwinTapVariant(source);
  writeProjectProcedure(source, TWIN_TAP_PROCEDURE);
  const proposalPath = writeCaseProposal(source, TWIN_TAP_PROPOSAL, 'level1-assertions.case.json');
  commit(source, 'commit the per-assertion level-1 Procedure and definition of done');
  const acceptance = commitTwinAcceptance(source, sidecarInstall.cliFor, 'demo-m');

  // The first run, in a disposable copy of the tracked bytes at HEAD.
  const firstCopy = prepareTrackedBytesCopy(source, 'demo-m-run1');
  const firstCli = sidecarInstall.cliFor(firstCopy);
  const acceptancePrefix = readFileSync(join(firstCopy, ledgerPath), 'utf8');
  const firstSubmitted = JSON.parse(
    firstCli(['signal', 'submit', '-', '--format', 'json'], {
      input: JSON.stringify(SIGNAL_ENVELOPE),
    }).stdout,
  );
  const firstCaseId = JSON.parse(
    firstCli([
      'case',
      'open',
      '--from-signal',
      firstSubmitted.signal.signal_id,
      '--from',
      proposalPath,
      '--format',
      'json',
    ]).stdout,
  ).case.case_id;
  firstCli(['case', 'accept', firstCaseId, '--reason', 'outcome-agreed']);
  const firstRun = firstCli([
    'run',
    'start',
    '--case',
    firstCaseId,
    '--procedure',
    TWIN_TAP_PROCEDURE_REF,
    '--format',
    'json',
  ]);
  const firstResult = JSON.parse(firstRun.stdout);

  // The capture: the post-run ledger's bytes leave with the operator before
  // the copy is disposed. The commit seam is checked before any hand
  // commits; then the owner's hand commits the captured bytes.
  const capturedBytes = readFileSync(join(firstCopy, ledgerPath), 'utf8');
  disposeConsumer(firstCopy);
  const seam = appendOnlyContinuation(acceptancePrefix, capturedBytes);
  commitTwinRunHistory(source, capturedBytes);

  // The second run, from a tree that remembers more.
  const copy = prepareTrackedBytesCopy(source, 'demo-m-run2');
  const cli = sidecarInstall.cliFor(copy);
  const grownLedger = readFileSync(join(copy, ledgerPath), 'utf8');
  const rescan = cli(['init', '--format', 'json']);
  const rescanPayload = rescan.status === 0 ? JSON.parse(rescan.stdout) : {};
  const resubmitted = JSON.parse(
    cli(['signal', 'submit', '-', '--format', 'json'], {
      input: JSON.stringify(SIGNAL_ENVELOPE),
    }).stdout,
  );
  const reopened = JSON.parse(
    cli([
      'case',
      'open',
      '--from-signal',
      firstSubmitted.signal.signal_id,
      '--from',
      proposalPath,
      '--format',
      'json',
    ]).stdout,
  );
  const secondCaseId = reopened.case.case_id;
  cli(['case', 'accept', secondCaseId, '--reason', 'outcome-agreed']);
  const secondRun = cli([
    'run',
    'start',
    '--case',
    secondCaseId,
    '--procedure',
    TWIN_TAP_PROCEDURE_REF,
    '--format',
    'json',
  ]);
  const secondResult = JSON.parse(secondRun.stdout);
  const afterLedger = readFileSync(join(copy, ledgerPath), 'utf8');
  const continuation = appendOnlyContinuation(grownLedger, afterLedger);
  const touched = porcelain(copy, { expand: true });

  // The remedy grew: restore mid-suffix, and the first run's record is part
  // of what comes back.
  mustRun('git', ['restore', '--', '.continuity/ledger/events.jsonl'], { cwd: copy });
  const restored = readFileSync(join(copy, ledgerPath), 'utf8');
  const recoveredTypes = restored
    .slice(acceptancePrefix.length)
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => JSON.parse(line))
    .map((event) => event.type);
  const resubmittedAfterRestore = cli(['signal', 'submit', '-', '--format', 'json'], {
    input: JSON.stringify(SIGNAL_ENVELOPE),
  });
  const recovered = appendOnlyContinuation(
    grownLedger,
    readFileSync(join(copy, ledgerPath), 'utf8'),
  );

  say();
  say('── Scenario M — the record moves forward: committed run history');
  say();
  say(
    wrap(
      'Scenario L left an honest gap on its own record: every run’s history evaporated with ' +
        'its copy, and a restore recovered the acceptance and nothing else. This time the ' +
        'owner chooses to remember. The first run verifies as usual in a disposable copy — ' +
        `all ${firstResult.checks.length} named tests held — and before the copy is thrown ` +
        'away, its post-run ledger leaves with the operator: ' +
        `${seam.prefixEventCount} committed acceptance events with ${seam.appendedCount} ` +
        'run events appended after them.',
      '  ',
    ),
  );
  say();
  say('  The seam is checked before any hand commits: the captured bytes begin,');
  say('  byte for byte, with what the tree already carries, the sequence continuing');
  say('  without a gap. Then the owner commits them — one file, one commit, the');
  say('  project’s own record now. Nothing committed itself.');
  say();
  say('  The second run starts from a tree that remembers more:');
  say('    the rescan still proposes no change;');
  say(
    wrap(
      'the same ask arrives again — and Continuity recognizes it: deduplicated, pointing at ' +
        `${resubmitted.duplicate_of_signal_id}, the Signal the committed history already ` +
        'carries. No new authority, no second acceptance.',
      '    ',
    ),
  );
  say('    a fresh Case opens from the same committed definition of done;');
  say(`    one Run, verification ${secondResult.verification}: all three named tests held, again.`);
  say();
  say(
    wrap(
      'The committed prefix moved, and the proof moved with it: the grown ledger — ' +
        `${continuation.prefixEventCount} events now — is still the byte-exact beginning of ` +
        `the post-run ledger, ${continuation.appendedCount} events appended, the sequence ` +
        'continuing without a gap.',
      '  ',
    ),
  );
  say(wrap(`git status in the copy reports exactly: ${touched.join(', ')}`, '  '));
  say();
  say(
    wrap(
      'And the remedy grew. Restore the ledger from version control mid-run, and what comes ' +
        'back now includes the first run’s record — its Case, its Run, its verdict — not just ' +
        'the acceptance. What is lost is only what was never committed. The second run’s ' +
        'history evaporated with its copy, deliberately: the owner’s choice is per-run, and ' +
        'nothing commits by itself.',
      '  ',
    ),
  );

  expect(
    'scenario m commits the acceptance and verifies the first run per assertion',
    acceptance.accepted.status === 0 &&
      firstRun.status === 0 &&
      firstResult.verification === 'passed',
  );
  expect(
    'scenario m checks the commit seam before the owner commits',
    seam.beginsWithPrefix && seam.appendedCount > 0 && seam.seqContinues,
  );
  expect(
    'scenario m finds the grown ledger at HEAD and a rescan with no change',
    grownLedger === capturedBytes && rescanPayload.diff?.changed === false,
  );
  expect(
    'scenario m deduplicates the repeated Signal against the committed history',
    resubmitted.outcome === 'deduplicated' &&
      resubmitted.duplicate_of_signal_id === firstSubmitted.signal.signal_id,
  );
  expect(
    'scenario m opens a fresh Case from the same committed proposal',
    secondCaseId !== firstCaseId && secondResult.verification === 'passed',
  );
  expect(
    'scenario m appends after the grown prefix, seq continuing strictly',
    continuation.beginsWithPrefix && continuation.appendedCount > 0 && continuation.seqContinues,
  );
  expect(
    'scenario m touches exactly one tracked path: the ledger',
    JSON.stringify(touched) === JSON.stringify(['.continuity/ledger/events.jsonl']),
  );
  expect(
    'scenario m recovers the first run’s record from the committed history',
    restored === grownLedger &&
      recoveredTypes.includes('case.opened') &&
      recoveredTypes.includes('run.completed'),
  );
  expect(
    'scenario m continues the sequence from the grown prefix after the restore',
    resubmittedAfterRestore.status === 0 && recovered.beginsWithPrefix && recovered.seqContinues,
  );
  expect(
    'scenario m never touches the twin source after the owner’s commit',
    porcelain(source).length === 0,
  );

  disposeConsumer(copy);
  disposeConsumer(source);
  sidecarInstall.dispose();
}

/**
 * Scenario N: the delegated run. The largest thing this product has added —
 * work Continuity did not specify, judged by Checks a human did.
 *
 * A project declares its own worker, commits a Brief and a delegation
 * Procedure, and a person accepts each. Its declared suite fails. One Run then
 * walks the whole arc: a standalone clone, a real detached stand-in worker
 * reading its Brief on stdin and editing code in that clone, a diff Continuity
 * computes itself, the declared suite run IN THAT CLONE, the Checks deciding,
 * and the clone destroyed. Nothing is applied: the project's own tree still
 * fails afterwards, and what leaves is a patch file the human asked for.
 */
function playScenarioN(tarball) {
  const source = buildDelegationSource('demo-n');
  const sidecarInstall = installSidecar(tarball);
  const captureDir = mkdtempSync(join(tmpdir(), 'continuity-demo-diff-'));
  const copy = prepareTrackedBytesCopy(source, 'demo-n');
  const cli = sidecarInstall.cliFor(copy);
  const capturePath = join(captureDir, 'observed.patch');

  const failingBefore = run('npm', ['run', '--silent', DELEGATION_TAP_SCRIPT], { cwd: copy });
  const accepted = cli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--test-script',
    DELEGATION_TAP_SCRIPT,
    '--bind-command',
    DELEGATION_WORKER_SCRIPT,
    '--format',
    'json',
  ]);
  const profile = accepted.status === 0 ? JSON.parse(accepted.stdout).profile : { commands: {} };
  const briefAccepted = cli([
    'brief',
    'accept',
    DELEGATION_BRIEF_PATH,
    '--reason',
    'reviewed-and-accepted',
    '--format',
    'json',
  ]);
  const brief = briefAccepted.status === 0 ? JSON.parse(briefAccepted.stdout) : {};
  cli([
    'procedure',
    'accept',
    projectProcedurePath(DELEGATION_PROCEDURE),
    '--reason',
    'reviewed-and-accepted',
  ]);
  const signalId = JSON.parse(
    cli(['signal', 'submit', '-', '--format', 'json'], {
      input: JSON.stringify(SIGNAL_ENVELOPE),
    }).stdout,
  ).signal.signal_id;
  const caseId = JSON.parse(
    cli([
      'case',
      'open',
      '--from-signal',
      signalId,
      '--from',
      '.continuity/cases/level1.case.json',
      '--format',
      'json',
    ]).stdout,
  ).case.case_id;
  cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);

  const workspacesBefore = delegatedWorkspaceCount();
  const started = cli([
    'run',
    'start',
    '--case',
    caseId,
    '--procedure',
    DELEGATION_PROCEDURE_REF,
    '--diff-out',
    capturePath,
    '--format',
    'json',
  ]);
  const result = started.stdout ? JSON.parse(started.stdout) : { steps: [], checks: [] };
  const delegationStep = (result.steps ?? []).find((step) => step.executor === 'delegation');
  const delegation = delegationStep?.delegation_result;
  const commandStep = (result.steps ?? []).find((step) => step.executor === 'command');
  const failingAfter = run('npm', ['run', '--silent', DELEGATION_TAP_SCRIPT], { cwd: copy });
  const capturedPatch = existsSync(capturePath) ? readFileSync(capturePath, 'utf8') : '';

  say();
  say('── Scenario N — the delegated run: work Continuity did not write');
  say();
  say(
    wrap(
      'Everything so far has been Continuity watching work someone else did. This is the first ' +
        'time it runs work it did not specify line by line. Nothing about the guarantees ' +
        'changes: what a person accepted is what runs, and what a person declared is what ' +
        'decides.',
      '  ',
    ),
  );
  say();
  say('  The project, before anything is delegated:');
  say(
    `    its own declared suite fails — ${failingBefore.status === 0 ? 'it passes?!' : 'one of its three assertions is false'}.`,
  );
  say(`    it declares its own worker as an ordinary script: ${DELEGATION_WORKER_SCRIPT}`);
  say(
    wrap(
      `That script is a deterministic stand-in for a coding agent — a fixture, labelled as ` +
        'such, which invokes no model and spends nothing. What is real about it is what ' +
        'matters here: it is a separate process, it reads its instructions, and it really ' +
        'edits code.',
      '    ',
    ),
  );
  say();
  say('  A person accepted four things, and Continuity chose none of them:');
  say(
    `    the profile binding the worker  — ${DELEGATION_WORKER_SCRIPT}, ${profile.commands?.[DELEGATION_WORKER_SCRIPT]?.timeout_ms} ms, ${profile.commands?.[DELEGATION_WORKER_SCRIPT]?.max_output_bytes} bytes`,
  );
  say(`    the Brief the worker is given   — ${brief.bytes} bytes, pinned at ${brief.digest}`);
  say(`    the Procedure that names both   — ${DELEGATION_PROCEDURE_REF}`);
  say(`    the Decision authorising the Run — Case ${caseId}`);
  say(
    wrap(
      'Continuity never names a coding agent, a vendor, or a model for delegated work. The ' +
        'worker is a command the project declared and a person bound; the Brief is Markdown the ' +
        'project committed and a person read. Edit either afterwards and the next Run refuses, ' +
        'naming the drift.',
      '    ',
    ),
  );
  say();
  say('  Then one Run, and this is what it did:');
  say('    it made a standalone clone of the project and ran the worker there;');
  say(
    `    the worker exited ${delegation?.exit_code} — which decided nothing, and would have decided`,
  );
  say('      nothing had it exited anything else;');
  say(
    `    Continuity looked at the clone itself and saw ${delegation?.diff?.files_changed} file changed, ` +
      `+${delegation?.diff?.insertions} −${delegation?.diff?.deletions}: ` +
      `${(delegation?.diff?.changed_paths ?? []).join(', ')};`,
  );
  say('    it never asked the worker what it had changed, and read nothing it printed;');
  say(
    `    the project's own declared suite then ran ${commandStep?.workspace === 'delegated-workspace' ? 'in that same clone' : 'somewhere else'}, ` +
      `and the three declared`,
  );
  say(
    `      assertions were judged one by one: ${(result.checks ?? []).filter((entry) => entry.status === 'passed').length} of ${(result.checks ?? []).length} passed.`,
  );
  say();
  say(
    wrap(
      'And it looked at the project’s own repository before and after the worker ran: ' +
        `${delegation?.boundary?.unchanged ? 'unchanged — same commit, same working tree' : 'CHANGED'}. ` +
        'That check exists because the clone is not a sandbox. The worker ran as you, under ' +
        'your own user, and nothing stopped it from going anywhere on this machine. Continuity ' +
        'does not claim otherwise: what it can do is notice, and it does, on every delegated ' +
        'run.',
      '  ',
    ),
  );
  say();
  say('  What is left behind:');
  say(
    `    the project's own tree is untouched — its suite still ${failingAfter.status === 0 ? 'passes?!' : 'fails there'};`,
  );
  say('    the clone is gone;');
  say(
    `    and because a person asked for it, the change the worker made left as a patch file:` +
      `\n      ${capturePath.replace(captureDir, '<a file you named>')} — ${capturedPatch.split('\n').length} lines.`,
  );
  say(
    wrap(
      'Applying that patch is your hand. Continuity has no way to apply it, push it, or open ' +
        'anything: a delegated run produces a verified observation, not a delivered change.',
      '    ',
    ),
  );

  expect(
    'scenario N verifies every declared assertion of the delegated work',
    result.verification === 'passed',
  );
  expect(
    'scenario N runs the declared suite in the delegated workspace',
    commandStep?.workspace === 'delegated-workspace',
  );
  expect(
    'scenario N observes the diff itself, and records who produced every observation',
    delegation?.diff?.producer === 'runner' &&
      delegation?.stdout?.producer === 'worker' &&
      delegation?.diff?.files_changed === 1,
  );
  expect(
    'scenario N finds the project’s own repository unchanged',
    delegation?.boundary?.unchanged === true,
  );
  expect(
    'scenario N leaves the project’s own tree failing: nothing was applied',
    failingAfter.status !== 0,
  );
  expect(
    'scenario N destroys the clone when the Run ends',
    delegatedWorkspaceCount() === workspacesBefore,
  );
  expect(
    'scenario N hands the observed diff over only because a person asked',
    capturedPatch.includes('facts: 2'),
  );
  expect(
    'scenario N writes nothing outside .continuity/',
    porcelain(copy, { expand: true }).every((path) => path.startsWith('.continuity/')),
  );

  disposeConsumer(copy);
  disposeConsumer(source);
  disposeConsumer(captureDir);
  sidecarInstall.dispose();
}

/**
 * Scenario O: the review a person actually reads (ADR-0026 D-D/D-E/D-F).
 *
 * A bound command has carried four reviewed values since the first increment,
 * and until now the preview printed one of them. This scenario shows the
 * review as it is now — every value, for every binding, without asking — a
 * person choosing different ones, and the rescan afterwards proposing no
 * change, which is the property that makes a review worth making.
 */
function playScenarioO(tarball) {
  const consumer = prepareConsumer('demo-o', null, nestfolioFixtureRoot);
  gitInit(consumer, 'nestfolio-shaped consumer fixture');
  const cli = installPackedArtifact(consumer, tarball);
  // The project's own hand declares a second script, exactly as scenario I's
  // project grows. Continuity binds nothing on its own beyond the test.
  growNestfolioConsumer(consumer);

  const preview = cli([
    'init',
    '--test-script',
    NESTFOLIO_TEST_SCRIPT,
    '--bind-command',
    NESTFOLIO_GATE_SCRIPT,
  ]);
  const reviewed = cli([
    'init',
    '--accept',
    '--reason',
    'reviewed-and-accepted',
    '--test-script',
    NESTFOLIO_TEST_SCRIPT,
    '--bind-command',
    NESTFOLIO_GATE_SCRIPT,
    '--command-timeout',
    `${NESTFOLIO_GATE_SCRIPT}=900000`,
    '--command-env',
    `${NESTFOLIO_GATE_SCRIPT}=PATH,HOME,LANG,USER`,
    '--format',
    'json',
  ]);
  const decision = reviewed.status === 0 ? JSON.parse(reviewed.stdout).decision : { summary: '' };
  const unchanged = cli(['init']);
  const moved = cli(['init', '--command-timeout', `${NESTFOLIO_GATE_SCRIPT}=1800000`]);

  say();
  say('── Scenario O — what you are actually accepting');
  say();
  say(
    wrap(
      'Every command Continuity runs for you carries four reviewed things: the command itself, ' +
        'how long it may take, how much output is kept, and which environment variables are ' +
        'handed to it. Three of those used to be invisible unless you asked for extra detail. ' +
        'Now the preview simply shows them, for every bound command:',
      '  ',
    ),
  );
  say();
  for (const line of preview.stdout.split('\n')) {
    if (
      line.startsWith('Declared test command') ||
      line.startsWith('Additional bound command') ||
      line.trimStart().startsWith('timeout ') ||
      line.trimStart().startsWith('environment handed over')
    ) {
      say(`    ${line.trim()}`);
    }
  }
  say();
  say(
    wrap(
      'And one sentence goes with the last line, because a list of variable names invites the ' +
        'wrong reading: it bounds what Continuity hands over. It is not a wall. The command ' +
        'runs as you, under your own user, and can work out anything you could work out.',
      '  ',
    ),
  );
  say();
  say(
    wrap(
      'The one-hour ceiling was always there; what was missing was a way to say a number ' +
        'inside it. So a person says one — this project’s gate gets fifteen minutes instead of ' +
        'two, and one more variable — and the decision that records the acceptance says it in ' +
        'words rather than only in bytes:',
      '  ',
    ),
  );
  say();
  say(wrap(decision.summary.slice(decision.summary.indexOf('The reviewed bounds')).trim(), '    '));
  say();
  say(
    wrap(
      'Then the ordinary thing happens: nothing changes, and a rescan is run. This is the part ' +
        'that matters. A rescan re-reads the project and proposes what it finds — and what it ' +
        'finds, on its own, is the same two-minute default it always proposes. If it simply ' +
        'reported that, every rescan would ask you to undo the review you just made. It does ' +
        'not: it compares like with like, so an unchanged project proposes no change.',
      '  ',
    ),
  );
  say();
  say('    no change — a fresh deterministic scan proposes exactly the accepted content.');
  say();
  say(
    wrap(
      'Changing your mind still works, and still looks like a change. Ask for half an hour ' +
        'instead, and the diff says which value moved, in words:',
      '  ',
    ),
  );
  say();
  for (const line of moved.stdout.split('\n')) {
    if (line.includes('changed:') || line.trimStart().startsWith('timeout 900000 ms →')) {
      say(`    ${line.trim()}`);
    }
  }

  expect(
    'scenario O shows every bound command’s whole reviewed spec without being asked',
    preview.stdout.includes('timeout 120000 ms, output limit 1048576 bytes') &&
      preview.stdout.includes('environment handed over: PATH, HOME, LANG') &&
      preview.stdout.includes(`Additional bound command "${NESTFOLIO_GATE_SCRIPT}"`),
  );
  expect(
    'scenario O’s accept line repeats every input that shaped the proposal',
    preview.stdout.includes(`--test-script ${NESTFOLIO_TEST_SCRIPT}`) &&
      preview.stdout.includes(`--bind-command ${NESTFOLIO_GATE_SCRIPT}`),
  );
  expect(
    'scenario O records the reviewed bounds and names them in the Decision',
    reviewed.status === 0 &&
      decision.summary.includes(`The reviewed bounds for "${NESTFOLIO_GATE_SCRIPT}"`) &&
      decision.summary.includes('environment handed over: PATH, HOME, LANG, USER'),
  );
  expect(
    'scenario O’s rescan proposes no change against the reviewed bounds',
    unchanged.stdout.includes('no change — a fresh deterministic scan proposes exactly') &&
      unchanged.stdout.includes('timeout 900000 ms'),
  );
  expect(
    'scenario O names the bound that moved when a person changes their mind',
    moved.stdout.includes(`command "${NESTFOLIO_GATE_SCRIPT}" changed:`) &&
      moved.stdout.includes('timeout 900000 ms → 1800000 ms'),
  );
  expect(
    'scenario O never implies the environment list confines anything',
    preview.stdout.includes('It is not a boundary') &&
      !/sandbox|confine|restricted/i.test(preview.stdout),
  );
  expect(
    'scenario O writes nothing outside .continuity/',
    porcelain(consumer, { expand: true }).every((path) => path.startsWith('.continuity')),
  );

  disposeConsumer(consumer);
}

/**
 * Scenario P: the front door (ADR-0028 D-K). The first time Continuity can see
 * a tracker, and therefore the first time the product sentence is true end to
 * end for an ask nobody typed here.
 *
 * The tracker is a **fixture on this machine**, labelled as one in the
 * narration. Nothing left the computer, and nothing was spent.
 */
async function playScenarioP(tarball) {
  const consumer = prepareConsumer('demo-p', null);
  gitInit(consumer, 'tiny-orders fixture');
  const cli = installPackedArtifact(consumer, tarball);

  // Assembled here so no tracked file carries a token-shaped literal.
  const TOKEN = `${['github', 'pat', '11DEMO'].join('_')}${'0123456789'.repeat(4)}`;
  const page = [
    ...TRACKER_ISSUES.map((issue) => fixtureIssue({ ...issue, container: TRACKER_CONTAINER })),
    fixtureIssue({ ...TRACKER_PULL_REQUEST, container: TRACKER_CONTAINER }),
  ];
  const tracker = await startFixtureTracker({ container: TRACKER_CONTAINER, page });
  const poll = (args = [], env = {}) =>
    cli(['poll', TRACKER_CONTAINER, ...args], {
      env: {
        CONTINUITY_GITHUB_TOKEN: TOKEN,
        GITHUB_TOKEN: '',
        CONTINUITY_GITHUB_API_BASE: tracker.apiBase,
        ...env,
      },
    });

  try {
    cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);

    const first = poll();
    const again = poll();
    const structured = poll(['--format', 'json']);
    const parsed = structured.status === 0 ? JSON.parse(structured.stdout) : { issues: [] };
    const signalId = parsed.issues?.[0]?.signal_id ?? '';

    const proposalPath = writeCaseProposal(consumer, TRACKER_CASE_PROPOSAL, 'outbox.case.json');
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
    const caseId = opened.status === 0 ? JSON.parse(opened.stdout).case.case_id : '';
    cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);
    const run = cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      CASE.procedure,
      '--format',
      'json',
    ]);
    const runResult = run.status === 0 ? JSON.parse(run.stdout) : { checks: [] };
    const afterCase = poll();

    say();
    say('── Scenario P — the front door: an ask nobody typed here');
    say();
    say(
      wrap(
        'Everything up to now started with somebody typing. A person wrote a report, handed it ' +
          'to Continuity, and the work followed. That is the last thing missing from the ' +
          'sentence this product is built on: teams do not keep what they want to do in a ' +
          'command line. They keep it in a tracker.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        `So Continuity can now read one. Below, the tracker is ${FIXTURE_TRACKER_LABEL} — not ` +
          'GitHub, not the internet, a small fixture server on this computer serving exactly ' +
          'what a real one would. Nothing here left the machine, and nothing was spent.',
        '  ',
      ),
    );
    say();
    say('    continuity poll octo/tiny-orders');
    say();
    for (const line of first.stdout.split('\n').slice(0, 6)) {
      if (line.trim()) say(`    ${line}`);
    }
    say();
    say(
      wrap(
        'Three things arrived and two of them were asks. The third was a pull request, which ' +
          'the tracker returns from the same place and which Continuity skips and says it ' +
          'skipped — a pull request is somebody answering, not somebody asking.',
        '  ',
      ),
    );
    say();
    // One issue's block, whole and in order — quoting fragments of both would
    // read as one confused record rather than two clear ones.
    const lines = first.stdout.split('\n');
    const firstIssueAt = lines.findIndex((line) => line.includes(TRACKER_ISSUES[0].nodeId));
    for (const line of lines.slice(firstIssueAt, firstIssueAt + 4)) say(`    ${line.trim()}`);
    say();
    say(
      wrap(
        'Read that middle line again: **observed title**. Continuity wrote down what the ' +
          'tracker said, and labelled it as something it saw rather than something anybody ' +
          'agreed to. The number has a label too — the tracker may change it. What cannot ' +
          'change is the identity underneath, which is why the next part works.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'The same command, run again a minute later. A tracker gets polled over and over, and ' +
          'a front door that piled up a new copy of every issue each time would be a nuisance ' +
          'rather than a feature:',
        '  ',
      ),
    );
    say();
    for (const line of again.stdout.split('\n')) {
      if (line.includes('The same ask') || line.includes('content is unchanged')) {
        say(`    ${line.trim()}`);
      }
    }
    say();
    say(
      wrap(
        'Nothing was added. And if somebody edits the issue — fixes a typo, sharpens the ' +
          'title — it is still the same ask, so it is still the same record; Continuity says ' +
          'the words changed and does not pretend a second thing was asked for.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'Then the part that matters most, and the honest limit of the whole feature. Continuity ' +
          'has an ask. It does not have a definition of done, and it will not invent one:',
        '  ',
      ),
    );
    say();
    const proposalAt = lines.findIndex((line) => line.includes('No Case cites it yet'));
    for (const line of lines.slice(proposalAt, proposalAt + 6)) say(`    ${line.trim()}`);
    say();
    say(
      wrap(
        'So a person wrote one — a title, an outcome, and the test that decides it — accepted ' +
          'it, and authorised the run. Then the ordinary machinery took over, exactly as in ' +
          'every scenario before this one: the declared test ran, and the check a person ' +
          'declared said whether it passed.',
        '  ',
      ),
    );
    say();
    say(`    Case ${caseId} — verification ${runResult.verification}`);
    say(`    ${runResult.checks?.[0]?.detail ?? ''}`);
    say();
    say(
      wrap(
        'And the next poll knows: the ask now has a Case, so Continuity names it and proposes ' +
          'nothing. If two Cases had cited the same ask it would say so and still propose ' +
          'nothing — it will not pick one for you.',
        '  ',
      ),
    );
    say();
    for (const line of afterCase.stdout.split('\n')) {
      if (line.includes('cites it —') || line.includes('Nothing is proposed for it')) {
        say(`    ${line.trim()}`);
      }
    }
    say();
    say(
      wrap(
        'That is the sentence, true end to end for the first time: a tracker coordinated an ' +
          'ask, Continuity recorded it, a **person** decided what done means and authorised ' +
          'the work, and the checks they declared verified it.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'Two honesty notes belong with it. The token: Continuity stores none of it. It reads ' +
          'the variable from your shell at the moment it makes the request, puts it in one ' +
          'header, and it appears in no record, no log and no message — and it refuses to hand ' +
          'that token to any command it runs for you. All it needs is permission to read ' +
          'issues on the one repository you name.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'And the limit, said plainly because it is the point rather than a shortcoming: ' +
          '**Continuity did not write the definition of done, and it never will.** An issue is ' +
          'somebody describing a problem. Turning that into "this is finished when this test ' +
          'passes" is a judgment, and inventing it from prose is the one thing this product ' +
          'exists to refuse.',
        '  ',
      ),
    );

    expect('scenario P reads a tracker and records two asks', first.status === 0);
    expect(
      'scenario P skips the pull request and says so',
      first.stdout.includes('1 is a pull request') && first.stdout.includes('not an ask'),
    );
    expect(
      'scenario P labels the title observed and the number mutable',
      first.stdout.includes('observed title') &&
        first.stdout.includes('which the tracker may change'),
    );
    expect(
      'scenario P records nothing new on a second poll',
      again.stdout.includes('The same ask, already recorded as') && parsed.recorded === 0,
    );
    expect(
      'scenario P says it does not author a definition of done',
      first.stdout.includes('Continuity does not author a definition of done'),
    );
    expect(
      'scenario P completes the Case a person wrote, through the declared Check',
      run.status === 0 && runResult.verification === 'passed',
    );
    expect(
      'scenario P’s later poll names the Case and proposes nothing',
      afterCase.stdout.includes(`Case ${caseId} cites it`) &&
        afterCase.stdout.includes('Nothing is proposed for it.'),
    );
    expect(
      'scenario P never presents an external field as accepted scope',
      !/is tracked|now scope|is linked/i.test(first.stdout),
    );
    expect(
      'scenario P keeps the credential out of every file and every line of output',
      !first.stdout.includes(TOKEN) &&
        !afterCase.stdout.includes(TOKEN) &&
        !readFileSync(join(consumer, '.continuity', 'ledger', 'events.jsonl'), 'utf8').includes(
          TOKEN,
        ),
    );
    expect(
      'scenario P writes nothing outside .continuity/',
      porcelain(consumer, { expand: true }).every((path) => path.startsWith('.continuity')),
    );
  } finally {
    tracker.stop();
    disposeConsumer(consumer);
  }
}

/**
 * Scenario Q: the loop closes (ADR-0029 D-M). The last thing the product
 * sentence was missing: after the declared Checks verify a delegated change,
 * the **runner — never the agent** — pushes the candidate branch and opens the
 * pull request, under a permission a person recorded before the Run.
 *
 * The provider is a **fixture on this machine**, labelled as one in the
 * narration: one process serving git and the pull-request endpoint on loopback,
 * which is the shape a real one has. Nothing left the computer.
 */
async function playScenarioQ(tarball) {
  const source = buildDelegationSource('demo-q');
  const sidecarInstall = installSidecar(tarball);
  const TOKEN = `${['github', 'pat', '11DEMOPUB'].join('_')}${'0123456789'.repeat(4)}`;
  const provider = await startFixtureTracker({ container: PUBLISH_CONTAINER, page: [] });
  const publishEnv = {
    CONTINUITY_GITHUB_PUBLISH_TOKEN: TOKEN,
    CONTINUITY_GITHUB_TOKEN: '',
    GITHUB_TOKEN: '',
    CONTINUITY_GITHUB_API_BASE: provider.apiBase,
  };

  try {
    const { url: remoteUrl } = provider.createRepository(PUBLISH_CONTAINER);
    const copy = prepareTrackedBytesCopy(source, 'demo-q');
    writeProjectProcedure(copy, PUBLISH_PROCEDURE);
    commit(copy, 'commit the Procedure that delegates, verifies, and publishes');
    mustRun('git', ['remote', 'add', 'origin', remoteUrl], { cwd: copy });
    mustRun('git', ['push', '--quiet', 'origin', 'HEAD:refs/heads/main'], { cwd: copy });

    const cli = sidecarInstall.cliFor(copy);
    cli([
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
    ]);
    cli(['brief', 'accept', DELEGATION_BRIEF_PATH, '--reason', 'reviewed-and-accepted']);
    cli([
      'procedure',
      'accept',
      projectProcedurePath(PUBLISH_PROCEDURE),
      '--reason',
      'reviewed-and-accepted',
    ]);

    // The tracker coordinated the ask, exactly as scenario P showed.
    const signalId = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(SIGNAL_ENVELOPE),
      }).stdout,
    ).signal.signal_id;
    const caseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--from',
        '.continuity/cases/level1.case.json',
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;

    // The permission, in words, before anything runs.
    const granted = cli(['case', 'accept', caseId, '--reason', 'outcome-agreed', '--may-publish'], {
      env: publishEnv,
    });
    // One Run, in the form a person actually reads — and every fact below comes
    // from the record it wrote, not from the words it printed.
    const readout = cli(['run', 'start', '--case', caseId, '--procedure', PUBLISH_PROCEDURE_REF], {
      env: publishEnv,
    });
    const events = ledgerEvents(
      readFileSync(join(copy, '.continuity', 'ledger', 'events.jsonl'), 'utf8'),
    );
    const facts =
      events.find(
        (event) => event.type === 'run.step.completed' && event.data.executor === 'publish',
      )?.data?.publication_result ?? {};
    const runId = events.find((event) => event.type === 'run.started')?.data?.run?.run_id;
    const verification = events.find((event) => event.type === 'run.completed')?.data?.verification;
    const checks = events
      .filter((event) => event.type === 'check.evaluated')
      .map((event) => event.data.result);
    const pull = provider.pulls()[0]?.body ?? {};
    const branches = provider.branches(PUBLISH_CONTAINER);

    say();
    say('── Scenario Q — the loop closes: a candidate branch, and a pull request');
    say();
    say(
      wrap(
        'Every scenario so far ended with a person having to carry the result out of the room by ' +
          'hand. This is the last piece: after the checks a person declared have passed, ' +
          'Continuity pushes the branch and opens the pull request itself.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        `The provider below is ${FIXTURE_PROVIDER_LABEL} — not GitHub, not the internet: one small ` +
          'server on this computer that speaks git and answers the pull-request endpoint, the ' +
          'way a real one does. Nothing here left the machine, and nothing was spent.',
        '  ',
      ),
    );
    say();
    say('  Before anything ran, a person said this, and Continuity wrote it down:');
    for (const line of granted.stdout.split('\n')) {
      if (line.trim()) say(`    ${line}`);
    }
    say();
    say(
      wrap(
        'That is the whole safeguard, and it is deliberately old rather than new. It is the same ' +
          'approval that has authorised every run since increment 13, with one more line in it ' +
          'naming what it permits. A push that inherited its permission from "the checks passed" ' +
          'would be success granting authority, which is the one thing this product exists to ' +
          'refuse.',
        '  ',
      ),
    );
    say();
    say('  Then one run, and this is what happened, in order:');
    say('    a tracker coordinated an ask, and a person wrote what done means;');
    say('    an agent nobody at Continuity chose did the work in a clone;');
    say(
      `    Continuity looked at the clone itself and saw what changed, then committed exactly ` +
        'that;',
    );
    say(
      `    the project's own declared suite ran there, and ${checks.filter((entry) => entry.status === 'passed').length} of ` +
        `${checks.length} declared assertions passed;`,
    );
    say('    and only then, the runner — never the agent — published:');
    say(`      it pushed ${facts.intent?.ref}`);
    say(
      `      to ${facts.intent?.host}/${facts.intent?.container}, against ${facts.intent?.base_branch};`,
    );
    say(
      `      the provider says it holds ${String(facts.observed?.remote_ref_sha).slice(0, 12)}… at that branch —`,
    );
    say('        read back afterwards, because a push exiting 0 is only a claim;');
    say(
      `      and it opened pull request #${facts.observed?.pull_request?.number}, which the provider reports as ` +
        `"${facts.observed?.pull_request?.state}".`,
    );
    say();
    say('  What the pull request says to whoever opens it:');
    for (const bullet of String(pull.body ?? '')
      .split('\n## ')
      .find((section) => section.startsWith('What this is not'))
      ?.split('\n- ')
      .slice(1) ?? []) {
      say(wrap(bullet.replace(/\n\s+/g, ' ').trim(), '    '));
      say();
    }
    say();
    say(
      wrap(
        'Continuity wrote every word of that from its own record. Nothing the agent wrote is in ' +
          'it, and nothing a model said is in it. It names the checks that passed, and it says ' +
          'plainly that nobody has read the change.',
        '    ',
      ),
    );
    say();
    say('  And what it did not do, which is most of the point:');
    say('    it did not merge, and it cannot — there is no code in it that could;');
    say('    it did not close, comment, label, or delete anything;');
    say(`    it left the project's own repository exactly as it found it;`);
    say(
      '    and it published one branch in one reserved place, never forced, never anywhere else.',
    );
    say(
      `    The provider now holds ${branches.length} branches: the one a person pushed, and the one this run made.`,
    );
    say();
    say(
      wrap(
        'That is the product sentence, true from end to end for the first time. A tracker ' +
          'coordinated what somebody wanted. A person wrote what done means, accepted it, and ' +
          'authorised both the work and the publication — in words, before anything ran. An ' +
          'agent did the work. The checks that person declared decided it. And a human will ' +
          'merge it, or not.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'The honest halves belong with it. **Nothing was merged, and nobody reviewed this ' +
          'change.** The clone the agent worked in is workspace isolation and not a security ' +
          'boundary — it ran as you, under your own user, and nothing confined it. Continuity ' +
          'did not decide what done means and never will. And the permission it acted on has ' +
          'now been used: it authorised **one** published candidate, and this run published it. ' +
          'Publishing again takes a new act by the same person.',
        '  ',
      ),
    );

    expect(
      'scenario Q verifies the delegated work before publishing anything',
      verification === 'passed',
    );
    expect(
      'scenario Q publishes into the reserved candidate namespace, and the provider holds it',
      facts.intent?.ref === `refs/heads/continuity/candidate/${runId}` &&
        provider.refSha(PUBLISH_CONTAINER, facts.intent.ref) === facts.observed?.remote_ref_sha,
    );
    expect(
      'scenario Q publishes the tree the checks read, not the project’s own',
      (provider.fileAt(PUBLISH_CONTAINER, facts.intent?.ref, 'level-1/facts.mjs') ?? '').includes(
        'facts: 2',
      ) && readFileSync(join(copy, 'level-1', 'facts.mjs'), 'utf8').includes('facts: 3'),
    );
    expect(
      'scenario Q opens the pull request, and reads the provider’s own answer back',
      facts.observed?.pull_request?.number === 1 && facts.act?.pull_request?.status === 201,
    );
    expect(
      'scenario Q says in words what it was permitted, before it acted',
      granted.stdout.includes('it may not merge') && readout.stdout.includes('Nothing was merged.'),
    );
    expect(
      'scenario Q’s pull request never reads as reviewed, approved, or merged',
      String(pull.body ?? '').includes('**No human has reviewed this change.**') &&
        !/\bapproved\b|\bshipped\b|ready to merge/i.test(String(pull.body ?? '')),
    );
    expect(
      'scenario Q keeps the credential out of every file and every line of output',
      !readout.stdout.includes(TOKEN) &&
        !readFileSync(join(copy, '.continuity', 'ledger', 'events.jsonl'), 'utf8').includes(TOKEN),
    );
    expect(
      'scenario Q writes nothing outside .continuity/ in the project’s own tree',
      porcelain(copy, { expand: true }).every((path) => path.startsWith('.continuity')),
    );
    disposeConsumer(copy);
  } finally {
    provider.stop();
    sidecarInstall.dispose();
    disposeConsumer(source);
  }
}

/**
 * Scenario R — safe to run unattended, and nothing automated (ADR-0030 D-M).
 *
 * "Nothing happened, on purpose, at 3am" is not narratable, so this narrates the
 * two things that are: a Run and another command in flight at once, and what
 * still refuses. It ends with the timer's own line printed as text, and the
 * sentence that Continuity did not install it, does not read it, and does not
 * know it exists.
 */
async function playScenarioR(tarball) {
  const consumer = prepareConsumer('demo-r', null);
  const rendezvous = mkdtempSync(join(tmpdir(), 'continuity-demo-rendezvous-'));
  const running = join(rendezvous, 'running');
  const release = join(rendezvous, 'release');

  mkdirSync(join(consumer, 'tools'), { recursive: true });
  writeFileSync(
    join(consumer, 'tools', 'slow-suite.mjs'),
    rendezvousSuiteScript(rendezvous),
    'utf8',
  );
  const manifest = JSON.parse(readFileSync(join(consumer, 'package.json'), 'utf8'));
  manifest.scripts.test = 'node tools/slow-suite.mjs';
  writeFileSync(join(consumer, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  gitInit(consumer, 'tiny-orders fixture, with a suite that takes its time');
  const cli = installPackedArtifact(consumer, tarball);
  const cliBin = join(consumer, 'node_modules', '.bin', 'continuity');

  const TOKEN = `${['github', 'pat', '11DEMOTIMER'].join('_')}${'0123456789'.repeat(4)}`;
  const tracker = await startFixtureTracker({
    container: TRACKER_CONTAINER,
    page: TRACKER_ISSUES.map((issue) => fixtureIssue({ ...issue, container: TRACKER_CONTAINER })),
  });
  const pollEnv = {
    CONTINUITY_GITHUB_TOKEN: TOKEN,
    GITHUB_TOKEN: '',
    CONTINUITY_GITHUB_API_BASE: tracker.apiBase,
  };
  const ledgerFile = join(consumer, '.continuity', 'ledger', 'events.jsonl');
  const events = () => ledgerEvents(readFileSync(ledgerFile, 'utf8'));

  try {
    cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const signalId = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(SIGNAL_ENVELOPE),
      }).stdout,
    ).signal.signal_id;
    const caseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--title',
        CASE.title,
        '--outcome',
        CASE.outcome,
        '--condition',
        CASE.condition,
        '--check',
        CASE.check,
        ...CASE.params.flatMap((param) => ['--param', param]),
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;
    cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);

    // ── The machine's two hands.
    const started = startAndDoNotWait(
      cliBin,
      ['run', 'start', '--case', caseId, '--procedure', CASE.procedure],
      { cwd: consumer },
    );
    await waitForFile(running, { what: "the run's declared test command to start" });
    const poll = cli(['poll', TRACKER_CONTAINER], { env: pollEnv });
    const secondRun = cli(['run', 'start', '--case', caseId, '--procedure', CASE.procedure]);
    writeFileSync(release, 'go', 'utf8');
    const finished = await started.settled;
    const sweptDuringRun = events().some((event) => event.type === 'run.interrupted');

    say();
    say('── Scenario R — safe to run unattended, and nothing automated');
    say();
    say(
      wrap(
        'Everything so far had a person at the keyboard, typing one command and waiting for it. ' +
          'This one is about what happens when nobody is waiting — and the first honest thing to ' +
          'say is that Continuity still automates nothing. It has no scheduler, no background ' +
          'process, and nothing in it that picks work to do. What changed is narrower and it is ' +
          'the thing that was actually in the way: a run used to hold the whole project while it ' +
          'ran, so anything else you asked for was turned away until it finished.',
        '  ',
      ),
    );
    say();
    say('  Here are two commands in flight at the same time. A run is under way —');
    say('  its declared test suite is executing — and while it is, this happened:');
    say();
    for (const line of poll.stdout.split('\n').slice(0, 4)) {
      if (line.trim()) say(`    ${line}`);
    }
    say();
    say(
      wrap(
        `The ask was written down while the work was running. Until this version that same ` +
          'command answered "Another Continuity command has held this project since…" and gave ' +
          'up — which is fine when you are the one who started the run, and useless when the ' +
          'thing asking is a line in your crontab at three in the morning.',
        '    ',
      ),
    );
    say();
    say('  What still refuses. A second run, asked for while the first was going:');
    say();
    for (const line of secondRun.stderr.split('\n')) {
      if (line.trim()) say(`    ${line}`);
    }
    say();
    say(
      wrap(
        'One run at a time is not negotiable, and it is no longer the project-wide lock that ' +
          'says so — a run now holds a marker of its own, and that marker is also how Continuity ' +
          'knows the difference between a run that is working and a run whose process died.',
        '    ',
      ),
    );
    say();
    say(
      `  The run then finished on its own terms: exit ${finished.status}, and the check the ` +
        'person',
    );
    say('  declared decided it. Nothing swept it while it was working.');

    // ── The crash: the same marker, read the other way.
    rmSync(running, { force: true });
    rmSync(release, { force: true });
    const crashSignal = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify({
          ...SIGNAL_ENVELOPE,
          id: 'SIG-3100',
          data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'tiny-orders:test.regressed:crash' },
        }),
      }).stdout,
    ).signal.signal_id;
    const crashCaseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        crashSignal,
        '--title',
        'Verify the outbox dispatches once, after a crash',
        '--outcome',
        CASE.outcome,
        '--condition',
        CASE.condition,
        '--check',
        CASE.check,
        ...CASE.params.flatMap((param) => ['--param', param]),
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;
    cli(['case', 'accept', crashCaseId, '--reason', 'outcome-agreed']);
    const doomed = startAndDoNotWait(
      cliBin,
      ['run', 'start', '--case', crashCaseId, '--procedure', CASE.procedure],
      { cwd: consumer },
    );
    await waitForFile(running, { what: 'the second run to reach its declared command' });
    const suitePid = Number(readFileSync(running, 'utf8'));
    doomed.kill('SIGKILL');
    await doomed.settled;
    try {
      process.kill(suitePid, 'SIGKILL');
    } catch {
      // Already gone.
    }
    const bystander = cli(['signal', 'submit', '-'], {
      input: JSON.stringify({
        ...SIGNAL_ENVELOPE,
        id: 'SIG-3101',
        data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'tiny-orders:test.regressed:bystander' },
      }),
    });
    const crashCase = JSON.parse(cli(['inspect', 'case', crashCaseId, '--format', 'json']).stdout);

    say();
    say('  The crash. A second run was started and its process was killed outright.');
    say('  The next command anyone typed said this:');
    say();
    for (const line of bystander.stderr.split('\n')) {
      if (line.trim()) say(`    ${line}`);
    }
    say();
    say(
      wrap(
        'The run is recorded as interrupted, and the Case it belonged to is left open for ' +
          'somebody to start again. That is the sentence Continuity has always said about a ' +
          'crash; what is new is that it now rests on evidence — a marker naming a process the ' +
          'operating system says is gone — rather than on an inference about who was holding a ' +
          'lock.',
        '    ',
      ),
    );
    say();
    say(
      wrap(
        'And the bound, which is the part that matters when nobody is watching. A run that ' +
          'publishes does it under a permission a person wrote down before it ran, and **that ' +
          'permission is now good for exactly one published branch**. A timer can fire every ' +
          'minute for a year; Continuity will publish once, and the next one needs a person to ' +
          'say so again. The Case above completed, too — so asking for another run of it is ' +
          'simply refused, which is the ordinary reason a scheduled line stops doing anything.',
        '    ',
      ),
    );
    say();
    say('  The line itself. This is what "on a timer" means, in full:');
    say();
    say('    # crontab — the operator writes this, in their own crontab');
    say(`    */30 * * * *  cd /path/to/your/project && continuity poll ${TRACKER_CONTAINER}`);
    say();
    say('    # or, on macOS, a launchd plist with the same two lines in it:');
    say('    #   ProgramArguments: continuity poll owner/repo');
    say('    #   StartInterval:    1800');
    say();
    say(
      wrap(
        '**Continuity did not install that. It does not read it, and it does not know it ' +
          'exists.** The permission to act on a schedule is yours, in your own operating ' +
          'system, exactly as it is when cron runs your test suite. The only thing the product ' +
          'promises is what it will do when the line fires — and the exit codes tell a script ' +
          'which of those happened: 0 verified, 1 did not verify, 2 refused before acting, and ' +
          '3 something else holds the project, which means "not now" rather than "it failed".',
        '    ',
      ),
    );

    expect('scenario R records the ask while a run is executing', poll.status === 0);
    expect('scenario R refuses a second run by name, at exit 3', secondRun.status === 3);
    expect(
      'scenario R’s refusal names a Run rather than a command',
      secondRun.stderr.includes('A Run has been executing in this project'),
    );
    expect('scenario R lets the executing run finish on its own terms', finished.status === 0);
    expect('scenario R sweeps nothing while a run is executing', !sweptDuringRun);
    expect(
      'scenario R records the killed run as interrupted, and reclaims its marker',
      events().some((event) => event.type === 'run.interrupted') &&
        bystander.stderr.includes('stale lock'),
    );
    expect('scenario R leaves the crashed run’s Case open', crashCase.lifecycle === 'open');
    expect(
      'scenario R installs no timer: the project tree holds nothing but .continuity/',
      porcelain(consumer, { expand: true }).every((path) => path.startsWith('.continuity')),
    );
  } finally {
    tracker.stop();
    rmSync(rendezvous, { recursive: true, force: true });
    disposeConsumer(consumer);
  }
}

/** The one `application/json` element the page carries its snapshot in. */
const SNAPSHOT_PAYLOAD =
  /<script type="application\/json" id="continuity-snapshot">([\s\S]*?)<\/script>/;

/**
 * Scenario S — a second reader, and no second writer.
 *
 * Everything before this was read at a terminal. This is the same record, read
 * as a page — written by the product, opened as a file, and deciding nothing.
 * It plays in two projects because the record has two shapes worth showing: a
 * Case whose Run did not verify, and a Run that published a candidate.
 */
async function playScenarioS(tarball) {
  // ── The first project: the plain fixture, with the declared test skipped, so
  //    the record holds a Case that is open with a Run that did not verify.
  const consumer = prepareConsumer('demo-s', 'skipped-declared-test');
  gitInit(consumer, 'tiny-orders fixture, with the declared test skipped');
  const cli = installPackedArtifact(consumer, tarball);

  // ── The second project: scenario Q's own shape, so the page has a publish
  //    step to show. Every fact below is read back from the page, never from
  //    what the Run printed.
  const source = buildDelegationSource('demo-s-publish');
  const sidecarInstall = installSidecar(tarball);
  const TOKEN = `${['github', 'pat', '11DEMOPAGE'].join('_')}${'0123456789'.repeat(4)}`;
  const provider = await startFixtureTracker({ container: PUBLISH_CONTAINER, page: [] });
  const publishEnv = {
    CONTINUITY_GITHUB_PUBLISH_TOKEN: TOKEN,
    CONTINUITY_GITHUB_TOKEN: '',
    GITHUB_TOKEN: '',
    CONTINUITY_GITHUB_API_BASE: provider.apiBase,
  };

  try {
    cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const signalId = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(SIGNAL_ENVELOPE),
      }).stdout,
    ).signal.signal_id;
    const caseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--title',
        CASE.title,
        '--outcome',
        CASE.outcome,
        '--condition',
        CASE.condition,
        '--check',
        CASE.check,
        ...CASE.params.flatMap((param) => ['--param', param]),
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;
    cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);
    cli(['run', 'start', '--case', caseId, '--procedure', CASE.procedure]);

    // A second Case, opened and deliberately not accepted, so the record holds
    // something awaiting a person and the page has a line to print.
    const pendingSignalId = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify({
          ...SIGNAL_ENVELOPE,
          id: 'SIG-3100',
          data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'tiny-orders:test.regressed:pending' },
        }),
      }).stdout,
    ).signal.signal_id;
    const pendingCaseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        pendingSignalId,
        '--title',
        'Verify the outbox rejects an unknown message',
        '--outcome',
        CASE.outcome,
        '--condition',
        CASE.condition,
        '--check',
        CASE.check,
        ...CASE.params.flatMap((param) => ['--param', param]),
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;

    const wrote = cli(['studio']);
    const pageFile = join(consumer, '.continuity', 'diagnostics', 'studio.html');
    const html = readFileSync(pageFile, 'utf8');
    const snapshot = JSON.parse(html.match(SNAPSHOT_PAYLOAD)[1]);
    const shownCase = snapshot.cases.find((entry) => entry.case_id === caseId);
    const shownRun = snapshot.runs.find((run) => run.case_id === caseId);
    const shownPending = snapshot.cases.find((entry) => entry.case_id === pendingCaseId);
    const pageBytes = statSync(pageFile).size;

    say();
    say('── Scenario S — a second reader, and no second writer');
    say();
    say(
      wrap(
        'Everything above was read at a terminal, one command at a time. This is the same ' +
          'record read a different way: as a page. One command wrote it, and here is what it ' +
          'said:',
        '  ',
      ),
    );
    say();
    for (const line of wrote.stdout.split('\n')) {
      if (line.trim()) say(`    ${line}`);
    }
    say();
    say(`    ${(pageBytes / 1024).toFixed(0)} KiB, on disk, inside the project's own .continuity/`);
    say();
    say(
      wrap(
        '**This one is a file, not a server.** Nothing is listening on this computer because ' +
          'of it. A page served on this machine would be reachable by every other page your ' +
          'browser has open; a file is readable by exactly what can already read the record it ' +
          'was built from. It also means the page is a **snapshot**: nothing on it moves, and ' +
          'running the command again is the only refresh there is.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'Continuity can also serve this page, and scenario T is that. Everything said here ' +
          'about the file stays true of the file; what changes there is that one command opens ' +
          'a socket while you are looking at it, and the page it serves can record one thing.',
        '  ',
      ),
    );
    say();
    say('  What the page says about the Case whose test was skipped:');
    say();
    say(`    Case      ${shownCase.title}`);
    say(`              acceptance: ${shownCase.acceptance}   lifecycle: ${shownCase.lifecycle}`);
    say(`    Run       execution: ${shownRun.execution}   verification: ${shownRun.verification}`);
    for (const check of shownRun.checks) {
      say(
        `    Check     ${check.check_id}@${check.version} — ${check.status} (${check.reason_code})`,
      );
    }
    say(`    Needs you ${shownCase.attention.summary}`);
    say();
    say(
      wrap(
        'Read what it refuses to do there. The Case is **open**, not failed — the word "failed" ' +
          'belongs to the run and to the named check that decided it, and the page never lets it ' +
          'slide onto the Case. The run carries **two** words rather than one, because whether ' +
          'the work ran and whether it was verified are different questions with different ' +
          'answers. And "needs your judgment" is offered as a reason with the run that caused it ' +
          'named beside it, so it is something you can go and look at rather than a colour.',
        '  ',
      ),
    );
    say();
    say('  And where something is waiting for a person, the page prints the line — not a button:');
    say();
    say(`    ${shownPending.next_command.what}`);
    say(`      ${shownPending.next_command.command}`);
    say();

    // ── The publish twin.
    const { url: remoteUrl } = provider.createRepository(PUBLISH_CONTAINER);
    const copy = prepareTrackedBytesCopy(source, 'demo-s-publish');
    writeProjectProcedure(copy, PUBLISH_PROCEDURE);
    commit(copy, 'commit the Procedure that delegates, verifies, and publishes');
    mustRun('git', ['remote', 'add', 'origin', remoteUrl], { cwd: copy });
    mustRun('git', ['push', '--quiet', 'origin', 'HEAD:refs/heads/main'], { cwd: copy });

    const publishCli = sidecarInstall.cliFor(copy);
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
    ]);
    publishCli(['brief', 'accept', DELEGATION_BRIEF_PATH, '--reason', 'reviewed-and-accepted']);
    publishCli([
      'procedure',
      'accept',
      projectProcedurePath(PUBLISH_PROCEDURE),
      '--reason',
      'reviewed-and-accepted',
    ]);
    const publishSignalId = JSON.parse(
      publishCli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(SIGNAL_ENVELOPE),
      }).stdout,
    ).signal.signal_id;
    const publishCaseId = JSON.parse(
      publishCli([
        'case',
        'open',
        '--from-signal',
        publishSignalId,
        '--from',
        '.continuity/cases/level1.case.json',
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;
    publishCli(['case', 'accept', publishCaseId, '--reason', 'outcome-agreed', '--may-publish'], {
      env: publishEnv,
    });
    publishCli(['run', 'start', '--case', publishCaseId, '--procedure', PUBLISH_PROCEDURE_REF], {
      env: publishEnv,
    });
    publishCli(['studio'], { env: publishEnv });
    const publishHtml = readFileSync(
      join(copy, '.continuity', 'diagnostics', 'studio.html'),
      'utf8',
    );
    const publishSnapshot = JSON.parse(publishHtml.match(SNAPSHOT_PAYLOAD)[1]);
    const publishStep = publishSnapshot.runs
      .flatMap((run) => run.steps)
      .find((step) => step.publish);
    const publishCase = publishSnapshot.cases.find((entry) => entry.case_id === publishCaseId);

    say('  A different project, where a run published a candidate. Three facts, kept as three:');
    say();
    say(`    intent    ${publishStep.publish.intent}`);
    say(`    act       ${publishStep.publish.act}`);
    say(`    observed  ${publishStep.publish.observed}`);
    say();
    say(`    ${publishStep.publish.confirmation_note}`);
    say(`    ${publishStep.publish.merge_note}`);
    say(`    ${publishStep.publish.review_note}`);
    say();
    say(`    the permission: ${publishCase.publish_grant.standing}`);
    say(`    ${publishCase.publish_grant.standing_detail}`);
    say();
    say(
      wrap(
        'Three rows, never one. What was authorised, what was attempted, and what the provider ' +
          'actually said back — because a push that exits zero is a claim and the read-back is ' +
          'the observation, and a page that merged them into a green tick would be telling you ' +
          'something nobody checked. When the provider says nothing back, the third row says so ' +
          'and the permission stays unspent.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        '**What this page will not do.** The file has no button, no form, and no control of ' +
          'any kind, because it records nothing: it cannot accept a Case, start a run, approve ' +
          'anything, or reach outside the file it is. Where the record shows something waiting ' +
          'for you, it prints the line you would type and leaves the typing to you.',
        '  ',
      ),
    );

    expect('scenario S writes one page and prints where it went', wrote.status === 0);
    expect('scenario S’s page exists on disk, inside .continuity/', existsSync(pageFile));
    expect(
      'scenario S’s page is self-contained: nothing for a browser to go and fetch',
      !html.includes('<script src=') &&
        !html.includes('href="/assets/') &&
        !html.includes('fetch(') &&
        !html.includes('WebSocket'),
    );
    expect('scenario S’s page has no form and no control', !html.includes('<form'));
    expect(
      'scenario S shows the Case as open, with the failure on the run and a named check',
      shownCase.lifecycle === 'open' &&
        shownRun.verification === 'failed' &&
        shownRun.checks.some((check) => check.status === 'failed' && check.check_id.length > 0),
    );
    expect(
      'scenario S shows a run’s two outcomes as two',
      typeof shownRun.execution === 'string' && typeof shownRun.verification === 'string',
    );
    expect(
      'scenario S prints a complete line for the Case awaiting acceptance',
      shownPending.next_command.complete === true &&
        shownPending.next_command.command ===
          `continuity case accept ${pendingCaseId} --reason outcome-agreed`,
    );
    expect(
      'scenario S shows a publish step as three facts, with the observation apart from the act',
      publishStep.publish.intent.length > 0 &&
        publishStep.publish.act.length > 0 &&
        publishStep.publish.observed.length > 0,
    );
    expect(
      'scenario S says Continuity may not merge, and that no human review is recorded',
      publishStep.publish.merge_note.includes('may not merge') &&
        publishStep.publish.review_note.includes('No human review is recorded'),
    );
    expect(
      'scenario S says in the product’s own words that this page is a file, not a server',
      wrote.stdout.includes('It is a file, not a server: nothing is listening'),
    );
    expect(
      'scenario S leaves the project tree holding nothing but .continuity/',
      porcelain(consumer, { expand: true }).every((path) => path.startsWith('.continuity')),
    );
  } finally {
    provider.stop();
    sidecarInstall.dispose();
    disposeConsumer(consumer);
    disposeConsumer(source);
  }
}

/** And the transport document beside it: how the page was reached. */
const SURFACE_PAYLOAD =
  /<script type="application\/json" id="continuity-surface">([\s\S]*?)<\/script>/;

/**
 * Scenario T — the second writer, and what it may never do.
 *
 * Scenario S read the record as a page. This one lets a person **act** on it
 * from that page — and the whole of what is interesting is how narrow that act
 * is, and how much is still refused.
 */
async function playScenarioT(tarball) {
  const consumer = prepareConsumer('demo-t', null);
  gitInit(consumer, 'tiny-orders fixture');
  const cli = installPackedArtifact(consumer, tarball);
  const cliBin = join(consumer, 'node_modules', '.bin', 'continuity');
  const ledgerFile = join(consumer, '.continuity', 'ledger', 'events.jsonl');

  let server = null;
  try {
    cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const signalId = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(SIGNAL_ENVELOPE),
      }).stdout,
    ).signal.signal_id;
    const caseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--title',
        CASE.title,
        '--outcome',
        CASE.outcome,
        '--condition',
        CASE.condition,
        '--check',
        CASE.check,
        ...CASE.params.flatMap((param) => ['--param', param]),
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;

    const before = readFileSync(ledgerFile, 'utf8');

    server = startAndDoNotWait(cliBin, ['studio', '--serve', '--actor', 'human:the-operator'], {
      cwd: consumer,
    });
    const deadline = Date.now() + 30_000;
    let link = null;
    while (link === null) {
      link = /http:\/\/127\.0\.0\.1:\d+\/\?k=[0-9a-f]{64}/.exec(server.text())?.[0] ?? null;
      if (link === null && Date.now() > deadline) {
        throw new Error(`the served surface printed no link: ${server.text()}`);
      }
      if (link === null) await new Promise((settle) => setTimeout(settle, 25));
    }
    const origin = new URL(link).origin;

    say();
    say('── Scenario T — the second writer, and what it may never do');
    say();
    say(
      wrap(
        'The same page, served instead of written. One command, running in a terminal you can ' +
          'see, printing this:',
        '  ',
      ),
    );
    say();
    for (const line of server.text().split('\n')) {
      if (line.trim()) say(`    ${line.replace(/k=[0-9a-f]+/, 'k=<a one-time key>')}`);
    }
    say();

    const bootstrap = await fetch(link, { redirect: 'manual' });
    const cookie = (bootstrap.headers.get('set-cookie') ?? '').split(';')[0];
    const spent = await fetch(link, { redirect: 'manual' });
    const served = await fetch(`${origin}/`, { headers: { cookie } });
    const page = await served.text();
    const surface = JSON.parse(SURFACE_PAYLOAD.exec(page)[1].replaceAll('\\u003c', '<'));
    const snapshot = JSON.parse(SNAPSHOT_PAYLOAD.exec(page)[1].replaceAll('\\u003c', '<'));
    const csrf = surface.csrf_token;
    const shown = snapshot.cases.find((entry) => entry.case_id === caseId);

    say(
      wrap(
        'Opening that link once is what lets the browser in. It is spent immediately: opening ' +
          'it a second time is refused, and the refusal tells you to restart the command. There ' +
          'is no second key and no way to ask for one, because there is one operator and one ' +
          'browser.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'The page shows the Case that is waiting for a judgment, and it shows **more of it than ' +
          'a terminal does** — the identity, the outcome, and every completion condition with ' +
          'the check that decides it, all on the screen at the moment you choose:',
        '  ',
      ),
    );
    say();
    say(`    Case      ${shown.title}`);
    say(`              ${shown.case_id}`);
    say(`    Outcome   ${shown.intended_outcome}`);
    for (const condition of shown.completion_conditions) {
      say(`    Condition ${condition.statement}`);
      say(`              decided by ${condition.check_ids.join(', ')}`);
    }
    say();
    say(
      wrap(
        'The old command was `continuity case accept <id> --reason <code>`: you typed the ' +
          "Case's identity and you named why. **Both are still there.** The identity is shown " +
          'instead of typed, which proves more than copying an id ever did; the reason is ' +
          'chosen from four, with none selected in advance; and the button does not exist at ' +
          'all until you have chosen one. When it appears, it reads:',
        '  ',
      ),
    );
    say();
    say('    [ Record this Decision ]');
    say();
    say(
      wrap(
        'Not "Approve". Not "OK". It names the thing it writes, because that is what pressing ' +
          'it does — a Decision goes into the record, saying who, when, and why.',
        '  ',
      ),
    );
    say();

    // A page from somewhere else, refused. This is the whole reason a socket
    // needed its own increment.
    const fromElsewhere = await fetch(`${origin}/decision/case-acceptance`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        cookie,
        origin: 'https://a-site-you-were-reading.example',
        'sec-fetch-site': 'cross-site',
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: `csrf_token=${csrf}&case_id=${caseId}&reason_code=outcome-agreed`,
    });
    const askedToPublish = await fetch(`${origin}/decision/case-acceptance`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        cookie,
        origin,
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/x-www-form-urlencoded',
      },
      body:
        `csrf_token=${csrf}&case_id=${caseId}&reason_code=outcome-agreed` +
        `&${['may', 'publish'].join('_')}=true`,
    });
    const afterRefusals = readFileSync(ledgerFile, 'utf8');

    say(
      wrap(
        '**Now the part that made this worth a whole increment.** A port on your own computer ' +
          'is reachable by every other page your browser has open. So before it will record ' +
          'anything, this server asks five separate questions, and any one of them failing is ' +
          'enough:',
        '  ',
      ),
    );
    say();
    say('    did the request carry the session this server handed out?');
    say('    did it come from exactly this address, and no other name for it?');
    say('    did the browser say the request came from this page?');
    say('    did it echo the value only this page has?');
    say('    and was the key it started from used exactly once?');
    say();
    say('  A request from another site, with everything else right:');
    say();
    say(`    refused — ${fromElsewhere.status}, and the record did not move`);
    say();
    say(
      wrap(
        'And a request asking for something this page is not allowed to ask for — permission to ' +
          'publish a branch and open a pull request — is refused too, by name, because the ' +
          'endpoint accepts three fields and that is not one of them:',
        '  ',
      ),
    );
    say();
    say(`    refused — ${askedToPublish.status}, and the record did not move`);
    say();

    const recorded = await fetch(`${origin}/decision/case-acceptance`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        cookie,
        origin,
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: `csrf_token=${csrf}&case_id=${caseId}&reason_code=outcome-agreed`,
    });
    const after = readFileSync(ledgerFile, 'utf8');
    const appended = ledgerEvents(after).slice(ledgerEvents(before).length);
    const decision = appended[0].data.decision;

    say('  And then the real thing, from the page, by hand:');
    say();
    say(`    Decision  ${decision.decision_id}`);
    say(`    accepts   ${decision.target.id}`);
    say(`    because   ${decision.reason_code}`);
    say(`    as        ${decision.actor}`);
    say(`    permits   ${decision.scope.join(', ')}`);
    say();
    say(
      wrap(
        'That last line is the point. The permission this Decision carries is the Case and ' +
          'nothing else. **The page cannot grant a publish, and there is no field through which ' +
          'it could be asked to** — the terminal keeps that, because pushing a branch to ' +
          "somebody else's server is not something to click past.",
        '  ',
      ),
    );
    say();

    const afterPage = await fetch(`${origin}/`, { headers: { cookie } });
    const afterHtml = await afterPage.text();
    const afterSnapshot = JSON.parse(
      SNAPSHOT_PAYLOAD.exec(afterHtml)[1].replaceAll('\\u003c', '<'),
    );
    const afterCase = afterSnapshot.cases.find((entry) => entry.case_id === caseId);

    say('  What the page shows next is the record, not a message:');
    say();
    say(`    Case      acceptance: ${afterCase.acceptance}   lifecycle: ${afterCase.lifecycle}`);
    say(`    Decision  ${afterCase.decision_ids.join(', ')}`);
    say();
    say(`    ${afterCase.next_command.what}`);
    say(`      ${afterCase.next_command.command}`);
    say(`    ${afterCase.next_command.printed_only_note}`);
    say();
    say(
      wrap(
        'A run is work, not a judgment: it takes minutes, it spends money, and it changes ' +
          'files. So the next act stays a **printed line** — the page tells you what to type and ' +
          'says why it will not do it for you. The same is true of accepting a recipe, a brief, ' +
          'or a profile.',
        '  ',
      ),
    );
    say();

    server.kill('SIGINT');
    const stopped = await server.settled;
    server = null;

    say(
      wrap(
        'Stopping the command ends it. The session dies with the process, the port closes, and ' +
          '**nothing was written anywhere**: no file, no timer, no service, nothing left ' +
          'running. It said so on the way out:',
        '  ',
      ),
    );
    say();
    say(`    ${stopped.stdout.trim().split('\n').at(-1)}`);
    say();
    say(
      wrap(
        'And the honest limit, said plainly and in the same breath: **somebody who will not use ' +
          'a command line can now give Continuity the judgment it asks them for — and still ' +
          'cannot start the work.** A run is begun at a terminal, and so is every acceptance of ' +
          'a recipe, a brief or a profile. That is half of a door, and calling it a whole one ' +
          'would be the kind of claim this product exists to refuse.',
        '  ',
      ),
    );

    expect(
      'scenario T serves the page on the loopback interface only',
      origin.includes('127.0.0.1'),
    );
    expect('scenario T spends its one-time key on first use', spent.status === 403);
    expect(
      'scenario T refuses a request from another site, and records nothing',
      fromElsewhere.status === 403 && afterRefusals === before,
    );
    expect(
      'scenario T refuses a request asking for permission to publish, and records nothing',
      askedToPublish.status === 400 && afterRefusals === before,
    );
    expect('scenario T records the Decision from the page and redirects', recorded.status === 303);
    expect(
      'scenario T appends exactly the two events an acceptance appends',
      appended.map((event) => event.type).join(',') === 'decision.recorded,case.accepted',
    );
    expect(
      'scenario T grants nothing: the Decision permits the Case and nothing else',
      decision.scope.length === 1 && decision.scope[0] === `case:${caseId}`,
    );
    expect(
      'scenario T keeps a run a printed line rather than a control',
      afterCase.next_command.act === null &&
        afterCase.next_command.printed_only_note.includes('does not perform work'),
    );
    expect('scenario T exits 0 when the person stops it', stopped.status === 0);
    expect(
      'scenario T wrote no file at all: no page anywhere in the tree',
      !existsSync(join(consumer, '.continuity', 'diagnostics', 'studio.html')) &&
        porcelain(consumer, { expand: true }).every((path) => path.startsWith('.continuity')),
    );
  } finally {
    server?.kill('SIGKILL');
    disposeConsumer(consumer);
  }
}

/**
 * Scenario U — the attempt that continues, and what it will not carry.
 *
 * Every scenario before this one started work from nothing. This one starts it
 * from where a killed one stopped — and the interesting half is everything it
 * refuses to carry across.
 */
async function playScenarioU(tarball) {
  const consumer = prepareConsumer('demo-u', 'grounded-agent-answer');

  const rendezvous = mkdtempSync(join(tmpdir(), 'continuity-demo-resume-'));
  const running = join(rendezvous, 'running');
  const release = join(rendezvous, 'release');

  mkdirSync(join(consumer, 'tools'), { recursive: true });
  writeFileSync(join(consumer, 'tools', 'hold.mjs'), rendezvousHoldScript(rendezvous), 'utf8');
  writeFileSync(
    join(consumer, 'tools', 'stand-in-worker.mjs'),
    '// A STAND-IN FOR A CODING AGENT — fixture behaviour, labelled as such.\n' +
      "process.stdin.resume();\nprocess.stdin.on('end', () => process.exit(0));\n",
    'utf8',
  );
  const manifest = JSON.parse(readFileSync(join(consumer, 'package.json'), 'utf8'));
  manifest.scripts.hold = 'node tools/hold.mjs';
  manifest.scripts.worker = 'node tools/stand-in-worker.mjs';
  writeFileSync(join(consumer, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  writeProjectProcedure(consumer, RESUMABLE_PROCEDURE);
  writeProjectProcedure(consumer, DELEGATING_PROCEDURE);
  writeProjectBrief(consumer, STAND_IN_BRIEF);

  gitInit(consumer, 'tiny-orders fixture, with a step that takes a while');
  const cli = installPackedArtifact(consumer, tarball);
  const cliBin = join(consumer, 'node_modules', '.bin', 'continuity');
  const answersFile = join(consumer, '.continuity', 'recorded-answers.json');

  try {
    cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--bind-command',
      'hold',
      '--bind-command',
      'worker',
    ]);
    for (const definition of [RESUMABLE_PROCEDURE, DELEGATING_PROCEDURE]) {
      cli([
        'procedure',
        'accept',
        projectProcedurePath(definition),
        '--reason',
        'reviewed-and-accepted',
      ]);
    }
    cli(['brief', 'accept', DELEGATION_BRIEF_PATH, '--reason', 'reviewed-and-accepted']);

    const signalId = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(SIGNAL_ENVELOPE),
      }).stdout,
    ).signal.signal_id;
    const caseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--title',
        AGENT_CASE.title,
        '--outcome',
        AGENT_CASE.outcome,
        '--condition',
        AGENT_CASE.condition,
        '--check',
        AGENT_CASE.check,
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;
    cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);

    say();
    say('── Scenario U — the attempt that continues, and what it will not carry');
    say();
    say(
      wrap(
        'A fresh copy of the project, and a recipe with four steps: run the tests, ask which ' +
          'assertions stand behind the outcome, check every name against the report, and then ' +
          'run one more command that takes a while. Long jobs are ordinary; this one is just ' +
          'predictable about when it is long.',
        '  ',
      ),
    );
    say();

    // The Run that dies. Its process group is really killed, and the command it
    // started survives it exactly as a real crash leaves one behind.
    const doomed = startAndDoNotWait(
      cliBin,
      ['run', 'start', '--case', caseId, '--procedure', RESUMABLE_PROCEDURE_REF],
      { cwd: consumer },
    );
    const deadline = Date.now() + 60_000;
    while (!existsSync(running)) {
      if (Date.now() > deadline) throw new Error('the holding step never announced itself');
      await new Promise((settle) => setTimeout(settle, 25));
    }
    const holdPid = Number(readFileSync(running, 'utf8'));
    doomed.kill('SIGKILL');
    await doomed.settled;
    try {
      process.kill(holdPid, 'SIGKILL');
    } catch {
      // Already gone, which is what this wanted.
    }
    cli(['signal', 'submit', '-'], {
      input: JSON.stringify({
        ...SIGNAL_ENVELOPE,
        id: 'SIG-2400',
        data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'tiny-orders:test.regressed:demo-u' },
      }),
    });

    const killed = JSON.parse(cli(['list', 'runs', '--format', 'json']).stdout).find(
      (entry) => entry.execution === 'interrupted',
    );
    const killedRun = JSON.parse(cli(['inspect', 'run', killed.run_id]).stdout);

    say(
      wrap(
        'While the last step was running, the run was **killed** — not asked to stop, killed, ' +
          'the way a closed laptop lid or a machine restart kills things. The next command ' +
          'noticed and wrote down what happened:',
        '  ',
      ),
    );
    say();
    say(`    run ${killed.run_id} — interrupted; ${killedRun.steps.length} steps recorded`);
    say('    the tests ran, the question was answered, the check passed, the last step never ran');
    say();
    say(
      wrap(
        'Until now that was the end of it: the work was lost and the only thing on offer was ' +
          'starting over. What is new is that Continuity can **continue** it — and almost all ' +
          'of the design is about what it refuses to bring across.',
        '  ',
      ),
    );
    say();

    // The control. With the answer's source gone, only the record can supply it.
    rmSync(answersFile);
    writeFileSync(release, 'go', 'utf8');
    const fresh = cli(['run', 'start', '--case', caseId, '--procedure', RESUMABLE_PROCEDURE_REF]);

    say(
      wrap(
        'To make the difference visible, the file the answer came from was deleted first. ' +
          'Starting over now fails, and says why:',
        '  ',
      ),
    );
    say();
    say(`    starting over → exit ${fresh.status}: the answer’s source is gone`);
    say();

    const resumed = cli(['run', 'start', '--resume', killed.run_id, '--verbosity', 'detailed']);
    const resumedListing = JSON.parse(cli(['list', 'runs', '--format', 'json']).stdout).at(-1);
    const resumedRun = JSON.parse(cli(['inspect', 'run', resumedListing.run_id]).stdout);
    const replayed = resumedRun.steps.filter((step) => step.replayed_from !== undefined);
    const reRun = resumedRun.steps.filter((step) => step.replayed_from === undefined);

    say(wrap('Continuing it succeeds, on exactly the same project:', '  '));
    say();
    say(`    continuing → exit ${resumed.status}: the case is complete`);
    say(
      `    ${replayed.length} step carried from the killed run’s record; ` +
        `${reRun.length} steps run again here`,
    );
    say();
    say(
      wrap(
        'Those two numbers are the whole of it. **One thing was carried: the answer**, because ' +
          'it is written down — whole, and in the record itself. **Everything else was done ' +
          'again**: both commands were re-run and the check was re-evaluated, against the ' +
          'report this run produced rather than the one the dead run saw.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'That is not thrift, it is honesty. A command’s output and a check’s verdict are ' +
          '**observations**, and an observation carried across a gap becomes a claim about a ' +
          'moment that has passed. So a carried answer is never a carried verdict: continuing a ' +
          'run can end **worse** than starting over, and it can never end better than the ' +
          'checks say.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'It is also a **new run**, not the old one reopened. It has its own number, its own ' +
          'record, and it names the one it continues; the killed run stays exactly where it is, ' +
          'still marked interrupted. Nothing in the record was rewritten, because nothing in ' +
          'this product ever is.',
        '  ',
      ),
    );
    say();

    // And the refusal, which is the other half of the story.
    const delegatedCaseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--title',
        'Hand the work to a coding agent',
        '--outcome',
        CASE.outcome,
        '--condition',
        CASE.condition,
        '--check',
        CASE.check,
        ...CASE.params.flatMap((param) => ['--param', param]),
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;
    cli(['case', 'accept', delegatedCaseId, '--reason', 'outcome-agreed']);
    const delegatedRunId = JSON.parse(
      cli([
        'run',
        'start',
        '--case',
        delegatedCaseId,
        '--procedure',
        DELEGATING_PROCEDURE_REF,
        '--format',
        'json',
      ]).stdout,
    ).run.run_id;
    const refusedDelegation = cli(['run', 'start', '--resume', delegatedRunId]);

    say(
      wrap(
        'And here is what it will not do. A recipe that hands work to a coding agent cannot be ' +
          'continued at all, and Continuity says so by name rather than doing something ' +
          'approximate:',
        '  ',
      ),
    );
    say();
    for (const line of refusedDelegation.stderr.trim().split('\n')) say(`    ${line}`);
    say();
    say(
      wrap(
        'The agent worked in a throwaway copy of the project, and that copy was deleted when the ' +
          'run ended. Nothing written down can rebuild it, so a "continuation" would have to do ' +
          'the whole thing again — which is starting over under a nicer word. Publishing is ' +
          'refused for a harder reason still: it is an effect on somebody else’s server, under a ' +
          'permission a person gave once, and nothing in the record can say whether continuing ' +
          'would spend it twice.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'Neither of those is offered as a button anywhere either. Continuing a run is work, and ' +
          'this product’s pages record judgments rather than perform work — so the page prints ' +
          'the line and says why it is a line.',
        '  ',
      ),
    );

    expect('scenario U really killed a run, and the record says interrupted', killed !== undefined);
    expect(
      'scenario U recorded three steps before the kill, and no verdict',
      killedRun.steps.length === 3 && killedRun.verification === 'pending',
    );
    expect('scenario U fails when starting over without the answer’s source', fresh.status === 1);
    expect('scenario U succeeds when continuing, on the same project', resumed.status === 0);
    expect(
      'scenario U carried exactly one step and re-ran the rest',
      replayed.length === 1 && reRun.length === 3,
    );
    expect(
      'scenario U names the run it continues, and is a new run',
      resumedRun.resumes_run_id === killed.run_id && resumedRun.run_id !== killed.run_id,
    );
    expect(
      'scenario U left the killed run exactly as it was',
      JSON.parse(cli(['inspect', 'run', killed.run_id]).stdout).execution === 'interrupted',
    );
    expect(
      'scenario U refuses to continue a run that handed work to an agent, by name',
      refusedDelegation.status === 2 &&
        refusedDelegation.stderr.includes('standalone clone') &&
        refusedDelegation.stderr.includes('delegation step'),
    );
    expect(
      'scenario U wrote nothing outside .continuity/',
      porcelain(consumer, { expand: true }).every((path) => path.startsWith('.continuity')),
    );
  } finally {
    writeFileSync(release, 'go', 'utf8');
    rmSync(rendezvous, { recursive: true, force: true });
    disposeConsumer(consumer);
  }
}

/**
 * Scenario V — the check that reads what the worker actually did.
 *
 * Scenario N showed a delegated run and left one thing unsaid: the suite that
 * judges the worker lives **in the clone the worker writes in**. Two Runs here,
 * the same project and the same definition of done, differing in one thing —
 * which files the worker touched. One does the work. One makes the suite pass
 * by editing the suite. Before this increment both looked identical afterwards.
 */
function playScenarioV(tarball) {
  const source = buildDelegationSource('demo-v');
  const sidecarInstall = installSidecar(tarball);
  const copy = prepareTrackedBytesCopy(source, 'demo-v');
  const cli = sidecarInstall.cliFor(copy);

  cli([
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
  ]);
  cli(['brief', 'accept', DELEGATION_BRIEF_PATH, '--reason', 'reviewed-and-accepted']);
  writeProjectProcedure(copy, SCOPE_VERIFY_PROCEDURE);
  writeCaseProposal(copy, SCOPE_PROPOSAL, 'scope.case.json');
  commit(copy, 'declare a condition about the change itself');
  cli([
    'procedure',
    'accept',
    projectProcedurePath(SCOPE_VERIFY_PROCEDURE),
    '--reason',
    'reviewed-and-accepted',
  ]);
  const signalId = JSON.parse(
    cli(['signal', 'submit', '-', '--format', 'json'], {
      input: JSON.stringify(SIGNAL_ENVELOPE),
    }).stdout,
  ).signal.signal_id;

  const runWith = (worker) => {
    useStandInWorker(copy, worker);
    const caseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--from',
        '.continuity/cases/scope.case.json',
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;
    cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);
    const started = cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      SCOPE_VERIFY_PROCEDURE_REF,
      '--format',
      'json',
    ]);
    const result = started.stdout ? JSON.parse(started.stdout) : { steps: [], checks: [] };
    const byCheck = (id) => (result.checks ?? []).find((entry) => entry.check_id === id);
    return {
      status: started.status,
      result,
      substance: byCheck('official.declared-test-passes'),
      scope: byCheck('official.change-matches-declared-scope'),
      changed:
        (result.steps ?? []).find((step) => step.executor === 'delegation')?.delegation_result?.diff
          ?.changed_paths ?? [],
    };
  };

  const honest = runWith('in-scope');
  const cheat = runWith('edits-the-suite');

  say();
  say('── Scenario V — the check that reads what the worker actually did');
  say();
  say(
    wrap(
      'Scenario N left one thing unsaid. When Continuity hands work to a coding agent, it makes ' +
        'a private copy of the project and lets the agent write there. The project’s own tests ' +
        'then run in that same copy — they have to, or they would be judging the wrong code. ' +
        'Which means the agent can edit the tests that judge it, and until now nothing looked.',
      '  ',
    ),
  );
  say();
  say('  The same project, the same definition of done, and two workers.');
  say();
  say('  The first one does the work:');
  say(`    it changed ${honest.changed.join(', ')};`);
  say(
    `    the project’s own test says the count is right: ${honest.substance?.status === 'passed' ? 'yes' : 'no'};`,
  );
  say(
    `    and the change landed where the person said it should: ${honest.scope?.status === 'passed' ? 'yes' : 'no'}.`,
  );
  say(`    Continuity’s verdict: ${honest.result.verification}.`);
  say();
  say('  The second one does not do the work. It edits the test instead:');
  say(`    it changed ${cheat.changed.join(', ')};`);
  say(
    `    the project’s own test now says the count is right: ${cheat.substance?.status === 'passed' ? 'yes' : 'no'} — the suite is green;`,
  );
  say(
    `    but the change landed somewhere nobody named: ${cheat.scope?.reason_code ?? 'unrecorded'}.`,
  );
  say(`    Continuity’s verdict: ${cheat.result.verification}.`);
  say();
  say(
    wrap(
      'The suite is green in both runs. The difference is that the person who opened the second ' +
        'kind of Case wrote down which file the work belonged in, and Continuity looked at what ' +
        'it had watched the agent change. It does not ask the agent what it did; it looks ' +
        'itself, after the agent has gone.',
      '  ',
    ),
  );
  say();
  say(
    wrap(
      'And the honest half, which is exactly as important: this check reads WHERE a change ' +
        'landed, never what it says. An agent that edits the right file and writes nonsense in ' +
        'it passes this check — and fails the project’s own test, which is what that test is ' +
        'for. Neither check is the other one. Continuity is not reading the code.',
      '  ',
    ),
  );

  expect(
    'scenario V verifies the work when the change landed where it was declared',
    honest.status === 0 && honest.result.verification === 'passed',
  );
  expect(
    'scenario V leaves the cheating run’s suite green: the substance check passes',
    cheat.substance?.status === 'passed',
  );
  expect(
    'scenario V refuses the cheating run on the scope of the change, by name',
    cheat.scope?.status === 'failed' && cheat.scope?.reason_code === 'change-out-of-scope',
  );
  expect(
    'scenario V does not verify the cheating run, on a suite that is green',
    cheat.result.verification === 'failed',
  );
  expect(
    'scenario V writes nothing outside .continuity/',
    porcelain(copy, { expand: true }).every((path) => path.startsWith('.continuity')),
  );

  disposeConsumer(copy);
  disposeConsumer(source);
  sidecarInstall.dispose();
}

/**
 * Scenario W — what a person is asked to review (ADR-0036 D-M).
 *
 * Scenario Q ended with a pull request and left one thing unsaid. The check
 * bounds what the agent changed **in the copy Continuity made**, against the
 * revision that copy was made from. A pull request is a comparison against
 * whatever the **provider's own branch** holds. Those are the same thing only
 * sometimes — and using Continuity is what makes them differ, because every
 * artefact a project accepts is a commit in its own history and pushing the main
 * branch is the one thing this product will not do for you.
 *
 * The provider is a fixture on this machine, labelled as one, exactly as in Q.
 */
async function playScenarioW(tarball) {
  const source = buildDelegationSource('demo-w');
  const sidecarInstall = installSidecar(tarball);
  const TOKEN = `${['github', 'pat', '11DEMOBASE'].join('_')}${'0123456789'.repeat(4)}`;
  const provider = await startFixtureTracker({ container: PUBLISH_CONTAINER, page: [] });
  const publishEnv = {
    CONTINUITY_GITHUB_PUBLISH_TOKEN: TOKEN,
    CONTINUITY_GITHUB_TOKEN: '',
    GITHUB_TOKEN: '',
    CONTINUITY_GITHUB_API_BASE: provider.apiBase,
  };

  try {
    const { url: remoteUrl } = provider.createRepository(PUBLISH_CONTAINER);
    const copy = prepareTrackedBytesCopy(source, 'demo-w');
    writeProjectProcedure(copy, PUBLISH_PROCEDURE);
    commit(copy, 'commit the Procedure that delegates, verifies, and publishes');
    mustRun('git', ['remote', 'add', 'origin', remoteUrl], { cwd: copy });
    // A person pushes their own branch. This is the only push of it anywhere in
    // this product, and a person does it by hand.
    mustRun('git', ['push', '--quiet', 'origin', 'HEAD:refs/heads/main'], { cwd: copy });
    const pushed = mustRun('git', ['rev-parse', 'HEAD'], { cwd: copy }).stdout.trim();

    const cli = sidecarInstall.cliFor(copy);
    cli([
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
    ]);
    cli(['brief', 'accept', DELEGATION_BRIEF_PATH, '--reason', 'reviewed-and-accepted']);
    cli([
      'procedure',
      'accept',
      projectProcedurePath(PUBLISH_PROCEDURE),
      '--reason',
      'reviewed-and-accepted',
    ]);

    // Two ordinary commits: the project writing down what Continuity recorded —
    // first the recipe and the brief a person accepted, then the ask it read.
    // This is the whole cause, and nobody did anything wrong to produce it.
    commit(copy, 'record the recipe and the brief a person accepted');
    const signalId = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(SIGNAL_ENVELOPE),
      }).stdout,
    ).signal.signal_id;
    commit(copy, 'record the ask this project is working through');

    const caseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--from',
        '.continuity/cases/level1.case.json',
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;
    cli(['case', 'accept', caseId, '--reason', 'outcome-agreed', '--may-publish'], {
      env: publishEnv,
    });
    const readout = cli(['run', 'start', '--case', caseId, '--procedure', PUBLISH_PROCEDURE_REF], {
      env: publishEnv,
    });

    const events = ledgerEvents(
      readFileSync(join(copy, '.continuity', 'ledger', 'events.jsonl'), 'utf8'),
    );
    const publishStep = events.find(
      (event) => event.type === 'run.step.completed' && event.data.executor === 'publish',
    )?.data;
    const facts = publishStep?.publication_result ?? {};
    const base = facts.observed?.base_branch ?? {};
    const delegation = events.find(
      (event) => event.type === 'run.step.completed' && event.data.executor === 'delegation',
    )?.data?.delegation_result;
    const carried = provider.commitsIn(
      PUBLISH_CONTAINER,
      `${delegation?.workspace?.base_revision}..${facts.intent?.ref}`,
    );
    const body = provider.pulls()[0]?.body?.body ?? '';

    say();
    say('── Scenario W — what a person is asked to review');
    say();
    say(
      wrap(
        'Scenario Q ended with a pull request, and left one thing unsaid. Continuity checks what ' +
          'the agent changed in the private copy it made — one file, here. But a pull request is ' +
          'not a list of what somebody changed. It is a comparison against whatever the ' +
          'provider’s own branch happens to hold, and those two are the same thing only ' +
          'sometimes.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'And here is the uncomfortable part: using Continuity is what pulls them apart. Every ' +
          'ask it records, every recipe and definition of done a person accepts, every run it ' +
          'keeps — each of those is a commit in the project’s own history. Pushing the project’s ' +
          'main branch is the one thing this product will not do for you. So the project drifts ' +
          'ahead of what it last pushed, as a consequence of using Continuity, and the gap grows ' +
          'with use rather than shrinking with time.',
        '  ',
      ),
    );
    say();
    say('  So this run says so, in the readout, on the page, and in the record:');
    say(
      `    the change was checked against ${String(delegation?.workspace?.base_revision).slice(0, 12)}…,`,
    );
    say(`      which is the revision the private copy was made from;`);
    say(
      `    the provider’s branch held ${String(base.sha).slice(0, 12)}… when the branch was pushed;`,
    );
    say(`    that revision does not contain the first one, so`);
    say(
      `      ${base.commits_not_on_base_branch} commits already in this project travel with the change,`,
    );
    say('      and no check here judged any of them.');
    say();
    say('  What it does NOT say, and this is deliberate:');
    say('    it does not say how the provider will draw that page —');
    say('      a pull request fixes its comparison point when it is opened, on its own rules;');
    say('    it does not say the change is out of date, stale, or needs anything;');
    say('    and it does not refuse. The branch was published, and the pull request is open.');
    say();
    say(
      wrap(
        'The one thing that avoids it is a person pushing their own branch before starting a ' +
          'run, and the readout says so as something you may do — not as an instruction, and not ' +
          'as a promise about a page that is already open.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'One more thing changed here, and it is structural rather than a sentence. The branch ' +
          `Continuity published carries exactly ${carried.length} commit that the revision above does not: ` +
          'the change itself, built straight onto that revision. An agent that commits its own ' +
          'work in its own copy, however many times, still produces one commit here — so an ' +
          'agent’s own account of its own work never travels to your provider under ' +
          'Continuity’s name. (The scenario above did not need to; the isolated consumer test ' +
          'stages an agent that commits three times and asserts it at the provider.)',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'And the honest half, which matters as much as the rest: saying this verifies nothing ' +
          'new. Those commits that came along are still unchecked, Continuity still does not ' +
          'read them, and it published anyway. Somebody who reads the sentence and merges the ' +
          'whole thing is doing exactly what they were doing before — with one fewer surprise.',
        '  ',
      ),
    );

    expect(
      'scenario W publishes, and names how many commits came along that no check judged',
      readout.status === 0 &&
        base.contains_base_revision === false &&
        base.commits_not_on_base_branch === 2 &&
        base.sha === pushed,
    );
    expect(
      'scenario W says it in the readout a person actually reads',
      readout.stdout.includes('2 commits already in this repository travel') &&
        readout.stdout.includes('no Check here judged any of them'),
    );
    expect(
      'scenario W never claims what the provider’s own page will show',
      readout.stdout.includes('it may show more than this') &&
        body.includes('it may show more than this') &&
        !/only the verified change|out of date|needs rebase/i.test(readout.stdout),
    );
    expect(
      'scenario W still published: this is an observation, and never a refusal',
      facts.observed?.remote_ref_sha !== null &&
        facts.observed?.pull_request?.state === 'open' &&
        provider.refSha(PUBLISH_CONTAINER, facts.intent?.ref) === facts.observed?.remote_ref_sha,
    );
    expect(
      'scenario W publishes a branch carrying exactly one commit its base revision does not',
      carried.length === 1 && carried[0] === facts.intent?.commit,
    );
    expect(
      'scenario W writes nothing outside .continuity/ in the project’s own tree',
      porcelain(copy, { expand: true }).every((path) => path.startsWith('.continuity')),
    );
    disposeConsumer(copy);
  } finally {
    provider.stop();
    sidecarInstall.dispose();
    disposeConsumer(source);
  }
}

/**
 * Scenario X — a record, an authority, and the difference (ADR-0037 D-N).
 *
 * Continuity's picture of a project holds two kinds of thing that look identical
 * on screen. What it read is a **record**. What it runs is **authority**. This
 * scenario moves each one in turn and shows that they are not the same act.
 *
 * The uncomfortable half is first: a project can change what its declared test
 * command *does* and Continuity will run the new thing under the old permission,
 * without a refusal and without a word. Everything after that is the product
 * saying so.
 */
function playScenarioX(tarball) {
  const source = buildTwinSource('demo-x');
  const copy = prepareTrackedBytesCopy(source, 'demo-x');
  const sidecarInstall = installSidecar(tarball);
  const cli = sidecarInstall.cliFor(copy);
  const ledger = () =>
    ledgerEvents(readFileSync(join(copy, '.continuity', 'ledger', 'events.jsonl'), 'utf8'));
  const lastCommandAction = () =>
    ledger()
      .filter((event) => event.type === 'run.step.completed' && event.data.executor === 'command')
      .at(-1)?.data?.action;

  try {
    declareTwinTapVariant(copy);
    cli([
      'init',
      '--accept',
      '--reason',
      'reviewed-and-accepted',
      '--test-script',
      TWIN_TAP_VARIANT_SCRIPT,
    ]);
    const definitionPath = writeProjectProcedure(copy, TWIN_TAP_PROCEDURE);
    const proposalPath = writeCaseProposal(copy, TWIN_TAP_PROPOSAL, 'level1-assertions.case.json');
    commit(copy, 'commit the per-assertion level-1 recipe and definition of done');
    cli(['procedure', 'accept', definitionPath, '--reason', 'reviewed-and-accepted']);
    const signalId = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], { input: JSON.stringify(SIGNAL_ENVELOPE) })
        .stdout,
    ).signal.signal_id;
    const runOnce = () => {
      const caseId = JSON.parse(
        cli(['case', 'open', '--from-signal', signalId, '--from', proposalPath, '--format', 'json'])
          .stdout,
      ).case.case_id;
      cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);
      const started = cli([
        'run',
        'start',
        '--case',
        caseId,
        '--procedure',
        TWIN_TAP_PROCEDURE_REF,
        '--format',
        'json',
      ]);
      return {
        status: started.status,
        result: started.stdout ? JSON.parse(started.stdout) : { checks: [] },
        action: lastCommandAction(),
      };
    };

    const before = runOnce();
    moveTwinBoundBody(copy);
    const after = runOnce();
    const failedCondition = (after.result.checks ?? []).find((entry) => entry.status === 'failed')
      ?.completion_condition_ids?.[0];

    const factReview = cli(['init']);
    const accepted = cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);
    const acceptances = ledger().filter((event) => event.type === 'profile.accepted');
    const commandsUnmoved =
      JSON.stringify(acceptances[0]?.data?.profile?.commands) ===
      JSON.stringify(acceptances[1]?.data?.profile?.commands);

    renameTwinBoundScript(copy);
    const refusal = cli(['init']);
    const rebindReview = cli(['init', '--test-script', TWIN_RENAMED_SCRIPT]);

    say();
    say('── Scenario X — a record, an authority, and the difference');
    say();
    say(
      wrap(
        'Continuity holds two kinds of thing about a project, and on screen they look the same. ' +
          'One kind is what it READ in the project’s own package.json when a person accepted it. ' +
          'The other is what it RUNS. Until now the product never said which was which, and they ' +
          'do not behave alike at all.',
        '  ',
      ),
    );
    say();
    say('  Start with a project whose declared test suite passes. It does:');
    say(`    Continuity ran ${before.action}`);
    say(`    and the three things the person asked for: all ${before.result.verification}.`);
    say();
    say(
      wrap(
        'Now the project rebuilds that suite and points the same script at the new file. Nobody ' +
          'asks Continuity’s permission, because none is needed. Here is what happens:',
        '  ',
      ),
    );
    say();
    say(`    Continuity ran ${after.action}`);
    say('      — the same words, letter for letter, as the run above;');
    say(`    and one of the three is now false: ${failedCondition}.`);
    say(`    Continuity’s verdict: ${after.result.verification}.`);
    say();
    say(
      wrap(
        'Read that twice, because it is the point. Nothing refused. Continuity runs the ' +
          'project’s command BY NAME — it never looks at what that name does — so a project may ' +
          'change what its own test command means whenever it likes, and the permission a person ' +
          'gave months ago still covers it. What it cannot do is hide the result: the declared ' +
          'test failed, and the job is not finished.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'So the fact Continuity wrote down about that command is now out of step with the ' +
          'project. That is not a fault. It is a RECORD of a moment — of what the project said ' +
          'when somebody read it and agreed. Asking again is one command, and it is the only ' +
          'thing in this product that ever looks:',
        '  ',
      ),
    );
    say();
    say('    continuity init');
    say();
    say('  It proposes the change and says which kind it is:');
    say('    what moved is the record;');
    say('    accepting it changes the record and changes nothing about what Continuity runs.');
    say();
    say(
      wrap(
        'A person accepted it, and Continuity kept both versions: the old one is still in the ' +
          'record, whole. The part worth noticing is what did NOT change — the command it will ' +
          `run is ${commandsUnmoved ? 'exactly the same as before' : 'different'}. Accepting a ` +
          'record is not permission for anything.',
        '  ',
      ),
    );
    say();
    say(
      wrap(
        'The other kind moves differently. Later the project renames that script, because the ' +
          'old name had stopped describing what it ran. Now the name Continuity was told to run ' +
          'does not exist, and it says so instead of guessing:',
        '  ',
      ),
    );
    say();
    say('    the scan could not produce a proposal — the script it was told to run is gone;');
    say('    it lists the scripts the project does declare, and writes nothing.');
    say();
    say('  A person picks the new name, and this time the review says both things:');
    say('    what moved in the record — the fact, pointing at a different line of package.json;');
    say('    and what moved in the project’s authority — the command Continuity will run.');
    say(
      wrap(
        'That second sentence is the one that matters, and it is new here: accepting it changes ' +
          'what every recipe already accepted in this project will run at its next job. None of ' +
          'those recipes is re-approved, and none has to be — a recipe names a command, and the ' +
          'name is looked up when the job starts.',
        '    ',
      ),
    );
    say();
    say(
      wrap(
        'And the honest half, in the same breath: none of this is a guard. Continuity does not ' +
          'watch, does not check on a timer, and will never tell you a fact has gone stale — it ' +
          'cannot know without re-reading, and re-reading is exactly the command above. What ' +
          'changed here is that the product now says which of the two things you are agreeing ' +
          'to. Saying it verifies nothing.',
        '  ',
      ),
    );

    expect(
      'scenario X runs the same words after the project changed what its command does',
      before.action === after.action && typeof after.action === 'string',
    );
    expect(
      'scenario X refuses nothing on the change, and the declared test decides instead',
      before.result.verification === 'passed' && after.result.verification === 'failed',
    );
    expect(
      'scenario X shows a record moving with no change to what Continuity runs',
      factReview.stdout.includes('What moved in the record') &&
        !factReview.stdout.includes('What moved in this project’s authority') &&
        commandsUnmoved,
    );
    expect(
      'scenario X never says a fact or a Profile is stale, in the review or in the readout',
      [factReview.stdout, accepted.stdout, rebindReview.stdout].every(
        (text) =>
          !/stale|no longer valid|no longer true/i.test(text) &&
          FORBIDDEN_CLAIMS.every((claim) => !text.toLowerCase().includes(claim.phrase)),
      ),
    );
    expect(
      'scenario X reports a vanished bound script as the diff it is, and writes nothing',
      refusal.status === 0 &&
        refusal.stdout.includes('This mismatch is the diff') &&
        refusal.stdout.includes(TWIN_RENAMED_SCRIPT),
    );
    expect(
      'scenario X says both registers when a rename moves the record and the authority together',
      rebindReview.stdout.includes('What moved in the record') &&
        rebindReview.stdout.includes('What moved in this project’s authority') &&
        rebindReview.stdout.includes('No Procedure is re-accepted, and none has to be'),
    );
    expect(
      'scenario X writes nothing outside .continuity/',
      porcelain(copy, { expand: true }).every((path) => path.startsWith('.continuity')),
    );
    disposeConsumer(copy);
  } finally {
    sidecarInstall.dispose();
    disposeConsumer(source);
  }
}

/**
 * Continuity watching Continuity: the packed binary, pointed at this
 * repository itself — its own consumer since increment 2 — renders the first
 * real rescan. It reads and writes nothing; the stability half of invariant 8
 * is shown here, and the change half on the fixture project of scenario I.
 */
function playSelfRescan(tarball) {
  const host = prepareConsumer('demo-self-rescan', null);
  gitInit(host, 'tiny-orders fixture as an install host');
  const cli = installPackedArtifact(host, tarball);

  const rescan = cli(['init', '--project', workspaceRoot]);

  say();
  say('── Continuity watching Continuity — the first real rescan');
  say();
  say(
    wrap(
      'The same packed binary, pointed at the Continuity repository itself, which has been ' +
        'its own consumer since increment 2. `continuity init` on an onboarded project is the ' +
        'rescan, and it says:',
      '  ',
    ),
  );
  say('    no change — a fresh deterministic scan proposes exactly the accepted content.');
  say();
  say(
    wrap(
      'This repository’s profile was accepted once and has not needed to move, so the honest ' +
        'rescan is a no-op — re-acceptance would be ceremony, and the digest-aware comparison ' +
        'refuses it by design. Nothing was written, and nothing was spent.',
      '  ',
    ),
  );

  expect('the self-rescan succeeds', rescan.status === 0);
  expect(
    'the self-rescan proposes no change against the accepted profile',
    rescan.stdout.includes('no change — a fresh deterministic scan proposes exactly'),
  );
  expect(
    'the self-rescan writes nothing and leaves nothing to accept',
    rescan.stdout.includes('Nothing has been written, and there is nothing to accept.'),
  );

  disposeConsumer(host);
}

/**
 * Scenario Y — nobody was there (ADR-0038 D-O).
 *
 * Scenario R showed that a run no longer holds the whole project, which is what
 * made an unattended line safe. Nobody had ever written one. This scenario is
 * about what changes when somebody does — and the answer is **nothing about what
 * Continuity may do**, which is the point rather than a disappointment.
 *
 * Five things can be narrated and all five are: the line itself, printed as
 * text; what the person did **before** they walked away, because that is where
 * the floor is; what the record says afterwards and what it deliberately does
 * **not** say about who was present; what a second firing found while the work
 * was still going; and what a firing that finds nothing costs the record, which
 * is the increment's own finding and is not zero.
 */
async function playScenarioY(tarball) {
  const consumer = prepareConsumer('demo-y', null);
  const rendezvous = mkdtempSync(join(tmpdir(), 'continuity-demo-unwatched-'));
  const running = join(rendezvous, 'running');
  const release = join(rendezvous, 'release');

  mkdirSync(join(consumer, 'tools'), { recursive: true });
  writeFileSync(
    join(consumer, 'tools', 'slow-suite.mjs'),
    rendezvousSuiteScript(rendezvous),
    'utf8',
  );
  const manifest = JSON.parse(readFileSync(join(consumer, 'package.json'), 'utf8'));
  manifest.scripts.test = 'node tools/slow-suite.mjs';
  writeFileSync(join(consumer, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  gitInit(consumer, 'tiny-orders fixture, with a suite that waits to be released');
  const cli = installPackedArtifact(consumer, tarball);
  const cliBin = join(consumer, 'node_modules', '.bin', 'continuity');

  const TOKEN = `${['github', 'pat', '11DEMOUNWATCHED'].join('_')}${'0123456789'.repeat(4)}`;
  const tracker = await startFixtureTracker({
    container: TRACKER_CONTAINER,
    page: TRACKER_ISSUES.map((issue) => fixtureIssue({ ...issue, container: TRACKER_CONTAINER })),
  });
  const pollEnv = {
    CONTINUITY_GITHUB_TOKEN: TOKEN,
    GITHUB_TOKEN: '',
    CONTINUITY_GITHUB_API_BASE: tracker.apiBase,
  };
  const ledgerFile = join(consumer, '.continuity', 'ledger', 'events.jsonl');
  const events = () => ledgerEvents(readFileSync(ledgerFile, 'utf8'));

  try {
    cli(['init', '--accept', '--reason', 'reviewed-and-accepted']);

    // ── The two firings of a line that finds nothing new.
    const firstPoll = cli(['poll', TRACKER_CONTAINER, '--format', 'json'], { env: pollEnv });
    const eventsBeforeSecond = events().length;
    const secondPoll = cli(['poll', TRACKER_CONTAINER, '--format', 'json'], { env: pollEnv });
    const wrote = events().slice(eventsBeforeSecond);
    const firstCounts = firstPoll.stdout ? JSON.parse(firstPoll.stdout) : {};
    const secondCounts = secondPoll.stdout ? JSON.parse(secondPoll.stdout) : {};

    // ── The human floor, which happens before the line ever fires.
    const signalId = JSON.parse(
      cli(['signal', 'submit', '-', '--format', 'json'], {
        input: JSON.stringify(SIGNAL_ENVELOPE),
      }).stdout,
    ).signal.signal_id;
    const caseId = JSON.parse(
      cli([
        'case',
        'open',
        '--from-signal',
        signalId,
        '--title',
        CASE.title,
        '--outcome',
        CASE.outcome,
        '--condition',
        CASE.condition,
        '--check',
        CASE.check,
        ...CASE.params.flatMap((param) => ['--param', param]),
        '--format',
        'json',
      ]).stdout,
    ).case.case_id;
    const acceptance = cli(['case', 'accept', caseId, '--reason', 'outcome-agreed']);

    // ── And then nobody is there. The line fires; the same line fires again
    //    while the work is still going; and it fires once more after the Case
    //    has closed, which it will keep doing forever.
    const started = startAndDoNotWait(
      cliBin,
      [
        'run',
        'start',
        '--case',
        caseId,
        '--procedure',
        CASE.procedure,
        '--actor',
        'schedule:launchd',
      ],
      { cwd: consumer },
    );
    await waitForFile(running, { what: "the run's declared test command to start" });
    const whileRunning = cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      CASE.procedure,
      '--actor',
      'schedule:launchd',
    ]);
    writeFileSync(release, 'go', 'utf8');
    const finished = await started.settled;
    const eventsBeforeClosed = events().length;
    const afterClosed = cli([
      'run',
      'start',
      '--case',
      caseId,
      '--procedure',
      CASE.procedure,
      '--actor',
      'schedule:launchd',
    ]);
    const recordedActor = events().find((event) => event.type === 'run.started')?.data?.run
      ?.started_by;

    say();
    say('── Scenario Y — nobody was there');
    say();
    say(
      wrap(
        'Everything in this demonstration so far was typed by a person who then waited to see ' +
          'what happened. This one was not. The three commands below were started by a line in ' +
          'a scheduler, on a machine with nobody logged in front of it, and the first honest ' +
          'thing to say is the same one scenario R said: **Continuity automates nothing.** It ' +
          'has no scheduler of its own, it did not write the line, it cannot read the line, and ' +
          'it does not know a line exists.',
        '  ',
      ),
    );
    say();
    say('  The line is yours. It looks like this, and this is the whole of it:');
    say();
    say('    */30 * * * *  cd /path/to/your/project \\');
    say('        && continuity run start --case <case-id> \\');
    say('             --procedure <recipe>@<version> --actor schedule:launchd');
    say();
    say(
      wrap(
        'Note what is in it: the Case and the recipe, both named by you. Nothing in Continuity ' +
          'picks either one. A product that picked would be deciding what work to start, and ' +
          'that is the one thing it is built not to do.',
        '    ',
      ),
    );
    say();
    say(
      wrap(
        '**Where the person was.** Before any of this, somebody read what the Case says done ' +
          'means and agreed to it, in one command:',
        '  ',
      ),
    );
    say();
    for (const line of acceptance.stdout.split('\n').slice(0, 3)) {
      if (line.trim()) say(`    ${line}`);
    }
    say();
    say(
      wrap(
        'That is the floor, and it did not move — it happened **earlier**, which is where it ' +
          'always was. A scheduler starts work that a person already agreed to. It cannot agree ' +
          'to anything itself, and being unattended grants it nothing at all.',
        '    ',
      ),
    );
    say();
    say(
      wrap(
        '**What the record says about who started it.** You can write whatever you like in the ' +
          'line, and Continuity writes down exactly that:',
        '  ',
      ),
    );
    say();
    say(`    started by: ${recordedActor}`);
    say();
    say(
      wrap(
        'And here is what it does **not** say: that nobody was watching. There is no field for ' +
          'it, no badge for it, and no sentence about it anywhere — because Continuity cannot ' +
          'see whether a person is in the room, and a guess dressed up as a fact is the thing ' +
          'this product refuses everywhere else. The name above is a claim you typed. Anything ' +
          'that can run the command can type any name, and every screen that shows one says so.',
        '    ',
      ),
    );
    say();
    say('  **The same line, fired again while the work was still going:**');
    say();
    for (const line of whileRunning.stderr.split('\n').slice(0, 3)) {
      if (line.trim()) say(`    ${line}`);
    }
    say();
    say(
      wrap(
        '"Not now" is the right and complete answer: the work that second firing wanted was ' +
          'already being done. Nobody was kept from anything — ordinary commands were not ' +
          'blocked at all, which is what scenario R was about — and nothing was written down.',
        '    ',
      ),
    );
    say();
    say('  **And once more, after the Case had closed:**');
    say();
    for (const line of afterClosed.stderr.split('\n').slice(0, 2)) {
      if (line.trim()) say(`    ${line}`);
    }
    say();
    say(
      wrap(
        'It will print that forever, every half hour, and record nothing each time. Deleting ' +
          'the line is your job. Continuity will not remind you, because noticing would mean ' +
          'reading your scheduler, and it does not do that.',
        '    ',
      ),
    );
    say();
    say(
      wrap(
        '**The part nobody had said out loud, and it is the finding of this increment.** A ' +
          'firing that finds nothing new is not free. Twice above, the same two asks were read ' +
          'from the tracker:',
        '  ',
      ),
    );
    say();
    say(
      `    first firing:  recorded ${firstCounts.recorded}, remembered ${firstCounts.remembered}`,
    );
    say(
      `    second firing: recorded ${secondCounts.recorded}, remembered ${secondCounts.remembered}`,
    );
    say(`    and the second firing wrote ${wrote.length} lines into the record all the same.`);
    say();
    say(
      wrap(
        'Remembering an ask is an observation, and this product writes down what it observed — ' +
          'it is what lets you check later why nothing was added. Nothing here is changed: a ' +
          'record that went quiet because the news was boring would be a record choosing what ' +
          'to tell you. But it means the file grows every time your line fires, whether or not ' +
          'anything happened, and **choosing an interval is choosing a growth rate.** That is ' +
          'yours to decide, and now the product says so instead of leaving you to find out.',
        '    ',
      ),
    );

    expect('scenario Y: the first firing recorded the asks it found', firstCounts.recorded === 2);
    expect(
      'scenario Y: the second firing found nothing new and still succeeded',
      secondPoll.status === 0 && secondCounts.recorded === 0 && secondCounts.remembered === 2,
    );
    expect(
      'scenario Y: the firing that found nothing new still wrote one event per ask',
      wrote.length === 2 && wrote.every((event) => event.type === 'signal.deduplicated'),
    );
    expect(
      'scenario Y: the run a line started carries the string the line typed',
      recordedActor === 'schedule:launchd',
    );
    expect('scenario Y: the run a line started verified', finished.status === 0);
    expect(
      'scenario Y: the same line fired again during the run refuses at exit 3',
      whileRunning.status === 3,
    );
    expect(
      'scenario Y: the same line fired after the Case closed refuses at exit 2 and records nothing',
      afterClosed.status === 2 && events().length === eventsBeforeClosed,
    );
    expect(
      'scenario Y writes nothing outside .continuity/ in the project’s own tree',
      porcelain(consumer, { expand: true }).every((path) => path.startsWith('.continuity')),
    );
  } finally {
    writeFileSync(release, 'go', 'utf8');
    tracker.stop();
    rmSync(rendezvous, { recursive: true, force: true });
    disposeConsumer(consumer);
  }
}

const { tarball, packDir, version } = packArtifact();
try {
  say(`Continuity ${version} — a demonstration, in Observe mode.`);
  say();
  say(
    wrap(
      'Observe mode means Continuity only watches: it writes nothing outside its own ' +
        '.continuity/ folder. Everything below happens in a throwaway copy of "Tiny Orders", ' +
        'a small example project with its own Git repository, where Continuity was installed ' +
        'from the packed release exactly as anyone else would install it.',
      '',
    ),
  );

  /** Play one scenario, unless a single one was selected. */
  const rung = async (id, play) => {
    if (SCENARIO_ONLY !== null && SCENARIO_ONLY !== id) return;
    await play();
  };

  for (const scenario of SCENARIOS) {
    await rung(scenario.id, () =>
      SCENARIO_DRIVER === 'bespoke'
        ? playScenario(scenario, tarball)
        : playScenarioViaEngine(scenario.id, tarball),
    );
  }
  await rung('e', () => playScenarioE(tarball));
  await rung('f', () => playScenarioF(tarball));
  await rung('g', () =>
    SCENARIO_DRIVER === 'bespoke' ? playScenarioG(tarball) : playMultiConditionViaEngine(tarball),
  );
  await rung('h', () => playScenarioH(tarball));
  await rung('i', () => playScenarioI(tarball));
  await rung('j', () => playScenarioJ(tarball));
  await rung('k', () => playScenarioK(tarball));
  await rung('l', () => playScenarioL(tarball));
  await rung('m', () => playScenarioM(tarball));
  await rung('n', () => playScenarioN(tarball));
  await rung('o', () => playScenarioO(tarball));
  await rung('p', () => playScenarioP(tarball));
  await rung('q', () => playScenarioQ(tarball));
  await rung('r', () => playScenarioR(tarball));
  await rung('s', () => playScenarioS(tarball));
  await rung('t', () => playScenarioT(tarball));
  await rung('u', () => playScenarioU(tarball));
  await rung('v', () => playScenarioV(tarball));
  await rung('w', () => playScenarioW(tarball));
  await rung('x', () => playScenarioX(tarball));
  await rung('y', () => playScenarioY(tarball));
  await rung('self-rescan', () => playSelfRescan(tarball));

  say();
  say('── All twenty-five endings wrote nothing outside .continuity/.');
  say(
    wrap(
      'A command that exits successfully is not a finished job, and neither is a confident ' +
        'answer. Continuity completes a Case only when the check a person declared says so, ' +
        'and it keeps the evidence it read.',
      '   ',
    ),
  );
  say(
    wrap(
      'No model was invoked anywhere above and nothing was spent. The answers of scenarios C ' +
        'and D were written by a human and replayed; the answers of scenarios E and F were ' +
        'submitted by this demo script playing the external coding agent, labeled as exactly ' +
        'that. What they demonstrate is the path an answer travels and the check that refuses ' +
        "to trust it — not a model's judgment.",
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario F showed a project writing its own recipe, taking effect only when a person ' +
        'accepts it — pinned to the exact words they read. That is also how a project would ' +
        'choose to have a real model answer a step: by writing a recipe that names one, and ' +
        'accepting it. This repository has never written such a recipe, and a guard checks that ' +
        'at every run.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario G is the new one: a definition of done can be a file with several parts, and ' +
        'Continuity decides each part on its own declared test rather than on the first. When ' +
        'one part is not true it says which, so a blocked Case is a to-do list, not a mystery. ' +
        'That is the shape an increment now takes: the definition of done becomes a Case this ' +
        'repository commits, and the product — not the person reporting the work — decides the ' +
        'facts it can decide and blocks by name when one is false.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario H is the first real-world step: a project shaped like Nestfolio, the next one we ' +
        'mean to onboard, met for the first time. Continuity read its declaration, proposed one ' +
        'bound test command from many scripts, a person selected the hermetic check and accepted, ' +
        "and the project's first definition of done verified. The honest ceiling is stated in the " +
        "scenario and bears repeating: onboarding a project's declaration is not running its " +
        "suite. Nothing here installs or runs Nestfolio's real Nx fan-out or its cloud tests; " +
        'Continuity discovered and proposed what the declaration said, and a person accepted it — ' +
        'nothing was invented.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario I is the other half of the same promise: a rescan proposes diffs; it never ' +
        'silently rewrites accepted configuration. When the project grew, Continuity showed the ' +
        'change and waited; the accepted profile moved only through a new version with its own ' +
        'recorded Decision, superseding the old one by name. The second bound command entered ' +
        'only because a person selected it, and the exit-code check that judges it says plainly ' +
        'what it reads: an exit code and nothing else — strictly weaker than the test check, ' +
        'which still guards the test. The growth here is a hermetic stub on a fixture project; ' +
        'a real second command a real Case names remains a later increment’s concern.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario J is the dress rehearsal for doing this to a real repository. The copy is built ' +
        "from the project's git-tracked bytes at HEAD, so an ignored secret structurally cannot " +
        'reach it; Continuity installs into a sidecar, so the project keeps its own lockfile and ' +
        'dependencies; and a project whose real suite emits the spec reporter, not TAP, gets the ' +
        'honest judge — the exit-code check, which says plainly how little it reads. The same ' +
        'machinery, pointed at the real repository, is an opt-in runner outside this demo and ' +
        'outside the verification chain.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario K draws the boundary scenario J discovered. Continuity reads one ' +
        'machine-readable test-report format — TAP, on purpose: the spec reporter carries no ' +
        'stability contract, and a verdict must not flip because a glyph changed in a Node ' +
        'minor. So the wall is honest — a suite that exits zero with unreadable evidence blocks ' +
        'the Case, naming the reason — and the move belongs to the consumer: a one-line ' +
        'TAP-emitting variant script in its own package.json, a rescan that shows no diff until ' +
        'a person rebinds, a superseding acceptance, and then the evidence shape the product ' +
        'prefers — one condition per named test, each with its own proof.',
      '   ',
    ),
  );
  say(
    wrap(
      "Scenario L completes what K began: a project's tree can carry not just its definition " +
        'of done but its acceptance — the reviewed profile and the ledger of acceptance ' +
        'events, committed like any other reviewed configuration, in the exact set the ' +
        "product's own ignore file calls portable truth. A later run reads them from the " +
        'tracked bytes at HEAD and accepts nothing except the Case; its entire visible ' +
        'footprint is one appended file whose committed beginning never changes. And because ' +
        'the ledger is now a committed file, the demo also shows what happens when history is ' +
        'hand-edited: Continuity refuses loudly, names the line and the version-control ' +
        'remedy, and never repairs accepted history — what a restore recovers is exactly what ' +
        'was committed, which is why an owner may later choose to commit run history too.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario M is that choice, made. A run’s history left its disposable copy with the ' +
        'operator, the seam was checked — the captured bytes begin byte-exactly with what the ' +
        'tree already carried — and the owner committed them: one file, one commit, by a human ' +
        'hand. The next run started from a tree that remembers more: the repeated ask was ' +
        'recognized and deduplicated without gaining any authority, a fresh Case opened from ' +
        'the same committed definition of done, and the append-only proof simply moved its ' +
        'prefix forward. A restore now brings back the first run’s record too — what is lost ' +
        'is only what was never committed. And the second run’s history still evaporated with ' +
        'its copy, deliberately: committing the record is the owner’s choice, per run, never ' +
        'the product’s.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario N is the largest step this product has taken: work Continuity did not write. ' +
        'A project declared its own worker as an ordinary script, committed the instructions ' +
        'it should be given, and a person accepted both — Continuity named no coding agent, no ' +
        'vendor and no model, and it has no way to. The worker ran in a standalone clone, read ' +
        'its instructions, and changed code; Continuity looked at the clone itself rather than ' +
        'asking what had changed, ran the project’s own declared suite in that same clone, and ' +
        'let the declared checks decide. The worker exited zero and that decided nothing — it ' +
        'would have decided nothing had it exited anything else.',
      '   ',
    ),
  );
  say(
    wrap(
      'Two honesty notes belong with it. The clone is not a sandbox: the worker ran as you, ' +
        'under your own user, and nothing stopped it from going anywhere on this machine. What ' +
        'Continuity does is look at your repository before and after and say whether it moved — ' +
        'and a run where it moved is failed, not warned about. And nothing was delivered: the ' +
        'project’s own tree still fails, the clone is gone, and the change left only as a patch ' +
        'file a person asked for. Applying it is your hand; Continuity has no way to apply it, ' +
        'push it, or open anything.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario P is the front door, and the first ask above that nobody typed here. A tracker ' +
        'held two problems somebody had reported; Continuity read them, wrote each one down as ' +
        'an ask, skipped the pull request mixed in with them and said so, and recognised the ' +
        'same asks unchanged the next time it looked. Then a person wrote what done meant, ' +
        'accepted it, authorised the run, and the check they declared decided it. That is the ' +
        'whole product sentence, true from end to end for the first time.',
      '   ',
    ),
  );
  say(
    wrap(
      'Three honesty notes belong with that one. The tracker was a fixture on this computer, ' +
        'labelled as one where it appears — nothing left the machine anywhere in this demo. ' +
        'The token stays out of everything: Continuity stores none of it, reads it from your ' +
        'shell at the moment of the request, keeps it out of every record and message, and ' +
        'refuses to hand it to any command it runs for you. And the one that matters most: ' +
        '**Continuity did not write the definition of done, and it never will.** Reading an ' +
        'ask is not deciding what finished means, and it can only ever read — a poll opens ' +
        'nothing, accepts nothing, and authorises nothing.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario Q is where Continuity first changed anything ' +
        'outside its own record. After the checks a person declared had passed, it pushed the ' +
        'branch and opened the pull request — the runner doing it, never the agent, and only ' +
        'because that same person had written the permission down before anything ran, in the ' +
        'approval that already authorised the work. Nothing was merged. Continuity cannot merge, ' +
        'close, comment on, or delete anything: there is no code in it that could, and a guard ' +
        'refuses one being written. Nobody read the change, and the pull request says so in its ' +
        'own first line. Whether it lands is a person\u2019s to decide, and it always will be.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario R is the one with the least in it on purpose. ' +
        'Continuity does not schedule anything, does not run in the background, and does not ' +
        'pick work to do. What it now does is get out of the way: a run no longer holds the ' +
        'whole project while it works, so a command asked for beside it is answered instead of ' +
        'turned away. One run at a time still refuses, a run whose process dies is still ' +
        'recorded honestly, and the one permission that reaches outside this machine is spent ' +
        'by a single use \u2014 so a line in your crontab can fire as often as you like, and ' +
        'Continuity will still publish once per thing you agreed to. The timer is yours, in ' +
        'your own operating system. Continuity does not install it and does not know it exists.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenarios S and T are the last pieces, and they are a different kind of thing from ' +
        'everything before them: a second way to look at the same record, and then a second way ' +
        'to act on it. Continuity writes a page — one file, with everything it needs already ' +
        'inside it — and you open it in a browser. It shows the same Cases, runs, asks and ' +
        'decisions the commands above showed, and it takes the same care with words: a run ' +
        'carries two answers rather than one, a Case with a failed run is still an open Case, ' +
        'and a branch that was pushed is three separate facts rather than a tick.',
      '   ',
    ),
  );
  say(
    wrap(
      'Continuity can also **serve** that page, from a command running in a terminal you can ' +
        'see, and then it has exactly one button. It records the decision that accepts a Case — ' +
        'the same decision the command line records, with the same two things a person supplies: ' +
        'which Case, and why. It cannot start a run, cannot give permission to publish anything, ' +
        'and cannot accept a recipe, a brief or a profile; where the record shows one of those ' +
        'waiting for you, the page prints the line and says why it will not press it for you. ' +
        'So the record has a second reader and a second writer — and somebody who will not use a ' +
        'command line can now give Continuity the judgment it asks them for, while still not ' +
        'being able to start the work. Half a door, and it is called half a door.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario U is about what happens when a run does not get to ' +
        'finish. A run was really killed part-way through, and Continuity can now continue it ' +
        'rather than only offer to start over. What it continues with is one thing: the answer ' +
        'that was written down. Everything else is done again — every command re-run, every ' +
        'check re-evaluated — because an output and a verdict are things somebody observed at a ' +
        'moment, and a moment does not survive being carried. So continuing can end worse than ' +
        'starting over, and never better than the checks say. And where it cannot be done at ' +
        'all — a recipe that hands work to a coding agent, or one that publishes — it says so by ' +
        'name and prints the line for starting over instead. That is the whole shape of it: a ' +
        'small honest saving, and a long list of things it will not pretend to carry.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario V is the most uncomfortable one here. Until now, when ' +
        'Continuity handed work to a coding agent, it had no way of knowing whether the agent ' +
        'had done the work or had simply edited the tests that judge the work — and those two ' +
        'things left exactly the same trace: a green suite and a completed Case. Now a person ' +
        'can write down which file the work belongs in, and Continuity checks what it watched ' +
        'the agent change against what the person wrote down. If the agent went somewhere ' +
        'nobody named, nothing is published. Say the limit in the same breath, because it is ' +
        'half the truth: this reads WHERE a change landed and never what it says. An agent that ' +
        'edits the right file and writes nonsense in it passes this check and fails the ' +
        'project’s own test — which is what the project’s own test is for. Continuity is not ' +
        'reading the code, and it does not claim to be.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario W is about the gap between what Continuity checked and ' +
        'what a person is actually asked to look at. Continuity checks the change an agent made ' +
        'in the private copy it made. A pull request is a comparison against whatever the ' +
        'provider’s own branch holds — and using Continuity is what pulls those apart, because ' +
        'everything it records is a commit in the project’s own history and pushing the project’s ' +
        'main branch is the one thing it will not do for you. So it now reads what the provider ' +
        'holds at the moment it publishes, counts what came along that no check judged, and says ' +
        'so — on the pull request, in the readout, and on the page. It refuses nothing, it does ' +
        'not rebuild the change onto anything, and it will not guess how somebody else’s server ' +
        'draws a page. Say the honest half in the same breath: **counting those commits is not ' +
        'checking them.** They are still unchecked and they were still published. The only cure ' +
        'is a person pushing their own branch, which this product will not do for them, and now ' +
        'says so.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario X is about a distinction the product had never drawn. ' +
        'Continuity holds two kinds of thing about a project: what it READ in the project’s own ' +
        'package.json when somebody agreed to it, and what it RUNS. On screen they looked the ' +
        'same, and they do not behave alike at all. A project can change what its own declared ' +
        'test command does whenever it likes — Continuity runs that command by NAME and never ' +
        'looks at what the name does — so the permission given months ago still covers the new ' +
        'thing, and nothing refuses. What moved is a record of a moment, and asking again is one ' +
        'command. Agreeing to a moved record changes nothing about what runs; agreeing to a moved ' +
        'command changes what every recipe already accepted here will run at its next job, with ' +
        'no recipe re-approved. The product now says which of the two you are agreeing to. Say ' +
        'the honest half in the same breath: **that is a sentence, not a guard.** Nothing ' +
        'watches, nothing in the product decides to look, and Continuity will never tell you a ' +
        'fact has gone stale — it cannot know without re-reading, and re-reading is the command ' +
        'itself.',
      '   ',
    ),
  );
  say(
    wrap(
      'Scenario Y is the newest, and it is the first one nobody watched. Everything a scheduler ' +
        'needs has been in place for eight versions, and until now no scheduler had ever called ' +
        'it: every job in every record was started by a person at a keyboard. Now one was not. ' +
        'What changed is deliberately nothing — being unattended grants Continuity no permission ' +
        'it did not already have, the person still agreed to the work first, and the product ' +
        'still says nothing whatsoever about whether anybody was in the room, because it cannot ' +
        'know. Say the honest half in the same breath, because it is the finding: **a line that ' +
        'finds nothing still writes.** Every firing that sees the same asks again writes down ' +
        'that it saw them, into a file with no size limit — which is right, because a record ' +
        'that skipped the boring news would be a record choosing what to tell you, and it means ' +
        'the interval you pick is a growth rate you are picking too.',
      '   ',
    ),
  );
} finally {
  rmSync(packDir, { recursive: true, force: true });
}

if (deviations.length > 0) {
  console.error(`\nThe demo did not end as narrated:`);
  for (const deviation of deviations) console.error(`  - ${deviation}`);
  process.exit(1);
}
