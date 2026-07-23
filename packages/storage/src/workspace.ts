import { mkdir, readFile, writeFile } from 'node:fs/promises';

import { CONTINUITY_GITIGNORE, type ContinuityPaths } from './paths.js';

/**
 * Create `.continuity/` and the ignore rules that keep local material out of
 * the consumer's history. This runs only on `continuity init --accept`:
 * `continuity init` on its own writes nothing at all, which is what makes the
 * two-step print/accept flow a real review rather than a confirmation dialog.
 */
export async function initializeWorkspace(paths: ContinuityPaths): Promise<void> {
  await mkdir(paths.continuityDir, { recursive: true });
  await writeFile(paths.gitignoreFile, CONTINUITY_GITIGNORE, 'utf8');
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
