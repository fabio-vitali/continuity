import { validateRecord } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import {
  explainRun,
  inspectCase,
  listCases,
  listRuns,
  listSignals,
} from './application/queries.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import { PersistenceError, UsageError } from './errors.js';
import type { ApplicationPorts } from './ports.js';
import {
  countingIds,
  createTestPorts,
  FailingLedger,
  InMemoryLedger,
  InMemoryProfileStore,
  SIGNAL_ENVELOPE,
  StubCheckEvaluator,
  StubCommandRunner,
  TEST_ENVELOPE,
  type TestPortsOverrides,
} from './test-doubles.js';

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';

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

    expect(result.outcome).toBe('verified');
    const events = await ports.ledger.read();
    expect(events.map((event) => event.type)).toEqual([
      'decision.recorded',
      'profile.accepted',
      'signal.accepted',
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

    await expect(listSignals(ports)).resolves.toHaveLength(1);
    await expect(listCases(ports)).resolves.toMatchObject([{ stage: 'complete' }]);
    await expect(listRuns(ports)).resolves.toMatchObject([
      { status: 'complete', checksPassed: true },
    ]);
    await expect(inspectCase(ports, opened.caseId)).resolves.toMatchObject({ stage: 'complete' });
  });
});

describe('scenario B: the command passes and the Check does not', () => {
  it('leaves the Case blocked with an inspectable reason', async () => {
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

    expect(result.outcome).toBe('blocked');
    expect(result.steps.find((step) => step.executor === 'command')?.status).toBe('passed');
    expect(result.checkResults[0]).toMatchObject({ status: 'failed', reasonCode: 'test-skipped' });

    const cases = await listCases(ports);
    expect(cases[0]?.stage).toBe('blocked');
    const events = await ports.ledger.read();
    expect(events.at(-1)?.type).toBe('case.blocked');
    expect(events.some((event) => event.type === 'case.completed')).toBe(false);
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
    await expect(listSignals(ports)).resolves.toHaveLength(1);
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

describe('the structured Run explanation', () => {
  const validate = (explanation: unknown) =>
    validateRecord('run-explanation.schema.json', explanation);

  it('validates against the shared contract and omits the guard it does not implement', async () => {
    const ports = await acceptedProject();
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);

    const explanation = await explainRun(ports, result.run.runId, {
      capturePolicy: 'standard',
      projectRoot: '/tmp/consumer',
    });

    const validation = validate(explanation);
    expect(validation, JSON.stringify(validation)).toMatchObject({ valid: true });
    expect(explanation['schema_version']).toBe('0.2.0');
    // No FeedbackGuard exists, so no report about one is emitted (ADR-0009).
    expect(explanation).not.toHaveProperty('feedback_safety');
    expect(explanation['diagnostics']).toMatchObject({
      bundle_available: false,
      expires_at: null,
      optional_telemetry_record_count: 0,
      verbosity_changes_truth: false,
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

    const explanation = await explainRun(ports, result.run.runId, {
      capturePolicy: 'standard',
      projectRoot: '/tmp/consumer',
    });

    const validation = validate(explanation);
    expect(validation, JSON.stringify(validation)).toMatchObject({ valid: true });
    expect(explanation['reason_codes']).toContain('test-skipped');
    expect(explanation['reason_codes']).toContain('check-failed');
    const checks = explanation['checks'] as { status: string; proof: unknown[] }[];
    expect(checks[0]?.status).toBe('failed');
    expect(checks[0]?.proof).toHaveLength(1);
  });

  it('redacts absolute paths out of the bounded preview', async () => {
    const ports = await acceptedProject({
      commands: new StubCommandRunner({
        stdout: `TAP version 13\n# at /tmp/consumer/src/orders.test.ts\n# and /Users/someone/elsewhere\nok 1 - ${TEST_NAME}\n1..1\n`,
      }),
    });
    const { case: opened } = await walkToAcceptedCase(ports);
    const result = await startOfficialRun(ports, opened.caseId);

    const explanation = await explainRun(ports, result.run.runId, {
      capturePolicy: 'standard',
      projectRoot: '/tmp/consumer',
    });

    const steps = explanation['steps'] as { bounded_output?: string }[];
    const preview = steps.find((step) => step.bounded_output)?.bounded_output ?? '';
    expect(preview).toContain('<project>/src/orders.test.ts');
    expect(preview).not.toContain('/Users/someone');
    expect(
      (explanation['diagnostics'] as { redaction_count: number }).redaction_count,
    ).toBeGreaterThan(0);
  });
});
