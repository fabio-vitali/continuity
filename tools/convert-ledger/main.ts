import {
  CONVERT_LEDGER_TOOL_VERSION,
  ConversionRefusal,
  convertLedgerFile,
} from './convert-ledger.js';

/**
 * The conversion tool's command line: exactly one argument, the ledger file
 * to convert in place. Exit 0 with a report on success, 1 on a refusal
 * (input untouched), 2 on usage.
 */
const args = process.argv.slice(2);
if (args.length !== 1 || args[0] === '--help' || args[0] === '-h') {
  console.error(
    `convert-ledger ${CONVERT_LEDGER_TOOL_VERSION} — the one-time first-epoch → format-2 ` +
      'ledger conversion (ADR-0024).\n\n' +
      'Usage: node tools/convert-ledger/dist/convert-ledger.js <path-to-events.jsonl>\n\n' +
      'Converts the file in place after verifying value-identity and a green runtime replay. ' +
      'Refuses any anomaly rather than guessing, and never converts a converted file again.',
  );
  process.exit(2);
}

try {
  const report = await convertLedgerFile(args[0]!);
  console.log(`convert-ledger ${report.toolVersion}`);
  console.log(
    `input:  ${report.events} events, ${report.inputBytes} bytes, ${report.inputDigest} ` +
      '(first-epoch format)',
  );
  console.log(
    `output: 1 header + ${report.transitions} transition lines (one per historical event), ` +
      `${report.outputBytes} bytes, ${report.outputDigest} (format 2)`,
  );
  console.log(
    'equivalence: every event value-identical after unwrapping the output; the header names ' +
      'the input bytes’ digest and event count.',
  );
  console.log(
    `replay: the runtime replayed the converted file green (${report.replayedEvents} events).`,
  );
  console.log(`converted in place: ${args[0]}`);
} catch (error) {
  if (error instanceof ConversionRefusal) {
    console.error(`convert-ledger refuses: ${error.message}`);
    console.error('The input file was not modified.');
    process.exit(1);
  }
  console.error(`convert-ledger failed: ${(error as Error).message}`);
  console.error('The input file was not modified.');
  process.exit(1);
}
