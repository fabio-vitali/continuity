import type { Tone } from '../components/ui';

/**
 * Presentation helpers. None of them changes meaning: a tone is a second
 * channel over a word that is always printed, and a shortened digest is always
 * shown as shortened.
 */

/**
 * An unambiguous timestamp. The recorded value is ISO-8601 UTC and is shown as
 * such — no locale, no "3 days ago", and no timezone this page cannot know.
 */
export function when(value: string): string {
  return value.replace('T', ' ').replace(/\.\d+Z$/, 'Z');
}

/** A digest, shortened for reading, and marked as shortened. */
export function shortDigest(value: string): string {
  const bare = value.startsWith('sha256:') ? value.slice('sha256:'.length) : value;
  return bare.length <= 16 ? value : `sha256:${bare.slice(0, 12)}…`;
}

export function shortRevision(value: string): string {
  return value.length <= 12 ? value : `${value.slice(0, 12)}…`;
}

export function duration(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`;
}

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * The colour that goes **with** a word, never instead of it.
 *
 * `pending` is deliberately not a warning: a Run whose verification never
 * reached a verdict has not failed, and colouring it as though it had would be
 * rule 1 undone in pixels.
 */
export function verificationTone(value: string): Tone {
  if (value === 'passed') return 'positive';
  if (value === 'failed') return 'critical';
  return 'neutral';
}

/**
 * An execution outcome is **observed**, and it never gets the success colour:
 * a command that exited zero verified nothing (rule 5).
 */
export function executionTone(value: string): Tone {
  if (value === 'failed' || value === 'interrupted') return 'warning';
  return 'neutral';
}

export function lifecycleTone(value: string): Tone {
  return value === 'completed' ? 'positive' : 'neutral';
}

export function checkTone(value: string): Tone {
  if (value === 'passed') return 'positive';
  if (value === 'failed') return 'critical';
  return 'neutral';
}
