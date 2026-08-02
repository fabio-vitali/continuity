import { access, mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

import type { ProjectProfile, ProjectProfileJson } from '@continuity/contracts/runtime';
import {
  assertRecord,
  SchemaValidationError,
  toDomain,
  toRecord,
} from '@continuity/contracts/runtime';
import { PersistenceError, UsageError, type ProfileStorePort } from '@continuity/core';

/** Distinguishes concurrent replacements written by this process. */
let temporaryWrites = 0;

/**
 * The reviewed Project Profile: Git-portable, authoritative configuration. It
 * is validated on read as well as on write, because a profile edited by hand
 * into an invalid shape must fail loudly rather than be partially honoured.
 *
 * Its acceptance persists `profile.accepted` — carrying this file's digest —
 * *before* this file is written, so that reviewed configuration always takes
 * its authority from a recorded Decision. That ordering is deliberate and
 * right, and it is exactly why the write below is atomic and durable: a
 * half-finished replacement would leave an accepted digest that no artifact
 * ever matched, and the next command would refuse with a drift message
 * blaming an edit nobody made.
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
    const directory = dirname(this.#file);
    await mkdir(directory, { recursive: true });

    // The replacement is written beside its target, synchronised, and renamed
    // over it. A reader therefore sees the whole previous profile or the whole
    // new one and never a truncated file; the bytes are on disk before this
    // returns; and a write that cannot finish leaves the previously accepted
    // bytes exactly where they were, still matching the digest their
    // acceptance recorded. The temporary lives in the target's own directory
    // because a rename is only atomic within one filesystem, and it is never
    // left behind, on success or failure.
    temporaryWrites += 1;
    const temporary = join(
      directory,
      `.${basename(this.#file)}.${process.pid}.${temporaryWrites}.tmp`,
    );
    try {
      const handle = await open(temporary, 'w');
      try {
        await handle.writeFile(`${JSON.stringify(record, null, 2)}\n`, 'utf8');
        await handle.sync();
      } finally {
        await handle.close();
      }
      await rename(temporary, this.#file);
    } catch (error) {
      await rm(temporary, { force: true });
      throw new PersistenceError(
        'The reviewed Project Profile could not be written, so it was not replaced and the ' +
          `previously accepted bytes are unchanged. ${(error as Error).message}`,
        error,
      );
    }

    // Best effort: makes the rename itself survive a power loss where the
    // platform allows a directory to be opened and synchronised. A refusal
    // here changes nothing about the bytes already synchronised into the file.
    try {
      const directoryHandle = await open(directory, 'r');
      try {
        await directoryHandle.sync();
      } finally {
        await directoryHandle.close();
      }
    } catch {
      // The platform does not permit it; the file's own fsync stands.
    }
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
