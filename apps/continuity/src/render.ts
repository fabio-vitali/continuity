import type { PresentationVerbosity } from '@continuity/contracts/runtime';
import type {
  InferenceBriefResult,
  ListedCase,
  ListedRun,
  ListedSignal,
  PolledIssue,
  PollTrackerResult,
  StartRunResult,
} from '@continuity/core';
import {
  baseBranchRelationLines,
  describeBoundChanges,
  profileRegisterLines,
  publishGrantSentence,
  type ProfileDiffRegisterView,
} from '@continuity/core';
import { RECORDED_MODEL_ID } from '@continuity/runtime';

/**
 * Rendering, and nothing else.
 *
 * Verbosity never reaches the application layer: it is an argument to this
 * module alone. That is the strongest available form of "presentation verbosity
 * never changes execution, capture, or required truth" — not a rule the code
 * follows, but a shape that leaves it nowhere to be broken.
 */

const ORDER: readonly PresentationVerbosity[] = ['quiet', 'normal', 'detailed', 'diagnostic'];

export function atLeast(actual: PresentationVerbosity, minimum: PresentationVerbosity): boolean {
  return ORDER.indexOf(actual) >= ORDER.indexOf(minimum);
}

/** Loopback, in the forms the publication adapter admits. */
const LOOPBACK_HOST = /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/;

/**
 * Where a human opens the candidate themselves when the pull request did not
 * (ADR-0029 D-I). The scheme follows the host so the link is real in both the
 * cases this product can meet: the provider, and a fixture on loopback.
 */
function compareUrl(host: string, container: string, base: string, branch: string): string {
  const scheme = LOOPBACK_HOST.test(host) ? 'http' : 'https';
  return `${scheme}://${host}/${container}/compare/${base}...${branch}?expand=1`;
}

/**
 * The revision the clone was made from, read off the delegation step this Run
 * already recorded (ADR-0036 D-B). It is `B`, the candidate commit's own parent
 * — never the Run's `source_revision`, which is a reading taken at a different
 * moment.
 */
function baseRevisionIn(result: StartRunResult): string | null {
  for (const step of result.steps) {
    if (step.delegationResult) return step.delegationResult.workspace.baseRevision;
  }
  return null;
}

export function table(rows: readonly (readonly string[])[]): string {
  const columns = Math.max(0, ...rows.map((row) => row.length));
  if (columns === 0) return '';
  const widths = Array.from({ length: columns }, (_, column) =>
    Math.max(...rows.map((row) => (row[column] ?? '').length)),
  );
  return rows
    .map((row) =>
      row
        .map((cell, column) => cell.padEnd(widths[column] ?? 0))
        .join('  ')
        .trimEnd(),
    )
    .join('\n');
}

/**
 * The brief an external coding agent reads before answering a step. Every
 * honesty label the product owes appears here: the request is advisory, the
 * answer shape is closed, and the grounding Check is what stands behind it.
 */
export function renderInferenceBrief(brief: InferenceBriefResult): string {
  const lines: string[] = [
    `Agent brief — Case ${brief.caseId}: ${brief.caseTitle}`,
    `Intended outcome: ${brief.intendedOutcome}`,
    `Procedure: ${brief.procedureId}@${brief.procedureVersion}`,
    brief.procedureProvenance === 'project'
      ? `  Consumer-owned, accepted by a human on ${brief.procedureAcceptedAt ?? 'an unknown date'}` +
        ' and pinned to the bytes they read.'
      : '  Product-shipped: it came with this version of Continuity.',
  ];
  for (const step of brief.steps) {
    lines.push(
      '',
      `Step "${step.stepId}" — ${step.title}`,
      '  Objective (answer exactly this, from the evidence):',
      `    ${step.objective}`,
      `  Answered by: ${step.answeredBy.catalogId} (channel: ${step.answeredBy.channel})`,
      `    ${step.answeredBy.label}`,
    );
    if (step.requested) {
      lines.push(
        `  Requested: ${step.requested.catalogId} @ ${step.requested.effort} — advisory. You`,
        '    may honor it; nothing enforces it, and nothing verifies what you ran.',
      );
    }
    lines.push(
      '  Evidence the Run will compose:',
      "    - the Case's intended outcome, quoted above;",
      '    - the assertion descriptions published by the declared test command:',
      `        ${brief.testCommand.join(' ')}`,
      '      Run it yourself and read the TAP report. Only assertion descriptions are',
      "      compared; the report's diagnostic blocks and the project's sources are",
      '      excluded.',
      '  Answer shape (closed): {"cited_assertions": [at most 5 strings]}',
      '    Every string must appear verbatim as an assertion description in that',
      '    report, or the grounding Check fails the Run. An empty selection is a',
      '    valid, blocking answer.',
      '  Submit with:',
      `    continuity agent submit --case ${brief.caseId} \\`,
      `      --procedure ${brief.procedureId}@${brief.procedureVersion} \\`,
      '      --reported-model <the model you actually ran> \\',
      '      --cite "<assertion description>" [--cite "…"]',
    );
  }
  lines.push(
    '',
    'Then start the Run, which replays the submission synchronously and checks it:',
    `  continuity run start --case ${brief.caseId} --procedure ` +
      `${brief.procedureId}@${brief.procedureVersion}`,
  );
  return lines.join('\n');
}

/**
 * What a poll says (ADR-0028 D-J), in order: the host reached and the container
 * read, with the credential sentence; what the one bounded page held; each
 * observed issue, labelled; the deterministic correlation; and the closing
 * sentence that nothing was opened, accepted, or authorized.
 *
 * **What it may never say.** Not "the issue is tracked", not "the Case is
 * linked", not "this is now scope", not "verified". An external mutable field
 * is never presented as accepted scope (R6 §11.9), so a title is **observed**
 * and a number is labelled **mutable**, wherever either appears.
 */
export function renderPoll(result: PollTrackerResult): string {
  const lines: string[] = [
    `Read ${result.container} at ${result.host}.`,
    '  The credential came from the environment at the moment of use. It is in no record,',
    '  and Continuity stores none of it.',
    '',
    pageLine(result),
    result.morePagesExist
      ? '  There may be more: this command reads one bounded page and does not follow another.'
      : '  That is every open issue the provider reported.',
  ];

  if (result.issues.length === 0) {
    lines.push(
      '',
      'No open issues. That is a complete observation of nothing, not a failure —',
      'the read succeeded and there was nothing to record.',
    );
  }

  for (const issue of result.issues) {
    lines.push(
      '',
      `#${issue.displayKey} (the issue number, which the tracker may change) — ${issue.itemId}`,
      `  observed title: ${issue.observedTitle}`,
      `  ${issue.url}`,
    );
    lines.push(
      issue.outcome === 'recorded'
        ? `  Recorded as Signal ${issue.signalId}.`
        : `  The same ask, already recorded as ${issue.signalId}; nothing was added.` +
            (issue.contentChanged === undefined
              ? ''
              : issue.contentChanged
                ? '\n    Its content has changed since it was recorded. What changed is not shown:' +
                  '\n    the tracker owns the current text, and the record keeps the ask as first' +
                  '\n    observed.'
                : '\n    Its content is unchanged since it was recorded.'),
    );
    lines.push(...correlationLines(issue));
  }

  lines.push(
    '',
    'Nothing was opened, accepted, or authorized. A Signal is an ask, and it carries no',
    'authority: what a Case means by done, and whether any work is authorized, stay a',
    "person's to say.",
  );
  return lines.join('\n');
}

/**
 * What the one bounded page held, said about what was actually on it.
 *
 * The real poll of an empty tracker produced "0 items, of which 0 are issues
 * and 0 are pull requests, skipped — a pull request is not an ask", which is
 * true and about nothing (ADR-0028 D-M). A readout earns its place by saying
 * what happened, so the pull-request clause appears only when the provider
 * actually returned one.
 */
function pageLine(result: PollTrackerResult): string {
  if (result.itemsRead === 0) return 'One page: nothing at all.';
  const items = `${result.itemsRead} ${result.itemsRead === 1 ? 'item' : 'items'}`;
  const issues = `${result.issues.length} ${result.issues.length === 1 ? 'is an issue' : 'are issues'}`;
  if (result.pullRequestsSkipped === 0) {
    return result.itemsRead === 1
      ? 'One page: 1 item, and it is an issue.'
      : `One page: ${items}, and all of them are issues.`;
  }
  const pulls =
    result.pullRequestsSkipped === 1
      ? '1 is a pull request'
      : `${result.pullRequestsSkipped} are pull requests`;
  return `One page: ${items}, of which ${issues} and ${pulls}, skipped — a pull request is not an ask.`;
}

function correlationLines(issue: PolledIssue): string[] {
  const correlation = issue.correlation;
  if (correlation.kind === 'one-case') {
    return [
      `  Case ${correlation.caseId} cites it — ${correlation.acceptance}, ` +
        `${correlation.lifecycle}: ${correlation.title}`,
      '  Nothing is proposed for it.',
    ];
  }
  if (correlation.kind === 'many-cases') {
    return [
      `  ${correlation.caseIds.length} Cases cite it: ${correlation.caseIds.join(', ')}.`,
      '  Nothing is proposed: which one you mean is yours to say, and Continuity will not',
      '  pick for you.',
    ];
  }
  return [
    '  No Case cites it yet. If you want one, you write what done means:',
    `    ${correlation.openCommand}`,
    '  Continuity does not author a definition of done. An issue supplies an ask; the',
    '  completion conditions are yours, and inventing Checks from prose is the one thing',
    '  this product exists to refuse.',
    ...(correlation.candidateProposals.length === 0
      ? []
      : [
          '  Reviewed proposals this project already carries, if one of them is what you mean:',
          ...correlation.candidateProposals.map((path) => `    ${path}`),
        ]),
  ];
}

export function renderSignals(
  signals: readonly ListedSignal[],
  verbosity: PresentationVerbosity,
): string {
  if (signals.length === 0) return 'No Signals have been accepted.';
  const header = ['SIGNAL', 'TYPE', 'RECEIVED', 'SUMMARY'];
  const rows = signals.map((signal) => [
    signal.signalId,
    signal.type,
    signal.receivedAt,
    signal.summary,
  ]);
  const body = table(atLeast(verbosity, 'normal') ? [header, ...rows] : rows);
  return atLeast(verbosity, 'detailed')
    ? `${body}\n\nFingerprints:\n${signals.map((signal) => `  ${signal.signalId}  ${signal.fingerprint}`).join('\n')}`
    : body;
}

export function renderCases(
  cases: readonly ListedCase[],
  verbosity: PresentationVerbosity,
): string {
  if (cases.length === 0) return 'No Cases have been opened.';
  // Two facts, two columns. Fusing them back into one word for the sake of a
  // narrower table is exactly what C2 undid (ADR-0024 D-C).
  const header = ['CASE', 'ACCEPTANCE', 'LIFECYCLE', 'RUNS', 'TITLE'];
  const rows = cases.map((entry) => [
    entry.caseId,
    entry.acceptance,
    entry.lifecycle,
    String(entry.runIds.length),
    entry.title,
  ]);
  return table(atLeast(verbosity, 'normal') ? [header, ...rows] : rows);
}

export function renderRuns(runs: readonly ListedRun[], verbosity: PresentationVerbosity): string {
  if (runs.length === 0) return 'No Runs have started.';
  const header = ['RUN', 'CASE', 'ATTEMPT', 'EXECUTION', 'VERIFICATION', 'PROCEDURE'];
  const rows = runs.map((run) => [
    run.runId,
    run.caseId,
    String(run.attempt),
    run.execution,
    run.verification,
    run.procedure,
  ]);
  return table(atLeast(verbosity, 'normal') ? [header, ...rows] : rows);
}

export function renderRunOutcome(result: StartRunResult, verbosity: PresentationVerbosity): string {
  const lines: string[] = [];
  if (atLeast(verbosity, 'normal')) {
    lines.push(`Run ${result.run.runId} — attempt ${result.run.attempt}`);
    lines.push(
      `Procedure ${result.run.procedureId}@${result.run.procedureVersion} ` +
        `(${result.procedureProvenance === 'project' ? 'consumer-owned, accepted here' : 'product-shipped'})`,
    );
  }

  // A continuation says what it carried and what it re-ran, in the two numbers
  // that matter, and it never lets itself read as the Run it continues (wording
  // rule 15). It is stated before the steps, because a reader who takes only the
  // first lines of this readout must still know which Run they are looking at.
  if (result.run.resumesRunId !== undefined && atLeast(verbosity, 'normal')) {
    const replayed = result.steps.filter((step) => step.replayedFrom !== undefined).length;
    const reRun = result.steps.length - replayed;
    lines.push(
      `  It continues Run ${result.run.resumesRunId}, which was interrupted. This is a NEW Run:`,
      '    the interrupted one stays in the ledger exactly as it is, and this one is its own',
      '    attempt with its own record.',
      `  ${replayed} ${replayed === 1 ? 'step was' : 'steps were'} replayed from that record; ` +
        `${reRun} ${reRun === 1 ? 'was' : 'were'} run here.`,
      '    Every command was re-run and every Check was re-evaluated. No verification is ever',
      '      carried across a continuation: what this Run says the Checks said, it saw itself.',
    );
  }

  // An agent step is named at every verbosity above `quiet`, because "which
  // model answered, and was one called at all" is not a detail a reader should
  // have to ask for.
  for (const step of result.steps) {
    if (!step.execution) continue;
    // A replayed step is rendered as replayed, naming the Run and the position
    // it came from — never as an answer this Run obtained (wording rule 15).
    if (step.replayedFrom) {
      lines.push(
        `  Step ${step.stepId} carried the answer Run ${step.replayedFrom.runId} recorded at ` +
          `step ${step.replayedFrom.stepIndex}.`,
        `    No model was invoked here. The recorded execution — ${step.execution.modelId} at ` +
          `${step.execution.effort} effort — is that Run's, carried verbatim, because it is what`,
        '      actually happened.',
        '    The carried answer is not carried verification: it was checked against the report',
        '      this Run produced, by a Check this Run ran.',
      );
      continue;
    }
    lines.push(
      `  Step ${step.stepId} was answered by ${step.execution.modelId} ` +
        `at ${step.execution.effort} effort, chosen by the versioned Procedure.`,
    );
    if (step.execution.modelId === RECORDED_MODEL_ID) {
      lines.push(
        '    No model was invoked. The answer was replayed from the committed file ' +
          '.continuity/recorded-answers.json, which a human wrote.',
      );
    }
    if (atLeast(verbosity, 'detailed')) {
      const context = step.execution.composedContext;
      lines.push(
        `    it was given ${context.included
          .map((slice) => `${slice.label.toLowerCase()} (${slice.bytes} bytes)`)
          .join(' and ')}, about ${context.estTokens} tokens by estimate`,
        '      — the estimate covers these slices only; a provider counts the whole',
        '        message it receives and reports more',
      );
      for (const excluded of context.excluded) {
        lines.push(`    it was not given ${excluded.label.toLowerCase()}: ${excluded.reason}`);
      }
    }
  }

  // A delegation step is named at every verbosity above `quiet`: what ran, what
  // it was told, what it changed, and what the product does and does not claim
  // about it are not details a reader should have to ask for (ADR-0025 D-L).
  for (const step of result.steps) {
    const delegation = step.delegationResult;
    if (!delegation) continue;
    lines.push(
      `  Step ${step.stepId} delegated to the reviewed bound command "${delegation.workerRef}", ` +
        `against Brief ${delegation.brief.briefId}@${delegation.brief.version}.`,
      '    It ran in a standalone clone Continuity made and destroyed — workspace isolation,',
      '      not a security boundary: the worker ran under your own OS user and nothing',
      '      confined it.',
      `    It exited ${delegation.exitCode ?? 'without an exit code'}` +
        `${delegation.timedOut ? ' after exceeding its reviewed timeout' : ''}. ` +
        'That is an observation and decided nothing.',
      `    Continuity observed the change itself: ${delegation.diff.filesChanged} ` +
        `${delegation.diff.filesChanged === 1 ? 'file' : 'files'}, ` +
        `+${delegation.diff.insertions} −${delegation.diff.deletions}` +
        `${delegation.diff.changedPaths.length > 0 ? ` (${delegation.diff.changedPaths.join(', ')})` : ''}. ` +
        'The worker was never asked what it changed.',
      delegation.boundary.unchanged
        ? '    Your own repository was unchanged while it ran: same HEAD, same working tree' +
            '\n      (.continuity/ excluded — the Run writes its own record there).'
        : '    YOUR OWN REPOSITORY CHANGED WHILE IT RAN — the Run was failed on that observation.',
    );
    if (atLeast(verbosity, 'detailed')) {
      lines.push(
        `    the observed diff is Proof: ${delegation.diff.patch.digest}` +
          `${delegation.diff.patch.truncated ? ' (bounded)' : ''}`,
        '    nothing was applied, pushed, or merged: a delegated run produces a verified',
        '      observation, not a delivered change.',
      );
    }
  }
  // A publish step is named at every verbosity above `quiet`, and when a half of
  // it did not land it is the loudest thing this readout says (ADR-0029 D-I).
  // Three facts, in order: what was authorized, what was attempted, and what the
  // provider **answered** — never what git's exit code claimed.
  for (const step of result.steps) {
    if (step.executor !== 'publish') continue;
    const facts = step.publicationResult;
    if (!facts) {
      lines.push(`  Step ${step.stepId} published nothing. ${step.action}`);
      continue;
    }
    const branch = facts.intent.ref.replace(/^refs\/heads\//, '');
    const where = `${facts.intent.host}/${facts.intent.container}`;
    lines.push(
      `  Step ${step.stepId} acted on the permission this Case's Decision recorded before the Run:`,
      `    ${publishGrantSentence(facts.intent.host, facts.intent.container)}`,
      `    Decision ${facts.intent.decisionId}, scope entry ${facts.intent.grant}. It authorises`,
      // Observed, not attempted: a push the provider never confirmed consumed
      // nothing, so the permission is still there (ADR-0030 D-H).
      facts.observed.remoteRefSha === null
        ? '      ONE published candidate, and nothing was published, so it still stands.'
        : '      ONE published candidate, and this Run used it. Publishing again needs a new' +
            '\n      `continuity case accept <case-id> --reason <code> --may-publish`.',
    );
    if (facts.observed.remoteRefSha === null) {
      lines.push(
        `    NOTHING WAS PUBLISHED. The push of ${facts.intent.ref} to ${where} did not land` +
          `${facts.act.push.detail ? `: ${facts.act.push.detail}` : '.'}`,
        '      The remote reports no such ref. A push exiting 0 is a claim; the read-back is the',
        '        observation, and it is what this says. Nothing was retried.',
      );
    } else {
      lines.push(
        `    Pushed ${facts.intent.ref} to ${where}, from the commit made when the diff was`,
        `      observed (${facts.intent.commit}) — so what is on the provider is the tree the`,
        `      declared Checks read (${facts.intent.diffDigest}).`,
        `    The remote reports ${facts.observed.remoteRefSha} at that ref, read back rather than`,
        '      inferred.',
      );
      if (facts.observed.pullRequest) {
        lines.push(
          `    Opened pull request #${facts.observed.pullRequest.number} against ` +
            `${facts.intent.baseBranch} — ${facts.observed.pullRequest.url}`,
        );
      } else {
        lines.push(
          '    THE PULL REQUEST WAS NOT OPENED' +
            (facts.act.pullRequest.status === undefined
              ? '.'
              : ` (HTTP ${facts.act.pullRequest.status}` +
                `${facts.act.pullRequest.detail ? `: ${facts.act.pullRequest.detail}` : ''}).`),
          '      The branch is on the provider and the pull request is not. Nothing was retried,',
          '        nothing was rolled back, and Continuity never deletes a branch it published.',
          `      Open it yourself: ${compareUrl(facts.intent.host, facts.intent.container, facts.intent.baseBranch, branch)}`,
        );
      }
    }
    // How much of what a person is being asked to review was actually verified
    // (ADR-0036 D-F). It is a note beside the three facts, never a fourth fact,
    // and it is the same sentence the pull request and Studio carry.
    lines.push(
      ...baseBranchRelationLines({
        host: facts.intent.host,
        container: facts.intent.container,
        baseBranch: facts.intent.baseBranch,
        baseRevision: baseRevisionIn(result) ?? facts.intent.commit,
        observed: facts.observed.baseBranch ?? null,
      }).map((line) => `    ${line}`),
    );
    lines.push(
      '    Nothing was merged. Continuity cannot merge, close, comment on, or delete anything,',
      '      and whether this lands is yours to decide.',
    );
  }

  if (result.diffCapturedTo !== undefined) {
    lines.push(
      `  The observed diff was written to ${result.diffCapturedTo}, before the clone was`,
      '    destroyed. Applying it is your hand: Continuity has no way to.',
    );
  }

  if (atLeast(verbosity, 'detailed')) {
    for (const step of result.steps) {
      lines.push(
        `  step ${step.stepIndex} ${step.stepId} [${step.executor}] ${step.status}` +
          (step.workspace === 'delegated-workspace' ? ' (in the delegated workspace)' : '') +
          (step.replayedFrom
            ? ` (replayed from Run ${step.replayedFrom.runId}, step ${step.replayedFrom.stepIndex})`
            : ''),
      );
      if (step.commandResult) {
        lines.push(
          `    exit ${step.commandResult.exitCode ?? 'none'}` +
            `${step.commandResult.timedOut ? ' (timed out)' : ''}`,
        );
      }
      if (step.agentResult) {
        lines.push(
          `    it answered with ${step.agentResult.answer.citedAssertions.length} citation(s), ` +
            'kept as evidence and checked against the report',
        );
      }
    }
  }

  for (const check of result.checkResults) {
    lines.push(
      `  Check ${check.checkId}@${check.version}: ${check.status} (${check.reasonCode})` +
        (atLeast(verbosity, 'normal') ? `\n    ${check.detail}` : ''),
    );
    if (atLeast(verbosity, 'diagnostic')) {
      for (const proof of check.proof) {
        lines.push(`    proof ${proof.evidenceId} ${proof.digest} ${proof.availability}`);
      }
    }
  }

  lines.push(
    result.verification === 'passed'
      ? `\n✓ ${result.summary}`
      : `\n✗ ${result.summary}\n  Execution ${result.execution}; verification ${result.verification}. ` +
          "Completion follows the declared Checks and Proof, not the command's exit code.",
  );
  return lines.join('\n');
}

interface RenderableSpec {
  argv: readonly string[];
  timeoutMs: number;
  maxOutputBytes: number;
  envAllowlist: readonly string[];
  workerModel?:
    { selection: { catalogId: string; effort: string }; justification: string } | undefined;
}

interface RenderableProposal {
  projectName: string;
  mode: string;
  facts: readonly { kind: string; value: string; source: string; confidence: number }[];
  commands: Readonly<Record<string, RenderableSpec>> & { test: RenderableSpec };
}

/**
 * The scan inputs an invocation carried. The accept line reproduces every one
 * of them, because a human who follows a printed instruction must end up with
 * the profile they just reviewed and not a different one (ADR-0026 D-C, F5).
 */
export interface ReviewedScanInputs {
  readonly testScript?: string | undefined;
  readonly bindCommands?: readonly string[] | undefined;
  readonly commandBounds?:
    | Readonly<
        Record<
          string,
          {
            readonly timeoutMs?: number | undefined;
            readonly maxOutputBytes?: number | undefined;
            readonly envAllowlist?: readonly string[] | undefined;
            readonly workerModelCatalogId?: string | undefined;
            readonly workerModelEffort?: string | undefined;
            readonly workerModelJustification?: string | undefined;
          }
        >
      >
    | undefined;
}

/**
 * The one sentence every surface showing a reviewed environment owes its
 * reader (ADR-0026 D-F). Printing an allowlist invites a reader to see
 * containment; there is none.
 */
const HANDOVER_NOTE =
  '  The environment list bounds what Continuity hands over. It is not a boundary: a\n' +
  '  bound command runs under your own OS user and can compute anything that user can.';

/**
 * One binding's complete reviewed spec — argv, timeout, output cap, and the
 * environment variable **names**. Values are never read, never printed, never
 * logged. Shown at `normal`, because a proposal preview is *the* review
 * artifact for invariant 8 and one that hides three of four reviewed values by
 * default is the defect (ADR-0026 D-D).
 */
function specLines(spec: RenderableSpec): string[] {
  return [
    `  timeout ${spec.timeoutMs} ms, output limit ${spec.maxOutputBytes} bytes`,
    `  environment handed over: ${spec.envAllowlist.length === 0 ? '(nothing)' : spec.envAllowlist.join(', ')}`,
    // The fourth reviewed bound, shown at the same verbosity as the other
    // three, because a proposal preview is *the* review artifact for invariant
    // 8 and a declaration that decides what a Run hands a coding agent is not
    // a detail a person should have to ask for (ADR-0026 D-D's rule, applied to
    // the bound ADR-0058 adds).
    //
    // **Wording rule 19 governs every word of it.** The tier and the effort
    // were requested; nothing here says what ran, and the catalog entry's own
    // label — which describes an answer channel that is not in play — never
    // appears.
    ...(spec.workerModel === undefined
      ? []
      : [
          `  worker model requested: ${spec.workerModel.selection.catalogId} at ` +
            `${spec.workerModel.selection.effort} effort`,
          `    because: ${spec.workerModel.justification}`,
        ]),
  ];
}

/**
 * The sentence every surface showing a worker declaration owes its reader
 * (ADR-0058 D-G, wording rule 19). Printed once, wherever a declaration is
 * shown, and never compressed into a badge.
 */
const WORKER_MODEL_NOTE =
  '  A worker model is what Continuity puts in the worker\u2019s environment before it runs. It\n' +
  '  is a request and not an instruction: your script decides whether to read it, the agent\n' +
  '  calls its own model on its own account, and nothing here records what it ran on.';

/** The flags an accept line must repeat to reproduce the proposal above it. */
function acceptFlags(inputs: ReviewedScanInputs): string {
  const flags: string[] = [];
  if (inputs.testScript !== undefined) flags.push(`--test-script ${inputs.testScript}`);
  for (const name of inputs.bindCommands ?? []) flags.push(`--bind-command ${name}`);
  for (const name of Object.keys(inputs.commandBounds ?? {}).sort()) {
    const bounds = inputs.commandBounds?.[name];
    if (bounds?.timeoutMs !== undefined) {
      flags.push(`--command-timeout ${name}=${bounds.timeoutMs}`);
    }
    if (bounds?.maxOutputBytes !== undefined) {
      flags.push(`--command-output-bytes ${name}=${bounds.maxOutputBytes}`);
    }
    if (bounds?.envAllowlist !== undefined) {
      flags.push(`--command-env ${name}=${bounds.envAllowlist.join(',')}`);
    }
    if (bounds?.workerModelCatalogId !== undefined) {
      flags.push(`--worker-model ${name}=${bounds.workerModelCatalogId}`);
    }
    if (bounds?.workerModelEffort !== undefined) {
      flags.push(`--worker-effort ${name}=${bounds.workerModelEffort}`);
    }
    if (bounds?.workerModelJustification !== undefined) {
      // The one reviewed value that is a sentence, so the one flag whose value
      // must be quoted for the printed line to be the line a person can paste
      // (F5: a human who follows a printed instruction ends up with the profile
      // they just reviewed).
      flags.push(
        `--worker-model-justification ${name}=${JSON.stringify(bounds.workerModelJustification)}`,
      );
    }
  }
  return flags.length === 0 ? '' : ` \\\n    ${flags.join(' \\\n    ')}`;
}

function proposalLines(
  proposal: RenderableProposal,
  heading: string,
  selectionNote: string | null,
): string[] {
  const lines = [
    heading,
    '',
    'Observed facts:',
    table(
      proposal.facts.map((fact) => [
        `  ${fact.kind}`,
        fact.value,
        `from ${fact.source}`,
        `confidence ${fact.confidence}`,
      ]),
    ),
    '',
    `Declared test command: ${proposal.commands.test.argv.join(' ')}`,
  ];
  if (selectionNote !== null) lines.push(selectionNote);
  lines.push(...specLines(proposal.commands.test));
  for (const [name, spec] of Object.entries(proposal.commands)) {
    if (name === 'test') continue;
    lines.push(`Additional bound command "${name}": ${spec.argv.join(' ')}`, ...specLines(spec));
  }
  lines.push(HANDOVER_NOTE);
  // Only where a declaration is actually shown: a project that declares none
  // gets no sentence about one.
  if (Object.values(proposal.commands).some((spec) => spec.workerModel !== undefined)) {
    lines.push(WORKER_MODEL_NOTE);
  }
  return lines;
}

/**
 * The register consequence as a block the accept readout appends (ADR-0037 D-E
 * item 2). The **same** function says it, in the past tense; all this adds is the
 * blank line separating it from the acceptance facts above it.
 *
 * `renderProposal` — the first-scan review — deliberately has no counterpart: the
 * consequence sentences are about what accepting a **change** does, and a first
 * acceptance changes nothing. Adding a variant there for symmetry is the failure
 * mode ADR-0026 D-D warns about from the other side.
 */
export function acceptedRegisterNote(diff: ProfileDiffRegisterView): string {
  const lines = profileRegisterLines(diff, 'accepted');
  return lines.length === 0 ? '' : `\n\n${lines.join('\n')}`;
}

/**
 * Verbosity is deliberately absent from this render, and its absence is the
 * point. A proposal preview is *the* review artifact for invariant 8: what a
 * human is accepting cannot be a detail they have to ask for (ADR-0026 D-D).
 */
export function renderProposal(
  proposal: RenderableProposal,
  inputs: ReviewedScanInputs = {},
): string {
  const lines = proposalLines(
    proposal,
    `Proposed Project Profile for ${proposal.projectName} (mode: ${proposal.mode})`,
    inputs.testScript === undefined
      ? null
      : `  selected from package.json#scripts.${inputs.testScript}, reviewed by you rather than detected`,
  );
  lines.push(
    '',
    'Nothing has been written. Accept this proposal with:',
    `  continuity init --accept --reason reviewed-and-accepted${acceptFlags(inputs)}`,
  );
  return lines.join('\n');
}

interface RenderableDiff {
  changed: boolean;
  projectName?: { accepted: string; proposed: string };
  mode?: { accepted: string; proposed: string };
  facts: {
    added: readonly { kind: string; value: string; source: string }[];
    removed: readonly { kind: string; value: string; source: string }[];
  };
  commands: readonly {
    name: string;
    change: 'added' | 'removed' | 'changed';
    accepted?: RenderableSpec;
    proposed?: RenderableSpec;
  }[];
  scanRefusal?: string;
}

/**
 * The diff block, one line per entry. A same-kind removal plus addition is
 * presented as a change — the typed diff keeps both sides, the presentation
 * pairs them.
 */
function diffLines(diff: RenderableDiff): string[] {
  const lines: string[] = [];
  if (diff.projectName) {
    lines.push(`  project name: "${diff.projectName.accepted}" → "${diff.projectName.proposed}"`);
  }
  if (diff.mode) lines.push(`  mode: ${diff.mode.accepted} → ${diff.mode.proposed}`);

  const removedByKind = new Map(diff.facts.removed.map((fact) => [fact.kind, fact]));
  const addedByKind = new Map(diff.facts.added.map((fact) => [fact.kind, fact]));
  const pairable = (kind: string) =>
    diff.facts.removed.filter((fact) => fact.kind === kind).length === 1 &&
    diff.facts.added.filter((fact) => fact.kind === kind).length === 1;
  const paired = new Set<string>();
  for (const [kind, removed] of removedByKind) {
    const added = addedByKind.get(kind);
    if (added && pairable(kind)) {
      paired.add(kind);
      lines.push(
        `  fact changed: ${kind} "${removed.value}" (${removed.source}) → ` +
          `"${added.value}" (${added.source})`,
      );
    }
  }
  for (const fact of diff.facts.removed) {
    if (!paired.has(fact.kind)) {
      lines.push(`  fact removed: ${fact.kind} "${fact.value}" (${fact.source})`);
    }
  }
  for (const fact of diff.facts.added) {
    if (!paired.has(fact.kind)) {
      lines.push(`  fact added: ${fact.kind} "${fact.value}" (${fact.source})`);
    }
  }

  for (const command of diff.commands) {
    if (command.change === 'changed' && command.accepted && command.proposed) {
      // A binding carries four reviewed values, and three of them used to move
      // without the diff saying so (ADR-0026 D-D). Each is named in words.
      const moved = describeBoundChanges(command.accepted, command.proposed);
      lines.push(`  command "${command.name}" changed:`);
      for (const change of moved) lines.push(`    ${change}`);
    } else if (command.change === 'added' && command.proposed) {
      lines.push(`  command "${command.name}" added: ${command.proposed.argv.join(' ')}`);
    } else if (command.change === 'removed' && command.accepted) {
      lines.push(`  command "${command.name}" removed: ${command.accepted.argv.join(' ')}`);
    }
  }
  return lines;
}

/**
 * The rescan's own limit, in both halves, because both are the same honesty
 * (ADR-0037 D-D).
 *
 * The first half is what the scan does not see. The second is what a **name**
 * cannot bound: a bound command is resolved by name when a Run starts, so a
 * change to what that script *does* is proposed here and was never required
 * before a Run. Splitting them across two surfaces would let a reader take the
 * first as the whole limit.
 */
const RESCAN_HONEST_LIMIT =
  'The rescan reads what the deterministic scanner reads — the declaration and the reviewed ' +
  'selections. A new script nobody binds produces no diff. And a bound command is run by name: ' +
  'a change to what one of those scripts does turns up here and nowhere else, because nothing ' +
  'required a review of it before a Run.';

/**
 * `continuity init` on an onboarded project: the proposal, then the rescan
 * comparison — a reviewable diff, or the plain statement that the rescan
 * proposes no change. Nothing is persisted either way.
 */
export function renderRescan(
  preview: {
    proposal: RenderableProposal | null;
    diff: RenderableDiff;
    testScript: { name: string; source: 'explicit' | 'accepted-binding' } | null;
  },
  inputs: ReviewedScanInputs = {},
): string {
  const { proposal, diff, testScript } = preview;

  if (proposal === null || diff.scanRefusal !== undefined) {
    return [
      'Rescan against the accepted Project Profile.',
      '',
      'The deterministic scan could not produce a proposal:',
      `  ${diff.scanRefusal ?? 'the scanner refused.'}`,
      '',
      'This mismatch is the diff: the declaration has drifted away from the accepted profile.',
      'Rebind with `continuity init --test-script <name>` (a script package.json declares) and',
      'accept the change, or restore the script the accepted profile binds.',
      RESCAN_HONEST_LIMIT,
      'Nothing has been written.',
    ].join('\n');
  }

  const selectionNote =
    testScript === null
      ? null
      : testScript.source === 'accepted-binding'
        ? `  re-applied the accepted selection "${testScript.name}"; override with --test-script`
        : `  selected from package.json#scripts.${testScript.name}, reviewed by you rather than detected`;
  const lines = proposalLines(
    proposal,
    `Rescan of ${proposal.projectName} against the accepted Project Profile (mode: ${proposal.mode})`,
    selectionNote,
  );

  lines.push('', 'Rescan against the accepted Project Profile:');
  if (!diff.changed) {
    lines.push(
      '  no change — a fresh deterministic scan proposes exactly the accepted content.',
      '',
      RESCAN_HONEST_LIMIT,
      'Nothing has been written, and there is nothing to accept.',
    );
    return lines.join('\n');
  }
  lines.push(...diffLines(diff));
  // **Which register moved, and what accepting it does** (ADR-0037 D-E item 1).
  // It sits after the diff and before the accept line, because the person is
  // reading this in order to decide, and the consequence is the thing they are
  // deciding about. The accept readout says the same claim in the past tense,
  // from the same function — never a second phrasing.
  lines.push('', ...profileRegisterLines(diff, 'accepting'));
  lines.push(
    '',
    RESCAN_HONEST_LIMIT,
    'Nothing has been written. Accept this as a new profile version with:',
    // The accept line reproduces every input that shaped the proposal above
    // it — the whole of F5 (ADR-0026 D-C). A rescan re-applies the accepted
    // selections and the accepted bounds on its own, so what has to be
    // repeated is exactly what the human typed.
    `  continuity init --accept --reason reviewed-and-accepted${acceptFlags(inputs)}`,
  );
  return lines.join('\n');
}
