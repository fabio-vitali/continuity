import type { DomainEvent, PendingEvent } from '@continuity/contracts/runtime';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  acceptCase,
  acceptProfile,
  captureSignal,
  completeRun,
  failRun,
  interruptRun,
  openCase,
  recordCheck,
  recordStep,
  startRun,
} from './engine.js';
import { ContinuityError } from './errors.js';
import { project, projectionFingerprint, type ProjectionState } from './projection.js';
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

/**
 * Property-based transition tests. The durable contract permits these once the
 * Case Engine exists, and they are kept to four fast, meaningful properties
 * rather than a slow exhaustive search.
 */

type Attempt = (state: ProjectionState) => PendingEvent[];

const ATTEMPTS: Readonly<Record<string, Attempt>> = {
  'accept-profile': (state) =>
    acceptProfile(state, CONTEXT, {
      profileId: 'prof-000000000001',
      projectName: 'tiny-orders',
      mode: 'observe',
      profileDigest: `sha256:${'0'.repeat(64)}`,
      profile: ACCEPTED_PROFILE,
      decision: DECISION,
    }),
  'accept-signal': (state) => captureSignal(state, CONTEXT, { signal: SIGNAL }),
  'open-case': (state) => openCase(state, CONTEXT, { case: CASE }),
  'accept-case': (state) =>
    acceptCase(state, CONTEXT, { caseId: CASE.caseId, decision: CASE_DECISION }),
  'start-run': (state) =>
    startRun(state, CONTEXT, { run: RUN, procedure: OFFICIAL_PROCEDURE, mode: 'observe' }),
  'command-step': (state) =>
    recordStep(state, CONTEXT, {
      step: {
        runId: RUN.runId,
        caseId: CASE.caseId,
        stepId: 'run-declared-test',
        stepIndex: (state.runs.get(RUN.runId)?.steps.length ?? 0) + 1,
        title: 'Run the declared test command',
        executor: 'command',
        status: 'passed',
        action: 'npm run --silent test',
        startedAt: CONTEXT.at,
        durationMs: 0,
        effects: [],
      },
    }),
  'check-passed': (state) =>
    recordCheck(state, CONTEXT, {
      runId: RUN.runId,
      caseId: CASE.caseId,
      stepId: 'evaluate-declared-test',
      result: PASSING_RESULT,
    }),
  'check-failed': (state) =>
    recordCheck(state, CONTEXT, {
      runId: RUN.runId,
      caseId: CASE.caseId,
      stepId: 'evaluate-declared-test',
      result: {
        ...PASSING_RESULT,
        resultId: 'res-000000000002',
        status: 'failed',
        reasonCode: 'test-skipped',
        detail: 'The declared assertion carried a # SKIP directive.',
      },
    }),
  'complete-run': (state) => completeRun(state, CONTEXT, { runId: RUN.runId, durationMs: 1 }),
  'fail-run': (state) =>
    failRun(state, CONTEXT, {
      runId: RUN.runId,
      reasonCode: 'command-failed',
      message: 'The declared command produced no exit code.',
    }),
  'interrupt-run': (state) => interruptRun(state, CONTEXT, { runId: RUN.runId }),
};

const attemptNames = Object.keys(ATTEMPTS);

/**
 * Apply a random sequence of transition attempts, keeping only what the engine
 * accepts. Every rejection must be a typed failure: an unexpected error would
 * mean the engine reached a state it does not describe.
 */
function drive(sequence: readonly string[]): { events: DomainEvent[]; rejected: number } {
  let state = project([]);
  let rejected = 0;

  for (const name of sequence) {
    const attempt = ATTEMPTS[name];
    if (!attempt) continue;
    let produced: PendingEvent[];
    try {
      produced = attempt(state);
    } catch (error) {
      if (!(error instanceof ContinuityError)) throw error;
      rejected += 1;
      continue;
    }
    const accepted = produced.map((event, index) => ({
      ...event,
      schemaVersion: '0.1.0' as const,
      seq: state.events.length + index + 1,
      eventId: `evt-${(state.events.length + index + 1).toString(16).padStart(12, '0')}`,
      at: CONTEXT.at,
    }));
    state = project([...state.events, ...accepted]);
  }

  return { events: [...state.events], rejected };
}

const sequences = fc.array(fc.constantFrom(...attemptNames), { minLength: 1, maxLength: 24 });

describe('property: replay is deterministic and idempotent', () => {
  it('yields an identical projection however often the ledger is replayed', () => {
    fc.assert(
      fc.property(sequences, (sequence) => {
        const { events } = drive(sequence);
        const once = projectionFingerprint(project(events));
        const twice = projectionFingerprint(project(events));
        const rebuilt = projectionFingerprint(project([...events]));
        expect(once).toBe(twice);
        expect(once).toBe(rebuilt);
      }),
      { numRuns: 200 },
    );
  });
});

describe('property: no illegal transition is accepted from any reachable state', () => {
  it('never records an event whose precondition is absent from the accepted history', () => {
    fc.assert(
      fc.property(sequences, (sequence) => {
        const { events } = drive(sequence);
        const seen: string[] = [];
        let runEnded = false;

        for (const event of events) {
          switch (event.type) {
            case 'signal.captured':
            case 'case.opened':
              expect(seen).toContain('profile.accepted');
              break;
            case 'case.accepted':
              expect(seen).toContain('case.opened');
              break;
            case 'run.started':
              expect(seen).toContain('case.accepted');
              break;
            case 'run.step.completed':
            case 'check.evaluated':
              expect(seen).toContain('run.started');
              expect(runEnded).toBe(false);
              break;
            case 'run.completed':
            case 'run.failed':
            case 'run.interrupted':
              expect(seen).toContain('run.started');
              expect(runEnded).toBe(false);
              runEnded = true;
              break;
            case 'case.completed':
              expect(seen).toContain('run.completed');
              break;
            case 'case.blocked':
              expect(
                seen.includes('run.completed') ||
                  seen.includes('run.failed') ||
                  seen.includes('run.interrupted'),
              ).toBe(true);
              break;
            default:
              break;
          }
          seen.push(event.type);
        }

        // Both acceptances can be superseded — a Profile's since increment 8, a
        // Case's since increment 21 — but neither can be re-recorded under the
        // same Decision id, which is what the driver attempts. One apiece is
        // therefore the ceiling here, and it is the idempotency guard being
        // asserted rather than a ban on superseding.
        expect(seen.filter((type) => type === 'profile.accepted').length).toBeLessThanOrEqual(1);
        expect(seen.filter((type) => type === 'case.accepted').length).toBeLessThanOrEqual(1);
      }),
      { numRuns: 300 },
    );
  });
});

describe('property: completion follows declared Checks and Proof', () => {
  it('never records case.completed without a passing Check for every declared condition', () => {
    fc.assert(
      fc.property(sequences, (sequence) => {
        const { events } = drive(sequence);
        const declared = CASE.completionConditions.map((condition) => condition.conditionId);

        for (const [index, event] of events.entries()) {
          if (event.type !== 'case.completed') continue;

          const before = events.slice(0, index);
          const passing = before.flatMap((earlier) =>
            earlier.type === 'check.evaluated' && earlier.data.result.status === 'passed'
              ? [earlier.data.result]
              : [],
          );

          for (const conditionId of declared) {
            expect(
              passing.some((result) => result.completionConditionIds.includes(conditionId)),
              `case.completed without a passing Check covering ${conditionId}`,
            ).toBe(true);
          }
          expect(event.data.verifiedBy.length).toBeGreaterThan(0);
          for (const resultId of event.data.verifiedBy) {
            expect(passing.some((result) => result.resultId === resultId)).toBe(true);
          }
        }
      }),
      { numRuns: 300 },
    );
  });

  it('never completes a Case whose only Check failed', () => {
    fc.assert(
      fc.property(sequences, (sequence) => {
        const { events } = drive(sequence);
        const failedOnly =
          events.some(
            (event) => event.type === 'check.evaluated' && event.data.result.status === 'failed',
          ) &&
          !events.some(
            (event) => event.type === 'check.evaluated' && event.data.result.status === 'passed',
          );
        if (!failedOnly) return;
        expect(events.some((event) => event.type === 'case.completed')).toBe(false);
      }),
      { numRuns: 300 },
    );
  });
});
