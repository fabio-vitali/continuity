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
  return (
    JSON.stringify([left.argv, left.timeoutMs, left.maxOutputBytes, left.envAllowlist]) ===
    JSON.stringify([right.argv, right.timeoutMs, right.maxOutputBytes, right.envAllowlist])
  );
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
  return moved;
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
      schemaVersion: '0.1.0',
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
    schemaVersion: '0.1.0',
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
