import type { StudioProject } from '@continuity/contracts/runtime';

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
 * door into a command's environment — and the Procedures every Run was bound
 * to, with where each one's authority came from.
 *
 * **What is not here, said rather than omitted:** the accepted Briefs. A Brief
 * appears on the delegated step that used it, because that is where the record
 * carries it; no query result this page is built from lists them (ADR-0031
 * D-E). It is a gap in the view, not a gap in the record.
 */
export function ProjectView({ project, actorNote }: { project: StudioProject; actorNote: string }) {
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
              </tr>
            ))}
          </tbody>
        </table>
        <Note>
          The environment list names variables and never values. Continuity reads none of them,
          records none of them, and refuses to hand over a credential it reads itself.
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
