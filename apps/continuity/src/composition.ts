import type { CapturePolicy } from '@continuity/contracts/runtime';
import type { ApplicationPorts, Clock } from '@continuity/core';
import { DeterministicProjectScanner } from '@continuity/project';
import {
  AgentSubmissionSource,
  CatalogRoutedAnswerSource,
  ChildProcessCommandRunner,
  OfficialCheckEvaluators,
  OfficialDefinitionSource,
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
  readConsumerFile,
  Sha256Digest,
  SystemClock,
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

  const definitions = new OfficialDefinitionSource({ sha256: (input) => digest.sha256(input) });
  const readAnswersDocument = () => readConsumerFile(paths.recordedAnswersFile);

  const ports: ApplicationPorts = {
    clock,
    ids,
    digest,
    ledger: new JsonlLedger({ file: paths.ledgerFile, clock, ids, warn: options.warn }),
    profiles: new JsonProfileStore({ file: paths.profileFile }),
    evidence: new ContentAddressedEvidenceStore({ dir: paths.evidenceDir, digest }),
    lock: new FileLock({ file: paths.lockFile, clock, warn: options.warn }),
    telemetry: resilientTelemetry(telemetryAdapter),
    diagnostics,
    scanner: new DeterministicProjectScanner({ root: options.projectRoot }),
    definitions,
    commands: new ChildProcessCommandRunner({ cwd: options.projectRoot, env: options.env }),
    checks: new OfficialCheckEvaluators(),
    reports: new TapTestReport(),
    // Who answers an `agent` step is declared per catalog entry and routed on
    // that declaration alone. Both composed channels replay from the consumer
    // file; no live adapter is composed here yet, so a live entry fails closed.
    models: new CatalogRoutedAnswerSource({
      definitions,
      replay: new RecordedAnswerSource({ readDocument: readAnswersDocument }),
      submission: new AgentSubmissionSource({ readDocument: readAnswersDocument }),
    }),
  };

  return {
    ports,
    paths,
    shutdown: () => telemetryAdapter.shutdown(),
  };
}
