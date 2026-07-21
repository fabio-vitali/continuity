import { mkdir, writeFile } from 'node:fs/promises';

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
