import Ajv2020, { type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

import { canonicalSchemas, type JsonSchemaDocument } from './generated/schemas.js';

const SCHEMA_BASE = 'https://continuity.local/schemas/';

/** A schema violation. Ingress treats it as a usage error; the ledger fails closed on it. */
export class SchemaValidationError extends Error {
  readonly schema: string;
  readonly errors: readonly ErrorObject[];

  constructor(schema: string, errors: readonly ErrorObject[] | null | undefined) {
    const detail = (errors ?? [])
      .map((error) => `${error.instancePath || '/'} ${error.message ?? 'is invalid'}`)
      .join('; ');
    super(`${schema} is invalid: ${detail || 'unknown validation failure'}`);
    this.name = 'SchemaValidationError';
    this.schema = schema;
    this.errors = errors ?? [];
  }
}

function createAjv(): Ajv2020 {
  const ajv = new Ajv2020({ strict: true, allErrors: true });
  addFormats(ajv);
  for (const document of Object.values(canonicalSchemas)) {
    ajv.addSchema(document);
  }
  return ajv;
}

const ajv = createAjv();

/** Canonical schema file names that this package validates against. */
export type CanonicalSchemaName = keyof typeof canonicalSchemas & string;

function validatorFor(name: CanonicalSchemaName): ValidateFunction {
  const validate = ajv.getSchema(`${SCHEMA_BASE}${name}`);
  if (!validate) throw new Error(`Unregistered canonical schema: ${name}`);
  return validate;
}

const cache = new Map<string, ValidateFunction>();

function cachedValidator(name: CanonicalSchemaName): ValidateFunction {
  const existing = cache.get(name);
  if (existing) return existing;
  const validate = validatorFor(name);
  cache.set(name, validate);
  return validate;
}

/** Validate a `snake_case` document against a canonical schema, returning the errors. */
export function validateRecord(
  name: CanonicalSchemaName,
  value: unknown,
): { valid: true } | { valid: false; errors: readonly ErrorObject[] } {
  const validate = cachedValidator(name);
  if (validate(value)) return { valid: true };
  return { valid: false, errors: validate.errors ?? [] };
}

/** Validate a `snake_case` document, throwing {@link SchemaValidationError} on failure. */
export function assertRecord<T>(name: CanonicalSchemaName, value: unknown): T {
  const validate = cachedValidator(name);
  if (!validate(value)) throw new SchemaValidationError(name, validate.errors);
  return value as T;
}

/**
 * Validate a value against an inline schema carried by a definition — a Check's
 * declared `params_schema`. Definition-supplied schemas have no `$id` and are
 * compiled in isolation.
 */
export function assertAgainstInlineSchema<T>(
  label: string,
  schema: JsonSchemaDocument,
  value: unknown,
): T {
  const isolated = new Ajv2020({ strict: true, allErrors: true });
  addFormats(isolated);
  const validate = isolated.compile(schema);
  if (!validate(value)) throw new SchemaValidationError(label, validate.errors);
  return value as T;
}

export { canonicalSchemas, type JsonSchemaDocument };
