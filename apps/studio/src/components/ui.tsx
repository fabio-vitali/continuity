import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export type Tone = 'neutral' | 'accent' | 'positive' | 'warning' | 'critical' | 'violet';

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
}) {
  return (
    <span className={cx('badge', `badge--${tone}`)}>
      {dot ? <span className="badge__dot" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: LucideIcon;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'small' | 'medium';
};

export function Button({
  children,
  className,
  icon: Icon,
  variant = 'secondary',
  size = 'medium',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('button', `button--${variant}`, `button--${size}`, className)}
      {...props}
    >
      {Icon ? (
        <Icon size={size === 'small' ? 14 : 16} strokeWidth={1.9} aria-hidden="true" />
      ) : null}
      <span>{children}</span>
    </button>
  );
}

export function IconButton({
  label,
  icon: Icon,
  className,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  label: string;
  icon: LucideIcon;
}) {
  return (
    <button className={cx('icon-button', className)} aria-label={label} title={label} {...props}>
      <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

export function Panel({
  children,
  className,
  accent,
  as: Element = 'section',
}: {
  children: ReactNode;
  className?: string;
  accent?: Tone;
  as?: 'section' | 'article' | 'div';
}) {
  return (
    <Element className={cx('panel', accent && `panel--${accent}`, className)}>{children}</Element>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h2>{title}</h2>
        {description ? <p className="section-heading__description">{description}</p> : null}
      </div>
      {action ? <div className="section-heading__action">{action}</div> : null}
    </div>
  );
}

export function Metric({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  return (
    <Panel className="metric">
      <span className={cx('metric__icon', `metric__icon--${tone}`)}>
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <div className="metric__body">
        <span className="metric__label">{label}</span>
        <strong>{value}</strong>
        <span className="metric__detail">{detail}</span>
      </div>
    </Panel>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div className="progress" aria-label={`${label}: ${value}%`}>
      <div className="progress__track">
        <span
          className="progress__fill"
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
      <span>{label}</span>
    </div>
  );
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
    <div className="key-value">
      <dt>{label}</dt>
      <dd className={mono ? 'mono' : undefined}>{children}</dd>
    </div>
  );
}

export function CheckMark({ state }: { state: 'passed' | 'failed' | 'pending' }) {
  return (
    <span className={cx('check-mark', `check-mark--${state}`)} aria-label={state}>
      {state === 'passed' ? '✓' : state === 'failed' ? '×' : '·'}
    </span>
  );
}
