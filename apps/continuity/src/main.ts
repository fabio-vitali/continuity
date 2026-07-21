import { runCli } from './cli.js';

// The bin entry. Its shebang is added by the bundler, so this file stays a
// plain module that the workspace can import in a test.
process.exitCode = await runCli(process.argv.slice(2));
