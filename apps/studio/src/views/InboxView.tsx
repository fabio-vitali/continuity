import { useState } from 'react';
import { studioFixture } from '@continuity/contracts';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  CopyCheck,
  FileCheck2,
  Fingerprint,
  GitMerge,
  KeyRound,
  Link2,
  Radar,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

import type { StudioViewProps } from '../studio-types';
import { findOrThrow, firstOrThrow } from '../lib/fixture';
import { formatDateTime, severityTone } from '../lib/format';
import { Badge, Button, Panel, SectionHeading, cx } from '../components/ui';

export function InboxView(props: StudioViewProps) {
  const [selectedSignalId, setSelectedSignalId] = useState('SIG-1042');
  const selectedSignal =
    studioFixture.signals.find((signal) => signal.id === selectedSignalId) ??
    firstOrThrow(studioFixture.signals, 'at least one Signal');
  const primarySignal = selectedSignal.id === 'SIG-1042';
  const primaryStatus = props.signalFlow === 'deduplicated' ? 'reviewed' : props.signalFlow;
  const duplicateSignals = studioFixture.signals.filter(
    (signal) => signal.duplicateOf === selectedSignal.id,
  );
  const matchingSignals = studioFixture.signals.filter(
    (signal) => signal.fingerprint === selectedSignal.fingerprint,
  );
  const firstObservedAt =
    matchingSignals.map((signal) => signal.receivedAt).sort()[0] ?? selectedSignal.receivedAt;
  const caseAcceptanceDecision = findOrThrow(
    studioFixture.decisions,
    (decision) => decision.id === 'DEC-CASE-42',
    'DEC-CASE-42 for Inbox replay',
  );
  const replayNewCount = props.signalFlow === 'new' ? 1 : 0;
  const feedbackSignalCount = studioFixture.signals.filter(
    (signal) => signal.type === 'run.feedback',
  ).length;

  return (
    <div className="view view--inbox">
      <SectionHeading
        eyebrow="Signal Gateway"
        title="Inbox"
        description="Review observations, correlate duplicates, and decide what deserves a Case."
        action={
          <div className="inbox-summary">
            <Badge tone="critical" dot>
              {replayNewCount} new in replay
            </Badge>
            <Badge tone="warning">
              {studioFixture.signals.filter((signal) => signal.status === 'reviewed').length}{' '}
              reviewed
            </Badge>
          </div>
        }
      />

      <div className="inbox-shell">
        <aside className="signal-list" aria-label="Signals">
          <div className="signal-list__tools">
            <label>
              <Search size={15} aria-hidden="true" />
              <span className="sr-only">Search Signals</span>
              <input placeholder="Search Signals" />
              <kbd>⌘ K</kbd>
            </label>
            <div className="filter-pills" aria-label="Signal filters">
              <button className="is-active" type="button">
                All <span>{studioFixture.signals.length}</span>
              </button>
              <button type="button">
                New <span>{replayNewCount}</span>
              </button>
              <button type="button">
                Feedback <span>{feedbackSignalCount}</span>
              </button>
            </div>
          </div>

          <div className="signal-items">
            {studioFixture.signals.map((signal) => {
              const isSelected = selectedSignal.id === signal.id;
              const displayStatus = signal.id === 'SIG-1042' ? primaryStatus : signal.status;
              return (
                <button
                  className={cx('signal-item', isSelected && 'is-selected')}
                  type="button"
                  key={signal.id}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => setSelectedSignalId(signal.id)}
                >
                  <span
                    className={cx(
                      'signal-item__severity',
                      `signal-item__severity--${signal.severity}`,
                    )}
                  />
                  <span className="signal-item__content">
                    <span className="signal-item__topline">
                      <code>{signal.id}</code>
                      <time>{formatDateTime(signal.receivedAt)}</time>
                    </span>
                    <strong>{signal.summary}</strong>
                    <small>{signal.source}</small>
                    <span className="signal-item__badges">
                      <Badge tone={severityTone(signal.severity)}>{signal.severity}</Badge>
                      <Badge tone={displayStatus === 'accepted' ? 'positive' : 'neutral'}>
                        {displayStatus}
                      </Badge>
                      {signal.duplicateCount ? (
                        <span className="duplicate-chip">
                          <CopyCheck size={11} /> +{signal.duplicateCount}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </aside>

        <main className="signal-detail">
          <header className="signal-detail__header">
            <div className="signal-detail__identity">
              <span
                className={cx('title-icon', `title-icon--${severityTone(selectedSignal.severity)}`)}
              >
                {selectedSignal.type === 'test.failed' ? (
                  <CircleAlert size={21} />
                ) : (
                  <Radar size={21} />
                )}
              </span>
              <div>
                <div className="signal-detail__eyebrow">
                  <code>{selectedSignal.id}</code>
                  <span>·</span>
                  <span>{selectedSignal.type}</span>
                  <Badge tone={severityTone(selectedSignal.severity)} dot>
                    {selectedSignal.severity}
                  </Badge>
                </div>
                <h2>{selectedSignal.summary}</h2>
                <p>{selectedSignal.description}</p>
              </div>
            </div>
            {primarySignal ? (
              <div className="signal-detail__actions">
                {props.signalFlow === 'new' ? (
                  <Button icon={CheckCircle2} variant="primary" onClick={props.reviewSignal}>
                    Review Signal
                  </Button>
                ) : null}
                {props.signalFlow === 'reviewed' ? (
                  <Button icon={GitMerge} variant="primary" onClick={props.deduplicateSignal}>
                    Deduplicate {selectedSignal.duplicateCount} matches
                  </Button>
                ) : null}
                {props.signalFlow === 'deduplicated' ? (
                  <Button icon={Sparkles} variant="primary" onClick={props.acceptSignal}>
                    Accept as Case
                  </Button>
                ) : null}
                {props.signalFlow === 'accepted' ? (
                  <Button
                    icon={ArrowRight}
                    variant="primary"
                    onClick={() => props.navigate('cases')}
                  >
                    Open CASE-42
                  </Button>
                ) : null}
              </div>
            ) : null}
          </header>

          {primarySignal ? (
            <div className="review-steps" aria-label="Signal review progress">
              <div className={cx(props.signalFlow !== 'new' && 'is-complete')}>
                <span>{props.signalFlow !== 'new' ? <Check size={13} /> : '1'}</span>
                <strong>Review</strong>
                <small>Confirm observation</small>
              </div>
              <ArrowRight size={14} aria-hidden="true" />
              <div
                className={cx(
                  ['deduplicated', 'accepted'].includes(props.signalFlow) && 'is-complete',
                )}
              >
                <span>
                  {['deduplicated', 'accepted'].includes(props.signalFlow) ? (
                    <Check size={13} />
                  ) : (
                    '2'
                  )}
                </span>
                <strong>Correlate</strong>
                <small>Merge duplicates</small>
              </div>
              <ArrowRight size={14} aria-hidden="true" />
              <div className={cx(props.signalFlow === 'accepted' && 'is-complete')}>
                <span>{props.signalFlow === 'accepted' ? <Check size={13} /> : '3'}</span>
                <strong>Accept</strong>
                <small>Create Case</small>
              </div>
            </div>
          ) : null}

          {primarySignal && props.signalFlow === 'accepted' ? (
            <div className="acceptance-record" role="status">
              <ShieldCheck size={17} aria-hidden="true" />
              <span>
                <strong>{caseAcceptanceDecision.id} recorded</strong>
                <small>
                  {caseAcceptanceDecision.reasonCode} · {caseAcceptanceDecision.basis.id}@
                  {caseAcceptanceDecision.basis.version}
                </small>
              </span>
              <Badge tone="positive">Case acceptance · approved</Badge>
            </div>
          ) : null}

          <div className="authority-banner" role="note">
            <KeyRound size={17} aria-hidden="true" />
            <div>
              <strong>No mutation authority</strong>
              <p>
                This Signal may be reviewed, correlated, or proposed as a Case. It cannot start a
                mutating Run.
              </p>
            </div>
            <Badge tone="critical">mutationAuthority: false</Badge>
          </div>

          <div className="signal-detail__grid">
            <section>
              <Panel className="signal-section">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">
                      {selectedSignal.type === 'test.failed'
                        ? 'Observed failure'
                        : 'Typed observation'}
                    </p>
                    <h3>What happened</h3>
                  </div>
                  <Badge tone={severityTone(selectedSignal.severity)}>
                    {selectedSignal.origin}
                  </Badge>
                </div>
                {selectedSignal.type === 'test.failed' ? (
                  <div className="failure-excerpt">
                    <div className="failure-excerpt__topline">
                      <FileCheck2 size={15} aria-hidden="true" />
                      <code>{selectedSignal.source}</code>
                      <span>{selectedSignal.origin}</span>
                    </div>
                    <pre>
                      <span>expect</span>(confirmation).toBeVisible({'{'} timeout: 5000 {'}'})
                      Expected: <b>visible</b>
                      Received: <b>order status “pending”</b>
                    </pre>
                  </div>
                ) : (
                  <div className="observation-summary">
                    <Radar size={17} aria-hidden="true" />
                    <div>
                      <strong>{selectedSignal.summary}</strong>
                      <p>{selectedSignal.description}</p>
                      <code>{selectedSignal.envelope.type}</code>
                    </div>
                  </div>
                )}
                <dl className="signal-facts">
                  <div>
                    <dt>First observed</dt>
                    <dd>{formatDateTime(firstObservedAt)}</dd>
                  </div>
                  <div>
                    <dt>Latest observed</dt>
                    <dd>{formatDateTime(selectedSignal.receivedAt)}</dd>
                  </div>
                  <div>
                    <dt>Consumer</dt>
                    <dd>{studioFixture.project.projectName}</dd>
                  </div>
                  <div>
                    <dt>Duplicates reported</dt>
                    <dd>{selectedSignal.duplicateCount}</dd>
                  </div>
                </dl>
              </Panel>

              {primarySignal ? (
                <Panel className="duplicate-panel">
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">Correlation candidate</p>
                      <h3>Duplicate cluster</h3>
                    </div>
                    <Badge tone="warning">
                      <GitMerge size={12} /> {selectedSignal.duplicateCount} matches
                    </Badge>
                  </div>
                  <div className="fingerprint-row">
                    <Fingerprint size={16} aria-hidden="true" />
                    <span>
                      <small>Stable fingerprint</small>
                      <code>{selectedSignal.fingerprint}</code>
                    </span>
                    <Badge tone="positive">100% exact</Badge>
                  </div>
                  <div className="duplicate-list">
                    {duplicateSignals.map((duplicate) => (
                      <div key={duplicate.id}>
                        <span className="duplicate-list__line" />
                        <span>
                          <strong>{duplicate.id}</strong>
                          <small>
                            {duplicate.source} · {formatDateTime(duplicate.receivedAt)}
                          </small>
                        </span>
                        <Badge tone="neutral">{duplicate.status}</Badge>
                      </div>
                    ))}
                    <p>
                      The adapter reported {selectedSignal.duplicateCount} duplicate observations;
                      {duplicateSignals.length} is retained as a separate Signal record in this
                      bounded fixture.
                    </p>
                  </div>
                </Panel>
              ) : null}
            </section>

            <aside>
              <Panel className="signal-section">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">Attached references</p>
                    <h3>Evidence</h3>
                  </div>
                  <Badge tone="positive">sanitized</Badge>
                </div>
                <div className="evidence-list">
                  {selectedSignal.evidenceIds.map((evidenceId) => {
                    const evidence = studioFixture.evidence.find((item) => item.id === evidenceId);
                    return (
                      <button type="button" key={evidenceId}>
                        <span className="evidence-list__icon">
                          <Link2 size={15} />
                        </span>
                        <span>
                          <strong>{evidence?.label ?? evidenceId}</strong>
                          <small>{evidence?.digest}</small>
                        </span>
                        <ChevronRight size={14} />
                      </button>
                    );
                  })}
                </div>
              </Panel>

              <Panel className="signal-section">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">Structured envelope</p>
                    <h3>Provenance</h3>
                  </div>
                  <Badge tone="neutral">CloudEvents {selectedSignal.envelope.specversion}</Badge>
                </div>
                <dl className="provenance-list">
                  <div>
                    <dt>Envelope ID</dt>
                    <dd>
                      <code>{selectedSignal.envelope.id}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Source</dt>
                    <dd>
                      <code>{selectedSignal.envelope.source}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Subject</dt>
                    <dd>{selectedSignal.envelope.subject}</dd>
                  </div>
                  <div>
                    <dt>Type</dt>
                    <dd>
                      <code>{selectedSignal.envelope.type}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Correlation</dt>
                    <dd>
                      <code>{selectedSignal.envelope.correlationid}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Causation</dt>
                    <dd>
                      <code>{selectedSignal.envelope.causationid}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Trace context</dt>
                    <dd>
                      <code>{selectedSignal.envelope.traceparent}</code>
                    </dd>
                  </div>
                  <div>
                    <dt>Received</dt>
                    <dd>{formatDateTime(selectedSignal.envelope.time)}</dd>
                  </div>
                </dl>
              </Panel>

              {selectedSignal.type === 'run.feedback' ? (
                <Panel className="signal-section feedback-guard-panel" accent="warning">
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">Recursion guard</p>
                      <h3>Feedback controls</h3>
                    </div>
                    <Badge tone="positive">
                      circuit {studioFixture.feedbackGuard.circuitBreaker}
                    </Badge>
                  </div>
                  <p>
                    Depth {studioFixture.feedbackGuard.feedbackDepth} /{' '}
                    {studioFixture.feedbackGuard.maximumDepth} · deduplicated for{' '}
                    {studioFixture.feedbackGuard.deduplicationWindow} ·{' '}
                    {studioFixture.feedbackGuard.rateLimit}.
                  </p>
                </Panel>
              ) : null}
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}
