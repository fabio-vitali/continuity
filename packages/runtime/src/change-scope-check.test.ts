import type { CheckDefinition } from '@continuity/contracts/runtime';
import { UsageError } from '@continuity/core';
import { describe, expect, it } from 'vitest';

import {
  ChangeMatchesDeclaredScopeCheck,
  CHANGE_MATCHES_DECLARED_SCOPE_ID,
} from './change-scope-check.js';

const DEFINITION: CheckDefinition = {
  schemaVersion: '0.3.0',
  checkId: CHANGE_MATCHES_DECLARED_SCOPE_ID,
  version: '1.0.0',
  title: 'The delegated change touched every declared path and nothing outside the declared scope',
  provenance: 'product',
  evidenceSource: 'preceding-delegation-diff',
  paramsSchema: {
    type: 'object',
    properties: {
      must_change: { type: 'array', items: { type: 'string', minLength: 1 } },
      may_change: { type: 'array', items: { type: 'string', minLength: 1 } },
    },
    additionalProperties: false,
  },
};

const check = new ChangeMatchesDeclaredScopeCheck();

function request(overrides: {
  params?: Record<string, unknown>;
  changedPaths?: readonly string[];
  pathsTruncated?: boolean;
  definition?: CheckDefinition;
  omitDiff?: boolean;
}) {
  return {
    definition: overrides.definition ?? DEFINITION,
    params: overrides.params ?? { must_change: ['src/orders.ts'], may_change: [] },
    // A scope Check reads neither of these. They are on the request because
    // every Check receives the same shape, and asserting that the verdict does
    // not move with them is how "it reads the change list and nothing else"
    // stays a fact rather than an intention.
    report: 'TAP version 14\n1..1\nok 1 - something else entirely',
    reportTruncated: false,
    ...(overrides.omitDiff
      ? {}
      : {
          delegationDiff: {
            changedPaths: overrides.changedPaths ?? ['src/orders.ts'],
            pathsTruncated: overrides.pathsTruncated ?? false,
          },
        }),
  };
}

describe('official.change-matches-declared-scope@1.0.0', () => {
  it('passes when every declared path changed and nothing else did, naming what it judged', async () => {
    const evaluation = await check.evaluate(
      request({
        params: { must_change: ['src/orders.ts'], may_change: ['docs/'] },
        changedPaths: ['docs/orders.md', 'src/orders.ts'],
      }),
    );
    expect(evaluation.status).toBe('passed');
    expect(evaluation.reasonCode).toBe('check-passed');
    // It says what it read — the runner's own recorded change list — and it
    // names the paths, so no reader has to infer that it parsed a patch.
    expect(evaluation.detail).toContain('2 changed paths');
    expect(evaluation.detail).toContain('src/orders.ts');
    expect(evaluation.detail).toContain('docs/orders.md');
    // Wording rule 16: where a change landed, never that the ask was answered.
    expect(evaluation.detail).toContain('where the change landed, not what it says');
  });

  it('fails a declared path that did not change, with change-missing', async () => {
    const evaluation = await check.evaluate(
      request({
        params: { must_change: ['src/orders.ts', 'src/pricing.ts'], may_change: [] },
        changedPaths: ['src/orders.ts'],
      }),
    );
    expect(evaluation).toMatchObject({ status: 'failed', reasonCode: 'change-missing' });
    expect(evaluation.detail).toContain('src/pricing.ts');
    expect(evaluation.detail).not.toContain('src/orders.ts changed and no declared entry');
  });

  it('fails a path nobody declared, with change-out-of-scope — the code that fires on the suite that judges it', async () => {
    const evaluation = await check.evaluate(
      request({
        params: { must_change: ['src/orders.ts'], may_change: [] },
        changedPaths: ['src/orders.ts', 'tests/orders.test.mjs'],
      }),
    );
    expect(evaluation).toMatchObject({ status: 'failed', reasonCode: 'change-out-of-scope' });
    expect(evaluation.detail).toContain('tests/orders.test.mjs');
  });

  it('reports out-of-scope first when both facts are true, and still names both', async () => {
    const evaluation = await check.evaluate(
      request({
        params: { must_change: ['src/orders.ts', 'src/pricing.ts'], may_change: [] },
        changedPaths: ['src/orders.ts', 'tests/orders.test.mjs'],
      }),
    );
    expect(evaluation.reasonCode).toBe('change-out-of-scope');
    expect(evaluation.detail).toContain('tests/orders.test.mjs');
    expect(evaluation.detail).toContain('src/pricing.ts');
  });

  it('fails a truncated change list rather than passing on evidence it never read', async () => {
    const evaluation = await check.evaluate(
      request({
        params: { must_change: ['src/orders.ts'], may_change: ['src/'] },
        changedPaths: ['src/orders.ts'],
        pathsTruncated: true,
      }),
    );
    expect(evaluation).toMatchObject({ status: 'failed', reasonCode: 'change-out-of-scope' });
    expect(evaluation.detail).toContain('cannot rule out');
  });

  describe('prefix matching at its edges', () => {
    it('matches a directory prefix only at a segment boundary', async () => {
      const under = await check.evaluate(
        request({
          params: { must_change: ['src/orders/'], may_change: [] },
          changedPaths: ['src/orders/total.ts'],
        }),
      );
      expect(under.status).toBe('passed');

      // `src/orders/` must not admit `src/orders-legacy.ts`: a trailing slash
      // is what makes the entry a directory, and a shared prefix that is not a
      // segment boundary is a different path.
      const beside = await check.evaluate(
        request({
          params: { must_change: ['src/orders/'], may_change: [] },
          changedPaths: ['src/orders/total.ts', 'src/orders-legacy.ts'],
        }),
      );
      expect(beside).toMatchObject({ status: 'failed', reasonCode: 'change-out-of-scope' });
      expect(beside.detail).toContain('src/orders-legacy.ts');
    });

    it('matches an entry without a trailing slash exactly, and never as a prefix', async () => {
      const exact = await check.evaluate(
        request({
          params: { must_change: ['src/orders.ts'], may_change: [] },
          changedPaths: ['src/orders.ts'],
        }),
      );
      expect(exact.status).toBe('passed');

      const notAPrefix = await check.evaluate(
        request({
          params: { must_change: ['src/order'], may_change: [] },
          changedPaths: ['src/orders.ts'],
        }),
      );
      // Neither matched: the declared path did not change, and the path that
      // did change is admitted by nothing.
      expect(notAPrefix).toMatchObject({ status: 'failed', reasonCode: 'change-out-of-scope' });
    });
  });

  it('passes when nothing changed and nothing was required to', async () => {
    const evaluation = await check.evaluate(
      request({ params: { must_change: [], may_change: ['docs/'] }, changedPaths: [] }),
    );
    expect(evaluation.status).toBe('passed');
    expect(evaluation.detail).toContain('0 changed paths');
  });

  it('is decided by the change list alone: the report on the request moves no verdict', async () => {
    const evaluation = await check.evaluate({
      ...request({
        params: { must_change: ['src/orders.ts'], may_change: [] },
        changedPaths: ['src/orders.ts'],
      }),
      report: '',
      reportTruncated: true,
    });
    expect(evaluation.status).toBe('passed');
  });

  it('refuses a params object no reviewer could read', async () => {
    // Both lists empty: the condition would be satisfied by anything at all.
    await expect(
      check.evaluate(request({ params: { must_change: [], may_change: [] } })),
    ).rejects.toThrow(UsageError);
    await expect(check.evaluate(request({ params: {} }))).rejects.toThrow(
      /must_change.*may_change/s,
    );
    // Not a list of strings.
    await expect(
      check.evaluate(request({ params: { must_change: ['src/orders.ts', 7] } })),
    ).rejects.toThrow(UsageError);
  });

  it('refuses a glob rather than silently matching nothing', async () => {
    await expect(
      check.evaluate(request({ params: { must_change: ['src/**/*.ts'] } })),
    ).rejects.toThrow(/prefix/);
    await expect(check.evaluate(request({ params: { may_change: ['tests/*'] } }))).rejects.toThrow(
      /prefix/,
    );
  });

  it('refuses to run without a preceding delegation step, naming what it expected', async () => {
    await expect(check.evaluate(request({ omitDiff: true }))).rejects.toThrow(UsageError);
    await expect(check.evaluate(request({ omitDiff: true }))).rejects.toThrow(
      /no delegation step preceded/,
    );
  });

  it('refuses a definition it does not implement', async () => {
    await expect(
      check.evaluate(
        request({ definition: { ...DEFINITION, checkId: 'official.declared-test-passes' } }),
      ),
    ).rejects.toThrow(/implements official.change-matches-declared-scope/);
  });

  describe('what it does not see, asserted rather than left to be noticed', () => {
    it('passes a change that touched exactly the declared path with entirely wrong content', async () => {
      // The Check reads a list of paths. It has no access to the patch and no
      // opinion about it: a worker that edited the right file badly passes
      // here, and the condition that judges substance is the declared
      // assertion a human wrote.
      const evaluation = await check.evaluate(
        request({
          params: { must_change: ['src/orders.ts'], may_change: [] },
          changedPaths: ['src/orders.ts'],
        }),
      );
      expect(evaluation.status).toBe('passed');
    });

    it('passes a change to a path the repository ignores, because nothing observed it', async () => {
      // A git-ignored path never enters `changed_paths`: the diff is computed
      // with `git add --all`, so a created file is visible and an ignored one
      // is not. Inside the clone, such a change is seen by nothing — not by
      // this Check, and not by the boundary observation, which compares the
      // consumer's tree and not the clone's.
      const evaluation = await check.evaluate(
        request({
          params: { must_change: ['src/orders.ts'], may_change: [] },
          changedPaths: ['src/orders.ts'],
        }),
      );
      expect(evaluation.status).toBe('passed');
      expect(evaluation.detail).toContain('where the change landed, not what it says');
    });
  });
});
