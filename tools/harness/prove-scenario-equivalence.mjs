#!/usr/bin/env node
// The migration proof for consolidation session `C01` (ADR-0040 D-A).
//
// A frozen scenario's contract is its **observed behaviour**, never its source
// bytes. This is the proof that licenses one rewrite: for every scenario being
// ported, it runs the ladder under the **bespoke** driver and under the
// **engine** driver and fails on any divergence in the assertions, the exit
// codes, or the narration a reader sees.
//
// It compares what a reader actually sees — the ladder's own stdout — rather
// than an internal transcript, because that is the thing ADR-0040 D-A calls the
// contract. The two ladders are spawned as child processes and told which
// scenario to run and which driver to run it under.
//
// **This file is deliberately temporary.** It exists to license the rewrite,
// and it stops being runnable the moment the bespoke drivers are deleted, which
// is exactly what its own ADR says should happen. Its green run is recorded in
// ADR-0040 with the commit at which it passed; git history keeps it runnable.
//
//     node tools/harness/prove-scenario-equivalence.mjs [scenario-id …]
//
// Exit 0: every ported scenario is output-equivalent under both drivers.
// Exit 1: at least one divergence, printed line by line.
import { relative } from 'node:path';

import { run, workspaceRoot } from './consumer-harness.mjs';

/**
 * The scenarios this session ports, and where each is told in each ladder.
 * `consumer` and `demo` are the two ladders' own ids for the same scenario;
 * they diverge from `e`/`F` onward because the demo has one scenario the
 * consumer test does not.
 */
const PORTED = [
  { consumer: 'a', demo: 'a' },
  { consumer: 'b', demo: 'b' },
  { consumer: 'c', demo: 'c' },
  { consumer: 'd', demo: 'd' },
  { consumer: 'f', demo: 'g' },
];

const LADDERS = {
  consumer: {
    label: 'consumer test',
    script: 'tools/consumer-test/run-consumer-test.mjs',
    key: 'consumer',
  },
  demo: {
    label: 'demo',
    script: 'tools/demo/run-demo.mjs',
    key: 'demo',
  },
};

/**
 * What differs between two runs of the **same** driver, and therefore says
 * nothing about behaviour: identifiers minted at run time and the temporary
 * directory the fixture was copied into. Each is replaced by its own placeholder
 * rather than by a single one, so a run id can never normalize onto a Case id.
 *
 * Every substitution here is load-bearing, so the normalizer is checked rather
 * than trusted: `--sound` runs the bespoke driver twice and requires the two
 * normalized transcripts to be identical. A normalizer that hid a real
 * difference would hide it in that comparison too.
 */
const RUN_TO_RUN = [
  [/\bsha256:[0-9a-f]{64}\b/g, 'sha256:<digest>'],
  [/\b(sig|case|dec|run|prof|brief)-[0-9a-f]{12,}\b/g, '$1-<id>'],
  [/\b[0-9a-f]{40}\b/g, '<sha1>'],
  [/\b[0-9a-f]{12}\b/g, '<abbrev>'],
  [/\/(?:private\/)?(?:var|tmp)\/[^\s,)'"]*/g, '<tmp>'],
  [/\b\d+(?:\.\d+)?\s?ms\b/g, '<duration>'],
  [/\b\d{4}-\d{2}-\d{2}T[0-9:.]+Z?\b/g, '<timestamp>'],
];

function normalize(text) {
  let normalized = text;
  for (const [pattern, replacement] of RUN_TO_RUN)
    normalized = normalized.replace(pattern, replacement);
  return normalized.split('\n');
}

/**
 * Drive one ladder for one scenario under one driver, and return the lines it
 * printed. The ladder honours two variables for the duration of this migration
 * and neither survives it.
 */
function transcript(ladder, scenarioId, driver) {
  const result = run('node', [ladder.script], {
    cwd: workspaceRoot,
    env: {
      CONTINUITY_SCENARIO_ONLY: scenarioId,
      CONTINUITY_SCENARIO_DRIVER: driver,
    },
  });
  return {
    status: result.status,
    lines: normalize(result.stdout ?? ''),
    stderr: (result.stderr ?? '').trim(),
  };
}

/** The first place two transcripts differ, reported with a little context. */
function report(label, left, right, leftName, rightName) {
  const height = Math.max(left.lines.length, right.lines.length);
  const divergences = [];
  for (let index = 0; index < height; index += 1) {
    if (left.lines[index] === right.lines[index]) continue;
    divergences.push(index);
    if (divergences.length >= 5) break;
  }
  console.log(`  ✗ ${label}`);
  if (left.status !== right.status) {
    console.log(`      exit code: ${leftName} ${left.status}, ${rightName} ${right.status}`);
  }
  if (left.lines.length !== right.lines.length) {
    console.log(
      `      line count: ${leftName} ${left.lines.length}, ${rightName} ${right.lines.length}`,
    );
  }
  for (const index of divergences) {
    console.log(`      line ${index + 1}:`);
    console.log(`        ${leftName}: ${JSON.stringify(left.lines[index] ?? '<absent>')}`);
    console.log(`        ${rightName}: ${JSON.stringify(right.lines[index] ?? '<absent>')}`);
  }
  if (left.stderr) console.log(`      ${leftName} stderr: ${left.stderr.split('\n')[0]}`);
  if (right.stderr) console.log(`      ${rightName} stderr: ${right.stderr.split('\n')[0]}`);
}

const wanted = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const soundnessToo = process.argv.includes('--sound');
const scenarios = wanted.length > 0 ? PORTED.filter((s) => wanted.includes(s.consumer)) : PORTED;

console.log('Continuity — scenario output-equivalence (ADR-0040 D-A)\n');
console.log(
  `Comparing ${scenarios.length} ported scenario(s) under the bespoke driver and the engine.`,
);
console.log(`Repository: ${relative(process.cwd(), workspaceRoot) || '.'}\n`);

let failures = 0;

for (const scenario of scenarios) {
  for (const ladder of Object.values(LADDERS)) {
    const id = scenario[ladder.key];
    const label = `${ladder.label} scenario ${id} is output-equivalent under both drivers`;

    const bespoke = transcript(ladder, id, 'bespoke');

    if (soundnessToo) {
      const again = transcript(ladder, id, 'bespoke');
      if (JSON.stringify(bespoke.lines) !== JSON.stringify(again.lines)) {
        failures += 1;
        report(
          `${ladder.label} scenario ${id}: the normalizer is unsound — two bespoke runs differ`,
          bespoke,
          again,
          'first',
          'second',
        );
        continue;
      }
      console.log(`  ✓ ${ladder.label} scenario ${id}: two bespoke runs normalize identically`);
    }

    const engine = transcript(ladder, id, 'engine');

    if (
      bespoke.status === engine.status &&
      JSON.stringify(bespoke.lines) === JSON.stringify(engine.lines)
    ) {
      console.log(`  ✓ ${label} (${bespoke.lines.length} lines, exit ${bespoke.status})`);
      continue;
    }
    failures += 1;
    report(label, bespoke, engine, 'bespoke', 'engine');
  }
}

console.log(
  failures === 0
    ? '\nEvery ported scenario is output-equivalent. The bespoke drivers may be deleted.'
    : `\n${failures} scenario/ladder pair(s) diverged. No bespoke driver may be deleted.`,
);
process.exit(failures === 0 ? 0 : 1);
