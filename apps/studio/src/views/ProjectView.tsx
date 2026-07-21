import { studioFixture } from '@continuity/contracts';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  Code2,
  FileCode2,
  FileDiff,
  FolderGit2,
  Gauge,
  GitBranch,
  Info,
  Layers3,
  Plus,
  Radar,
  RotateCcw,
  ScanSearch,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

import type { StudioViewProps } from '../studio-types';
import { findOrThrow } from '../lib/fixture';
import { formatConfidence, formatDateTime, sentenceCase } from '../lib/format';
import { Badge, Button, Panel, ProgressBar, SectionHeading, cx } from '../components/ui';

export function ProjectView(props: StudioViewProps) {
  const project = studioFixture.project;
  const proposedCount = Object.values(props.profileDiffStatuses).filter(
    (status) => status === 'proposed',
  ).length;
  const reviewedFactCount = project.facts.filter((fact) => fact.reviewed).length;
  const averageConfidence =
    project.facts.reduce((total, fact) => total + fact.confidence, 0) / project.facts.length;
  const profileDecision = findOrThrow(
    studioFixture.decisions,
    (decision) => decision.id === project.proposedDiffDecisionId,
    `Decision ${project.proposedDiffDecisionId} for Project Profile diff`,
  );
  const driftSignal = findOrThrow(
    studioFixture.signals,
    (signal) => signal.type === 'project.drift',
    'Project drift Signal',
  );
  const areas = project.areas ?? [];
  const areaLabelById = new Map(areas.map((area) => [area.id, area.label]));
  const projectPacks = studioFixture.contextPacks.filter((pack) => pack.layer === 'project');
  const unreviewedPackCount = projectPacks.filter((pack) => !pack.reviewed).length;
  // Deterministic drift detection: a completed Run changed the file a pack pins as its
  // exemplar, so the pinned digest is stale. Whether the new code is exemplary is a
  // separate human judgment, proposed as a promotion.
  const completedRunChangedFiles = new Set(
    studioFixture.runs
      .filter((run) => run.status === 'complete')
      .flatMap((run) => run.effects.flatMap((effect) => effect.files ?? [])),
  );
  const exemplarDrifted = (sourceRef: string | undefined) => {
    const path = sourceRef?.split('@')[0];
    return path !== undefined && completedRunChangedFiles.has(path);
  };
  const promotionProposals = studioFixture.decisions
    .filter((decision) => decision.kind === 'promotion' && decision.status === 'pending')
    .map((decision) => ({
      decision,
      sourceCase: studioFixture.cases.find((item) => item.decisionIds.includes(decision.id)),
      targetPack: studioFixture.contextPacks.find((pack) => pack.id === decision.target.id),
    }));
  const replayDiffStatuses = Object.values(props.profileDiffStatuses);
  const profileDecisionReplayStatus = replayDiffStatuses.every((status) => status === 'accepted')
    ? 'approved'
    : replayDiffStatuses.every((status) => status === 'rejected')
      ? 'rejected'
      : proposedCount === project.proposedDiff.length
        ? profileDecision.status
        : 'reviewing';

  return (
    <div className="view view--project">
      <SectionHeading
        eyebrow="Reviewed consumer binding"
        title="Project"
        description="Sourced repository facts become a profile only after review."
        action={
          <Button icon={ScanSearch} variant="primary" onClick={props.runScan}>
            {props.scanState === 'complete' ? 'Rescan complete' : 'Rescan Project'}
          </Button>
        }
      />

      <Panel className="project-identity">
        <span className="project-identity__icon">
          <FolderGit2 size={25} strokeWidth={1.7} />
        </span>
        <div className="project-identity__copy">
          <div>
            <h2>{project.projectName}</h2>
            <Badge tone="violet" dot>
              fixture profile
            </Badge>
          </div>
          <code>{project.root}</code>
        </div>
        <div className="project-identity__meta">
          <span>
            <small>Operating mode</small>
            <strong>
              <ShieldCheck size={14} /> {sentenceCase(project.mode)}
            </strong>
          </span>
          <span>
            <small>Last deterministic scan</small>
            <strong>{formatDateTime(project.lastScanAt)}</strong>
          </span>
          <span>
            <small>Pending Decision</small>
            <strong>{project.proposedDiffDecisionId}</strong>
          </span>
        </div>
      </Panel>

      {props.scanState === 'complete' ? (
        <div className="scan-result-banner" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>
            <strong>Fixture rescan complete.</strong> {project.facts.length} sourced facts
            inspected; {project.proposedDiff.length} changes remain proposed for review.
          </span>
          <Badge tone="positive">no silent writes</Badge>
        </div>
      ) : null}

      <div className="project-metrics">
        <Panel>
          <span className="project-metric-icon">
            <Layers3 size={18} />
          </span>
          <span>
            <small>Reviewed facts</small>
            <strong>{reviewedFactCount}</strong>
            <em>of {project.facts.length} sourced</em>
          </span>
        </Panel>
        <Panel>
          <span className="project-metric-icon project-metric-icon--warning">
            <FileDiff size={18} />
          </span>
          <span>
            <small>Proposed changes</small>
            <strong>{proposedCount}</strong>
            <em>review required</em>
          </span>
        </Panel>
        <Panel>
          <span className="project-metric-icon project-metric-icon--positive">
            <Gauge size={18} />
          </span>
          <span>
            <small>Mean confidence</small>
            <strong>{formatConfidence(averageConfidence)}</strong>
            <em>from fixture sources</em>
          </span>
        </Panel>
        <Panel>
          <span className="project-metric-icon project-metric-icon--violet">
            <GitBranch size={18} />
          </span>
          <span>
            <small>Project mode</small>
            <strong>{sentenceCase(project.mode)}</strong>
            <em>human floor active</em>
          </span>
        </Panel>
      </div>

      <div className="project-columns">
        <section>
          <Panel className="profile-facts-card">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Project Profile · reviewed</p>
                <h3>Sourced facts</h3>
              </div>
              <div className="profile-filter">
                <button type="button">
                  All facts <ChevronDown size={13} />
                </button>
                <Badge tone="positive">
                  <Check size={12} /> reviewed
                </Badge>
              </div>
            </div>
            <div className="fact-table" role="table" aria-label="Project Profile facts">
              <div className="fact-table__head" role="row">
                <span role="columnheader">Fact</span>
                <span role="columnheader">Current binding</span>
                <span role="columnheader">Source</span>
                <span role="columnheader">Confidence</span>
              </div>
              {project.facts.map((fact) => (
                <div className="fact-table__row" role="row" key={fact.id}>
                  <span role="cell">
                    <span className="fact-icon">
                      {fact.label.includes('API') ? (
                        <Server size={15} />
                      ) : fact.label.includes('command') ? (
                        <Code2 size={15} />
                      ) : (
                        <FileCode2 size={15} />
                      )}
                    </span>
                    <strong>{fact.label}</strong>
                  </span>
                  <span role="cell">
                    <code>{fact.value}</code>
                  </span>
                  <span role="cell">
                    <small>{fact.source}</small>
                  </span>
                  <span role="cell">
                    <Badge tone={fact.confidence > 0.95 ? 'positive' : 'accent'}>
                      {formatConfidence(fact.confidence)}
                    </Badge>
                  </span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="areas-card">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Consumer-derived taxonomy</p>
                <h3>Project areas</h3>
                <p>
                  Scanned from this consumer&rsquo;s own structure and documentation. It varies per
                  project and is not a product-fixed set.
                </p>
              </div>
              <Badge tone="neutral">{areas.length} areas</Badge>
            </div>
            <div className="area-grid">
              {areas.map((area) => (
                <div className="area-tile" key={area.id}>
                  <span className="area-tile__icon">
                    <Layers3 size={15} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{area.label}</strong>
                    <code>{area.id}</code>
                    {area.paths?.length ? <small>{area.paths.join(' · ')}</small> : null}
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="project-packs-card">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Project-layer Context Packs · reviewed like Facts</p>
                <h3>Area guidance packs</h3>
                <p>
                  The consumer&rsquo;s per-area best-practices. A rescan proposes diffs on these; it
                  never rewrites an accepted pack.
                </p>
              </div>
              <Badge tone={unreviewedPackCount > 0 ? 'warning' : 'positive'}>
                {unreviewedPackCount > 0
                  ? `${unreviewedPackCount} awaiting review`
                  : 'all reviewed'}
              </Badge>
            </div>
            <div className="project-pack-list">
              {projectPacks.map((pack) => (
                <div
                  className={cx('project-pack', !pack.reviewed && 'project-pack--unreviewed')}
                  key={pack.id}
                >
                  <div className="project-pack__top">
                    {pack.areaId ? (
                      <span className="area-chip">
                        {areaLabelById.get(pack.areaId) ?? pack.areaId}
                      </span>
                    ) : null}
                    <strong>{pack.title}</strong>
                    {pack.reviewed ? (
                      <Badge tone="positive">
                        <Check size={11} aria-hidden="true" /> reviewed
                      </Badge>
                    ) : (
                      <Badge tone="warning">
                        <CircleAlert size={11} aria-hidden="true" /> unreviewed
                      </Badge>
                    )}
                  </div>
                  <p>{pack.summary}</p>
                  {pack.sourceRef ? (
                    <div className="project-pack__ref">
                      <FileCode2 size={12} aria-hidden="true" /> native reference ·{' '}
                      <code>{pack.sourceRef}</code>
                      {exemplarDrifted(pack.sourceRef) ? (
                        <Badge tone="warning">
                          <CircleAlert size={11} aria-hidden="true" /> pinned exemplar drifted
                        </Badge>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="project-pack__meta">
                    <code>{pack.id}</code>
                    <span>
                      <Gauge size={12} aria-hidden="true" />{' '}
                      {formatConfidence(pack.confidence ?? 0)}
                    </span>
                    <span>source · {pack.source}</span>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          {promotionProposals.length > 0 ? (
            <Panel className="promotion-card" accent="violet">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Post-completion · human floor</p>
                  <h3>Promotion proposals</h3>
                  <p>
                    A verified Case may propose a change to the project&rsquo;s own reviewed
                    guardrails. It is reviewed like a Profile diff and applied only when you
                    approve.
                  </p>
                </div>
                <Badge tone="warning">{promotionProposals.length} awaiting review</Badge>
              </div>
              {promotionProposals.map(({ decision, sourceCase, targetPack }) => (
                <div className="promotion-proposal" key={decision.id}>
                  <div className="promotion-proposal__top">
                    <Badge tone="violet">promotion</Badge>
                    <code>{decision.id}</code>
                    {sourceCase ? (
                      <span className="promotion-proposal__source">
                        from verified <code>{sourceCase.id}</code>
                      </span>
                    ) : null}
                    <Badge tone="warning">{decision.status}</Badge>
                  </div>
                  <p>{decision.summary}</p>
                  <div className="promotion-proposal__meta">
                    <span>
                      <ShieldCheck size={12} aria-hidden="true" /> {decision.reasonCode}
                    </span>
                    <span>
                      target · {decision.target.type}
                      {targetPack ? ` · ${targetPack.title}` : ''}
                    </span>
                    <code>{decision.scope.join(' · ')}</code>
                  </div>
                  <div className="promotion-proposal__note">
                    <Info size={13} aria-hidden="true" />
                    <span>
                      Nothing is applied until you approve, and the completed Case is not reopened.
                      Ranking which patterns deserve promotion is deferred to the runtime — in this
                      fixture a human authors and accepts the proposal.
                    </span>
                  </div>
                </div>
              ))}
            </Panel>
          ) : null}

          <Panel className="profile-diff-card" accent="warning">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Maintenance rescan · {driftSignal.id}</p>
                <h3>Proposed Profile diff</h3>
                <p>Repository changes never rewrite the reviewed binding silently.</p>
              </div>
              <div className="profile-diff-actions">
                <Badge tone="warning">{proposedCount} awaiting review</Badge>
                {proposedCount > 0 ? (
                  <Button size="small" variant="primary" onClick={props.acceptAllProfileDiffs}>
                    Accept all sourced changes
                  </Button>
                ) : null}
              </div>
            </div>
            <div className="profile-decision-record">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>
                <strong>{profileDecision.id}</strong> ·{' '}
                {profileDecisionReplayStatus === 'approved'
                  ? 'HUMAN_PROFILE_CHANGES_ACCEPTED'
                  : profileDecisionReplayStatus === 'rejected'
                    ? 'HUMAN_PROFILE_CHANGES_REJECTED'
                    : profileDecision.reasonCode}{' '}
                · {profileDecision.basis.id}@{profileDecision.basis.version}
              </span>
              <Badge
                tone={
                  profileDecisionReplayStatus === 'approved'
                    ? 'positive'
                    : profileDecisionReplayStatus === 'rejected'
                      ? 'critical'
                      : 'warning'
                }
              >
                {profileDecisionReplayStatus} · replay
              </Badge>
            </div>
            <div className="diff-list">
              {project.proposedDiff.map((entry) => {
                const status = props.profileDiffStatuses[entry.id] ?? entry.status;
                const operationIcon =
                  entry.operation === 'add'
                    ? Plus
                    : entry.operation === 'remove'
                      ? Trash2
                      : RotateCcw;
                const OperationIcon = operationIcon;
                return (
                  <article
                    className={cx(
                      'diff-entry',
                      `diff-entry--${entry.operation}`,
                      status !== 'proposed' && 'is-resolved',
                    )}
                    key={entry.id}
                  >
                    <div className="diff-entry__header">
                      <span className="diff-operation">
                        <OperationIcon size={14} /> {entry.operation}
                      </span>
                      <code>{entry.path}</code>
                      <span className="diff-confidence">
                        <Radar size={12} /> {formatConfidence(entry.confidence)}
                      </span>
                      <Badge
                        tone={
                          status === 'accepted'
                            ? 'positive'
                            : status === 'rejected'
                              ? 'critical'
                              : 'warning'
                        }
                      >
                        {status}
                      </Badge>
                    </div>
                    <div className="diff-entry__body">
                      <div className="diff-values">
                        {entry.before ? (
                          <div className="diff-value diff-value--before">
                            <span>−</span>
                            <code>{entry.before}</code>
                          </div>
                        ) : null}
                        {entry.after ? (
                          <div className="diff-value diff-value--after">
                            <span>+</span>
                            <code>{entry.after}</code>
                          </div>
                        ) : null}
                      </div>
                      <div className="diff-source">
                        <small>Sourced from</small>
                        <span>
                          <FileCode2 size={13} /> {entry.source}
                        </span>
                      </div>
                      {status === 'proposed' ? (
                        <div className="diff-entry__actions">
                          <Button
                            size="small"
                            icon={Check}
                            variant="secondary"
                            onClick={() => props.setProfileDiffStatus(entry.id, 'accepted')}
                          >
                            Accept
                          </Button>
                          <Button
                            size="small"
                            icon={X}
                            variant="ghost"
                            onClick={() => props.setProfileDiffStatus(entry.id, 'rejected')}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="small"
                          variant="ghost"
                          onClick={() => props.setProfileDiffStatus(entry.id, 'proposed')}
                        >
                          Undo
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </Panel>
        </section>

        <aside>
          <Panel className="mode-card">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Human control</p>
                <h3>Operating mode</h3>
              </div>
              <Badge tone="accent">{sentenceCase(project.mode)}</Badge>
            </div>
            <div className="mode-selector" role="radiogroup" aria-label="Project operating mode">
              <button type="button" role="radio" aria-checked="false">
                <span>
                  <Radar size={16} />
                </span>
                <div>
                  <strong>Observe</strong>
                  <small>Capture and explain only</small>
                </div>
              </button>
              <button type="button" role="radio" aria-checked="true" className="is-selected">
                <span>
                  <Sparkles size={16} />
                </span>
                <div>
                  <strong>Guide</strong>
                  <small>Propose; human starts mutations</small>
                </div>
                <CheckCircle2 size={15} />
              </button>
              <button type="button" role="radio" aria-checked="false">
                <span>
                  <ShieldCheck size={16} />
                </span>
                <div>
                  <strong>Execute</strong>
                  <small>Later opt-in policy automation</small>
                </div>
                <Badge tone="neutral">locked</Badge>
              </button>
            </div>
            <div className="mode-note">
              <Info size={14} />
              <p>Procedure and policy promotion always retain a human floor.</p>
            </div>
          </Panel>

          <Panel className="scan-summary-card">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Latest scan</p>
                <h3>Binding health</h3>
              </div>
              <Badge tone="positive">healthy</Badge>
            </div>
            <div className="scan-ring">
              <div>
                <strong>{project.facts.length}</strong>
                <span>facts</span>
              </div>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="43" />
                <circle cx="50" cy="50" r="43" pathLength="100" />
              </svg>
            </div>
            <div className="scan-breakdown">
              <ProgressBar
                value={Math.round(averageConfidence * 100)}
                label="Average source confidence"
              />
              <ProgressBar
                value={Math.round((reviewedFactCount / project.facts.length) * 100)}
                label="Human review coverage"
              />
              <ProgressBar
                value={Math.round(
                  ((project.proposedDiff.length - proposedCount) / project.proposedDiff.length) *
                    100,
                )}
                label="Proposed diff reviewed"
              />
            </div>
            <dl>
              <div>
                <dt>
                  <Clock3 size={13} /> Last scan
                </dt>
                <dd>{formatDateTime(project.lastScanAt)}</dd>
              </div>
              <div>
                <dt>
                  <Code2 size={13} /> Signal
                </dt>
                <dd>{driftSignal.id}</dd>
              </div>
              <div>
                <dt>
                  <CircleAlert size={13} /> Proposed changes
                </dt>
                <dd>{project.proposedDiff.length}</dd>
              </div>
            </dl>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
