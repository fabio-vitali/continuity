import type {
  AnswerProvenance,
  CatalogModel,
  Effort,
  ModelSelection,
  ProcedureAgentStep,
} from '@continuity/contracts/runtime';
import {
  isInferenceStep,
  SchemaValidationError,
  toRecord,
  validateRecord,
} from '@continuity/contracts/runtime';

import { UsageError } from '../errors.js';
import type { ApplicationPorts } from '../ports.js';
import { withWriteSession, type CommandEnvelope } from './context.js';
import { requireAcceptedProfile, type ReadSession } from './read-session.js';

/**
 * The agent surface: how an external coding agent — the architecture's named
 * external actor — answers an `agent` step through Continuity's own CLI.
 *
 * `inferenceBrief` is a read-only query, taken without the lock. `submitAgentAnswer`
 * validates everything it can at submission time — before any Run — stamps
 * provenance, and writes the Case-bound submission into the consumer answers
 * file. Its locked section is a write session (ADR-0054 D-C), so it performs
 * the prologue's recoveries like every other holder of the writer lock; the
 * submission itself still appends no ledger event: a submission is consumer
 * input, not product truth, and the Run that consumes it records what was used.
 */

export interface InferenceBriefInput {
  readonly caseId: string;
  readonly procedureId: string;
  readonly procedureVersion: string;
}

export interface InferenceBriefStep {
  readonly stepId: string;
  readonly title: string;
  /** Verbatim from the versioned Procedure. */
  readonly objective: string;
  readonly answeredBy: {
    readonly catalogId: string;
    readonly effort: Effort;
    readonly label: string;
    readonly channel: string;
  };
  /** Advisory: the answering agent sees it and may honor it; nothing enforces it. */
  readonly requested: (ModelSelection & { readonly label: string }) | null;
  readonly answerRef: 'cited-assertions';
}

export interface InferenceBriefResult {
  readonly caseId: string;
  readonly caseTitle: string;
  readonly intendedOutcome: string;
  readonly procedureId: string;
  readonly procedureVersion: string;
  /**
   * Who published the Procedure this brief comes from: the product, or this
   * consumer. A consumer-owned definition names the Decision date on which a
   * human reviewed and pinned it, because "who decided this, and when" is the
   * first thing an answering agent should be able to see.
   */
  readonly procedureProvenance: 'product' | 'project';
  readonly procedureAcceptedAt: string | null;
  /** The declared test command whose TAP report is the step's evidence. */
  readonly testCommand: readonly string[];
  readonly steps: readonly InferenceBriefStep[];
}

function agentSteps(steps: readonly { executor: string }[]): ProcedureAgentStep[] {
  // `agent` is the frozen deprecated spelling of `inference`, dispatched
  // identically (ADR-0024 D-E). It exists so one digest-pinned artifact keeps
  // loading, and for no other reason — and the comparison lives in one place
  // (ADR-0041 D-H) so a sixth site cannot spell it differently.
  return steps.filter((step): step is ProcedureAgentStep => isInferenceStep(step));
}

export async function inferenceBrief(
  session: ReadSession,
  input: InferenceBriefInput,
): Promise<InferenceBriefResult> {
  const ports = session.ports;
  const profile = session.profile;
  const procedure = await ports.definitions.loadProcedure(
    input.procedureId,
    input.procedureVersion,
  );
  const pending = agentSteps(procedure.definition.steps);
  if (pending.length === 0) {
    throw new UsageError(
      `Procedure ${input.procedureId}@${input.procedureVersion} declares no agent step, so ` +
        'there is nothing to brief.',
    );
  }

  const state = session.state;
  const caseState = state.cases.get(input.caseId);
  if (!caseState) throw new UsageError(`Unknown Case: ${input.caseId}`, 'other');

  const catalog = (await ports.definitions.loadModelCatalog()).definition;
  const entryOf = (catalogId: string): CatalogModel => {
    const entry = catalog.models.find((model) => model.id === catalogId);
    if (!entry) {
      throw new UsageError(
        `Model ${catalogId} is not in this version's Model Catalog. The definitions are ` +
          'validated at load, so this is a defect worth reporting.',
      );
    }
    return entry;
  };

  return {
    caseId: input.caseId,
    caseTitle: caseState.record.title,
    intendedOutcome: caseState.record.intendedOutcome,
    procedureId: procedure.definition.procedureId,
    procedureVersion: procedure.definition.version,
    procedureProvenance: procedure.definition.provenance,
    procedureAcceptedAt:
      state.acceptedProcedures.get(
        `${procedure.definition.procedureId}@${procedure.definition.version}`,
      )?.acceptedAt ?? null,
    testCommand: profile.commands.test.argv,
    steps: pending.map((step) => {
      const entry = entryOf(step.model.catalogId);
      return {
        stepId: step.stepId,
        title: step.title,
        objective: step.objective,
        answeredBy: {
          catalogId: step.model.catalogId,
          effort: step.model.effort,
          label: entry.label,
          channel: entry.answeredVia?.channel ?? 'replay',
        },
        requested: step.requested
          ? { ...step.requested, label: entryOf(step.requested.catalogId).label }
          : null,
        answerRef: step.answerRef,
      };
    }),
  };
}

export interface SubmitAgentAnswerInput {
  readonly caseId: string;
  readonly procedureId: string;
  readonly procedureVersion: string;
  /** Which agent step; may be omitted when the Procedure declares exactly one. */
  readonly stepId: string | null;
  readonly citedAssertions: readonly string[];
  /** The submitter's own claim. Continuity cannot verify it and says so. */
  readonly reportedModelId: string;
  /** Overwriting an existing submission is never silent. */
  readonly overwrite: boolean;
}

export interface SubmitAgentAnswerResult {
  readonly caseId: string;
  readonly stepId: string;
  readonly objective: string;
  readonly provenance: AnswerProvenance;
  readonly overwrote: boolean;
}

interface SubmissionEntryJson {
  answer: { cited_assertions: string[] };
  provenance: { submitted_by: string; reported_model_id: string; submitted_at: string };
}

export async function submitAgentAnswer(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  input: SubmitAgentAnswerInput,
): Promise<SubmitAgentAnswerResult> {
  await requireAcceptedProfile(ports);
  const procedure = await ports.definitions.loadProcedure(
    input.procedureId,
    input.procedureVersion,
  );
  const candidates = agentSteps(procedure.definition.steps);
  if (candidates.length === 0) {
    throw new UsageError(
      `Procedure ${input.procedureId}@${input.procedureVersion} declares no agent step, so ` +
        'there is nothing to submit an answer for.',
    );
  }
  const step = input.stepId
    ? candidates.find((candidate) => candidate.stepId === input.stepId)
    : candidates.length === 1
      ? candidates[0]
      : undefined;
  if (!step) {
    throw new UsageError(
      input.stepId
        ? `Procedure ${input.procedureId}@${input.procedureVersion} has no agent step ` +
            `"${input.stepId}". Agent steps: ${candidates.map((c) => c.stepId).join(', ')}.`
        : `Procedure ${input.procedureId}@${input.procedureVersion} declares more than one ` +
            `agent step; name one with --step. Agent steps: ` +
            `${candidates.map((c) => c.stepId).join(', ')}.`,
    );
  }

  // The submission surface serves exactly the entries declared as answered by
  // an external agent's submission. Routing never infers, and neither does
  // submission: a step answered by replay or by a live call refuses this path.
  const catalog = (await ports.definitions.loadModelCatalog()).definition;
  const entry = catalog.models.find((model) => model.id === step.model.catalogId);
  const channel = entry?.answeredVia?.channel ?? 'replay';
  if (channel !== 'agent-submission') {
    throw new UsageError(
      `Step "${step.stepId}" is answered through the "${channel}" channel, not by an external ` +
        'agent submission. Who answers is declared in the versioned Procedure and is never ' +
        'switched by a submission.',
    );
  }

  if (input.reportedModelId.trim().length === 0) {
    throw new UsageError(
      'A submission reports the model that composed it (--reported-model). Continuity records ' +
        'the claim as provenance, labeled as reported and not verified.',
    );
  }

  // Fail fast: the canonical answer schema is enforced now, at submission
  // time, not discovered by the Run later.
  const answerRecord = { cited_assertions: [...input.citedAssertions] };
  const validation = validateRecord('agent-answer.schema.json', answerRecord);
  if (!validation.valid) {
    throw new UsageError(
      'The submission does not match the declared "cited-assertions" answer shape, so it was ' +
        `not written. ${new SchemaValidationError('agent-answer.schema.json', validation.errors).message}`,
    );
  }

  // The write happens under a write session: two submitters, or a submitter
  // racing a Run, must not interleave on the file — and a holder of the writer
  // lock owes the prologue's recoveries, whatever it came to write.
  return withWriteSession(
    ports,
    envelope,
    'continuity.agent.submit',
    undefined,
    async (session) => {
      session.span.setAttributes({ 'continuity.case.id': input.caseId });
      if (!session.state.cases.has(input.caseId)) {
        throw new UsageError(`Unknown Case: ${input.caseId}`, 'other');
      }

      const raw = await ports.submissions.read();
      let document: Record<string, unknown>;
      if (raw === null) {
        document = { schema_version: '0.2.0', answers: {} };
      } else {
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch (error) {
          throw new UsageError(
            'The consumer answers file is not valid JSON, so nothing was written over it. ' +
              `Fix it first. ${(error as Error).message}`,
          );
        }
        const documentValidation = validateRecord('recorded-answers.schema.json', parsed);
        if (!documentValidation.valid) {
          throw new UsageError(
            'The consumer answers file does not satisfy its published schema, so nothing was ' +
              'written over it. Fix it first. ' +
              new SchemaValidationError('recorded-answers.schema.json', documentValidation.errors)
                .message,
          );
        }
        document = parsed as Record<string, unknown>;
      }

      const submissions = {
        ...(document['submissions'] as
          Record<string, Record<string, SubmissionEntryJson>> | undefined),
      };
      const forCase = { ...submissions[input.caseId] };
      const existing = forCase[step.objective];
      if (existing && !input.overwrite) {
        throw new UsageError(
          `A submission already exists for Case ${input.caseId} and this step's objective. ` +
            'Overwriting consumer-owned input is never silent: pass --overwrite to replace it.',
        );
      }

      const provenance: AnswerProvenance = {
        submittedBy: envelope.actor,
        reportedModelId: input.reportedModelId,
        submittedAt: ports.clock.now(),
      };
      forCase[step.objective] = {
        answer: answerRecord,
        provenance: toRecord<SubmissionEntryJson['provenance']>(provenance),
      };
      submissions[input.caseId] = forCase;

      const next = {
        ...document,
        // A document carrying submissions declares the version that defines
        // them; a bare 0.1.0 file keeps its meaning, its entries, and its bytes
        // until this explicit, consumer-invoked write.
        schema_version: '0.2.0',
        submissions,
      };
      // The one writer of this file never writes what its own schema refuses.
      const nextValidation = validateRecord('recorded-answers.schema.json', next);
      if (!nextValidation.valid) {
        throw new UsageError(
          'The updated answers document would not satisfy its published schema, so nothing was ' +
            'written. This is a defect worth reporting. ' +
            new SchemaValidationError('recorded-answers.schema.json', nextValidation.errors)
              .message,
        );
      }
      await ports.submissions.write(`${JSON.stringify(next, null, 2)}\n`);

      return {
        caseId: input.caseId,
        stepId: step.stepId,
        objective: step.objective,
        provenance,
        overwrote: Boolean(existing),
      };
    },
  );
}
