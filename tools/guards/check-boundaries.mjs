#!/usr/bin/env node
// Boundary guards that a type checker cannot express.
//
// These are cheap, blunt, and run in `pnpm verify` — lane 7, process and branch
// compliance. Each one corresponds to a rule in the operating contract that
// would otherwise only be a convention.
//
// This file is the runner and nothing else. The rules are values in
// `guards.mjs`, so that each can be handed a world of its own and shown to
// fail: `guard-fixtures.test.ts` gives all nineteen a positive control and a
// focused negative fixture (ADR-0052 D-F). What is printed here, and the exit
// code, are exactly what they were before that split.
import { GUARDS, readWorld, workspaceRootFrom } from './guards.mjs';

const world = readWorld(workspaceRootFrom(import.meta.url));

console.log('Continuity — boundary guards\n');

let failures = 0;
for (const guard of GUARDS) {
  const problems = guard.problems(world);
  if (problems.length === 0) {
    console.log(`  ✓ ${guard.description}`);
    continue;
  }
  failures += 1;
  console.log(`  ✗ ${guard.description}`);
  for (const problem of problems.slice(0, 10)) console.log(`      ${problem}`);
  if (problems.length > 10) console.log(`      … and ${problems.length - 10} more`);
}

console.log(failures === 0 ? '\nAll guards passed.' : `\n${failures} guard(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
