import { studioFixture } from '@continuity/contracts';
import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  CircleAlert,
  FileCheck2,
  GitBranch,
  Inbox,
  Play,
  Radar,
  ScanSearch,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

import type { StudioViewProps } from '../studio-types';
import { findOrThrow, firstOrThrow } from '../lib/fixture';
import { formatDateTime, sentenceCase } from '../lib/format';
import { Badge, Button, CheckMark, Metric, Panel, SectionHeading } from '../components/ui';
import { DecisionPanel } from '../components/DecisionPanel';

export function NowView(props: StudioViewProps) {
  const caseRecord = firstOrThrow(studioFixture.cases, 'at least one Case');
  const failedRun = findOrThrow(
    studioFixture.runs,
    (run) => run.id === 'RUN-42-0',
    'RUN-42-0 for Now',
  );
  const signal = firstOrThrow(studioFixture.signals, 'at least one Signal');
  const profileDiffCount = studioFixture.project.proposedDiff.length;
  const pendingRun = findOrThrow(
    studioFixture.runs,
    (run) => run.id === 'RUN-42-A',
    'RUN-42-A for Now',
  );
  const pendingDecision = findOrThrow(
    studioFixture.decisions,
    (decision) => decision.id === pendingRun.decisionId,
    `Decision ${pendingRun.decisionId} for pending Run`,
  );
  const acceptanceDecision = findOrThrow(
    studioFixture.decisions,
    (decision) => decision.kind === 'case-acceptance' && decision.target.id === caseRecord.id,
    `Case acceptance Decision for ${caseRecord.id}`,
  );
  const waitingDecisionCount = studioFixture.decisions.filter(
    (decision) => decision.status === 'pending',
  ).length;
  const replaySignalAttention = props.signalFlow === 'accepted' ? 0 : 1;
  const passedChecks = failedRun.checks.filter((check) => check.status === 'passed').length;

  return (
    <div className="view view--now">
      <SectionHeading
        eyebrow="Monday · July 20"
        title="Good morning, Fabio"
        description="Replay the checkout Signal path, then inspect the previous terminal attempt and its proof."
        action={
          <div className="now-health">
            <span className="now-health__pulse" aria-hidden="true" />
            <span>
              Guided fixture <strong>ready</strong>
            </span>
          </div>
        }
      />

      <div className="metric-grid">
        <Metric
          icon={BellRing}
          tone="critical"
          label="Needs attention"
          value={String(replaySignalAttention + waitingDecisionCount)}
          detail={`${replaySignalAttention} replay Signal · ${waitingDecisionCount} fixture Decisions`}
        />
        <Metric
          icon={GitBranch}
          tone="accent"
          label="Open Cases"
          value={String(studioFixture.cases.filter((item) => item.stage !== 'complete').length)}
          detail={`${studioFixture.cases.filter((item) => item.stage === 'blocked').length} blocked · ${studioFixture.cases.filter((item) => item.stage === 'proposed').length} proposed`}
        />
        <Metric
          icon={Activity}
          tone="violet"
          label="Runs today"
          value={String(studioFixture.runs.length)}
          detail={`${studioFixture.runs.filter((run) => run.status === 'awaiting-decision').length} waiting · ${studioFixture.runs.filter((run) => run.status === 'failed').length} failed`}
        />
        <Metric
          icon={CheckCircle2}
          tone="positive"
          label="Proof health"
          value={`${Math.round((passedChecks / failedRun.checks.length) * 100)}%`}
          detail={`${passedChecks} of ${failedRun.checks.length} latest Checks passed`}
        />
      </div>

      <section className="now-focus" aria-labelledby="focus-heading">
        <div className="focus-heading">
          <div>
            <p className="eyebrow">Focus</p>
            <h2 id="focus-heading">One path needs you</h2>
          </div>
          <span>Signal → Case → Decision → Run → Proof</span>
        </div>

        <Panel className="case-hero" accent="critical">
          <div className="case-hero__topline">
            <div className="case-hero__tags">
              <Badge tone="critical" dot>
                High priority
              </Badge>
              <Badge tone={props.signalFlow === 'accepted' ? 'critical' : 'warning'}>
                {props.signalFlow === 'accepted' ? 'Blocked Case' : 'Proposed Case'}
              </Badge>
              <span>Created {formatDateTime(caseRecord.createdAt)}</span>
            </div>
            <code>{caseRecord.id}</code>
          </div>
          <div className="case-hero__body">
            <div className="case-hero__identity">
              <span className="case-hero__icon">
                <CircleAlert size={22} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <div>
                <h3>{caseRecord.title}</h3>
                <p>{caseRecord.outcome}</p>
              </div>
            </div>
            <div className="case-hero__actions">
              <Button variant="ghost" onClick={() => props.openRun('RUN-42-0')}>
                Inspect failed Run
              </Button>
              <Button variant="primary" icon={ArrowRight} onClick={() => props.navigate('cases')}>
                Open Case
              </Button>
            </div>
          </div>

          <div className="case-path" aria-label="Current Case path">
            <button type="button" onClick={() => props.navigate('inbox')}>
              <span className="case-path__node case-path__node--critical">
                <Inbox size={14} />
              </span>
              <span>
                <small>Signal</small>
                <strong>{signal.id}</strong>
              </span>
            </button>
            <ArrowRight size={14} aria-hidden="true" />
            <button type="button" onClick={() => props.navigate('cases')}>
              <span className="case-path__node case-path__node--accent">
                <GitBranch size={14} />
              </span>
              <span>
                <small>Case</small>
                <strong>{caseRecord.id}</strong>
              </span>
            </button>
            <ArrowRight size={14} aria-hidden="true" />
            <span className="case-path__stage">
              <span className="case-path__node case-path__node--warning">
                <ShieldCheck size={14} />
              </span>
              <span>
                <small>Decision</small>
                <strong>{sentenceCase(props.decisionStatus)}</strong>
              </span>
            </span>
            <ArrowRight size={14} aria-hidden="true" />
            <span className="case-path__stage">
              <span className="case-path__node">
                <Play size={14} />
              </span>
              <span>
                <small>Run</small>
                <strong>{sentenceCase(props.runStatus)}</strong>
              </span>
            </span>
            <ArrowRight size={14} aria-hidden="true" />
            <span className="case-path__stage">
              <span className="case-path__node">
                <FileCheck2 size={14} />
              </span>
              <span>
                <small>Proof</small>
                <strong>0 / 3</strong>
              </span>
            </span>
          </div>
        </Panel>
      </section>

      <DecisionPanel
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

      <div className="now-columns">
        <Panel className="activity-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Today</p>
              <h3>Recent activity</h3>
            </div>
            <Button variant="ghost" size="small" onClick={() => props.navigate('history')}>
              View history
            </Button>
          </div>
          <div className="activity-list">
            {studioFixture.activity.map((item) => (
              <button
                type="button"
                className="activity-row"
                key={item.id}
                onClick={() =>
                  item.kind === 'signal'
                    ? props.navigate('inbox')
                    : item.kind === 'run'
                      ? props.openRun('RUN-42-0')
                      : item.kind === 'scan'
                        ? props.navigate('project')
                        : props.navigate('cases')
                }
              >
                <span className={`activity-row__icon activity-row__icon--${item.kind}`}>
                  {item.kind === 'signal' ? <Radar size={15} /> : null}
                  {item.kind === 'decision' ? <ShieldCheck size={15} /> : null}
                  {item.kind === 'run' ? <Activity size={15} /> : null}
                  {item.kind === 'scan' ? <ScanSearch size={15} /> : null}
                  {item.kind === 'check' ? <FileCheck2 size={15} /> : null}
                </span>
                <span className="activity-row__copy">
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </span>
                <time>{formatDateTime(item.at)}</time>
              </button>
            ))}
          </div>
        </Panel>

        <Panel className="proof-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Previous terminal attempt · {failedRun.id}</p>
              <h3>Proof snapshot</h3>
            </div>
            <Button size="small" variant="ghost" onClick={() => props.openRun(failedRun.id)}>
              Explain
            </Button>
          </div>
          <div className="proof-snapshot">
            {failedRun.checks.map((check) => (
              <div key={check.id}>
                <CheckMark state={check.status} />
                <span>
                  <strong>{check.name}</strong>
                  <small>{check.reasonCode}</small>
                </span>
              </div>
            ))}
          </div>
          <div className="failed-closed-note">
            <CircleAlert size={16} aria-hidden="true" />
            <span>
              <strong>Failed closed.</strong> Browser proof was retained, but its required
              completion condition failed.
            </span>
          </div>
        </Panel>
      </div>

      <section className="quick-actions" aria-labelledby="quick-actions-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Local commands</p>
            <h3 id="quick-actions-heading">Quick actions</h3>
          </div>
          <span className="panel-heading__hint">Fixture actions are safe and reversible</span>
        </div>
        <div className="quick-action-grid">
          <button type="button" onClick={props.runScan}>
            <span className="quick-action__icon">
              <ScanSearch size={18} />
            </span>
            <span>
              <strong>Rescan Project</strong>
              <small>{profileDiffCount} profile changes waiting</small>
            </span>
            <Badge tone={props.scanState === 'complete' ? 'positive' : 'neutral'}>
              {props.scanState === 'complete' ? 'diff ready' : 'non-mutating'}
            </Badge>
          </button>
          <button type="button" onClick={props.runProcedure}>
            <span className="quick-action__icon quick-action__icon--violet">
              <Sparkles size={18} />
            </span>
            <span>
              <strong>Run Procedure</strong>
              <small>Restore a failing customer journey</small>
            </span>
            <Badge tone={props.procedureState === 'complete' ? 'positive' : 'warning'}>
              {props.procedureState === 'complete' ? 'proposal ready' : 'approval required'}
            </Badge>
          </button>
          <button type="button" onClick={props.runCheck}>
            <span className="quick-action__icon quick-action__icon--positive">
              <FileCheck2 size={18} />
            </span>
            <span>
              <strong>Run Checkout Check</strong>
              <small>Focused Playwright browser journey</small>
            </span>
            <Badge tone={props.checkState === 'complete' ? 'critical' : 'neutral'}>
              {props.checkState === 'complete' ? 'failure captured' : 'read-only'}
            </Badge>
          </button>
        </div>
      </section>
    </div>
  );
}
