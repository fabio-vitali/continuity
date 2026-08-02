import type { Decision, PublicationResult } from '@continuity/contracts/runtime';

import type { ProjectionState } from './projection.js';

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
 * **Inside Continuity's own code paths the entry enters only by a human typing
 * it** — `continuity case accept <case-id> --reason <code> --may-publish`.
 * There is no default, no inference, no promotion, and no policy anywhere in
 * this product that can produce one; the flag is the only door, and nothing on
 * this side of it is a shortcut.
 *
 * **That is a claim about this code, not about the machine it runs on**, and the
 * scope is stated here rather than left to be inferred (ADR-0041). On a deployed
 * system a declared `command` step runs the project's own script by name, the
 * script's body is unreviewed, and since C3 the writer lock is free while a step
 * executes — so a script could type that very line itself. It grants nothing a
 * process running as the operator did not already have (that process can edit
 * the ledger with a text editor), no mechanism defends against it because every
 * candidate defence is theatre, and the whole trade is argued in
 * `continuity-core-spec.md` §9 under "A declared command is not Continuity".
 * This comment does not restate it and must not be read as denying it.
 *
 * **A grant authorizes at most one published candidate** (ADR-0030 D-H).
 * ADR-0029 recorded the opposite as a cost — "a grant is not consumed by use" —
 * and that was over-stated in one direction and under-stated in the other. On
 * every normal path the bound already existed and was structural: the publish
 * step acts if and only if every completion condition is satisfied, and that
 * same condition completes the Case, and a Run cannot start on a Case whose
 * lifecycle is not open. What was left was a narrow, real hole — a Run that
 * published and was then **interrupted** leaves the Case open, and a later Run
 * of the same Case would publish a second candidate under the same grant. A
 * human notices that. A timer does not.
 *
 * So the bound is now the product's, and it is **derived rather than stored**:
 * see {@link publishedCandidateUnder}. No new field, no new event, no new
 * record, no noun — the same shape §4.3 already uses for every other binding
 * this product reconstructs instead of storing.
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
 * The other half a reader is owed: what the permission is bounded by
 * (ADR-0030 D-H). One human act, one published candidate — however often a timer
 * fires the line that starts the Run.
 */
export const PUBLISH_GRANT_STANDING_NOTE =
  'This permission authorises ONE published candidate. Once a Run of this Case has published\n' +
  'one — a branch the provider confirms it holds — a further publish needs a new\n' +
  '`case accept --may-publish`. You can also withdraw it before then by accepting the Case\n' +
  'again without the flag: accepting again supersedes this Decision, and the withdrawal is\n' +
  'recorded as a fact rather than as an edit.';

/**
 * The served surface's run-start bound (ADR-0057 D-C), composed here beside
 * every other publish sentence so the served module never carries one and the
 * never-names-a-publish clause survives verbatim.
 *
 * The reason, in full: starting a Run whose plan publishes from a browser
 * would let a click initiate a provider write from a browser session, which
 * sits inside the unfired publish-grant trigger's subject — the grant would
 * be spent by a click on a surface whose authentication story is exactly what
 * that trigger demands and the product honestly lacks. So a Procedure that
 * declares a publish step is refused from that surface **by name, before any
 * lock**, whatever the grant's standing: without a grant the engine would
 * refuse it anyway, and with one it would publish.
 */
export function runFromPageRefusal(procedureRef: string): string {
  return (
    `${procedureRef} declares a publish step, and work that reaches a provider is begun at a ` +
    'terminal. Starting this Run from the served page would let a click initiate a provider ' +
    'write from a browser session, whose authentication story is exactly what the unfired ' +
    'publish-grant trigger demands — so this surface refuses it by name, before any lock. ' +
    'Nothing ran, and nothing was recorded. Start it where the grant was given:\n' +
    `  continuity run start --case <case-id> --procedure ${procedureRef}`
  );
}

/**
 * The Run that already spent a grant, or `null`. **Derived from the ledger, and
 * stored nowhere** (ADR-0030 D-H).
 *
 * A grant is spent when the record holds a publish step whose `intent`
 * cites this Decision **and whose `observed.remote_ref_sha` is non-null**.
 * Observed, not attempted: a push that changed nothing at the provider consumed
 * nothing, which is invariant 3 applied consistently rather than only where it
 * is convenient.
 */
export function publishedCandidateUnder(
  state: ProjectionState,
  decisionId: string,
): { readonly runId: string; readonly ref: string } | null {
  for (const run of state.runs.values()) {
    for (const step of run.steps) {
      const facts = step.publicationResult;
      if (!facts) continue;
      if (facts.intent.decisionId !== decisionId) continue;
      if (facts.observed.remoteRefSha == null) continue;
      return { runId: run.record.runId, ref: facts.intent.ref };
    }
  }
  return null;
}

/**
 * **The half-failure predicate** (ADR-0047's dated note of 2026-07-31,
 * implemented by ADR-0048 D-F).
 *
 * > A recorded publication is _unsettled_ when it pushed, or may have pushed,
 * > and no pull request was observed.
 *
 * It is one sentence used in three places, and that is what makes the note's
 * three parts one behaviour rather than three that must be kept in step: the
 * Run **fails closed** on it, the reservation below **catches** it, and a
 * continuation **settles** it by re-entering the arm under the origin's
 * identity. If the three used different tests, a Run could fail on a state the
 * reservation did not hold, and a fresh Run would push a second branch under one
 * grant — which is review finding R2 re-opened.
 *
 * **What is deliberately not unsettled**, so that a Case does not become
 * unstartable and the reservation stays cheap: an arm that refused **before**
 * pushing — an unreadable provider, or a conflicting branch that was never
 * ours — attempted nothing and left nothing of this product's at the ref. A
 * publish step that recorded no `publication_result` at all did not reach the
 * arm, and {@link unreconciledCandidatesUnder} treats it the same way.
 */
export function unsettledPublication(result: PublicationResult): boolean {
  const reachedTheProvider = result.act.push.attempted || result.observed.remoteRefSha !== null;
  return reachedTheProvider && result.observed.pullRequest == null;
}

/** A candidate the record names and whose Run never recorded what it did with it. */
export interface UnreconciledCandidate {
  /** The Run whose delegation step made it. */
  readonly runId: string;
  /** The ref it reserved, recorded before any provider write (ADR-0046 D-C). */
  readonly ref: string;
  /** The commit it would have pushed — what tells `matching` from `conflicting`. */
  readonly commit: string;
}

/**
 * **The reservation, derived** (ADR-0047 D-B and D-F): every Run of this Case
 * that made a candidate and never recorded what it did with it.
 *
 * {@link publishedCandidateUnder} answers *"which Run spent this grant"* from
 * recorded publish steps, and it is right about every Run that reached one. What
 * it cannot see is the Run that pushed and died before it could record — the
 * crash window review finding R2 named, in which the grant reads standing and a
 * fresh Run mints a second ref for one human act.
 *
 * This is the half that closes it, and it is **pure**. A publish step is
 * recorded whatever the arm decided — that it published, that it published
 * nothing, that the conditions were not satisfied — so a Run with a candidate and
 * no publish step at all is a Run that died between the two appends. **On every
 * path this product has ever taken the answer is the empty list**; it is
 * non-empty exactly after a crash, and the caller then asks the provider, which
 * is the authority on whether anything actually happened.
 *
 * **Two states qualify, and ADR-0048 D-F added the second.** A candidate whose
 * Run recorded no publish step at all — the crash — and a candidate whose publish
 * step is {@link unsettledPublication}: it pushed, or may have, and no pull
 * request was observed. "Recorded and unsettled" and "never recorded" are the
 * same state as far as the provider is concerned, and the provider is the
 * authority on which. The observed-push half of the second state is also caught
 * by {@link publishedCandidateUnder}, which runs first and says "the grant is
 * already used"; this catches the rest, and it catches all of it when a later
 * acceptance has moved the Decision out from under that function.
 *
 * Nothing here is stored, and that is the point: a persisted claim would be a
 * local guess about remote state standing next to the authority on it, and it
 * could be wrong in both directions. An observation cannot.
 */
export function unreconciledCandidatesUnder(
  state: ProjectionState,
  caseId: string,
): readonly UnreconciledCandidate[] {
  const open: UnreconciledCandidate[] = [];
  for (const run of state.runs.values()) {
    if (run.record.caseId !== caseId) continue;
    let candidate: UnreconciledCandidate | null = null;
    let settled = false;
    for (const step of run.steps) {
      const made = step.delegationResult?.candidate;
      if (made) candidate = { runId: run.record.runId, ref: made.ref, commit: made.commit };
      if (step.executor !== 'publish') continue;
      // A publish step that recorded no result did not reach the arm; one whose
      // result is unsettled reached it and left something the record cannot
      // account for. Everything else is settled and needs no provider read.
      const facts = step.publicationResult;
      if (!facts || !unsettledPublication(facts)) settled = true;
    }
    if (candidate && !settled) open.push(candidate);
  }
  return open;
}
