import type {
  CheckResult,
  DelegationResult,
  PublicationBaseBranch,
  Run,
} from '@continuity/contracts/runtime';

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
 *
 * From increment 28 it also holds **one sentence four surfaces say** — the
 * pull-request body, the publish rows, Studio, and the CLI run explanation
 * (ADR-0036 D-F). It lives here because it is the same kind of thing as the
 * body: system-authored from the record, in the product's own voice, and never
 * composed from anything a worker wrote. Four surfaces quoting one function is
 * what keeps them from drifting into four slightly different claims.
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
  /**
   * What each Check's own definition says it does **not** read, keyed by
   * `<check-id>@<version>` (ADR-0036 D-G). Sourced from the definition, quoted
   * whole, never composed here; a Check whose definition carries none
   * contributes none.
   */
  readonly checkLimits: ReadonlyMap<string, string>;
  readonly baseBranch: string;
  /** How much of what a reader is being shown was verified (ADR-0036 D-B). */
  readonly base: CandidateBaseFacts;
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

/** What a candidate was built on, and what the base branch held when it was pushed. */
export interface CandidateBaseFacts {
  readonly host: string;
  readonly container: string;
  /** The branch the candidate was opened against, resolved from the consumer's own HEAD. */
  readonly baseBranch: string;
  /** `B`: the revision the clone was made from, and the candidate commit's only parent. */
  readonly baseRevision: string;
  /** What was observed at the moment of publishing, or `null` on a record written before it. */
  readonly observed: PublicationBaseBranch | null;
}

/** A revision in prose. The record keeps the whole sha; a sentence does not need it. */
function short(sha: string): string {
  return sha.slice(0, 12);
}

/**
 * The limit, said in every state, because it is the mistake this increment's own
 * design session made and had caught for free.
 *
 * A pull request **pins its own comparison point** when it is opened and renders
 * against that; advancing the base branch afterwards changed what a live
 * comparison reported and did **not** change what the pull request showed.
 * Modelling somebody else's rendering rules and calling the model a fact is
 * exactly the over-claim this product exists to refuse (wording rule 17).
 */
const PROVIDER_RENDERS_ITS_OWN_PAGE =
  'How your provider displays this is its own business, and it may show more than this.';

/**
 * **How much of what a person is being asked to review was actually verified**,
 * derived from the record and stored nowhere (ADR-0036 D-B, D-D).
 *
 * It answers one question and stops: is the candidate built on a revision the
 * base branch already held? It says nothing about staleness, mergeability, or
 * whether the change still applies — that is wording rule 3's territory and it
 * stays there — and nothing about what a provider's page will list.
 *
 * Where the relationship could not be determined it says so and names the one
 * read-only command a person can run, rather than a number it guessed.
 */
export function baseBranchRelationLines(facts: CandidateBaseFacts): readonly string[] {
  const where = `${facts.host}/${facts.container}`;
  const built = `The candidate is built on ${short(facts.baseRevision)}, and it is the only commit`;
  const observed = facts.observed;

  if (observed === null) {
    return [
      `${built} on this branch that revision does not already have.`,
      `Continuity did not observe what ${where} held at ${facts.baseBranch} when this was pushed,`,
      'so it cannot say how much of what you are being asked to review a Check judged.',
      PROVIDER_RENDERS_ITS_OWN_PAGE,
    ];
  }

  if (observed.sha === null) {
    return [
      `${built} on this branch that revision does not already have.`,
      `${where} reported no ref at ${facts.baseBranch} when the candidate was pushed, so how much`,
      'of this repository travels with the candidate could not be determined. No number is guessed.',
      PROVIDER_RENDERS_ITS_OWN_PAGE,
    ];
  }

  const reported =
    `${where} reported ${short(observed.sha)} at ${facts.baseBranch} when the candidate was ` +
    'pushed,';

  if (observed.containsBaseRevision === true) {
    return [
      `${built} on this branch that revision does not already have.`,
      `${reported} and that revision already contains it: nothing else from this repository`,
      'travels with the candidate, and this branch carries exactly one commit — the delegated',
      'change, and the Checks the Case declared are what was run against it.',
      PROVIDER_RENDERS_ITS_OWN_PAGE,
    ];
  }

  if (observed.containsBaseRevision === false && observed.commitsNotOnBaseBranch !== null) {
    const carried = observed.commitsNotOnBaseBranch;
    // One is the ordinary case, so it gets its own words rather than the plural
    // ones with a number in front. Found on the first real act, whose readout
    // said "1 commit … travels with the candidate, and no Check here judged any
    // of them" — a sentence about one thing, written for several.
    const counted =
      carried === 1
        ? '1 commit already in this repository travels'
        : `${carried} commits already in this repository travel`;
    const judged =
      carried === 1
        ? 'no Check here judged it. Counting it is not verifying it.'
        : 'no Check here judged any of them. Counting them is not verifying them.';
    return [
      `${built} on this branch that revision does not already have.`,
      `${reported} and that revision does not contain it: ${counted} with the candidate, and`,
      judged,
      'Pushing your own base branch before you start a Run is what avoids this; it does not change',
      'a pull request that is already open.',
      PROVIDER_RENDERS_ITS_OWN_PAGE,
    ];
  }

  return [
    `${built} on this branch that revision does not already have.`,
    `${reported} and this repository does not hold that revision, so how much travels with the`,
    'candidate could not be determined. No number is guessed:',
    `\`git rev-list --count ${observed.sha}..${facts.baseRevision}\` in this repository answers it`,
    'once you have fetched that revision.',
    PROVIDER_RENDERS_ITS_OWN_PAGE,
  ];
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
      `+${delegation.diff.insertions} −${delegation.diff.deletions}. That is the runner’s own ` +
      'reading of **Continuity’s own clone**, measured against the revision that clone was made ' +
      `from (\`${facts.base.baseRevision}\`). The worker was never asked what it changed.`,
    '',
    ...(delegation.diff.changedPaths.length === 0
      ? []
      : [
          ...delegation.diff.changedPaths.map((path) => `- \`${path}\``),
          ...(delegation.diff.pathsTruncated ? ['- …and more (the list is bounded)'] : []),
          '',
        ]),
    // How much of what a person is being asked to review was verified, and the
    // limit beside it: a provider pins its own comparison point and renders on
    // its own rules (ADR-0036 D-B, D-G). This is the only surface that reaches
    // the person actually being asked to review.
    ...baseBranchRelationLines(facts.base),
    '',
    '## What was checked',
    '',
    ...(passed.length === 0
      ? ['No declared Check produced a passing result.']
      : passed.flatMap((result) => {
          const limit = facts.checkLimits.get(`${result.checkId}@${result.version}`);
          return [
            `- \`${result.checkId}@${result.version}\` — ${result.name}: ${result.detail}`,
            ...(limit === undefined ? [] : [`  - What it does not read: ${limit}`]),
          ];
        })),
    '',
    'These are the Checks the Case declared, run by the runner against the tree this branch',
    'carries. They are the whole of what was verified, and each one’s own limits are quoted',
    'above from its own definition rather than summarised here.',
    '',
    '## What this is not',
    '',
    '- **No human has reviewed this change.** A person wrote what done means and authorised the',
    '  run; nobody read the diff.',
    '- **This branch carries exactly one commit** that the revision above does not: the one the',
    '  observed change is in, built on that revision and on nothing else. Whatever the worker did',
    '  to the clone’s own history stayed in the clone.',
    '- The clone carries the **committed content** of that revision and nothing else. A file the',
    '  repository does not track, and one it ignores, could not reach it — so a working tree that',
    '  was dirty when the run started did not travel here.',
    '- The agent ran under **workspace isolation, not a security boundary**: it ran as the',
    '  repository owner’s OS user, and nothing confined it.',
    '- Continuity did not decide what done means, and never will.',
    '- Continuity cannot merge this, close it, comment on it, or delete this branch. Whether it',
    '  lands is yours to decide.',
  ].join('\n');
}
