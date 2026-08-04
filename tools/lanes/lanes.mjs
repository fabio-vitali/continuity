/**
 * The verification lanes (ADR-0052, consolidation session `C13`).
 *
 * The consolidation program's §4.6 names eight lanes. This file is their one
 * authority: each lane's number, its name in §4.6's own words, the sentence that
 * says what a failure in it means, the `package.json` script that runs it, and
 * **every test file it owns**.
 *
 * Three consumers read it and none of them keeps its own copy:
 *
 * - `vitest.config.ts` builds one vitest project per lane from `include`;
 * - `package.json`'s `lane:*` scripts name those projects;
 * - `tools/lanes/lane-assignment.test.ts` proves that every test file in the
 *   repository is owned by exactly one lane, that the lanes are the only things
 *   that execute test files, and that `verify` reaches all eight.
 *
 * **Files are listed one by one, not matched by a directory glob.** A new proof
 * therefore joins a lane by a decision somebody wrote down, exactly as a new
 * scenario enters through the engine under guard 19. A file nobody assigned
 * fails the lane check rather than joining whichever lane's glob was widest.
 */

/**
 * @typedef {object} Lane
 * @property {number} number         Its position in §4.6's list.
 * @property {string} id             The vitest project name, and the `lane:N-<id>` suffix.
 * @property {string} title          §4.6's own words for it.
 * @property {string} owner          What a failure in this lane means, and nothing else.
 * @property {string} script         The `package.json` script that runs the whole lane.
 * @property {readonly string[]} include
 *   The files the root vitest config runs as this lane's project. Empty when the
 *   lane runs no root-config project.
 * @property {readonly {command: string, files: readonly string[]}[]} external
 *   The lane's other steps: a command, and the test files that command executes.
 */

/** @type {readonly Lane[]} */
export const LANES = [
  {
    number: 1,
    id: 'product',
    title: 'product correctness',
    owner:
      'A failure here means the product behaves wrongly on the ordinary path: a ' +
      'transition, an executor, an adapter, a scan, or a CLI surface.',
    script: 'lane:1-product',
    include: [
      'packages/core/src/application.test.ts',
      'packages/core/src/application/resume-plan.test.ts',
      'packages/core/src/change-scope-step.test.ts',
      'packages/core/src/engine.test.ts',
      'packages/core/src/profile-diff.test.ts',
      'packages/core/src/publication-text.test.ts',
      'packages/core/src/publication.test.ts',
      'packages/core/src/publish-step.test.ts',
      'packages/core/src/tracker.test.ts',
      'packages/core/src/transitions.property.test.ts',
      'packages/project/src/scanner.test.ts',
      'packages/runtime/src/anthropic-messages-source.test.ts',
      'packages/runtime/src/change-scope-check.test.ts',
      'packages/runtime/src/declared-command-check.test.ts',
      'packages/runtime/src/delegated-workspace.test.ts',
      'packages/runtime/src/git.test.ts',
      'packages/runtime/src/github-issues-source.test.ts',
      'packages/runtime/src/github-plumbing.test.ts',
      'packages/runtime/src/github-publication.test.ts',
      'packages/runtime/src/ledger-history.test.ts',
      'packages/runtime/src/official-checks.test.ts',
      'packages/runtime/src/project-briefs.test.ts',
      'packages/runtime/src/project-definitions.test.ts',
      'packages/runtime/src/runtime.test.ts',
      'packages/runtime/src/source-revision.test.ts',
      'packages/storage/src/storage.test.ts',
      'apps/continuity/src/cli.test.ts',
      'apps/continuity/src/render.test.ts',
    ],
    external: [],
  },
  {
    number: 2,
    id: 'contracts',
    title: 'public contract compatibility and historical decoding',
    owner:
      'A failure here means a public contract moved without saying so, or a record ' +
      'some version of this product wrote stopped decoding.',
    script: 'lane:2-contracts',
    include: [
      'packages/contracts/src/runtime/canonical-schemas.test.ts',
      'packages/contracts/src/runtime/case-conversion.test.ts',
      'packages/contracts/src/runtime/procedure-steps.test.ts',
      'packages/contracts/src/runtime/run-explanation.test.ts',
      'packages/contracts/src/runtime/sanitize.test.ts',
      'packages/contracts/src/runtime/semconv.test.ts',
      'packages/contracts/src/runtime/studio-wording.test.ts',
      'packages/core/src/ledger-history.test.ts',
      'packages/core/src/typed-explanation.test.ts',
      'tools/convert-ledger/convert-ledger.test.ts',
    ],
    external: [{ command: 'pnpm contracts:check', files: [] }],
  },
  {
    number: 3,
    id: 'faults',
    title: 'deterministic concurrency or crash behaviour',
    owner:
      'A failure here means a fault, an interleaving or a process boundary is handled ' +
      'wrongly. Its membership is the consolidation program’s own §6 matrices, one ' +
      'owner per matrix, so that nothing fills this lane by accident and nothing ' +
      'falls out of it unnoticed.',
    script: 'lane:3-faults',
    include: [
      'packages/core/src/read-session.test.ts',
      'packages/core/src/studio-snapshot.test.ts',
      'packages/core/src/run-authority.test.ts',
      'packages/core/src/procedure-compiler.test.ts',
      'packages/core/src/candidate-carrier.test.ts',
      'packages/core/src/publication-recovery.test.ts',
      'packages/core/src/delegated-continuation.test.ts',
      'packages/runtime/src/candidate-artifact.test.ts',
    ],
    external: [],
  },
  {
    number: 4,
    id: 'consumer',
    title: 'packed-consumer behaviour',
    owner:
      'A failure here means the packed artifact behaves differently in an isolated ' +
      'consumer repository from the way it behaves in this workspace.',
    script: 'lane:4-consumer',
    include: ['tools/real-consumer/exit-codes.test.ts', 'tools/real-consumer/refusal.test.ts'],
    external: [
      { command: 'pnpm test:consumer', files: [] },
      { command: 'pnpm test:runner-arc', files: [] },
    ],
  },
  {
    number: 5,
    id: 'studio',
    title: 'Studio/browser behaviour',
    owner:
      'A failure here means the page or the served surface shows, offers or refuses ' +
      'something other than what the record says.',
    script: 'lane:5-studio',
    include: [
      'packages/core/src/studio.test.ts',
      'apps/continuity/src/studio-page.test.ts',
      'apps/continuity/src/studio-server.test.ts',
    ],
    external: [
      {
        command: 'vitest run --config apps/studio/vite.config.ts',
        files: [
          'apps/studio/test-support/payload-reaches-a-rendering.test.ts',
          'apps/studio/test-support/studio-page.test.tsx',
        ],
      },
      {
        command: 'pnpm test:e2e',
        files: ['apps/studio/e2e/served-page.spec.ts', 'apps/studio/e2e/studio-page.spec.ts'],
      },
    ],
  },
  {
    number: 6,
    id: 'self-host',
    title: 'self-host record integrity',
    owner:
      'A failure here means this repository’s own committed records, or a maintained ' +
      'document’s claim about them, stopped being true. It is the only lane that reads ' +
      'this repository’s own history, and it reads the ledger directly rather than ' +
      'through the product, so that a defect in the product’s decoder cannot make it ' +
      'agree.',
    script: 'lane:6-self-host',
    include: [
      'tools/self-host/agent-records.test.ts',
      'tools/self-host/doc-claims.test.ts',
      'tools/self-host/increment-facts.test.ts',
      'tools/self-host/records.test.ts',
    ],
    external: [{ command: 'pnpm test:tap', files: [] }],
  },
  {
    number: 7,
    id: 'compliance',
    title: 'process and branch compliance',
    owner:
      'A failure here means a boundary moved: a lexical guard, a type-level capability ' +
      'or explanation fixture, the credential authority, the fence around the opt-in ' +
      'runner, or this lane assignment itself. Its subject is the shape of this ' +
      'repository’s code and chain, never the product’s observable behaviour.',
    script: 'lane:7-compliance',
    include: [
      'packages/core/src/capability-boundaries.test.ts',
      'packages/core/src/explanation-boundaries.test.ts',
      'apps/continuity/src/capability-boundaries.test.ts',
      'tools/guards/credential-lists.test.ts',
      'tools/guards/guard-fixtures.test.ts',
      'tools/lanes/lane-assignment.test.ts',
      'tools/real-consumer/chain-fence.test.ts',
    ],
    external: [{ command: 'pnpm guards', files: [] }],
  },
  {
    number: 8,
    id: 'demo',
    title: 'demo narration',
    owner:
      'A failure here means the narration a reader is shown stopped matching what the ' +
      'product does.',
    script: 'lane:8-demo',
    include: [],
    external: [{ command: 'pnpm demo', files: [] }],
  },
];

/** Every test file the manifest claims, in lane order. */
export function ownedFiles() {
  return LANES.flatMap((lane) => [...lane.include, ...lane.external.flatMap((step) => step.files)]);
}

/**
 * The §6 fault and interleaving matrices, and the lane-3 file that owns each.
 * The program writes one matrix per session that touches a concurrency or a
 * crash boundary; a matrix with no owner is a lane nobody filled.
 */
export const FAULT_MATRIX_OWNERS = Object.freeze({
  C03: ['packages/core/src/read-session.test.ts'],
  C04: ['packages/core/src/studio-snapshot.test.ts'],
  C05: ['packages/core/src/run-authority.test.ts'],
  C06: ['packages/core/src/procedure-compiler.test.ts'],
  C07: [
    'packages/core/src/candidate-carrier.test.ts',
    'packages/runtime/src/candidate-artifact.test.ts',
  ],
  C08: ['packages/core/src/publication-recovery.test.ts'],
  C09: ['packages/core/src/delegated-continuation.test.ts'],
});

/**
 * The one root whose test files belong to **no** lane, and the reason.
 *
 * `examples/` holds fixture projects — `tiny-orders` and its scenario variants.
 * Their `*.test.ts` files are not proofs of Continuity: they are the **subject**
 * of proofs, the declared suite the product runs and reads a TAP report from. A
 * lane owning one would mean this repository's verification depended on a
 * fixture passing, which is the opposite of what the fixtures are for.
 *
 * It is named here rather than left to a walk that never visits the directory.
 * `C14` found the exemption real and unstated: ADR-0052 D-B claims **every**
 * test file in the repository is in exactly one lane, and three files were
 * outside the claim because nothing looked at them. The check now walks this
 * root too and fails **in both directions** — an unassigned file anywhere else,
 * and a lane that claims a file in here.
 */
export const FIXTURE_TEST_ROOT = 'examples';

/**
 * Directories a lane 1–3 proof may read from, relative to the workspace root.
 *
 * A package's own proofs read the workspace's sources and its committed
 * fixtures. They do **not** read `.continuity/` — this repository's own record —
 * or `docs/` — this repository's own prose. A claim about either is a self-host
 * claim, and lane 6 is where it belongs (ADR-0052 D-A.4).
 */
export const WORKSPACE_READABLE_ROOTS = Object.freeze(['packages', 'apps', 'examples']);
