import { useState } from 'react';
import { studioFixture } from '@continuity/contracts';
import {
  Activity,
  ArrowRight,
  Bot,
  ChevronRight,
  CircleAlert,
  CircleDot,
  Clock3,
  FileCheck2,
  FileCode2,
  GitBranch,
  KeyRound,
  Link2,
  ListFilter,
  Network,
  Play,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TerminalSquare,
} from 'lucide-react';

import type { StudioViewProps } from '../studio-types';
import { findOrThrow, firstOrThrow } from '../lib/fixture';
import {
  checkTone,
  formatDateTime,
  formatDuration,
  caseTone,
  runTone,
  sentenceCase,
} from '../lib/format';
import { Badge, Button, CheckMark, Panel, SectionHeading, cx } from '../components/ui';
import { DecisionPanel } from '../components/DecisionPanel';

type CaseTab = 'overview' | 'runs' | 'proof' | 'provenance';

export function CasesView(props: StudioViewProps) {
  const [activeTab, setActiveTab] = useState<CaseTab>('overview');
  const [selectedCaseId, setSelectedCaseId] = useState('CASE-42');
  const caseRecord =
    studioFixture.cases.find((item) => item.id === selectedCaseId) ??
    firstOrThrow(studioFixture.cases, 'at least one Case');
  const failedRun = findOrThrow(
    studioFixture.runs,
    (run) => run.id === 'RUN-42-0',
    'RUN-42-0 for Cases',
  );
  const pendingRun = findOrThrow(
    studioFixture.runs,
    (run) => run.id === 'RUN-42-A',
    'RUN-42-A for Cases',
  );
  const procedure = firstOrThrow(studioFixture.procedures, 'at least one Procedure');
  const originSignal = findOrThrow(
    studioFixture.signals,
    (signal) => signal.id === failedRun.signalId,
    `Signal ${failedRun.signalId} for Cases`,
  );
  const feedbackCheck = findOrThrow(
    failedRun.checks,
    (check) => check.feedbackSignalId !== undefined,
    'feedback-producing Check for Cases',
  );
  const feedbackSignal = findOrThrow(
    studioFixture.signals,
    (signal) => signal.id === feedbackCheck.feedbackSignalId,
    `Signal ${String(feedbackCheck.feedbackSignalId)} for feedback Check`,
  );
  const historicalDecision = findOrThrow(
    studioFixture.decisions,
    (decision) => decision.id === failedRun.decisionId,
    `Decision ${failedRun.decisionId} for previous Run`,
  );
  const pendingDecision = findOrThrow(
    studioFixture.decisions,
    (decision) => decision.id === pendingRun.decisionId,
    `Decision ${pendingRun.decisionId} for pending Run`,
  );
  const acceptanceDecision = findOrThrow(
    studioFixture.decisions,
    (decision) => decision.kind === 'case-acceptance' && decision.target.id === 'CASE-42',
    'Case acceptance Decision for CASE-42',
  );

  return (
    <div className="view view--cases">
      <SectionHeading
        eyebrow="Durable work"
        title="Cases"
        description="Outcomes, execution attempts, decisions, and proof stay together."
        action={
          <Button icon={Sparkles} variant="primary" onClick={props.runProcedure}>
            New Case
          </Button>
        }
      />

      <div className="cases-shell">
        <aside className="case-list" aria-label="Cases">
          <div className="case-list__tools">
            <label>
              <Search size={15} aria-hidden="true" />
              <span className="sr-only">Search Cases</span>
              <input placeholder="Search Cases" />
            </label>
            <button type="button" aria-label="Filter Cases">
              <ListFilter size={16} />
            </button>
          </div>
          {[
            {
              label: 'Open',
              items: studioFixture.cases.filter((item) => item.stage !== 'complete'),
            },
            {
              label: 'Completed',
              items: studioFixture.cases.filter((item) => item.stage === 'complete'),
            },
          ]
            .filter((group) => group.items.length > 0)
            .map((group) => (
              <div key={group.label}>
                <div className="case-group-label">
                  <span>{group.label}</span>
                  <span>{group.items.length}</span>
                </div>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cx('case-list-item', selectedCaseId === item.id && 'is-selected')}
                    onClick={() => {
                      setSelectedCaseId(item.id);
                      setActiveTab('overview');
                    }}
                  >
                    <span
                      className={cx('case-list-item__priority', `priority--${item.priority}`)}
                    />
                    <span className="case-list-item__content">
                      <span className="case-list-item__topline">
                        <code>{item.id}</code>
                        <Badge tone={caseTone(item.stage)}>{sentenceCase(item.stage)}</Badge>
                      </span>
                      <strong>{item.title}</strong>
                      <small>{item.outcome}</small>
                      <span className="case-list-item__meta">
                        <span>
                          <Activity size={12} /> {item.runIds.length} Runs
                        </span>
                        <span>
                          <FileCheck2 size={12} /> {item.checkIds.length} Checks
                        </span>
                      </span>
                    </span>
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
            ))}
        </aside>

        <main className="case-detail">
          <header className="case-detail__header">
            <div className="case-detail__title">
              <div className="case-detail__topline">
                <code>{caseRecord.id}</code>
                <Badge tone={caseTone(caseRecord.stage)} dot>
                  {sentenceCase(caseRecord.stage)}
                </Badge>
                <Badge tone="critical">{caseRecord.priority} priority</Badge>
                <span>Created {formatDateTime(caseRecord.createdAt)}</span>
              </div>
              <h2>{caseRecord.title}</h2>
              <p>{caseRecord.outcome}</p>
            </div>
            {caseRecord.id === 'CASE-42' ? (
              <div className="case-detail__header-actions">
                <Button variant="ghost" icon={Activity} onClick={() => props.openRun('RUN-42-0')}>
                  Inspect previous terminal Run
                </Button>
                <Button variant="primary" icon={ShieldCheck} onClick={() => setActiveTab('runs')}>
                  Review Decision
                </Button>
              </div>
            ) : null}
          </header>

          <nav className="detail-tabs" aria-label="Case sections">
            {(
              [
                ['overview', 'Overview', Target],
                ['runs', `Runs · ${caseRecord.runIds.length}`, Activity],
                ['proof', `Checks & Proof · ${caseRecord.checkIds.length}`, FileCheck2],
                ['provenance', 'Provenance', Network],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                type="button"
                key={id}
                className={activeTab === id ? 'is-active' : undefined}
                aria-current={activeTab === id ? 'page' : undefined}
                disabled={caseRecord.id !== 'CASE-42' && id !== 'overview'}
                onClick={() => setActiveTab(id)}
              >
                <Icon size={15} /> {label}
              </button>
            ))}
          </nav>

          <div className="case-detail__body">
            {activeTab === 'overview' ? (
              <div className="case-overview">
                <div className="case-overview__main">
                  <Panel className="outcome-card" accent="accent">
                    <span className="outcome-card__icon">
                      <Target size={19} />
                    </span>
                    <div>
                      <p className="eyebrow">Intended outcome</p>
                      <h3>{caseRecord.outcome}</h3>
                    </div>
                  </Panel>

                  <Panel className="completion-card">
                    <div className="panel-heading">
                      <div>
                        <p className="eyebrow">Definition of done</p>
                        <h3>Completion conditions</h3>
                      </div>
                      <Badge tone="warning">0 / {caseRecord.completionConditions.length} met</Badge>
                    </div>
                    <div className="condition-list">
                      {caseRecord.completionConditions.map((condition) => (
                        <div key={condition.id}>
                          <CheckMark state="pending" />
                          <span>
                            <strong>{condition.statement}</strong>
                            <small>{condition.checkIds.join(' · ')}</small>
                          </span>
                          <Badge tone="neutral">pending</Badge>
                        </div>
                      ))}
                    </div>
                  </Panel>

                  {caseRecord.id === 'CASE-42' ? (
                    <DecisionPanel
                      compact
                      decision={pendingDecision}
                      run={pendingRun}
                      modelCatalog={studioFixture.modelCatalog}
                      caseAcceptanceDecisionId={acceptanceDecision.id}
                      decisionStatus={props.decisionStatus}
                      runStatus={props.runStatus}
                      onApprove={props.approveRun}
                      onReject={props.rejectRun}
                      onResetDecision={props.resetDecision}
                      onPause={props.pauseRun}
                      onInterrupt={props.interruptRun}
                      onResume={props.resumeRun}
                      locked={props.signalFlow !== 'accepted'}
                    />
                  ) : null}
                </div>

                <aside className="case-overview__aside">
                  <Panel className="scope-card">
                    <div className="panel-heading">
                      <div>
                        <p className="eyebrow">Approved boundary</p>
                        <h3>Scope</h3>
                      </div>
                      <Badge tone="neutral">{caseRecord.scope.length} paths</Badge>
                    </div>
                    <div className="scope-list">
                      {caseRecord.scope.map((path) => (
                        <code key={path}>
                          <FileCode2 size={13} /> {path}
                        </code>
                      ))}
                    </div>
                  </Panel>

                  {caseRecord.id === 'CASE-42' ? (
                    <Panel className="procedure-card">
                      <div className="procedure-card__heading">
                        <span className="title-icon title-icon--violet">
                          <Bot size={18} />
                        </span>
                        <div>
                          <p className="eyebrow">Selected Procedure</p>
                          <h3>{procedure.name}</h3>
                        </div>
                      </div>
                      <p>{procedure.description}</p>
                      <dl>
                        <div>
                          <dt>Version</dt>
                          <dd>
                            <code>{procedure.version}</code>
                          </dd>
                        </div>
                        <div>
                          <dt>Source</dt>
                          <dd>{procedure.source}</dd>
                        </div>
                        <div>
                          <dt>Effects</dt>
                          <dd>
                            <Badge tone="warning">mutating</Badge>
                          </dd>
                        </div>
                      </dl>
                      <Button variant="ghost" onClick={() => props.navigate('automations')}>
                        Inspect Procedure <ArrowRight size={14} />
                      </Button>
                    </Panel>
                  ) : (
                    <Panel className="procedure-card">
                      <p className="eyebrow">Procedure selection</p>
                      <h3>Not selected</h3>
                      <p>
                        This proposed feedback Case needs human review before a Procedure is bound.
                      </p>
                      <Badge tone="warning">proposal only</Badge>
                    </Panel>
                  )}

                  <Panel className="relationship-card">
                    <div className="panel-heading">
                      <div>
                        <p className="eyebrow">Connected work</p>
                        <h3>Relationships</h3>
                      </div>
                    </div>
                    {caseRecord.relationships.map((relationship) => (
                      <button type="button" key={`${relationship.type}-${relationship.targetId}`}>
                        <span className="relationship-card__icon">
                          <GitBranch size={15} />
                        </span>
                        <span>
                          <small>{sentenceCase(relationship.type)}</small>
                          <strong>{relationship.label}</strong>
                        </span>
                        <code>{relationship.targetId}</code>
                      </button>
                    ))}
                  </Panel>
                </aside>
              </div>
            ) : null}

            {activeTab === 'runs' ? (
              <div className="runs-view">
                <div className="runs-view__intro">
                  <div>
                    <p className="eyebrow">Durable attempts</p>
                    <h3>Execution history</h3>
                    <p>Each Run keeps its own approval, effects, Checks, and explanation.</p>
                  </div>
                  <Badge tone="neutral">{caseRecord.runIds.length} attempts</Badge>
                </div>
                <div className="run-attempts">
                  <Panel className="run-attempt run-attempt--active" accent="warning">
                    <div className="run-attempt__topline">
                      <span>
                        <CircleDot size={15} />
                        <code>{pendingRun.id}</code>
                        <Badge tone={runTone(props.runStatus)} dot>
                          {sentenceCase(props.runStatus)}
                        </Badge>
                      </span>
                      <span>
                        Attempt {pendingRun.attempt} · Procedure {pendingRun.procedureVersion}
                      </span>
                    </div>
                    <div className="run-attempt__main">
                      <div>
                        <h3>Restore checkout confirmation flow</h3>
                        <p>
                          Revised proposal accounts for worker readiness evidence from attempt 1.
                        </p>
                      </div>
                      <Button variant="ghost" onClick={() => setActiveTab('runs')}>
                        Review scope
                      </Button>
                    </div>
                    <DecisionPanel
                      compact
                      decision={pendingDecision}
                      run={pendingRun}
                      modelCatalog={studioFixture.modelCatalog}
                      caseAcceptanceDecisionId={acceptanceDecision.id}
                      decisionStatus={props.decisionStatus}
                      runStatus={props.runStatus}
                      onApprove={props.approveRun}
                      onReject={props.rejectRun}
                      onResetDecision={props.resetDecision}
                      onPause={props.pauseRun}
                      onInterrupt={props.interruptRun}
                      onResume={props.resumeRun}
                      locked={props.signalFlow !== 'accepted'}
                    />
                  </Panel>

                  <Panel className="run-attempt run-attempt--failed">
                    <div className="run-attempt__topline">
                      <span>
                        <CircleAlert size={15} />
                        <code>{failedRun.id}</code>
                        <Badge tone="critical" dot>
                          Failed
                        </Badge>
                      </span>
                      <span>
                        Attempt {failedRun.attempt} · {formatDuration(failedRun.durationMs)} ·
                        Procedure {failedRun.procedureVersion}
                      </span>
                    </div>
                    <div className="run-attempt__main">
                      <div>
                        <h3>Required browser proof failed</h3>
                        <p>
                          {failedRun.checks.filter((check) => check.status === 'passed').length}{' '}
                          Checks passed;{' '}
                          {failedRun.checks.filter((check) => check.status === 'failed').length}{' '}
                          failed after{' '}
                          {failedRun.steps.reduce((total, step) => total + (step.retry ?? 0), 0)}{' '}
                          bounded retry.
                        </p>
                      </div>
                      <Button variant="primary" onClick={() => props.openRun(failedRun.id)}>
                        Open Run Inspector
                      </Button>
                    </div>
                    <div className="run-attempt__steps">
                      {failedRun.steps.map((step) => (
                        <span
                          key={step.id}
                          className={step.status === 'failed' ? 'is-failed' : 'is-passed'}
                        >
                          {step.executor === 'command' ? (
                            <TerminalSquare size={12} />
                          ) : step.executor === 'inference' ? (
                            <Bot size={12} />
                          ) : (
                            <FileCheck2 size={12} />
                          )}
                          {step.title}
                        </span>
                      ))}
                    </div>
                  </Panel>
                </div>
              </div>
            ) : null}

            {activeTab === 'proof' ? (
              <div className="case-proof-view">
                <div className="runs-view__intro">
                  <div>
                    <p className="eyebrow">Previous terminal attempt · {failedRun.id}</p>
                    <h3>Checks &amp; Proof</h3>
                    <p>
                      Completion is blocked until every required condition passes with durable
                      evidence.
                    </p>
                  </div>
                  <Button icon={Play} onClick={props.runCheck}>
                    Run focused Check
                  </Button>
                </div>
                <div className="case-proof-grid">
                  {failedRun.checks.map((check) => {
                    const conditions = caseRecord.completionConditions.filter((condition) =>
                      check.completionConditionIds.includes(condition.id),
                    );
                    const cardContent = (
                      <>
                        <div className="check-card__topline">
                          <CheckMark state={check.status} />
                          <Badge tone={checkTone(check.status)}>{check.status}</Badge>
                        </div>
                        <h3>{check.name}</h3>
                        <p>
                          {conditions.length > 0
                            ? conditions.map((condition) => condition.statement).join(' · ')
                            : 'Supporting verification; not itself a completion condition.'}
                        </p>
                        <div className="check-card__meta">
                          <span>
                            <Clock3 size={13} /> {Math.round(check.durationMs / 1000)}s
                          </span>
                          <code>{check.reasonCode}</code>
                        </div>
                        <div className="check-contract">
                          <code>
                            {check.id}@{check.checkVersion}
                          </code>
                          {conditions.map((condition) => (
                            <Badge tone="neutral" key={condition.id}>
                              {condition.id}
                            </Badge>
                          ))}
                        </div>
                        <div className="check-card__proof">
                          <span>Proof</span>
                          {check.proofIds.map((proofId) => (
                            <button type="button" key={proofId}>
                              <Link2 size={12} />{' '}
                              {
                                studioFixture.evidence.find((evidence) => evidence.id === proofId)
                                  ?.label
                              }
                            </button>
                          ))}
                        </div>
                        {check.feedbackSignalId ? (
                          <div className="feedback-edge-inline">
                            <GitBranch size={14} />
                            <span>
                              Proposed feedback Signal <code>{check.feedbackSignalId}</code>
                            </span>
                            <Badge tone="warning">
                              <KeyRound size={11} /> no mutation
                            </Badge>
                          </div>
                        ) : null}
                      </>
                    );
                    return check.status === 'failed' ? (
                      <Panel className="check-card" key={check.id} accent="critical">
                        {cardContent}
                      </Panel>
                    ) : (
                      <Panel className="check-card" key={check.id}>
                        {cardContent}
                      </Panel>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {activeTab === 'provenance' ? (
              <div className="case-provenance-view">
                <Panel className="provenance-map">
                  <div className="runs-view__intro">
                    <div>
                      <p className="eyebrow">Causal account</p>
                      <h3>How this Case evolved</h3>
                      <p>Every boundary crossing retains correlation and declared authority.</p>
                    </div>
                    <Badge tone="positive">fully correlated</Badge>
                  </div>
                  <div className="provenance-map__flow">
                    <button type="button" onClick={() => props.navigate('inbox')}>
                      <span className="provenance-node provenance-node--critical">
                        <CircleAlert size={19} />
                      </span>
                      <small>Origin Signal</small>
                      <strong>{originSignal.id}</strong>
                      <p>{originSignal.summary}</p>
                    </button>
                    <ArrowRight size={17} />
                    <div>
                      <span className="provenance-node provenance-node--accent">
                        <GitBranch size={19} />
                      </span>
                      <small>Proposed Case</small>
                      <strong>{caseRecord.id}</strong>
                      <p>{caseRecord.outcome}</p>
                    </div>
                    <ArrowRight size={17} />
                    <div>
                      <span className="provenance-node provenance-node--warning">
                        <ShieldCheck size={19} />
                      </span>
                      <small>Decision</small>
                      <strong>{historicalDecision.id}</strong>
                      <p>{historicalDecision.summary}</p>
                    </div>
                    <ArrowRight size={17} />
                    <button type="button" onClick={() => props.openRun(failedRun.id)}>
                      <span className="provenance-node">
                        <Activity size={19} />
                      </span>
                      <small>Run attempt</small>
                      <strong>{failedRun.id}</strong>
                      <p>{sentenceCase(failedRun.status)}</p>
                    </button>
                    <ArrowRight size={17} />
                    <button type="button" onClick={() => props.navigate('inbox')}>
                      <span className="provenance-node provenance-node--violet">
                        <GitBranch size={19} />
                      </span>
                      <small>Feedback Signal</small>
                      <strong>{feedbackSignal.id}</strong>
                      <p>{feedbackSignal.summary}</p>
                    </button>
                  </div>
                </Panel>
                <div className="provenance-details">
                  <Panel>
                    <p className="eyebrow">Correlation identity</p>
                    <h3>{failedRun.context.correlationId}</h3>
                    <dl>
                      <div>
                        <dt>Initial causation</dt>
                        <dd>
                          <code>{originSignal.causationId}</code>
                        </dd>
                      </div>
                      <div>
                        <dt>Trace</dt>
                        <dd>
                          <code>{failedRun.context.traceId}</code>
                        </dd>
                      </div>
                      <div>
                        <dt>Feedback depth</dt>
                        <dd>
                          {studioFixture.feedbackGuard.feedbackDepth} /{' '}
                          {studioFixture.feedbackGuard.maximumDepth}
                        </dd>
                      </div>
                    </dl>
                  </Panel>
                  <Panel accent="warning">
                    <p className="eyebrow">Feedback safety</p>
                    <h3>Bounded self-observation</h3>
                    <p>
                      {studioFixture.feedbackGuard.deduplicationWindow} deduplication window ·{' '}
                      {studioFixture.feedbackGuard.rateLimit} · circuit breaker{' '}
                      {studioFixture.feedbackGuard.circuitBreaker}.
                    </p>
                    <Badge tone="critical">
                      <KeyRound size={12} /> mutation authority{' '}
                      {String(studioFixture.feedbackGuard.mutationAuthority)}
                    </Badge>
                  </Panel>
                </div>
              </div>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
