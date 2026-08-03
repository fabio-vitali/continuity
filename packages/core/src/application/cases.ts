import type { Case, CaseProposal, CaseProposalJson, Decision } from '@continuity/contracts/runtime';
import {
  assertAgainstInlineSchema,
  assertRecord,
  canonicalJson,
  SchemaValidationError,
  toDomain,
  toRecord,
} from '@continuity/contracts/runtime';

import { acceptCase, openCase } from '../engine.js';
import { UsageError } from '../errors.js';
import type { CaseAcceptPorts, CaseOpenPorts } from '../capabilities.js';
import type { PublicationTarget } from '../ports.js';
import { publishGrantSentence, publishScopeEntry } from '../publication.js';
import {
  assertDecisionReasonCode,
  humanReviewDecision,
  withWriteSession,
  type CommandEnvelope,
} from './context.js';
import { requireAcceptedProfile } from './read-session.js';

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
  /**
   * Open only while the ledger holds **no Case with this proposal's content**
   * (ADR-0055 D-D clause 3). A proposal is copied into the ledger verbatim at
   * `case.opened`, so content equality is what "already opened" means. The
   * served surface passes it, because a page is a snapshot; the CLI does not —
   * deliberately opening a second Case from the same document at a terminal
   * stays possible, and stays deliberate.
   */
  readonly onlyWhileUnopened?: boolean;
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
  ports: CaseOpenPorts,
  envelope: CommandEnvelope,
  input: {
    readonly fromSignalId: string;
    readonly title: string;
    readonly intendedOutcome: string;
    readonly conditions: readonly AuthoredCondition[];
    /**
     * The Procedure the author means this Case's first Run to use (ADR-0060
     * D-B), copied verbatim from the proposal document and **not resolved**.
     *
     * Nothing here loads it, checks that a Decision accepted it, or pins its
     * digest: opening is authorship, and a Procedure may be accepted after a
     * Case is opened, so the derivation is the gate rather than the command
     * (D-H). Only the reviewed proposal form supplies it — the single-condition
     * flag form does not, deliberately (cut 3).
     */
    readonly intendedProcedure?: Case['intendedProcedure'];
    readonly onlyWhileUnopened?: boolean;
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

    // Authority, re-derived from the writer's own replay (ADR-0055 D-D
    // clause 3): a proposal already opened proposes nothing, whatever a page
    // read before the lock. Opened means content equality, because that is the
    // only identity a proposal has — it is copied into the ledger verbatim.
    if (input.onlyWhileUnopened === true) {
      const contentOf = (source: {
        readonly title: string;
        readonly intendedOutcome: string;
        readonly completionConditions: Case['completionConditions'];
      }) =>
        canonicalJson(
          toRecord({
            title: source.title,
            intendedOutcome: source.intendedOutcome,
            completionConditions: source.completionConditions,
          }),
        );
      const proposed = contentOf({
        title: input.title,
        intendedOutcome: input.intendedOutcome,
        completionConditions: input.conditions.map((condition) => ({
          conditionId: condition.conditionId,
          statement: condition.statement,
          checks: condition.checks.map((check) => ({
            checkId: check.checkId,
            version: check.version,
            params: toRecord(check.params),
          })),
        })),
      });
      const opened = [...session.state.cases.values()].some(
        (entry) => contentOf(entry.record) === proposed,
      );
      if (opened) {
        throw new UsageError(
          'This proposal is already open as a Case, so no Case was opened. A Case is opened ' +
            'from a committed proposal only while the record holds none with its content, and ' +
            'by the moment this was read under the lock, it held one.',
          'other',
        );
      }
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
      ...(input.intendedProcedure === undefined
        ? {}
        : { intendedProcedure: input.intendedProcedure }),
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
  ports: CaseOpenPorts,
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
  ports: CaseOpenPorts,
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
    // Copied, never resolved (ADR-0060 D-B): the schema decided its shape, and
    // whether it names something this project can run is the derivation's
    // question at the moment a person is asked, not this command's.
    ...(domain.intendedProcedure === undefined
      ? {}
      : { intendedProcedure: domain.intendedProcedure }),
    ...(input.onlyWhileUnopened === undefined
      ? {}
      : { onlyWhileUnopened: input.onlyWhileUnopened }),
  });
}

export interface AcceptCaseResult {
  readonly case: Case;
  readonly decision: Decision;
  readonly alreadyAccepted: boolean;
  /**
   * Where this acceptance permits a candidate to be published, when `--may-publish`
   * asked for it. Absent means no grant, which is the ordinary case and is not an
   * error: a Case whose Procedure never publishes needs none (ADR-0029 D-B).
   */
  readonly grant?: PublicationTarget;
  /**
   * The acceptance this one supersedes, when the Case had already been accepted.
   * Present is how a withdrawal reads: the earlier Decision stands in the ledger,
   * and the next Run acts under this one.
   */
  readonly supersedesDecisionId?: string;
}

/**
 * `continuity case accept` — the human-floor Decision that authorises work on a
 * Case, and the one place a publish grant can enter.
 *
 * `--may-publish` adds a **second entry to the Decision's existing `scope`
 * array**, `publish:github:<owner>/<repo>`, resolved from the consumer
 * repository's own remote (ADR-0029 D-B). There is no new field and no new
 * schema: §3 already defines a Decision as an approval naming exactly what it
 * approves, and the array is where that name goes. The runner reads the array;
 * the sentence printed beside it is for the human.
 *
 * The target is resolved **before the write session**, so a grant that cannot be
 * resolved refuses having recorded nothing at all.
 */
export async function acceptCaseCommand(
  ports: CaseAcceptPorts,
  envelope: CommandEnvelope,
  input: {
    readonly caseId: string;
    readonly reasonCode: string;
    /** A human typed `--may-publish`. There is no other way for a grant to exist. */
    readonly mayPublish?: boolean;
    /**
     * Record the acceptance only while the record still **proposes** one
     * (ADR-0043 D-C).
     *
     * The served surface passes it, because a page is a snapshot: between the
     * reading that proposed the act and the moment the writer lock is taken,
     * another command may have accepted the Case, and a supersession the page
     * never proposed is not the act a person authorised.
     *
     * **The CLI does not pass it**, and that is deliberate rather than an
     * omission: `continuity case accept` a second time is how a publication
     * grant is withdrawn, and the supersession below is what makes that work.
     */
    readonly onlyWhileProposed?: boolean;
  },
): Promise<AcceptCaseResult> {
  const reasonCode = assertDecisionReasonCode(input.reasonCode);
  await requireAcceptedProfile(ports);

  // A grant names where, and the where comes from the repository rather than
  // from an argument: a permission the approver could mistype is not one they
  // reviewed. Resolved here, outside the lock and before any write, so every
  // refusal it owes leaves the ledger untouched.
  const grant = input.mayPublish === true ? await ports.publication.resolveTarget() : null;

  return withWriteSession(ports, envelope, 'continuity.case.accept', undefined, async (session) => {
    const caseState = session.state.cases.get(input.caseId);
    if (!caseState) throw new UsageError(`Unknown Case: ${input.caseId}`, 'other');

    const decisionId = ports.ids.next('decision');
    const recorded = session.state.decisions.get(decisionId);
    if (recorded) {
      return { case: caseState.record, decision: recorded, alreadyAccepted: true };
    }

    // Authority, re-derived from the writer's own replay (ADR-0043 D-C). It sits
    // after the idempotency short-circuit on purpose: a retry under the same key
    // is one act observed twice, and it is answered as one.
    if (input.onlyWhileProposed === true && caseState.acceptance !== 'proposed') {
      throw new UsageError(
        `Case ${input.caseId} is not awaiting an acceptance, so nothing was recorded. An ` +
          'acceptance is recorded only where the record itself proposes one, and by the moment ' +
          'this was read under the lock, this Case proposed none.',
        'other',
      );
    }

    // The acceptance this one replaces, if any. `run start` reads the last
    // Decision, so a second acceptance is how a grant is withdrawn — the earlier
    // one stays in the ledger, unrewritten.
    const superseded =
      caseState.acceptance === 'accepted' ? caseState.decisionIds.at(-1) : undefined;

    const at = session.context.at;
    const grantSentence = grant === null ? null : publishGrantSentence(grant.host, grant.container);
    const decision = humanReviewDecision({
      decisionId,
      at,
      actor: envelope.actor,
      reasonCode,
      kind: 'case-acceptance',
      target: { type: 'case', id: input.caseId },
      scope: [
        `case:${input.caseId}`,
        ...(grant === null ? [] : [publishScopeEntry(grant.container)]),
      ],
      summary:
        `Accept Case ${input.caseId}: ${caseState.record.title}.` +
        (grantSentence === null ? '' : ` ${grantSentence}`),
    });

    await session.apply(
      acceptCase(session.state, session.context, { caseId: input.caseId, decision }),
    );
    session.span.setAttributes({
      'continuity.case.id': input.caseId,
      'continuity.decision.id': decisionId,
    });
    return {
      case: caseState.record,
      decision,
      alreadyAccepted: false,
      ...(grant === null ? {} : { grant }),
      ...(superseded === undefined ? {} : { supersedesDecisionId: superseded }),
    };
  });
}
