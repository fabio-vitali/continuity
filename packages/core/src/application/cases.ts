import type { Case, CaseProposal, CaseProposalJson, Decision } from '@continuity/contracts/runtime';
import {
  assertAgainstInlineSchema,
  assertRecord,
  SchemaValidationError,
  toDomain,
  toRecord,
} from '@continuity/contracts/runtime';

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

export interface OpenCaseFromProposalInput {
  readonly fromSignalId: string;
  /** The parsed proposal document, exactly as the file contains it. */
  readonly document: unknown;
  /** How the file was named on the surface that read it, for messages. */
  readonly location: string;
}

export interface OpenCaseResult {
  readonly case: Case;
  readonly alreadyOpen: boolean;
}

/** A completion condition the caller has already put into camelCase domain shape. */
interface AuthoredCondition {
  readonly conditionId: string;
  readonly statement: string;
  readonly checks: readonly {
    readonly checkId: string;
    readonly version: string;
    readonly params: Readonly<Record<string, unknown>>;
  }[];
}

/**
 * Resolve every Check a Case declares, validate each condition's parameters
 * against that Check's own schema, and open the Case. Both authoring surfaces —
 * the single-condition flag form and the reviewed proposal document — funnel
 * through here, so a completion condition that names an unresolvable or
 * misconfigured Check is a usage error at authoring time on either path, never a
 * surprise at Run time.
 */
async function resolveAndOpenCase(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  input: {
    readonly fromSignalId: string;
    readonly title: string;
    readonly intendedOutcome: string;
    readonly conditions: readonly AuthoredCondition[];
  },
): Promise<OpenCaseResult> {
  await requireAcceptedProfile(ports);

  for (const condition of input.conditions) {
    for (const check of condition.checks) {
      const resolved = await ports.definitions.loadCheck(check.checkId, check.version);
      assertAgainstInlineSchema(
        `params for ${check.checkId}@${check.version}`,
        resolved.definition.paramsSchema,
        check.params,
      );
    }
  }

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
      acceptance: 'proposed',
      lifecycle: 'open',
      signalIds: [input.fromSignalId],
      completionConditions: input.conditions.map((condition) => ({
        conditionId: condition.conditionId,
        statement: condition.statement,
        checks: condition.checks.map((check) => ({
          checkId: check.checkId,
          version: check.version,
          params: toRecord(check.params),
        })),
      })),
      createdAt: session.context.at,
      createdBy: envelope.actor,
    };

    await session.apply(openCase(session.state, session.context, { case: record }));
    session.span.setAttributes({ 'continuity.case.id': caseId });
    return { case: record, alreadyOpen: false };
  });
}

/**
 * `continuity case open` — the single-condition flag form. The human states the
 * intended outcome and one completion condition. No model runs in this version,
 * so a Signal proposes attention and a human authors the Case. That makes
 * invariant 3 structural rather than merely policed.
 */
export async function openCaseCommand(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  input: OpenCaseInput,
): Promise<OpenCaseResult> {
  return resolveAndOpenCase(ports, envelope, {
    fromSignalId: input.fromSignalId,
    title: input.title,
    intendedOutcome: input.intendedOutcome,
    conditions: [
      {
        conditionId: 'declared-completion',
        statement: input.conditionStatement,
        checks: [{ checkId: input.checkId, version: input.checkVersion, params: input.params }],
      },
    ],
  });
}

/**
 * `continuity case open --from <path>` — the reviewed proposal form. A
 * definition of done with several completion conditions is neither usable nor
 * reviewable as eight flags on a command line, so a consumer commits a Case
 * document and opens the Case from it.
 *
 * The document carries the title, the intended outcome, and every completion
 * condition; the command supplies the lifecycle fields a Case also needs — its
 * id, its stage, its originating Signal, and its authorship. The proposal is not
 * digest-pinned: it is copied into the ledger once at `case.opened`, and the
 * ledger record is authoritative from that moment.
 */
export async function openCaseFromProposal(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  input: OpenCaseFromProposalInput,
): Promise<OpenCaseResult> {
  let proposal: CaseProposalJson;
  try {
    proposal = assertRecord<CaseProposalJson>('case-proposal.schema.json', input.document);
  } catch (error) {
    if (error instanceof SchemaValidationError) {
      throw new UsageError(
        `${input.location} is not a valid Case proposal, so no Case was opened. ${error.message}`,
      );
    }
    throw error;
  }

  const domain = toDomain<CaseProposal>(proposal);
  return resolveAndOpenCase(ports, envelope, {
    fromSignalId: input.fromSignalId,
    title: domain.title,
    intendedOutcome: domain.intendedOutcome,
    conditions: domain.completionConditions.map((condition) => ({
      conditionId: condition.conditionId,
      statement: condition.statement,
      checks: condition.checks.map((check) => ({
        checkId: check.checkId,
        version: check.version,
        params: check.params as Readonly<Record<string, unknown>>,
      })),
    })),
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
