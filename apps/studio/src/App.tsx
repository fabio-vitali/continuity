import { useState } from 'react';
import { studioFixture } from '@continuity/contracts';
import type {
  DecisionStatus,
  PresentationVerbosity,
  ProfileDiffEntry,
  RunStatus,
} from '@continuity/contracts';
import {
  Activity,
  Bell,
  Beaker,
  Box,
  ChevronDown,
  ChevronsUpDown,
  CircleHelp,
  Command,
  FileClock,
  FolderGit2,
  GitBranch,
  History,
  Inbox,
  LayoutDashboard,
  MoreHorizontal,
  PanelLeftClose,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';

import type { ManualActionState, SignalFlowState, StudioViewProps, ViewId } from './studio-types';
import { AutomationsView } from './views/AutomationsView';
import { HistoryView } from './views/HistoryView';
import { InboxView } from './views/InboxView';
import { CasesView } from './views/CasesView';
import { NowView } from './views/NowView';
import { ProjectView } from './views/ProjectView';
import { RunInspector } from './components/RunInspector';
import { IconButton, cx } from './components/ui';
import { findOrThrow } from './lib/fixture';
import { sentenceCase } from './lib/format';

const navigationItems = [
  { id: 'now', label: 'Now', icon: LayoutDashboard },
  { id: 'inbox', label: 'Inbox', icon: Inbox, count: 1 },
  { id: 'cases', label: 'Cases', icon: GitBranch, count: 1 },
  { id: 'project', label: 'Project', icon: FolderGit2 },
  { id: 'automations', label: 'Automations', icon: Zap },
  { id: 'history', label: 'History', icon: History },
] as const;

const viewComponents = {
  now: NowView,
  inbox: InboxView,
  cases: CasesView,
  project: ProjectView,
  automations: AutomationsView,
  history: HistoryView,
} as const;

function initialDiffStatuses(): Record<string, ProfileDiffEntry['status']> {
  return Object.fromEntries(
    studioFixture.project.proposedDiff.map((entry) => [entry.id, entry.status]),
  );
}

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('now');
  const [verbosity, setVerbosity] = useState<PresentationVerbosity>('normal');
  const [signalFlow, setSignalFlow] = useState<SignalFlowState>('new');
  const [decisionStatus, setDecisionStatus] = useState<DecisionStatus>('pending');
  const [runStatus, setRunStatus] = useState<RunStatus>('awaiting-decision');
  const [scanState, setScanState] = useState<ManualActionState>('idle');
  const [procedureState, setProcedureState] = useState<ManualActionState>('idle');
  const [checkState, setCheckState] = useState<ManualActionState>('idle');
  const [profileDiffStatuses, setProfileDiffStatuses] = useState(initialDiffStatuses);
  const [inspectedRunId, setInspectedRunId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const CurrentView = viewComponents[activeView];
  const inspectedRun = inspectedRunId
    ? studioFixture.runs.find((run) => run.id === inspectedRunId)
    : undefined;

  const navigate = (view: ViewId) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showNotice = (message: string) => setNotice(message);

  const resetReplay = () => {
    setSignalFlow('new');
    setDecisionStatus('pending');
    setRunStatus('awaiting-decision');
    setScanState('idle');
    setProcedureState('idle');
    setCheckState('idle');
    setProfileDiffStatuses(initialDiffStatuses());
    setNotice('Guided replay reset to the Signal-arrival snapshot.');
  };

  const sharedProps: StudioViewProps = {
    verbosity,
    decisionStatus,
    runStatus,
    signalFlow,
    scanState,
    procedureState,
    checkState,
    profileDiffStatuses,
    navigate,
    openRun: setInspectedRunId,
    reviewSignal: () => {
      setSignalFlow('reviewed');
      showNotice('Signal reviewed. Two exact-fingerprint observations are ready to correlate.');
    },
    deduplicateSignal: () => {
      setSignalFlow('deduplicated');
      showNotice('Two observations grouped under SIG-1042. No evidence was discarded.');
    },
    acceptSignal: () => {
      setSignalFlow('accepted');
      showNotice(
        'DEC-CASE-42 recorded. Case acceptance grants no mutation authority; a separate Run Decision is required.',
      );
    },
    approveRun: () => {
      setDecisionStatus('approved');
      setRunStatus('running');
      showNotice('DEC-42-A approved. Fixture Run is now simulated as running.');
    },
    rejectRun: () => {
      setDecisionStatus('rejected');
      setRunStatus('awaiting-decision');
      showNotice('Mutation rejected. No effects were applied; the Case remains open.');
    },
    resetDecision: () => {
      setDecisionStatus('pending');
      setRunStatus('awaiting-decision');
      showNotice('Revised proposal reopened for review.');
    },
    pauseRun: () => {
      setRunStatus('paused');
      showNotice('RUN-42-A paused at a safe step boundary.');
    },
    interruptRun: () => {
      setRunStatus('interrupted');
      showNotice('RUN-42-A interrupted. Resume context and durable events were retained.');
    },
    resumeRun: () => {
      setRunStatus('running');
      showNotice('RUN-42-A resumed from its durable step boundary.');
    },
    runScan: () => {
      setScanState('complete');
      showNotice('Fixture scan complete: 3 sourced Profile changes proposed for review.');
    },
    runProcedure: () => {
      setProcedureState('complete');
      showNotice('Fixture Procedure prepared a proposal; mutating effects remain human-gated.');
    },
    runCheck: () => {
      setCheckState('complete');
      showNotice(
        'Fixture Check reproduced the E2E failure and proposed a non-authoritative Signal.',
      );
    },
    setProfileDiffStatus: (id, status) => {
      setProfileDiffStatuses((current) => ({ ...current, [id]: status }));
      showNotice(`Profile change ${id} ${status}. Reviewed Profile update is simulated only.`);
    },
    acceptAllProfileDiffs: () => {
      setProfileDiffStatuses(
        Object.fromEntries(
          studioFixture.project.proposedDiff.map((entry) => [entry.id, 'accepted']),
        ),
      );
      showNotice('All three sourced Profile changes accepted in the fixture replay.');
    },
  };

  return (
    <div className={cx('studio', sidebarCollapsed && 'studio--sidebar-collapsed')}>
      <a className="skip-link" href="#studio-content">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="Studio navigation">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="brand__copy">
            <strong>Continuity</strong>
            <small>STUDIO</small>
          </span>
          <IconButton
            className="sidebar-collapse"
            icon={PanelLeftClose}
            label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setSidebarCollapsed((value) => !value)}
          />
        </div>

        <button className="project-switcher" type="button">
          <span className="project-switcher__icon">
            <Box size={17} aria-hidden="true" />
          </span>
          <span>
            <small>Fixture consumer</small>
            <strong>Tiny Orders</strong>
          </span>
          <ChevronsUpDown size={14} aria-hidden="true" />
        </button>

        <nav className="primary-nav" aria-label="Primary views">
          <p>Workspace</p>
          {navigationItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.id}
                className={activeView === item.id ? 'is-active' : undefined}
                aria-current={activeView === item.id ? 'page' : undefined}
                onClick={() => navigate(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span>{item.label}</span>
                {'count' in item ? <em>{item.count}</em> : null}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-secondary">
          <button type="button">
            <CircleHelp size={17} />
            <span>Review guide</span>
          </button>
          <button type="button">
            <Settings size={17} />
            <span>Settings</span>
          </button>
        </div>

        <div className="runtime-card">
          <span className="runtime-card__status">
            <i /> Fixture workspace
          </span>
          <strong>Fixture only</strong>
          <small>No backend connected</small>
        </div>

        <div className="sidebar-profile">
          <span className="avatar">FV</span>
          <span>
            <strong>Fabio Vitali</strong>
            <small>Local workspace</small>
          </span>
          <MoreHorizontal size={16} aria-hidden="true" />
        </div>
      </aside>

      <div className="studio-main">
        <header className="topbar">
          <div className="topbar__context">
            <span>Studio</span>
            <span>/</span>
            <strong>{navigationItems.find((item) => item.id === activeView)?.label}</strong>
          </div>
          <label className="command-search">
            <Search size={15} aria-hidden="true" />
            <span className="sr-only">Search Studio</span>
            <input placeholder="Search Cases, Runs, Signals…" />
            <kbd>
              <Command size={11} /> K
            </kbd>
          </label>
          <div className="topbar__actions">
            <label className="verbosity-control">
              <span>Presentation</span>
              <select
                aria-label="Presentation verbosity"
                value={verbosity}
                onChange={(event) => {
                  setVerbosity(event.target.value as PresentationVerbosity);
                  showNotice(
                    `${sentenceCase(event.target.value)} presentation selected. RUN-42-0 and durable truth are unchanged.`,
                  );
                }}
              >
                <option value="quiet">Quiet</option>
                <option value="normal">Normal</option>
                <option value="detailed">Detailed</option>
                <option value="diagnostic">Diagnostic</option>
              </select>
              <ChevronDown size={13} aria-hidden="true" />
            </label>
            <span
              className="capture-indicator"
              title="Capture policy is separate from presentation verbosity"
            >
              <Activity size={14} aria-hidden="true" /> standard capture
            </span>
            <IconButton icon={Bell} label="Notifications" />
            <span className="topbar-avatar">FV</span>
          </div>
        </header>

        <div className="demo-ribbon" role="note">
          <span className="demo-ribbon__label">
            <Beaker size={14} /> Guided fixture replay
          </span>
          <span>
            Client state starts at Signal arrival so you can replay the full path. The typed fixture
            also contains the later failed attempt for inspection.
          </span>
          <span className="demo-ribbon__invariant">
            <FileClock size={13} /> no backend · no real effects
          </span>
          <button type="button" onClick={resetReplay}>
            <RefreshCw size={13} /> Reset replay
          </button>
        </div>

        <nav className="mobile-nav" aria-label="Primary views on small screens">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.id}
                className={activeView === item.id ? 'is-active' : undefined}
                aria-current={activeView === item.id ? 'page' : undefined}
                onClick={() => navigate(item.id)}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <main id="studio-content" tabIndex={-1}>
          <CurrentView {...sharedProps} />
        </main>

        <footer className="studio-footer">
          <span>
            <Sparkles size={13} /> Continuity Stage 0 review prototype
          </span>
          <span>Local fixture · no backend · no runtime implementation</span>
        </footer>
      </div>

      {notice ? (
        <div className="toast" role="status" aria-live="polite">
          <span className="toast__icon">
            <Sparkles size={16} />
          </span>
          <span>{notice}</span>
          <IconButton icon={X} label="Dismiss notification" onClick={() => setNotice(null)} />
        </div>
      ) : null}

      {inspectedRun ? (
        <RunInspector
          run={inspectedRun}
          caseRecord={findOrThrow(
            studioFixture.cases,
            (caseRecord) => caseRecord.id === inspectedRun.caseId,
            `Case ${inspectedRun.caseId} for inspected Run`,
          )}
          signal={findOrThrow(
            studioFixture.signals,
            (signal) => signal.id === inspectedRun.signalId,
            `Signal ${inspectedRun.signalId} for inspected Run`,
          )}
          evidence={studioFixture.evidence}
          feedbackGuard={studioFixture.feedbackGuard}
          diagnosticBundle={studioFixture.diagnosticBundle}
          decision={findOrThrow(
            studioFixture.decisions,
            (decision) => decision.id === inspectedRun.decisionId,
            `Decision ${inspectedRun.decisionId} for inspected Run`,
          )}
          modelCatalog={studioFixture.modelCatalog}
          contextPacks={studioFixture.contextPacks}
          areas={studioFixture.project.areas ?? []}
          verbosity={verbosity}
          onClose={() => setInspectedRunId(null)}
          onOpenRun={setInspectedRunId}
        />
      ) : null}
    </div>
  );
}
