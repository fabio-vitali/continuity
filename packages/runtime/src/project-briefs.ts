import {
  assertAcceptableBrief,
  UsageError,
  type BriefSourcePort,
  type ResolvedBrief,
} from '@continuity/core';

/**
 * Project-provenance Briefs: the consumer's own, and the only kind there is.
 *
 * A Brief under `.continuity/briefs/` has **no authority by presence**, exactly
 * as a Procedure definition has none. What grants it authority is an explicit
 * acceptance Decision recording the digest of the exact bytes a human read;
 * afterwards it loads only while the file still hashes to that digest. Every
 * refusal below is closed and names its exact reason, and none of them can be
 * worked around by editing the file, because editing the file is itself one of
 * the refusals (ADR-0025 D-B).
 *
 * The digest is taken over the file's own UTF-8 bytes rather than over a
 * canonical serialization: a Brief is Markdown, and the bytes **are** what the
 * human reviewed. There is no formatting-insensitive reading of prose.
 */

/** The namespace a consumer owns. `official.*` is the product's and is reserved. */
export const PROJECT_BRIEF_NAMESPACE = 'project.';

/** One accepted Brief, as the ledger recorded it. */
export interface AcceptedBriefRecord {
  readonly briefId: string;
  readonly version: string;
  readonly digest: string;
  readonly acceptedAt: string;
}

export interface ProjectBriefSourceOptions {
  readonly sha256: (input: string) => string;
  /** The file's bytes, or `null` when there is no such file. */
  readonly readBriefFile: (briefId: string, version: string) => Promise<string | null>;
  /** Where that file would be, for a refusal a consumer can act on. */
  readonly describeLocation: (briefId: string, version: string) => string;
  /** The acceptance records in the ledger, keyed `id@version`. */
  readonly acceptedBriefs: () => Promise<ReadonlyMap<string, AcceptedBriefRecord>>;
}

/**
 * The identity a Brief file's name declares. A Brief is Markdown and cannot
 * name itself inside its own bytes the way a JSON definition does, so the path
 * is the declaration — which is why `brief accept` refuses any path but the
 * canonical one.
 */
const BRIEF_FILENAME =
  /^(?<id>[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*)\.(?<version>\d+\.\d+\.\d+)\.brief\.md$/;

export interface BriefIdentity {
  readonly briefId: string;
  readonly version: string;
}

/** Read a Brief's id and version out of its file name, or `null` if it declares none. */
export function briefIdentityFromFilename(filename: string): BriefIdentity | null {
  const match = BRIEF_FILENAME.exec(filename);
  const id = match?.groups?.['id'];
  const version = match?.groups?.['version'];
  if (!id || !version) return null;
  return { briefId: id, version };
}

/** The namespace rule, applied at acceptance and again at load. */
export function assertProjectBriefNamespace(briefId: string): void {
  if (briefId.startsWith(PROJECT_BRIEF_NAMESPACE)) return;
  throw new UsageError(
    `A project Brief id must begin with "${PROJECT_BRIEF_NAMESPACE}", and ${briefId} does not. ` +
      'The "official." namespace belongs to the product and is reserved — and the product ships ' +
      'no Brief: a Brief is always the consumer’s own.',
  );
}

export class ProjectBriefSource implements BriefSourcePort {
  readonly #options: ProjectBriefSourceOptions;

  constructor(options: ProjectBriefSourceOptions) {
    this.#options = options;
  }

  async loadBrief(id: string, version: string): Promise<ResolvedBrief> {
    assertProjectBriefNamespace(id);
    const location = this.#options.describeLocation(id, version);
    const text = await this.#options.readBriefFile(id, version);
    if (text === null) {
      throw new UsageError(
        `Unknown Brief: ${id}@${version}. A Brief of that id and version would be the file ` +
          `${location}, and there is no such file. Continuity never writes a Brief: the file is ` +
          'yours, committed in your own repository.',
      );
    }

    assertAcceptableBrief(text, location);
    const digest = this.#options.sha256(text);

    const accepted = (await this.#options.acceptedBriefs()).get(`${id}@${version}`);
    if (!accepted) {
      throw new UsageError(
        `${id}@${version} has not been accepted, so it does not load. A Brief has no authority ` +
          'by presence — a file arriving is like a Signal arriving. Review it, then record the ' +
          `Decision:\n  continuity brief accept ${location} --reason reviewed-and-accepted`,
      );
    }
    if (accepted.digest !== digest) {
      throw new UsageError(
        `${id}@${version} has changed since it was accepted on ${accepted.acceptedAt}, so it ` +
          'does not load. What was reviewed is what runs, and a Brief is what a delegated worker ' +
          'is told. Restore the accepted bytes, or publish the change as a new version and ' +
          'accept that: a changed Brief is a new version, never a rewrite.',
      );
    }

    return { briefId: id, version, text, digest, bytes: Buffer.byteLength(text, 'utf8') };
  }
}
