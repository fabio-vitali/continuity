import type {
  Case,
  CommandSpec,
  Decision,
  DomainEvent,
  PendingEvent,
  ProcedureDefinition,
} from '@continuity/contracts/runtime';
import { toRecord, validateRecord } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { inferenceBrief, submitAgentAnswer } from './application/agent.js';
import { acceptProjectBrief } from './application/briefs.js';
import { acceptCaseCommand, openCaseCommand, openCaseFromProposal } from './application/cases.js';
import { pollTracker } from './application/tracker.js';
import { acceptProfileProposal, previewProfile, proposeProfile } from './application/onboarding.js';
import { readState } from './application/context.js';
import { requireAcceptedProfile, withReadSession } from './application/read-session.js';
import { assertWorkerRefsBound, TEST_COMMAND_REF } from './application/procedure-plan.js';
import { acceptProjectProcedure } from './application/procedures.js';
import {
  explainRun,
  inspectCase,
  listCases,
  listRuns,
  listSignals,
} from './application/queries.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import { acceptCase, openCase } from './engine.js';
import { PersistenceError, UsageError } from './errors.js';
import type {
  ApplicationPorts,
  CheckEvaluation,
  CheckEvaluationRequest,
  CheckEvaluatorPort,
  CommandOutcome,
  CommandRunnerPort,
  DefinitionSourcePort,
  LedgerPort,
  LedgerReplay,
  ModelInvocationPort,
} from './ports.js';
import { project } from './projection.js';
import { publishGrantSentence, readPublishGrant } from './publication.js';
import {
  AGENT_PROCEDURE,
  BoundsHonouringScanner,
  CountingDefinitions,
  CASE_DECISION,
  CONTEXT,
  countingIds,
  createTestPorts,
  DELEGATION_PROCEDURE,
  EXTERNAL_AGENT_PROCEDURE,
  FailingLedger,
  FakeTelemetry,
  FixedClock,
  GROUNDING_CHECK,
  InMemoryLedger,
  InMemoryProfileStore,
  InMemorySubmissionStore,
  OFFICIAL_PROCEDURE,
  PROPOSAL,
  RecordingLock,
  SIGNAL_ENVELOPE,
  StubBriefSource,
  StubCheckEvaluator,
  StubCommandRunner,
  StubDefinitions,
  StubModelInvocation,
  StubPublication,
  StubScanner,
  StubWorkspace,
  TEST_ENVELOPE,
  UnavailableModelInvocation,
  WORKER_COMMAND,
  type TestPortsOverrides,
} from './test-doubles.js';

const CHECK_ID = 'official.declared-test-passes';
const GROUNDING_CHECK_ID = 'official.citations-are-grounded';
const TEST_NAME = 'orders outbox dispatches once';
const AGENT_OBJECTIVE =
  "Name the assertions in the declared test report that bear on this Case's intended outcome.";

async function acceptedProject(overrides: TestPortsOverrides = {}): Promise<ApplicationPorts> {
  const ports = createTestPorts(overrides);
  const proposal = await proposeProfile(ports);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal,
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

async function walkToAcceptedCase(ports: ApplicationPorts) {
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');

  const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    title: 'Verify the declared outbox test',
    intendedOutcome: 'The declared outbox test passes with Proof.',
    conditionStatement: `The declared test "${TEST_NAME}" passes.`,
    checkId: CHECK_ID,
    checkVersion: '1.0.0',
    params: { test_name: TEST_NAME },
  });
  await acceptCaseCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    reasonCode: 'outcome-agreed',
  });
  return { signal: submitted.signal, case: opened.case };
}

const startOfficialRun = (ports: ApplicationPorts, caseId: string) =>
  startRunCommand(ports, TEST_ENVELOPE, {
    caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  });

describe('the complete path, from Signal to verified Case', () => {
  it('records exactly the accepted transitions, in order', async () => {
    const ports = await acceptedProject();
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);

    expect(result.verification).toBe('passed');
    const events = await ports.ledger.read();
    expect(events.map((event) => event.type)).toEqual([
      'decision.recorded',
      'profile.accepted',
      'signal.captured',
      'case.opened',
      'decision.recorded',
      'case.accepted',
      'run.started',
      'run.step.completed',
      'check.evaluated',
      'run.step.completed',
      'run.completed',
      'case.completed',
    ]);
    expect(events.map((event) => event.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('pins the Procedure and Check definition digests at start', async () => {
    const ports = await acceptedProject();
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);

    expect(result.run.procedureDigest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(result.run.resolvedChecks).toEqual([
      { checkId: CHECK_ID, version: '1.0.0', digest: `sha256:${'2'.repeat(64)}` },
    ]);
  });

  it('exposes the path through the read model', async () => {
    const ports = await acceptedProject();
    const { case: opened } = await walkToAcceptedCase(ports);
    await startOfficialRun(ports, opened.caseId);

    await expect(withReadSession(ports, listSignals)).resolves.toHaveLength(1);
    await expect(withReadSession(ports, listCases)).resolves.toMatchObject([
      { lifecycle: 'completed' },
    ]);
    await expect(withReadSession(ports, listRuns)).resolves.toMatchObject([
      { execution: 'succeeded', verification: 'passed' },
    ]);
    await expect(
      withReadSession(ports, (session) => inspectCase(session, opened.caseId)),
    ).resolves.toMatchObject({
      lifecycle: 'completed',
    });
  });
});

describe('scenario B: the command passes and the Check does not', () => {
  it('leaves the Case open with an inspectable, derived reason', async () => {
    const ports = await acceptedProject({
      // The declared test is skipped, so the suite still exits 0.
      commands: new StubCommandRunner({
        exitCode: 0,
        stdout: `TAP version 13\nok 1 - ${TEST_NAME} # SKIP seeded drift\n1..1\n`,
      }),
      checks: new StubCheckEvaluator({
        status: 'failed',
        reasonCode: 'test-skipped',
        detail: `The declared assertion "${TEST_NAME}" carried a # SKIP directive.`,
      }),
    });
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);

    expect(result.verification).toBe('failed');
    expect(result.steps.find((step) => step.executor === 'command')?.status).toBe('passed');
    expect(result.checkResults[0]).toMatchObject({ status: 'failed', reasonCode: 'test-skipped' });

    // Invariant 5, structural: nothing closed the Case, so it is open, and
    // why it wants attention is derived from the Run (ADR-0024 D-C).
    const cases = await withReadSession(ports, listCases);
    expect(cases[0]).toMatchObject({ acceptance: 'accepted', lifecycle: 'open' });
    await expect(
      withReadSession(ports, (session) => inspectCase(session, opened.caseId)),
    ).resolves.toMatchObject({
      attention: { reasonCode: 'test-skipped' },
    });
    const events = await ports.ledger.read();
    expect(events.at(-1)?.type).toBe('run.completed');
    expect(events.some((event) => event.type === 'case.completed')).toBe(false);
  });
});

describe('a completion condition is verified only by an evaluation that read its own parameters', () => {
  const CHECK = { checkId: CHECK_ID, version: '1.0.0' };

  /**
   * A param-aware evaluator standing in for `official.declared-test-passes`: it
   * reads its own `test_name` against the report, so a result attributed to a
   * condition whose parameters it never read is observable. It records the
   * parameters of every evaluation it is asked to perform.
   */
  class ParamAwareTestCheck implements CheckEvaluatorPort {
    readonly seenParams: Array<Record<string, unknown>> = [];
    async evaluate(request: CheckEvaluationRequest): Promise<CheckEvaluation> {
      this.seenParams.push(request.params);
      const name = String(request.params['test_name'] ?? '');
      const lines = request.report.split('\n');
      const notOk = lines.some((line) => line.startsWith('not ok ') && line.endsWith(`- ${name}`));
      const ok = lines.some((line) => line.startsWith('ok ') && line.endsWith(`- ${name}`));
      if (ok && !notOk) {
        return { status: 'passed', reasonCode: 'check-passed', detail: `"${name}" reported ok.` };
      }
      return {
        status: 'failed',
        reasonCode: notOk ? 'test-failed' : 'test-missing',
        detail: `"${name}" did not pass.`,
      };
    }
  }

  /**
   * `continuity case open` builds only a single-condition Case, so this seeds a
   * two-condition Case straight through the engine — which is exactly the shape
   * checkpoint 2's `case open --from` will make authorable.
   */
  async function openMultiConditionCase(
    ports: ApplicationPorts,
    signalId: string,
    conditions: Case['completionConditions'],
  ): Promise<string> {
    const caseId = 'case-0000000000d2';
    const record: Case = {
      caseId,
      title: 'Two facts must be true, and they carry different parameters',
      intendedOutcome: 'Both declared assertions pass with Proof.',
      acceptance: 'proposed',
      lifecycle: 'open',
      signalIds: [signalId],
      completionConditions: conditions,
      createdAt: CONTEXT.at,
      createdBy: 'human:fabio',
    };
    await ports.ledger.append(
      openCase(project(await ports.ledger.read()), CONTEXT, { case: record }),
    );
    const decision: Decision = {
      ...CASE_DECISION,
      decisionId: 'dec-0000000000d2',
      target: { type: 'case', id: caseId },
      scope: [`case:${caseId}`],
      summary: `Accept Case ${caseId}.`,
    };
    await ports.ledger.append(
      acceptCase(project(await ports.ledger.read()), CONTEXT, { caseId, decision }),
    );
    return caseId;
  }

  const startTwoConditionRun = (ports: ApplicationPorts, caseId: string) =>
    startRunCommand(ports, TEST_ENVELOPE, {
      caseId,
      procedureId: 'official.verify-declared-test',
      procedureVersion: '1.0.0',
    });

  it('evaluates each condition with its own parameters and blocks on the false one', async () => {
    // The report makes alpha true and beta false. The old behaviour evaluated
    // once with alpha's parameters and attributed the pass to both conditions,
    // marking beta verified by an evaluation that never read it.
    const checks = new ParamAwareTestCheck();
    const ports = await acceptedProject({
      checks,
      commands: new StubCommandRunner({
        stdout: 'TAP version 13\nok 1 - alpha passes\nnot ok 2 - beta fails\n1..2\n',
      }),
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const caseId = await openMultiConditionCase(ports, submitted.signal.signalId, [
      {
        conditionId: 'alpha',
        statement: 'The alpha assertion passes.',
        checks: [{ ...CHECK, params: { test_name: 'alpha passes' } }],
      },
      {
        conditionId: 'beta',
        statement: 'The beta assertion passes.',
        checks: [{ ...CHECK, params: { test_name: 'beta fails' } }],
      },
    ]);

    const result = await startTwoConditionRun(ports, caseId);

    expect(result.verification).toBe('failed');

    // One evaluation per condition, each reading that condition's own parameters.
    expect(checks.seenParams).toHaveLength(2);
    expect(checks.seenParams.map((params) => params['test_name']).sort()).toEqual([
      'alpha passes',
      'beta fails',
    ]);

    // One CheckResult per condition, attributed to exactly the one it evaluated,
    // carrying the parameters it read.
    expect(result.checkResults).toHaveLength(2);
    for (const check of result.checkResults) {
      expect(check.completionConditionIds).toHaveLength(1);
      const conditionId = check.completionConditionIds[0];
      const expected = conditionId === 'alpha' ? 'alpha passes' : 'beta fails';
      expect((check.params as { test_name: string }).test_name).toBe(expected);
    }
    expect(result.checkResults.find((c) => c.completionConditionIds[0] === 'alpha')?.status).toBe(
      'passed',
    );
    expect(result.checkResults.find((c) => c.completionConditionIds[0] === 'beta')?.status).toBe(
      'failed',
    );

    // The reason names the false condition by its id — derived from the Run
    // rather than announced by an event the engine no longer writes.
    expect(result.summary).toContain('beta');

    // The check step expands to one recorded step per condition, on a monotonic
    // step index shared with the command step before it.
    expect(result.steps.map((step) => step.stepIndex)).toEqual([1, 2, 3]);
    expect(result.steps.filter((step) => step.executor === 'check')).toHaveLength(2);
  });

  it('completes when both conditions pass, each verified by its own evaluation', async () => {
    const checks = new ParamAwareTestCheck();
    const ports = await acceptedProject({
      checks,
      commands: new StubCommandRunner({
        stdout: 'TAP version 13\nok 1 - alpha passes\nok 2 - beta passes\n1..2\n',
      }),
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const caseId = await openMultiConditionCase(ports, submitted.signal.signalId, [
      {
        conditionId: 'alpha',
        statement: 'The alpha assertion passes.',
        checks: [{ ...CHECK, params: { test_name: 'alpha passes' } }],
      },
      {
        conditionId: 'beta',
        statement: 'The beta assertion passes.',
        checks: [{ ...CHECK, params: { test_name: 'beta passes' } }],
      },
    ]);

    const result = await startTwoConditionRun(ports, caseId);

    expect(result.verification).toBe('passed');
    expect(result.checkResults).toHaveLength(2);
    expect(
      result.checkResults.every(
        (c) => c.completionConditionIds.length === 1 && c.status === 'passed',
      ),
    ).toBe(true);
    const events = await ports.ledger.read();
    const completed = events.find((event) => event.type === 'case.completed');
    expect(completed).toBeDefined();
    if (completed?.type === 'case.completed') expect(completed.data.verifiedBy).toHaveLength(2);
  });
});

describe('case open --from: a reviewed multi-condition proposal', () => {
  const twoConditionProposal = () => ({
    title: 'The increment is done',
    intended_outcome: 'Two named declared tests pass with Proof.',
    completion_conditions: [
      {
        condition_id: 'alpha',
        statement: 'The alpha test passes.',
        checks: [{ check_id: CHECK_ID, version: '1.0.0', params: { test_name: 'the alpha test' } }],
      },
      {
        condition_id: 'beta',
        statement: 'The beta test passes.',
        checks: [{ check_id: CHECK_ID, version: '1.0.0', params: { test_name: 'the beta test' } }],
      },
    ],
  });

  async function acceptedProjectWithSignal() {
    const ports = await acceptedProject();
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    return { ports, signalId: submitted.signal.signalId };
  }

  it('opens a Case with every completion condition the document declares', async () => {
    const { ports, signalId } = await acceptedProjectWithSignal();
    const opened = await openCaseFromProposal(ports, TEST_ENVELOPE, {
      fromSignalId: signalId,
      document: twoConditionProposal(),
      location: 'increment.case.json',
    });

    expect(opened.alreadyOpen).toBe(false);
    expect(opened.case.title).toBe('The increment is done');
    expect(opened.case.completionConditions.map((condition) => condition.conditionId)).toEqual([
      'alpha',
      'beta',
    ]);
    // Each condition keeps its own parameters — the very thing the run command
    // now evaluates per condition.
    expect(
      opened.case.completionConditions.map((condition) => condition.checks[0]?.params),
    ).toEqual([{ test_name: 'the alpha test' }, { test_name: 'the beta test' }]);

    // It is a real Case in the ledger, opened in stage "proposed".
    const events = await ports.ledger.read();
    const openedEvent = events.find((event) => event.type === 'case.opened');
    expect(openedEvent).toBeDefined();
    if (openedEvent?.type === 'case.opened') {
      expect(openedEvent.data.case.completionConditions).toHaveLength(2);
    }
  });

  it('validates the proposal document and names the file when it is malformed', async () => {
    const { ports, signalId } = await acceptedProjectWithSignal();
    const malformed = {
      title: 'Missing its completion conditions',
      intended_outcome: 'This document omits a required field.',
    };
    await expect(
      openCaseFromProposal(ports, TEST_ENVELOPE, {
        fromSignalId: signalId,
        document: malformed,
        location: 'increment.case.json',
      }),
    ).rejects.toThrow(/increment\.case\.json is not a valid Case proposal/);
  });

  it('rejects parameters a named Check does not accept, before opening anything', async () => {
    const { ports, signalId } = await acceptedProjectWithSignal();
    const proposal = {
      title: 'One condition carries parameters the Check rejects',
      intended_outcome: 'The bad parameters are caught at authoring time.',
      completion_conditions: [
        {
          condition_id: 'bad-params',
          statement: 'The declared test passes.',
          checks: [{ check_id: CHECK_ID, version: '1.0.0', params: { wrong_key: 'x' } }],
        },
      ],
    };
    await expect(
      openCaseFromProposal(ports, TEST_ENVELOPE, {
        fromSignalId: signalId,
        document: proposal,
        location: 'increment.case.json',
      }),
    ).rejects.toThrow(/params for official\.declared-test-passes/);
    // Nothing was opened: the check resolution runs before the write session.
    expect((await ports.ledger.read()).some((event) => event.type === 'case.opened')).toBe(false);
  });

  it('refuses a completion condition naming a Check the product does not ship', async () => {
    const { ports, signalId } = await acceptedProjectWithSignal();
    const proposal = {
      title: 'One condition names a Check that does not exist',
      intended_outcome: 'The unknown Check is refused.',
      completion_conditions: [
        {
          condition_id: 'unknown-check',
          statement: 'A Check the product does not ship decides this.',
          checks: [{ check_id: 'official.does-not-exist', version: '1.0.0', params: {} }],
        },
      ],
    };
    await expect(
      openCaseFromProposal(ports, TEST_ENVELOPE, {
        fromSignalId: signalId,
        document: proposal,
        location: 'increment.case.json',
      }),
    ).rejects.toThrow(/Unknown Check/);
  });

  /**
   * The Procedure a Case's author means its first Run to use (ADR-0060 D-B).
   *
   * The command **copies it and does nothing else with it**: no resolution, no
   * acceptance check, no digest. Opening is authorship, and a Procedure may be
   * accepted after a Case is opened, so the derivation is the gate and the
   * command is not (D-H).
   */
  it('copies an intended Procedure verbatim into case.opened, and nothing else with it', async () => {
    const { ports, signalId } = await acceptedProjectWithSignal();
    const opened = await openCaseFromProposal(ports, TEST_ENVELOPE, {
      fromSignalId: signalId,
      document: {
        ...twoConditionProposal(),
        intended_procedure: { procedure_id: 'project.increment-is-complete', version: '1.2.0' },
      },
      location: 'increment.case.json',
    });

    expect(opened.case.intendedProcedure).toEqual({
      procedureId: 'project.increment-is-complete',
      version: '1.2.0',
    });

    const events = await ports.ledger.read();
    const openedEvent = events.find((event) => event.type === 'case.opened');
    if (openedEvent?.type !== 'case.opened') throw new Error('expected case.opened');
    // `case.opened` has two shapes in the union, and only one of them is
    // writable: the frozen first-epoch shape carries a fused `stage` and
    // nothing writes it any more. Narrowing on that is what lets the
    // assertion below be about the shape this product actually records.
    const openedCase = openedEvent.data.case;
    if ('stage' in openedCase) throw new Error('the frozen first-epoch shape is never written');
    expect(openedCase.intendedProcedure).toEqual({
      procedureId: 'project.increment-is-complete',
      version: '1.2.0',
    });

    // The projection carries the Case record whole, so it holds it too — and
    // `inspect case --format json` prints it at the version that gained it.
    const inspected = await withReadSession(ports, (session) =>
      inspectCase(session, opened.case.caseId),
    );
    expect(inspected.schemaVersion).toBe('0.2.0');
    expect(inspected.intendedProcedure).toEqual({
      procedureId: 'project.increment-is-complete',
      version: '1.2.0',
    });
    expect(validateRecord('case-inspection.schema.json', toRecord(inspected)).valid).toBe(true);
  });

  it('opens a Case whose intended Procedure does not resolve here, and refuses nothing', async () => {
    const { ports, signalId } = await acceptedProjectWithSignal();
    const opened = await openCaseFromProposal(ports, TEST_ENVELOPE, {
      fromSignalId: signalId,
      document: {
        ...twoConditionProposal(),
        intended_procedure: { procedure_id: 'project.not-here-yet', version: '9.9.9' },
      },
      location: 'increment.case.json',
    });

    expect(opened.alreadyOpen).toBe(false);
    expect(opened.case.intendedProcedure).toEqual({
      procedureId: 'project.not-here-yet',
      version: '9.9.9',
    });
  });

  it('leaves the field absent when the proposal names none', async () => {
    const { ports, signalId } = await acceptedProjectWithSignal();
    const opened = await openCaseFromProposal(ports, TEST_ENVELOPE, {
      fromSignalId: signalId,
      document: twoConditionProposal(),
      location: 'increment.case.json',
    });

    expect(opened.case.intendedProcedure).toBeUndefined();
    expect('intendedProcedure' in opened.case).toBe(false);
  });

  /**
   * The flag form does **not** gain it (ADR-0060 cut 3). The intention is
   * authored in a reviewed, committed file or not at all: eight flags on a
   * command line is exactly what the proposal form exists to replace.
   */
  it('is not reachable from the single-condition flag form', async () => {
    const { ports, signalId } = await acceptedProjectWithSignal();
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: signalId,
      title: 'One condition, typed at a terminal',
      intendedOutcome: 'The declared test passes.',
      conditionStatement: 'The declared test passes.',
      checkId: CHECK_ID,
      checkVersion: '1.0.0',
      params: { test_name: 'the alpha test' },
    });

    expect(opened.case.intendedProcedure).toBeUndefined();
  });
});

describe('the first `agent` step', () => {
  /** An accepted project whose Case declares the grounding Check. */
  async function acceptedAgentCase(overrides: TestPortsOverrides = {}) {
    const ports = await acceptedProject({
      definitions: new StubDefinitions(AGENT_PROCEDURE, GROUNDING_CHECK),
      ...overrides,
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      title: 'Name the declared tests that stand behind the outcome',
      intendedOutcome: 'The assertions that stand behind the outcome are named from the report.',
      conditionStatement: 'Every assertion the agent step cited appears verbatim in the report.',
      checkId: GROUNDING_CHECK_ID,
      checkVersion: '1.0.0',
      params: {},
    });
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
    });
    return { ports, caseId: opened.case.caseId };
  }

  const startAgentRun = (ports: ApplicationPorts, caseId: string) =>
    startRunCommand(ports, TEST_ENVELOPE, {
      caseId,
      procedureId: 'official.name-verifying-tests',
      procedureVersion: '1.0.0',
    });

  it('records the model, the effort, and exactly what the step was given', async () => {
    const models = new StubModelInvocation({ citedAssertions: [TEST_NAME] });
    const { ports, caseId } = await acceptedAgentCase({ models });
    const result = await startAgentRun(ports, caseId);

    const step = result.steps.find((entry) => entry.executor === 'inference');
    expect(step?.status).toBe('passed');
    expect(step?.execution).toMatchObject({
      modelId: 'recorded.no-model-invoked',
      effort: 'low',
      // The choice lives in the versioned Procedure; no per-run override exists.
      selectedBy: 'policy',
    });
    expect(step?.agentResult).toMatchObject({
      answerRef: 'cited-assertions',
      answer: { citedAssertions: [TEST_NAME] },
    });
    expect(step?.agentResult?.answerEvidence.kind).toBe('agent-answer');
    expect(step?.action).toContain(AGENT_OBJECTIVE);
  });

  it('gives the step the Case outcome and the assertion names, and nothing else', async () => {
    const models = new StubModelInvocation({ citedAssertions: [TEST_NAME] });
    const { ports, caseId } = await acceptedAgentCase({
      models,
      commands: new StubCommandRunner({
        stdout: `TAP version 13\nok 1 - ${TEST_NAME}\n# at /Users/someone/secret/orders.test.ts\n1..1\n`,
      }),
    });
    await startAgentRun(ports, caseId);

    const request = models.lastRequest;
    expect(request?.objective).toBe(AGENT_OBJECTIVE);
    expect(request?.evidence.map((slice) => slice.type)).toEqual([
      'case-outcome',
      'test-report-assertions',
    ]);
    // The report's diagnostic blocks never leave the Run.
    const given = request?.evidence.map((slice) => slice.text).join('\n') ?? '';
    expect(given).toContain(TEST_NAME);
    expect(given).not.toContain('/Users/someone');
    expect(given).not.toContain('TAP version');
  });

  it('records the composed context by label and byte count, never by content', async () => {
    const { ports, caseId } = await acceptedAgentCase();
    const result = await startAgentRun(ports, caseId);

    const composed = result.steps.find((step) => step.executor === 'inference')?.execution
      ?.composedContext;
    expect(composed?.packs).toEqual([]);
    expect(composed?.scopeAreaIds).toEqual([]);
    expect(composed?.rationale).toContain('No Context Pack exists in this version');
    expect(composed?.included.map((slice) => slice.type)).toEqual([
      'case-outcome',
      'test-report-assertions',
    ]);
    expect(composed?.included.every((slice) => slice.bytes > 0)).toBe(true);
    expect(composed?.estTokens).toBeGreaterThan(0);
    expect(composed?.excluded.map((entry) => entry.label)).toEqual([
      "The declared test report's diagnostic blocks",
      "The project's source files",
    ]);
    // The record names what was composed; it carries none of the bytes.
    expect(JSON.stringify(composed)).not.toContain(TEST_NAME);
  });

  it('rejects an answer that violates the closed shape before anything is recorded', async () => {
    const { ports, caseId } = await acceptedAgentCase({
      models: new StubModelInvocation({
        citedAssertions: [TEST_NAME],
        summary: 'and here is what I concluded',
      }),
    });
    const result = await startAgentRun(ports, caseId);

    expect(result.execution).toBe('failed');
    // The failure names the shape, never the answer.
    expect(result.summary).not.toContain('here is what I concluded');
    const events = await ports.ledger.read();
    expect(events.some((event) => event.type === 'run.failed')).toBe(true);
    expect(
      events.some(
        (event) => event.type === 'run.step.completed' && event.data.executor === 'inference',
      ),
    ).toBe(false);
    expect(events.at(-1)?.type).toBe('run.failed');
  });

  it('fails the Run closed when no answer is available, rather than improvising one', async () => {
    const { ports, caseId } = await acceptedAgentCase({ models: new UnavailableModelInvocation() });
    const result = await startAgentRun(ports, caseId);

    expect(result.execution).toBe('failed');
    const events = await ports.ledger.read();
    const failure = events.find((event) => event.type === 'run.failed');
    expect(failure?.type === 'run.failed' && failure.data.reasonCode).toBe('agent-unavailable');
    expect(events.some((event) => event.type === 'case.completed')).toBe(false);
  });

  it('projects the execution into the unchanged explanation contract', async () => {
    const { ports, caseId } = await acceptedAgentCase();
    const result = await startAgentRun(ports, caseId);

    const explanation = await withReadSession(ports, (session) =>
      explainRun(session, result.run.runId, {
        capturePolicy: 'standard',
        projectRoot: '/tmp/consumer',
      }),
    );
    // The explanation is typed in memory and `snake_case` on the wire; the
    // schema judges the wire form, which is what a consumer receives (ADR-0050).
    const validation = validateRecord('run-explanation.schema.json', toRecord(explanation));
    expect(validation, JSON.stringify(validation)).toMatchObject({ valid: true });

    const agentStep = explanation.steps.find((step) => step.executor === 'inference');
    expect(agentStep?.execution).toMatchObject({
      model: {
        id: 'recorded.no-model-invoked',
        label: 'Recorded answer — no model was invoked',
        costRelative: 0,
      },
      effort: 'low',
      selectedBy: 'policy',
      redaction: { sanitized: true, containsModelReasoning: false },
    });
    // Only system-authored free text is listed. The citations are not: they are
    // quotations from the project's own report, and the grounding Check — not a
    // provenance label — is what guarantees that.
    const authored = agentStep?.execution?.redaction.authoredText ?? [];
    expect(authored.map((entry) => entry.field)).toEqual([
      'justification',
      'composed_context.objective',
      'composed_context.rationale',
      'composed_context.included[0].label',
      'composed_context.included[1].label',
    ]);
    expect(authored.every((entry) => entry.authoredBy === 'system')).toBe(true);
    expect(agentStep?.boundedOutput).toContain(TEST_NAME);
    // The declared answer shape, which no version before 0.6.0 said out loud.
    expect(agentStep?.details).toMatchObject({ kind: 'inference', answerRetained: true });
  });

  it('says a recorded model is unknown rather than inventing one for it', async () => {
    const { ports, caseId } = await acceptedAgentCase();
    const result = await startAgentRun(ports, caseId);

    // The catalog as it is *now* no longer lists the model the Run recorded.
    const emptied = {
      ...ports,
      definitions: new StubDefinitions(AGENT_PROCEDURE, GROUNDING_CHECK, {
        schemaVersion: '0.1.0',
        catalogId: 'official.model-catalog',
        version: '2.0.0',
        models: [
          {
            id: 'recorded.something-else',
            label: 'A different entry',
            costRelative: 0,
            supportedEfforts: ['low'],
          },
        ],
      }),
    };
    const explanation = await withReadSession(emptied, (session) =>
      explainRun(session, result.run.runId, {
        capturePolicy: 'standard',
        projectRoot: '/tmp/consumer',
      }),
    );
    expect(validateRecord('run-explanation.schema.json', toRecord(explanation))).toEqual({
      valid: true,
    });

    const model = explanation.steps.find((step) => step.executor === 'inference')?.execution?.model;
    expect(model?.id).toBe('recorded.no-model-invoked');
    expect(model?.label).toBe("Unknown model (not in this version's catalog)");
  });

  it('hands the grounding Check both the answer and the report, and Proof over both', async () => {
    const checks = new StubCheckEvaluator();
    const { ports, caseId } = await acceptedAgentCase({ checks });
    const result = await startAgentRun(ports, caseId);

    expect(result.verification).toBe('passed');
    expect(checks.lastRequest?.agentAnswer).toEqual({ citedAssertions: [TEST_NAME] });
    expect(checks.lastRequest?.report).toContain('TAP version 13');
    expect(result.checkResults[0]?.proof.map((proof) => proof.kind)).toEqual([
      'command-stdout',
      'agent-answer',
    ]);
  });
});

describe('fail-closed persistence', () => {
  it('refuses the transition and changes no state when the ledger cannot be written', async () => {
    const ports = createTestPorts();
    const failing = {
      ...ports,
      ledger: new FailingLedger(ports.ledger),
      profiles: new InMemoryProfileStore(),
    };
    const proposal = await proposeProfile(failing);

    await expect(
      acceptProfileProposal(failing, TEST_ENVELOPE, {
        proposal,
        reasonCode: 'matches-observed-facts',
      }),
    ).rejects.toThrow(PersistenceError);

    // The reviewed configuration is written only after its Decision is durable.
    await expect(failing.profiles.read()).resolves.toBeNull();
    await expect(failing.ledger.read()).resolves.toEqual([]);
  });
});

/**
 * A process that dies inside a step. Nothing catches it, so the Run is left
 * `pending` in the ledger exactly as a killed process would leave it — which is
 * the state the interruption rule has to judge.
 */
class ThrowingCommandRunner implements CommandRunnerPort {
  async run(): Promise<never> {
    throw new Error('the process died while the declared command was running');
  }
}

/**
 * C3's premise, pinned — the replacement for increment 15's pin of its opposite
 * (ADR-0030 D-F).
 *
 * Increment 15 asserted that the writer lock was held across the **entire** Run,
 * because `recordInterruptedRuns` read a Run left pending as proof that the
 * process which started it was gone, and that inference was sound only while the
 * lock spanned the Run (ADR-0023 D-C). C3 landed in increment 22 with the
 * evidence that makes the correction sound: a **run lock**, the same PID-file
 * mechanism in a second instance, so liveness survives the writer lock's
 * release.
 *
 * This block keeps that block's purpose and its witness machinery, and inverts
 * its polarity. The tripwire now fires in **both** directions: a regression to
 * one long session fails assertions 1 and 2, and a release of the run lock
 * between transitions fails assertion 3.
 */
describe('no long work under the writer lock, and a run lock that carries the Run', () => {
  /** Stamps every append with which locks were held at that moment. */
  class LockWitnessLedger implements LedgerPort {
    readonly appends: {
      type: string;
      lockHeld: boolean;
      runLockHeld: boolean;
      releasesSoFar: number;
    }[] = [];
    constructor(
      private readonly delegate: LedgerPort,
      private readonly lock: RecordingLock,
      private readonly runLock: RecordingLock,
    ) {}
    read(): Promise<DomainEvent[]> {
      return this.delegate.read();
    }
    replay(): Promise<LedgerReplay> {
      return this.delegate.replay();
    }
    async append(events: readonly PendingEvent[]): Promise<DomainEvent[]> {
      for (const event of events) {
        this.appends.push({
          type: event.type,
          lockHeld: this.lock.held,
          runLockHeld: this.runLock.held,
          releasesSoFar: this.lock.released,
        });
      }
      return this.delegate.append(events);
    }
  }

  /**
   * Stamps the moment each step's executor is actually invoked with whether the
   * writer lock was held. This is the assertion increment 15's polarity forbade,
   * and it is the whole of C3 said as a property.
   */
  function witnessExecutors(ports: ApplicationPorts, lock: RecordingLock) {
    const seen: { executor: string; writerLockHeld: boolean }[] = [];
    const note = (executor: string) => seen.push({ executor, writerLockHeld: lock.held });
    const { commands, models, checks, publication, workspace } = ports;
    return {
      seen,
      ports: {
        ...ports,
        commands: {
          run: async (spec, options) => {
            // A delegation step is the same port with a Brief on stdin; the
            // worker is named apart because D-F names it apart.
            note(options?.stdin === undefined ? 'command' : 'worker');
            return commands.run(spec, options);
          },
        },
        models: {
          invoke: async (request) => {
            note('model');
            return models.invoke(request);
          },
        },
        checks: {
          evaluate: async (request) => {
            note('check');
            return checks.evaluate(request);
          },
        },
        // Delegated explicitly rather than spread: these doubles are classes, so
        // their methods live on the prototype and a spread would drop them.
        workspace: {
          create: () => workspace.create(),
          observeSource: () => workspace.observeSource(),
          diff: (space, bytes) => workspace.diff(space, bytes),
          dispose: (space) => workspace.dispose(space),
          assertCaptureTarget: (path) => workspace.assertCaptureTarget(path),
          captureDiff: (path, patch) => workspace.captureDiff(path, patch),
          commitObserved: async (space, message) => {
            note('workspace-commit');
            return workspace.commitObserved(space, message);
          },
          storeCandidate: async (request) => {
            note('workspace-store-candidate');
            return workspace.storeCandidate(request);
          },
          restoreCandidate: (request) => workspace.restoreCandidate(request),
          collectCandidates: (request) => workspace.collectCandidates(request),
        },
        publication: {
          resolveTarget: () => publication.resolveTarget(),
          assertPublishCredential: () => publication.assertPublishCredential(),
          pushCandidate: async (request) => {
            note('publication-push');
            return publication.pushCandidate(request);
          },
          openPullRequest: async (request) => {
            note('publication-pull-request');
            return publication.openPullRequest(request);
          },
          remoteRefSha: async (target, ref) => {
            note('publication-read-back');
            return publication.remoteRefSha(target, ref);
          },
          baseBranchSha: async (target) => {
            note('publication-base-branch');
            return publication.baseBranchSha(target);
          },
          baseBranchRelation: (sha, revision) => publication.baseBranchRelation(sha, revision),
          pullRequestForHead: async (target, ref) => {
            note('publication-pull-request-read');
            return publication.pullRequestForHead(target, ref);
          },
        },
      } satisfies ApplicationPorts,
    };
  }

  /** Everything a publishing Run needs, so the publication port is exercised too. */
  const PUBLISH_PROCEDURE: ProcedureDefinition = {
    ...DELEGATION_PROCEDURE,
    procedureId: 'project.delegate-verify-publish',
    mutating: true,
    steps: [
      ...DELEGATION_PROCEDURE.steps,
      { stepId: 'publish-candidate', title: 'Publish the candidate', executor: 'publish' },
    ],
  };

  async function publishingRun(overrides: TestPortsOverrides = {}) {
    const lock = new RecordingLock(4242);
    const runLock = new RecordingLock(4242);
    const base = createTestPorts({
      lock,
      runLock,
      definitions: new StubDefinitions(PUBLISH_PROCEDURE),
      scanner: new StubScanner({
        ...PROPOSAL,
        commands: { ...PROPOSAL.commands, worker: WORKER_COMMAND },
      }),
      workspace: new StubWorkspace({
        diff: {
          changedPaths: ['src/outbox.ts'],
          filesChanged: 1,
          insertions: 3,
          deletions: 1,
          patch: 'diff --git a/src/outbox.ts b/src/outbox.ts\n',
        },
      }),
      publication: new StubPublication(),
      ...overrides,
    });
    return { lock, runLock, base };
  }

  it('never holds the writer lock while a step executes', async () => {
    const { lock, runLock, base } = await publishingRun();
    const witness = witnessExecutors(base, lock);
    const ports = witness.ports;

    const proposal = await proposeProfile(ports);
    await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal,
      reasonCode: 'matches-observed-facts',
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      title: 'Verify the declared outbox test',
      intendedOutcome: 'The declared outbox test passes with Proof.',
      conditionStatement: `The declared test "${TEST_NAME}" passes.`,
      checkId: CHECK_ID,
      checkVersion: '1.0.0',
      params: { test_name: TEST_NAME },
    });
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
      mayPublish: true,
    });

    const result = await startRunCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      procedureId: PUBLISH_PROCEDURE.procedureId,
      procedureVersion: PUBLISH_PROCEDURE.version,
    });
    expect(result.verification).toBe('passed');

    // Every executor D-F names ran, and not one of them ran under the lock.
    const executors = new Set(witness.seen.map((entry) => entry.executor));
    for (const expected of ['worker', 'command', 'check', 'publication-push']) {
      expect(executors.has(expected), `${expected} never ran`).toBe(true);
    }
    expect(witness.seen.filter((entry) => entry.writerLockHeld)).toEqual([]);
    expect(runLock.held).toBe(false);
  });

  it('acquires and releases the writer lock once per transition', async () => {
    const lock = new RecordingLock(4242);
    const runLock = new RecordingLock(4242);
    const witness = new LockWitnessLedger(
      new InMemoryLedger({ ids: countingIds(1000), clock: new FixedClock() }),
      lock,
      runLock,
    );
    const ports = await acceptedProject({ lock, runLock, ledger: witness });
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);
    expect(result.verification).toBe('passed');

    const started = witness.appends.findIndex((append) => append.type === 'run.started');
    const ended = witness.appends.findIndex(
      (append) => append.type === 'run.completed' || append.type === 'run.failed',
    );
    expect(started).toBeGreaterThanOrEqual(0);
    expect(ended).toBeGreaterThan(started);

    // Held at the moment of every append — an append is a transition, and a
    // transition is exactly what the writer lock still protects.
    const acrossTheRun = witness.appends.slice(started, ended + 1);
    expect(acrossTheRun.map((append) => append.lockHeld)).toEqual(acrossTheRun.map(() => true));

    // The inversion. Increment 15 asserted these were equal; C3 asserts the
    // ending transition took place after strictly more releases, one per
    // transition in between.
    const releasesAtStart = witness.appends[started]?.releasesSoFar ?? 0;
    const releasesAtEnd = witness.appends[ended]?.releasesSoFar ?? 0;
    expect(releasesAtEnd).toBeGreaterThan(releasesAtStart);
    const transitionsBetween = new Set(
      witness.appends
        .slice(started, ended)
        .map((append) => append.releasesSoFar)
        // `check.evaluated` and its `run.step.completed` are appended together,
        // as one transition, so they share a release count.
        .map(String),
    ).size;
    expect(releasesAtEnd - releasesAtStart).toBe(transitionsBetween);

    // The Run took the writer lock once per transition, and gave every one back.
    expect(
      lock.operations.filter((entry) => entry === 'acquire:continuity.run.start').length,
    ).toBeGreaterThan(1);
    expect(lock.operations.at(-1)).toBe('release:continuity.run.start');
    expect(lock.released).toBe(lock.acquired);
  });

  it('holds one run lock across the whole Run, acquired once and released last', async () => {
    const lock = new RecordingLock(4242);
    const runLock = new RecordingLock(4242);
    const witness = new LockWitnessLedger(
      new InMemoryLedger({ ids: countingIds(1000), clock: new FixedClock() }),
      lock,
      runLock,
    );
    const ports = await acceptedProject({ lock, runLock, ledger: witness });
    const { case: opened } = await walkToAcceptedCase(ports);
    await startOfficialRun(ports, opened.caseId);

    const started = witness.appends.findIndex((append) => append.type === 'run.started');
    const ended = witness.appends.findIndex((append) => append.type === 'run.completed');
    const acrossTheRun = witness.appends.slice(started, ended + 1);
    expect(acrossTheRun.map((append) => append.runLockHeld)).toEqual(acrossTheRun.map(() => true));

    // Exactly once, and given back after the writer lock's last release: the
    // Run's liveness outlives every transition and nothing else.
    expect(runLock.acquired).toBe(1);
    expect(runLock.released).toBe(1);
    expect(runLock.operations.at(-1)).toBe('release:continuity.run.start');
    expect(runLock.held).toBe(false);
  });

  it('keeps every event of a Run on one trace', async () => {
    const telemetry = new FakeTelemetry();
    const ports = await acceptedProject({
      telemetry,
      lock: new RecordingLock(4242),
      runLock: new RecordingLock(4242),
    });
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);

    const events = await ports.ledger.read();
    const runEvents = events.filter((event) => event.seq >= 7);
    expect(runEvents.length).toBeGreaterThan(3);
    expect(new Set(runEvents.map((event) => event.traceId))).toEqual(new Set([result.run.traceId]));
  });

  /**
   * The interruption rule under its new premise, driven directly (D-C). It is
   * one clause moving from implicit to explicit: pending **and no live run
   * lock**.
   */
  it('leaves a pending Run alone while its run lock is live', async () => {
    const runLock = new RecordingLock(4242);
    const ports = await acceptedProject({ runLock, commands: new ThrowingCommandRunner() });
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(startOfficialRun(ports, opened.caseId)).rejects.toThrow(/the process died/);

    // The Run is pending, and the process that owns it is alive: exactly the
    // interleaving increment 15 said would corrupt a live Run's record.
    const before = await readState(ports);
    const runId = [...before.runs.keys()][0];
    expect(before.runs.get(runId ?? '')?.execution).toBe('pending');
    runLock.plant();
    runLock.holderAlive = true;

    await submitSignal(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-bystander' },
      {
        envelope: {
          ...SIGNAL_ENVELOPE,
          id: 'SIG-2000',
          data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'other' },
        },
      },
    );

    const events = await ports.ledger.read();
    expect(events.some((event) => event.type === 'run.interrupted')).toBe(false);
    expect(runLock.reclaimed).toEqual([]);
  });

  it('records a pending Run interrupted when no run lock is live, and reclaims the file', async () => {
    const runLock = new RecordingLock(4242);
    const ports = await acceptedProject({ runLock, commands: new ThrowingCommandRunner() });
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(startOfficialRun(ports, opened.caseId)).rejects.toThrow(/the process died/);

    // The same state, with the process gone: the lock file is what says so.
    runLock.plant();
    runLock.holderAlive = false;

    await submitSignal(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-bystander' },
      {
        envelope: {
          ...SIGNAL_ENVELOPE,
          id: 'SIG-2000',
          data: { ...SIGNAL_ENVELOPE.data, fingerprint: 'other' },
        },
      },
    );

    const events = await ports.ledger.read();
    expect(events.some((event) => event.type === 'run.interrupted')).toBe(true);
    expect(runLock.reclaimed).toHaveLength(1);
    // The Case is left open, exactly as invariant 5 requires.
    const state = project(events);
    expect(state.cases.get(opened.caseId)?.lifecycle).toBe('open');
  });
});

/**
 * The interleaving ADR-0023 D-C named as the reason C3 was cut, written out as
 * this design produces it (ADR-0030 D-C, D-D, D-E). Everything here was
 * unreachable before increment 22: a second command could not even take the
 * writer lock while a Run executed.
 */
describe('two things at once, and the record stays right', () => {
  const bystanderSignal = (id: string, fingerprint: string) => ({
    ...SIGNAL_ENVELOPE,
    id,
    data: { ...SIGNAL_ENVELOPE.data, fingerprint },
  });

  /**
   * A stand-in for "somebody else's command, while this Run executes". It runs
   * inside the declared command step, which is exactly where C3 leaves the
   * writer lock free.
   */
  class DuringTheStep implements CommandRunnerPort {
    constructor(private readonly act: () => Promise<void>) {}
    async run(): Promise<CommandOutcome> {
      await this.act();
      return {
        exitCode: 0,
        signal: null,
        timedOut: false,
        stdout: 'TAP version 13\nok 1 - orders outbox dispatches once\n1..1\n',
        stderr: '',
        stdoutTruncated: false,
        stderrTruncated: false,
        durationMs: 0,
      };
    }
  }

  it('records a Signal while a Run executes, and interleaves it between the Run’s own transitions', async () => {
    const runLock = new RecordingLock(4242);
    let bystanderRan = false;
    const ports: ApplicationPorts = createTestPorts({
      runLock,
      lock: new RecordingLock(4242),
      commands: new DuringTheStep(async () => {
        bystanderRan = true;
        // Step 3 of the trace: the writer lock is free, the run lock is live,
        // and the bystander interrupts nothing. In increment 21 this exited 3.
        await submitSignal(
          ports,
          { ...TEST_ENVELOPE, idempotencyKey: 'idem-timer' },
          { envelope: bystanderSignal('SIG-2000', 'polled-while-running') },
        );
      }),
    });
    const proposal = await proposeProfile(ports);
    await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal,
      reasonCode: 'matches-observed-facts',
    });
    const { case: opened } = await walkToAcceptedCase(ports);

    const result = await startOfficialRun(ports, opened.caseId);
    expect(bystanderRan).toBe(true);
    expect(result.verification).toBe('passed');

    const events = await ports.ledger.read();
    const types = events.map((event) => event.type);
    const started = types.indexOf('run.started');
    const completed = types.indexOf('run.completed');
    const captured = types.lastIndexOf('signal.captured');
    // The Signal's transition landed *between* the Run's own, which is the
    // whole observable difference C3 makes.
    expect(started).toBeGreaterThanOrEqual(0);
    expect(captured).toBeGreaterThan(started);
    expect(captured).toBeLessThan(completed);
    // And the executing Run was not swept by the command that recorded it.
    expect(types).not.toContain('run.interrupted');
    expect(project(events).cases.get(opened.caseId)?.lifecycle).toBe('completed');
  });

  it('refuses a second Run by name, at exit 3, and records nothing', async () => {
    const runLock = new RecordingLock(4242);
    const ports = await acceptedProject({ runLock, lock: new RecordingLock(4242) });
    const { case: opened } = await walkToAcceptedCase(ports);

    // Another Run is executing: its lock file says so, and its process is alive.
    runLock.plant();
    runLock.holderAlive = true;
    const before = (await ports.ledger.read()).length;

    await expect(startOfficialRun(ports, opened.caseId)).rejects.toMatchObject({
      exitCode: 3,
      category: 'lock',
    });
    expect((await ports.ledger.read()).length).toBe(before);
  });

  /**
   * The deliberate false negative, stated rather than discovered: the predicate
   * asks "is any Run live", not "is this Run live". A previously crashed Run is
   * therefore swept **late** — by the next command that runs with nothing
   * executing — and never wrongly.
   */
  it('sweeps a crashed Run late rather than sweeping a live one wrongly', async () => {
    const runLock = new RecordingLock(4242);
    const ports = await acceptedProject({ runLock, commands: new ThrowingCommandRunner() });
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(startOfficialRun(ports, opened.caseId)).rejects.toThrow(/the process died/);

    // Another Run starts and is executing while the crashed one is still
    // pending: the bystander leaves both alone.
    runLock.plant();
    runLock.holderAlive = true;
    await submitSignal(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-during' },
      { envelope: bystanderSignal('SIG-2000', 'during') },
    );
    expect((await ports.ledger.read()).some((event) => event.type === 'run.interrupted')).toBe(
      false,
    );

    // That Run ends. The next command with nothing executing sweeps the
    // crashed one — late, and correct.
    runLock.holderAlive = false;
    await submitSignal(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-after' },
      { envelope: bystanderSignal('SIG-2001', 'after') },
    );
    expect((await ports.ledger.read()).some((event) => event.type === 'run.interrupted')).toBe(
      true,
    );
    expect(project(await ports.ledger.read()).cases.get(opened.caseId)?.lifecycle).toBe('open');
  });

  it('heals immediately on restart: run start sweeps before it takes its own lock', async () => {
    const runLock = new RecordingLock(4242);
    const throwing = { fail: true };
    const ports = await acceptedProject({
      runLock,
      commands: new DuringTheStep(async () => {
        if (throwing.fail) throw new Error('the process died while the command was running');
      }),
    });
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(startOfficialRun(ports, opened.caseId)).rejects.toThrow(/the process died/);

    // The restart: a fresh Run, no bystander in between.
    throwing.fail = false;
    const result = await startRunCommand(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-restart' },
      {
        caseId: opened.caseId,
        procedureId: 'official.verify-declared-test',
        procedureVersion: '1.0.0',
      },
    );
    expect(result.verification).toBe('passed');

    const types = (await ports.ledger.read()).map((event) => event.type);
    // The abandoned Run was recorded before this one claimed the run lock, so
    // a crash followed by a restart heals in one command rather than waiting
    // for a bystander.
    expect(types.indexOf('run.interrupted')).toBeLessThan(types.lastIndexOf('run.started'));
  });

  /**
   * The audit D-E asks for, turned into a fact rather than a claim: **no**
   * command holds the writer lock across a child process or a network request.
   * Every port here is one or the other — the command runner, the delegated
   * workspace's git children, the source-revision reader, the model adapter, the
   * tracker, and the publication port.
   */
  it('holds the writer lock across no child process and no network request, in any command', async () => {
    const lock = new RecordingLock(4242);
    const seen: { port: string; lockHeld: boolean }[] = [];
    const note = (port: string) => seen.push({ port, lockHeld: lock.held });

    const base = createTestPorts({
      lock,
      runLock: new RecordingLock(4242),
      scanner: new StubScanner({
        ...PROPOSAL,
        commands: { ...PROPOSAL.commands, worker: WORKER_COMMAND },
      }),
      definitions: new StubDefinitions(DELEGATION_PROCEDURE),
      publication: new StubPublication(),
      workspace: new StubWorkspace(),
    });
    const ports: ApplicationPorts = {
      ...base,
      commands: {
        run: (spec, options) => {
          note('commands');
          return base.commands.run(spec, options);
        },
      },
      models: {
        invoke: (request) => {
          note('models');
          return base.models.invoke(request);
        },
      },
      tracker: {
        observeOpenIssues: (container) => {
          note('tracker');
          return base.tracker.observeOpenIssues(container);
        },
      },
      sourceRevision: {
        read: () => {
          note('sourceRevision');
          return base.sourceRevision.read();
        },
      },
      workspace: {
        create: () => (note('workspace'), base.workspace.create()),
        observeSource: () => (note('workspace'), base.workspace.observeSource()),
        diff: (space, bytes) => (note('workspace'), base.workspace.diff(space, bytes)),
        dispose: (space) => (note('workspace'), base.workspace.dispose(space)),
        assertCaptureTarget: (path) => base.workspace.assertCaptureTarget(path),
        captureDiff: (path, patch) => base.workspace.captureDiff(path, patch),
        commitObserved: (space, message) => (
          note('workspace'),
          base.workspace.commitObserved(space, message)
        ),
        storeCandidate: (request) => (note('workspace'), base.workspace.storeCandidate(request)),
        restoreCandidate: (request) => (
          note('workspace'),
          base.workspace.restoreCandidate(request)
        ),
        collectCandidates: (request) => base.workspace.collectCandidates(request),
      },
      publication: {
        resolveTarget: () => (note('publication'), base.publication.resolveTarget()),
        assertPublishCredential: () => base.publication.assertPublishCredential(),
        remoteRefSha: (target, ref) => (
          note('publication'),
          base.publication.remoteRefSha(target, ref)
        ),
        baseBranchSha: (target) => (note('publication'), base.publication.baseBranchSha(target)),
        baseBranchRelation: (sha, revision) => (
          note('publication'),
          base.publication.baseBranchRelation(sha, revision)
        ),
        pushCandidate: (request) => (note('publication'), base.publication.pushCandidate(request)),
        openPullRequest: (request) => (
          note('publication'),
          base.publication.openPullRequest(request)
        ),
        pullRequestForHead: (target, ref) => (
          note('publication'),
          base.publication.pullRequestForHead(target, ref)
        ),
      },
    };

    // Every mutating command this product has, driven once.
    const proposal = await proposeProfile(ports);
    await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal,
      reasonCode: 'matches-observed-facts',
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      title: 'Verify the declared outbox test',
      intendedOutcome: 'The declared outbox test passes with Proof.',
      conditionStatement: `The declared test "${TEST_NAME}" passes.`,
      checkId: CHECK_ID,
      checkVersion: '1.0.0',
      params: { test_name: TEST_NAME },
    });
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
      mayPublish: true,
    });
    await acceptProjectBrief(ports, TEST_ENVELOPE, {
      briefId: 'project.fix-the-outbox',
      version: '1.0.0',
      text: '# Fix the outbox\n\nMake the declared test pass.\n',
      location: '.continuity/briefs/project.fix-the-outbox.1.0.0.brief.md',
      reasonCode: 'reviewed-and-accepted',
    });
    await pollTracker(ports, TEST_ENVELOPE, { container: 'octo/tiny-orders' });
    await startRunCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      procedureId: DELEGATION_PROCEDURE.procedureId,
      procedureVersion: DELEGATION_PROCEDURE.version,
    });

    // Every one of them ran, and not one of them ran under the lock.
    expect(new Set(seen.map((entry) => entry.port))).toEqual(
      new Set(['commands', 'tracker', 'sourceRevision', 'workspace', 'publication']),
    );
    expect(seen.filter((entry) => entry.lockHeld)).toEqual([]);
  });
});

describe('idempotent retries', () => {
  it('produces no second Decision when a command is retried with the same key', async () => {
    const clock = createTestPorts().clock;
    const ledger = new InMemoryLedger({ ids: countingIds(1000), clock });
    const profiles = new InMemoryProfileStore();

    const attempt = () => ({
      ...createTestPorts({ ledger, ids: countingIds() }),
      profiles,
    });

    const first = await acceptProfileProposal(attempt(), TEST_ENVELOPE, {
      proposal: await proposeProfile(attempt()),
      reasonCode: 'matches-observed-facts',
    });
    const retry = await acceptProfileProposal(attempt(), TEST_ENVELOPE, {
      proposal: await proposeProfile(attempt()),
      reasonCode: 'matches-observed-facts',
    });

    expect(retry.alreadyAccepted).toBe(true);
    expect(retry.decision.decisionId).toBe(first.decision.decisionId);
    const events = await ledger.read();
    expect(events.filter((event) => event.type === 'decision.recorded')).toHaveLength(1);
  });

  it('deduplicates a resubmitted Signal by fingerprint', async () => {
    const ports = await acceptedProject();
    await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    const again = await submitSignal(ports, TEST_ENVELOPE, {
      envelope: { ...SIGNAL_ENVELOPE, id: 'SIG-1046' },
    });

    expect(again.outcome).toBe('deduplicated');
    await expect(withReadSession(ports, listSignals)).resolves.toHaveLength(1);
  });

  /**
   * **The correction increment 26 owes** (ADR-0034 D-K), found reading the code
   * this increment changes.
   *
   * A retry of a Run that already exists reported `execution: 'succeeded'` for
   * anything that was not `failed` — so an **interrupted** Run was reported as a
   * success, and the CLI exited 0 for a Run that was killed. It is reachable
   * today: repeat `continuity run start` with the same `--idempotency-key` after
   * that Run was interrupted.
   *
   * The fix reports the Run's **recorded** execution and verification. The exit
   * contract is not reopened: 0 still means the attempt succeeded and its
   * verification passed, and "there was nothing to run again" still means a Run
   * that already **landed** — what changed is which facts feed it.
   */
  it('reports a retried Run’s recorded outcome, and an interrupted Run as interrupted', async () => {
    const clock = createTestPorts().clock;
    const ledger = new InMemoryLedger({ ids: countingIds(1000), clock });
    const profiles = new InMemoryProfileStore();
    const runLock = new RecordingLock(4242);
    const dies = { now: true };

    // One id generator per invocation, seeded identically — which is exactly
    // what the real composition does from the idempotency key, and what makes a
    // retried command land on the existing Run rather than mint a second.
    const attempt = () => ({
      ...createTestPorts({
        ledger,
        ids: countingIds(),
        runLock,
        commands: {
          async run(spec, options) {
            if (dies.now) throw new Error('the process died while the command was running');
            return new StubCommandRunner().run(spec, options);
          },
        },
      }),
      profiles,
    });

    const setup = attempt();
    await acceptProfileProposal(setup, TEST_ENVELOPE, {
      proposal: await proposeProfile(setup),
      reasonCode: 'matches-observed-facts',
    });
    const { case: opened } = await walkToAcceptedCase(setup);

    // The Run whose process died. Its transition for `run.started` is durable;
    // nothing after it is.
    await expect(startOfficialRun(attempt(), opened.caseId)).rejects.toThrow(/the process died/);
    // The next command that opens a write session records it, exactly as the
    // liveness rule says.
    runLock.holderAlive = false;
    dies.now = false;
    const swept = await startRunCommand(
      attempt(),
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-retry' },
      {
        caseId: opened.caseId,
        procedureId: 'official.verify-declared-test',
        procedureVersion: '1.0.0',
      },
    );
    expect(swept.alreadyRun).toBe(true);
    // The defect, corrected: a Run that was killed is not a success.
    expect(swept.execution).toBe('interrupted');
    expect(swept.verification).toBe('pending');
    expect((await ledger.read()).some((event) => event.type === 'run.interrupted')).toBe(true);
  });
});

describe('the check evaluation request carries the preceding command', () => {
  it('hands the evaluator the binding it ran and the exit code, beside the report', async () => {
    const checks = new StubCheckEvaluator();
    const ports = await acceptedProject({ checks });
    const { case: opened } = await walkToAcceptedCase(ports);
    await startOfficialRun(ports, opened.caseId);

    expect(checks.lastRequest?.command).toEqual({ ref: 'test', exitCode: 0 });
  });
});

describe('a stranded command_ref fails closed, by name', () => {
  const stranded = {
    ...OFFICIAL_PROCEDURE,
    steps: OFFICIAL_PROCEDURE.steps.map((step) =>
      step.executor === 'command' ? { ...step, commandRef: 'lint:gate' } : step,
    ),
  };

  it('refuses to start a Run on a Procedure naming a command the profile does not bind', async () => {
    const ports = await acceptedProject({ definitions: new StubDefinitions(stranded) });
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(startOfficialRun(ports, opened.caseId)).rejects.toThrow(
      /references the bound command "lint:gate"/,
    );
    // No Run record was created: the refusal happened at resolution.
    await expect(withReadSession(ports, listRuns)).resolves.toEqual([]);
  });

  it('refuses to accept a project Procedure naming a command the profile does not bind', async () => {
    const ports = await acceptedProject();
    const validate = async () => ({ definition: stranded, digest: `sha256:${'a'.repeat(64)}` });
    await expect(
      acceptProjectProcedure(ports, TEST_ENVELOPE, validate, {
        document: {},
        location: '.continuity/procedures/stranded.json',
        reasonCode: 'reviewed-and-accepted',
      }),
    ).rejects.toThrow(/does not bind, so it was not accepted/);
  });
});

describe('the Brief: a human accepts the only free text a delegated worker is given', () => {
  const BRIEF = '# Make the declared suite pass\n\nOne assertion is false. Fix the source.\n';
  const acceptBriefWith = (ports: ApplicationPorts, text: string, envelope = TEST_ENVELOPE) =>
    acceptProjectBrief(ports, envelope, {
      text,
      location: '.continuity/briefs/project.fix-the-suite.1.0.0.brief.md',
      briefId: 'project.fix-the-suite',
      version: '1.0.0',
      reasonCode: 'reviewed-and-accepted',
    });

  it('records a Decision and a brief.accepted pinning the digest, and writes no file', async () => {
    const ports = await acceptedProject();
    const accepted = await acceptBriefWith(ports, BRIEF);

    expect(accepted.alreadyAccepted).toBe(false);
    expect(accepted.decision.kind).toBe('brief-acceptance');
    expect(accepted.decision.target).toEqual({ type: 'brief', id: 'project.fix-the-suite@1.0.0' });

    const state = project(await ports.ledger.read());
    const record = state.acceptedBriefs.get('project.fix-the-suite@1.0.0');
    expect(record?.digest).toBe(accepted.digest);
    expect(record?.bytes).toBe(accepted.bytes);
    expect(record?.provenance).toBe('project');
    // The ledger is the only thing acceptance writes; the Brief's text is not
    // carried into product truth, only its digest and its size.
    const event = state.events.find((entry) => entry.type === 'brief.accepted');
    expect(event && JSON.stringify(event)).not.toContain('Fix the source');
  });

  it('is a friendly no-op when the same bytes are accepted again', async () => {
    const ports = await acceptedProject();
    const first = await acceptBriefWith(ports, BRIEF);
    const again = await acceptBriefWith(ports, BRIEF, {
      ...TEST_ENVELOPE,
      correlationId: 'corr-000000000009',
      causationId: 'corr-000000000009',
      idempotencyKey: 'idem-000000000009',
    });
    expect(again.alreadyAccepted).toBe(true);
    expect(again.decision.decisionId).toBe(first.decision.decisionId);
    expect(
      project(await ports.ledger.read()).events.filter((e) => e.type === 'brief.accepted'),
    ).toHaveLength(1);
  });

  it('refuses to re-accept the same version with different bytes: that is a new version', async () => {
    const ports = await acceptedProject();
    await acceptBriefWith(ports, BRIEF);
    await expect(
      acceptBriefWith(ports, `${BRIEF}\nAnd also rewrite the tests.\n`, {
        ...TEST_ENVELOPE,
        correlationId: 'corr-000000000010',
        causationId: 'corr-000000000010',
        idempotencyKey: 'idem-000000000010',
      }),
    ).rejects.toThrow(/never a rewrite/);
  });

  it('refuses an empty Brief before anything is recorded', async () => {
    const ports = await acceptedProject();
    await expect(acceptBriefWith(ports, '\n  \n')).rejects.toThrow(/is empty/);
    expect(project(await ports.ledger.read()).acceptedBriefs.size).toBe(0);
  });

  /**
   * **`C12`'s fourth proof** (ADR-0051 D-E), and the one divergence the design
   * checkpoint found between the two reviewed artifacts.
   *
   * The `official.` namespace is the product's and is reserved. For a Procedure
   * that rule is applied **inside the application command**, through the
   * injected validator. For a Brief it was applied inside the **CLI**, so the
   * command itself would record a `decision.recorded` and a `brief.accepted`
   * for an identity its own loader refuses by name — an acceptance whose
   * artifact can never load.
   *
   * Latent rather than live: the CLI is the only surface that reaches this
   * command today, and it asks first. It is closed because a second surface
   * would not, and because the asymmetry is invisible from either file.
   */
  it('refuses a reserved-namespace Brief in the command, as the Procedure command does', async () => {
    const ports = await acceptedProject();
    await expect(
      acceptProjectBrief(ports, TEST_ENVELOPE, {
        text: BRIEF,
        location: '.continuity/briefs/official.fix-the-suite.1.0.0.brief.md',
        briefId: 'official.fix-the-suite',
        version: '1.0.0',
        reasonCode: 'reviewed-and-accepted',
      }),
    ).rejects.toThrow(/must begin with "project\."/);

    // Nothing is recorded. The Procedure command's answer to the equivalent
    // operation, and until this proof the Brief command's answer differed.
    const state = project(await ports.ledger.read());
    expect(state.acceptedBriefs.size).toBe(0);
    expect(state.events.filter((event) => event.type === 'brief.accepted')).toEqual([]);
  });
});

/**
 * Delegation — Flow 1 step 1 (ADR-0025). Every assertion here is about the same
 * sentence: the worker's exit is an observation, Continuity's own diff is the
 * only account of what changed, the declared tests run in the clone, and the
 * declared Checks are the only thing that decides.
 */
describe('the delegation executor: work Continuity did not specify, judged by Checks it did', () => {
  const WORKER_PROFILE = {
    ...PROPOSAL,
    commands: { ...PROPOSAL.commands, worker: WORKER_COMMAND },
  };

  async function delegatingProject(overrides: TestPortsOverrides = {}) {
    const ports = createTestPorts({
      definitions: new StubDefinitions(DELEGATION_PROCEDURE),
      scanner: new StubScanner(WORKER_PROFILE),
      ...overrides,
    });
    const proposal = await proposeProfile(ports);
    await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal,
      reasonCode: 'matches-observed-facts',
    });
    return ports;
  }

  const startDelegatedRun = (ports: ApplicationPorts, caseId: string, diffOut?: string) =>
    startRunCommand(ports, TEST_ENVELOPE, {
      caseId,
      procedureId: DELEGATION_PROCEDURE.procedureId,
      procedureVersion: DELEGATION_PROCEDURE.version,
      ...(diffOut === undefined ? {} : { diffOut }),
    });

  /**
   * **The supply, at the arm that performs it** (ADR-0058 D-C, D-F).
   *
   * `delegated-workspace.test.ts` proves the value arrives at a real process
   * and that no argv moves; this proves the arm decides to supply it, decides
   * from the binding the Run is about to execute, and records what it asked
   * for. The Brief's own rule is asserted beside it, unchanged: it travels on
   * stdin and the environment carries only the declaration.
   */
  const DECLARING_WORKER: CommandSpec = {
    ...WORKER_COMMAND,
    workerModel: {
      selection: { catalogId: 'anthropic.claude-haiku-4-5', effort: 'low' },
      justification: 'The cheapest tier that has finished this Brief unaided.',
    },
  };

  const declaringProject = (overrides: TestPortsOverrides = {}) =>
    delegatingProject({
      scanner: new StubScanner({
        ...PROPOSAL,
        commands: { ...PROPOSAL.commands, worker: DECLARING_WORKER },
      }),
      ...overrides,
    });

  it('supplies the reviewed tier to the worker, and records what it asked for', async () => {
    const commands = new StubCommandRunner();
    const ports = await declaringProject({ commands });
    const { case: opened } = await walkToAcceptedCase(ports);

    const result = await startDelegatedRun(ports, opened.caseId);
    expect(result.execution).toBe('succeeded');

    // What the worker's invocation was given: the two named variables, and the
    // Brief still on stdin.
    const invocation = commands.invocations.find((call) => call.options.stdin !== undefined);
    expect(invocation?.options.supplied).toEqual({
      CONTINUITY_WORKER_MODEL: 'claude-haiku-4-5',
      CONTINUITY_WORKER_EFFORT: 'low',
    });
    expect(invocation?.options.stdin).toContain('stand-in');

    // What the record says: the tier a human accepted, the effort, and the
    // concrete id the runner supplied — recorded rather than re-derived, so a
    // reader never depends on which catalog a later build ships.
    const delegation = result.steps.find((step) => step.executor === 'delegation');
    expect(delegation?.delegationResult?.workerModel).toEqual({
      catalogId: 'anthropic.claude-haiku-4-5',
      effort: 'low',
      wireModelId: 'claude-haiku-4-5',
    });
    // And nothing says what ran. The reason a person wrote for the binding
    // stays in the Profile, and no execution is recorded for a step that
    // executed no model.
    expect(JSON.stringify(delegation)).not.toContain('cheapest tier');
    expect(delegation?.execution).toBeUndefined();
  });

  it('supplies nothing, and records nothing, when the binding declares nothing', async () => {
    const commands = new StubCommandRunner();
    const ports = await delegatingProject({ commands });
    const { case: opened } = await walkToAcceptedCase(ports);

    const result = await startDelegatedRun(ports, opened.caseId);

    const invocation = commands.invocations.find((call) => call.options.stdin !== undefined);
    expect(invocation?.options.supplied).toBeUndefined();
    const delegation = result.steps.find((step) => step.executor === 'delegation');
    expect(delegation?.delegationResult?.workerModel).toBeUndefined();
  });

  it('runs the worker in a clone, observes the diff itself, and lets the Checks decide', async () => {
    const commands = new StubCommandRunner();
    const workspace = new StubWorkspace({
      diff: {
        changedPaths: ['src/outbox.ts'],
        filesChanged: 1,
        insertions: 3,
        deletions: 1,
        patch: 'diff --git a/src/outbox.ts b/src/outbox.ts\n',
      },
    });
    const ports = await delegatingProject({ commands, workspace });
    const { case: opened } = await walkToAcceptedCase(ports);

    const result = await startDelegatedRun(ports, opened.caseId);
    expect(result.execution).toBe('succeeded');
    expect(result.verification).toBe('passed');

    const delegation = result.steps.find((step) => step.executor === 'delegation');
    expect(delegation?.delegationResult?.workerRef).toBe('worker');
    expect(delegation?.delegationResult?.brief).toMatchObject({
      briefId: 'project.stand-in',
      version: '1.0.0',
    });
    // The label is on the record, not only in prose: the product claims
    // workspace isolation and nothing more.
    expect(delegation?.delegationResult?.workspace).toEqual({
      kind: 'standalone-clone',
      isolation: 'workspace-isolation-not-a-security-boundary',
      baseRevision: 'a'.repeat(40),
    });
    // The diff is the runner's; the worker's own output is the worker's and is
    // never read as an account of what changed.
    expect(delegation?.delegationResult?.diff.producer).toBe('runner');
    expect(delegation?.delegationResult?.diff.changedPaths).toEqual(['src/outbox.ts']);
    expect(delegation?.delegationResult?.stdout.producer).toBe('worker');
    expect(delegation?.delegationResult?.stderr.producer).toBe('worker');
    expect(delegation?.delegationResult?.boundary).toMatchObject({
      producer: 'runner',
      excludes: '.continuity/',
      unchanged: true,
    });

    // The worker got the Brief on stdin and ran in the clone; the declared test
    // ran in the same clone afterwards, which is what makes the Check's verdict
    // about the agent's work.
    expect(commands.invocations[0]?.options.stdin).toContain('Make the declared suite pass');
    expect(commands.invocations[0]?.options.cwd).toBe('/tmp/continuity-workspace-1');
    expect(commands.invocations[1]?.options.cwd).toBe('/tmp/continuity-workspace-1');
    const testStep = result.steps.find((step) => step.executor === 'command');
    expect(testStep?.workspace).toBe('delegated-workspace');

    // One clone per Run, destroyed when the Run ends.
    expect(workspace.createdCount).toBe(1);
    expect(workspace.disposedCount).toBe(1);
  });

  it('records a non-zero worker exit as an observation and changes nothing', async () => {
    // The sharpest form of invariant 6 this product has taken: the worker
    // reported failure, and the declared Checks still decided.
    const ports = await delegatingProject({ commands: new StubCommandRunner({ exitCode: 3 }) });
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startDelegatedRun(ports, opened.caseId);

    const delegation = result.steps.find((step) => step.executor === 'delegation');
    expect(delegation?.delegationResult?.exitCode).toBe(3);
    expect(delegation?.status).toBe('failed');
    // The Run continued and the Checks decided it.
    expect(result.execution).toBe('succeeded');
    expect(result.verification).toBe('passed');
  });

  it('fails the Run when the worker changed the consumer’s own tree', async () => {
    const workspace = new StubWorkspace({
      before: { head: 'a'.repeat(40), changedPaths: [], pathsTruncated: false },
      after: { head: 'a'.repeat(40), changedPaths: ['README.md'], pathsTruncated: false },
    });
    const ports = await delegatingProject({ workspace });
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startDelegatedRun(ports, opened.caseId);

    expect(result.execution).toBe('failed');
    expect(result.summary).toContain("changed the consumer's own repository");
    expect(result.summary).toContain('a label, not a boundary');
    const delegation = result.steps.find((step) => step.executor === 'delegation');
    expect(delegation?.delegationResult?.boundary.unchanged).toBe(false);
    // The observation is recorded before the Run fails: what crossed the
    // boundary is a fact in the ledger, not a message that scrolled past.
    expect(delegation?.delegationResult?.boundary.after.changedPaths).toEqual(['README.md']);
    // The declared test never ran, and the clone was still disposed.
    expect(result.steps.filter((step) => step.executor === 'command')).toHaveLength(0);
    expect(workspace.disposedCount).toBe(1);

    // The sharpest failure this product can record no longer reports `other`
    // (ADR-0026 D-J). `workspace-boundary-crossed` names what was **observed**
    // — not a rule that was enforced, because there is none to enforce.
    const events = await (ports.ledger as InMemoryLedger).read();
    const failed = events.find((event) => event.type === 'run.failed');
    expect(failed?.data).toMatchObject({ reasonCode: 'workspace-boundary-crossed' });
    expect(JSON.stringify(failed?.data)).not.toContain('violated');
  });

  it('fails the Run when the worker overran its reviewed timeout', async () => {
    const ports = await delegatingProject({
      commands: new StubCommandRunner({ timedOut: true, exitCode: null, signal: 'SIGKILL' }),
    });
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startDelegatedRun(ports, opened.caseId);

    expect(result.execution).toBe('failed');
    expect(result.summary).toContain('exceeded its reviewed');
    expect(result.summary).toContain('no trustworthy observation');
  });

  it('hands the observed diff over only when asked, and only once the boundary held', async () => {
    const clean = new StubWorkspace({ diff: { patch: 'diff --git a/x b/x\n' } });
    const ports = await delegatingProject({ workspace: clean });
    const { case: opened } = await walkToAcceptedCase(ports);

    const withoutCapture = await startDelegatedRun(ports, opened.caseId);
    expect(withoutCapture.diffCapturedTo).toBeUndefined();
    expect(clean.captured).toEqual([]);

    const breached = new StubWorkspace({
      diff: { patch: 'diff --git a/x b/x\n' },
      before: { head: 'a'.repeat(40), changedPaths: [], pathsTruncated: false },
      after: { head: 'b'.repeat(40), changedPaths: [], pathsTruncated: false },
    });
    const breachedPorts = await delegatingProject({ workspace: breached });
    const second = await walkToAcceptedCase(breachedPorts);
    await startDelegatedRun(breachedPorts, second.case.caseId, '/tmp/observed.patch');
    // Never hand the owner bytes from a broken boundary.
    expect(breached.captured).toEqual([]);
  });

  it('refuses --diff-out on a Procedure with no delegation step, before anything runs', async () => {
    const ports = await acceptedProject();
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(
      startRunCommand(ports, TEST_ENVELOPE, {
        caseId: opened.caseId,
        procedureId: 'official.verify-declared-test',
        procedureVersion: '1.0.0',
        diffOut: '/tmp/nothing.patch',
      }),
    ).rejects.toThrow(/has no delegation step/);
    await expect(withReadSession(ports, listRuns)).resolves.toEqual([]);
  });

  it('refuses a Run whose Brief has drifted, before the Run record exists', async () => {
    const ports = await delegatingProject({ briefs: new StubBriefSource({}) });
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(startDelegatedRun(ports, opened.caseId)).rejects.toThrow(/Unknown Brief/);
    await expect(withReadSession(ports, listRuns)).resolves.toEqual([]);
  });
});

describe('a worker binding is reviewed as a worker, and refuses to be anything else', () => {
  const profileWith = (commands: Readonly<Record<string, CommandSpec>>) => ({
    ...PROPOSAL.commands,
    ...commands,
  });

  it('refuses a worker_ref the accepted Profile does not bind', () => {
    expect(() =>
      assertWorkerRefsBound(DELEGATION_PROCEDURE, PROPOSAL.commands, 'so the Run cannot start'),
    ).toThrow(
      /delegates to the bound command "worker", which the accepted Project Profile does not bind/,
    );
  });

  it('refuses a delegation step that names the role-named test binding', () => {
    const onTest = {
      ...DELEGATION_PROCEDURE,
      steps: DELEGATION_PROCEDURE.steps.map((step) =>
        step.executor === 'delegation' ? { ...step, workerRef: TEST_COMMAND_REF } : step,
      ),
    };
    expect(() =>
      assertWorkerRefsBound(onTest, PROPOSAL.commands, 'so it was not accepted'),
    ).toThrow(/reviewed for running a suite rather than for running a coding agent/);
  });

  it('refuses one binding used as both a worker and a command', () => {
    const both = {
      ...DELEGATION_PROCEDURE,
      steps: DELEGATION_PROCEDURE.steps.map((step) =>
        step.executor === 'command' ? { ...step, commandRef: 'worker' } : step,
      ),
    };
    expect(() =>
      assertWorkerRefsBound(
        both,
        profileWith({ worker: WORKER_COMMAND }),
        'so it was not accepted',
      ),
    ).toThrow(/reviewed as one thing or the other/);
  });

  it('accepts a bound worker that is neither the test binding nor a command step', () => {
    expect(() =>
      assertWorkerRefsBound(
        DELEGATION_PROCEDURE,
        profileWith({ worker: WORKER_COMMAND }),
        'so the Run cannot start',
      ),
    ).not.toThrow();
  });

  /**
   * The fourth refusal (ADR-0058 D-D). With the third — one name is a worker or
   * a command, never both — it makes the declaration **total**: a binding that
   * declares a model can only ever be a worker. That is what lets the supply
   * rule stay one sentence, and it is why a `command` step never supplies
   * anything: there is no such step to supply to.
   */
  const DECLARING_WORKER: CommandSpec = {
    ...WORKER_COMMAND,
    workerModel: {
      selection: { catalogId: 'anthropic.claude-haiku-4-5', effort: 'low' },
      justification: 'The cheapest tier the fixture needs.',
    },
  };

  it('refuses a command_ref naming a binding that declares a worker model', () => {
    const runsTheWorker = {
      ...DELEGATION_PROCEDURE,
      steps: DELEGATION_PROCEDURE.steps.filter((step) => step.executor !== 'delegation'),
    };
    expect(() =>
      assertWorkerRefsBound(
        runsTheWorker,
        profileWith({ test: DECLARING_WORKER }),
        'so it was not accepted',
      ),
    ).toThrow(/whose accepted binding declares a worker model/);
    expect(() =>
      assertWorkerRefsBound(
        runsTheWorker,
        profileWith({ test: DECLARING_WORKER }),
        'so it was not accepted',
      ),
    ).toThrow(/Continuity supplies nothing to/);
  });

  it('accepts a declaring binding a Procedure delegates to, which is the whole point', () => {
    expect(() =>
      assertWorkerRefsBound(
        DELEGATION_PROCEDURE,
        profileWith({ worker: DECLARING_WORKER }),
        'so the Run cannot start',
      ),
    ).not.toThrow();
  });
});

/**
 * **The worker declaration meets the catalog** (ADR-0058 D-B, D-D refusals 2, 3
 * and 5).
 *
 * The scanner judges shape; these three need the Model Catalog, which the
 * scanner does not have and does not acquire. They fire where the Profile is
 * proposed and accepted, and again where a Run resolves its bindings — the same
 * two-place pattern the `worker_ref` refusals use, and here it is three places
 * because ADR-0026 D-D's rule holds too: `init` and `init --accept` see the
 * identical proposal and refuse identically.
 *
 * The entry is read for its identity and its `wire_model_id`, and never for its
 * channel. `recorded.no-model-invoked` and `external.agent-supplied` are refused
 * **because they resolve to no concrete model**, not because of how they are
 * answered — which is why the refusal is stated as the rule and a future entry
 * inherits it.
 */
describe('a worker declaration is resolved against the shipped catalog', () => {
  const declaring = (extra: Record<string, string> = {}) => ({
    workerModelCatalogId: 'anthropic.claude-haiku-4-5',
    workerModelEffort: 'low',
    workerModelJustification: 'The cheapest tier the fixture needs.',
    ...extra,
  });

  const proposeWith = async (extra: Record<string, string> = {}) => {
    const ports = createTestPorts({ scanner: new BoundsHonouringScanner(['test']) });
    const options = {
      bindCommands: ['delegated-worker'],
      commandBounds: { 'delegated-worker': declaring(extra) },
    };
    return { ports, options, proposal: await proposeProfile(ports, options) };
  };

  it('resolves a tier the catalog lists, at an effort it supports', async () => {
    const { proposal } = await proposeWith();
    expect(proposal.commands['delegated-worker']?.workerModel).toEqual({
      selection: { catalogId: 'anthropic.claude-haiku-4-5', effort: 'low' },
      justification: 'The cheapest tier the fixture needs.',
    });
  });

  it('refuses a tier the catalog does not list, naming the ones it does', async () => {
    await expect(proposeWith({ workerModelCatalogId: 'openai.some-model' })).rejects.toThrow(
      /Model Catalog does not list/,
    );
    await expect(proposeWith({ workerModelCatalogId: 'openai.some-model' })).rejects.toThrow(
      /anthropic\.claude-haiku-4-5/,
    );
  });

  it('refuses an effort the entry does not support, naming the ones it does', async () => {
    await expect(proposeWith({ workerModelEffort: 'max' })).rejects.toThrow(
      /asks anthropic\.claude-haiku-4-5 for "max" effort/,
    );
    await expect(proposeWith({ workerModelEffort: 'max' })).rejects.toThrow(/Supported: low/);
  });

  it('refuses an entry that resolves to no concrete model, by the rule and not by the id', async () => {
    for (const catalogId of ['recorded.no-model-invoked', 'external.agent-supplied']) {
      await expect(proposeWith({ workerModelCatalogId: catalogId }), catalogId).rejects.toThrow(
        /declares no.*concrete model/s,
      );
      await expect(proposeWith({ workerModelCatalogId: catalogId }), catalogId).rejects.toThrow(
        /a delegated worker answers no/,
      );
    }
  });

  it('refuses the same thing at acceptance, because that is when it becomes authority', async () => {
    const { ports } = await proposeWith();
    // A proposal that resolved when it was made, offered to an acceptance whose
    // catalog no longer lists it: the shape a later build produces, and the
    // reason the refusal is in two places rather than one.
    const drifted = {
      ...PROPOSAL,
      commands: {
        ...PROPOSAL.commands,
        'delegated-worker': {
          ...WORKER_COMMAND,
          workerModel: {
            selection: { catalogId: 'anthropic.claude-opus', effort: 'high' as const },
            justification: 'A tier a later catalog would ship.',
          },
        },
      },
    };
    await expect(
      acceptProfileProposal(ports, TEST_ENVELOPE, {
        proposal: drifted,
        reasonCode: 'reviewed-and-accepted',
      }),
    ).rejects.toThrow(/Model Catalog does not list/);
    await expect(
      acceptProfileProposal(ports, TEST_ENVELOPE, {
        proposal: drifted,
        reasonCode: 'reviewed-and-accepted',
      }),
    ).rejects.toThrow(/so nothing was accepted/);
  });

  /**
   * **The correction slot** (development-loop.md §"Standing decisions" 5.2),
   * taken on a gap this increment's own real act surfaced.
   *
   * ADR-0026 D-D made the acceptance summary name the bounds a review approved,
   * "and only the ones the human reviewed this time" — so that a Decision
   * records what was reviewed and not merely that bytes moved. The worker
   * declaration is a reviewed bound and was not in that list, so a review that
   * re-affirmed an already-accepted tier would have recorded a Decision saying
   * nothing about it: no diff, because nothing moved, and no reviewed-bounds
   * clause either. The diff clause covered the first declaration and hid the
   * hole behind it.
   *
   * Its four bounds hold: the finding is about this increment's own subject, it
   * moves no contract version, it opens with the fail-first proof below, and it
   * is reported under its own heading.
   */
  it('names the reviewed worker model in the acceptance summary, even when nothing moved', async () => {
    const reviewed = {
      workerModelCatalogId: 'anthropic.claude-haiku-4-5',
      workerModelEffort: 'low',
      workerModelJustification: 'The cheapest tier the fixture needs.',
    };
    const ports = createTestPorts({ scanner: new BoundsHonouringScanner(['test']) });
    const options = {
      bindCommands: ['delegated-worker'],
      commandBounds: { 'delegated-worker': reviewed },
    };
    const proposal = await proposeProfile(ports, options);
    const first = await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal,
      reasonCode: 'reviewed-and-accepted',
      ...options,
    });
    expect(first.decision.summary).toContain(
      'The reviewed bounds for "delegated-worker": worker model requested ' +
        'anthropic.claude-haiku-4-5 at low effort',
    );
    expect(first.decision.summary).toContain('The cheapest tier the fixture needs.');

    // A review that names only the timeout says only the timeout: the summary
    // states what this review approved, not what it left alone.
    const timeoutOnly = { 'delegated-worker': { timeoutMs: 900_000 } };
    const rescanned = await previewProfile(ports, { commandBounds: timeoutOnly });
    const again = await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal: rescanned.proposal ?? proposal,
      reasonCode: 'reviewed-and-accepted',
      commandBounds: timeoutOnly,
    });
    expect(again.decision.summary).toContain('timeout 900000 ms');
    expect(again.decision.summary).not.toContain('worker model requested');
  });

  it('reads the catalog only when something declares a model', async () => {
    const definitions = new CountingDefinitions();
    const ports = createTestPorts({ definitions, scanner: new BoundsHonouringScanner(['test']) });
    await proposeProfile(ports, { bindCommands: ['delegated-worker'] });
    expect(definitions.catalogReads).toBe(0);
    await proposeProfile(ports, {
      bindCommands: ['delegated-worker'],
      commandBounds: { 'delegated-worker': declaring() },
    });
    expect(definitions.catalogReads).toBe(1);
  });
});

/**
 * ADR-0026 D-E — the design's load-bearing part, and the one a naive
 * implementation breaks.
 *
 * `previewProfile` already carried the accepted test selection and the accepted
 * bind names forward so "the rescan compares like with like". It did not carry
 * the accepted **bounds**, and the scanner mints its defaults on every scan. So
 * the moment a human accepted a 900 s worker timeout, an unchanged rescan would
 * have proposed changing it back to 120 s — invariant 8 inverted: the scanner
 * silently rewriting reviewed configuration.
 *
 * One test stands for the whole design: accept a binding with a non-default
 * timeout, output cap and environment list; rescan with no flags; the diff must
 * say **no change**.
 */
describe('the rescan carries reviewed bounds forward', () => {
  const REVIEWED = {
    timeoutMs: 900_000,
    maxOutputBytes: 4_194_304,
    envAllowlist: ['PATH', 'HOME', 'LANG', 'USER'],
  };

  async function projectWithReviewedWorker() {
    const scanner = new BoundsHonouringScanner(['test']);
    const ports = createTestPorts({ scanner });
    const proposal = await proposeProfile(ports, {
      bindCommands: ['delegated-worker'],
      commandBounds: { 'delegated-worker': REVIEWED },
    });
    await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal,
      reasonCode: 'reviewed-and-accepted',
      bindCommands: ['delegated-worker'],
      commandBounds: { 'delegated-worker': REVIEWED },
    });
    return { ports, scanner };
  }

  it('proposes no change on an unchanged rescan with no flags', async () => {
    const { ports } = await projectWithReviewedWorker();

    const preview = await previewProfile(ports);

    expect(preview.diff?.commands).toEqual([]);
    expect(preview.diff?.changed).toBe(false);
    expect(preview.proposal?.commands['delegated-worker']).toEqual({
      argv: ['npm', 'run', '--silent', 'delegated-worker'],
      ...REVIEWED,
    });
  });

  it('re-applies the accepted bounds of every binding, `test` included', async () => {
    const { ports, scanner } = await projectWithReviewedWorker();
    await previewProfile(ports);

    const rescan = scanner.seen.at(-1);
    expect(rescan?.commandBounds?.['delegated-worker']).toEqual(REVIEWED);
    expect(rescan?.commandBounds?.['test']).toEqual({
      timeoutMs: 120_000,
      maxOutputBytes: 1_048_576,
      envAllowlist: ['PATH', 'HOME', 'LANG'],
    });
  });

  /**
   * **The same trap, sprung on the new bound** (ADR-0058 D-E). ADR-0026 D-E
   * fixed this for the other three, and a fourth bound that the carry does not
   * know about fails exactly the same way: an unchanged rescan would propose
   * reverting an accepted declaration to nothing, the self-hosting fact
   * `rescan-proposes-no-change` would go red, and invariant 8 would be inverted
   * — the scanner silently rewriting reviewed configuration.
   */
  const DECLARED = {
    workerModelCatalogId: 'anthropic.claude-haiku-4-5',
    workerModelEffort: 'low',
    workerModelJustification: 'The cheapest tier that has finished this Brief unaided.',
  };

  async function projectWithDeclaredWorker() {
    const scanner = new BoundsHonouringScanner(['test']);
    const ports = createTestPorts({ scanner });
    const reviewed = { ...REVIEWED, ...DECLARED };
    const proposal = await proposeProfile(ports, {
      bindCommands: ['delegated-worker'],
      commandBounds: { 'delegated-worker': reviewed },
    });
    await acceptProfileProposal(ports, TEST_ENVELOPE, {
      proposal,
      reasonCode: 'reviewed-and-accepted',
      bindCommands: ['delegated-worker'],
      commandBounds: { 'delegated-worker': reviewed },
    });
    return { ports, scanner };
  }

  it('proposes no change on an unchanged rescan of a declared worker model', async () => {
    const { ports } = await projectWithDeclaredWorker();

    const preview = await previewProfile(ports);

    expect(preview.diff?.commands).toEqual([]);
    expect(preview.diff?.changed).toBe(false);
    expect(preview.proposal?.commands['delegated-worker']?.workerModel).toEqual({
      selection: { catalogId: 'anthropic.claude-haiku-4-5', effort: 'low' },
      justification: 'The cheapest tier that has finished this Brief unaided.',
    });
  });

  it('re-applies the accepted declaration to the rescan, in the three parts it is reviewed in', async () => {
    const { ports, scanner } = await projectWithDeclaredWorker();
    await previewProfile(ports);

    expect(scanner.seen.at(-1)?.commandBounds?.['delegated-worker']).toEqual({
      ...REVIEWED,
      ...DECLARED,
    });
    // And nothing is invented for a binding that declared none.
    expect(scanner.seen.at(-1)?.commandBounds?.['test']?.workerModelCatalogId).toBeUndefined();
  });

  it('lets one part of the declaration move while the other two stay accepted', async () => {
    const { ports } = await projectWithDeclaredWorker();

    // The property ADR-0026 D-E named for the other bounds, extended: a review
    // that names a tier leaves the effort and the reason exactly as accepted.
    // It is why the declaration is three flat bounds here and one nested object
    // in the contract.
    const preview = await previewProfile(ports, {
      commandBounds: { 'delegated-worker': { workerModelEffort: 'low' } },
    });
    expect(preview.diff?.changed).toBe(false);
    expect(preview.proposal?.commands['delegated-worker']?.workerModel?.justification).toBe(
      'The cheapest tier that has finished this Brief unaided.',
    );
  });

  it('lets an explicit flag override the carried-forward bound, and shows it moving', async () => {
    const { ports } = await projectWithReviewedWorker();

    const preview = await previewProfile(ports, {
      commandBounds: { 'delegated-worker': { timeoutMs: 1_800_000 } },
    });

    expect(preview.diff?.changed).toBe(true);
    expect(preview.diff?.commands).toHaveLength(1);
    const [change] = preview.diff?.commands ?? [];
    expect(change?.name).toBe('delegated-worker');
    expect(change?.change).toBe('changed');
    expect(change?.accepted?.timeoutMs).toBe(900_000);
    expect(change?.proposed?.timeoutMs).toBe(1_800_000);
    // An override names one bound; the two it did not name stay reviewed.
    expect(change?.proposed?.maxOutputBytes).toBe(REVIEWED.maxOutputBytes);
    expect(change?.proposed?.envAllowlist).toEqual(REVIEWED.envAllowlist);
  });
});

describe('invariant 8, enforced: the profile drift refusal and the digest-aware acceptance', () => {
  const FRESH_ENVELOPE = {
    actor: 'human:fabio',
    correlationId: 'corr-000000000002',
    causationId: 'corr-000000000002',
    idempotencyKey: 'idem-000000000002',
  };

  it('stops loading a hand-edited, schema-valid profile, naming the drift and the rescan', async () => {
    const ports = await acceptedProject();
    const store = ports.profiles as InMemoryProfileStore;
    const accepted = store.profile;
    if (!accepted) throw new Error('expected an accepted profile');
    store.profile = {
      ...accepted,
      commands: {
        test: { ...accepted.commands.test, timeoutMs: accepted.commands.test.timeoutMs + 1 },
      },
    };

    await expect(withReadSession(ports, listSignals)).rejects.toThrow(
      /changed since it was accepted/,
    );
    await expect(withReadSession(ports, listSignals)).rejects.toThrow(/continuity init/);
  });

  /**
   * C6b, the reachable failure C6a left (ADR-0024 D-F). The acceptance event
   * is persisted before the file it authorises — deliberately, and rightly. A
   * crash in that window used to leave the *previous* profile on disk beside a
   * newer accepted digest, and the next command refused with drift, blaming an
   * edit nobody made.
   *
   * Since `C03` the completion happens under the writer lock (ADR-0042 D-C).
   * What C6b decided is unchanged and is asserted in both halves here: a read
   * **proceeds** rather than refusing, and the file is finished from the record
   * that authorized it.
   */
  it('finishes an interrupted acceptance from the record that authorized it', async () => {
    const ports = await acceptedProject();
    const store = ports.profiles as InMemoryProfileStore;
    const first = store.profile;
    if (!first) throw new Error('expected an accepted profile');

    // Accept a second revision, then simulate the crash: the acceptance event
    // is in the ledger, and the file is still the previous accepted revision.
    const proposal = await proposeProfile(ports);
    const changed = {
      ...proposal,
      commands: {
        test: { ...proposal.commands.test, argv: ['npm', 'run', '--silent', 'test:hermetic'] },
      },
    };
    const accepted = await acceptProfileProposal(ports, FRESH_ENVELOPE, {
      proposal: changed,
      reasonCode: 'reviewed-and-accepted',
      testScript: 'test:hermetic',
    });
    store.profile = first;

    // It proceeds rather than refusing, and it answers from the accepted
    // bytes — the record is the authority, and it already carries them.
    await expect(withReadSession(ports, listSignals)).resolves.toEqual([]);
    expect((await requireAcceptedProfile(ports)).profileId).toBe(accepted.profile.profileId);
    // The read left the file where it found it. The next write session finishes
    // it, from the same record, holding the lock.
    expect(store.profile?.profileId).toBe(first.profileId);
    await submitSignal(ports, FRESH_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    expect(store.profile?.profileId).toBe(accepted.profile.profileId);
  });

  /**
   * F3 (ADR-0026 D-C) **closed**, and this test is where it was pinned open.
   *
   * Until 2026-07-30 the completion above was the one write this product
   * performed outside a write session: `requireAcceptedProfile` ran on
   * read-only queries too and was not wrapped in `withWriteSession`, so
   * `continuity list cases` wrote `profile.json` without the lock. The
   * behaviour was documented rather than fixed, and this test stated exactly
   * what it cost.
   *
   * `C03` moved it (ADR-0042 D-C). Everything F3 argued for is unchanged — the
   * bytes are the ones an acceptance already pinned, nothing is appended, and
   * refusing on a read path is still the obvious wrong answer, which the test
   * above asserts. What moved is **who writes**: the read observes, and the
   * next write session finishes the file while holding the lock.
   */
  it('leaves the completion to the writer lock, and appends nothing either way', async () => {
    const lock = new RecordingLock();
    const ports = await acceptedProject({ lock });
    const store = ports.profiles as InMemoryProfileStore;
    const ledger = ports.ledger as InMemoryLedger;
    const first = store.profile;
    if (!first) throw new Error('expected an accepted profile');

    const proposal = await proposeProfile(ports);
    const accepted = await acceptProfileProposal(ports, FRESH_ENVELOPE, {
      proposal: {
        ...proposal,
        commands: {
          test: { ...proposal.commands.test, argv: ['npm', 'run', '--silent', 'test:hermetic'] },
        },
      },
      reasonCode: 'reviewed-and-accepted',
      testScript: 'test:hermetic',
    });
    store.profile = first;

    // Everything the two acceptances did, and nothing after it.
    const eventsBefore = (await ledger.read()).length;
    const operationsBefore = [...lock.operations];

    await expect(withReadSession(ports, listCases)).resolves.toEqual([]);

    // The read wrote nothing and took nothing…
    expect(store.profile).toEqual(first);
    expect(lock.operations).toEqual(operationsBefore);
    expect(lock.held).toBe(false);
    // …and appended nothing, which was always true and stays true.
    expect((await ledger.read()).length).toBe(eventsBefore);

    // The next write session finishes it, holding the lock for the whole of
    // it, and still appends nothing but the transition its own command asked
    // for — the bytes were already accepted, so the completion can re-accept
    // nothing.
    const eventsAtSubmission = (await ledger.read()).length;
    await submitSignal(ports, FRESH_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    expect(store.profile?.profileId).toBe(accepted.profile.profileId);
    expect(lock.operations.slice(operationsBefore.length)).toEqual([
      'acquire:continuity.signal.submit',
      'release:continuity.signal.submit',
    ]);
    expect((await ledger.read()).length).toBe(eventsAtSubmission + 1);
  });

  it('still refuses bytes matching no accepted revision — that is a human edit', async () => {
    const ports = await acceptedProject();
    const store = ports.profiles as InMemoryProfileStore;
    const acceptedBytes = store.profile;
    if (!acceptedBytes) throw new Error('expected an accepted profile');
    store.profile = {
      ...acceptedBytes,
      commands: {
        test: {
          ...acceptedBytes.commands.test,
          timeoutMs: acceptedBytes.commands.test.timeoutMs + 1,
        },
      },
    };

    // Nobody accepted these bytes, so nothing about them is reconstructible
    // and the human decides. The refusal is exactly the one that has always
    // been right for this case.
    await expect(withReadSession(ports, listSignals)).rejects.toThrow(
      /changed since it was accepted/,
    );
  });

  it('still loads the untouched profile after the same walk', async () => {
    const ports = await acceptedProject();
    await expect(withReadSession(ports, listSignals)).resolves.toEqual([]);
  });

  it('refuses a profile file the ledger records no acceptance behind', async () => {
    const ports = createTestPorts();
    const accepted = await acceptedProject();
    const store = ports.profiles as InMemoryProfileStore;
    store.profile = (accepted.profiles as InMemoryProfileStore).profile;

    await expect(withReadSession(ports, listSignals)).rejects.toThrow(/no acceptance behind it/);
  });

  it('re-accepting unchanged content under a fresh key is the honest no-op', async () => {
    const ports = await acceptedProject();
    const ledger = ports.ledger as InMemoryLedger;
    const before = ledger.records.length;

    const retry = await acceptProfileProposal(ports, FRESH_ENVELOPE, {
      proposal: await proposeProfile(ports),
      reasonCode: 'matches-observed-facts',
    });

    expect(retry.alreadyAccepted).toBe(true);
    expect(ledger.records.length).toBe(before);
  });

  it('accepts a changed proposal as a new version with its own Decision, never a rewrite', async () => {
    const ports = await acceptedProject();
    const store = ports.profiles as InMemoryProfileStore;
    const first = store.profile;
    if (!first) throw new Error('expected an accepted profile');
    const proposal = await proposeProfile(ports);
    const changed = {
      ...proposal,
      commands: {
        test: {
          ...proposal.commands.test,
          argv: ['npm', 'run', '--silent', 'test:hermetic'],
        },
      },
    };

    const result = await acceptProfileProposal(ports, FRESH_ENVELOPE, {
      proposal: changed,
      reasonCode: 'reviewed-and-accepted',
      testScript: 'test:hermetic',
    });

    expect(result.alreadyAccepted).toBe(false);
    expect(result.supersededProfileId).toBe(first.profileId);
    expect(result.profile.profileId).not.toBe(first.profileId);
    expect(result.decision.decisionId).not.toBe(first.decisionId);
    // The Decision summary names what changed — the diff in words, and since
    // ADR-0026 D-D that means every reviewed value that moved, not only argv.
    expect(result.decision.summary).toContain(`superseding ${first.profileId}`);
    expect(result.decision.summary).toContain(
      'command "test" changed: argv npm run --silent test → npm run --silent test:hermetic',
    );
    // The file now holds the new version, written after the Decision.
    expect(store.profile?.profileId).toBe(result.profile.profileId);

    const events = await (ports.ledger as InMemoryLedger).read();
    const acceptances = events.filter((event) => event.type === 'profile.accepted');
    expect(acceptances).toHaveLength(2);
    const second = acceptances[1];
    if (second?.type !== 'profile.accepted') throw new Error('expected profile.accepted');
    expect(second.data.supersedesProfileId).toBe(first.profileId);
    const firstAcceptance = acceptances[0];
    if (firstAcceptance?.type !== 'profile.accepted') throw new Error('expected profile.accepted');
    expect(firstAcceptance.data.supersedesProfileId).toBeUndefined();

    // The rescan-and-accept loop closes: the superseding profile loads.
    await expect(withReadSession(ports, listSignals)).resolves.toEqual([]);
  });

  it('leaves the accepted file untouched when the superseding transition cannot be persisted', async () => {
    const ports = await acceptedProject();
    const store = ports.profiles as InMemoryProfileStore;
    const first = store.profile;
    const proposal = await proposeProfile(ports);
    const changed = {
      ...proposal,
      commands: {
        test: { ...proposal.commands.test, timeoutMs: proposal.commands.test.timeoutMs + 1 },
      },
    };
    const failing: ApplicationPorts = { ...ports, ledger: new FailingLedger(ports.ledger) };

    await expect(
      acceptProfileProposal(failing, FRESH_ENVELOPE, {
        proposal: changed,
        reasonCode: 'reviewed-and-accepted',
      }),
    ).rejects.toThrow(PersistenceError);
    // Product truth failed to persist, so the reviewed configuration did not move.
    expect(store.profile).toEqual(first);
  });

  it('refuses to compare a rescan against a hand-edited file: the basis must be accepted bytes', async () => {
    const ports = await acceptedProject();
    const store = ports.profiles as InMemoryProfileStore;
    const accepted = store.profile;
    if (!accepted) throw new Error('expected an accepted profile');
    store.profile = { ...accepted, projectName: 'edited-by-hand' };

    await expect(
      acceptProfileProposal(ports, FRESH_ENVELOPE, {
        proposal: await proposeProfile(ports),
        reasonCode: 'matches-observed-facts',
      }),
    ).rejects.toThrow(/changed since it was accepted/);
  });
});

describe('usage failures', () => {
  it('names `continuity init` when no reviewed Project Profile exists', async () => {
    const ports = createTestPorts();
    await expect(submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE })).rejects.toThrow(
      /continuity init/,
    );
  });

  it('rejects a Decision reason code outside the bounded allowlist', async () => {
    const ports = await acceptedProject();
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(
      acceptCaseCommand(ports, TEST_ENVELOPE, { caseId: opened.caseId, reasonCode: 'because' }),
    ).rejects.toThrow(/Unknown Decision reason code/);
  });

  it('rejects a Signal envelope that fails its schema', async () => {
    const ports = await acceptedProject();
    await expect(
      submitSignal(ports, TEST_ENVELOPE, {
        envelope: {
          ...SIGNAL_ENVELOPE,
          data: { ...SIGNAL_ENVELOPE.data, mutation_authority: true },
        },
      }),
    ).rejects.toThrow(UsageError);
  });

  it('rejects Check parameters that the Check definition does not accept', async () => {
    const ports = await acceptedProject();
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');

    await expect(
      openCaseCommand(ports, TEST_ENVELOPE, {
        fromSignalId: submitted.signal.signalId,
        title: 'Verify',
        intendedOutcome: 'Verified',
        conditionStatement: 'The declared test passes.',
        checkId: CHECK_ID,
        checkVersion: '1.0.0',
        params: { wrong_key: TEST_NAME },
      }),
    ).rejects.toThrow(/params for official.declared-test-passes/);
  });
});

/**
 * The publish grant (ADR-0029 D-B). It is a second entry in the Decision's
 * existing `scope` array — no new field, no new schema, no envelope move — and
 * it enters only by a human typing `--may-publish`.
 */
describe('the grant: a Case acceptance that names an effect it authorises', () => {
  const walkToOpenedCase = async (ports: ApplicationPorts) => {
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    return openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      title: 'Verify the declared outbox test',
      intendedOutcome: 'The declared outbox test passes with Proof.',
      conditionStatement: `The declared test "${TEST_NAME}" passes.`,
      checkId: CHECK_ID,
      checkVersion: '1.0.0',
      params: { test_name: TEST_NAME },
    });
  };

  it('records no grant unless a human asked for one', async () => {
    const ports = await acceptedProject();
    const opened = await walkToOpenedCase(ports);
    const accepted = await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
    });

    expect(accepted.decision.scope).toEqual([`case:${opened.case.caseId}`]);
    expect(readPublishGrant(accepted.decision)).toBeNull();
    expect(accepted.grant).toBeUndefined();
    expect(accepted.decision.summary).not.toContain('publish');
  });

  it('adds one scope entry, and says in the summary what it permits', async () => {
    const ports = await acceptedProject({
      publication: new StubPublication({
        target: { container: 'octo/tiny-orders', host: 'github.com' },
      }),
    });
    const opened = await walkToOpenedCase(ports);
    const accepted = await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
      mayPublish: true,
    });

    expect(accepted.decision.scope).toEqual([
      `case:${opened.case.caseId}`,
      'publish:github:octo/tiny-orders',
    ]);
    expect(readPublishGrant(accepted.decision)).toEqual({
      provider: 'github',
      container: 'octo/tiny-orders',
      entry: 'publish:github:octo/tiny-orders',
    });
    expect(accepted.decision.summary).toContain(
      publishGrantSentence('github.com', 'octo/tiny-orders'),
    );
    // The recorded Decision is still schema-valid: `scope` has been a non-empty
    // array of strings since increment 1, so nothing here is a schema change.
    expect(validateRecord('decision.schema.json', toRecord(accepted.decision)).valid).toBe(true);
  });

  /**
   * A grant names **where**, and the where is resolved from the repository
   * rather than typed. A repository that cannot say where refuses having
   * recorded nothing at all — not a half-written acceptance.
   */
  it('refuses a grant it cannot resolve, and records nothing', async () => {
    const ports = await acceptedProject({
      publication: new StubPublication({ refuseTarget: 'This repository has no `origin` remote.' }),
    });
    const opened = await walkToOpenedCase(ports);
    const before = (await ports.ledger.read()).length;

    await expect(
      acceptCaseCommand(ports, TEST_ENVELOPE, {
        caseId: opened.case.caseId,
        reasonCode: 'outcome-agreed',
        mayPublish: true,
      }),
    ).rejects.toThrow(/no `origin` remote/);
    expect((await ports.ledger.read()).length).toBe(before);
    expect((await readState(ports)).cases.get(opened.case.caseId)?.acceptance).toBe('proposed');
  });

  /**
   * The honest edge, pinned rather than left to be discovered: the permission
   * belongs to the Case, and a later acceptance supersedes an earlier one
   * because `run start` reads the last Decision.
   */
  it('withdraws a grant by accepting again, which is a recorded fact and not an edit', async () => {
    const ports = await acceptedProject({ publication: new StubPublication() });
    const opened = await walkToOpenedCase(ports);
    const granted = await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
      mayPublish: true,
    });
    // A second acceptance needs a fresh idempotency key: the same one re-mints
    // the same Decision id and lands on the engine's existing-state guard.
    const withdrawn = await acceptCaseCommand(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-000000000002' },
      { caseId: opened.case.caseId, reasonCode: 'scope-confirmed' },
    );

    const state = await readState(ports);
    const decisionIds = state.cases.get(opened.case.caseId)?.decisionIds ?? [];
    expect(decisionIds.at(-1)).toBe(withdrawn.decision.decisionId);
    expect(readPublishGrant(withdrawn.decision)).toBeNull();
    // The earlier grant is still in the ledger, unrewritten: what changed is
    // which Decision the next Run acts under.
    expect(readPublishGrant(granted.decision)).not.toBeNull();
    expect(state.decisions.get(granted.decision.decisionId)?.scope).toContain(
      'publish:github:octo/tiny-orders',
    );
  });

  it('shows the grant, and its standing, on `inspect case`', async () => {
    const ports = await acceptedProject({ publication: new StubPublication() });
    const opened = await walkToOpenedCase(ports);
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
      mayPublish: true,
    });

    // Typed since increment 32: the grant is a field access, never a cast.
    const inspected = await withReadSession(ports, (session) =>
      inspectCase(session, opened.case.caseId),
    );
    expect(inspected.publishGrant).toMatchObject({
      provider: 'github',
      container: 'octo/tiny-orders',
      scopeEntry: 'publish:github:octo/tiny-orders',
    });
    expect(inspected.publishGrant?.permits).toContain('it may not merge');
  });
});

/**
 * **Durable Run resumption** (ADR-0034): what a continuation carries, what it
 * redoes, and what it refuses.
 *
 * The plan's own decisions are unit-tested in `application/resume-plan.test.ts`,
 * from the record alone. What is asserted here is the other half — that
 * `startRunCommand` honours them, that the record afterwards says which steps
 * were replayed and which were run, and that the two refusals judged **inside**
 * the write session are judged there.
 */
describe('a resumed Run continues the one it names, and carries only a recorded answer', () => {
  /** An accepted project whose Case declares the grounding Check. */
  async function resumableProject(overrides: TestPortsOverrides = {}) {
    const runLock = new RecordingLock(4242);
    const ports = await acceptedProject({
      runLock,
      definitions: new StubDefinitions(AGENT_PROCEDURE, GROUNDING_CHECK),
      ...overrides,
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      title: 'Name the declared tests that stand behind the outcome',
      intendedOutcome: 'The assertions that stand behind the outcome are named from the report.',
      conditionStatement: 'Every assertion the agent step cited appears verbatim in the report.',
      checkId: GROUNDING_CHECK_ID,
      checkVersion: '1.0.0',
      params: {},
    });
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
    });
    return { ports, runLock, caseId: opened.case.caseId };
  }

  /** A Check evaluator that dies, so the Run's process ends after the answer recorded. */
  class DyingEvaluator implements CheckEvaluatorPort {
    async evaluate(): Promise<CheckEvaluation> {
      throw new Error('the process died while the Check was being evaluated');
    }
  }

  /**
   * A Run whose process died **after** its inference step recorded: the command
   * ran, the answer is on the record, and the Check never reached a verdict.
   */
  async function interruptedRun(overrides: TestPortsOverrides = {}) {
    const project = await resumableProject({ checks: new DyingEvaluator(), ...overrides });
    await expect(
      startRunCommand(project.ports, TEST_ENVELOPE, {
        caseId: project.caseId,
        procedureId: AGENT_PROCEDURE.procedureId,
        procedureVersion: AGENT_PROCEDURE.version,
      }),
    ).rejects.toThrow(/the process died/);
    // Its process is gone — the run lock it held was released as the Run
    // unwound — so the next command that opens a write session records it.
    // Nothing here decides that; the liveness rule does.
    const before = await readState(project.ports);
    const priorRunId = [...before.runs.keys()][0] ?? '';
    return { ...project, priorRunId };
  }

  it('replays the recorded answer without invoking a model, and re-runs everything else', async () => {
    const { ports, caseId, priorRunId } = await interruptedRun();

    // The declared source is deliberately unavailable for the continuation. If
    // the answer came from anywhere but the record, this Run would fail closed
    // with `agent-unavailable`.
    const commands = new StubCommandRunner();
    const resumed = await startRunCommand(
      {
        ...ports,
        commands,
        checks: new StubCheckEvaluator(),
        models: new UnavailableModelInvocation(),
      },
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
      { resumeRunId: priorRunId },
    );

    expect(resumed.execution).toBe('succeeded');
    expect(resumed.verification).toBe('passed');
    // The Case and the Procedure version were never retyped: they came off the
    // record of the Run this attempt continues.
    expect(resumed.run.caseId).toBe(caseId);
    expect(resumed.run.procedureId).toBe(AGENT_PROCEDURE.procedureId);
    // A new Run that names the one it continues — its own id, its own attempt.
    expect(resumed.run.runId).not.toBe(priorRunId);
    expect(resumed.run.resumesRunId).toBe(priorRunId);
    expect(resumed.run.attempt).toBe(2);

    // The command was re-run, always: its report is not product truth and the
    // tree it wrote is nowhere on the record.
    expect(commands.calls).toBe(1);

    const replayed = resumed.steps.filter((step) => step.replayedFrom !== undefined);
    const reRun = resumed.steps.filter((step) => step.replayedFrom === undefined);
    expect(replayed).toHaveLength(1);
    expect(replayed[0]?.stepId).toBe('name-verifying-tests');
    expect(replayed[0]?.replayedFrom).toEqual({ runId: priorRunId, stepIndex: 2 });
    expect(replayed[0]?.action).toContain('No model was invoked');
    // The prior Run's execution travels verbatim, so the record never claims a
    // model was consulted here.
    expect(replayed[0]?.execution?.modelId).toBe('recorded.no-model-invoked');
    // The command step and the Check step: both this Run's own.
    expect(reRun.map((step) => step.executor)).toEqual(['command', 'check']);
  });

  it('carries no verification: every Check result is the resumed Run’s own', async () => {
    const { ports, priorRunId } = await interruptedRun();
    const resumed = await startRunCommand(
      { ...ports, checks: new StubCheckEvaluator(), models: new UnavailableModelInvocation() },
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
      { resumeRunId: priorRunId },
    );

    const state = await readState(ports);
    const prior = state.runs.get(priorRunId);
    // The interrupted Run reached no verdict, and still has not.
    expect(prior?.execution).toBe('interrupted');
    expect(prior?.checkResults).toHaveLength(0);
    // Every result the resumed Run reports it produced itself, in this process.
    expect(resumed.checkResults).toHaveLength(1);
    expect(resumed.checkResults[0]?.resultId).toBeDefined();
    expect(
      state.runs.get(resumed.run.runId)?.checkResults.map((result) => result.resultId),
    ).toEqual(resumed.checkResults.map((result) => result.resultId));
  });

  it('records the step indices as its own, running 1..n from the start', async () => {
    const { ports, priorRunId } = await interruptedRun();
    const resumed = await startRunCommand(
      { ...ports, checks: new StubCheckEvaluator(), models: new UnavailableModelInvocation() },
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
      { resumeRunId: priorRunId },
    );
    expect(resumed.steps.map((step) => step.stepIndex)).toEqual([1, 2, 3]);
  });

  /**
   * Invariant 4, in a form it has not been exercised in: a Case Decision
   * authorises *work on this Case*, not one Run — so a continuation cites the
   * **latest** acceptance, read fresh, and the record shows both. Citing the
   * prior Run's Decision would be the leak: an acceptance a human has since
   * superseded would keep authorising work.
   */
  it('cites the Case’s latest Decision, which may not be the one it continues', async () => {
    const { ports, caseId, priorRunId } = await interruptedRun();
    const superseding = await acceptCaseCommand(
      ports,
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-supersede' },
      { caseId, reasonCode: 'scope-confirmed' },
    );

    const resumed = await startRunCommand(
      { ...ports, checks: new StubCheckEvaluator(), models: new UnavailableModelInvocation() },
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
      { resumeRunId: priorRunId },
    );

    const state = await readState(ports);
    expect(resumed.run.decisionId).toBe(superseding.decision.decisionId);
    expect(resumed.run.decisionId).not.toBe(state.runs.get(priorRunId)?.record.decisionId);
  });

  it('records its own source revision rather than inheriting one, and refuses no drift', async () => {
    const { ports, priorRunId } = await interruptedRun();
    const resumed = await startRunCommand(
      {
        ...ports,
        checks: new StubCheckEvaluator(),
        models: new UnavailableModelInvocation(),
        // The tree moved between the interruption and the continuation. Every
        // consequence of that passes through a Check, and every Check is
        // re-evaluated against the tree this Run actually ran on — so C4 is
        // satisfied and revision drift does not refuse (ADR-0034 D-E).
        sourceRevision: { read: async () => ({ head: '1'.repeat(40), dirty: true }) },
      },
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
      { resumeRunId: priorRunId },
    );
    expect(resumed.run.sourceRevision).toEqual({ head: '1'.repeat(40), dirty: true });
    const state = await readState(ports);
    expect(state.runs.get(priorRunId)?.record.sourceRevision).toEqual({
      head: 'f'.repeat(40),
      dirty: false,
    });
  });

  it('leaves the interrupted Run’s recorded lines exactly as they were', async () => {
    const { ports, priorRunId } = await interruptedRun();
    const before = (await ports.ledger.read()).map((event) => JSON.stringify(event));
    await startRunCommand(
      { ...ports, checks: new StubCheckEvaluator(), models: new UnavailableModelInvocation() },
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
      { resumeRunId: priorRunId },
    );
    const after = (await ports.ledger.read()).map((event) => JSON.stringify(event));
    expect(after.slice(0, before.length)).toEqual(before);
  });

  /**
   * Refusal 2, judged **inside the write session**: the state it reads can
   * change between the lockless read and the transition, and the sweep that
   * makes an abandoned Run `interrupted` happens in that same session.
   */
  it('refuses a Run that already succeeded, at exit 2, having recorded nothing', async () => {
    const { ports, priorRunId } = await interruptedRun();
    const resumed = await startRunCommand(
      { ...ports, checks: new StubCheckEvaluator(), models: new UnavailableModelInvocation() },
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
      { resumeRunId: priorRunId },
    );
    const before = (await ports.ledger.read()).length;

    await expect(
      startRunCommand(
        { ...ports, checks: new StubCheckEvaluator() },
        { ...TEST_ENVELOPE, idempotencyKey: 'idem-again' },
        { resumeRunId: resumed.run.runId },
      ),
    ).rejects.toMatchObject({ exitCode: 2, message: expect.stringContaining('succeeded') });
    expect((await ports.ledger.read()).length).toBe(before);
  });

  /**
   * Refusal 4's product-Procedure case, which is the one that is real rather
   * than theoretical: a **product-shipped** Procedure whose bytes changed
   * because the binary was upgraded between the interruption and the
   * resumption. Nothing else in the product would notice, and it is not
   * stageable at a packed CLI — so it is proved here, with a doubled
   * definitions port that loads the same definition at a different digest.
   */
  it('refuses a product Procedure whose bytes moved under it, naming both digests', async () => {
    const { ports, priorRunId } = await interruptedRun();
    const upgraded: DefinitionSourcePort = {
      loadProcedure: async (id, version) => ({
        ...(await ports.definitions.loadProcedure(id, version)),
        digest: `sha256:${'e'.repeat(64)}`,
      }),
      loadCheck: (id, version) => ports.definitions.loadCheck(id, version),
      loadModelCatalog: () => ports.definitions.loadModelCatalog(),
    };
    const before = (await ports.ledger.read()).length;

    await expect(
      startRunCommand(
        { ...ports, definitions: upgraded },
        { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
        { resumeRunId: priorRunId },
      ),
    ).rejects.toMatchObject({
      exitCode: 2,
      message: expect.stringContaining(`sha256:${'e'.repeat(64)}`),
    });
    expect((await ports.ledger.read()).length).toBe(before);
  });

  it('refuses a Check whose bytes moved under it, naming the Check and both digests', async () => {
    const { ports, priorRunId } = await interruptedRun();
    const upgraded: DefinitionSourcePort = {
      loadProcedure: (id, version) => ports.definitions.loadProcedure(id, version),
      loadCheck: async (id, version) => ({
        ...(await ports.definitions.loadCheck(id, version)),
        digest: `sha256:${'d'.repeat(64)}`,
      }),
      loadModelCatalog: () => ports.definitions.loadModelCatalog(),
    };

    await expect(
      startRunCommand(
        { ...ports, definitions: upgraded },
        { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
        { resumeRunId: priorRunId },
      ),
    ).rejects.toMatchObject({
      exitCode: 2,
      message: expect.stringContaining(GROUNDING_CHECK_ID),
    });
  });

  /**
   * Until 2026-07-31 this asserted that a delegated Procedure refuses because
   * "the standalone clone is destroyed when the Run ends". ADR-0048 D-D moved
   * the fact the refusal is about, from the **definition** to the **record**:
   * this Procedure declares no publish step, so ADR-0046 D-I stores no artifact
   * for it, so there is nothing to restore and it still refuses — by the reason
   * that is actually true of it.
   */
  it('refuses a delegated Run whose record names no candidate, before anything is written', async () => {
    const runLock = new RecordingLock(4242);
    const ports = await acceptedProject({
      runLock,
      scanner: new StubScanner({
        ...PROPOSAL,
        commands: { ...PROPOSAL.commands, worker: WORKER_COMMAND },
      }),
      definitions: new StubDefinitions(DELEGATION_PROCEDURE),
      workspace: new StubWorkspace(),
      checks: new DyingEvaluator(),
    });
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(
      startRunCommand(ports, TEST_ENVELOPE, {
        caseId: opened.caseId,
        procedureId: DELEGATION_PROCEDURE.procedureId,
        procedureVersion: DELEGATION_PROCEDURE.version,
      }),
    ).rejects.toThrow(/the process died/);
    const priorRunId = [...(await readState(ports)).runs.keys()][0] ?? '';

    await expect(
      startRunCommand(
        ports,
        { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
        { resumeRunId: priorRunId },
      ),
    ).rejects.toMatchObject({
      exitCode: 2,
      message: expect.stringContaining('no durable candidate'),
    });
  });

  it('refuses an unknown Run id, having read nothing else', async () => {
    const { ports } = await resumableProject();
    await expect(
      startRunCommand(ports, TEST_ENVELOPE, { resumeRunId: 'run-ffffffffffff' }),
    ).rejects.toMatchObject({
      exitCode: 2,
      message: expect.stringContaining('continuity list runs'),
    });
  });

  it('refuses a Run whose record carries nothing to continue, printing the fresh-attempt line', async () => {
    const runLock = new RecordingLock(4242);
    const ports = await acceptedProject({ runLock, checks: new DyingEvaluator() });
    const { case: opened } = await walkToAcceptedCase(ports);
    await expect(startOfficialRun(ports, opened.caseId)).rejects.toThrow(/the process died/);
    const priorRunId = [...(await readState(ports)).runs.keys()][0] ?? '';

    await expect(
      startRunCommand(
        ports,
        { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
        { resumeRunId: priorRunId },
      ),
    ).rejects.toMatchObject({
      exitCode: 2,
      message: expect.stringContaining('A fresh attempt is the same act, and it is the act.'),
    });
  });

  it('refuses a Case a later Run has completed', async () => {
    const { ports, caseId, priorRunId } = await interruptedRun();
    // A fresh attempt verifies the Case while the interrupted Run stays where
    // it is. Continuing it afterwards would be authorising nothing.
    const fresh = await startRunCommand(
      { ...ports, checks: new StubCheckEvaluator() },
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-fresh' },
      {
        caseId,
        procedureId: AGENT_PROCEDURE.procedureId,
        procedureVersion: AGENT_PROCEDURE.version,
      },
    );
    expect(fresh.verification).toBe('passed');

    await expect(
      startRunCommand(
        { ...ports, checks: new StubCheckEvaluator(), models: new UnavailableModelInvocation() },
        { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
        { resumeRunId: priorRunId },
      ),
    ).rejects.toMatchObject({ exitCode: 2, message: expect.stringContaining('a new Case') });
  });

  it('carries the chain into the run explanation, and marks the replayed step', async () => {
    const { ports, priorRunId } = await interruptedRun();
    const resumed = await startRunCommand(
      { ...ports, checks: new StubCheckEvaluator(), models: new UnavailableModelInvocation() },
      { ...TEST_ENVELOPE, idempotencyKey: 'idem-resume' },
      { resumeRunId: priorRunId },
    );
    const explanation = await withReadSession(ports, (session) =>
      explainRun(session, resumed.run.runId, {
        capturePolicy: 'standard',
        projectRoot: '/tmp/project',
      }),
    );

    expect(validateRecord('run-explanation.schema.json', toRecord(explanation))).toEqual({
      valid: true,
    });
    // The literal moved to 0.7.0 in increment 34, when the candidate identity
    // entered the delegation details (ADR-0057 D-D), and to 0.8.0 in increment
    // 35, when what a worker binding asked for did (ADR-0058 D-I); what this
    // pins is unchanged.
    expect(explanation.schemaVersion).toBe('0.8.0');
    expect(explanation.resumesRunId).toBe(priorRunId);
    const marked = explanation.steps.filter((step) => step.replayedFrom !== undefined);
    expect(marked).toHaveLength(1);
    expect(marked[0]?.replayedFrom).toEqual({ runId: priorRunId, stepIndex: 2 });

    // The Run it continues names no predecessor, and says so by absence.
    const prior = await withReadSession(ports, (session) =>
      explainRun(session, priorRunId, {
        capturePolicy: 'standard',
        projectRoot: '/tmp/project',
      }),
    );
    expect(prior).not.toHaveProperty('resumesRunId');
  });
});

describe('the structured Run explanation', () => {
  const validate = (explanation: unknown) =>
    validateRecord('run-explanation.schema.json', toRecord(explanation));

  it('validates against the shared contract and omits the guard it does not implement', async () => {
    const ports = await acceptedProject();
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);

    const explanation = await withReadSession(ports, (session) =>
      explainRun(session, result.run.runId, {
        capturePolicy: 'standard',
        projectRoot: '/tmp/consumer',
      }),
    );

    const validation = validate(explanation);
    expect(validation, JSON.stringify(validation)).toMatchObject({ valid: true });
    // The literal moved to 0.7.0 in increment 34, when the candidate identity
    // entered the delegation details (ADR-0057 D-D), and to 0.8.0 in increment
    // 35, when what a worker binding asked for did (ADR-0058 D-I); what this
    // pins is unchanged.
    expect(explanation.schemaVersion).toBe('0.8.0');
    // No FeedbackGuard exists, so no report about one is emitted (ADR-0009).
    expect(explanation).not.toHaveProperty('feedbackSafety');
    expect(explanation.diagnostics).toMatchObject({
      bundleAvailable: false,
      expiresAt: null,
      optionalTelemetryRecordCount: 0,
      verbosityChangesTruth: false,
    });
  });

  it('reports a blocked Case honestly, including the Check that did not pass', async () => {
    const ports = await acceptedProject({
      commands: new StubCommandRunner({
        stdout: `TAP version 13\nok 1 - ${TEST_NAME} # SKIP seeded drift\n1..1\n`,
      }),
      checks: new StubCheckEvaluator({
        status: 'failed',
        reasonCode: 'test-skipped',
        detail: 'The declared assertion carried a # SKIP directive.',
      }),
    });
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);

    const explanation = await withReadSession(ports, (session) =>
      explainRun(session, result.run.runId, {
        capturePolicy: 'standard',
        projectRoot: '/tmp/consumer',
      }),
    );

    const validation = validate(explanation);
    expect(validation, JSON.stringify(validation)).toMatchObject({ valid: true });
    expect(explanation.reasonCodes).toContain('test-skipped');
    expect(explanation.checks[0]?.status).toBe('failed');
    expect(explanation.checks[0]?.proof).toHaveLength(1);
    // The step names the result it recorded, and the result carries the Proof.
    const checkStep = explanation.steps.find((step) => step.executor === 'check');
    expect(checkStep?.details).toEqual({
      kind: 'check',
      resultId: explanation.checks[0]?.resultId,
    });
  });

  it('redacts absolute paths out of the bounded preview', async () => {
    const ports = await acceptedProject({
      commands: new StubCommandRunner({
        stdout: `TAP version 13\n# at /tmp/consumer/src/orders.test.ts\n# and /Users/someone/elsewhere\nok 1 - ${TEST_NAME}\n1..1\n`,
      }),
    });
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);

    const explanation = await withReadSession(ports, (session) =>
      explainRun(session, result.run.runId, {
        capturePolicy: 'standard',
        projectRoot: '/tmp/consumer',
      }),
    );

    const preview = explanation.steps.find((step) => step.boundedOutput)?.boundedOutput ?? '';
    expect(preview).toContain('<project>/src/orders.test.ts');
    expect(preview).not.toContain('/Users/someone');
    expect(explanation.diagnostics.redactionCount).toBeGreaterThan(0);
  });
});

describe('the inference surface: brief and submit', () => {
  /** An accepted project whose Case declares the grounding Check and whose
   *  Procedure routes the agent step through the submission channel. */
  async function externalAgentCase(overrides: TestPortsOverrides = {}) {
    const ports = await acceptedProject({
      definitions: new StubDefinitions(EXTERNAL_AGENT_PROCEDURE, GROUNDING_CHECK),
      ...overrides,
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      title: 'Name the declared tests that stand behind the outcome',
      intendedOutcome: 'The assertions that stand behind the outcome are named from the report.',
      conditionStatement: 'Every assertion the agent step cited appears verbatim in the report.',
      checkId: GROUNDING_CHECK_ID,
      checkVersion: '1.0.0',
      params: {},
    });
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
    });
    return { ports, caseId: opened.case.caseId };
  }

  const PROCEDURE_REF = {
    procedureId: 'official.name-verifying-tests',
    procedureVersion: '1.1.0',
  };

  const submission = (caseId: string, extra: Record<string, unknown> = {}) => ({
    caseId,
    ...PROCEDURE_REF,
    stepId: null,
    citedAssertions: [TEST_NAME],
    reportedModelId: 'claude-fable-5',
    overwrite: false,
    ...extra,
  });

  it('briefs the pending step: objective verbatim, channel, advisory request, evidence', async () => {
    const { ports, caseId } = await externalAgentCase();
    const brief = await withReadSession(ports, (session) =>
      inferenceBrief(session, { caseId, ...PROCEDURE_REF }),
    );

    expect(brief.caseId).toBe(caseId);
    expect(brief.testCommand.join(' ')).toContain('npm run --silent test');
    expect(brief.steps).toHaveLength(1);
    const step = brief.steps[0];
    expect(step?.objective).toBe(AGENT_OBJECTIVE);
    expect(step?.answeredBy).toMatchObject({
      catalogId: 'external.agent-supplied',
      channel: 'agent-submission',
    });
    expect(step?.answeredBy.label).toContain('not verified');
    expect(step?.requested).toMatchObject({
      catalogId: 'anthropic.claude-haiku-4-5',
      effort: 'low',
    });
    expect(step?.answerRef).toBe('cited-assertions');
  });

  it('refuses to brief an unknown Case or a Procedure with no agent step', async () => {
    const { ports, caseId } = await externalAgentCase();
    await expect(
      withReadSession(ports, (session) =>
        inferenceBrief(session, { caseId: 'case-ffffffffffff', ...PROCEDURE_REF }),
      ),
    ).rejects.toThrow(/Unknown Case/);

    const commandOnly = await acceptedProject();
    const walked = await walkToAcceptedCase(commandOnly);
    await expect(
      withReadSession(commandOnly, (session) =>
        inferenceBrief(session, {
          caseId: walked.case.caseId,
          procedureId: 'official.verify-declared-test',
          procedureVersion: '1.0.0',
        }),
      ),
    ).rejects.toThrow(/declares no agent step/);
    void caseId;
  });

  it('writes a Case-bound, provenance-stamped, schema-valid submission and no ledger event', async () => {
    const store = new InMemorySubmissionStore();
    const { ports, caseId } = await externalAgentCase({ submissions: store });
    const eventsBefore = (await ports.ledger.read()).length;

    const result = await submitAgentAnswer(ports, TEST_ENVELOPE, submission(caseId));

    expect(result).toMatchObject({
      caseId,
      stepId: 'name-verifying-tests',
      objective: AGENT_OBJECTIVE,
      overwrote: false,
      provenance: {
        submittedBy: TEST_ENVELOPE.actor,
        reportedModelId: 'claude-fable-5',
        submittedAt: '2026-07-22T09:00:00.000Z',
      },
    });

    const written = JSON.parse(store.content ?? 'null') as Record<string, unknown>;
    expect(validateRecord('recorded-answers.schema.json', written)).toEqual({ valid: true });
    expect(written['schema_version']).toBe('0.2.0');
    const submissions = written['submissions'] as Record<string, Record<string, unknown>>;
    expect(Object.keys(submissions)).toEqual([caseId]);
    expect(submissions[caseId]?.[AGENT_OBJECTIVE]).toMatchObject({
      answer: { cited_assertions: [TEST_NAME] },
      provenance: { reported_model_id: 'claude-fable-5' },
    });

    // A submission is consumer input, not product truth.
    expect((await ports.ledger.read()).length).toBe(eventsBefore);
  });

  it('never overwrites an existing submission silently', async () => {
    const store = new InMemorySubmissionStore();
    const { ports, caseId } = await externalAgentCase({ submissions: store });
    await submitAgentAnswer(ports, TEST_ENVELOPE, submission(caseId));

    await expect(submitAgentAnswer(ports, TEST_ENVELOPE, submission(caseId))).rejects.toThrow(
      /never silent.*--overwrite/,
    );

    const replaced = await submitAgentAnswer(
      ports,
      TEST_ENVELOPE,
      submission(caseId, { citedAssertions: [], overwrite: true }),
    );
    expect(replaced.overwrote).toBe(true);
    const written = JSON.parse(store.content ?? 'null') as {
      submissions: Record<string, Record<string, { answer: { cited_assertions: string[] } }>>;
    };
    expect(written.submissions[caseId]?.[AGENT_OBJECTIVE]?.answer.cited_assertions).toEqual([]);
  });

  it('upgrades a 0.1.0 file to 0.2.0 while preserving the recorded answers byte for byte', async () => {
    const legacy = {
      schema_version: '0.1.0',
      answers: { [AGENT_OBJECTIVE]: { cited_assertions: ['a hand-written answer'] } },
    };
    const store = new InMemorySubmissionStore(JSON.stringify(legacy, null, 2));
    const { ports, caseId } = await externalAgentCase({ submissions: store });

    await submitAgentAnswer(ports, TEST_ENVELOPE, submission(caseId));

    const written = JSON.parse(store.content ?? 'null') as Record<string, unknown>;
    expect(written['schema_version']).toBe('0.2.0');
    expect(written['answers']).toEqual(legacy.answers);
    expect(validateRecord('recorded-answers.schema.json', written)).toEqual({ valid: true });
  });

  it('refuses the surface for a step not answered by agent submission', async () => {
    const store = new InMemorySubmissionStore();
    const ports = await acceptedProject({
      definitions: new StubDefinitions(AGENT_PROCEDURE, GROUNDING_CHECK),
      submissions: store,
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      title: 'A Case on the recorded channel',
      intendedOutcome: 'The recorded channel keeps its increment-3 semantics.',
      conditionStatement: 'Every cited assertion appears verbatim in the report.',
      checkId: GROUNDING_CHECK_ID,
      checkVersion: '1.0.0',
      params: {},
    });

    await expect(
      submitAgentAnswer(ports, TEST_ENVELOPE, {
        ...submission(opened.case.caseId),
        procedureVersion: '1.0.0',
      }),
    ).rejects.toThrow(/"replay" channel/);
    expect(store.writes).toBe(0);
  });

  it('fails fast on an answer outside the closed shape, before any write', async () => {
    const store = new InMemorySubmissionStore();
    const { ports, caseId } = await externalAgentCase({ submissions: store });
    await expect(
      submitAgentAnswer(
        ports,
        TEST_ENVELOPE,
        submission(caseId, { citedAssertions: ['a', 'b', 'c', 'd', 'e', 'f'] }),
      ),
    ).rejects.toThrow(/does not match the declared/);
    await expect(
      submitAgentAnswer(ports, TEST_ENVELOPE, submission(caseId, { reportedModelId: '  ' })),
    ).rejects.toThrow(/--reported-model/);
    expect(store.writes).toBe(0);
  });

  it('records provenance and the advisory request on the execution, and inspect labels them', async () => {
    const telemetry = new FakeTelemetry();
    const provenance = {
      submittedBy: 'agent:claude-code',
      reportedModelId: 'claude-fable-5',
      submittedAt: '2026-07-22T09:00:00.000Z',
    };
    const models: ModelInvocationPort = {
      invoke: async () => ({
        answer: { citedAssertions: [TEST_NAME] },
        provenance,
        usage: { inputTokens: 2900, outputTokens: 60 },
      }),
    };
    const { ports, caseId } = await externalAgentCase({ models, telemetry });
    const result = await startRunCommand(ports, TEST_ENVELOPE, { caseId, ...PROCEDURE_REF });

    expect(result.verification).toBe('passed');
    const step = result.steps.find((entry) => entry.executor === 'inference');
    expect(step?.execution?.provenance).toEqual(provenance);
    expect(step?.execution?.requested).toEqual({
      catalogId: 'anthropic.claude-haiku-4-5',
      effort: 'low',
    });

    // Usage is operational telemetry: a span attribute, never ledger truth.
    const stepSpan = telemetry.spans.find(
      (span) => span.attributes['gen_ai.usage.input_tokens'] !== undefined,
    );
    expect(stepSpan?.attributes['gen_ai.usage.input_tokens']).toBe('2900');
    expect(stepSpan?.attributes['gen_ai.usage.output_tokens']).toBe('60');
    const ledgerText = JSON.stringify(await ports.ledger.read());
    expect(ledgerText).not.toContain('usage');
    expect(ledgerText).not.toContain('2900');

    // Provenance display reads the ledger and carries its labels with it —
    // typed since increment 32, so the fields are accesses the checker judges.
    const inspected = await withReadSession(ports, (session) => inspectCase(session, caseId));
    const answers = inspected.agentAnswers;
    expect(answers).toHaveLength(1);
    expect(answers[0]).toMatchObject({
      stepId: 'name-verifying-tests',
      answeredBy: { id: 'external.agent-supplied' },
      catalogVersion: null,
    });
    expect(JSON.stringify(answers[0])).toContain('not verified');
    expect(JSON.stringify(answers[0])).toContain('Advisory');
  });

  it("records the router's catalog_version snapshot and surfaces it on inspect case and inspect run", async () => {
    const provenance = {
      submittedBy: 'agent:claude-code',
      reportedModelId: 'claude-fable-5',
      submittedAt: '2026-07-22T09:00:00.000Z',
    };
    const models: ModelInvocationPort = {
      invoke: async () => ({
        answer: { citedAssertions: [TEST_NAME] },
        provenance,
        catalogVersion: '1.2.0',
      }),
    };
    const { ports, caseId } = await externalAgentCase({ models });
    const result = await startRunCommand(ports, TEST_ENVELOPE, { caseId, ...PROCEDURE_REF });

    const inspected = await withReadSession(ports, (session) => inspectCase(session, caseId));
    expect(inspected.agentAnswers[0]).toMatchObject({
      catalogVersion: {
        version: '1.2.0',
        note: 'Resolved from Model Catalog v1.2.0 at the time this step ran.',
      },
    });

    const explanation = await withReadSession(ports, (session) =>
      explainRun(session, result.run.runId, {
        capturePolicy: 'standard',
        projectRoot: '/tmp/consumer',
      }),
    );
    const validation = validateRecord('run-explanation.schema.json', toRecord(explanation));
    expect(validation, JSON.stringify(validation)).toMatchObject({ valid: true });
    const agentStep = explanation.steps.find((step) => step.executor === 'inference');
    expect(agentStep?.execution).toMatchObject({ catalogVersion: '1.2.0' });
  });

  /**
   * The one named correctness gap, closed (ADR-0053 D-F item 3, ADR-0054 D-C):
   * the submission's locked section runs as a write session, so it performs the
   * two recoveries every other holder of the writer lock performs. The honest
   * post-fix sentence: a submission that finds an abandoned Run appends
   * **nothing beyond the sweep it was owed** — and one that finds nothing owed
   * appends nothing at all.
   */
  it('sweeps an abandoned Run before writing, and appends nothing beyond the sweep', async () => {
    const runLock = new RecordingLock(4242);
    const store = new InMemorySubmissionStore();
    const { ports, caseId } = await externalAgentCase({
      runLock,
      commands: new ThrowingCommandRunner(),
      submissions: store,
    });
    await expect(
      startRunCommand(ports, TEST_ENVELOPE, { caseId, ...PROCEDURE_REF }),
    ).rejects.toThrow(/the process died/);

    // The staging every sweep test uses: a run.started with no terminal event,
    // and a run-lock holder whose recorded pid is dead.
    runLock.plant();
    runLock.holderAlive = false;
    const before = (await ports.ledger.read()).map((event) => event.type);

    const result = await submitAgentAnswer(ports, TEST_ENVELOPE, submission(caseId));
    expect(result.caseId).toBe(caseId);
    expect(store.writes).toBe(1);

    // The submission succeeded, the abandoned Run is interrupted, and the
    // ledger gained exactly the sweep — the submission itself still appends
    // no event, because it is consumer input rather than product truth.
    const after = (await ports.ledger.read()).map((event) => event.type);
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after.slice(before.length)).toEqual(['run.interrupted']);
    expect(runLock.reclaimed).toHaveLength(1);
    const state = project(await ports.ledger.read());
    expect([...state.runs.values()][0]?.execution).toBe('interrupted');

    // The quiet case: nothing owed, nothing appended at all.
    const replaced = await submitAgentAnswer(
      ports,
      TEST_ENVELOPE,
      submission(caseId, { overwrite: true }),
    );
    expect(replaced.overwrote).toBe(true);
    expect((await ports.ledger.read()).map((event) => event.type)).toEqual(after);
  });
});
