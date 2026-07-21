import { useState } from 'react';
import { studioFixture } from '@continuity/contracts';
import {
  Activity,
  ArrowDownToLine,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock3,
  FileCheck2,
  FileDiff,
  Filter,
  GitBranch,
  Inbox,
  ListRestart,
  ScanSearch,
  Search,
  ShieldCheck,
  TerminalSquare,
} from 'lucide-react';

import type { StudioViewProps } from '../studio-types';
import { findOrThrow } from '../lib/fixture';
import { formatDateTime, formatDuration, formatTime, runTone, sentenceCase } from '../lib/format';
import { Badge, Button, Panel, SectionHeading } from '../components/ui';

type HistoryFilter = 'all' | 'runs' | 'decisions' | 'signals';

export function HistoryView(props: StudioViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const failedRun = findOrThrow(
    studioFixture.runs,
    (run) => run.id === 'RUN-42-0',
    'RUN-42-0 for History',
  );
  const pendingDecision = findOrThrow(
    studioFixture.decisions,
    (decision) => decision.id === 'DEC-42-A',
    'DEC-42-A for History',
  );
  const primarySignal = findOrThrow(
    studioFixture.signals,
    (signal) => signal.id === 'SIG-1042',
    'SIG-1042 for History',
  );
  const feedbackSignal = findOrThrow(
    studioFixture.signals,
    (signal) => signal.id === 'SIG-1048',
    'SIG-1048 for History',
  );
  const failedEvent = findOrThrow(
    failedRun.timeline,
    (event) => event.reasonCode === 'REQUIRED_CHECK_FAILED',
    'required Check failure event for History',
  );
  const feedbackEvent = findOrThrow(
    failedRun.timeline,
    (event) => event.kind === 'feedback',
    'feedback event for History',
  );
  const effectEvent = findOrThrow(
    failedRun.timeline,
    (event) => event.kind === 'effect',
    'effect event for History',
  );
  const fileEffect = findOrThrow(
    failedRun.effects,
    (effect) => effect.type === 'file-change',
    'file-change effect for History',
  );
  const proofReferenceCount = new Set(failedRun.checks.flatMap((check) => check.proofIds)).size;
  const historyRecordCount =
    studioFixture.runs.length +
    studioFixture.decisions.length +
    studioFixture.signals.length +
    studioFixture.runs.reduce((total, run) => total + run.timeline.length, 0);

  return (
    <div className="view view--history">
      <SectionHeading
        eyebrow="Immutable product truth"
        title="History"
        description="A correlated account of what was observed, decided, attempted, and proven."
        action={
          <Button
            icon={ArrowDownToLine}
            variant="secondary"
            onClick={() => props.openRun('RUN-42-0')}
          >
            Preview bundle
          </Button>
        }
      />

      <div className="history-toolbar">
        <div className="history-filters" role="group" aria-label="History filters">
          {(
            [
              ['all', 'All records', historyRecordCount],
              ['runs', 'Run chain', failedRun.timeline.length],
              ['decisions', 'Decisions', studioFixture.decisions.length],
              ['signals', 'Signals', studioFixture.signals.length],
            ] as const
          ).map(([id, label, count]) => (
            <button
              type="button"
              key={id}
              className={filter === id ? 'is-active' : undefined}
              onClick={() => setFilter(id)}
            >
              {label}
              <span>{count}</span>
            </button>
          ))}
        </div>
        <div className="history-search">
          <label>
            <Search size={15} />
            <span className="sr-only">Search history</span>
            <input placeholder="Search IDs, reason codes…" />
          </label>
          <Button size="small" icon={Filter}>
            Filters
          </Button>
        </div>
      </div>

      <div className="history-layout">
        <main>
          {filter === 'all' || filter === 'runs' ? (
            <section className="history-day" aria-labelledby="today-heading">
              <div className="history-day__heading">
                <h2 id="today-heading">Today</h2>
                <span>July 20, 2026</span>
              </div>
              <Panel className="history-event history-event--decision" as="article">
                <time>{formatTime(pendingDecision.requestedAt)}</time>
                <span className="history-event__rail">
                  <ShieldCheck size={15} />
                  <i />
                </span>
                <div className="history-event__body">
                  <div className="history-event__topline">
                    <span>
                      <Badge tone="warning">Decision</Badge>
                      <strong>{pendingDecision.summary}</strong>
                    </span>
                    <code>{pendingDecision.id}</code>
                  </div>
                  <p>
                    {pendingDecision.requestedBy} applied {pendingDecision.basis.id}@
                    {pendingDecision.basis.version}.
                  </p>
                  <div className="history-event__meta">
                    <span>
                      <GitBranch size={12} /> {failedRun.caseId}
                    </span>
                    <span>
                      <Activity size={12} /> {pendingDecision.target.id}
                    </span>
                    <code>{pendingDecision.reasonCode}</code>
                  </div>
                </div>
                <Button size="small" variant="ghost" onClick={() => props.navigate('cases')}>
                  Review <ChevronRight size={13} />
                </Button>
              </Panel>

              <Panel className="history-event history-event--failed" as="article">
                <time>{formatTime(failedEvent.at)}</time>
                <span className="history-event__rail">
                  <CircleAlert size={15} />
                  <i />
                </span>
                <div className="history-event__body">
                  <div className="history-event__topline">
                    <span>
                      <Badge tone="critical">Run failed</Badge>
                      <strong>Required checkout proof was not satisfied</strong>
                    </span>
                    <code>{failedRun.id}</code>
                  </div>
                  <p>
                    Attempt {failedRun.attempt} ended failed closed after{' '}
                    {failedRun.steps.reduce((total, step) => total + (step.retry ?? 0), 0)} bounded
                    retry; source effects and {proofReferenceCount} unique Proof references remain
                    inspectable.
                  </p>
                  <div className="history-event__meta">
                    <span>
                      <Clock3 size={12} /> {formatDuration(failedRun.durationMs)}
                    </span>
                    <span>
                      <FileCheck2 size={12} />{' '}
                      {failedRun.checks.filter((check) => check.status === 'passed').length} passed
                      · {failedRun.checks.filter((check) => check.status === 'failed').length}{' '}
                      failed
                    </span>
                    <code>{failedEvent.reasonCode}</code>
                  </div>
                </div>
                <Button size="small" variant="primary" onClick={() => props.openRun(failedRun.id)}>
                  Inspect Run <ChevronRight size={13} />
                </Button>
              </Panel>

              <Panel className="history-event history-event--feedback" as="article">
                <time>{formatTime(feedbackEvent.at)}</time>
                <span className="history-event__rail">
                  <GitBranch size={15} />
                  <i />
                </span>
                <div className="history-event__body">
                  <div className="history-event__topline">
                    <span>
                      <Badge tone="warning">Feedback</Badge>
                      <strong>{feedbackSignal.summary}</strong>
                    </span>
                    <code>{feedbackSignal.id}</code>
                  </div>
                  <p>{feedbackSignal.description}</p>
                  <div className="history-event__meta">
                    <span>
                      Depth {studioFixture.feedbackGuard.feedbackDepth} /{' '}
                      {studioFixture.feedbackGuard.maximumDepth}
                    </span>
                    <span>circuit breaker {studioFixture.feedbackGuard.circuitBreaker}</span>
                    <code>{feedbackEvent.reasonCode}</code>
                  </div>
                </div>
                <Button size="small" variant="ghost" onClick={() => props.navigate('inbox')}>
                  View Signal <ChevronRight size={13} />
                </Button>
              </Panel>

              <Panel className="history-event history-event--effect" as="article">
                <time>{formatTime(effectEvent.at)}</time>
                <span className="history-event__rail">
                  <FileDiff size={15} />
                  <i />
                </span>
                <div className="history-event__body">
                  <div className="history-event__topline">
                    <span>
                      <Badge tone="accent">Effect</Badge>
                      <strong>{fileEffect.summary}</strong>
                    </span>
                    <code>{fileEffect.id}</code>
                  </div>
                  <p>{fileEffect.files?.join(' · ')}.</p>
                  <div className="history-event__meta">
                    <span>{fileEffect.reversible ? 'reversible' : 'not reversible'}</span>
                    <span>{fileEffect.files?.length ?? 0} files</span>
                    <code>{effectEvent.stepId}</code>
                  </div>
                </div>
                <Button size="small" variant="ghost" onClick={() => props.openRun(failedRun.id)}>
                  Trace effect <ChevronRight size={13} />
                </Button>
              </Panel>

              <Panel className="history-event history-event--signal" as="article">
                <time>{formatTime(primarySignal.receivedAt)}</time>
                <span className="history-event__rail">
                  <Inbox size={15} />
                  <i />
                </span>
                <div className="history-event__body">
                  <div className="history-event__topline">
                    <span>
                      <Badge tone="critical">Signal</Badge>
                      <strong>{primarySignal.summary}</strong>
                    </span>
                    <code>{primarySignal.id}</code>
                  </div>
                  <p>{primarySignal.description}</p>
                  <div className="history-event__meta">
                    <span>
                      <TerminalSquare size={12} /> {primarySignal.source}
                    </span>
                    <span>
                      <ListRestart size={12} /> {primarySignal.duplicateCount} duplicates
                    </span>
                    <code>{primarySignal.type}</code>
                  </div>
                </div>
                <Button size="small" variant="ghost" onClick={() => props.navigate('inbox')}>
                  View <ChevronRight size={13} />
                </Button>
              </Panel>
            </section>
          ) : null}

          {filter === 'decisions' ? (
            <Panel className="history-filter-empty">
              <ShieldCheck size={24} />
              <h3>{studioFixture.decisions.length} Decisions in this fixture</h3>
              <p>
                {
                  studioFixture.decisions.filter((decision) => decision.status === 'approved')
                    .length
                }{' '}
                approved and{' '}
                {studioFixture.decisions.filter((decision) => decision.status === 'pending').length}{' '}
                pending across Case, Run, and Profile targets.
              </p>
              <Button onClick={() => props.navigate('cases')}>Open current Decision</Button>
            </Panel>
          ) : null}
          {filter === 'signals' ? (
            <Panel className="history-filter-empty">
              <Inbox size={24} />
              <h3>{studioFixture.signals.length} Signal records in this fixture</h3>
              <p>Test, scan, and bounded feedback origins share the same typed envelope.</p>
              <Button onClick={() => props.navigate('inbox')}>Open Signal Inbox</Button>
            </Panel>
          ) : null}
        </main>

        <aside>
          <Panel className="history-run-summary">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Selected chain</p>
                <h3>{failedRun.context.runId}</h3>
              </div>
              <Badge tone={runTone(failedRun.status)} dot>
                {sentenceCase(failedRun.status)}
              </Badge>
            </div>
            <div className="run-summary-chain">
              <div>
                <span className="run-summary-chain__node run-summary-chain__node--critical">
                  <Inbox size={14} />
                </span>
                <span>
                  <small>Signal</small>
                  <strong>{failedRun.context.signalId}</strong>
                </span>
              </div>
              <i />
              <div>
                <span className="run-summary-chain__node">
                  <GitBranch size={14} />
                </span>
                <span>
                  <small>Case</small>
                  <strong>{failedRun.context.caseId}</strong>
                </span>
              </div>
              <i />
              <div>
                <span className="run-summary-chain__node run-summary-chain__node--warning">
                  <ShieldCheck size={14} />
                </span>
                <span>
                  <small>Decision</small>
                  <strong>{failedRun.context.decisionId}</strong>
                </span>
              </div>
              <i />
              <div>
                <span className="run-summary-chain__node run-summary-chain__node--critical">
                  <Activity size={14} />
                </span>
                <span>
                  <small>Run</small>
                  <strong>{failedRun.context.runId}</strong>
                </span>
              </div>
            </div>
            <dl>
              <div>
                <dt>Procedure</dt>
                <dd>
                  <code>
                    {failedRun.procedureId}@{failedRun.procedureVersion}
                  </code>
                </dd>
              </div>
              <div>
                <dt>Trace</dt>
                <dd>
                  <code>{failedRun.context.traceId.slice(0, 16)}…</code>
                </dd>
              </div>
              <div>
                <dt>Capture</dt>
                <dd>
                  <Badge tone="violet">{failedRun.capturePolicy}</Badge>
                </dd>
              </div>
              <div>
                <dt>Diagnostic expiry</dt>
                <dd>
                  {failedRun.diagnosticExpiresAt
                    ? formatDateTime(failedRun.diagnosticExpiresAt)
                    : '—'}
                </dd>
              </div>
            </dl>
            <Button variant="primary" onClick={() => props.openRun(failedRun.id)}>
              Open full explanation
            </Button>
          </Panel>

          <Panel className="truth-plane-card">
            <div className="truth-plane-card__icon">
              <CheckCircle2 size={18} />
            </div>
            <p className="eyebrow">Product truth</p>
            <h3>Always retained</h3>
            <p>
              Transitions, Decisions, effects, Checks, and Proof do not depend on UI verbosity or
              optional telemetry export.
            </p>
            <div>
              <span>
                {studioFixture.diagnosticBundle.requiredTruthRecordCount} required records
              </span>
              <Badge tone="positive">complete</Badge>
            </div>
          </Panel>

          <Panel className="scan-history-card">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Earlier today</p>
                <h3>Project rescan</h3>
              </div>
              <ScanSearch size={17} />
            </div>
            <p>
              {studioFixture.project.facts.length} sourced facts ·{' '}
              {studioFixture.project.proposedDiff.length} proposed changes · no silent profile
              writes.
            </p>
            <Button size="small" variant="ghost" onClick={() => props.navigate('project')}>
              Review Profile diff
            </Button>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
