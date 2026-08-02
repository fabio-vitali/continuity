import type { RecordedAnswers, RecordedAnswersJson } from '@continuity/contracts/runtime';
import { assertRecord, toDomain } from '@continuity/contracts/runtime';
import {
  AgentUnavailableError,
  type ModelInvocationPort,
  type ModelInvocationRequest,
  type ModelInvocationResult,
} from '@continuity/core';

import { RECORDED_ANSWERS_FILE } from './recorded-answers.js';

export interface AgentSubmissionSourceOptions {
  /** The consumer file's contents, or `null` when it is absent. */
  readonly readDocument: () => Promise<string | null>;
}

/**
 * The adapter behind the `agent-submission` channel: it replays an answer an
 * external coding agent submitted through `continuity agent submit`, keyed by
 * the Case the submission was bound to and then by the step's declared
 * objective.
 *
 * The binding is the point. Two Cases running the same Procedure share one
 * objective string, so an objective-keyed submission would silently answer
 * both; a submission answers only the Case it was made for.
 *
 * A missing file, a malformed file, or a missing submission is the typed
 * failure `agent-unavailable`, which fails the Run closed. It never falls back
 * to the objective-keyed `answers` a human wrote for the recorded channel, and
 * it never triggers a live call: who answers is declared in the versioned
 * Procedure, not inferred from what happens to be available.
 *
 * The provenance it returns is the submitter's own claim. Continuity cannot
 * verify what model an external agent ran; trust in the answer comes from the
 * grounding Check, not from this block.
 */
export class AgentSubmissionSource implements ModelInvocationPort {
  readonly #readDocument: () => Promise<string | null>;

  constructor(options: AgentSubmissionSourceOptions) {
    this.#readDocument = options.readDocument;
  }

  async invoke(request: ModelInvocationRequest): Promise<ModelInvocationResult> {
    const raw = await this.#readDocument();
    if (raw === null) {
      throw new AgentUnavailableError(
        `This step is answered by an external coding agent through ${RECORDED_ANSWERS_FILE}, ` +
          'which this project does not have. Obtain the brief with `continuity inference brief`, ' +
          'submit an answer with `continuity agent submit`, and start the Run again. Nothing ' +
          'falls back to a live call.',
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      throw new AgentUnavailableError(
        `${RECORDED_ANSWERS_FILE} is not valid JSON, so no submission could be read. ` +
          `${(error as Error).message}`,
      );
    }

    let document: RecordedAnswers;
    try {
      document = toDomain<RecordedAnswers>(
        assertRecord<RecordedAnswersJson>('recorded-answers.schema.json', parsed),
      );
    } catch (error) {
      throw new AgentUnavailableError(
        `${RECORDED_ANSWERS_FILE} does not satisfy its published schema, so no submission could ` +
          `be read. ${(error as Error).message}`,
      );
    }

    const submission = document.submissions?.[request.caseId]?.[request.objective];
    if (!submission) {
      throw new AgentUnavailableError(
        `${RECORDED_ANSWERS_FILE} records no submission for this Case and this step's declared ` +
          'objective. Submit one with `continuity agent submit` — a submission is bound to one ' +
          'Case and never serves another — or the Run fails rather than guessing.',
        { objective: request.objective, case_id: request.caseId },
      );
    }
    return { answer: submission.answer, provenance: submission.provenance };
  }
}
