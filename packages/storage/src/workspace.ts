import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

import { CONTINUITY_GITIGNORE, type ContinuityPaths } from './paths.js';

/** What `initializeWorkspace` did about the ignore file, for the narration. */
export interface WorkspaceInitialization {
  readonly gitignore: 'written' | 'kept';
}

/**
 * Create `.continuity/` and the ignore rules that keep local material out of
 * the consumer's history. This runs only on `continuity init --accept`:
 * `continuity init` on its own writes nothing at all, which is what makes the
 * two-step print/accept flow a real review rather than a confirmation dialog.
 *
 * The ignore file is written **only if absent**. An existing
 * `.continuity/.gitignore` — the consumer's own, or this product's from an
 * earlier acceptance — is left byte-untouched: the ignore file is a courtesy,
 * and rewriting a file the product did not just create would be a silent
 * rewrite of consumer configuration, the class of write Observe mode exists
 * to rule out.
 */
export async function initializeWorkspace(
  paths: ContinuityPaths,
): Promise<WorkspaceInitialization> {
  await mkdir(paths.continuityDir, { recursive: true });
  try {
    await writeFile(paths.gitignoreFile, CONTINUITY_GITIGNORE, { encoding: 'utf8', flag: 'wx' });
    return { gitignore: 'written' };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return { gitignore: 'kept' };
    throw error;
  }
}

/**
 * Read a consumer-owned file, returning `null` when it is absent. The caller
 * decides what an absence means; here it is simply a fact, not a failure.
 */
export async function readConsumerFile(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/**
 * Replace a consumer-owned file wholesale. The one caller is `continuity
 * agent submit`, which writes the Case-bound submissions of the answers file
 * — an explicit, consumer-invoked write inside `.continuity/`, never a
 * side effect of anything else.
 */
export async function writeConsumerFile(path: string, content: string): Promise<void> {
  await writeFile(path, content, 'utf8');
}

/**
 * The file names in a consumer-owned directory, sorted, or `[]` when the
 * directory does not exist — a project need not carry one, and an absence is a
 * fact rather than a failure. Names only, never paths: the caller joins each
 * to the directory it asked about, and nothing else is ever joined to one.
 */
export async function listConsumerFiles(dir: string): Promise<readonly string[]> {
  try {
    return (await readdir(dir)).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}
