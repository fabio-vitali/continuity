import type {
  AvailableModel,
  Decision,
  DecisionStatus,
  Run,
  RunStatus,
} from '@continuity/contracts';
import { CircleStop, Coins, Cpu, Pause, Play, RotateCcw, ShieldCheck, ShieldX } from 'lucide-react';

import { Badge, Button, Panel } from './ui';
import { runTone, sentenceCase } from '../lib/format';
import { EST_TOKENS_CAVEAT, formatCostUnits, formatTokens, runCostLines } from '../lib/cost';

interface DecisionPanelProps {
  decisionStatus: DecisionStatus;
  runStatus: RunStatus;
  onApprove: () => void;
  onReject: () => void;
  onResetDecision: () => void;
  onPause: () => void;
  onInterrupt: () => void;
  onResume: () => void;
  compact?: boolean;
  locked?: boolean;
  decision: Decision;
  run: Run;
  modelCatalog: AvailableModel[];
  caseAcceptanceDecisionId: string;
}

export function DecisionPanel({
  decisionStatus,
  runStatus,
  onApprove,
  onReject,
  onResetDecision,
  onPause,
  onInterrupt,
  onResume,
  compact = false,
  locked = false,
  decision,
  run,
  modelCatalog,
  caseAcceptanceDecisionId,
}: DecisionPanelProps) {
  const isControllable = decisionStatus === 'approved';
  const canResume = runStatus === 'paused' || runStatus === 'interrupted';
  const costLines = runCostLines(run, modelCatalog);
  const derivedRunCost = costLines.reduce((total, line) => total + line.cost, 0);

  return (
    <Panel
      className={compact ? 'decision-card decision-card--compact' : 'decision-card'}
      accent="warning"
    >
      <div className="decision-card__header">
        <span className="decision-card__icon" aria-hidden="true">
          <ShieldCheck size={20} strokeWidth={1.8} />
        </span>
        <div>
          <p className="eyebrow">Human decision · {decision.id}</p>
          <h3>
            {decisionStatus === 'pending'
              ? 'Approve a scoped mutation'
              : decisionStatus === 'approved'
                ? 'Mutation approved'
                : 'Mutation rejected'}
          </h3>
        </div>
        <Badge
          tone={
            decisionStatus === 'approved'
              ? 'positive'
              : decisionStatus === 'rejected'
                ? 'critical'
                : 'warning'
          }
          dot
        >
          {sentenceCase(decisionStatus)}
        </Badge>
      </div>

      {decisionStatus === 'pending' ? (
        <>
          <p className="decision-card__copy">
            {decision.summary} Procedure {run.procedureVersion} declares {run.effects.length}{' '}
            bounded effects under {decision.basis.id}@{decision.basis.version}.
          </p>
          {!compact ? (
            <div className="effect-preview" aria-label="Proposed effects">
              <span>{run.effects.flatMap((effect) => effect.files ?? []).length} scoped files</span>
              <span>
                {run.effects.filter((effect) => effect.type === 'command').length} command effects
              </span>
              <span>
                {run.effects.every((effect) => effect.reversible) ? 'reversible' : 'mixed'}
              </span>
              <code>{decision.reasonCode}</code>
            </div>
          ) : null}
          {!compact && costLines.length > 0 ? (
            <div className="decision-cost" aria-label="Derived execution cost estimate">
              <div className="decision-cost__head">
                <span>
                  <Cpu size={13} aria-hidden="true" /> Execution plan
                </span>
                <Badge tone="violet">relative estimate · not persisted</Badge>
              </div>
              <div className="decision-cost__rows">
                {costLines.map((line) => (
                  <div className="decision-cost__row" key={line.stepId}>
                    <span className="decision-cost__title">{line.title}</span>
                    <code>{line.modelLabel}</code>
                    <span className="decision-cost__effort">{line.effort}</span>
                    <span className="decision-cost__tokens" title={EST_TOKENS_CAVEAT}>
                      {formatTokens(line.estTokens)}
                    </span>
                    <strong>{formatCostUnits(line.cost)}</strong>
                  </div>
                ))}
              </div>
              <div className="decision-cost__total">
                <Coins size={13} aria-hidden="true" />
                <span>Derived Run total</span>
                <strong>{formatCostUnits(derivedRunCost)}</strong>
                <small>cost visibility before approval</small>
              </div>
            </div>
          ) : null}
          {locked ? (
            <div className="decision-card__lock">
              Replay the Signal review, deduplication, and Case acceptance first. That acceptance
              records {caseAcceptanceDecisionId} before mutation approval becomes available.
            </div>
          ) : null}
          <div className="decision-card__actions">
            <Button icon={ShieldCheck} variant="primary" onClick={onApprove} disabled={locked}>
              Approve &amp; start Run
            </Button>
            <Button icon={ShieldX} variant="ghost" onClick={onReject} disabled={locked}>
              Reject mutation
            </Button>
          </div>
        </>
      ) : null}

      {decisionStatus === 'rejected' ? (
        <div className="decision-card__resolved">
          <p>
            No effects were applied. The rejection is durable product truth and the Case remains
            open for a revised proposal.
          </p>
          <Button icon={RotateCcw} variant="secondary" onClick={onResetDecision}>
            Review revised proposal
          </Button>
        </div>
      ) : null}

      {isControllable ? (
        <div className="run-control">
          <div>
            <span className="muted-label">{run.id}</span>
            <div className="run-control__status">
              <Badge tone={runTone(runStatus)} dot>
                {sentenceCase(runStatus)}
              </Badge>
              <span>Approval remains attached to this scoped attempt.</span>
            </div>
          </div>
          <div className="run-control__actions">
            {runStatus === 'running' ? (
              <Button icon={Pause} onClick={onPause}>
                Pause
              </Button>
            ) : null}
            {canResume ? (
              <Button icon={Play} variant="primary" onClick={onResume}>
                Resume
              </Button>
            ) : null}
            {runStatus !== 'interrupted' ? (
              <Button icon={CircleStop} variant="ghost" onClick={onInterrupt}>
                Interrupt
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Panel>
  );
}
