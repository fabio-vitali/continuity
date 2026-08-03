import type {
  RunExplanationDelegationDetails,
  RunExplanationPublishDetails,
  RunExplanationStepDetails,
} from '@continuity/contracts/runtime';

/**
 * **The sentences a typed explanation renders to** (ADR-0050 D-D, D-E).
 *
 * Until 2026-07-31 these words were composed inside `explainRun`, which is a
 * **query**: it produced facts and prose in one pass, and the prose was the only
 * place some of the facts existed. So a surface that wanted a fact took the
 * prose apart again by its labels, and a label nobody had declared became the
 * contract between two modules.
 *
 * This module is the other half of undoing that. The query produces facts; this
 * turns facts into words; a surface picks one or the other and never both.
 * Nothing here reads a record, a port, a file or a projection — every function
 * is a pure function of a `details` variant, which is what lets the CLI, the
 * Studio page and a test all render the same facts identically.
 *
 * **The set is closed.** {@link renderStepDetails} dispatches over every variant
 * with a `never` arm, so a sixth executor kind stops this compiling rather than
 * silently rendering nothing — the same property `unhandledExecutor` gives the
 * execution side (ADR-0045 D-F), applied to what execution says afterwards.
 *
 * The one thing it must never become is a second product model. Everything here
 * is derived from a fact on the record; nothing is inferred, softened, or
 * summarised into a claim the record does not make.
 */

/** A step detail no renderer claims. Takes `never`: a sixth variant fails to compile. */
function unrenderedDetails(details: never): string[] {
  const kind = (details as { kind?: unknown }).kind;
  return [
    `A step recorded details of kind "${String(kind)}", which no renderer claims. The set is ` +
      'closed and this is unreachable.',
  ];
}

/**
 * What the runner observed of a delegated worker, in the product's own words.
 *
 * Every line is an **observation**, and each one says so where a reader might
 * otherwise take it for a verdict: an exit code decided nothing, the diff is the
 * runner's own reading and never the worker's account of itself, and the clone
 * was workspace isolation and not a security boundary (wording rule 8, which is
 * why the isolation sentence is never compressed).
 */
export function renderDelegationDetails(
  details: RunExplanationDelegationDetails,
): readonly string[] {
  return [
    `worker "${details.workerRef}" against Brief ${details.brief.briefId}@` +
      `${details.brief.version} (${details.brief.digest}); exited ` +
      `${details.exitCode ?? 'without an exit code'}` +
      `${details.timedOut ? ', timed out' : ''} — an observation, which decided nothing.`,
    `workspace: standalone clone of ${details.workspace.baseRevision}, ` +
      'workspace isolation and not a security boundary.',
    `runner-observed diff: ${details.diff.filesChanged} file(s), ` +
      `+${details.diff.insertions} -${details.diff.deletions}` +
      `${details.diff.pathsTruncated ? ' (paths bounded)' : ''}.`,
    `boundary (runner-observed, ${details.boundary.excludes} excluded): the consumer ` +
      `repository was ${details.boundary.unchanged ? 'unchanged' : 'CHANGED'} while the ` +
      'worker ran.',
    details.patchRetained
      ? 'the observed diff is retained, and is shown below.'
      : 'the observed diff is no longer retained here, which is a fact about this machine and ' +
        'not about what was observed.',
    // The candidate's identity, in the recorded register (ADR-0057 D-D): the
    // record's own name for the tree this delegation left, on the screen at
    // last. A fact and never an offer — what a continuation may do with it is
    // decided by `resume-plan.ts` alone (ADR-0050 D-H), and this sentence
    // neither invites nor promises one.
    ...(details.candidate === undefined
      ? []
      : [
          `recorded candidate: commit ${details.candidate.commit} under ` +
            `${details.candidate.ref}, durable as artifact ${details.candidate.artifactDigest} ` +
            `(origin Run ${details.candidate.originRunId}).`,
        ]),
    // **What was asked for, and the sentence that keeps it honest** (ADR-0058
    // D-I, wording rule 19). The tier and the effort are in the recorded
    // register: they are what a human accepted on the binding and what the
    // runner put in the worker's environment. Nothing here says the worker used
    // them, and nothing labels them "reported" — nothing reported anything. The
    // catalog entry's own label never appears: it describes a live call billed
    // to an API account, and a delegated worker makes no such call.
    ...(details.workerModel === undefined
      ? []
      : [
          `requested worker model: ${details.workerModel.catalogId} at ` +
            `${details.workerModel.effort} effort, supplied as ` +
            `${details.workerModel.wireModelId}. Requested, not verified: Continuity is not the ` +
            'caller of that model and nothing here says what the worker ran on.',
        ]),
  ];
}

/**
 * A published candidate's three facts, as three rows (wording rule 6).
 *
 * The order is the order they happened in and is never re-ordered: what was
 * **authorized**, what was **attempted**, and what the provider **answered**. It
 * returns three strings and always three, so a renderer cannot lose one by
 * forgetting it, and the last of them is the only one that is an observation.
 *
 * `already_held` is rendered where it belongs — inside the act, saying why a
 * half was not attempted. A push that did not happen because the provider
 * already held this candidate is not a failure, and a reader who is not told
 * that will read it as one (ADR-0047 D-D).
 */
export function renderPublicationRows(details: RunExplanationPublishDetails): {
  readonly intent: string;
  readonly act: string;
  readonly observed: string;
} {
  const { intent, act, observed } = details;
  const held = observed.alreadyHeld;

  const pushRow = act.push.attempted
    ? `push ${act.push.reportedSuccess ? 'reported success' : 'reported failure'}` +
      `${act.push.refspec ? ` (${act.push.refspec})` : ''}` +
      `${act.push.detail ? ` — ${act.push.detail}` : ''}`
    : held?.branch === 'matching'
      ? 'push not attempted — the provider already held this candidate at this ref'
      : held?.branch === 'conflicting'
        ? 'push not attempted — the ref is there carrying a different commit, and nothing was forced'
        : 'push not attempted';

  const pullRequestRow = act.pullRequest.attempted
    ? `POST → ${act.pullRequest.status ?? 'no status'}` +
      `${act.pullRequest.detail ? ` — ${act.pullRequest.detail}` : ''}`
    : held?.pullRequest === 'matching'
      ? 'not attempted — one is already open for this head against this base'
      : held?.pullRequest === 'conflicting'
        ? 'not attempted — one exists for this head against a different base, and nothing was retargeted'
        : 'not attempted';

  return {
    intent:
      `${intent.ref} at ${intent.host}/${intent.container}, base ${intent.baseBranch}, from ` +
      `commit ${intent.commit} of the diff ${intent.diffDigest}, under Decision ` +
      `${intent.decisionId} (${intent.grant}).`,
    act: `${pushRow}; pull request ${pullRequestRow}.`,
    observed:
      `the remote reports ${observed.remoteRefSha ?? 'no such ref'}; ` +
      `${
        observed.pullRequest
          ? `pull request #${observed.pullRequest.number} (${observed.pullRequest.state}) at ` +
            `${observed.pullRequest.url}`
          : 'no pull request'
      }; ` +
      `${intent.baseBranch} held ${
        observed.baseBranch === undefined
          ? 'nothing this record observed'
          : (observed.baseBranch.sha ?? 'no such ref')
      } when the candidate was pushed.`,
  };
}

/**
 * Any step's details as lines, for a surface that renders them all the same way.
 *
 * Exhaustive by construction: the `default` arm takes `never`.
 */
export function renderStepDetails(details: RunExplanationStepDetails): readonly string[] {
  switch (details.kind) {
    case 'command':
      return [
        `exited ${details.exitCode ?? 'without an exit code'}` +
          `${details.timedOut ? ' after exceeding its reviewed timeout' : ''}` +
          `${details.workspace === 'delegated-workspace' ? ', in the delegated workspace' : ''}.`,
        details.outputRetained
          ? 'Its output is retained and shown below, bounded and redacted.'
          : 'Its output is no longer retained here, which is a fact about this machine and not ' +
            'about the recorded result.',
      ];
    case 'delegation':
      return renderDelegationDetails(details);
    case 'inference':
      return [
        `answered under the declared shape "${details.answerRef}".`,
        details.answerRetained
          ? 'The answer is retained and shown below.'
          : 'The answer is no longer retained here. What it was checked against is the Check ' +
            'result, which stands unchanged.',
      ];
    case 'check':
      return [`recorded Check result ${details.resultId}.`];
    case 'publish': {
      const rows = renderPublicationRows(details);
      return [`intent: ${rows.intent}`, `act: ${rows.act}`, `observed: ${rows.observed}`];
    }
    default:
      return unrenderedDetails(details);
  }
}
