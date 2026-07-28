/**
 * Bounded, redacted previews of untrusted output.
 *
 * Command output is an untrusted input: it may carry secrets, absolute paths, or
 * personal data. Nothing here is product truth — the ledger stores digests, not
 * payloads — so this module exists to make the explanation plane safe to read
 * and to make its redaction count honest rather than decorative.
 */

export interface SanitizeOptions {
  /** Absolute paths that identify the machine, replaced with a stable placeholder. */
  readonly replacements?: readonly { readonly literal: string; readonly placeholder: string }[];
  /** Maximum characters retained in the preview. */
  readonly maxLength?: number;
}

export interface SanitizedText {
  readonly text: string;
  /** How many substitutions were actually applied. Zero means nothing was redacted. */
  readonly redactionCount: number;
  readonly truncated: boolean;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(api[_-]?key|secret|token|password|passwd|authorization)\b(\s*[:=]\s*)(\S+)/gi,
  /\bBearer\s+[A-Za-z0-9._~+/-]{8,}=*/g,
  /\b[A-Za-z0-9_-]*(?:sk|pat)-[A-Za-z0-9_-]{16,}\b/g,
  // The tracker provider's own token shapes, which use `_` where the needle
  // above requires `-` (ADR-0028, deviation 1). Found by a test asserting that
  // an unreachable-provider message carries no credential, and repaired here
  // rather than at the one call site: this is the redaction layer, and a
  // worker's stdout or a test's log can carry one of these just as easily.
  /\bgh[pousr]_[A-Za-z0-9]{16,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{16,}\b/g,
];

/** Machine-identifying path roots masked when a caller-supplied literal missed them. */
const PATH_PATTERNS: readonly RegExp[] = [
  /(?<![\w:/])(?:\/Users|\/home|\/private\/var|\/var\/folders|\/tmp)\/[^\s"'`,;)\]]+/g,
];

const REDACTED = '<redacted>';
const MASKED_PATH = '<path>';

function replaceCounting(
  input: string,
  pattern: RegExp | string,
  replacement: string | ((...args: string[]) => string),
): { text: string; count: number } {
  let count = 0;
  const text = input.replace(pattern as RegExp, (...args: unknown[]) => {
    count += 1;
    return typeof replacement === 'string' ? replacement : replacement(...(args as string[]));
  });
  return { text, count };
}

/**
 * Redact and bound a fragment of untrusted output. Caller-supplied literals are
 * replaced first, so a project-relative preview stays readable; whatever remains
 * that still identifies a filesystem is masked wholesale.
 */
export function sanitizeText(input: string, options: SanitizeOptions = {}): SanitizedText {
  const maxLength = options.maxLength ?? 2000;
  let text = input;
  let redactionCount = 0;

  for (const { literal, placeholder } of options.replacements ?? []) {
    if (!literal) continue;
    const applied = replaceCounting(text, new RegExp(escapeRegExp(literal), 'g'), placeholder);
    text = applied.text;
    redactionCount += applied.count;
  }

  for (const pattern of SECRET_PATTERNS) {
    const applied = replaceCounting(text, pattern, (_match: string, ...groups: string[]) =>
      groups.length >= 3 && groups[0] !== undefined && groups[1] !== undefined
        ? `${groups[0]}${groups[1]}${REDACTED}`
        : REDACTED,
    );
    text = applied.text;
    redactionCount += applied.count;
  }

  for (const pattern of PATH_PATTERNS) {
    const applied = replaceCounting(text, pattern, MASKED_PATH);
    text = applied.text;
    redactionCount += applied.count;
  }

  const truncated = text.length > maxLength;
  return {
    text: truncated ? `${text.slice(0, maxLength)}\n… preview truncated` : text,
    redactionCount,
    truncated,
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
