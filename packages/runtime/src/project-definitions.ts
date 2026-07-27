import type {
  CheckDefinition,
  ModelCatalog,
  ProcedureDefinition,
  ProcedureDefinitionJson,
} from '@continuity/contracts/runtime';
import {
  assertRecord,
  canonicalJson,
  SchemaValidationError,
  toDomain,
} from '@continuity/contracts/runtime';
import { UsageError, type DefinitionSourcePort, type ResolvedDefinition } from '@continuity/core';

import { assertModelsAreCatalogued, type OfficialDefinitionSource } from './definitions.js';

/**
 * Project-provenance Procedure definitions: the consumer's own.
 *
 * A definition file under `.continuity/procedures/` has **no authority by
 * presence**. A file arriving is like a Signal arriving, and arrival never
 * grants authority. What grants it is an explicit acceptance Decision, which
 * records the digest of the exact bytes a human reviewed; afterwards the
 * definition loads only while the file still hashes to that digest.
 *
 * Every refusal below is closed and names its exact reason. None of them can
 * be worked around by editing the file, because editing the file is itself one
 * of the refusals.
 */

/** The namespace a consumer owns. `official.*` is the product's and is reserved. */
export const PROJECT_PROCEDURE_NAMESPACE = 'project.';

/** One accepted definition, as the ledger recorded it. */
export interface AcceptedProcedureRecord {
  readonly procedureId: string;
  readonly version: string;
  readonly digest: string;
  readonly acceptedAt: string;
}

export interface ProjectDefinitionSourceOptions {
  /** The product's own definitions. Anything outside `project.` resolves there. */
  readonly official: OfficialDefinitionSource;
  readonly sha256: (input: string) => string;
  /** The file's bytes, or `null` when there is no such file. */
  readonly readDefinitionFile: (procedureId: string, version: string) => Promise<string | null>;
  /** Where that file would be, for a refusal a consumer can act on. */
  readonly describeLocation: (procedureId: string, version: string) => string;
  /** The acceptance records in the ledger, keyed `id@version`. */
  readonly acceptedProcedures: () => Promise<ReadonlyMap<string, AcceptedProcedureRecord>>;
}

/**
 * Validate a candidate project Procedure and return its canonical digest.
 *
 * This is the whole rule set, in one place, used at acceptance time (so the
 * consumer fails fast, before anything is recorded) and again at load time (so
 * a hand-edited file cannot smuggle past a record written earlier). It throws
 * a {@link UsageError} naming exactly what is wrong.
 */
export function assertAcceptableProjectProcedure(
  document: unknown,
  catalog: ModelCatalog,
  sha256: (input: string) => string,
): { readonly definition: ProcedureDefinition; readonly digest: string } {
  let record: ProcedureDefinitionJson;
  try {
    record = assertRecord<ProcedureDefinitionJson>('procedure-definition.schema.json', document);
  } catch (error) {
    if (error instanceof SchemaValidationError) {
      throw new UsageError(
        `That file is not a valid Procedure definition, so it was refused. ${error.message}`,
      );
    }
    throw error;
  }
  const definition = toDomain<ProcedureDefinition>(record);

  // The product namespace is reserved by construction rather than by lookup:
  // a project id can never collide with a shipped one, whatever ships later.
  if (!definition.procedureId.startsWith(PROJECT_PROCEDURE_NAMESPACE)) {
    throw new UsageError(
      `A project Procedure id must begin with "${PROJECT_PROCEDURE_NAMESPACE}", and ` +
        `${definition.procedureId} does not. The "official." namespace belongs to the product ` +
        'and is reserved.',
    );
  }
  if (definition.provenance !== 'project') {
    throw new UsageError(
      `${definition.procedureId}@${definition.version} declares provenance ` +
        `"${definition.provenance}". A consumer may publish project-provenance definitions only; ` +
        'product definitions ship with the build.',
    );
  }
  // No mutation-approval gate exists in this version, so invariant 4 is held
  // structurally: a mutating Procedure has nowhere to be confirmed, and is
  // therefore refused rather than gated.
  if (definition.mutating) {
    throw new UsageError(
      `${definition.procedureId}@${definition.version} declares "mutating": true. A mutating Run ` +
        'requires human confirmation, and no mutation-approval gate exists in this version, so ' +
        'mutating Procedures are refused rather than silently treated as safe.',
    );
  }
  // A check step may reference product-shipped Checks only. Project-provenance
  // Check definitions stay shut: evaluator code is product-owned, so a project
  // Check could only rebind an existing evaluator — surface without power.
  for (const step of definition.steps) {
    if (step.executor !== 'check') continue;
    if (!step.checkId.startsWith('official.')) {
      throw new UsageError(
        `${definition.procedureId}@${definition.version} step "${step.stepId}" references Check ` +
          `${step.checkId}, which is not product-shipped. A project Procedure may reference ` +
          'product-shipped Checks only; project-provenance Check definitions do not exist in ' +
          'this version.',
      );
    }
  }
  // The same load-time rule the product's own definitions obey, applied here
  // at acceptance so a consumer learns now rather than mid-Run.
  assertModelsAreCatalogued(definition, catalog);

  return { definition, digest: sha256(canonicalJson(record)) };
}

/**
 * The one `DefinitionSourcePort` the composition root installs. Product and
 * project definitions resolve through it, so `run start`, `inference brief`, and
 * `agent submit` work with a project Procedure through no code path of their
 * own.
 */
export class ProjectDefinitionSource implements DefinitionSourcePort {
  readonly #options: ProjectDefinitionSourceOptions;

  constructor(options: ProjectDefinitionSourceOptions) {
    this.#options = options;
  }

  async loadProcedure(
    id: string,
    version: string,
  ): Promise<ResolvedDefinition<ProcedureDefinition>> {
    if (!id.startsWith(PROJECT_PROCEDURE_NAMESPACE)) {
      return this.#options.official.loadProcedure(id, version);
    }

    const location = this.#options.describeLocation(id, version);
    const raw = await this.#options.readDefinitionFile(id, version);
    if (raw === null) {
      throw new UsageError(
        `Unknown Procedure: ${id}@${version}. A project Procedure of that id and version would ` +
          `be the file ${location}, and there is no such file.`,
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      throw new UsageError(
        `The project Procedure definition ${location} is not valid JSON. ` +
          `${(error as Error).message}`,
      );
    }

    const catalog = (await this.#options.official.loadModelCatalog()).definition;
    const { definition, digest } = assertAcceptableProjectProcedure(
      parsed,
      catalog,
      this.#options.sha256,
    );

    // The file names itself. A definition whose contents disagree with its
    // filename would let one accepted digest stand behind another definition.
    if (definition.procedureId !== id || definition.version !== version) {
      throw new UsageError(
        `${location} declares ${definition.procedureId}@${definition.version}, but its name says ` +
          `${id}@${version}. A definition file is named after the definition it contains.`,
      );
    }

    const accepted = (await this.#options.acceptedProcedures()).get(`${id}@${version}`);
    if (!accepted) {
      throw new UsageError(
        `${id}@${version} has not been accepted, so it does not load. A definition file has no ` +
          'authority by presence — a file arriving is like a Signal arriving. Review it, then ' +
          `record the Decision:\n  continuity procedure accept ${location} --reason ` +
          'reviewed-and-accepted',
      );
    }
    if (accepted.digest !== digest) {
      throw new UsageError(
        `${id}@${version} has changed since it was accepted on ${accepted.acceptedAt}, so it ` +
          'does not load. What was reviewed is what runs. Restore the accepted bytes, or publish ' +
          'the change as a new version and accept that: a changed definition is a new version, ' +
          'never a rewrite.',
      );
    }

    return { definition, digest };
  }

  loadCheck(id: string, version: string): Promise<ResolvedDefinition<CheckDefinition>> {
    return this.#options.official.loadCheck(id, version);
  }

  loadModelCatalog(): Promise<ResolvedDefinition<ModelCatalog>> {
    return this.#options.official.loadModelCatalog();
  }

  /** Every definition this version ships. Project definitions are the consumer's. */
  catalogue(): { procedures: string[]; checks: string[]; models: string[] } {
    return this.#options.official.catalogue();
  }
}
