import { mkdir, open, readFile, stat, truncate } from 'node:fs/promises';
import { dirname } from 'node:path';

import type { DomainEvent, EventEnvelopeJson, PendingEvent } from '@continuity/contracts/runtime';
import {
  CURRENT_EVENT_SCHEMA_VERSION,
  decodeEvent,
  encodeEvent,
} from '@continuity/contracts/runtime';
import {
  PersistenceError,
  type Clock,
  type IdGenerator,
  type LedgerPort,
  type LedgerReplay,
} from '@continuity/core';

const NEWLINE = 0x0a;

/**
 * The ledger file format this runtime reads and writes. Format 1 — the first
 * epoch, one event per line with no header — is deliberately not readable
 * here: the conversion tool (`tools/convert-ledger/`) owns the only
 * first-format parser, and a first-format file is refused by name rather than
 * misreported as corruption. The seam is recorded in ADR-0024.
 */
export const LEDGER_FORMAT = 2;

/**
 * A converted file's header names its provenance: the SHA-256 of the final
 * first-epoch revision's exact bytes and its event count. Written once, at
 * conversion, by the tool — it is the seam's record, not a per-event or
 * per-append integrity field. A new ledger's header has no provenance.
 */
export interface LedgerConversionProvenance {
  readonly digest: string;
  readonly events: number;
}

const SHA256_DIGEST = /^sha256:[0-9a-f]{64}$/;

/** The format header line, without its terminating newline. */
export function ledgerHeaderLine(convertedFrom?: LedgerConversionProvenance): string {
  return convertedFrom === undefined
    ? JSON.stringify({ ledger_format: LEDGER_FORMAT })
    : JSON.stringify({
        ledger_format: LEDGER_FORMAT,
        converted_from: { digest: convertedFrom.digest, events: convertedFrom.events },
      });
}

/** One transition — the complete list of envelopes one append accepted — as a line. */
export function ledgerTransitionLine(records: readonly EventEnvelopeJson[]): string {
  return JSON.stringify(records);
}

/**
 * Parse and validate a format header line. Returns the provenance if the
 * header carries one. Throws a plain Error naming what is wrong; callers wrap
 * it into their own refusal.
 */
export function parseLedgerHeader(line: unknown): LedgerConversionProvenance | undefined {
  if (typeof line !== 'object' || line === null || Array.isArray(line)) {
    throw new Error('the format header must be a JSON object');
  }
  const header = line as Record<string, unknown>;
  if (header['ledger_format'] !== LEDGER_FORMAT) {
    throw new Error(
      `the format header names ledger_format ${JSON.stringify(header['ledger_format'])}, ` +
        `but this runtime reads only format ${LEDGER_FORMAT}`,
    );
  }
  const keys = Object.keys(header).filter((key) => key !== 'ledger_format');
  if (keys.length === 0) return undefined;
  if (keys.length !== 1 || keys[0] !== 'converted_from') {
    throw new Error(`the format header carries unknown keys: ${keys.join(', ')}`);
  }
  const provenance = header['converted_from'];
  if (typeof provenance !== 'object' || provenance === null || Array.isArray(provenance)) {
    throw new Error('converted_from must be an object');
  }
  const { digest, events, ...rest } = provenance as Record<string, unknown>;
  if (Object.keys(rest).length > 0) {
    throw new Error(`converted_from carries unknown keys: ${Object.keys(rest).join(', ')}`);
  }
  if (typeof digest !== 'string' || !SHA256_DIGEST.test(digest)) {
    throw new Error('converted_from.digest must be a sha256:<hex> digest');
  }
  if (typeof events !== 'number' || !Number.isInteger(events) || events < 1) {
    throw new Error('converted_from.events must be a positive integer');
  }
  return { digest, events };
}

/** Whether a parsed first line is a first-epoch event rather than a header. */
function looksLikeFirstEpochEvent(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'type' in value &&
    'seq' in value
  );
}

/** A recovered truncated tail is reported only when the caller asked to hear about it. */
function noop(): void {
  return;
}

export interface JsonlLedgerOptions {
  readonly file: string;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  /** Where a recovered crash-truncated tail is reported. */
  readonly warn?: (message: string) => void;
}

interface ReplayResult {
  readonly events: DomainEvent[];
  /** Transition lines read: the header is not one, and a torn tail is not one. */
  readonly transitionCount: number;
  /** Bytes up to and including the last complete line. */
  readonly validBytes: number;
  readonly truncatedTailBytes: number;
}

/**
 * The append-only ledger. The persisted unit is the transition: the file's
 * first line is a format header, and every subsequent line carries the
 * complete list of envelopes one `append()` call accepted — each envelope
 * whole, with its own `seq`, `event_id`, and `at`. Every event is
 * schema-validated before it is written.
 *
 * Atomicity is per accepted transition, by construction: one transition is one
 * line, written with one append plus `fsync`, and recovery drops only an
 * incomplete final line — which is a whole transition, so tail truncation can
 * never half-apply one. An invalid line anywhere else is fatal. What this does
 * not claim: the tail is not durable between owner commits — a torn write
 * still loses the transition it tore; it can no longer half-keep it.
 */
export class JsonlLedger implements LedgerPort {
  readonly #file: string;
  readonly #clock: Clock;
  readonly #ids: IdGenerator;
  readonly #warn: (message: string) => void;
  #validBytes = 0;
  #nextSeq = 1;
  #replayed = false;

  constructor(options: JsonlLedgerOptions) {
    this.#file = options.file;
    this.#clock = options.clock;
    this.#ids = options.ids;
    this.#warn = options.warn ?? noop;
  }

  async read(): Promise<DomainEvent[]> {
    const result = await this.#replay();
    return result.events;
  }

  async replay(): Promise<LedgerReplay> {
    const result = await this.#replay();
    return { events: result.events, transitionCount: result.transitionCount };
  }

  async append(events: readonly PendingEvent[]): Promise<DomainEvent[]> {
    if (events.length === 0) return [];
    if (!this.#replayed) await this.#replay();

    const at = this.#clock.now();
    let encoded;
    try {
      // Validation happens before anything touches the disk: an event that does
      // not satisfy its schema fails the transition closed rather than being
      // written and discovered later.
      encoded = events.map((event, index) =>
        encodeEvent({
          ...event,
          schemaVersion: CURRENT_EVENT_SCHEMA_VERSION,
          seq: this.#nextSeq + index,
          eventId: this.#ids.next('event'),
          at,
        }),
      );
    } catch (error) {
      throw new PersistenceError(
        `An accepted transition produced an event that does not satisfy its schema, so it was ` +
          `not persisted and no state changed. ${(error as Error).message}`,
        error,
      );
    }

    // A fresh ledger begins with the format header; it and the first
    // transition are one buffer, one append, one fsync.
    const lines =
      this.#validBytes === 0
        ? `${ledgerHeaderLine()}\n${ledgerTransitionLine(encoded)}\n`
        : `${ledgerTransitionLine(encoded)}\n`;
    const buffer = Buffer.from(lines, 'utf8');

    try {
      await mkdir(dirname(this.#file), { recursive: true });
      const size = await this.#size();
      if (size > this.#validBytes) {
        // A crash-truncated tail is dropped here rather than repaired: the
        // partial line was never an accepted transition.
        await truncate(this.#file, this.#validBytes);
      }
      const handle = await open(this.#file, 'a');
      try {
        await handle.write(buffer);
        await handle.sync();
      } finally {
        await handle.close();
      }
    } catch (error) {
      if (error instanceof PersistenceError) throw error;
      throw new PersistenceError(
        `The ledger could not be written, so the transition was refused and no state changed. ` +
          `${(error as Error).message}`,
        error,
      );
    }

    this.#validBytes += buffer.byteLength;
    this.#nextSeq += encoded.length;
    return encoded.map((record) => decodeEvent(record));
  }

  async #size(): Promise<number> {
    try {
      return (await stat(this.#file)).size;
    } catch {
      return 0;
    }
  }

  async #replay(): Promise<ReplayResult> {
    let content: Buffer;
    try {
      content = await readFile(this.#file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        this.#validBytes = 0;
        this.#nextSeq = 1;
        this.#replayed = true;
        return { events: [], transitionCount: 0, validBytes: 0, truncatedTailBytes: 0 };
      }
      throw new PersistenceError(
        `The ledger could not be read. ${(error as Error).message}`,
        error,
      );
    }

    const events: DomainEvent[] = [];
    let transitionCount = 0;
    let offset = 0;
    let line = 0;
    let sawHeader = false;
    let truncatedTailBytes = 0;

    while (offset < content.length) {
      const newline = content.indexOf(NEWLINE, offset);
      if (newline === -1) {
        // No terminating newline: the process that wrote this line died before
        // finishing it. The incomplete line is a whole transition (or, on a
        // torn first write, the header), so nothing half-applied survives. It
        // is ignored with a warning and truncated on the next append. An
        // invalid line anywhere else is fatal.
        truncatedTailBytes = content.length - offset;
        this.#warn(
          `Ignoring ${truncatedTailBytes} bytes of an incomplete final ledger line: a previous ` +
            'write did not finish. It will be truncated on the next append.',
        );
        break;
      }
      const text = content.subarray(offset, newline).toString('utf8');
      offset = newline + 1;
      line += 1;
      if (text.trim() === '') continue;

      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch (error) {
        throw this.#corrupt(line, (error as Error).message);
      }

      if (!sawHeader) {
        if (looksLikeFirstEpochEvent(parsed)) {
          throw new PersistenceError(
            'This ledger file is in the first-epoch format: one event per line, with no format ' +
              `header. This runtime reads only format ${LEDGER_FORMAT} (a header line, then one ` +
              'transition per line). Convert the file once with the conversion tool ' +
              '(tools/convert-ledger); the seam and its guarantees are recorded in ADR-0024. ' +
              'The first-epoch bytes are preserved by the conversion and remain in version control.',
          );
        }
        try {
          parseLedgerHeader(parsed);
        } catch (error) {
          throw this.#corrupt(line, (error as Error).message);
        }
        sawHeader = true;
        this.#validBytes = offset;
        continue;
      }

      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw this.#corrupt(
          line,
          'a format-2 line must carry one transition: a non-empty JSON array of events',
        );
      }
      for (const record of parsed) {
        let event: DomainEvent;
        try {
          event = decodeEvent(record);
        } catch (error) {
          throw this.#corrupt(line, (error as Error).message);
        }
        if (event.seq !== events.length + 1) {
          throw this.#corrupt(line, `expected seq ${events.length + 1} but found ${event.seq}`);
        }
        events.push(event);
      }
      transitionCount += 1;
      this.#validBytes = offset;
    }

    if (!sawHeader) this.#validBytes = 0;
    this.#nextSeq = events.length + 1;
    this.#replayed = true;
    return { events, transitionCount, validBytes: this.#validBytes, truncatedTailBytes };
  }

  #corrupt(line: number, detail: string): PersistenceError {
    return new PersistenceError(
      `The ledger is corrupt at line ${line}: ${detail}. Continuity fails closed rather than ` +
        'repairing accepted history; restore the file from version control.',
      undefined,
      { line: String(line) },
    );
  }
}
