import { describe, expect, it } from 'vitest';

import {
  attributeDefinition,
  CHECK_STATUS_VALUES,
  continuityAttributeAllowlist,
  continuityAttributes,
  REASON_CODE_VALUES,
  RUN_EXECUTION_VALUES,
  RUN_VERIFICATION_VALUES,
  SemanticConventionError,
  SEMCONV_VERSION,
} from './semconv.js';

/**
 * The allowlist's own behaviour. Until `C13` this file also read
 * `docs/architecture/target-architecture.md` and compared the allowlist against
 * its attribute table — a documentation-currency claim inside a package unit
 * test, which made a package's correctness depend on this repository's prose.
 * That assertion moved, unchanged, to `tools/self-host/doc-claims.test.ts`,
 * which is the lane that owns what a maintained document claims
 * (ADR-0052 D-A.4).
 */

describe('continuity.semconv/0.4.0 allowlist', () => {
  it('is versioned', () => {
    expect(SEMCONV_VERSION).toBe('continuity.semconv/0.4.0');
  });

  it('never permits an identifier as a metric dimension', () => {
    for (const [key, definition] of Object.entries(continuityAttributeAllowlist)) {
      if (!definition.identifier) continue;
      expect(definition.surfaces).not.toContain('metric');
      expect(() => continuityAttributes({ [key]: 'x' }, 'metric')).toThrow(SemanticConventionError);
    }
  });

  it('bounds every enum attribute', () => {
    for (const definition of Object.values(continuityAttributeAllowlist)) {
      if (definition.type !== 'string-enum') continue;
      expect(definition.values?.length).toBeGreaterThan(0);
      expect(definition.identifier).toBe(false);
    }
    expect(attributeDefinition('continuity.run.execution').values).toEqual(RUN_EXECUTION_VALUES);
    expect(attributeDefinition('continuity.run.verification').values).toEqual(
      RUN_VERIFICATION_VALUES,
    );
    expect(attributeDefinition('continuity.check.status').values).toEqual(CHECK_STATUS_VALUES);
    expect(attributeDefinition('continuity.reason_code').values).toEqual(REASON_CODE_VALUES);
  });

  it('throws on an attribute key outside the allowlist', () => {
    expect(() => attributeDefinition('continuity.project.path')).toThrow(SemanticConventionError);
    expect(() => continuityAttributes({ 'continuity.project.path': '/x' } as never)).toThrow(
      /not allowlisted/,
    );
  });

  it('throws on a value outside a bounded enum', () => {
    expect(() => continuityAttributes({ 'continuity.run.execution': 'paused' })).toThrow(
      /out-of-allowlist value/,
    );
  });

  it('omits an attribute rather than fabricating an identifier', () => {
    const attributes = continuityAttributes({
      'continuity.run.id': 'run-0123456789ab',
      'continuity.step.id': undefined,
    });
    expect(attributes).toEqual({ 'continuity.run.id': 'run-0123456789ab' });
  });

  it('keeps the reason-code allowlist identical to the canonical schema enum', async () => {
    const { canonicalSchemas } = await import('./generated/schemas.js');
    const common = canonicalSchemas['common.schema.json'] as {
      $defs: { reason_code: { enum: string[] } };
    };
    expect(common.$defs.reason_code.enum).toEqual([...REASON_CODE_VALUES]);
  });
});
