import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { canonicalJson } from './canonical-json.js';
import { decodeEvent, encodeEvent } from './event-codec.js';
import { canonicalSchemas } from './generated/schemas.js';
import type { DomainEvent } from './records.js';
import { DOMAIN_EVENT_TYPES } from './records.js';
import { assertRecord, SchemaValidationError, validateRecord } from './validators.js';

const schemasDir = new URL('../../schemas/', import.meta.url);

const SNAKE_CASE = /^[a-z][a-z0-9]*(_[a-z][a-z0-9]*)*$/;

/** Property names nested anywhere inside a schema document. */
function propertyNames(node: unknown, found: string[] = []): string[] {
  if (Array.isArray(node)) {
    for (const item of node) propertyNames(item, found);
    return found;
  }
  if (node === null || typeof node !== 'object') return found;
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (key === 'properties' && value !== null && typeof value === 'object') {
      found.push(...Object.keys(value as Record<string, unknown>));
    }
    propertyNames(value, found);
  }
  return found;
}

describe('canonical schemas', () => {
  it('inlines exactly the schema files that ship with the package', () => {
    const onDisk = readdirSync(schemasDir)
      .filter((name) => name.endsWith('.schema.json'))
      .sort();
    expect(Object.keys(canonicalSchemas).sort()).toEqual(onDisk);

    for (const name of onDisk) {
      const fromDisk = JSON.parse(readFileSync(new URL(name, schemasDir), 'utf8'));
      expect(canonicalJson(canonicalSchemas[name])).toBe(canonicalJson(fromDisk));
    }
  });

  it('declares a stable $id and a Draft 2020-12 dialect for every schema', () => {
    for (const [name, document] of Object.entries(canonicalSchemas)) {
      expect(document['$id']).toBe(`https://continuity.local/schemas/${name}`);
      expect(document['$schema']).toBe('https://json-schema.org/draft/2020-12/schema');
    }
  });

  // The `snake_case` / camelCase converter is only total because every canonical
  // property name is strictly lower snake_case. A mixed-case name would not
  // round-trip, so it is a contract violation rather than a style preference.
  it('uses strictly lower snake_case property names', () => {
    for (const [name, document] of Object.entries(canonicalSchemas)) {
      for (const property of propertyNames(document)) {
        expect(SNAKE_CASE.test(property), `${name}: ${property}`).toBe(true);
      }
    }
  });

  it('covers every increment-1 domain event type and no fifteenth', () => {
    const envelope = canonicalSchemas['event-envelope.schema.json'] as {
      properties: { type: { enum: string[] } };
      oneOf: unknown[];
    };
    expect(envelope.properties.type.enum).toEqual([...DOMAIN_EVENT_TYPES]);
    expect(envelope.oneOf).toHaveLength(14);
  });
});

const validEvent: DomainEvent = {
  schemaVersion: '0.1.0',
  seq: 4,
  eventId: 'evt-0123456789ab',
  at: '2026-07-21T10:00:00.000Z',
  actor: 'human:fabio',
  correlationId: 'corr-1',
  causationId: 'sig-0123456789ab',
  traceId: '0af7651916cd43dd8448eb211c80319c',
  type: 'case.accepted',
  data: {
    caseId: 'case-0123456789ab',
    decisionId: 'dec-0123456789ab',
    acceptedAt: '2026-07-21T10:00:00.000Z',
  },
};

describe('event codec', () => {
  it('round-trips an accepted domain event through its persisted form', () => {
    const record = encodeEvent(validEvent);
    expect(record.type).toBe('case.accepted');
    expect(record).toMatchObject({
      schema_version: '0.1.0',
      data: { case_id: 'case-0123456789ab', accepted_at: '2026-07-21T10:00:00.000Z' },
    });
    expect(decodeEvent(record)).toEqual(validEvent);
  });

  it('fails closed when an event payload does not match its type', () => {
    const wrongPayload = { ...validEvent, type: 'run.completed' } as unknown as DomainEvent;
    expect(() => encodeEvent(wrongPayload)).toThrow(SchemaValidationError);
  });

  it('fails closed on an unknown event type', () => {
    const unknownType = { ...validEvent, type: 'case.archived' } as unknown as DomainEvent;
    expect(() => encodeEvent(unknownType)).toThrow(SchemaValidationError);
  });

  it('rejects an envelope carrying an undeclared field', () => {
    const record = { ...encodeEvent(validEvent), note: 'extra' };
    expect(validateRecord('event-envelope.schema.json', record).valid).toBe(false);
  });

  it('rejects a Case whose completion condition names no Check', () => {
    const caseRecord = {
      case_id: 'case-0123456789ab',
      title: 'Verify the declared test',
      intended_outcome: 'The declared test passes',
      stage: 'proposed',
      signal_ids: ['sig-0123456789ab'],
      completion_conditions: [
        { condition_id: 'declared-test', statement: 'the declared test passes', checks: [] },
      ],
      created_at: '2026-07-21T10:00:00.000Z',
      created_by: 'human:fabio',
    };
    expect(() => assertRecord('case.schema.json', caseRecord)).toThrow(SchemaValidationError);

    const withCheck = {
      ...caseRecord,
      completion_conditions: [
        {
          condition_id: 'declared-test',
          statement: 'the declared test passes',
          checks: [
            {
              check_id: 'official.declared-test-passes',
              version: '1.0.0',
              params: { test_name: 'orders outbox dispatches once' },
            },
          ],
        },
      ],
    };
    expect(() => assertRecord('case.schema.json', withCheck)).not.toThrow();
  });

  it('refuses a Signal record that claims mutation authority', () => {
    const signal = {
      signal_id: 'sig-0123456789ab',
      envelope_id: 'SIG-1045',
      envelope_digest: `sha256:${'0'.repeat(64)}`,
      type: 'test.failed',
      source: '/tiny-orders',
      subject: 'orders outbox',
      summary: 'The declared test regressed',
      fingerprint: 'tiny-orders:test.failed:outbox',
      mutation_authority: true,
      received_at: '2026-07-21T10:00:00.000Z',
      correlation_id: 'corr-1',
      causation_id: 'corr-1',
      trace_id: '0af7651916cd43dd8448eb211c80319c',
      evidence_refs: [],
    };
    expect(validateRecord('signal-record.schema.json', signal).valid).toBe(false);
    expect(
      validateRecord('signal-record.schema.json', { ...signal, mutation_authority: false }).valid,
    ).toBe(true);
  });
});
