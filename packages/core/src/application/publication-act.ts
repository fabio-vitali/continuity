import type { PublicationResult } from '@continuity/contracts/runtime';

import type { PublicationPorts } from '../capabilities.js';
import type { ObservedPullRequest, PublicationTarget } from '../ports.js';

/**
 * **The publish arm, and it observes before it acts** (ADR-0047 D-D).
 *
 * This is not a second path beside publication; it *is* publication. The first
 * act of a candidate and every later attempt at the same identity run the same
 * function, which is what makes the whole of it idempotent: given a provider
 * that already holds what this identity asked for, it performs **zero** writes.
 *
 * ```text
 * observe the branch        → conflicting: refuse | absent: push | matching: leave it
 * observe the pull request  → conflicting: refuse | absent: open | matching: leave it
 * ```
 *
 * Nothing here is stored anywhere. The reservation this reconciles against is
 * `delegation_result.candidate`, on the record since 0.10.0 and written one step
 * before any provider write happens — so a fresh process rebuilds the identity
 * from the ledger, asks the provider, and finishes the act the crash interrupted
 * rather than repeating it. A failed final append therefore loses nothing: the
 * observation was never held, and the next attempt asks again.
 *
 * **Two provider writes, both conditional, and no third anywhere.**
 */

/**
 * Everything one publication is *about*, resolved rather than stored.
 *
 * ADR-0039 D-G fixed five parts of the candidate identity and reserved four more
 * for `C08` — target, base branch, step and grant. These are those nine, and
 * there is no tenth: `C09` inherits this object rather than minting another.
 */
export interface PublicationIdentity {
  readonly target: PublicationTarget;
  /** `refs/heads/continuity/candidate/<origin_run_id>`, recorded by the delegation step. */
  readonly ref: string;
  /** The same ref as the provider names a head. */
  readonly branch: string;
  readonly baseBranch: string;
  /** The candidate commit — what tells this product's own branch from somebody else's. */
  readonly commit: string;
  /** The revision the clone was made from: the candidate commit's only parent. */
  readonly baseRevision: string;
  readonly diffDigest: string;
  readonly decisionId: string;
  readonly grantEntry: string;
}

/** What the provider already held at the candidate ref when this act began. */
export type BranchAlreadyHeld = 'absent' | 'matching' | 'conflicting';
/** What the provider already held for this head when this act began. */
export type PullRequestAlreadyHeld = 'absent' | 'matching' | 'conflicting' | 'unobserved';

/** What one publication act ended as, for the step that records it. */
export interface PublicationAct {
  readonly result: PublicationResult;
  /** True when both halves are on the provider — the step's own `passed`. */
  readonly settled: boolean;
  /** The sentence the step records, composed from what was observed and done. */
  readonly action: string;
}

/**
 * The pull request body, which cannot be composed until the base branch has been
 * observed — so the caller hands in a function rather than a string.
 */
export type PullRequestText = {
  readonly title: string;
  readonly body: (observed: PublicationResult['observed']['baseBranch'] | null) => string;
};

/** A provider read that could not be made is not an absent ref (ADR-0029 D-M). */
class ProviderUnreadable extends Error {
  constructor(readonly half: 'branch' | 'pull-request') {
    super(`the provider could not be read for the ${half}`);
  }
}

async function observeBranch(
  ports: PublicationPorts,
  identity: PublicationIdentity,
): Promise<{ held: BranchAlreadyHeld; sha: string | null }> {
  let sha: string | null;
  try {
    sha = await ports.publication.remoteRefSha(identity.target, identity.ref);
  } catch {
    // **Fail closed rather than act blind.** "The provider reports no such ref"
    // and "Continuity could not ask" are two different facts, and acting on the
    // second as if it were the first is exactly how one grant becomes two
    // branches. The push would almost certainly fail anyway; refusing to try is
    // what makes that a property rather than a probability.
    throw new ProviderUnreadable('branch');
  }
  if (sha === null) return { held: 'absent', sha: null };
  return { held: sha === identity.commit ? 'matching' : 'conflicting', sha };
}

async function observePullRequest(
  ports: PublicationPorts,
  identity: PublicationIdentity,
): Promise<{ held: PullRequestAlreadyHeld; pullRequest: ObservedPullRequest | null }> {
  let existing: ObservedPullRequest | null;
  try {
    existing = await ports.publication.pullRequestForHead(identity.target, identity.ref);
  } catch {
    throw new ProviderUnreadable('pull-request');
  }
  if (existing === null) return { held: 'absent', pullRequest: null };
  return {
    held: existing.base === identity.baseBranch ? 'matching' : 'conflicting',
    pullRequest: existing,
  };
}

/**
 * Observe what the provider already holds for this identity, act only on what is
 * missing, and answer with the three facts plus what was already there.
 *
 * `workspacePath` is only ever used by a push, and a push only happens when the
 * branch is **absent** — which is why reconciling a crashed publication needs the
 * identity and not the candidate's tree (ADR-0047 D-I).
 */
export async function actOnPublication(
  ports: PublicationPorts,
  identity: PublicationIdentity,
  workspacePath: string,
  text: PullRequestText,
): Promise<PublicationAct> {
  const intent = {
    decisionId: identity.decisionId,
    grant: identity.grantEntry,
    provider: 'github' as const,
    container: identity.target.container,
    host: identity.target.host,
    ref: identity.ref,
    baseBranch: identity.baseBranch,
    diffDigest: identity.diffDigest,
    commit: identity.commit,
  };

  const refused = (
    alreadyHeld: { branch: BranchAlreadyHeld; pullRequest: PullRequestAlreadyHeld },
    action: string,
    observed: Partial<PublicationResult['observed']> = {},
  ): PublicationAct => ({
    result: {
      intent,
      act: { push: { attempted: false }, pullRequest: { attempted: false } },
      observed: { remoteRefSha: null, pullRequest: null, ...observed, alreadyHeld },
    },
    settled: false,
    action,
  });

  let branch: { held: BranchAlreadyHeld; sha: string | null };
  try {
    branch = await observeBranch(ports, identity);
  } catch {
    return refused(
      { branch: 'absent', pullRequest: 'unobserved' },
      `Publish nothing: ${identity.target.host} could not be read for ${identity.ref}, and ` +
        'Continuity does not push to a provider it cannot first ask. Nothing was attempted.',
    );
  }

  if (branch.held === 'conflicting') {
    // Somebody else's bytes at a name this product reserved. It is never forced,
    // never replaced, and never retargeted — the step fails and a human looks.
    return refused(
      { branch: 'conflicting', pullRequest: 'unobserved' },
      `Publish nothing: ${identity.ref} is already on ${identity.target.host}/` +
        `${identity.target.container} carrying a different commit than this candidate. ` +
        'Continuity never force-pushes and never replaces a branch it did not create.',
      { remoteRefSha: branch.sha },
    );
  }

  let push: PublicationResult['act']['push'] = { attempted: false };
  let remoteRefSha = branch.sha;
  if (branch.held === 'absent') {
    const pushed = await ports.publication.pushCandidate({
      workspacePath,
      target: identity.target,
      ref: identity.ref,
      commit: identity.commit,
    });
    push = {
      attempted: true,
      host: pushed.host,
      refspec: pushed.refspec,
      reportedSuccess: pushed.reportedSuccess,
      durationMs: pushed.durationMs,
      ...(pushed.detail === undefined ? {} : { detail: pushed.detail }),
    };
    // `git push` exiting 0 is a claim. This is the observation, and it is why
    // the third fact exists at all (invariant 3).
    try {
      remoteRefSha = await ports.publication.remoteRefSha(identity.target, identity.ref);
    } catch {
      remoteRefSha = null;
    }
  }

  // The fourth provider read, and the one bounded local git question beside it
  // (ADR-0036 D-D). It is read here because this is the only moment the answer is
  // about. A read that could not be made records **nothing** rather than a `null`
  // sha: "the provider reported no such branch" and "Continuity could not ask"
  // are two different facts.
  let baseBranch: PublicationResult['observed']['baseBranch'];
  try {
    const sha = await ports.publication.baseBranchSha(identity.target);
    const relation =
      sha === null
        ? { containsBaseRevision: null, commitsNotOnBaseBranch: null }
        : await ports.publication.baseBranchRelation(sha, identity.baseRevision);
    baseBranch = {
      sha,
      containsBaseRevision: relation.containsBaseRevision,
      commitsNotOnBaseBranch: relation.commitsNotOnBaseBranch,
    };
  } catch {
    baseBranch = undefined;
  }

  const withBase = (rest: Partial<PublicationResult['observed']>) => ({
    remoteRefSha,
    pullRequest: null,
    ...(baseBranch === undefined ? {} : { baseBranch }),
    ...rest,
  });

  if (remoteRefSha === null) {
    return {
      result: {
        intent,
        act: { push, pullRequest: { attempted: false } },
        observed: withBase({ alreadyHeld: { branch: branch.held, pullRequest: 'unobserved' } }),
      },
      settled: false,
      action:
        `Publish ${identity.ref} to ${identity.target.host}/${identity.target.container}: ` +
        'the remote reports no such ref, so nothing was published.',
    };
  }

  let existing: { held: PullRequestAlreadyHeld; pullRequest: ObservedPullRequest | null };
  try {
    existing = await observePullRequest(ports, identity);
  } catch {
    return {
      result: {
        intent,
        act: { push, pullRequest: { attempted: false } },
        observed: withBase({ alreadyHeld: { branch: branch.held, pullRequest: 'unobserved' } }),
      },
      settled: false,
      action:
        `Publish ${identity.ref} to ${identity.target.host}/${identity.target.container}: the ` +
        'branch is on the provider, and its pull requests could not be read, so none was opened.',
    };
  }

  if (existing.held === 'conflicting') {
    const open = existing.pullRequest;
    return {
      result: {
        intent,
        act: { push, pullRequest: { attempted: false } },
        observed: withBase({
          pullRequest:
            open === null ? null : { number: open.number, url: open.url, state: open.state },
          alreadyHeld: { branch: branch.held, pullRequest: 'conflicting' },
        }),
      },
      settled: false,
      action:
        `Publish ${identity.ref} to ${identity.target.host}/${identity.target.container}: a pull ` +
        `request for this branch is already open against ${open?.base ?? 'another branch'} ` +
        `rather than ${identity.baseBranch}. Retargeting it would silently move a review, so ` +
        'nothing was changed.',
    };
  }

  // **The same rule as the preflight's, at the only other moment it can be
  // asked** (ADR-0059 D-A). The answer is one read above, so it costs nothing
  // here, and after the preflight this branch is reachable only in a race — the
  // base branch deleted between the two. `undefined` is *unknown* and never
  // fails a publication (ADR-0036 D-D); `sha: null` is the provider saying it
  // has no such ref, and Continuity does not ask it to open a pull request
  // against a base it has just observed to be absent.
  //
  // What it leaves is the state `C08` and `C09` already handle: a non-null
  // `remoteRefSha` with no pull request is `unsettledPublication`, so the Run
  // fails closed, the candidate is unreconciled, a fresh Run of the Case is
  // refused by name, and a continuation settles it once the base is there.
  if (existing.held === 'absent' && baseBranch?.sha === null) {
    return {
      result: {
        intent,
        act: { push, pullRequest: { attempted: false } },
        observed: withBase({ alreadyHeld: { branch: branch.held, pullRequest: existing.held } }),
      },
      settled: false,
      action:
        `Publish ${identity.ref} to ${identity.target.host}/${identity.target.container}: the ` +
        `branch is on the provider, ${identity.target.host} reported no ref at ` +
        `refs/heads/${identity.baseBranch}, so no pull request was opened.`,
    };
  }

  let pullRequestAct: PublicationResult['act']['pullRequest'] = { attempted: false };
  let observedPullRequest: PublicationResult['observed']['pullRequest'];
  if (existing.held === 'matching' && existing.pullRequest !== null) {
    observedPullRequest = {
      number: existing.pullRequest.number,
      url: existing.pullRequest.url,
      state: existing.pullRequest.state,
    };
  } else {
    const opened = await ports.publication.openPullRequest({
      target: identity.target,
      head: identity.branch,
      base: identity.baseBranch,
      title: text.title,
      body: text.body(baseBranch ?? null),
    });
    pullRequestAct = {
      attempted: true,
      method: 'POST',
      host: opened.host,
      status: opened.status,
      durationMs: opened.durationMs,
      ...(opened.detail === undefined ? {} : { detail: opened.detail }),
    };
    observedPullRequest = opened.pullRequest;
  }

  const settled = observedPullRequest !== null;
  const alreadyHeld = { branch: branch.held, pullRequest: existing.held };
  return {
    result: {
      intent,
      act: { push, pullRequest: pullRequestAct },
      observed: withBase({ pullRequest: observedPullRequest, alreadyHeld }),
    },
    settled,
    action: settled
      ? branch.held === 'matching' && existing.held === 'matching'
        ? `Publish ${identity.ref} to ${identity.target.host}/${identity.target.container}: the ` +
          'branch and the pull request were already there, so this Run observed them and ' +
          'changed nothing.'
        : branch.held === 'matching'
          ? `Publish ${identity.ref} to ${identity.target.host}/` +
            `${identity.target.container}: the branch was already there, so only the pull ` +
            `request against ${identity.baseBranch} was opened.`
          : `Publish ${identity.ref} to ${identity.target.host}/` +
            `${identity.target.container} and open a pull request against ${identity.baseBranch}.`
      : `Publish ${identity.ref} to ${identity.target.host}/${identity.target.container}: the ` +
        'branch is on the provider, and the pull request was not opened.',
  };
}
