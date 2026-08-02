import {
  assertAcceptableBrief,
  assertProjectNamespace,
  assertReviewedArtifactLoads,
  BRIEF_WORDS,
  PROJECT_NAMESPACE,
  reviewedArtifactKey,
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

/**
 * The namespace a consumer owns. `official.*` is the product's and is reserved.
 *
 * It is `@continuity/core`'s `PROJECT_NAMESPACE`, re-exported under the name
 * this package has always used: until `C12` the same string was declared twice,
 * once here and once in `project-definitions.ts` (ADR-0051 D-A).
 */
export const PROJECT_BRIEF_NAMESPACE = PROJECT_NAMESPACE;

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

/**
 * The namespace rule, applied at acceptance and again at load — one rule, one
 * sentence, one noun away from the Procedure's (ADR-0051 D-C).
 */
export function assertProjectBriefNamespace(briefId: string): void {
  assertProjectNamespace(BRIEF_WORDS, briefId);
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
    const key = reviewedArtifactKey(id, version);

    assertReviewedArtifactLoads({
      words: BRIEF_WORDS,
      key,
      location,
      accepted: (await this.#options.acceptedBriefs()).get(key),
      digest,
    });

    return { briefId: id, version, text, digest, bytes: Buffer.byteLength(text, 'utf8') };
  }
}
