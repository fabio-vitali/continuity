import { toDomain, toRecord } from './case-conversion.js';
import type { DomainEvent, EventEnvelopeJson } from './records.js';
import { assertRecord } from './validators.js';

export const EVENT_ENVELOPE_SCHEMA = 'event-envelope.schema.json';

/**
 * Serialize an accepted domain event. Validation happens here rather than at the
 * ledger so that an invalid event can never reach a file: the engine appends
 * required events before acknowledging a transition, and a schema violation
 * fails that transition closed.
 */
export function encodeEvent(event: DomainEvent): EventEnvelopeJson {
  const record = toRecord<EventEnvelopeJson>(event);
  return assertRecord<EventEnvelopeJson>(EVENT_ENVELOPE_SCHEMA, record);
}

/** Parse one accepted domain event from the ledger, failing closed on a violation. */
export function decodeEvent(record: unknown): DomainEvent {
  const validated = assertRecord<EventEnvelopeJson>(EVENT_ENVELOPE_SCHEMA, record);
  return toDomain<DomainEvent>(validated);
}
