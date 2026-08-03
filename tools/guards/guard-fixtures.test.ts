import { join } from 'node:path';

import { canonicalSchemas } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

// @ts-expect-error — the guards are plain JavaScript, and `tools/` is not
// typechecked. This proof reads the rules themselves rather than a description
// of them, so a guard that changes shape changes its fixture too.
import {
  BESPOKE_SCENARIO_DRIVERS,
  CHANGE_SCOPE_MODULE,
  CREDENTIAL_VARIABLES,
  EVIDENCE_REPOSITORIES,
  FETCH_ALLOWED_FILES,
  FIXTURE_BUILDERS,
  GUARDS,
  LADDER_FILES,
  NON_BINDING_MODEL_POSITIONS,
  POLL_MODULE,
  RESUME_PLAN_MODULE,
  SERVED_MODULE,
  STUDIO_BUNDLE_ROOT,
  emptyWorld,
} from './guards.mjs';

/**
 * A focused negative fixture for every retained lexical guard (ADR-0052 D-F).
 *
 * The consolidation program's risk table says "type narrowing leads to premature
 * guard deletion: keep lexical guards until a negative type-level proof covers
 * the same property". Nineteen are kept. Until `C13` every one of them had only
 * ever been run against a tree that satisfies it, so **not one had been shown to
 * fail** — a kept guard nobody has checked.
 *
 * The technique is ADR-0049's, applied to a lexical rule instead of a type.
 * Each case below carries both halves, and the positive control is what stops a
 * fixture from passing for the wrong reason:
 *
 * 1. **the positive control** — the clean world, where the guard reports
 *    nothing. A guard already failing would make any negative fixture green;
 * 2. **the negative fixture** — the same world with **one** thing changed, where
 *    the guard reports a problem that names it.
 *
 * The clean world is synthetic and small: a dozen files that satisfy all
 * nineteen. It is not this repository — `pnpm guards` is what runs them against
 * that — and it is deliberately not derived from it, so a fixture cannot be
 * quietly satisfied by the real tree.
 *
 * **Why the violating strings are assembled from fragments**, exactly as the
 * guards assemble their needles: `tools/` is a scanned root, so a fixture that
 * wrote a credential shape or an evidence-repository path out whole would trip
 * the guard it is testing, against the real repository.
 */

interface World {
  root: string;
  files: Map<string, string>;
  records: Set<string>;
  tracked: string[];
  ideaExists: boolean;
  ideaTracked: boolean;
  selfPaths: Set<string>;
}

interface Guard {
  readonly number: number;
  readonly description: string;
  readonly problems: (world: World) => string[];
}

const guards = GUARDS as readonly Guard[];
const guardOf = (number: number): Guard => {
  const found = guards.find((guard) => guard.number === number);
  if (!found) throw new Error(`No guard numbered ${number}`);
  return found;
};

/** Ladder sources defining exactly the drivers the backlog names, and no others. */
function ladderSource(names: readonly string[]): string {
  return names
    .map((name) => `function ${name}() {\n  ${FIXTURE_BUILDERS[0] as string});\n}\n`)
    .join('\n');
}

/**
 * A world all nineteen guards pass. Each fixture below starts from a fresh copy
 * and changes exactly one thing.
 */
function cleanWorld(): World {
  const drivers = BESPOKE_SCENARIO_DRIVERS as readonly string[];
  const half = Math.ceil(drivers.length / 2);
  const files = new Map<string, string>([
    ['apps/continuity/package.json', JSON.stringify({ name: 'continuity', version: '0.1.0' })],
    ['packages/core/package.json', JSON.stringify({ name: '@continuity/core', private: true })],
    [
      'packages/runtime/package.json',
      JSON.stringify({ name: '@continuity/runtime', private: true }),
    ],
    [
      'packages/runtime/models/model-catalog.1.2.0.json',
      JSON.stringify({
        models: [
          { id: 'recorded.no-model-invoked' },
          { id: 'anthropic.claude-haiku-4-5', answered_via: { channel: 'anthropic-messages' } },
        ],
      }),
    ],
    [
      POLL_MODULE as string,
      "import { observe } from './queries.js';\nexport const poll = observe;\n",
    ],
    [
      // The clean world's served module imports one act each of increments
      // 32, 33 and 34 admitted, so this fixture set is the positive control
      // for guard 16's deliberate narrowings (ADR-0055 D-H, ADR-0056 D-B,
      // ADR-0057 D-E): the allowlist admits each admission — Run start
      // included, its old negative fixture converted to this control when
      // the trigger fired — while the negative fixture below refuses a
      // publish-shaped act.
      SERVED_MODULE as string,
      "import { acceptProjectProcedure, startRunCommand, submitSignal } from '@continuity/core';\n" +
        'export { acceptProjectProcedure, startRunCommand, submitSignal };\n',
    ],
    [
      RESUME_PLAN_MODULE as string,
      "import { project } from '../projection.js';\nexport const plan = project;\n",
    ],
    [
      CHANGE_SCOPE_MODULE as string,
      "import { UsageError } from '@continuity/core';\nexport const judge = () => UsageError;\n",
    ],
    [
      `${STUDIO_BUNDLE_ROOT as string}/App.tsx`,
      "import { useState } from 'react';\nexport { useState };\n",
    ],
    [LADDER_FILES[0] as string, ladderSource(drivers.slice(0, half))],
    [LADDER_FILES[1] as string, ladderSource(drivers.slice(half))],
  ]);
  return emptyWorld({ files }) as World;
}

/** The clean world with one file replaced or added. */
function withFile(world: World, path: string, content: string): World {
  const files = new Map(world.files);
  files.set(path, content);
  return { ...world, files };
}

/**
 * The nineteen fixtures. `violate` changes one thing; `names` is what the
 * guard's own message must say about it.
 */
const FIXTURES: readonly {
  readonly number: number;
  readonly catches: string;
  readonly violate: (world: World) => World;
  readonly names: RegExp;
}[] = [
  {
    number: 1,
    catches: 'a source file that reaches into an evidence repository',
    violate: (world) =>
      withFile(
        world,
        'packages/core/src/reach.ts',
        `export const root = '/Users/x/${['Webstorm', 'Projects'].join('')}/${
          (EVIDENCE_REPOSITORIES as readonly string[])[0]
        }';\n`,
      ),
    names: /reach\.ts mentions /,
  },
  {
    number: 2,
    catches: 'a committed record that embeds this machine’s absolute workspace path',
    violate: (world) =>
      withFile(world, 'packages/core/src/embed.ts', `// built at ${world.root}\n`),
    names: /embed\.ts/,
  },
  {
    number: 3,
    catches: 'a published manifest that declares a workspace dependency',
    violate: (world) =>
      withFile(
        world,
        'apps/continuity/package.json',
        JSON.stringify({ name: 'continuity', dependencies: { '@continuity/core': 'workspace:*' } }),
      ),
    names: /`dependencies` is present/,
  },
  {
    number: 4,
    catches: 'a domain module importing a node builtin',
    violate: (world) =>
      withFile(world, 'packages/core/src/reads.ts', "import { readFile } from 'node:fs';\n"),
    names: /packages\/core\/src\/reads\.ts/,
  },
  {
    number: 5,
    catches: 'the untracked .idea/ directory becoming tracked',
    violate: (world) => ({ ...world, ideaTracked: true }),
    names: /\.idea\/ is tracked by git/,
  },
  {
    number: 6,
    catches: 'a workspace package that stops being private',
    violate: (world) =>
      withFile(
        world,
        'packages/core/package.json',
        JSON.stringify({ name: '@continuity/core', private: false }),
      ),
    names: /packages\/core is not private/,
  },
  {
    number: 7,
    catches: 'an environment file entering the git index',
    violate: (world) => ({ ...world, tracked: ['README.md', 'apps/continuity/.env.local'] }),
    names: /\.env\.local/,
  },
  {
    number: 8,
    catches: 'a credential-shaped string in a tracked file',
    violate: (world) =>
      withFile(
        world,
        'packages/core/src/leak.ts',
        `export const key = '${['sk', 'ant', 'a'.repeat(24)].join('-')}';\n`,
      ),
    names: /leak\.ts contains a credential-shaped string/,
  },
  {
    number: 9,
    catches: 'an outbound call from a file the network allowlist does not name',
    violate: (world) =>
      withFile(
        world,
        'packages/runtime/src/second-adapter.ts',
        'export const go = () => fetch();\n',
      ),
    names: /second-adapter\.ts calls fetch/,
  },
  {
    number: 10,
    catches: 'a tracked Procedure answered by a live catalog entry',
    violate: (world) =>
      withFile(
        world,
        'examples/tiny-orders/live.procedure.json',
        JSON.stringify({
          steps: [{ step_id: 'ask', model: { catalog_id: 'anthropic.claude-haiku-4-5' } }],
        }),
      ),
    names: /is answered by live entry anthropic\.claude-haiku-4-5/,
  },
  {
    number: 11,
    catches: 'a module outside the composition roots reading a provider credential',
    violate: (world) =>
      withFile(
        world,
        'packages/runtime/src/sneaky.ts',
        `export const key = env.${['ANTHROPIC', 'API_KEY'].join('_')};\n`,
      ),
    names: /sneaky\.ts reads a credential from the environment/,
  },
  {
    number: 12,
    catches: 'a reviewed environment list that hands over a credential Continuity reads',
    violate: (world) =>
      withFile(
        world,
        '.continuity/profile.json',
        JSON.stringify({
          commands: { test: { env_allowlist: ['PATH', (CREDENTIAL_VARIABLES as string[])[0]] } },
        }),
      ),
    names: /hands \w+ to a bound command/,
  },
  {
    number: 13,
    catches: 'the poll importing a module that accepts a Case',
    violate: (world) =>
      withFile(world, POLL_MODULE as string, "import { acceptCase } from './cases.js';\n"),
    names: /imports \.\/cases\.js/,
  },
  {
    number: 14,
    catches: 'a third provider write appearing in the product',
    violate: (world) =>
      withFile(
        world,
        'packages/runtime/src/merge.ts',
        `export const path = '/pulls/7${['/', 'merge'].join('')}';\n`,
      ),
    names: /merge\.ts reaches a merge endpoint/,
  },
  {
    number: 15,
    catches: 'the browser bundle importing the domain',
    violate: (world) =>
      withFile(
        world,
        `${STUDIO_BUNDLE_ROOT as string}/Lifecycle.tsx`,
        "import { project } from '@continuity/core';\nexport { project };\n",
      ),
    names: /Lifecycle\.tsx imports @continuity\/core/,
  },
  {
    number: 16,
    catches: 'the served surface importing something that publishes',
    violate: (world) =>
      withFile(
        world,
        SERVED_MODULE as string,
        "import { publishGrantSentence } from '@continuity/core';\nexport { publishGrantSentence };\n",
      ),
    names: /imports publishGrantSentence from @continuity\/core/,
  },
  {
    number: 17,
    catches: 'the resume plan reaching a port instead of the record',
    violate: (world) =>
      withFile(
        world,
        RESUME_PLAN_MODULE as string,
        "import { project } from '../projection.js';\nexport const plan = (p) => p" +
          `${['ports', ''].join('.')}workspace;\n`,
      ),
    names: /reaches a port|names a workspace/,
  },
  {
    number: 18,
    catches: 'a scope Check reading the worker’s own account of its work',
    violate: (world) =>
      withFile(
        world,
        CHANGE_SCOPE_MODULE as string,
        "import { UsageError } from '@continuity/core';\n" +
          `export const judge = (r) => r.${['worker', 'Stdout'].join('')};\n`,
      ),
    names: /names the worker's own output/,
  },
  {
    number: 19,
    catches: 'a forty-second bespoke scenario driver',
    violate: (world) =>
      withFile(
        world,
        LADDER_FILES[1] as string,
        `${world.files.get(LADDER_FILES[1] as string) ?? ''}\nfunction runBrandNewScenario() {\n  ${
          FIXTURE_BUILDERS[0] as string
        });\n}\n`,
      ),
    names: /runBrandNewScenario builds its own fixture and is not on the porting backlog/,
  },
];

describe('every retained lexical guard has a focused negative fixture', () => {
  it('covers all nineteen, once each, and the numbering has no gap', () => {
    expect(guards.map((guard) => guard.number)).toEqual(
      Array.from({ length: 19 }, (_, index) => index + 1),
    );
    expect(FIXTURES.map((fixture) => fixture.number).sort((a, b) => a - b)).toEqual(
      guards.map((guard) => guard.number),
    );
  });

  it('starts from a world all nineteen pass, so no fixture can pass for the wrong reason', () => {
    const world = cleanWorld();
    const failing = guards
      .filter((guard) => guard.problems(world).length > 0)
      .map((guard) => `${guard.number}: ${guard.problems(world).join('; ')}`);
    expect(failing, 'the clean world does not satisfy every guard').toEqual([]);
  });

  for (const fixture of FIXTURES) {
    it(`guard ${fixture.number} catches ${fixture.catches}`, () => {
      const guard = guardOf(fixture.number);
      const clean = cleanWorld();
      // The positive control, per guard: it is silent on a world that obeys it.
      expect(guard.problems(clean), `guard ${fixture.number} fails its positive control`).toEqual(
        [],
      );

      const problems = guard.problems(fixture.violate(clean));
      expect(
        problems.length,
        `guard ${fixture.number} said nothing about its violation`,
      ).toBeGreaterThan(0);
      expect(problems.join('\n')).toMatch(fixture.names);
    });
  }
});

/**
 * **Guard 10's exempt positions, each shown biting and each shown not biting**
 * (ADR-0058 D-H).
 *
 * The guard walks committed records for a live catalog id in a **binding**
 * position. Two positions are not bindings and are exempt by name, and an
 * exemption nobody has exercised is an exemption nobody has checked: the pair
 * below shows the walk reaching a subtree, refusing a live id at a binding
 * position inside it, and staying silent at the exempt one right beside it.
 *
 * The second test is the one that matters for the future. A worker declaration
 * that were renamed — or a third non-binding position added without being named
 * here — would slip past the walk **silently**, and the guard's claim would stop
 * covering a place a live id can appear while still reporting green. Holding the
 * list to the field names the canonical schemas declare is what makes that a
 * failure rather than a discovery.
 */
describe('guard 10 sees the non-binding positions, and exempts them on purpose', () => {
  const LIVE = 'anthropic.claude-haiku-4-5';

  /**
   * One committed record, as the guard reads them: a `.continuity/` JSON
   * document, present in the world's file map **and** named as a record — which
   * is what puts it in scope for the structural walk rather than the lexical
   * scan the guard applies to everything else.
   */
  const RECORD_PATH = '.continuity/ledger/events.jsonl';
  const record = (world: World, data: unknown): World => ({
    ...withFile(world, RECORD_PATH, `${JSON.stringify(data)}\n`),
    records: new Set([RECORD_PATH]),
  });

  it('says nothing about a live id in an exempt position, however deep it sits', () => {
    const guard = guardOf(10);
    for (const position of NON_BINDING_MODEL_POSITIONS) {
      const world = record(cleanWorld(), {
        data: {
          commands: { worker: { [position]: { selection: { catalog_id: LIVE }, model_id: LIVE } } },
        },
      });
      expect(guard.problems(world), position).toEqual([]);
    }
  });

  it('still says so about a binding position in the same document', () => {
    const guard = guardOf(10);
    // The negative control for the positive above: the same document, the same
    // live id, one subtree further out — where naming it WOULD mean a live call.
    const world = record(cleanWorld(), {
      data: {
        commands: {
          worker: {
            worker_model: { selection: { catalog_id: LIVE } },
            model: { catalog_id: LIVE },
          },
        },
      },
    });
    expect(guard.problems(world).join('\n')).toMatch(/is answered by live entry/);
    // Exactly one finding: the exempt position beside it contributed nothing.
    expect(guard.problems(world)).toHaveLength(1);
  });

  it('names positions the canonical schemas actually declare, so a rename is caught', () => {
    const declared = new Set<string>();
    const walk = (node: unknown): void => {
      if (Array.isArray(node)) {
        for (const item of node) walk(item);
        return;
      }
      if (node === null || typeof node !== 'object') return;
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        if (key === 'properties' && value !== null && typeof value === 'object') {
          for (const name of Object.keys(value as Record<string, unknown>)) declared.add(name);
        }
        walk(value);
      }
    };
    for (const document of Object.values(canonicalSchemas)) walk(document);

    const missing = NON_BINDING_MODEL_POSITIONS.filter((name) => !declared.has(name));
    expect(
      missing,
      'guard 10 exempts a position no canonical schema declares, so it is exempting nothing',
    ).toEqual([]);
  });
});

describe('the guards are the runner’s whole subject', () => {
  it('states the workspace-relative path of each of its own sources', () => {
    // Guard 12's text clause exempts the files that state the rule, because a
    // file listing the credential names would otherwise match it. The exemption
    // is a short, named list rather than a pattern.
    const world = emptyWorld() as World;
    expect([...world.selfPaths].sort()).toEqual(
      [
        join('tools', 'guards', 'check-boundaries.mjs'),
        join('tools', 'guards', 'guards.mjs'),
      ].sort(),
    );
  });
});
