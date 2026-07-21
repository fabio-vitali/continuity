import type {
  CheckDefinition,
  CheckDefinitionJson,
  ProcedureDefinition,
  ProcedureDefinitionJson,
} from '@continuity/contracts/runtime';
import { assertRecord, canonicalJson, toDomain } from '@continuity/contracts/runtime';
import { UsageError, type DefinitionSourcePort, type ResolvedDefinition } from '@continuity/core';

import declaredTestPassesCheck from '../procedures/official/declared-test-passes.1.0.0.check.json' with { type: 'json' };
import verifyDeclaredTestProcedure from '../procedures/official/verify-declared-test.1.0.0.procedure.json' with { type: 'json' };

/**
 * The product-owned definitions. They ship as versioned JSON under
 * `procedures/official/` and are imported rather than read from disk, so the
 * published single-file bundle carries them and nothing depends on a path that
 * only exists inside this repository.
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

export class OfficialDefinitionSource implements DefinitionSourcePort {
  readonly #procedures: Map<string, ResolvedDefinition<ProcedureDefinition>>;
  readonly #checks: Map<string, ResolvedDefinition<CheckDefinition>>;

  constructor(options: OfficialDefinitionSourceOptions) {
    const procedureRecord = assertRecord<ProcedureDefinitionJson>(
      'procedure-definition.schema.json',
      verifyDeclaredTestProcedure,
    );
    const checkRecord = assertRecord<CheckDefinitionJson>(
      'check-definition.schema.json',
      declaredTestPassesCheck,
    );

    const procedure = toDomain<ProcedureDefinition>(procedureRecord);
    const check = toDomain<CheckDefinition>(checkRecord);

    this.#procedures = new Map([
      [
        `${procedure.procedureId}@${procedure.version}`,
        { definition: procedure, digest: digestOf(procedureRecord, options.sha256) },
      ],
    ]);
    this.#checks = new Map([
      [
        `${check.checkId}@${check.version}`,
        { definition: check, digest: digestOf(checkRecord, options.sha256) },
      ],
    ]);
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

  /** Every definition this version ships, for `--help` and for the consumer test. */
  catalogue(): { procedures: string[]; checks: string[] } {
    return { procedures: [...this.#procedures.keys()], checks: [...this.#checks.keys()] };
  }
}
