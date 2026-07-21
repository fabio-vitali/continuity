import { useState } from 'react';
import { studioFixture } from '@continuity/contracts';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  Code2,
  Cpu,
  FileCheck2,
  GitBranch,
  KeyRound,
  Layers,
  Library,
  Play,
  Plus,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
} from 'lucide-react';

import type { StudioViewProps } from '../studio-types';
import { findOrThrow, firstOrThrow } from '../lib/fixture';
import { formatDateTime } from '../lib/format';
import { Badge, Button, Panel, SectionHeading, cx } from '../components/ui';

export function AutomationsView(props: StudioViewProps) {
  const [selectedProcedureId, setSelectedProcedureId] = useState('PROC-RESTORE-CHECKOUT');
  const selectedProcedure =
    studioFixture.procedures.find((procedure) => procedure.id === selectedProcedureId) ??
    firstOrThrow(studioFixture.procedures, 'at least one Procedure');
  const explainedRun = findOrThrow(
    studioFixture.runs,
    (run) => run.id === 'RUN-42-0',
    'RUN-42-0 for Automations',
  );
  const checkoutCheck = findOrThrow(
    explainedRun.checks,
    (check) => check.id === 'CHECK-E2E-01',
    'Checkout E2E Check for Automations',
  );
  const apiCheck = findOrThrow(
    explainedRun.checks,
    (check) => check.id === 'CHECK-API-01',
    'API Check for Automations',
  );
  const passingCheckCount = explainedRun.checks.filter((check) => check.status === 'passed').length;
  const mutatingProcedureCount = studioFixture.procedures.filter(
    (procedure) => procedure.mutating,
  ).length;
  const sharedPacks = studioFixture.contextPacks.filter(
    (pack) => pack.layer === 'core' || pack.layer === 'extension',
  );

  return (
    <div className="view view--automations">
      <SectionHeading
        eyebrow="Reusable ways of working"
        title="Automations"
        description="Versioned Procedures coordinate declared actions; Checks produce proof."
        action={
          <Button icon={Plus} variant="primary" onClick={props.runProcedure}>
            New Procedure
          </Button>
        }
      />

      <div className="automation-stats">
        <Panel>
          <span className="automation-stat__icon">
            <Library size={18} />
          </span>
          <div>
            <small>Available Procedures</small>
            <strong>{studioFixture.procedures.length}</strong>
            <span>
              {
                studioFixture.procedures.filter((procedure) => procedure.source === 'official')
                  .length
              }{' '}
              official ·{' '}
              {
                studioFixture.procedures.filter((procedure) => procedure.source === 'project')
                  .length
              }{' '}
              project
            </span>
          </div>
        </Panel>
        <Panel>
          <span className="automation-stat__icon automation-stat__icon--positive">
            <FileCheck2 size={18} />
          </span>
          <div>
            <small>Latest completed Run Checks</small>
            <strong>{explainedRun.checks.length}</strong>
            <span>
              {passingCheckCount} passing · {explainedRun.checks.length - passingCheckCount} failing
            </span>
          </div>
        </Panel>
        <Panel>
          <span className="automation-stat__icon automation-stat__icon--warning">
            <ShieldCheck size={18} />
          </span>
          <div>
            <small>Human-gated Procedures</small>
            <strong>{mutatingProcedureCount}</strong>
            <span>mutation approval required</span>
          </div>
        </Panel>
      </div>

      {props.procedureState === 'complete' || props.checkState === 'complete' ? (
        <div className="automation-demo-result" role="status">
          <Sparkles size={17} aria-hidden="true" />
          <span>
            <strong>Fixture simulation:</strong>{' '}
            {props.checkState === 'complete'
              ? 'Checkout Check reproduced the failure and proposed feedback SIG-1048. It did not gain mutation authority.'
              : 'Procedure proposal prepared. Its mutating steps remain blocked on a human Decision.'}
          </span>
          <Badge tone="warning">
            <KeyRound size={11} /> human floor active
          </Badge>
        </div>
      ) : null}

      <div className="automations-layout">
        <section className="procedure-library" aria-labelledby="procedure-library-heading">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Procedure library</p>
              <h3 id="procedure-library-heading">Available Procedures</h3>
            </div>
            <div className="library-filters">
              <button type="button" className="is-active">
                All
              </button>
              <button type="button">Official</button>
              <button type="button">Project</button>
            </div>
          </div>
          <div className="procedure-grid">
            {studioFixture.procedures.map((procedure) => (
              <button
                type="button"
                className={cx(
                  'procedure-tile',
                  selectedProcedureId === procedure.id && 'is-selected',
                )}
                key={procedure.id}
                onClick={() => setSelectedProcedureId(procedure.id)}
              >
                <span
                  className={cx(
                    'procedure-tile__icon',
                    procedure.mutating
                      ? 'procedure-tile__icon--violet'
                      : 'procedure-tile__icon--accent',
                  )}
                >
                  {procedure.id.includes('SCAN') ? (
                    <ScanSearch size={19} />
                  ) : procedure.id.includes('CHECK') ? (
                    <FileCheck2 size={19} />
                  ) : (
                    <Sparkles size={19} />
                  )}
                </span>
                <span className="procedure-tile__content">
                  <span className="procedure-tile__topline">
                    <Badge tone={procedure.source === 'official' ? 'accent' : 'violet'}>
                      {procedure.source}
                    </Badge>
                    {procedure.mutating ? (
                      <Badge tone="warning">
                        <KeyRound size={10} /> mutating
                      </Badge>
                    ) : (
                      <Badge tone="positive">read-only</Badge>
                    )}
                  </span>
                  <strong>{procedure.name}</strong>
                  <small>{procedure.description}</small>
                  <span className="procedure-tile__footer">
                    <code>v{procedure.version}</code>
                    <span>
                      {procedure.lastRunAt
                        ? `Last run ${formatDateTime(procedure.lastRunAt)}`
                        : 'Never run'}
                    </span>
                  </span>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </section>

        <Panel className="procedure-detail">
          <header className="procedure-detail__header">
            <span className="title-icon title-icon--violet">
              {selectedProcedure.id.includes('CHECK') ? (
                <FileCheck2 size={20} />
              ) : selectedProcedure.id.includes('SCAN') ? (
                <ScanSearch size={20} />
              ) : (
                <Sparkles size={20} />
              )}
            </span>
            <div>
              <p className="eyebrow">
                {selectedProcedure.id} · v{selectedProcedure.version}
              </p>
              <h2>{selectedProcedure.name}</h2>
              <p>{selectedProcedure.description}</p>
            </div>
            <Badge tone={selectedProcedure.status === 'available' ? 'positive' : 'warning'} dot>
              {selectedProcedure.status}
            </Badge>
          </header>

          <div className="procedure-properties">
            <div>
              <span>
                <ShieldCheck size={15} /> Authority
              </span>
              <strong>
                {selectedProcedure.mutating ? 'Human approval required' : 'Read-only execution'}
              </strong>
            </div>
            <div>
              <span>
                <Code2 size={15} /> Contract
              </span>
              <strong>
                <code>
                  {selectedProcedure.id.toLowerCase()}@{selectedProcedure.version}
                </code>
              </strong>
            </div>
            <div>
              <span>
                <GitBranch size={15} /> Ownership
              </span>
              <strong>
                {selectedProcedure.source === 'official'
                  ? 'Continuity product'
                  : 'Tiny Orders project'}
              </strong>
            </div>
          </div>

          {selectedProcedure.steps.length > 0 ? (
            <section className="template-steps" aria-labelledby="template-steps-heading">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Declared execution</p>
                  <h3 id="template-steps-heading">Procedure steps</h3>
                </div>
                <Badge tone="neutral">{selectedProcedure.steps.length} steps</Badge>
              </div>
              {selectedProcedure.steps.map((step, index) => (
                <div className="template-step" key={step.id}>
                  <span className="template-step__number">{index + 1}</span>
                  <span className="template-step__icon">
                    {step.executor === 'agent' ? (
                      <Bot size={15} />
                    ) : step.executor === 'command' ? (
                      <TerminalSquare size={15} />
                    ) : (
                      <FileCheck2 size={15} />
                    )}
                  </span>
                  <div>
                    <strong>{step.title}</strong>
                    <small>{step.action}</small>
                  </div>
                  <Badge tone={step.executor === 'agent' ? 'violet' : 'neutral'}>
                    {step.executor}
                  </Badge>
                </div>
              ))}
            </section>
          ) : (
            <section className="read-only-contract">
              <FileCheck2 size={18} />
              <div>
                <strong>Typed read-only executor</strong>
                <p>
                  This fixture action collects bounded facts or test results and records structured
                  proof.
                </p>
              </div>
            </section>
          )}

          {selectedProcedure.mutating ? (
            <div className="procedure-gate">
              <KeyRound size={17} />
              <div>
                <strong>Mutation boundary</strong>
                <p>
                  Running this Procedure creates a scoped proposal. A human Decision is still
                  required before any effect.
                </p>
              </div>
            </div>
          ) : null}

          <div className="procedure-detail__actions">
            <Button variant="ghost" onClick={() => props.navigate('history')}>
              View run history
            </Button>
            <Button
              icon={Play}
              variant="primary"
              onClick={
                selectedProcedure.id.includes('SCAN')
                  ? props.runScan
                  : selectedProcedure.id.includes('CHECK')
                    ? props.runCheck
                    : props.runProcedure
              }
            >
              {selectedProcedure.mutating
                ? 'Prepare Run proposal'
                : selectedProcedure.id.includes('SCAN')
                  ? 'Run scan now'
                  : 'Run Check now'}
            </Button>
          </div>
        </Panel>
      </div>

      <section className="check-library" aria-labelledby="checks-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Verification catalog</p>
            <h3 id="checks-heading">Project Checks</h3>
          </div>
          <Button size="small" variant="ghost" icon={Plus}>
            Define Check
          </Button>
        </div>
        <div className="check-library__grid">
          <Panel className="automation-check-card">
            <div className="automation-check-card__topline">
              <span className="title-icon title-icon--accent">
                <FileCheck2 size={17} />
              </span>
              <Badge tone="critical" dot>
                failing
              </Badge>
            </div>
            <h3>Checkout E2E Check</h3>
            <p>Real-browser checkout journey against isolated Tiny Orders.</p>
            <dl>
              <div>
                <dt>Contract</dt>
                <dd>
                  <code>
                    {checkoutCheck.id}@{checkoutCheck.checkVersion}
                  </code>
                </dd>
              </div>
              <div>
                <dt>Last result</dt>
                <dd>{checkoutCheck.reasonCode}</dd>
              </div>
              <div>
                <dt>Proof</dt>
                <dd>{checkoutCheck.proofIds.length} references</dd>
              </div>
            </dl>
            <Button icon={Play} variant="secondary" onClick={props.runCheck}>
              Run Checkout Check
            </Button>
          </Panel>
          <Panel className="automation-check-card">
            <div className="automation-check-card__topline">
              <span className="title-icon title-icon--positive">
                <CheckCircle2 size={17} />
              </span>
              <Badge tone="positive" dot>
                passing
              </Badge>
            </div>
            <h3>Order API integration</h3>
            <p>Verifies persistence, response contract, and transactional outbox.</p>
            <dl>
              <div>
                <dt>Contract</dt>
                <dd>
                  <code>
                    {apiCheck.id}@{apiCheck.checkVersion}
                  </code>
                </dd>
              </div>
              <div>
                <dt>Last result</dt>
                <dd>{apiCheck.reasonCode}</dd>
              </div>
              <div>
                <dt>Proof</dt>
                <dd>{apiCheck.proofIds.length} reference</dd>
              </div>
            </dl>
            <Button icon={Play} variant="secondary" onClick={props.runCheck}>
              Run API Check
            </Button>
          </Panel>
          <Panel className="automation-check-card automation-check-card--feedback">
            <div className="automation-check-card__topline">
              <span className="title-icon title-icon--warning">
                <GitBranch size={17} />
              </span>
              <Badge tone="warning">feedback guard</Badge>
            </div>
            <h3>Check feedback policy</h3>
            <p>A failed Check may propose a Signal with evidence, never a mutating Run.</p>
            <div className="feedback-policy-flow">
              <span>Check fails</span>
              <ArrowRight size={13} />
              <span>Signal proposed</span>
              <ArrowRight size={13} />
              <span>Human review</span>
            </div>
            <div className="authority-lock">
              <KeyRound size={14} /> Mutation authority: <strong>false</strong>
            </div>
          </Panel>
        </div>
      </section>

      <section className="model-catalog" aria-labelledby="model-catalog-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Environment resource · replaceable</p>
            <h3 id="model-catalog-heading">Model Catalog</h3>
            <p>
              Per-step model and effort resolve from here. The core treats every id as opaque;
              choosing power per step is what enables cost savings.
            </p>
          </div>
          <Badge tone="violet">demo · env-resolved</Badge>
        </div>
        <div className="model-catalog__grid">
          {studioFixture.modelCatalog.map((model) => (
            <Panel className="model-card" key={model.id}>
              <div className="model-card__top">
                <span className="title-icon title-icon--accent">
                  <Cpu size={17} />
                </span>
                <div>
                  <strong>{model.label}</strong>
                  <code>{model.id}</code>
                </div>
                <span className="cost-pill">{model.costRelative}× cost</span>
              </div>
              <div className="model-card__row">
                <span>Efforts</span>
                <div className="chip-row">
                  {model.effortSupported.map((effort) => (
                    <span className="mini-chip" key={effort}>
                      {effort}
                    </span>
                  ))}
                </div>
              </div>
              <div className="model-card__row">
                <span>Capabilities</span>
                <div className="chip-row">
                  {model.capabilities.map((capability) => (
                    <span className="mini-chip mini-chip--accent" key={capability}>
                      {capability}
                    </span>
                  ))}
                </div>
              </div>
            </Panel>
          ))}
        </div>
      </section>

      <section className="pack-library" aria-labelledby="pack-library-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Reusable context libraries</p>
            <h3 id="pack-library-heading">Context Packs · core &amp; org</h3>
            <p>
              Layered, versioned guidance composed into an agent step. Project-layer packs live
              under the reviewed Project Profile.
            </p>
          </div>
          <Badge tone="neutral">{sharedPacks.length} packs</Badge>
        </div>
        <div className="pack-library__grid">
          {sharedPacks.map((pack) => (
            <Panel className={cx('library-pack', `library-pack--${pack.layer}`)} key={pack.id}>
              <div className="library-pack__top">
                <span className="library-pack__icon">
                  <Layers size={15} />
                </span>
                <Badge tone={pack.layer === 'core' ? 'accent' : 'violet'}>{pack.layer}</Badge>
                <span className="library-pack__source">source · {pack.source}</span>
              </div>
              <strong>{pack.title}</strong>
              <p>{pack.summary}</p>
              <code>{pack.id}</code>
              <span
                className={cx('library-pack__ref', !pack.sourceRef && 'library-pack__ref--shipped')}
              >
                {pack.sourceRef ? `native · ${pack.sourceRef}` : 'product-shipped'}
              </span>
            </Panel>
          ))}
        </div>
      </section>
    </div>
  );
}
