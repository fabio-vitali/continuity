import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * The fence around the opt-in runner (ADR-0026 D-B).
 *
 * `pnpm test:real-consumer` is a deliberate act against a real repository's
 * bytes. It is opt-in, env-gated, and named by an operator at the moment of
 * use — and it must never become something a chain script performs on
 * somebody's behalf, however convenient that would be for coverage. The proof
 * of its machinery is `pnpm test:runner-arc`, which runs the same runner
 * against a hermetic twin; that is what belongs in `verify`, and this fence is
 * what keeps the two from being confused.
 *
 * It also asserts the positive half: the arc proof **is** in the chain. A proof
 * outside the chain is the exact condition that let three defects through
 * (increments 14, 16 and 17), and one that quietly fell out of `verify` would
 * be the same condition wearing a new name.
 */

// …/tools/real-consumer/this-file → the repository root.
const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

const scripts = (
  JSON.parse(readFileSync(join(repositoryRoot, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  }
).scripts;

/** Every script `name` reaches, following `pnpm <script>` invocations. */
function reachable(name: string, seen = new Set<string>()): Set<string> {
  if (seen.has(name)) return seen;
  seen.add(name);
  const body = scripts[name];
  if (body === undefined) return seen;
  for (const match of body.matchAll(/\bpnpm\s+([a-z][a-z0-9:-]*)/g)) {
    const invoked = match[1];
    if (invoked !== undefined && invoked in scripts) reachable(invoked, seen);
  }
  return seen;
}

describe('the opt-in runner stays opt-in', () => {
  it('is invoked by no chain script — not verify, and nothing verify reaches', () => {
    const chain = reachable('verify');
    expect(chain.has('test:real-consumer')).toBe(false);
    // Not by any other entry point either: the only way to run it is to type
    // its name with the gate variables set.
    for (const [name, body] of Object.entries(scripts)) {
      if (name === 'test:real-consumer') continue;
      expect(body, name).not.toContain('test:real-consumer');
      expect(body, name).not.toContain('run-real-consumer.mjs');
    }
  });

  it('has a hermetic proof in the chain instead, after the consumer scenarios', () => {
    expect(scripts['test:runner-arc']).toBe('node tools/real-consumer/prove-arc.mjs');
    const verify = scripts['verify'] ?? '';
    expect(verify).toContain('pnpm test:runner-arc');
    expect(verify.indexOf('pnpm test:consumer')).toBeLessThan(
      verify.indexOf('pnpm test:runner-arc'),
    );
  });

  it('keeps the arc proof out of the test glob, so no Run executes it under a command bound', () => {
    // `test:tap` collects `tools/**/*.test.ts`, and the self-hosting Run runs
    // `test:tap` under the command executor's 120 s / 1 MiB bounds. The arc
    // proof packs, installs and runs four consumer arcs; it belongs to its own
    // script, which is why it is a `.mjs` and not a `*.test.ts`.
    expect(scripts['test:tap']).toContain('tools');
    expect(scripts['test:runner-arc']).toContain('.mjs');
    expect(scripts['test:runner-arc']).not.toContain('vitest');
  });
});
