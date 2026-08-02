import { createHash } from 'node:crypto';

import type { Effort } from '@continuity/contracts/runtime';
import {
  AgentUnavailableError,
  ContinuityError,
  ModelMismatchError,
  UsageError,
  type ModelInvocationRequest,
} from '@continuity/core';
import { describe, expect, it } from 'vitest';

import { AnthropicMessagesSource } from './anthropic-messages-source.js';
import { OfficialDefinitionSource } from './definitions.js';

const TEST_NAME = 'orders outbox dispatches once';
const sha256 = (input: string) => `sha256:${createHash('sha256').update(input).digest('hex')}`;

// Assembled at runtime so no tracked file carries a key-shaped literal; the
// value still looks exactly like a real credential to the masking layer.
const KEY = `${['sk', 'ant', 'api03'].join('-')}-${'abcdef0123'.repeat(3)}`;

const definitions = new OfficialDefinitionSource({ sha256 });

interface RecordedCall {
  readonly url: string;
  readonly init: RequestInit;
}

function respondingWith(payload: unknown, status = 200) {
  const calls: RecordedCall[] = [];
  const impl: typeof globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), init: init ?? {} });
    return new Response(typeof payload === 'string' ? payload : JSON.stringify(payload), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  };
  return { impl, calls };
}

function refusingConnection() {
  const impl: typeof globalThis.fetch = async () => {
    throw new TypeError(`connect ECONNREFUSED 127.0.0.1:443 (using ${KEY})`);
  };
  return impl;
}

const sourceWith = (impl: typeof globalThis.fetch, apiKey: string = KEY) =>
  new AnthropicMessagesSource({ apiKey, definitions, fetchImpl: impl });

const requestFor = (modelId: string, effort: Effort = 'low'): ModelInvocationRequest => ({
  objective: "Name the assertions in the declared test report that bear on this Case's outcome.",
  modelId,
  effort,
  answerRef: 'cited-assertions',
  caseId: 'case-0123456789ab',
  evidence: [
    { type: 'case-outcome', label: "The Case's intended outcome", text: 'The outbox dispatches.' },
    {
      type: 'test-report-assertions',
      label: 'The assertion descriptions the declared test report published',
      text: TEST_NAME,
    },
  ],
});

const OK_PAYLOAD = {
  id: 'msg_0123',
  model: 'claude-haiku-4-5',
  content: [{ type: 'text', text: JSON.stringify({ cited_assertions: [TEST_NAME] }) }],
  usage: { input_tokens: 2900, output_tokens: 60 },
  stop_reason: 'end_turn',
};

describe('the Anthropic Messages adapter', () => {
  it('makes one bounded request and returns exactly the answer and the usage', async () => {
    const { impl, calls } = respondingWith(OK_PAYLOAD);
    const result = await sourceWith(impl).invoke(requestFor('anthropic.claude-haiku-4-5'));

    expect(result).toEqual({
      answer: { citedAssertions: [TEST_NAME] },
      usage: { inputTokens: 2900, outputTokens: 60 },
    });
    // Exactly the two declared fields: no raw body, no text, no reasoning.
    expect(Object.keys(result).sort()).toEqual(['answer', 'usage']);

    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe('https://api.anthropic.com/v1/messages');
    const headers = call?.init.headers as Record<string, string>;
    expect(headers['x-api-key']).toBe(KEY);
    expect(headers['anthropic-version']).toBe('2023-06-01');
    expect(headers['content-type']).toBe('application/json');
  });

  it('sends neither an effort nor thinking for a single-effort entry, and both for a tiered entry', async () => {
    const haiku = respondingWith(OK_PAYLOAD);
    await sourceWith(haiku.impl).invoke(requestFor('anthropic.claude-haiku-4-5'));
    const haikuBody = JSON.parse(String(haiku.calls[0]?.init.body));
    expect(haikuBody.model).toBe('claude-haiku-4-5');
    expect(haikuBody.max_tokens).toBe(1024);
    expect(haikuBody.output_config.effort).toBeUndefined();
    expect(haikuBody.thinking).toBeUndefined();
    expect(haikuBody.output_config.format).toMatchObject({ type: 'json_schema' });
    expect(haikuBody.output_config.format.schema.additionalProperties).toBe(false);

    const opus = respondingWith({ ...OK_PAYLOAD, model: 'claude-opus-5' });
    await sourceWith(opus.impl).invoke(requestFor('anthropic.claude-opus', 'xhigh'));
    const opusBody = JSON.parse(String(opus.calls[0]?.init.body));
    expect(opusBody.model).toBe('claude-opus-5');
    expect(opusBody.output_config.effort).toBe('xhigh');
    expect(opusBody.thinking).toEqual({ type: 'adaptive' });
    // No sampling parameters, ever.
    expect(opusBody.temperature).toBeUndefined();
    expect(opusBody.top_p).toBeUndefined();
    expect(opusBody.top_k).toBeUndefined();
  });

  it('resolves each new tier id to its own wire model and effort mapping, hermetically', async () => {
    for (const [tierId, wireModelId] of [
      ['anthropic.claude-sonnet', 'claude-sonnet-5'],
      ['anthropic.claude-opus', 'claude-opus-5'],
      ['anthropic.claude-fable', 'claude-fable-5'],
    ] as const) {
      const { impl, calls } = respondingWith({ ...OK_PAYLOAD, model: wireModelId });
      await sourceWith(impl).invoke(requestFor(tierId, 'medium'));
      const body = JSON.parse(String(calls[0]?.init.body));
      expect(body.model).toBe(wireModelId);
      expect(body.output_config.effort).toBe('medium');
      expect(body.thinking).toEqual({ type: 'adaptive' });
    }
  });

  it('accepts the dated-snapshot echo for every new tier, the same rule Haiku 4.5 proved', async () => {
    for (const [tierId, wireModelId] of [
      ['anthropic.claude-sonnet', 'claude-sonnet-5'],
      ['anthropic.claude-opus', 'claude-opus-5'],
      ['anthropic.claude-fable', 'claude-fable-5'],
    ] as const) {
      const { impl } = respondingWith({ ...OK_PAYLOAD, model: `${wireModelId}-20260725` });
      const result = await sourceWith(impl).invoke(requestFor(tierId));
      expect(result.answer).toEqual({ citedAssertions: [TEST_NAME] });
    }
  });

  it('carries the objective and the evidence slices in one user message', async () => {
    const { impl, calls } = respondingWith(OK_PAYLOAD);
    await sourceWith(impl).invoke(requestFor('anthropic.claude-haiku-4-5'));
    const body = JSON.parse(String(calls[0]?.init.body));
    expect(body.messages).toHaveLength(1);
    expect(body.messages[0].role).toBe('user');
    expect(body.messages[0].content).toContain('Objective:');
    expect(body.messages[0].content).toContain(TEST_NAME);
  });

  it('drops thinking blocks and reads the answer from text blocks only', async () => {
    const { impl } = respondingWith({
      ...OK_PAYLOAD,
      content: [
        { type: 'thinking', thinking: 'let me reason about this' },
        { type: 'text', text: JSON.stringify({ cited_assertions: [TEST_NAME] }) },
      ],
    });
    const result = await sourceWith(impl).invoke(requestFor('anthropic.claude-haiku-4-5'));
    expect(result.answer).toEqual({ citedAssertions: [TEST_NAME] });
    expect(JSON.stringify(result)).not.toContain('reason about');
  });

  it('accepts the echo of a dated snapshot of the declared wire id', async () => {
    // The declared wire id is an alias; the API echoes the snapshot it
    // resolved to. That is the declared model, named precisely — not a
    // substitution.
    const { impl } = respondingWith({ ...OK_PAYLOAD, model: 'claude-haiku-4-5-20251001' });
    const result = await sourceWith(impl).invoke(requestFor('anthropic.claude-haiku-4-5'));
    expect(result.answer).toEqual({ citedAssertions: [TEST_NAME] });
  });

  it('fails closed with its own name when the provider answers as a different model', async () => {
    const { impl } = respondingWith({ ...OK_PAYLOAD, model: 'claude-opus-4-8' });
    await expect(sourceWith(impl).invoke(requestFor('anthropic.claude-haiku-4-5'))).rejects.toThrow(
      ModelMismatchError,
    );
  });

  it('fails closed on an HTTP refusal, naming the status and the provider error only', async () => {
    const { impl } = respondingWith(
      { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
      401,
    );
    const failure = await sourceWith(impl)
      .invoke(requestFor('anthropic.claude-haiku-4-5'))
      .then(() => null)
      .catch((error: unknown) => error as AgentUnavailableError);
    expect(failure).toBeInstanceOf(AgentUnavailableError);
    expect(failure?.message).toContain('HTTP 401');
    expect(failure?.message).toContain('authentication_error');
  });

  it('fails closed when the connection is refused', async () => {
    await expect(
      sourceWith(refusingConnection()).invoke(requestFor('anthropic.claude-haiku-4-5')),
    ).rejects.toThrow(/could not be reached/);
  });

  it('fails closed on a malformed body, on missing text, and on text that is not JSON', async () => {
    await expect(
      sourceWith(respondingWith('this is not json').impl).invoke(
        requestFor('anthropic.claude-haiku-4-5'),
      ),
    ).rejects.toThrow(/not JSON/);
    await expect(
      sourceWith(respondingWith({ ...OK_PAYLOAD, content: [] }).impl).invoke(
        requestFor('anthropic.claude-haiku-4-5'),
      ),
    ).rejects.toThrow(/no text content/);
    await expect(
      sourceWith(
        respondingWith({ ...OK_PAYLOAD, content: [{ type: 'text', text: 'prose, not JSON' }] })
          .impl,
      ).invoke(requestFor('anthropic.claude-haiku-4-5')),
    ).rejects.toThrow(/not the JSON/);
  });

  it('fails closed without calling anything when no credential was provided', async () => {
    const { impl, calls } = respondingWith(OK_PAYLOAD);
    await expect(
      sourceWith(impl, '').invoke(requestFor('anthropic.claude-haiku-4-5')),
    ).rejects.toThrow(AgentUnavailableError);
    expect(calls).toHaveLength(0);
  });

  it('refuses an entry that is not declared live', async () => {
    const { impl } = respondingWith(OK_PAYLOAD);
    await expect(sourceWith(impl).invoke(requestFor('recorded.no-model-invoked'))).rejects.toThrow(
      UsageError,
    );
  });

  it('never lets the credential into any produced string, on any failure path', async () => {
    const attempts: (() => Promise<unknown>)[] = [
      () => sourceWith(refusingConnection()).invoke(requestFor('anthropic.claude-haiku-4-5')),
      () =>
        sourceWith(
          respondingWith({ type: 'error', error: { type: 'x', message: `key ${KEY} bad` } }, 401)
            .impl,
        ).invoke(requestFor('anthropic.claude-haiku-4-5')),
      () =>
        sourceWith(respondingWith('nonsense').impl).invoke(
          requestFor('anthropic.claude-haiku-4-5'),
        ),
      () =>
        sourceWith(respondingWith({ ...OK_PAYLOAD, model: KEY }).impl).invoke(
          requestFor('anthropic.claude-haiku-4-5'),
        ),
      () =>
        sourceWith(respondingWith(OK_PAYLOAD).impl, '').invoke(
          requestFor('anthropic.claude-haiku-4-5'),
        ),
    ];
    for (const attempt of attempts) {
      const failure = await attempt()
        .then(() => null)
        .catch((error: unknown) => error as ContinuityError);
      expect(failure).toBeInstanceOf(ContinuityError);
      const produced = `${failure?.message} ${JSON.stringify(failure?.details ?? {})}`;
      expect(produced).not.toContain(KEY);
    }
  });
});
