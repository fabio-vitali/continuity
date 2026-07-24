#!/usr/bin/env node
// `pnpm demo` — the same isolated ladder the consumer test runs, told in plain
// sentences for someone who will not read code.
//
// It is not a mock-up: every line below reports something the installed
// `continuity` binary actually did, in a throwaway copy of the Tiny Orders
// example. If either scenario ends differently from the story, the demo exits
// non-zero, so it doubles as a smoke check.
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

import {
  AGENT_CASE,
  AGENT_OBJECTIVE,
  CASE,
  EXTERNAL_AGENT_CASE,
  PROJECT_AGENT_CASE,
  PROJECT_PROCEDURE,
  PROJECT_PROCEDURE_REF,
  SIGNAL_ENVELOPE,
  TEST_NAME,
  disposeConsumer,
  gitInit,
  installPackedArtifact,
  packArtifact,
  porcelain,
  prepareConsumer,
  run,
  walkTheCase,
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

  say();
  say('── All six endings wrote nothing outside .continuity/.');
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
      'Scenario F is the new one: a project may now write its own recipe, and it takes effect ' +
        'only when a person accepts it — pinned to the exact words they read. That is also how ' +
        'a project would choose to have a real model answer a step: by writing a recipe that ' +
        'names one, and accepting it. This repository has never written such a recipe, and a ' +
        'guard checks that at every run.',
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
