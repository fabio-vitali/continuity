import type { StudioSnapshot, StudioSurface } from '@continuity/contracts/runtime';

import { SERVED_SURFACE_CAN, SERVED_SURFACE_CANNOT } from '@continuity/contracts/studio-capability';

import { CasesView } from './views/CasesView';
import { ProjectView } from './views/ProjectView';
import { RunsView } from './views/RunsView';
import { SignalsView } from './views/SignalsView';
import { when } from './lib/format';

/**
 * The whole page: one document, four views, and — in served mode — the
 * controls for exactly the acts the record proposes.
 *
 * **What this surface can do, and what it may never do** (ADR-0033 D-F,
 * ADR-0055 D-C, ADR-0056 D-B, ADR-0057 D-C). It can record the Decision that
 * accepts a Case, a Procedure, a Brief or a Profile the record already shows
 * as awaiting one; it can open a Case from a committed proposal; it can record
 * a committed Signal envelope the ledger has not captured; and — since
 * increment 34, on that cut's fired trigger — it can **start a Run**, but only
 * one whose complete line the record itself proposes and whose plan performs no
 * provider write. It may never **grant a permission to publish**, and it may
 * never start or continue a Run that would publish; where the record shows one
 * of those awaiting a person, the page prints the line and says why it is a
 * line rather than a control (rule 14). Invariant 2's line is held
 * **structurally**: the surface cannot invent an act, because the only thing it
 * can send is one a query derived, and a boundary guard keeps it that way.
 *
 * Rule 10, amended, lives in the masthead: the page says what it is — a
 * snapshot, generated at a moment, from a number of events — **and which mode**
 * it is. Nothing reads as live in either. Its 2026-08-04 amendment lives in the
 * Runs view, where the one fact this page reads from outside the record is
 * stated with the moment it was read (ADR-0062).
 *
 * Rule 14's other half is the derived count beside it: a surface that can act
 * must not hide what it can act on. That is one number, from the derivation the
 * views already use — not a fifth view, not a filter, not a taxonomy.
 */
export default function App({
  snapshot,
  surface,
}: {
  snapshot: StudioSnapshot;
  surface: StudioSurface;
}) {
  const counts = {
    cases: snapshot.cases.length,
    runs: snapshot.runs.length,
    signals: snapshot.signals.length,
  };
  const awaiting = snapshot.snapshot.awaiting_count;
  const served = surface.mode === 'served';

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
          recorded events · Continuity {snapshot.snapshot.continuity_version} ·{' '}
          <b>{served ? 'served' : 'file'}</b>
        </p>
        <p className="masthead__awaiting">
          <b>
            {awaiting} {awaiting === 1 ? 'thing awaits' : 'things await'} a person
          </b>{' '}
          in this record. {snapshot.snapshot.awaiting_note}
        </p>
      </header>

      <p className="snapshot-note">
        <strong>{snapshot.snapshot.snapshot_note}</strong> {surface.mode_note}{' '}
        {served ? null : (
          <>
            Run <code>{snapshot.snapshot.refresh_command}</code> to produce one.
          </>
        )}
      </p>

      <p className="snapshot-note snapshot-note--authority">
        {served
          ? `This page can record: ${SERVED_SURFACE_CAN}. It ${SERVED_SURFACE_CANNOT}. ` +
            'Where the record shows one of those awaiting you, the line you would type is ' +
            'printed for you to type at a terminal.'
          : 'This page reads the record and changes nothing: it records no Decision, starts no ' +
            'Run, and has no control that could. Where the record shows something awaiting a ' +
            'person, the line that would record it is printed for that person to type.'}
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
          proposals={snapshot.proposals}
          actorNote={snapshot.snapshot.actor_note}
          surface={surface}
          reasons={snapshot.snapshot.decision_reasons}
        />
        <RunsView
          runs={snapshot.runs}
          actorNote={snapshot.snapshot.actor_note}
          grouping={snapshot.snapshot.run_grouping}
          runLock={snapshot.snapshot.run_lock}
          surface={surface}
        />
        <SignalsView
          signals={snapshot.signals}
          cases={snapshot.cases}
          proposals={snapshot.proposals}
          actorNote={snapshot.snapshot.actor_note}
          surface={surface}
        />
        <ProjectView
          project={snapshot.project}
          proposals={snapshot.proposals}
          actorNote={snapshot.snapshot.actor_note}
          surface={surface}
          reasons={snapshot.snapshot.decision_reasons}
        />
      </main>

      <footer className="page-foot">
        {served ? (
          <>
            <p>
              Continuity is serving this page from a command running in a terminal you can see. It
              listens on the loopback interface, on a port the operating system chose, and it writes
              no file at all. It ends when that command ends, and the session ends with it.
            </p>
            <p>
              The machinery that let your browser reach it does not identify a person, and nothing
              here claims it does. It stops a web page you happened to visit from sending this
              server a request; the operating system user boundary is still the security model, and
              anything already running as you can still read the record this page was built from.
            </p>
          </>
        ) : (
          <p>
            Continuity wrote this file and opened no socket to serve it. Nothing is listening, and
            this file is readable by exactly what can already read the ledger it was built from.
          </p>
        )}
        <p>
          A person who will not use a command line can record a committed ask as a Signal, accept
          every artefact, open and accept every Case, and start and continue the work from here —
          including a Case’s first Run, when the Case’s own committed proposal named the Procedure,
          that Procedure is accepted here, and its plan performs no provider write. They still
          cannot grant a publish, start or continue a Run that would publish, or name a Procedure no
          committed proposal named: every permission to reach outside this machine is begun at a
          terminal. They cannot select a binding either, and that one is not about reaching outside
          anything — this page can only choose within an act the record proposed, and nothing in a
          record proposes a rebinding. Both are honest limits rather than oversights.
        </p>
      </footer>
    </div>
  );
}
