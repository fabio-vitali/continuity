/**
 * The boundary guards, as values (ADR-0052 D-F).
 *
 * Each guard is a rule a type checker cannot express, and each corresponds to a
 * rule in the operating contract that would otherwise only be a convention.
 * Until `C13` they were nineteen statements in one script: it computed the
 * workspace root from its own location, read the real tree, and printed a
 * verdict. There was no way to ask a guard what it would say about a tree that
 * violates it, so **not one of the nineteen had ever been shown to fail**, and a
 * kept guard nobody has checked is a guard nobody has checked.
 *
 * So a guard is now a value: a number, its description, and a pure
 * `problems(world)` over an injectable world. `check-boundaries.mjs` builds the
 * real world and prints exactly what it always printed;
 * `guard-fixtures.test.ts` builds a small synthetic one and gives every guard a
 * **positive control** and a **focused negative fixture**, in the shape
 * ADR-0049 established for a type.
 *
 * The world is deliberately small: the scanned files with their contents, which
 * of them are committed records, git's answers about tracking, and the guards'
 * own source paths — which guard 12 excludes, because a file that lists the
 * credential names would otherwise match the rule it states.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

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
export const EVIDENCE_REPOSITORIES = ['continuity-lab', 'nestfolio'];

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

export const NETWORK_SCANNED_ROOTS = ['packages', 'apps'];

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
export const FETCH_ALLOWED_FILES = [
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
export const NODE_HTTP_ALLOWED_FILES = [join('apps', 'continuity', 'src', 'studio-server.ts')];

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
export const ENV_KEY_ALLOWED_FILES = [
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
export const CREDENTIAL_VARIABLES = [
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
export const POLL_MODULE = join('packages', 'core', 'src', 'application', 'tracker.ts');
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
export const STUDIO_BUNDLE_ROOT = join('apps', 'studio', 'src');
const STUDIO_FORBIDDEN_IMPORTS = [
  '@continuity/core',
  '@continuity/storage',
  '@continuity/runtime',
  '@continuity/project',
];

/**
 * The served surface reaches **nothing that publishes** (ADR-0033 D-J,
 * narrowed deliberately by ADR-0055 D-H and again by ADR-0057 D-E — each
 * narrowing is its increment's admission: increment 32's acts, increment
 * 33's Signal recording, and increment 34's Run start, which entered on its
 * fired trigger). Modelled directly on guard 13 — the poll's forbidden
 * imports — which is the pattern this repository has already proven.
 *
 * Increment 25 gave one surface a command; increments 32 through 34 give it
 * the acts the record may propose — the acceptances, Case opening, Signal
 * recording, and Run start, each the same application command the CLI calls.
 * This is what keeps the surface from growing an eighth by accident.
 * Invariant 2's line is held structurally: the module can send exactly the
 * acts the record proposes, and it cannot import anything that would let it
 * publish, poll a tracker, or submit an answer — and the run capability it
 * was handed has no publication member (ADR-0057 D-C), so what a page-started
 * Run can never do is publish.
 */
export const SERVED_MODULE = join('apps', 'continuity', 'src', 'studio-server.ts');

/**
 * Everything it may name from the application layer, and nothing else. It may
 * not import anything that starts a Run, publishes, polls a tracker, records a
 * Signal, or submits an answer — and the allowlist is the whole of what it can
 * reach, so a new capability cannot arrive unnoticed.
 */
const SERVED_ALLOWED_IMPORTS = {
  '@continuity/core': [
    'acceptCaseCommand',
    // The three artefact acceptances and Case opening (ADR-0055 D-C): the
    // cut-list item's trigger was fired by the owner's selection of
    // 2026-08-01, and each entered as the same application command the CLI
    // calls, under D-D's bounds. Case opening records no Decision — opening
    // is authorship — and the opened Case awaits its own acceptance.
    'acceptProjectProcedure',
    'acceptProjectBrief',
    'acceptProfileProposal',
    'openCaseFromProposal',
    // Signal recording, admitted structurally (ADR-0056 D-B): the ask lives
    // in a committed envelope file the artifacts port lists, and the server
    // submits its bytes through the same one ingress the CLI calls. The
    // claim sentence does not move — recording a Signal neither runs nor
    // publishes, and the Signal enters with no authority.
    'submitSignal',
    // Run start (ADR-0057 D-C), on its fired trigger — "the increment in
    // which a resident process exists". The same `startRunCommand` the CLI
    // calls, invoked with `publication: null` beside the session's ports: a
    // plan that publishes is refused by name in core, before any lock, and
    // `readStudioRunStart` is the endpoint's own fresh preflight over the
    // same derivation the page's lines come from.
    'startRunCommand',
    'readStudioRunStart',
    'StudioRunStartRequest',
    'assertDecisionReasonCode',
    // The composed reads this surface performs (ADR-0043 D-A, D-B; ADR-0055
    // D-D clause 3): one whole document for a page, one Case's proposed act,
    // what the record proposes for the four new endpoints' own preflight, and
    // the deterministic rescan preview the Profile acceptance re-runs. Each
    // opens its own read session, takes no lock and appends nothing.
    'readStudioSnapshot',
    'readStudioCaseAct',
    'readStudioProposals',
    'previewProfile',
    'ContinuityError',
    // The ports one request's session is handed. It was `ApplicationPorts` until
    // `C10`; the type is now the whole of what this surface can do (ADR-0049).
    'StudioSurfacePorts',
    'CommandEnvelope',
    'StudioSnapshotOptions',
    // The Procedure-acceptance rules, composed at the root and handed in as a
    // value; the type is what the session interface names.
    'ProjectProcedureValidator',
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
export const RESUME_PLAN_MODULE = join('packages', 'core', 'src', 'application', 'resume-plan.ts');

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
export const CHANGE_SCOPE_MODULE = join('packages', 'runtime', 'src', 'change-scope-check.ts');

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
export const LADDER_FILES = [
  join('tools', 'consumer-test', 'run-consumer-test.mjs'),
  join('tools', 'demo', 'run-demo.mjs'),
];

/** Making one of these calls is what makes a function a scenario driver. */
export const FIXTURE_BUILDERS = [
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
export const BESPOKE_SCENARIO_DRIVERS = [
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

// ------------------------------------------------------------------ the world --

/**
 * @typedef {object} World
 * @property {string} root                     The workspace root every path is relative to.
 * @property {Map<string, string>} files       Scanned sources and committed records, by relative path.
 * @property {Set<string>} records             Which of those are committed `.continuity/` records.
 * @property {readonly string[]} tracked       Everything git tracks, or nothing when git says nothing.
 * @property {boolean} ideaExists              Whether `.idea/` is present as a directory.
 * @property {boolean} ideaTracked             Whether git tracks `.idea/`.
 * @property {Set<string>} selfPaths           The guards' own sources, exempt from guard 12's text clause.
 */

/** This module and the runner beside it, which state the rules they check. */
export const GUARD_SOURCES = [
  join('tools', 'guards', 'guards.mjs'),
  join('tools', 'guards', 'check-boundaries.mjs'),
];

function scanned(root) {
  const found = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (SCANNED_EXTENSIONS.some((extension) => entry.name.endsWith(extension)))
        found.push(path);
    }
  };
  for (const target of SCANNED_ROOTS) {
    const path = join(root, target);
    if (existsSync(path)) walk(path);
  }
  return found;
}

/** The committed `.continuity/` records, or nothing before onboarding has run. */
function committedRecords(root) {
  const found = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (RECORD_EXTENSIONS.some((extension) => entry.name.endsWith(extension)))
        found.push(path);
    }
  };
  for (const target of COMMITTED_RECORDS) {
    const path = join(root, target);
    if (!existsSync(path)) continue;
    if (statSync(path).isDirectory()) walk(path);
    else found.push(path);
  }
  return found;
}

/**
 * Read the world once, from a real tree. The runner passes the workspace root; a
 * fixture builds its own object instead of calling this.
 *
 * @param {string} root
 * @returns {World}
 */
export function readWorld(root) {
  const files = new Map();
  for (const absolute of scanned(root)) {
    files.set(relative(root, absolute), readFileSync(absolute, 'utf8'));
  }
  const records = new Set();
  for (const absolute of committedRecords(root)) {
    const path = relative(root, absolute);
    records.add(path);
    if (!files.has(path)) files.set(path, readFileSync(absolute, 'utf8'));
  }
  const listed = spawnSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' });
  const ideaPath = join(root, '.idea');
  const ideaExists = existsSync(ideaPath) && statSync(ideaPath).isDirectory();
  const ideaTracked =
    spawnSync('git', ['ls-files', '--error-unmatch', '.idea'], { cwd: root, encoding: 'utf8' })
      .status === 0;
  return {
    root,
    files,
    records,
    tracked: listed.status === 0 ? listed.stdout.split('\n').filter(Boolean) : [],
    ideaExists,
    ideaTracked,
    selfPaths: new Set(GUARD_SOURCES),
  };
}

/** An empty world, for a fixture that fills in only what its guard reads. */
export function emptyWorld(overrides = {}) {
  return {
    root: '/workspace',
    files: new Map(),
    records: new Set(),
    tracked: [],
    ideaExists: true,
    ideaTracked: false,
    selfPaths: new Set(GUARD_SOURCES),
    ...overrides,
  };
}

// --------------------------------------------------------------- the accessors --

/** Every scanned path, sources and committed records alike, in a stable order. */
const paths = (world) => [...world.files.keys()];
/** One file's content, or the empty string when the world does not hold it. */
const text = (world, path) => world.files.get(path) ?? '';
/** One file's content, or null when the world does not hold it. */
const maybeText = (world, path) => (world.files.has(path) ? world.files.get(path) : null);
/** One file parsed as JSON, or null when it is absent or unparseable. */
function json(world, path) {
  const content = maybeText(world, path);
  if (content === null) return null;
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- the helpers --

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

/**
 * **The positions a live catalog id may appear in that are NOT a binding**, by
 * name, each with the reason it is exempt.
 *
 * A binding position is one where naming a live entry means `pnpm verify` would
 * make a live call. These two are not, and the guard would otherwise report a
 * violation for a record that spends nothing:
 *
 * - **`requested`** — the advisory selection an externally answered inference
 *   step may carry (ADR-0012 D2, guard rework in that ADR's deviation 6).
 *   Nothing enforces an advisory request, so it can make nothing live.
 * - **`worker_model`** — a delegated worker's reviewed declaration (ADR-0058
 *   D-H). Continuity is not the caller, makes no call, and spends nothing: the
 *   value is put in a process's environment and the process calls its own model
 *   on its own account. `pnpm verify` never runs a delegated worker, exactly as
 *   it never runs `test:live`.
 *
 * **Naming them is the point.** A differently-named field would slip past this
 * walk silently and the guard's claim would quietly stop covering a place a
 * live id can appear. `guard-fixtures.test.ts` holds this list to the field
 * names the canonical schemas actually declare, so a rename is caught rather
 * than discovered.
 */
export const NON_BINDING_MODEL_POSITIONS = ['requested', 'worker_model'];

/** Live ids in binding positions, with the non-binding positions above skipped. */
function liveBindings(node, liveEntryIds, found = []) {
  if (Array.isArray(node)) {
    for (const item of node) liveBindings(item, liveEntryIds, found);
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
    if (!NON_BINDING_MODEL_POSITIONS.includes(key)) liveBindings(value, liveEntryIds, found);
  }
  return found;
}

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

/** The workspace root, for a caller that has only this module's location. */
export function workspaceRootFrom(moduleUrl) {
  const file = fileURLToPath(moduleUrl);
  return join(file, '..', '..', '..');
}

// -------------------------------------------------------------------- the rules --

/**
 * The nineteen, in order. `description` is what the runner prints;
 * `problems(world)` is the whole of the rule, and an empty array is a pass.
 *
 * @type {readonly {number: number, description: string, problems: (world: World) => string[]}[]}
 */
export const GUARDS = [
  {
    // 1. Nothing in this repository encodes a path into a consumer repository —
    //    no import, no default, no fragment-assembled reach. Zero exceptions.
    number: 1,
    description: 'no source file or committed record reaches into an evidence repository',
    problems: (world) =>
      paths(world).flatMap((path) =>
        EVIDENCE_REPOSITORIES.filter((name) =>
          text(world, path).includes(`WebstormProjects/${name}`),
        ).map((name) => `${path} mentions ${name}`),
      ),
  },
  {
    // 2. Nothing that ships or that a consumer copies may embed this machine's
    //    absolute workspace path.
    number: 2,
    description: 'no source file or committed record embeds the absolute workspace path',
    problems: (world) => paths(world).filter((path) => text(world, path).includes(world.root)),
  },
  {
    // 3. The published manifest carries no `workspace:` specifier and no private
    //    package: everything is bundled, so it declares no dependency at all.
    number: 3,
    description: 'the published manifest declares no dependencies',
    problems: (world) => {
      const manifestPath = join('apps', 'continuity', 'package.json');
      const manifest = json(world, manifestPath);
      if (manifest === null)
        return [`${manifestPath} is missing, so this guard is guarding nothing`];
      const serialized = JSON.stringify(manifest);
      return [
        ...(manifest.dependencies ? ['`dependencies` is present'] : []),
        ...(manifest.devDependencies ? ['`devDependencies` is present'] : []),
        ...(serialized.includes('workspace:') ? ['a `workspace:` specifier is present'] : []),
        ...(serialized.includes('@continuity/') ? ['a private package is referenced'] : []),
      ];
    },
  },
  {
    // 4. `core` declares ports and imports no node builtin. ESLint enforces this
    //    too; the guard survives a lint configuration change.
    number: 4,
    description: 'core imports no node builtin',
    problems: (world) =>
      paths(world)
        .filter((path) => path.startsWith(join('packages', 'core')))
        .filter((path) => /from '(node:[a-z/]+)'/.test(text(world, path))),
  },
  {
    // 5. The untracked `.idea/` directory is preserved and stays ignored.
    number: 5,
    description: 'the untracked .idea/ directory is preserved and ignored',
    problems: (world) => [
      ...(world.ideaExists ? [] : ['.idea/ is missing']),
      ...(world.ideaExists && world.ideaTracked ? ['.idea/ is tracked by git'] : []),
    ],
  },
  {
    // 6. Every package but the CLI stays private.
    number: 6,
    description: 'every workspace package stays private',
    problems: (world) =>
      paths(world)
        .filter((path) => /^packages\/[^/]+\/package\.json$/.test(path))
        .filter((path) => json(world, path)?.private !== true)
        .map((path) => `${path.split('/').slice(0, 2).join('/')} is not private`),
  },
  {
    // 7. No environment file is tracked. A credential belongs in a git-ignored
    //    `.env`; this repository has a public remote, so "ignored" has to be a
    //    fact about the index rather than about `.gitignore`.
    number: 7,
    description: 'no environment file is tracked by git',
    problems: (world) =>
      world.tracked.filter(
        (file) => /(^|\/)\.env(\..+)?$/.test(file) && !file.endsWith('.example'),
      ),
  },
  {
    // 8. Nothing tracked, and nothing Continuity recorded about this repository,
    //    carries an API-key-shaped string.
    number: 8,
    description: 'no tracked file or committed record contains an API-key-shaped string',
    problems: (world) =>
      paths(world).flatMap((path) =>
        CREDENTIAL_PATTERNS.filter((pattern) => pattern.test(text(world, path))).map(
          () => `${path} contains a credential-shaped string`,
        ),
      ),
  },
  {
    // 9. The product's only network reach is the named live adapters. See the
    //    constants above for the whole argument and every narrowing it has had.
    number: 9,
    description:
      `the network reach is bounded: ${NETWORK_REACHES.map(
        (reach) => `${reach.label.replace(/^(imports|calls) /, '')} ${reach.allowed.length}`,
      ).join(', ')}` +
      ` — outbound live adapters ${FETCH_ALLOWED_FILES.map((file) => basename(file)).join(', ')};` +
      ` listening socket ${NODE_HTTP_ALLOWED_FILES.map((file) => basename(file)).join(', ')};` +
      ` ${STUDIO_BUNDLE_PREFIX}/ allowlist 0`,
    problems: (world) => [
      ...paths(world)
        .filter((path) => NETWORK_SCANNED_ROOTS.some((root) => path.startsWith(`${root}/`)))
        .flatMap((path) =>
          NETWORK_REACHES.filter((reach) => text(world, path).includes(reach.needle))
            .filter((reach) => !reach.allowed.includes(path))
            .map((reach) => `${path} ${reach.label}`),
        ),
      // The bundle's own allowlist is zero on every needle, asserted rather than
      // left true by accident: an entry under `apps/studio` would silently undo
      // the sentence guard 15 and this guard hold together.
      ...NETWORK_REACHES.flatMap((reach) =>
        reach.allowed
          .filter((path) => path.startsWith(`${STUDIO_BUNDLE_PREFIX}/`))
          .map((path) => `${path} is allowlisted for "${reach.label}" inside the browser bundle`),
      ),
    ],
  },
  {
    // 10. No tracked Procedure definition or fixture is answered by a live
    //     catalog entry. `NON_BINDING_MODEL_POSITIONS` names the positions that
    //     are exempt and says why each one is: a place where naming a live
    //     entry commits nobody to a live call is not a binding.
    number: 10,
    description:
      'no tracked Procedure definition or fixture is answered by a live catalog entry ' +
      `(exempt, because neither is a binding: ${NON_BINDING_MODEL_POSITIONS.join(', ')})`,
    problems: (world) => {
      const catalog = json(
        world,
        join('packages', 'runtime', 'models', 'model-catalog.1.2.0.json'),
      );
      const liveEntryIds = (catalog?.models ?? [])
        .filter((model) => model.answered_via?.channel === 'anthropic-messages')
        .map((model) => model.id);
      if (liveEntryIds.length === 0) {
        return ['the shipped catalog declares no live entry, so this guard is guarding nothing'];
      }
      const procedureFiles = paths(world).filter((path) => path.endsWith('.procedure.json'));
      const fixtureFiles = [
        ...paths(world).filter(
          (path) =>
            !path.endsWith('.procedure.json') &&
            ((path.startsWith('examples/') && path.endsWith('.json')) ||
              path.endsWith('recorded-answers.json')),
        ),
        ...world.records,
      ];
      return [
        ...procedureFiles.flatMap((path) => {
          const definition = json(world, path);
          return (definition?.steps ?? [])
            .filter((step) => liveEntryIds.includes(step.model?.catalog_id))
            .map(
              (step) =>
                `${path} step "${step.step_id}" is answered by live ` +
                `entry ${step.model.catalog_id}`,
            );
        }),
        ...fixtureFiles.flatMap((path) => {
          const content = text(world, path);
          if (!path.startsWith('.continuity/')) {
            return liveEntryIds
              .filter((id) => content.includes(id))
              .map((id) => `${path} names live entry ${id}`);
          }
          let documents;
          try {
            documents = path.endsWith('.jsonl')
              ? content
                  .split('\n')
                  .filter((line) => line.trim().length > 0)
                  .map((line) => JSON.parse(line))
              : [JSON.parse(content)];
          } catch {
            return [];
          }
          return documents
            .flatMap((document) => liveBindings(document, liveEntryIds))
            .map((id) => `${path} is answered by live entry ${id}`);
        }),
      ];
    },
  },
  {
    // 11. Only the named composition roots read a provider credential from the
    //     environment. Everything else receives one as an injected opaque value
    //     or does not see one at all.
    number: 11,
    description: 'nothing outside the composition roots reads a provider credential',
    problems: (world) =>
      paths(world)
        .filter((path) => !ENV_KEY_ALLOWED_FILES.includes(path))
        .flatMap((path) =>
          ENV_KEY_READS.filter((pattern) => pattern.test(text(world, path))).map(
            () => `${path} reads a credential from the environment`,
          ),
        ),
  },
  {
    // 12. No reviewed environment list, in any tracked file or committed record,
    //     names a credential Continuity itself reads. A command's environment is
    //     built from that list, so it is the only door.
    number: 12,
    description: 'no reviewed environment list hands over a credential Continuity reads',
    problems: (world) => [
      // Structurally, over every `env_allowlist` array in a JSON document.
      ...paths(world)
        .filter((path) => RECORD_EXTENSIONS.some((extension) => path.endsWith(extension)))
        .flatMap((path) => {
          const content = text(world, path);
          if (!content.includes('env_allowlist')) return [];
          let documents;
          try {
            documents = path.endsWith('.jsonl')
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
      ...paths(world)
        .filter((path) => !world.selfPaths.has(path))
        .flatMap((path) =>
          text(world, path)
            .split('\n')
            .filter((line) => line.includes('command-env'))
            .flatMap((line) =>
              CREDENTIAL_VARIABLES.filter((name) => line.includes(name)).map(
                (name) => `${path} reviews ${name} into a bound command's environment`,
              ),
            ),
        ),
    ],
  },
  {
    // 13. The poll opens, accepts, and authorizes nothing — structurally.
    number: 13,
    description: 'the poll reaches nothing that opens, accepts, or authorises',
    problems: (world) => {
      const source = maybeText(world, POLL_MODULE);
      if (source === null) return [`${POLL_MODULE} is missing, so this guard is guarding nothing`];
      return [
        ...POLL_FORBIDDEN_IMPORTS.filter((module) =>
          new RegExp(`from '${module.replace('.', '\\.')}'`).test(source),
        ).map((module) => `${POLL_MODULE} imports ${module}`),
        ...NARROWED_SURFACE_ESCAPES.filter((entry) => source.includes(entry.needle)).map(
          (entry) => `${POLL_MODULE} ${entry.label}`,
        ),
      ];
    },
  },
  {
    // 14. The product cannot merge, close, delete, or comment — and cannot force
    //     a push or reach outside its own candidate namespace.
    number: 14,
    description: 'the product cannot merge, close, delete, or comment, and cannot force a push',
    problems: (world) =>
      paths(world)
        .filter((path) => NETWORK_SCANNED_ROOTS.some((root) => path.startsWith(`${root}/`)))
        .flatMap((path) =>
          FORBIDDEN_EFFECTS.filter((effect) => text(world, path).includes(effect.needle)).map(
            (effect) => `${path} ${effect.label}`,
          ),
        ),
  },
  {
    // 15. The Studio bundle carries no domain logic.
    number: 15,
    description: 'the Studio bundle carries no domain logic',
    problems: (world) => {
      const bundle = paths(world).filter((path) => path.startsWith(`${STUDIO_BUNDLE_ROOT}/`));
      if (bundle.length === 0)
        return [`${STUDIO_BUNDLE_ROOT}/ is missing, so this guard is guarding nothing`];
      return bundle.flatMap((path) =>
        STUDIO_FORBIDDEN_IMPORTS.filter((module) =>
          new RegExp(`from '${module}(/[a-z-]+)?'`).test(text(world, path)),
        ).map((module) => `${path} imports ${module}`),
      );
    },
  },
  {
    // 16. The served surface reaches nothing that publishes. Three clauses
    //     since `C10`; narrowed deliberately in increment 32 (the artefact
    //     acceptances and Case opening), in increment 33 (Signal recording,
    //     structurally), and in increment 34, when Run start entered on its
    //     fired trigger and the claim sentence itself narrowed with the
    //     admission (ADR-0057 D-E) — the never-names-a-publish clause stays
    //     exactly where it was.
    number: 16,
    description: 'the served surface reaches nothing that publishes',
    problems: (world) => {
      const source = maybeText(world, SERVED_MODULE);
      if (source === null)
        return [`${SERVED_MODULE} is missing, so this guard is guarding nothing`];
      return [
        ...Object.entries(SERVED_ALLOWED_IMPORTS).flatMap(([module, allowed]) =>
          importedNames(source, module)
            .filter((name) => !allowed.includes(name))
            .map((name) => `${SERVED_MODULE} imports ${name} from ${module}`),
        ),
        ...PUBLISH_GRANT_NEEDLES.filter((needle) => source.includes(needle)).map(
          () => `${SERVED_MODULE} names a permission to publish`,
        ),
        ...NARROWED_SURFACE_ESCAPES.filter((entry) => source.includes(entry.needle)).map(
          (entry) => `${SERVED_MODULE} ${entry.label}`,
        ),
      ];
    },
  },
  {
    // 17. The resume plan is derived from the record alone.
    number: 17,
    description: 'the resume plan is derived from the record alone',
    problems: (world) => {
      const source = maybeText(world, RESUME_PLAN_MODULE);
      if (source === null)
        return [`${RESUME_PLAN_MODULE} is missing, so this guard is guarding nothing`];
      return [
        ...importedModules(source)
          .filter((module) => !RESUME_PLAN_ALLOWED_IMPORTS.includes(module))
          .map((module) => `${RESUME_PLAN_MODULE} imports ${module}`),
        ...RESUME_PLAN_FORBIDDEN_NEEDLES.filter((entry) => source.includes(entry.needle)).map(
          (entry) => `${RESUME_PLAN_MODULE} ${entry.label}`,
        ),
      ];
    },
  },
  {
    // 18. A Check about a delegated change never reads the worker's account of it.
    number: 18,
    description: "a Check about a delegated change never reads the worker's account of it",
    problems: (world) => {
      const source = maybeText(world, CHANGE_SCOPE_MODULE);
      if (source === null)
        return [`${CHANGE_SCOPE_MODULE} is missing, so this guard is guarding nothing`];
      return [
        ...importedModules(source)
          .filter((module) => !CHANGE_SCOPE_ALLOWED_IMPORTS.includes(module))
          .map((module) => `${CHANGE_SCOPE_MODULE} imports ${module}`),
        ...CHANGE_SCOPE_FORBIDDEN_NEEDLES.filter((entry) => source.includes(entry.needle)).map(
          (entry) => `${CHANGE_SCOPE_MODULE} ${entry.label}`,
        ),
      ];
    },
  },
  {
    // 19. A new scenario enters through the engine, and the bespoke list only
    //     shrinks. Both directions are checked, because a backlog that cannot go
    //     stale is the only kind that stays honest.
    number: 19,
    description: `a new scenario enters through the engine (${BESPOKE_SCENARIO_DRIVERS.length} bespoke drivers left to port)`,
    problems: (world) => {
      if (!LADDER_FILES.every((file) => world.files.has(file)))
        return ['a ladder file is missing, so this guard is guarding nothing'];
      const defined = LADDER_FILES.flatMap((file) => bespokeScenarioDrivers(text(world, file)));
      return [
        ...defined
          .filter((name) => !BESPOKE_SCENARIO_DRIVERS.includes(name))
          .map(
            (name) =>
              `${name} builds its own fixture and is not on the porting backlog — declare the scenario in tools/harness/scenarios.mjs instead`,
          ),
        ...BESPOKE_SCENARIO_DRIVERS.filter((name) => !defined.includes(name)).map(
          (name) => `${name} is on the porting backlog but no ladder defines it — strike it off`,
        ),
      ];
    },
  },
];
