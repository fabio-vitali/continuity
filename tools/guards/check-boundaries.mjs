#!/usr/bin/env node
// Boundary guards that a type checker cannot express.
//
// These are cheap, blunt, and run in `pnpm verify`. Each one corresponds to a
// rule in the operating contract that would otherwise only be a convention.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspaceRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

const SCANNED_ROOTS = ['packages', 'apps', 'tools', 'examples'];
const SCANNED_EXTENSIONS = ['.ts', '.tsx', '.mjs', '.js', '.json', '.md'];
const SKIPPED_DIRECTORIES = new Set(['node_modules', 'dist', 'coverage', '.git', 'schemas']);

/**
 * This repository is its own consumer, so the records Continuity writes about it
 * are committed and therefore in scope for the content guards. Only the
 * committed categories are scanned: `evidence/`, `diagnostics/`, and the lock
 * are git-ignored and may legitimately capture command output that contains a
 * local absolute path.
 */
const COMMITTED_RECORDS = [
  '.continuity/profile.json',
  '.continuity/ledger',
  // Consumer-owned: hand-written answers for the recorded channel, plus the
  // Case-bound submissions `continuity agent submit` writes. It is committed,
  // so it is held to the same content rules as everything else.
  '.continuity/recorded-answers.json',
  // Consumer-owned: this repository's own project-provenance Procedure
  // definitions. Continuity never writes them, but they are committed, which
  // is what puts them in scope for the content rules and for guard 10.
  '.continuity/procedures',
  // Consumer-owned: this repository's own committed Case proposals — an
  // increment's definition of done, reviewable in the diff. Continuity never
  // writes them either; committing them is what puts them under the three
  // content rules (guards 1, 2, and 8) the same way the profile and the
  // Procedures are.
  '.continuity/cases',
];
const RECORD_EXTENSIONS = ['.json', '.jsonl'];

const EVIDENCE_REPOSITORIES = ['continuity-lab', 'nestfolio'];

/**
 * The one file that may name an evidence repository: the opt-in real-consumer
 * runner (increment 10, ADR-0018). Its reach is read-only by construction
 * (`git rev-parse`, `git status`, `git archive`, `git ls-files`; the copy it
 * executes is a tracked-bytes archive extraction), it refuses to run without
 * CONTINUITY_REAL_CONSUMER=1, and it is never part of the verification chain.
 * Everything else stays banned from encoding a path into an evidence
 * repository.
 */
const EVIDENCE_REACH_ALLOWED_FILES = [join('tools', 'real-consumer', 'run-real-consumer.mjs')];

/**
 * Increment 3 invokes no model, spends nothing, and makes no network call. A
 * usable provider credential now exists on this machine, so that is a property
 * to enforce rather than an accident of the environment (ADR-0011, D3).
 *
 * The needles are assembled from fragments on purpose: written out whole, this
 * file would match its own guard, since `tools/` is one of the scanned roots.
 */
const CREDENTIAL_PATTERNS = [
  new RegExp(['sk', 'ant', '[a-z0-9-]{20,}'].join('-')),
  new RegExp(['ctx7sk', ''].join('-')),
];

/** Modules and calls that could reach the network from the product itself. */
const NETWORK_REACHES = [
  { needle: "from 'node:http'", label: 'imports node:http' },
  { needle: "from 'node:https'", label: 'imports node:https' },
  { needle: "from 'node:net'", label: 'imports node:net' },
  { needle: 'fetch(', label: 'calls fetch' },
];
const NETWORK_SCANNED_ROOTS = ['packages', 'apps'];

/**
 * The one file that may call `fetch`: the live Anthropic Messages adapter.
 * From increment 4 the hermeticity claim is reviewed configuration plus
 * guards, and this allowlist is the "guards" half of the network part.
 */
const FETCH_ALLOWED_FILES = [join('packages', 'runtime', 'src', 'anthropic-messages-source.ts')];

/**
 * The files that may read the provider credential from the environment: the
 * product composition root, and the opt-in live tests, each the composition
 * root of its own isolated fixture. The needle is a regex for an actual env
 * read — a message that merely names the variable is fine.
 */
const ENV_KEY_READ = new RegExp(`\\benv(?:\\.|\\[["'\`])${['ANTHROPIC', 'API_KEY'].join('_')}`);
const ENV_KEY_ALLOWED_FILES = [
  join('apps', 'continuity', 'src', 'composition.ts'),
  join('tools', 'live-test', 'live-call.livetest.ts'),
  join('tools', 'live-test', 'tier-smoke.livetest.ts'),
];

let failures = 0;

function guard(description, problems) {
  if (problems.length === 0) {
    console.log(`  ✓ ${description}`);
    return;
  }
  failures += 1;
  console.log(`  ✗ ${description}`);
  for (const problem of problems.slice(0, 10)) console.log(`      ${problem}`);
  if (problems.length > 10) console.log(`      … and ${problems.length - 10} more`);
}

function sourceFiles() {
  const files = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (SCANNED_EXTENSIONS.some((extension) => entry.name.endsWith(extension)))
        files.push(path);
    }
  };
  for (const root of SCANNED_ROOTS) {
    const path = join(workspaceRoot, root);
    if (existsSync(path)) walk(path);
  }
  return files;
}

/** The committed `.continuity/` records, or nothing before onboarding has run. */
function committedRecordFiles() {
  const files = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (RECORD_EXTENSIONS.some((extension) => entry.name.endsWith(extension)))
        files.push(path);
    }
  };
  for (const target of COMMITTED_RECORDS) {
    const path = join(workspaceRoot, target);
    if (!existsSync(path)) continue;
    if (statSync(path).isDirectory()) walk(path);
    else files.push(path);
  }
  return files;
}

console.log('Continuity — boundary guards\n');

// Source files and the committed records Continuity wrote about this
// repository are held to the same two content rules.
const files = [...sourceFiles(), ...committedRecordFiles()];

// 1. The evidence repositories are read-only. Nothing may import from them or
//    encode a path into them.
guard(
  'no source file or committed record reaches into an evidence repository',
  files
    .filter((file) => !EVIDENCE_REACH_ALLOWED_FILES.includes(relative(workspaceRoot, file)))
    .flatMap((file) => {
      const content = readFileSync(file, 'utf8');
      return EVIDENCE_REPOSITORIES.filter((name) =>
        content.includes(`WebstormProjects/${name}`),
      ).map((name) => `${relative(workspaceRoot, file)} mentions ${name}`);
    }),
);

// 2. Nothing that ships or that a consumer copies may embed this machine's
//    absolute workspace path.
guard(
  'no source file or committed record embeds the absolute workspace path',
  files
    .filter((file) => readFileSync(file, 'utf8').includes(workspaceRoot))
    .map((file) => relative(workspaceRoot, file)),
);

// 3. The published manifest carries no `workspace:` specifier and no private
//    package: everything is bundled, so it declares no dependency at all.
const publishedManifest = JSON.parse(
  readFileSync(join(workspaceRoot, 'apps', 'continuity', 'package.json'), 'utf8'),
);
guard('the published manifest declares no dependencies', [
  ...(publishedManifest.dependencies ? ['`dependencies` is present'] : []),
  ...(publishedManifest.devDependencies ? ['`devDependencies` is present'] : []),
  ...(JSON.stringify(publishedManifest).includes('workspace:')
    ? ['a `workspace:` specifier is present']
    : []),
  ...(JSON.stringify(publishedManifest).includes('@continuity/')
    ? ['a private package is referenced']
    : []),
]);

// 4. `core` declares ports and imports no node builtin. ESLint enforces this
//    too; the guard survives a lint configuration change.
const coreFiles = files.filter((file) =>
  relative(workspaceRoot, file).startsWith(join('packages', 'core')),
);
guard(
  'core imports no node builtin',
  coreFiles
    .filter((file) => /from '(node:[a-z/]+)'/.test(readFileSync(file, 'utf8')))
    .map((file) => relative(workspaceRoot, file)),
);

// 5. The untracked `.idea/` directory is preserved and stays ignored.
const ideaPath = join(workspaceRoot, '.idea');
const ideaProblems = [];
if (!existsSync(ideaPath) || !statSync(ideaPath).isDirectory()) {
  ideaProblems.push('.idea/ is missing');
} else {
  const tracked = spawnSync('git', ['ls-files', '--error-unmatch', '.idea'], {
    cwd: workspaceRoot,
    encoding: 'utf8',
  });
  if (tracked.status === 0) ideaProblems.push('.idea/ is tracked by git');
}
guard('the untracked .idea/ directory is preserved and ignored', ideaProblems);

// 6. Every package but the CLI stays private.
const privacyProblems = [];
for (const name of readdirSync(join(workspaceRoot, 'packages'))) {
  const manifest = join(workspaceRoot, 'packages', name, 'package.json');
  if (!existsSync(manifest)) continue;
  const parsed = JSON.parse(readFileSync(manifest, 'utf8'));
  if (parsed.private !== true) privacyProblems.push(`packages/${name} is not private`);
}
guard('every workspace package stays private', privacyProblems);

// 7. No environment file is tracked. A credential belongs in a git-ignored
//    `.env`; this repository has a public remote, so "ignored" has to be a
//    fact about the index rather than about `.gitignore`.
const tracked = spawnSync('git', ['ls-files'], { cwd: workspaceRoot, encoding: 'utf8' });
const trackedFiles = tracked.status === 0 ? tracked.stdout.split('\n').filter(Boolean) : [];
guard(
  'no environment file is tracked by git',
  trackedFiles.filter((file) => /(^|\/)\.env(\..+)?$/.test(file) && !file.endsWith('.example')),
);

// 8. Nothing tracked, and nothing Continuity recorded about this repository,
//    carries an API-key-shaped string.
guard(
  'no tracked file or committed record contains an API-key-shaped string',
  files.flatMap((file) => {
    const content = readFileSync(file, 'utf8');
    return CREDENTIAL_PATTERNS.filter((pattern) => pattern.test(content)).map(
      () => `${relative(workspaceRoot, file)} contains a credential-shaped string`,
    );
  }),
);

// 9. The product's only network reach is the single named live adapter. The
//    `fetch` call is permitted in exactly that file; the node network builtins
//    stay banned everywhere under `packages/` and `apps/`. Through increment 3
//    this guard proved hermeticity by construction; from increment 4 the claim
//    is hermetic by reviewed configuration plus guards, and this is one of the
//    guards.
guard(
  'the only network reach is the single named live adapter',
  files
    .filter((file) => {
      const path = relative(workspaceRoot, file);
      return NETWORK_SCANNED_ROOTS.some((root) => path.startsWith(`${root}/`));
    })
    .flatMap((file) => {
      const path = relative(workspaceRoot, file);
      const content = readFileSync(file, 'utf8');
      return NETWORK_REACHES.filter((reach) => content.includes(reach.needle))
        .filter((reach) => !(reach.needle === 'fetch(' && FETCH_ALLOWED_FILES.includes(path)))
        .map((reach) => `${path} ${reach.label}`);
    }),
);

// 10. No tracked Procedure definition or fixture is answered by a live
//     catalog entry. Every Procedure the verification chain can touch
//     replays; a consumer chooses the live path by publishing a reviewed
//     Procedure version, and this repository publishes none. A Procedure's
//     binding `model.catalog_id` is what selects who answers; the advisory
//     `requested` field is deliberately exempt — nothing enforces it, so it
//     can make nothing live.
//
//     From increment 5 this covers `.continuity/procedures/` too: a project
//     Procedure file is a Procedure definition, and this repository is its own
//     consumer. Opening the live path to consumers does not open it here.
const shippedCatalog = JSON.parse(
  readFileSync(
    join(workspaceRoot, 'packages', 'runtime', 'models', 'model-catalog.1.2.0.json'),
    'utf8',
  ),
);
const liveEntryIds = shippedCatalog.models
  .filter((model) => model.answered_via?.channel === 'anthropic-messages')
  .map((model) => model.id);
const procedureFiles = files.filter((file) => file.endsWith('.procedure.json'));
const fixtureFiles = [
  ...files.filter((file) => {
    const path = relative(workspaceRoot, file);
    return (
      !path.endsWith('.procedure.json') &&
      ((path.startsWith('examples/') && path.endsWith('.json')) ||
        path.endsWith('recorded-answers.json'))
    );
  }),
  ...committedRecordFiles(),
];
guard(
  'no tracked Procedure definition or fixture is answered by a live catalog entry',
  liveEntryIds.length === 0
    ? ['the shipped catalog declares no live entry, so this guard is guarding nothing']
    : [
        ...procedureFiles.flatMap((file) => {
          const definition = JSON.parse(readFileSync(file, 'utf8'));
          return (definition.steps ?? [])
            .filter((step) => liveEntryIds.includes(step.model?.catalog_id))
            .map(
              (step) =>
                `${relative(workspaceRoot, file)} step "${step.step_id}" is answered by live ` +
                `entry ${step.model.catalog_id}`,
            );
        }),
        ...fixtureFiles.flatMap((file) => {
          const content = readFileSync(file, 'utf8');
          const path = relative(workspaceRoot, file);
          // Committed records may legitimately carry a live id in the advisory
          // `requested` position the Run records. What none may carry is a
          // record *answered* by one: the binding `model_id` and
          // `model.catalog_id` positions, which is what the structural walk
          // below flags while skipping the `requested` subtree.
          if (!path.startsWith('.continuity/')) {
            return liveEntryIds
              .filter((id) => content.includes(id))
              .map((id) => `${path} names live entry ${id}`);
          }
          const documents = path.endsWith('.jsonl')
            ? content
                .split('\n')
                .filter((line) => line.trim().length > 0)
                .map((line) => JSON.parse(line))
            : [JSON.parse(content)];
          return documents
            .flatMap((document) => liveBindings(document))
            .map((id) => `${path} is answered by live entry ${id}`);
        }),
      ],
);

/** Live ids in binding positions, with the advisory `requested` subtree skipped. */
function liveBindings(node, found = []) {
  if (Array.isArray(node)) {
    for (const item of node) liveBindings(item, found);
    return found;
  }
  if (node === null || typeof node !== 'object') return found;
  if (typeof node.model_id === 'string' && liveEntryIds.includes(node.model_id)) {
    found.push(node.model_id);
  }
  if (typeof node.model?.catalog_id === 'string' && liveEntryIds.includes(node.model.catalog_id)) {
    found.push(node.model.catalog_id);
  }
  for (const [key, value] of Object.entries(node)) {
    if (key !== 'requested') liveBindings(value, found);
  }
  return found;
}

// 11. Only the two named composition roots read the provider credential from
//     the environment. Everything else receives it as an injected opaque value
//     or does not see it at all.
guard(
  'nothing outside the composition roots reads the provider credential',
  files
    .filter((file) => !ENV_KEY_ALLOWED_FILES.includes(relative(workspaceRoot, file)))
    .filter((file) => ENV_KEY_READ.test(readFileSync(file, 'utf8')))
    .map((file) => `${relative(workspaceRoot, file)} reads the credential from the environment`),
);

console.log(failures === 0 ? '\nAll guards passed.' : `\n${failures} guard(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
