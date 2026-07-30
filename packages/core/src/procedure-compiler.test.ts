import type { CheckDefinition, ProcedureDefinition } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { unhandledExecutor, type CompiledStep } from './application/procedure-plan.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import { UsageError } from './errors.js';
import type { ApplicationPorts, LockHandle, LockHolder, LockPort } from './ports.js';
import {
  createTestPorts,
  GROUNDING_CHECK,
  NoopLock,
  OFFICIAL_CHECK,
  PROPOSAL,
  SIGNAL_ENVELOPE,
  StubDefinitions,
  StubScanner,
  StubWorkspace,
  TEST_ENVELOPE,
  WORKER_COMMAND,
  type TestPortsOverrides,
} from './test-doubles.js';

/** The reviewed bindings a delegating Procedure needs: the suite, and a worker. */
const WORKER_PROFILE = { ...PROPOSAL, commands: { ...PROPOSAL.commands, worker: WORKER_COMMAND } };

/**
 * `C06`'s proofs (ADR-0045), and the deterministic fault matrix the
 * consolidation program wrote for this session before it started
 * (`consolidation-program.md` §6).
 *
 * **The two rules every proof here inherits from that section.** A fault is
 * injected by a **deterministic seam** — here a definition a test double lies
 * about, at a lock whose first acquisition runs one mutation — never by a sleep
 * or a timing window. And "nothing was appended" is always stated as *nothing
 * beyond the sweep it was owed*, because `withWriteSession` sweeps abandoned
 * Runs before its body runs.
 *
 * **The matrix's five rows, and where each is satisfied.** No row was removed.
 *
 * | §6 row                                                | Here                                                              |
 * | ------------------------------------------------------ | ------------------------------------------------------------------- |
 * | `inference` step with **no preceding command**        | "refuses an inference step that reads a report no step produced"  |
 * | `check` step whose **predecessor is missing**         | two tests — the command report, and the agent answer              |
 * | Any structural refusal **after `run.started`**        | "fails the Run closed when a definition changes under the plan"   |
 * | A **sixth executor kind**, at type level              | "the handler table is closed over the compiled union"             |
 * | The same invalid dataflow, **both Procedure kinds**   | "refuses the same invalid dataflow identically, whoever owns it"  |
 *
 * The fourth row is stated at the type level or not at all — a runtime test
 * cannot fail for a compile-time reason — so it arrived in the same commit as
 * the closed table it is about, and it is green from that moment. Saying so is
 * the honest report rather than an omission.
 */

const DECLARED_TEST_CHECK = 'official.declared-test-passes';
const GROUNDING_CHECK_ID = 'official.citations-are-grounded';
const TEST_NAME = 'orders outbox dispatches once';

// ------------------------------------------------------------------ steps --

const COMMAND_STEP = {
  stepId: 'run-declared-test',
  title: 'Run the declared test command',
  executor: 'command',
  commandRef: 'test',
} as const;

const INFERENCE_STEP = {
  stepId: 'name-verifying-tests',
  title: 'Name the assertions that bear on the intended outcome',
  executor: 'inference',
  objective: "Name the assertions in the declared test report that bear on this Case's outcome.",
  model: { catalogId: 'recorded.no-model-invoked', effort: 'low' },
  justification: 'Quoting names out of a bounded report needs the cheapest model at low effort.',
  answerRef: 'cited-assertions',
  evidenceRef: 'preceding-command-stdout',
} as const;

const DECLARED_TEST_STEP = {
  stepId: 'evaluate-declared-test',
  title: 'Evaluate the declared-test Check',
  executor: 'check',
  checkId: DECLARED_TEST_CHECK,
  checkVersion: '1.0.0',
} as const;

const GROUNDING_STEP = {
  stepId: 'evaluate-citations',
  title: 'Evaluate the grounding Check',
  executor: 'check',
  checkId: GROUNDING_CHECK_ID,
  checkVersion: '1.0.0',
} as const;

/** A schema-valid Procedure, owned by whoever the caller says, with any steps. */
function procedure(
  procedureId: string,
  provenance: 'product' | 'project',
  steps: ProcedureDefinition['steps'],
): ProcedureDefinition {
  return {
    schemaVersion: '0.4.0',
    procedureId,
    version: '1.0.0',
    title: 'A Procedure whose dataflow this session judges',
    provenance,
    mutating: false,
    steps,
  };
}

/**
 * An `inference` step that reads the preceding command's report, with no command
 * step before it. Schema-valid, and accepted today: nothing judges it until the
 * Run is three transitions old.
 */
const INFERENCE_WITHOUT_COMMAND = procedure('project.inference-first', 'project', [
  INFERENCE_STEP,
  COMMAND_STEP,
  DECLARED_TEST_STEP,
]);

/** A `check` step whose Check reads a command report, with no command step. */
const CHECK_WITHOUT_COMMAND = procedure('project.check-first', 'project', [DECLARED_TEST_STEP]);

/**
 * A `check` step whose Check reads an agent answer, with no inference step.
 * **No assertion anywhere refuses this today**, at acceptance or at Run start.
 */
const GROUNDING_WITHOUT_INFERENCE = procedure('project.grounding-without-inference', 'project', [
  COMMAND_STEP,
  GROUNDING_STEP,
]);

/**
 * The valid shape the seam below starts from, and the one mutable thing in this
 * file: a delegation step's `brief_ref`, which the executor resolves through a
 * map the plan built from the compiled steps. Changing it after the plan is
 * compiled is a structural defect the compiler cannot have seen.
 */
const MOVING_BRIEF_REF = { briefId: 'project.stand-in', version: '1.0.0' };

const DELEGATING = procedure('project.delegate-then-verify', 'project', [
  {
    stepId: 'delegate',
    title: 'Delegate to the declared worker',
    executor: 'delegation',
    workerRef: 'worker',
    briefRef: MOVING_BRIEF_REF,
  },
  COMMAND_STEP,
  DECLARED_TEST_STEP,
]);

// ------------------------------------------------------------------ seams --

/**
 * A writer lock that runs one mutation **once**, immediately before the first
 * acquisition — `C05`'s seam, pointed at a different question.
 *
 * That instant is after `resolveRunPlan` has compiled the Procedure and before
 * the write session that appends `run.started` runs its body, so a definition
 * mutated here is a definition the compiler already judged and the executor has
 * not yet reached.
 */
class SeamedLock implements LockPort {
  #fired = false;

  constructor(
    private readonly delegate: LockPort,
    private readonly before: () => void,
  ) {}

  async acquire(operation: string): Promise<LockHandle> {
    if (!this.#fired) {
      this.#fired = true;
      this.before();
    }
    return this.delegate.acquire(operation);
  }

  inspect(): Promise<{ holder: LockHolder; alive: boolean } | null> {
    return this.delegate.inspect();
  }

  reclaimIfStale(): Promise<LockHolder | null> {
    return this.delegate.reclaimIfStale();
  }
}

// --------------------------------------------------------------- fixtures --

async function acceptedProject(overrides: TestPortsOverrides = {}): Promise<ApplicationPorts> {
  const ports = createTestPorts(overrides);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal: await proposeProfile(ports),
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

/** A Signal, a Case declaring one Check, and its acceptance. No Run. */
async function readyCase(
  ports: ApplicationPorts,
  declared: { checkId: string; params: Readonly<Record<string, unknown>> },
): Promise<string> {
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    title: 'Verify the declared outbox test',
    intendedOutcome: 'The declared outbox test passes with Proof.',
    conditionStatement: `The declared test "${TEST_NAME}" passes.`,
    checkId: declared.checkId,
    checkVersion: '1.0.0',
    params: declared.params,
  });
  await acceptCaseCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    reasonCode: 'outcome-agreed',
  });
  return opened.case.caseId;
}

const DECLARES_TEST = { checkId: DECLARED_TEST_CHECK, params: { test_name: TEST_NAME } };
const DECLARES_GROUNDING = { checkId: GROUNDING_CHECK_ID, params: {} };

const start = (ports: ApplicationPorts, caseId: string, definition: ProcedureDefinition) =>
  startRunCommand(ports, TEST_ENVELOPE, {
    caseId,
    procedureId: definition.procedureId,
    procedureVersion: definition.version,
  });

const refusal = async (attempt: Promise<unknown>): Promise<UsageError> => {
  const thrown = await attempt.then(
    () => null,
    (error: unknown) => error,
  );
  expect(thrown).toBeInstanceOf(UsageError);
  return thrown as UsageError;
};

const typesOf = async (ports: ApplicationPorts): Promise<string[]> =>
  (await ports.ledger.read()).map((event) => event.type);

/**
 * Every Run the ledger **started** and never said how it ended.
 *
 * This is the property item 6 is about, stated as an observation rather than as
 * a sentence: a `run.started` with no `run.completed`, `run.failed` or
 * `run.interrupted` after it is a Run the record cannot explain.
 */
async function startedWithNoOutcome(ports: ApplicationPorts): Promise<string[]> {
  const open = new Set<string>();
  for (const event of await ports.ledger.read()) {
    if (event.type === 'run.started') open.add(event.data.run.runId);
    if (
      event.type === 'run.completed' ||
      event.type === 'run.failed' ||
      event.type === 'run.interrupted'
    ) {
      open.delete(event.data.runId);
    }
  }
  return [...open];
}

/** A definitions source over one Procedure and both product-shipped Checks. */
const definitionsFor = (definition: ProcedureDefinition, checks?: readonly CheckDefinition[]) =>
  new StubDefinitions(definition, checks ?? [OFFICIAL_CHECK, GROUNDING_CHECK]);

// ------------------------------------ invalid dataflow cannot start a Run --

describe('C06: a Procedure whose dataflow cannot execute never starts a Run', () => {
  it('refuses an inference step that reads a report no earlier step produces', async () => {
    const ports = await acceptedProject({
      definitions: definitionsFor(INFERENCE_WITHOUT_COMMAND),
    });
    const caseId = await readyCase(ports, DECLARES_TEST);
    const before = await typesOf(ports);

    const error = await refusal(start(ports, caseId, INFERENCE_WITHOUT_COMMAND));

    expect(error.exitCode).toBe(2);
    expect(error.message).toMatch(/no command step precedes it/);
    // Refused **before** `run.started`: the ledger gained nothing beyond the
    // sweep it was owed, and it was owed none.
    expect(await typesOf(ports)).toEqual(before);
    expect(await startedWithNoOutcome(ports)).toEqual([]);
  });

  it('refuses a Check that reads a command report no earlier step produces', async () => {
    const ports = await acceptedProject({ definitions: definitionsFor(CHECK_WITHOUT_COMMAND) });
    const caseId = await readyCase(ports, DECLARES_TEST);
    const before = await typesOf(ports);

    const error = await refusal(start(ports, caseId, CHECK_WITHOUT_COMMAND));

    expect(error.exitCode).toBe(2);
    expect(error.message).toMatch(/no command step precedes it/);
    expect(await typesOf(ports)).toEqual(before);
    expect(await startedWithNoOutcome(ports)).toEqual([]);
  });

  it('refuses a Check that reads an agent answer no earlier step produces', async () => {
    // The rule no assertion in the product states today, at acceptance or at
    // Run start. It is reachable only mid-Run, and only after `run.started`.
    const ports = await acceptedProject({
      definitions: definitionsFor(GROUNDING_WITHOUT_INFERENCE),
    });
    const caseId = await readyCase(ports, DECLARES_GROUNDING);
    const before = await typesOf(ports);

    const error = await refusal(start(ports, caseId, GROUNDING_WITHOUT_INFERENCE));

    expect(error.exitCode).toBe(2);
    expect(error.message).toMatch(/no inference step precedes it/);
    expect(await typesOf(ports)).toEqual(before);
    expect(await startedWithNoOutcome(ports)).toEqual([]);
  });
});

// ------------------------------------------- one compiler, both provenances --

describe('C06: product-owned and project-owned Procedures compile the same way', () => {
  /** The same invalid dataflow, under two ids and two provenances. */
  const invalidSteps: ProcedureDefinition['steps'] = [INFERENCE_STEP, COMMAND_STEP];
  const PRODUCT_OWNED = procedure('official.inference-first', 'product', invalidSteps);
  const PROJECT_OWNED = procedure('project.inference-first', 'project', invalidSteps);

  async function attempt(definition: ProcedureDefinition) {
    const ports = await acceptedProject({ definitions: definitionsFor(definition) });
    const caseId = await readyCase(ports, DECLARES_TEST);
    const before = await typesOf(ports);
    const error = await refusal(start(ports, caseId, definition));
    return { error, delta: (await typesOf(ports)).length - before.length, ports };
  }

  it('refuses the same invalid dataflow identically, whoever owns the Procedure', async () => {
    const product = await attempt(PRODUCT_OWNED);
    const project = await attempt(PROJECT_OWNED);

    expect(product.error.exitCode).toBe(project.error.exitCode);
    expect(product.error.reasonCode).toBe(project.error.reasonCode);
    expect(product.delta).toBe(0);
    expect(project.delta).toBe(0);
    // The same sentence, with the only thing that legitimately differs — the
    // Procedure's own identity — put back on both sides.
    const said = (message: string, id: string) => message.replaceAll(id, '<procedure>');
    expect(said(product.error.message, 'official.inference-first')).toBe(
      said(project.error.message, 'project.inference-first'),
    );
    expect(await startedWithNoOutcome(product.ports)).toEqual([]);
    expect(await startedWithNoOutcome(project.ports)).toEqual([]);
  });
});

// ------------------------------- a started Run always says how it ended --

describe('C06: a structural refusal after `run.started` is a recorded outcome', () => {
  it('fails the Run closed when a definition changes under the compiled plan', async () => {
    // The seam is a definition that moves: the Brief the delegation step names
    // is accepted and resolves, the plan builds its Brief map from the compiled
    // steps, and then — at the instant the writer lock is first taken, after the
    // plan is compiled and before the executor reaches the step — the step names
    // a different Brief. That is a structural defect the compiler cannot have
    // seen, forged into a Run that has already started.
    const base = await acceptedProject({
      definitions: definitionsFor(DELEGATING),
      scanner: new StubScanner(WORKER_PROFILE),
      workspace: new StubWorkspace(),
    });
    const caseId = await readyCase(base, DECLARES_TEST);
    const ports: ApplicationPorts = {
      ...base,
      lock: new SeamedLock(new NoopLock(), () => {
        // The record is bytes and a test double may lie about them. The cast is
        // the lie: nothing in the product mutates a loaded definition.
        (MOVING_BRIEF_REF as { briefId: string }).briefId = 'project.never-accepted';
      }),
    };

    const result = await start(ports, caseId, DELEGATING);

    // The Run started, so it is a Run, and a Run says how it ended.
    expect(result.execution).toBe('failed');
    const types = await typesOf(ports);
    expect(types).toContain('run.started');
    expect(types).toContain('run.failed');
    expect(await startedWithNoOutcome(ports)).toEqual([]);
  });
});

// ------------------------------------------------ the closed handler table --

/**
 * **The table is closed over the compiled union, and this is what says so.**
 *
 * A sixth executor kind added to {@link CompiledStep} makes this record miss a
 * key, and `pnpm typecheck` fails at this line — which is the whole claim
 * ADR-0045 D-E makes. A runtime test cannot fail for a compile-time reason, so
 * it is stated at the type level or not at all.
 */
const EXECUTOR_KINDS: Record<CompiledStep['executor'], true> = {
  command: true,
  delegation: true,
  inference: true,
  check: true,
  publish: true,
};

/**
 * The negative half, and a faithful miniature of the executor loop's own tail: a
 * widened union reaches the last arm, and `unhandledExecutor` takes `never`. The
 * `@ts-expect-error` **is** the assertion — take the exhaustiveness away and this
 * line stops erroring, and `pnpm typecheck` fails because an expected error did
 * not occur.
 */
function dispatchWidened(
  step: CompiledStep | { readonly executor: 'sixth-executor-kind' },
): string {
  if (
    step.executor === 'command' ||
    step.executor === 'delegation' ||
    step.executor === 'inference' ||
    step.executor === 'check' ||
    step.executor === 'publish'
  ) {
    return step.executor;
  }
  // @ts-expect-error - a sixth executor kind is not assignable to `never`
  return unhandledExecutor(step);
}

describe('C06: the handler table is closed over the compiled union', () => {
  it('names exactly the five executor kinds the product ships', () => {
    expect(Object.keys(EXECUTOR_KINDS).sort()).toEqual([
      'check',
      'command',
      'delegation',
      'inference',
      'publish',
    ]);
  });

  it('names the step it could not handle, rather than skipping it in silence', () => {
    expect(dispatchWidened({ executor: 'command' } as CompiledStep)).toBe('command');
    expect(dispatchWidened({ executor: 'sixth-executor-kind' })).toMatch(/no handler claims/);
  });
});
