import type {
  CommandSpec,
  ProfileDiff,
  ProfileDiffCommandChange,
  ProjectFact,
  ProjectProfile,
  ProjectProfileProposal,
} from '@continuity/contracts/runtime';

/**
 * The rescan's comparison, as a pure function: accepted profile and fresh
 * proposal in, typed diff out. Only the proposal-content fields are compared —
 * `projectName`, `mode`, `facts`, `commands`. Acceptance bookkeeping
 * (`profileId`, `acceptedAt`, `acceptedBy`, `decisionId`) is never part of the
 * diff: a rescan asks whether the declaration moved, not who accepted it when.
 */

export interface ProfileDiffInput {
  readonly accepted: ProjectProfile;
  /** The fresh deterministic proposal, or `null` when the scan itself refused. */
  readonly proposal: ProjectProfileProposal | null;
  /**
   * The scanner's refusal, quoted, when the declaration has drifted so far
   * that no proposal exists — the accepted bound script is gone, or
   * `scripts.test` itself is. That mismatch IS the diff, so it is reported as
   * one rather than thrown as a usage error.
   */
  readonly scanRefusal?: string;
}

/**
 * The reviewed script name behind a bound command.
 *
 * The deterministic scanner constructs every bound command the same way: the
 * package manager's run prefix, then the script name as the final `argv`
 * element. The rescan derives the accepted selection by reading that
 * convention back. This function is the convention's single owner — written
 * down exactly once, like the `ADR = increment + 8` rule in the self-hosting
 * facts — so the scanner and the rescan cannot drift apart silently.
 */
export function boundScriptName(spec: CommandSpec): string {
  const script = spec.argv[spec.argv.length - 1];
  if (script === undefined) {
    // Unreachable for any schema-valid spec: `argv` requires at least one item.
    throw new Error('A bound command has an empty argv and names no script.');
  }
  return script;
}

/** Content identity of a fact. `factId` is derived from kind/value/source, so it adds nothing. */
function factKey(fact: ProjectFact): string {
  return JSON.stringify([fact.kind, fact.value, fact.source, fact.confidence, fact.method]);
}

function specsEqual(left: CommandSpec, right: CommandSpec): boolean {
  // The worker declaration is compared with the other three reviewed values: a
  // binding whose declaration moved is a binding that moved, and a rescan that
  // said "no change" about it would be the review missing the one bound that
  // decides what a Run hands a coding agent (ADR-0058 D-A).
  const view = (spec: CommandSpec) => [
    spec.argv,
    spec.timeoutMs,
    spec.maxOutputBytes,
    spec.envAllowlist,
    spec.workerModel ?? null,
  ];
  return JSON.stringify(view(left)) === JSON.stringify(view(right));
}

function diffFacts(
  accepted: readonly ProjectFact[],
  proposed: readonly ProjectFact[],
): ProfileDiff['facts'] {
  const acceptedKeys = new Set(accepted.map(factKey));
  const proposedKeys = new Set(proposed.map(factKey));
  return {
    added: proposed.filter((fact) => !acceptedKeys.has(factKey(fact))),
    removed: accepted.filter((fact) => !proposedKeys.has(factKey(fact))),
  };
}

function diffCommands(
  accepted: Readonly<Record<string, CommandSpec>>,
  proposed: Readonly<Record<string, CommandSpec>>,
): ProfileDiffCommandChange[] {
  const names = [...new Set([...Object.keys(accepted), ...Object.keys(proposed)])].sort();
  const changes: ProfileDiffCommandChange[] = [];
  for (const name of names) {
    const before = accepted[name];
    const after = proposed[name];
    if (before && after) {
      if (!specsEqual(before, after)) {
        changes.push({ name, change: 'changed', accepted: before, proposed: after });
      }
    } else if (before) {
      changes.push({ name, change: 'removed', accepted: before });
    } else if (after) {
      changes.push({ name, change: 'added', proposed: after });
    }
  }
  return changes;
}

/**
 * The diff in words, for a Decision summary: product truth records what a
 * review accepted, not merely that bytes moved.
 */
export function summarizeProfileDiff(diff: ProfileDiff): string {
  if (!diff.changed) return 'no change';
  const parts: string[] = [];
  if (diff.scanRefusal !== undefined) parts.push(`the scan refused: ${diff.scanRefusal}`);
  if (diff.projectName) {
    parts.push(`project name "${diff.projectName.accepted}" became "${diff.projectName.proposed}"`);
  }
  if (diff.mode) parts.push(`mode ${diff.mode.accepted} became ${diff.mode.proposed}`);
  for (const fact of diff.facts.removed) {
    parts.push(`fact removed: ${fact.kind} "${fact.value}" (${fact.source})`);
  }
  for (const fact of diff.facts.added) {
    parts.push(`fact added: ${fact.kind} "${fact.value}" (${fact.source})`);
  }
  for (const command of diff.commands) {
    if (command.change === 'removed') {
      parts.push(`command "${command.name}" removed`);
    } else if (command.change === 'added' && command.proposed) {
      parts.push(`command "${command.name}" bound to ${command.proposed.argv.join(' ')}`);
    } else if (command.accepted && command.proposed) {
      // A binding carries four reviewed values, and three of them used to
      // change without the summary saying so (ADR-0026 D-D). Name what moved,
      // and only what moved.
      const moved = describeBoundChanges(command.accepted, command.proposed);
      parts.push(`command "${command.name}" changed: ${moved.join(', ')}`);
    }
  }
  return parts.join('; ');
}

/**
 * What changed between two reviewed specs, in words: argv, timeout, output
 * limit, and the environment **names** handed over. Values are never read,
 * never printed, never logged — only names appear anywhere.
 */
export interface ReviewedSpecView {
  readonly argv: readonly string[];
  readonly timeoutMs: number;
  readonly maxOutputBytes: number;
  readonly envAllowlist: readonly string[];
  /**
   * The worker declaration, when the binding carries one. Absent is the
   * ordinary case, and a move into or out of absence is reported like any
   * other: this is a reviewed bound, and it is described the way a timeout is.
   */
  readonly workerModel?:
    | {
        readonly selection: { readonly catalogId: string; readonly effort: string };
        readonly justification: string;
      }
    | undefined;
}

/**
 * A declaration in words, for a diff line and for a review readout.
 *
 * **Wording rule 19 lives here.** The tier and the effort are what was
 * **requested**; nothing says what ran, and the catalog entry's own `label` —
 * which describes an answer channel that is not in play — never appears. That
 * is why this function takes the declaration rather than a catalog entry: there
 * is nothing here that could reach a label.
 */
function describeWorkerModel(declared: ReviewedSpecView['workerModel']): string {
  return declared === undefined
    ? '(none)'
    : `${declared.selection.catalogId} at ${declared.selection.effort} effort`;
}

export function describeBoundChanges(
  accepted: ReviewedSpecView,
  proposed: ReviewedSpecView,
): string[] {
  const moved: string[] = [];
  if (accepted.argv.join(' ') !== proposed.argv.join(' ')) {
    moved.push(`argv ${accepted.argv.join(' ')} → ${proposed.argv.join(' ')}`);
  }
  if (accepted.timeoutMs !== proposed.timeoutMs) {
    moved.push(`timeout ${accepted.timeoutMs} ms → ${proposed.timeoutMs} ms`);
  }
  if (accepted.maxOutputBytes !== proposed.maxOutputBytes) {
    moved.push(`output limit ${accepted.maxOutputBytes} bytes → ${proposed.maxOutputBytes} bytes`);
  }
  if (accepted.envAllowlist.join(',') !== proposed.envAllowlist.join(',')) {
    moved.push(
      `environment handed over ${accepted.envAllowlist.join(', ') || '(none)'} → ` +
        `${proposed.envAllowlist.join(', ') || '(none)'}`,
    );
  }
  // The fourth reviewed bound (ADR-0058 D-A), described the way the three above
  // are. The tier is what was **requested** of a worker; nothing here, and
  // nothing anywhere, says what one ran on.
  const acceptedModel = describeWorkerModel(accepted.workerModel);
  const proposedModel = describeWorkerModel(proposed.workerModel);
  if (acceptedModel !== proposedModel) {
    moved.push(`worker model requested ${acceptedModel} → ${proposedModel}`);
  }
  if (
    (accepted.workerModel?.justification ?? '') !== (proposed.workerModel?.justification ?? '') &&
    acceptedModel === proposedModel
  ) {
    // The reason moved and the selection did not. Worth its own line: the
    // reason is what a review reads to judge whether the tier is the cheapest
    // adequate one, so a change to it is a change to what was reviewed.
    moved.push(
      `worker model reason "${accepted.workerModel?.justification ?? '(none)'}" → ` +
        `"${proposed.workerModel?.justification ?? '(none)'}"`,
    );
  }
  return moved;
}

/**
 * The tense a surface says the consequence in. The review says what accepting
 * **does**; the accept readout says what accepting **did**. Two tenses of one
 * claim, never two claims (ADR-0037 D-E).
 */
export type ProfileReviewTense = 'accepting' | 'accepted';

/**
 * What {@link profileRegisterLines} actually reads: **which** halves of a diff
 * hold entries, and never what any entry says. Stated as its own structural type
 * for the same reason {@link ReviewedSpecView} is — a renderer holding a
 * presentation shape of the diff may call it without converting to the domain
 * record first, and the narrow type is the proof that no content leaks into the
 * sentence.
 */
export interface ProfileDiffRegisterView {
  /** Present when the project name moved. Only its presence is read. */
  readonly projectName?: unknown;
  /** Present when the mode moved. Only its presence is read. */
  readonly mode?: unknown;
  readonly facts: {
    readonly added: readonly unknown[];
    readonly removed: readonly unknown[];
  };
  readonly commands: readonly { readonly change: 'added' | 'removed' | 'changed' }[];
  /** Quoted when the scan itself refused; there is then no diff to sort. */
  readonly scanRefusal?: string | undefined;
}

/**
 * **Which register moved, and what accepting it does** (ADR-0037 D-D, wording
 * rule 18). Derived from the diff and stored nowhere.
 *
 * A `ProfileDiff` carries two halves that look identical when rendered and mean
 * different things:
 *
 * - **`facts`** are what the deterministic scanner **read**. Nothing at Run time
 *   ever reads one. A fact is a **record** of what the declaration held when a
 *   person accepted it, and accepting a moved fact changes that record;
 * - **`commands`** are what a Run **executes**: every `command_ref` and
 *   `worker_ref` is resolved against the currently accepted Profile at the
 *   moment the Run starts. A binding is **authority**, and accepting a moved
 *   binding changes what an **already-accepted** Procedure will run — without
 *   that Procedure being re-reviewed.
 *
 * `projectName` and `mode` belong to the record half, for the same reason the
 * facts do: no Run reads either.
 *
 * **What this may never say.** That anything is stale, out of date, or no longer
 * true. That claim needs a look Continuity did not take — re-reading the
 * declaration *is* the rescan — and the phrases it would compress into are
 * already on rule 11's forbidden list. It also names **no Procedure**: a list
 * would be wrong the moment one is accepted after the review, and building it
 * would make the recovery path for a drifted Profile depend on artefacts it is
 * not reviewing (ADR-0037 D-A cut 3).
 */
export function profileRegisterLines(
  diff: ProfileDiffRegisterView,
  tense: ProfileReviewTense,
): readonly string[] {
  // A refused scan has no diff to sort into registers: the mismatch itself is
  // what the render reports, and it names the rebinding rather than a
  // consequence.
  if (diff.scanRefusal !== undefined) return [];

  const recordMoved =
    diff.facts.added.length > 0 ||
    diff.facts.removed.length > 0 ||
    diff.projectName !== undefined ||
    diff.mode !== undefined;
  const bindingsMoved = diff.commands.some((change) => change.change !== 'removed');
  // **This branch is unreachable through the public surface today** (ADR-0037
  // D-M). `previewProfile` computes `bindCommands` as the union of every accepted
  // binding and anything the human typed, and the scanner refuses a name the
  // manifest does not declare — so `diffCommands` returns `removed` only for a
  // hand-built input, or if a project deletes a bound script, which the scanner
  // reports as a refusal instead. The shape is kept rather than deleted because a
  // future unbind flag (§7 entry 20) would otherwise be a schema change, and it
  // is covered by a unit test, which is the honest place for it.
  const bindingUnbound = diff.commands.some((change) => change.change === 'removed');

  // Every load-bearing phrase sits whole on one line, deliberately: an
  // assertion that has to allow for a line break is an assertion about
  // formatting, and these sentences are what the wording rule is about.
  const blocks: string[][] = [];
  if (recordMoved) {
    blocks.push([
      'What moved in the record: a fact is what the deterministic scan read in this',
      tense === 'accepting'
        ? '  project’s own declaration. Accepting these changes the record.'
        : '  project’s own declaration. Accepting these changed the record.',
      tense === 'accepting'
        ? '  It does not change what Continuity runs: a declared command is run by name, so'
        : '  It changed nothing about what Continuity runs: a declared command is run by name, so',
      tense === 'accepting'
        ? '  what that command does today is the project’s own — and this is how the record is'
        : '  what that command does today is the project’s own — and this is how the record was',
      '  brought back level with it.',
    ]);
  }
  if (bindingsMoved) {
    blocks.push([
      'What moved in this project’s authority: a bound command is what a Run executes.',
      tense === 'accepting'
        ? '  Accepting these changes what every accepted Procedure that names them will execute'
        : '  Accepting these changed what every accepted Procedure that names them will execute',
      tense === 'accepting'
        ? '  at the next Run. No Procedure is re-accepted, and none has to be: a Procedure names'
        : '  at the next Run. No Procedure was re-accepted, and none had to be: a Procedure names',
      '  a bound command, and the name is resolved when the Run starts.',
    ]);
  }
  if (bindingUnbound) {
    blocks.push([
      'A bound command is no longer bound: any accepted Procedure that names it',
      '  refuses to start, by name, before anything runs.',
    ]);
  }
  // Two registers stay two, on the page as well as in the type: a blank line
  // between the blocks, so neither sentence reads as a qualification of the
  // other.
  return blocks.flatMap((block, index) => (index === 0 ? block : ['', ...block]));
}

/**
 * Compute what a rescan proposes against the accepted profile. Facts pair by
 * content — an entry only in the accepted profile is a removal, one only in
 * the fresh proposal is an addition; a render may present a same-kind removal
 * plus addition as a change. Commands pair by name and compare specs.
 */
export function diffProfile(input: ProfileDiffInput): ProfileDiff {
  if (input.proposal === null) {
    if (input.scanRefusal === undefined || input.scanRefusal.length === 0) {
      throw new Error('A rescan without a proposal must quote the scanner refusal it caught.');
    }
    return {
      schemaVersion: '0.2.0',
      changed: true,
      facts: { added: [], removed: [] },
      commands: [],
      scanRefusal: input.scanRefusal,
    };
  }

  const { accepted, proposal } = input;
  const projectName =
    accepted.projectName === proposal.projectName
      ? undefined
      : { accepted: accepted.projectName, proposed: proposal.projectName };
  const mode =
    accepted.mode === proposal.mode
      ? undefined
      : { accepted: accepted.mode, proposed: proposal.mode };
  const facts = diffFacts(accepted.facts, proposal.facts);
  const commands = diffCommands(accepted.commands, proposal.commands);

  return {
    schemaVersion: '0.2.0',
    changed:
      projectName !== undefined ||
      mode !== undefined ||
      facts.added.length > 0 ||
      facts.removed.length > 0 ||
      commands.length > 0,
    ...(projectName === undefined ? {} : { projectName }),
    ...(mode === undefined ? {} : { mode }),
    facts,
    commands,
  };
}
