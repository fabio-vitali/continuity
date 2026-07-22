import { mkdir, open, readFile, stat, truncate } from 'node:fs/promises';
import { dirname } from 'node:path';

import type { DomainEvent, PendingEvent } from '@continuity/contracts/runtime';
import {
  CURRENT_EVENT_SCHEMA_VERSION,
  decodeEvent,
  encodeEvent,
} from '@continuity/contracts/runtime';
import { PersistenceError, type Clock, type IdGenerator, type LedgerPort } from '@continuity/core';

const NEWLINE = 0x0a;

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
  /** Bytes up to and including the last complete line. */
  readonly validBytes: number;
  readonly truncatedTailBytes: number;
}

/**
 * The append-only ledger: one accepted event per line, `seq` assigned here and
 * monotonic, every event schema-validated before it is written.
 *
 * Atomicity is per accepted transition, not per CLI invocation. A `run start`
 * spans several transitions, and `run.started` has to be durable before the Run
 * executes — otherwise a process that dies mid-Run leaves nothing to detect,
 * and the interruption rule could not hold. Within one transition the events
 * are serialized into a single buffer and written with one append plus `fsync`,
 * so a transition can never be partially applied.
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

    const buffer = Buffer.from(
      `${encoded.map((record) => JSON.stringify(record)).join('\n')}\n`,
      'utf8',
    );

    try {
      await mkdir(dirname(this.#file), { recursive: true });
      const size = await this.#size();
      if (size > this.#validBytes) {
        // A crash-truncated tail is dropped here rather than repaired: the
        // partial line was never an accepted event.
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
        return { events: [], validBytes: 0, truncatedTailBytes: 0 };
      }
      throw new PersistenceError(
        `The ledger could not be read. ${(error as Error).message}`,
        error,
      );
    }

    const events: DomainEvent[] = [];
    let offset = 0;
    let truncatedTailBytes = 0;

    while (offset < content.length) {
      const newline = content.indexOf(NEWLINE, offset);
      if (newline === -1) {
        // No terminating newline: the process that wrote this line died before
        // finishing it. It is ignored with a warning and truncated on the next
        // append. An invalid line anywhere else is fatal.
        truncatedTailBytes = content.length - offset;
        this.#warn(
          `Ignoring ${truncatedTailBytes} bytes of an incomplete final ledger line: a previous ` +
            'write did not finish. It will be truncated on the next append.',
        );
        break;
      }
      const line = content.subarray(offset, newline).toString('utf8');
      offset = newline + 1;
      if (line.trim() === '') continue;

      let parsed: unknown;
      try {
        parsed = JSON.parse(line);
      } catch (error) {
        throw this.#corrupt(events.length + 1, (error as Error).message);
      }
      let event: DomainEvent;
      try {
        event = decodeEvent(parsed);
      } catch (error) {
        throw this.#corrupt(events.length + 1, (error as Error).message);
      }
      if (event.seq !== events.length + 1) {
        throw this.#corrupt(
          events.length + 1,
          `expected seq ${events.length + 1} but found ${event.seq}`,
        );
      }
      events.push(event);
    }

    this.#validBytes = offset;
    this.#nextSeq = events.length + 1;
    this.#replayed = true;
    return { events, validBytes: offset, truncatedTailBytes };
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
