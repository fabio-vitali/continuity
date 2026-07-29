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
 * and the one control this page has is not a primitive: it is `DecisionForm`,
 * which exists once, records one act, and would be a different thing entirely if
 * it were a shape other views could reach for (ADR-0033 D-E).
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
}: {
  children: ReactNode;
  nested?: boolean;
  as?: 'section' | 'article' | 'div';
}) {
  return <Element className={cx('panel', nested && 'panel--nested')}>{children}</Element>;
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
