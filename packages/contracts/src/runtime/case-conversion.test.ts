import { describe, expect, it } from 'vitest';

import { toDomain, toRecord, type Camelize } from './case-conversion.js';

describe('snake_case / camelCase boundary', () => {
  it('round-trips every canonical key shape', () => {
    const record = {
      schema_version: '0.1.0',
      seq: 1,
      run_id: 'run-0123456789ab',
      max_output_bytes: 1048576,
      timeout_ms: 120000,
      exit_code: null,
      env_allowlist: ['PATH', 'HOME'],
      completion_conditions: [
        { condition_id: 'declared-test', checks: [{ check_id: 'official.x', version: '1.0.0' }] },
      ],
      command_result: { timed_out: false, stdout: { evidence_id: 'ev-0123456789ab' } },
    };

    const domain = toDomain<Record<string, unknown>>(record);
    expect(Object.keys(domain)).toContain('maxOutputBytes');
    expect(domain['completionConditions']).toEqual([
      { conditionId: 'declared-test', checks: [{ checkId: 'official.x', version: '1.0.0' }] },
    ]);
    expect(toRecord(domain)).toEqual(record);
  });

  it('carries opaque Check parameters through verbatim', () => {
    const record = { params: { test_name: 'orders outbox dispatches once', retry_1: true } };
    const domain = toDomain<{ params: Record<string, unknown> }>(record);

    expect(domain.params).toEqual({ test_name: 'orders outbox dispatches once', retry_1: true });
    expect(toRecord(domain)).toEqual(record);
  });

  it('carries an inline params schema through verbatim', () => {
    const record = {
      params_schema: { type: 'object', additionalProperties: false, required: ['test_name'] },
    };
    const domain = toDomain<{ paramsSchema: Record<string, unknown> }>(record);

    expect(domain.paramsSchema['additionalProperties']).toBe(false);
    expect(toRecord(domain)).toEqual(record);
  });

  it('carries bound-command names through verbatim while converting their specs', () => {
    const record = {
      commands: {
        test: { argv: ['npm', 'run', '--silent', 'test'], timeout_ms: 120000 },
        lint_gate: { argv: ['npm', 'run', '--silent', 'lint_gate'], timeout_ms: 120000 },
        'check:typed-fixtures': {
          argv: ['npm', 'run', '--silent', 'check:typed-fixtures'],
          timeout_ms: 1000,
        },
      },
    };
    const domain = toDomain<{
      commands: Record<string, { argv: string[]; timeoutMs: number }>;
    }>(record);

    // The names are data — script names from package.json — never contract keys.
    expect(Object.keys(domain.commands).sort()).toEqual([
      'check:typed-fixtures',
      'lint_gate',
      'test',
    ]);
    expect(domain.commands['lint_gate']?.timeoutMs).toBe(120000);
    expect(toRecord(domain)).toEqual(record);
  });

  // A digit after the separator is not a word boundary, so `retry_2` survives
  // both directions. Mixed-case keys such as `already_camelCase` would not; the
  // canonical schemas forbid them, which `canonical-schemas.test.ts` asserts.
  it('leaves a separator that is not a word boundary untouched', () => {
    const record = { retry_2: 'kept', sha256_digest: 'kept' };
    expect(toRecord(toDomain(record))).toEqual(record);
  });

  it('maps the type level exactly as the value level', () => {
    type Source = {
      run_id: string;
      max_output_bytes: number;
      nested: { check_id: string; params: { test_name: string } };
      list: { step_id: string }[];
      optional_field?: string;
    };
    // A compile-time assertion: the mapped type must produce these exact keys.
    const domain: Camelize<Source> = {
      runId: 'run-0123456789ab',
      maxOutputBytes: 1,
      nested: { checkId: 'official.x', params: { test_name: 'n' } },
      list: [{ stepId: 'run-declared-test' }],
    };

    expect(toRecord(domain)).toEqual({
      run_id: 'run-0123456789ab',
      max_output_bytes: 1,
      nested: { check_id: 'official.x', params: { test_name: 'n' } },
      list: [{ step_id: 'run-declared-test' }],
    });
  });
});
