// The demo ladder's own narration and verdicts over an engine Observation
// (ADR-0040 D-C).
//
// The engine drives and observes; **this file tells the story and judges, and
// only the demo imports it.** The consumer test has its own verdicts in
// `tools/consumer-test/scenario-checks.mjs`, and the two share no comparison
// and no oracle. They judge different facts on purpose: this ladder judges the
// Check's reason code and the declared command's exit code, the consumer test
// judges the ledger's event types and the Check's status. Neither is a subset
// of the other, and a proof in the consumer ladder shows they disagree under
// mutation.
import { AGENT_OBJECTIVE, SIGNAL_ENVELOPE } from '../harness/consumer-harness.mjs';

/**
 * Tell one rung-1 scenario, and record any deviation from the story. `say`,
 * `expect` and `wrap` belong to the demo and are handed in, so that the
 * verdict-independence proof can run this block with its own reporters.
 */
export function narrateWalkScenario(scenario, observation, { say, expect, wrap }) {
  const { steps } = observation;
  const result = steps.started.json;
  const check = result.checks[0];
  const commandStep = result.steps.find((step) => step.executor === 'command');
  const agentStep = result.steps.find((step) => step.executor === 'inference');
  const testCommand = steps.profile.commands.test.argv.join(' ');
  const caseSpec = scenario.drive.find((step) => step.kind === 'open-case').caseSpec;
  const { difference, tellTheSetup, tellTheCase } = scenario.narration;

  say();
  say(`── Scenario ${scenario.demoId.toUpperCase()} — ${scenario.demoHeadline}`);
  say();
  if (difference) {
    say(wrap(difference, '  '));
    say();
  }

  if (tellTheSetup) {
    say(wrap(`A report arrives — Continuity calls it a Signal:`, '  '));
    say(wrap(`"${SIGNAL_ENVELOPE.data.summary}"`, '    '));
    say('  A Signal asks for attention. It is never allowed to change anything.');
    say(wrap(`A person writes down what "done" means — that is a Case: ${caseSpec.title}.`, '  '));
    say(wrap(`It is proven when: ${caseSpec.condition}`, '  '));
    say('  The person accepts the Case. Nothing runs before a person agrees.');
  } else if (tellTheCase) {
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

  const touched = steps.touched;
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. Tiny Orders itself is untouched.');

  const label = `scenario ${scenario.demoId}`;
  expect(
    `${label} ends with verification ${scenario.expected.verification}`,
    result.verification === scenario.expected.verification,
  );
  expect(
    `${label} exits ${scenario.expected.exit}`,
    steps.started.status === scenario.expected.exit,
  );
  expect(
    `${label} check is ${scenario.expected.checkReasonCode}`,
    check.reason_code === scenario.expected.checkReasonCode,
  );
  expect(
    `${label} declared command exits ${scenario.expected.commandExit}`,
    commandStep.command_result.exit_code === scenario.expected.commandExit,
  );
  expect(
    `${label} writes only .continuity/ paths`,
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );
  if (scenario.expected.citations) {
    expect(
      `${label} replays the recorded answer without invoking a model`,
      agentStep?.execution.model_id === 'recorded.no-model-invoked',
    );
    expect(
      `${label} cites exactly what the committed file recorded`,
      JSON.stringify(agentStep?.agent_result.answer.cited_assertions) ===
        JSON.stringify(scenario.expected.citations),
    );
    expect(
      `${label} records no prompt, response, or reasoning`,
      !/"(prompt|response|raw|raw_response|messages|completion|reasoning|thinking|chain_of_thought)"/.test(
        JSON.stringify(agentStep),
      ),
    );
  }
}

/**
 * Tell the multi-condition scenario: a definition of done that is a file with
 * several parts, one of them not yet true — and then the same file checked
 * again once the project fixes it.
 */
export function narrateMultiConditionScenario(scenario, observation, { say, expect, wrap }) {
  const { steps } = observation;
  const resultA = steps.started.json;
  const resultB = steps.startedB.json;
  const byConditionA = Object.fromEntries(
    resultA.checks.map((check) => [check.completion_condition_ids[0], check]),
  );
  const failed = resultA.checks.find((check) => check.status === 'failed');

  say();
  say(`── Scenario ${scenario.demoId.toUpperCase()} — ${scenario.demoHeadline}`);
  say();
  say(
    wrap(
      'A seventh copy of the project, again with one test left skipped. This time the ' +
        'definition of done is not one line but a file the project commits — three things that ' +
        'must each be true, each naming the test that decides it:',
      '  ',
    ),
  );
  for (const condition of scenario.narration.conditions) {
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
  const touched = steps.touched;
  say(wrap(`git status in the example project reports: ${touched.join(', ')}`, '  '));
  say('  Only .continuity/ was written. Tiny Orders itself is untouched.');

  expect(
    `scenario ${scenario.demoId} evaluates each of the three conditions on its own parameters`,
    resultA.checks.length === scenario.expected.conditionCount &&
      resultA.checks.every(
        (check) =>
          check.completion_condition_ids.length === 1 &&
          check.params.test_name ===
            scenario.narration.conditions.find(
              (condition) => condition.condition_id === check.completion_condition_ids[0],
            )?.checks[0].params.test_name,
      ),
  );
  expect(
    `scenario ${scenario.demoId} blocks the first attempt and names the one false part`,
    resultA.verification === scenario.expected.verification &&
      steps.started.status === scenario.expected.exit &&
      byConditionA[scenario.expected.falseCondition]?.status === 'failed' &&
      scenario.expected.trueConditions.every((id) => byConditionA[id]?.status === 'passed'),
  );
  expect(
    `scenario ${scenario.demoId} verifies the same definition of done once the fixture is corrected`,
    resultB.verification === scenario.expected.secondVerification &&
      steps.startedB.status === scenario.expected.secondExit &&
      resultB.checks.length === scenario.expected.conditionCount &&
      resultB.checks.every((check) => check.status === 'passed'),
  );
  expect(
    `scenario ${scenario.demoId} writes only .continuity/ paths`,
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
  );
}
