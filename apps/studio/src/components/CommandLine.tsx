import type { StudioNextCommand } from '@continuity/contracts/runtime';

/**
 * The page proposes; the person acts (ADR-0031 D-H).
 *
 * This is the only place on the page that mentions doing something, and it is
 * **selectable text**, never a button and never under the word "Approve".
 * Studio records nothing, so the useful thing it can do for a pending judgment
 * is show the exact line that would record it.
 *
 * `complete` is increment 18's finding F5 made visible: a printed line that
 * drops one of its inputs is worse than no line at all, because it reproduces
 * something other than what was reviewed. A line that still needs a human
 * choice is labelled as a template and looks different, rather than being
 * printed as if it could be copied.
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
    </div>
  );
}
