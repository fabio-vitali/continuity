import type { AgentAnswer } from '@continuity/contracts/runtime';
import {
  UsageError,
  type CheckEvaluation,
  type CheckEvaluationRequest,
  type CheckEvaluatorPort,
} from '@continuity/core';

import { isParseableTap, parseTap } from './tap.js';

export const CITATIONS_ARE_GROUNDED_ID = 'official.citations-are-grounded';

/** The longest quotation echoed back in a failure detail. */
const QUOTED_LIMIT = 120;

function quote(value: string): string {
  return value.length <= QUOTED_LIMIT ? value : `${value.slice(0, QUOTED_LIMIT)}…`;
}

/**
 * `official.citations-are-grounded@1.0.0`.
 *
 * The Check that refuses to trust an `agent` step. It passes only when the
 * answer carries at least one citation and **every** citation appears verbatim
 * as an assertion description in the same bounded report the answer was
 * composed from.
 *
 * Grounding is a comparison, so this evaluator reads two things: the answer —
 * which `evidence_source: "preceding-agent-answer"` names as its primary
 * subject — and the report the answer was composed from. Neither alone can
 * settle the question.
 *
 * A truncated report fails the Check **closed**, exactly as the declared-test
 * Check does: a report cut short cannot ground anything, and a citation absent
 * from a partial report is indistinguishable from an invented one.
 *
 * What it does not do: it says nothing about whether the answer is useful,
 * complete, or correct. It answers one question — is every returned string
 * actually in the evidence — and completion follows that, not the answer's
 * confidence.
 */
export class CitationsAreGroundedCheck implements CheckEvaluatorPort {
  async evaluate(request: CheckEvaluationRequest): Promise<CheckEvaluation> {
    if (request.definition.checkId !== CITATIONS_ARE_GROUNDED_ID) {
      throw new UsageError(
        `This evaluator implements ${CITATIONS_ARE_GROUNDED_ID}, not ${request.definition.checkId}.`,
      );
    }

    const answer = request.agentAnswer as AgentAnswer | undefined;
    if (!answer || !Array.isArray(answer.citedAssertions)) {
      throw new UsageError(
        `Check ${CITATIONS_ARE_GROUNDED_ID} reads a preceding agent step's answer, and this ` +
          'evaluation was given none.',
      );
    }

    if (request.reportTruncated) {
      return {
        status: 'failed',
        reasonCode: 'output-truncated',
        detail:
          'The test report exceeded the declared output limit and was truncated, so it cannot ' +
          'ground anything: a citation missing from a partial report cannot be told apart from ' +
          'an invented one. Raise `commands.test.max_output_bytes` in the reviewed Project Profile.',
      };
    }

    const citations = answer.citedAssertions;
    if (citations.length === 0) {
      return {
        status: 'failed',
        reasonCode: 'citations-empty',
        detail:
          'The agent step cited no assertion at all, so nothing about this Case was verified. ' +
          'An answer that names nothing cannot satisfy a completion condition.',
      };
    }

    const report = parseTap(request.report);
    if (!isParseableTap(report)) {
      return {
        status: 'failed',
        reasonCode: 'report-unparseable',
        detail:
          'The declared command produced no TAP report, so there is nothing for the citations to ' +
          'be checked against. Continuity reads a TAP report on standard output.',
      };
    }

    const published = new Set(report.assertions.map((assertion) => assertion.description));
    const ungrounded = citations.filter((citation) => !published.has(citation));
    if (ungrounded.length > 0) {
      const first = ungrounded[0] ?? '';
      return {
        status: 'failed',
        reasonCode: 'citation-ungrounded',
        detail:
          `The agent step cited "${quote(first)}", which the declared test report does not ` +
          `publish (${report.assertions.length} assertions were reported` +
          `${ungrounded.length > 1 ? `; ${ungrounded.length} citations were ungrounded` : ''}). ` +
          'A returned string that is not in the evidence is not evidence.',
      };
    }

    return {
      status: 'passed',
      reasonCode: 'check-passed',
      detail:
        `All ${citations.length} cited assertion${citations.length === 1 ? '' : 's'} appear ` +
        'verbatim in the declared test report the answer was composed from. This confirms the ' +
        'citations are grounded; it does not confirm that the answer is complete or useful.',
    };
  }
}
