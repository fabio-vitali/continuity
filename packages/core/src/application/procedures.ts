import type { CheckDefinition, Decision, ProcedureDefinition } from '@continuity/contracts/runtime';

import { acceptProcedureDefinition } from '../engine.js';
import { UsageError } from '../errors.js';
import type { ProcedureAcceptPorts } from '../capabilities.js';
import type { ApplicationPorts, ResolvedDefinition } from '../ports.js';
import { priorAcceptance, reviewedArtifactKey } from '../reviewed-artifact.js';
import {
  assertDecisionReasonCode,
  humanReviewDecision,
  withWriteSession,
  type CommandEnvelope,
} from './context.js';
import { compileProcedure, procedureCheckRefs } from './procedure-plan.js';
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
  /**
   * Record the acceptance only while the ledger holds **none** for this
   * version (ADR-0055 D-D clause 3). The served surface passes it, because a
   * page is a snapshot: an acceptance that arrived between the reading that
   * proposed this act and the writer lock makes the act a re-acceptance the
   * page never proposed. The CLI does not pass it — re-accepting at a new
   * digest from a terminal is the deliberate path a revised definition takes.
   */
  readonly onlyWhileUnaccepted?: boolean;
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
 * Resolve every Check a Procedure's check steps name. An id this build does not
 * ship resolves to `undefined` rather than throwing here: the acceptance path
 * already refuses an unknown Check by name, and a rule about evidence should not
 * be the thing that reports a missing definition.
 *
 * It is the acceptance path's own resolver, and it is the reason the compiler
 * takes a lookup rather than a map: the Run path builds its map from the
 * **Case's** declared Checks, which is an authority question this path does not
 * have (ADR-0045 D-D).
 */
export async function resolveProcedureChecks(
  ports: Pick<ApplicationPorts, 'definitions'>,
  definition: ProcedureDefinition,
): Promise<(checkId: string, version: string) => ResolvedDefinition<CheckDefinition> | undefined> {
  const resolved = new Map<string, ResolvedDefinition<CheckDefinition>>();
  for (const ref of procedureCheckRefs(definition)) {
    const key = reviewedArtifactKey(ref.checkId, ref.checkVersion);
    if (resolved.has(key)) continue;
    try {
      resolved.set(key, await ports.definitions.loadCheck(ref.checkId, ref.checkVersion));
    } catch {
      // Left unresolved on purpose. See the doc comment.
    }
  }
  return (checkId, version) => resolved.get(reviewedArtifactKey(checkId, version));
}

export async function acceptProjectProcedure(
  ports: ProcedureAcceptPorts,
  envelope: CommandEnvelope,
  validate: ProjectProcedureValidator,
  input: AcceptProcedureInput,
): Promise<AcceptProcedureResult> {
  const reasonCode = assertDecisionReasonCode(input.reasonCode);
  const profile = await requireAcceptedProfile(ports);

  const { definition, digest } = await validate(input.document);
  // The whole semantic half, in one call, and the same call the Run path makes
  // (ADR-0045 D-D). What stays here is authority: a Decision, recorded below.
  compileProcedure({
    definition,
    commands: profile.commands,
    checks: await resolveProcedureChecks(ports, definition),
    consequence: 'so it was not accepted',
  });

  return withWriteSession(
    ports,
    envelope,
    'continuity.procedure.accept',
    undefined,
    async (session) => {
      const key = reviewedArtifactKey(definition.procedureId, definition.version);
      const existing = session.state.acceptedProcedures.get(key);
      // Authority, re-derived from the writer's own replay (ADR-0055 D-D
      // clause 3): an artefact already accepted is not awaiting an acceptance,
      // whatever a page read before the lock.
      if (input.onlyWhileUnaccepted === true && existing) {
        throw new UsageError(
          `${key} is not awaiting an acceptance, so nothing was recorded. An acceptance is ` +
            'recorded only where the record itself proposes one, and by the moment this was ' +
            'read under the lock, the ledger already held one for this version.',
          'other',
        );
      }
      const prior = priorAcceptance({
        key,
        existing,
        digest,
        decisions: session.state.decisions,
      });
      if (prior && existing) {
        return {
          procedureId: definition.procedureId,
          version: definition.version,
          title: definition.title,
          digest,
          decision: prior,
          acceptedAt: existing.acceptedAt,
          alreadyAccepted: true,
        };
      }

      const decisionId = ports.ids.next('decision');
      const at = session.context.at;
      const decision = humanReviewDecision({
        decisionId,
        at,
        actor: envelope.actor,
        reasonCode,
        kind: 'procedure-acceptance',
        target: { type: 'procedure-definition', id: key },
        scope: ['procedure-definition'],
        summary:
          `Accept the consumer-owned Procedure ${key} — "${definition.title}" — as reviewed at ` +
          `${input.location}. Its digest is pinned: the definition loads only while the file ` +
          'still matches what was reviewed.',
      });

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
