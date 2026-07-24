import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { toRecord, validateRecord } from '@continuity/contracts/runtime';
import type { ProcedureDefinition, ProcedureDefinitionJson } from '@continuity/contracts/runtime';
import { assertRecord, canonicalJson, toDomain } from '@continuity/contracts/runtime';
import {
  acceptCaseCommand,
  acceptProfileProposal,
  agentBrief,
  openCaseCommand,
  proposeProfile,
  startRunCommand,
  submitSignal,
  type ApplicationPorts,
  type DefinitionSourcePort,
  type ModelInvocationPort,
  type ModelInvocationUsage,
  type ResolvedDefinition,
  type SpanHandle,
  type TelemetryPort,
} from '@continuity/core';
import { DeterministicProjectScanner } from '@continuity/project';
import {
  AgentSubmissionSource,
  AnthropicMessagesSource,
  CatalogRoutedAnswerSource,
  ChildProcessCommandRunner,
  OfficialCheckEvaluators,
  OfficialDefinitionSource,
  RecordedAnswerSource,
  TapTestReport,
} from '@continuity/runtime';
import {
  ContentAddressedEvidenceStore,
  continuityPaths,
  createIdGenerator,
  FileDiagnosticsStore,
  FileLock,
  initializeWorkspace,
  JsonlLedger,
  JsonProfileStore,
  readConsumerFile,
  Sha256Digest,
  SystemClock,
} from '@continuity/storage';
import { describe, expect, it } from 'vitest';

/**
 * The one deliberate spender of increment 4 (D7). It is not part of `verify`,
 * `test`, or `demo`; it requires both the credential and an explicit
 * acknowledgment, and it fails loudly — never silently skips — without them.
 *
 * It asserts pipeline integrity, not model quality: the call succeeds, the
 * answer validates against the closed shape, the execution records the real
 * model id with `selected_by: "policy"`, usage is captured to the result and
 * to the allowlisted span attributes, the grounding Check evaluates the
 * answer and produces a verdict — whichever verdict, since a live model's
 * selection is not scripted — and no record, log, or output contains the key.
 */

/** Anthropic first-party API pricing for Claude Haiku 4.5, checked 2026-07-23. */
const PRICE = { inputPerMTok: 1, outputPerMTok: 5 };
const SPEND_CEILING_USD = 0.1;

const LIVE_PROCEDURE_JSON = {
  schema_version: '0.3.0',
  procedure_id: 'project.live-name-verifying-tests',
  version: '1.0.0',
  title: 'Name the declared tests that stand behind the intended outcome (live)',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      step_id: 'run-declared-test',
      title: 'Run the declared test command',
      executor: 'command',
      command_ref: 'test',
    },
    {
      step_id: 'name-verifying-tests',
      title: 'Name the assertions that bear on the intended outcome',
      executor: 'agent',
      objective:
        "Name the assertions in the declared test report that bear on this Case's intended " +
        'outcome.',
      model: { catalog_id: 'anthropic.claude-haiku-4-5', effort: 'low' },
      justification:
        'Quoting names out of a bounded report needs no more than the cheapest model at low ' +
        'effort.',
      answer_ref: 'cited-assertions',
      evidence_ref: 'preceding-command-stdout',
    },
    {
      step_id: 'evaluate-citations',
      title: 'Evaluate the grounding Check',
      executor: 'check',
      check_id: 'official.citations-are-grounded',
      check_version: '1.0.0',
    },
  ],
};

/**
 * The shipped definitions plus this fixture's own live Procedure. The tracked
 * product ships no live-answered Procedure — a guard enforces it — so the one
 * Procedure that names a live entry exists only in this process's memory.
 */
class LiveFixtureDefinitions implements DefinitionSourcePort {
  readonly #official: OfficialDefinitionSource;
  readonly #live: ResolvedDefinition<ProcedureDefinition>;

  constructor(sha256: (input: string) => string) {
    this.#official = new OfficialDefinitionSource({ sha256 });
    const record = assertRecord<ProcedureDefinitionJson>(
      'procedure-definition.schema.json',
      LIVE_PROCEDURE_JSON,
    );
    this.#live = {
      definition: toDomain<ProcedureDefinition>(record),
      digest: sha256(canonicalJson(record)),
    };
  }

  async loadProcedure(id: string, version: string) {
    if (id === this.#live.definition.procedureId && version === this.#live.definition.version) {
      return this.#live;
    }
    return this.#official.loadProcedure(id, version);
  }
  loadCheck(id: string, version: string) {
    return this.#official.loadCheck(id, version);
  }
  loadModelCatalog() {
    return this.#official.loadModelCatalog();
  }
}

const SIGNAL_ENVELOPE = {
  specversion: '1.0',
  id: 'SIG-LIVE-1',
  source: '/live-fixture/tests',
  type: 'test.regressed',
  time: '2026-07-24T08:59:00.000Z',
  subject: 'orders outbox',
  datacontenttype: 'application/json',
  correlationid: 'corr-live-1',
  causationid: 'corr-live-1',
  traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
  data: {
    summary: 'The outbox behaviour needs a verified Case, answered live for once.',
    fingerprint: 'live-fixture:test.regressed:outbox',
    mutation_authority: false,
    evidence_refs: [],
  },
};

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
  it('exercises pipeline integrity through the real Anthropic Messages API', async () => {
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

    // A consumer-style isolated fixture: its own directory, its own declared
    // TAP-emitting test command, its own .continuity/.
    const fixture = await mkdtemp(join(tmpdir(), 'continuity-live-'));
    try {
      await mkdir(join(fixture, 'src'), { recursive: true });
      await writeFile(
        join(fixture, 'package.json'),
        `${JSON.stringify(
          {
            name: 'live-fixture',
            private: true,
            type: 'module',
            scripts: { test: 'node --test --test-reporter=tap src/outbox.test.mjs' },
          },
          null,
          2,
        )}\n`,
      );
      await writeFile(
        join(fixture, 'src', 'outbox.test.mjs'),
        [
          "import test from 'node:test';",
          "import assert from 'node:assert/strict';",
          '',
          "test('orders outbox dispatches once', () => {",
          '  assert.equal(1, 1);',
          '});',
          "test('orders outbox rejects an unknown message', () => {",
          '  assert.equal(true, true);',
          '});',
          '',
        ].join('\n'),
      );

      const paths = continuityPaths(fixture);
      const clock = new SystemClock();
      const digest = new Sha256Digest();
      const idempotencyKey = `live-${process.hrtime.bigint().toString(36)}`;
      const ids = createIdGenerator(idempotencyKey);
      const warn = () => undefined;

      // Minimal telemetry that records attribute writes, so the usage mapping
      // is observable here without a diagnostics store.
      const spanAttributes: Record<string, string>[] = [];
      const telemetry: TelemetryPort = {
        startSpan(): SpanHandle {
          const attributes: Record<string, string> = {};
          spanAttributes.push(attributes);
          return {
            traceId: '0'.repeat(32),
            setAttributes: (values) => {
              for (const [key, value] of Object.entries(values)) {
                if (typeof value === 'string') attributes[key] = value;
              }
            },
            recordFailure: () => undefined,
            end: () => undefined,
          };
        },
      };

      const definitions = new LiveFixtureDefinitions((input) => digest.sha256(input));
      const readAnswersDocument = () => readConsumerFile(paths.recordedAnswersFile);

      // The captured result is how "usage was captured to the result" is
      // asserted without adding any field anywhere else.
      let capturedUsage: ModelInvocationUsage | undefined;
      const live = new AnthropicMessagesSource({ apiKey, definitions });
      const capturingLive: ModelInvocationPort = {
        invoke: async (request) => {
          const result = await live.invoke(request);
          capturedUsage = result.usage;
          return result;
        },
      };

      const ports: ApplicationPorts = {
        clock,
        ids,
        digest,
        ledger: new JsonlLedger({ file: paths.ledgerFile, clock, ids, warn }),
        profiles: new JsonProfileStore({ file: paths.profileFile }),
        evidence: new ContentAddressedEvidenceStore({ dir: paths.evidenceDir, digest }),
        lock: new FileLock({ file: paths.lockFile, clock, warn }),
        telemetry,
        diagnostics: new FileDiagnosticsStore({ dir: paths.diagnosticsDir, clock }),
        scanner: new DeterministicProjectScanner({ root: fixture }),
        definitions,
        commands: new ChildProcessCommandRunner({ cwd: fixture, env: process.env }),
        checks: new OfficialCheckEvaluators(),
        reports: new TapTestReport(),
        models: new CatalogRoutedAnswerSource({
          definitions,
          replay: new RecordedAnswerSource({ readDocument: readAnswersDocument }),
          submission: new AgentSubmissionSource({ readDocument: readAnswersDocument }),
          live: capturingLive,
        }),
        submissions: {
          read: readAnswersDocument,
          write: async () => {
            throw new Error('the live fixture submits nothing');
          },
        },
      };

      const envelope = {
        actor: 'human:fabio',
        correlationId: idempotencyKey,
        causationId: idempotencyKey,
        idempotencyKey,
      };

      const proposal = await proposeProfile(ports);
      await initializeWorkspace(paths);
      await acceptProfileProposal(ports, envelope, {
        proposal,
        reasonCode: 'reviewed-and-accepted',
      });
      const submitted = await submitSignal(ports, envelope, { envelope: SIGNAL_ENVELOPE });
      if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
      const opened = await openCaseCommand(ports, envelope, {
        fromSignalId: submitted.signal.signalId,
        title: 'Name the declared tests that stand behind the outbox outcome',
        intendedOutcome:
          'The assertions that stand behind the outbox behaviour are named from the report.',
        conditionStatement:
          'Every assertion the agent step cited appears verbatim in the declared test report.',
        checkId: 'official.citations-are-grounded',
        checkVersion: '1.0.0',
        params: {},
      });
      await acceptCaseCommand(ports, envelope, {
        caseId: opened.case.caseId,
        reasonCode: 'outcome-agreed',
      });

      // The brief works against a live entry too: it names the channel.
      const brief = await agentBrief(ports, {
        caseId: opened.case.caseId,
        procedureId: 'project.live-name-verifying-tests',
        procedureVersion: '1.0.0',
      });
      expect(brief.steps[0]?.answeredBy.channel).toBe('anthropic-messages');

      const result = await startRunCommand(ports, envelope, {
        caseId: opened.case.caseId,
        procedureId: 'project.live-name-verifying-tests',
        procedureVersion: '1.0.0',
      });

      // Pipeline integrity: the call happened and the pipeline carried it.
      // The verdict itself is not scripted — a live model's selection is its
      // own — but a verdict must exist and the Run must not have failed.
      expect(['verified', 'blocked'], result.summary).toContain(result.outcome);
      const agentStep = result.steps.find((step) => step.executor === 'agent');
      expect(agentStep?.status).toBe('passed');
      expect(agentStep?.execution).toMatchObject({
        modelId: 'anthropic.claude-haiku-4-5',
        effort: 'low',
        selectedBy: 'policy',
      });
      expect(
        validateRecord('agent-answer.schema.json', toRecord(agentStep?.agentResult?.answer)),
      ).toEqual({ valid: true });
      const verdict = result.checkResults[0];
      expect(verdict?.checkId).toBe('official.citations-are-grounded');
      expect(['passed', 'failed']).toContain(verdict?.status ?? '');

      // Usage was captured to the result and mapped onto the allowlisted
      // span attributes — operational telemetry, never ledger truth.
      expect(capturedUsage).toBeDefined();
      expect(capturedUsage?.inputTokens).toBeGreaterThan(0);
      expect(capturedUsage?.outputTokens).toBeGreaterThan(0);
      const usageSpan = spanAttributes.find(
        (attributes) => attributes['gen_ai.usage.input_tokens'] !== undefined,
      );
      expect(usageSpan?.['gen_ai.usage.input_tokens']).toBe(String(capturedUsage?.inputTokens));

      // No record, log, or output contains the key.
      const ledgerText = await readFile(paths.ledgerFile, 'utf8');
      expect(ledgerText).not.toContain(apiKey);
      expect(ledgerText).not.toContain('usage');
      for (const file of await filesUnder(paths.continuityDir)) {
        expect((await readFile(file, 'utf8')).includes(apiKey), `${file} contains the key`).toBe(
          false,
        );
      }
      expect(JSON.stringify(toRecord(result))).not.toContain(apiKey);

      // The measured spend, printed with its price source — never persisted.
      const inputTokens = capturedUsage?.inputTokens ?? 0;
      const outputTokens = capturedUsage?.outputTokens ?? 0;
      const usd =
        (inputTokens / 1e6) * PRICE.inputPerMTok + (outputTokens / 1e6) * PRICE.outputPerMTok;
      const estTokens = agentStep?.execution?.composedContext.estTokens ?? 0;
      const measured = [
        '',
        '── the one live call, measured',
        `   model: claude-haiku-4-5 (catalog anthropic.claude-haiku-4-5 @ low)`,
        `   outcome: ${result.outcome}; grounding verdict: ${verdict?.status} (${verdict?.reasonCode})`,
        `   cited: ${JSON.stringify(toRecord(agentStep?.agentResult?.answer))}`,
        `   usage: input_tokens=${inputTokens} output_tokens=${outputTokens}`,
        `   derived cost: $${usd.toFixed(6)} at $${PRICE.inputPerMTok}/MTok in, ` +
          `$${PRICE.outputPerMTok}/MTok out (Anthropic first-party API pricing for ` +
          'Claude Haiku 4.5, checked 2026-07-23)',
        `   est_tokens (composed context): ${estTokens}; provider input_tokens: ` +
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
      await rm(fixture, { recursive: true, force: true });
    }
  });
});
