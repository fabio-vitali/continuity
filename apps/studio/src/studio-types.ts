import type {
  DecisionStatus,
  PresentationVerbosity,
  ProfileDiffEntry,
  RunStatus,
} from '@continuity/contracts';

export type ViewId = 'now' | 'inbox' | 'cases' | 'project' | 'automations' | 'history';
export type SignalFlowState = 'new' | 'reviewed' | 'deduplicated' | 'accepted';
export type ManualActionState = 'idle' | 'running' | 'complete';

export interface StudioViewProps {
  verbosity: PresentationVerbosity;
  decisionStatus: DecisionStatus;
  runStatus: RunStatus;
  signalFlow: SignalFlowState;
  scanState: ManualActionState;
  procedureState: ManualActionState;
  checkState: ManualActionState;
  profileDiffStatuses: Record<string, ProfileDiffEntry['status']>;
  navigate: (view: ViewId) => void;
  openRun: (runId: string) => void;
  reviewSignal: () => void;
  deduplicateSignal: () => void;
  acceptSignal: () => void;
  approveRun: () => void;
  rejectRun: () => void;
  resetDecision: () => void;
  pauseRun: () => void;
  interruptRun: () => void;
  resumeRun: () => void;
  runScan: () => void;
  runProcedure: () => void;
  runCheck: () => void;
  setProfileDiffStatus: (id: string, status: ProfileDiffEntry['status']) => void;
  acceptAllProfileDiffs: () => void;
}
