import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { canonicalJson, encodeEvent, type EventEnvelopeJson } from '@continuity/contracts/runtime';
import { createIdGenerator, FixedClock, JsonlLedger, parseLedgerHeader } from '@continuity/storage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  ConversionRefusal,
  convertLedger,
  convertLedgerFile,
  parseFirstEpochLedger,
} from './convert-ledger.js';

/**
 * The conversion tool's hermetic proofs: equivalence, the header, and the
 * refusals. The tool owns the only first-epoch parser, so the first-epoch
 * fixtures here are constructed by hand — one bare envelope per line — the
 * way the first epoch actually wrote them.
 */

function envelope(seq: number, fingerprint: string): EventEnvelopeJson {
  return encodeEvent({
    type: 'signal.deduplicated',
    data: {
      fingerprint,
      duplicateOfSignalId: 'sig-0123456789ab',
      envelopeId: 'SIG-1045',
      envelopeDigest: `sha256:${'a'.repeat(64)}`,
      receivedAt: '2026-07-22T09:00:00.000Z',
    },
    actor: 'human:fabio',
    correlationId: 'corr-1',
    causationId: 'corr-1',
    traceId: '0af7651916cd43dd8448eb211c80319c',
    schemaVersion: '0.3.0',
    seq,
    eventId: `evt-${String(seq).padStart(12, '0')}`,
    at: '2026-07-22T09:00:00.000Z',
  });
}

function firstEpochBytes(envelopes: readonly EventEnvelopeJson[]): Buffer {
  return Buffer.from(`${envelopes.map((event) => JSON.stringify(event)).join('\n')}\n`, 'utf8');
}

const THREE = [envelope(1, 'one'), envelope(2, 'two'), envelope(3, 'three')];

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'continuity-convert-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('the conversion: container, never content', () => {
  it('converts one historical event per transition, value-identical', () => {
    const input = firstEpochBytes(THREE);
    const { output } = convertLedger(input);

    const lines = output.toString('utf8').trimEnd().split('\n');
    expect(lines).toHaveLength(4);
    // One transition line per historical event: the first format recorded no
    // transition boundaries, and the conversion invents none.
    for (const [index, line] of lines.slice(1).entries()) {
      const transition = JSON.parse(line) as unknown[];
      expect(transition).toHaveLength(1);
      expect(canonicalJson(transition[0])).toBe(canonicalJson(THREE[index]));
    }
  });

  it('writes a header naming the digest and event count of the exact input bytes', () => {
    const input = firstEpochBytes(THREE);
    const { output, parse } = convertLedger(input);

    const header = parseLedgerHeader(JSON.parse(output.toString('utf8').split('\n', 1)[0] ?? ''));
    expect(header).toBeDefined();
    expect(header?.events).toBe(3);
    expect(header?.digest).toBe(parse.digest);
    expect(header?.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('converts a file in place only after the runtime replays it green', async () => {
    const file = join(dir, 'events.jsonl');
    await writeFile(file, firstEpochBytes(THREE));

    const report = await convertLedgerFile(file);
    expect(report.events).toBe(3);
    expect(report.transitions).toBe(3);
    expect(report.replayedEvents).toBe(3);

    const replayed = await new JsonlLedger({
      file,
      clock: new FixedClock('2026-07-27T09:00:00.000Z'),
      ids: createIdGenerator('verify'),
    }).read();
    expect(replayed.map((event) => event.seq)).toEqual([1, 2, 3]);
    // No temporary artifact survives a successful conversion.
    expect(await readdir(dir)).toEqual(['events.jsonl']);
  });
});

describe('the refusals: the tool never guesses', () => {
  it('refuses a file with no final newline, and leaves it untouched', async () => {
    const file = join(dir, 'events.jsonl');
    const bytes = firstEpochBytes(THREE).subarray(0, -1);
    await writeFile(file, bytes);

    await expect(convertLedgerFile(file)).rejects.toThrow(ConversionRefusal);
    await expect(convertLedgerFile(file)).rejects.toThrow(/does not end with a newline/);
    expect((await readFile(file)).equals(bytes)).toBe(true);
    expect(await readdir(dir)).toEqual(['events.jsonl']);
  });

  it('refuses a malformed line', () => {
    const lines = firstEpochBytes(THREE).toString('utf8').trimEnd().split('\n');
    const input = Buffer.from(`${lines[0]}\nnot json\n${lines[2]}\n`, 'utf8');
    expect(() => convertLedger(input)).toThrow(/line 2 is not valid JSON/);
  });

  it('refuses a seq gap', () => {
    const input = firstEpochBytes([envelope(1, 'one'), envelope(3, 'three')]);
    expect(() => convertLedger(input)).toThrow(/seq 3 where 2 was required/);
  });

  it('refuses an event that does not satisfy the envelope schema', () => {
    const broken = { ...THREE[0], type: 'not.a.type' };
    const input = Buffer.from(`${JSON.stringify(broken)}\n`, 'utf8');
    expect(() => convertLedger(input)).toThrow(/does not satisfy the event-envelope schema/);
  });

  it('refuses an empty file', () => {
    expect(() => convertLedger(Buffer.alloc(0))).toThrow(/nothing to convert/);
  });

  it('refuses a blank line', () => {
    const lines = firstEpochBytes(THREE).toString('utf8').trimEnd().split('\n');
    const input = Buffer.from(`${lines[0]}\n\n${lines[1]}\n${lines[2]}\n`, 'utf8');
    expect(() => convertLedger(input)).toThrow(/line 2 is blank/);
  });

  it('never converts a converted file again', async () => {
    const file = join(dir, 'events.jsonl');
    await writeFile(file, firstEpochBytes(THREE));
    await convertLedgerFile(file);

    await expect(convertLedgerFile(file)).rejects.toThrow(/already in format 2/);
    // A second refusal leaves the converted file exactly as it was.
    const bytes = await readFile(file, 'utf8');
    await expect(convertLedgerFile(file)).rejects.toThrow(ConversionRefusal);
    expect(await readFile(file, 'utf8')).toBe(bytes);
  });

  it('exposes the strict parse for the seam proof', () => {
    const input = firstEpochBytes(THREE);
    const parse = parseFirstEpochLedger(input);
    expect(parse.events).toHaveLength(3);
    expect(parse.bytes).toBe(input.length);
    expect(parse.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });
});
