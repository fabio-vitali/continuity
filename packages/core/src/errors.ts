import type { ReasonCode } from '@continuity/contracts/runtime';

/**
 * The complete exit-code vocabulary. Nothing else is emitted.
 *
 * - `0` success;
 * - `1` a typed domain outcome that is not success — a failed Check, a blocked
 *   Case, a Procedure the reviewed mode forbids;
 * - `2` the command could not be carried out: usage, validation, or a
 *   fail-closed persistence failure. In every `2` case no state changed;
 * - `3` the single-writer lock is held by a live writer.
 */
export type ExitCode = 0 | 1 | 2 | 3;

export type FailureCategory = 'usage' | 'domain' | 'lock' | 'persistence';

/** A typed failure. Every failure the product reports carries a bounded reason code. */
export class ContinuityError extends Error {
  readonly reasonCode: ReasonCode | string;
  readonly category: FailureCategory;
  readonly exitCode: ExitCode;
  readonly details: Readonly<Record<string, string>>;

  constructor(
    message: string,
    options: {
      reasonCode: ReasonCode | string;
      category: FailureCategory;
      exitCode: ExitCode;
      details?: Readonly<Record<string, string>>;
      cause?: unknown;
    },
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = new.target.name;
    this.reasonCode = options.reasonCode;
    this.category = options.category;
    this.exitCode = options.exitCode;
    this.details = options.details ?? {};
  }
}

/** The request was malformed, unauthorised by shape, or referred to something absent. */
export class UsageError extends ContinuityError {
  constructor(
    message: string,
    reasonCode: ReasonCode | string = 'other',
    details?: Readonly<Record<string, string>>,
  ) {
    super(message, { reasonCode, category: 'usage', exitCode: 2, ...(details ? { details } : {}) });
  }
}

/**
 * The command was carried out and produced a typed outcome that is not success:
 * a Check failed, a Case is blocked, or the reviewed mode forbids the Procedure.
 * This is a result, not a defect.
 */
export class DomainOutcomeError extends ContinuityError {
  constructor(
    message: string,
    reasonCode: ReasonCode | string,
    details?: Readonly<Record<string, string>>,
  ) {
    super(message, {
      reasonCode,
      category: 'domain',
      exitCode: 1,
      ...(details ? { details } : {}),
    });
  }
}

/** A transition the Case Engine refuses from the current state. */
export class TransitionRejectedError extends UsageError {}

/**
 * No answer could be obtained for an `agent` step. The adapter never improvises
 * one, so this fails the Run closed rather than continuing with a guess.
 *
 * The message is bounded and describes the absence, never the answer.
 */
export class AgentUnavailableError extends ContinuityError {
  constructor(message: string, details?: Readonly<Record<string, string>>) {
    super(message, {
      reasonCode: 'agent-unavailable',
      category: 'domain',
      exitCode: 1,
      ...(details ? { details } : {}),
    });
  }
}

/**
 * A live provider answered as a different model than the reviewed Procedure
 * declares. The answer is discarded unread and the Run fails closed: a model
 * substitution is a distinct failure from an absent answer, and it deserves a
 * distinct name.
 */
export class ModelMismatchError extends ContinuityError {
  constructor(message: string, details?: Readonly<Record<string, string>>) {
    super(message, {
      reasonCode: 'model-mismatch',
      category: 'domain',
      exitCode: 1,
      ...(details ? { details } : {}),
    });
  }
}

/** The single-writer lock is held by a live process. */
export class LockHeldError extends ContinuityError {
  constructor(message: string, details?: Readonly<Record<string, string>>) {
    super(message, {
      reasonCode: 'other',
      category: 'lock',
      exitCode: 3,
      ...(details ? { details } : {}),
    });
  }
}

/**
 * Required product truth could not be persisted. The transition fails closed:
 * nothing was acknowledged and no state changed.
 */
export class PersistenceError extends ContinuityError {
  constructor(message: string, cause?: unknown, details?: Readonly<Record<string, string>>) {
    super(message, {
      reasonCode: 'other',
      category: 'persistence',
      exitCode: 2,
      ...(details ? { details } : {}),
      cause,
    });
  }
}
