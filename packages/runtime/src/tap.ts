import type { TestReportPort } from '@continuity/core';

/**
 * A bounded parser for the subset of TAP 13 that a Check needs: the assertion
 * lines, their descriptions, and their directives. It deliberately understands
 * nothing else — no YAML blocks, no bail-out semantics, no nested plans — so it
 * cannot silently reinterpret a report it does not fully model.
 */

export interface TapAssertion {
  readonly ok: boolean;
  readonly number: number | null;
  readonly description: string;
  readonly directive: 'skip' | 'todo' | null;
  readonly directiveText: string;
  /** Leading whitespace, which TAP uses for subtests. */
  readonly depth: number;
}

export interface TapPlan {
  readonly start: number;
  readonly end: number;
}

export interface TapReport {
  readonly version: string | null;
  readonly plan: TapPlan | null;
  readonly assertions: readonly TapAssertion[];
}

const ASSERTION = /^(\s*)(not ok|ok)(?:\s+(\d+))?(?:\s*-)?\s*(.*)$/;
const VERSION = /^\s*TAP version (\d+)\s*$/;
const PLAN = /^\s*(\d+)\.\.(\d+)/;

/** TAP escapes `#` and `\` inside a description. */
function unescapeDescription(input: string): string {
  let result = '';
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character === '\\' && index + 1 < input.length) {
      index += 1;
      result += input[index];
      continue;
    }
    result += character;
  }
  return result;
}

/** Split a description from its directive at the first unescaped `#`. */
function splitDirective(raw: string): { description: string; directive: string } {
  for (let index = 0; index < raw.length; index += 1) {
    if (raw[index] === '\\') {
      index += 1;
      continue;
    }
    if (raw[index] === '#') {
      return { description: raw.slice(0, index), directive: raw.slice(index + 1) };
    }
  }
  return { description: raw, directive: '' };
}

export function parseTap(input: string): TapReport {
  let version: string | null = null;
  let plan: TapPlan | null = null;
  const assertions: TapAssertion[] = [];

  for (const line of input.split(/\r?\n/)) {
    if (version === null) {
      const versionMatch = VERSION.exec(line);
      if (versionMatch?.[1]) {
        version = versionMatch[1];
        continue;
      }
    }
    if (plan === null) {
      const planMatch = PLAN.exec(line);
      if (planMatch?.[1] !== undefined && planMatch[2] !== undefined) {
        plan = { start: Number(planMatch[1]), end: Number(planMatch[2]) };
        continue;
      }
    }

    const match = ASSERTION.exec(line);
    if (!match) continue;
    const [, indent = '', status, number, rest = ''] = match;

    const { description, directive } = splitDirective(rest);
    const directiveMatch = /^\s*(skip|todo)\b\s*(.*)$/i.exec(directive);

    assertions.push({
      ok: status === 'ok',
      number: number === undefined ? null : Number(number),
      description: unescapeDescription(description).trim(),
      directive: directiveMatch?.[1] ? (directiveMatch[1].toLowerCase() as 'skip' | 'todo') : null,
      directiveText: (directiveMatch?.[2] ?? '').trim(),
      depth: indent.length,
    });
  }

  return { version, plan, assertions };
}

/** A report with neither a version line nor a plan nor an assertion is not a report. */
export function isParseableTap(report: TapReport): boolean {
  return report.version !== null || report.plan !== null || report.assertions.length > 0;
}

/**
 * The domain's view of a bounded test report: the assertion descriptions it
 * published, and nothing else. Diagnostic blocks can carry source excerpts and
 * local paths, so this is where a report is split before any of it can reach an
 * `agent` step.
 */
export class TapTestReport implements TestReportPort {
  assertionDescriptions(report: string): readonly string[] {
    return parseTap(report).assertions.map((assertion) => assertion.description);
  }
}
