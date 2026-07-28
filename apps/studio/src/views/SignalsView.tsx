import type { StudioSignal } from '@continuity/contracts/runtime';

import {
  Chip,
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
 */
export function SignalsView({ signals }: { signals: readonly StudioSignal[] }) {
  return (
    <section className="view" id="signals" aria-labelledby="signals-heading">
      <header className="view__head">
        <h2 id="signals-heading">Signals</h2>
        <p className="view__question">
          What was observed, and what is an ask rather than a permission?{' '}
          {plural(signals.length, 'Signal', 'Signals')} in the record.
        </p>
      </header>

      {signals.length === 0 ? (
        <Empty>No Signal has been recorded in this project yet.</Empty>
      ) : (
        signals.map((signal) => (
          <Panel key={signal.signal_id} as="article">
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
        ))
      )}
    </section>
  );
}
