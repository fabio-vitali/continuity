import type { CheckDefinition } from '@continuity/contracts/runtime';
import { UsageError } from '@continuity/core';
import { describe, expect, it } from 'vitest';

import {
  DeclaredCommandSucceedsCheck,
  DECLARED_COMMAND_SUCCEEDS_ID,
} from './declared-command-check.js';

const DEFINITION: CheckDefinition = {
  schemaVersion: '0.2.0',
  checkId: DECLARED_COMMAND_SUCCEEDS_ID,
  version: '1.0.0',
  title: 'Declared command succeeds (exit code only)',
  provenance: 'product',
  evidenceSource: 'preceding-command-stdout',
  paramsSchema: {
    type: 'object',
    required: ['command'],
    properties: { command: { type: 'string', minLength: 1 } },
    additionalProperties: false,
  },
};

const check = new DeclaredCommandSucceedsCheck();

function request(overrides: {
  params?: Record<string, unknown>;
  command?: { ref: string; exitCode: number | null };
  reportTruncated?: boolean;
  definition?: CheckDefinition;
}) {
  return {
    definition: overrides.definition ?? DEFINITION,
    params: overrides.params ?? { command: 'lint:gate' },
    report: 'irrelevant to this check',
    reportTruncated: overrides.reportTruncated ?? false,
    ...(overrides.command === undefined ? {} : { command: overrides.command }),
  };
}

describe('official.declared-command-succeeds@1.0.0', () => {
  it('passes on exit zero, naming the command it judged and its honest limit', async () => {
    const evaluation = await check.evaluate(
      request({ command: { ref: 'lint:gate', exitCode: 0 } }),
    );
    expect(evaluation.status).toBe('passed');
    expect(evaluation.reasonCode).toBe('check-passed');
    expect(evaluation.detail).toContain('"lint:gate" exited 0');
    expect(evaluation.detail).toContain('strictly weaker');
  });

  it('fails on a non-zero exit, naming the code', async () => {
    const evaluation = await check.evaluate(
      request({ command: { ref: 'lint:gate', exitCode: 3 } }),
    );
    expect(evaluation).toMatchObject({ status: 'failed', reasonCode: 'command-failed' });
    expect(evaluation.detail).toContain('"lint:gate" exited 3');
  });

  it('fails when the preceding step produced no exit code', async () => {
    const evaluation = await check.evaluate(
      request({ command: { ref: 'lint:gate', exitCode: null } }),
    );
    expect(evaluation).toMatchObject({ status: 'failed', reasonCode: 'command-failed' });
    expect(evaluation.detail).toContain('no exit code');
  });

  it('fails a command mismatch: the result names exactly the command it judged', async () => {
    const evaluation = await check.evaluate(request({ command: { ref: 'test', exitCode: 0 } }));
    expect(evaluation).toMatchObject({ status: 'failed', reasonCode: 'check-failed' });
    expect(evaluation.detail).toContain('pins the bound command "lint:gate"');
    expect(evaluation.detail).toContain('ran "test"');
  });

  it('is not failed by truncated output: the exit code is complete evidence by itself', async () => {
    const evaluation = await check.evaluate(
      request({ command: { ref: 'lint:gate', exitCode: 0 }, reportTruncated: true }),
    );
    expect(evaluation.status).toBe('passed');
  });

  it('refuses to run without the pinned command parameter or a preceding command step', async () => {
    await expect(
      check.evaluate(request({ params: {}, command: { ref: 'lint:gate', exitCode: 0 } })),
    ).rejects.toThrow(UsageError);
    await expect(check.evaluate(request({}))).rejects.toThrow(/no command step preceded/);
  });

  it('refuses a definition it does not implement', async () => {
    await expect(
      check.evaluate(
        request({
          definition: { ...DEFINITION, checkId: 'official.declared-test-passes' },
          command: { ref: 'lint:gate', exitCode: 0 },
        }),
      ),
    ).rejects.toThrow(/implements official.declared-command-succeeds/);
  });
});
