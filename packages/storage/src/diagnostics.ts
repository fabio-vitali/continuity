import { mkdir, readdir, readFile, appendFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Clock, DiagnosticsStorePort, DiagnosticsSummary } from '@continuity/core';

export interface RetainedSpanRecord {
  readonly name: string;
  readonly trace_id: string;
  readonly span_id: string;
  readonly started_at: string;
  readonly ended_at: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly expires_at: string;
}

export interface FileDiagnosticsStoreOptions {
  readonly dir: string;
  readonly clock: Clock;
  /** How long retained diagnostic material lives. Default 24 hours. */
  readonly retentionMs?: number;
  readonly fileName?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Local diagnostic capture. It exists only under `--capture diagnostic`, it is
 * git-ignored, and every record carries an explicit expiry that `inspect`
 * reports. Nothing here is required truth: retention or its failure can never
 * change a Run outcome, which is why every write is best-effort.
 */
export class FileDiagnosticsStore implements DiagnosticsStorePort {
  readonly #dir: string;
  readonly #clock: Clock;
  readonly #retentionMs: number;
  readonly #fileName: string;

  constructor(options: FileDiagnosticsStoreOptions) {
    this.#dir = options.dir;
    this.#clock = options.clock;
    this.#retentionMs = options.retentionMs ?? DAY_MS;
    this.#fileName = options.fileName ?? 'spans.jsonl';
  }

  expiryFor(startedAt: string): string {
    return new Date(Date.parse(startedAt) + this.#retentionMs).toISOString();
  }

  async record(span: Omit<RetainedSpanRecord, 'expires_at'>): Promise<void> {
    try {
      await mkdir(this.#dir, { recursive: true });
      const record: RetainedSpanRecord = { ...span, expires_at: this.expiryFor(span.started_at) };
      await appendFile(join(this.#dir, this.#fileName), `${JSON.stringify(record)}\n`, 'utf8');
    } catch {
      // Optional telemetry never fails a command.
    }
  }

  async summarize(runId: string): Promise<DiagnosticsSummary> {
    let files: string[];
    try {
      files = (await readdir(this.#dir)).filter((name) => name.endsWith('.jsonl'));
    } catch {
      return { retainedSpanCount: 0, expiresAt: null };
    }

    const now = Date.parse(this.#clock.now());
    let count = 0;
    let earliestExpiry: number | null = null;

    for (const file of files) {
      let content: string;
      try {
        content = await readFile(join(this.#dir, file), 'utf8');
      } catch {
        continue;
      }
      for (const line of content.split('\n')) {
        if (line.trim() === '') continue;
        let record: RetainedSpanRecord;
        try {
          record = JSON.parse(line) as RetainedSpanRecord;
        } catch {
          continue;
        }
        const expiry = Date.parse(record.expires_at);
        // Expired material is reported as gone even before it is swept.
        if (Number.isNaN(expiry) || expiry <= now) continue;
        if (record.attributes['continuity.run.id'] !== runId) continue;
        count += 1;
        earliestExpiry = earliestExpiry === null ? expiry : Math.min(earliestExpiry, expiry);
      }
    }

    return {
      retainedSpanCount: count,
      expiresAt: earliestExpiry === null ? null : new Date(earliestExpiry).toISOString(),
    };
  }
}

/** Used when capture is `minimal` or `standard`: nothing is retained, so nothing is reported. */
export class NoDiagnosticsStore implements DiagnosticsStorePort {
  async summarize(): Promise<DiagnosticsSummary> {
    return { retainedSpanCount: 0, expiresAt: null };
  }
}
