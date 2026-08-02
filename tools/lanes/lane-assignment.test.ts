import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

// @ts-expect-error — the lane manifest is plain JavaScript, and `tools/` is not
// typechecked. Importing it here is what keeps this proof and the vitest
// projects reading one authority rather than two copies.
import {
  FAULT_MATRIX_OWNERS,
  FIXTURE_TEST_ROOT,
  LANES,
  WORKSPACE_READABLE_ROOTS,
  ownedFiles,
} from './lanes.mjs';

/**
 * The lane assignment (ADR-0052 D-B), proven rather than declared.
 *
 * The consolidation program's §4.6 names eight verification lanes and its `C13`
 * work package asks for two things this file decides: that each lane has an
 * explicit owner and command, and that **every test file runs in exactly one of
 * them**. Both are checkable, and neither was checked before this session: the
 * 44 files under `packages/` ran once under `pnpm test`'s Nx targets and again
 * under `pnpm test:tap`, at the same config, in the same environment.
 *
 * What "exactly one lane" means here is deliberately stronger than "the
 * manifest lists it once". A manifest can be tidy while the scripts run
 * something else, so this file also reads `package.json` and asserts that **the
 * lane scripts are the only things that execute test files** — no second Nx
 * target, no second vitest invocation, no leftover alias.
 */

// …/tools/lanes/this-file → the repository root.
const repositoryRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

interface Lane {
  readonly number: number;
  readonly id: string;
  readonly title: string;
  readonly owner: string;
  readonly script: string;
  readonly include: readonly string[];
  readonly external: readonly { readonly command: string; readonly files: readonly string[] }[];
}

const lanes = LANES as readonly Lane[];

const scripts = (
  JSON.parse(readFileSync(join(repositoryRoot, 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  }
).scripts;

const SCANNED_ROOTS = ['packages', 'apps', 'tools', FIXTURE_TEST_ROOT as string];
const SKIPPED = new Set(['node_modules', 'dist', 'coverage']);

/** A fixture project's own test, which is a subject rather than a proof. */
const isFixtureTest = (file: string) => file.startsWith(`${FIXTURE_TEST_ROOT as string}/`);

/** Every test file in the repository, whoever runs it, in a stable order. */
function testFiles(): string[] {
  const found: string[] = [];
  const walk = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (SKIPPED.has(entry.name)) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.test\.tsx?$|\.spec\.tsx?$/.test(entry.name))
        found.push(relative(repositoryRoot, path));
    }
  };
  for (const root of SCANNED_ROOTS) walk(join(repositoryRoot, root));
  return found.sort();
}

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

describe('the eight verification lanes', () => {
  it('are §4.6’s eight, numbered in its order, each with an owner and a command', () => {
    expect(lanes.map((lane) => lane.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(lanes.map((lane) => lane.title)).toEqual([
      'product correctness',
      'public contract compatibility and historical decoding',
      'deterministic concurrency or crash behaviour',
      'packed-consumer behaviour',
      'Studio/browser behaviour',
      'self-host record integrity',
      'process and branch compliance',
      'demo narration',
    ]);
    for (const lane of lanes) {
      expect(
        lane.owner.length,
        `lane ${lane.number} says nothing about what it owns`,
      ).toBeGreaterThan(40);
      expect(lane.script, `lane ${lane.number}`).toBe(`lane:${lane.number}-${lane.id}`);
      expect(scripts[lane.script], `${lane.script} is not a script`).toBeDefined();
    }
  });

  it('are the only steps `verify` reaches that execute a proof', () => {
    const chain = reachable('verify');
    for (const lane of lanes) {
      expect(chain.has(lane.script), `verify does not reach ${lane.script}`).toBe(true);
    }
    // Every script in the chain that starts a test runner belongs to exactly
    // one lane. Two lanes reaching the same runner would be the duplication
    // this session removed, wearing script names instead of Nx targets; none
    // would be a proof `verify` runs outside every lane.
    const runners = /\bvitest\b|\bplaywright\b|\bnx\s+(?:run-many\s+-t\s+test|e2e)\b/;
    const owners = new Map<string, string[]>();
    for (const lane of lanes) {
      for (const name of reachable(lane.script)) {
        if (!runners.test(scripts[name] ?? '')) continue;
        owners.set(name, [...(owners.get(name) ?? []), lane.script]);
      }
    }
    for (const name of chain) {
      if (!runners.test(scripts[name] ?? '')) continue;
      expect(owners.get(name) ?? [], `${name} starts a test runner`).toHaveLength(1);
    }
  });
});

describe('every test file runs in exactly one lane', () => {
  it('claims each file once, and claims every file there is', () => {
    const owned = ownedFiles() as string[];
    const duplicated = owned.filter((file, index) => owned.indexOf(file) !== index);
    expect(duplicated, 'these files are claimed by more than one lane').toEqual([]);

    const present = testFiles();
    const unclaimed = present.filter((file) => !owned.includes(file) && !isFixtureTest(file));
    expect(unclaimed, 'these test files belong to no lane — assign them in lanes.mjs').toEqual([]);

    const missing = owned.filter((file) => !existsSync(join(repositoryRoot, file)));
    expect(missing, 'these files are claimed by a lane and do not exist').toEqual([]);
  });

  it('claims nothing under the one root whose tests are subjects, and that root is not empty', () => {
    // The exemption fails in the other direction too. A fixture project's own
    // suite is what the product *runs*; a lane owning one would make this
    // repository's verification depend on a fixture passing. And an exemption
    // over an empty set is an exemption nobody is checking, so the root must
    // still hold the files it is exempting.
    const fixtures = testFiles().filter(isFixtureTest);
    expect(fixtures.length, `${FIXTURE_TEST_ROOT as string}/ holds no test file`).toBeGreaterThan(
      0,
    );
    const owned = ownedFiles() as string[];
    expect(
      fixtures.filter((file) => owned.includes(file)),
      'a lane claims a fixture project’s own test, which is a subject and not a proof',
    ).toEqual([]);
  });

  it('runs no test file under a second command', () => {
    // Nx orchestrates build, lint, typecheck and the browser suite. It does not
    // orchestrate unit tests: a project-level `test` target is a second
    // execution of files a lane already owns.
    const withTestTarget: string[] = [];
    for (const root of ['packages', 'apps']) {
      for (const entry of readdirSync(join(repositoryRoot, root), { withFileTypes: true })) {
        const manifest = join(repositoryRoot, root, entry.name, 'project.json');
        if (!entry.isDirectory() || !existsSync(manifest)) continue;
        const project = JSON.parse(readFileSync(manifest, 'utf8')) as {
          targets?: Record<string, unknown>;
        };
        if (project.targets && 'test' in project.targets)
          withTestTarget.push(`${root}/${entry.name}`);
      }
    }
    expect(withTestTarget, 'these projects declare an Nx `test` target beside their lane').toEqual(
      [],
    );

    const nx = JSON.parse(readFileSync(join(repositoryRoot, 'nx.json'), 'utf8')) as {
      targetDefaults?: Record<string, unknown>;
    };
    expect(Object.keys(nx.targetDefaults ?? {})).not.toContain('test');
  });

  it('gives lane 3 one owner for every §6 fault matrix, and nothing else', () => {
    const faults = lanes.find((lane) => lane.id === 'faults');
    expect(faults).toBeDefined();
    const owners = Object.entries(FAULT_MATRIX_OWNERS as Record<string, readonly string[]>);
    expect(owners.map(([session]) => session)).toEqual([
      'C03',
      'C04',
      'C05',
      'C06',
      'C07',
      'C08',
      'C09',
    ]);
    expect([...(faults?.include ?? [])].sort()).toEqual(
      owners.flatMap(([, files]) => files).sort(),
    );
  });
});

describe('a proof in lanes 1 to 3 reads only the workspace', () => {
  /**
   * The rule, and why it is a path computation rather than a word search
   * (ADR-0052 D-A.4). A package's own proofs read the workspace's sources and
   * its committed fixtures. Reading `.continuity/` — this repository's own
   * record — or `docs/` — its own prose — makes a package's correctness depend
   * on this repository's history, and it makes the proof unrunnable in any
   * other clone. Those are self-host claims, and lane 6 owns them.
   *
   * Every offender resolves a path from its own location, so the check resolves
   * the same paths and asks where they land. A `.continuity` string inside a
   * fixture is not a read and is not flagged.
   */
  function readsOutsideTheWorkspace(file: string): string[] {
    const absolute = join(repositoryRoot, file);
    const source = readFileSync(absolute, 'utf8');
    const reached: string[] = [];
    const record = (target: string, how: string) => {
      const where = relative(repositoryRoot, target);
      const root = where.split('/')[0] ?? '';
      if (!WORKSPACE_READABLE_ROOTS.includes(root)) reached.push(`${how} → ${where || '<root>'}`);
    };
    for (const match of source.matchAll(/new URL\(\s*'([^']*)'\s*,\s*import\.meta\.url\s*\)/g)) {
      record(resolve(dirname(absolute), match[1] ?? ''), `new URL('${match[1] ?? ''}')`);
    }
    for (const match of source.matchAll(
      /((?:dirname\(\s*)+)fileURLToPath\(\s*import\.meta\.url\s*\)/g,
    )) {
      const ups = (match[1] ?? '').match(/dirname\(/g)?.length ?? 0;
      let target = absolute;
      for (let step = 0; step < ups; step += 1) target = dirname(target);
      record(target, `dirname ×${ups}`);
    }
    return reached;
  }

  it('reads no path outside packages/, apps/ and examples/', () => {
    const subject = lanes
      .filter((lane) => lane.number <= 3)
      .flatMap((lane) => lane.include)
      .filter((file) => existsSync(join(repositoryRoot, file)));
    const offenders = subject.flatMap((file) =>
      readsOutsideTheWorkspace(file).map((reach) => `${file}: ${reach}`),
    );
    expect(
      offenders,
      'a lane 1–3 proof reads this repository’s own record or prose; move that claim to lane 6',
    ).toEqual([]);
  });
});
