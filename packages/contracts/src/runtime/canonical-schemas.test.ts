import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { canonicalJson } from './canonical-json.js';
import { decodeEvent, encodeEvent } from './event-codec.js';
import { canonicalSchemas } from './generated/schemas.js';
import { SEMCONV_VERSION } from './semconv.js';
import type { DomainEvent } from './records.js';
import {
  CURRENT_CASE_INSPECTION_VERSION,
  CURRENT_EVENT_SCHEMA_VERSION,
  CURRENT_PROJECT_PROFILE_VERSION,
  CURRENT_RUN_EXPLANATION_VERSION,
  CURRENT_SIGNAL_INSPECTION_VERSION,
  DOMAIN_EVENT_TYPES,
} from './records.js';
import { assertRecord, SchemaValidationError, validateRecord } from './validators.js';

const schemasDir = new URL('../../schemas/', import.meta.url);

/**
 * The newest run-explanation version the canonical schema accepts.
 *
 * The three assertions below read a `const` until 2026-07-31 and are amended in
 * place rather than deleted, exactly as ADR-0034 D-R directed the last time this
 * literal moved. What they pin is unchanged — that this contract moves only when
 * a session decides it does — and what moved is where the answer lives: the
 * schema now states what it **accepts**, an enum spanning every shipped version,
 * and `CURRENT_RUN_EXPLANATION_VERSION` states what this runtime **writes**
 * (ADR-0050 D-F). Asserting the two agree is strictly stronger than asserting
 * one literal, because it also catches a schema that accepts a version nothing
 * emits.
 */
function explanationVersion(): string {
  const declared = (
    canonicalSchemas['run-explanation.schema.json'] as {
      properties: { schema_version: { enum: readonly string[] } };
    }
  ).properties.schema_version.enum;
  return declared.at(-1) ?? '';
}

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

const SIGNAL_DATA = {
  signal: {
    signal_id: 'sig-0123456789ab',
    envelope_id: 'SIG-1045',
    envelope_digest: `sha256:${'a'.repeat(64)}`,
    type: 'test.regressed',
    source: '/tiny-orders/tests',
    subject: 'orders outbox',
    summary: 'The outbox dispatch behaviour needs a verified Case.',
    fingerprint: 'tiny-orders:test.regressed:outbox',
    mutation_authority: false,
    received_at: '2026-07-27T10:00:00.000Z',
    correlation_id: 'corr-1',
    causation_id: 'corr-1',
    trace_id: '0af7651916cd43dd8448eb211c80319c',
    evidence_refs: [],
  },
};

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

  it('covers every domain event type and no seventeenth', () => {
    const envelope = canonicalSchemas['event-envelope.schema.json'] as {
      properties: { type: { enum: string[] } };
      oneOf: unknown[];
    };
    expect(envelope.properties.type.enum).toEqual([...DOMAIN_EVENT_TYPES]);
    // Seventeen types, twenty-two branches: six shapes changed at 0.4.0 and
    // each keeps a frozen first-epoch branch beside its current one, so a
    // historical event validates against what its own epoch wrote
    // (ADR-0024 D-A). Retired types have a first-epoch branch and no current
    // one, which is what makes them unwritable rather than merely unused.
    // 0.5.0 added `brief.accepted` and nothing else: it is additive throughout,
    // so it froze no shape and added exactly one branch (ADR-0025).
    expect(envelope.properties.type.enum).toHaveLength(17);
    expect(envelope.oneOf).toHaveLength(22);
  });

  it('scopes retired and current vocabulary to the versions that wrote it', () => {
    const versionsAdmitting = (type: string) =>
      ['0.1.0', '0.2.0', '0.3.0', '0.4.0', '0.5.0', '0.6.0', '0.7.0', '0.8.0'].filter(
        (schemaVersion) =>
          validateRecord('event-envelope.schema.json', {
            schema_version: schemaVersion,
            seq: 1,
            event_id: 'evt-0123456789ab',
            at: '2026-07-27T10:00:00.000Z',
            actor: 'human:fabio',
            correlation_id: 'corr-1',
            causation_id: 'corr-1',
            trace_id: '0af7651916cd43dd8448eb211c80319c',
            type,
            data: SIGNAL_DATA,
          }).valid,
      );
    // The rename is a version boundary, not a widening: neither name is valid
    // in the other's epoch, so no ledger can carry both spellings at once.
    expect(versionsAdmitting('signal.accepted')).toEqual(['0.1.0', '0.2.0', '0.3.0']);
    expect(versionsAdmitting('signal.captured')).toEqual([
      '0.4.0',
      '0.5.0',
      '0.6.0',
      '0.7.0',
      '0.8.0',
    ]);
  });
});

/**
 * The external reference a poll observes (ADR-0028 D-D). One optional, closed
 * object, defined once in `common.schema.json#/$defs` and referenced from both
 * the accepted record and the ingress envelope's `data`, so the envelope a poll
 * submits is exactly an envelope a human could have typed.
 */
describe('the external reference a poll records', () => {
  const externalRef = {
    provider: 'github',
    container: 'octo/tiny-orders',
    item_id: 'I_kwDOAbCdEf4AbCdE',
    display_key: '41',
    url: 'https://github.com/octo/tiny-orders/issues/41',
    observed_content_digest: `sha256:${'e'.repeat(64)}`,
  };
  const record = { ...SIGNAL_DATA.signal, external_ref: externalRef };

  it('is optional on a Signal record, and absent on every record written before it existed', () => {
    expect(validateRecord('signal-record.schema.json', SIGNAL_DATA.signal).valid).toBe(true);
    expect(validateRecord('signal-record.schema.json', record)).toEqual({ valid: true });
  });

  it('is closed: nothing the catalog defers can be smuggled into it', () => {
    // `role`, `connection_id`, `account_or_site_id` and `observed_revision` are
    // cut (ADR-0028 D-A). A closed object is what makes that a fact rather than
    // a convention: there is no field for one to land in.
    for (const extra of [
      { role: 'origin' },
      { connection_id: 'conn-1' },
      { account_or_site_id: 'acct-1' },
      { observed_revision: '3' },
      { body: 'free text has nowhere to go' },
      { title: 'the observed title lives in summary, once' },
    ]) {
      expect(
        validateRecord('signal-record.schema.json', {
          ...record,
          external_ref: { ...externalRef, ...extra },
        }).valid,
        JSON.stringify(extra),
      ).toBe(false);
    }
  });

  it('requires every field it declares, and admits exactly one provider', () => {
    for (const missing of Object.keys(externalRef)) {
      const partial = Object.fromEntries(
        Object.entries(externalRef).filter(([key]) => key !== missing),
      );
      expect(
        validateRecord('signal-record.schema.json', { ...record, external_ref: partial }).valid,
        missing,
      ).toBe(false);
    }
    // A second provider is an explicit later decision, never an accident.
    expect(
      validateRecord('signal-record.schema.json', {
        ...record,
        external_ref: { ...externalRef, provider: 'jira' },
      }).valid,
    ).toBe(false);
  });

  it('is the same definition on the ingress envelope, so a poll has no privileged path', () => {
    const envelope = {
      specversion: '1.0',
      id: 'gh:I_kwDOAbCdEf4AbCdE',
      source: 'https://github.com/octo/tiny-orders',
      type: 'tracker.issue-observed',
      time: '2026-07-28T10:00:00.000Z',
      subject: 'octo/tiny-orders#41',
      datacontenttype: 'application/json',
      correlationid: 'corr-1',
      causationid: 'corr-1',
      traceparent: '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01',
      data: {
        summary: 'The outbox dispatch behaviour needs a verified Case.',
        fingerprint: 'github:issue:I_kwDOAbCdEf4AbCdE',
        mutation_authority: false,
        evidence_refs: [],
        external_ref: externalRef,
      },
    };
    expect(validateRecord('signal.schema.json', envelope)).toEqual({ valid: true });
    expect(
      validateRecord('signal.schema.json', {
        ...envelope,
        data: { ...envelope.data, external_ref: { ...externalRef, role: 'origin' } },
      }).valid,
    ).toBe(false);
    // A Signal never gains authority, whatever it observed.
    expect(
      validateRecord('signal.schema.json', {
        ...envelope,
        data: { ...envelope.data, mutation_authority: true },
      }).valid,
    ).toBe(false);
  });
});

/**
 * A schema whose instances are immutable — ledger lines, versioned definitions —
 * must accept every version it has ever written. New instances declare the new
 * version; nothing already written is rewritten, re-validated against a narrower
 * contract, or invalidated (ADR-0011, D6).
 */
describe('additive versioning over immutable instances', () => {
  const envelopeFor = (schemaVersion: string) => ({
    schema_version: schemaVersion,
    seq: 1,
    event_id: 'evt-0123456789ab',
    at: '2026-07-21T10:00:00.000Z',
    actor: 'human:fabio',
    correlation_id: 'corr-1',
    causation_id: 'corr-1',
    trace_id: '0af7651916cd43dd8448eb211c80319c',
    type: 'case.accepted',
    data: {
      case_id: 'case-0123456789ab',
      decision_id: 'dec-0123456789ab',
      accepted_at: '2026-07-21T10:00:00.000Z',
    },
  });

  it('accepts every version already committed and the version now written', () => {
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.1.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.2.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.3.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.4.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.5.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.6.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.7.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.8.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.9.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.10.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.11.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.12.0')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.13.0')).valid).toBe(true);
    expect(CURRENT_EVENT_SCHEMA_VERSION).toBe('0.13.0');
  });

  it('refuses a version it has never written', () => {
    expect(validateRecord('event-envelope.schema.json', envelopeFor('0.14.0')).valid).toBe(false);
  });

  /**
   * The rule ADR-0025 wrote into the envelope's own description, applied as a
   * check rather than argued each time (ADR-0026 D-J): **the envelope version
   * moves if and only if an addition changes the admissible content of a shape
   * whose `schema_version` is version-ranged in the `oneOf`.**
   *
   * Several branches there carry no version constraint at all, and a value
   * reachable only through those needs no move. This test computes which
   * version-ranged branches can reach `common.schema.json#/$defs/reason_code`
   * at all, so the next person to add a reason code reads an answer instead of
   * re-deriving one.
   */
  it('decides the envelope version by the rule, for a new reason code', () => {
    const envelope = canonicalSchemas['event-envelope.schema.json'] as {
      oneOf: { $ref: string }[];
      $defs: Record<string, Record<string, unknown>>;
    };

    /** Every `$ref` a document reaches, across files, transitively. */
    const reaches = (start: unknown, seenFiles = new Set<string>()): Set<string> => {
      const refs = new Set<string>();
      const walk = (node: unknown): void => {
        if (Array.isArray(node)) {
          for (const item of node) walk(item);
          return;
        }
        if (node === null || typeof node !== 'object') return;
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
          if (key === '$ref' && typeof value === 'string') {
            refs.add(value);
            const file = value.replace(/^\.\//, '').split('#')[0];
            if (file && file.endsWith('.schema.json') && !seenFiles.has(file)) {
              seenFiles.add(file);
              for (const nested of reaches(canonicalSchemas[file], seenFiles)) refs.add(nested);
            }
            continue;
          }
          walk(value);
        }
      };
      walk(start);
      return refs;
    };

    const versionRanged: string[] = [];
    const versionRangedReachingReasonCode: string[] = [];
    for (const branch of envelope.oneOf) {
      const name = branch.$ref.replace('#/$defs/', '');
      const shape = envelope.$defs[name];
      if (shape === undefined) throw new Error(`the oneOf names a missing $def: ${name}`);
      const properties = shape['properties'] as Record<string, unknown> | undefined;
      if (properties?.['schema_version'] === undefined) continue;
      versionRanged.push(name);
      if (
        [...reaches(shape)].some((ref) => ref.endsWith('common.schema.json#/$defs/reason_code'))
      ) {
        versionRangedReachingReasonCode.push(name);
      }
    }

    expect(versionRanged.length).toBeGreaterThan(0);
    // Exactly one, and it is the frozen branch of a **retired** event type: no
    // current-version envelope admits `case.blocked` at all, so no writer can
    // put a reason code invented today into a version-ranged shape. The value
    // this increment adds is written only by `run.failed`, whose branch carries
    // no version constraint. Under the rule, the envelope version does not move
    // — and moving it would buy nothing anyway, since the frozen branch
    // references the same shared definition at every version.
    expect(versionRangedReachingReasonCode).toEqual(['envelope_case_blocked_through_0_3']);
    expect(
      validateRecord('event-envelope.schema.json', {
        ...envelopeFor(CURRENT_EVENT_SCHEMA_VERSION),
        type: 'case.blocked',
        data: {
          case_id: 'case-0123456789ab',
          run_id: 'run-0123456789ab',
          blocked_at: '2026-07-27T10:00:00.000Z',
          reason_code: 'workspace-boundary-crossed',
          summary: 'unwritable at the current version',
        },
      }).valid,
    ).toBe(false);

    // The one shape that does write it, at the version that is still current.
    expect(
      validateRecord('event-envelope.schema.json', {
        ...envelopeFor(CURRENT_EVENT_SCHEMA_VERSION),
        type: 'run.failed',
        data: {
          run_id: 'run-0123456789ab',
          case_id: 'case-0123456789ab',
          failed_at: '2026-07-27T10:00:00.000Z',
          reason_code: 'workspace-boundary-crossed',
          message: 'The worker changed the consumer’s own repository while it ran.',
        },
      }),
    ).toEqual({ valid: true });
    // The literal is amended in place as the envelope moves (ADR-0034 D-R).
    // What it pins is unchanged: **adding a reason code never moved it**, and
    // every move it has had — 0.6.0, 0.7.0, 0.8.0, 0.9.0, 0.10.0 — was some
    // other increment's addition, decided by the same rule and recorded in its
    // own test. `C07` is the sharpest case so far, because it did both in one
    // commit: it added **five** codes for the durable candidate's refusals and
    // it moved the envelope — for `delegation_result.candidate`, and not for
    // them.
    expect(CURRENT_EVENT_SCHEMA_VERSION).toBe('0.13.0');
  });

  /**
   * The same rule, applied to this increment's own addition (ADR-0028 D-D).
   * `external_ref` is reachable from `envelope_signal_captured`, whose
   * `schema_version` **is** version-ranged — so the rule says the envelope
   * version moves, and it moved. The addition is purely additive, so nothing
   * froze: the ranges widened instead, and every 0.4.0 and 0.5.0 event stays
   * valid and stays exactly what it was.
   */
  it('decides the envelope version by the rule, for the external reference', () => {
    const envelope = canonicalSchemas['event-envelope.schema.json'] as {
      oneOf: { $ref: string }[];
      $defs: Record<string, Record<string, unknown>>;
    };

    /** Every `$ref` a document reaches, across files, transitively. */
    const reaches = (start: unknown, seenFiles = new Set<string>()): Set<string> => {
      const refs = new Set<string>();
      const walk = (node: unknown): void => {
        if (Array.isArray(node)) {
          for (const item of node) walk(item);
          return;
        }
        if (node === null || typeof node !== 'object') return;
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
          if (key === '$ref' && typeof value === 'string') {
            refs.add(value);
            const file = value.replace(/^\.\//, '').split('#')[0];
            if (file && file.endsWith('.schema.json') && !seenFiles.has(file)) {
              seenFiles.add(file);
              for (const nested of reaches(canonicalSchemas[file], seenFiles)) refs.add(nested);
            }
            continue;
          }
          walk(value);
        }
      };
      walk(start);
      return refs;
    };

    const versionRangedReachingExternalRef: string[] = [];
    for (const branch of envelope.oneOf) {
      const name = branch.$ref.replace('#/$defs/', '');
      const shape = envelope.$defs[name];
      if (shape === undefined) throw new Error(`the oneOf names a missing $def: ${name}`);
      const properties = shape['properties'] as Record<string, unknown> | undefined;
      if (properties?.['schema_version'] === undefined) continue;
      if (
        [...reaches(shape)].some((ref) => ref.endsWith('common.schema.json#/$defs/external_ref'))
      ) {
        versionRangedReachingExternalRef.push(name);
      }
    }

    // Two, and only one of them decides anything. `envelope_signal_captured`
    // is a **current** shape — it is what a poll writes — so the rule fires and
    // the version moves. `envelope_signal_accepted_through_0_3` is the frozen
    // branch of a **retired** type that happens to reference the same shared
    // `SignalRecord`; no current-version envelope admits `signal.accepted` at
    // all, so nothing can write an external reference through it, and its
    // presence here changes no decision.
    expect(versionRangedReachingExternalRef).toEqual([
      'envelope_signal_accepted_through_0_3',
      'envelope_signal_captured',
    ]);
    expect(
      validateRecord('event-envelope.schema.json', {
        ...envelopeFor(CURRENT_EVENT_SCHEMA_VERSION),
        type: 'signal.accepted',
        data: SIGNAL_DATA,
      }).valid,
    ).toBe(false);

    const captured = (schemaVersion: string) => ({
      ...envelopeFor(schemaVersion),
      type: 'signal.captured',
      data: {
        signal: {
          ...SIGNAL_DATA.signal,
          fingerprint: 'github:issue:I_kwDOAbCdEf4AbCdE',
          external_ref: {
            provider: 'github',
            container: 'octo/tiny-orders',
            item_id: 'I_kwDOAbCdEf4AbCdE',
            display_key: '41',
            url: 'https://github.com/octo/tiny-orders/issues/41',
            observed_content_digest: `sha256:${'e'.repeat(64)}`,
          },
        },
      },
    });
    expect(validateRecord('event-envelope.schema.json', captured('0.6.0'))).toEqual({
      valid: true,
    });
    // Widening, not freezing: a `signal.captured` with no external reference —
    // every one written before this increment — is still valid at every version
    // that has written the shape.
    for (const schemaVersion of ['0.4.0', '0.5.0', '0.6.0', '0.7.0']) {
      expect(
        validateRecord('event-envelope.schema.json', {
          ...envelopeFor(schemaVersion),
          type: 'signal.captured',
          data: SIGNAL_DATA,
        }).valid,
        schemaVersion,
      ).toBe(true);
    }
  });

  /**
   * Three versions increment 20 deliberately did **not** move (ADR-0028 D-D): a
   * poll adds no Procedure step, no explanation field, and no span attribute.
   * Stated as a check so that moving one becomes a decision rather than a side
   * effect.
   *
   * The run-explanation literal below was `0.3.0` when this test was written and
   * is amended in place rather than deleted (ADR-0034 D-R): the explanation
   * moved to **0.4.0** in increment 26 for durable Run resumption, and to
   * **0.5.0** in increment 28 for one note on a publish step — neither of them
   * anything a poll does. What this test pins is unchanged — that a poll adds no
   * field there — and the assertion is now that the version is whatever the
   * contract currently declares, so a silent change still trips it.
   */
  it('moves the envelope version and nothing else', () => {
    expect(validateRecord('procedure-definition.schema.json', procedureFor('0.5.0')).valid).toBe(
      false,
    );
    expect(explanationVersion()).toBe(CURRENT_RUN_EXPLANATION_VERSION);
  });

  /**
   * The same rule, applied to this increment's own addition (ADR-0029 D-F).
   * The `publish` executor, the `publication_result` object and the further
   * `effects[].type` value are all reachable from `envelope_run_step_completed`,
   * whose `schema_version` **is** version-ranged — so the rule says the envelope
   * version moves, and it moved to 0.7.0. Purely additive, so nothing froze:
   * every 0.4.0, 0.5.0 and 0.6.0 event stays valid and stays exactly what it was.
   */
  /** One publish step, at any version. Shared so two increments can measure it. */
  const stepFor = (schemaVersion: string, data: Record<string, unknown>) => ({
    ...envelopeFor(schemaVersion),
    type: 'run.step.completed',
    data: {
      run_id: 'run-0123456789ab',
      case_id: 'case-0123456789ab',
      step_id: 'publish-candidate',
      step_index: 4,
      title: 'Publish the candidate',
      executor: 'publish',
      status: 'passed',
      action: 'Publish refs/heads/continuity/candidate/run-0123456789ab',
      started_at: '2026-07-28T10:00:00.000Z',
      duration_ms: 12,
      effects: [
        {
          effect_id: 'eff-0123456789ab',
          type: 'external-publication',
          summary: 'Pushed the candidate and opened a pull request.',
          reversible: false,
        },
      ],
      ...data,
    },
  });

  /** An effect's three facts, as increment 21 first wrote them. Shared, and unmoved. */
  const PUBLICATION_FACTS = {
    intent: {
      decision_id: 'dec-0123456789ab',
      grant: 'publish:github:octo/tiny-orders',
      provider: 'github',
      container: 'octo/tiny-orders',
      host: 'github.com',
      ref: 'refs/heads/continuity/candidate/run-0123456789ab',
      base_branch: 'main',
      diff_digest: `sha256:${'d'.repeat(64)}`,
      commit: 'a'.repeat(40),
    },
    act: {
      push: {
        attempted: true,
        host: 'github.com',
        refspec: `${'a'.repeat(40)}:refs/heads/continuity/candidate/run-0123456789ab`,
        reported_success: true,
        duration_ms: 8,
      },
      pull_request: {
        attempted: true,
        method: 'POST',
        host: 'api.github.com',
        status: 201,
        duration_ms: 3,
      },
    },
    observed: {
      remote_ref_sha: 'a'.repeat(40),
      pull_request: {
        number: 7,
        url: 'https://github.com/octo/tiny-orders/pull/7',
        state: 'open',
      },
    },
  };

  it('decides the envelope version by the rule, for the minimal external effect', () => {
    const facts = { publication_result: PUBLICATION_FACTS };

    expect(validateRecord('event-envelope.schema.json', stepFor('0.7.0', facts))).toEqual({
      valid: true,
    });
    // Widening, not freezing: a step with none of this — every one written
    // before this increment — is still valid at every version that wrote it.
    for (const schemaVersion of ['0.4.0', '0.5.0', '0.6.0', '0.7.0', '0.8.0', '0.9.0']) {
      expect(
        validateRecord('event-envelope.schema.json', {
          ...stepFor(schemaVersion, {}),
          data: {
            ...stepFor(schemaVersion, {}).data,
            executor: 'command',
            effects: [
              {
                effect_id: 'eff-0123456789ab',
                type: 'none',
                summary: 'No effect: the Procedure declares no mutation.',
                reversible: true,
              },
            ],
          },
        }).valid,
        schemaVersion,
      ).toBe(true);
    }
    // The record has no place for a merge, a close, or a comment: the three
    // facts are a closed shape, and so is every object inside them.
    expect(
      validateRecord('event-envelope.schema.json', {
        ...stepFor('0.7.0', facts),
        data: {
          ...stepFor('0.7.0', facts).data,
          publication_result: {
            ...facts.publication_result,
            act: {
              ...facts.publication_result.act,
              merge: { attempted: true },
            },
          },
        },
      }).valid,
    ).toBe(false);
  });

  /**
   * Three versions increment 21 deliberately did **not** move (ADR-0029 D-F).
   * The publish step adds no field to a Procedure's own version, no field to the
   * run explanation — its `executor` is a free string and the step speaks
   * through `action` and `bounded_output`, exactly as the delegation step does —
   * and no span attribute. Stated as a check so that moving one is a decision
   * rather than a side effect.
   *
   * Two of the three literals are amended in place for the reason given above.
   * The run explanation moved to **0.4.0** in increment 26 and to **0.5.0** in
   * increment 28; the second move is the first thing a publish step has ever
   * added to it, and it is one optional note rather than a fourth row
   * (ADR-0036 D-F). The Procedure definition still has nothing to do with any
   * of it.
   */
  it('moves the envelope version, and leaves the other two where they are', () => {
    const procedureSchema = canonicalSchemas['procedure-definition.schema.json'] as {
      properties: { schema_version: { enum: string[] } };
    };
    expect(procedureSchema.properties.schema_version.enum).toEqual([
      '0.1.0',
      '0.2.0',
      '0.3.0',
      '0.4.0',
    ]);
    expect(explanationVersion()).toBe(CURRENT_RUN_EXPLANATION_VERSION);
    // Increment 27 moved it to 0.4.0, and for a reason that has nothing to do
    // with a publish step: two reason codes entered (ADR-0035 D-L). Increment 28
    // leaves it alone: what a publication now observes is **product truth**, and
    // telemetry never carries product truth.
    expect(SEMCONV_VERSION).toBe('continuity.semconv/0.4.0');
  });

  /**
   * The four contract versions, asserted together.
   *
   * It was written in increment 22, where the claim was that C3 moved
   * **nothing** (ADR-0030 D-Q) — an increment that changes no contract should be
   * able to prove it, and asserting all four in one place beats inferring it
   * from four tests that each moved for a different reason. That shape has
   * outlived its increment: it is now the single place the current four are
   * stated, so moving one is a decision somebody makes here rather than a side
   * effect somebody notices later.
   *
   * Increment 26 moves **two** of them, both purely additively (ADR-0034 D-O):
   * the envelope to 0.8.0 and the run explanation to 0.4.0. The Procedure
   * definition and the semantic convention do not move — a resumed Run declares
   * no new Procedure field, and its identity is product truth, which telemetry
   * never carries.
   *
   * Increment 28 moves the same **two**, and for the same kind of reason
   * (ADR-0036 D-I): the envelope to 0.9.0 for one optional object under
   * `publication_result.observed`, and the run explanation to 0.5.0 for one
   * optional note on the publish rendering. The Check definition, the semantic
   * convention and the Procedure definition stay exactly where they are.
   *
   * Consolidation session `C07` moves **one**, and ADR-0039 D-F named it a
   * session in advance (ADR-0046 D-J): the envelope to 0.10.0 for one optional
   * object under `delegation_result`. The run explanation does **not** move —
   * the carrier appears on no surface in that session, and how it is explained
   * is `C11`'s — and neither does anything else here.
   *
   * Increment 32 moves **nothing that existed** and adds **two births**
   * (ADR-0055 D-B): `signal-inspection` and `case-inspection`, each versioned
   * from birth at `0.1.0`. Neither document had ever carried a
   * `schema_version` and neither is ever decoded back, so each is a `const` —
   * one version, the one this runtime writes — with no `-through-` companion
   * and no decoder. The five that existed stay exactly where they were.
   *
   * Increment 34 moves **one**, purely additively, and it is the increment's
   * only move (ADR-0057 D-D): the run explanation to 0.7.0, for one optional
   * object on a delegation step's details — the candidate identity the
   * envelope has carried since 0.10.0. The envelope does **not** move: the
   * fact was already recorded, and what moves is what the explanation says
   * about the record.
   *
   * Increment 35 moves **five**, the most any increment has moved at once, and
   * every one of them is one optional object arriving in one place (ADR-0058
   * D-K): the Project Profile to 0.2.0, because a bound command may now carry
   * the model tier a human reviewed for it; the proposal and the diff with it,
   * because both carry the same `CommandSpec` and neither grows a shape of its
   * own; the envelope to 0.12.0, because **two** version-ranged branches reach
   * the change — the delegation step that records what was requested, and the
   * acceptance event that embeds the Profile; and the run explanation to 0.8.0,
   * because a surface says it. `command-spec` declares no version of its own
   * and rides in the Profile's, which is why five contracts move for one field.
   * The Procedure definition does **not** move, and that is the point of D-A: a
   * Procedure still names no model for delegated work, and what gained a
   * declaration is a **consumer's own reviewed binding**.
   *
   * Increment 37 moves **two**, both purely additive and both for the same one
   * optional object (ADR-0060 D-I): the envelope to 0.13.0, because
   * `envelope_case_opened` is version-ranged and the Case it carries gains
   * `intended_procedure`; and the Case inspection to 0.2.0, because its
   * `schema_version` is a `const` and the document's shape changed. The Case
   * **proposal** carries no version at all and moves none, and neither does the
   * Studio snapshot type, which is a runtime type rather than a versioned
   * contract.
   *
   * The list below is the ten rows of `current-architecture.md` §9, which
   * `doc-claims.test.ts` holds to the schemas from the other side. It grew from
   * seven to ten in increment 35, when three of the rows it had always carried
   * moved for the first time and asserting them here stopped being decoration.
   */
  it('states the ten contract versions together', () => {
    expect(CURRENT_EVENT_SCHEMA_VERSION).toBe('0.13.0');
    expect(
      (
        canonicalSchemas['project-profile.schema.json'] as {
          properties: { schema_version: { enum: string[] } };
        }
      ).properties.schema_version.enum.at(-1),
    ).toBe(CURRENT_PROJECT_PROFILE_VERSION);
    expect(CURRENT_PROJECT_PROFILE_VERSION).toBe('0.2.0');
    // The proposal and the diff are `const`: neither is persisted and neither
    // is ever decoded back, so there is no historical shape to accept.
    for (const schema of ['profile-proposal.schema.json', 'profile-diff.schema.json']) {
      expect(
        (canonicalSchemas[schema] as { properties: { schema_version: { const: string } } })
          .properties.schema_version.const,
        schema,
      ).toBe('0.2.0');
    }
    expect(
      (
        canonicalSchemas['procedure-definition.schema.json'] as {
          properties: { schema_version: { enum: string[] } };
        }
      ).properties.schema_version.enum.at(-1),
    ).toBe('0.4.0');
    expect(explanationVersion()).toBe(CURRENT_RUN_EXPLANATION_VERSION);
    expect(SEMCONV_VERSION).toBe('continuity.semconv/0.4.0');
    expect(
      (
        canonicalSchemas['check-definition.schema.json'] as {
          properties: { schema_version: { enum: string[] } };
        }
      ).properties.schema_version.enum.at(-1),
    ).toBe('0.3.0');
    // The two births, each a `const`: what the schema accepts and what the
    // runtime writes are the same one version, because nothing ever re-reads
    // these documents and there is no historical shape to accept.
    expect(
      (
        canonicalSchemas['signal-inspection.schema.json'] as {
          properties: { schema_version: { const: string } };
        }
      ).properties.schema_version.const,
    ).toBe(CURRENT_SIGNAL_INSPECTION_VERSION);
    expect(
      (
        canonicalSchemas['case-inspection.schema.json'] as {
          properties: { schema_version: { const: string } };
        }
      ).properties.schema_version.const,
    ).toBe(CURRENT_CASE_INSPECTION_VERSION);
    expect(CURRENT_SIGNAL_INSPECTION_VERSION).toBe('0.1.0');
    expect(CURRENT_CASE_INSPECTION_VERSION).toBe('0.2.0');
  });

  /**
   * The same rule, applied to increment 27's own additions — and this time it
   * says **no** (ADR-0035 D-L, deviation 1).
   *
   * The design brief expected the envelope to move to 0.9.0 because two reason
   * codes enter, and the brief's own instruction was to apply the rule as a
   * check rather than argue it. Applied, it does not fire: `reason_code` is
   * `$ref`'d from `common.schema.json`, and **no current version-ranged envelope
   * branch reaches it.** The one branch that does — `case.blocked` — is frozen
   * at 0.1.0–0.3.0 and is no longer emitted, so nothing a version bump governs
   * widens, and a bump would be decoration: it would change what no validator
   * decides. That is also exactly what the two previous reason-code additions
   * did — `model-mismatch` and `workspace-boundary-crossed` each entered without
   * touching the envelope.
   *
   * What **does** move is the Check-definition schema, and it moves for the
   * ordinary reason: its own `evidence_source` enum widens, so its own
   * `schema_version` gains a value. It is not an envelope shape and reaches no
   * envelope branch, which is why the two moves are independent.
   */
  it('decides the envelope version by the rule, and for two reason codes the rule says no', () => {
    const envelope = canonicalSchemas['event-envelope.schema.json'] as {
      oneOf: { $ref: string }[];
      $defs: Record<string, Record<string, unknown>>;
    };
    const common = canonicalSchemas['common.schema.json'] as {
      $defs: { reason_code: { enum: string[] } };
    };

    // The addition itself: two values, and every earlier one still there.
    expect(common.$defs.reason_code.enum).toContain('change-missing');
    expect(common.$defs.reason_code.enum).toContain('change-out-of-scope');
    for (const earlier of [
      'check-passed',
      'model-mismatch',
      'workspace-boundary-crossed',
      'other',
    ]) {
      expect(common.$defs.reason_code.enum, earlier).toContain(earlier);
    }

    /** Every `$ref` a branch reaches, across files, transitively. */
    const reaches = (start: unknown, seenFiles = new Set<string>()): Set<string> => {
      const refs = new Set<string>();
      const walk = (node: unknown): void => {
        if (Array.isArray(node)) {
          for (const item of node) walk(item);
          return;
        }
        if (node === null || typeof node !== 'object') return;
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
          if (key === '$ref' && typeof value === 'string') {
            refs.add(value);
            const file = value.replace(/^\.\//, '').split('#')[0];
            if (file && file.endsWith('.schema.json') && !seenFiles.has(file)) {
              seenFiles.add(file);
              for (const nested of reaches(canonicalSchemas[file], seenFiles)) refs.add(nested);
            }
            continue;
          }
          walk(value);
        }
      };
      walk(start);
      return refs;
    };

    /** Which branches reach `reason_code`, and which of those are version-ranged. */
    const carriers: { name: string; versions: string[] | null }[] = [];
    for (const branch of envelope.oneOf) {
      const name = branch.$ref.replace('#/$defs/', '');
      const shape = envelope.$defs[name];
      if (shape === undefined) throw new Error(`the oneOf names a missing $def: ${name}`);
      if (![...reaches(shape)].some((ref) => ref.endsWith('#/$defs/reason_code'))) continue;
      const schemaVersion = (shape['properties'] as Record<string, unknown> | undefined)?.[
        'schema_version'
      ] as { enum: string[] } | undefined;
      carriers.push({ name, versions: schemaVersion ? schemaVersion.enum : null });
    }

    // Four branches reach it, and exactly one is version-ranged.
    const ranged = carriers.filter((carrier) => carrier.versions !== null);
    expect(ranged.map((carrier) => carrier.name)).toEqual(['envelope_case_blocked_through_0_3']);
    // …and that one is a frozen shape whose range does not contain the current
    // version, so widening `reason_code` widens nothing it governs.
    expect(ranged[0]?.versions).not.toContain(CURRENT_EVENT_SCHEMA_VERSION);
    expect(carriers.filter((carrier) => carrier.versions === null).length).toBeGreaterThan(0);

    // So the envelope did not move **for these**, and every event stayed
    // exactly what it was. It moved in increment 28, and again in `C07`, for
    // different additions, each decided by the same rule in its own test below;
    // that is the point of applying the rule per addition rather than per
    // increment. `C07` added five more codes in the same commit as its own
    // move, and this computation is why the two facts do not have to be
    // untangled by hand.
    expect(CURRENT_EVENT_SCHEMA_VERSION).toBe('0.13.0');

    const failed = (reasonCode: string) => ({
      ...envelopeFor(CURRENT_EVENT_SCHEMA_VERSION),
      type: 'run.failed',
      data: {
        run_id: 'run-0123456789ab',
        case_id: 'case-0123456789ab',
        failed_at: '2026-07-29T10:00:00.000Z',
        reason_code: reasonCode,
        message: 'The delegated change fell outside the declared scope.',
      },
    });
    expect(validateRecord('event-envelope.schema.json', failed('change-out-of-scope'))).toEqual({
      valid: true,
    });
    expect(validateRecord('event-envelope.schema.json', failed('check-passed')).valid).toBe(true);
    expect(validateRecord('event-envelope.schema.json', failed('invented-here')).valid).toBe(false);
  });

  /**
   * The Check-definition schema's own move: one enum value, and one version
   * (ADR-0035 D-D). A Check definition is a file a human reviews and a Run pins
   * by digest; it is not an event, so its version moves on its own terms.
   */
  it('adds the third evidence source, and keeps both of the first two', () => {
    const definition = canonicalSchemas['check-definition.schema.json'] as {
      properties: {
        schema_version: { enum: string[] };
        evidence_source: { enum: string[]; description?: string };
      };
    };
    expect(definition.properties.evidence_source.enum).toEqual([
      'preceding-command-stdout',
      'preceding-agent-answer',
      'preceding-delegation-diff',
    ]);
    expect(definition.properties.schema_version.enum).toEqual(['0.1.0', '0.2.0', '0.3.0']);
    // The enum says what it reads, so a reviewer never has to find the ADR.
    expect(definition.properties.evidence_source.description).toContain('never anything the');
  });

  /**
   * The same rule, applied to this increment's own addition (ADR-0034 D-O).
   * `resumes_run_id` is reachable from `envelope_run_started` and `replayed_from`
   * from `envelope_run_step_completed`; **both** of those branches carry a
   * version-ranged `schema_version`, so the rule says the envelope version moves,
   * and it moved to 0.8.0. Purely additive, so nothing froze: every 0.4.0–0.7.0
   * event stays valid and stays exactly what it was, no ledger is converted, and
   * both committed ledgers stay byte-identical.
   */
  it('decides the envelope version by the rule, for durable Run resumption', () => {
    const envelope = canonicalSchemas['event-envelope.schema.json'] as {
      oneOf: { $ref: string }[];
      $defs: Record<string, Record<string, unknown>>;
    };

    /** Every `$ref` a document reaches, across files, transitively. */
    const reaches = (start: unknown, seenFiles = new Set<string>()): Set<string> => {
      const refs = new Set<string>();
      const walk = (node: unknown): void => {
        if (Array.isArray(node)) {
          for (const item of node) walk(item);
          return;
        }
        if (node === null || typeof node !== 'object') return;
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
          if (key === '$ref' && typeof value === 'string') {
            refs.add(value);
            const file = value.replace(/^\.\//, '').split('#')[0];
            if (file && file.endsWith('.schema.json') && !seenFiles.has(file)) {
              seenFiles.add(file);
              for (const nested of reaches(canonicalSchemas[file], seenFiles)) refs.add(nested);
            }
            continue;
          }
          walk(value);
        }
      };
      walk(start);
      return refs;
    };

    /** Which version-ranged branches admit a shape carrying `property`. */
    const versionRangedCarrying = (property: string): string[] => {
      const carriers: string[] = [];
      for (const branch of envelope.oneOf) {
        const name = branch.$ref.replace('#/$defs/', '');
        const shape = envelope.$defs[name];
        if (shape === undefined) throw new Error(`the oneOf names a missing $def: ${name}`);
        const properties = shape['properties'] as Record<string, unknown> | undefined;
        if (properties?.['schema_version'] === undefined) continue;
        // Walk the files this branch reaches and look for the new property by
        // name, which is how an additive field is found: it defines no shared
        // `$defs` entry of its own to reach for.
        const files = [...reaches(shape)]
          .map((ref) => ref.replace(/^\.\//, '').split('#')[0])
          .filter((file): file is string => Boolean(file?.endsWith('.schema.json')));
        const declares = files.some((file) => {
          const document = canonicalSchemas[file] as
            { properties?: Record<string, unknown> } | undefined;
          return document?.properties?.[property] !== undefined;
        });
        if (declares) carriers.push(name);
      }
      return carriers;
    };

    // One current branch each, and both are what a resumed Run writes. The rule
    // fires on either alone; it fires twice here.
    expect(versionRangedCarrying('resumes_run_id')).toEqual(['envelope_run_started']);
    expect(versionRangedCarrying('replayed_from')).toEqual(['envelope_run_step_completed']);

    const run = (extra: Record<string, unknown> = {}) => ({
      run_id: 'run-0123456789ab',
      case_id: 'case-0123456789ab',
      attempt: 2,
      procedure_id: 'official.name-verifying-tests',
      procedure_version: '1.0.0',
      procedure_digest: `sha256:${'b'.repeat(64)}`,
      resolved_checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          digest: `sha256:${'c'.repeat(64)}`,
        },
      ],
      execution: 'pending',
      verification: 'pending',
      source_revision: { head: 'a'.repeat(40), dirty: false },
      started_at: '2026-07-29T10:00:00.000Z',
      started_by: 'human:fabio',
      decision_id: 'dec-0123456789ab',
      signal_id: 'sig-0123456789ab',
      trace_id: '0af7651916cd43dd8448eb211c80319c',
      correlation_id: 'corr-1',
      causation_id: 'corr-1',
      ...extra,
    });
    const started = (schemaVersion: string, extra: Record<string, unknown> = {}) => ({
      ...envelopeFor(schemaVersion),
      type: 'run.started',
      data: { run: run(extra) },
    });

    expect(
      validateRecord(
        'event-envelope.schema.json',
        started('0.8.0', { resumes_run_id: 'run-ba9876543210' }),
      ),
    ).toEqual({ valid: true });
    // Widening, not freezing: a Run naming no predecessor — every one written
    // before this increment — is still valid at every version that wrote it.
    for (const schemaVersion of ['0.4.0', '0.5.0', '0.6.0', '0.7.0', '0.8.0']) {
      expect(
        validateRecord('event-envelope.schema.json', started(schemaVersion)).valid,
        schemaVersion,
      ).toBe(true);
    }

    const replayedStep = (extra: Record<string, unknown>) => ({
      ...envelopeFor('0.8.0'),
      type: 'run.step.completed',
      data: {
        run_id: 'run-0123456789ab',
        case_id: 'case-0123456789ab',
        step_id: 'name-verifying-tests',
        step_index: 2,
        title: 'Name the assertions that bear on the intended outcome',
        executor: 'inference',
        status: 'passed',
        action:
          'Replay the recorded answer from Run run-ba9876543210, step 2. No model was invoked.',
        started_at: '2026-07-29T10:00:00.000Z',
        duration_ms: 0,
        effects: [
          {
            effect_id: 'eff-0123456789ab',
            type: 'none',
            summary: 'No effect: the Procedure declares no mutation.',
            reversible: true,
          },
        ],
        ...extra,
      },
    });

    expect(
      validateRecord(
        'event-envelope.schema.json',
        replayedStep({ replayed_from: { run_id: 'run-ba9876543210', step_index: 2 } }),
      ),
    ).toEqual({ valid: true });
    // Closed, and it names exactly two things. There is no field for a carried
    // Check result, a carried report, or a workspace — the three things a
    // continuation may never carry (ADR-0034 D-A cuts 3 and 4, D-B).
    for (const extra of [
      { check_result_id: 'chk-0123456789ab' },
      { step_id: 'name-verifying-tests' },
      { evidence: 'sha256:beef' },
      { workspace_path: '/tmp/clone' },
    ]) {
      expect(
        validateRecord(
          'event-envelope.schema.json',
          replayedStep({
            replayed_from: { run_id: 'run-ba9876543210', step_index: 2, ...extra },
          }),
        ).valid,
        JSON.stringify(extra),
      ).toBe(false);
    }
    // Both halves are required: a replay that cannot say where it came from is
    // not a replay, it is a claim.
    for (const partial of [{ run_id: 'run-ba9876543210' }, { step_index: 2 }]) {
      expect(
        validateRecord('event-envelope.schema.json', replayedStep({ replayed_from: partial }))
          .valid,
        JSON.stringify(partial),
      ).toBe(false);
    }
  });

  /**
   * The same rule, applied to increment 28's own addition — and this time it
   * says **yes** (ADR-0036 D-I).
   *
   * The brief expected it to, and for a reason the envelope's own description
   * already states: 0.7.0 moved because `publication_result` is reachable from
   * `envelope_run_step_completed`, whose `schema_version` **is** version-ranged.
   * `observed.base_branch` sits under that same object, so it is the same branch
   * and the same fire. The rule was still applied rather than assumed, which is
   * the whole point of having one: increment 27 ran it expecting a yes and got a
   * no.
   *
   * Purely additive, so nothing freezes: every publication written at 0.7.0 and
   * 0.8.0 stays valid and stays exactly what it was, and both committed ledgers
   * stay byte-identical.
   */
  it('decides the envelope version by the rule, for what the base branch held', () => {
    const envelope = canonicalSchemas['event-envelope.schema.json'] as {
      oneOf: { $ref: string }[];
      $defs: Record<string, Record<string, unknown>>;
    };
    const step = canonicalSchemas['event-run-step-completed.schema.json'] as {
      properties: {
        publication_result: {
          properties: { observed: { properties: Record<string, unknown> } };
        };
      };
    };

    // The addition itself: one optional object beside the two `observed` has
    // always had, and the two are still required while it is not.
    const observed = step.properties.publication_result.properties.observed;
    // `already_held` joined them at 0.11.0 (ADR-0047 D-J), by the same rule and
    // through the same branch. Three optional objects beside one required pair.
    expect(Object.keys(observed.properties).sort()).toEqual([
      'already_held',
      'base_branch',
      'pull_request',
      'remote_ref_sha',
    ]);

    // The branch it is reachable from, found by name rather than asserted.
    const carriers = envelope.oneOf
      .map((branch) => branch.$ref.replace('#/$defs/', ''))
      .filter((name) => {
        const shape = envelope.$defs[name];
        if (shape === undefined) throw new Error(`the oneOf names a missing $def: ${name}`);
        const properties = shape['properties'] as Record<string, unknown> | undefined;
        if (properties?.['schema_version'] === undefined) return false;
        return JSON.stringify(shape).includes('event-run-step-completed.schema.json');
      });
    expect(carriers).toEqual(['envelope_run_step_completed']);
    // …and that branch admits the current version, which is what makes the rule
    // fire rather than merely apply.
    expect(
      (envelope.$defs['envelope_run_step_completed']?.['properties'] as Record<string, unknown>)?.[
        'schema_version'
      ],
    ).toMatchObject({ enum: expect.arrayContaining([CURRENT_EVENT_SCHEMA_VERSION]) });
    expect(CURRENT_EVENT_SCHEMA_VERSION).toBe('0.13.0');

    const published = (extra: Record<string, unknown>) => ({
      ...stepFor(CURRENT_EVENT_SCHEMA_VERSION, {}),
      data: {
        ...stepFor(CURRENT_EVENT_SCHEMA_VERSION, {}).data,
        publication_result: {
          ...PUBLICATION_FACTS,
          observed: { ...PUBLICATION_FACTS.observed, ...extra },
        },
      },
    });

    // The three states the record can hold, and each is a different fact.
    expect(
      validateRecord(
        'event-envelope.schema.json',
        published({
          base_branch: {
            sha: 'c'.repeat(40),
            contains_base_revision: true,
            commits_not_on_base_branch: 0,
          },
        }),
      ),
    ).toEqual({ valid: true });
    expect(
      validateRecord(
        'event-envelope.schema.json',
        published({
          base_branch: {
            sha: 'c'.repeat(40),
            contains_base_revision: false,
            commits_not_on_base_branch: 2,
          },
        }),
      ),
    ).toEqual({ valid: true });
    // Unknown is a recorded value, and `null` is what carries it — in all three
    // fields, because the provider may have had no such ref at all.
    expect(
      validateRecord(
        'event-envelope.schema.json',
        published({
          base_branch: {
            sha: null,
            contains_base_revision: null,
            commits_not_on_base_branch: null,
          },
        }),
      ),
    ).toEqual({ valid: true });

    // Closed, and all three fields are required: an observation that reports
    // two of them is not an observation, it is a gap somebody has to guess at.
    for (const partial of [
      { sha: 'c'.repeat(40) },
      { sha: 'c'.repeat(40), contains_base_revision: true },
      {
        sha: 'c'.repeat(40),
        contains_base_revision: true,
        commits_not_on_base_branch: 0,
        ahead_by: 3,
      },
      {
        sha: 'c'.repeat(40),
        contains_base_revision: true,
        commits_not_on_base_branch: 0,
        mergeable: true,
      },
    ]) {
      expect(
        validateRecord('event-envelope.schema.json', published({ base_branch: partial })).valid,
        JSON.stringify(partial),
      ).toBe(false);
    }
    // A negative count is not a count.
    expect(
      validateRecord(
        'event-envelope.schema.json',
        published({
          base_branch: {
            sha: 'c'.repeat(40),
            contains_base_revision: false,
            commits_not_on_base_branch: -1,
          },
        }),
      ).valid,
    ).toBe(false);

    // Widening, not freezing: a publication with none of this — every one
    // written before this increment — is still valid at every version that
    // wrote it, and it is not read as a zero anywhere.
    for (const schemaVersion of ['0.7.0', '0.8.0', '0.9.0']) {
      expect(
        validateRecord('event-envelope.schema.json', {
          ...stepFor(schemaVersion, {}),
          data: {
            ...stepFor(schemaVersion, {}).data,
            publication_result: PUBLICATION_FACTS,
          },
        }).valid,
        schemaVersion,
      ).toBe(true);
    }
  });

  /**
   * `C08`'s own move, decided by the same rule (ADR-0047 D-J).
   *
   * Two changes, one branch. `publication_result.observed.already_held` is a new
   * optional object, and `act.push` drops every field but `attempted` from its
   * `required` list — because an act that finds its branch already on the
   * provider pushes nothing, and therefore has no host, refspec, claim or
   * duration to report. Both sit under `publication_result`, reachable from
   * `envelope_run_step_completed`, whose `schema_version` **is** version-ranged,
   * so the rule fires exactly as it did at 0.7.0, 0.9.0 and 0.10.0.
   *
   * **A relaxed `required` list is additive, and this test is what says so.**
   * Every publication ever written attempted its push and carries all five
   * fields, so every one of them is still valid; what changed is that a record
   * may now carry fewer, which no historical instance does. Nothing froze.
   */
  it('decides the envelope version by the rule, for what the provider already held', () => {
    const step = canonicalSchemas['event-run-step-completed.schema.json'] as {
      properties: {
        publication_result: {
          properties: {
            act: { properties: { push: { required: string[] } } };
            observed: { properties: { already_held: { properties: Record<string, unknown> } } };
          };
        };
      };
    };

    // The relaxation, read from the schema rather than asserted about it.
    expect(step.properties.publication_result.properties.act.properties.push.required).toEqual([
      'attempted',
    ]);

    // Three values for the branch, four for the pull request, and both closed.
    const alreadyHeld =
      step.properties.publication_result.properties.observed.properties.already_held;
    expect(alreadyHeld.properties['branch']).toMatchObject({
      enum: ['absent', 'matching', 'conflicting'],
    });
    expect(alreadyHeld.properties['pull_request']).toMatchObject({
      enum: ['absent', 'matching', 'conflicting', 'unobserved'],
    });

    const reconciled = (
      schemaVersion: string,
      act: Record<string, unknown>,
      observed: Record<string, unknown>,
    ) => ({
      ...stepFor(schemaVersion, {}),
      data: {
        ...stepFor(schemaVersion, {}).data,
        publication_result: {
          ...PUBLICATION_FACTS,
          act: { ...PUBLICATION_FACTS.act, ...act },
          observed: { ...PUBLICATION_FACTS.observed, ...observed },
        },
      },
    });

    // The reconciliation the crash window needed: the branch was already there,
    // so nothing was pushed and only the pull request was opened.
    expect(
      validateRecord(
        'event-envelope.schema.json',
        reconciled(
          CURRENT_EVENT_SCHEMA_VERSION,
          { push: { attempted: false } },
          { already_held: { branch: 'matching', pull_request: 'absent' } },
        ),
      ),
    ).toEqual({ valid: true });

    // And the one that writes nothing at all.
    expect(
      validateRecord(
        'event-envelope.schema.json',
        reconciled(
          CURRENT_EVENT_SCHEMA_VERSION,
          { push: { attempted: false }, pull_request: { attempted: false } },
          { already_held: { branch: 'matching', pull_request: 'matching' } },
        ),
      ),
    ).toEqual({ valid: true });

    // Closed on both halves: a value nobody decided is not a value.
    for (const already of [
      { branch: 'unobserved', pull_request: 'absent' },
      { branch: 'matching' },
      { branch: 'matching', pull_request: 'absent', pushed: true },
    ]) {
      expect(
        validateRecord(
          'event-envelope.schema.json',
          reconciled(CURRENT_EVENT_SCHEMA_VERSION, {}, { already_held: already }),
        ).valid,
        JSON.stringify(already),
      ).toBe(false);
    }

    // Widening, not freezing: every publication written before this session
    // attempted its push, carries all five fields and no `already_held`, and is
    // still exactly what it was at the version that wrote it.
    for (const schemaVersion of ['0.7.0', '0.8.0', '0.9.0', '0.10.0']) {
      expect(
        validateRecord('event-envelope.schema.json', {
          ...stepFor(schemaVersion, {}),
          data: {
            ...stepFor(schemaVersion, {}).data,
            publication_result: PUBLICATION_FACTS,
          },
        }).valid,
        schemaVersion,
      ).toBe(true);
    }
  });

  /**
   * `C07`'s own move, decided by the same rule (ADR-0039 D-F and D-G,
   * implemented by ADR-0046). `delegation_result.candidate` is reachable from
   * `envelope_run_step_completed`, whose `schema_version` **is** version-ranged
   * — so the rule says the envelope version moves, and it moved to 0.10.0.
   *
   * Purely additive once more, and this test is what says so rather than the
   * description: every delegation recorded at 0.5.0 through 0.9.0 carried no
   * candidate, and every one of them is still valid at the version that wrote
   * it. Nothing froze, no ledger was converted, and the one existing seam stays
   * one.
   */
  it('decides the envelope version by the rule, for the durable candidate', () => {
    const evidence = (kind: string, producer: string) => ({
      evidence_id: 'ev-0123456789ab',
      digest: `sha256:${'f'.repeat(64)}`,
      kind,
      producer,
      bytes: 128,
      truncated: false,
      sanitized: false,
      availability: 'retained',
      retention_reason: 'explanation-context',
    });
    const observation = { head: 'b'.repeat(40), changed_paths: [], paths_truncated: false };
    const DELEGATION_FACTS = {
      worker_ref: 'stand-in-worker',
      brief: {
        brief_id: 'project.fix-the-suite',
        version: '1.0.0',
        digest: `sha256:${'9'.repeat(64)}`,
      },
      workspace: {
        kind: 'standalone-clone',
        isolation: 'workspace-isolation-not-a-security-boundary',
        base_revision: 'b'.repeat(40),
      },
      exit_code: 0,
      signal: null,
      timed_out: false,
      duration_ms: 900,
      stdout: evidence('worker-stdout', 'worker'),
      stderr: evidence('worker-stderr', 'worker'),
      diff: {
        producer: 'runner',
        changed_paths: ['level-1/facts.mjs'],
        paths_truncated: false,
        files_changed: 1,
        insertions: 1,
        deletions: 1,
        patch: evidence('workspace-diff', 'runner'),
      },
      boundary: {
        producer: 'runner',
        excludes: '.continuity/',
        before: observation,
        after: observation,
        unchanged: true,
      },
    };
    const CANDIDATE = {
      producer: 'runner',
      origin_run_id: 'run-0123456789ab',
      commit: 'a'.repeat(40),
      ref: 'refs/heads/continuity/candidate/run-0123456789ab',
      artifact: { kind: 'git-bundle', digest: `sha256:${'c'.repeat(64)}`, bytes: 487 },
    };
    const delegated = (schemaVersion: string, result: Record<string, unknown>) => ({
      ...envelopeFor(schemaVersion),
      type: 'run.step.completed',
      data: {
        run_id: 'run-0123456789ab',
        case_id: 'case-0123456789ab',
        step_id: 'delegate',
        step_index: 1,
        title: 'Delegate to the reviewed worker',
        executor: 'delegation',
        status: 'passed',
        action: 'Delegate to the reviewed bound command "stand-in-worker"',
        started_at: '2026-07-31T10:00:00.000Z',
        duration_ms: 900,
        effects: [
          {
            effect_id: 'eff-0123456789ab',
            type: 'none',
            summary: 'No effect: the Procedure declares no mutation.',
            reversible: true,
          },
        ],
        delegation_result: result,
      },
    });

    expect(
      validateRecord(
        'event-envelope.schema.json',
        delegated('0.10.0', { ...DELEGATION_FACTS, candidate: CANDIDATE }),
      ),
    ).toEqual({ valid: true });

    // Widening, not freezing. Every delegation written before this session
    // carried no candidate, and each is still valid at the version that wrote
    // it. Absence is a fact about the record — this delegation made no
    // candidate, or it ran before the field existed — and never a zero.
    for (const schemaVersion of ['0.5.0', '0.6.0', '0.7.0', '0.8.0', '0.9.0', '0.10.0']) {
      expect(
        validateRecord('event-envelope.schema.json', delegated(schemaVersion, DELEGATION_FACTS))
          .valid,
        schemaVersion,
      ).toBe(true);
    }

    // Closed, and every field it declares is required: an identity missing one
    // of its five parts is not an identity two later sessions can share.
    for (const missing of Object.keys(CANDIDATE)) {
      const partial = Object.fromEntries(
        Object.entries(CANDIDATE).filter(([key]) => key !== missing),
      );
      expect(
        validateRecord(
          'event-envelope.schema.json',
          delegated('0.10.0', { ...DELEGATION_FACTS, candidate: partial }),
        ).valid,
        missing,
      ).toBe(false);
    }
    for (const extra of [
      // The bytes never enter the record.
      { bundle: 'PACK…' },
      // Nor a path: the artifact's location is derived from its own digest.
      { path: '.continuity/candidates/cc.bundle' },
      // Nor a claim about what it authorizes. It authorizes nothing.
      { authorized: true },
      // Nor a second identity for the same candidate.
      { publication_ref: 'refs/heads/continuity/candidate/run-ba9876543210' },
    ]) {
      expect(
        validateRecord(
          'event-envelope.schema.json',
          delegated('0.10.0', { ...DELEGATION_FACTS, candidate: { ...CANDIDATE, ...extra } }),
        ).valid,
        JSON.stringify(extra),
      ).toBe(false);
    }

    // The ref is a function of the origin Run's id, and the pattern says so:
    // a name outside the reserved namespace is not a candidate ref.
    for (const ref of [
      'refs/heads/main',
      'refs/heads/continuity/candidate/',
      'continuity/candidate/run-0123456789ab',
      'refs/heads/continuity/candidate/not-an-id',
    ]) {
      expect(
        validateRecord(
          'event-envelope.schema.json',
          delegated('0.10.0', { ...DELEGATION_FACTS, candidate: { ...CANDIDATE, ref } }),
        ).valid,
        ref,
      ).toBe(false);
    }

    // One artifact kind, and a size that is a size.
    for (const artifact of [
      { kind: 'tarball', digest: `sha256:${'c'.repeat(64)}`, bytes: 487 },
      { kind: 'git-bundle', digest: `sha256:${'c'.repeat(64)}`, bytes: 0 },
      { kind: 'git-bundle', digest: 'c'.repeat(64), bytes: 487 },
    ]) {
      expect(
        validateRecord(
          'event-envelope.schema.json',
          delegated('0.10.0', { ...DELEGATION_FACTS, candidate: { ...CANDIDATE, artifact } }),
        ).valid,
        JSON.stringify(artifact),
      ).toBe(false);
    }
  });

  /**
   * **The worker declaration, on the binding rather than on the step**
   * (ADR-0058 D-A, D-F). A `CommandSpec` gains one optional object: the tier a
   * human accepted, the effort, and the reason they wrote — reusing
   * `model_selection` unchanged, so an agent step's selection and a worker
   * binding's are one shape and cannot drift into two.
   *
   * It rides in the Profile's own version, because `command-spec` declares none
   * of its own. The Profile moves `0.1.0 → 0.2.0` and keeps accepting `0.1.0`:
   * every `profile.accepted` event ever written embeds one, so a Profile that
   * stopped decoding would take the ledger with it.
   */
  it('carries a worker declaration on a bound command, and requires its reason', () => {
    const spec = (extra: Record<string, unknown> = {}) => ({
      argv: ['pnpm', 'run', '--silent', 'delegated-worker'],
      timeout_ms: 900_000,
      max_output_bytes: 4_194_304,
      env_allowlist: ['PATH', 'HOME', 'LANG'],
      ...extra,
    });
    const DECLARATION = {
      selection: { catalog_id: 'anthropic.claude-sonnet', effort: 'high' },
      justification: 'The cheapest tier that has finished this Brief unaided.',
    };
    const profile = (schemaVersion: string, worker: Record<string, unknown>) => ({
      schema_version: schemaVersion,
      profile_id: 'prof-0123456789ab',
      project_name: 'continuity',
      mode: 'observe',
      facts: [
        {
          fact_id: 'fact-0123456789ab',
          kind: 'project-name',
          value: 'continuity',
          source: 'package.json#name',
          confidence: 1,
          method: 'deterministic',
        },
      ],
      commands: { test: spec(), 'delegated-worker': worker },
      accepted_at: '2026-08-03T10:00:00.000Z',
      accepted_by: 'fabio',
      decision_id: 'dec-0123456789ab',
    });

    expect(
      validateRecord(
        'project-profile.schema.json',
        profile('0.2.0', spec({ worker_model: DECLARATION })),
      ),
    ).toEqual({ valid: true });

    // Widening, not freezing. Every Profile accepted before this session
    // declared no worker model, and each is still valid at the version that
    // wrote it — including inside the acceptance event that carries it.
    expect(validateRecord('project-profile.schema.json', profile('0.1.0', spec())).valid).toBe(
      true,
    );
    expect(
      validateRecord('event-envelope.schema.json', {
        ...envelopeFor('0.12.0'),
        type: 'profile.accepted',
        data: {
          profile_id: 'prof-0123456789ab',
          project_name: 'continuity',
          decision_id: 'dec-0123456789ab',
          mode: 'observe',
          profile_digest: `sha256:${'a'.repeat(64)}`,
          profile: profile('0.2.0', spec({ worker_model: DECLARATION })),
          accepted_at: '2026-08-03T10:00:00.000Z',
        },
      }),
    ).toEqual({ valid: true });

    // **A selection with no reason is the thing ADR-0007's rule refuses**, so
    // the justification is required whenever a selection is present, and the
    // object is closed against everything a worker profile would have grown.
    for (const declaration of [
      { selection: DECLARATION.selection },
      { justification: DECLARATION.justification },
      { ...DECLARATION, justification: '' },
      { ...DECLARATION, selection: { catalog_id: 'anthropic.claude-sonnet' } },
      { ...DECLARATION, selection: { ...DECLARATION.selection, effort: 'extreme' } },
      // No second declaration of the same thing, and nothing Continuity would
      // have to learn a vendor's CLI to use.
      { ...DECLARATION, wire_model_id: 'claude-sonnet-5' },
      { ...DECLARATION, flag: '--model' },
      { ...DECLARATION, enforced: true },
    ]) {
      expect(
        validateRecord(
          'project-profile.schema.json',
          profile('0.2.0', spec({ worker_model: declaration })),
        ).valid,
        JSON.stringify(declaration),
      ).toBe(false);
    }

    // The same `CommandSpec` travels in a proposal and in a diff, so both move
    // with it and neither grows a shape of its own.
    expect(
      validateRecord('profile-proposal.schema.json', {
        schema_version: '0.2.0',
        project_name: 'continuity',
        mode: 'observe',
        facts: profile('0.2.0', spec()).facts,
        commands: { test: spec(), 'delegated-worker': spec({ worker_model: DECLARATION }) },
      }),
    ).toEqual({ valid: true });
    expect(
      validateRecord('profile-diff.schema.json', {
        schema_version: '0.2.0',
        changed: true,
        facts: { added: [], removed: [] },
        commands: [
          {
            name: 'delegated-worker',
            change: 'changed',
            accepted: spec(),
            proposed: spec({ worker_model: DECLARATION }),
          },
        ],
      }),
    ).toEqual({ valid: true });
  });

  /**
   * The envelope's own move, decided by the same rule as every one before it
   * (ADR-0058 D-K). Two version-ranged branches reach the change —
   * `envelope_run_step_completed`, for the tier a delegation recorded, and
   * `envelope_profile_accepted`, for the Profile it embeds — so the rule says
   * the version moves, and it moved to 0.12.0.
   *
   * **What the record says is what was asked for.** There is no report here and
   * no verification: the runner put a value in the worker's environment, and
   * nothing anywhere says the worker ran on it (wording rule 19).
   */
  it('decides the envelope version by the rule, for the requested worker model', () => {
    const evidence = (kind: string, producer: string) => ({
      evidence_id: 'ev-0123456789ab',
      digest: `sha256:${'f'.repeat(64)}`,
      kind,
      producer,
      bytes: 128,
      truncated: false,
      sanitized: false,
      availability: 'retained',
      retention_reason: 'explanation-context',
    });
    const observation = { head: 'b'.repeat(40), changed_paths: [], paths_truncated: false };
    const DELEGATION_FACTS = {
      worker_ref: 'delegated-worker',
      brief: {
        brief_id: 'project.fix-the-suite',
        version: '1.0.0',
        digest: `sha256:${'9'.repeat(64)}`,
      },
      workspace: {
        kind: 'standalone-clone',
        isolation: 'workspace-isolation-not-a-security-boundary',
        base_revision: 'b'.repeat(40),
      },
      exit_code: 0,
      signal: null,
      timed_out: false,
      duration_ms: 900,
      stdout: evidence('worker-stdout', 'worker'),
      stderr: evidence('worker-stderr', 'worker'),
      diff: {
        producer: 'runner',
        changed_paths: ['apps/studio/src/views/ProjectView.tsx'],
        paths_truncated: false,
        files_changed: 1,
        insertions: 12,
        deletions: 0,
        patch: evidence('workspace-diff', 'runner'),
      },
      boundary: {
        producer: 'runner',
        excludes: '.continuity/',
        before: observation,
        after: observation,
        unchanged: true,
      },
    };
    const REQUESTED = {
      catalog_id: 'anthropic.claude-sonnet',
      effort: 'high',
      wire_model_id: 'claude-sonnet-5',
    };
    const delegated = (schemaVersion: string, result: Record<string, unknown>) => ({
      ...envelopeFor(schemaVersion),
      type: 'run.step.completed',
      data: {
        run_id: 'run-0123456789ab',
        case_id: 'case-0123456789ab',
        step_id: 'delegate',
        step_index: 1,
        title: 'Delegate to the reviewed worker',
        executor: 'delegation',
        status: 'passed',
        action: 'Delegate to the reviewed bound command "delegated-worker"',
        started_at: '2026-08-03T10:00:00.000Z',
        duration_ms: 900,
        effects: [
          {
            effect_id: 'eff-0123456789ab',
            type: 'none',
            summary: 'No effect: the Procedure declares no mutation.',
            reversible: true,
          },
        ],
        delegation_result: result,
      },
    });

    expect(
      validateRecord(
        'event-envelope.schema.json',
        delegated('0.12.0', { ...DELEGATION_FACTS, worker_model: REQUESTED }),
      ),
    ).toEqual({ valid: true });

    // Every delegation recorded before this session declared nothing, and each
    // is still valid at the version that wrote it. Absence travels: it means
    // the binding declared no model, or the record predates the field.
    for (const schemaVersion of [
      '0.5.0',
      '0.6.0',
      '0.7.0',
      '0.8.0',
      '0.9.0',
      '0.10.0',
      '0.11.0',
      '0.12.0',
    ]) {
      expect(
        validateRecord('event-envelope.schema.json', delegated(schemaVersion, DELEGATION_FACTS))
          .valid,
        schemaVersion,
      ).toBe(true);
    }

    // Three fields, all required: a record naming a tier without the concrete
    // model the runner supplied would leave a reader deriving it from whichever
    // catalog a later build ships.
    for (const missing of Object.keys(REQUESTED)) {
      const partial = Object.fromEntries(
        Object.entries(REQUESTED).filter(([key]) => key !== missing),
      );
      expect(
        validateRecord(
          'event-envelope.schema.json',
          delegated('0.12.0', { ...DELEGATION_FACTS, worker_model: partial }),
        ).valid,
        missing,
      ).toBe(false);
    }

    // Closed against every claim the product cannot make. Nothing reported
    // anything, nothing was verified, nothing was enforced, and the reason a
    // person wrote for the binding is not an observation of this Run.
    for (const extra of [
      { reported_model_id: 'claude-sonnet-5' },
      { verified: true },
      { enforced: true },
      { justification: 'The cheapest tier that has finished this Brief unaided.' },
      { selected_by: 'policy' },
      { cost_relative: 2 },
    ]) {
      expect(
        validateRecord(
          'event-envelope.schema.json',
          delegated('0.12.0', { ...DELEGATION_FACTS, worker_model: { ...REQUESTED, ...extra } }),
        ).valid,
        JSON.stringify(extra),
      ).toBe(false);
    }

    // The `worker_ref` description says what moved and what did not: Continuity
    // chooses nothing, and nothing verifies what ran.
    //
    // Asserted as what it now says, never as the absence of what it said: the
    // description carries its own dated note quoting the retired sentence, and
    // a lexical check cannot tell a claim from a quotation of one — the same
    // trap `docs/decisions/README.md`'s own audit note records walking into.
    const workerRef = (
      canonicalSchemas['event-run-step-completed.schema.json'] as {
        properties: {
          delegation_result: { properties: { worker_ref: { description: string } } };
        };
      }
    ).properties.delegation_result.properties.worker_ref.description;
    expect(workerRef).toContain('Continuity chooses no agent, no vendor and no model');
    expect(workerRef).toContain('nothing verifies what ran');
  });

  /**
   * The explanation's own move, and the vestige it disposes of (ADR-0034 D-O).
   * Nothing ever emitted `prior_run_id`: it was an undescribed Stage-0 optional
   * that almost meant the same thing as the field this increment needs, and
   * leaving two of those is what this repository refuses.
   */
  it('replaces the never-emitted prior_run_id with a described resumes_run_id', () => {
    const explanation = canonicalSchemas['run-explanation.schema.json'] as {
      properties: Record<string, Record<string, unknown>>;
    };
    expect(explanation.properties['prior_run_id']).toBeUndefined();
    expect(explanation.properties['resumes_run_id']).toMatchObject({ type: 'string' });
    expect(typeof explanation.properties['resumes_run_id']?.['description']).toBe('string');

    // Its two never-emitted neighbours are **observed and not touched**
    // (ADR-0034 D-A cut 14): they were already false before this increment, and
    // correcting them is a separate act the contract's own "avoid opportunistic
    // refactors" rule keeps out of this one.
    const step = (
      explanation.properties['steps'] as { items: { properties: Record<string, unknown> } }
    ).items.properties;
    expect(step['retry']).toBeDefined();
    expect(step['replayed_from']).toBeDefined();
    const execution = step['execution'] as { properties: Record<string, unknown> };
    expect(execution.properties['escalated']).toBeDefined();
  });

  it('validates the acceptance of a consumer-owned Brief, and refuses a product one', () => {
    const accepted = {
      ...envelopeFor('0.5.0'),
      type: 'brief.accepted',
      data: {
        brief_id: 'project.fix-the-level1-suite',
        version: '1.0.0',
        provenance: 'project',
        brief_digest: `sha256:${'9'.repeat(64)}`,
        bytes: 412,
        decision_id: 'dec-0123456789ab',
        accepted_at: '2026-07-27T10:00:00.000Z',
      },
    };
    expect(validateRecord('event-envelope.schema.json', accepted)).toEqual({ valid: true });
    // The Brief's own text has no field here: the digest is what binds it, and
    // free text a worker was given never becomes product truth.
    expect(
      validateRecord('event-envelope.schema.json', {
        ...accepted,
        data: { ...accepted.data, text: '# do the thing' },
      }).valid,
    ).toBe(false);
    expect(
      validateRecord('event-envelope.schema.json', {
        ...accepted,
        data: { ...accepted.data, provenance: 'product' },
      }).valid,
    ).toBe(false);
  });

  it('admits the Decision kind that authorises a Brief', () => {
    expect(
      validateRecord('decision.schema.json', {
        decision_id: 'dec-0123456789ab',
        kind: 'brief-acceptance',
        status: 'approved',
        target: { type: 'brief', id: 'project.fix-the-level1-suite@1.0.0' },
        basis: { id: 'human-review', version: '1.0.0' },
        scope: ['brief'],
        requested_by: 'human:fabio',
        requested_at: '2026-07-27T10:00:00.000Z',
        actor: 'human:fabio',
        decided_at: '2026-07-27T10:00:00.000Z',
        summary: 'Accept the consumer-owned Brief project.fix-the-level1-suite@1.0.0.',
        reason_code: 'reviewed-and-accepted',
      }),
    ).toEqual({ valid: true });
  });

  it('validates the acceptance of a consumer-owned Procedure definition', () => {
    const accepted = {
      ...envelopeFor('0.3.0'),
      type: 'procedure.accepted',
      data: {
        procedure_id: 'project.name-verifying-tests',
        version: '1.0.0',
        provenance: 'project',
        procedure_digest: `sha256:${'7'.repeat(64)}`,
        decision_id: 'dec-0123456789ab',
        accepted_at: '2026-07-24T10:00:00.000Z',
      },
    };
    expect(validateRecord('event-envelope.schema.json', accepted)).toEqual({ valid: true });
  });

  it('refuses an acceptance record claiming product provenance', () => {
    const accepted = {
      ...envelopeFor('0.3.0'),
      type: 'procedure.accepted',
      data: {
        procedure_id: 'official.name-verifying-tests',
        version: '1.0.0',
        provenance: 'product',
        procedure_digest: `sha256:${'7'.repeat(64)}`,
        decision_id: 'dec-0123456789ab',
        accepted_at: '2026-07-24T10:00:00.000Z',
      },
    };
    expect(validateRecord('event-envelope.schema.json', accepted).valid).toBe(false);
  });

  it('admits the Decision kind that authorises a Procedure definition', () => {
    const decision = {
      decision_id: 'dec-0123456789ab',
      kind: 'procedure-acceptance',
      status: 'approved',
      target: { type: 'procedure-definition', id: 'project.name-verifying-tests@1.0.0' },
      basis: { id: 'human-review', version: '1.0.0' },
      scope: ['procedure-definition'],
      requested_by: 'human:fabio',
      requested_at: '2026-07-24T10:00:00.000Z',
      actor: 'human:fabio',
      decided_at: '2026-07-24T10:00:00.000Z',
      summary: 'Accept the consumer-owned Procedure project.name-verifying-tests@1.0.0.',
      reason_code: 'reviewed-and-accepted',
    };
    expect(validateRecord('decision.schema.json', decision)).toEqual({ valid: true });
    // The two kinds already committed keep their meaning and their validity.
    expect(
      validateRecord('decision.schema.json', {
        ...decision,
        kind: 'profile-change',
        target: { type: 'project-profile', id: 'prof-0123456789ab' },
      }).valid,
    ).toBe(true);
  });

  it('validates a 0.2.0 envelope carrying an agent step', () => {
    const agentStep = {
      ...envelopeFor('0.2.0'),
      type: 'run.step.completed',
      data: {
        run_id: 'run-0123456789ab',
        case_id: 'case-0123456789ab',
        step_id: 'name-verifying-tests',
        step_index: 2,
        title: 'Name the assertions that bear on the intended outcome',
        executor: 'agent',
        status: 'passed',
        action: 'Answer one objective from the evidence the step was given.',
        started_at: '2026-07-21T10:00:00.000Z',
        duration_ms: 3,
        execution: {
          model_id: 'recorded.no-model-invoked',
          effort: 'low',
          selected_by: 'policy',
          justification: 'Quoting names out of a bounded report needs the cheapest model.',
          composed_context: {
            objective: 'Name the assertions that bear on this Case.',
            scope_area_ids: [],
            packs: [],
            included: [{ type: 'case-outcome', label: "The Case's intended outcome", bytes: 42 }],
            excluded: [{ label: "The project's source files", reason: 'Excluded by default.' }],
            est_tokens: 11,
            rationale: 'No Context Pack exists in this version.',
          },
        },
        agent_result: {
          answer_ref: 'cited-assertions',
          answer: { cited_assertions: ['orders outbox dispatches once'] },
          answer_evidence: {
            evidence_id: 'ev-0123456789ab',
            digest: `sha256:${'4'.repeat(64)}`,
            kind: 'agent-answer',
            bytes: 44,
            truncated: false,
            sanitized: false,
            availability: 'retained',
            retention_reason: 'required-by-completion-rule',
          },
        },
        effects: [
          {
            effect_id: 'eff-0123456789ab',
            type: 'none',
            summary: 'No effect: the Procedure declares no mutation.',
            reversible: true,
          },
        ],
      },
    };
    const validation = validateRecord('event-envelope.schema.json', agentStep);
    expect(validation, JSON.stringify(validation)).toEqual({ valid: true });
  });

  it('keeps the answer shape closed and prose-free', () => {
    const valid = (answer: unknown) => validateRecord('agent-answer.schema.json', answer).valid;
    expect(valid({ cited_assertions: [] })).toBe(true);
    expect(valid({ cited_assertions: ['one', 'two', 'three', 'four', 'five'] })).toBe(true);
    expect(valid({ cited_assertions: ['a', 'b', 'c', 'd', 'e', 'f'] })).toBe(false);
    expect(valid({ cited_assertions: ['one'], summary: 'and here is what I think' })).toBe(false);
  });

  const catalogEntry = {
    id: 'recorded.no-model-invoked',
    label: 'Recorded answer — no model was invoked',
    cost_relative: 0,
    supported_efforts: ['low'],
    capabilities: [],
  };
  const catalogFor = (schemaVersion: string, entry: Record<string, unknown> = catalogEntry) => ({
    schema_version: schemaVersion,
    catalog_id: 'official.model-catalog',
    version: '1.1.0',
    models: [entry],
  });

  it('model-catalog accepts every version it has written and refuses one it has not', () => {
    expect(validateRecord('model-catalog.schema.json', catalogFor('0.1.0')).valid).toBe(true);
    expect(validateRecord('model-catalog.schema.json', catalogFor('0.2.0')).valid).toBe(true);
    expect(validateRecord('model-catalog.schema.json', catalogFor('0.3.0')).valid).toBe(true);
    expect(validateRecord('model-catalog.schema.json', catalogFor('0.4.0')).valid).toBe(false);
  });

  it('retires capabilities as a required entry field without forbidding it on older data', () => {
    const entryWithoutCapabilities = Object.fromEntries(
      Object.entries(catalogEntry).filter(([key]) => key !== 'capabilities'),
    );
    expect(
      validateRecord('model-catalog.schema.json', catalogFor('0.3.0', entryWithoutCapabilities))
        .valid,
    ).toBe(true);
    // 0.1.0/0.2.0 catalogs that still carry `capabilities: []` (what every prior
    // catalog wrote) stay valid too — retiring the field never means forbidding it.
    expect(validateRecord('model-catalog.schema.json', catalogFor('0.1.0')).valid).toBe(true);
  });

  it('keeps offered presentation-only, defaulting to true by absence', () => {
    expect(
      validateRecord('model-catalog.schema.json', catalogFor('0.3.0', catalogEntry)).valid,
    ).toBe(true);
    expect(
      validateRecord(
        'model-catalog.schema.json',
        catalogFor('0.3.0', { ...catalogEntry, offered: false }),
      ).valid,
    ).toBe(true);
    expect(
      validateRecord(
        'model-catalog.schema.json',
        catalogFor('0.3.0', { ...catalogEntry, offered: 'no' }),
      ).valid,
    ).toBe(false);
  });

  it('binds the wire model id to the live channel and refuses an unknown channel', () => {
    const withChannel = (answeredVia: unknown) =>
      catalogFor('0.2.0', { ...catalogEntry, answered_via: answeredVia });
    const valid = (answeredVia: unknown) =>
      validateRecord('model-catalog.schema.json', withChannel(answeredVia)).valid;
    expect(valid({ channel: 'replay' })).toBe(true);
    expect(valid({ channel: 'agent-submission' })).toBe(true);
    expect(valid({ channel: 'anthropic-messages', wire_model_id: 'claude-haiku-4-5' })).toBe(true);
    // A live entry must state its wire id; a replay entry may not carry one;
    // a channel this product has never declared is refused, not inferred.
    expect(valid({ channel: 'anthropic-messages' })).toBe(false);
    expect(valid({ channel: 'replay', wire_model_id: 'claude-haiku-4-5' })).toBe(false);
    expect(valid({ channel: 'assumed' })).toBe(false);
  });

  const agentStep = (extra: Record<string, unknown> = {}) => ({
    step_id: 'name-verifying-tests',
    title: 'Name the assertions that bear on the intended outcome',
    executor: 'agent',
    objective:
      "Name the assertions in the declared test report that bear on this Case's intended outcome.",
    model: { catalog_id: 'external.agent-supplied', effort: 'low' },
    justification: 'Quoting names out of a bounded report needs the cheapest adequate answerer.',
    answer_ref: 'cited-assertions',
    evidence_ref: 'preceding-command-stdout',
    ...extra,
  });
  const procedureFor = (schemaVersion: string, extraAgentFields: Record<string, unknown> = {}) => ({
    schema_version: schemaVersion,
    procedure_id: 'official.name-verifying-tests',
    version: '1.1.0',
    title: 'Name the declared tests that stand behind the intended outcome',
    provenance: 'product',
    mutating: false,
    steps: [
      {
        step_id: 'run-declared-test',
        title: 'Run the declared test command',
        executor: 'command',
        command_ref: 'test',
      },
      agentStep(extraAgentFields),
    ],
  });

  it('procedure-definition accepts every version it has written and refuses a fifth', () => {
    for (const schemaVersion of ['0.1.0', '0.2.0', '0.3.0', '0.4.0']) {
      expect(
        validateRecord('procedure-definition.schema.json', procedureFor(schemaVersion)).valid,
        schemaVersion,
      ).toBe(true);
    }
    expect(validateRecord('procedure-definition.schema.json', procedureFor('0.5.0')).valid).toBe(
      false,
    );
  });

  it('admits a delegation step naming a worker and a Brief, and nothing else', () => {
    const withDelegation = (step: Record<string, unknown>) => ({
      schema_version: '0.4.0',
      procedure_id: 'project.delegate-then-verify',
      version: '1.0.0',
      title: 'Delegate the work, then verify it',
      provenance: 'project',
      mutating: false,
      steps: [step],
    });
    const step = {
      step_id: 'delegate',
      title: 'Delegate to the declared worker',
      executor: 'delegation',
      worker_ref: 'agent',
      brief_ref: { brief_id: 'project.fix-the-suite', version: '1.0.0' },
    };
    expect(validateRecord('procedure-definition.schema.json', withDelegation(step))).toEqual({
      valid: true,
    });
    // A delegation step names a worker and a Brief. It never names a model, an
    // agent, a vendor, or an isolation profile: Continuity chooses none of
    // those, so there is nowhere for one to be written (ADR-0025 D-A).
    for (const extra of [
      { model: { catalog_id: 'anthropic.claude-haiku-4-5', effort: 'low' } },
      { worker_profile: 'claude-code' },
      { isolation: 'microvm' },
      { objective: 'free text has nowhere to go' },
    ]) {
      expect(
        validateRecord('procedure-definition.schema.json', withDelegation({ ...step, ...extra }))
          .valid,
        JSON.stringify(extra),
      ).toBe(false);
    }
  });

  it('names a HEAD in either object format a repository may have been created with', () => {
    const run = (sourceRevision: unknown) => ({
      run_id: 'run-0123456789ab',
      case_id: 'case-0123456789ab',
      attempt: 1,
      procedure_id: 'official.verify-declared-test',
      procedure_version: '1.0.0',
      procedure_digest: `sha256:${'b'.repeat(64)}`,
      resolved_checks: [
        {
          check_id: 'official.declared-test-passes',
          version: '1.0.0',
          digest: `sha256:${'c'.repeat(64)}`,
        },
      ],
      execution: 'succeeded',
      verification: 'passed',
      source_revision: sourceRevision,
      started_at: '2026-07-27T10:00:00.000Z',
      started_by: 'fabio',
      decision_id: 'dec-0123456789ab',
      signal_id: 'sig-0123456789ab',
      trace_id: '0af7651916cd43dd8448eb211c80319c',
      correlation_id: 'corr-1',
      causation_id: 'corr-1',
    });
    // 40 hex under git's default sha1 object format; 64 under
    // `--object-format=sha256`. Gating on 40 alone made a Run in a plainly
    // existing sha256 repository unrecordable, which is the other half of
    // F1's defect — fixing the reader alone would have turned a wrong answer
    // into a refusal (ADR-0026 D-C).
    expect(
      validateRecord('run.schema.json', run({ head: 'a'.repeat(40), dirty: false })).valid,
    ).toBe(true);
    expect(
      validateRecord('run.schema.json', run({ head: 'a'.repeat(64), dirty: true })).valid,
    ).toBe(true);
    expect(validateRecord('run.schema.json', run({ untracked: true })).valid).toBe(true);
    // Still a shape check, not a free-text field: neither a truncated id nor a
    // length git never prints is a revision.
    for (const head of ['a'.repeat(7), 'a'.repeat(41), 'a'.repeat(63), 'A'.repeat(40)]) {
      expect(validateRecord('run.schema.json', run({ head, dirty: false })).valid, head).toBe(
        false,
      );
    }
  });

  it('records producer identity on evidence, optional and bounded to two values', () => {
    const reference = {
      evidence_id: 'ev-0123456789ab',
      digest: `sha256:${'3'.repeat(64)}`,
      kind: 'worker-stdout',
      bytes: 12,
      truncated: false,
      sanitized: false,
      availability: 'retained',
      retention_reason: 'explanation-context',
    };
    // Absent means `runner`: every reference written before delegation existed
    // is exactly this shape, and it stays valid.
    expect(validateRecord('evidence-reference.schema.json', reference).valid).toBe(true);
    expect(
      validateRecord('evidence-reference.schema.json', { ...reference, producer: 'worker' }).valid,
    ).toBe(true);
    expect(
      validateRecord('evidence-reference.schema.json', { ...reference, producer: 'runner' }).valid,
    ).toBe(true);
    expect(
      validateRecord('evidence-reference.schema.json', { ...reference, producer: 'the agent' })
        .valid,
    ).toBe(false);
  });

  it('keeps the advisory request optional, closed, and catalog-shaped', () => {
    const requested = { catalog_id: 'anthropic.claude-haiku-4-5', effort: 'low' };
    const valid = (extra: Record<string, unknown>) =>
      validateRecord('procedure-definition.schema.json', procedureFor('0.3.0', extra)).valid;
    expect(valid({ requested })).toBe(true);
    expect(valid({ requested: { catalog_id: 'anthropic.claude-haiku-4-5' } })).toBe(false);
    expect(valid({ requested: { ...requested, rationale: 'free text has nowhere to go' } })).toBe(
      false,
    );
  });

  const provenance = {
    submitted_by: 'agent:claude-code',
    reported_model_id: 'claude-fable-5',
    submitted_at: '2026-07-23T10:00:00.000Z',
  };
  const recordedAnswersFor = (schemaVersion: string, extra: Record<string, unknown> = {}) => ({
    schema_version: schemaVersion,
    answers: { 'Name the assertions.': { cited_assertions: ['a named assertion passes'] } },
    ...extra,
  });

  it('recorded-answers accepts both its versions and refuses one it has never written', () => {
    expect(validateRecord('recorded-answers.schema.json', recordedAnswersFor('0.1.0')).valid).toBe(
      true,
    );
    expect(validateRecord('recorded-answers.schema.json', recordedAnswersFor('0.2.0')).valid).toBe(
      true,
    );
    expect(validateRecord('recorded-answers.schema.json', recordedAnswersFor('0.3.0')).valid).toBe(
      false,
    );
  });

  it('a submission is Case-bound and carries provenance, or the file is refused', () => {
    const answer = { cited_assertions: ['a named assertion passes'] };
    const valid = (submissions: unknown) =>
      validateRecord('recorded-answers.schema.json', recordedAnswersFor('0.2.0', { submissions }))
        .valid;
    expect(valid({ 'case-0123456789ab': { 'Name the assertions.': { answer, provenance } } })).toBe(
      true,
    );
    // Provenance is required on every submission; the key must be a Case id.
    expect(valid({ 'case-0123456789ab': { 'Name the assertions.': { answer } } })).toBe(false);
    expect(valid({ 'not a case id': { 'Name the assertions.': { answer, provenance } } })).toBe(
      false,
    );
  });

  it('step-execution records provenance and the advisory request, and nothing more', () => {
    const execution = {
      model_id: 'external.agent-supplied',
      effort: 'low',
      selected_by: 'policy',
      justification: 'The channel is declared in the versioned Procedure.',
      composed_context: {
        objective: 'Name the assertions that bear on this Case.',
        scope_area_ids: [],
        packs: [],
        included: [{ type: 'case-outcome', label: "The Case's intended outcome", bytes: 42 }],
        excluded: [{ label: "The project's source files", reason: 'Excluded by default.' }],
        est_tokens: 11,
        rationale: 'No Context Pack exists in this version.',
      },
      provenance,
      requested: { catalog_id: 'anthropic.claude-haiku-4-5', effort: 'low' },
    };
    expect(validateRecord('step-execution.schema.json', execution).valid).toBe(true);
    // Actual token usage is operational telemetry: it has no field here, so it
    // cannot become product truth.
    expect(
      validateRecord('step-execution.schema.json', {
        ...execution,
        usage: { input_tokens: 1, output_tokens: 1 },
      }).valid,
    ).toBe(false);
    expect(
      validateRecord('step-execution.schema.json', {
        ...execution,
        provenance: { ...provenance, prompt: 'a prompt has nowhere to go' },
      }).valid,
    ).toBe(false);
  });

  /**
   * `catalog_version` is a pure additive widening (increment 9): every
   * execution recorded before this field existed is exactly the fixture
   * above, missing the field entirely, and it must keep validating and
   * keep being treated as absent rather than as "version unknown" — never
   * refused, never defaulted.
   */
  it('accepts catalog_version as an additive optional snapshot, absent on every pre-increment-9 record', () => {
    const execution = {
      model_id: 'external.agent-supplied',
      effort: 'low',
      selected_by: 'policy',
      justification: 'The channel is declared in the versioned Procedure.',
      composed_context: {
        objective: 'Name the assertions that bear on this Case.',
        scope_area_ids: [],
        packs: [],
        included: [{ type: 'case-outcome', label: "The Case's intended outcome", bytes: 42 }],
        excluded: [{ label: "The project's source files", reason: 'Excluded by default.' }],
        est_tokens: 11,
        rationale: 'No Context Pack exists in this version.',
      },
    };
    // A record with no catalog_version at all — every execution recorded
    // before this increment — still validates.
    expect(validateRecord('step-execution.schema.json', execution).valid).toBe(true);
    // A record naming the version that resolved it also validates.
    expect(
      validateRecord('step-execution.schema.json', { ...execution, catalog_version: '1.2.0' })
        .valid,
    ).toBe(true);
    // Not a free-form string: it must still be a semantic version.
    expect(
      validateRecord('step-execution.schema.json', { ...execution, catalog_version: 'latest' })
        .valid,
    ).toBe(false);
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
      acceptance: 'proposed',
      lifecycle: 'open',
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

/**
 * The Procedure a Case's first Run is meant to use (ADR-0060 D-B).
 *
 * One optional object, on the **proposal** a person authors and on the **Case**
 * opening copies it into. Both sub-fields are required when the object is
 * present, and the two `$ref`s are the ones
 * `completion_conditions[].checks[]` already uses — a product that already has
 * one way to name a definition by id and version does not acquire a second.
 *
 * **There is no digest field and there never will be** (D-B): a digest would
 * make this a pin, and the pin already exists on the Decision that accepted the
 * Procedure. Two pins are two authorities that can disagree, so the negative
 * below is a contract assertion rather than a tidy-up.
 */
describe('the Procedure a Case’s first Run is meant to use', () => {
  const condition = {
    condition_id: 'declared-test',
    statement: 'the declared test passes',
    checks: [
      {
        check_id: 'official.declared-test-passes',
        version: '1.0.0',
        params: { test_name: 'orders outbox dispatches once' },
      },
    ],
  };

  const proposal = {
    title: 'Increment 37 is complete',
    intended_outcome: 'A Case proposal may name the Procedure its first Run uses',
    completion_conditions: [condition],
  };

  const caseRecord = {
    case_id: 'case-0123456789ab',
    title: 'Increment 37 is complete',
    intended_outcome: 'A Case proposal may name the Procedure its first Run uses',
    acceptance: 'proposed',
    lifecycle: 'open',
    signal_ids: ['sig-0123456789ab'],
    completion_conditions: [condition],
    created_at: '2026-07-21T10:00:00.000Z',
    created_by: 'human:fabio',
  };

  const named = { procedure_id: 'project.increment-is-complete', version: '1.2.0' };

  const subjects: readonly [string, Record<string, unknown>][] = [
    ['case-proposal.schema.json', proposal],
    ['case.schema.json', caseRecord],
  ];

  it('is optional, and its absence is what every existing record says', () => {
    for (const [schema, document] of subjects) {
      expect(validateRecord(schema, document).valid, schema).toBe(true);
    }
  });

  it('accepts an intention naming a definition by id and version', () => {
    for (const [schema, document] of subjects) {
      expect(validateRecord(schema, { ...document, intended_procedure: named }).valid, schema).toBe(
        true,
      );
    }
  });

  it('refuses half an intention, on either sub-field', () => {
    for (const [schema, document] of subjects) {
      for (const half of [{ procedure_id: named.procedure_id }, { version: named.version }]) {
        expect(
          validateRecord(schema, { ...document, intended_procedure: half }).valid,
          `${schema} ${JSON.stringify(half)}`,
        ).toBe(false);
      }
    }
  });

  it('refuses a digest beside it, because a second pin is a second authority', () => {
    for (const [schema, document] of subjects) {
      expect(
        validateRecord(schema, {
          ...document,
          intended_procedure: { ...named, digest: `sha256:${'0'.repeat(64)}` },
        }).valid,
        schema,
      ).toBe(false);
    }
  });

  it('refuses an id or a version the rest of the product would refuse', () => {
    for (const [schema, document] of subjects) {
      for (const malformed of [
        { ...named, procedure_id: 'Project.Increment' },
        { ...named, version: '1.2' },
        { ...named, version: 'latest' },
      ]) {
        expect(
          validateRecord(schema, { ...document, intended_procedure: malformed }).valid,
          `${schema} ${JSON.stringify(malformed)}`,
        ).toBe(false);
      }
    }
  });

  /**
   * The envelope moves because a version-ranged branch reaches the change
   * (ADR-0060 D-I): `envelope_case_opened` refs `event-case-opened`, which refs
   * `case.schema.json`, so the admissible content of a version-ranged shape
   * changed and the rule fires.
   *
   * **What the move buys, stated exactly, because it is easy to overstate.** A
   * purely additive change **widens** the current shape's range rather than
   * freezing it (ADR-0025, in the envelope's own description), so the branch
   * simply admits one more version and the validator does not fence the new
   * field behind it: an intention validates at `0.12.0` too, and a record
   * written before this increment stays valid and stays exactly what it was.
   * The version is what a **newly written** event declares, and the enum is the
   * record of which vocabularies have shipped. Nothing froze, `case-through-0-3`
   * is untouched, and no ledger is converted — which is the whole point of
   * choosing additive over frozen, and is why this assertion says "admits" and
   * never "refuses at the older version".
   */
  it('is reachable from case.opened, which is why the envelope moves', () => {
    const opened = (schemaVersion: string, record: Record<string, unknown>) => ({
      schema_version: schemaVersion,
      seq: 1,
      event_id: 'evt-0123456789ab',
      at: '2026-07-21T10:00:00.000Z',
      actor: 'human:fabio',
      correlation_id: 'corr-1',
      causation_id: 'corr-1',
      trace_id: '0af7651916cd43dd8448eb211c80319c',
      type: 'case.opened',
      data: { case: record },
    });

    const envelope = canonicalSchemas['event-envelope.schema.json'] as {
      $defs: Record<string, Record<string, unknown>>;
    };
    expect(
      (envelope.$defs['envelope_case_opened']?.['properties'] as Record<string, unknown>)?.[
        'schema_version'
      ],
    ).toMatchObject({ enum: expect.arrayContaining([CURRENT_EVENT_SCHEMA_VERSION]) });

    // Every earlier version stays valid, with and without the new object.
    for (const version of ['0.4.0', '0.12.0', CURRENT_EVENT_SCHEMA_VERSION]) {
      expect(
        validateRecord('event-envelope.schema.json', opened(version, caseRecord)).valid,
        version,
      ).toBe(true);
      expect(
        validateRecord(
          'event-envelope.schema.json',
          opened(version, { ...caseRecord, intended_procedure: named }),
        ).valid,
        version,
      ).toBe(true);
    }

    // The first-epoch shape is frozen and does not reach it: `case.opened` at
    // 0.1.0–0.3.0 carries `event-case-opened-through-0-3`, and nothing in this
    // increment touched it.
    expect(
      validateRecord(
        'event-envelope.schema.json',
        opened('0.3.0', { ...caseRecord, intended_procedure: named }),
      ).valid,
    ).toBe(false);
  });
});
