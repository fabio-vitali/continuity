import type { StudioSnapshot } from '@continuity/contracts/runtime';

import { CasesView } from './views/CasesView';
import { ProjectView } from './views/ProjectView';
import { RunsView } from './views/RunsView';
import { SignalsView } from './views/SignalsView';
import { when } from './lib/format';

/**
 * The whole page: one document, four views, no state, and no controls.
 *
 * Nothing here decides anything. There is no button, no form, and no control
 * that records anything, because the surface has no commands at all — which is
 * how invariant 2's line is held here: **structurally**, rather than narrated
 * (ADR-0031 D-K).
 *
 * Rule 10 lives in the masthead: the page says what it is — a snapshot,
 * generated at a moment, from a number of events — and says that re-running the
 * command is the only refresh there is.
 */
export default function App({ snapshot }: { snapshot: StudioSnapshot }) {
  const counts = {
    cases: snapshot.cases.length,
    runs: snapshot.runs.length,
    signals: snapshot.signals.length,
  };

  return (
    <div className="page">
      <a className="skip-link" href="#cases">
        Skip to the Cases view
      </a>

      <header className="masthead">
        <h1>
          Continuity Studio <span>· {snapshot.project.project_name}</span>
        </h1>
        <p className="masthead__meta">
          generated {when(snapshot.snapshot.generated_at)} · {snapshot.snapshot.event_count}{' '}
          recorded transitions · Continuity {snapshot.snapshot.continuity_version}
        </p>
      </header>

      <p className="snapshot-note">
        <strong>{snapshot.snapshot.snapshot_note}</strong> Run{' '}
        <code>{snapshot.snapshot.refresh_command}</code> to produce one. This page reads the record
        and changes nothing: it records no Decision, starts no Run, and has no control that could.
      </p>

      <nav className="viewnav" aria-label="Views">
        <a href="#cases">
          Cases <em>{counts.cases}</em>
        </a>
        <a href="#runs">
          Runs <em>{counts.runs}</em>
        </a>
        <a href="#signals">
          Signals <em>{counts.signals}</em>
        </a>
        <a href="#project">Project</a>
      </nav>

      <main>
        <CasesView
          cases={snapshot.cases}
          runs={snapshot.runs}
          actorNote={snapshot.snapshot.actor_note}
        />
        <RunsView runs={snapshot.runs} actorNote={snapshot.snapshot.actor_note} />
        <SignalsView signals={snapshot.signals} />
        <ProjectView project={snapshot.project} actorNote={snapshot.snapshot.actor_note} />
      </main>

      <footer className="page-foot">
        <p>
          Continuity wrote this file and opened no socket to serve it. There is no server here and
          therefore no local-web-auth problem to solve — the operating system user boundary is the
          security model, and this file is readable by exactly what can already read the ledger it
          was built from.
        </p>
        <p>
          It decides nothing. Where the record shows something awaiting a person, the line that
          would record it is printed for that person to type at a terminal. A person who will not
          use a command line still cannot operate Continuity, and that is an honest limit rather
          than an oversight.
        </p>
      </footer>
    </div>
  );
}
