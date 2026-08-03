import type {
  StudioCase,
  StudioProposals,
  StudioSignal,
  StudioSurface,
} from '@continuity/contracts/runtime';

import { CommandLine } from '../components/CommandLine';
import { SignalRecordingForm } from '../components/ProposalForms';
import {
  Chip,
  Disclosure,
  Empty,
  KeyValue,
  KeyValues,
  Note,
  Panel,
  Register,
  StateChip,
} from '../components/ui';
import { plural, when } from '../lib/format';

/**
 * **Signals** — _what was observed, and what is an ask rather than a
 * permission?_
 *
 * Rule 9 is the one that matters here: an external mutable field is never
 * accepted scope. A tracker item's identity is its immutable node id; its title
 * is what was **observed** at the moment it was read, and the tracker owns the
 * current text. What a person agreed to is on the Case, not here.
 *
 * Since increment 33 this view also shows the committed Signal envelopes the
 * record proposes recording (ADR-0056 D-B): person-authored asks in the
 * project's own tree, whose fingerprints the ledger has not captured. The
 * envelope is shown whole, and in served mode the control reads "Record this
 * Signal" — the write it performs, which records no Decision (rule 13).
 */
export function SignalsView({
  signals,
  cases,
  proposals,
  actorNote,
  surface,
}: {
  signals: readonly StudioSignal[];
  cases: readonly StudioCase[];
  proposals: StudioProposals;
  actorNote: string;
  surface: StudioSurface;
}) {
  /**
   * Newest first (the owner's third ask, 2026-08-02): a rendering order over
   * the `received_at` every Signal already carries, nothing re-derived.
   */
  const sortedSignals = signals.toSorted((a, b) => b.received_at.localeCompare(a.received_at));

  /**
   * The owner's second ask, applied to the view the first pass did not reach:
   * completed objects sit among the live ones and take the attention away
   * from them. A Signal carries no field saying it was answered; what says
   * so is a Case's own `signal_ids` — the Signals a person opened it from.
   * Split into the two groups a default rendering needs, and hold the
   * answered one back behind a disclosure that says how many and still
   * offers it whole.
   */
  const answeredSignalIds = new Set(cases.flatMap((entry) => entry.signal_ids));
  const openSignals = sortedSignals.filter((signal) => !answeredSignalIds.has(signal.signal_id));
  const answeredSignals = sortedSignals.filter((signal) => answeredSignalIds.has(signal.signal_id));

  /**
   * The same pairing `answeredSignalIds` already reads, kept whole instead of
   * collapsed to a Set: the Case that answers a Signal is this pairing's other
   * side, not a fact this view derives anew.
   */
  const answeringCase = new Map(
    cases.flatMap((entry) => entry.signal_ids.map((signalId) => [signalId, entry] as const)),
  );

  const renderSignal = (signal: StudioSignal) => {
    const answeredBy = answeringCase.get(signal.signal_id);
    return (
      <Panel key={signal.signal_id} as="article" id={`signal-${signal.signal_id}`}>
        <div className="panel__head">
          <h3>{signal.summary}</h3>
          <span className="chips">
            <StateChip label="type" value={signal.type} />
            <Chip tone="warning">no mutation authority</Chip>
            <Register of="observed" />
          </span>
        </div>

        <KeyValues>
          <KeyValue label="Signal" mono>
            {signal.signal_id}
          </KeyValue>
          <KeyValue label="Observed">{when(signal.received_at)}</KeyValue>
          <KeyValue label="Source" mono>
            {signal.source || '—'}
          </KeyValue>
          <KeyValue label="Subject">{signal.subject || '—'}</KeyValue>
          <KeyValue label="Fingerprint" mono>
            {signal.fingerprint}
          </KeyValue>
          {answeredBy ? (
            <KeyValue label="Case opened from this Signal" mono>
              <a href={`#case-${answeredBy.case_id}`}>{answeredBy.case_id}</a>
            </KeyValue>
          ) : null}
        </KeyValues>

        <Note>{signal.authority_note}</Note>
        <Note tight>{signal.deduplication_note}</Note>

        {signal.external_ref ? (
          <Panel nested as="div">
            <span className="chips">
              <Chip>{signal.external_ref.provider}</Chip>
              <Register of="observed" />
            </span>
            <KeyValues>
              <KeyValue label="Identity (immutable)" mono>
                {signal.external_ref.item_id}
              </KeyValue>
              <KeyValue label="Container (mutable display)" mono>
                {signal.external_ref.container}
              </KeyValue>
              <KeyValue label="Number (mutable display)" mono>
                {signal.external_ref.display_key}
              </KeyValue>
              <KeyValue label="Link" mono>
                {signal.external_ref.url}
              </KeyValue>
            </KeyValues>
            <Note>{signal.external_ref.identity_note}</Note>
            <Note tight>{signal.external_ref.mutability_note}</Note>
            <Note tight>{signal.external_ref.authority_note}</Note>
          </Panel>
        ) : null}
      </Panel>
    );
  };

  return (
    <section className="view" id="signals" aria-labelledby="signals-heading">
      <header className="view__head">
        <h2 id="signals-heading">Signals</h2>
        <p className="view__question">
          What was observed, and what is an ask rather than a permission?{' '}
          {plural(signals.length, 'Signal', 'Signals')} in the record.
        </p>
      </header>

      {sortedSignals.length === 0 ? (
        <Empty>No Signal has been recorded in this project yet.</Empty>
      ) : (
        <>
          {openSignals.length === 0 ? (
            <Empty>
              No Signal is still asking right now; every Signal in the record has a Case opened from
              it, below.
            </Empty>
          ) : (
            openSignals.map(renderSignal)
          )}

          <Disclosure
            summary={`Signals already answered (${answeredSignals.length}), held back from the ones still asking`}
          >
            {answeredSignals.length === 0 ? (
              <Empty>No Signal has a Case opened from it yet.</Empty>
            ) : (
              answeredSignals.map(renderSignal)
            )}
          </Disclosure>
        </>
      )}

      {proposals.signals.map((proposal) => (
        <Panel key={proposal.digest} as="article">
          <div className="panel__head">
            <h3>Committed Signal envelope awaiting recording</h3>
            <span className="chips">
              <StateChip label="type" value={proposal.type} />
              <Chip tone="warning">awaits a person</Chip>
              <Register of="derived" />
            </span>
          </div>
          <KeyValues>
            <KeyValue label="Summary">{proposal.summary}</KeyValue>
            <KeyValue label="Source" mono>
              {proposal.source || '—'}
            </KeyValue>
            <KeyValue label="Subject">{proposal.subject || '—'}</KeyValue>
            <KeyValue label="Fingerprint" mono>
              {proposal.fingerprint}
            </KeyValue>
            <KeyValue label="Committed at" mono>
              {proposal.location}
            </KeyValue>
          </KeyValues>
          <Note>
            A person committed this envelope in the project’s own tree, and its fingerprint is not
            in the ledger. Recording it records no Decision: the Signal enters validated,
            deduplicated, and with no authority.
          </Note>
          {surface.mode === 'served' &&
          surface.csrf_token !== undefined &&
          proposal.next_command.complete &&
          proposal.next_command.act === 'signal-recording' ? (
            <SignalRecordingForm
              action="/signal/recording"
              envelopeDigest={proposal.digest}
              csrfToken={surface.csrf_token}
              actor={surface.actor}
              actorNote={actorNote}
              refusal={
                surface.refusal?.proposal_ref === proposal.digest ? surface.refusal : undefined
              }
            />
          ) : (
            <CommandLine next={proposal.next_command} />
          )}
        </Panel>
      ))}
    </section>
  );
}
