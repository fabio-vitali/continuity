# Contracts

This package owns the public data contracts. It has two entry points that must not be confused.

| Entry point                     | What it is                                                                                                                                    |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `@continuity/contracts`         | The **Studio entry point**, and it exports **types only**. They erase at compile time, so the browser bundle carries no byte of this package. |
| `@continuity/contracts/runtime` | The **canonical** runtime contracts: schemas, generated types, Ajv validators, the case-conversion boundary, and semconv.                     |

The Stage 0 fixture model that `@continuity/contracts` used to export was
**retired in increment 23** (ADR-0031 D-I): it was a hand-authored scenario
library that simulated transitions the runtime cannot produce, it was imported by
nothing but `apps/studio`, and `apps/studio` now renders this project's real
records.

## JSON Schema is the source of truth

Every persisted or exchanged record has a canonical JSON Schema (Draft 2020-12) under `schemas/`,
with `$id` `https://continuity.local/schemas/<name>.schema.json` and `additionalProperties: false`.
Cross-schema references are relative (`"$ref": "./decision.schema.json"`) so that they resolve
identically against the filesystem and against the registered `$id` base.

TypeScript types are **generated** from those schemas into `src/runtime/generated/records.ts`.
Hand-writing a type for a persisted record is a defect. `schemas/` ships with the published package
as the public contract, while `src/runtime/generated/schemas.ts` inlines the same documents so the
published single-file bundle validates without filesystem access.

```
pnpm contracts:generate   # rewrite the generated files
pnpm contracts:check      # fail when they have drifted (part of pnpm verify)
```

## Field naming

Persisted and exchanged JSON is `snake_case`; in-memory TypeScript is camelCase.
`case-conversion.ts` is the only mapping between the two, at both the type level (`Camelize<T>`) and
the value level (`toDomain` / `toRecord`). Two rules keep that mapping total:

- every canonical property name is strictly lower `snake_case`, asserted by a contract test;
- `params` and `params_schema` carry opaque JSON, so their **own** keys pass through verbatim.

## Versioning

Every schema carries an explicit `schema_version` in its instances. Adding an optional field is
additive. Changing a field, removing one, or dropping a required constraint needs a version bump and
a migration note in ADR-0009. The first such note is `run-explanation` `0.1.0` → `0.2.0`, which made
`feedback_safety` optional so that a runtime with no FeedbackGuard omits it rather than reporting
limits nothing enforces.

## Validation

Ajv validates every Signal envelope at ingress, every event before it is appended, every
Procedure/Check definition at load, and the Project Profile on read and on write. A violation at
ingress is a usage error; a violation before an append is a fail-closed transition error.

## Semantic convention

`continuity.semconv/0.4.0` is a typed allowlist derived from the table in
`docs/architecture/target-architecture.md`. The version is declared once, in `SEMCONV_VERSION`, and
a self-host assertion fails any document that states a different one.
`continuityAttributes()` throws on a non-allowlisted key, on an out-of-enum value, and on any
attempt to use an identifier as a metric dimension. A contract test compares the allowlist against
the document itself. Actual token usage of a live model invocation is carried under OpenTelemetry's
own `gen_ai.usage.*` names — Continuity creates no aliases for attributes OpenTelemetry already
describes.

## What the Studio entry point exports

`@continuity/contracts` carries the Studio snapshot **types**, and nothing else. That is what makes
the browser bundle unable to become a client of anything, and it is why the wording rules a test
asserts over rendered output are not themselves shipped inside the thing being asserted — a page
that carried the forbidden-claim vocabulary would match it.
