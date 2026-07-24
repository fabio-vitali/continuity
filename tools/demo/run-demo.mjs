#!/usr/bin/env node
// `pnpm demo` — the same isolated ladder the consumer test runs, told in plain
// sentences for someone who will not read code.
//
// It is not a mock-up: every line below reports something the installed
// `continuity` binary actually did, in throwaway copies of the example fixtures
// (Tiny Orders, and one shaped like Nestfolio's real declaration for scenario
// H). If any scenario ends differently from the story, the demo exits non-zero,
// so it doubles as a smoke check.
import { cpSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import {
  AGENT_CASE,
  AGENT_OBJECTIVE,
  CASE,
  EXTERNAL_AGENT_CASE,
  MULTI_CASE_PROCEDURE,
  MULTI_CASE_PROPOSAL,
  NESTFOLIO_ONBOARDING_PROCEDURE,
  NESTFOLIO_ONBOARDING_PROPOSAL,
  NESTFOLIO_TEST_SCRIPT,
  PROJECT_AGENT_CASE,
  PROJECT_PROCEDURE,
  PROJECT_PROCEDURE_REF,
  SIGNAL_ENVELOPE,
  TEST_NAME,
  commit,
  disposeConsumer,
  fixtureRoot,
  gitInit,
  installPackedArtifact,
  nestfolioFixtureRoot,
  packArtifact,
  porcelain,
  prepareConsumer,
  run,
  walkTheCase,
  writeCaseProposal,
  writeProjectProcedure,
} from '../harness/consumer-harness.mjs';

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
  const agentStep = result.steps.find((step) => step.executor === 'agent');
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
  say(`  The Case is ${result.outcome}.`);
  say();

  const touched = porcelain(consumer, { expand: true });
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. Tiny Orders itself is untouched.');

  const label = `scenario ${scenario.id}`;
  expect(`${label} ends ${scenario.expectedOutcome}`, result.outcome === scenario.expectedOutcome);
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
    expectedOutcome: 'verified',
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
    expectedOutcome: 'blocked',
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
    expectedOutcome: 'verified',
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
    expectedOutcome: 'blocked',
    expectedExit: 1,
    expectedCheck: 'citation-ungrounded',
    expectedCommandExit: 0,
    overlay: 'invented-agent-answer',
    caseSpec: AGENT_CASE,
    expectedCitations: ['orders outbox dispatches once', 'orders outbox retries a failed dispatch'],
  },
];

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
      const brief = cli(['agent', 'brief', caseId, '--procedure', EXTERNAL_AGENT_CASE.procedure]);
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
  const agentStep = result.steps.find((step) => step.executor === 'agent');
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
  say(`  The Case is ${result.outcome}.`);
  say();
  const touched = porcelain(consumer, { expand: true });
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. Tiny Orders itself is untouched.');

  expect('scenario e ends verified', result.outcome === 'verified');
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
  const agentStep = result.steps.find((step) => step.executor === 'agent');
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
  say(`  The Case is ${result.outcome}.`);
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
  expect('scenario f ends verified', result.outcome === 'verified');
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
  say(`  The Case is ${resultA.outcome}.`);
  say();
  say('  The project un-skips that one test, commits the fix, and asks for the same');
  say('  definition of done to be checked again:');
  say('    all three parts held.');
  say(`  The Case is ${resultB.outcome}.`);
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
    resultA.outcome === 'blocked' &&
      startedA.status === 1 &&
      byConditionA['dispatches']?.status === 'failed' &&
      byConditionA['rejects']?.status === 'passed' &&
      byConditionA['sums']?.status === 'passed',
  );
  expect(
    'scenario g verifies the same definition of done once the fixture is corrected',
    resultB.outcome === 'verified' &&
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
  say(`  test: all three held. The Case is ${result.outcome}.`);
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
      result.outcome === 'verified' &&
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

  for (const scenario of SCENARIOS) playScenario(scenario, tarball);
  playScenarioE(tarball);
  playScenarioF(tarball);
  playScenarioG(tarball);
  playScenarioH(tarball);

  say();
  say('── All eight endings wrote nothing outside .continuity/.');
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
        "suite. Nestfolio's real suite was never installed or run; Continuity discovered and " +
        'proposed what the declaration said, and a person accepted it — nothing was invented.',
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
