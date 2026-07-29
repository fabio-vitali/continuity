import type { StudioNextCommand } from '@continuity/contracts/runtime';

/**
 * The page proposes; the person acts (ADR-0031 D-H), and — since increment 25 —
 * that is now the rule for **everything the served surface cannot do** rather
 * than for everything (rule 14, ADR-0033 D-F).
 *
 * This is **selectable text**, never a button and never under the word
 * "Approve". Where an act is one this surface may perform, the control is
 * rendered instead, by `DecisionForm`; where it is not — a Run start, a publish
 * grant, the acceptance of a Procedure, a Brief or a Profile — the line stays
 * printed exactly as it was in file mode, and the page says **why** it is a line
 * and not a control.
 *
 * `complete` is increment 18's finding F5 made visible: a printed line that
 * drops one of its inputs is worse than no line at all, because it reproduces
 * something other than what was reviewed. A line that still needs a human choice
 * is labelled as a template and looks different. **An incomplete line never
 * becomes a control**, whatever else is true of it.
 */
export function CommandLine({ next }: { next: StudioNextCommand }) {
  return (
    <div className={next.complete ? 'command' : 'command command--incomplete'}>
      <p className="command__what">{next.what}</p>
      <code>{next.command}</code>
      <p className="command__note">
        {next.complete
          ? 'Type it at a terminal. Nothing on this page can run it.'
          : 'A template, not a line to copy: fill in the choice below yourself.'}{' '}
        {next.note}
      </p>
      {next.printed_only_note ? (
        <p className="command__printed-only">{next.printed_only_note}</p>
      ) : null}
    </div>
  );
}
