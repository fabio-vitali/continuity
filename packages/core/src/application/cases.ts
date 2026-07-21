import type { Case, Decision } from '@continuity/contracts/runtime';
import { assertAgainstInlineSchema, toRecord } from '@continuity/contracts/runtime';

import { acceptCase, openCase } from '../engine.js';
import { UsageError } from '../errors.js';
import type { ApplicationPorts } from '../ports.js';
import {
  assertDecisionReasonCode,
  requireAcceptedProfile,
  withWriteSession,
  type CommandEnvelope,
} from './context.js';

export interface OpenCaseInput {
  readonly fromSignalId: string;
  readonly title: string;
  readonly intendedOutcome: string;
  readonly conditionStatement: string;
  readonly checkId: string;
  readonly checkVersion: string;
  readonly params: Readonly<Record<string, unknown>>;
}

export interface OpenCaseResult {
  readonly case: Case;
  readonly alreadyOpen: boolean;
}

/**
 * `continuity case open` — the human states the intended outcome and the
 * completion condition. No model runs in this version, so a Signal proposes
 * attention and a human authors the Case. That makes invariant 3 structural
 * rather than merely policed.
 */
export async function openCaseCommand(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  input: OpenCaseInput,
): Promise<OpenCaseResult> {
  await requireAcceptedProfile(ports);

  // A completion condition that names an unresolvable or misconfigured Check is
  // not a completion condition. Resolving the definition here means the failure
  // is a usage error at authoring time, not a surprise at Run time.
  const check = await ports.definitions.loadCheck(input.checkId, input.checkVersion);
  assertAgainstInlineSchema(
    `params for ${input.checkId}@${input.checkVersion}`,
    check.definition.paramsSchema,
    input.params,
  );

  return withWriteSession(ports, envelope, 'continuity.case.open', undefined, async (session) => {
    if (!session.state.signals.has(input.fromSignalId)) {
      throw new UsageError(`Unknown Signal: ${input.fromSignalId}`, 'other', {
        signalId: input.fromSignalId,
      });
    }

    const caseId = ports.ids.next('case');
    const existing = session.state.cases.get(caseId);
    if (existing) return { case: existing.record, alreadyOpen: true };

    const record: Case = {
      caseId,
      title: input.title,
      intendedOutcome: input.intendedOutcome,
      stage: 'proposed',
      signalIds: [input.fromSignalId],
      completionConditions: [
        {
          conditionId: 'declared-completion',
          statement: input.conditionStatement,
          checks: [
            {
              checkId: input.checkId,
              version: input.checkVersion,
              params: toRecord(input.params),
            },
          ],
        },
      ],
      createdAt: session.context.at,
      createdBy: envelope.actor,
    };

    await session.apply(openCase(session.state, session.context, { case: record }));
    session.span.setAttributes({ 'continuity.case.id': caseId });
    return { case: record, alreadyOpen: false };
  });
}

export interface AcceptCaseResult {
  readonly case: Case;
  readonly decision: Decision;
  readonly alreadyAccepted: boolean;
}

/** `continuity case accept` — the human-floor Decision that authorises work on a Case. */
export async function acceptCaseCommand(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  input: { readonly caseId: string; readonly reasonCode: string },
): Promise<AcceptCaseResult> {
  const reasonCode = assertDecisionReasonCode(input.reasonCode);
  await requireAcceptedProfile(ports);

  return withWriteSession(ports, envelope, 'continuity.case.accept', undefined, async (session) => {
    const caseState = session.state.cases.get(input.caseId);
    if (!caseState) throw new UsageError(`Unknown Case: ${input.caseId}`, 'other');

    const decisionId = ports.ids.next('decision');
    const recorded = session.state.decisions.get(decisionId);
    if (recorded) {
      return { case: caseState.record, decision: recorded, alreadyAccepted: true };
    }

    const at = session.context.at;
    const decision: Decision = {
      decisionId,
      kind: 'case-acceptance',
      status: 'approved',
      target: { type: 'case', id: input.caseId },
      basis: { id: 'human-review', version: '1.0.0' },
      scope: [`case:${input.caseId}`],
      requestedBy: envelope.actor,
      requestedAt: at,
      actor: envelope.actor,
      decidedAt: at,
      summary: `Accept Case ${input.caseId}: ${caseState.record.title}.`,
      reasonCode,
    };

    await session.apply(
      acceptCase(session.state, session.context, { caseId: input.caseId, decision }),
    );
    session.span.setAttributes({
      'continuity.case.id': input.caseId,
      'continuity.decision.id': decisionId,
    });
    return { case: caseState.record, decision, alreadyAccepted: false };
  });
}
