import { useEffect, useRef, useState } from 'react';
import type {
  StudioCase,
  StudioDecisionReason,
  StudioSurfaceRefusal,
} from '@continuity/contracts/runtime';

/**
 * The one control this product has (ADR-0033 D-E, D-F, rule 13).
 *
 * **The floor did not move.** A person still names the target and still names
 * why; what changed is the input device, not the act. Its three parts are each
 * preserved in a stronger form than a button:
 *
 * 1. **the target is shown, not typed** — and the page shows more of it than a
 *    terminal does. The Case's id, its title, its intended outcome and every
 *    completion condition with the Checks that decide it are on the screen when
 *    the choice is made. Typing an id proves a person can copy an id; reading
 *    the conditions is what "reviewed" was always supposed to mean. The id is
 *    reproduced verbatim beside the control, so what is recorded is unambiguous;
 * 2. **the reason is chosen deliberately**, with no default and no
 *    pre-selection, from the four codes in the product's own words — and **the
 *    control that records does not exist until one is chosen**. The server
 *    refuses a missing or invalid code independently, through the same validator
 *    the application command runs;
 * 3. **the control names the act it records**, never the judgment it represents.
 *    It reads _"Record this Decision"_. It may never read "Approve", "Accept",
 *    "OK", "Confirm", "Looks good" or anything else that names a feeling rather
 *    than a write.
 *
 * It is a **native HTML form**. It posts, the server answers 303, and the
 * browser navigates: the bundle gains no `fetch`, no `XMLHttpRequest`, no
 * `EventSource` and no socket, so guard 9's claim about it survives untouched
 * and there are still no live updates (D-G).
 */
export function DecisionForm({
  entry,
  reasons,
  csrfToken,
  actor,
  actorNote,
  refusal,
}: {
  entry: StudioCase;
  reasons: readonly StudioDecisionReason[];
  csrfToken: string;
  actor: string | undefined;
  actorNote: string;
  refusal: StudioSurfaceRefusal | undefined;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  // A refusal is reachable rather than announced: focus lands on the sentence
  // that explains it, beside the Case it refused, and the field at fault is
  // described by it.
  useEffect(() => {
    if (refusal) errorRef.current?.focus();
  }, [refusal]);

  const errorId = `refusal-${entry.case_id}`;
  const describedByReasons = refusal?.field === 'reason_code' ? errorId : undefined;

  return (
    <form className="decide" method="post" action="/decision/case-acceptance">
      <input type="hidden" name="csrf_token" value={csrfToken} />
      <input type="hidden" name="case_id" value={entry.case_id} />

      <h4>Record the Decision that accepts this Case</h4>
      <p className="decide__what">
        This Case is open and has not been accepted. Recording the Decision authorises work on it —
        it starts nothing, and it grants no permission to reach anything outside this machine.
      </p>

      {refusal ? (
        <p className="decide__error" id={errorId} ref={errorRef} tabIndex={-1} role="alert">
          {refusal.message}
        </p>
      ) : null}

      <fieldset
        className="decide__reasons"
        aria-describedby={describedByReasons}
        {...(refusal?.field === 'reason_code' ? { 'aria-invalid': true } : {})}
      >
        <legend>Why are you recording it? Choose one; there is no default.</legend>
        {reasons.map((reason) => (
          <label key={reason.code} className="decide__reason">
            <input
              type="radio"
              name="reason_code"
              value={reason.code}
              checked={chosen === reason.code}
              onChange={() => setChosen(reason.code)}
              required
            />
            <span>
              <code>{reason.code}</code>
              <em>{reason.meaning}</em>
            </span>
          </label>
        ))}
      </fieldset>

      <p className="decide__target">
        What is recorded: Case <span className="mono">{entry.case_id}</span> — “{entry.title}” —{' '}
        {entry.completion_conditions.length}{' '}
        {entry.completion_conditions.length === 1
          ? 'completion condition'
          : 'completion conditions'}
        , listed above with the Checks that decide each. Recorded as{' '}
        <span className="mono">{actor ?? 'the actor this command was started with'}</span>.{' '}
        {actorNote}
      </p>

      {chosen === null ? (
        <p className="decide__pending">
          Choose a reason above. Until you do there is no control here, because recording a Decision
          without naming why is not something this product does.
        </p>
      ) : (
        <button type="submit" className="decide__submit">
          Record this Decision
        </button>
      )}
    </form>
  );
}
