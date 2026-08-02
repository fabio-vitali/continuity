import { createHash } from 'node:crypto';

import {
  AnthropicMessagesSource,
  CatalogRoutedAnswerSource,
  OfficialDefinitionSource,
} from '@continuity/runtime';
import type { ModelInvocationPort, ModelInvocationRequest } from '@continuity/core';
import { describe, expect, it } from 'vitest';

/**
 * The increment-9 gate's own deliberate spender, run only under Fabio's
 * explicit go-ahead. It proves what the hermetic dispatch test
 * (`anthropic-messages-source.test.ts`) cannot: that the adapter really
 * reaches Claude Sonnet 5, Claude Opus 5, and Claude Fable 5 over the real
 * Anthropic Messages API, and that the dated-snapshot echo rule — proven for
 * Haiku 4.5 in increment 4 — holds for all three new generations too.
 *
 * It is lighter than `live-call.livetest.ts`: that test proves pipeline
 * integrity through the packed CLI in a throwaway consumer, once, for one
 * entry. This test proves adapter-to-provider reach for three entries and
 * needs none of that machinery — it calls the same router and adapter the
 * composition root wires, directly.
 */

const sha256 = (input: string) => `sha256:${createHash('sha256').update(input).digest('hex')}`;
const definitions = new OfficialDefinitionSource({ sha256 });

/** Never invoked: these calls route to the live channel, and there is no fallback. */
const neverCalled = (channel: string): ModelInvocationPort => ({
  invoke: async () => {
    throw new Error(`the ${channel} channel must not be consulted for a live-routed entry`);
  },
});

const requestFor = (modelId: string): ModelInvocationRequest => ({
  objective: 'Name any assertion, verbatim, from the evidence given.',
  modelId,
  effort: 'low',
  answerRef: 'cited-assertions',
  caseId: 'case-livetest-0000',
  evidence: [
    {
      type: 'test-report-assertions',
      label: 'The assertion descriptions the declared test report published',
      text: 'ok 1 - the smoke test names an assertion',
    },
  ],
});

/** Anthropic first-party API pricing per MTok, checked 2026-07-25. */
const PRICE: Record<string, { inputPerMTok: number; outputPerMTok: number }> = {
  'anthropic.claude-sonnet': { inputPerMTok: 2, outputPerMTok: 10 },
  'anthropic.claude-opus': { inputPerMTok: 5, outputPerMTok: 25 },
  'anthropic.claude-fable': { inputPerMTok: 10, outputPerMTok: 50 },
};
const PER_CALL_SPEND_CEILING_USD = 0.05;

describe('the increment-9 tier smoke test', () => {
  it('reaches Sonnet 5, Opus 5, and Fable 5 live, and confirms catalog_version and the echo rule', async () => {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    const acknowledged = process.env.CONTINUITY_LIVE_TEST === '1';
    if (!apiKey || !acknowledged) {
      throw new Error(
        'pnpm test:live spends real money on the Anthropic API and runs only when BOTH ' +
          'ANTHROPIC_API_KEY and CONTINUITY_LIVE_TEST=1 are set. It never silently skips: ' +
          'set both to run it, or do not invoke it.',
      );
    }

    const router = new CatalogRoutedAnswerSource({
      definitions,
      replay: neverCalled('replay'),
      submission: neverCalled('agent-submission'),
      live: new AnthropicMessagesSource({ apiKey, definitions }),
    });

    let totalUsd = 0;
    const lines = ['', '── the increment-9 tier smoke test, measured'];

    for (const catalogId of [
      'anthropic.claude-sonnet',
      'anthropic.claude-opus',
      'anthropic.claude-fable',
    ]) {
      const result = await router.invoke(requestFor(catalogId));

      expect(result.catalogVersion).toBe('1.2.0');
      expect(result.answer).toMatchObject({ citedAssertions: expect.any(Array) });
      expect(
        (result.answer as { citedAssertions: string[] }).citedAssertions.length,
      ).toBeLessThanOrEqual(5);

      const price = PRICE[catalogId];
      const usd =
        ((result.usage?.inputTokens ?? 0) / 1e6) * price.inputPerMTok +
        ((result.usage?.outputTokens ?? 0) / 1e6) * price.outputPerMTok;
      totalUsd += usd;

      lines.push(
        `   ${catalogId}: usage=${JSON.stringify(result.usage)} catalog_version=${result.catalogVersion} ` +
          `derived cost=$${usd.toFixed(6)}`,
      );

      if (usd > PER_CALL_SPEND_CEILING_USD) {
        throw new Error(
          `Observed spend $${usd.toFixed(4)} for ${catalogId} exceeds the ` +
            `$${PER_CALL_SPEND_CEILING_USD} per-call ceiling. Stop and ask Fabio before any ` +
            'further live call.',
        );
      }
    }

    lines.push(`   total derived cost across all three: $${totalUsd.toFixed(6)}`, '');
    console.log(lines.join('\n'));
  });
});
