import type {
  CheckDefinition,
  CommandSpec,
  ProcedureAgentStep,
  ProcedureCheckStep,
  ProcedureCommandStep,
  ProcedureDefinition,
  ProcedureDelegationStep,
  ProcedurePublishStep,
} from '@continuity/contracts/runtime';
import { isInferenceStep } from '@continuity/contracts/runtime';

import { UsageError } from '../errors.js';
import type { ResolvedDefinition } from '../ports.js';

import { CONTINUATION_OF, type ContinuationDisposition } from './resume-plan.js';

/**
 * **What a Procedure is allowed to be** (ADR-0045).
 *
 * One compiler turns a reviewed definition into a closed, typed plan, and it is
 * the only place a Procedure's dataflow is judged. Acceptance and Run start both
 * call it; each keeps its own authority checks, which need a Case, a Decision or
 * a Run and are therefore not here.
 *
 * Everything in this module is **pure**: no ports, no I/O, no clock, no ledger.
 * That is what lets the two paths share it, and it is what keeps compilation
 * outside the writer lock, where ADR-0044 D-H requires it to stay.
 *
 * **The dataflow model is the contracts' own.** A Check declares
 * `evidence_source`; an inference step declares `evidence_ref`, described by the
 * Procedure schema as "what the step reads, mirroring the Check's
 * `evidence_source` so that the step declares its own input". This module is
 * what finally reads those declarations: a step that reads a product compiles
 * only when an **earlier** step produces it, and the compiled step then names
 * the step it reads from.
 *
 * **Why a definition-level rule implies a runtime fact.** The executor loop runs
 * the compiled steps in order and unconditionally, and each producer assigns its
 * product before any early exit on its own step — a `command` before it judges
 * the exit code, a `delegation` before it judges the boundary, an `inference` on
 * both the replayed and the fresh path. So if a producer precedes in the
 * definition, then by the time the consumer step runs either the product exists
 * or the Run has already ended. There is no branch, no skip and no conditional
 * step in this executor set, and adding one would be a product choice that would
 * have to answer this paragraph.
 */

/** What a step leaves behind that a later step may read. One per evidence source. */
export type StepProduct = 'command-stdout' | 'agent-answer' | 'delegation-diff';

/** The most a step may do outside Continuity's own record. */
export type EffectClass = 'none' | 'external-publication';

/**
 * What a continuation does with this step, derived from the one rule that
 * decides it (ADR-0034 D-B) and from the table `resume-plan.ts` owns.
 *
 * It is **carried** here and **decided** there: the import runs one way, so
 * there is one deciding module and one place for every consumer to read it.
 */
export type { ContinuationDisposition };

/** What a step reads, and the nearest earlier step that produces it. */
export interface StepDependency {
  readonly product: StepProduct;
  readonly fromStepId: string;
}

interface CompiledStepFacts {
  readonly stepId: string;
  readonly title: string;
  readonly reads: StepDependency | null;
  readonly produces: StepProduct | null;
  readonly effect: EffectClass;
  readonly continuation: ContinuationDisposition;
}

export interface CompiledCommandStep extends CompiledStepFacts {
  readonly executor: 'command';
  readonly step: ProcedureCommandStep;
  /** The reviewed bounds a human accepted for this binding, resolved once. */
  readonly spec: CommandSpec;
}

export interface CompiledDelegationStep extends CompiledStepFacts {
  readonly executor: 'delegation';
  readonly step: ProcedureDelegationStep;
  readonly spec: CommandSpec;
}

export interface CompiledInferenceStep extends CompiledStepFacts {
  readonly executor: 'inference';
  /**
   * The declared step, under whichever spelling it used. `agent` is the frozen
   * alias of `inference` (ADR-0041 D-H) and is resolved **here**, once, so the
   * execution path switches on executor kinds and never on a predicate over
   * the spelling.
   */
  readonly step: ProcedureAgentStep;
}

export interface CompiledCheckStep extends CompiledStepFacts {
  readonly executor: 'check';
  readonly step: ProcedureCheckStep;
  /**
   * `null` only on the acceptance path, and only for a Check this build does not
   * resolve. The Run path asserts every Check the Procedure evaluates is one the
   * Case declares before it compiles, so a compiled Run plan never carries one.
   */
  readonly check: ResolvedDefinition<CheckDefinition> | null;
}

export interface CompiledPublishStep extends CompiledStepFacts {
  readonly executor: 'publish';
  readonly step: ProcedurePublishStep;
}

/** The closed set. A sixth member is a product decision, not an extension point. */
export type CompiledStep =
  | CompiledCommandStep
  | CompiledDelegationStep
  | CompiledInferenceStep
  | CompiledCheckStep
  | CompiledPublishStep;

export interface CompiledProcedure {
  readonly definition: ProcedureDefinition;
  readonly steps: readonly CompiledStep[];
}

/**
 * A compiled step no handler claimed.
 *
 * It takes `never`, so a sixth executor kind added to {@link CompiledStep} stops
 * the handler table compiling — which is the whole point of a closed table, and
 * the only form in which that claim can be checked. At runtime it is
 * unreachable; it returns a message rather than throwing so the caller can fail
 * the Run closed rather than let an error escape a Run that has started
 * (ADR-0045 D-F).
 */
export function unhandledExecutor(step: never): string {
  const executor = (step as { executor?: unknown }).executor;
  return (
    `Step "${(step as { stepId?: unknown }).stepId ?? 'unknown'}" compiled to executor ` +
    `"${String(executor)}", which no handler claims. The executor set is closed and this is ` +
    'unreachable; the Run is failed rather than left without an outcome.'
  );
}

export interface CompileProcedureInputs {
  readonly definition: ProcedureDefinition;
  /** The accepted Project Profile's reviewed bindings, keyed by name verbatim. */
  readonly commands: Readonly<Record<string, CommandSpec | undefined>>;
  /**
   * The Check definitions this build resolves. `undefined` for one it does not:
   * a rule about evidence should not be the thing that reports a missing
   * definition, and the rule that already refuses one by name still does.
   */
  readonly checks: (
    checkId: string,
    version: string,
  ) => ResolvedDefinition<CheckDefinition> | undefined;
  /** The tail every refusal carries: "so it was not accepted", "so the Run cannot start". */
  readonly consequence: string;
}

/**
 * The role-named binding the declared-test Check reads. It is the one command
 * the scanner proposes on its own, it carries the reviewed 120 s / 1 MiB /
 * three-variable bounds, and a delegation step may never resolve its worker to
 * it (ADR-0025 D-A).
 */
export const TEST_COMMAND_REF = 'test';

/**
 * Every `command_ref` must name a command the current profile binds — checked
 * at review time and again at Run time, because a later profile version may
 * have dropped a binding a Procedure still references. The ADR-0012 D2
 * pattern, applied to commands: fail closed, by name.
 */
export function assertCommandRefsBound(
  definition: ProcedureDefinition,
  commands: Readonly<Record<string, unknown>>,
  consequence: string,
): void {
  for (const step of definition.steps) {
    if (step.executor === 'command' && commands[step.commandRef] === undefined) {
      throw new UsageError(
        `${definition.procedureId}@${definition.version} references the bound command ` +
          `"${step.commandRef}", which the accepted Project Profile does not bind, ` +
          `${consequence}. Bind it with \`continuity init --accept --bind-command ` +
          `${step.commandRef} --reason <code>\` (a script package.json declares), or fix the ` +
          `command_ref.`,
      );
    }
  }
}

/**
 * Every `worker_ref` must name a command the current profile binds — and it
 * must be a binding whose review was about a *worker*, not about a test.
 *
 * Continuity has no worker catalog and no worker profile, so a "worker binding"
 * is not a type in the Profile: it is a name a delegation step references. The
 * rule is therefore stated by name and refused by name (ADR-0025 D-A):
 *
 * 1. the binding exists in the accepted Profile;
 * 2. it is never the role-named `test` binding, whose 120 s / 1 MiB / three
 *    variables were reviewed for running a suite, not for running an agent;
 * 3. no name is used as both a `worker_ref` and a `command_ref`, so a command
 *    step can never quietly execute a worker binding, nor a worker step a
 *    command one;
 * 4. no `command_ref` names a binding that declares a **worker model**
 *    (ADR-0058 D-D refusal 4). With refusal 3 this makes the declaration
 *    total — a binding that declares a model can only ever be a worker — and
 *    that is what lets the supply rule stay one sentence: supply when the
 *    binding about to run declares one. A `command` step therefore never
 *    supplies anything, because there is no such step to supply to.
 *
 * Checked at `procedure accept` and again at Run time, because a later profile
 * version may have dropped a binding a Procedure still references — or, for
 * refusal 4, gained a declaration on one it still runs as a command.
 */
export function assertWorkerRefsBound(
  definition: ProcedureDefinition,
  commands: Readonly<Record<string, CommandSpec | undefined>>,
  consequence: string,
): void {
  const workerRefs = new Set(
    definition.steps.filter((step) => step.executor === 'delegation').map((step) => step.workerRef),
  );
  for (const step of definition.steps) {
    if (step.executor !== 'delegation') continue;
    if (commands[step.workerRef] === undefined) {
      throw new UsageError(
        `${definition.procedureId}@${definition.version} delegates to the bound command ` +
          `"${step.workerRef}", which the accepted Project Profile does not bind, ${consequence}. ` +
          `Bind it with \`continuity init --accept --bind-command ${step.workerRef} --reason ` +
          '<code>` (a script package.json declares), or fix the worker_ref. Continuity never ' +
          'chooses a coding agent: the worker is a command you declared and a human bound.',
      );
    }
    if (step.workerRef === TEST_COMMAND_REF) {
      throw new UsageError(
        `${definition.procedureId}@${definition.version} step "${step.stepId}" delegates to the ` +
          `role-named "${TEST_COMMAND_REF}" binding, ${consequence}. That binding is what the ` +
          'declared-test Check reads, and its bounds were reviewed for running a suite rather ' +
          'than for running a coding agent. Bind the worker under its own name and reference ' +
          'that.',
      );
    }
  }
  for (const step of definition.steps) {
    if (step.executor !== 'command' || !workerRefs.has(step.commandRef)) continue;
    throw new UsageError(
      `${definition.procedureId}@${definition.version} step "${step.stepId}" runs the bound ` +
        `command "${step.commandRef}", which the same Procedure also delegates to as a worker, ` +
        `${consequence}. A binding is reviewed as one thing or the other: the two executors have ` +
        'different bounds and different risk, and conflating them is what the rename to ' +
        '`inference`/`delegation` exists to prevent.',
    );
  }
  for (const step of definition.steps) {
    if (step.executor !== 'command' || commands[step.commandRef]?.workerModel === undefined) {
      continue;
    }
    throw new UsageError(
      `${definition.procedureId}@${definition.version} step "${step.stepId}" runs the bound ` +
        `command "${step.commandRef}", whose accepted binding declares a worker model, ` +
        `${consequence}. A model declaration is reviewed for a **worker** — the runner supplies ` +
        'it to a coding agent it spawns against a Brief — and a `command` step is the ' +
        "project's own declared command, which Continuity supplies nothing to. Delegate to the " +
        'binding with a `worker_ref`, or accept a Profile in which it declares no model.',
    );
  }
}

/** One Check step's identity, as the Procedure declares it. */
export interface ProcedureCheckRef {
  readonly stepId: string;
  readonly checkId: string;
  readonly checkVersion: string;
}

/**
 * **Every Check a Procedure names**, in declaration order, walked once
 * (ADR-0051 D-C).
 *
 * Three callers ask this question for three different reasons and each used to
 * walk the steps itself: acceptance resolves each into a definition, the Run
 * preflight asserts the Case declares each, and the project validator asserts
 * each is product-shipped. They ask the same question and now ask it the same
 * way, so a fourth reason cannot arrive with a fourth spelling of the filter.
 */
export function procedureCheckRefs(definition: ProcedureDefinition): ProcedureCheckRef[] {
  const refs: ProcedureCheckRef[] = [];
  for (const step of definition.steps) {
    if (step.executor !== 'check') continue;
    refs.push({ stepId: step.stepId, checkId: step.checkId, checkVersion: step.checkVersion });
  }
  return refs;
}

/**
 * The publish step's own rules, and the `mutating` biconditional that goes with
 * them (ADR-0029 D-C, D-J).
 *
 * Checked at `procedure accept` **and again at Run time**, on the same reasoning
 * every other definition rule follows: a later Profile or a hand-edited file can
 * move, and what was reviewed is what runs.
 *
 * `mutating` stops being a free-text claim and becomes a **derived fact**: a
 * Procedure declares `true` if and only if it has a publish step, so a reader of
 * any Procedure sees `mutating: true` exactly when it publishes. ADR-0025 D-L is
 * superseded in exactly one clause — "project Procedures still may not declare
 * `true`" becomes "may declare `true` only by declaring a publish step". Its
 * *definition* of `mutating` is untouched, and is what this rests on.
 */
export function assertPublishStepRules(definition: ProcedureDefinition, consequence: string): void {
  const publishIndexes = definition.steps
    .map((step, index) => (step.executor === 'publish' ? index : -1))
    .filter((index) => index >= 0);
  const identity = `${definition.procedureId}@${definition.version}`;

  if (publishIndexes.length > 1) {
    throw new UsageError(
      `${identity} declares ${publishIndexes.length} publish steps, ${consequence}. One Run ` +
        'publishes one candidate under one granted permission; two publish steps would be two ' +
        'effects with one grant.',
    );
  }

  if (publishIndexes.length === 0) {
    if (definition.mutating) {
      throw new UsageError(
        `${identity} declares "mutating": true and has no publish step, ${consequence}. A ` +
          'Procedure is mutating exactly when it publishes a candidate branch and opens a pull ' +
          'request; there is no other mutation this version can perform, and a flag claiming one ' +
          'that does not exist is a claim nothing stands behind.',
      );
    }
    return;
  }

  if (!definition.mutating) {
    throw new UsageError(
      `${identity} declares a publish step and "mutating": false, ${consequence}. A Run that ` +
        'pushes a branch and opens a pull request changes something outside Continuity’s record ' +
        'that a human owns, so it is mutating, and calling it anything else would be the evasion ' +
        'the word exists to prevent. Declare "mutating": true.',
    );
  }

  const index = publishIndexes[0] ?? 0;
  if (index !== definition.steps.length - 1) {
    throw new UsageError(
      `${identity} declares a publish step at position ${index + 1} of ${definition.steps.length}, ` +
        `${consequence}. "After verification" is not a comment: a step after the publish step ` +
        'would run with an effect already applied. The publish step is the last step.',
    );
  }
  if (!definition.steps.slice(0, index).some((step) => step.executor === 'delegation')) {
    throw new UsageError(
      `${identity} declares a publish step with no delegation step before it, ${consequence}. ` +
        'There is nothing else a candidate could be made of: the branch carries what a delegated ' +
        'worker changed in Continuity’s own clone, and a Procedure that produces no workspace ' +
        'would be a surface without a subject.',
    );
  }
}

/** What each evidence source names, in the one vocabulary the compiler uses. */
const PRODUCT_OF: Readonly<Record<CheckDefinition['evidenceSource'], StepProduct>> = {
  'preceding-command-stdout': 'command-stdout',
  'preceding-agent-answer': 'agent-answer',
  'preceding-delegation-diff': 'delegation-diff',
};

/**
 * The refusal for a step that reads a product no earlier step makes. Three
 * sentences, because the three absences differ in kind and a reader deserves the
 * actual one.
 */
function missingProducer(
  identity: string,
  stepId: string,
  product: StepProduct,
  consequence: string,
): never {
  const why =
    product === 'command-stdout'
      ? 'It reads the report a declared command printed, and no command step precedes it. A ' +
        'report nothing produced cannot be read, so the step could never be carried out.'
      : product === 'agent-answer'
        ? 'It reads the answer an inference step recorded, and no inference step precedes it. ' +
          'There is no answer to read, so the step could never be carried out.'
        : 'It reads the change list a delegation step recorded, and no delegation step ' +
          'precedes it. The Check judges what Continuity observed a delegated worker change ' +
          'in its own clone; a Procedure that delegates nothing produces no such observation, ' +
          'so the step could never be carried out.';
  throw new UsageError(
    `${identity} step "${stepId}" reads what no earlier step produces, ${consequence}. ${why} ` +
      'Declare a step that produces it before this one, or remove this step.',
    'other',
    { stepId, product },
  );
}

/**
 * A binding the two assertions above have already refused. It is a refusal
 * rather than a cast because "should be unreachable" is not a verdict.
 */
function unbound(identity: string, ref: string, consequence: string): never {
  throw new UsageError(
    `${identity} references the bound command "${ref}", which the accepted Project Profile does ` +
      `not bind, ${consequence}.`,
  );
}

/**
 * What a continuation does with an executor, read from the total function that
 * decides it. The compiled executor set is a subset of the declared one — the
 * `agent` alias is resolved here — so the lookup is total by construction.
 */
function continuationOf(executor: CompiledStep['executor']): ContinuationDisposition {
  return CONTINUATION_OF[executor];
}

/**
 * Compile a reviewed Procedure into a closed execution plan, refusing every
 * structural defect **before** anything is recorded.
 *
 * It judges, in order: the bound commands, the bound workers, the publish step's
 * three rules, and then — one pass, in declaration order — the dataflow. What it
 * does not judge is authority: whether a Case declares the Checks a Procedure
 * evaluates, whether a Decision grants the effect, whether a Brief resolves.
 * Those need a Case, a Decision or a Run, and they stay with the path that has
 * one (ADR-0045 D-D).
 */
export function compileProcedure(inputs: CompileProcedureInputs): CompiledProcedure {
  const { definition, commands, checks, consequence } = inputs;
  const identity = `${definition.procedureId}@${definition.version}`;

  assertCommandRefsBound(definition, commands, consequence);
  assertWorkerRefsBound(definition, commands, consequence);
  assertPublishStepRules(definition, consequence);

  /** The nearest earlier step that produced each product, as the loop walks. */
  const produced = new Map<StepProduct, string>();
  const require = (stepId: string, product: StepProduct): StepDependency => {
    const fromStepId = produced.get(product);
    if (fromStepId === undefined) missingProducer(identity, stepId, product, consequence);
    return { product, fromStepId };
  };
  const record = (product: StepProduct, stepId: string): StepProduct => {
    produced.set(product, stepId);
    return product;
  };

  const compiled: CompiledStep[] = [];
  for (const step of definition.steps) {
    const facts = { stepId: step.stepId, title: step.title, effect: 'none' as const };

    if (step.executor === 'command') {
      // Unreachable: `assertCommandRefsBound` refused an unbound ref above. The
      // lookup happens again because resolving it is what compiling it means,
      // and a `?? unbound()` is how "unreachable" stays a refusal rather than a
      // cast.
      const spec = commands[step.commandRef] ?? unbound(identity, step.commandRef, consequence);
      compiled.push({
        ...facts,
        executor: 'command',
        step,
        spec,
        reads: null,
        produces: record('command-stdout', step.stepId),
        continuation: continuationOf('command'),
      });
      continue;
    }

    if (step.executor === 'delegation') {
      const spec = commands[step.workerRef] ?? unbound(identity, step.workerRef, consequence);
      compiled.push({
        ...facts,
        executor: 'delegation',
        step,
        spec,
        reads: null,
        produces: record('delegation-diff', step.stepId),
        continuation: continuationOf('delegation'),
      });
      continue;
    }

    if (isInferenceStep(step)) {
      compiled.push({
        ...facts,
        executor: 'inference',
        step,
        // The step declares its own input, in the same vocabulary a Check does.
        reads: require(step.stepId, PRODUCT_OF[step.evidenceRef]),
        produces: record('agent-answer', step.stepId),
        continuation: continuationOf('inference'),
      });
      continue;
    }

    if (step.executor === 'check') {
      const check = checks(step.checkId, step.checkVersion);
      const product = check ? PRODUCT_OF[check.definition.evidenceSource] : undefined;
      compiled.push({
        ...facts,
        executor: 'check',
        step,
        check: check ?? null,
        reads: product === undefined ? null : require(step.stepId, product),
        produces: null,
        continuation: continuationOf('check'),
      });
      continue;
    }

    compiled.push({
      ...facts,
      executor: 'publish',
      step,
      // Its subject is the candidate the nearest earlier delegation step made,
      // which `assertPublishStepRules` has already required. It reads no product
      // of its own: the candidate is a commit in the clone, not an observation.
      reads: null,
      produces: null,
      effect: 'external-publication',
      continuation: continuationOf('publish'),
    });
  }

  return { definition, steps: compiled };
}
