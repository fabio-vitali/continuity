import { describe, expect, it } from 'vitest';

import {
  CURRENT_RUN_EXPLANATION_VERSION,
  decodeRunExplanation,
  RUN_EXPLANATION_VERSIONS,
} from './run-explanation.js';
import { validateRecord } from './validators.js';

/**
 * **`C11`'s compatibility proof: every explanation this product ever wrote is
 * still readable** (ADR-0050 D-F).
 *
 * The program's second named proof — "decode every historical explanation
 * version into the new internal form" — and the control behind it, §7's row
 * *"Public contract churn breaks historical inspection: additive versions;
 * preserve historical decoders and fixtures."*
 *
 * **These fixtures are hand-authored, and that is not a lapse.** ADR-0031 D-M
 * forbids a hand-written Studio input because a runtime can produce a real one;
 * no runtime can produce a `0.1.0` explanation, because no code that emits one
 * has existed since 2026-07-24. Each document below carries exactly the fields
 * its own version's schema made required — read from that schema as it stood in
 * git history — and each is validated here against the committed schema that
 * accepts it, so the claim "this is what that version looked like" is checked
 * rather than asserted.
 */

const DECISION = {
  id: 'dec-0123456789ab',
  kind: 'case-acceptance',
  status: 'recorded',
  target: { type: 'case', id: 'case-0123456789ab' },
  basis: { id: 'official.verify-declared-test', version: '1.0.0' },
  scope: ['run:official.verify-declared-test@1.0.0'],
  requested_by: 'a-person',
  requested_at: '2026-07-24T10:00:00.000Z',
  summary: 'The outcome was agreed.',
  reason_code: 'outcome-agreed',
};

const DIAGNOSTICS = {
  bundle_available: false,
  required_truth_record_count: 4,
  optional_telemetry_record_count: 0,
  expires_at: null,
  redaction_count: 0,
  truncated_record_count: 0,
  payload_limit_bytes: 1048576,
  verbosity_changes_truth: false,
};

/** Everything every version has always required, in the shape they all share. */
const COMMON = {
  signal_id: 'sig-0123456789ab',
  case_id: 'case-0123456789ab',
  run_id: 'run-0123456789ab',
  attempt: 1,
  decision: DECISION,
  procedure: { id: 'official.verify-declared-test', version: '1.0.0' },
  trace_id: '0'.repeat(32),
  correlation_id: 'sig-0123456789ab',
  causation_id: 'sig-0123456789ab',
  capture_policy: 'standard',
  completion_conditions: [
    {
      id: 'cond-1',
      statement: 'The declared test passes.',
      check_ids: ['official.declared-test-passes'],
    },
  ],
  timeline: [
    {
      event_id: 'ev-0123456789ab',
      at: '2026-07-24T10:00:01.000Z',
      kind: 'run.started',
      title: 'Run started',
      detail: 'The Run was bound to its Procedure and Check definition digests.',
      signal_id: 'sig-0123456789ab',
      case_id: 'case-0123456789ab',
      run_id: 'run-0123456789ab',
      procedure_id: 'official.verify-declared-test',
      procedure_version: '1.0.0',
      decision_id: 'dec-0123456789ab',
      trace_id: '0'.repeat(32),
      correlation_id: 'sig-0123456789ab',
      causation_id: 'sig-0123456789ab',
    },
  ],
  steps: [
    {
      step_id: 'run-declared-test',
      title: 'Run the declared test',
      executor: 'command',
      status: 'passed',
      action: 'Run the reviewed bound command "test"',
      effect_ids: [],
      bounded_output: 'ok 1 - orders outbox dispatches once\n',
    },
  ],
  checks: [
    {
      result_id: 'res-0123456789ab',
      check_id: 'official.declared-test-passes',
      version: '1.0.0',
      name: 'The declared test passes',
      status: 'passed',
      completion_condition_ids: ['cond-1'],
      proof: [],
      duration_ms: 12,
      reason_code: 'check-passed',
    },
  ],
  effects: [],
  failures: [],
  reason_codes: ['outcome-agreed', 'check-passed'],
  diagnostics: DIAGNOSTICS,
} as const;

/** `0.1.0` required a FeedbackGuard report from a runtime that had none. */
const FEEDBACK_SAFETY = {
  origin_run_id: 'run-0123456789ab',
  feedback_depth: 0,
  maximum_depth: 3,
  deduplication_window: 'PT1H',
  rate_limit: '10/h',
  circuit_breaker: 'closed',
  mutation_authority: false,
};

const AT_0_1_0 = {
  schema_version: '0.1.0',
  ...COMMON,
  status: 'complete',
  feedback_safety: FEEDBACK_SAFETY,
};

const AT_0_2_0 = { schema_version: '0.2.0', ...COMMON, status: 'complete' };

const AT_0_3_0 = {
  schema_version: '0.3.0',
  ...COMMON,
  execution: 'succeeded',
  verification: 'passed',
  source_revision: { head: 'a'.repeat(40), dirty: false },
};

const AT_0_4_0 = {
  ...AT_0_3_0,
  schema_version: '0.4.0',
  resumes_run_id: 'run-ba9876543210',
  steps: [{ ...COMMON.steps[0], replayed_from: { run_id: 'run-ba9876543210', step_index: 1 } }],
};

const AT_0_5_0 = {
  ...AT_0_3_0,
  schema_version: '0.5.0',
  steps: [
    {
      step_id: 'publish-candidate',
      title: 'Publish the candidate',
      executor: 'publish',
      status: 'passed',
      action: 'Publish refs/heads/continuity/candidate/run-0123456789ab',
      effect_ids: ['eff-0123456789ab'],
      // The rendering this session removes, exactly as `0.5.0` wrote it.
      bounded_output:
        'intent: refs/heads/continuity/candidate/run-0123456789ab at github.com/a/b, base main.\n' +
        'act: push reported success (refs/heads/continuity/candidate/run-0123456789ab).\n' +
        'observed: the remote reports abc123; no pull request; main held def456.',
      publication_note: 'The candidate is built on abc123def456, and it is the only commit.',
    },
  ],
};

const AT_0_6_0 = {
  ...AT_0_3_0,
  schema_version: '0.6.0',
  steps: [
    {
      ...COMMON.steps[0],
      details: { kind: 'command', exit_code: 0, timed_out: false, output_retained: true },
    },
  ],
};

/**
 * `0.7.0` added exactly one optional object: the candidate identity on a
 * delegation step's details (ADR-0057 D-D). The facts were on the **envelope**
 * since `0.10.0`; this is the version at which the explanation started
 * carrying them, so this fixture is a delegation step where the earlier
 * versions' fixtures are not.
 */
const AT_0_7_0 = {
  ...AT_0_3_0,
  schema_version: '0.7.0',
  steps: [
    {
      step_id: 'delegate-work',
      title: 'Delegate to the reviewed bound worker',
      executor: 'delegation',
      status: 'passed',
      action: 'Delegate to the reviewed bound command "worker" in a standalone clone',
      effect_ids: [],
      details: {
        kind: 'delegation',
        worker_ref: 'worker',
        brief: { brief_id: 'project.brief', version: '1.0.0', digest: `sha256:${'a'.repeat(64)}` },
        exit_code: 0,
        timed_out: false,
        patch_retained: true,
        workspace: { base_revision: 'b'.repeat(40), isolation: 'workspace-not-security' },
        diff: { files_changed: 1, insertions: 3, deletions: 1, paths_truncated: false },
        boundary: { unchanged: true, excludes: 1 },
        candidate: {
          origin_run_id: 'run-0123456789ab',
          commit: 'd'.repeat(40),
          ref: 'refs/heads/continuity/candidate/run-0123456789ab',
          artifact_digest: `sha256:${'e'.repeat(64)}`,
        },
      },
    },
  ],
};

/**
 * 0.8.0 adds the worker declaration a delegation step's binding carried
 * (ADR-0058 D-I): what the runner was asked to supply, in the recorded
 * register, under wording rule 19 — requested, never what ran.
 */
const AT_0_8_0 = {
  ...AT_0_7_0,
  schema_version: '0.8.0',
  steps: [
    {
      ...AT_0_7_0.steps[0],
      details: {
        ...AT_0_7_0.steps[0]?.details,
        worker_model: {
          catalog_id: 'anthropic.claude-sonnet',
          effort: 'high',
          wire_model_id: 'claude-sonnet-5',
        },
      },
    },
  ],
};

const FIXTURES = [
  ['0.1.0', AT_0_1_0],
  ['0.2.0', AT_0_2_0],
  ['0.3.0', AT_0_3_0],
  ['0.4.0', AT_0_4_0],
  ['0.5.0', AT_0_5_0],
  ['0.6.0', AT_0_6_0],
  ['0.7.0', AT_0_7_0],
  ['0.8.0', AT_0_8_0],
] as const;

describe('C11 proof 3: every shipped run-explanation version still decodes', () => {
  it('names every version that has ever shipped, and what is written now', () => {
    expect(RUN_EXPLANATION_VERSIONS).toEqual([
      '0.1.0',
      '0.2.0',
      '0.3.0',
      '0.4.0',
      '0.5.0',
      '0.6.0',
      '0.7.0',
      '0.8.0',
    ]);
    expect(CURRENT_RUN_EXPLANATION_VERSION).toBe('0.8.0');
    expect(FIXTURES.map(([version]) => version)).toEqual([...RUN_EXPLANATION_VERSIONS]);
  });

  it('validates each fixture against the committed schema that accepts it', () => {
    for (const [version, document] of FIXTURES) {
      const schema =
        version === '0.1.0' || version === '0.2.0'
          ? 'run-explanation-through-0-2.schema.json'
          : 'run-explanation.schema.json';
      expect(validateRecord(schema, document), `${version} against ${schema}`).toEqual({
        valid: true,
      });
    }
  });

  it('decodes every one of them into the one internal form', () => {
    for (const [version, document] of FIXTURES) {
      const decoded = decodeRunExplanation(document);
      expect(decoded.runId, version).toBe('run-0123456789ab');
      expect(decoded.caseId, version).toBe('case-0123456789ab');
      expect(decoded.attempt, version).toBe(1);
      expect(decoded.procedure.version, version).toBe('1.0.0');
      expect(decoded.checks[0]?.status, version).toBe('passed');
      expect(decoded.steps, version).toHaveLength(1);
    }
  });

  it('splits the retired fused status into the two facts that replaced it', () => {
    // The same mapping `projection.ts` applies to a first-epoch Run record:
    // `complete` was one word for two answers, and it is read as both.
    for (const document of [AT_0_1_0, AT_0_2_0]) {
      const decoded = decodeRunExplanation(document);
      expect(decoded.execution).toBe('succeeded');
      expect(decoded.verification).toBe('passed');
    }
  });

  it('carries what each version added, and reports the absence of what it predates', () => {
    expect(decodeRunExplanation(AT_0_1_0).sourceRevision).toBeUndefined();
    expect(decodeRunExplanation(AT_0_3_0).sourceRevision).toEqual({
      head: 'a'.repeat(40),
      dirty: false,
    });
    expect(decodeRunExplanation(AT_0_3_0).resumesRunId).toBeUndefined();
    expect(decodeRunExplanation(AT_0_4_0).resumesRunId).toBe('run-ba9876543210');
    expect(decodeRunExplanation(AT_0_4_0).steps[0]?.replayedFrom?.stepIndex).toBe(1);
    expect(decodeRunExplanation(AT_0_5_0).steps[0]?.publicationNote).toContain('built on');
  });

  /**
   * The honest answer, and the one this session refuses to improve on. A
   * `0.5.0` publish step's facts exist in that document only as three labelled
   * lines; reconstructing them would mean parsing the labels, which is the
   * defect ADR-0050 removes. So the absence is reported as an absence, and the
   * surface that renders it shows the record whole (D-G).
   */
  it('reports no typed details on a document written before typed details existed', () => {
    for (const [version, document] of FIXTURES) {
      const decoded = decodeRunExplanation(document);
      if (version === '0.6.0') expect(decoded.steps[0]?.details?.kind).toBe('command');
      else if (version === '0.7.0' || version === '0.8.0') {
        expect(decoded.steps[0]?.details?.kind, version).toBe('delegation');
      } else expect(decoded.steps[0]?.details, version).toBeUndefined();
    }
  });

  /**
   * The one thing `0.7.0` added, and the honest answer for every version
   * before it (ADR-0057 D-D): the candidate identity is decoded where the
   * document carries it, its absence is the answer where the document
   * predates it, and no decoder invents the fact — the `C11` discipline.
   */
  it('carries the candidate identity at 0.7.0, and its absence stays absent everywhere earlier', () => {
    const decoded = decodeRunExplanation(AT_0_7_0);
    const details = decoded.steps[0]?.details;
    expect(details?.kind).toBe('delegation');
    if (details?.kind !== 'delegation') throw new Error('expected delegation details');
    expect(details.candidate).toEqual({
      originRunId: 'run-0123456789ab',
      commit: 'd'.repeat(40),
      ref: 'refs/heads/continuity/candidate/run-0123456789ab',
      artifactDigest: `sha256:${'e'.repeat(64)}`,
    });
    // Additive means additive: a 0.7.0 delegation step that recorded no
    // candidate — no publish step, or a worker that changed nothing — is
    // valid without the object, exactly as every earlier version's documents
    // stay valid without it.
    const withoutCandidate = JSON.parse(JSON.stringify(AT_0_7_0)) as {
      steps: { details: Record<string, unknown> }[];
    };
    delete withoutCandidate.steps[0]?.details['candidate'];
    expect(validateRecord('run-explanation.schema.json', withoutCandidate)).toEqual({
      valid: true,
    });
    const decodedWithout = decodeRunExplanation(withoutCandidate);
    const detailsWithout = decodedWithout.steps[0]?.details;
    if (detailsWithout?.kind !== 'delegation') throw new Error('expected delegation details');
    expect(detailsWithout.candidate).toBeUndefined();
  });

  /**
   * The one thing `0.8.0` added, and the honest answer for every version before
   * it (ADR-0058 D-I): what the reviewed binding **asked for** is decoded where
   * the document carries it, and its absence stays an absence everywhere else —
   * a binding that declared nothing, or a document written before the field.
   * No decoder invents it, and nothing here says the worker ran on it.
   */
  it('carries the requested worker model at 0.8.0, and its absence stays absent at 0.7.0', () => {
    const details = decodeRunExplanation(AT_0_8_0).steps[0]?.details;
    if (details?.kind !== 'delegation') throw new Error('expected delegation details');
    expect(details.workerModel).toEqual({
      catalogId: 'anthropic.claude-sonnet',
      effort: 'high',
      wireModelId: 'claude-sonnet-5',
    });

    const earlier = decodeRunExplanation(AT_0_7_0).steps[0]?.details;
    if (earlier?.kind !== 'delegation') throw new Error('expected delegation details');
    expect(earlier.workerModel).toBeUndefined();

    // Optional at 0.8.0 too: the ordinary binding declares nothing, and a
    // delegation that supplied nothing says so by carrying nothing.
    const withoutDeclaration = {
      ...AT_0_8_0,
      steps: [{ ...AT_0_7_0.steps[0] }],
    };
    const undeclared = decodeRunExplanation(withoutDeclaration).steps[0]?.details;
    if (undeclared?.kind !== 'delegation') throw new Error('expected delegation details');
    expect(undeclared.workerModel).toBeUndefined();
  });

  it('refuses a version it does not know, rather than guessing at its shape', () => {
    expect(() => decodeRunExplanation({ ...AT_0_6_0, schema_version: '0.9.0' })).toThrow(/0\.9\.0/);
    expect(() => decodeRunExplanation({ ...AT_0_6_0, schema_version: undefined })).toThrow(
      /schema_version/,
    );
    expect(() => decodeRunExplanation('not a document')).toThrow();
  });

  it('refuses a document whose version is known and whose shape is not', () => {
    // Version-appropriate validation, not a shrug: a `0.6.0` document missing a
    // field `0.6.0` requires is refused by the schema, by name.
    const missing: Record<string, unknown> = { ...AT_0_6_0 };
    delete missing['verification'];
    expect(() => decodeRunExplanation(missing)).toThrow(/verification/);
  });
});
