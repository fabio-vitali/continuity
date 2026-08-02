import {
  UsageError,
  type CheckEvaluation,
  type CheckEvaluationRequest,
  type CheckEvaluatorPort,
} from '@continuity/core';

export const DECLARED_COMMAND_SUCCEEDS_ID = 'official.declared-command-succeeds';

/**
 * `official.declared-command-succeeds@1.0.0`.
 *
 * It passes iff the preceding command step exited zero, and its result names
 * which command it judged. The `command` parameter pins the expected binding;
 * a mismatch with what actually ran fails the check.
 *
 * It reads an exit code and **nothing else**. That makes it strictly weaker
 * than `official.declared-test-passes` on a test command — a suite whose
 * every test is skipped still exits zero — and it must never be presented as
 * covering what the test Check covers. It earns its keep on a second,
 * non-test command. For the same reason a truncated report does not fail it:
 * unlike a TAP report, the exit code is complete evidence by itself.
 */
export class DeclaredCommandSucceedsCheck implements CheckEvaluatorPort {
  async evaluate(request: CheckEvaluationRequest): Promise<CheckEvaluation> {
    if (request.definition.checkId !== DECLARED_COMMAND_SUCCEEDS_ID) {
      throw new UsageError(
        `This evaluator implements ${DECLARED_COMMAND_SUCCEEDS_ID}, not ` +
          `${request.definition.checkId}.`,
      );
    }

    const pinned = request.params['command'];
    if (typeof pinned !== 'string' || pinned.length === 0) {
      throw new UsageError(
        `Check ${DECLARED_COMMAND_SUCCEEDS_ID} requires a non-empty "command" parameter naming ` +
          'the bound command it judges.',
      );
    }
    if (!request.command) {
      throw new UsageError(
        `Check ${DECLARED_COMMAND_SUCCEEDS_ID} judges the preceding command step's exit code, ` +
          'but no command step preceded it.',
      );
    }

    if (request.command.ref !== pinned) {
      return {
        status: 'failed',
        reasonCode: 'check-failed',
        detail:
          `This condition pins the bound command "${pinned}", but the preceding step ran ` +
          `"${request.command.ref}". A check result names exactly the command it judged.`,
      };
    }

    if (request.command.exitCode !== 0) {
      return {
        status: 'failed',
        reasonCode: 'command-failed',
        detail:
          request.command.exitCode === null
            ? `The bound command "${pinned}" produced no exit code.`
            : `The bound command "${pinned}" exited ${request.command.exitCode}.`,
      };
    }

    return {
      status: 'passed',
      reasonCode: 'check-passed',
      detail:
        `The bound command "${pinned}" exited 0. The exit code is all this check reads: it is ` +
        'strictly weaker than official.declared-test-passes on a test command, where a fully ' +
        'skipped suite still exits zero.',
    };
  }
}
