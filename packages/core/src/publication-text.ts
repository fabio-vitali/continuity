import type { CheckResult, DelegationResult, Run } from '@continuity/contracts/runtime';

/**
 * Every word Continuity publishes, written here (ADR-0029 D-K).
 *
 * The pull request is the first product surface a third party reads that
 * Continuity itself wrote, so two rules govern this module and nothing else
 * does.
 *
 * **It is system-authored from the record.** Nothing a worker or a model wrote
 * appears in it. The Brief is system-input and never system-output (ADR-0025
 * D-B); worker stdout is Proof and is read by nothing. A test asserts the body
 * contains no bytes from the worker's output.
 *
 * **The wording guard is binding, and this is the hardest place it has ever
 * applied.** A stranger who might merge this reads it. It may never let them
 * believe a human reviewed the change, that anything is approved, shipped, or
 * safe, or that Continuity verified more than the declared Checks said. It is
 * deliberately **not opened as a draft**: a draft is a provider feature with
 * uneven availability, and the honesty belongs in the body, which is always
 * there.
 */

/** The reserved namespace a candidate lives in. Nothing else is ever pushed. */
export const CANDIDATE_REF_PREFIX = 'refs/heads/continuity/candidate/';

/** The branch a Run's candidate takes, computed from the Run id and nothing else. */
export function candidateBranch(runId: string): string {
  return `continuity/candidate/${runId}`;
}

/** The full ref. Unique per Run by construction, so no existing branch is reachable. */
export function candidateRef(runId: string): string {
  return `${CANDIDATE_REF_PREFIX}${runId}`;
}

export interface CandidateFacts {
  readonly run: Run;
  readonly caseTitle: string;
  readonly intendedOutcome: string;
  readonly delegation: DelegationResult;
  readonly checkResults: readonly CheckResult[];
  readonly baseBranch: string;
  readonly decisionId: string;
  readonly grantEntry: string;
}

/**
 * The candidate commit's message. It is written **when the diff is observed**,
 * before the declared Checks have run, so it names what is true at that moment
 * and nothing more — the Case, the Run, the Brief that was given, the worker
 * binding, and the revision the clone started from. What the Checks said belongs
 * to the pull request body, which is written afterwards.
 */
export function candidateCommitMessage(facts: {
  readonly runId: string;
  readonly caseId: string;
  readonly caseTitle: string;
  readonly delegation: DelegationResult;
}): string {
  const { delegation } = facts;
  return [
    `Candidate for ${facts.caseId}: ${facts.caseTitle}`,
    '',
    'Produced by a coding agent the consumer declared, in a standalone clone Continuity made',
    'and destroyed. Continuity did not write this change and did not decide what done means.',
    '',
    `Case:   ${facts.caseId}`,
    `Run:    ${facts.runId}`,
    `Brief:  ${delegation.brief.briefId}@${delegation.brief.version} (${delegation.brief.digest})`,
    `Worker: the reviewed bound command "${delegation.workerRef}"`,
    `Base:   ${delegation.workspace.baseRevision}`,
    '',
    'No human has reviewed this change.',
  ].join('\n');
}

/** The pull request's title: the Case's own title, and nothing composed. */
export function pullRequestTitle(caseTitle: string): string {
  return caseTitle;
}

/**
 * The pull request's body. Every line is derived from the record: the Case, the
 * Run, the Procedure and its digest, the Brief and its digest, the worker
 * binding, the source revision, the observed diff's shape, and each declared
 * Check that passed, by name.
 *
 * The honesty paragraph is not a footer to be trimmed. It is the reason this
 * body is allowed to exist at all.
 */
export function pullRequestBody(facts: CandidateFacts): string {
  const { run, delegation } = facts;
  const passed = facts.checkResults.filter((result) => result.status === 'passed');
  const revision = run.sourceRevision;
  const sourceRevision =
    revision === undefined
      ? 'not recorded'
      : 'untracked' in revision
        ? 'not a git repository'
        : `${revision.head}${revision.dirty ? ' (working tree was dirty)' : ''}`;

  return [
    `**Case ${run.caseId} — ${facts.caseTitle}**`,
    '',
    facts.intendedOutcome,
    '',
    '## What produced this',
    '',
    'A coding agent the consumer declared did this work in a standalone clone Continuity made',
    'and destroyed. Continuity did not write the change, did not choose the agent, and did not',
    'author the definition of done. The runner — never the agent — pushed this branch and opened',
    'this pull request, under a Decision a person recorded **before** the run, which said in',
    'these words that it may publish a candidate branch and open a pull request, and may not',
    'merge.',
    '',
    `- Run: \`${run.runId}\` (attempt ${run.attempt})`,
    `- Procedure: \`${run.procedureId}@${run.procedureVersion}\` — \`${run.procedureDigest}\``,
    `- Brief: \`${delegation.brief.briefId}@${delegation.brief.version}\` — ` +
      `\`${delegation.brief.digest}\``,
    `- Worker: the reviewed bound command \`${delegation.workerRef}\``,
    `- Source revision the run targeted: \`${sourceRevision}\``,
    `- Base branch: \`${facts.baseBranch}\``,
    `- Authorising Decision: \`${facts.decisionId}\`, scope entry \`${facts.grantEntry}\``,
    '',
    '## What changed, as Continuity observed it',
    '',
    `${delegation.diff.filesChanged} ${delegation.diff.filesChanged === 1 ? 'file' : 'files'}, ` +
      `+${delegation.diff.insertions} −${delegation.diff.deletions}. The worker was never asked ` +
      'what it changed; this is the runner’s own reading of the clone.',
    '',
    ...(delegation.diff.changedPaths.length === 0
      ? []
      : [
          ...delegation.diff.changedPaths.map((path) => `- \`${path}\``),
          ...(delegation.diff.pathsTruncated ? ['- …and more (the list is bounded)'] : []),
          '',
        ]),
    '## What was checked',
    '',
    ...(passed.length === 0
      ? ['No declared Check produced a passing result.']
      : passed.map(
          (result) =>
            `- \`${result.checkId}@${result.version}\` — ${result.name}: ${result.detail}`,
        )),
    '',
    'These are the Checks the Case declared, run by the runner against the tree this branch',
    'carries. They are the whole of what was verified.',
    '',
    '## What this is not',
    '',
    '- **No human has reviewed this change.** A person wrote what done means and authorised the',
    '  run; nobody read the diff.',
    '- The agent ran under **workspace isolation, not a security boundary**: it ran as the',
    '  repository owner’s OS user, and nothing confined it.',
    '- Continuity did not decide what done means, and never will.',
    '- Continuity cannot merge this, close it, comment on it, or delete this branch. Whether it',
    '  lands is yours to decide.',
  ].join('\n');
}
