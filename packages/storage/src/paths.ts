import { join } from 'node:path';

/**
 * Every path Continuity may write is derived here, and every one of them is
 * inside `.continuity/`. That is Observe mode's operational definition, and
 * keeping the derivation in one place is what makes it reviewable.
 */
export interface ContinuityPaths {
  readonly projectRoot: string;
  readonly continuityDir: string;
  readonly profileFile: string;
  readonly ledgerDir: string;
  readonly ledgerFile: string;
  readonly evidenceDir: string;
  /**
   * Where a delegated Run's candidate durably lives (ADR-0039 D-F, ADR-0046).
   *
   * It shares a root with evidence and **nothing else**. Evidence is optional
   * and disposable by design, and the operating contract says failure to retain
   * it never changes a Run outcome; a candidate artifact has the opposite
   * contract — required for a continuation, digest-pinned in the ledger, bounded,
   * fail-closed on absence or corruption, and retained under a stated rule.
   *
   * Continuity writes the directory's own `.gitignore` when it creates it, so
   * every consumer gets the rule — including the ones that onboarded before this
   * directory existed and whose frozen `.continuity/.gitignore` can never
   * mention it (ADR-0046 D-E).
   */
  readonly candidatesDir: string;
  readonly diagnosticsDir: string;
  /**
   * Where both locks live. It is a **directory** rather than a file, and that is
   * a constraint rather than a preference (ADR-0030 D-B): increment 11's
   * `.gitignore` template is written once and never rewritten, so a second lock
   * could not earn a second ignore entry. The template's existing `lock` pattern
   * matches a file *or* a directory of that name, so putting both locks inside
   * `.continuity/lock/` leaves the template byte-unchanged and leaves no
   * untracked file in any consumer's `git status`.
   */
  readonly lockDir: string;
  /** The single-writer lock, held for one transition at a time. */
  readonly lockFile: string;
  /**
   * The lock a Run holds for its whole duration (ADR-0030 D-B). Same mechanism,
   * second instance: it is what carries a Run's liveness once the writer lock
   * stopped spanning the Run, and it is what keeps one Run at a time.
   */
  readonly runLockFile: string;
  readonly gitignoreFile: string;
  /**
   * Consumer-owned and read-only to Continuity: the answers an `agent` step is
   * replayed from. It is committed by the consumer and never written here,
   * which is why it is derived beside the paths Continuity may write rather
   * than among them.
   */
  readonly recordedAnswersFile: string;
  /**
   * Consumer-owned and read-only to Continuity: the directory holding the
   * project's own Procedure definitions. Continuity never writes a definition
   * file — not on acceptance, not ever. The only thing acceptance writes is
   * the ledger, which is what gives a file in here any authority at all.
   */
  readonly proceduresDir: string;
  /**
   * Consumer-owned and read-only to Continuity: the directory holding the
   * project's own Briefs — the Markdown a delegated worker is given. Continuity
   * never writes a Brief, exactly as it never writes a Procedure definition;
   * acceptance writes the ledger, and the ledger is what gives the file any
   * authority at all (ADR-0025 D-B).
   */
  readonly briefsDir: string;
}

/** Where a project Procedure definition of a given id and version must live. */
export function projectProcedureFile(
  paths: ContinuityPaths,
  procedureId: string,
  version: string,
): string {
  return join(paths.proceduresDir, `${procedureId}.${version}.procedure.json`);
}

/** Where a project Brief of a given id and version must live. */
export function projectBriefFile(paths: ContinuityPaths, briefId: string, version: string): string {
  return join(paths.briefsDir, `${briefId}.${version}.brief.md`);
}

export function continuityPaths(projectRoot: string): ContinuityPaths {
  const continuityDir = join(projectRoot, '.continuity');
  const ledgerDir = join(continuityDir, 'ledger');
  const lockDir = join(continuityDir, 'lock');
  return {
    projectRoot,
    continuityDir,
    profileFile: join(continuityDir, 'profile.json'),
    ledgerDir,
    ledgerFile: join(ledgerDir, 'events.jsonl'),
    evidenceDir: join(continuityDir, 'evidence'),
    candidatesDir: join(continuityDir, 'candidates'),
    diagnosticsDir: join(continuityDir, 'diagnostics'),
    lockDir,
    lockFile: join(lockDir, 'writer'),
    runLockFile: join(lockDir, 'run'),
    gitignoreFile: join(continuityDir, '.gitignore'),
    recordedAnswersFile: join(continuityDir, 'recorded-answers.json'),
    proceduresDir: join(continuityDir, 'procedures'),
    briefsDir: join(continuityDir, 'briefs'),
  };
}

/**
 * The two Git-portable categories are the reviewed profile and the ledger.
 * Evidence payloads, the lock, and diagnostic capture are local, so Continuity
 * ignores them on the consumer's behalf rather than leaving the consumer to
 * discover them in a diff.
 *
 * **These bytes are frozen.** The file is written if absent and never rewritten
 * (increment 11), so every consumer that ever ran `init --accept` carries this
 * exact text. `lock` matches a file *or* a directory of that name, which is why
 * a second lock could be added in increment 22 without one byte moving here
 * (ADR-0030 D-B). A test asserts the bytes are unchanged.
 */
export const CONTINUITY_GITIGNORE = `# Written by Continuity on \`continuity init --accept\`.
# Portable truth — the reviewed Project Profile and the accepted-event ledger —
# is committed. Everything below is local, rebuildable, or expiring.
evidence/
diagnostics/
lock
`;
