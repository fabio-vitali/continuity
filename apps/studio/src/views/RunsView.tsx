import type {
  StudioRun,
  StudioRunGrouping,
  StudioRunLock,
  StudioStep,
  StudioSurface,
} from '@continuity/contracts/runtime';

import {
  NO_REASONING_CHANNEL_NOTE,
  REPLAYED_EXECUTION_NOTE,
} from '@continuity/contracts/studio-surface-text';

import { CommandLine } from '../components/CommandLine';
import { RunStartForm } from '../components/ProposalForms';
import {
  Chip,
  Disclosure,
  Empty,
  KeyValue,
  KeyValues,
  Note,
  Panel,
  Register,
  StateChip,
  ThreeRows,
} from '../components/ui';
import {
  checkTone,
  duration,
  executionTone,
  plural,
  shortDigest,
  shortRevision,
  verificationTone,
  when,
} from '../lib/format';

/**
 * **Runs** — _what happened, and why is it (or is it not) verified?_
 *
 * This is where most of the wording rules earn their keep: two fields stay two
 * (rule 1), "verified" names a Check result and cites its Proof (rule 2), the
 * source revision is shown as recorded and never compared (rule 3), an exit
 * code is an observation and never a verdict (rule 5), a publish step renders
 * three rows (rule 6), a pull request is an observed external fact with no
 * human review recorded (rule 7), and a delegated step carries its isolation
 * sentence whole (rule 8).
 *
 * **Rule 10, amended, is the newest of them and this view is where it bit**
 * (ADR-0062). One fact here comes from outside the record and can change
 * without the record changing: whether a process held this project's run lock
 * at the moment the document was produced. It is rendered in the **observed**
 * register, with the moment it was read, at **project** level — the lock names
 * a process and never a Run — and nothing on this page concludes from it that
 * any Run is executing.
 */
export function RunsView({
  runs,
  actorNote,
  grouping,
  runLock,
  surface,
}: {
  runs: readonly StudioRun[];
  actorNote: string;
  grouping: StudioRunGrouping;
  runLock: StudioRunLock;
  surface: StudioSurface;
}) {
  /**
   * Newest first (the owner's third ask, 2026-08-02): a rendering order over
   * the `started_at` every Run already carries, nothing re-derived.
   */
  const sortedRuns = runs.toSorted((a, b) => b.started_at.localeCompare(a.started_at));

  /**
   * The owner's second ask, 2026-08-02: finished Runs sit among the others and
   * take the attention away from them. The split is over what the record holds
   * — a terminal event, or none — and **every word describing it comes from the
   * payload** (ADR-0062 D-4). Until increment 39 this component called the two
   * groups active and finished and said, in its own words, that a `pending` Run
   * was "active right now": a claim about **now**, in a document about **then**,
   * over a record that cannot tell a running process from a dead one.
   */
  const pendingRuns = sortedRuns.filter((run) => run.execution === 'pending');
  const finishedRuns = sortedRuns.filter((run) => run.execution !== 'pending');

  const renderRun = (run: StudioRun) => (
    <Panel key={run.run_id} as="article" id={`run-${run.run_id}`}>
      <div className="panel__head">
        <h3>
          {run.case_title} <span className="mono">· attempt {run.attempt}</span>
        </h3>
        <span className="chips">
          <StateChip label="execution" value={run.execution} tone={executionTone(run.execution)} />
          <StateChip
            label="verification"
            value={run.verification}
            tone={verificationTone(run.verification)}
          />
          <Register of="recorded" />
        </span>
      </div>
      <Note tight>
        Two facts, and they stay two: whether the attempt ran, and whether the Checks a person
        declared passed. Neither implies the other.
      </Note>

      {run.resumes_run_id ? (
        <Panel nested as="div">
          <span className="chips">
            <Chip tone="violet">continues an interrupted Run</Chip>
            <Register of="recorded" />
          </span>
          <KeyValues>
            <KeyValue label="Continues" mono>
              {run.resumes_run_id}
            </KeyValue>
          </KeyValues>
          <Note>
            This is a <strong>new</strong> Run, with its own id, its own attempt number and its own
            record. The Run it continues stays in the ledger exactly as it is, still recorded
            interrupted; nothing here reopened it.
          </Note>
          <Note tight>
            It carried the recorded answers marked below and nothing else. Every command was re-run
            and every Check was re-evaluated: no verification is ever carried across a continuation,
            so what the Checks say here, this Run saw itself.
          </Note>
        </Panel>
      ) : null}

      <KeyValues>
        <KeyValue label="Run" mono>
          {run.run_id}
        </KeyValue>
        <KeyValue label="Case" mono>
          <a href={`#case-${run.case_id}`}>{run.case_id}</a>
        </KeyValue>
        <KeyValue label="Signal this Run answers" mono>
          <a href={`#signal-${run.signal_id}`}>{run.signal_id}</a>
        </KeyValue>
        <KeyValue label="Procedure" mono>
          {run.procedure.id}@{run.procedure.version}
        </KeyValue>
        <KeyValue label="Started">{when(run.started_at)}</KeyValue>
        <KeyValue label="Capture policy">{run.capture_policy}</KeyValue>
        <KeyValue label="Trace" mono>
          {run.trace_id}
        </KeyValue>
      </KeyValues>

      {run.source_revision ? (
        <Panel nested as="div">
          <span className="chips">
            <Chip>source revision</Chip>
            <Register of="recorded" />
          </span>
          <KeyValues>
            <KeyValue label="Ran against" mono>
              {run.source_revision.untracked
                ? 'not a git repository'
                : shortRevision(run.source_revision.head ?? '')}
            </KeyValue>
            <KeyValue label="Working tree">
              {run.source_revision.dirty === null
                ? '—'
                : run.source_revision.dirty
                  ? 'differed from the revision when the Run started'
                  : 'matched the revision when the Run started'}
            </KeyValue>
          </KeyValues>
          <Note>{run.source_revision.note}</Note>
        </Panel>
      ) : null}

      <Panel nested as="div">
        <span className="chips">
          <Chip>the Decision this Run acted under</Chip>
          <Register of="recorded" />
        </span>
        <KeyValues>
          <KeyValue label="Decision" mono>
            {run.decision.decision_id}
          </KeyValue>
          <KeyValue label="Reason">{run.decision.reason_code}</KeyValue>
          <KeyValue label="Scope">{run.decision.scope.join(', ') || '—'}</KeyValue>
          <KeyValue label="Summary">{run.decision.summary}</KeyValue>
          <KeyValue label="Actor">{run.decision.actor}</KeyValue>
          <KeyValue label="Decided">{when(run.decision.decided_at)}</KeyValue>
        </KeyValues>
        <Note>{actorNote}</Note>
      </Panel>

      <Disclosure summary={`Steps (${run.steps.length})`}>
        {run.steps.map((step) => (
          <StepPanel key={step.step_id} step={step} />
        ))}
      </Disclosure>

      <Disclosure summary={`Checks (${run.checks.length}) and the Proof each one read`}>
        {run.checks.length === 0 ? (
          <Empty>This Run recorded no Check result, so nothing was verified by it.</Empty>
        ) : (
          <table>
            <caption>
              A Check result is the only thing on this page that says “verified”, and it says it
              about the assertion it evaluated — never about a Case, a Run, or a change.
            </caption>
            <thead>
              <tr>
                <th scope="col">Check</th>
                <th scope="col">Result</th>
                <th scope="col">Conditions</th>
                <th scope="col">Proof</th>
                <th scope="col">Reason</th>
                <th scope="col">Took</th>
              </tr>
            </thead>
            <tbody>
              {run.checks.map((check) => (
                <tr key={check.result_id}>
                  <td>
                    <span className="mono">
                      {check.check_id}@{check.version}
                    </span>
                    <br />
                    {check.name}
                  </td>
                  <td>
                    <StateChip label="check" value={check.status} tone={checkTone(check.status)} />
                  </td>
                  <td className="mono">
                    {check.completion_condition_ids.map((conditionId, index) => (
                      <span key={conditionId}>
                        {index > 0 ? ', ' : ''}
                        <a href={`#condition-${run.case_id}-${conditionId}`}>{conditionId}</a>
                      </span>
                    ))}
                  </td>
                  <td>
                    {check.proof.length === 0
                      ? '—'
                      : check.proof.map((proof) => (
                          <div key={proof.id} className="mono">
                            {shortDigest(proof.digest)} · {proof.availability}
                            {/* Whether the stored payload was passed through the
                                sanitizer, in both states: an absent word is not
                                a fact a reader can read. */}
                            {proof.sanitized ? ' · sanitized' : ' · not sanitized'}
                            {proof.truncated ? ' · truncated' : ''}
                          </div>
                        ))}
                  </td>
                  <td className="mono">{check.reason_code}</td>
                  <td className="mono">{duration(check.duration_ms)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Disclosure>

      {run.failures.length > 0 ? (
        <Panel nested as="div">
          <span className="chips">
            <Chip tone="critical">typed failures</Chip>
            <Register of="recorded" />
          </span>
          <ul>
            {run.failures.map((failure, index) => (
              <li key={`${failure.code}-${index}`}>
                <span className="mono">{failure.code}</span> — {failure.message}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <Disclosure summary={`Timeline (${run.timeline.length} recorded events)`}>
        <table>
          <thead>
            <tr>
              <th scope="col">At</th>
              <th scope="col">Transition</th>
              <th scope="col">Detail</th>
            </tr>
          </thead>
          <tbody>
            {run.timeline.map((entry) => (
              <tr key={entry.event_id}>
                <td className="mono">{when(entry.at)}</td>
                <td>
                  {entry.title}
                  <br />
                  <span className="mono">{entry.kind}</span>
                </td>
                <td>{entry.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Disclosure>

      {/* The three planes the operating contract keeps distinct, in the order it
          states them: required product truth, operational telemetry, and what
          this rendering itself did. The sentence after them is the payload's,
          not this component's (ADR-0063 D-4). */}
      <Note>
        Required truth: {run.diagnostics.required_truth_record_count} records. Optional telemetry
        retained: {run.diagnostics.optional_telemetry_record_count} records. Redactions applied
        while rendering: {run.diagnostics.redaction_count}. Records shown truncated:{' '}
        {run.diagnostics.truncated_record_count}. {run.diagnostics.presentation_note}
      </Note>

      {surface.mode === 'served' &&
      surface.csrf_token !== undefined &&
      run.next_command?.act === 'run-start' &&
      run.next_command.run_start ? (
        <RunStartForm
          action="/run/start"
          identity={run.next_command.run_start}
          note={run.next_command.note}
          csrfToken={surface.csrf_token}
          actor={surface.actor}
          actorNote={actorNote}
          refusal={surface.refusal?.proposal_ref === run.run_id ? surface.refusal : undefined}
        />
      ) : run.next_command ? (
        <CommandLine next={run.next_command} />
      ) : null}
    </Panel>
  );

  return (
    <section className="view" id="runs" aria-labelledby="runs-heading">
      <header className="view__head">
        <h2 id="runs-heading">Runs</h2>
        <p className="view__question">
          What happened, and why is it — or is it not — verified?{' '}
          {plural(runs.length, 'Run', 'Runs')} in the record.
        </p>
      </header>

      <Panel as="div">
        <span className="chips">
          <Chip>this project’s run lock</Chip>
          <Register of="observed" />
        </span>
        <Note tight>{runLock.what}</Note>
        <KeyValues>
          {/* Rule 10, amended: the observation is stated with the moment it was
              taken, and the moment is its own field rather than a phrase inside
              a sentence — so a rendering cannot show the fact without it. */}
          <KeyValue label="Read at">{when(runLock.observed_at)}</KeyValue>
          {runLock.holder ? (
            <>
              <KeyValue label="Process" mono>
                pid {runLock.holder.pid} on {runLock.holder.host}
              </KeyValue>
              <KeyValue label="Took the lock">{when(runLock.holder.taken_at)}</KeyValue>
              <KeyValue label="Named">{runLock.holder.command}</KeyValue>
            </>
          ) : null}
        </KeyValues>
        <Note>{runLock.note}</Note>
      </Panel>

      {runs.length === 0 ? (
        <Empty>No Run has been started in this project yet.</Empty>
      ) : (
        <>
          {pendingRuns.length === 0 ? (
            <Empty>{grouping.none_pending}</Empty>
          ) : (
            <>
              <h3 className="group-heading">{grouping.pending_label}</h3>
              <Note>{grouping.pending_note}</Note>
              {pendingRuns.map(renderRun)}
            </>
          )}

          <Disclosure summary={`${grouping.finished_label} (${finishedRuns.length})`}>
            {finishedRuns.length === 0 ? (
              <Empty>No Run has finished yet.</Empty>
            ) : (
              finishedRuns.map(renderRun)
            )}
          </Disclosure>
        </>
      )}
    </section>
  );
}

function StepPanel({ step }: { step: StudioStep }) {
  return (
    <Panel nested as="div">
      <div className="panel__head">
        <h4>
          {step.title} <span className="mono">· {step.executor}</span>
        </h4>
        <span className="chips">
          <StateChip
            label="step"
            value={step.status}
            tone={step.status === 'failed' ? 'critical' : 'neutral'}
          />
          <Register of={step.executor === 'check' ? 'recorded' : 'observed'} />
        </span>
      </div>
      <KeyValues>
        <KeyValue label="Action">{step.action}</KeyValue>
        <KeyValue label="Took">{duration(step.duration_ms)}</KeyValue>
        {step.check_id ? (
          <KeyValue label="Evaluated" mono>
            {step.check_id}
          </KeyValue>
        ) : null}
      </KeyValues>

      {step.executor === 'command' ? (
        <Note tight>
          A step that ran a declared command. Whether it exited zero is an observation; whether
          anything is verified is the Checks’ answer, above.
        </Note>
      ) : null}

      {step.delegation ? (
        <Panel nested as="div">
          <span className="chips">
            <Chip tone="violet">what the runner observed</Chip>
            <Register of="recorded" />
          </span>
          <ul className="observations">
            {step.delegation.observations.map((observation) => (
              <li key={observation}>{observation}</li>
            ))}
          </ul>
          <Note>{step.delegation.isolation_note}</Note>
          <Note tight>
            The diff below is Continuity’s own observation of the clone, never the worker’s account
            of its own work.
          </Note>
        </Panel>
      ) : null}

      {step.replayed_from ? (
        <Panel nested as="div">
          <span className="chips">
            <Chip tone="violet">replayed, not performed here</Chip>
            <Register of="recorded" />
          </span>
          <KeyValues>
            <KeyValue label="From Run" mono>
              {step.replayed_from.run_id}
            </KeyValue>
            <KeyValue label="At step">{step.replayed_from.step_index}</KeyValue>
          </KeyValues>
          <Note>{step.replayed_from.note}</Note>
        </Panel>
      ) : null}

      {step.execution ? (
        <Panel nested as="div">
          <span className="chips">
            <Chip>{step.replayed_from ? 'answered by, when it was answered' : 'answered by'}</Chip>
            <Register of="recorded" />
          </span>
          <KeyValues>
            <KeyValue label="Catalog entry" mono>
              {step.execution.model_id}
            </KeyValue>
            <KeyValue label="Label">{step.execution.model_label}</KeyValue>
            <KeyValue label="Effort">{step.execution.effort}</KeyValue>
            <KeyValue label="Selected by">{step.execution.selected_by}</KeyValue>
            <KeyValue label="Objective">{step.execution.objective}</KeyValue>
          </KeyValues>
          <Note>{step.replayed_from ? REPLAYED_EXECUTION_NOTE : NO_REASONING_CHANNEL_NOTE}</Note>
        </Panel>
      ) : null}

      {step.publish ? (
        <Panel nested as="div">
          <span className="chips">
            <Chip tone="violet">a published candidate: three facts, kept as three</Chip>
            <Register of="recorded" />
          </span>
          <ThreeRows
            rows={[
              { label: 'intent', value: step.publish.intent },
              { label: 'act', value: step.publish.act || '—' },
              { label: 'observed', value: step.publish.observed || '—' },
            ]}
          />
          {step.publish.predates_typed_facts ? (
            <Note tight>{step.publish.predates_typed_facts}</Note>
          ) : null}
          <Note>{step.publish.confirmation_note}</Note>
          {step.publish.base_note ? <Note tight>{step.publish.base_note}</Note> : null}
          {/* Rule 7, amended (ADR-0063): what the record says about undoing the
              effect, beside the three rows and never as a fourth row. It sits
              with the merge sentence because both say what Continuity will not
              do about a fact it put on somebody else's server. */}
          {step.publish.reversibility_note ? (
            <Note tight>{step.publish.reversibility_note}</Note>
          ) : null}
          <Note tight>{step.publish.merge_note}</Note>
          <Note tight>{step.publish.review_note}</Note>
        </Panel>
      ) : null}

      {step.bounded_output && !step.publish ? (
        <pre className="output">{step.bounded_output}</pre>
      ) : null}
    </Panel>
  );
}
