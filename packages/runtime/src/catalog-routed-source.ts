import {
  AgentUnavailableError,
  UsageError,
  type DefinitionSourcePort,
  type ModelInvocationPort,
  type ModelInvocationRequest,
  type ModelInvocationResult,
} from '@continuity/core';

/**
 * The router that makes "who answers is declared" mechanical. It resolves the
 * step's model id against the shipped Model Catalog and dispatches on the
 * entry's declared `answered_via` channel — never on the id itself, which
 * keeps ADR-0007's neutrality rule falsifiable: changing who answers a step
 * means publishing a different catalog entry in a reviewed Procedure version.
 *
 * There is no fallback in any direction, ever. A submission channel with no
 * submission fails the Run closed; a live channel with no composed live
 * adapter (no credential in the environment) fails the Run closed; neither
 * absence triggers the other path.
 */
export interface CatalogRoutedAnswerSourceOptions {
  readonly definitions: DefinitionSourcePort;
  /** The recorded channel: objective-keyed answers a human wrote. */
  readonly replay: ModelInvocationPort;
  /** The submission channel: Case-bound answers an external agent submitted. */
  readonly submission: ModelInvocationPort;
  /**
   * The live channel, present only when the composition root read a credential
   * from its environment. Its absence fails a live entry closed.
   */
  readonly live?: ModelInvocationPort;
}

export class CatalogRoutedAnswerSource implements ModelInvocationPort {
  readonly #options: CatalogRoutedAnswerSourceOptions;

  constructor(options: CatalogRoutedAnswerSourceOptions) {
    this.#options = options;
  }

  async invoke(request: ModelInvocationRequest): Promise<ModelInvocationResult> {
    const catalog = (await this.#options.definitions.loadModelCatalog()).definition;
    const entry = catalog.models.find((model) => model.id === request.modelId);
    if (!entry) {
      // Load-time validation refuses a Procedure naming an uncatalogued model,
      // so reaching this line is a defect, not a Run outcome.
      throw new UsageError(
        `Model ${request.modelId} is not in this version's Model Catalog, so no channel is ` +
          'declared for it and nothing will be inferred.',
      );
    }

    // Captured here, at the actual routed invoke — the read that decides the
    // channel — rather than at Procedure load-time validation. The two reads
    // agree today because both read the same shipped file, but the recorded
    // value must describe what actually resolved this call.
    const catalogVersion = catalog.version;

    const channel = entry.answeredVia?.channel ?? 'replay';
    switch (channel) {
      case 'replay':
        return { ...(await this.#options.replay.invoke(request)), catalogVersion };
      case 'agent-submission':
        return { ...(await this.#options.submission.invoke(request)), catalogVersion };
      case 'anthropic-messages': {
        if (!this.#options.live) {
          throw new AgentUnavailableError(
            `Catalog entry ${entry.id} is answered by a live call to the Anthropic Messages ` +
              'API, and no credential is available: set ANTHROPIC_API_KEY in the environment. ' +
              'The Run fails closed rather than falling back to a recorded answer.',
          );
        }
        return { ...(await this.#options.live.invoke(request)), catalogVersion };
      }
    }
  }
}
