import type { Decision, ProcedureDefinition } from '@continuity/contracts/runtime';

import { acceptProcedureDefinition } from '../engine.js';
import { UsageError } from '../errors.js';
import type { ApplicationPorts } from '../ports.js';
import {
  assertDecisionReasonCode,
  requireAcceptedProfile,
  withWriteSession,
  type CommandEnvelope,
} from './context.js';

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
