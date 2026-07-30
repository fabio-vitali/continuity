import type { Decision, ProcedureDefinition } from '@continuity/contracts/runtime';

import { acceptProcedureDefinition } from '../engine.js';
import { UsageError } from '../errors.js';
import type { ApplicationPorts } from '../ports.js';
import {
  assertDecisionReasonCode,
  withWriteSession,
  type CommandEnvelope,
} from './context.js';
import { requireAcceptedProfile } from './read-session.js';

/**
 * `continuity procedure accept` — the review gate in front of a consumer-owned
 * Procedure definition.
 *
 * Continuity never writes a definition file: not here, not anywhere. The file
 * is the consumer's, committed in their repository beside the profile, and the
 * only thing acceptance writes is the ledger — a `decision.recorded` and a
 * `procedure.accepted`, the same pair the profile acceptance writes.
 *
 * Everything a definition can be refused for is refused **here**, before
 * anything is recorded, so the consumer learns at review time rather than
 * halfway through a Run. The same rules run again at load time, because a file
 * can be edited after it was accepted and a digest is what catches that.
 */
export interface AcceptProcedureInput {
  /** The parsed definition document, exactly as the file contains it. */
  readonly document: unknown;
  /** How the file is named on the surface that reported it, for messages. */
  readonly location: string;
  readonly reasonCode: string;
}

export interface AcceptProcedureResult {
  readonly procedureId: string;
  readonly version: string;
  readonly title: string;
  readonly digest: string;
  readonly decision: Decision;
  readonly acceptedAt: string;
  /** True when this exact version and digest had already been accepted. */
  readonly alreadyAccepted: boolean;
}

/**
 * Validate a candidate definition against the shipped catalog and the project
 * rules, and return it with the digest of its canonical serialization. The
 * caller supplies the validator so the domain stays free of the runtime's
 * definition machinery; `packages/runtime` owns the rules themselves.
 */
export interface ProjectProcedureValidator {
  (document: unknown): Promise<{
    readonly definition: ProcedureDefinition;
    readonly digest: string;
  }>;
}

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
 * The role-named binding the declared-test Check reads. It is the one command
 * the scanner proposes on its own, it carries the reviewed 120 s / 1 MiB /
 * three-variable bounds, and a delegation step may never resolve its worker to
 * it (ADR-0025 D-A).
 */
export const TEST_COMMAND_REF = 'test';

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
 *    command one.
 *
 * Checked at `procedure accept` and again at Run time, because a later profile
 * version may have dropped a binding a Procedure still references.
 */
export function assertWorkerRefsBound(
  definition: ProcedureDefinition,
  commands: Readonly<Record<string, unknown>>,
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

/**
 * The evidence source a Check declares, for a Procedure's own check steps. It is
 * a lookup rather than a resolved map so that the caller decides where the
 * definitions come from; an id this build does not resolve is `undefined` and is
 * left to the assertion that already refuses it by name.
 */
export type CheckEvidenceSourceLookup = (checkId: string, version: string) => string | undefined;

/**
 * A Check that judges a delegated change needs a delegated change to judge
 * (ADR-0035 D-F).
 *
 * **Refused at acceptance, not at run time**, on exactly the reasoning the
 * publish rules above follow: a Procedure is reviewed by a human and pinned by
 * digest, a definition that cannot be evaluated is a defect in the thing being
 * reviewed, and finding it three minutes into a delegated run costs a worker's
 * minutes to learn something knowable from the file. Re-checked before a Run
 * starts for the same reason every other definition rule is: a later Profile or
 * a hand-edited file can move.
 */
export function assertDelegationEvidenceRules(
  definition: ProcedureDefinition,
  evidenceSourceOf: CheckEvidenceSourceLookup,
  consequence: string,
): void {
  const identity = `${definition.procedureId}@${definition.version}`;
  definition.steps.forEach((step, index) => {
    if (step.executor !== 'check') return;
    if (evidenceSourceOf(step.checkId, step.checkVersion) !== 'preceding-delegation-diff') return;
    const delegatesBefore = definition.steps
      .slice(0, index)
      .some((earlier) => earlier.executor === 'delegation');
    if (delegatesBefore) return;
    throw new UsageError(
      `${identity} step "${step.stepId}" evaluates ${step.checkId}@${step.checkVersion}, which ` +
        `judges the change list a delegation step recorded, and no delegation step precedes it, ` +
        `${consequence}. The Check reads what Continuity observed a delegated worker change in ` +
        'its own clone; a Procedure that delegates nothing produces no such observation, so the ' +
        'condition could never be evaluated. Declare a delegation step before it, or remove the ' +
        'check step.',
    );
  });
}

/**
 * Resolve every Check a Procedure's check steps name, and answer with the
 * evidence source each declares. An id this build does not ship resolves to
 * `undefined` rather than throwing here: the acceptance path already refuses an
 * unknown Check by name, and a rule about evidence should not be the thing that
 * reports a missing definition.
 */
export async function resolveCheckEvidenceSources(
  ports: ApplicationPorts,
  definition: ProcedureDefinition,
): Promise<CheckEvidenceSourceLookup> {
  const sources = new Map<string, string>();
  for (const step of definition.steps) {
    if (step.executor !== 'check') continue;
    const key = `${step.checkId}@${step.checkVersion}`;
    if (sources.has(key)) continue;
    try {
      const resolved = await ports.definitions.loadCheck(step.checkId, step.checkVersion);
      sources.set(key, resolved.definition.evidenceSource);
    } catch {
      // Left unresolved on purpose. See the doc comment.
    }
  }
  return (checkId, version) => sources.get(`${checkId}@${version}`);
}

export async function acceptProjectProcedure(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  validate: ProjectProcedureValidator,
  input: AcceptProcedureInput,
): Promise<AcceptProcedureResult> {
  const reasonCode = assertDecisionReasonCode(input.reasonCode);
  const profile = await requireAcceptedProfile(ports);

  const { definition, digest } = await validate(input.document);
  assertCommandRefsBound(definition, profile.commands, 'so it was not accepted');
  assertWorkerRefsBound(definition, profile.commands, 'so it was not accepted');
  assertPublishStepRules(definition, 'so it was not accepted');
  assertDelegationEvidenceRules(
    definition,
    await resolveCheckEvidenceSources(ports, definition),
    'so it was not accepted',
  );

  return withWriteSession(
    ports,
    envelope,
    'continuity.procedure.accept',
    undefined,
    async (session) => {
      const key = `${definition.procedureId}@${definition.version}`;
      const existing = session.state.acceptedProcedures.get(key);
      if (existing && existing.digest === digest) {
        const decision = session.state.decisions.get(existing.decisionId);
        if (!decision) {
          throw new UsageError(
            `${key} cites Decision ${existing.decisionId}, which the ledger does not contain.`,
          );
        }
        return {
          procedureId: definition.procedureId,
          version: definition.version,
          title: definition.title,
          digest,
          decision,
          acceptedAt: existing.acceptedAt,
          alreadyAccepted: true,
        };
      }

      const decisionId = ports.ids.next('decision');
      const at = session.context.at;
      const decision: Decision = {
        decisionId,
        kind: 'procedure-acceptance',
        status: 'approved',
        target: { type: 'procedure-definition', id: key },
        basis: { id: 'human-review', version: '1.0.0' },
        scope: ['procedure-definition'],
        requestedBy: envelope.actor,
        requestedAt: at,
        actor: envelope.actor,
        decidedAt: at,
        summary:
          `Accept the consumer-owned Procedure ${key} — "${definition.title}" — as reviewed at ` +
          `${input.location}. Its digest is pinned: the definition loads only while the file ` +
          'still matches what was reviewed.',
        reasonCode,
      };

      await session.apply(
        acceptProcedureDefinition(session.state, session.context, {
          procedureId: definition.procedureId,
          version: definition.version,
          procedureDigest: digest,
          decision,
        }),
      );

      session.span.setAttributes({ 'continuity.decision.id': decisionId });
      return {
        procedureId: definition.procedureId,
        version: definition.version,
        title: definition.title,
        digest,
        decision,
        acceptedAt: at,
        alreadyAccepted: false,
      };
    },
  );
}
