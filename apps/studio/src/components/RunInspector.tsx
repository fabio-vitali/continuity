import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type {
  Area,
  AvailableModel,
  ContextPack,
  DiagnosticBundlePreview,
  Decision,
  EvidenceReference,
  FeedbackGuard,
  Case,
  PresentationVerbosity,
  Run,
  Signal,
  StepExecution,
} from '@continuity/contracts';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Bot,
  Box,
  Braces,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Clock3,
  Code2,
  Coins,
  Cpu,
  Eye,
  FileCheck2,
  FileDiff,
  GitBranch,
  Info,
  KeyRound,
  Layers,
  Link2,
  ListTree,
  LockKeyhole,
  Network,
  PackageOpen,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TerminalSquare,
  TimerReset,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react';

import { formatDateTime, formatDuration, formatTime, runTone, sentenceCase } from '../lib/format';
import {
  EST_TOKENS_CAVEAT,
  estimateRunCost,
  estimateStepCost,
  formatCostUnits,
  formatTokens,
  resolveModel,
} from '../lib/cost';
import { Badge, Button, CheckMark, IconButton, KeyValue, Panel, cx } from './ui';

type InspectorTab = 'explanation' | 'timeline' | 'records';

interface RunInspectorProps {
  run: Run;
  caseRecord: Case;
  signal: Signal;
  evidence: EvidenceReference[];
  feedbackGuard: FeedbackGuard;
  diagnosticBundle: DiagnosticBundlePreview;
  decision: Decision;
  modelCatalog: AvailableModel[];
  contextPacks: ContextPack[];
  areas: Area[];
  verbosity: PresentationVerbosity;
  onClose: () => void;
  onOpenRun: (runId: string) => void;
}

const executorIcons = {
  inference: Bot,
  command: TerminalSquare,
  check: FileCheck2,
} as const;

const effortTone = {
  low: 'positive',
  medium: 'accent',
  high: 'warning',
  xhigh: 'warning',
  max: 'critical',
} as const;

const packLayerTone = {
  core: 'accent',
  extension: 'violet',
  project: 'positive',
} as const;

const selectedByTone = {
  human: 'positive',
  policy: 'accent',
  'agent-proposed': 'warning',
} as const;

// Per-step Execution panel: the recorded model/effort/context choice (product truth)
// plus a derived, non-persisted relative cost estimate. Free text here is human/system
// authored and sanitized; it is never model chain-of-thought.
function StepExecutionPanel({
  execution,
  modelCatalog,
  packById,
  areaLabelById,
}: {
  execution: StepExecution;
  modelCatalog: AvailableModel[];
  packById: Map<string, ContextPack>;
  areaLabelById: Map<string, string>;
}) {
  const model = resolveModel(modelCatalog, execution.modelId);
  const composed = execution.composedContext;
  const stepCost =
    model && composed ? estimateStepCost(model, execution.effort, composed.estTokens) : undefined;

  return (
    <div className="step-execution">
      <div className="step-execution__head">
        <span className="step-execution__model">
          <Cpu size={12} aria-hidden="true" />
          {model?.label ?? execution.modelId}
          {model ? <span className="cost-pill">{model.costRelative}× cost</span> : null}
        </span>
        <Badge tone={effortTone[execution.effort]}>{execution.effort} effort</Badge>
        {execution.selectedBy ? (
          <Badge tone={selectedByTone[execution.selectedBy]}>{execution.selectedBy}</Badge>
        ) : null}
        {execution.escalated ? (
          <Badge tone="warning">
            <TrendingUp size={10} aria-hidden="true" /> escalated
          </Badge>
        ) : null}
        {stepCost !== undefined ? (
          <span className="step-execution__cost" title="Relative demo estimate · not persisted">
            <Coins size={11} aria-hidden="true" /> {formatCostUnits(stepCost)}
          </span>
        ) : null}
      </div>
      <p className="step-execution__justification">{execution.justification}</p>

      {composed ? (
        <div className="composed-context">
          <div className="composed-context__head">
            <Layers size={12} aria-hidden="true" /> <strong>Composed context</strong>
            {composed.recipeOf ? <code>{composed.recipeOf}</code> : null}
            <span className="composed-context__tokens" title={EST_TOKENS_CAVEAT}>
              {formatTokens(composed.estTokens)}
            </span>
          </div>
          <p className="composed-context__objective">{composed.objective}</p>
          <div className="scope-chips" aria-label="Scope areas">
            {composed.scopeAreaIds.map((areaId) => (
              <span className="scope-chip" key={areaId}>
                {areaLabelById.get(areaId) ?? areaId}
              </span>
            ))}
          </div>
          <div className="pack-list" aria-label="Context Packs">
            {composed.packs.map((packRef) => {
              const pack = packById.get(packRef.id);
              return (
                <div className={cx('pack-chip', `pack-chip--${packRef.layer}`)} key={packRef.id}>
                  <span className="pack-chip__top">
                    <Badge tone={packLayerTone[packRef.layer]}>{packRef.layer}</Badge>
                    <strong>{pack?.title ?? packRef.id}</strong>
                  </span>
                  {packRef.layer === 'project' && pack ? (
                    <span className="pack-chip__meta">
                      {pack.reviewed ? (
                        <span className="pack-reviewed">
                          <Check size={10} aria-hidden="true" /> reviewed
                        </span>
                      ) : (
                        <span className="pack-unreviewed">
                          <AlertTriangle size={10} aria-hidden="true" /> unreviewed
                        </span>
                      )}
                      {pack.confidence !== undefined ? (
                        <span>{Math.round(pack.confidence * 100)}% conf.</span>
                      ) : null}
                    </span>
                  ) : null}
                  {pack?.sourceRef ? (
                    <span className="pack-chip__ref">native · {pack.sourceRef}</span>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div className="slice-columns">
            <div className="slice-list">
              <span className="slice-list__label">
                <PackageOpen size={11} aria-hidden="true" /> Included · {composed.included.length}
              </span>
              {composed.included.map((slice) => (
                <div className="slice-row" key={`${slice.type}-${slice.ref}-${slice.label}`}>
                  <Badge tone="neutral">{slice.type}</Badge>
                  <span className="slice-row__label">{slice.label}</span>
                  <code>{formatBytes(slice.bytes)}</code>
                  {slice.areaId ? (
                    <span className="slice-row__area">
                      {areaLabelById.get(slice.areaId) ?? slice.areaId}
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="slice-list slice-list--excluded">
              <span className="slice-list__label">
                <Ban size={11} aria-hidden="true" /> Excluded · {composed.excluded.length}
              </span>
              {composed.excluded.map((exclusion) => (
                <div className="slice-row" key={exclusion.label}>
                  <span className="slice-row__label">{exclusion.label}</span>
                  <small>{exclusion.reason}</small>
                </div>
              ))}
            </div>
          </div>
          <p className="composed-context__rationale">
            <Info size={11} aria-hidden="true" /> {composed.rationale}
          </p>
        </div>
      ) : null}
    </div>
  );
}

const eventIcons = {
  state: CircleDot,
  decision: ShieldCheck,
  step: ListTree,
  effect: FileDiff,
  check: FileCheck2,
  retry: RefreshCw,
  feedback: GitBranch,
} as const;

function formatBytes(bytes: number): string {
  if (bytes < 1_024) return `${bytes} B`;
  return `${(bytes / 1_024).toFixed(bytes >= 102_400 ? 0 : 1)} KiB`;
}

function useDialogFocus(containerRef: RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const container = containerRef.current;
    const initialFocus = container?.querySelector<HTMLElement>('[data-dialog-initial-focus]');
    initialFocus?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (container?.querySelector('[aria-labelledby="diagnostic-title"]')) return;
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !container) return;
      const focusable = Array.from(
        container.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute('hidden'));
      const first = focusable.at(0);
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [containerRef, onClose]);
}

function DiagnosticBundleDialog({
  bundle,
  onClose,
}: {
  bundle: DiagnosticBundlePreview;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  useDialogFocus(dialogRef, onClose);

  return (
    <div className="modal-layer modal-layer--nested" role="presentation" onMouseDown={onClose}>
      <section
        ref={dialogRef}
        className="diagnostic-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="diagnostic-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="diagnostic-modal__header">
          <div className="diagnostic-modal__title">
            <span className="title-icon title-icon--violet">
              <ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Sanitized export preview</p>
              <h2 id="diagnostic-title">Diagnostic bundle</h2>
              <Badge tone="violet">fixture · no real export</Badge>
            </div>
          </div>
          <IconButton
            icon={X}
            label="Close diagnostic bundle"
            onClick={onClose}
            data-dialog-initial-focus
          />
        </header>

        <div className="diagnostic-notice">
          <LockKeyhole size={18} aria-hidden="true" />
          <div>
            <strong>Preview before sharing</strong>
            <p>
              Allowlisted records only. Required product truth stays local and unchanged by this
              export.
            </p>
          </div>
        </div>

        <div className="diagnostic-metadata">
          <KeyValue label="Run" mono>
            {bundle.runId}
          </KeyValue>
          <KeyValue label="Capture policy">
            <Badge tone="violet">{bundle.capturePolicy}</Badge>
          </KeyValue>
          <KeyValue label="Required truth">{bundle.requiredTruthRecordCount} records</KeyValue>
          <KeyValue label="Optional telemetry">
            {bundle.optionalTelemetryRecordCount} records
          </KeyValue>
          <KeyValue label="Created">{formatDateTime(bundle.generatedAt)}</KeyValue>
          <KeyValue label="Automatic expiry">
            <span className="expiry-value">
              <TimerReset size={14} aria-hidden="true" /> {formatDateTime(bundle.expiresAt)}
            </span>
          </KeyValue>
          <KeyValue label="Payload bound">{formatBytes(bundle.payloadLimitBytes)}</KeyValue>
          <KeyValue label="Estimated size">{formatBytes(bundle.estimatedBytes)}</KeyValue>
          <KeyValue label="Truncated records">{bundle.truncatedRecordCount}</KeyValue>
          <KeyValue label="At expiry">{bundle.retentionAction}</KeyValue>
        </div>

        <div className="diagnostic-columns">
          <Panel className="bundle-list">
            <div className="bundle-list__heading">
              <CheckCircle2 size={16} aria-hidden="true" /> Included
            </div>
            <ul>
              {bundle.included.map((item) => (
                <li key={item}>
                  <Check size={13} aria-hidden="true" /> {item}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel className="bundle-list bundle-list--excluded">
            <div className="bundle-list__heading">
              <ShieldAlert size={16} aria-hidden="true" /> Always excluded
            </div>
            <ul>
              {bundle.excluded.map((item) => (
                <li key={item}>
                  <X size={13} aria-hidden="true" /> {item}
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <section className="redaction-section" aria-labelledby="redaction-heading">
          <div className="subsection-heading">
            <div>
              <p className="eyebrow">Applied sanitizer policy</p>
              <h3 id="redaction-heading">Redaction preview</h3>
            </div>
            <Badge tone="positive">{bundle.redactions.length} redactions</Badge>
          </div>
          <div className="redaction-table" role="table" aria-label="Diagnostic redactions">
            <div className="redaction-table__head" role="row">
              <span role="columnheader">Structured path</span>
              <span role="columnheader">Replacement</span>
              <span role="columnheader">Reason</span>
            </div>
            {bundle.redactions.map((redaction) => (
              <div className="redaction-table__row" role="row" key={redaction.path}>
                <code role="cell">{redaction.path}</code>
                <code role="cell">{redaction.replacement}</code>
                <span role="cell">{redaction.reason}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="sanitized-preview" aria-labelledby="preview-heading">
          <div className="subsection-heading">
            <div>
              <p className="eyebrow">Bounded structured record</p>
              <h3 id="preview-heading">Sanitized preview</h3>
            </div>
            <Badge tone="neutral">JSON · 412 B</Badge>
          </div>
          <pre>{bundle.sanitizedPreview}</pre>
        </section>

        <footer className="diagnostic-modal__footer">
          <p>
            <Info size={14} aria-hidden="true" /> Preview generated from fixture data. Nothing is
            uploaded.
          </p>
          <div>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" onClick={onClose}>
              Close preview
            </Button>
          </div>
        </footer>
      </section>
    </div>
  );
}

export function RunInspector({
  run,
  caseRecord,
  signal,
  evidence,
  feedbackGuard,
  diagnosticBundle,
  decision,
  modelCatalog,
  contextPacks,
  areas,
  verbosity,
  onClose,
  onOpenRun,
}: RunInspectorProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('explanation');
  const [diagnosticOpen, setDiagnosticOpen] = useState(false);
  const status = run.status;
  const inspectorRef = useRef<HTMLElement>(null);
  const hasDiagnosticBundle = diagnosticBundle.runId === run.id;
  const latestTimelineEvent = run.timeline[run.timeline.length - 1];
  const terminalStateEvent =
    status === 'failed' || status === 'complete'
      ? [...run.timeline].reverse().find((event) => event.kind === 'state')
      : undefined;
  const feedbackCheck = run.checks.find((check) => check.feedbackSignalId !== undefined);
  const failedCheckCount = run.checks.filter((check) => check.status === 'failed').length;
  const evidenceById = useMemo(() => new Map(evidence.map((item) => [item.id, item])), [evidence]);
  const packById = useMemo(
    () => new Map(contextPacks.map((pack) => [pack.id, pack])),
    [contextPacks],
  );
  const areaLabelById = useMemo(() => new Map(areas.map((area) => [area.id, area.label])), [areas]);
  const executionStepCount = run.steps.filter((step) => step.execution).length;
  const isEscalated = run.steps.some((step) => step.execution?.escalated);
  const estRunCost = estimateRunCost(run, modelCatalog);
  const modelMix = useMemo(() => {
    const ids: string[] = [];
    for (const step of run.steps) {
      if (step.execution && !ids.includes(step.execution.modelId)) ids.push(step.execution.modelId);
    }
    return ids.flatMap((id) => {
      const model = resolveModel(modelCatalog, id);
      return model ? [model] : [];
    });
  }, [run.steps, modelCatalog]);
  const priorRunId = run.priorRunId;

  useDialogFocus(inspectorRef, onClose);

  useEffect(() => {
    if (verbosity !== 'diagnostic' && activeTab === 'records') {
      setActiveTab('explanation');
    }
  }, [activeTab, verbosity]);

  return (
    <div className="inspector-layer" role="presentation" onMouseDown={onClose}>
      <section
        ref={inspectorRef}
        className={cx('run-inspector', `run-inspector--${verbosity}`)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="run-inspector-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="run-inspector__header">
          <div className="run-inspector__identity">
            <span className="title-icon title-icon--accent">
              <Activity size={21} strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <div className="inspector-title-line">
                <p className="eyebrow">Run Inspector · {run.id}</p>
                <Badge tone={runTone(status)} dot>
                  {sentenceCase(status)}
                </Badge>
                <Badge tone="violet">guided fixture</Badge>
              </div>
              <h2 id="run-inspector-title">{caseRecord.title}</h2>
              <p>
                Attempt {run.attempt} · {run.procedureId}@{run.procedureVersion}
              </p>
            </div>
          </div>
          <div className="run-inspector__header-actions">
            <Button
              icon={ShieldCheck}
              variant="secondary"
              onClick={() => setDiagnosticOpen(true)}
              disabled={!hasDiagnosticBundle}
              title={
                hasDiagnosticBundle
                  ? 'Open sanitized fixture preview'
                  : `The fixture bundle belongs to ${diagnosticBundle.runId}`
              }
            >
              {hasDiagnosticBundle ? 'Preview diagnostic bundle' : 'No bundle for this Run'}
            </Button>
            <IconButton
              icon={X}
              label="Close Run Inspector"
              onClick={onClose}
              data-dialog-initial-focus
            />
          </div>
        </header>

        <div className="truth-invariant" role="note">
          <Eye size={15} aria-hidden="true" />
          <span>
            <strong>{sentenceCase(verbosity)} presentation</strong> · Run identity,
            {hasDiagnosticBundle
              ? ` ${diagnosticBundle.requiredTruthRecordCount} required truth records,`
              : ''}{' '}
            Decisions, Checks, and Proof remain invariant.
          </span>
          <code>{run.context.traceId.slice(0, 12)}…</code>
        </div>

        <nav className="inspector-tabs" aria-label="Run Inspector sections">
          {(
            [
              ['explanation', 'Explanation', ListTree],
              ['timeline', `Timeline · ${run.timeline.length}`, GitBranch],
              ['records', 'Structured records', Braces],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              type="button"
              key={id}
              className={activeTab === id ? 'is-active' : undefined}
              aria-current={activeTab === id ? 'page' : undefined}
              disabled={id === 'records' && verbosity !== 'diagnostic'}
              title={
                id === 'records' && verbosity !== 'diagnostic'
                  ? 'Switch presentation to Diagnostic to reveal raw structured records'
                  : undefined
              }
              onClick={() => setActiveTab(id)}
            >
              <Icon size={15} aria-hidden="true" /> {label}
            </button>
          ))}
        </nav>

        <div className="run-inspector__body">
          {activeTab === 'explanation' ? (
            <div className="inspector-explanation">
              <section className="inspector-summary" aria-label="Run explanation summary">
                <div className="inspector-summary__item">
                  <Clock3 size={16} aria-hidden="true" />
                  <span>Duration</span>
                  <strong>{formatDuration(run.durationMs)}</strong>
                </div>
                <div className="inspector-summary__item">
                  <RefreshCw size={16} aria-hidden="true" />
                  <span>Retries</span>
                  <strong>
                    {run.steps.reduce((count, step) => count + (step.retry ?? 0), 0)} / 1
                  </strong>
                </div>
                <div className="inspector-summary__item">
                  <FileCheck2 size={16} aria-hidden="true" />
                  <span>Checks</span>
                  <strong>
                    {run.checks.filter((check) => check.status === 'passed').length} passed ·{' '}
                    {run.checks.filter((check) => check.status === 'failed').length} failed
                  </strong>
                </div>
                <div className="inspector-summary__item">
                  <Box size={16} aria-hidden="true" />
                  <span>Effects</span>
                  <strong>{run.effects.length} recorded</strong>
                </div>
              </section>

              {executionStepCount > 0 ? (
                <section className="run-exec-summary" aria-label="Per-step execution summary">
                  <div className="run-exec-summary__lead">
                    <span className="run-exec-summary__title">
                      <Cpu size={14} aria-hidden="true" /> Per-step execution
                    </span>
                    <Badge tone="violet">demo estimate</Badge>
                  </div>
                  <div className="run-exec-summary__models">
                    {modelMix.map((model) => (
                      <span className="model-chip" key={model.id}>
                        <strong>{model.label}</strong>
                        <span className="cost-pill">{model.costRelative}× cost</span>
                      </span>
                    ))}
                  </div>
                  <div className="run-exec-summary__cost">
                    <span>Estimated Run cost</span>
                    <strong>{formatCostUnits(estRunCost)}</strong>
                    <small>relative · not persisted</small>
                  </div>
                  {priorRunId ? (
                    <button
                      type="button"
                      className="prior-run-link"
                      onClick={() => onOpenRun(priorRunId)}
                    >
                      <ArrowUpRight size={13} aria-hidden="true" /> Escalated from {priorRunId}
                    </button>
                  ) : isEscalated ? (
                    <span className="prior-run-link prior-run-link--static">
                      <TrendingUp size={13} aria-hidden="true" /> Escalated attempt
                    </span>
                  ) : null}
                </section>
              ) : null}

              <div className="inspector-layout">
                <main>
                  <section className="inspector-section" aria-labelledby="steps-heading">
                    <div className="subsection-heading">
                      <div>
                        <p className="eyebrow">Procedure execution</p>
                        <h3 id="steps-heading">Steps &amp; actions</h3>
                      </div>
                      <Badge tone="neutral">{run.steps.length} steps</Badge>
                    </div>
                    <div className="step-list">
                      {run.steps.map((step, index) => {
                        const ExecutorIcon = executorIcons[step.executor];
                        return (
                          <article className="step-row" key={step.id}>
                            <div className="step-row__rail">
                              <CheckMark
                                state={
                                  step.status === 'passed'
                                    ? 'passed'
                                    : step.status === 'failed'
                                      ? 'failed'
                                      : 'pending'
                                }
                              />
                              {index < run.steps.length - 1 ? <span aria-hidden="true" /> : null}
                            </div>
                            <div className="step-row__content">
                              <div className="step-row__heading">
                                <div>
                                  <span className="executor-label">
                                    <ExecutorIcon size={13} aria-hidden="true" /> {step.executor}
                                  </span>
                                  <h4>{step.title}</h4>
                                </div>
                                <div className="step-row__meta">
                                  {step.retry ? (
                                    <Badge tone="warning">retry {step.retry}/1</Badge>
                                  ) : null}
                                  <span>{formatDuration(step.durationMs)}</span>
                                  <code>{step.id}</code>
                                </div>
                              </div>
                              <p>{step.action}</p>
                              {step.boundedOutput ? (
                                <div className="bounded-output">
                                  <TerminalSquare size={14} aria-hidden="true" />
                                  <span>{step.boundedOutput}</span>
                                </div>
                              ) : null}
                              {step.execution ? (
                                <StepExecutionPanel
                                  execution={step.execution}
                                  modelCatalog={modelCatalog}
                                  packById={packById}
                                  areaLabelById={areaLabelById}
                                />
                              ) : null}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>

                  <section className="inspector-section" aria-labelledby="proof-heading">
                    <div className="subsection-heading">
                      <div>
                        <p className="eyebrow">Completion conditions</p>
                        <h3 id="proof-heading">Checks &amp; Proof matrix</h3>
                      </div>
                      <Badge tone={failedCheckCount > 0 ? 'critical' : 'neutral'}>
                        {failedCheckCount > 0
                          ? `${failedCheckCount} required Check failed`
                          : 'no failed Check recorded'}
                      </Badge>
                    </div>
                    <div className="proof-table" role="table" aria-label="Checks and proof matrix">
                      <div className="proof-table__head" role="row">
                        <span role="columnheader">Check</span>
                        <span role="columnheader">Result</span>
                        <span role="columnheader">Proof</span>
                        <span role="columnheader">Reason code</span>
                      </div>
                      {run.checks.map((check) => {
                        const conditions = caseRecord.completionConditions.filter((condition) =>
                          check.completionConditionIds.includes(condition.id),
                        );
                        return (
                          <div className="proof-table__row" role="row" key={check.id}>
                            <span role="cell">
                              <strong>{check.name}</strong>
                              <small>
                                {check.id}@{check.checkVersion} · {formatDuration(check.durationMs)}
                              </small>
                              {conditions.map((condition) => (
                                <small key={condition.id}>
                                  {condition.id} · {condition.statement}
                                </small>
                              ))}
                            </span>
                            <span role="cell">
                              <Badge
                                tone={
                                  check.status === 'passed'
                                    ? 'positive'
                                    : check.status === 'failed'
                                      ? 'critical'
                                      : 'neutral'
                                }
                                dot
                              >
                                {check.status}
                              </Badge>
                            </span>
                            <span className="proof-links" role="cell">
                              {check.proofIds.length === 0 ? (
                                <span className="muted">No proof yet</span>
                              ) : (
                                check.proofIds.map((proofId) => {
                                  const proof = evidenceById.get(proofId);
                                  return (
                                    <button
                                      type="button"
                                      key={proofId}
                                      className={
                                        proof?.availability !== 'retained'
                                          ? 'is-unavailable'
                                          : undefined
                                      }
                                      title={proof?.retentionReason}
                                    >
                                      <Link2 size={12} aria-hidden="true" />
                                      <span>{proof?.label ?? proofId}</span>
                                      <small>
                                        {proof?.availability ?? 'missing'}
                                        {proof?.truncated ? ' · truncated' : ''}
                                      </small>
                                    </button>
                                  );
                                })
                              )}
                            </span>
                            <code role="cell">{check.reasonCode}</code>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className="inspector-section" aria-labelledby="effects-heading">
                    <div className="subsection-heading">
                      <div>
                        <p className="eyebrow">Declared side effects</p>
                        <h3 id="effects-heading">Effects</h3>
                      </div>
                      <Badge tone="positive">all bounded</Badge>
                    </div>
                    <div className="effect-list">
                      {run.effects.map((effect) => (
                        <div className="effect-row" key={effect.id}>
                          <span className="effect-row__icon">
                            {effect.type === 'file-change' ? (
                              <FileDiff size={16} aria-hidden="true" />
                            ) : (
                              <TerminalSquare size={16} aria-hidden="true" />
                            )}
                          </span>
                          <div>
                            <strong>{effect.summary}</strong>
                            <p>
                              {effect.files?.join(' · ') ?? 'Bounded command effect'} ·{' '}
                              {effect.reversible ? 'reversible' : 'not reversible'}
                            </p>
                          </div>
                          <code>{effect.id}</code>
                        </div>
                      ))}
                    </div>
                  </section>
                </main>

                <aside className="inspector-aside">
                  <Panel
                    className="reason-card"
                    accent={status === 'failed' ? 'critical' : 'warning'}
                  >
                    <div className="reason-card__heading">
                      {status === 'failed' ? (
                        <XCircle size={18} aria-hidden="true" />
                      ) : (
                        <Clock3 size={18} aria-hidden="true" />
                      )}
                      <div>
                        <span>{status === 'failed' ? 'Final outcome' : 'Current state'}</span>
                        <strong>{terminalStateEvent?.title ?? sentenceCase(status)}</strong>
                      </div>
                    </div>
                    <code>
                      {terminalStateEvent?.reasonCode ??
                        latestTimelineEvent?.reasonCode ??
                        'NO_FINAL_OUTCOME'}
                    </code>
                    <p>
                      {terminalStateEvent?.detail ??
                        latestTimelineEvent?.detail ??
                        'This Run has not produced a final outcome.'}
                    </p>
                  </Panel>

                  {run.failures.map((failure) => (
                    <Panel className="failure-card" key={failure.code}>
                      <div className="failure-card__title">
                        <AlertTriangle size={16} aria-hidden="true" /> Typed failure
                      </div>
                      <code>{failure.code}</code>
                      <p>{failure.message}</p>
                      <div>
                        <Badge tone="critical">{failure.category}</Badge>
                        <Badge tone="warning">{failure.retryable ? 'retryable' : 'terminal'}</Badge>
                      </div>
                    </Panel>
                  ))}

                  <Panel className="provenance-card">
                    <div className="subsection-heading subsection-heading--compact">
                      <div>
                        <p className="eyebrow">Why this exists</p>
                        <h3>Provenance</h3>
                      </div>
                      <Network size={17} aria-hidden="true" />
                    </div>
                    <div className="provenance-flow" aria-label="Signal to Case to Run provenance">
                      <span>
                        Signal <code>{signal.id}</code>
                      </span>
                      <ChevronRight size={13} aria-hidden="true" />
                      <span>
                        Case <code>{caseRecord.id}</code>
                      </span>
                      <ChevronRight size={13} aria-hidden="true" />
                      <span>
                        Run <code>{run.id}</code>
                      </span>
                    </div>
                    <dl className="compact-key-values">
                      <KeyValue label="Source">{signal.source}</KeyValue>
                      <KeyValue label="Fingerprint" mono>
                        {signal.fingerprint}
                      </KeyValue>
                      <KeyValue label="Decision" mono>
                        {run.decisionId}
                      </KeyValue>
                      <KeyValue label="Decision basis" mono>
                        {decision.basis.id}@{decision.basis.version}
                      </KeyValue>
                      <KeyValue label="Requested by">{decision.requestedBy}</KeyValue>
                      <KeyValue label="Approved scope">{decision.scope.length} entries</KeyValue>
                    </dl>
                  </Panel>

                  {feedbackCheck?.feedbackSignalId ? (
                    <Panel className="feedback-card" accent="warning">
                      <div className="feedback-card__heading">
                        <GitBranch size={17} aria-hidden="true" />
                        <div>
                          <span>Feedback edge</span>
                          <strong>{feedbackCheck.feedbackSignalId} proposed</strong>
                        </div>
                      </div>
                      <p>
                        Failed E2E proof exposed a stale worker-readiness assumption. The Signal can
                        propose work; it cannot mutate the project.
                      </p>
                      <div className="authority-lock">
                        <KeyRound size={14} aria-hidden="true" /> Mutation authority:{' '}
                        <strong>false</strong>
                      </div>
                      <dl className="compact-key-values">
                        <KeyValue label="Depth">
                          {feedbackGuard.feedbackDepth} / {feedbackGuard.maximumDepth}
                        </KeyValue>
                        <KeyValue label="Dedup window">
                          {feedbackGuard.deduplicationWindow}
                        </KeyValue>
                        <KeyValue label="Circuit breaker">
                          <Badge tone="positive">{feedbackGuard.circuitBreaker}</Badge>
                        </KeyValue>
                      </dl>
                    </Panel>
                  ) : null}
                </aside>
              </div>
            </div>
          ) : null}

          {activeTab === 'timeline' ? (
            <div className="timeline-view">
              <div className="timeline-view__intro">
                <div>
                  <p className="eyebrow">Correlated event sequence</p>
                  <h3>Attempt {run.attempt} timeline</h3>
                  <p>
                    Domain transitions, effects, retry, verification, and feedback in one account.
                  </p>
                </div>
                <div className="timeline-legend">
                  <span>
                    <i className="legend-dot legend-dot--truth" /> Product truth
                  </span>
                  <span>
                    <i className="legend-dot legend-dot--action" /> Action
                  </span>
                  <span>
                    <i className="legend-dot legend-dot--failure" /> Failure
                  </span>
                </div>
              </div>
              <div className="waterfall">
                {run.timeline.map((event, index) => {
                  const EventIcon = eventIcons[event.kind];
                  const startTime = run.startedAt ? new Date(run.startedAt).getTime() : 0;
                  const offset = Math.max(0, new Date(event.at).getTime() - startTime);
                  const width = run.durationMs ? Math.max(3, (offset / run.durationMs) * 100) : 0;
                  return (
                    <article
                      className={cx('waterfall-row', `waterfall-row--${event.tone}`)}
                      key={event.id}
                    >
                      <time>{formatTime(event.at)}</time>
                      <span className="waterfall-row__node">
                        <EventIcon size={14} aria-hidden="true" />
                      </span>
                      <div className="waterfall-row__content">
                        <div>
                          <Badge tone="neutral">{event.kind}</Badge>
                          <strong>{event.title}</strong>
                          {event.reasonCode ? <code>{event.reasonCode}</code> : null}
                        </div>
                        <p>{event.detail}</p>
                        <div className="waterfall-row__bar" aria-hidden="true">
                          <span style={{ width: `${Math.min(100, width + index * 1.5)}%` }} />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : null}

          {activeTab === 'records' ? (
            <div className="records-view">
              <section className="correlation-card">
                <div className="subsection-heading">
                  <div>
                    <p className="eyebrow">W3C Trace Context compatible</p>
                    <h3>Correlation &amp; causation</h3>
                  </div>
                  <Badge tone="positive">complete context</Badge>
                </div>
                <dl className="correlation-grid">
                  <KeyValue label="signal_id" mono>
                    {run.context.signalId}
                  </KeyValue>
                  <KeyValue label="case_id" mono>
                    {run.context.caseId}
                  </KeyValue>
                  <KeyValue label="run_id" mono>
                    {run.context.runId}
                  </KeyValue>
                  <KeyValue label="procedure" mono>
                    {run.context.procedureId}@{run.context.procedureVersion}
                  </KeyValue>
                  <KeyValue label="trace_id" mono>
                    {run.context.traceId}
                  </KeyValue>
                  <KeyValue label="correlation_id" mono>
                    {run.context.correlationId}
                  </KeyValue>
                  <KeyValue label="causation_id" mono>
                    {run.context.causationId}
                  </KeyValue>
                  <KeyValue label="decision_id" mono>
                    {run.context.decisionId}
                  </KeyValue>
                  <KeyValue label="policy_basis" mono>
                    {decision.basis.id}@{decision.basis.version}
                  </KeyValue>
                  <KeyValue label="signal_traceparent" mono>
                    {signal.envelope.traceparent}
                  </KeyValue>
                </dl>
              </section>

              <section className="record-stack" aria-label="Raw structured records">
                {run.timeline.map((event, index) => {
                  const relatedStep = run.steps.find((step) => step.id === event.stepId);
                  return (
                    <details key={event.id} open={index === run.timeline.length - 1}>
                      <summary>
                        <span className={cx('record-index', `record-index--${event.tone}`)}>
                          {index + 1}
                        </span>
                        <span>
                          <strong>{event.title}</strong>
                          <code>continuity.run.{event.kind}</code>
                        </span>
                        <time>{formatTime(event.at)}</time>
                        <ChevronRight size={15} aria-hidden="true" />
                      </summary>
                      <pre>
                        {JSON.stringify(
                          {
                            event_id: event.id,
                            event_type: `continuity.run.${event.kind}`,
                            occurred_at: event.at,
                            signal_id: run.context.signalId,
                            case_id: run.context.caseId,
                            run_id: run.context.runId,
                            procedure_id: run.context.procedureId,
                            procedure_version: run.context.procedureVersion,
                            decision_id: run.context.decisionId,
                            step_id: event.stepId ?? null,
                            check_id: relatedStep?.checkId ?? null,
                            trace_id: run.context.traceId,
                            correlation_id: run.context.correlationId,
                            causation_id: event.causationId,
                            reason_code: event.reasonCode ?? null,
                            detail: event.detail,
                          },
                          null,
                          2,
                        )}
                      </pre>
                    </details>
                  );
                })}
              </section>
              <div className="records-footnote">
                <Code2 size={16} aria-hidden="true" />
                <span>
                  Structured inputs and declared actions only. No raw prompts, source contents, or
                  hidden model reasoning are captured.
                </span>
              </div>
            </div>
          ) : null}
        </div>

        {diagnosticOpen && hasDiagnosticBundle ? (
          <DiagnosticBundleDialog
            bundle={diagnosticBundle}
            onClose={() => setDiagnosticOpen(false)}
          />
        ) : null}
      </section>
    </div>
  );
}
