import { useEffect, useRef, useState } from 'react';
import type {
  StudioDecisionReason,
  StudioOpenSignal,
  StudioSurfaceRefusal,
} from '@continuity/contracts/runtime';

/**
 * The controls increment 32 admits (ADR-0055 D-C, D-D, rule 13).
 *
 * Each is a **native HTML form**, exactly as the Case-acceptance control is:
 * it posts, the server answers 303, and the browser navigates — the bundle
 * gains no `fetch`, no `XMLHttpRequest`, no `EventSource` and no socket, so
 * guard 15's claim about it survives untouched and there are still no live
 * updates. The page sends only the act's identity — the id, version and digest
 * the record itself proposed — and the human's choices within it: the reason
 * code, or the Signal a Case answers. **No domain payload originates here**:
 * no title, no condition, no definition text, no digest is ever composed in
 * the browser; every hidden value is echoed off the snapshot the record
 * produced.
 */

/** A refusal is reachable rather than announced: focus lands on its sentence. */
function useRefusalFocus(refusal: StudioSurfaceRefusal | undefined) {
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (refusal) errorRef.current?.focus();
  }, [refusal]);
  return errorRef;
}

/**
 * One artefact acceptance: a Procedure, a Brief, or the Profile proposal. The
 * target itself — steps, text, facts and diff — is rendered by the view above
 * this form, whole, so it is on the screen when the choice is made (D-E).
 */
export function ArtifactDecisionForm({
  action,
  hidden,
  proposalRef,
  recorded,
  reasons,
  csrfToken,
  actor,
  actorNote,
  refusal,
}: {
  /** The endpoint, one of the routes the server declares. */
  action: string;
  /** The act's identity, echoed off the snapshot — never composed here. */
  hidden: Readonly<Record<string, string>>;
  /** How the refusal element is keyed: the artefact's `id@version`, or `profile`. */
  proposalRef: string;
  /** What is recorded, in one sentence beside the control. */
  recorded: string;
  reasons: readonly StudioDecisionReason[];
  csrfToken: string;
  actor: string | undefined;
  actorNote: string;
  refusal: StudioSurfaceRefusal | undefined;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const errorRef = useRefusalFocus(refusal);
  const errorId = `refusal-${proposalRef.replaceAll(/[^a-zA-Z0-9-]/g, '-')}`;
  const describedByReasons = refusal?.field === 'reason_code' ? errorId : undefined;

  return (
    <form className="decide" method="post" action={action}>
      <input type="hidden" name="csrf_token" value={csrfToken} />
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}

      <h4>Record the Decision that accepts this</h4>
      <p className="decide__what">
        Recording the Decision pins what is on the screen above, exactly as it stands — it starts
        nothing, and it grants no permission to reach anything outside this machine.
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
        What is recorded: {recorded} Recorded as{' '}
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

/**
 * Signal recording (ADR-0056 D-B): **no Decision is recorded** — capture is
 * not judgment. The committed envelope is the act's whole input, so there is
 * no choice within it and the control is offered plainly; it reads "Record
 * this Signal" — the write it performs, never a judgment (rule 13, amended).
 * The Signal enters validated, deduplicated by fingerprint, and with no
 * authority, exactly as from the CLI.
 */
export function SignalRecordingForm({
  action,
  envelopeDigest,
  csrfToken,
  actor,
  actorNote,
  refusal,
}: {
  action: string;
  /** The act's identity: the digest of the committed file's exact bytes. */
  envelopeDigest: string;
  csrfToken: string;
  actor: string | undefined;
  actorNote: string;
  refusal: StudioSurfaceRefusal | undefined;
}) {
  const errorRef = useRefusalFocus(refusal);
  const errorId = `refusal-${envelopeDigest.replaceAll(/[^a-zA-Z0-9-]/g, '-')}`;

  return (
    <form className="decide" method="post" action={action}>
      <input type="hidden" name="csrf_token" value={csrfToken} />
      <input type="hidden" name="envelope_digest" value={envelopeDigest} />

      <h4>Record this envelope as a Signal</h4>
      <p className="decide__what">
        Recording submits the committed envelope above through the same validated ingress the CLI
        uses, and records no Decision: capture is not judgment. The Signal enters validated,
        deduplicated by fingerprint, and with no authority — it is an ask, it names no Case, and it
        authorises nothing. It starts nothing, and it grants no permission to reach anything outside
        this machine.
      </p>

      {refusal ? (
        <p className="decide__error" id={errorId} ref={errorRef} tabIndex={-1} role="alert">
          {refusal.message}
        </p>
      ) : null}

      <p className="decide__target">
        What is recorded: the envelope above, as a Signal, submitted as{' '}
        <span className="mono">{actor ?? 'the actor this command was started with'}</span>.{' '}
        {actorNote}
      </p>

      <button type="submit" className="decide__submit">
        Record this Signal
      </button>
    </form>
  );
}

/**
 * Case opening (ADR-0055 D-D): **no Decision is recorded** — opening is
 * authorship, not acceptance, and the opened Case immediately awaits its own
 * acceptance like every other. The Signal the Case answers is chosen from the
 * record's own open Signals, with none pre-selected, and never typed; the
 * control does not exist until one is chosen, and it reads "Open this Case" —
 * the write it performs, never a judgment (rule 13, amended).
 */
export function CaseOpeningForm({
  action,
  proposalDigest,
  openSignals,
  csrfToken,
  actor,
  actorNote,
  refusal,
}: {
  action: string;
  proposalDigest: string;
  openSignals: readonly StudioOpenSignal[];
  csrfToken: string;
  actor: string | undefined;
  actorNote: string;
  refusal: StudioSurfaceRefusal | undefined;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const errorRef = useRefusalFocus(refusal);
  const errorId = `refusal-${proposalDigest.replaceAll(/[^a-zA-Z0-9-]/g, '-')}`;
  const describedBySignals = refusal?.field === 'signal_id' ? errorId : undefined;

  return (
    <form className="decide" method="post" action={action}>
      <input type="hidden" name="csrf_token" value={csrfToken} />
      <input type="hidden" name="proposal_digest" value={proposalDigest} />

      <h4>Open this proposal as a Case</h4>
      <p className="decide__what">
        Opening copies the committed proposal above into the ledger, exactly as it stands. No
        Decision is recorded — opening is authorship, not acceptance — and the opened Case awaits
        its own acceptance like every other. It starts nothing, and it grants no permission to reach
        anything outside this machine.
      </p>

      {refusal ? (
        <p className="decide__error" id={errorId} ref={errorRef} tabIndex={-1} role="alert">
          {refusal.message}
        </p>
      ) : null}

      <fieldset
        className="decide__reasons"
        aria-describedby={describedBySignals}
        {...(refusal?.field === 'signal_id' ? { 'aria-invalid': true } : {})}
      >
        <legend>Which Signal does this Case answer? Choose one; there is no default.</legend>
        {openSignals.map((signal) => (
          <label key={signal.signal_id} className="decide__reason">
            <input
              type="radio"
              name="signal_id"
              value={signal.signal_id}
              checked={chosen === signal.signal_id}
              onChange={() => setChosen(signal.signal_id)}
              required
            />
            <span>
              <code>{signal.signal_id}</code>
              <em>{signal.summary}</em>
            </span>
          </label>
        ))}
      </fieldset>

      <p className="decide__target">
        What is recorded: the Case this proposal describes, opened from the Signal you choose,
        authored as{' '}
        <span className="mono">{actor ?? 'the actor this command was started with'}</span>.{' '}
        {actorNote}
      </p>

      {chosen === null ? (
        <p className="decide__pending">
          Choose the Signal above. Until you do there is no control here, because a Case answers an
          ask, and opening one without naming which is not something this product does.
        </p>
      ) : (
        <button type="submit" className="decide__submit">
          Open this Case
        </button>
      )}
    </form>
  );
}

/**
 * Run start (ADR-0057 D-C): the third control that records no Decision —
 * starting a Run records `run.started`, which is work under a Decision already
 * recorded, and the control reads the write it performs (rule 13, amended).
 *
 * The form echoes only the act's identity, exactly as the record proposed it:
 * the Case id and Procedure ref for a fresh attempt, or the Run id for a
 * continuation. There is no field for an actor, a Procedure choice, a reason
 * code, a path, or anything that could grant or spend a publish — and a Run
 * whose plan would publish is never offered this form at all: its line stays
 * printed, with the reason beside it (rule 14, amended).
 */
export function RunStartForm({
  action,
  identity,
  note,
  csrfToken,
  actor,
  actorNote,
  refusal,
}: {
  action: string;
  identity:
    | { case_id: string; procedure_ref: string; resume_run_id: null }
    | { case_id: null; procedure_ref: null; resume_run_id: string };
  /**
   * The derivation's own sentence for this line — what the act is, and, for a
   * continuation, what it carries and what it re-runs (rule 15): the words
   * travel with the payload, and the control renders them where the choice is
   * made.
   */
  note: string;
  csrfToken: string;
  actor: string | undefined;
  actorNote: string;
  refusal: StudioSurfaceRefusal | undefined;
}) {
  const key = identity.resume_run_id ?? `${identity.case_id}-${identity.procedure_ref}`;
  const errorRef = useRefusalFocus(refusal);
  const errorId = `refusal-run-${key.replaceAll(/[^a-zA-Z0-9-]/g, '-')}`;

  return (
    <form className="decide" method="post" action={action}>
      <input type="hidden" name="csrf_token" value={csrfToken} />
      <input type="hidden" name="case_id" value={identity.case_id ?? ''} />
      <input type="hidden" name="procedure_ref" value={identity.procedure_ref ?? ''} />
      <input type="hidden" name="resume_run_id" value={identity.resume_run_id ?? ''} />

      <h4>
        {identity.resume_run_id
          ? 'Start the continuation the record proposes'
          : 'Start the fresh attempt the record proposes'}
      </h4>
      <p className="decide__what">
        Starting records run.started — work, not judgment: the Run runs under the Decision already
        recorded for its Case, and nothing here grants anything. It proceeds in the process serving
        this page, exactly as it would in a terminal; this page does not update while it runs, and
        reloading it shows the record as it is. Its plan performs no provider write — the server
        re-derives that freshly before starting anything, and everything the command refuses, it
        still refuses.
      </p>
      <p className="decide__what">{note}</p>

      {refusal ? (
        <p className="decide__error" id={errorId} ref={errorRef} tabIndex={-1} role="alert">
          {refusal.message}
        </p>
      ) : null}

      <p className="decide__target">
        What is started:{' '}
        {identity.resume_run_id ? (
          <>
            a NEW Run continuing <span className="mono">{identity.resume_run_id}</span>
          </>
        ) : (
          <>
            a fresh attempt of <span className="mono">{identity.case_id}</span> bound to{' '}
            <span className="mono">{identity.procedure_ref}</span>
          </>
        )}
        , started by{' '}
        <span className="mono">{actor ?? 'the actor this command was started with'}</span>.{' '}
        {actorNote}
      </p>

      <button type="submit" className="decide__submit">
        Start this Run
      </button>
    </form>
  );
}
