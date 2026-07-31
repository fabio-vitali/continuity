#!/usr/bin/env node
// Boundary guards that a type checker cannot express.
//
// These are cheap, blunt, and run in `pnpm verify`. Each one corresponds to a
// rule in the operating contract that would otherwise only be a convention.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const guardFile = fileURLToPath(import.meta.url);
const workspaceRoot = dirname(dirname(dirname(guardFile)));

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

/**
 * Both consumer repositories stay listed — Nestfolio included, although since
 * increment 11 it is an owner-authorized testbed rather than read-only
 * evidence: that authorization governs what a development session may do in
 * Fabio's repository, never what this repository's files may encode.
 * Continuity stays portable and independent of any consumer's location; the
 * opt-in real-consumer runner takes its source root from the environment only
 * (ADR-0019 D-E), so this guard holds with zero exceptions.
 */
const EVIDENCE_REPOSITORIES = ['continuity-lab', 'nestfolio'];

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
  // The tracker provider's own shapes, from increment 20: a fine-grained
  // token, and the five classic prefixes. Same rule, same assembly — written
  // out whole they would match here.
  new RegExp([['github', 'pat'].join('_'), '[A-Za-z0-9_]{30,}'].join('_')),
  new RegExp([['gh', '[pousr]'].join(''), '[A-Za-z0-9]{30,}'].join('_')),
];

const NETWORK_SCANNED_ROOTS = ['packages', 'apps'];

/**
 * The **three** files that may call `fetch`, each a named live adapter: the
 * Anthropic Messages adapter (increment 4), the GitHub issues adapter
 * (increment 20), and the GitHub publication adapter (increment 21) — the only
 * file in the product that can change anything at a provider. From increment 4
 * the hermeticity claim is reviewed configuration plus guards, and this
 * allowlist is the "guards" half of the network part. Three is the count, and
 * the guard prints it: it went from one to two in increment 20 and from two to
 * three in increment 21, and **it did not move in increment 25**.
 */
const FETCH_ALLOWED_FILES = [
  join('packages', 'runtime', 'src', 'anthropic-messages-source.ts'),
  join('packages', 'runtime', 'src', 'github-issues-source.ts'),
  join('packages', 'runtime', 'src', 'github-publication.ts'),
];

/**
 * The **one** file that may open a socket to listen on (increment 25,
 * ADR-0033 D-J). This is guard 9's first narrowing since it was written, and it
 * is an ADR headline rather than a line in a diff.
 *
 * It lives under `apps/continuity/src/` — the composition root's own surface,
 * never `packages/` — so **no library gains the ability to open a socket**, and
 * a second entry would be a product decision. What the guard still refuses is
 * everything that matters: outbound HTTP from anywhere but the three named
 * adapters, any TLS or raw-socket reach at all, and any network reach whatsoever
 * from the browser bundle.
 */
const NODE_HTTP_ALLOWED_FILES = [join('apps', 'continuity', 'src', 'studio-server.ts')];

/**
 * Modules and calls that could reach the network from the product itself, each
 * with its own allowlist. `node:https` and `node:net` have none and never have:
 * a TLS profile and a raw socket are both outside what §2's scale argument
 * admits, and both would arrive with their own increment.
 */
const NETWORK_REACHES = [
  { needle: "from 'node:http'", label: 'imports node:http', allowed: NODE_HTTP_ALLOWED_FILES },
  { needle: "from 'node:https'", label: 'imports node:https', allowed: [] },
  { needle: "from 'node:net'", label: 'imports node:net', allowed: [] },
  { needle: 'fetch(', label: 'calls fetch', allowed: FETCH_ALLOWED_FILES },
];

/**
 * The browser bundle's allowlist under guard 9 is **zero**, on every needle, and
 * that is asserted rather than left to be true by accident. It is what keeps
 * ADR-0031 D-L's sentence exact after the page learned to act: the bundle cannot
 * call `fetch`, so it cannot become a client of anything — which is why the
 * write path is a native form post (ADR-0033 D-G).
 */
const STUDIO_BUNDLE_PREFIX = join('apps', 'studio');

/**
 * The files that may read a provider credential from the environment: the
 * product composition root, and the opt-in live tests, each the composition
 * root of its own isolated fixture. The needles are regexes for an actual env
 * read — a message that merely names a variable is fine.
 *
 * From increment 20 this covers the tracker credential too, under both names
 * (ADR-0028 D-G). Everything else receives a credential as an injected opaque
 * value or does not see one at all.
 */
const ENV_KEY_READS = [
  new RegExp(`\\benv(?:\\.|\\[["'\`])${['ANTHROPIC', 'API_KEY'].join('_')}`),
  new RegExp(`\\benv(?:\\.|\\[["'\`])${['CONTINUITY', 'GITHUB', 'TOKEN'].join('_')}`),
  new RegExp(`\\benv(?:\\.|\\[["'\`])${['GITHUB', 'TOKEN'].join('_')}`),
  // The publish credential (increment 21). It is the sharpest of the three: a
  // file that could read it could open a pull request nobody authorised.
  new RegExp(`\\benv(?:\\.|\\[["'\`])${['CONTINUITY', 'GITHUB', 'PUBLISH', 'TOKEN'].join('_')}`),
];
const ENV_KEY_ALLOWED_FILES = [
  join('apps', 'continuity', 'src', 'composition.ts'),
  join('tools', 'live-test', 'live-call.livetest.ts'),
  join('tools', 'live-test', 'tier-smoke.livetest.ts'),
  // The opt-in real-tracker poll, on the same footing as the live tests: it is
  // the composition root of its own isolated fixture, it reads the variable
  // only to refuse loudly before packing anything, and it hands the value to
  // nothing but the child's inherited environment. The **product** claim this
  // guard makes is untouched — no file under `packages/` or `apps/` gains an
  // exception, and none ever has.
  join('tools', 'real-consumer', 'poll-real-tracker.mjs'),
];

/**
 * The credentials Continuity itself reads. No reviewed `env_allowlist` in any
 * tracked file or committed record may name one: a command's environment is
 * built from that list, so it is the only door, and §4.6's clause "never
 * enter … any agent's environment" is kept there. The product refuses one at
 * `init` and `init --accept` identically; this guard is the second half, over
 * what is already committed.
 */
const CREDENTIAL_VARIABLES = [
  ['CONTINUITY', 'GITHUB', 'PUBLISH', 'TOKEN'].join('_'),
  ['CONTINUITY', 'GITHUB', 'TOKEN'].join('_'),
  ['GITHUB', 'TOKEN'].join('_'),
  ['ANTHROPIC', 'API_KEY'].join('_'),
];

/**
 * The application module `continuity poll` is implemented in, and the only
 * imports it may carry. Propose-only is structural: a poll reaches the Signal
 * Gateway and read-only queries, and nothing that opens, accepts, or starts
 * anything. The type checker cannot express "this module may not import that
 * one", so this guard does.
 *
 * **Since `C10` this guard says which half of the property is its own**
 * (ADR-0049 D-H). `pollTracker` takes `PollPorts`, so three of the four modules
 * below are refused by the type checker too, and refused *by capability*: a Case
 * needs Check definitions, a Run needs the aggregate, and accepting a Procedure
 * needs definitions. For those three this guard is defence in depth and no
 * clause was struck, because a redundant refusal costs nothing and a struck one
 * cannot come back.
 *
 * **The fourth is this guard's own work and nothing else's.** Accepting a
 * Project Profile needs `profiles`, `ids`, `digest` and one write session, and a
 * poll holds all four — it reads the accepted Profile, and a write session's
 * prologue repairs an interrupted materialization. The compiler refuses it today
 * only because `acceptProfileProposal` still declares the aggregate, which is a
 * declaration being wider than its need rather than a boundary.
 *
 * `capability-boundaries.test.ts` carries one type-level fixture per string and
 * is where "which is which" is checked rather than asserted here.
 */
const POLL_MODULE = join('packages', 'core', 'src', 'application', 'tracker.ts');
const POLL_FORBIDDEN_IMPORTS = ['./cases.js', './runs.js', './onboarding.js', './procedures.js'];

/**
 * **The escape hatch no type can close** (ADR-0049 D-G).
 *
 * A narrowed port surface is defeated by one cast: `ports as unknown as
 * ApplicationPorts` hands a module every capability its type says it does not
 * have, and a suppression directive does the same for one line. A type can make
 * the cast **necessary** — the widening fixtures prove it is — and only a lexical
 * check can refuse the cast itself.
 *
 * It is applied to the two modules whose claims review finding R5 named, and to
 * those alone. That bound is deliberate and is the honest limit: this is not a
 * repository-wide prohibition on casting, and a module outside these two can
 * still write one.
 *
 * The needles are assembled from fragments, exactly as guards 8, 11, 12, 14, 16,
 * 17 and 18 assemble theirs, so this file does not match its own guard.
 */
const NARROWED_SURFACE_ESCAPES = [
  {
    needle: ['as ', 'Application', 'Ports'].join(''),
    label: 'casts back to the aggregate port surface',
  },
  { needle: ['@ts-', 'ignore'].join(''), label: 'suppresses a type error' },
  { needle: ['@ts-', 'expect', '-error'].join(''), label: 'suppresses a type error' },
];

/**
 * Everything the product may never do at a provider or to a ref (ADR-0029 D-L).
 * `may not merge` is a sentence in a Decision a human reads; this is what makes
 * it a property of the code. Two operations change anything at the provider —
 * create the candidate ref, and open the pull request — and a third cannot be
 * written without tripping this.
 *
 * The needles are assembled from fragments, exactly as guards 8, 11 and 12
 * assemble theirs: written out whole, this file would match its own guard.
 *
 * **Its limit, stated rather than discovered:** it matches literals, so a string
 * composed at runtime from fragments would pass it — the same limit every needle
 * guard here has. What it defends against is the ordinary way such a call gets
 * written, which is the way it would actually get written. The structural half
 * is the port: the publication port declares the two write operations and there
 * is nowhere for a third, and no surface, Procedure, Brief or worker output can
 * reach past them.
 */
const FORBIDDEN_EFFECTS = [
  { needle: ['/', 'merge'].join(''), label: 'reaches a merge endpoint' },
  { needle: ['/', 'comments'].join(''), label: 'reaches a comments endpoint' },
  { needle: ['/', 'reviews'].join(''), label: 'reaches a reviews endpoint' },
  { needle: ['/', 'labels'].join(''), label: 'reaches a labels endpoint' },
  { needle: `'${['PA', 'TCH'].join('')}'`, label: 'names a PATCH request' },
  { needle: `'${['DEL', 'ETE'].join('')}'`, label: 'names a DELETE request' },
  { needle: `'${['P', 'UT'].join('')}'`, label: 'names a PUT request' },
  { needle: ['--', 'force'].join(''), label: 'names a force flag' },
  { needle: ['--', 'delete'].join(''), label: 'names a delete flag' },
  { needle: ['+', 'refs/'].join(''), label: 'names a force-prefixed refspec' },
];

/**
 * The Studio bundle carries no domain logic (ADR-0031 D-L). It is the
 * structural half of "one application layer, many surfaces", and it is the risk
 * ADR-0003 names by its own name: _equivalent surfaces must not evolve into
 * independent implementations of the Case lifecycle_. A convention cannot hold
 * that; a guard can.
 *
 * The scope is `apps/studio/src/` — the browser bundle, and nothing else. The
 * component tests build their inputs with the real engine and therefore import
 * the domain; they live outside `src/` so that this guard's claim stays a claim
 * about what ships in the page.
 */
const STUDIO_BUNDLE_ROOT = join('apps', 'studio', 'src');
const STUDIO_FORBIDDEN_IMPORTS = [
  '@continuity/core',
  '@continuity/storage',
  '@continuity/runtime',
  '@continuity/project',
];

/**
 * The served surface reaches nothing that runs, publishes, or accepts an
 * artefact (ADR-0033 D-J). Modelled directly on guard 13 — the poll's forbidden
 * imports — which is the pattern this repository has already proven.
 *
 * Increment 25 gives one surface a command, and this is what keeps that surface
 * from growing a second one by accident. Invariant 2's line is held
 * structurally: the module can send exactly one act, and it cannot import
 * anything that would let it send another.
 */
const SERVED_MODULE = join('apps', 'continuity', 'src', 'studio-server.ts');

/**
 * Everything it may name from the application layer, and nothing else. It may
 * not import anything that starts a Run, opens a Case, polls a tracker, accepts
 * a Procedure, a Brief or a Profile, or submits an answer — and the allowlist is
 * the whole of what it can reach, so a new capability cannot arrive unnoticed.
 */
const SERVED_ALLOWED_IMPORTS = {
  '@continuity/core': [
    'acceptCaseCommand',
    'assertDecisionReasonCode',
    // The two composed reads this surface performs (ADR-0043 D-A, D-B): one
    // whole document for a page, and one Case's proposed act for the endpoint's
    // own preflight. Each opens its own read session, takes no lock and appends
    // nothing; the surface no longer constructs a session of its own, so
    // `buildStudioSnapshot` and `withReadSession` left this list in `C04`.
    'readStudioSnapshot',
    'readStudioCaseAct',
    'ContinuityError',
    // `UsageError` and `PersistenceError` left this list in `C10`: the module
    // imports neither, and an allowlist entry nothing uses permits a capability
    // for no reason. `ContinuityError` stays because the handler catches it.
    // The ports one request's session is handed. It was `ApplicationPorts` until
    // `C10`; the type is now the whole of what this surface can do (ADR-0049).
    'StudioSurfacePorts',
    'CommandEnvelope',
    'StudioSnapshotOptions',
  ],
  // The infrastructure packages hold the live adapters, the publication port
  // and the scanner. The served surface reaches none of them: it is handed
  // composed ports and a template string, and that is all it ever sees.
  '@continuity/storage': [],
  '@continuity/runtime': [],
  '@continuity/project': [],
};

/**
 * The second clause: the served module **never names a permission to publish**.
 * No field, no flag, no scope entry — a request carrying one is refused by the
 * body allowlist, and this is what keeps the refusal structural rather than
 * remembered.
 *
 * The needles are assembled from fragments, exactly as guards 8, 11, 12 and 14
 * assemble theirs, so this file does not match its own guard.
 */
const PUBLISH_GRANT_NEEDLES = [
  ['may', 'publish'].join('_'),
  ['may', 'Publish'].join(''),
  ['--may', 'publish'].join('-'),
  ['publish', 'github'].join(':'),
  ['publishScope', 'Entry'].join(''),
  ['publishGrant', 'Sentence'].join(''),
];

/**
 * **Guard 17: the resume plan is derived from the record alone** (ADR-0034 D-M).
 *
 * Modelled on guard 16's two-clause shape, and it holds the load-bearing claim
 * of the whole resumption design: **a continuation is decided by product truth
 * and by nothing that could be missing, pruned, or on another machine.**
 *
 * What that rules out, in order of how badly it would bite:
 *
 * - **no evidence payload.** `.continuity/evidence/` is git-ignored, local,
 *   disposable optional telemetry. The operating contract says failure to
 *   retain it never changes a Run outcome, and the converse binds just as
 *   hard — no Run outcome may ever depend on it;
 * - **no filesystem and no path.** A module that cannot name `node:fs` or
 *   `node:path` cannot read a file, so "from the record alone" is a property
 *   rather than a habit;
 * - **no workspace, no commands, no provider, no model.** It holds no port at
 *   all: it is handed a projection and two definitions, and that is everything
 *   it ever sees.
 */
const RESUME_PLAN_MODULE = join('packages', 'core', 'src', 'application', 'resume-plan.ts');

/** Every module the plan may import, and nothing else. */
const RESUME_PLAN_ALLOWED_IMPORTS = [
  '@continuity/contracts/runtime',
  '../errors.js',
  '../projection.js',
];

/**
 * What its source may never name. Assembled from fragments, exactly as guards 8,
 * 11, 12, 14 and 16 assemble theirs, so this file does not match its own guard.
 */
const RESUME_PLAN_FORBIDDEN_NEEDLES = [
  { needle: ['node', 'fs'].join(':'), label: 'names the filesystem' },
  { needle: ['node', 'path'].join(':'), label: 'names path resolution' },
  { needle: ['Application', 'Ports'].join(''), label: 'names the port surface' },
  { needle: ['ports', ''].join('.'), label: 'reaches a port' },
  { needle: ['evidence', 'read'].join('.'), label: 'reads an evidence payload' },
  { needle: ['evidence', 'has'].join('.'), label: 'probes for an evidence payload' },
  { needle: ['', 'workspace'].join('.'), label: 'names a workspace' },
  { needle: ['', 'commands'].join('.'), label: 'names a command runner' },
  { needle: ['', 'publication'].join('.'), label: 'names the publication port' },
  { needle: ['', 'models'].join('.'), label: 'names the model port' },
];

/**
 * **Guard 18: a Check about a delegated change never reads the worker's account
 * of it** (ADR-0035 D-J).
 *
 * Modelled on guard 16's and guard 17's two-clause shape, over the module that
 * evaluates the scope Check. What it holds is ADR-0025 D-E's claim — the
 * worker's account of its own work is recorded and never believed — extended to
 * the one place it was never tested. Until this increment nothing in the product
 * *could* believe it, because no Check read a delegated step at all. This is the
 * first Check that judges a delegated worker, and the guard is what keeps
 * "judged by the runner's observation" structural rather than careful.
 *
 * What it rules out, in order of how badly it would bite:
 *
 * - **nothing the worker said.** Its standard output, its standard error, and
 *   any answer an agent step recorded. A verdict that read one would be a
 *   verdict the subject wrote;
 * - **no filesystem and no path.** A module that cannot name `node:fs` or
 *   `node:path` cannot open the clone and look, so "it judges the recorded list"
 *   is a property rather than a habit;
 * - **no port surface at all.** No command runner, no publication port, no model
 *   port, no workspace. It is handed a request and returns a verdict.
 */
const CHANGE_SCOPE_MODULE = join('packages', 'runtime', 'src', 'change-scope-check.ts');

/** Every module the evaluator may import, and nothing else. */
const CHANGE_SCOPE_ALLOWED_IMPORTS = ['@continuity/core'];

/**
 * What its source may never name. Assembled from fragments, exactly as guards 8,
 * 11, 12, 14, 16 and 17 assemble theirs, so this file does not match its own
 * guard.
 */
const CHANGE_SCOPE_FORBIDDEN_NEEDLES = [
  { needle: ['worker', 'stdout'].join('-'), label: "names the worker's own output" },
  { needle: ['worker', 'stderr'].join('-'), label: "names the worker's own error stream" },
  { needle: ['worker', 'Stdout'].join(''), label: "names the worker's own output" },
  { needle: ['worker', 'Stderr'].join(''), label: "names the worker's own error stream" },
  { needle: ['agent', 'result'].join('_'), label: "names an agent step's recorded result" },
  { needle: ['agent', 'Answer'].join(''), label: "names an agent step's answer" },
  { needle: ['node', 'fs'].join(':'), label: 'names the filesystem' },
  { needle: ['node', 'path'].join(':'), label: 'names path resolution' },
  { needle: ['Application', 'Ports'].join(''), label: 'names the port surface' },
  { needle: ['ports', ''].join('.'), label: 'reaches a port' },
  { needle: ['', 'workspace'].join('.'), label: 'names a workspace' },
  { needle: ['', 'commands'].join('.'), label: 'names a command runner' },
  { needle: ['', 'publication'].join('.'), label: 'names the publication port' },
  { needle: ['', 'models'].join('.'), label: 'names the model port' },
];

/**
 * **Guard 19: a new scenario enters through the engine, and the bespoke list
 * only shrinks** (ADR-0040 D-D).
 *
 * The two validation ladders grew from 484 lines to 12,372 in eight days, not by
 * carelessness but by construction: a scenario was written twice as a
 * hand-cloned function that built its own fixture before it said anything about
 * the product. `C01` replaced that with one declarative engine and ported five
 * scenarios; this guard is what stops the forty-one that remain from becoming
 * forty-two.
 *
 * **A ratchet, not a prohibition.** The list below is the porting backlog, in
 * code, checked at every `pnpm verify`, and it is enforced in **both**
 * directions:
 *
 * - a driver the ladders define and the list does not name is a **new** bespoke
 *   scenario, and it fails;
 * - a name the list carries and the ladders no longer define is a **retired**
 *   one that was not struck off, and it fails too — so the list cannot silently
 *   go stale, and it shrinks in lockstep with the porting.
 *
 * **What counts as a bespoke driver** is deliberately not a naming convention:
 * it is a top-level function in a ladder file that **builds its own fixture**.
 * That is the work the engine now does, so a function still doing it by hand is
 * exactly what this guard is for. The engine's own entry points
 * (`runScenarioViaEngine` and the three beside it) build nothing and are not
 * matched, which is why they need no exception.
 *
 * The terminal state — an empty list, and neither ladder defining one — is a
 * property worth keeping, so this guard is not scaffolding awaiting a
 * retirement path (`deferral-and-build-order-status.md` §4).
 */
const LADDER_FILES = [
  join('tools', 'consumer-test', 'run-consumer-test.mjs'),
  join('tools', 'demo', 'run-demo.mjs'),
];

/** Making one of these calls is what makes a function a scenario driver. */
const FIXTURE_BUILDERS = [
  'prepareConsumer(',
  'prepareTrackedBytesCopy(',
  'buildTwinSource(',
  'buildDelegationSource(',
];

/**
 * The forty-one bespoke scenario drivers `C01` did not port, and the whole of
 * the backlog. **This list may only shrink.** A session that ports one strikes
 * it off here in the same commit; a session that adds one has left the program.
 */
const BESPOKE_SCENARIO_DRIVERS = [
  'runProjectProcedureScenario',
  'runNestfolioOnboardingScenario',
  'runGrownConsumerScenario',
  'runSpecTwinScenario',
  'runTapMoveScenario',
  'runCommittedAcceptanceScenario',
  'runCommittedRunHistoryScenario',
  'runDelegatedRunScenario',
  'runEscapingWorkerScenario',
  'runFrontDoorScenario',
  'runCandidateScenario',
  'runConcurrentOperationScenario',
  'runSecondReaderScenario',
  'runSecondWriterScenario',
  'runContinuedAttemptScenario',
  'runDeclaredScopeScenario',
  'runAskedToReviewScenario',
  'runBodyMovedScenario',
  'runLineThatFindsNothingScenario',
  'runSpentGrantScenario',
  'playScenarioE',
  'playScenarioF',
  'playScenarioH',
  'playScenarioI',
  'playScenarioJ',
  'playScenarioK',
  'playScenarioL',
  'playScenarioM',
  'playScenarioN',
  'playScenarioO',
  'playScenarioP',
  'playScenarioQ',
  'playScenarioR',
  'playScenarioS',
  'playScenarioT',
  'playScenarioU',
  'playScenarioV',
  'playScenarioW',
  'playScenarioX',
  'playScenarioY',
  'playSelfRescan',
];

/** Every top-level function in a ladder file that builds its own fixture. */
function bespokeScenarioDrivers(source) {
  const found = [];
  for (const match of source.matchAll(/^(?:async )?function ([A-Za-z0-9_]+)\s*\(/gm)) {
    const start = match.index ?? 0;
    const length = source.slice(start).search(/\n\}\n/);
    const body = length === -1 ? source.slice(start) : source.slice(start, start + length);
    if (FIXTURE_BUILDERS.some((builder) => body.includes(builder))) found.push(match[1] ?? '');
  }
  return found;
}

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

// 1. Nothing in this repository encodes a path into a consumer repository —
//    no import, no default, no fragment-assembled reach. Zero exceptions.
guard(
  'no source file or committed record reaches into an evidence repository',
  files.flatMap((file) => {
    const content = readFileSync(file, 'utf8');
    return EVIDENCE_REPOSITORIES.filter((name) => content.includes(`WebstormProjects/${name}`)).map(
      (name) => `${relative(workspaceRoot, file)} mentions ${name}`,
    );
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

// 9. The product's only network reach is the two named live adapters. The
//    `fetch` call is permitted in exactly those files; the node network
//    builtins stay banned everywhere under `packages/` and `apps/`. Through
//    increment 3 this guard proved hermeticity by construction; from increment
//    4 the claim is hermetic by reviewed configuration plus guards, and this is
//    one of the guards. The count is stated rather than implied: it went from
//    one file to two in increment 20, and any third is a decision.
//     Increment 25 narrowed it for the first time: `node:http` gains an
//     allowlist of exactly one file, the served surface, under
//     `apps/continuity/src/`. The counts are printed rather than implied, so a
//     reader sees the shape of the boundary and not only its verdict.
guard(
  `the network reach is bounded: ${NETWORK_REACHES.map(
    (reach) => `${reach.label.replace(/^(imports|calls) /, '')} ${reach.allowed.length}`,
  ).join(', ')}` +
    ` — outbound live adapters ${FETCH_ALLOWED_FILES.map((file) => basename(file)).join(', ')};` +
    ` listening socket ${NODE_HTTP_ALLOWED_FILES.map((file) => basename(file)).join(', ')};` +
    ` ${STUDIO_BUNDLE_PREFIX}/ allowlist 0`,
  [
    ...files
      .filter((file) => {
        const path = relative(workspaceRoot, file);
        return NETWORK_SCANNED_ROOTS.some((root) => path.startsWith(`${root}/`));
      })
      .flatMap((file) => {
        const path = relative(workspaceRoot, file);
        const content = readFileSync(file, 'utf8');
        return NETWORK_REACHES.filter((reach) => content.includes(reach.needle))
          .filter((reach) => !reach.allowed.includes(path))
          .map((reach) => `${path} ${reach.label}`);
      }),
    // The bundle's own allowlist is zero on every needle, asserted rather than
    // left true by accident: an entry under `apps/studio` would silently undo
    // the sentence guard 15 and this guard hold together.
    ...NETWORK_REACHES.flatMap((reach) =>
      reach.allowed
        .filter((path) => path.startsWith(`${STUDIO_BUNDLE_PREFIX}/`))
        .map((path) => `${path} is allowlisted for "${reach.label}" inside the browser bundle`),
    ),
  ],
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

// 11. Only the named composition roots read a provider credential from the
//     environment — the model provider's key and, from increment 20, the
//     tracker's under both names. Everything else receives one as an injected
//     opaque value or does not see one at all.
guard(
  'nothing outside the composition roots reads a provider credential',
  files
    .filter((file) => !ENV_KEY_ALLOWED_FILES.includes(relative(workspaceRoot, file)))
    .flatMap((file) => {
      const content = readFileSync(file, 'utf8');
      return ENV_KEY_READS.filter((pattern) => pattern.test(content)).map(
        () => `${relative(workspaceRoot, file)} reads a credential from the environment`,
      );
    }),
);

// 12. No reviewed environment list, in any tracked file or committed record,
//     names a credential Continuity itself reads. A command's environment is
//     built from that list, so it is the only door — and §4.6's clause "never
//     enter … any agent's environment" is kept there. The product refuses one
//     at `init` and `init --accept` identically (ADR-0028 D-H); this is the
//     second half, over what is already committed.
guard('no reviewed environment list hands over a credential Continuity reads', [
  // Structurally, over every `env_allowlist` array in a JSON document.
  ...files
    .filter((file) => RECORD_EXTENSIONS.some((extension) => file.endsWith(extension)))
    .flatMap((file) => {
      const path = relative(workspaceRoot, file);
      const content = readFileSync(file, 'utf8');
      if (!content.includes('env_allowlist')) return [];
      let documents;
      try {
        documents = file.endsWith('.jsonl')
          ? content
              .split('\n')
              .filter((line) => line.trim().length > 0)
              .map((line) => JSON.parse(line))
          : [JSON.parse(content)];
      } catch {
        return [];
      }
      return documents
        .flatMap((document) => credentialAllowlists(document))
        .map((name) => `${path} hands ${name} to a bound command`);
    }),
  // Textually, over the flag a human would type into a fixture or a script.
  ...files
    .flatMap((file) => {
      const path = relative(workspaceRoot, file);
      const content = readFileSync(file, 'utf8');
      return content
        .split('\n')
        .filter((line) => line.includes('command-env'))
        .flatMap((line) =>
          CREDENTIAL_VARIABLES.filter((name) => line.includes(name)).map(
            (name) => `${path} reviews ${name} into a bound command's environment`,
          ),
        );
    })
    .filter((problem) => !problem.startsWith(relative(workspaceRoot, guardFile))),
]);

/** Every credential variable named inside an `env_allowlist` array. */
function credentialAllowlists(node, found = []) {
  if (Array.isArray(node)) {
    for (const item of node) credentialAllowlists(item, found);
    return found;
  }
  if (node === null || typeof node !== 'object') return found;
  const allowlist = node.env_allowlist;
  if (Array.isArray(allowlist)) {
    for (const name of allowlist) {
      if (CREDENTIAL_VARIABLES.includes(name)) found.push(name);
    }
  }
  for (const value of Object.values(node)) credentialAllowlists(value, found);
  return found;
}

// 13. The poll opens, accepts, and authorizes nothing — structurally. The
//     module `continuity poll` is implemented in reaches the Signal Gateway
//     and read-only queries, and may not import a module that opens a Case,
//     accepts one, or starts a Run. A type checker cannot express "this module
//     may not import that one", so this does; the ledger-footprint test in
//     `tracker.test.ts` proves the same property from the other side.
//
//     Since `C10` it carries a second clause — the module never casts its
//     narrowed port surface back to the aggregate — and its constant above
//     records which of the four imports the type checker now refuses on its own
//     and which one it cannot (ADR-0049 D-H).
const pollSource = existsSync(join(workspaceRoot, POLL_MODULE))
  ? readFileSync(join(workspaceRoot, POLL_MODULE), 'utf8')
  : null;
guard(
  'the poll reaches nothing that opens, accepts, or authorises',
  pollSource === null
    ? [`${POLL_MODULE} is missing, so this guard is guarding nothing`]
    : [
        ...POLL_FORBIDDEN_IMPORTS.filter((module) =>
          new RegExp(`from '${module.replace('.', '\\.')}'`).test(pollSource),
        ).map((module) => `${POLL_MODULE} imports ${module}`),
        ...NARROWED_SURFACE_ESCAPES.filter((entry) => pollSource.includes(entry.needle)).map(
          (entry) => `${POLL_MODULE} ${entry.label}`,
        ),
      ],
);

// 14. The product cannot merge, close, delete, or comment — and cannot force a
//     push or reach outside its own candidate namespace. This is what makes
//     "may not merge" a fact about the code rather than a promise in prose
//     (ADR-0029 D-L). The publication port declares exactly two operations that
//     change anything at a provider; this guard is what keeps a third from
//     being written, in any tracked source under `packages/` or `apps/`.
//
//     The needles are assembled from fragments on purpose: written out whole,
//     this file would match its own guard, since `tools/` is a scanned root.
guard(
  'the product cannot merge, close, delete, or comment, and cannot force a push',
  files
    .filter((file) => {
      const path = relative(workspaceRoot, file);
      return NETWORK_SCANNED_ROOTS.some((root) => path.startsWith(`${root}/`));
    })
    .flatMap((file) => {
      const path = relative(workspaceRoot, file);
      const content = readFileSync(file, 'utf8');
      return FORBIDDEN_EFFECTS.filter((effect) => content.includes(effect.needle)).map(
        (effect) => `${path} ${effect.label}`,
      );
    }),
);

// 15. The Studio bundle carries no domain logic. Studio consumes one typed
//     snapshot and renders it; it does not know what a Case is, cannot compute
//     a lifecycle, and cannot become a second implementation of one. Together
//     with guard 9 — which already refuses `fetch` and the node network
//     builtins under `apps/` — this is what makes "a second reader, and no
//     second writer" a fact about the code.
const studioBundleFiles = files.filter((file) =>
  relative(workspaceRoot, file).startsWith(`${STUDIO_BUNDLE_ROOT}/`),
);
guard(
  'the Studio bundle carries no domain logic',
  studioBundleFiles.length === 0
    ? [`${STUDIO_BUNDLE_ROOT}/ is missing, so this guard is guarding nothing`]
    : studioBundleFiles.flatMap((file) => {
        const path = relative(workspaceRoot, file);
        const content = readFileSync(file, 'utf8');
        return STUDIO_FORBIDDEN_IMPORTS.filter((module) =>
          new RegExp(`from '${module}(/[a-z-]+)?'`).test(content),
        ).map((module) => `${path} imports ${module}`);
      }),
);

// 16. The served surface reaches nothing that runs, publishes, or accepts an
//     artefact. Three clauses since `C10`: what it may import from the
//     application layer is a short allowlist, it never names a permission to
//     publish anywhere in its own source, and it never casts its narrowed port
//     surface back to the aggregate. Together they are what makes "this surface
//     records a judgment; it performs no work" a property of the code
//     (ADR-0033 D-J, ADR-0049 D-H).
//
//     **What the allowlist still holds, and what it stopped holding.** The
//     session's ports are `StudioSurfacePorts`, so a Run, a poll, an answer
//     submission and both publication writes are refused by the type checker as
//     well. Opening a Case and submitting a Signal are **not**: both need only a
//     write session and the definitions a page already loads, so for those the
//     allowlist is the only defence there is. A fixture in
//     `packages/core/src/capability-boundaries.test.ts` compiles on purpose to
//     say so, and its comment is the instruction for the day it stops.
const servedSource = existsSync(join(workspaceRoot, SERVED_MODULE))
  ? readFileSync(join(workspaceRoot, SERVED_MODULE), 'utf8')
  : null;
guard(
  'the served surface reaches nothing that runs, publishes, or accepts an artefact',
  servedSource === null
    ? [`${SERVED_MODULE} is missing, so this guard is guarding nothing`]
    : [
        ...Object.entries(SERVED_ALLOWED_IMPORTS).flatMap(([module, allowed]) =>
          importedNames(servedSource, module)
            .filter((name) => !allowed.includes(name))
            .map((name) => `${SERVED_MODULE} imports ${name} from ${module}`),
        ),
        ...PUBLISH_GRANT_NEEDLES.filter((needle) => servedSource.includes(needle)).map(
          () => `${SERVED_MODULE} names a permission to publish`,
        ),
        ...NARROWED_SURFACE_ESCAPES.filter((entry) => servedSource.includes(entry.needle)).map(
          (entry) => `${SERVED_MODULE} ${entry.label}`,
        ),
      ],
);

// 17. The resume plan is derived from the record alone. Two clauses, exactly as
//     guard 16 has: what the module may import is a short allowlist, and its
//     source names none of the ways a decision could come from somewhere the
//     record cannot vouch for. It is what makes "a resumption reads product
//     truth and nothing else" a property of the code rather than a sentence in
//     an ADR (ADR-0034 D-M).
const resumePlanSource = existsSync(join(workspaceRoot, RESUME_PLAN_MODULE))
  ? readFileSync(join(workspaceRoot, RESUME_PLAN_MODULE), 'utf8')
  : null;
guard(
  'the resume plan is derived from the record alone',
  resumePlanSource === null
    ? [`${RESUME_PLAN_MODULE} is missing, so this guard is guarding nothing`]
    : [
        ...importedModules(resumePlanSource)
          .filter((module) => !RESUME_PLAN_ALLOWED_IMPORTS.includes(module))
          .map((module) => `${RESUME_PLAN_MODULE} imports ${module}`),
        ...RESUME_PLAN_FORBIDDEN_NEEDLES.filter((entry) =>
          resumePlanSource.includes(entry.needle),
        ).map((entry) => `${RESUME_PLAN_MODULE} ${entry.label}`),
      ],
);

// 18. A Check about a delegated change never reads the worker's account of it.
//     Two clauses, exactly as guards 16 and 17 have: a short import allowlist,
//     and a source that names none of the ways a verdict could come from the
//     subject of that verdict. It is what makes "judged from the runner's own
//     observation" a property of the code rather than a sentence in an ADR
//     (ADR-0035 D-J).
const changeScopeSource = existsSync(join(workspaceRoot, CHANGE_SCOPE_MODULE))
  ? readFileSync(join(workspaceRoot, CHANGE_SCOPE_MODULE), 'utf8')
  : null;
guard(
  "a Check about a delegated change never reads the worker's account of it",
  changeScopeSource === null
    ? [`${CHANGE_SCOPE_MODULE} is missing, so this guard is guarding nothing`]
    : [
        ...importedModules(changeScopeSource)
          .filter((module) => !CHANGE_SCOPE_ALLOWED_IMPORTS.includes(module))
          .map((module) => `${CHANGE_SCOPE_MODULE} imports ${module}`),
        ...CHANGE_SCOPE_FORBIDDEN_NEEDLES.filter((entry) =>
          changeScopeSource.includes(entry.needle),
        ).map((entry) => `${CHANGE_SCOPE_MODULE} ${entry.label}`),
      ],
);

// 19. A new scenario enters through the engine, and the bespoke list only
//     shrinks (ADR-0040 D-D). Both directions are checked, because a backlog
//     that cannot go stale is the only kind that stays honest.
const definedDrivers = LADDER_FILES.flatMap((file) => {
  const path = join(workspaceRoot, file);
  return existsSync(path) ? bespokeScenarioDrivers(readFileSync(path, 'utf8')) : [];
});
guard(
  `a new scenario enters through the engine (${BESPOKE_SCENARIO_DRIVERS.length} bespoke drivers left to port)`,
  LADDER_FILES.every((file) => existsSync(join(workspaceRoot, file)))
    ? [
        ...definedDrivers
          .filter((name) => !BESPOKE_SCENARIO_DRIVERS.includes(name))
          .map(
            (name) =>
              `${name} builds its own fixture and is not on the porting backlog — declare the scenario in tools/harness/scenarios.mjs instead`,
          ),
        ...BESPOKE_SCENARIO_DRIVERS.filter((name) => !definedDrivers.includes(name)).map(
          (name) => `${name} is on the porting backlog but no ladder defines it — strike it off`,
        ),
      ]
    : ['a ladder file is missing, so this guard is guarding nothing'],
);

/** Every module specifier a file imports from. */
function importedModules(source) {
  return [...source.matchAll(/\bfrom\s+'([^']+)'/g)].map((match) => match[1] ?? '');
}

/** Every named binding a module imports from one package, type imports included. */
function importedNames(source, module) {
  const pattern = new RegExp(
    `import\\s+(?:type\\s+)?\\{([^}]*)\\}\\s+from\\s+'${module.replace('/', '\\/')}'`,
    'g',
  );
  return [...source.matchAll(pattern)].flatMap((match) =>
    (match[1] ?? '')
      .split(',')
      .map((entry) => entry.replace(/\btype\b/, '').trim())
      .filter(Boolean)
      .map((entry) => (entry.split(/\s+as\s+/)[0] ?? entry).trim()),
  );
}

console.log(failures === 0 ? '\nAll guards passed.' : `\n${failures} guard(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
