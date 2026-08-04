import type { ProcedureDefinition } from '@continuity/contracts/runtime';
import {
  FORBIDDEN_CLAIMS,
  findForbiddenClaims,
  toDomain,
  toRecord,
} from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import { acceptProjectBrief } from './application/briefs.js';
import { acceptCaseCommand, openCaseCommand, openCaseFromProposal } from './application/cases.js';
import { acceptProfileProposal, proposeProfile } from './application/onboarding.js';
import { acceptProjectProcedure } from './application/procedures.js';
import { startRunCommand } from './application/runs.js';
import { submitSignal } from './application/signals.js';
import {
  buildStudioSnapshot,
  composeStudioSnapshot,
  deriveProfileRescan,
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
import { profileRegisterLines } from './profile-diff.js';
import { withReadSession } from './application/read-session.js';
import { resumeReadiness, type ResumeReadiness } from './application/resume-plan.js';
import type {
  ApplicationPorts,
  CommittedBriefArtifact,
  CommittedCaseProposalArtifact,
  CommittedProcedureArtifact,
  CommittedSignalEnvelopeArtifact,
} from './ports.js';
import {
  AGENT_PROCEDURE,
  createTestPorts,
  DroppedScriptScanner,
  GROUNDING_CHECK,
  PROPOSAL,
  SIGNAL_ENVELOPE,
  StubArtifacts,
  StubCheckEvaluator,
  StubCommandRunner,
  StubDefinitions,
  StubModelInvocation,
  StubScanner,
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

/**
 * What a walk binds its Run to, and what its Case declares as the condition.
 * The default is the declared-test Procedure every walk below uses; the
 * grounding one is named by the walk that needs a step with execution facts.
 */
interface WalkedProcedure {
  readonly procedureId: string;
  readonly version: string;
  readonly conditionStatement: string;
  readonly checkId: string;
  readonly params: Record<string, string>;
}

const DECLARED_TEST_WALK: WalkedProcedure = {
  procedureId: 'official.verify-declared-test',
  version: '1.0.0',
  conditionStatement: `The declared test "${TEST_NAME}" passes.`,
  checkId: CHECK_ID,
  params: { test_name: TEST_NAME },
};

/** Walk the real path: a Signal, a Case, its acceptance, and a Run of it. */
async function walkedProject(
  overrides: TestPortsOverrides = {},
  procedure: WalkedProcedure = DECLARED_TEST_WALK,
) {
  const ports = await acceptedProject(overrides);
  const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
  if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
  const opened = await openCaseCommand(ports, TEST_ENVELOPE, {
    fromSignalId: submitted.signal.signalId,
    title: 'Verify the declared outbox test',
    intendedOutcome: 'The declared outbox test passes with Proof.',
    conditionStatement: procedure.conditionStatement,
    checkId: procedure.checkId,
    checkVersion: '1.0.0',
    params: procedure.params,
  });
  await acceptCaseCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    reasonCode: 'outcome-agreed',
  });
  const run = await startRunCommand(ports, TEST_ENVELOPE, {
    caseId: opened.case.caseId,
    procedureId: procedure.procedureId,
    procedureVersion: procedure.version,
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
      // The committed artefacts and the rescan derivation, exactly as the
      // query gathers them (ADR-0055 D-D clause 1).
      committedProcedures: await ports.artifacts.listProcedures(),
      committedBriefs: await ports.artifacts.listBriefs(),
      committedCaseProposals: await ports.artifacts.listCaseProposals(),
      committedSignalEnvelopes: await ports.artifacts.listSignalEnvelopes(),
      profileRescan: await deriveProfileRescan(session, ports.scanner),
      // The one reading from outside the record, gathered exactly as the query
      // gathers it: one `inspect()`, with the moment it was taken (ADR-0062 D-5).
      runLock: { observedAt: ports.clock.now(), inspected: await ports.runLock.inspect() },
      // Every Procedure the page asks about, resolved exactly as the query
      // resolves it — each Run's, and each one a Case's proposal named for its
      // first Run (ADR-0057 D-C, ADR-0060 D-D). `null` is the answer for a
      // definition that does not load here, and it is a fact rather than an
      // error.
      procedureDefinitions: new Map(
        await Promise.all(
          [
            ...new Set([
              ...runs.map((run) => run.procedure),
              ...(await Promise.all(cases.map((entry) => inspectCase(session, entry.caseId))))
                .map((record) => record.intendedProcedure)
                .filter((intended) => intended !== undefined)
                .map((intended) => `${intended.procedureId}@${intended.version}`),
            ]),
          ].map(async (ref): Promise<[string, ProcedureDefinition | null]> => {
            const [id, version] = ref.split('@');
            return ports.definitions
              .loadProcedure(id ?? '', version ?? '')
              .then((resolved): [string, ProcedureDefinition | null] => [ref, resolved.definition])
              .catch((): [string, ProcedureDefinition | null] => [ref, null]);
          }),
        ),
      ),
      acceptedProcedures: state.acceptedProcedures,
      acceptedBriefKeys: [...state.acceptedBriefs.keys()],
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
      buildStudioSnapshot(session, OPTIONS, ports),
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
      buildStudioSnapshot(session, OPTIONS, ports),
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
      buildStudioSnapshot(session, OPTIONS, ports),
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
      buildStudioSnapshot(session, OPTIONS, ports),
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
      buildStudioSnapshot(session, OPTIONS, ports),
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
      buildStudioSnapshot(session, OPTIONS, ports),
    );
    expect(accepted.cases[0]?.next_command?.complete).toBe(false);
    expect(accepted.cases[0]?.next_command?.command).toContain('<id@version>');
    // A first Run stays terminal (ADR-0057 D-C): the record does not name
    // which Procedure it chooses, so this line stays printed on every
    // surface, and the note says a Run the record proposes whole is offered.
    // (Amended in increment 34: the note used to end "A Run is begun at a
    // terminal", which stopped being true when Run start entered on its
    // fired trigger.)
    expect(accepted.cases[0]?.next_command?.act).toBeNull();
    expect(accepted.cases[0]?.next_command?.printed_only_note).toContain(
      'A Run is started from this page only where the record proposes its complete line',
    );
    expect(accepted.cases[0]?.next_command?.note).toContain('template');

    // After a Run there is a Procedure to name, and the line becomes complete.
    await startRunCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      procedureId: 'official.verify-declared-test',
      procedureVersion: '1.0.0',
    });
    const ran = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS, ports),
    );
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
    const before = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS, ports),
    );
    expect(before.project.briefs).toEqual([]);

    const text = '# Fix the outbox\n\nMake the declared test pass. Change nothing else.\n';
    const accepted = await acceptProjectBrief(ports, TEST_ENVELOPE, {
      briefId: 'project.fix-the-outbox',
      version: '1.0.0',
      text,
      location: '.continuity/briefs/project.fix-the-outbox.1.0.0.brief.md',
      reasonCode: 'reviewed-and-accepted',
    });

    const after = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS, ports),
    );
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
      buildStudioSnapshot(session, OPTIONS, ports),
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
      buildStudioSnapshot(session, OPTIONS, ports),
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
      buildStudioSnapshot(session, OPTIONS, ports),
    );
    const serialized = JSON.stringify(snapshot);

    expect(serialized).not.toContain(OPTIONS.projectRoot);
    expect(serialized).toContain('<project>');
  });

  /**
   * **Replaced in increment 40, and the replacement is what the old assertion
   * was pretending to be** (ADR-0063 D-3, D-12).
   *
   * It used to read `execution.contains_model_reasoning` and assert it `false`.
   * The field was typed `false`, so it could hold nothing else: the assertion
   * read a promise back out of the payload that put it there. What is asserted
   * now is the shape — the composed execution facts have **exactly** the members
   * the payload declares, and none of the explanation's reasoning-bearing
   * structures crosses at all. A composer widened to copy one takes this down.
   */
  it('carries no reasoning channel, and its execution facts are exactly what it declares', async () => {
    const { ports } = await walkedProject(
      {
        definitions: new StubDefinitions(AGENT_PROCEDURE, GROUNDING_CHECK),
        models: new StubModelInvocation({ citedAssertions: [TEST_NAME] }),
      },
      {
        procedureId: AGENT_PROCEDURE.procedureId,
        version: AGENT_PROCEDURE.version,
        conditionStatement: 'Every assertion the agent step cited appears verbatim in the report.',
        checkId: GROUNDING_CHECK.checkId,
        params: {},
      },
    );
    const snapshot = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS, ports),
    );

    const executions = snapshot.runs.flatMap((run) =>
      run.steps.flatMap((step) => (step.execution ? [step.execution] : [])),
    );
    expect(executions.length, 'this walk records no step with execution facts').toBeGreaterThan(0);
    for (const execution of executions) {
      expect(Object.keys(execution).sort()).toEqual([
        'catalog_version',
        'effort',
        'est_tokens',
        'justification',
        'model_id',
        'model_label',
        'objective',
        'rationale',
        'selected_by',
      ]);
    }

    // The explanation's own redaction object, its composed context and the
    // slices inside it are where a reasoning channel would have to arrive from.
    // None of them is a member of anything the page is handed.
    const serialized = JSON.stringify(snapshot);
    for (const key of ['redaction', 'authored_text', 'composed_context', 'packs', 'excluded']) {
      expect(serialized, `the payload carries a "${key}" member`).not.toContain(`"${key}":`);
    }
    // And the word itself reaches no field name and no composed sentence: the
    // page's own paragraph about it is the renderer's, over a step that has one.
    expect(serialized).not.toContain('reasoning');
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
    const built = await withReadSession(ports, (session) =>
      buildStudioSnapshot(session, OPTIONS, ports),
    );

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

    await withReadSession(watched, (session) => buildStudioSnapshot(session, OPTIONS, watched));

    // `artifacts` and `scanner` joined the read surface in increment 32
    // (ADR-0055 D-D clause 1): the committed-artefact listings and the
    // deterministic rescan are what the proposal derivations read. Both are
    // readings — the artifacts port has no write, and a scan writes nothing.
    //
    // `runLock` joined it in increment 39 (ADR-0062 D-5, D-6), and this proof
    // is at **port** granularity, so it cannot say the thing that makes that
    // safe: exactly one of the port's three methods is reachable, and the two
    // that act on the lock are absent from the type the build takes.
    // `studio-snapshot.test.ts` is where that is decided, at method
    // granularity; the writer lock stays forbidden below, unchanged.
    expect([...touched].sort()).toEqual(
      [
        'artifacts',
        'clock',
        'definitions',
        'diagnostics',
        'digest',
        'evidence',
        'ledger',
        'profiles',
        'runLock',
        'scanner',
      ].sort(),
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
      'lock',
      'telemetry',
      'ids',
    ]) {
      expect(touched.has(forbidden)).toBe(false);
    }
  });

  it('appends nothing: the ledger is byte-identical after it has been read', async () => {
    const { ports } = await walkedProject();
    const before = await ports.ledger.read();
    await withReadSession(ports, (session) => buildStudioSnapshot(session, OPTIONS, ports));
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

// --------------------------------------- increment 32: the record proposes --

/**
 * The four proposal derivations (ADR-0055 D-D clause 1): the snapshot derives
 * complete `StudioNextCommand` lines from the record and the project's own
 * tree, and stops deriving each the moment the ledger holds the act. The
 * committed artefacts a test stages are consumer-authored in real life too —
 * the runtime never writes one — and every snapshot below is still produced by
 * the real composition over a ledger the real engine wrote.
 */
const PROJECT_PROCEDURE: ProcedureDefinition = {
  schemaVersion: '0.4.0',
  procedureId: 'project.verify-the-declared-test',
  version: '1.0.0',
  title: 'Verify the declared test',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      stepId: 'run-declared-test',
      title: 'Run the declared test command',
      executor: 'command',
      commandRef: 'test',
    },
    {
      stepId: 'evaluate-declared-test',
      title: 'Evaluate the declared-test Check',
      executor: 'check',
      checkId: CHECK_ID,
      checkVersion: '1.0.0',
    },
  ],
};

const COMMITTED_PROCEDURE: CommittedProcedureArtifact = {
  definition: PROJECT_PROCEDURE,
  document: toRecord(PROJECT_PROCEDURE),
  digest: `sha256:${'d'.repeat(64)}`,
  location: '.continuity/procedures/project.verify-the-declared-test.1.0.0.procedure.json',
};

const COMMITTED_BRIEF: CommittedBriefArtifact = {
  briefId: 'project.fix-the-outbox',
  version: '1.0.0',
  text: 'Fix the failing outbox test without changing the suite.',
  digest: `sha256:${'b'.repeat(64)}`,
  bytes: 55,
  location: '.continuity/briefs/project.fix-the-outbox.1.0.0.brief.md',
};

const CASE_PROPOSAL_DOCUMENT = {
  title: 'Verify the declared outbox test end to end',
  intended_outcome: 'The declared outbox test passes with Proof.',
  completion_conditions: [
    {
      condition_id: 'declared-completion',
      statement: `The declared test "${TEST_NAME}" passes.`,
      checks: [{ check_id: CHECK_ID, version: '1.0.0', params: { test_name: TEST_NAME } }],
    },
  ],
};

const COMMITTED_CASE_PROPOSAL: CommittedCaseProposalArtifact = {
  proposal: toDomain(CASE_PROPOSAL_DOCUMENT as never),
  document: CASE_PROPOSAL_DOCUMENT,
  digest: `sha256:${'c'.repeat(64)}`,
  location: '.continuity/cases/verify-outbox.case.json',
};

const snapshotOf = (ports: ApplicationPorts) =>
  withReadSession(ports, (session) => buildStudioSnapshot(session, OPTIONS, ports));

/**
 * A committed Signal envelope (ADR-0056 D-B): the exact shape `continuity
 * signal submit <file>` reads, under `.continuity/signals/`, with a
 * fingerprint of its own so the walked project's Signal does not capture it.
 */
const SIGNAL_ENVELOPE_DOCUMENT = {
  ...SIGNAL_ENVELOPE,
  id: 'SIG-3301',
  subject: 'orders retry',
  data: {
    ...SIGNAL_ENVELOPE.data,
    summary: 'The retry behaviour needs a verified Case.',
    fingerprint: 'tiny-orders:test.regressed:retry',
  },
};

const COMMITTED_SIGNAL_ENVELOPE: CommittedSignalEnvelopeArtifact = {
  document: SIGNAL_ENVELOPE_DOCUMENT,
  summary: SIGNAL_ENVELOPE_DOCUMENT.data.summary,
  source: SIGNAL_ENVELOPE_DOCUMENT.source,
  subject: SIGNAL_ENVELOPE_DOCUMENT.subject,
  type: SIGNAL_ENVELOPE_DOCUMENT.type,
  fingerprint: SIGNAL_ENVELOPE_DOCUMENT.data.fingerprint,
  digest: `sha256:${'e'.repeat(64)}`,
  location: '.continuity/signals/orders-retry.signal.json',
};

describe('increment 32: the record proposes, and stops proposing what the ledger holds', () => {
  it('proposes accepting a committed Procedure the ledger has not accepted, and stops once it has', async () => {
    const { ports } = await walkedProject({
      artifacts: new StubArtifacts({ procedures: [COMMITTED_PROCEDURE] }),
    });

    const before = await snapshotOf(ports);
    expect(before.proposals.procedures).toHaveLength(1);
    expect(before.proposals.procedures[0]).toMatchObject({
      id: PROJECT_PROCEDURE.procedureId,
      version: PROJECT_PROCEDURE.version,
      digest: COMMITTED_PROCEDURE.digest,
      title: PROJECT_PROCEDURE.title,
    });
    // The target travels whole: the steps are on the payload, so they are on
    // the screen when the choice is made (ADR-0055 D-E).
    expect(before.proposals.procedures[0]?.steps.map((step) => step.executor)).toEqual([
      'command',
      'check',
    ]);
    expect(before.proposals.procedures[0]?.steps[1]?.check_ref).toBe(`${CHECK_ID}@1.0.0`);
    expect(before.proposals.procedures[0]?.next_command).toMatchObject({
      act: 'procedure-acceptance',
      complete: true,
      command: `continuity procedure accept ${COMMITTED_PROCEDURE.location} --reason reviewed-and-accepted`,
    });

    await acceptProjectProcedure(
      ports,
      TEST_ENVELOPE,
      async () => ({ definition: PROJECT_PROCEDURE, digest: COMMITTED_PROCEDURE.digest }),
      {
        document: COMMITTED_PROCEDURE.document,
        location: COMMITTED_PROCEDURE.location,
        reasonCode: 'reviewed-and-accepted',
      },
    );

    const after = await snapshotOf(ports);
    expect(after.proposals.procedures).toEqual([]);
    // The count moved with the derivation, because it is the same derivation.
    expect(before.snapshot.awaiting_count).toBe(after.snapshot.awaiting_count + 1);
  });

  it('proposes accepting a committed Brief the ledger has not accepted, with its bytes whole', async () => {
    const { ports } = await walkedProject({
      artifacts: new StubArtifacts({ briefs: [COMMITTED_BRIEF] }),
    });

    const before = await snapshotOf(ports);
    expect(before.proposals.briefs).toHaveLength(1);
    // The Brief's own text is the target, shown verbatim (ADR-0055 D-E).
    expect(before.proposals.briefs[0]?.text).toBe(COMMITTED_BRIEF.text);
    expect(before.proposals.briefs[0]?.next_command).toMatchObject({
      act: 'brief-acceptance',
      complete: true,
      command: `continuity brief accept ${COMMITTED_BRIEF.location} --reason reviewed-and-accepted`,
    });

    await acceptProjectBrief(ports, TEST_ENVELOPE, {
      text: COMMITTED_BRIEF.text,
      location: COMMITTED_BRIEF.location,
      briefId: COMMITTED_BRIEF.briefId,
      version: COMMITTED_BRIEF.version,
      reasonCode: 'reviewed-and-accepted',
    });

    expect((await snapshotOf(ports)).proposals.briefs).toEqual([]);
  });

  it('proposes accepting a changed rescan as proposed, and nothing when nothing changed', async () => {
    const { ports } = await walkedProject();

    // The scanner reports exactly what was accepted: no change, no proposal.
    expect((await snapshotOf(ports)).proposals.profile).toBeNull();

    // The project moved under the accepted Profile: the same deterministic
    // rescan the CLI previews derives the pending proposal.
    const movedProposal = {
      ...PROPOSAL,
      facts: [
        ...PROPOSAL.facts,
        {
          factId: 'fact-000000000002',
          kind: 'package-manager' as const,
          value: 'pnpm',
          source: 'pnpm-lock.yaml',
          confidence: 1,
          method: 'deterministic' as const,
        },
      ],
    };
    const moved: ApplicationPorts = { ...ports, scanner: new StubScanner(movedProposal) };
    const proposed = await snapshotOf(moved);
    expect(proposed.proposals.profile).not.toBeNull();
    expect(proposed.proposals.profile?.change_summary).toContain('fact added');
    expect(proposed.proposals.profile?.next_command).toMatchObject({
      act: 'profile-acceptance',
      complete: true,
      command: 'continuity init --accept --reason reviewed-and-accepted',
    });
    // The proposed facts are the target, shown whole (ADR-0055 D-E), and the
    // rule-18 register sentence travels with them.
    expect(proposed.proposals.profile?.facts).toHaveLength(2);
    expect(proposed.proposals.profile?.register_note).toContain(
      'does not change what Continuity runs',
    );
  });

  it('proposes opening a committed Case proposal beside the record’s open Signals, and stops once it is opened', async () => {
    const ports = await acceptedProject({
      artifacts: new StubArtifacts({ caseProposals: [COMMITTED_CASE_PROPOSAL] }),
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');

    const before = await snapshotOf(ports);
    // The record's own open Signals: recorded, and not yet named by any Case.
    expect(before.proposals.open_signals.map((signal) => signal.signal_id)).toEqual([
      submitted.signal.signalId,
    ]);
    expect(before.proposals.cases).toHaveLength(1);
    expect(before.proposals.cases[0]?.completion_conditions[0]?.check_ids).toEqual([CHECK_ID]);
    expect(before.proposals.cases[0]?.next_command).toMatchObject({
      act: 'case-opening',
      complete: true,
      command: `continuity case open --from ${COMMITTED_CASE_PROPOSAL.location} --from-signal ${submitted.signal.signalId}`,
    });

    await openCaseFromProposal(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      document: COMMITTED_CASE_PROPOSAL.document,
      location: COMMITTED_CASE_PROPOSAL.location,
    });

    const after = await snapshotOf(ports);
    // Opened is recognised by content: the proposal was copied into the ledger
    // verbatim, so the Case that equals it is the document, opened.
    expect(after.proposals.cases).toEqual([]);
    // …and the Signal it answered is no longer open.
    expect(after.proposals.open_signals).toEqual([]);
  });

  it('prints the Case-proposal line as a template when the record holds no open Signal', async () => {
    // walkedProject answers its one Signal with a Case, so none stays open.
    const { ports } = await walkedProject({
      artifacts: new StubArtifacts({ caseProposals: [COMMITTED_CASE_PROPOSAL] }),
    });

    const snapshot = await snapshotOf(ports);
    expect(snapshot.proposals.open_signals).toEqual([]);
    expect(snapshot.proposals.cases[0]?.next_command).toMatchObject({
      act: null,
      complete: false,
    });
    expect(snapshot.proposals.cases[0]?.next_command.command).toContain('<signal-id>');
    expect(snapshot.proposals.cases[0]?.next_command.note).toContain('template');
  });
});

describe('increment 33: the record proposes recording a committed Signal envelope', () => {
  it('proposes a committed envelope whose fingerprint is uncaptured, and stops once it is recorded', async () => {
    const { ports } = await walkedProject({
      artifacts: new StubArtifacts({ signalEnvelopes: [COMMITTED_SIGNAL_ENVELOPE] }),
    });

    const before = await snapshotOf(ports);
    expect(before.proposals.signals).toHaveLength(1);
    // The envelope travels whole: summary, source, subject, type and
    // fingerprint are on the payload, so they are on the screen when the
    // choice is made (ADR-0056 D-B).
    expect(before.proposals.signals[0]).toMatchObject({
      digest: COMMITTED_SIGNAL_ENVELOPE.digest,
      location: COMMITTED_SIGNAL_ENVELOPE.location,
      summary: COMMITTED_SIGNAL_ENVELOPE.summary,
      source: COMMITTED_SIGNAL_ENVELOPE.source,
      subject: COMMITTED_SIGNAL_ENVELOPE.subject,
      type: COMMITTED_SIGNAL_ENVELOPE.type,
      fingerprint: COMMITTED_SIGNAL_ENVELOPE.fingerprint,
    });
    expect(before.proposals.signals[0]?.next_command).toMatchObject({
      act: 'signal-recording',
      complete: true,
      command: `continuity signal submit ${COMMITTED_SIGNAL_ENVELOPE.location}`,
    });
    // Recording a Signal records no Decision, and the note says so.
    expect(before.proposals.signals[0]?.next_command.note).toContain('records no Decision');

    const submitted = await submitSignal(ports, TEST_ENVELOPE, {
      envelope: COMMITTED_SIGNAL_ENVELOPE.document,
    });
    expect(submitted.outcome).toBe('accepted');

    const after = await snapshotOf(ports);
    expect(after.proposals.signals).toEqual([]);
    // The count moved with the derivation, because it is the same derivation —
    // and the recorded Signal is now an open Signal, which proposes nothing by
    // itself, so the count falls by exactly the envelope's own line.
    expect(before.snapshot.awaiting_count).toBe(after.snapshot.awaiting_count + 1);
  });

  it('does not propose an envelope whose fingerprint the ledger already captured', async () => {
    // The walked project's own Signal carries SIGNAL_ENVELOPE's fingerprint,
    // so a committed envelope with the same fingerprint is the same ask,
    // already recorded — deduplication is by fingerprint, and the derivation
    // invents no work.
    const alreadyCaptured: CommittedSignalEnvelopeArtifact = {
      ...COMMITTED_SIGNAL_ENVELOPE,
      document: SIGNAL_ENVELOPE,
      fingerprint: SIGNAL_ENVELOPE.data.fingerprint,
      digest: `sha256:${'f'.repeat(64)}`,
      location: '.continuity/signals/orders-outbox.signal.json',
    };
    const { ports } = await walkedProject({
      artifacts: new StubArtifacts({ signalEnvelopes: [alreadyCaptured] }),
    });

    expect((await snapshotOf(ports)).proposals.signals).toEqual([]);
  });
});

// ------------------- increment 37: the Procedure a first Run is meant to use --

/**
 * The first-Run derivation, in its four states (ADR-0060 D-D).
 *
 * The line is complete, with `act: 'run-start'`, exactly when all three hold:
 * the Case names an `intended_procedure`, that Procedure resolves here **and**
 * is accepted at that exact version, and its definition declares no publish
 * step. Otherwise the line stays printed under wording rule 14, and its
 * sentence says **which** of the four states it is in.
 *
 * Every Case below is opened from a committed proposal by the real command,
 * over a ledger the real engine wrote: the field reaches the derivation the way
 * it reaches it in life, through a file a person authored and a person
 * accepted.
 */
describe('increment 37: what the record proposes for a Case’s first Run', () => {
  /** A project Procedure that publishes: resolvable, and never offerable. */
  const PUBLISHING_PROCEDURE: ProcedureDefinition = {
    schemaVersion: '0.4.0',
    procedureId: 'project.delegate-and-publish',
    version: '1.0.0',
    title: 'Delegate the work and publish the candidate',
    provenance: 'project',
    mutating: true,
    steps: [
      {
        stepId: 'evaluate-declared-test',
        title: 'Evaluate the declared-test Check',
        executor: 'check',
        checkId: CHECK_ID,
        checkVersion: '1.0.0',
      },
      { stepId: 'publish-candidate', title: 'Publish the candidate', executor: 'publish' },
    ],
  };

  const proposalNaming = (intended: { procedure_id: string; version: string } | null) => ({
    ...CASE_PROPOSAL_DOCUMENT,
    ...(intended === null ? {} : { intended_procedure: intended }),
  });

  /** A Case opened from a committed proposal and accepted, with no Run under it. */
  async function acceptedCase(
    intended: { procedure_id: string; version: string } | null,
    overrides: TestPortsOverrides = {},
  ) {
    const ports = await acceptedProject(overrides);
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');
    const opened = await openCaseFromProposal(ports, TEST_ENVELOPE, {
      fromSignalId: submitted.signal.signalId,
      document: proposalNaming(intended),
      location: '.continuity/cases/verify-outbox.case.json',
    });
    await acceptCaseCommand(ports, TEST_ENVELOPE, {
      caseId: opened.case.caseId,
      reasonCode: 'outcome-agreed',
    });
    return { ports, caseId: opened.case.caseId };
  }

  /**
   * **Found on this repository's own record, mid-increment.** The reading that
   * resolves definitions was built from the Runs and the **opened** Cases, and
   * a committed proposal names a Procedure before any Case has been opened from
   * it — so the panel that shows the target whole reported "does not load at
   * this revision" about a definition that loads perfectly, at exactly the
   * moment a person is deciding whether to open the Case. The third source is
   * asked now.
   */
  it('resolves a Procedure that only a committed proposal names, before any Case is opened', async () => {
    const ports = await acceptedProject({
      artifacts: new StubArtifacts({
        caseProposals: [
          {
            ...COMMITTED_CASE_PROPOSAL,
            proposal: {
              ...COMMITTED_CASE_PROPOSAL.proposal,
              intendedProcedure: { procedureId: 'official.verify-declared-test', version: '1.0.0' },
            },
          },
        ],
      }),
    });
    const submitted = await submitSignal(ports, TEST_ENVELOPE, { envelope: SIGNAL_ENVELOPE });
    if (submitted.outcome !== 'accepted') throw new Error('expected an accepted Signal');

    const shown = (await snapshotOf(ports)).proposals.cases[0]?.intended_procedure;
    expect(shown?.id).toBe('official.verify-declared-test');
    expect(shown?.resolves).toBe(true);
    expect(shown?.publishes).toBe(false);
    expect(shown?.mutating).toBe(false);
    expect(shown?.steps.map((step) => step.executor)).toEqual(['command', 'check']);
  });

  it('offers the first Run when the record names a Procedure that resolves and does not publish', async () => {
    const { ports, caseId } = await acceptedCase({
      procedure_id: 'official.verify-declared-test',
      version: '1.0.0',
    });

    const line = (await snapshotOf(ports)).cases[0]?.next_command;
    expect(line?.complete).toBe(true);
    expect(line?.command).toBe(
      `continuity run start --case ${caseId} --procedure official.verify-declared-test@1.0.0`,
    );
    // The seventh act, on a line the record proposes whole for the first time.
    expect(line?.act).toBe('run-start');
    expect(line?.printed_only_note).toBeNull();
    // The identity the form echoes, and nothing else — a fresh attempt names
    // the Case and the ref, never a Run to continue.
    expect(line?.run_start).toEqual({
      case_id: caseId,
      procedure_ref: 'official.verify-declared-test@1.0.0',
      resume_run_id: null,
    });
    // What the note owes its reader: the intention is the author's, and the
    // authority is the acceptance already recorded for this Case.
    expect(line?.note).toContain('committed proposal');
    expect(line?.note).toContain('Decision already recorded for this Case');
  });

  it('prints a template, unchanged, when the record names no Procedure at all', async () => {
    const { ports } = await acceptedCase(null);

    const line = (await snapshotOf(ports)).cases[0]?.next_command;
    expect(line?.complete).toBe(false);
    expect(line?.command).toContain('<id@version>');
    expect(line?.act).toBeNull();
    expect(line?.note).toContain('template');
    expect(line?.printed_only_note).toContain(
      'A Run is started from this page only where the record proposes its complete line',
    );
  });

  it('prints the line and says the named Procedure is not in this project at this revision', async () => {
    const { ports } = await acceptedCase({
      procedure_id: 'project.not-here-yet',
      version: '9.9.9',
    });

    const line = (await snapshotOf(ports)).cases[0]?.next_command;
    expect(line?.complete).toBe(false);
    expect(line?.act).toBeNull();
    expect(line?.command).toContain('project.not-here-yet@9.9.9');
    expect(line?.note).toContain('does not load here');
    expect(line?.note).toContain('nothing can be bound to it');
    // Never a prediction about what would happen elsewhere.
    expect(line?.note).not.toContain('would fail');
  });

  it('prints the line and says no Decision has accepted the named Procedure', async () => {
    // Committed in the project's own tree, and the ledger holds no acceptance
    // of it: the file is here, and its authority is not.
    const { ports } = await acceptedCase(
      { procedure_id: PROJECT_PROCEDURE.procedureId, version: PROJECT_PROCEDURE.version },
      { artifacts: new StubArtifacts({ procedures: [COMMITTED_PROCEDURE] }) },
    );

    const line = (await snapshotOf(ports)).cases[0]?.next_command;
    expect(line?.complete).toBe(false);
    expect(line?.act).toBeNull();
    expect(line?.note).toContain('no Decision has accepted it');
    expect(line?.note).toContain('Accepting it is yours');
  });

  it('prints the line and reuses the publish sentence when the named Procedure publishes', async () => {
    const { ports } = await acceptedCase(
      {
        procedure_id: PUBLISHING_PROCEDURE.procedureId,
        version: PUBLISHING_PROCEDURE.version,
      },
      { definitions: new StubDefinitions(PUBLISHING_PROCEDURE) },
    );

    const line = (await snapshotOf(ports)).cases[0]?.next_command;
    expect(line?.complete).toBe(false);
    expect(line?.act).toBeNull();
    // The sentence already written for exactly this state, verbatim.
    expect(line?.printed_only_note).toContain('would publish');
    expect(line?.printed_only_note).toContain('begun at a terminal');
  });

  /**
   * D-C, the rule in one sentence: **the authored intention proposes the first
   * attempt only until the record has a fact of its own.** After any Run, the
   * derivation consults the latest Run and nothing else — so the field can
   * never accumulate authority and can never contradict what happened.
   */
  it('ignores the intention entirely once a Run of the Case has bound a Procedure', async () => {
    // The Check fails, so the Run leaves the Case **open** and the derivation
    // still has a line to produce — which is the state where the two sources
    // could disagree, and the one worth asserting.
    const { ports, caseId } = await acceptedCase(
      { procedure_id: 'project.not-here-yet', version: '9.9.9' },
      {
        checks: new StubCheckEvaluator({
          status: 'failed',
          reasonCode: 'check-failed',
          detail: 'The declared assertion did not pass.',
        }),
      },
    );

    // A person at a terminal names something else, and the record now holds a
    // fact of its own.
    await startRunCommand(ports, TEST_ENVELOPE, {
      caseId,
      procedureId: 'official.verify-declared-test',
      procedureVersion: '1.0.0',
    });

    const entry = (await snapshotOf(ports)).cases[0];
    expect(entry?.lifecycle).toBe('open');
    // The line names what happened, never what was intended.
    expect(entry?.next_command?.command).toBe(
      `continuity run start --case ${caseId} --procedure official.verify-declared-test@1.0.0`,
    );
    expect(entry?.next_command?.command).not.toContain('project.not-here-yet');
    expect(entry?.next_command?.note).not.toContain('project.not-here-yet');
    expect(entry?.next_command?.act).toBe('run-start');
    // And the intention is still on the record, unrepaired and uncontradicted:
    // it records what its author meant, and a Run recorded what happened.
    const inspected = await withReadSession(ports, (session) => inspectCase(session, caseId));
    expect(inspected.intendedProcedure).toEqual({
      procedureId: 'project.not-here-yet',
      version: '9.9.9',
    });
  });
});

/**
 * **The drift the page never showed** (ADR-0061 D-6, D-7).
 *
 * `preview.proposal === null` happens on exactly one condition: the
 * deterministic scan **refused**, because the project's declaration has drifted
 * away from the accepted Profile. Until this increment the derivation collapsed
 * that into the same `null` that means "the rescan proposes no change", so the
 * snapshot carried nothing at all and the page showed the accepted Profile as
 * though all were well — while the CLI printed the refusal in full and
 * `profile-diff.schema.json` described the property in its own words.
 *
 * The scanner double refuses the way the real one refuses, and nobody types
 * anything: the rescan re-applies the accepted selection, and the manifest no
 * longer declares it.
 */
describe('increment 38: a rescan that refuses is a diff, and the record says so', () => {
  /** The drift: the project stopped declaring the script the acceptance bound. */
  async function driftedProject(): Promise<ApplicationPorts> {
    const ports = await acceptedProject();
    return { ...ports, scanner: new DroppedScriptScanner('test') };
  }

  it('carries the scanner’s refusal, verbatim, where it carried nothing', async () => {
    const snapshot = await snapshotOf(await driftedProject());

    expect(snapshot.proposals.profile_drift).not.toBeNull();
    expect(snapshot.proposals.profile_drift?.refusal).toContain('declares no `scripts.test`');
    // Verbatim: the panel quotes what the scanner said and adds nothing to it.
    expect(snapshot.proposals.profile_drift?.refusal).toContain(
      'Continuity selects among the scripts the project already declares',
    );
  });

  it('proposes no act, and prints a template whose blank a browser may not fill', async () => {
    const snapshot = await snapshotOf(await driftedProject());
    const next = snapshot.proposals.profile_drift?.next_command;

    // Rule 14: an act this surface cannot perform is printed, not offered — and
    // an incomplete line never becomes a control, whatever else is true of it.
    expect(next).toMatchObject({ act: null, complete: false });
    expect(next?.command).toBe(
      'continuity init --accept --reason <reason-code> --test-script <name>',
    );
    expect(next?.note).toContain('template');
    expect(next?.printed_only_note).toContain('this page cannot fill');
  });

  it('says nothing about which register moved, because a refused scan has none', async () => {
    const snapshot = await snapshotOf(await driftedProject());
    const rendered = JSON.stringify(snapshot.proposals.profile_drift);

    // `profileRegisterLines` returns [] on a refusal for a stated reason, and
    // this panel reuses that decision rather than restating it.
    expect(
      profileRegisterLines(
        { facts: { added: [], removed: [] }, commands: [], scanRefusal: 'x' },
        'accepting',
      ),
    ).toEqual([]);
    expect(rendered).not.toContain('What moved in the record');
    expect(rendered).not.toContain('What moved in this project’s authority');
  });

  it('never claims the accepted Profile stopped loading, because it did not', async () => {
    const ports = await driftedProject();
    const snapshot = await snapshotOf(ports);

    // The accepted document still loads: its bytes still hash to the digest its
    // acceptance pinned. What drifted is the project's own declaration.
    expect(snapshot.project.profile_digest).not.toBe('');
    const rendered = JSON.stringify(snapshot.proposals.profile_drift);
    for (const overclaim of ['no longer loads', 'fails to load', 'stale', 'out of date']) {
      expect(rendered.toLowerCase()).not.toContain(overclaim);
    }
  });

  it('is a third state: a refusal proposes no Profile, and no change proposes neither', async () => {
    const drifted = await snapshotOf(await driftedProject());
    expect(drifted.proposals.profile).toBeNull();

    // "No change" stays silent, and correct: the derivation invents no work.
    const unchanged = await snapshotOf(await acceptedProject());
    expect(unchanged.proposals.profile).toBeNull();
    expect(unchanged.proposals.profile_drift).toBeNull();

    // A surface that can act must not hide what it can act on — and a drift a
    // person must resolve at a terminal is still something awaiting them.
    expect(drifted.snapshot.awaiting_count).toBe(unchanged.snapshot.awaiting_count + 1);
  });
});
