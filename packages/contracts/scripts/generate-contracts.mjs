#!/usr/bin/env node
// Generates the committed artefacts derived from the canonical JSON Schemas:
//
//   src/runtime/generated/schemas.ts   the schema documents, inlined so the
//                                      published single-file bundle needs no
//                                      filesystem access to validate;
//   src/runtime/generated/records.ts   TypeScript types for every persisted
//                                      record.
//
// JSON Schema is the source of truth. Run with `--check` to fail when the
// committed output has drifted from the schemas.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { compile } from 'json-schema-to-typescript';
import prettier from 'prettier';

const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const schemasDir = join(packageRoot, 'schemas');
const generatedDir = join(packageRoot, 'src', 'runtime', 'generated');

const BANNER = [
  '// GENERATED FILE — do not edit by hand.',
  '// Source of truth: packages/contracts/schemas/*.schema.json',
  '// Regenerate with `pnpm contracts:generate`; `pnpm contracts:check` fails on drift.',
].join('\n');

/** Schemas that describe a persisted or exchanged record and get a generated type. */
const RECORD_SCHEMAS = [
  'event-envelope',
  'case',
  'case-proposal',
  'run',
  'decision',
  'signal-record',
  'project-profile',
  'profile-proposal',
  'profile-diff',
  'project-fact',
  'command-spec',
  'check-result',
  'check-definition',
  'evidence-reference',
  'procedure-definition',
  'agent-answer',
  'composed-context',
  'step-execution',
  'model-catalog',
  'recorded-answers',
  // Not persisted — derived at read time and exchanged (ADR-0050). It is here
  // for the same reason every other entry is: JSON Schema is the source of
  // truth, and a hand-written parallel type is what drifts from it.
  'run-explanation',
  'run-explanation-through-0-2',
  // The two inspection documents, born versioned at 0.1.0 (ADR-0055 D-B).
  // Derived at read time exactly as the run explanation is; neither is ever
  // decoded back, so neither has a `-through-` companion.
  'signal-inspection',
  'case-inspection',
];

const typeNameOf = (slug) =>
  slug
    .split('-')
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join('');

function readSchemas() {
  const names = readdirSync(schemasDir)
    .filter((name) => name.endsWith('.schema.json'))
    .sort();
  return names.map((name) => [name, JSON.parse(readFileSync(join(schemasDir, name), 'utf8'))]);
}

async function format(source, parser) {
  const config = await prettier.resolveConfig(join(packageRoot, 'src', 'index.ts'));
  return prettier.format(source, { ...config, parser });
}

async function buildSchemasModule(schemas) {
  const entries = schemas
    .map(([name, document]) => `  ${JSON.stringify(name)}: ${JSON.stringify(document)},`)
    .join('\n');
  const source = `${BANNER}

/** A canonical Continuity JSON Schema document, Draft 2020-12. */
export type JsonSchemaDocument = Readonly<Record<string, unknown>>;

/**
 * Every canonical schema, keyed by file name and inlined so that validation
 * works identically in the workspace and inside the published single-file
 * bundle. The \`schemas/\` directory ships with the package as the public
 * contract; this module is what the runtime actually loads.
 */
export const canonicalSchemas: Readonly<Record<string, JsonSchemaDocument>> = {
${entries}
};

/** File names of the canonical schemas, sorted. */
export const canonicalSchemaNames: readonly string[] = Object.keys(canonicalSchemas);
`;
  return format(source, 'typescript');
}

async function buildRecordsModule(schemas) {
  const byName = new Map(schemas);
  const bundle = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'ContinuityRecordBundle',
    type: 'object',
    additionalProperties: false,
    required: RECORD_SCHEMAS.map(typeNameOf),
    properties: Object.fromEntries(
      RECORD_SCHEMAS.map((slug) => {
        const file = `${slug}.schema.json`;
        if (!byName.has(file)) throw new Error(`Missing canonical schema: ${file}`);
        return [typeNameOf(slug), { $ref: `./${file}` }];
      }),
    ),
  };

  const compiled = await compile(bundle, 'ContinuityRecordBundle', {
    cwd: `${schemasDir}/`,
    bannerComment: '',
    additionalProperties: false,
    declareExternallyReferenced: true,
    enableConstEnums: false,
    format: false,
    unknownAny: true,
  });

  const source = `${BANNER}
/* eslint-disable @typescript-eslint/no-empty-object-type */

${compiled.trim()}
`;
  return format(source, 'typescript');
}

async function main() {
  const check = process.argv.includes('--check');
  const schemas = readSchemas();
  const outputs = {
    'schemas.ts': await buildSchemasModule(schemas),
    'records.ts': await buildRecordsModule(schemas),
  };

  if (check) {
    const drifted = [];
    for (const [name, content] of Object.entries(outputs)) {
      let current = null;
      try {
        current = readFileSync(join(generatedDir, name), 'utf8');
      } catch {
        drifted.push(`${name} (missing)`);
        continue;
      }
      if (current !== content) drifted.push(name);
    }
    if (drifted.length > 0) {
      console.error(
        `Generated contracts are out of sync with the canonical schemas: ${drifted.join(', ')}.\n` +
          'Run `pnpm contracts:generate` and commit the result.',
      );
      process.exit(1);
    }
    console.log(`contracts:check — ${schemas.length} schemas, generated types in sync`);
    return;
  }

  mkdirSync(generatedDir, { recursive: true });
  for (const [name, content] of Object.entries(outputs)) {
    writeFileSync(join(generatedDir, name), content);
  }
  console.log(
    `contracts:generate — ${schemas.length} schemas, ${Object.keys(outputs).length} files`,
  );
}

await main();
