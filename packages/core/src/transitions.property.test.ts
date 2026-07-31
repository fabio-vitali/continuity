import type { DomainEvent, PendingEvent } from '@continuity/contracts/runtime';
import {
  canonicalSchemas,
  CURRENT_EVENT_SCHEMA_VERSION,
  decodeEvent,
  encodeEvent,
} from '@continuity/contracts/runtime';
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
 * Case Engine exists, and they are kept to a few fast, meaningful properties
 * rather than a slow exhaustive search.
 *
 * **What the model is, and what it is not** (ADR-0052 D-E). It models the
 * transition space the product writes **today**: events are encoded through the
 * product's own codec at the current envelope version, and refused by it if
 * they do not satisfy the envelope schema. It is not a compatibility proof —
 * historical decoding is lane 2's, in `canonical-schemas.test.ts` and
 * `run-explanation.test.ts`, where every shipped version is decoded from a
 * committed fixture. A model that stamps a retired version proves neither.
 */

type Attempt = (state: ProjectionState) => PendingEvent[];

/** The second accepted Profile a rescan acceptance supersedes the first with. */
const SECOND_PROFILE = {
  ...ACCEPTED_PROFILE,
  profileId: 'prof-000000000002',
  decisionId: 'dec-000000000003',
};

const SECOND_PROFILE_DECISION: typeof DECISION = {
  ...DECISION,
  decisionId: 'dec-000000000003',
  target: { type: 'project-profile', id: SECOND_PROFILE.profileId },
  summary: 'Accept the rescanned Project Profile.',
  reasonCode: 'matches-observed-facts',
};

/** A second Decision over the same Case: re-acceptance supersedes, never rewrites. */
const SECOND_CASE_DECISION: typeof CASE_DECISION = {
  ...CASE_DECISION,
  decisionId: 'dec-000000000004',
  summary: 'Accept the Case again, with the outcome restated.',
};

/**
 * The version a Procedure is **written** at today, derived from the shipped
 * schema rather than typed here. The shared double declares `0.1.0`, which is a
 * shape three versions behind what the product writes; that is right for the
 * tests that pin historical acceptances and wrong for a model of the current
 * transition space (ADR-0052 D-A.3). Deriving it is what keeps this from
 * becoming the same defect one version later.
 */
const CURRENT_PROCEDURE_SCHEMA_VERSION = ((): string => {
  const schema = canonicalSchemas['procedure-definition.schema.json'] as {
    properties?: { schema_version?: { const?: string; enum?: readonly string[] } };
  };
  const declared = schema.properties?.schema_version;
  const version = declared?.const ?? declared?.enum?.at(-1);
  if (version === undefined) throw new Error('procedure-definition declares no schema_version');
  return version;
})();

/** The Procedure the model drives: the shared double, at the current version. */
const MODELLED_PROCEDURE: typeof OFFICIAL_PROCEDURE = {
  ...OFFICIAL_PROCEDURE,
  schemaVersion: CURRENT_PROCEDURE_SCHEMA_VERSION as typeof OFFICIAL_PROCEDURE.schemaVersion,
};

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
  /**
   * The rescan acceptance, under **its own** identity and **its own** Decision.
   *
   * Until `C13` the model had no such attempt: every `accept-profile` carried
   * `DECISION`, so the second one returned the empty list at `acceptProfile`'s
   * first line — the friendly no-op for a Decision the ledger already holds —
   * and the supersession rule below it was unreachable. What the model asserted
   * about acceptance counts was therefore a property of its own inputs
   * (ADR-0052 D-A.3).
   */
  'supersede-profile': (state) =>
    acceptProfile(state, CONTEXT, {
      profileId: SECOND_PROFILE.profileId,
      projectName: SECOND_PROFILE.projectName,
      mode: SECOND_PROFILE.mode,
      profileDigest: `sha256:${'2'.repeat(64)}`,
      profile: SECOND_PROFILE,
      decision: SECOND_PROFILE_DECISION,
      supersedesProfileId: ACCEPTED_PROFILE.profileId,
    }),
  'accept-signal': (state) => captureSignal(state, CONTEXT, { signal: SIGNAL }),
  'open-case': (state) => openCase(state, CONTEXT, { case: CASE }),
  'accept-case': (state) =>
    acceptCase(state, CONTEXT, { caseId: CASE.caseId, decision: CASE_DECISION }),
  /** The same Case, accepted again under a distinct Decision: a supersession. */
  're-accept-case': (state) =>
    acceptCase(state, CONTEXT, { caseId: CASE.caseId, decision: SECOND_CASE_DECISION }),
  'start-run': (state) =>
    startRun(state, CONTEXT, { run: RUN, procedure: MODELLED_PROCEDURE, mode: 'observe' }),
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
    // Through the product's own codec, exactly as both ledgers append: encode —
    // which validates against the envelope schema and fails closed — and read
    // back. A model that assembled its own envelopes could reach states no
    // ledger could hold, and until `C13` this one did (ADR-0052 D-E).
    const accepted = produced.map((event, index) =>
      decodeEvent(
        encodeEvent({
          ...event,
          schemaVersion: CURRENT_EVENT_SCHEMA_VERSION,
          seq: state.events.length + index + 1,
          eventId: `evt-${(state.events.length + index + 1).toString(16).padStart(12, '0')}`,
          at: CONTEXT.at,
        }),
      ),
    );
    state = project([...state.events, ...accepted]);
  }

  return { events: [...state.events], rejected };
}

const sequences = fc.array(fc.constantFrom(...attemptNames), { minLength: 1, maxLength: 24 });

describe('property: every recorded event is one the product’s own codec accepts', () => {
  /**
   * The model records what a ledger would record, or it records nothing. Both
   * ledgers validate on the way out — `encodeEvent`'s own comment says
   * "validation happens here rather than at the ledger so that an invalid event
   * can never reach a file" — so a model that skips the codec is free to reach
   * states no ledger could hold, and did (ADR-0052 D-A.3).
   */
  it('encodes and decodes every driven event at the version this build writes', () => {
    fc.assert(
      fc.property(sequences, (sequence) => {
        const { events } = drive(sequence);
        for (const event of events) {
          expect(event.schemaVersion).toBe(CURRENT_EVENT_SCHEMA_VERSION);
          expect(() => decodeEvent(encodeEvent(event))).not.toThrow();
        }
      }),
      { numRuns: 100 },
    );
  });
});

describe('property: acceptance supersedes and never rewrites', () => {
  /**
   * The reachability half, stated so that the properties below cannot become
   * true again by the model losing the ability to express a supersession.
   */
  it('reaches a superseded Profile and a re-accepted Case', () => {
    const profile = drive(['accept-profile', 'supersede-profile']).events.filter(
      (event) => event.type === 'profile.accepted',
    );
    expect(profile.length).toBe(2);
    const cases = drive([
      'accept-profile',
      'accept-signal',
      'open-case',
      'accept-case',
      're-accept-case',
    ]).events.filter((event) => event.type === 'case.accepted');
    expect(cases.length).toBe(2);
  });
});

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
        // Case's since increment 21 — and until `C13` this model could express
        // neither, because every attempt carried one Decision id. What it
        // asserted then was a ceiling of one apiece, which was a property of its
        // own inputs. The properties that ceiling stood in for are asserted
        // below, over a model that can now reach a supersession
        // (ADR-0052 D-E).
        for (const type of ['profile.accepted', 'case.accepted'] as const) {
          const decisions = events
            .filter((event) => event.type === type)
            .map((event) => (event.data as { decisionId: string }).decisionId);
          // Idempotence: an acceptance under a Decision the ledger already
          // holds appends nothing, so no two acceptances cite one Decision.
          expect(new Set(decisions).size, `two ${type} events cite one Decision`).toBe(
            decisions.length,
          );
        }
        // Supersession, never rewriting: every Profile acceptance after the
        // first names the profile it supersedes, and names the one that was
        // accepted before it.
        const profiles = events.filter((event) => event.type === 'profile.accepted');
        for (const [index, event] of profiles.entries()) {
          const data = event.data as { profileId: string; supersedesProfileId?: string };
          if (index === 0) {
            expect(
              data.supersedesProfileId,
              'a first acceptance supersedes nothing',
            ).toBeUndefined();
            continue;
          }
          const previous = profiles[index - 1]?.data as { profileId: string };
          expect(data.supersedesProfileId).toBe(previous.profileId);
        }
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
