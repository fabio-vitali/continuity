import type {
  CheckDefinition,
  CheckDefinitionJson,
  ModelCatalog,
  ModelCatalogJson,
  ProcedureDefinition,
  ProcedureDefinitionJson,
} from '@continuity/contracts/runtime';
import { assertRecord, canonicalJson, toDomain } from '@continuity/contracts/runtime';
import { UsageError, type DefinitionSourcePort, type ResolvedDefinition } from '@continuity/core';

import modelCatalog from '../models/model-catalog.1.2.0.json' with { type: 'json' };
import changeMatchesDeclaredScopeCheck from '../procedures/official/change-matches-declared-scope.1.0.0.check.json' with { type: 'json' };
import citationsAreGroundedCheck from '../procedures/official/citations-are-grounded.1.0.0.check.json' with { type: 'json' };
import declaredCommandSucceedsCheck from '../procedures/official/declared-command-succeeds.1.0.0.check.json' with { type: 'json' };
import declaredTestPassesCheck from '../procedures/official/declared-test-passes.1.0.0.check.json' with { type: 'json' };
import nameVerifyingTestsProcedure from '../procedures/official/name-verifying-tests.1.0.0.procedure.json' with { type: 'json' };
import nameVerifyingTestsExternalProcedure from '../procedures/official/name-verifying-tests.1.1.0.procedure.json' with { type: 'json' };
import verifyDeclaredTestProcedure from '../procedures/official/verify-declared-test.1.0.0.procedure.json' with { type: 'json' };

/**
 * The product-owned definitions. They ship as versioned JSON under
 * `procedures/official/` and `models/`, and are imported rather than read from
 * disk, so the published single-file bundle carries them and nothing depends on
 * a path that only exists inside this repository.
 *
 * Every definition is schema-validated at load, and its digest is taken over a
 * canonical serialization so that formatting cannot change a Run's recorded
 * identity.
 */

function digestOf(document: unknown, hash: (input: string) => string): string {
  return hash(canonicalJson(document));
}

export interface OfficialDefinitionSourceOptions {
  readonly sha256: (input: string) => string;
}

/**
 * A Procedure names a model and an effort in its own definition, so both are
 * resolved when the definitions load rather than when a Run reaches the step: a
 * Procedure naming a model this build does not ship is a defect in the
 * definition, not a Run outcome a user should discover halfway through. The
 * advisory `requested` selection is held to the same rule: advisory means the
 * answering agent may ignore it, never that a definition may name what this
 * build does not ship.
 */
export function assertModelsAreCatalogued(
  procedure: ProcedureDefinition,
  catalog: ModelCatalog,
): void {
  for (const step of procedure.steps) {
    if (step.executor !== 'inference' && step.executor !== 'agent') continue;
    const selections = [
      { field: 'model', selection: step.model },
      ...(step.requested ? [{ field: 'requested', selection: step.requested }] : []),
    ];
    for (const { field, selection } of selections) {
      const model = catalog.models.find((entry) => entry.id === selection.catalogId);
      if (!model) {
        throw new UsageError(
          `Procedure ${procedure.procedureId}@${procedure.version} step "${step.stepId}" names ` +
            `${field === 'requested' ? 'advisory ' : ''}model ${selection.catalogId}, which this ` +
            `version's Model Catalog does not list. ` +
            `Available: ${catalog.models.map((entry) => entry.id).join(', ')}.`,
        );
      }
      if (!model.supportedEfforts.includes(selection.effort)) {
        throw new UsageError(
          `Procedure ${procedure.procedureId}@${procedure.version} step "${step.stepId}" asks ` +
            `${model.id} for "${selection.effort}" effort, which the catalog does not list for ` +
            `it. Supported: ${model.supportedEfforts.join(', ')}.`,
        );
      }
    }
  }
}

export class OfficialDefinitionSource implements DefinitionSourcePort {
  readonly #procedures: Map<string, ResolvedDefinition<ProcedureDefinition>>;
  readonly #checks: Map<string, ResolvedDefinition<CheckDefinition>>;
  readonly #catalog: ResolvedDefinition<ModelCatalog>;

  constructor(options: OfficialDefinitionSourceOptions) {
    const procedureRecords = [
      verifyDeclaredTestProcedure,
      nameVerifyingTestsProcedure,
      nameVerifyingTestsExternalProcedure,
    ].map((document) =>
      assertRecord<ProcedureDefinitionJson>('procedure-definition.schema.json', document),
    );
    const checkRecords = [
      declaredTestPassesCheck,
      declaredCommandSucceedsCheck,
      citationsAreGroundedCheck,
      changeMatchesDeclaredScopeCheck,
    ].map((document) =>
      assertRecord<CheckDefinitionJson>('check-definition.schema.json', document),
    );
    const catalogRecord = assertRecord<ModelCatalogJson>('model-catalog.schema.json', modelCatalog);

    this.#catalog = {
      definition: toDomain<ModelCatalog>(catalogRecord),
      digest: digestOf(catalogRecord, options.sha256),
    };

    this.#procedures = new Map(
      procedureRecords.map((record) => {
        const procedure = toDomain<ProcedureDefinition>(record);
        return [
          `${procedure.procedureId}@${procedure.version}`,
          { definition: procedure, digest: digestOf(record, options.sha256) },
        ];
      }),
    );
    this.#checks = new Map(
      checkRecords.map((record) => {
        const check = toDomain<CheckDefinition>(record);
        return [
          `${check.checkId}@${check.version}`,
          { definition: check, digest: digestOf(record, options.sha256) },
        ];
      }),
    );

    for (const resolved of this.#procedures.values()) {
      assertModelsAreCatalogued(resolved.definition, this.#catalog.definition);
    }
  }

  async loadProcedure(
    id: string,
    version: string,
  ): Promise<ResolvedDefinition<ProcedureDefinition>> {
    const found = this.#procedures.get(`${id}@${version}`);
    if (!found) {
      throw new UsageError(
        `Unknown Procedure: ${id}@${version}. Available: ${[...this.#procedures.keys()].join(', ')}.`,
      );
    }
    return found;
  }

  async loadCheck(id: string, version: string): Promise<ResolvedDefinition<CheckDefinition>> {
    const found = this.#checks.get(`${id}@${version}`);
    if (!found) {
      throw new UsageError(
        `Unknown Check: ${id}@${version}. Available: ${[...this.#checks.keys()].join(', ')}.`,
      );
    }
    return found;
  }

  async loadModelCatalog(): Promise<ResolvedDefinition<ModelCatalog>> {
    return this.#catalog;
  }

  /** Every definition this version ships, for `--help` and for the consumer test. */
  catalogue(): { procedures: string[]; checks: string[]; models: string[] } {
    return {
      procedures: [...this.#procedures.keys()],
      checks: [...this.#checks.keys()],
      models: this.#catalog.definition.models.map((model) => model.id),
    };
  }
}
