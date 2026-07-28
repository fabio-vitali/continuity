import type { Decision } from '@continuity/contracts/runtime';

/**
 * The publish grant: what a Case's acceptance Decision says it permits
 * (ADR-0029 D-B).
 *
 * **There is no new field and no new schema.** §3 defines a Decision as "a
 * recorded approval by the owner, **naming exactly what it approves**", and
 * `decision.schema.json` has carried a non-empty `scope` array of strings since
 * increment 1. A grant is therefore a **second entry in that array**, never a
 * sentence somebody has to read and never a flag whose effect is only narrated:
 *
 * ```json
 * "scope": ["case:case-c9a5fc710a53", "publish:github:fabio-vitali/nestfolio"]
 * ```
 *
 * The runner reads the array. A Run whose Procedure declares a publish step and
 * whose authorizing Decision carries no `publish:` entry refuses before anything
 * runs. The summary sentence is for the human; the array is what binds.
 *
 * **The entry enters only by a human typing it** — `continuity case accept
 * <case-id> --reason <code> --may-publish`. There is no default, no inference,
 * no promotion, and no policy that can produce one.
 *
 * **The honest edge, stated rather than discovered: a grant is not consumed by
 * use.** The authorizing Decision belongs to the Case, so one grant permits
 * every subsequent Run of that Case to publish, each with its own candidate
 * branch, until a later acceptance withdraws it. That is increment 13's
 * authority model unchanged; a single-use grant would be a consumption record,
 * which is the effect lifecycle this increment deliberately does not build.
 */

/** The prefix that marks a scope entry as a publish grant. */
export const PUBLISH_SCOPE_PREFIX = 'publish:';

/** The one provider this version can publish to. */
export const PUBLISH_PROVIDER = 'github';

export interface PublishGrant {
  readonly provider: 'github';
  /** `<owner>/<repo>` — the container the approver named, resolved at acceptance. */
  readonly container: string;
  /** The scope entry verbatim, so a record can cite exactly what it read. */
  readonly entry: string;
}

/** The scope entry a grant for one container is written as. */
export function publishScopeEntry(container: string): string {
  return `${PUBLISH_SCOPE_PREFIX}${PUBLISH_PROVIDER}:${container}`;
}

/**
 * The grant a Decision carries, or `null`. A malformed `publish:` entry is not a
 * grant: it is read as absent, so an unreadable approval can never widen into a
 * permission.
 */
export function readPublishGrant(decision: Decision): PublishGrant | null {
  for (const entry of decision.scope) {
    if (!entry.startsWith(PUBLISH_SCOPE_PREFIX)) continue;
    const rest = entry.slice(PUBLISH_SCOPE_PREFIX.length);
    const separator = rest.indexOf(':');
    if (separator <= 0) continue;
    const provider = rest.slice(0, separator);
    const container = rest.slice(separator + 1);
    if (provider !== PUBLISH_PROVIDER || container.length === 0) continue;
    return { provider: PUBLISH_PROVIDER, container, entry };
  }
  return null;
}

/**
 * The one sentence, written once and shown wherever the grant is: at
 * `case accept --may-publish`, in the Decision's own summary, in
 * `inspect case`, and before every Run that may publish acts (ADR-0029 D-B).
 *
 * The wording guard is binding here: it says what Continuity **will do**, and
 * it says what it will not. It may never read as "merged", "reviewed",
 * "approved", or "shipped".
 */
export function publishGrantSentence(host: string, container: string): string {
  return (
    `A Run of this Case may publish a candidate branch to ${host}/${container} and open a ` +
    'pull request there; it may not merge.'
  );
}

/**
 * What Continuity can and cannot honestly claim about the permission, said
 * wherever the grant is shown (ADR-0029 D-G).
 *
 * Continuity **cannot see what a credential can do** and never claims to. The
 * Decision's sentence is a statement about what Continuity will do, and the
 * product makes it structurally true: the publication port declares exactly two
 * operations that change anything at the provider — create the candidate ref,
 * and open the pull request — and no surface, Procedure, Brief, or worker output
 * can make it perform a third.
 */
export const PUBLISH_GRANT_LIMIT_NOTE =
  'Continuity cannot see what your credential can do, and never claims to. What this says is\n' +
  'what Continuity will do: create the candidate branch, and open the pull request. It has no\n' +
  'way to merge, close, comment on, or delete anything, and a boundary guard keeps it that way.';

/**
 * The other half a reader is owed: the permission belongs to the Case, not to
 * one Run, and withdrawing it is a recorded fact rather than an edit.
 */
export const PUBLISH_GRANT_STANDING_NOTE =
  'This permission belongs to the Case, not to one Run: every Run of this Case may publish,\n' +
  'each with its own candidate branch, until you accept the Case again without --may-publish.\n' +
  'Accepting again supersedes this Decision, and the withdrawal is recorded as a fact.';
