import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import type { ProjectProfile, ProjectProfileJson } from '@continuity/contracts/runtime';
import {
  assertRecord,
  SchemaValidationError,
  toDomain,
  toRecord,
} from '@continuity/contracts/runtime';
import { PersistenceError, UsageError, type ProfileStorePort } from '@continuity/core';

/**
 * The reviewed Project Profile: Git-portable, authoritative configuration. It
 * is validated on read as well as on write, because a profile edited by hand
 * into an invalid shape must fail loudly rather than be partially honoured.
 */
export class JsonProfileStore implements ProfileStorePort {
  readonly #file: string;

  constructor(options: { readonly file: string }) {
    this.#file = options.file;
  }

  async read(): Promise<ProjectProfile | null> {
    let content: string;
    try {
      content = await readFile(this.#file, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch (error) {
      throw new UsageError(
        `The reviewed Project Profile is not valid JSON. ${(error as Error).message}`,
      );
    }
    try {
      return toDomain<ProjectProfile>(
        assertRecord<ProjectProfileJson>('project-profile.schema.json', parsed),
      );
    } catch (error) {
      if (error instanceof SchemaValidationError) {
        throw new UsageError(`The reviewed Project Profile is invalid. ${error.message}`);
      }
      throw error;
    }
  }

  async write(profile: ProjectProfile): Promise<void> {
    const record = toRecord<ProjectProfileJson>(profile);
    try {
      assertRecord('project-profile.schema.json', record);
    } catch (error) {
      throw new PersistenceError(
        `Refusing to write an invalid Project Profile. ${(error as Error).message}`,
        error,
      );
    }
    await mkdir(dirname(this.#file), { recursive: true });
    await writeFile(this.#file, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
  }

  async exists(): Promise<boolean> {
    try {
      await access(this.#file);
      return true;
    } catch {
      return false;
    }
  }
}
