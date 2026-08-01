import type { ProcedureDefinition } from '@continuity/contracts/runtime';
import { FORBIDDEN_CLAIMS, findForbiddenClaims } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptProjectBrief } from './application/briefs.js';
import { acceptCaseCommand, openCaseCommand } from './application/cases.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import {
  buildStudioSnapshot,
  composeStudioSnapshot,
  type StudioSnapshotInputs,
} from './application/studio.js';
import {
  explainRun,
  inspectCase,
  inspectSignal,
  listAcceptedBriefs,
  listCases,
  listRuns,
  listSignals,
} from './application/queries.js';
import { readState } from './application/context.js';
import { withReadSession } from './application/read-session.js';
import { resumeReadiness, type ResumeReadiness } from './application/resume-plan.js';
import type { ApplicationPorts } from './ports.js';
import {
  createTestPorts,
  SIGNAL_ENVELOPE,
  StubCheckEvaluator,
  StubCommandRunner,
  TEST_ENVELOPE,
  type TestPortsOverrides,
} from './test-doubles.js';

/**
 * The Studio snapshot (ADR-0031 D-E). **No input to any Studio test is
 * hand-authored** (D-M): every snapshot below is built by the real application
 * layer over a ledger the real engine produced, in-process. A test over a
 * hand-written fixture would prove exactly what the Stage-0 fixture Studio
 * proved, which is nothing about a runtime.
 */

const CHECK_ID = 'official.declared-test-passes';
const TEST_NAME = 'orders outbox dispatches once';
const OPTIONS = {
  capturePolicy: 'standard',
  projectRoot: '/tmp/a-machine/tiny-orders',
  continuityVersion: '0.1.0',
} as const;

async function acceptedProject(overrides: TestPortsOverrides = {}): Promise<ApplicationPorts> {
  const ports = createTestPorts(overrides);
  const proposal = await proposeProfile(ports);
  await acceptProfileProposal(ports, TEST_ENVELOPE, {
    proposal,
    reasonCode: 'matches-observed-facts',
  });
  return ports;
}

/** Walk the real path: a Signal, a Case, its acceptance, and a Run of it. */
async function walkedProject(overrides: TestPortsOverrides = {}) {
  const ports = await acceptedProject(overrides);
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    title: 'Verify the declared outbox test',
    intendedOutcome: 'The declared outbox test passes with Proof.',
    conditionStatement: `The declared test "${TEST_NAME}" passes.`,
    checkId: CHECK_ID,
    checkVersion: '1.0.0',
    params: { test_name: TEST_NAME },
  });
  await acceptCaseCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    reasonCode: 'outcome-agreed',
  });
  const run = await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    procedureId: 'official.verify-declared-test',
    procedureVersion: '1.0.0',
  });
  return { ports, caseId: opened.case.caseId, signalId: submitted.signal.signalId, run };
}

/**
 * Gather the composer's inputs the same way the query does, without it — over
 * one read session, exactly as the query now does (ADR-0042).
 */
async function gather(ports: ApplicationPorts): Promise<StudioSnapshotInputs> {
  return withReadSession(ports, async (session) => {
    const state = session.state;
    const signals = await listSignals(session);
    const cases = await listCases(session);
    const runs = await listRuns(session);
    const acceptedBriefs = await listAcceptedBriefs(session);
    return {
      generatedAt: '2026-07-28T00:00:00.000Z',
      continuityVersion: OPTIONS.continuityVersion,
      eventCount: state.events.length,
      profile: session.profile,
      profileDigest: state.profile?.digest ?? '',
      signals,
      cases,
      runs,
      acceptedBriefs,
      inspectedSignals: await Promise.all(
        signals.map((signal) => inspectSignal(session, signal.signalId)),
      ),
      inspectedCases: await Promise.all(cases.map((entry) => inspectCase(session, entry.caseId))),
      explainedRuns: await Promise.all(
        runs.map((run) =>
          explainRun(session, run.runId, {
            capturePolicy: OPTIONS.capturePolicy,
            projectRoot: OPTIONS.projectRoot,
          }),
        ),
      ),
      // What a continuation would carry for each Run, decided by the module the
      // command decides from (ADR-0050 D-H). It reads the projection this
      // session already built and the same definitions port `explainRun` reads
      // the catalog from, so the port surface below is unchanged.
      resumeReadiness: new Map(
        await Promise.all(
          runs.map(async (run): Promise<[string, ResumeReadiness]> => {
            const [id, version] = run.procedure.split('@');
            const procedure = await ports.definitions
              .loadProcedure(id ?? '', version ?? '')
              .then((resolved): ProcedureDefinition | null => resolved.definition)
              .catch(() => null);
            const recorded = state.runs.get(run.runId);
            if (!recorded) return [run.runId, { can: false, why: 'no record' }];
            return [
              run.runId,
              resumeReadiness({
                run: recorded,
                owner: state.cases.get(recorded.record.caseId),
                procedure,
              }),
            ];
          }),
        ),
      ),
    };
  });
}

describe('the Studio snapshot is a reading of the record', () => {
  it('names the real Signals, Cases and Runs the same queries report', async () => {
    const { ports, caseId, signalId, run } = await walkedProject();
    const snapshot = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );

    expect(snapshot.signals.map((signal) => signal.signal_id)).toEqual([signalId]);
    expect(snapshot.cases.map((entry) => entry.case_id)).toEqual([caseId]);
    expect(snapshot.runs.map((entry) => entry.run_id)).toEqual([run.run.runId]);
    expect(snapshot.snapshot.event_count).toBe((await readState(ports)).events.length);
    expect(snapshot.snapshot.refresh_command).toBe('continuity studio');
  });

  it('keeps a Run’s two outcomes as two fields, and never fuses them (rule 1)', async () => {
    const { ports } = await walkedProject();
    const snapshot = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );
    const run = snapshot.runs[0];

    expect(run?.execution).toBe('succeeded');
    expect(run?.verification).toBe('passed');
    // There is no third field either: nothing in the payload offers a reader a
    // pre-joined word to render instead of the two.
    expect(Object.keys(run ?? {})).not.toContain('status');
    expect(Object.keys(run ?? {})).not.toContain('outcome');
  });

  it('shows an open Case with a failed Run as open, and names the Check (rule 4)', async () => {
    const { ports } = await walkedProject({
      commands: new StubCommandRunner({
        exitCode: 1,
        stdout: `TAP version 13\n1..1\nnot ok 1 - ${TEST_NAME}\n`,
      }),
      checks: new StubCheckEvaluator({
        status: 'failed',
        reasonCode: 'check-failed',
        detail: `The declared assertion "${TEST_NAME}" did not pass.`,
      }),
    });
    const snapshot = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );
    const entry = snapshot.cases[0];
    const run = snapshot.runs[0];

    expect(entry?.lifecycle).toBe('open');
    expect(entry?.acceptance).toBe('accepted');
    expect(run?.verification).toBe('failed');
    expect(entry?.attention?.run_id).toBe(run?.run_id);
    expect(entry?.attention?.summary).toContain('not verified');
    // "failed" attaches to the Run and to a named Check, never to the Case.
    expect(run?.checks.some((check) => check.status === 'failed')).toBe(true);
    expect(run?.checks.every((check) => check.check_id.length > 0)).toBe(true);
  });

  it('carries the source revision as recorded, and never compares it (rule 3)', async () => {
    const { ports } = await walkedProject();
    const snapshot = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );

    expect(snapshot.runs[0]?.source_revision?.head).toBe('f'.repeat(40));
    expect(snapshot.runs[0]?.source_revision?.untracked).toBe(false);
    expect(snapshot.runs[0]?.source_revision?.note).toContain('not compared');
    expect(JSON.stringify(snapshot)).not.toContain('current tree differs');
  });

  it('prints the line that would record the judgment, and marks it complete (D-H)', async () => {
    const ports = await acceptedProject();
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      title: 'Verify the declared outbox test',
      intendedOutcome: 'The declared outbox test passes with Proof.',
      conditionStatement: `The declared test "${TEST_NAME}" passes.`,
      checkId: CHECK_ID,
      checkVersion: '1.0.0',
      params: { test_name: TEST_NAME },
    });

    const proposed = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );
    expect(proposed.cases[0]?.next_command).toEqual({
      what: 'This Case is open and has not been accepted. Nothing may run under it yet.',
      command: `continuity case accept ${opened.case.caseId} --reason outcome-agreed`,
      complete: true,
      note: expect.stringContaining('human-floor Decision'),
      // The one act a surface with controls may perform (ADR-0033 D-F). The
      // write surface is derived from the record, so a renderer cannot invent
      // one and a server can re-derive the same fact before recording.
      act: 'case-acceptance',
      printed_only_note: null,
    });

    // Accepted with no Run: the record names no Procedure, so the line that
    // would start one is NOT presented as runnable (increment 18, finding F5).
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
    });
    const accepted = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );
    expect(accepted.cases[0]?.next_command?.complete).toBe(false);
    expect(accepted.cases[0]?.next_command?.command).toContain('<id@version>');
    // A Run is work, not a judgment: this line stays printed, on every surface.
    expect(accepted.cases[0]?.next_command?.act).toBeNull();
    expect(accepted.cases[0]?.next_command?.printed_only_note).toContain(
      'records a judgment; it does not perform work',
    );
    expect(accepted.cases[0]?.next_command?.note).toContain('template');

    // After a Run there is a Procedure to name, and the line becomes complete.
    await startRunCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      procedureId: 'official.verify-declared-test',
      procedureVersion: '1.0.0',
    });
    const ran = await withReadSession(ports, (session) => buildStudioSnapshot(session, OPTIONS));
    expect(ran.cases[0]?.next_command).toBeNull();
  });

  /**
   * ADR-0032 D-I. ADR-0031 deviation 5 left the Project view listing accepted
   * Procedures but not accepted Briefs, and stated the gap on the page. The gap
   * is closed by **extending the declared list of query inputs**, so the two
   * things worth asserting are that the rows are there and that they read as an
   * acceptance of bytes rather than as an approval of work.
   */
  it('lists the Briefs this project accepted, with what the acceptance pinned', async () => {
    const ports = await acceptedProject();
    const before = await withReadSession(ports, (session) => buildStudioSnapshot(session, OPTIONS));
    expect(before.project.briefs).toEqual([]);

    const text = '# Fix the outbox\n\nMake the declared test pass. Change nothing else.\n';
    const accepted = await acceptProjectBrief(ports, TEST_ENVELOPE, {
      briefId: 'project.fix-the-outbox',
      version: '1.0.0',
      text,
      location: '.continuity/briefs/project.fix-the-outbox.1.0.0.brief.md',
      reasonCode: 'reviewed-and-accepted',
    });

    const after = await withReadSession(ports, (session) => buildStudioSnapshot(session, OPTIONS));
    expect(after.project.briefs).toHaveLength(1);
    const [brief] = after.project.briefs;
    if (!brief) throw new Error('expected the accepted Brief to be listed');
    expect(brief.id).toBe('project.fix-the-outbox');
    expect(brief.version).toBe('1.0.0');
    expect(brief.provenance).toBe('project');
    // The digest is the one the acceptance recorded, not one this page computed.
    expect(brief.digest).toBe(accepted.digest);
    expect(brief.bytes).toBe(accepted.bytes);
    expect(brief.bytes).toBe(text.length);
    expect(brief.acceptance_decision_id).toBe(accepted.decision.decisionId);
    expect(brief.accepted_at).not.toBe('');
    // Rule 11: nothing about an accepted Brief reads as reviewed work, an
    // approval, or a thing that is done. What was accepted is a text.
    expect(findForbiddenClaims(brief.provenance_note)).toEqual([]);
    expect(brief.provenance_note).toContain('pinned their digest');
    expect(brief.provenance_note).toContain('nothing about any work it describes');
    // And the Brief's own text is not on the page: the acceptance pinned it,
    // and the page shows what was pinned rather than what was written.
    expect(JSON.stringify(after)).not.toContain('Change nothing else');
  });

  it('carries every qualification the wording rules require', async () => {
    const { ports } = await walkedProject();
    const snapshot = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );

    expect(snapshot.snapshot.snapshot_note).toContain('not a live view');
    expect(snapshot.snapshot.actor_note).toContain('does not authenticate');
    expect(snapshot.signals[0]?.authority_note).toContain('no mutation authority');
    expect(snapshot.signals[0]?.deduplication_note).toContain('fingerprint');
    expect(snapshot.project.procedures[0]?.provenance_note.length).toBeGreaterThan(0);
  });

  // This asserts the phrase list over the **whole** snapshot, and that is
  // legitimate here for a reason that does not travel: every record in this
  // snapshot was authored by the fixture above, so every word in the artifact
  // is the product's own or this test's. Over a snapshot built from a real
  // ledger it would not be legitimate — a record carries whatever a person
  // typed, and this repository's own Case proposals carry two phrases from the
  // list (ADR-0038 D-M, and `studio-wording.test.ts` pins it). There the
  // assertion is scoped to the surface's own words instead.
  it('contains no forbidden claim of rule 11', async () => {
    const { ports } = await walkedProject();
    const snapshot = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );

    expect(findForbiddenClaims(JSON.stringify(snapshot))).toEqual([]);
    expect(FORBIDDEN_CLAIMS.length).toBeGreaterThan(0);
  });
});

describe('the snapshot inherits its sanitization rather than re-implementing it', () => {
  it('carries no absolute machine path, because the run explanation already replaced it', async () => {
    const { ports } = await walkedProject({
      commands: new StubCommandRunner({
        exitCode: 0,
        stdout: `TAP version 13\n1..1\nok 1 - ${TEST_NAME}\n# ran in ${OPTIONS.projectRoot}\n`,
      }),
    });
    const snapshot = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );
    const serialized = JSON.stringify(snapshot);

    expect(serialized).not.toContain(OPTIONS.projectRoot);
    expect(serialized).toContain('<project>');
  });

  it('carries no model reasoning channel, by construction', async () => {
    const { ports } = await walkedProject();
    const snapshot = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS),
    );
    for (const run of snapshot.runs) {
      for (const step of run.steps) {
        if (step.execution) expect(step.execution.contains_model_reasoning).toBe(false);
      }
      expect(run.diagnostics.verbosity_changes_truth).toBe(false);
    }
  });
});

describe('the composer is pure, and the query reads and nothing else', () => {
  it('produces the same document from the same inputs, with no ports in its signature', async () => {
    const { ports } = await walkedProject();
    const inputs = await gather(ports);

    expect(composeStudioSnapshot(inputs)).toEqual(composeStudioSnapshot(inputs));
    // The same inputs, gathered again from the same untouched record.
    expect(composeStudioSnapshot(await gather(ports))).toEqual(composeStudioSnapshot(inputs));
  });

  it('is the same document the query builds, so the query adds nothing of its own', async () => {
    const { ports } = await walkedProject();
    const inputs = await gather(ports);
    const built = await withReadSession(ports, (session) => buildStudioSnapshot(session, OPTIONS));

    // `generated_at` is the one thing the query reads from the clock; every
    // other byte comes from the query results the composer was handed.
    expect({ ...built, snapshot: { ...built.snapshot, generated_at: inputs.generatedAt } }).toEqual(
      composeStudioSnapshot(inputs),
    );
  });

  /**
   * The checkable form of "its only inputs are the existing query results": it
   * touches no port that those queries do not touch. No command runner, no
   * workspace, no tracker, no publication port, no model, no lock, no append —
   * so it can neither act nor be blocked by something that is acting.
   */
  it('touches no port outside the ones the queries it calls already read', async () => {
    const { ports } = await walkedProject();
    const touched = new Set<string>();
    const watched = new Proxy(ports, {
      get(target, property, receiver) {
        if (typeof property === 'string') touched.add(property);
        return Reflect.get(target, property, receiver);
      },
    }) as ApplicationPorts;

    await withReadSession(watched, (session) => buildStudioSnapshot(session, OPTIONS));

    expect([...touched].sort()).toEqual(
      ['clock', 'definitions', 'diagnostics', 'digest', 'evidence', 'ledger', 'profiles'].sort(),
    );
    for (const forbidden of [
      'commands',
      'workspace',
      'checks',
      'reports',
      'models',
      'submissions',
      'sourceRevision',
      'tracker',
      'publication',
      'scanner',
      'lock',
      'runLock',
      'telemetry',
      'ids',
    ]) {
      expect(touched.has(forbidden)).toBe(false);
    }
  });

  it('appends nothing: the ledger is byte-identical after it has been read', async () => {
    const { ports } = await walkedProject();
    const before = await ports.ledger.read();
    await withReadSession(ports, (session) => buildStudioSnapshot(session, OPTIONS));
    const after = await ports.ledger.read();

    expect(after.length).toBe(before.length);
    expect(JSON.stringify(after)).toBe(JSON.stringify(before));
  });
});

// --------------------- increment 32: the two inspection documents are typed --

/**
 * **The silent-default proof** (ADR-0055 D-B; the shape is ADR-0050 D-A item
 * 2's, applied to the two documents `C11` left untyped). A renamed field on a
 * Signal or Case inspection document must be a **type error the composition
 * refuses**, never a field access that silently reads as `''` or `[]`.
 *
 * Written the way `C10` established (ADR-0049): the `@ts-expect-error`
 * directive **is** the assertion and `pnpm typecheck` executes it. Red at the
 * baseline, where both documents are `Record<string, unknown>` and any name at
 * all reads as `unknown` — the directives are unused there, which TypeScript
 * reports as an error of its own. Every negative has a positive control beside
 * it, so a renamed real field takes the control down rather than letting the
 * negative error for a reason nobody meant.
 */
type InspectedSignalDocument = StudioSnapshotInputs['inspectedSignals'][number];
type InspectedCaseDocument = StudioSnapshotInputs['inspectedCases'][number];

// @ts-expect-error - increment 32: a renamed Signal-inspection field is refused by the type checker, never read as ''
const renamedSignalFieldIsRefused = (document: InspectedSignalDocument) => document.sumary;

/** The positive control: the real field is a field access the checker judges. */
const signalFieldIsJudged = (document: InspectedSignalDocument) => document.summary;

// @ts-expect-error - increment 32: a renamed Case-inspection field is refused by the type checker, never read as []
const renamedCaseFieldIsRefused = (document: InspectedCaseDocument) => document.runsIds;

/** The positive control: the real field is a field access the checker judges. */
const caseFieldIsJudged = (document: InspectedCaseDocument) => document.runIds;

describe('increment 32: the inspection documents are typed, executed by pnpm typecheck', () => {
  it('keeps the four fixtures above referenced, so nothing deletes them as unused', () => {
    expect(typeof renamedSignalFieldIsRefused).toBe('function');
    expect(typeof signalFieldIsJudged).toBe('function');
    expect(typeof renamedCaseFieldIsRefused).toBe('function');
    expect(typeof caseFieldIsJudged).toBe('function');
  });
});
