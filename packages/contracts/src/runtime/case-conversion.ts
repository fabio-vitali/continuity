/**
 * Persisted and exchanged JSON is `snake_case`; in-memory TypeScript is
 * camelCase. This module is the single mapping between the two, at both the
 * type level and the value level, so that no second JSON style can appear and
 * no hand-written parallel type can drift from the schemas.
 */

/** Keys whose value is opaque JSON: its own keys are carried through verbatim. */
const OPAQUE_KEYS = new Set(['params', 'params_schema', 'paramsSchema']);

/** The type-level counterpart of {@link OPAQUE_KEYS}. */
type OpaqueKey = 'params' | 'params_schema' | 'paramsSchema';

export type SnakeToCamel<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? Tail extends Capitalize<Tail>
    ? S
    : `${Head}${Capitalize<SnakeToCamel<Tail>>}`
  : S;

/**
 * The in-memory shape of a persisted record: identical structure, camelCase
 * keys, and `minItems` tuples relaxed back to arrays. Derived from the
 * generated record types so it cannot drift from the canonical schemas.
 */
export type Camelize<T> = T extends readonly (infer Item)[]
  ? Camelize<Item>[]
  : T extends object
    ? { [K in keyof T as SnakeToCamel<K & string>]: K extends OpaqueKey ? T[K] : Camelize<T[K]> }
    : T;

const snakeToCamel = (key: string): string =>
  key.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());

const camelToSnake = (key: string): string => key.replace(/[A-Z]/g, (ch) => `_${ch.toLowerCase()}`);

function convert(value: unknown, transformKey: (key: string) => string): unknown {
  if (Array.isArray(value)) return value.map((item) => convert(item, transformKey));
  if (value === null || typeof value !== 'object') return value;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const nextKey = transformKey(key);
    result[nextKey] = OPAQUE_KEYS.has(key) ? item : convert(item, transformKey);
  }
  return result;
}

/** Convert a persisted `snake_case` document into its in-memory camelCase shape. */
export function toDomain<T>(record: unknown): T {
  return convert(record, snakeToCamel) as T;
}

/** Convert an in-memory camelCase value into its persisted `snake_case` shape. */
export function toRecord<T>(domain: unknown): T {
  return convert(domain, camelToSnake) as T;
}
