import type {
  StudioCase,
  StudioDecisionReason,
  StudioProposals,
  StudioRun,
  StudioSignal,
  StudioSurface,
} from '@continuity/contracts/runtime';

import { CommandLine } from '../components/CommandLine';
import { DecisionForm } from '../components/DecisionForm';
import { CaseOpeningForm, RunStartForm } from '../components/ProposalForms';
import {
  Chip,
  Disclosure,
  Empty,
  IntendedProcedure,
  KeyValue,
  KeyValues,
  Note,
  Panel,
  Register,
  StateChip,
} from '../components/ui';
import { lifecycleTone, plural, when } from '../lib/format';

/**
 * **Cases** — _what did I accept, and where has it got to?_
 *
 * Two of the wording rules are load-bearing here:
 *
 * - **rule 1**: acceptance and lifecycle are two facts and stay two. There is
 *   no combined word anywhere on this view;
 * - **rule 4**: a Case that is open with a failed Run is an **open** Case. The
 *   word "failed" belongs to the Run and to a named Check, and the attention
 *   line says which Run it came from so a reader can go and look.
 *
 * Since increment 25 this is also the one view with a **control**, and two more
 * rules are load-bearing here. **Rule 13**: the control appears only where the
 * record itself proposes the act, it appears only in served mode, the reason is
 * chosen with no default, and the Case's completion conditions are open on the
 * screen when the choice is made. **Rule 14**: every other awaiting act keeps
 * its printed line and says why it is a line rather than a control.
 */
export function CasesView({
  cases,
  runs,
  signals,
  proposals,
  actorNote,
  surface,
  reasons,
}: {
  cases: readonly StudioCase[];
  runs: readonly StudioRun[];
  signals: readonly StudioSignal[];
  proposals: StudioProposals;
  actorNote: string;
  surface: StudioSurface;
  reasons: readonly StudioDecisionReason[];
}) {
  /**
   * The write surface, in one expression: an act this surface may perform, on a
   * line the record already proposed, in the mode that can send one. The server
   * re-derives the same fact from a freshly replayed ledger before recording
   * anything, so this decides what is *offered* and never what is *permitted*.
   */
  const offersControl = (entry: StudioCase) =>
    surface.mode === 'served' &&
    surface.csrf_token !== undefined &&
    entry.next_command !== null &&
    entry.next_command.complete &&
    entry.next_command.act === 'case-acceptance';

  /**
   * Newest first (the owner's third ask, 2026-08-02): a rendering order over
   * the `created_at` every Case already carries, nothing re-derived.
   */
  const sortedCases = cases.toSorted((a, b) => b.created_at.localeCompare(a.created_at));

  /**
   * The owner's second ask, 2026-08-02: completed Cases sit among the open
   * ones and take the attention away from them. Split into the two groups a
   * default rendering needs, and hold the completed one back behind a
   * disclosure that says how many and still offers it whole.
   */
  const openCases = sortedCases.filter((entry) => entry.lifecycle !== 'completed');
  const completedCases = sortedCases.filter((entry) => entry.lifecycle === 'completed');

  const renderCase = (entry: StudioCase) => (
    <Panel key={entry.case_id} as="article" id={`case-${entry.case_id}`}>
      <div className="panel__head">
        <h3>{entry.title}</h3>
        <span className="chips">
          <StateChip label="acceptance" value={entry.acceptance} />
          <StateChip
            label="lifecycle"
            value={entry.lifecycle}
            tone={lifecycleTone(entry.lifecycle)}
          />
          <Register of="recorded" />
        </span>
      </div>

      <KeyValues>
        <KeyValue label="Case" mono>
          {entry.case_id}
        </KeyValue>
        <KeyValue label="Accepted outcome">{entry.intended_outcome}</KeyValue>
        <KeyValue label="Opened">
          {when(entry.created_at)} by {entry.created_by}
        </KeyValue>
        <KeyValue label="From Signals" mono>
          {entry.signal_ids.length === 0
            ? '—'
            : entry.signal_ids.map((signalId, index) => (
                <span key={signalId}>
                  {index > 0 ? ', ' : ''}
                  {signals.some((signal) => signal.signal_id === signalId) ? (
                    <a href={`#signal-${signalId}`}>{signalId}</a>
                  ) : (
                    signalId
                  )}
                </span>
              ))}
        </KeyValue>
        <KeyValue label="Runs" mono>
          {entry.run_ids.length === 0
            ? 'none'
            : entry.run_ids.map((runId, index) => (
                <span key={runId}>
                  {index > 0 ? ', ' : ''}
                  {runs.some((run) => run.run_id === runId) ? (
                    <a href={`#run-${runId}`}>{runId}</a>
                  ) : (
                    runId
                  )}
                </span>
              ))}
        </KeyValue>
      </KeyValues>

      {entry.attention ? (
        <Panel nested as="div">
          <span className="chips">
            <Chip tone="warning">needs your judgment</Chip>
            <Register of="derived" />
          </span>
          <Note tight>
            {entry.attention.summary} It comes from Run{' '}
            <span className="mono">{entry.attention.run_id}</span>, recorded{' '}
            {when(entry.attention.at)}, reason{' '}
            <span className="mono">{entry.attention.reason_code}</span>. This is a reason, not a
            Case state: the Case above is {entry.lifecycle}.
          </Note>
        </Panel>
      ) : null}

      <Disclosure
        summary={
          entry.intended_procedure
            ? `Completion conditions (${entry.completion_conditions.length}), the Checks that decide each, and the Procedure this Case names for its first Run`
            : `Completion conditions (${entry.completion_conditions.length}) and the Checks that decide each`
        }
        open={offersControl(entry)}
      >
        <table>
          <caption>
            What a person typed when they opened this Case, and the Check declared for each part.
          </caption>
          <thead>
            <tr>
              <th scope="col">Condition</th>
              <th scope="col">Statement</th>
              <th scope="col">Decided by</th>
            </tr>
          </thead>
          <tbody>
            {entry.completion_conditions.map((condition) => (
              <tr key={condition.id} id={`condition-${entry.case_id + '-' + condition.id}`}>
                <td className="mono">{condition.id}</td>
                <td>{condition.statement}</td>
                <td className="mono">{condition.check_ids.join(', ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {/*
          Rule 13's shown-whole clause, applied to the target increment 37 added
          (ADR-0060 D-F). It sits **inside** the same disclosure the acceptance
          form opens, because the choice a person is about to make is the
          acceptance and this is one of the things it accepts.
        */}
        {entry.intended_procedure ? <IntendedProcedure of={entry.intended_procedure} /> : null}
        {entry.completion ? (
          <Note>
            Completed {when(entry.completion.at)}. Verified by Check results{' '}
            <span className="mono">{entry.completion.verified_by.join(', ')}</span>.
          </Note>
        ) : null}
      </Disclosure>

      <Disclosure summary={`Decisions (${entry.decision_ids.length})`}>
        <p className="note note--tight">
          Recorded Decision ids:{' '}
          <span className="mono">
            {entry.decision_ids.map((decisionId, index) => (
              <span key={decisionId}>
                {index > 0 ? ', ' : ''}
                {entry.decisions.some((decision) => decision.decision_id === decisionId) ? (
                  <a href={`#decision-${entry.case_id}-${decisionId}`}>{decisionId}</a>
                ) : (
                  decisionId
                )}
              </span>
            ))}
          </span>
          . A Decision is shown in full below when a Run of this Case cited it — the run explanation
          is what carries it.
        </p>
        {entry.decisions.length === 0 ? (
          <Empty>No Run of this Case has cited a Decision yet.</Empty>
        ) : (
          entry.decisions.map((decision) => (
            <Panel
              key={decision.decision_id}
              nested
              as="div"
              id={`decision-${entry.case_id}-${decision.decision_id}`}
            >
              <KeyValues>
                <KeyValue label="Decision" mono>
                  {decision.decision_id}
                </KeyValue>
                <KeyValue label="Kind">{decision.kind}</KeyValue>
                <KeyValue label="Status">{decision.status}</KeyValue>
                <KeyValue label="Reason">{decision.reason_code}</KeyValue>
                <KeyValue label="Scope">{decision.scope.join(', ') || '—'}</KeyValue>
                <KeyValue label="Summary">{decision.summary}</KeyValue>
                <KeyValue label="Actor">{decision.actor}</KeyValue>
                <KeyValue label="Decided">{when(decision.decided_at)}</KeyValue>
              </KeyValues>
              <Note>{actorNote}</Note>
            </Panel>
          ))
        )}
      </Disclosure>

      {entry.publish_grant ? (
        <Panel nested as="div">
          <span className="chips">
            <StateChip
              label="publish grant"
              value={entry.publish_grant.standing}
              tone={entry.publish_grant.standing === 'standing' ? 'violet' : 'neutral'}
            />
            <Register of="derived" />
          </span>
          <KeyValues>
            <KeyValue label="Granted by" mono>
              {entry.publish_grant.decision_id}
            </KeyValue>
            <KeyValue label="Scope entry" mono>
              {entry.publish_grant.scope_entry}
            </KeyValue>
            <KeyValue label="Permits">{entry.publish_grant.permits}</KeyValue>
            <KeyValue label="Spent by" mono>
              {entry.publish_grant.spent_by_run_id ?? 'no Run has used it'}
            </KeyValue>
          </KeyValues>
          <Note>{entry.publish_grant.standing_detail}</Note>
        </Panel>
      ) : null}

      {offersControl(entry) ? (
        <DecisionForm
          entry={entry}
          reasons={reasons}
          csrfToken={surface.csrf_token ?? ''}
          actor={surface.actor}
          actorNote={actorNote}
          refusal={surface.refusal?.case_id === entry.case_id ? surface.refusal : undefined}
        />
      ) : surface.mode === 'served' &&
        surface.csrf_token !== undefined &&
        entry.next_command?.act === 'run-start' &&
        entry.next_command.run_start ? (
        <RunStartForm
          action="/run/start"
          identity={entry.next_command.run_start}
          note={entry.next_command.note}
          csrfToken={surface.csrf_token}
          actor={surface.actor}
          actorNote={actorNote}
          refusal={surface.refusal?.case_id === entry.case_id ? surface.refusal : undefined}
        />
      ) : entry.next_command ? (
        <CommandLine next={entry.next_command} />
      ) : null}
    </Panel>
  );

  return (
    <section className="view" id="cases" aria-labelledby="cases-heading">
      <header className="view__head">
        <h2 id="cases-heading">Cases</h2>
        <p className="view__question">
          What did I accept, and where has it got to? {plural(cases.length, 'Case', 'Cases')} in the
          record.
        </p>
      </header>

      {cases.length === 0 ? (
        <Empty>No Case has been opened in this project yet.</Empty>
      ) : (
        <>
          {openCases.length === 0 ? (
            <Empty>Every Case in this record is completed, and they are below.</Empty>
          ) : (
            openCases.map(renderCase)
          )}

          <Disclosure
            summary={`Completed Cases (${completedCases.length}), held back from the ones still open`}
          >
            {completedCases.length === 0 ? (
              <Empty>No Case is completed yet.</Empty>
            ) : (
              completedCases.map(renderCase)
            )}
          </Disclosure>
        </>
      )}

      {proposals.cases.map((proposal) => (
        <Panel key={proposal.digest} as="article">
          <div className="panel__head">
            <h3>Committed Case proposal awaiting opening</h3>
            <span className="chips">
              <Chip tone="warning">awaits a person</Chip>
              <Register of="derived" />
            </span>
          </div>
          <KeyValues>
            <KeyValue label="Title">{proposal.title}</KeyValue>
            <KeyValue label="Intended outcome">{proposal.intended_outcome}</KeyValue>
            <KeyValue label="Committed at" mono>
              {proposal.location}
            </KeyValue>
          </KeyValues>
          <table>
            <caption>
              The proposal’s completion conditions, whole — what opening copies into the ledger.
            </caption>
            <thead>
              <tr>
                <th scope="col">Condition</th>
                <th scope="col">Statement</th>
                <th scope="col">Decided by</th>
              </tr>
            </thead>
            <tbody>
              {proposal.completion_conditions.map((condition) => (
                <tr key={condition.id}>
                  <td className="mono">{condition.id}</td>
                  <td>{condition.statement}</td>
                  <td className="mono">{condition.check_ids.join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {/*
            Opening copies this into the ledger too, and the caption above
            promises what opening copies — so the Procedure the proposal names
            for its first Run is on the screen here as well (ADR-0060 D-F).
          */}
          {proposal.intended_procedure ? (
            <IntendedProcedure of={proposal.intended_procedure} />
          ) : null}
          {surface.mode === 'served' &&
          surface.csrf_token !== undefined &&
          proposal.next_command.complete &&
          proposal.next_command.act === 'case-opening' ? (
            <CaseOpeningForm
              action="/case/opening"
              proposalDigest={proposal.digest}
              openSignals={proposals.open_signals}
              csrfToken={surface.csrf_token}
              actor={surface.actor}
              actorNote={actorNote}
              refusal={
                surface.refusal?.proposal_ref === proposal.digest ? surface.refusal : undefined
              }
            />
          ) : (
            <CommandLine next={proposal.next_command} />
          )}
        </Panel>
      ))}

      {surface.refusal && surface.refusal.case_id === null ? (
        <Panel nested as="div">
          <span className="chips">
            <Chip tone="critical">refused</Chip>
            <Register of="recorded" />
          </span>
          <Note tight>{surface.refusal.message}</Note>
        </Panel>
      ) : null}

      {runs.length === 0 ? null : (
        <Note>
          Every Run of every Case is in the Runs view below, with the Checks that decided it.
        </Note>
      )}
    </section>
  );
}
