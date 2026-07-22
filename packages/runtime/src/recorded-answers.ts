import type {
  AgentAnswer,
  RecordedAnswers,
  RecordedAnswersJson,
} from '@continuity/contracts/runtime';
import { assertRecord, toDomain } from '@continuity/contracts/runtime';
import {
  AgentUnavailableError,
  type ModelInvocationPort,
  type ModelInvocationRequest,
  type ModelInvocationResult,
} from '@continuity/core';

export const RECORDED_ANSWERS_FILE = '.continuity/recorded-answers.json';

/** The catalog entry that names where an answer came from. */
export const RECORDED_MODEL_ID = 'recorded.no-model-invoked';

export interface RecordedAnswerSourceOptions {
  /**
   * The consumer file's contents, or `null` when it is absent. Continuity never
   * writes this file, so reading it is the whole of its filesystem concern and
   * the path derivation stays in `storage`.
   */
  readonly readDocument: () => Promise<string | null>;
}

/**
 * The only adapter an `agent` step has in this version: it replays an answer a
 * human wrote into `.continuity/recorded-answers.json`, keyed by the step's
 * declared objective.
 *
 * **No model is invoked, no network call is made, and nothing is improvised.** A
 * missing file, a malformed file, or a missing entry is the typed failure
 * `agent-unavailable`, which fails the Run closed. Composing an answer here —
 * even an obviously safe one — would defeat the Check that exists to refuse
 * answers nobody can trace to evidence.
 *
 * It is deliberately a seam rather than a stub. Whoever answers an `agent` step
 * later — Continuity calling a provider, or the external coding agent answering
 * through Continuity's own surface — fills this file's role without changing
 * the shape of anything around it.
 */
export class RecordedAnswerSource implements ModelInvocationPort {
  readonly #readDocument: () => Promise<string | null>;

  constructor(options: RecordedAnswerSourceOptions) {
    this.#readDocument = options.readDocument;
  }

  async invoke(request: ModelInvocationRequest): Promise<ModelInvocationResult> {
    const raw = await this.#readDocument();
    if (raw === null) {
      throw new AgentUnavailableError(
        `This step is answered from ${RECORDED_ANSWERS_FILE}, which this project does not have. ` +
          'No model is invoked in this version: the file is written by hand, and without it the ' +
          'Run fails rather than guessing an answer.',
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      throw new AgentUnavailableError(
        `${RECORDED_ANSWERS_FILE} is not valid JSON, so no answer could be read. ` +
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
        `${RECORDED_ANSWERS_FILE} does not satisfy its published schema, so no answer could be ` +
          `read. ${(error as Error).message}`,
      );
    }

    const answer: AgentAnswer | undefined = document.answers[request.objective];
    if (!answer) {
      throw new AgentUnavailableError(
        `${RECORDED_ANSWERS_FILE} records no answer for the objective this step declares. ` +
          'Add one under exactly that objective, or the Run fails rather than guessing.',
        { objective: request.objective },
      );
    }
    return { answer };
  }
}
