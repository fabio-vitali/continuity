import { sanitizeText, toDomain } from '@continuity/contracts/runtime';
import {
  AgentUnavailableError,
  ModelMismatchError,
  UsageError,
  type DefinitionSourcePort,
  type ModelInvocationPort,
  type ModelInvocationRequest,
  type ModelInvocationResult,
} from '@continuity/core';

/**
 * The live adapter: one bounded `POST` to the Anthropic Messages API, made
 * with the platform's own `fetch`. This is the only file in the product that
 * may reach the network, and a guard enforces exactly that. There are no
 * retries, no streaming, no tools, and no sampling parameters; the official
 * SDK is deliberately not taken, because the published bundle declares zero
 * runtime dependencies and this is one bounded request.
 *
 * **Structural discard.** The response is parsed into exactly `{answer,
 * usage}` and everything else dies here: the prompt this adapter composes,
 * the raw response body, and any thinking blocks the provider returned have
 * no field to land in. Core's own validation of the answer against the
 * canonical schema — before anything is recorded — remains the real gate;
 * the provider-side format constraint below is a convenience, not the check.
 *
 * **The credential is opaque.** It arrives from a composition root, is placed
 * in the request header, and appears in nothing else: no port type, no event,
 * no evidence payload, no span attribute, no error message. Errors are built
 * from the HTTP status and the provider's own error type and message, passed
 * through `sanitizeText` and bounded; request headers are never serialized.
 */
export const ANTHROPIC_MESSAGES_ENDPOINT = 'https://api.anthropic.com/v1/messages';

const ANTHROPIC_VERSION = '2023-06-01';

/** The answer is at most five short strings; nothing longer is ever wanted. */
const MAX_ANSWER_TOKENS = 1024;

/** How much sanitized provider text an error message may carry. */
const ERROR_DETAIL_LIMIT = 300;

/**
 * A provider-side mirror of `agent-answer.schema.json`, stated as a plain
 * literal because the wire format wants a bare schema without `$id` keys, and
 * without the size constraints of the canonical shape: the Messages API
 * rejects `maxItems` on arrays outright (HTTP 400, observed 2026-07-24).
 * This mirror is a convenience; core's own validation of the answer against
 * the canonical schema — before anything is recorded — is the real gate.
 */
const ANSWER_FORMAT = {
  type: 'json_schema',
  schema: {
    type: 'object',
    required: ['cited_assertions'],
    properties: {
      cited_assertions: {
        type: 'array',
        items: { type: 'string' },
      },
    },
    additionalProperties: false,
  },
} as const;

export interface AnthropicMessagesSourceOptions {
  /** The provider credential, handed in as an opaque value by a composition root. */
  readonly apiKey: string;
  /** Where the wire model id and the supported efforts are declared. */
  readonly definitions: DefinitionSourcePort;
  /** Injected by tests; defaults to the platform fetch. */
  readonly fetchImpl?: typeof globalThis.fetch;
}

function bounded(text: string): string {
  return sanitizeText(text, { maxLength: ERROR_DETAIL_LIMIT }).text;
}

export class AnthropicMessagesSource implements ModelInvocationPort {
  readonly #apiKey: string;
  readonly #definitions: DefinitionSourcePort;
  readonly #fetch: typeof globalThis.fetch;

  constructor(options: AnthropicMessagesSourceOptions) {
    this.#apiKey = options.apiKey;
    this.#definitions = options.definitions;
    this.#fetch = options.fetchImpl ?? globalThis.fetch;
  }

  async invoke(request: ModelInvocationRequest): Promise<ModelInvocationResult> {
    const catalog = (await this.#definitions.loadModelCatalog()).definition;
    const entry = catalog.models.find((model) => model.id === request.modelId);
    if (!entry || entry.answeredVia?.channel !== 'anthropic-messages') {
      throw new UsageError(
        `Catalog entry ${request.modelId} is not declared as answered by the Anthropic ` +
          'Messages API, so this adapter refuses it.',
      );
    }
    if (!this.#apiKey) {
      throw new AgentUnavailableError(
        `Catalog entry ${entry.id} is answered by a live call, and no credential was provided ` +
          'to this adapter. Set ANTHROPIC_API_KEY in the environment. The Run fails closed ' +
          'rather than falling back to a recorded answer.',
      );
    }

    const wireModelId = entry.answeredVia.wireModelId;
    // The mapping rule: map the declared effort 1:1 where the entry supports a
    // selection, never send what the model rejects. An entry with a single
    // supported effort has nothing to select, and the one such live model
    // (Haiku 4.5) rejects the effort parameter outright — so it gets neither
    // `output_config.effort` nor `thinking`.
    const sendEffort = entry.supportedEfforts.length > 1;

    // The prompt is composed here and dies here. Only the system-authored
    // objective — versioned in the Procedure — is ever recorded.
    const prompt = [
      `Objective: ${request.objective}`,
      ...request.evidence.map((slice) => `${slice.label}:\n${slice.text}`),
      'Return JSON only, matching the required schema: select at most five strings, each ' +
        'quoted verbatim from the evidence above. Return an empty selection when nothing ' +
        'applies.',
    ].join('\n\n');

    const body = {
      model: wireModelId,
      max_tokens: MAX_ANSWER_TOKENS,
      messages: [{ role: 'user', content: prompt }],
      output_config: {
        ...(sendEffort ? { effort: request.effort } : {}),
        format: ANSWER_FORMAT,
      },
      ...(sendEffort ? { thinking: { type: 'adaptive' } } : {}),
    };

    let response: Response;
    try {
      response = await this.#fetch(ANTHROPIC_MESSAGES_ENDPOINT, {
        method: 'POST',
        headers: {
          'x-api-key': this.#apiKey,
          'anthropic-version': ANTHROPIC_VERSION,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    } catch (error) {
      throw new AgentUnavailableError(
        `The Anthropic Messages API could not be reached: ${bounded((error as Error).message)}. ` +
          'No answer was obtained, nothing was recorded, and nothing falls back.',
      );
    }

    if (!response.ok) {
      const providerError = await readProviderError(response);
      throw new AgentUnavailableError(
        `The Anthropic Messages API refused the call (HTTP ${response.status}` +
          `${providerError ? `; ${providerError}` : ''}). No answer was obtained and the Run ` +
          'fails closed.',
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new AgentUnavailableError(
        'The Anthropic Messages API returned a body that is not JSON, so no answer could be ' +
          'read. The malformed body was discarded, not recorded.',
      );
    }

    const record = payload as {
      model?: unknown;
      content?: unknown;
      usage?: { input_tokens?: unknown; output_tokens?: unknown };
    };

    // The response's model must echo the model the reviewed Procedure
    // declares. The declared wire id is an alias, and the API echoes the
    // dated snapshot the alias resolved to (observed 2026-07-24:
    // `claude-haiku-4-5` answers as `claude-haiku-4-5-20251001`), so the echo
    // is accepted when it names the declared id or a dated snapshot of it. A
    // different model fails closed with its own name, and the answer is
    // discarded unread.
    const echoed = typeof record.model === 'string' ? record.model : '';
    if (echoed !== wireModelId && !echoed.startsWith(`${wireModelId}-`)) {
      throw new ModelMismatchError(
        `The Anthropic Messages API answered as "${bounded(String(record.model))}", which is ` +
          `neither the wire id the Procedure declares for ${entry.id} (${wireModelId}) nor a ` +
          'dated snapshot of it. The answer was discarded unread and the Run fails closed.',
        { expected_wire_model_id: wireModelId },
      );
    }

    // Structural discard: only text blocks are read. Thinking blocks, stop
    // reasons, identifiers — everything else in the payload — die here.
    const blocks = Array.isArray(record.content) ? record.content : [];
    const text = blocks
      .filter(
        (block): block is { type: 'text'; text: string } =>
          typeof block === 'object' &&
          block !== null &&
          (block as { type?: unknown }).type === 'text' &&
          typeof (block as { text?: unknown }).text === 'string',
      )
      .map((block) => block.text)
      .join('');
    if (!text) {
      throw new AgentUnavailableError(
        'The Anthropic Messages API response carried no text content, so no answer could be ' +
          'read. The Run fails closed.',
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new AgentUnavailableError(
        'The Anthropic Messages API response is not the JSON the declared answer shape ' +
          'requires, so no answer could be read. The malformed text was discarded, not recorded.',
      );
    }

    const answer =
      parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
        ? toDomain(parsed as Record<string, unknown>)
        : parsed;
    return {
      answer,
      usage: {
        inputTokens: Number(record.usage?.input_tokens ?? 0),
        outputTokens: Number(record.usage?.output_tokens ?? 0),
      },
    };
  }
}

/** The provider's own error type and message, sanitized and bounded — never the headers. */
async function readProviderError(response: Response): Promise<string | null> {
  try {
    const payload = (await response.json()) as {
      error?: { type?: unknown; message?: unknown };
    };
    const type = typeof payload.error?.type === 'string' ? payload.error.type : null;
    const message = typeof payload.error?.message === 'string' ? payload.error.message : null;
    const combined = [type, message].filter(Boolean).join(': ');
    return combined ? bounded(combined) : null;
  } catch {
    return null;
  }
}
