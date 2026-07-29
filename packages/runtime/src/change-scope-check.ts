import {
  UsageError,
  type CheckEvaluation,
  type CheckEvaluationRequest,
  type CheckEvaluatorPort,
} from '@continuity/core';

export const CHANGE_MATCHES_DECLARED_SCOPE_ID = 'official.change-matches-declared-scope';

/** How many offending entries a failure names before it stops listing them. */
const NAMED_LIMIT = 10;

/**
 * `official.change-matches-declared-scope@1.0.0`.
 *
 * **The first Check that judges a delegated worker.** Until it existed, a Case
 * could declare conditions about a report a command printed and about an answer
 * a model gave, and nothing at all about the change. That gap was not abstract:
 * the declared suite runs in the worker's own clone, the worker can write
 * anywhere in that clone, and nothing read whether it had — so a worker could
 * make the suite pass by editing the suite (ADR-0035 D-C).
 *
 * It decides from `changed_paths`, which is product truth on the delegation
 * step's own event and was computed by the runner after the worker exited. It
 * **cites** the recorded patch as Proof and never reads it: a Check that quietly
 * read the payload to decide would make a Run outcome depend on git-ignored,
 * disposable telemetry, which ADR-0034 D-A cut 3 refuses permanently. The
 * difference between citing and reading is the whole of that refusal.
 *
 * **What it does not do**, carried in the definition's own `description` so
 * every surface that shows the Check quotes it, and repeated here because the
 * next reader of this file is the person most likely to widen it:
 *
 * 1. it reads **where** a change landed, never **what** it says;
 * 2. it cannot see a change to a path the repository ignores;
 * 3. it sees at most fifty paths, and a truncated list **fails**.
 */
export class ChangeMatchesDeclaredScopeCheck implements CheckEvaluatorPort {
  async evaluate(request: CheckEvaluationRequest): Promise<CheckEvaluation> {
    if (request.definition.checkId !== CHANGE_MATCHES_DECLARED_SCOPE_ID) {
      throw new UsageError(
        `This evaluator implements ${CHANGE_MATCHES_DECLARED_SCOPE_ID}, not ` +
          `${request.definition.checkId}.`,
      );
    }

    const mustChange = readPrefixes(request.params['must_change'], 'must_change');
    const mayChange = readPrefixes(request.params['may_change'], 'may_change');
    if (mustChange.length === 0 && mayChange.length === 0) {
      throw new UsageError(
        `Check ${CHANGE_MATCHES_DECLARED_SCOPE_ID} requires at least one non-empty "must_change" ` +
          'or "may_change" list. A scope condition that names no path admits every change, which ' +
          'is the condition that could not have failed this Check exists to replace.',
      );
    }

    const observed = request.delegationDiff;
    if (!observed) {
      throw new UsageError(
        `Check ${CHANGE_MATCHES_DECLARED_SCOPE_ID} judges the change list a delegation step ` +
          'recorded, and no delegation step preceded this step in this Run. A Procedure that ' +
          'declares it must declare a delegation step before it; that is refused when the ' +
          'Procedure is accepted, so reaching this is a defect rather than a Case a consumer ' +
          'wrote.',
      );
    }

    const changed = [...observed.changedPaths];
    const counted = `${changed.length} changed ${changed.length === 1 ? 'path' : 'paths'}`;

    // A truncated list fails **closed**, and for the same reason a truncated
    // report does: a list cut short cannot rule out what it never contained,
    // and a Check that passed on one would be exactly the over-claim this
    // increment exists to remove.
    if (observed.pathsTruncated) {
      return {
        status: 'failed',
        reasonCode: 'change-out-of-scope',
        detail:
          `The runner's recorded change list was truncated at ${counted}, so this Check cannot ` +
          'rule out a path it never saw. It fails rather than passing on evidence nobody read. ' +
          'It judges where the change landed, not what it says.',
      };
    }

    const admitted = [...mustChange, ...mayChange];
    const outside = changed.filter((path) => !admitted.some((prefix) => matches(prefix, path)));
    const missing = mustChange.filter((prefix) => !changed.some((path) => matches(prefix, path)));

    if (outside.length > 0) {
      return {
        status: 'failed',
        reasonCode: 'change-out-of-scope',
        detail:
          `The runner observed ${counted} in its own clone, and ${outside.length} of them ` +
          `${outside.length === 1 ? 'is' : 'are'} admitted by no declared entry: ` +
          `${name(outside)}. The declared scope is ${describe(mustChange, mayChange)}` +
          (missing.length > 0 ? `; ${name(missing)} had to change and did not` : '') +
          '. It judges where the change landed, not what it says.',
      };
    }

    if (missing.length > 0) {
      return {
        status: 'failed',
        reasonCode: 'change-missing',
        detail:
          `The runner observed ${counted} in its own clone${changed.length > 0 ? ` — ${name(changed)}` : ''}, ` +
          `and ${name(missing)} had to change and did not. The declared scope is ` +
          `${describe(mustChange, mayChange)}. It judges where the change landed, not what it ` +
          'says.',
      };
    }

    return {
      status: 'passed',
      reasonCode: 'check-passed',
      detail:
        `The runner observed ${counted} in its own clone${changed.length > 0 ? ` — ${name(changed)}` : ''}. ` +
        `Every declared path changed and nothing outside the declared scope did; the declared ` +
        `scope is ${describe(mustChange, mayChange)}. This Check judged that recorded list and ` +
        'cites the recorded patch as Proof without reading it: it judges where the change landed, ' +
        'not what it says.',
    };
  }
}

/**
 * Prefix matching, and nothing more. An entry ending in `/` matches any path
 * under it; an entry without one matches that exact path.
 *
 * A shared prefix that is not a segment boundary is a different path:
 * `src/orders/` does not admit `src/orders-legacy.ts`, and `src/order` does not
 * admit `src/orders.ts`. That is the whole of the matching language, and the
 * reason it is this small is that a human reviews these entries at acceptance.
 */
function matches(prefix: string, path: string): boolean {
  return prefix.endsWith('/') ? path.startsWith(prefix) : path === prefix;
}

/**
 * One declared list, refused by name when it is not something a reviewer could
 * read. A glob is refused rather than tolerated: written as a pattern it would
 * silently match nothing, and a scope condition that quietly matches nothing is
 * worse than one that is not there.
 */
function readPrefixes(value: unknown, field: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new UsageError(
      `Check ${CHANGE_MATCHES_DECLARED_SCOPE_ID} requires "${field}" to be a list of path ` +
        'prefixes.',
    );
  }
  return value.map((entry) => {
    if (typeof entry !== 'string' || entry.length === 0) {
      throw new UsageError(
        `Check ${CHANGE_MATCHES_DECLARED_SCOPE_ID} requires every "${field}" entry to be a ` +
          'non-empty path prefix.',
      );
    }
    if (/[*?[\]]/.test(entry)) {
      throw new UsageError(
        `Check ${CHANGE_MATCHES_DECLARED_SCOPE_ID} matches a path prefix and nothing more, and ` +
          `the "${field}" entry "${entry}" reads as a pattern. An entry ending in "/" matches ` +
          'any path under it; an entry without one matches that exact path. There are no globs, ' +
          'no wildcards, no regular expressions and no negation, because these entries are ' +
          'reviewed by a person and a pattern language is a language they would have to learn ' +
          'first.',
      );
    }
    return entry;
  });
}

/** A bounded, quoted list. A failure names what it saw and stops at a readable number. */
function name(entries: readonly string[]): string {
  const shown = entries.slice(0, NAMED_LIMIT).map((entry) => `"${entry}"`);
  const rest = entries.length - shown.length;
  return rest > 0 ? `${shown.join(', ')} and ${rest} more` : shown.join(', ');
}

/** The declared scope, in the Case's own words, so a failure is actionable. */
function describe(mustChange: readonly string[], mayChange: readonly string[]): string {
  const required =
    mustChange.length > 0 ? `${name(mustChange)} required to change` : 'no required path';
  const admitted = mayChange.length > 0 ? `${name(mayChange)} admitted` : 'nothing else admitted';
  return `${required}, ${admitted}`;
}
