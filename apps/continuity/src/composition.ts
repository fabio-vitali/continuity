import type { CapturePolicy } from '@continuity/contracts/runtime';
import type { ApplicationPorts, Clock } from '@continuity/core';
import { DeterministicProjectScanner } from '@continuity/project';
import {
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
    definitions: new OfficialDefinitionSource({ sha256: (input) => digest.sha256(input) }),
    commands: new ChildProcessCommandRunner({ cwd: options.projectRoot, env: options.env }),
    checks: new OfficialCheckEvaluators(),
    reports: new TapTestReport(),
    // No provider adapter exists. An `agent` step is answered by replaying a
    // committed, consumer-written file, so this composition has no code path
    // that could reach a network or spend money.
    models: new RecordedAnswerSource({
      readDocument: () => readConsumerFile(paths.recordedAnswersFile),
    }),
  };

  return {
    ports,
    paths,
    shutdown: () => telemetryAdapter.shutdown(),
  };
}
