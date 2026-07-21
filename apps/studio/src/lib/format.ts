import type { CheckStatus, CaseStage, RunStatus, Severity } from '@continuity/contracts';

const dateTimeFormatter = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const timeFormatter = new Intl.DateTimeFormat('en', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function formatDateTime(value: string): string {
  return dateTimeFormatter.format(new Date(value));
}

export function formatTime(value: string): string {
  return timeFormatter.format(new Date(value));
}

export function formatDuration(milliseconds: number | undefined): string {
  if (milliseconds === undefined || milliseconds === 0) return 'Not started';
  if (milliseconds < 1_000) return `${milliseconds} ms`;
  if (milliseconds < 60_000) return `${(milliseconds / 1_000).toFixed(1)} s`;
  const minutes = Math.floor(milliseconds / 60_000);
  const seconds = Math.round((milliseconds % 60_000) / 1_000);
  return `${minutes}m ${seconds}s`;
}

export function formatConfidence(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function sentenceCase(value: string): string {
  return value.replaceAll('-', ' ').replace(/^./, (character) => character.toUpperCase());
}

export function severityTone(severity: Severity): 'neutral' | 'warning' | 'critical' {
  if (severity === 'critical') return 'critical';
  if (severity === 'warning') return 'warning';
  return 'neutral';
}

export function runTone(
  status: RunStatus,
): 'neutral' | 'accent' | 'positive' | 'warning' | 'critical' {
  if (status === 'complete') return 'positive';
  if (status === 'failed' || status === 'interrupted') return 'critical';
  if (status === 'paused' || status === 'awaiting-decision') return 'warning';
  if (status === 'running' || status === 'verifying') return 'accent';
  return 'neutral';
}

export function checkTone(status: CheckStatus): 'neutral' | 'positive' | 'critical' {
  if (status === 'passed') return 'positive';
  if (status === 'failed') return 'critical';
  return 'neutral';
}

export function caseTone(
  stage: CaseStage,
): 'neutral' | 'accent' | 'positive' | 'warning' | 'critical' {
  if (stage === 'complete') return 'positive';
  if (stage === 'blocked') return 'critical';
  if (stage === 'running' || stage === 'verifying') return 'accent';
  if (stage === 'proposed') return 'warning';
  return 'neutral';
}
