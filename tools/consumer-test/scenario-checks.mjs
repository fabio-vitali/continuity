// The consumer ladder's own verdicts over an engine Observation (ADR-0040 D-C).
//
// The engine drives and observes; **this file judges, and only this ladder
// imports it.** The demo has its own verdicts in `tools/demo/scenario-story.mjs`
// and the two share no comparison, no helper that decides anything, and no
// oracle. They share observations and expectation values, which is what lets
// them disagree — and a proof in the ladder demonstrates that they do.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { AGENT_OBJECTIVE, createValidator, workspaceRoot } from '../harness/consumer-harness.mjs';

/** The scenario-specific assertions the rung-1 walk carries, keyed by scenario. */
const ASSERT_RUN = {
  a(result, assert) {
    assert('the declared Check passed', result.checks[0].status === 'passed');
    assert('the Check attached Proof', result.checks[0].proof.length > 0);
    assert(
      'the Proof is content-addressed',
      /^sha256:[0-9a-f]{64}$/.test(result.checks[0].proof[0].digest),
    );
  },
  b(result, assert) {
    assert(
      'the declared Check failed with test-skipped',
      result.checks[0].reason_code === 'test-skipped',
    );
    // The sharpest form of invariant 6: the command succeeded and the Case
    // still did not complete.
    const commandStep = result.steps.find((step) => step.executor === 'command');
    assert('the command step passed', commandStep?.status === 'passed');
    assert('the declared command exited 0', commandStep?.command_result.exit_code === 0);
  },
  c(result, assert) {
    assert('the grounding Check passed', result.checks[0].reason_code === 'check-passed');
    assert(
      'the Run executed a command, an agent step, and a Check, in that order',
      JSON.stringify(result.steps.map((step) => step.executor)) ===
        JSON.stringify(['command', 'inference', 'check']),
    );
  },
  d(result, assert) {
    assert(
      'the grounding Check failed with citation-ungrounded',
      result.checks[0].reason_code === 'citation-ungrounded',
    );
    // The sharpest form of the increment: everything mechanical succeeded and
    // the Case still did not complete.
    const commandStep = result.steps.find((step) => step.executor === 'command');
    const agentStep = result.steps.find((step) => step.executor === 'inference');
    assert('the declared command exited 0', commandStep?.command_result.exit_code === 0);
    assert('the agent step itself passed', agentStep?.status === 'passed');
    assert(
      'the failure names the invented assertion',
      result.checks[0].detail.includes('orders outbox retries a failed dispatch'),
    );
  },
};

/**
 * Everything the consumer ladder asserts about a rung-1 walk. The order is the
 * order it has always been in, because that order is part of what ADR-0040 D-A
 * calls the contract.
 */
export function assertWalkScenario(scenario, observation, check) {
  const { steps } = observation;
  const validate = createValidator(observation.schemasDir);

  const manifestText = JSON.stringify(observation.installedManifest);
  check(
    'the installed manifest contains no `workspace:` specifier',
    !manifestText.includes('workspace:'),
  );
  check(
    'the installed manifest depends on no private package',
    !manifestText.includes('@continuity/'),
    manifestText.includes('@continuity/') ? manifestText : '',
  );
  check(
    'the installed package ships the canonical schemas as a public contract',
    readdirSync(observation.schemasDir).length > 20,
  );

  check('`continuity init` succeeds', steps.proposal.status === 0, steps.proposal.stderr);
  check(
    '`continuity init` proposes a schema-valid Project Profile',
    validate('profile-proposal.schema.json', JSON.parse(steps.proposal.stdout)) === null,
  );
  check('`continuity init` writes nothing', steps.statusAfterInit.length === 0);
  check('`continuity init --accept` succeeds', steps.accepted.status === 0, steps.accepted.stderr);
  check(
    '`continuity signal submit` accepts the envelope',
    steps.submitted.status === 0,
    steps.submitted.stderr,
  );
  check('`continuity case open` succeeds', steps.opened.status === 0, steps.opened.stderr);
  check(
    '`continuity case accept` records the human-floor Decision',
    steps.acceptedCase.status === 0,
  );
  check(
    `\`continuity run start\` exits ${scenario.expected.exit}`,
    steps.started.status === scenario.expected.exit,
    `exited ${steps.started.status}: ${steps.started.stderr}`,
  );
  const runResult = steps.started.json;
  check(
    `the Run's verification is "${scenario.expected.verification}"`,
    runResult.verification === scenario.expected.verification,
  );
  ASSERT_RUN[scenario.id](runResult, check);

  // 5. The Observe boundary, asserted from outside the product.
  const touched = steps.touched;
  check(
    'git status in the consumer lists only .continuity/ paths',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
    touched.join(', '),
  );
  check(
    "the fixture's own working tree is otherwise unchanged after its test command ran",
    touched.every((path) => path.startsWith('.continuity')),
  );

  // 6. Portable state is schema-valid and free of any monorepo path.
  const profile = steps.profile;
  check(
    '.continuity/profile.json satisfies the published schema',
    validate('project-profile.schema.json', profile) === null,
    String(validate('project-profile.schema.json', profile)),
  );

  const ledgerLines = steps.ledger;
  const invalidEvent = ledgerLines
    .map((event) => validate('event-envelope.schema.json', event))
    .find((error) => error !== null);
  check(
    'every ledger event satisfies the published envelope schema',
    !invalidEvent,
    String(invalidEvent),
  );
  check(
    'the ledger records the expected accepted transitions',
    scenario.expected.events.every((type) => ledgerLines.some((event) => event.type === type)),
    ledgerLines.map((event) => event.type).join(', '),
  );
  check(
    'the ledger never records a transition this scenario forbids',
    scenario.expected.forbiddenEvents.every(
      (type) => !ledgerLines.some((event) => event.type === type),
    ),
  );

  // 6b. What an `agent` step recorded, asserted from outside the product.
  if (scenario.expected.citations) {
    const agentStep = runResult.steps.find((step) => step.executor === 'inference');
    check('the Run contains an agent step', Boolean(agentStep));
    check(
      'the agent step names the recorded catalogue entry, so no reader can mistake it for a call',
      agentStep?.execution.model_id === 'recorded.no-model-invoked',
    );
    check(
      'the agent step records the effort and states that policy chose it',
      agentStep?.execution.effort === 'low' && agentStep?.execution.selected_by === 'policy',
    );
    check(
      'the composed context records slices by label and byte count, and no Context Pack',
      agentStep?.execution.composed_context.packs.length === 0 &&
        agentStep?.execution.composed_context.included.every(
          (slice) => typeof slice.label === 'string' && Number.isInteger(slice.bytes),
        ),
    );
    check(
      'the answer is exactly what the committed file recorded',
      JSON.stringify(agentStep?.agent_result.answer.cited_assertions) ===
        JSON.stringify(scenario.expected.citations),
    );
    check(
      'the stored answer is content-addressed evidence',
      agentStep?.agent_result.answer_evidence.kind === 'agent-answer' &&
        /^sha256:[0-9a-f]{64}$/.test(agentStep.agent_result.answer_evidence.digest),
    );
    check(
      'the Check proved itself over both the report and the answer',
      runResult.checks[0].proof.length === 2,
    );
    const recorded = JSON.stringify(agentStep);
    check(
      'the agent step records no prompt, response, or reasoning',
      !/"(prompt|response|raw|raw_response|messages|completion|reasoning|thinking|chain_of_thought)"/.test(
        recorded,
      ),
    );
    const composed = JSON.stringify(agentStep?.execution.composed_context);
    check(
      'the composed context records what was given, never the bytes it contained',
      scenario.expected.citations.every((citation) => !composed.includes(citation)),
    );
    check(
      'the composed context states why no Context Pack was used',
      agentStep?.execution.composed_context.rationale.includes('No Context Pack'),
    );
    check(
      'the recorded objective is the one the versioned Procedure declares',
      agentStep?.execution.composed_context.objective === AGENT_OBJECTIVE,
    );
  }

  const leakingFile = steps.producedFiles.find((file) => file.text.includes(workspaceRoot))?.path;
  check('no produced file contains a monorepo path', !leakingFile, leakingFile ?? '');

  // 7. The structured explanation, through the public surface.
  const inspected = steps.inspected;
  check('`continuity inspect run` succeeds', inspected.status === 0, inspected.stderr);
  const explanation = JSON.parse(inspected.stdout);
  check(
    'the explanation validates against the published run-explanation schema',
    validate('run-explanation.schema.json', explanation) === null,
    String(validate('run-explanation.schema.json', explanation)),
  );
  // The literal moved to 0.7.0 in increment 34 (ADR-0057 D-D) and to 0.8.0 in
  // increment 35 (ADR-0058 D-I); what this pins is unchanged.
  check('the explanation is at schema_version 0.8.0', explanation.schema_version === '0.8.0');
  check(
    'the explanation omits feedback_safety, because no FeedbackGuard exists',
    !('feedback_safety' in explanation),
  );
  check(
    'the explanation reports no diagnostic bundle',
    explanation.diagnostics.bundle_available === false,
  );
  check(
    'the explanation states that verbosity does not change truth',
    explanation.diagnostics.verbosity_changes_truth === false,
  );
  check('the explanation contains no monorepo path', !inspected.stdout.includes(workspaceRoot));

  // 8. A second, fresh process reproduces identical state from the ledger alone.
  check(
    'a second, fresh process reproduces identical state by replay',
    steps.firstList.stdout === steps.secondList.stdout && steps.firstList.status === 0,
  );

  // 9. A fresh clone has no evidence payloads: that is visible, and it never
  //    rewrites the historical Check result.
  const afterClone = steps.afterClone;
  check('inspection still works without retained evidence payloads', afterClone.status === 0);
  const clonedExplanation = JSON.parse(afterClone.stdout);
  const proofs = clonedExplanation.checks.flatMap((entry) => entry.proof);
  check(
    'a missing payload reads as not-retained rather than disappearing',
    proofs.length > 0 && proofs.every((proof) => proof.availability === 'not-retained'),
  );
  check(
    'the recorded Check result is unchanged by the missing payload',
    JSON.stringify(clonedExplanation.checks.map((entry) => entry.status)) ===
      JSON.stringify(explanation.checks.map((entry) => entry.status)),
  );
}

/**
 * The multi-condition rung's verdicts. It proves the fix of increment 6's
 * checkpoint 1 where it matters — that a second condition is genuinely
 * evaluated on its own parameters and not handed the first condition's verdict.
 */
export function assertMultiConditionScenario(scenario, observation, check) {
  const { steps } = observation;
  const proposal = scenario.narration.conditions;

  const opened = steps.opened;
  check(
    '`continuity case open --from` opens a Case from a reviewed file',
    opened.status === 0,
    opened.stderr,
  );
  const openedCase = opened.status === 0 ? opened.json.case : { completion_conditions: [] };
  check(
    'the opened Case carries every completion condition the file declared',
    openedCase.completion_conditions.length === scenario.expected.conditionCount,
  );

  const started = steps.started;
  check(
    'the multi-condition Run blocks, because one condition is false',
    started.status === scenario.expected.exit,
    started.stderr,
  );
  const result = started.stdout ? started.json : { checks: [] };
  check(
    'the Run executed and its verification did not pass',
    result.verification === scenario.expected.verification,
  );

  // The heart of it: one evaluation per condition, each on its own parameters.
  check(
    'each completion condition is evaluated once, never deduplicated to a single Check',
    result.checks.length === scenario.expected.conditionCount,
    `${result.checks.length} check results`,
  );
  check(
    'each Check result is attributed to exactly one completion condition',
    result.checks.every((entry) => entry.completion_condition_ids.length === 1),
  );
  check(
    "each Check read its own condition's parameters, not the first condition's",
    result.checks.every((entry) => {
      const declared = proposal.find(
        (condition) => condition.condition_id === entry.completion_condition_ids[0],
      );
      return entry.params.test_name === declared?.checks[0].params.test_name;
    }),
    JSON.stringify(result.checks.map((entry) => [entry.completion_condition_ids[0], entry.params])),
  );
  const byCondition = Object.fromEntries(
    result.checks.map((entry) => [entry.completion_condition_ids[0], entry]),
  );
  check(
    'the false condition failed on its own skipped test, and the two true ones passed',
    byCondition[scenario.expected.falseCondition]?.status === 'failed' &&
      byCondition[scenario.expected.falseCondition]?.reason_code ===
        scenario.expected.falseConditionReasonCode &&
      scenario.expected.trueConditions.every((id) => byCondition[id]?.status === 'passed'),
    JSON.stringify(
      Object.fromEntries(
        result.checks.map((entry) => [entry.completion_condition_ids[0], entry.status]),
      ),
    ),
  );

  check(
    'the ledger records one check.evaluated per condition',
    steps.ledger.filter((event) => event.type === 'check.evaluated').length ===
      scenario.expected.conditionCount,
  );
  check(
    'the reason names the one false condition, not merely "a check failed"',
    result.summary.includes(scenario.expected.falseCondition),
    result.summary,
  );

  const touched = steps.touched;
  check(
    'git status in the consumer lists only .continuity/ paths',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
    touched.join(', '),
  );
}

/**
 * The proof that the two ladders' verdicts are **not** one oracle (ADR-0040
 * D-C), run over the real Observation scenario `a` just produced rather than
 * over anything hand-authored.
 *
 * A shared oracle cannot disagree with itself. So the proof corrupts one field
 * of a **copy** of the Observation and requires the two ladders to reach
 * different conclusions about it — once in each direction. If either direction
 * stops disagreeing, the ladders have converged and this goes red.
 */
export function assertVerdictIndependence(scenario, observation, check, narrateScenario) {
  /** Run one ladder's verdict block over an Observation and count its failures. */
  const consumerVerdictFailures = (candidate) => {
    let failures = 0;
    assertWalkScenario(scenario, candidate, (_description, condition) => {
      if (!condition) failures += 1;
    });
    return failures;
  };
  const demoVerdictFailures = (candidate) => {
    const deviations = [];
    narrateScenario(scenario, candidate, {
      say: () => {},
      expect: (description, condition) => {
        if (!condition) deviations.push(description);
      },
      wrap: (text) => text,
    });
    return deviations.length;
  };

  /** A shallow copy deep enough to corrupt one observation without touching the original. */
  const copyOf = (source) => ({
    ...source,
    steps: Object.fromEntries(
      Object.entries(source.steps).map(([name, value]) => [
        name,
        Array.isArray(value)
          ? [...value]
          : value && typeof value === 'object'
            ? { ...value }
            : value,
      ]),
    ),
  });

  check(
    'both ladders agree on the untouched observation, so the disagreements below are the mutations',
    consumerVerdictFailures(observation) === 0 && demoVerdictFailures(observation) === 0,
  );

  // Mutation 1 — a fact only the consumer test judges.
  const withoutLedger = copyOf(observation);
  withoutLedger.steps.ledger = withoutLedger.steps.ledger.filter(
    (event) => event.type !== 'run.started',
  );
  const ledgerVerdicts = {
    consumer: consumerVerdictFailures(withoutLedger),
    demo: demoVerdictFailures(withoutLedger),
  };
  check(
    'corrupting the observed ledger fails the consumer verdict and leaves the demo verdict green',
    ledgerVerdicts.consumer > 0 && ledgerVerdicts.demo === 0,
    `consumer ${ledgerVerdicts.consumer}, demo ${ledgerVerdicts.demo}`,
  );

  // Mutation 2 — a fact only the demo judges.
  const withWrongReason = copyOf(observation);
  const restated = JSON.parse(JSON.stringify(withWrongReason.steps.started.json));
  restated.checks[0].reason_code = 'a-reason-code-no-Check-ever-returns';
  withWrongReason.steps.started = { ...withWrongReason.steps.started, json: restated };
  const reasonVerdicts = {
    demo: demoVerdictFailures(withWrongReason),
    consumer: consumerVerdictFailures(withWrongReason),
  };
  check(
    'corrupting the observed reason code fails the demo verdict and leaves the consumer verdict green',
    reasonVerdicts.demo > 0 && reasonVerdicts.consumer === 0,
    `demo ${reasonVerdicts.demo}, consumer ${reasonVerdicts.consumer}`,
  );
}

/**
 * The resident poll (ADR-0057 D-A): the ladder's own verdicts over what the
 * engine observed of a foreground `poll --every` against a real loopback
 * tracker — the exit when a person stops it, the per-firing outcome lines, and
 * a ledger whose whole resident footprint is signal events: recorded once,
 * deduplicated on every later firing.
 */
export function assertResidentPollScenario(scenario, observation, check) {
  const expected = scenario.expected;
  const resident = observation.steps.resident;

  check(
    'the resident poll exits 0 when the person stops it — stopping a schedule is not a failure',
    resident.status === expected.exit,
    `status ${resident.status}, signal ${resident.signal}\n${resident.stderr}`,
  );
  check(
    'it fired at least the declared number of times before it was stopped',
    resident.firingsObserved >= expected.firings,
    resident.stdout,
  );
  check(
    'each firing printed its own outcome line naming exit code 0 — the same exit contract, read off a line',
    (resident.stdout.match(/ended with exit code 0/g) ?? []).length >= expected.firings,
    resident.stdout,
  );
  check(
    'the banner says nothing detaches and nothing is installed',
    resident.stdout.includes('Nothing detaches, nothing is installed'),
    resident.stdout,
  );
  check(
    'each firing rendered the poll readout a single poll prints',
    (resident.stdout.match(/Nothing was opened, accepted, or authorized/g) ?? []).length >=
      expected.firings,
    resident.stdout,
  );
  check(
    'stopping says what a stopped schedule leaves behind: nothing scheduled anywhere',
    resident.stdout.includes('Nothing is scheduled anywhere'),
    resident.stdout,
  );

  // The ledger. The first firing recorded both asks as Signals; every later
  // firing observed the same asks and appended one deduplication note per open
  // ask (increment 30's finding, now driven rather than discovered) — and
  // nothing else at all entered the record while the process was resident.
  const delta = observation.steps.ledgerAfter
    .slice(observation.steps.ledgerBefore.length)
    .map((event) => event.type);
  const expectedDelta = [
    ...expected.firstFiringEvents,
    ...Array.from(
      { length: resident.firingsObserved - 1 },
      () => expected.laterFiringEvents,
    ).flat(),
  ];
  check(
    'the whole resident footprint is signal events: recorded once, observed-again after',
    JSON.stringify(delta) === JSON.stringify(expectedDelta),
    delta.join(', '),
  );

  // Nothing was installed anywhere, by the process or by the scenario: the
  // consumer's tree gained `.continuity/` paths and nothing else.
  const touched = observation.steps.touched;
  check(
    'git status in the consumer lists only .continuity/ paths after the resident run',
    touched.length > 0 && touched.every((path) => path.startsWith('.continuity')),
    touched.join(', '),
  );
}

/**
 * The base a candidate is opened against (ADR-0059): the ladder's own verdicts
 * over what the engine observed of a publishing Run whose base branch nobody
 * put on the provider.
 *
 * What is being judged is a **refusal**, so almost everything worth asserting is
 * an absence: no worker ran, no event was appended, and the provider was neither
 * pushed to nor asked for a pull request. The one presence is the sentence, and
 * what it may not say is judged as carefully as what it must.
 */
export function assertBaseBranchPreflightScenario(scenario, observation, check) {
  const expected = scenario.expected;
  const refused = observation.steps.refused;

  check(
    'a publishing Run whose base branch the provider does not hold refuses at exit 2',
    refused.status === expected.exit,
    `exit ${refused.status}: ${refused.stderr.trim().slice(0, 200)}`,
  );
  check(
    'it says what it observed, why the base is not configurable, and what the person may do',
    expected.refusalNeedles.every((needle) => refused.stderr.includes(needle)),
    refused.stderr.trim(),
  );
  check(
    'and it predicts nothing about what the provider would have answered',
    expected.forbiddenNeedles.every((needle) => !refused.stderr.includes(needle)),
    refused.stderr.trim(),
  );

  const delta = observation.steps.ledgerAfter.slice(observation.steps.ledgerBefore.length);
  check(
    'the ledger did not move across it: a refusal records nothing',
    delta.length === 0,
    delta.map((event) => event.type).join(', '),
  );

  // The provider is the judge of what reached it, exactly as it is everywhere
  // else: no branch, no pull request, and no request of any kind but the read
  // that refused.
  const provider = observation.provider;
  check(
    'the provider holds nothing at all — no branch was pushed and no pull request opened',
    provider.branches(scenario.setup.provider.container).length === 0 &&
      provider.pulls().length === 0,
    provider.branches(scenario.setup.provider.container).join(', '),
  );
  check(
    'and no work was delegated: the level-1 fact the worker would have fixed is untouched',
    readFileSync(join(observation.consumer, 'level-1', 'facts.mjs'), 'utf8').includes('facts: 3'),
  );

  const touched = observation.steps.touched;
  check(
    'the consumer’s tree holds nothing but .continuity/ after the refusal',
    touched.every((path) => path.startsWith('.continuity')),
    touched.join(', '),
  );
}

/**
 * The Procedure a Case's committed proposal names for its first Run (ADR-0060):
 * the ladder's own verdicts over what the packed artifact recorded and derived.
 *
 * Two things are judged, and they are different in kind. The **record** carries
 * an intention a person wrote in a reviewed file, which `inspect case` prints
 * at the version that gained it — that is the half worth having on a project
 * that never opens a page at all (D-K). The **derivation** proposes the first
 * Run whole once the Case is accepted, and stops consulting the intention the
 * moment a Run of the Case has bound a Procedure (D-C).
 */
export function assertIntendedProcedureScenario(scenario, observation, check) {
  const expected = scenario.expected;
  const inspected = observation.steps.inspected.json;

  check(
    'inspect case prints the Procedure the proposal named, at the version that gained it',
    inspected.schema_version === expected.inspectionVersion &&
      inspected.intended_procedure?.procedure_id === expected.intendedProcedure.procedure_id &&
      inspected.intended_procedure?.version === expected.intendedProcedure.version,
    JSON.stringify(inspected.intended_procedure ?? null),
  );

  // Before the acceptance the record proposes the **acceptance**, not a Run:
  // naming a Procedure changes nothing about the human floor.
  const before = observation.steps.beforeAcceptance.json.cases[0];
  check(
    'before the acceptance the record still proposes the acceptance and no Run',
    before.next_command?.act === 'case-acceptance',
    String(before.next_command?.act),
  );
  check(
    'and the Procedure it names is already shown whole, with its own steps',
    before.intended_procedure?.resolves === true &&
      before.intended_procedure?.publishes === false &&
      before.intended_procedure?.steps.length > 0,
    JSON.stringify(before.intended_procedure ?? null),
  );

  const after = observation.steps.afterAcceptance.json.cases[0];
  check(
    'after the acceptance the record proposes the first Run, complete, as an act',
    after.next_command?.complete === true && after.next_command?.act === expected.act,
    `${after.next_command?.act} / complete ${after.next_command?.complete}`,
  );
  check(
    'the line it proposes is bound to exactly the Procedure the proposal named',
    after.next_command?.command.endsWith(`--procedure ${expected.procedureRef}`) &&
      after.next_command?.run_start?.procedure_ref === expected.procedureRef,
    after.next_command?.command,
  );
  check(
    'and its sentence says where the intention came from and what authorises the work',
    expected.noteNeedles.every((needle) => after.next_command?.note.includes(needle)),
    after.next_command?.note,
  );
  check(
    'the intention is never rendered as a pin or as a permission',
    expected.forbiddenNeedles.every(
      (needle) => !JSON.stringify(after.intended_procedure).includes(needle),
    ),
    JSON.stringify(after.intended_procedure),
  );

  // The rule in one sentence: the authored intention proposes the first attempt
  // only until the record has a fact of its own.
  const ran = observation.steps.afterRun.json.cases[0];
  check(
    'once a Run has bound a Procedure, the record stops consulting the intention',
    ran.lifecycle === 'completed' && ran.next_command === null,
    `${ran.lifecycle} / ${JSON.stringify(ran.next_command)}`,
  );
  check(
    'and the intention stays on the record beside it, unrepaired',
    ran.intended_procedure?.id === expected.intendedProcedure.procedure_id &&
      ran.intended_procedure?.version === expected.intendedProcedure.version,
    JSON.stringify(ran.intended_procedure ?? null),
  );

  const touched = observation.steps.touched;
  check(
    'nothing outside .continuity/ was touched, and no page file was written',
    touched.every((path) => path.startsWith('.continuity')) &&
      !touched.some((path) => path.endsWith('studio.html')),
    touched.join(', '),
  );
}

/**
 * **A rescan that refused, on the packed artifact** (ADR-0061 D-6, D-7).
 *
 * The one state a component test cannot reach honestly: a real project, a real
 * multi-script declaration, a real acceptance that **selected** one of those
 * scripts, and then the project's own manifest losing it. Nobody types anything
 * at the second `studio --format json` — the rescan re-applies the selection the
 * acceptance recorded, and the scanner refuses.
 *
 * What is judged here is the **derivation**, not a rendering: the page and the
 * printed document come from one composer, and the packed binary is where that
 * composer is observed as a consumer sees it.
 */
export function assertProfileDriftScenario(scenario, observation, check) {
  const expected = scenario.expected;

  const before = observation.steps.beforeDrift.json;
  check(
    'before the drift the rescan proposes nothing, and there is no refusal to show',
    before.proposals.profile === null && before.proposals.profile_drift === null,
    JSON.stringify({
      profile: before.proposals.profile,
      drift: before.proposals.profile_drift,
    }),
  );

  const dropped = observation.steps.dropped;
  check(
    'the project stopped declaring the script the acceptance bound',
    !dropped.scripts.includes(expected.testScript),
    dropped.scripts.join(', '),
  );

  const after = observation.steps.afterDrift.json;
  const drift = after.proposals.profile_drift;
  check(
    'the deterministic rescan refuses, and the document carries the refusal',
    drift !== null && expected.refusalNeedles.every((needle) => drift.refusal.includes(needle)),
    JSON.stringify(drift?.refusal ?? null),
  );
  check(
    'no Profile proposal is derived from a scan that produced none',
    after.proposals.profile === null,
    JSON.stringify(after.proposals.profile),
  );
  check(
    'the line is a template, it is not an act, and its blank is a binding selection',
    drift?.next_command.command === expected.command &&
      drift?.next_command.complete === false &&
      drift?.next_command.act === null &&
      expected.printedOnlyNeedles.every((needle) =>
        drift?.next_command.printed_only_note?.includes(needle),
      ),
    JSON.stringify(drift?.next_command ?? null),
  );
  check(
    'the drift is counted among the things awaiting a person',
    after.snapshot.awaiting_count === before.snapshot.awaiting_count + 1,
    `${before.snapshot.awaiting_count} → ${after.snapshot.awaiting_count}`,
  );
  check(
    'the document sorts no register and claims nothing about the accepted Profile',
    expected.forbiddenNeedles.every((needle) => !JSON.stringify(drift).includes(needle)),
    JSON.stringify(drift),
  );

  // The accepted document is untouched: this is a **propose** half, and
  // invariant 8's other half says a rescan never silently rewrites it.
  const profile = observation.steps.profile;
  check(
    'the accepted Project Profile still binds exactly what it bound, and nothing rewrote it',
    profile.commands.test.argv.at(-1) === expected.testScript,
    JSON.stringify(profile.commands.test.argv),
  );

  const touched = observation.steps.touched;
  check(
    'reading the page wrote nothing: only the manifest the scenario itself edited is dirty',
    touched.every((path) => path.startsWith('.continuity') || path.endsWith('package.json')),
    touched.join(', '),
  );
}

/**
 * **A Run whose process is gone, at the packed artifact** (ADR-0062 D-4, D-5).
 *
 * The one state a component test cannot reach honestly: a real process group,
 * killed while its declared command held the Run open, leaving `run.started`
 * with no terminal event and a run lock naming a process that no longer exists.
 *
 * What is judged here is what the **page's own document** says about it, read
 * from the packed binary as a consumer sees it — and, just as much, what it does
 * **not** say. The middle reading is the load-bearing one: a read never sweeps,
 * so the state is exactly what it was, and it is what a person would meet on
 * every page load until some command opens a write session.
 */
export function assertKilledRunScenario(scenario, observation, check) {
  const expected = scenario.expected;
  const header = (step) => observation.steps[step].json.snapshot;
  const runsOf = (step) => observation.steps[step].json.runs;

  check(
    'before the Run, nothing held the run lock, and the page says so with its moment',
    header('beforeTheRun').run_lock.state === expected.states.before &&
      header('beforeTheRun').run_lock.holder === null &&
      typeof header('beforeTheRun').run_lock.observed_at === 'string',
    JSON.stringify(header('beforeTheRun').run_lock),
  );

  const killed = observation.steps.killed;
  check(
    'the killed Run left its run lock behind, naming the process that is gone',
    killed.lockPresent && killed.lockStillPresent && Number.isInteger(killed.holder?.pid),
    JSON.stringify(killed),
  );

  const afterKill = header('afterTheKill').run_lock;
  check(
    'the reading that follows finds a holder whose process is not running',
    afterKill.state === expected.states.afterKill && afterKill.holder?.pid === killed.holder?.pid,
    JSON.stringify(afterKill),
  );
  check(
    'and it says what that is, and that reading cannot cure it',
    expected.staleNeedles.every((needle) => `${afterKill.what} ${afterKill.note}`.includes(needle)),
    `${afterKill.what} ${afterKill.note}`,
  );
  check(
    'the observation names no Run, in any of its fields',
    runsOf('afterTheKill').every((run) => !JSON.stringify(afterKill).includes(run.run_id)) &&
      expected.noteNeedles.every((needle) => afterKill.note.includes(needle)),
    JSON.stringify(afterKill),
  );

  const pending = runsOf('afterTheKill').filter((run) => run.execution === 'pending');
  check(
    'the Run is on the record with no ending, which is the state this proves',
    pending.length === 1,
    runsOf('afterTheKill')
      .map((run) => `${run.run_id}:${run.execution}`)
      .join(', '),
  );
  check(
    'the grouping says what that state is and what it is not, and claims nothing about now',
    expected.pendingNeedles.every((needle) =>
      header('afterTheKill').run_grouping.pending_note.includes(needle),
    ),
    header('afterTheKill').run_grouping.pending_note,
  );
  check(
    'no reading of this record says anything about what is happening now',
    [
      observation.steps.beforeTheRun,
      observation.steps.afterTheKill,
      observation.steps.afterTheSweep,
    ]
      .map((step) => JSON.stringify(step.json).toLowerCase())
      .every((document) =>
        expected.forbiddenNeedles.every((needle) => !document.includes(needle.toLowerCase())),
      ),
    expected.forbiddenNeedles.join(', '),
  );

  // The load-bearing middle reading: a read is not a write session.
  const readAgain = header('readAgain').run_lock;
  check(
    'reading the page again changes nothing: the lock is still stale and the Run still has no ending',
    readAgain.state === expected.states.afterKill &&
      readAgain.holder?.pid === killed.holder?.pid &&
      runsOf('readAgain').filter((run) => run.execution === 'pending').length === 1,
    JSON.stringify({ lock: readAgain, pending: runsOf('readAgain').map((run) => run.execution) }),
  );

  // …and one write session cures both, in its prologue, without being asked to.
  const afterSweep = header('afterTheSweep').run_lock;
  check(
    'one bystander write session records the Run interrupted and the dead lock goes with it',
    afterSweep.state === expected.states.afterSweep &&
      afterSweep.holder === null &&
      runsOf('afterTheSweep').every((run) => run.execution !== 'pending'),
    JSON.stringify({ lock: afterSweep, runs: runsOf('afterTheSweep').map((run) => run.execution) }),
  );
  check(
    'the sweep is a recorded transition and never an inference: run.interrupted is in the ledger',
    observation.steps.ledger.filter((event) => event.type === 'run.interrupted').length === 1,
    observation.steps.ledger
      .map((event) => event.type)
      .filter((type) => type.startsWith('run.'))
      .join(', '),
  );

  const touched = observation.steps.touched;
  check(
    'nothing outside .continuity/ was left behind, including what the kill borrowed',
    touched.every((path) => path.startsWith('.continuity')),
    touched.join(', '),
  );
}
