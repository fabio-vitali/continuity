import type { ProcedureDefinition } from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

import {
  acceptCase,
  acceptProfile,
  assessCompletion,
  caseAttention,
  captureSignal,
  completeRun,
  failRun,
  interruptRun,
  openCase,
  recordCheck,
  recordStep,
  startRun,
} from './engine.js';
import { DomainOutcomeError, TransitionRejectedError, UsageError } from './errors.js';
import { assertModeSupported } from './policy.js';
import { project, type ProjectionState } from './projection.js';
import {
  ACCEPTED_PROFILE,
  CASE,
  CASE_DECISION,
  CONTEXT,
  DECISION,
  OFFICIAL_PROCEDURE,
  PASSING_RESULT,
  RUN,
  SIGNAL,
} from './test-doubles.js';

/** Drive the engine through a full accepted path and project the result. */
function stateAfter(...steps: ((state: ProjectionState) => ProjectionState)[]): ProjectionState {
  return steps.reduce<ProjectionState>((state, step) => step(state), project([]));
}

let seq = 0;
const applied =
  (produce: (state: ProjectionState) => ReturnType<typeof acceptProfile>) =>
  (state: ProjectionState): ProjectionState =>
    project([
      ...state.events,
      ...produce(state).map((event) => {
        seq += 1;
        return {
          ...event,
          schemaVersion: '0.1.0' as const,
          seq: state.events.length + 1,
          eventId: `evt-${seq.toString(16).padStart(12, '0')}`,
          at: CONTEXT.at,
        };
      }),
    ]);

const withProfile = applied((state) =>
  acceptProfile(state, CONTEXT, {
    profileId: 'prof-000000000001',
    projectName: 'tiny-orders',
    mode: 'observe',
    profileDigest: `sha256:${'0'.repeat(64)}`,
    profile: ACCEPTED_PROFILE,
    decision: DECISION,
  }),
);
const withSignal = applied((state) => captureSignal(state, CONTEXT, { signal: SIGNAL }));
const withCase = applied((state) => openCase(state, CONTEXT, { case: CASE }));
const withAcceptedCase = applied((state) =>
  acceptCase(state, CONTEXT, { caseId: CASE.caseId, decision: CASE_DECISION }),
);
const withRun = applied((state) =>
  startRun(state, CONTEXT, { run: RUN, procedure: OFFICIAL_PROCEDURE, mode: 'observe' }),
);
const withPassingCheck = applied((state) =>
  recordCheck(state, CONTEXT, {
    runId: RUN.runId,
    caseId: CASE.caseId,
    stepId: 'evaluate-declared-test',
    result: PASSING_RESULT,
  }),
);

describe('Case Engine transitions', () => {
  it('records a Decision before the reviewed configuration it authorises', () => {
    const events = acceptProfile(project([]), CONTEXT, {
      profileId: 'prof-000000000001',
      projectName: 'tiny-orders',
      mode: 'observe',
      profileDigest: `sha256:${'0'.repeat(64)}`,
      profile: ACCEPTED_PROFILE,
      decision: DECISION,
    });
    expect(events.map((event) => event.type)).toEqual(['decision.recorded', 'profile.accepted']);
  });

  it('refuses to replace an accepted Project Profile without a supersession', () => {
    const state = stateAfter(withProfile);
    expect(() =>
      acceptProfile(state, CONTEXT, {
        profileId: 'prof-000000000002',
        projectName: 'tiny-orders',
        mode: 'observe',
        profileDigest: `sha256:${'0'.repeat(64)}`,
        profile: ACCEPTED_PROFILE,
        decision: { ...DECISION, decisionId: 'dec-000000000009' },
      }),
    ).toThrow(TransitionRejectedError);
  });

  it('refuses a first acceptance that claims to supersede: nothing exists to replace', () => {
    expect(() =>
      acceptProfile(project([]), CONTEXT, {
        profileId: 'prof-000000000002',
        projectName: 'tiny-orders',
        mode: 'observe',
        profileDigest: `sha256:${'0'.repeat(64)}`,
        profile: ACCEPTED_PROFILE,
        decision: { ...DECISION, decisionId: 'dec-000000000009' },
        supersedesProfileId: 'prof-000000000001',
      }),
    ).toThrow(/no accepted Project Profile to supersede/);
  });

  it('refuses a supersession that names a profile other than the accepted one', () => {
    const state = stateAfter(withProfile);
    expect(() =>
      acceptProfile(state, CONTEXT, {
        profileId: 'prof-000000000003',
        projectName: 'tiny-orders',
        mode: 'observe',
        profileDigest: `sha256:${'0'.repeat(64)}`,
        profile: ACCEPTED_PROFILE,
        decision: { ...DECISION, decisionId: 'dec-000000000009' },
        supersedesProfileId: 'prof-00000000fffe',
      }),
    ).toThrow(/replaces exactly the profile it compared against/);
  });

  it('accepts a new version that supersedes the accepted profile by id', () => {
    const state = stateAfter(withProfile);
    const events = acceptProfile(state, CONTEXT, {
      profileId: 'prof-000000000002',
      projectName: 'tiny-orders',
      mode: 'observe',
      profileDigest: `sha256:${'9'.repeat(64)}`,
      profile: ACCEPTED_PROFILE,
      decision: { ...DECISION, decisionId: 'dec-000000000009' },
      supersedesProfileId: 'prof-000000000001',
    });
    expect(events.map((event) => event.type)).toEqual(['decision.recorded', 'profile.accepted']);
    const accepted = events[1];
    if (accepted?.type !== 'profile.accepted') throw new Error('expected profile.accepted');
    expect(accepted.data.supersedesProfileId).toBe('prof-000000000001');
    // The projection replaces the profile wholesale, exactly as on replay.
    const after = stateAfter(
      () => state,
      applied(() => events),
    );
    expect(after.profile?.profileId).toBe('prof-000000000002');
    expect(after.profile?.digest).toBe(`sha256:${'9'.repeat(64)}`);
  });

  it('treats a retried Decision as an accepted no-op', () => {
    const state = stateAfter(withProfile);
    expect(
      acceptProfile(state, CONTEXT, {
        profileId: 'prof-000000000001',
        projectName: 'tiny-orders',
        mode: 'observe',
        profileDigest: `sha256:${'0'.repeat(64)}`,
        profile: ACCEPTED_PROFILE,
        decision: DECISION,
      }),
    ).toEqual([]);
  });

  it('refuses every transition until a Project Profile has been accepted', () => {
    const empty = project([]);
    expect(() => captureSignal(empty, CONTEXT, { signal: SIGNAL })).toThrow(UsageError);
    expect(() => openCase(empty, CONTEXT, { case: CASE })).toThrow(UsageError);
  });

  it('deduplicates a Signal by fingerprint and records why nothing was added', () => {
    const state = stateAfter(withProfile, withSignal);
    const events = captureSignal(state, CONTEXT, {
      signal: { ...SIGNAL, signalId: 'sig-000000000002', envelopeId: 'SIG-1046' },
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.type).toBe('signal.deduplicated');
    expect(events[0]?.data).toMatchObject({ duplicateOfSignalId: 'sig-000000000001' });
  });

  it('never accepts a Signal that claims mutation authority', () => {
    const state = stateAfter(withProfile);
    expect(() =>
      captureSignal(state, CONTEXT, {
        signal: { ...SIGNAL, mutationAuthority: true as unknown as false },
      }),
    ).toThrow(/never carry mutation authority/);
  });

  it('refuses a Case built on an unknown Signal', () => {
    const state = stateAfter(withProfile);
    expect(() => openCase(state, CONTEXT, { case: CASE })).toThrow(UsageError);
  });

  it('refuses to start a Run on a Case that has not been accepted', () => {
    const state = stateAfter(withProfile, withSignal, withCase);
    expect(() =>
      startRun(state, CONTEXT, { run: RUN, procedure: OFFICIAL_PROCEDURE, mode: 'observe' }),
    ).toThrow(/has not been accepted/);
  });

  /**
   * `C05`'s engine rule (ADR-0044 D-D). Until 2026-07-30 the engine asked only
   * whether the cited Decision was **recorded**, so a Run prepared before a
   * superseding acceptance could be started citing the Decision that acceptance
   * replaced — which is exactly how a publication grant is withdrawn.
   *
   * The application layer refuses earlier and with an actionable sentence
   * (`application/run-plan.ts`); this is the durable statement behind it, and it
   * holds for every caller of `startRun` rather than for that one.
   */
  it('refuses a Run citing a Decision the Case has superseded', () => {
    const withSecondAcceptance = applied((state) =>
      acceptCase(state, CONTEXT, {
        caseId: CASE.caseId,
        decision: { ...CASE_DECISION, decisionId: 'dec-00000000000a' },
      }),
    );
    const state = stateAfter(
      withProfile,
      withSignal,
      withCase,
      withAcceptedCase,
      withSecondAcceptance,
    );
    expect(() =>
      startRun(state, CONTEXT, { run: RUN, procedure: OFFICIAL_PROCEDURE, mode: 'observe' }),
    ).toThrow(/has superseded/);
    // And the Run that cites the latest one starts.
    expect(
      startRun(state, CONTEXT, {
        run: { ...RUN, decisionId: 'dec-00000000000a' },
        procedure: OFFICIAL_PROCEDURE,
        mode: 'observe',
      }),
    ).toHaveLength(1);
  });

  /**
   * A second acceptance of an open Case is a **supersession**, not a rewrite:
   * it appends, and `run start` reads the last Decision (ADR-0029 D-B). It
   * exists because an acceptance can now carry a publish grant, and a permission
   * that can be given and never taken back is not a permission.
   */
  it('accepts an open Case again, superseding the earlier Decision without rewriting it', () => {
    const withSecondAcceptance = applied((state) =>
      acceptCase(state, CONTEXT, {
        caseId: CASE.caseId,
        decision: { ...CASE_DECISION, decisionId: 'dec-000000000009' },
      }),
    );
    const after = stateAfter(
      withProfile,
      withSignal,
      withCase,
      withAcceptedCase,
      withSecondAcceptance,
    );
    expect(after.cases.get(CASE.caseId)?.decisionIds).toEqual([
      CASE_DECISION.decisionId,
      'dec-000000000009',
    ]);
    // The earlier Decision is still there, exactly as it was.
    expect(after.decisions.get(CASE_DECISION.decisionId)).toEqual(CASE_DECISION);
  });

  it('records the same acceptance Decision only once', () => {
    const state = stateAfter(withProfile, withSignal, withCase, withAcceptedCase);
    expect(acceptCase(state, CONTEXT, { caseId: CASE.caseId, decision: CASE_DECISION })).toEqual(
      [],
    );
  });

  it('refuses to accept a completed Case: there is nothing left to authorise', () => {
    const withCompletedRun = applied((state) =>
      completeRun(state, CONTEXT, { runId: RUN.runId, durationMs: 1 }),
    );
    const state = stateAfter(
      withProfile,
      withSignal,
      withCase,
      withAcceptedCase,
      withRun,
      withPassingCheck,
      withCompletedRun,
    );
    expect(state.cases.get(CASE.caseId)?.lifecycle).toBe('completed');
    expect(() =>
      acceptCase(state, CONTEXT, {
        caseId: CASE.caseId,
        decision: { ...CASE_DECISION, decisionId: 'dec-000000000009' },
      }),
    ).toThrow(TransitionRejectedError);
  });

  it('refuses a step out of order', () => {
    const state = stateAfter(withProfile, withSignal, withCase, withAcceptedCase, withRun);
    expect(() =>
      recordStep(state, CONTEXT, {
        step: {
          runId: RUN.runId,
          caseId: CASE.caseId,
          stepId: 'evaluate-declared-test',
          stepIndex: 2,
          title: 'Evaluate',
          executor: 'check',
          status: 'passed',
          action: 'Evaluate',
          startedAt: CONTEXT.at,
          durationMs: 0,
          effects: [],
        },
      }),
    ).toThrow(/expects step 1/);
  });

  it('accepts no further step once a Run has ended', () => {
    const ended = stateAfter(
      withProfile,
      withSignal,
      withCase,
      withAcceptedCase,
      withRun,
      withPassingCheck,
      applied((state) => completeRun(state, CONTEXT, { runId: RUN.runId, durationMs: 5 })),
    );
    expect(() => completeRun(ended, CONTEXT, { runId: RUN.runId, durationMs: 5 })).toThrow(
      TransitionRejectedError,
    );
    expect(() => interruptRun(ended, CONTEXT, { runId: RUN.runId })).toThrow(
      TransitionRejectedError,
    );
  });
});

describe('Observe mode', () => {
  const mutating: ProcedureDefinition = { ...OFFICIAL_PROCEDURE, mutating: true };

  it('refuses to start a mutating Procedure while the reviewed mode is observe', () => {
    const state = stateAfter(withProfile, withSignal, withCase, withAcceptedCase);
    expect(() =>
      startRun(state, CONTEXT, { run: RUN, procedure: mutating, mode: 'observe' }),
    ).toThrow(DomainOutcomeError);
    try {
      startRun(state, CONTEXT, { run: RUN, procedure: mutating, mode: 'observe' });
    } catch (error) {
      expect(error).toMatchObject({ reasonCode: 'mode-forbids-mutation', exitCode: 1 });
    }
  });

  it('refuses a mode it cannot honour instead of degrading silently', () => {
    expect(() => assertModeSupported('guide')).toThrow(/not supported in this version/);
    expect(() => assertModeSupported('execute')).toThrow(/not supported in this version/);
    expect(() => assertModeSupported('observe')).not.toThrow();
  });
});

describe('completion follows declared Checks, not command success', () => {
  it('completes the Case when every declared condition is verified with Proof', () => {
    const state = stateAfter(
      withProfile,
      withSignal,
      withCase,
      withAcceptedCase,
      withRun,
      withPassingCheck,
    );
    const events = completeRun(state, CONTEXT, { runId: RUN.runId, durationMs: 5 });
    expect(events.map((event) => event.type)).toEqual(['run.completed', 'case.completed']);
    expect(events[0]?.data).toMatchObject({ verification: 'passed' });
  });

  it('leaves the Case open when a declared Check did not pass, even though the Run finished', () => {
    const withFailingCheck = applied((state) =>
      recordCheck(state, CONTEXT, {
        runId: RUN.runId,
        caseId: CASE.caseId,
        stepId: 'evaluate-declared-test',
        result: {
          ...PASSING_RESULT,
          status: 'failed',
          reasonCode: 'test-skipped',
          detail: 'The declared assertion carried a # SKIP directive.',
        },
      }),
    );
    const state = stateAfter(
      withProfile,
      withSignal,
      withCase,
      withAcceptedCase,
      withRun,
      withFailingCheck,
    );

    // Invariant 5, structural: nothing is emitted about the Case, so it is
    // still open because nothing closed it (ADR-0024 D-C).
    const events = completeRun(state, CONTEXT, { runId: RUN.runId, durationMs: 5 });
    expect(events.map((event) => event.type)).toEqual(['run.completed']);
    expect(events[0]?.data).toMatchObject({ verification: 'failed' });

    const after = stateAfter(
      withProfile,
      withSignal,
      withCase,
      withAcceptedCase,
      withRun,
      withFailingCheck,
      applied((current) => completeRun(current, CONTEXT, { runId: RUN.runId, durationMs: 5 })),
    );
    expect(after.cases.get(CASE.caseId)?.lifecycle).toBe('open');
    // The reason is derived from the Run that produced it, and names it.
    expect(caseAttention(after, CASE.caseId)).toMatchObject({
      runId: RUN.runId,
      reasonCode: 'test-skipped',
    });
  });

  it('leaves verification pending when a declared condition produced no Check result at all', () => {
    const state = stateAfter(withProfile, withSignal, withCase, withAcceptedCase, withRun);
    const events = completeRun(state, CONTEXT, { runId: RUN.runId, durationMs: 5 });
    expect(events.map((event) => event.type)).toEqual(['run.completed']);
    // Nothing verified it and nothing failed it: saying `failed` would claim a
    // verification that never ran.
    expect(events[0]?.data).toMatchObject({ verification: 'pending' });
  });

  it('assesses each condition against the Checks that condition declares', () => {
    expect(assessCompletion(CASE, [PASSING_RESULT])).toMatchObject({
      satisfied: true,
      verifiedBy: ['res-000000000001'],
    });
    expect(
      assessCompletion(CASE, [{ ...PASSING_RESULT, completionConditionIds: ['other-condition'] }]),
    ).toMatchObject({ satisfied: false, verifiedBy: [] });
    expect(assessCompletion(CASE, [{ ...PASSING_RESULT, version: '2.0.0' }])).toMatchObject({
      satisfied: false,
    });
  });
});

describe('interruption', () => {
  it('records an abandoned Run and leaves its Case open for a fresh attempt', () => {
    const state = stateAfter(withProfile, withSignal, withCase, withAcceptedCase, withRun);
    const events = interruptRun(state, CONTEXT, { runId: RUN.runId });
    expect(events[0]?.type).toBe('run.interrupted');
    expect(events[0]?.data).toMatchObject({ reasonCode: 'process-exit-detected' });

    const after = stateAfter(
      withProfile,
      withSignal,
      withCase,
      withAcceptedCase,
      withRun,
      applied((current) => interruptRun(current, CONTEXT, { runId: RUN.runId })),
    );
    expect(after.runs.get(RUN.runId)?.execution).toBe('interrupted');
    expect(after.runs.get(RUN.runId)?.verification).toBe('pending');
    expect(after.cases.get(CASE.caseId)?.acceptance).toBe('accepted');
    expect(after.cases.get(CASE.caseId)?.lifecycle).toBe('open');
  });

  it('records a failed Run and leaves its Case open, saying why', () => {
    const state = stateAfter(withProfile, withSignal, withCase, withAcceptedCase, withRun);
    const events = failRun(state, CONTEXT, {
      runId: RUN.runId,
      reasonCode: 'step-timeout',
      message: 'The declared command exceeded its timeout.',
      stepId: 'run-declared-test',
    });
    expect(events.map((event) => event.type)).toEqual(['run.failed']);

    const after = stateAfter(
      withProfile,
      withSignal,
      withCase,
      withAcceptedCase,
      withRun,
      applied((current) =>
        failRun(current, CONTEXT, {
          runId: RUN.runId,
          reasonCode: 'step-timeout',
          message: 'The declared command exceeded its timeout.',
          stepId: 'run-declared-test',
        }),
      ),
    );
    expect(after.cases.get(CASE.caseId)?.lifecycle).toBe('open');
    expect(after.runs.get(RUN.runId)?.verification).toBe('pending');
    expect(caseAttention(after, CASE.caseId)).toMatchObject({ reasonCode: 'step-timeout' });
  });
});
