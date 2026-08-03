import type {
  StudioDecisionReason,
  StudioProject,
  StudioProposals,
  StudioSurface,
} from '@continuity/contracts/runtime';

import { CommandLine } from '../components/CommandLine';
import { ArtifactDecisionForm } from '../components/ProposalForms';
import {
  Chip,
  Disclosure,
  Empty,
  KeyValue,
  KeyValues,
  Note,
  Panel,
  Register,
} from '../components/ui';
import { shortDigest, when } from '../lib/format';

/**
 * **Project** — _what is accepted, and what is it pinned to?_
 *
 * The reviewed Profile with its digest, the bound commands with the bounds a
 * human approved — the environment list included, because that list is the only
 * door into a command's environment — the Procedures every Run was bound to,
 * with where each one's authority came from, and the Briefs this project has
 * accepted.
 *
 * The Briefs arrived in increment 24 (ADR-0032 D-I), closing the gap ADR-0031
 * deviation 5 stated on this page. They are closed the honest way: the
 * snapshot's **declared list of application-query inputs** gained a query over
 * accepted Briefs, on the same footing as the others, rather than this view
 * reaching past that list for them.
 */
export function ProjectView({
  project,
  proposals,
  actorNote,
  surface,
  reasons,
}: {
  project: StudioProject;
  proposals: StudioProposals;
  actorNote: string;
  surface: StudioSurface;
  reasons: readonly StudioDecisionReason[];
}) {
  /**
   * The write surface, in one expression, exactly as CasesView derives its
   * own: an act this surface may perform, on a line the record already marked
   * complete, in the mode that can send one. The server re-derives before
   * recording anything, so this decides what is offered and never what is
   * permitted (ADR-0055 D-D).
   */
  const served = surface.mode === 'served' && surface.csrf_token !== undefined;
  const refusalFor = (ref: string) =>
    surface.refusal?.proposal_ref === ref ? surface.refusal : undefined;
  return (
    <section className="view" id="project" aria-labelledby="project-heading">
      <header className="view__head">
        <h2 id="project-heading">Project</h2>
        <p className="view__question">What is accepted, and what is it pinned to?</p>
      </header>

      <Panel>
        <div className="panel__head">
          <h3>Reviewed Project Profile</h3>
          <span className="chips">
            <Chip tone="accent">mode: {project.mode}</Chip>
            <Register of="recorded" />
          </span>
        </div>
        <KeyValues>
          <KeyValue label="Project">{project.project_name}</KeyValue>
          <KeyValue label="Profile" mono>
            {project.profile_id}
          </KeyValue>
          <KeyValue label="Digest pinned at acceptance" mono>
            {shortDigest(project.profile_digest)}
          </KeyValue>
          <KeyValue label="Accepted">
            {when(project.accepted_at)} by {project.accepted_by}
          </KeyValue>
          <KeyValue label="Under Decision" mono>
            {project.decision_id}
          </KeyValue>
        </KeyValues>
        <Note>
          The profile loads only while its bytes still hash to the digest above. Edit the file and
          the next command refuses, naming the drift; a changed profile is a new version with its
          own recorded Decision, never a rewrite.
        </Note>
        <Note tight>{actorNote}</Note>
      </Panel>

      <Panel>
        <div className="panel__head">
          <h3>Bound commands, and the bounds a person reviewed</h3>
          <Register of="recorded" />
        </div>
        <table>
          <caption>
            The command a binding runs is the project’s own declared script. Continuity narrows what
            a project declares; it never extends it.
          </caption>
          <thead>
            <tr>
              <th scope="col">Binding</th>
              <th scope="col">Runs</th>
              <th scope="col">Timeout</th>
              <th scope="col">Output bound</th>
              <th scope="col">Environment handed over</th>
              <th scope="col">Worker model requested</th>
            </tr>
          </thead>
          <tbody>
            {project.commands.map((command) => (
              <tr key={command.name}>
                <td className="mono">
                  {command.name}
                  {command.role === 'test' ? ' (role-named)' : ''}
                </td>
                <td className="mono">{command.argv.join(' ')}</td>
                <td>{command.timeout_ms} ms</td>
                <td>{command.max_output_bytes} bytes</td>
                <td className="mono">{command.env_allowlist.join(', ') || 'nothing'}</td>
                {/*
                  Wording rule 19: the tier and the effort, said as what was
                  **requested**. Never the catalog entry's own label — that
                  describes a live call billed to an API account, and a
                  delegated worker makes no such call.
                */}
                <td className="mono">
                  {command.worker_model
                    ? `${command.worker_model.catalog_id} at ${command.worker_model.effort} effort`
                    : 'none'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {project.commands.some((command) => command.worker_model) ? (
          <>
            <Note>
              A worker model is what Continuity puts in the worker’s environment before it runs. It
              is a <strong>request</strong> and not an instruction: the script you declared decides
              whether to read it, the agent calls its own model on its own account and is billed for
              it there, and nothing on this page or in the record says what it ran on. This is
              weaker than an answer an agent submits through the CLI, which at least carries a model
              id the agent reported — a delegated worker reports nothing, because nothing it prints
              is ever read back.
            </Note>
            {project.commands
              .filter((command) => command.worker_model)
              .map((command) => (
                <Note key={`${command.name}-worker-model`} tight>
                  <span className="mono">{command.name}</span>: the reason a person wrote for this
                  tier — “{command.worker_model?.justification}”
                </Note>
              ))}
          </>
        ) : null}
        <Note>
          The environment list names variables and never values. Continuity reads none of them,
          records none of them, and refuses to hand over a credential it reads itself.
        </Note>
        {/*
          Wording rule 18, on the one surface that cannot derive it (ADR-0037 D-E
          item 3). This page renders the **accepted** Profile and never a diff, so
          there is no diff consequence to compute — and `apps/studio/src` imports
          only types from `@continuity/contracts`, which erase, so no core
          function could reach the bundle without breaking guard 15. What the page
          owes its reader is the register statement itself: which of the two
          things above is a record and which is authority.
        */}
        <Note tight>
          A deterministic fact and a bound command are different kinds of thing. A fact says what
          this project’s declaration held when a person accepted it: a record of a moment. A binding
          is what a Run executes, resolved <strong>by name</strong> when the Run starts — so what
          one of those scripts does today is the project’s own, and Continuity never reads it.{' '}
          <span className="mono">continuity init</span> re-reads the declaration and proposes what
          moved; it is the only thing that ever looks.
        </Note>
      </Panel>

      <Panel>
        <div className="panel__head">
          <h3>Procedures every Run was bound to</h3>
          <Register of="recorded" />
        </div>
        {project.procedures.length === 0 ? (
          <Empty>No Run has been bound to a Procedure in this project yet.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Procedure</th>
                <th scope="col">Provenance</th>
                <th scope="col">Digest</th>
                <th scope="col">Accepted</th>
              </tr>
            </thead>
            <tbody>
              {project.procedures.map((procedure) => (
                <tr key={`${procedure.id}@${procedure.version}`}>
                  <td className="mono">
                    {procedure.id}@{procedure.version}
                  </td>
                  <td>{procedure.provenance}</td>
                  <td className="mono">{shortDigest(procedure.digest)}</td>
                  <td>
                    {procedure.accepted_at
                      ? `${when(procedure.accepted_at)} · ${procedure.acceptance_decision_id ?? ''}`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {project.procedures.map((procedure) => (
          <Note key={`${procedure.id}@${procedure.version}-note`} tight>
            <span className="mono">
              {procedure.id}@{procedure.version}
            </span>
            : {procedure.provenance_note}
          </Note>
        ))}
      </Panel>

      <Panel>
        <div className="panel__head">
          <h3>Briefs this project has accepted</h3>
          <Register of="recorded" />
        </div>
        {project.briefs.length === 0 ? (
          <Empty>No Brief has been accepted in this project yet.</Empty>
        ) : (
          <table>
            <caption>
              Accepting a Brief records that a person read these exact bytes and pinned their
              digest. It records nothing about the work the text describes.
            </caption>
            <thead>
              <tr>
                <th scope="col">Brief</th>
                <th scope="col">Provenance</th>
                <th scope="col">Digest</th>
                <th scope="col">Size</th>
                <th scope="col">Accepted</th>
              </tr>
            </thead>
            <tbody>
              {project.briefs.map((brief) => (
                <tr key={`${brief.id}@${brief.version}`}>
                  <td className="mono">
                    {brief.id}@{brief.version}
                  </td>
                  <td>{brief.provenance}</td>
                  <td className="mono">{shortDigest(brief.digest)}</td>
                  <td>{brief.bytes} bytes</td>
                  <td>
                    {when(brief.accepted_at)} · {brief.acceptance_decision_id}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {project.briefs.map((brief) => (
          <Note key={`${brief.id}@${brief.version}-note`} tight>
            <span className="mono">
              {brief.id}@{brief.version}
            </span>
            : {brief.provenance_note}
          </Note>
        ))}
      </Panel>

      {proposals.procedures.map((proposal) => (
        <Panel key={`${proposal.id}@${proposal.version}`} as="article">
          <div className="panel__head">
            <h3>Committed Procedure awaiting acceptance</h3>
            <span className="chips">
              <Chip tone="warning">awaits a person</Chip>
              <Register of="derived" />
            </span>
          </div>
          <KeyValues>
            <KeyValue label="Procedure" mono>
              {proposal.id}@{proposal.version}
            </KeyValue>
            <KeyValue label="Title">{proposal.title}</KeyValue>
            <KeyValue label="Committed at" mono>
              {proposal.location}
            </KeyValue>
            <KeyValue label="Digest an acceptance would pin" mono>
              {shortDigest(proposal.digest)}
            </KeyValue>
            <KeyValue label="Mutating">{proposal.mutating ? 'yes' : 'no'}</KeyValue>
          </KeyValues>
          <table>
            <caption>
              The definition’s own steps, whole — what a person reads before deciding.
            </caption>
            <thead>
              <tr>
                <th scope="col">Step</th>
                <th scope="col">Title</th>
                <th scope="col">Executor</th>
                <th scope="col">Check</th>
              </tr>
            </thead>
            <tbody>
              {proposal.steps.map((step) => (
                <tr key={step.step_id}>
                  <td className="mono">{step.step_id}</td>
                  <td>{step.title}</td>
                  <td className="mono">{step.executor}</td>
                  <td className="mono">{step.check_ref ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {served && proposal.next_command.act === 'procedure-acceptance' ? (
            <ArtifactDecisionForm
              action="/decision/procedure-acceptance"
              hidden={{
                procedure_id: proposal.id,
                version: proposal.version,
                digest: proposal.digest,
              }}
              proposalRef={`${proposal.id}@${proposal.version}`}
              recorded={
                `the Decision that accepts Procedure ${proposal.id}@${proposal.version}, ` +
                'pinning the digest of exactly the committed bytes shown above.'
              }
              reasons={reasons}
              csrfToken={surface.csrf_token ?? ''}
              actor={surface.actor}
              actorNote={actorNote}
              refusal={refusalFor(`${proposal.id}@${proposal.version}`)}
            />
          ) : (
            <CommandLine next={proposal.next_command} />
          )}
        </Panel>
      ))}

      {proposals.briefs.map((proposal) => (
        <Panel key={`${proposal.id}@${proposal.version}`} as="article">
          <div className="panel__head">
            <h3>Committed Brief awaiting acceptance</h3>
            <span className="chips">
              <Chip tone="warning">awaits a person</Chip>
              <Register of="derived" />
            </span>
          </div>
          <KeyValues>
            <KeyValue label="Brief" mono>
              {proposal.id}@{proposal.version}
            </KeyValue>
            <KeyValue label="Committed at" mono>
              {proposal.location}
            </KeyValue>
            <KeyValue label="Digest an acceptance would pin" mono>
              {shortDigest(proposal.digest)}
            </KeyValue>
            <KeyValue label="Size">{proposal.bytes} bytes</KeyValue>
          </KeyValues>
          <Note tight>
            The Brief’s own text, verbatim — exactly what an acceptance pins, and the only free text
            a delegated worker is ever given:
          </Note>
          <pre className="mono">{proposal.text}</pre>
          {served && proposal.next_command.act === 'brief-acceptance' ? (
            <ArtifactDecisionForm
              action="/decision/brief-acceptance"
              hidden={{
                brief_id: proposal.id,
                version: proposal.version,
                digest: proposal.digest,
              }}
              proposalRef={`${proposal.id}@${proposal.version}`}
              recorded={
                `the Decision that accepts Brief ${proposal.id}@${proposal.version}, pinning ` +
                'the digest of exactly the text shown above.'
              }
              reasons={reasons}
              csrfToken={surface.csrf_token ?? ''}
              actor={surface.actor}
              actorNote={actorNote}
              refusal={refusalFor(`${proposal.id}@${proposal.version}`)}
            />
          ) : (
            <CommandLine next={proposal.next_command} />
          )}
        </Panel>
      ))}

      {proposals.profile ? (
        <Panel as="article">
          <div className="panel__head">
            <h3>A rescan proposes changes to the Project Profile</h3>
            <span className="chips">
              <Chip tone="warning">awaits a person</Chip>
              <Register of="derived" />
            </span>
          </div>
          <KeyValues>
            <KeyValue label="What moved">{proposals.profile.change_summary}</KeyValue>
            <KeyValue label="Proposal digest" mono>
              {shortDigest(proposals.profile.proposal_digest)}
            </KeyValue>
          </KeyValues>
          <Note tight>{proposals.profile.register_note}</Note>
          <Disclosure
            summary={`The proposed facts (${proposals.profile.facts.length}) and bindings (${proposals.profile.commands.length}), whole`}
            open={served}
          >
            <table>
              <caption>
                The facts the fresh scan sourced, exactly as accepting would record them.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Kind</th>
                  <th scope="col">Value</th>
                  <th scope="col">Source</th>
                </tr>
              </thead>
              <tbody>
                {proposals.profile.facts.map((fact) => (
                  <tr key={fact.fact_id}>
                    <td className="mono">{fact.kind}</td>
                    <td className="mono">{fact.value}</td>
                    <td className="mono">{fact.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table>
              <caption>The proposed bindings, with the bounds accepting would record.</caption>
              <thead>
                <tr>
                  <th scope="col">Binding</th>
                  <th scope="col">Runs</th>
                  <th scope="col">Timeout</th>
                  <th scope="col">Output bound</th>
                  <th scope="col">Environment handed over</th>
                  <th scope="col">Worker model requested</th>
                </tr>
              </thead>
              <tbody>
                {proposals.profile.commands.map((command) => (
                  <tr key={command.name}>
                    <td className="mono">{command.name}</td>
                    <td className="mono">{command.argv.join(' ')}</td>
                    <td>{command.timeout_ms} ms</td>
                    <td>{command.max_output_bytes} bytes</td>
                    <td className="mono">{command.env_allowlist.join(', ') || 'nothing'}</td>
                    <td className="mono">
                      {command.worker_model
                        ? `${command.worker_model.catalog_id} at ${command.worker_model.effort} effort`
                        : 'none'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Disclosure>
          {served && proposals.profile.next_command.act === 'profile-acceptance' ? (
            <ArtifactDecisionForm
              action="/decision/profile-acceptance"
              hidden={{ proposal_digest: proposals.profile.proposal_digest }}
              proposalRef="profile"
              recorded={
                'the Decision that accepts the proposed Project Profile as proposed, superseding ' +
                'the accepted one by id — the earlier acceptance stays in the ledger. Choosing a ' +
                'test script, binding a command and reviewing command bounds stay work at a ' +
                'terminal.'
              }
              reasons={reasons}
              csrfToken={surface.csrf_token ?? ''}
              actor={surface.actor}
              actorNote={actorNote}
              refusal={refusalFor('profile')}
            />
          ) : (
            <CommandLine next={proposals.profile.next_command} />
          )}
        </Panel>
      ) : null}

      {/*
        **The rescan that refused** (ADR-0061 D-7). The other outcome of the same
        derivation as the panel above, and the one panel on this page that is
        identical in both modes **by construction** — because it offers nothing.
        There is no `served` branch here and there may never be one: the blank in
        the line is a binding selection, and a control that filled it would be
        the page choosing what a Run executes.
      */}
      {proposals.profile_drift ? (
        <Panel as="article">
          <div className="panel__head">
            <h3>A rescan of this project refused, and the refusal is the diff</h3>
            <span className="chips">
              <Chip tone="warning">awaits a person</Chip>
              <Register of="derived" />
            </span>
          </div>
          <KeyValues>
            <KeyValue label="What the deterministic scan said">
              {proposals.profile_drift.refusal}
            </KeyValue>
          </KeyValues>
          <Note>
            The accepted Project Profile above still loads: its bytes still hash to the digest its
            acceptance pinned. What has moved is this project’s own declaration, and re-reading it
            is the whole of what a rescan does.
          </Note>
          <CommandLine next={proposals.profile_drift.next_command} />
        </Panel>
      ) : null}

      <Disclosure summary={`Deterministic facts the scan sourced (${project.facts.length})`}>
        <table>
          <caption>
            Each fact names where it came from. A scan begins deterministically and proposes; a
            person accepts.
          </caption>
          <thead>
            <tr>
              <th scope="col">Kind</th>
              <th scope="col">Value</th>
              <th scope="col">Source</th>
              <th scope="col">Method</th>
            </tr>
          </thead>
          <tbody>
            {project.facts.map((fact) => (
              <tr key={fact.fact_id}>
                <td className="mono">{fact.kind}</td>
                <td className="mono">{fact.value}</td>
                <td className="mono">{fact.source}</td>
                <td>
                  {fact.method} · confidence {fact.confidence}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Disclosure>
    </section>
  );
}
