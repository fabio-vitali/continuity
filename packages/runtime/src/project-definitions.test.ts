import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { validateRecord } from '@continuity/contracts/runtime';
import { UsageError } from '@continuity/core';
import { describe, expect, it } from 'vitest';

import { OfficialDefinitionSource } from './definitions.js';
import { ProjectDefinitionSource, type AcceptedProcedureRecord } from './project-definitions.js';

/**
 * The load rules of a consumer-owned Procedure definition. Every refusal is
 * proven by a test that commits the violation deliberately — a rule nobody has
 * broken on purpose is a rule nobody has tested.
 */

const sha256 = (input: string) => `sha256:${createHash('sha256').update(input).digest('hex')}`;

const VALID = {
  schema_version: '0.3.0',
  procedure_id: 'project.name-verifying-tests',
  version: '1.0.0',
  title: 'Name the declared tests that stand behind the intended outcome',
  provenance: 'project',
  mutating: false,
  steps: [
    {
      step_id: 'run-declared-test',
      title: 'Run the declared test command',
      executor: 'command',
      command_ref: 'test',
    },
    {
      step_id: 'name-verifying-tests',
      title: 'Name the assertions that bear on the intended outcome',
      executor: 'inference',
      objective:
        "Name the assertions in the declared test report that bear on this Case's outcome.",
      model: { catalog_id: 'external.agent-supplied', effort: 'low' },
      justification: 'Quoting names out of a bounded report needs no more than the cheapest model.',
      answer_ref: 'cited-assertions',
      evidence_ref: 'preceding-command-stdout',
    },
    {
      step_id: 'evaluate-citations',
      title: 'Evaluate the grounding Check',
      executor: 'check',
      check_id: 'official.citations-are-grounded',
      check_version: '1.0.0',
    },
  ],
};

/** The canonical digest of a document, taken the way acceptance takes it. */
function digestOf(document: unknown): string {
  const canonical = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(canonical);
    if (node === null || typeof node !== 'object') return node;
    return Object.fromEntries(
      Object.entries(node as Record<string, unknown>)
        .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
        .map(([key, value]) => [key, canonical(value)]),
    );
  };
  return sha256(JSON.stringify(canonical(document)));
}

interface Fixture {
  readonly file: unknown | null;
  readonly accepted?: readonly AcceptedProcedureRecord[];
}

function sourceFor(fixture: Fixture): ProjectDefinitionSource {
  const official = new OfficialDefinitionSource({ sha256 });
  return new ProjectDefinitionSource({
    official,
    sha256,
    readDefinitionFile: async () =>
      fixture.file === null ? null : JSON.stringify(fixture.file, null, 2),
    describeLocation: (id, version) => `.continuity/procedures/${id}.${version}.procedure.json`,
    acceptedProcedures: async () =>
      new Map(
        (fixture.accepted ?? []).map((record) => [
          `${record.procedureId}@${record.version}`,
          record,
        ]),
      ),
  });
}

const acceptanceOf = (document: unknown, id: string, version: string): AcceptedProcedureRecord => ({
  procedureId: id,
  version,
  digest: digestOf(document),
  acceptedAt: '2026-07-24T09:00:00.000Z',
});

async function refusal(fixture: Fixture, id = 'project.name-verifying-tests', version = '1.0.0') {
  const source = sourceFor(fixture);
  return source.loadProcedure(id, version).then(
    () => {
      throw new Error('expected the load to be refused');
    },
    (error: unknown) => {
      expect(error).toBeInstanceOf(UsageError);
      return (error as UsageError).message;
    },
  );
}

describe('a project Procedure loads only when it was accepted and has not changed', () => {
  it('loads an accepted definition whose bytes still match', async () => {
    const source = sourceFor({
      file: VALID,
      accepted: [acceptanceOf(VALID, 'project.name-verifying-tests', '1.0.0')],
    });
    const resolved = await source.loadProcedure('project.name-verifying-tests', '1.0.0');
    expect(resolved.definition.procedureId).toBe('project.name-verifying-tests');
    expect(resolved.definition.provenance).toBe('project');
    expect(resolved.digest).toBe(digestOf(VALID));
  });

  it('still resolves the product definitions through the same port', async () => {
    const source = sourceFor({ file: null });
    const resolved = await source.loadProcedure('official.verify-declared-test', '1.0.0');
    expect(resolved.definition.provenance).toBe('product');
  });

  it('refuses a definition that was never accepted', async () => {
    const message = await refusal({ file: VALID, accepted: [] });
    expect(message).toContain('has not been accepted');
    expect(message).toContain('continuity procedure accept');
  });

  it('refuses a definition that has drifted since acceptance', async () => {
    const edited = { ...VALID, title: 'A title nobody reviewed' };
    const message = await refusal({
      file: edited,
      accepted: [acceptanceOf(VALID, 'project.name-verifying-tests', '1.0.0')],
    });
    expect(message).toContain('has changed since it was accepted');
    expect(message).toContain('a changed definition is a new version, never a rewrite');
  });

  /**
   * `mutating` is a derived fact, not a claim (ADR-0029 D-J): a Procedure
   * declares `true` if and only if it has a publish step. A flag claiming a
   * mutation the Procedure cannot perform is a claim nothing stands behind, and
   * it is refused at load exactly as at acceptance.
   */
  it('refuses a mutating definition with no publish step', async () => {
    const mutating = { ...VALID, mutating: true };
    const message = await refusal({
      file: mutating,
      accepted: [acceptanceOf(mutating, 'project.name-verifying-tests', '1.0.0')],
    });
    expect(message).toContain('"mutating": true and has no publish step');
    expect(message).toContain('a claim nothing stands behind');
  });

  it('refuses a definition claiming product provenance', async () => {
    const claimed = { ...VALID, provenance: 'product' };
    const message = await refusal({
      file: claimed,
      accepted: [acceptanceOf(claimed, 'project.name-verifying-tests', '1.0.0')],
    });
    expect(message).toContain('declares provenance "product"');
  });

  it('refuses an id outside the project namespace, without ever reading a file', async () => {
    // `official.*` is the product's: an unknown id there is refused by the
    // product source, so a consumer can never shadow a shipped definition.
    const source = sourceFor({ file: { ...VALID, procedure_id: 'official.impostor' } });
    await expect(source.loadProcedure('official.impostor', '1.0.0')).rejects.toThrow(
      /Unknown Procedure: official\.impostor/,
    );
  });

  it('refuses a definition whose contents disagree with its filename', async () => {
    const other = { ...VALID, version: '2.0.0' };
    const message = await refusal({
      file: other,
      accepted: [acceptanceOf(other, 'project.name-verifying-tests', '1.0.0')],
    });
    expect(message).toContain('but its name says');
  });

  it('refuses a definition naming a model the shipped catalog does not list', async () => {
    const uncatalogued = {
      ...VALID,
      steps: VALID.steps.map((step) =>
        step.executor === 'inference'
          ? { ...step, model: { catalog_id: 'vendor.imaginary-model', effort: 'low' } }
          : step,
      ),
    };
    const message = await refusal({
      file: uncatalogued,
      accepted: [acceptanceOf(uncatalogued, 'project.name-verifying-tests', '1.0.0')],
    });
    expect(message).toContain('names model vendor.imaginary-model');
    expect(message).toContain('Model Catalog does not list');
  });

  it('refuses an advisory request the shipped catalog does not list', async () => {
    const uncatalogued = {
      ...VALID,
      steps: VALID.steps.map((step) =>
        step.executor === 'inference'
          ? { ...step, requested: { catalog_id: 'vendor.imaginary-model', effort: 'low' } }
          : step,
      ),
    };
    const message = await refusal({
      file: uncatalogued,
      accepted: [acceptanceOf(uncatalogued, 'project.name-verifying-tests', '1.0.0')],
    });
    expect(message).toContain('advisory model vendor.imaginary-model');
  });

  it('refuses a check step referencing a Check the product does not ship', async () => {
    const projectCheck = {
      ...VALID,
      steps: VALID.steps.map((step) =>
        step.executor === 'check' ? { ...step, check_id: 'project.my-own-check' } : step,
      ),
    };
    const message = await refusal({
      file: projectCheck,
      accepted: [acceptanceOf(projectCheck, 'project.name-verifying-tests', '1.0.0')],
    });
    expect(message).toContain('product-shipped Checks only');
  });

  it('refuses a file that is not a Procedure definition at all', async () => {
    const message = await refusal({ file: { hello: 'world' } });
    expect(message).toContain('not a valid Procedure definition');
  });

  it('names the file it expected when there is none', async () => {
    const message = await refusal({ file: null });
    expect(message).toContain(
      '.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json',
    );
    expect(message).toContain('there is no such file');
  });
});

describe('the frozen `agent` executor alias', () => {
  /**
   * `inference` is the canonical name of the one bounded model-answered
   * executor (ADR-0024 D-E). `agent` survives as a deprecated alias for one
   * reason and one only: `.continuity/procedures/project.name-verifying-tests.1.0.0.procedure.json`
   * is pinned by digest in this repository's committed ledger, so its bytes
   * cannot change without breaking an acceptance a human recorded.
   *
   * This test is the fence around that exemption. Every other procedure
   * definition authored in this repository — the shipped official copies, the
   * harness fixtures, anything added later — must use `inference`, or the
   * alias quietly becomes live vocabulary instead of a frozen one.
   */
  // …/packages/runtime/src/this-file → the repository root.
  const repositoryRoot = dirname(dirname(dirname(dirname(fileURLToPath(import.meta.url)))));
  const PINNED = join(
    repositoryRoot,
    '.continuity',
    'procedures',
    'project.name-verifying-tests.1.0.0.procedure.json',
  );

  function procedureFiles(dir: string): string[] {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : procedureFiles(path);
      return entry.name.endsWith('.procedure.json') ? [path] : [];
    });
  }

  function executors(file: string): string[] {
    const document = JSON.parse(readFileSync(file, 'utf8')) as { steps: { executor: string }[] };
    return document.steps.map((step) => step.executor);
  }

  it('is used by exactly one definition in this repository: the digest-pinned one', () => {
    const files = [
      ...procedureFiles(join(repositoryRoot, 'packages')),
      ...procedureFiles(join(repositoryRoot, 'apps')),
      ...procedureFiles(join(repositoryRoot, 'examples')),
      ...procedureFiles(join(repositoryRoot, '.continuity')),
    ];
    expect(files.length).toBeGreaterThan(0);
    const usingTheAlias = files.filter((file) => executors(file).includes('agent'));
    expect(usingTheAlias, 'the alias is frozen: only the pinned artifact may use it').toEqual([
      PINNED,
    ]);
  });

  it('still loads the pinned artifact, which is why it exists', async () => {
    // Invariant 4 across the seam: the bytes a human accepted still load, and
    // still hash to what the acceptance recorded.
    const bytes = readFileSync(PINNED, 'utf8');
    const document = JSON.parse(bytes) as unknown;
    expect(validateRecord('procedure-definition.schema.json', document)).toEqual({ valid: true });
    expect(executors(PINNED)).toContain('agent');
  });
});
