import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as capability from '@continuity/contracts/studio-capability';
import * as surfaceText from '@continuity/contracts/studio-surface-text';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/**
 * **Every field the Studio payload declares is read by a rendering, or is named
 * on the exception list with a reason** (ADR-0063 D-6).
 *
 * The wide look of 2026-08-04 found fifteen fields declared on the snapshot that
 * nothing under `apps/studio/` mentioned — not in a view, not in a component,
 * not in a test, not in an end-to-end spec. Most of them were not dropped facts:
 * a constant wearing a fact's clothes, an actor field byte-identical to the
 * actor field beside it in all 73 Decisions, a boolean pinned to `false` next to
 * a hand-written sentence asserting the same thing. The payload has **no schema
 * and no version** (ADR-0033 D-O), so no compatibility gate ever made a field
 * justify itself, and until this proof no assertion related a field to a
 * rendering. A field was added when a rendering wanted it and stayed when the
 * rendering changed.
 *
 * **Why it is here and not a twentieth guard.** Guards accrete, and the
 * retirement path is one session old (`development-loop.md` 5.3). The property
 * is about the payload-to-rendering relation, so it lives in lane 5, which owns
 * Studio, beside the wording rules it protects. Same argument as ADR-0058 D-H,
 * ADR-0059 D-F, ADR-0061 D-9 and ADR-0062 D-7, and the same one ADR-0041 D-A
 * made for the claims check: the instrument that can decide the fact is the one
 * that gets it.
 *
 * **Its claim is bounded, and the bound is stated rather than discovered.** It
 * catches a field **no rendering names**. It cannot prove a field is rendered
 * *meaningfully*, and **a field whose name collides with an unrelated identifier
 * passes** — which is not hypothetical: `effects[].summary` and `effects[].type`
 * were two of the eleven fields ADR-0063 D-3 removed, and neither was ever named
 * here, because a Signal has a `summary` and a proposal has a `type`. An
 * over-claim in this file would be this increment committing the defect it is
 * about.
 *
 * **A name mentioned anywhere under `apps/studio/` counts**, including in a test
 * and in an end-to-end spec. That is deliberate and it is the same bound: the
 * claim is that nobody wrote the name down, which is weaker than "a person sees
 * it" and is exactly what a lexical reading can decide.
 */

// …/apps/studio/test-support/this-file → the repository root.
const thisFile = fileURLToPath(import.meta.url);
const repositoryRoot = dirname(dirname(dirname(dirname(thisFile))));

const PAYLOAD_MODULE = 'packages/contracts/src/runtime/studio-snapshot.ts';
const RENDERING_ROOT = 'apps/studio';

/**
 * The fields declared on the payload module's interfaces, by name.
 *
 * `snake_case` because the payload is exchanged JSON: the same field is
 * `camelCase` everywhere in memory, and matching the JSON name is what makes a
 * hit in a `.tsx` file a hit on the thing the page actually reads.
 */
export function declaredFieldNames(source: string): string[] {
  const found = new Set<string>();
  for (const match of source.matchAll(/^\s*readonly ([a-z][a-z0-9_]*)\??:/gm)) {
    found.add(match[1] ?? '');
  }
  return [...found].sort();
}

/**
 * The same source with its comments removed.
 *
 * **This is the increment's own law applied to its own instrument**, and it was
 * added because the instrument absorbed two fields on the day it was written: a
 * comment beside these assertions explaining that `effects[].reversible` reaches
 * no rendering named `effects` and `reversible`, and the check read the
 * explanation as the thing being explained. **A comment that names a field is a
 * copy of the field, not a reading of it** — which is the whole subject of
 * ADR-0063 — so a name that appears only in prose is not reached.
 *
 * The strip is deliberately approximate, and it is approximate in the safe
 * direction: it can only remove text, so it can only make the check stricter. A
 * `//` inside a string is stripped too, and the worst that costs is a field
 * reported unreached that a person then has to look at.
 */
export function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/gm, '$1');
}

/** Every declared name that appears as a whole word in the renderings' own code. */
export function namesReached(declared: readonly string[], sources: string): Set<string> {
  const code = withoutComments(sources);
  return new Set(declared.filter((name) => new RegExp(`\\b${name}\\b`).test(code)));
}

/**
 * The fields neither reached nor excused, in the order a reader wants them: by
 * name, so a failure reads as a list rather than as a diff.
 */
export function unreachedFields(
  declared: readonly string[],
  reached: ReadonlySet<string>,
  excused: Readonly<Record<string, string>>,
): string[] {
  return declared.filter((name) => !reached.has(name) && excused[name] === undefined).sort();
}

/**
 * **The exception list**, and an entry is a decision with a reason. A session
 * that writes "unused" has not made one (ADR-0063 D-5).
 *
 * All three are real recorded values on an inference step's execution facts, and
 * the reason they are not rendered here is one reason, not three.
 */
const EXCUSED: Readonly<Record<string, string>> = {
  est_tokens:
    'The composer’s **estimate of the context it assembled**, which nothing in the record ever ' +
    'reconciles against what an answerer read. Eleven of the twelve executions this repository ' +
    'holds name `external.agent-supplied` — an answer a real external coding agent supplied ' +
    'through the CLI, billed to its own subscription — so a number labelled "tokens" beside such ' +
    'a step reads as what that agent was billed for, which Continuity does not know, does not ' +
    'observe and never receives. That is wording rule 19’s neighbourhood one register over: what ' +
    'was asked for, never what ran. Deciding how a page says it is its own wording decision, and ' +
    'it is a later increment’s.',
  rationale:
    'The system-authored sentence that explains `est_tokens` — what the step was given and what ' +
    'it was not. It belongs beside the estimate it explains, so it waits for the same decision.',
  catalog_version:
    'Which catalog resolved the tier: `"1.2.0"` on 9 of the 12 executions and absent on the ' +
    'other 3. Rendering an absence needs its own sentence about a record that predates the ' +
    'field, which is part of the same decision.',
};

const SKIPPED_DIRECTORIES = new Set(['node_modules', 'dist', 'coverage']);
const RENDERING_EXTENSIONS = /\.(tsx?|css|html)$/;

/**
 * Every source under `apps/studio/`, **except this file**.
 *
 * The exclusion is load-bearing rather than tidy: this proof names its own
 * exception list in source, so a walk that read it would find `est_tokens` here
 * and report the field as reached. The list would go quietly dead, and the
 * check would pass by reading itself.
 */
export function renderingSources(root: string, exclude: string): string[] {
  const files: string[] = [];
  const walk = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (SKIPPED_DIRECTORIES.has(entry.name)) continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (RENDERING_EXTENSIONS.test(entry.name) && path !== exclude) files.push(path);
    }
  };
  walk(root);
  return files.sort();
}

function readRenderings(): string {
  const files = renderingSources(join(repositoryRoot, RENDERING_ROOT), thisFile);
  return files.map((file) => readFileSync(file, 'utf8')).join('\n');
}

function readPayloadModule(): string {
  return readFileSync(join(repositoryRoot, PAYLOAD_MODULE), 'utf8');
}

describe('every fact the Studio payload carries reaches a rendering, or is excused by name', () => {
  it('names every field no rendering reads and no exception excuses', () => {
    const declared = declaredFieldNames(readPayloadModule());
    expect(declared.length, `${PAYLOAD_MODULE} declares no field`).toBeGreaterThan(0);

    const unreached = unreachedFields(declared, namesReached(declared, readRenderings()), EXCUSED);

    expect(
      unreached,
      `${unreached.length} field(s) the Studio payload declares are named nowhere under ` +
        `${RENDERING_ROOT}/ and are on no exception list. Either a rendering reads the fact, or ` +
        'the field leaves the payload, or the exception list carries it with a reason.',
    ).toEqual([]);
  });

  it('carries a reason for every exception, and refuses an empty one', () => {
    const empty = Object.entries(EXCUSED)
      .filter(([, reason]) => reason.trim().length === 0)
      .map(([name]) => name);
    expect(empty, 'an exception with no reason is not a decision').toEqual([]);
  });

  it('excuses only fields the payload still declares', () => {
    const declared = new Set(declaredFieldNames(readPayloadModule()));
    const stale = Object.keys(EXCUSED).filter((name) => !declared.has(name));
    expect(
      stale,
      'an exception for a field that has left the payload outlives the decision it recorded',
    ).toEqual([]);
  });

  it('excuses nothing a rendering already reads', () => {
    const declared = declaredFieldNames(readPayloadModule());
    const reached = namesReached(declared, readRenderings());
    const redundant = Object.keys(EXCUSED).filter((name) => reached.has(name));
    expect(
      redundant,
      'a field that reaches a rendering needs no excuse; the entry says the opposite of what is true',
    ).toEqual([]);
  });
});

/**
 * **A sentence this repository holds as a constant is never written out again in
 * a renderer** (ADR-0064 D-1, D-5).
 *
 * The payload proof above is the same law in the other direction: it asks
 * whether every fact the payload carries reaches a rendering. This asks whether
 * any sentence whose authority is core is *also* stated by the page's own
 * source — which is the copy ADR-0064 exists to close, and the failure
 * `studio-capability.ts` was written for in the first place: one sentence in two
 * files, drifted by one word, with each variant pinned by its own test.
 *
 * **It reads the two modules' own export lists, not a copy of them.** A constant
 * added to either is covered without this file being touched, which is the whole
 * difference between an instrument and a second statement.
 *
 * **It reads both surfaces, because `studio-capability.ts`'s stated subject is
 * two** (ADR-0065 D-7). Until increment 42 it read `apps/studio/src` alone,
 * which is the one place the founding failure was *not*: that module exists
 * because a sentence in the page and a sentence in the CLI had drifted, and the
 * CLI half was outside the glob. Seven neighbouring facts were still written
 * twice there when the directory was added, one of them **false in shipped
 * output**.
 *
 * **What it can decide, and what it cannot.** It decides that the *exact* text
 * is not restated in either surface's source. It **cannot see a paraphrase**,
 * and every copy ADR-0065 closed was one, so this proof was green through all of
 * them and would have stayed green: a person reading two files found them. It is
 * a **vaccine, not a diagnosis** — what it buys is that the next copy of a clause
 * cannot be written silently. It also cannot see a sentence nobody has made a
 * constant yet, which is the population ADR-0064 D-9 routes onward. Paired with
 * an assertion over rendered output that the page shows the constant's text,
 * though, it proves the relation by elimination: the words reach the reader, and
 * the renderer does not contain them, so the renderer is reading the constant.
 */

/** `apps/studio/src` — the browser bundle, and the only scope of the ratchet below. */
const BUNDLE_ROOT = 'apps/studio/src';

/**
 * The two surfaces `studio-capability.ts` is about: the page a browser renders
 * and the CLI that serves it. A clause copied into either is a copy.
 */
const SURFACE_ROOTS: readonly string[] = ['apps/studio/src', 'apps/continuity/src'];

/**
 * A source with its comments gone, its adjacent string literals joined, and its
 * whitespace collapsed — so that a sentence is found however the formatter broke
 * it.
 *
 * Both normalizations are load-bearing rather than tidy. Prettier wraps a long
 * literal into `'…' + '…'` and a long JSX text run across lines, so a copy is
 * almost never a contiguous byte match of the constant: a reading that skipped
 * either would report "no copy" over a file holding one, which is the unsafe
 * direction. The comment strip is the payload proof's own, reused rather than
 * rewritten, for the reason ADR-0063 D-15 recorded: **a comment that names a
 * sentence is a copy of the sentence, not a rendering of it.**
 */
export function statedText(source: string): string {
  return withoutComments(source)
    .replace(/(['"`])\s*\+\s*(['"`])/g, '')
    .replace(/\s+/g, ' ');
}

/** Every place a bundle source states one of the given sentences, as `path states NAME`. */
export function copiedSentences(
  sentences: Readonly<Record<string, string>>,
  sources: Readonly<Record<string, string>>,
): string[] {
  const stated = Object.entries(sources).map(
    ([path, source]) => [path, statedText(source)] as const,
  );
  return Object.entries(sentences)
    .flatMap(([name, sentence]) => {
      const needle = sentence.replace(/\s+/g, ' ');
      return stated
        .filter(([, source]) => source.includes(needle))
        .map(([path]) => `${path} states ${name}`);
    })
    .sort();
}

/** The sentences both bundle-safe contract modules declare, by their own export names. */
function declaredSentences(): Readonly<Record<string, string>> {
  return Object.fromEntries(
    Object.entries({ ...surfaceText, ...capability }).filter(
      ([, value]) => typeof value === 'string',
    ),
  );
}

/** Every source under the given repository-relative roots, keyed by its own path. */
function readSources(roots: readonly string[]): Readonly<Record<string, string>> {
  return Object.fromEntries(
    roots.flatMap((root) =>
      renderingSources(join(repositoryRoot, root), '').map(
        (file) => [relative(repositoryRoot, file), readFileSync(file, 'utf8')] as const,
      ),
    ),
  );
}

/**
 * **The ratchet: the number of hand-written prose units in each bundle source is
 * pinned** (ADR-0064 D-6).
 *
 * A sentence entering a view, or leaving one, fails this until a person writes
 * the new number down — which is the moment the judgment is cheapest and the
 * only moment anything can ask for it.
 *
 * **It decides presence and count. It never decides the sort.** It cannot tell a
 * claim from a caption and does not try: that is the judgment ADR-0063 D-10 says
 * nothing mechanical can make, and it is still true. This is a **ratchet, not a
 * judge**.
 *
 * **Its bounds, stated rather than discovered**, because an over-claim here
 * would be this increment committing the defect it is about:
 *
 * - **swapping one sentence for another passes.** A file whose count does not
 *   move is unchanged as far as this check is concerned;
 * - **a one-word caption is below the unit rule and is not counted** — `yes`,
 *   `no`, `' · sanitized'`. Two alphabetic words are what separates a sentence
 *   from a class name, a route path and an ARIA role, and reading for fewer
 *   would count all three;
 * - **it reads code and not prose**, for the reason ADR-0063 D-15 recorded — a
 *   comment that names a sentence is a copy of the sentence, not a rendering of
 *   it. Here that is structural rather than approximate: it reads the syntax
 *   tree, where a comment is trivia and never a node, so nothing is stripped and
 *   nothing can be stripped wrongly.
 *
 * **This is the counting arm of a fuller instrument** the increment-41 handoff
 * described — a per-sentence disposition list, with a `pending` entry carrying
 * each routed site's destination and reason. That version was conditioned on a
 * model tier this session did not run on, and the handoff named this arm as the
 * substitute's scope. ADR-0064 D-6 records the cut and what it costs.
 */

/** Only real sources are parsed: a stylesheet has no prose unit and no syntax tree. */
const PARSED_EXTENSIONS = /\.tsx?$/;

/**
 * Whether a run of text is prose: **at least two whitespace-separated,
 * purely-alphabetic words of two or more letters**, once leading and trailing
 * punctuation is off each token.
 *
 * That rule is what tells `Record this Decision` from `snapshot-note
 * snapshot-note--authority`, `text/html; charset=utf-8` and
 * `@continuity/contracts/runtime` — each of which has two space-separated
 * tokens and not one alphabetic word among them.
 */
export function isProse(text: string): boolean {
  const words = text
    .split(/\s+/)
    .map((token) => token.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''))
    .filter((word) => word.length >= 2 && /^\p{L}+$/u.test(word));
  return words.length >= 2;
}

/**
 * Every hand-written prose unit in one source, in source order.
 *
 * A **unit** is a JSX text run, or a string-literal group — adjacent
 * `+`-concatenated literals, and a template literal's own chunks, each counting
 * **once**. Both joins are the point rather than tidiness: the formatter decides
 * where a long sentence breaks, so a reading that counted literals would report
 * a number that moved when nobody touched a word.
 *
 * The syntax tree is what makes the JSX half decidable at all. A lexical reading
 * cannot tell a JSX text run from the code between two generic brackets —
 * `useState<string | null>(null); const ref = useRef<` is text between a `>` and
 * a `<`, and it reads as four prose words.
 */
export function proseUnits(source: string): string[] {
  const file = ts.createSourceFile(
    'unit.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const units: string[] = [];

  const joined = (node: ts.Node): string | null => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isTemplateExpression(node))
      return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join(' ');
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const left = joined(node.left);
      const right = joined(node.right);
      return left === null && right === null ? null : `${left ?? ''}${right ?? ''}`;
    }
    return null;
  };

  const visit = (node: ts.Node): void => {
    const text = ts.isJsxText(node) ? node.text : joined(node);
    if (text !== null) {
      // A group is one unit, so its parts are not visited again.
      if (isProse(text)) units.push(text.replace(/\s+/g, ' ').trim());
      return;
    }
    ts.forEachChild(node, visit);
  };

  ts.forEachChild(file, visit);
  return units;
}

/** The prose-unit count of every parsed bundle source, keyed by repository-relative path. */
export function proseUnitCounts(sources: Readonly<Record<string, string>>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(sources)
      .filter(([path]) => PARSED_EXTENSIONS.test(path))
      .map(([path, source]) => [path, proseUnits(source).length] as const)
      .sort((a, b) => a[0].localeCompare(b[0])),
  );
}

/**
 * The two bundle-safe contract modules, pinned beside the renderers that read
 * them (ADR-0065 D-7.2).
 *
 * **This is a correction to increment 41's accounting rather than this
 * increment's instrument.** A sentence leaving a renderer for one of these
 * modules **leaves the counted region entirely**, so the number can improve
 * while the product hand-writes exactly as many sentences as before — which is
 * what increment 41 did, and the whole-surface reading was never stated. Its
 * `apps/studio/src` fall of 216 → 202 is a whole-surface fall of 308 → 301: it
 * removed seven statements and relocated seven, exactly as its own law predicts.
 *
 * **`studio-wording.ts` is deliberately not here.** The wording rules are prose
 * by nature, exactly as the CLI's help text is, and a pin over either would move
 * constantly for reasons no increment is about. The split gives each instrument
 * what it can decide: the ratchet counts the words the page can show, and the
 * copy proof relates both surfaces to the constants.
 */
const RATCHET_MODULES: readonly string[] = [
  'packages/contracts/src/studio-capability.ts',
  'packages/contracts/src/studio-surface-text.ts',
];

/**
 * **The pinned counts**, read at this increment's head by the rule above.
 *
 * A file missing from this table fails, and so does a file here that no longer
 * exists: the check compares the whole map, so a new view cannot arrive unpinned.
 */
const PROSE_UNITS_PER_FILE: Readonly<Record<string, number>> = {
  'apps/studio/src/App.tsx': 15,
  'apps/studio/src/components/CommandLine.tsx': 2,
  'apps/studio/src/components/DecisionForm.tsx': 7,
  'apps/studio/src/components/ProposalForms.tsx': 22,
  'apps/studio/src/components/ui.tsx': 11,
  'apps/studio/src/lib/format.ts': 0,
  'apps/studio/src/main.tsx': 1,
  'apps/studio/src/snapshot.ts': 2,
  'apps/studio/src/surface.ts': 2,
  'apps/studio/src/test-setup.ts': 0,
  'apps/studio/src/views/CasesView.tsx': 31,
  'apps/studio/src/views/ProjectView.tsx': 55,
  'apps/studio/src/views/RunsView.tsx': 42,
  'apps/studio/src/views/SignalsView.tsx': 15,
  'packages/contracts/src/studio-capability.ts': 12,
  'packages/contracts/src/studio-surface-text.ts': 10,
};

/** Every module the ratchet pins, keyed by its repository-relative path. */
function readRatchetSources(): Readonly<Record<string, string>> {
  return {
    ...readSources([BUNDLE_ROOT]),
    ...Object.fromEntries(
      RATCHET_MODULES.map((path) => [path, readFileSync(join(repositoryRoot, path), 'utf8')]),
    ),
  };
}

describe('every hand-written sentence the page can show is counted, and the count is pinned', () => {
  it('finds exactly the prose units this increment left in each source', () => {
    expect(proseUnitCounts(readRatchetSources())).toEqual(PROSE_UNITS_PER_FILE);
  });
});

describe('the prose-unit reading fails when the count is false', () => {
  it('counts a sentence added to a view', () => {
    const before = proseUnits('const V = () => <p>a sentence this session wrote</p>;');
    const after = proseUnits(
      'const V = () => <p>a sentence this session wrote</p><p>and one more of them</p>;',
    );
    expect(before).toHaveLength(1);
    expect(after).toHaveLength(2);
  });

  it('counts a wrapped literal once, however the formatter broke it', () => {
    expect(proseUnits("const N = 'one sentence in ' + 'two pieces of source';")).toEqual([
      'one sentence in two pieces of source',
    ]);
  });

  it('counts the two branches of a ternary as two', () => {
    expect(proseUnits("const N = flag ? 'the first branch' : 'the second branch';")).toHaveLength(
      2,
    );
  });

  it('reads no unit out of a class name, a route, or the code between two generics', () => {
    const code = [
      'const x = useState<string | null>(null);',
      'const y = useRef<HTMLParagraphElement>(null);',
      'const c = <p className="snapshot-note snapshot-note--authority" role="alert" />;',
      'const a = <form action="/decision/case-acceptance" method="post" />;',
    ].join('\n');
    expect(proseUnits(code)).toEqual([]);
  });

  it('does not let a comment add a unit on a renderer’s behalf', () => {
    expect(proseUnits('// a sentence nobody renders\nconst n = 1;')).toEqual([]);
  });

  it('is blind to a swap, and says so where the bound is stated', () => {
    const before = proseUnits("const N = 'the sentence that was here';");
    const after = proseUnits("const N = 'a different sentence entirely';");
    expect(before).toHaveLength(after.length);
    expect(before).not.toEqual(after);
  });
});

describe('a sentence core holds is stated once, and never again by a surface', () => {
  it('finds no surface source restating a sentence the contract modules declare', () => {
    const sentences = declaredSentences();
    expect(
      Object.keys(sentences).length,
      'the contract modules declare no sentence',
    ).toBeGreaterThan(0);

    const copies = copiedSentences(sentences, readSources(SURFACE_ROOTS));

    expect(
      copies,
      `${copies.length} sentence(s) whose authority is a constant in @continuity/contracts are ` +
        `written out again under ${SURFACE_ROOTS.join('/, ')}/. A surface reads the constant, or ` +
        'the words are stated twice with nothing relating them.',
    ).toEqual([]);
  });
});

describe('the copy decision fails when the relation is false', () => {
  it('finds a sentence the formatter broke across two literals', () => {
    const wrapped = "const note = 'a sentence this session ' + 'wrote in two pieces';";
    expect(
      copiedSentences({ NOTE: 'a sentence this session wrote in two pieces' }, { f: wrapped }),
    ).toEqual(['f states NOTE']);
  });

  it('finds a sentence the formatter wrapped across two lines of markup', () => {
    const markup = ['<p>', '  a sentence this session', '  wrote across two lines', '</p>'].join(
      '\n',
    );
    expect(
      copiedSentences({ NOTE: 'a sentence this session wrote across two lines' }, { f: markup }),
    ).toEqual(['f states NOTE']);
  });

  it('says nothing about a renderer that names the constant instead of its words', () => {
    expect(copiedSentences({ NOTE: 'the words themselves' }, { f: '<p>{NOTE}</p>' })).toEqual([]);
  });

  it('does not let a comment state a sentence on a renderer’s behalf', () => {
    expect(
      copiedSentences({ NOTE: 'the words themselves' }, { f: '// the words themselves' }),
    ).toEqual([]);
  });
});

describe('the payload-reach decision fails when the relation is false', () => {
  it('reads a declared field name, and ignores a type name and a method', () => {
    expect(
      declaredFieldNames(
        ['export interface X {', '  readonly run_id: string;', '  readonly holder?: Y | null;', '}']
          .concat(['export type Z = string;', 'function readIt(): void {}'])
          .join('\n'),
      ),
    ).toEqual(['holder', 'run_id']);
  });

  it('finds a name used as a whole word and not one embedded in another', () => {
    const reached = namesReached(['type', 'act'], 'const kind = signal.type;\nconst exact = 1;');
    expect([...reached]).toEqual(['type']);
  });

  it('does not let a comment name a field on a rendering’s behalf', () => {
    const inProse = ['// the record marks `reversible` false', '/* and `retryable` too */'].join(
      '\n',
    );
    expect([...namesReached(['reversible', 'retryable'], inProse)]).toEqual([]);
    expect([...namesReached(['reversible'], 'const undo = step.reversible;')]).toEqual([
      'reversible',
    ]);
  });

  it('keeps a URL out of the comment strip', () => {
    expect(withoutComments('const at = "https://example.test/x"; // a note')).toContain(
      'https://example.test/x',
    );
  });

  it('names an unreached field, and says nothing about an excused one', () => {
    expect(unreachedFields(['a', 'b', 'c'], new Set(['a']), { b: 'a reason' })).toEqual(['c']);
  });

  it('excludes the file it is told to exclude, so a check cannot read itself', () => {
    const root = join(repositoryRoot, RENDERING_ROOT);
    const withThis = renderingSources(root, join(root, 'no-such-file.ts'));
    const withoutThis = renderingSources(root, thisFile);
    expect(withThis).toContain(thisFile);
    expect(withoutThis).not.toContain(thisFile);
    expect(withoutThis.length).toBe(withThis.length - 1);
  });

  it('walks the real renderings and finds the views among them', () => {
    const files = renderingSources(join(repositoryRoot, RENDERING_ROOT), thisFile).map((file) =>
      relative(repositoryRoot, file),
    );
    expect(files).toContain('apps/studio/src/views/RunsView.tsx');
    expect(files.some((file) => file.includes('node_modules'))).toBe(false);
  });
});
