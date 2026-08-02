import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CONTINUITY_CREDENTIAL_VARIABLES,
  couldAuthenticateGit,
  isContinuitysOwn,
} from '@continuity/core';
import { STRIPPED_CREDENTIAL_VARIABLES } from '@continuity/runtime';
import { CONTINUITY_CREDENTIAL_VARIABLES as SCANNER_REFUSES } from '@continuity/project';
import { describe, expect, it } from 'vitest';

/**
 * The relation between the credential lists (ADR-0041 D-D).
 *
 * **What was wrong.** Four lists named the credentials Continuity reads, in
 * three files, and nothing related them: `packages/project`'s reviewed-
 * environment refusal, `packages/runtime`'s git-child strip list, and the
 * boundary guards' `ENV_KEY_READS` and `CREDENTIAL_VARIABLES`. They
 * agreed **by coincidence**, so a content comparison passed while the defect was
 * present — which is why the assertions below are about **derivation** and not
 * about agreement.
 *
 * **Two kinds of site, and each gets the strongest assertion it can carry:**
 *
 * - a site that **can import** the authority must not hold a literal. Holding
 *   one is the defect, whatever the literal currently says;
 * - the **guard script deliberately imports nothing** — that is what makes it
 *   survive a lint, module-resolution or build change — so its lists are related
 *   by this test instead, parsed out of its own source.
 */

const workspaceRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const source = (path: string) => readFileSync(join(workspaceRoot, path), 'utf8');

/**
 * The guard script assembles every credential name from fragments, so that the
 * file does not match its own credential-shaped-string guard. This reads the
 * assembled names back out.
 */
export function guardAssembledNames(guardSource: string, constant: string): string[][] {
  const declaration = new RegExp(`const ${constant} = \\[([\\s\\S]*?)\\n\\];`).exec(guardSource);
  if (!declaration) return [];
  return [...(declaration[1] ?? '').matchAll(/\[([^\]]*)\]\.join\('_'\)/g)].map((match) =>
    [...(match[1] ?? '').matchAll(/'([^']*)'/g)].map((part) => part[1] ?? ''),
  );
}

/**
 * A site that may import the authority may not also spell a credential out **in
 * code**. Comments are stripped first, deliberately: naming a variable in prose
 * to say why it is excluded is what a stated rule looks like, and refusing that
 * would push the reasoning out of the file that holds the rule.
 */
export function literalCredentialNames(fileSource: string): string[] {
  const code = fileSource.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  return CONTINUITY_CREDENTIAL_VARIABLES.filter((name) =>
    new RegExp(`['"\`]${name}['"\`]`).test(code),
  );
}

describe('one credential authority, and every other list derived from it', () => {
  it('the scanner refuses exactly the authority, by importing it', () => {
    expect(SCANNER_REFUSES).toBe(CONTINUITY_CREDENTIAL_VARIABLES);
  });

  it('the scanner holds no credential literal of its own', () => {
    expect(literalCredentialNames(source('packages/project/src/scanner.ts'))).toEqual([]);
  });

  it('the git strip list is the authority filtered by its own stated rule', () => {
    expect(STRIPPED_CREDENTIAL_VARIABLES).toEqual(
      CONTINUITY_CREDENTIAL_VARIABLES.filter(
        (name) => couldAuthenticateGit(name) && isContinuitysOwn(name),
      ),
    );
  });

  it('the git adapter holds no credential literal of its own', () => {
    expect(literalCredentialNames(source('packages/runtime/src/git.ts'))).toEqual([]);
  });

  /**
   * The two exclusions, asserted as the rule rather than as the list. Before
   * `C02` the file's headline said "no git child ever receives a credential
   * variable Continuity itself reads" while the list omitted one of the four
   * with no reason recorded.
   */
  it('the git subset excludes the ecosystem’s own variable and the non-git credential', () => {
    expect(STRIPPED_CREDENTIAL_VARIABLES).not.toContain('GITHUB_TOKEN');
    expect(STRIPPED_CREDENTIAL_VARIABLES).not.toContain('ANTHROPIC_API_KEY');
    expect(couldAuthenticateGit('ANTHROPIC_API_KEY')).toBe(false);
    expect(isContinuitysOwn('GITHUB_TOKEN')).toBe(false);
  });

  it('the guard script’s two lists name exactly the authority', () => {
    // The lists moved to `tools/guards/guards.mjs` in `C13`, when each guard
    // became a value so that it could be handed a world of its own and shown to
    // fail (ADR-0052 D-F). `check-boundaries.mjs` is now the runner and holds
    // no list at all.
    const guard = source('tools/guards/guards.mjs');
    const declared = guardAssembledNames(guard, 'CREDENTIAL_VARIABLES').map((parts) =>
      parts.join('_'),
    );
    expect([...declared].sort()).toEqual([...CONTINUITY_CREDENTIAL_VARIABLES].sort());

    // `ENV_KEY_READS` is a list of regexes over `env.NAME` / `env['NAME']`, so
    // its names are assembled the same way and read back the same way.
    const reads = guardAssembledNames(guard, 'ENV_KEY_READS').map((parts) => parts.join('_'));
    expect([...reads].sort()).toEqual([...CONTINUITY_CREDENTIAL_VARIABLES].sort());
  });

  it('the fragment reader answers nothing for a constant that is not there', () => {
    expect(guardAssembledNames('const OTHER = [];', 'CREDENTIAL_VARIABLES')).toEqual([]);
    expect(guardAssembledNames("const X = [\n  ['A', 'B'].join('_'),\n];", 'X')).toEqual([
      ['A', 'B'],
    ]);
  });

  it('the literal reader sees code and not prose', () => {
    expect(literalCredentialNames("const list = ['GITHUB_TOKEN'];")).toEqual(['GITHUB_TOKEN']);
    expect(literalCredentialNames('/** `GITHUB_TOKEN` is the ecosystem’s own. */')).toEqual([]);
    expect(literalCredentialNames('// ANTHROPIC_API_KEY cannot authenticate git.')).toEqual([]);
  });
});
