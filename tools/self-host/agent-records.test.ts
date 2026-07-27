import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { canonicalSchemas } from '@continuity/contracts/runtime';
import { OfficialDefinitionSource } from '@continuity/runtime';
import { describe, expect, it } from 'vitest';

/**
 * The permanent guard over what an `agent` step is allowed to leave behind.
 *
 * An `agent` step is the one executor whose answer comes from outside the
 * product. The rule this test enforces is that such a step records only its
 * declared, sanitized fields — no prompt, no response, no reasoning channel —
 * and that the model it names is one the shipped catalog actually knows.
 *
 * It asserts **no Check outcome and no Case stage**. The Check that reads this
 * test's result must not be asserted by it, or the completion rule becomes
 * circular. It reads and never writes, and it never spawns a `continuity`
 * command: it runs inside a Run that holds the single-writer lock.
 */

const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const ledgerFile = join(repositoryRoot, '.continuity', 'ledger', 'events.jsonl');

/**
 * Keys that would mean a prompt, a raw response, or a chain of thought had
 * reached product truth. `contains_model_reasoning: false` is supposed to be
 * true by construction — the port has no concept of one — and this is what
 * makes that claim falsifiable rather than decorative.
 */
const FORBIDDEN_KEYS = [
  'prompt',
  'response',
  'raw',
  'raw_response',
  'messages',
  'completion',
  'reasoning',
  'thinking',
  'chain_of_thought',
];

interface LedgerEvent {
  readonly type: string;
  readonly data: Record<string, unknown>;
}

function keysAtEveryDepth(node: unknown, found: string[] = []): string[] {
  if (Array.isArray(node)) {
    for (const item of node) keysAtEveryDepth(item, found);
    return found;
  }
  if (node === null || typeof node !== 'object') return found;
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    found.push(key);
    keysAtEveryDepth(value, found);
  }
  return found;
}

async function readLedger(): Promise<LedgerEvent[]> {
  let raw: string;
  try {
    raw = await readFile(ledgerFile, 'utf8');
  } catch (error) {
    // A missing record is a failure, never a skip — the increment-2 rule. A
    // skipped declared test is precisely what these Checks exist to catch.
    throw new Error(
      `The accepted-event ledger is missing at ${ledgerFile}. This repository commits its own ` +
        `Continuity records; restore them or re-run onboarding. (${(error as Error).message})`,
    );
  }
  // A format-2 ledger file: the first line is the format header, and every
  // subsequent line carries one transition — a JSON array of envelopes.
  return raw
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .slice(1)
    .flatMap((line) => JSON.parse(line) as LedgerEvent[]);
}

describe('self-hosting agent records', () => {
  it('agent step records carry only their declared sanitized fields', async () => {
    const events = await readLedger();
    const agentSteps = events.filter(
      (event) => event.type === 'run.step.completed' && event.data['executor'] === 'agent',
    );

    // Absence fails. A guard that quietly passes on an empty set guards nothing.
    expect(
      agentSteps.length,
      "This repository's ledger records no `agent` step, so there is nothing to guard.",
    ).toBeGreaterThan(0);

    const stepSchema = canonicalSchemas['event-run-step-completed.schema.json'] as {
      properties: Record<string, unknown>;
    };
    const declaredProperties = new Set(Object.keys(stepSchema.properties));
    // The catalog as the product itself resolves it, not a copy of the file.
    const source = new OfficialDefinitionSource({
      sha256: (input) => `sha256:${createHash('sha256').update(input).digest('hex')}`,
    });
    const catalogued = new Map(
      (await source.loadModelCatalog()).definition.models.map((model) => [
        model.id,
        model.supportedEfforts as readonly string[],
      ]),
    );

    for (const step of agentSteps) {
      // 1. Nothing outside the published schema's own properties.
      for (const key of Object.keys(step.data)) {
        expect(declaredProperties.has(key), `undeclared key on an agent step: ${key}`).toBe(true);
      }

      // 2. The model is one this build ships, at an effort it says it supports.
      const execution = step.data['execution'] as { model_id: string; effort: string } | undefined;
      expect(execution, 'an agent step recorded no execution').toBeDefined();
      const efforts = catalogued.get(execution?.model_id ?? '');
      expect(efforts, `uncatalogued model: ${execution?.model_id}`).toBeDefined();
      expect(efforts).toContain(execution?.effort);

      // 3. The composed context records slices by label and byte count, and
      //    carries no field holding their contents.
      const composed = (step.data['execution'] as { composed_context: Record<string, unknown> })
        .composed_context;
      const included = composed['included'] as Record<string, unknown>[];
      expect(included.length).toBeGreaterThan(0);
      for (const slice of included) {
        expect(Object.keys(slice).sort()).toEqual(['bytes', 'label', 'type']);
        expect(typeof slice['label']).toBe('string');
        expect(Number.isInteger(slice['bytes'])).toBe(true);
      }
    }

    // 4. No committed event anywhere in the ledger, at any depth, carries a key
    //    that would mean a prompt, a response, or model reasoning was recorded.
    for (const event of events) {
      const keys = new Set(keysAtEveryDepth(event));
      for (const forbidden of FORBIDDEN_KEYS) {
        expect(keys.has(forbidden), `ledger event ${event.type} carries a "${forbidden}" key`).toBe(
          false,
        );
      }
    }
  });
});
