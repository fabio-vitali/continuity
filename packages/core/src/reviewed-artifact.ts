import type { Decision } from '@continuity/contracts/runtime';

import { UsageError } from './errors.js';

/**
 * The mechanics a Procedure and a Brief share, and nothing either of them is.
 *
 * Both are **reviewed artifacts**: a file the consumer owns, committed in their
 * own repository, which Continuity never writes and which has no authority by
 * presence. What grants authority is an explicit acceptance Decision recording
 * the digest of the exact bytes a human read; afterwards the artifact loads only
 * while the file still hashes to that digest, and a changed artifact is a new
 * version rather than a rewrite.
 *
 * That paragraph is the mechanism, and until `C12` it was implemented twice
 * across eight parallel blocks — the engine transition, the projection arm, the
 * application command and the loader, once per noun (ADR-0051 D-A). Six refusal
 * sentences were written out twice, five of them differing by one word.
 *
 * **What is deliberately not here.** The schemas, the digest basis (a
 * Procedure's digest is over a canonical JSON serialization, a Brief's over the
 * file's own UTF-8 bytes, because there is no formatting-insensitive reading of
 * prose), the validators, the events, the Decision kinds, the authority a
 * Procedure's acceptance asserts by compiling, and the `bytes` a Brief's record
 * carries. A Procedure and a Brief are not the same noun: what a Brief pins is
 * text a worker is given, and what a Procedure pins is what runs.
 *
 * **The Project Profile stays out, by argument rather than by caution**
 * (ADR-0051 D-B). It has one current version with supersession rather than a
 * growing per-version map, its acceptance carries the accepted bytes in the
 * event, it materializes a file a read must not repair, and the projection keeps
 * every digest it ever accepted. Its rule — "a rescan replaces exactly the
 * profile it compared against" — is the opposite of "accepted once per version,
 * never replaced".
 *
 * **"Reviewed artifact" names a mechanism and never a product concept.** It
 * appears in no schema, no event, no record, no CLI output, no Studio string and
 * no refusal. The public vocabulary is unchanged.
 */

/** The namespace a consumer owns. `official.*` is the product's and is reserved. */
export const PROJECT_NAMESPACE = 'project.';

/**
 * The words one reviewed artifact uses where another uses its own.
 *
 * Every field is editorial: the subject of a sentence, or a clause one noun
 * needs and the other does not. None of them is a behavioural flag, and no
 * mechanic below branches on which value it was handed.
 */
export interface ReviewedArtifactWords {
  /** How a refusal names the artifact itself: `Procedure`, `Brief`. */
  readonly subject: string;
  /** How a refusal names the thing on disk: `definition`, `Brief`. */
  readonly artifact: string;
  /** How the "no authority by presence" refusal names it: `A definition file`, `A Brief`. */
  readonly onDisk: string;
  /** The verb in `continuity <verb> accept`. */
  readonly acceptVerb: string;
  /** What the reserved-namespace refusal adds for this artifact, or `''`. */
  readonly namespaceTail: string;
  /** What the drift refusal adds after "what was reviewed is what runs", or `''`. */
  readonly driftTail: string;
}

/** A consumer-owned Procedure definition: JSON, digest-pinned over its canonical form. */
export const PROCEDURE_WORDS: ReviewedArtifactWords = {
  subject: 'Procedure',
  artifact: 'definition',
  onDisk: 'A definition file',
  acceptVerb: 'procedure',
  namespaceTail: '',
  driftTail: '',
};

/** A consumer-owned Brief: Markdown, digest-pinned over its own bytes (ADR-0025 D-B). */
export const BRIEF_WORDS: ReviewedArtifactWords = {
  subject: 'Brief',
  artifact: 'Brief',
  onDisk: 'A Brief',
  acceptVerb: 'brief',
  namespaceTail: ' — and the product ships no Brief: a Brief is always the consumer’s own',
  driftTail: ', and a Brief is what a delegated worker is told',
};

/**
 * The identity a reviewed artifact is accepted under. A **version** is accepted,
 * never an artifact, which is why the key carries both and why the accepted map
 * only ever grows.
 */
export function reviewedArtifactKey(id: string, version: string): string {
  return `${id}@${version}`;
}

/**
 * The reserved-namespace rule, applied at acceptance and again at load.
 *
 * It is one rule at one layer for both artifacts. Until `C12` a Procedure was
 * refused inside the application command and a Brief only inside the CLI, so the
 * Brief command would record an acceptance its own loader refuses by name
 * (ADR-0051 D-A).
 */
export function assertProjectNamespace(words: ReviewedArtifactWords, id: string): void {
  if (id.startsWith(PROJECT_NAMESPACE)) return;
  throw new UsageError(
    `A project ${words.subject} id must begin with "${PROJECT_NAMESPACE}", and ${id} does not. ` +
      `The "official." namespace belongs to the product and is reserved${words.namespaceTail}.`,
  );
}

/** One acceptance record, as far as loading is concerned. */
export interface ReviewedAcceptance {
  readonly digest: string;
  readonly acceptedAt: string;
}

/**
 * The acceptance command's idempotence: this exact version, with these exact
 * bytes, was already accepted, so the Decision that accepted it is the answer.
 *
 * `null` means there is nothing to report and the command proceeds. A record
 * citing a Decision the ledger does not contain is a torn ledger rather than a
 * re-acceptance, and it refuses by name instead of minting a second Decision
 * over the first one's record.
 */
export function priorAcceptance(input: {
  readonly key: string;
  readonly existing: (ReviewedAcceptance & { readonly decisionId: string }) | undefined;
  readonly digest: string;
  readonly decisions: ReadonlyMap<string, Decision>;
}): Decision | null {
  const { key, existing, digest, decisions } = input;
  if (!existing || existing.digest !== digest) return null;
  const decision = decisions.get(existing.decisionId);
  if (!decision) {
    throw new UsageError(
      `${key} cites Decision ${existing.decisionId}, which the ledger does not contain.`,
    );
  }
  return decision;
}

/**
 * The loader's two refusals: never accepted, and accepted but since changed.
 *
 * Neither can be worked around by editing the file, because editing the file is
 * itself one of them.
 */
export function assertReviewedArtifactLoads(input: {
  readonly words: ReviewedArtifactWords;
  readonly key: string;
  readonly location: string;
  readonly accepted: ReviewedAcceptance | undefined;
  readonly digest: string;
}): void {
  const { words, key, location, accepted, digest } = input;
  if (!accepted) {
    throw new UsageError(
      `${key} has not been accepted, so it does not load. ${words.onDisk} has no authority by ` +
        'presence — a file arriving is like a Signal arriving. Review it, then record the ' +
        `Decision:\n  continuity ${words.acceptVerb} accept ${location} --reason ` +
        'reviewed-and-accepted',
    );
  }
  if (accepted.digest === digest) return;
  throw new UsageError(
    `${key} has changed since it was accepted on ${accepted.acceptedAt}, so it does not load. ` +
      `What was reviewed is what runs${words.driftTail}. Restore the accepted bytes, or publish ` +
      `the change as a new version and accept that: a changed ${words.artifact} is a new ` +
      'version, never a rewrite.',
  );
}
