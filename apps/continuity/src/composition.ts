import { join, relative } from 'node:path';

import type { CapturePolicy } from '@continuity/contracts/runtime';
import {
  project,
  type ApplicationPorts,
  type Clock,
  type ProjectProcedureValidator,
} from '@continuity/core';
import { DeterministicProjectScanner } from '@continuity/project';
import {
  AgentSubmissionSource,
  AnthropicMessagesSource,
  assertAcceptableProjectProcedure,
  CatalogRoutedAnswerSource,
  ChildProcessCommandRunner,
  GitCloneWorkspace,
  GitHubIssuesSource,
  GitHubPublicationSource,
  GitLedgerHistoryReader,
  GitSourceRevisionReader,
  OfficialCheckEvaluators,
  OfficialDefinitionSource,
  ProjectArtifactSource,
  ProjectBriefSource,
  ProjectDefinitionSource,
  RecordedAnswerSource,
  TapTestReport,
} from '@continuity/runtime';
import {
  ContentAddressedEvidenceStore,
  continuityPaths,
  createIdGenerator,
  FileDiagnosticsStore,
  FileLock,
  JsonlLedger,
  JsonProfileStore,
  listConsumerFiles,
  projectBriefFile,
  projectProcedureFile,
  readConsumerFile,
  runLockHeldMessage,
  Sha256Digest,
  SystemClock,
  writeConsumerFile,
  type ContinuityPaths,
} from '@continuity/storage';

import { OpenTelemetryAdapter, resilientTelemetry, seededIdGenerator } from './telemetry.js';

/**
 * The composition root. This is the only place that knows which implementation
 * satisfies which port; every surface — the CLI today, HTTP or MCP later —
 * invokes the same application commands behind them.
 */
export interface CompositionOptions {
  readonly projectRoot: string;
  readonly capturePolicy: CapturePolicy;
  readonly idempotencyKey: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly warn: (message: string) => void;
  readonly clock?: Clock;
}

export interface Composition {
  readonly ports: ApplicationPorts;
  readonly paths: ContinuityPaths;
  /**
   * The rules a consumer-owned Procedure definition must satisfy, applied at
   * acceptance time so the consumer fails fast. The same rules run again at
   * load time: a file can be edited after it was accepted.
   */
  readonly validateProjectProcedure: ProjectProcedureValidator;
  readonly shutdown: () => Promise<void>;
}

export function compose(options: CompositionOptions): Composition {
  const paths = continuityPaths(options.projectRoot);
  const clock = options.clock ?? new SystemClock();
  const digest = new Sha256Digest();

  // Diagnostic material already on disk is reported whatever the current
  // capture policy is: `inspect` states what is retained, not what this
  // invocation would have retained.
  const diagnostics = new FileDiagnosticsStore({ dir: paths.diagnosticsDir, clock });

  const telemetryAdapter = new OpenTelemetryAdapter({
    capturePolicy: options.capturePolicy,
    diagnostics,
    idGenerator: seededIdGenerator(options.idempotencyKey, (input) => digest.sha256(input)),
  });

  const ids = createIdGenerator(options.idempotencyKey);

  const ledger = new JsonlLedger({ file: paths.ledgerFile, clock, ids, warn: options.warn });

  // Product and project definitions resolve through one port. A project
  // definition is the consumer's committed file, and it loads only while its
  // digest still equals the digest their acceptance Decision recorded — which
  // is why the source needs the ledger, and why nothing here writes one.
  const official = new OfficialDefinitionSource({ sha256: (input) => digest.sha256(input) });
  const definitions = new ProjectDefinitionSource({
    official,
    sha256: (input) => digest.sha256(input),
    readDefinitionFile: (procedureId, version) =>
      readConsumerFile(projectProcedureFile(paths, procedureId, version)),
    describeLocation: (procedureId, version) =>
      `.continuity/procedures/${procedureId}.${version}.procedure.json`,
    acceptedProcedures: async () => project(await ledger.read()).acceptedProcedures,
  });
  // The consumer's own Briefs, on exactly the Procedure's rule: the file is
  // theirs, the ledger records the digest a human accepted, and a delegation
  // step loads it only while the bytes still hash to that digest. There is no
  // write path here, and nowhere for one to be added.
  const briefs = new ProjectBriefSource({
    sha256: (input) => digest.sha256(input),
    readBriefFile: (briefId, version) =>
      readConsumerFile(projectBriefFile(paths, briefId, version)),
    describeLocation: (briefId, version) => `.continuity/briefs/${briefId}.${version}.brief.md`,
    acceptedBriefs: async () => project(await ledger.read()).acceptedBriefs,
  });

  // The committed artefacts the record may propose acts over (ADR-0055 D-D).
  // Names come from the directory listing and are joined only to the directory
  // they were listed from; nothing here ever joins a request value to a path.
  const casesDir = join(paths.continuityDir, 'cases');
  const signalsDir = join(paths.continuityDir, 'signals');
  const artifacts = new ProjectArtifactSource({
    official,
    sha256: (input) => digest.sha256(input),
    listProcedureFiles: () => listConsumerFiles(paths.proceduresDir),
    readProcedureFile: (name) => readConsumerFile(join(paths.proceduresDir, name)),
    listBriefFiles: () => listConsumerFiles(paths.briefsDir),
    readBriefFile: (name) => readConsumerFile(join(paths.briefsDir, name)),
    listCaseProposalFiles: () => listConsumerFiles(casesDir),
    readCaseProposalFile: (name) => readConsumerFile(join(casesDir, name)),
    listSignalEnvelopeFiles: () => listConsumerFiles(signalsDir),
    readSignalEnvelopeFile: (name) => readConsumerFile(join(signalsDir, name)),
  });

  const readAnswersDocument = () => readConsumerFile(paths.recordedAnswersFile);

  // The one place the product reads the provider credential. It is handed to
  // the live adapter as an opaque value and placed only in the request header;
  // it enters no port type, no record, and no output. Without it no live
  // adapter is composed, and a Procedure naming a live entry fails closed.
  const apiKey = options.env['ANTHROPIC_API_KEY'];

  // The same rule for the tracker credential (ADR-0028 D-G). Continuity
  // **stores** no credential: it reads the variable here, at the moment of use,
  // and hands it on as an opaque value. Two names, resolved in order — the
  // product-namespaced one first so that a deliberate handover always wins,
  // then the ecosystem's de facto standard, which is what a developer already
  // has and what CI already injects. Unlike the model adapter this one is
  // composed either way: with no credential it refuses **by name**, which is a
  // better answer than a missing port.
  const trackerToken = options.env['CONTINUITY_GITHUB_TOKEN'] ?? options.env['GITHUB_TOKEN'] ?? '';
  const trackerApiBase = options.env['CONTINUITY_GITHUB_API_BASE'];

  // The publish credential is a **second variable for a second power** (ADR-0029
  // D-G), and there is deliberately no fallback. `GITHUB_TOKEN` is not accepted
  // here at all: inside a CI runner that name is an ambient write token, which
  // is exactly the configuration in which a fallback would let an unattended
  // process publish. `CONTINUITY_GITHUB_TOKEN` is not accepted either — one
  // variable for both powers would hand the read-only poll a credential that can
  // write, inverting least privilege in the one place this product controls it.
  // Absence is a refusal, named at preflight before a worker spends a minute.
  const publishToken = options.env['CONTINUITY_GITHUB_PUBLISH_TOKEN'] ?? '';

  const ports: ApplicationPorts = {
    clock,
    ids,
    digest,
    ledger,
    profiles: new JsonProfileStore({ file: paths.profileFile }),
    evidence: new ContentAddressedEvidenceStore({ dir: paths.evidenceDir, digest }),
    // Two locks, one mechanism (ADR-0030 D-B). The writer lock is taken for one
    // transition at a time; the run lock is held by a Run for its whole
    // duration, and is what carries a Run's liveness and keeps one Run at a
    // time. Both live inside `.continuity/lock/` so that increment 11's
    // write-if-absent `.gitignore` stays byte-unchanged.
    lock: new FileLock({ file: paths.lockFile, clock, warn: options.warn }),
    runLock: new FileLock({
      file: paths.runLockFile,
      clock,
      warn: options.warn,
      describeHeld: runLockHeldMessage,
    }),
    telemetry: resilientTelemetry(telemetryAdapter),
    diagnostics,
    scanner: new DeterministicProjectScanner({ root: options.projectRoot }),
    definitions,
    briefs,
    artifacts,
    commands: new ChildProcessCommandRunner({ cwd: options.projectRoot, env: options.env }),
    // The delegated workspace: a standalone clone this product makes in
    // temporary space and destroys, plus the two bounded read-only questions it
    // asks of the consumer's own repository before and after a worker runs —
    // and, since C07, the one directory where a candidate outlives that clone.
    // Both caps take their recorded defaults; nothing here overrides them.
    workspace: new GitCloneWorkspace({
      root: options.projectRoot,
      candidatesDir: paths.candidatesDir,
    }),
    checks: new OfficialCheckEvaluators(),
    reports: new TapTestReport(),
    sourceRevision: new GitSourceRevisionReader({ cwd: options.projectRoot }),
    // What this project's own version control can say about its committed
    // ledger. `verify-history` is the only reader, and the path is the
    // repository-relative one git knows the file by.
    ledgerHistory: new GitLedgerHistoryReader({
      cwd: options.projectRoot,
      ledgerPath: relative(options.projectRoot, paths.ledgerFile),
    }),
    // The one tracker a poll may read: one bounded authenticated GET, and no
    // write method anywhere in the port or the adapter.
    tracker: new GitHubIssuesSource({
      token: trackerToken,
      ...(trackerApiBase === undefined ? {} : { apiBase: trackerApiBase }),
    }),
    // The one place this product may change anything at a provider: exactly two
    // operations that write — create the candidate ref, open the pull request —
    // beside reads that change nothing. There is no merge, no close, no delete,
    // and no comment anywhere in the port or the adapter.
    publication: new GitHubPublicationSource({
      root: options.projectRoot,
      token: publishToken,
      ...(trackerApiBase === undefined ? {} : { apiBase: trackerApiBase }),
    }),
    ...(options.warn ? { warn: options.warn } : {}),
    // Who answers an `agent` step is declared per catalog entry and routed on
    // that declaration alone: replay and submission read the consumer file,
    // and the live channel exists only when the environment carries a key. No
    // shipped Procedure names a live entry, and a guard enforces that.
    models: new CatalogRoutedAnswerSource({
      definitions,
      replay: new RecordedAnswerSource({ readDocument: readAnswersDocument }),
      submission: new AgentSubmissionSource({ readDocument: readAnswersDocument }),
      ...(apiKey ? { live: new AnthropicMessagesSource({ apiKey, definitions }) } : {}),
    }),
    // The same consumer file the replay channels read; writing exists for the
    // one explicit command that records an external agent's submission.
    submissions: {
      read: readAnswersDocument,
      write: (content) => writeConsumerFile(paths.recordedAnswersFile, content),
    },
  };

  return {
    ports,
    paths,
    validateProjectProcedure: async (document) =>
      assertAcceptableProjectProcedure(
        document,
        (await official.loadModelCatalog()).definition,
        (input) => digest.sha256(input),
      ),
    shutdown: () => telemetryAdapter.shutdown(),
  };
}
