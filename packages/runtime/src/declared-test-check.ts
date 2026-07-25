import {
  UsageError,
  type CheckEvaluation,
  type CheckEvaluationRequest,
  type CheckEvaluatorPort,
} from '@continuity/core';

import { isParseableTap, parseTap } from './tap.js';

export const DECLARED_TEST_PASSES_ID = 'official.declared-test-passes';

/**
 * `official.declared-test-passes@1.0.0`.
 *
 * It passes only when the bounded report contains an assertion whose
 * description equals the declared `test_name` and is `ok` without a `# SKIP` or
 * `# TODO` directive. Everything else fails with a bounded reason code.
 *
 * A truncated report fails the Check **closed**. That is a safety rule, not an
 * edge case: a report cut short cannot verify anything, and treating it as
 * inconclusive-but-fine would let a completion condition pass on evidence
 * nobody read.
 */
export class DeclaredTestPassesCheck implements CheckEvaluatorPort {
  async evaluate(request: CheckEvaluationRequest): Promise<CheckEvaluation> {
    if (request.definition.checkId !== DECLARED_TEST_PASSES_ID) {
      throw new UsageError(
        `This evaluator implements ${DECLARED_TEST_PASSES_ID}, not ${request.definition.checkId}.`,
      );
    }

    const testName = request.params['test_name'];
    if (typeof testName !== 'string' || testName.length === 0) {
      throw new UsageError(
        `Check ${DECLARED_TEST_PASSES_ID} requires a non-empty "test_name" parameter.`,
      );
    }

    if (request.reportTruncated) {
      return {
        status: 'failed',
        reasonCode: 'output-truncated',
        detail:
          'The test report exceeded the declared output limit and was truncated, so it cannot ' +
          'verify anything. Raise `commands.test.max_output_bytes` in the reviewed Project Profile.',
      };
    }

    const report = parseTap(request.report);
    if (!isParseableTap(report)) {
      // The reason code and the pass/fail semantics are the 1.0.0 contract;
      // this detail is presentation and may name today's most common cause.
      return {
        status: 'failed',
        reasonCode: 'report-unparseable',
        detail:
          'The declared command produced no TAP report. Continuity reads exactly one ' +
          'machine-readable test-report format — TAP, on standard output. The most common ' +
          'cause: node --test emits the spec reporter by default when run non-interactively; ' +
          'a --test-reporter=tap variant script in package.json is the consumer’s own one-line ' +
          'way to declare TAP evidence, ready to bind with `continuity init --accept ' +
          '--test-script <name>`.',
      };
    }

    const matches = report.assertions.filter((assertion) => assertion.description === testName);
    if (matches.length === 0) {
      return {
        status: 'failed',
        reasonCode: 'test-missing',
        detail: `The report contains no assertion named "${testName}" (${report.assertions.length} assertions were reported).`,
      };
    }

    const failed = matches.find((assertion) => !assertion.ok);
    if (failed) {
      return {
        status: 'failed',
        reasonCode: 'test-failed',
        detail: `The assertion "${testName}" reported "not ok".`,
      };
    }

    // `ok` with a directive is not a passing test: it is a test that did not run.
    // The command still exits 0, which is exactly why the Check exists.
    const directed = matches.find((assertion) => assertion.directive !== null);
    if (directed) {
      return {
        status: 'failed',
        reasonCode: 'test-skipped',
        detail:
          `The assertion "${testName}" carried a # ${directed.directive?.toUpperCase()} directive` +
          `${directed.directiveText ? ` (${directed.directiveText})` : ''}, so it did not run. ` +
          'The command still exited successfully; completion follows the Check, not the exit code.',
      };
    }

    return {
      status: 'passed',
      reasonCode: 'check-passed',
      detail: `The assertion "${testName}" reported "ok" with no directive.`,
    };
  }
}
