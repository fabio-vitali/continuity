import { createHash } from 'node:crypto';
import { open, readFile, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

import type { EventEnvelopeJson } from '@continuity/contracts/runtime';
import { canonicalJson, validateRecord } from '@continuity/contracts/runtime';
import {
  createIdGenerator,
  JsonlLedger,
  ledgerHeaderLine,
  ledgerTransitionLine,
  parseLedgerHeader,
  SystemClock,
} from '@continuity/storage';

/**
 * The one-time first-epoch → format-2 ledger conversion (increment 16,
 * ADR-0024 D-G). A versioned, tested program under `tools/` — never a product
 * command, never in a consumer path, never in any chain script. It owns the
 * only first-format parser: the runtime refuses first-epoch files by name and
 * carries no v1 read path.
 *
 * The conversion changes the container, never the content. Every event
 * survives value-identical — same type, same `schema_version`, same `seq`,
 * same `event_id`, same `at`, same data. Historical events convert **one per
 * transition**: the first format recorded no transition boundaries, and the
 * conversion invents none — grouping historical events retroactively would
 * fabricate transactional information the record never carried.
 *
 * The tool refuses any anomaly — a malformed line, a missing final newline, a
 * `seq` gap, an event that fails its schema — rather than guessing, and it
 * verifies before it reports success: unwrapping its own output must yield a
 * sequence of envelopes value-identical to the input's, the header's digest
 * and count must match the input's exact bytes, and the runtime must replay
 * the output green.
 */
export const CONVERT_LEDGER_TOOL_VERSION = '1.0.0';

/** The tool never guesses: any anomaly in the input is a refusal, not a repair. */
export class ConversionRefusal extends Error {}

export interface FirstEpochParse {
  readonly events: EventEnvelopeJson[];
  /** SHA-256 of the input's exact bytes — the provenance the header records. */
  readonly digest: string;
  readonly bytes: number;
}

function sha256(bytes: Buffer): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

/**
 * Parse a first-epoch ledger strictly: one bare envelope per line, every line
 * valid JSON satisfying the envelope schema, `seq` contiguous from 1, a final
 * newline present. Anything else refuses.
 */
export function parseFirstEpochLedger(input: Buffer): FirstEpochParse {
  if (input.length === 0) {
    throw new ConversionRefusal('the input file is empty: there is nothing to convert.');
  }
  const text = input.toString('utf8');
  if (!text.endsWith('\n')) {
    throw new ConversionRefusal(
      'the input file does not end with a newline. A first-epoch ledger written by the product ' +
        'always does; classify the incomplete tail deliberately before converting — this tool ' +
        'never guesses.',
    );
  }

  const lines = text.slice(0, -1).split('\n');
  const events: EventEnvelopeJson[] = [];
  for (const [index, line] of lines.entries()) {
    const lineNumber = index + 1;
    if (line.trim() === '') {
      throw new ConversionRefusal(
        `line ${lineNumber} is blank. A first-epoch ledger has one event per line and no blank ` +
          'lines; this tool refuses an anomalous file rather than guessing.',
      );
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch (error) {
      throw new ConversionRefusal(
        `line ${lineNumber} is not valid JSON (${(error as Error).message}). This tool refuses ` +
          'a malformed file rather than guessing.',
      );
    }
    if (index === 0) {
      try {
        parseLedgerHeader(parsed);
        throw new ConversionRefusal(
          'the input file already begins with a format header: it is already in format 2. A ' +
            'ledger is converted exactly once; never convert a converted file again.',
        );
      } catch (error) {
        if (error instanceof ConversionRefusal) throw error;
        // Not a header: the expected first-epoch shape. Fall through.
      }
    }
    const verdict = validateRecord('event-envelope.schema.json', parsed);
    if (verdict.valid !== true) {
      throw new ConversionRefusal(
        `line ${lineNumber} does not satisfy the event-envelope schema: ${JSON.stringify(
          verdict,
        )}. This tool refuses rather than guessing.`,
      );
    }
    const envelope = parsed as EventEnvelopeJson;
    if (envelope.seq !== index + 1) {
      throw new ConversionRefusal(
        `line ${lineNumber} carries seq ${envelope.seq} where ${index + 1} was required: the ` +
          'sequence has a gap or a repeat. This tool refuses rather than guessing.',
      );
    }
    events.push(envelope);
  }

  return { events, digest: sha256(input), bytes: input.length };
}

export interface ConversionResult {
  readonly output: Buffer;
  readonly parse: FirstEpochParse;
}

/**
 * Convert a first-epoch ledger to format 2 and verify the conversion's
 * equivalence in memory before returning: the output's header must name the
 * input's exact digest and event count, and unwrapping the output must yield
 * envelopes value-identical to the input's parse.
 */
export function convertLedger(input: Buffer): ConversionResult {
  const parse = parseFirstEpochLedger(input);

  const header = ledgerHeaderLine({ digest: parse.digest, events: parse.events.length });
  const transitions = parse.events.map((event) => ledgerTransitionLine([event]));
  const output = Buffer.from(`${header}\n${transitions.join('\n')}\n`, 'utf8');

  // Verify by unwrapping the output itself, never by trusting the writer.
  const outputLines = output.toString('utf8').slice(0, -1).split('\n');
  const provenance = parseLedgerHeader(JSON.parse(outputLines[0] ?? ''));
  if (provenance?.digest !== parse.digest || provenance.events !== parse.events.length) {
    throw new ConversionRefusal(
      'the converted header does not name the input digest and event count; the conversion was ' +
        'discarded.',
    );
  }
  const unwrapped = outputLines.slice(1).flatMap((line) => JSON.parse(line) as unknown[]);
  if (unwrapped.length !== parse.events.length) {
    throw new ConversionRefusal(
      `the converted file unwraps to ${unwrapped.length} events where the input carried ` +
        `${parse.events.length}; the conversion was discarded.`,
    );
  }
  for (const [index, event] of unwrapped.entries()) {
    if (canonicalJson(event) !== canonicalJson(parse.events[index])) {
      throw new ConversionRefusal(
        `event ${index + 1} is not value-identical after conversion; the conversion was ` +
          'discarded.',
      );
    }
  }

  return { output, parse };
}

export interface ConversionReport {
  readonly toolVersion: string;
  readonly inputDigest: string;
  readonly inputBytes: number;
  readonly events: number;
  readonly outputDigest: string;
  readonly outputBytes: number;
  readonly transitions: number;
  readonly replayedEvents: number;
}

/**
 * Convert a ledger file in place: parse, convert, verify equivalence, write
 * the converted bytes to a temporary file beside the target, prove the
 * runtime replays the temporary green, and only then rename it over the
 * original. On any refusal the original file is untouched and no temporary
 * is left behind.
 */
export async function convertLedgerFile(file: string): Promise<ConversionReport> {
  const input = await readFile(file);
  const { output, parse } = convertLedger(input);

  const temporary = join(dirname(file), `${basename(file)}.convert-tmp`);
  const handle = await open(temporary, 'wx');
  try {
    try {
      await handle.write(output);
      await handle.sync();
    } finally {
      await handle.close();
    }

    // The runtime itself must replay the converted file green before the
    // original is replaced — the tool's report is only as good as the
    // reader it reports for.
    const replayed = await new JsonlLedger({
      file: temporary,
      clock: new SystemClock(),
      ids: createIdGenerator('convert-ledger'),
    }).read();
    if (replayed.length !== parse.events.length) {
      throw new ConversionRefusal(
        `the runtime replayed ${replayed.length} events from the converted file where the input ` +
          `carried ${parse.events.length}; the conversion was discarded.`,
      );
    }

    await rename(temporary, file);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }

  return {
    toolVersion: CONVERT_LEDGER_TOOL_VERSION,
    inputDigest: parse.digest,
    inputBytes: parse.bytes,
    events: parse.events.length,
    outputDigest: sha256(output),
    outputBytes: output.length,
    transitions: parse.events.length,
    replayedEvents: parse.events.length,
  };
}
