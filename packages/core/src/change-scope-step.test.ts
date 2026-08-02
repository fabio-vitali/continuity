import type { ProcedureDefinition } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseFromProposal } from './application/cases.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { compileProcedure } from './application/procedure-plan.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import type { ApplicationPorts } from './ports.js';
import {
  createTestPorts,
  DELEGATION_PROCEDURE,
  OFFICIAL_CHECK,
  PROPOSAL,
  SCOPE_CHECK,
  SIGNAL_ENVELOPE,
  StubCheckEvaluator,
  StubDefinitions,
  StubScanner,
  StubWorkspace,
  TEST_ENVELOPE,
  WORKER_COMMAND,
} from './test-doubles.js';

/** Every Check this fixture knows about, as the compiler resolves them. */
const CHECKS = (checkId: string) =>
  ({
    [SCOPE_CHECK.checkId]: { definition: SCOPE_CHECK, digest: `sha256:${'a'.repeat(64)}` },
    [OFFICIAL_CHECK.checkId]: { definition: OFFICIAL_CHECK, digest: `sha256:${'b'.repeat(64)}` },
  })[checkId];

/** The reviewed bindings the delegating fixture needs: the suite, and a worker. */
const BOUND = { ...PROPOSAL.commands, worker: WORKER_COMMAND };

/**
 * The one compiler, driven the way the acceptance path drives it. Until `C06`
 * these assertions called `assertDelegationEvidenceRules` directly; the rule it
 * held is now one row of the dataflow table (ADR-0045 D-B) and the refusal is
 * the compiler's.
 */
const compile = (definition: ProcedureDefinition, checks: typeof CHECKS = CHECKS) =>
  compileProcedure({
    definition,
    commands: BOUND,
    checks,
    consequence: 'so it was not accepted',
  });

const scopeCheckStep = {
  stepId: 'evaluate-change-scope',
  title: 'Evaluate the scope Check',
  executor: 'check',
  checkId: SCOPE_CHECK.checkId,
  checkVersion: '1.0.0',
} as const;

const withSteps = (steps: ProcedureDefinition['steps']): ProcedureDefinition => ({
  ...DELEGATION_PROCEDURE,
  steps,
});

/**
 * A Check that judges a delegated change needs a delegated change to judge, and
 * a Procedure that cannot produce one is refused **when it is accepted** rather
 * than three minutes into a delegated Run (ADR-0035 D-F).
 */
describe('a scope Check is refused where it could never be evaluated', () => {
  const delegateStep = DELEGATION_PROCEDURE.steps[0];
  const commandStep = DELEGATION_PROCEDURE.steps[1];
  const declaredTestStep = DELEGATION_PROCEDURE.steps[2];
  if (!delegateStep || !commandStep || !declaredTestStep) throw new Error('fixture drift');

  it('refuses a scope Check with no delegation step before it, naming the Procedure and the step', () => {
    expect(() => compile(withSteps([commandStep, declaredTestStep, scopeCheckStep]))).toThrow(
      /step "evaluate-change-scope"/,
    );
    expect(() => compile(withSteps([commandStep, scopeCheckStep]))).toThrow(
      /reads what no earlier step produces/,
    );
  });

  it('refuses a delegation step that comes after the Check rather than before it', () => {
    expect(() => compile(withSteps([scopeCheckStep, delegateStep]))).toThrow(
      /reads what no earlier step produces/,
    );
  });

  it('accepts the shape it means: delegate, then judge what was delegated', () => {
    expect(() =>
      compile(withSteps([delegateStep, commandStep, declaredTestStep, scopeCheckStep])),
    ).not.toThrow();
  });

  it('says nothing about a Check that reads something else', () => {
    expect(() => compile(withSteps([commandStep, declaredTestStep]))).not.toThrow();
  });

  it('leaves an unresolvable Check to the rule that already refuses it by name', () => {
    expect(() => compile(withSteps([scopeCheckStep]), () => undefined)).not.toThrow();
  });
});

const SCOPE_PROCEDURE: ProcedureDefinition = {
  ...DELEGATION_PROCEDURE,
  procedureId: 'project.delegate-then-verify-scope',
  steps: [...DELEGATION_PROCEDURE.steps, scopeCheckStep],
};

const WORKER_PROFILE = { ...PROPOSAL, commands: { ...PROPOSAL.commands, worker: WORKER_COMMAND } };

async function scopedProject(evaluator: StubCheckEvaluator): Promise<ApplicationPorts> {
  const ports = createTestPorts({
    definitions: new StubDefinitions(SCOPE_PROCEDURE, [OFFICIAL_CHECK, SCOPE_CHECK]),
    scanner: new StubScanner(WORKER_PROFILE),
    workspace: new StubWorkspace({
      diff: {
        changedPaths: ['src/outbox.ts'],
        pathsTruncated: false,
        filesChanged: 1,
        insertions: 3,
        deletions: 1,
        patch: 'diff --git a/src/outbox.ts b/src/outbox.ts\n',
      },
    }),
    checks: evaluator,
  });
  const proposal = await proposeProfile(ports);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal,
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

/**
 * What the Check is handed, and what its result cites. Both are the whole of the
 * design's load-bearing distinction: it **decides** from the runner's recorded
 * change list, and it **cites** the patch without reading it (ADR-0035 D-D).
 */
describe('what a scope Check reads, and what its result cites as Proof', () => {
  it('hands the evaluator the runner’s recorded change list, and cites the patch as Proof', async () => {
    const evaluator = new StubCheckEvaluator();
    const ports = await scopedProject(evaluator);

    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    // Two conditions, which is the shape the design asks a consumer for: one
    // about the substance, one about the scope. The proposal form is how a Case
    // with more than one condition is opened at all.
    const opened = await openCaseFromProposal(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      location: '.continuity/cases/outbox.case.json',
      document: {
        title: 'Fix the outbox and touch nothing else',
        intended_outcome: 'The declared outbox test passes, and only src/outbox.ts changed.',
        completion_conditions: [
          {
            condition_id: 'declared-completion',
            statement: 'The declared test passes.',
            checks: [
              {
                check_id: OFFICIAL_CHECK.checkId,
                version: '1.0.0',
                params: { test_name: 'orders outbox dispatches once' },
              },
            ],
          },
          {
            condition_id: 'declared-scope',
            statement: 'Only the declared file changed.',
            checks: [
              {
                check_id: SCOPE_CHECK.checkId,
                version: '1.0.0',
                params: { must_change: ['src/outbox.ts'], may_change: [] },
              },
            ],
          },
        ],
      },
    });
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
    });

    const run = await startRunCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      procedureId: SCOPE_PROCEDURE.procedureId,
      procedureVersion: SCOPE_PROCEDURE.version,
    });

    // What it was handed: Continuity's own observation of its own clone.
    expect(evaluator.lastRequest?.delegationDiff).toEqual({
      changedPaths: ['src/outbox.ts'],
      pathsTruncated: false,
    });
    // What it cites: the observed patch, and not the command's report. The
    // patch is Proof a person can open; the verdict never read it.
    const result = run.checkResults.find((entry) => entry.checkId === SCOPE_CHECK.checkId);
    expect(result?.proof).toHaveLength(1);
    expect(result?.proof[0]?.kind).toBe('workspace-diff');
    expect(result?.proof[0]?.producer).toBe('runner');
    // And the declared-test Check beside it still cites the report it read.
    const declared = run.checkResults.find((entry) => entry.checkId === OFFICIAL_CHECK.checkId);
    expect(declared?.proof[0]?.kind).toBe('command-stdout');
  });
});
