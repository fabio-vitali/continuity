import type { StudioIntendedProcedure } from '@continuity/contracts/runtime';
import type { ReactNode } from 'react';

/**
 * The small set of primitives every view uses. Two of the wording rules live
 * here rather than in prose (ADR-0031 D-G):
 *
 * - **rule 10**: {@link StateChip} always renders the state's **word**. Colour
 *   is a second channel over the top of it and never the only one, which is
 *   what makes the page readable without colour at all;
 * - **the three registers**: {@link Register} marks whether a fact is
 *   `recorded`, `observed` or `derived`, so a reader can tell a Check result
 *   from an exit code from a count.
 *
 * There is deliberately no `Button`, no `IconButton`, no `CheckMark`, and no
 * form control here. A checkmark is a verdict, which an observation never is —
 * and no control this page has is a primitive: each is a form recording an act
 * the record itself proposed, and each would be a different thing entirely if
 * it were a generic shape a view could point at anything (ADR-0033 D-E).
 */

export type Tone = 'neutral' | 'accent' | 'positive' | 'warning' | 'critical' | 'violet';

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export type RegisterName = 'recorded' | 'observed' | 'derived';

/** Which register a fact belongs to, marked so a reader can see it. */
export function Register({ of }: { of: RegisterName }) {
  return (
    <span className={cx('register', `register--${of}`)} data-register={of}>
      {of}
    </span>
  );
}

/**
 * A state, always with its word. `tone` colours it; nothing here is ever
 * distinguished by colour alone, and no state carries a checkmark — an exit
 * code is an observation, not a verdict (rule 5).
 */
export function StateChip({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  tone?: Tone;
}) {
  return (
    <span className={cx('chip', tone !== 'neutral' && `chip--${tone}`)}>
      {label}: <b>{value}</b>
    </span>
  );
}

export function Chip({ children, tone = 'neutral' }: { children: ReactNode; tone?: Tone }) {
  return <span className={cx('chip', tone !== 'neutral' && `chip--${tone}`)}>{children}</span>;
}

export function Panel({
  children,
  nested = false,
  as: Element = 'section',
  id,
}: {
  children: ReactNode;
  nested?: boolean;
  as?: 'section' | 'article' | 'div';
  id?: string;
}) {
  return (
    <Element id={id} className={cx('panel', nested && 'panel--nested')}>
      {children}
    </Element>
  );
}

export function KeyValues({ children }: { children: ReactNode }) {
  return <dl className="kv">{children}</dl>;
}

export function KeyValue({
  label,
  children,
  mono = false,
}: {
  label: string;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <>
      <dt>{label}</dt>
      <dd className={mono ? 'mono' : undefined}>{children}</dd>
    </>
  );
}

export function Note({ children, tight = false }: { children: ReactNode; tight?: boolean }) {
  return <p className={cx('note', tight && 'note--tight')}>{children}</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

/**
 * A `<details>` disclosure. Keyboard reachable, and it needs no JavaScript.
 *
 * `open` is not decoration: rule 13 requires the target's completion conditions
 * to be **on the screen** when a person chooses to record a Decision about it,
 * and a collapsed disclosure is not on the screen.
 */
export function Disclosure({
  summary,
  children,
  open = false,
}: {
  summary: ReactNode;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open}>
      <summary>{summary}</summary>
      <div className="details__body">{children}</div>
    </details>
  );
}

/** Three labelled rows, used where a fact has three parts that must stay three. */
export function ThreeRows({ rows }: { rows: readonly { label: string; value: ReactNode }[] }) {
  return (
    <div className="three-rows">
      {rows.map((row) => (
        <div key={row.label}>
          <span>{row.label}</span>
          <span>{row.value}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * A Case's intended Procedure, **shown whole** (ADR-0060 D-F, rule 13).
 *
 * The same block serves the Case panel and the committed-proposal panel,
 * because both answer the same question: what did this Case's author name as
 * the Procedure its first Run should use, and what is that Procedure? Its
 * steps are rendered exactly as the committed-Procedure panel renders its own,
 * from the same payload shape, so a reader learns one table rather than two.
 *
 * Three things are deliberate here. **`resolves` is shown as a fact**, never as
 * a fault: a Procedure that is not here yet is a state of the project, and the
 * page says so instead of hiding the row. **The acceptance is named by its
 * Decision**, because a project Procedure runs on the authority of a Decision a
 * human recorded on a day. And where the plan publishes, the **no-grant
 * sentence travels with it** — the one sentence rule 13 makes load-bearing,
 * because an intention that names a publishing Procedure is the easiest thing
 * on this page to mistake for a permission.
 */
export function IntendedProcedure({ of }: { of: StudioIntendedProcedure }) {
  return (
    <Panel nested as="div">
      <span className="chips">
        <Chip tone={of.resolves ? 'neutral' : 'warning'}>
          {of.resolves ? 'intended first Procedure' : 'intended first Procedure, not here'}
        </Chip>
        <Register of="recorded" />
      </span>
      <KeyValues>
        <KeyValue label="Procedure" mono>
          {of.id}@{of.version}
        </KeyValue>
        <KeyValue label="Loads at this revision">{of.resolves ? 'yes' : 'no'}</KeyValue>
        <KeyValue label="Committed in this project">{of.committed ? 'yes' : 'no'}</KeyValue>
        <KeyValue label="Accepted by" mono>
          {of.acceptance_decision_id ?? 'no Decision has accepted it'}
        </KeyValue>
        <KeyValue label="Mutating">
          {of.mutating === null ? 'not readable here' : of.mutating ? 'yes' : 'no'}
        </KeyValue>
        <KeyValue label="Plan performs a provider write">
          {of.publishes === null ? 'not readable here' : of.publishes ? 'yes' : 'no'}
        </KeyValue>
      </KeyValues>
      {of.steps.length === 0 ? (
        <Empty>
          Its steps cannot be shown: the definition does not load at this revision, and this page
          reads a definition rather than guessing at one.
        </Empty>
      ) : (
        <table>
          <caption>
            The intended Procedure’s own steps, whole — what its first Run would perform.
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
            {of.steps.map((step) => (
              <tr key={step.step_id}>
                <td className="mono">{step.step_id}</td>
                <td>{step.title}</td>
                <td className="mono">{step.executor}</td>
                <td className="mono">{step.check_ref ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Note tight>{of.note}</Note>
      {of.publishes === true ? <Note tight>{of.no_grant_note}</Note> : null}
    </Panel>
  );
}
