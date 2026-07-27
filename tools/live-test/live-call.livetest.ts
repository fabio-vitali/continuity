import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  PROJECT_PROCEDURE,
  disposeConsumer,
  gitInit,
  installPackedArtifact,
  packArtifact,
  porcelain,
  prepareConsumer,
  walkTheCase,
  writeProjectProcedure,
  AGENT_CASE,
} from '../harness/consumer-harness.mjs';

/**
 * The increment's one deliberate spender. It is not part of `verify`, `test`,
 * or `demo`; it requires both the credential and an explicit acknowledgment,
 * and it fails loudly — never silently skips — without them.
 *
 * Increment 4 proved the live adapter. Increment 5 proves the path a *consumer*
 * can actually reach: the packed CLI installed into a throwaway project, a
 * live-bound Procedure that project publishes and accepts itself, and one Run.
 * Everything goes through the installed binary, exactly as anyone else would
 * do it.
 *
 * The live-bound definition is **generated here**, never tracked: no file of
 * this repository may name a live catalog entry in a binding position, and a
 * guard enforces that.
 *
 * It asserts pipeline integrity, not model quality: the call succeeds, the
 * answer satisfies the closed shape, the execution records the real model id
 * with `selected_by: "policy"`, usage reaches the diagnostic capture and
 * nothing else, the grounding Check produces a verdict — whichever verdict,
 * since a live model's selection is not scripted — and no record, log, or
 * output contains the key.
 */

/** Anthropic first-party API pricing for Claude Haiku 4.5, checked 2026-07-23. */
const PRICE = { inputPerMTok: 1, outputPerMTok: 5 };
const SPEND_CEILING_USD = 0.1;

const LIVE_PROCEDURE = {
  ...PROJECT_PROCEDURE,
  procedure_id: 'project.live-name-verifying-tests',
  version: '1.0.0',
  title: 'Name the declared tests that stand behind the intended outcome (live)',
  steps: PROJECT_PROCEDURE.steps.map((step) =>
    step.executor === 'inference'
      ? { ...step, model: { catalog_id: 'anthropic.claude-haiku-4-5', effort: 'low' } }
      : step,
  ),
};
const LIVE_REF = `${LIVE_PROCEDURE.procedure_id}@${LIVE_PROCEDURE.version}`;

interface RetainedSpan {
  readonly name: string;
  readonly attributes: Record<string, string>;
}

async function filesUnder(root: string): Promise<string[]> {
  const found: string[] = [];
  const walk = async (dir: string) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else found.push(path);
    }
  };
  await walk(root);
  return found;
}

describe('the one deliberate live call', () => {
  it('reaches the live path the way a consumer does, through the packed CLI', async () => {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    const acknowledged = process.env.CONTINUITY_LIVE_TEST === '1';
    if (!apiKey || !acknowledged) {
      // Loud, never a skip: invoking this test without the credential and the
      // acknowledgment is a mistake worth hearing about.
      throw new Error(
        'pnpm test:live spends real money on the Anthropic API and runs only when BOTH ' +
          'ANTHROPIC_API_KEY and CONTINUITY_LIVE_TEST=1 are set. It never silently skips: ' +
          'set both to run it, or do not invoke it.',
      );
    }

    const { tarball, packDir } = packArtifact();
    const consumer = prepareConsumer('live', null);
    try {
      gitInit(consumer, 'tiny-orders fixture');
      const cli = installPackedArtifact(consumer, tarball);
      const definitionPath = writeProjectProcedure(consumer, LIVE_PROCEDURE);

      const walk = walkTheCase(
        consumer,
        cli,
        { ...AGENT_CASE, procedure: LIVE_REF },
        {
          beforeRun: () => {
            const accepted = cli([
              'procedure',
              'accept',
              definitionPath,
              '--reason',
              'reviewed-and-accepted',
              '--format',
              'json',
            ]);
            expect(accepted.status, accepted.stderr).toBe(0);
            return JSON.parse(accepted.stdout) as { digest: string };
          },
          // Diagnostic capture is what makes the provider's own token counts
          // readable from outside the product. It is operational telemetry:
          // it never reaches the ledger or the explanation.
          runArgs: ['--capture', 'diagnostic'],
        },
      );

      // Pipeline integrity: the call happened and the pipeline carried it. The
      // verdict itself is not scripted — a live model's selection is its own —
      // but a verdict must exist and the Run must not have failed.
      const result = walk.runResult;
      expect(['verified', 'blocked'], JSON.stringify(result.summary)).toContain(result.outcome);
      expect(result.run.procedure_id).toBe(LIVE_PROCEDURE.procedure_id);
      expect(result.run.procedure_digest).toBe(walk.beforeRun.digest);

      const agentStep = result.steps.find(
        (step: { executor: string }) => step.executor === 'inference',
      );
      expect(agentStep?.status).toBe('passed');
      expect(agentStep?.execution).toMatchObject({
        model_id: 'anthropic.claude-haiku-4-5',
        effort: 'low',
        selected_by: 'policy',
      });
      expect(Array.isArray(agentStep?.agent_result?.answer?.cited_assertions)).toBe(true);
      const verdict = result.checks[0];
      expect(verdict?.check_id).toBe('official.citations-are-grounded');
      expect(['passed', 'failed']).toContain(verdict?.status ?? '');

      // Usage was captured to the diagnostic span attributes and nowhere else.
      const spans = (
        await readFile(join(consumer, '.continuity', 'diagnostics', 'spans.jsonl'), 'utf8')
      )
        .split('\n')
        .filter((line) => line.trim().length > 0)
        .map((line) => JSON.parse(line) as RetainedSpan);
      const usageSpan = spans.find(
        (span) => span.attributes['gen_ai.usage.input_tokens'] !== undefined,
      );
      expect(usageSpan, 'no span carried the provider token counts').toBeDefined();
      const inputTokens = Number(usageSpan?.attributes['gen_ai.usage.input_tokens'] ?? 0);
      const outputTokens = Number(usageSpan?.attributes['gen_ai.usage.output_tokens'] ?? 0);
      expect(inputTokens).toBeGreaterThan(0);
      expect(outputTokens).toBeGreaterThan(0);

      // The Observe boundary holds on the live path too, and portable truth
      // carries no usage at all: usage is operational telemetry.
      const ledgerText = await readFile(
        join(consumer, '.continuity', 'ledger', 'events.jsonl'),
        'utf8',
      );
      expect(ledgerText).not.toContain('usage');
      expect(ledgerText).not.toContain('gen_ai');
      const touched = porcelain(consumer, { expand: true });
      expect(touched.every((path: string) => path.startsWith('.continuity'))).toBe(true);

      // No record, log, or output contains the key.
      for (const file of await filesUnder(join(consumer, '.continuity'))) {
        expect((await readFile(file, 'utf8')).includes(apiKey), `${file} contains the key`).toBe(
          false,
        );
      }
      expect(walk.started.stdout + walk.started.stderr).not.toContain(apiKey);

      // The measured spend, printed with its price source — never persisted.
      const usd =
        (inputTokens / 1e6) * PRICE.inputPerMTok + (outputTokens / 1e6) * PRICE.outputPerMTok;
      const estTokens = agentStep?.execution?.composed_context?.est_tokens ?? 0;
      const measured = [
        '',
        '── the one live call, measured',
        '   reached through: the packed CLI in a throwaway project, on a live-bound Procedure',
        '                    that project published and accepted itself',
        '   model: claude-haiku-4-5 (catalog anthropic.claude-haiku-4-5 @ low)',
        `   outcome: ${result.outcome}; grounding verdict: ${verdict?.status} (${verdict?.reason_code})`,
        `   cited: ${JSON.stringify(agentStep?.agent_result?.answer?.cited_assertions)}`,
        `   usage: input_tokens=${inputTokens} output_tokens=${outputTokens}`,
        `   derived cost: $${usd.toFixed(6)} at $${PRICE.inputPerMTok}/MTok in, ` +
          `$${PRICE.outputPerMTok}/MTok out (Anthropic first-party API pricing for ` +
          'Claude Haiku 4.5, checked 2026-07-23)',
        `   est_tokens (composed slices only): ${estTokens}; provider input_tokens: ` +
          `${inputTokens}; ratio est/actual: ${(estTokens / Math.max(1, inputTokens)).toFixed(2)} ` +
          '(a label-honesty check, not a gate)',
        '',
      ].join('\n');
      console.log(measured);
      // The measurement is this test's whole deliverable and reporters have
      // been seen to swallow console output; when a report path is given,
      // write it there too. Never a tracked file, never a record.
      if (process.env.CONTINUITY_LIVE_REPORT) {
        await writeFile(process.env.CONTINUITY_LIVE_REPORT, `${measured}\n`);
      }

      if (usd > SPEND_CEILING_USD) {
        throw new Error(
          `Observed spend $${usd.toFixed(4)} exceeds the $${SPEND_CEILING_USD} ceiling. ` +
            'Stop and ask Fabio before any further live call.',
        );
      }
    } finally {
      disposeConsumer(consumer);
      await rm(packDir, { recursive: true, force: true });
    }
  });
});
