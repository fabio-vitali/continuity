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
  SIGNAL_ENVELOPE,
  TEST_NAME,
  disposeConsumer,
  gitInit,
  installPackedArtifact,
  packArtifact,
  porcelain,
  prepareConsumer,
  walkTheCase,
} from '../harness/consumer-harness.mjs';

const say = (line = '') => console.log(line);

const deviations = [];
function expect(description, condition) {
  if (!condition) deviations.push(description);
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

  say();
  say('── All four endings wrote nothing outside .continuity/.');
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
      'No model was invoked anywhere above. The two answers were written by a human and ' +
        'replayed, so what scenarios C and D demonstrate is the path an answer travels and ' +
        "the check that refuses to trust it — not a model's judgment.",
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
