import type { SignalRecord } from '@continuity/contracts/runtime';
import { assertRecord, canonicalJson, SchemaValidationError } from '@continuity/contracts/runtime';

import { captureSignal } from '../engine.js';
import { UsageError } from '../errors.js';
import type { ApplicationPorts } from '../ports.js';
import { requireAcceptedProfile, withWriteSession, type CommandEnvelope } from './context.js';

/** The CloudEvents 1.0-compatible fields Continuity reads from a submitted envelope. */
interface SignalEnvelopeShape {
  readonly id: string;
  readonly source: string;
  readonly type: string;
  readonly time: string;
  readonly subject: string;
  readonly traceparent: string;
  readonly correlationid: string;
  readonly causationid: string;
  readonly data: {
    readonly summary: string;
    readonly fingerprint: string;
    readonly mutation_authority: false;
    readonly evidence_refs: string[];
  };
}

export type SubmitSignalResult =
  | { readonly outcome: 'accepted'; readonly signal: SignalRecord }
  | {
      readonly outcome: 'deduplicated';
      readonly fingerprint: string;
      readonly duplicateOfSignalId: string;
    };

/**
 * `continuity signal submit` — the Signal Gateway, as a validated entry point
 * and nothing more. Ingress is CLI-only in this version: there is no adapter,
 * no spool, and no source that could confer authority.
 */
export async function submitSignal(
  ports: ApplicationPorts,
  envelope: CommandEnvelope,
  input: { readonly envelope: unknown },
): Promise<SubmitSignalResult> {
  await requireAcceptedProfile(ports);

  let submitted: SignalEnvelopeShape;
  try {
    submitted = assertRecord<SignalEnvelopeShape>('signal.schema.json', input.envelope);
  } catch (error) {
    if (error instanceof SchemaValidationError) {
      throw new UsageError(`The submitted Signal envelope is invalid. ${error.message}`, 'other');
    }
    throw error;
  }

  const envelopeDigest = ports.digest.sha256(canonicalJson(input.envelope));

  return withWriteSession(
    ports,
    envelope,
    'continuity.signal.submit',
    { parentTraceparent: submitted.traceparent },
    async (session) => {
      const duplicateOf = session.state.signalIdByFingerprint.get(submitted.data.fingerprint);

      const record: SignalRecord = {
        signalId: duplicateOf ?? ports.ids.next('signal'),
        envelopeId: submitted.id,
        envelopeDigest,
        type: submitted.type,
        source: submitted.source,
        subject: submitted.subject,
        summary: submitted.data.summary,
        fingerprint: submitted.data.fingerprint,
        mutationAuthority: false,
        receivedAt: session.context.at,
        correlationId: submitted.correlationid,
        causationId: submitted.causationid,
        traceId: session.context.traceId,
        evidenceRefs: submitted.data.evidence_refs,
      };

      await session.apply(captureSignal(session.state, session.context, { signal: record }));

      if (duplicateOf) {
        return {
          outcome: 'deduplicated',
          fingerprint: record.fingerprint,
          duplicateOfSignalId: duplicateOf,
        };
      }
      session.span.setAttributes({ 'continuity.signal.id': record.signalId });
      return { outcome: 'accepted', signal: record };
    },
  );
}
