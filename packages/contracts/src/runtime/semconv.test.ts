import { readFileSync } from 'node:fs';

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

const architecture = readFileSync(
  new URL('../../../../docs/architecture/target-architecture.md', import.meta.url),
  'utf8',
);

/**
 * The review-draft table writes shared prefixes as shorthand, for example
 * `` `continuity.procedure.id` / `.version` ``. Collect both forms so the test
 * compares the allowlist against the document rather than against itself.
 */
function documentedAttributes(): { full: Set<string>; shorthand: Set<string> } {
  const full = new Set<string>();
  const shorthand = new Set<string>();
  for (const line of architecture.split('\n')) {
    if (!line.startsWith('| `continuity.') && !line.startsWith('| `gen_ai.')) continue;
    for (const [, token] of line.matchAll(/`([^`]+)`/g)) {
      if (token === undefined) continue;
      if (token.startsWith('continuity.') || token.startsWith('gen_ai.')) full.add(token);
      else if (token.startsWith('.')) shorthand.add(token);
    }
  }
  return { full, shorthand };
}

describe('continuity.semconv/0.4.0 allowlist', () => {
  it('is versioned', () => {
    expect(SEMCONV_VERSION).toBe('continuity.semconv/0.4.0');
  });

  it('matches the attributes documented in the target architecture', () => {
    const { full, shorthand } = documentedAttributes();
    const allowlisted = new Set(Object.keys(continuityAttributeAllowlist));

    expect(full.size).toBeGreaterThan(0);
    expect(shorthand.size).toBeGreaterThan(0);

    // Nothing documented is missing from the allowlist.
    for (const attribute of full) {
      expect(allowlisted.has(attribute), `documented but not allowlisted: ${attribute}`).toBe(true);
    }

    // Nothing is allowlisted that the document does not name, either in full or
    // through one of its documented shorthand suffixes.
    for (const attribute of allowlisted) {
      const documented =
        full.has(attribute) || [...shorthand].some((suffix) => attribute.endsWith(suffix));
      expect(documented, `allowlisted but undocumented: ${attribute}`).toBe(true);
    }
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
