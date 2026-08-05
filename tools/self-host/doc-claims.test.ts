import { readFileSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  continuityAttributeAllowlist,
  CURRENT_EVENT_SCHEMA_VERSION,
  SEMCONV_VERSION,
} from '@continuity/contracts/runtime';
import { describe, expect, it } from 'vitest';

// @ts-expect-error — the guards are plain JavaScript, and `tools/` is not
// typechecked. Their count is the list's length, read from the list.
import { GUARDS } from '../guards/guards.mjs';
import { repositoryRoot, unwrapLedger } from './ledger.js';

/**
 * The checkable-claims check (ADR-0041 D-A, D-B), executing the disposition
 * `doc-currency-inventory.md` §4 recorded.
 *
 * **The rule it creates:** a document that states a number or a version about
 * this repository either **derives** it, is **listed** in the currency
 * inventory, or does not state it. A session adding a countable claim adds a
 * row and an assertion, or does not make the claim.
 *
 * **Why a test and not a twentieth guard.** The boundary guards are a lexical
 * scanner that deliberately imports nothing: they answer "does this string
 * appear where it must not?". Every claim here is a **measurement** — replay
 * the ledger and count the Cases, read `SEMCONV_VERSION`, count the executor
 * kinds the Procedure schema declares, read the writable version out of each
 * schema — which needs the real modules. The self-host lane already owns "facts
 * this repository decides about itself", and this is one more of them.
 *
 * It inherits `increment-facts.test.ts`'s two rules unchanged: it **reads and
 * never writes**, and it **never spawns a `continuity` command**. Every
 * decision below is a pure function with a negative test over a fixture, so an
 * assertion that cannot be shown to fail is not shipped.
 *
 * **What it deliberately does not check**: prose accuracy, vocabulary drift, and
 * whether a diagram still depicts the system. Those are trigger work, and a
 * check that pretended to cover them would pass while the document was wrong.
 */

// ------------------------------------------------------------ what is scanned --

/**
 * Maintained documents: the ones that describe the repository **as it is**, so
 * a false number in one of them is a defect rather than a record.
 */
function maintainedDocuments(): string[] {
  // `docs/decisions/README.md` is the **one** maintained file in a directory of
  // immutable ones: the active index carries status, and the ADRs carry the
  // decisions. It was excluded with them until `C14` found a number in it that
  // no ADR contained — "thirty type-level fixtures", cited to ADR-0049, which
  // says nothing of the kind. An index that states a fact about the code is a
  // maintained document making a checkable claim, whatever directory it sits in.
  const paths: string[] = ['README.md', 'docs/diagrams/README.md', 'docs/decisions/README.md'];
  for (const area of ['architecture', 'product', 'engineering']) {
    const dir = join(repositoryRoot, 'docs', area);
    for (const name of readdirSync(dir)) {
      if (name.endsWith('.md')) paths.push(`docs/${area}/${name}`);
    }
  }
  for (const name of readdirSync(join(repositoryRoot, 'packages'))) {
    for (const file of [`packages/${name}/README.md`, `packages/${name}/src/index.ts`]) {
      try {
        readFileSync(join(repositoryRoot, file));
        paths.push(file);
      } catch {
        // A package without a README or an entry point states nothing.
      }
    }
  }
  return paths.filter((path) => !EXEMPT.includes(path)).sort();
}

/**
 * Exempt, and each exemption is a stated reason rather than a convenience.
 *
 * The ADR files and `docs/review/` are not listed because they are never
 * scanned: ADRs are immutable and the reviews are dated snapshots the program
 * does not update (consolidation program §0, §4.1). The baseline inventory's
 * "Boundary guards: 18" is stale on purpose, and the fix is to leave it alone.
 * `docs/decisions/README.md` is the exception and is scanned by name — see
 * `maintainedDocuments()`.
 *
 * The currency inventory is the one maintained document that is exempt, and the
 * reason is that it **quotes the claims it inventories**: a check that read its
 * own register's quotations would refuse the register for recording the defect.
 */
const EXEMPT: readonly string[] = ['docs/engineering/doc-currency-inventory.md'];

/**
 * Markdown emphasis is removed and whitespace is flattened before a number is
 * read, so that `**nineteen** guards` and `nineteen guards` are the same claim,
 * and so is a claim a line wrap fell through the middle of. A document that
 * bolds its number, or that prettier rewrapped, is not making a different
 * statement — and every claim this check reads is wrapped somewhere.
 */
function plainText(markdown: string): string {
  return markdown.replace(/[*_`]/g, '').replace(/\s+/g, ' ');
}

// ------------------------------------------------------- decision functions --

const NUMBER_WORDS: Readonly<Record<string, number>> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

/**
 * A stated count, in the forms this repository's prose uses: digits, a number
 * word, or a hyphenated compound like `thirty-seven`.
 *
 * The compound was added by `C14`, and not for tidiness. A parser that reads
 * `thirty` and not `thirty-seven` stops checking the moment somebody corrects
 * the number upward, which is the failure mode the whole file's header calls
 * worse than no check: it would have read the wrong claim and gone silent on the
 * right one.
 */
export function statedNumber(token: string): number | null {
  if (/^\d+$/.test(token)) return Number(token);
  const lowered = token.toLowerCase();
  const word = NUMBER_WORDS[lowered];
  if (word !== undefined) return word;
  const compound = /^([a-z]+)-([a-z]+)$/.exec(lowered);
  if (!compound) return null;
  const tens = NUMBER_WORDS[compound[1] ?? ''];
  const units = NUMBER_WORDS[compound[2] ?? ''];
  if (tens === undefined || units === undefined) return null;
  if (tens < 20 || tens % 10 !== 0 || units < 1 || units > 9) return null;
  return tens + units;
}

export interface StatedRecordCounts {
  readonly signals: number | null;
  readonly cases: number | null;
  readonly runs: number | null;
}

/** README's sentence about its own ledger, read in the shape it is written in. */
export function statedRecordCounts(readme: string): StatedRecordCounts | null {
  const match =
    /records ([A-Za-z0-9-]+) Signals?, ([A-Za-z0-9-]+) human-authored Cases?, and ([A-Za-z0-9-]+) authorized Runs?/.exec(
      plainText(readme),
    );
  if (!match) return null;
  return {
    signals: statedNumber(match[1] ?? ''),
    cases: statedNumber(match[2] ?? ''),
    runs: statedNumber(match[3] ?? ''),
  };
}

/**
 * Every claim a document makes about how many self-hosting facts the reviewed
 * TAP slice publishes, in either shape any maintained document uses.
 *
 * The number is **eleven**, and until `C13` nothing checked it anywhere but in
 * README. The phase section and the development loop state it too, and the
 * three could drift apart — which is D1's own subject, one document short
 * (ADR-0052 D-H). What "a self-hosting fact" names is settled by the same
 * source the README claim already used: a completion condition of the latest
 * committed increment Case, each of which names, in its Check's `test_name`,
 * one assertion the lane must publish.
 */
export function statedSelfHostingFactCounts(document: string): number[] {
  const text = plainText(document);
  const found: number[] = [];
  for (const pattern of [
    /The reviewed TAP slice publishes ([A-Za-z0-9-]+) facts/g,
    /([A-Za-z0-9-]+) self-hosting facts/g,
  ]) {
    for (const match of text.matchAll(pattern)) {
      const stated = statedNumber(match[1] ?? '');
      if (stated !== null) found.push(stated);
    }
  }
  return found;
}

/** Every assertion description the self-host lane's own files declare. */
export function laneAssertionDescriptions(): string[] {
  const directory = join(repositoryRoot, 'tools', 'self-host');
  return readdirSync(directory)
    .filter((name) => name.endsWith('.test.ts'))
    .sort()
    .flatMap((name) => {
      const source = readFileSync(join(directory, name), 'utf8');
      return [
        ...[...source.matchAll(/\bit\(\s*'((?:[^'\\]|\\.)*)'/g)],
        ...[...source.matchAll(/\bit\(\s*"((?:[^"\\]|\\.)*)"/g)],
      ].map((match) => match[1] ?? '');
    });
}

/** The `test_name` each completion condition of the latest increment Case names. */
async function selfHostedFactNames(): Promise<{ names: string[]; file: string }> {
  const dir = join(repositoryRoot, '.continuity', 'cases');
  const numbered = readdirSync(dir)
    .map((name) => ({ name, increment: Number(/^increment-(\d+)\.case\.json$/.exec(name)?.[1]) }))
    .filter((entry) => Number.isInteger(entry.increment))
    .sort((left, right) => left.increment - right.increment);
  const latest = numbered.at(-1);
  if (!latest) throw new Error('No increment Case is committed under .continuity/cases/.');
  const document = JSON.parse(await readFile(join(dir, latest.name), 'utf8')) as {
    completion_conditions?: readonly {
      checks?: readonly { params?: { test_name?: string } }[];
    }[];
  };
  return {
    file: latest.name,
    names: (document.completion_conditions ?? []).flatMap((condition) =>
      (condition.checks ?? []).flatMap((check) =>
        check.params?.test_name === undefined ? [] : [check.params.test_name],
      ),
    ),
  };
}

/** README's claim about how many facts the reviewed TAP slice publishes. */
export function statedFactCount(readme: string): number | null {
  const match = /The reviewed TAP slice publishes ([A-Za-z0-9-]+) facts/.exec(plainText(readme));
  return match ? statedNumber(match[1] ?? '') : null;
}

/**
 * The ledger shape `current-architecture.md` §2 states about this repository.
 *
 * Added by `C14`. The sentence said 595 transition lines and 790 events while
 * the ledger held 596 and 792: `C13` appended one transition — the Project
 * Profile re-acceptance ADR-0052 D-D argued for — and no claim was watching the
 * sentence. Two numbers in one clause, read together, because the pair is what
 * makes them checkable against a replay.
 */
export function statedLedgerShape(
  architecture: string,
): { transitions: number | null; events: number | null } | null {
  const match = /On this repository: ([A-Za-z0-9-]+) transition lines, ([A-Za-z0-9-]+) events/.exec(
    plainText(architecture),
  );
  if (!match) return null;
  return {
    transitions: statedNumber(match[1] ?? ''),
    events: statedNumber(match[2] ?? ''),
  };
}

/**
 * Every type-level-fixture count a document states.
 *
 * Added by `C14`, for the same reason. Two maintained records said **thirty**;
 * the number appears nowhere in ADR-0049, which is the decision they both cite,
 * and the files carry thirty-seven. A number restated in prose from a record
 * that never contained it is the drift this whole check exists to catch.
 */
export function statedTypeFixtureCounts(document: string): number[] {
  return [...plainText(document).matchAll(/([A-Za-z0-9-]+) type-level fixtures/g)]
    .map((match) => statedNumber(match[1] ?? ''))
    .filter((stated): stated is number => stated !== null);
}

/**
 * The capability-boundary fixtures the type checker executes: one
 * `@ts-expect-error` directive is one fixture, and `pnpm typecheck` is what runs
 * it (ADR-0049 D-G). Counted from the two files that hold them, so the number
 * cannot be stated without being true.
 */
const CAPABILITY_FIXTURE_FILES = [
  'packages/core/src/capability-boundaries.test.ts',
  'apps/continuity/src/capability-boundaries.test.ts',
] as const;

export function countDirectives(source: string): number {
  return source.split('\n').filter((line) => /^\s*\/\/ @ts-expect-error\b/.test(line)).length;
}

function realTypeFixtureCount(): number {
  return CAPABILITY_FIXTURE_FILES.reduce(
    (total, file) => total + countDirectives(readFileSync(join(repositoryRoot, file), 'utf8')),
    0,
  );
}

/** The module that owns the served surface's route list, and therefore both counts. */
const SERVED_SURFACE_AUTHORITY = 'apps/continuity/src/studio-server.ts';

const readRepositoryFile = (file: string): string =>
  readFileSync(join(repositoryRoot, file), 'utf8');

/** Every `continuity.semconv/<version>` a document states. */
export function statedSemconvVersions(text: string): string[] {
  return [...plainText(text).matchAll(/continuity\.semconv\/(\d+\.\d+\.\d+)/g)].map(
    (match) => `continuity.semconv/${match[1]}`,
  );
}

/** Every executor tally a document states: `five typed executors`, `three executors`. */
export function statedExecutorTallies(text: string): (number | null)[] {
  return [...plainText(text).matchAll(/\b([A-Za-z0-9-]+)\s+(?:typed\s+)?executors\b/g)]
    .map((match) => match[1] ?? '')
    .filter((token) => /^\d+$/.test(token) || token.toLowerCase() in NUMBER_WORDS)
    .map((token) => statedNumber(token));
}

/**
 * The rule-population claims, read at **anchored sites** rather than by scanning
 * prose for a number beside a noun.
 *
 * `C00` specified this assertion as "the guard count, wording-rule count and
 * deferral-entry count stated in **any document**". A free-text scan cannot
 * hold that shape, and finding out why is a result: three sentences in this
 * repository count a **subset** and are correct — "two guards say so"
 * (`README.md:723`), "Three boundary guards keep the other halves"
 * (`continuity-core-spec.md:441`), "Four deferral entries are…" (`:877`),
 * "twelve wording rules in one…" (`:1309`). Nothing lexical distinguishes
 * "three of the guards do X" from "there are three guards".
 *
 * So the check reads the two sentences that state the **populations**, by name.
 * A missing anchor is a failure, not a silent pass: a check that stops checking
 * when its subject is edited away is worse than no check.
 */
export interface RuleCountClaim {
  readonly site: string;
  readonly noun: string;
  readonly stated: number | null;
}

export function anchoredRuleCounts(
  deferralStatus: string,
  operatingContract: string,
): RuleCountClaim[] {
  const claims: RuleCountClaim[] = [];
  const accumulated =
    /([A-Za-z0-9-]+) guards, ([A-Za-z0-9-]+) wording rules and ([A-Za-z0-9-]+) deferral entries have accumulated/.exec(
      plainText(deferralStatus),
    );
  const site = 'deferral-and-build-order-status.md §4';
  if (!accumulated) {
    claims.push({ site, noun: 'the accumulation sentence', stated: null });
  } else {
    claims.push({ site, noun: 'guards', stated: statedNumber(accumulated[1] ?? '') });
    claims.push({ site, noun: 'wording rules', stated: statedNumber(accumulated[2] ?? '') });
    claims.push({ site, noun: 'deferral entries', stated: statedNumber(accumulated[3] ?? '') });
  }

  const verification = /pnpm guards — ([A-Za-z0-9-]+) guards/.exec(plainText(operatingContract));
  claims.push({
    site: 'agent-operating-contract.md, the phase verification set',
    noun: verification ? 'guards' : 'the `pnpm guards` verification item',
    stated: verification ? statedNumber(verification[1] ?? '') : null,
  });
  return claims;
}

/**
 * The model-recommendation forms the development loop bans, read at anchored
 * sites the way the rule-population sentences are.
 *
 * Added 2026-08-02 at the owner's request. §"Closing a session" has banned a
 * range ("high or extra-high") and a class ("the strongest available") since
 * 2026-07-28 — while the design-session bullet carried both, verbatim, and
 * nothing mechanical read either sentence. Every claim above is a number; this
 * one is a **form**, and it earns its place here the same way
 * `anchoredRuleCounts` does: it reads named sites, and a missing anchor is a
 * failure rather than a silent pass. The banned words may appear only in the
 * two sections that quote them — the rule's own section and the closing
 * protocol. What this deliberately cannot catch is the **mirror** — a
 * well-formed pair equal to the writing session's own model — which no scan of
 * one document can decide; the reason clause beside the header pair is what
 * refuses that one.
 */
export function bannedRecommendationForms(document: string): string[] {
  const exemptSections = ['Choosing the model and effort', 'Closing a session'];
  const offences: string[] = [];
  let section = '(preamble)';
  for (const line of document.split('\n')) {
    const heading = /^## (.+)$/.exec(line);
    if (heading) section = heading[1] ?? '';
    if (exemptSections.includes(section)) continue;
    for (const form of [/strongest available/i, /high or extra-high/i]) {
      if (form.test(line)) offences.push(`§"${section}": ${line.trim()}`);
    }
  }
  return offences;
}

/**
 * **The served surface's own two numbers, read at anchored sites** (ADR-0063
 * D-7).
 *
 * The rule this whole file creates is _a document that states a number about
 * this repository either derives it or is listed above_ — and neither the
 * **served-act count** nor the **served-route count** was listed, though both
 * moved four times in eight increments and both have an authority in the code.
 * The wide look of 2026-08-04 found six present-tense statements stale against
 * them; four other statements of the same two numbers were correct, and the
 * difference was **which sites recent increments had reason to open**.
 *
 * The authority is `STUDIO_ROUTES`, which is already pinned at nine by two
 * assertions in `studio-server.test.ts`. The routes are its entries and the acts
 * are its `POST` entries, so one list decides both and neither is restated here.
 *
 * **Anchored, for assertion 6's reason and a second one.** _"three of the guards
 * do X"_ is not _"there are three guards"_, and here the same phrase carries a
 * second ambiguity: `development-loop.md` and the spec's §6 narrative both say
 * "three exact routes" about **increment 25**, correctly, because that is what
 * increment 25 landed. A scan would have to call a true historical sentence
 * false. So each claim is read at a named site by a distinctive phrase, and a
 * missing anchor is a **failure** rather than a silent pass.
 */
export interface AnchoredCountClaim {
  readonly file: string;
  readonly what: string;
  readonly pattern: RegExp;
}

export const SERVED_ROUTE_CLAIMS: readonly AnchoredCountClaim[] = [
  {
    file: 'docs/architecture/current-architecture.md',
    what: '§1, what the product is today',
    pattern: /a loopback server with ([A-Za-z0-9-]+) exact routes/,
  },
  {
    file: 'docs/architecture/current-architecture.md',
    what: '§6, the served surface',
    pattern: /with ([A-Za-z0-9-]+) exact routes, a one-time in-memory bootstrap/,
  },
  {
    file: 'docs/product/continuity-core-spec.md',
    what: '§4.8, what `--serve` binds',
    pattern: /serves ([A-Za-z0-9-]+) exact routes, reads no path from any request/,
  },
  {
    file: 'docs/product/continuity-core-spec.md',
    what: '§9, the evidence-path deferral re-read',
    pattern: /reads no path from any request: it has ([A-Za-z0-9-]+) exact routes/,
  },
  {
    file: 'docs/architecture/target-architecture.md',
    what: 'the socket increment 25 opened',
    pattern: /There are ([A-Za-z0-9-]+) exact routes with one client/,
  },
  {
    file: 'apps/continuity/src/studio-server.ts',
    what: 'the route list’s own comment',
    pattern: /The ([A-Za-z0-9-]+) exact routes, and there are no others/,
  },
];

export const SERVED_ACT_CLAIMS: readonly AnchoredCountClaim[] = [
  {
    file: 'docs/product/review-guide.md',
    what: '§"What the page can do"',
    pattern: /In served mode it performs ([A-Za-z0-9-]+) acts/,
  },
  {
    file: 'docs/architecture/current-architecture.md',
    what: '§6, the acts the served page performs',
    pattern: /Served Studio performs ([A-Za-z0-9-]+) acts/,
  },
  {
    file: 'docs/architecture/target-architecture.md',
    what: 'what the socket increment 25 opened serves',
    pattern: /serves the page and ([A-Za-z0-9-]+) acts/,
  },
  {
    file: 'docs/engineering/deferral-and-build-order-status.md',
    what: 'entry 12, what the fired trigger landed',
    pattern: /the served page performs ([A-Za-z0-9-]+) acts/,
  },
  {
    file: 'apps/continuity/src/studio-server.ts',
    what: 'the module’s own header',
    pattern: /page and the ([A-Za-z0-9-]+) acts the record may propose/,
  },
  {
    file: 'apps/continuity/src/studio-server.ts',
    what: 'the session’s capability comment',
    pattern: /one composed read and the ([A-Za-z0-9-]+) acts the record may propose/,
  },
  // Until increment 43 a ninth row anchored "the page itself, and the <n> acts
  // it can perform" in the same file — the one anchored source row whose site
  // was a printed string rather than a doc comment. That sentence now derives
  // both of its counts from STUDIO_ROUTES, so there is no literal left to
  // anchor, and a pattern over an interpolation would report a missing anchor
  // as a failure. The row went with the literal (ADR-0066 D-8); the five
  // anchored source rows that remain are doc comments, which cannot derive.
  {
    file: 'packages/core/src/capability-boundaries.test.ts',
    what: 'the Case-acceptance surface',
    pattern: /one of the served surface's ([A-Za-z0-9-]+)\s+acts/,
  },
  {
    file: 'packages/core/src/capability-boundaries.test.ts',
    what: 'guard 16’s clauses, judged by the compiler',
    pattern: /one composed read and the ([A-Za-z0-9-]+) acts the record may/,
  },
];

/** Each anchored claim, with what its site states — `null` when the anchor is gone. */
export function anchoredCountClaims(
  claims: readonly AnchoredCountClaim[],
  read: (file: string) => string,
): { site: string; stated: number | null }[] {
  return claims.map((claim) => {
    const match = claim.pattern.exec(plainText(read(claim.file)));
    return {
      site: `${claim.file} — ${claim.what}`,
      stated: match ? statedNumber(match[1] ?? '') : null,
    };
  });
}

/**
 * The served surface's own authority: the route list `studio-server.ts` exports.
 *
 * It is read out of the module's source rather than imported, exactly as the
 * wording-rule population is read out of `studio-wording.ts` — this lane reads
 * and never spawns, and a self-host claim does not pull an app's composition
 * into its own process to count a list.
 */
export function servedSurfaceCounts(source: string): { routes: number; acts: number } {
  const block = /export const STUDIO_ROUTES = \[([\s\S]*?)\] as const;/.exec(source)?.[1] ?? '';
  const entries = [...block.matchAll(/'([^']+)'/g)].map((match) => match[1] ?? '');
  return {
    routes: entries.length,
    acts: entries.filter((route) => route.startsWith('POST ')).length,
  };
}

/** The contract-version table in `current-architecture.md` §9. */
export function statedContractVersions(
  architecture: string,
): { contract: string; version: string }[] {
  const section = architecture.split('## 9. Contract versions')[1]?.split('\n## ')[0] ?? '';
  const rows: { contract: string; version: string }[] = [];
  for (const line of section.split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim());
    if (cells.length < 4) continue;
    const contract = (cells[1] ?? '').replace(/`/g, '');
    const version = (cells[2] ?? '').replace(/`/g, '');
    if (contract.length === 0 || /^-+$/.test(contract) || contract === 'Contract') continue;
    rows.push({ contract, version });
  }
  return rows;
}

// -------------------------------------------------------- the real measurements --

interface LedgerEvent {
  readonly type: string;
  readonly data: Record<string, unknown>;
}

async function ledgerEvents(): Promise<LedgerEvent[]> {
  const content = await readFile(
    join(repositoryRoot, '.continuity', 'ledger', 'events.jsonl'),
    'utf8',
  );
  return unwrapLedger(content) as LedgerEvent[];
}

/**
 * What the ledger holds. Signals are counted by **identity**, across both
 * vocabularies: the first epoch called the event `signal.accepted` and the
 * current one calls it `signal.captured` (ADR-0024 D-E), and a Signal recorded
 * under the historical name is still one Signal.
 */
export function recordCounts(events: readonly LedgerEvent[]): {
  signals: number;
  cases: number;
  runs: number;
} {
  const signals = new Set<string>();
  for (const event of events) {
    if (event.type !== 'signal.accepted' && event.type !== 'signal.captured') continue;
    const signal = event.data['signal'] as { signal_id?: string } | undefined;
    if (signal?.signal_id) signals.add(signal.signal_id);
  }
  return {
    signals: signals.size,
    cases: events.filter((event) => event.type === 'case.opened').length,
    runs: events.filter((event) => event.type === 'run.started').length,
  };
}

/**
 * The facts the reviewed TAP slice publishes: the completion conditions of the
 * self-hosted Case, which is the highest-numbered increment Case this
 * repository has committed. Each condition names one assertion by its
 * description, so the count of conditions **is** the count of published facts.
 */
async function selfHostedFactCount(): Promise<{ count: number; file: string }> {
  const dir = join(repositoryRoot, '.continuity', 'cases');
  const numbered = readdirSync(dir)
    .map((name) => ({ name, increment: Number(/^increment-(\d+)\.case\.json$/.exec(name)?.[1]) }))
    .filter((entry) => Number.isInteger(entry.increment))
    .sort((left, right) => left.increment - right.increment);
  const latest = numbered.at(-1);
  if (!latest) throw new Error('No increment Case is committed under .continuity/cases/.');
  const document = JSON.parse(await readFile(join(dir, latest.name), 'utf8')) as {
    completion_conditions?: readonly unknown[];
  };
  return { count: document.completion_conditions?.length ?? 0, file: latest.name };
}

/** The executor kinds the Procedure schema declares. The frozen alias is one kind, not two. */
function declaredExecutorKinds(): number {
  const schema = JSON.parse(
    readFileSync(
      join(repositoryRoot, 'packages', 'contracts', 'schemas', 'procedure-definition.schema.json'),
      'utf8',
    ),
  ) as { $defs: Record<string, { properties?: { executor?: unknown } }> };
  return Object.values(schema.$defs).filter((definition) => definition.properties?.executor).length;
}

/** The version a schema is written at today: its `const`, or the last of its `enum`. */
function writableSchemaVersion(schemaFile: string): string {
  const schema = JSON.parse(
    readFileSync(join(repositoryRoot, 'packages', 'contracts', 'schemas', schemaFile), 'utf8'),
  ) as { properties: { schema_version: { const?: string; enum?: readonly string[] } } };
  const declared = schema.properties.schema_version;
  return declared.const ?? declared.enum?.at(-1) ?? '';
}

/** Where each row of `current-architecture.md` §9 gets its answer. */
const CONTRACT_SOURCES: Readonly<Record<string, () => string>> = {
  'Event envelope': () => CURRENT_EVENT_SCHEMA_VERSION,
  'Run explanation': () => writableSchemaVersion('run-explanation.schema.json'),
  'Signal inspection': () => writableSchemaVersion('signal-inspection.schema.json'),
  'Case inspection': () => writableSchemaVersion('case-inspection.schema.json'),
  'Procedure definition': () => writableSchemaVersion('procedure-definition.schema.json'),
  'Check definition': () => writableSchemaVersion('check-definition.schema.json'),
  'Project Profile': () => writableSchemaVersion('project-profile.schema.json'),
  'Profile proposal': () => writableSchemaVersion('profile-proposal.schema.json'),
  'Profile diff': () => writableSchemaVersion('profile-diff.schema.json'),
  'Semantic convention': () => SEMCONV_VERSION,
};

function realRuleCount(noun: string): number {
  if (noun === 'guards') {
    // The guards became values in `C13` so that each could be shown to fail
    // (ADR-0052 D-F), so the count is the list's length rather than a line
    // shape. `check-boundaries.mjs` is the runner and declares no guard.
    return (GUARDS as readonly unknown[]).length;
  }
  if (noun === 'wording rules') {
    const source = readFileSync(
      join(repositoryRoot, 'packages', 'contracts', 'src', 'runtime', 'studio-wording.ts'),
      'utf8',
    );
    return source.split('\n').filter((line) => /^ {4}id: \d+,$/.test(line)).length;
  }
  const spec = readFileSync(
    join(repositoryRoot, 'docs', 'product', 'continuity-core-spec.md'),
    'utf8',
  );
  return spec.split('\n').filter((line) => /^\| \d+\s+\| [A-Z]/.test(line)).length;
}

// ------------------------------------ the claims, decided over this repository --

describe('self-hosting: no maintained document makes a checkably false claim', () => {
  it('README states the Signal, Case and Run counts the ledger holds', async () => {
    const readme = await readFile(join(repositoryRoot, 'README.md'), 'utf8');
    const stated = statedRecordCounts(readme);
    expect(stated, 'README no longer states its record counts in a readable shape').not.toBeNull();
    const real = recordCounts(await ledgerEvents());
    expect(
      stated,
      `README claims ${JSON.stringify(stated)}; the ledger holds ${JSON.stringify(real)}`,
    ).toEqual(real);
  });

  it('README states the number of facts the self-hosted Case declares', async () => {
    const readme = await readFile(join(repositoryRoot, 'README.md'), 'utf8');
    const stated = statedFactCount(readme);
    const { count, file } = await selfHostedFactCount();
    expect(stated, `README claims ${stated} facts; ${file} declares ${count}`).toBe(count);
  });

  it('every maintained document states the real number of self-hosting facts', async () => {
    const { count, file } = await selfHostedFactCount();
    const wrong: string[] = [];
    for (const path of maintainedDocuments()) {
      for (const stated of statedSelfHostingFactCounts(
        readFileSync(join(repositoryRoot, path), 'utf8'),
      )) {
        if (stated !== count) wrong.push(`${path} states ${stated}`);
      }
    }
    expect(wrong, `${file} declares ${count} facts`).toEqual([]);
  });

  it('every fact the increment Case names is an assertion this lane publishes', async () => {
    const { names, file } = await selfHostedFactNames();
    const published = laneAssertionDescriptions();
    expect(names.length, `${file} names no fact`).toBeGreaterThan(0);
    expect(
      names.filter((name) => !published.includes(name)),
      `${file} names an assertion tools/self-host/ does not publish`,
    ).toEqual([]);
  });

  it('current-architecture §2 states the ledger shape this repository holds', async () => {
    const architecture = readFileSync(
      join(repositoryRoot, 'docs', 'architecture', 'current-architecture.md'),
      'utf8',
    );
    const stated = statedLedgerShape(architecture);
    expect(stated, 'current-architecture §2 no longer states its ledger shape').not.toBeNull();
    const content = await readFile(
      join(repositoryRoot, '.continuity', 'ledger', 'events.jsonl'),
      'utf8',
    );
    const lines = content.split('\n').filter((line) => line.length > 0);
    const transitions = lines.filter((line) => line.startsWith('[')).length;
    const real = { transitions, events: unwrapLedger(content).length };
    expect(
      stated,
      `§2 claims ${JSON.stringify(stated)}; the ledger holds ${JSON.stringify(real)}`,
    ).toEqual(real);
  });

  it('every type-level-fixture count a maintained document states is the real one', () => {
    const real = realTypeFixtureCount();
    const wrong: string[] = [];
    for (const path of maintainedDocuments()) {
      for (const stated of statedTypeFixtureCounts(
        readFileSync(join(repositoryRoot, path), 'utf8'),
      )) {
        if (stated !== real) wrong.push(`${path} states ${stated}`);
      }
    }
    expect(wrong, `the capability-boundary files carry ${real} fixtures`).toEqual([]);
  });

  it('every semantic-convention version a maintained document states is the shipped one', () => {
    const wrong: string[] = [];
    for (const path of maintainedDocuments()) {
      for (const stated of statedSemconvVersions(
        readFileSync(join(repositoryRoot, path), 'utf8'),
      )) {
        if (stated !== SEMCONV_VERSION) wrong.push(`${path} states ${stated}`);
      }
    }
    expect(wrong, `the shipped convention is ${SEMCONV_VERSION}`).toEqual([]);
  });

  it('every executor tally a maintained document states is the number the schema declares', () => {
    const kinds = declaredExecutorKinds();
    const wrong: string[] = [];
    for (const path of maintainedDocuments()) {
      for (const stated of statedExecutorTallies(
        readFileSync(join(repositoryRoot, path), 'utf8'),
      )) {
        if (stated !== kinds) wrong.push(`${path} states ${stated}`);
      }
    }
    expect(wrong, `the Procedure schema declares ${kinds} executor kinds`).toEqual([]);
  });

  it('every contract version in current-architecture §9 is the one its source defines', () => {
    const architecture = readFileSync(
      join(repositoryRoot, 'docs', 'architecture', 'current-architecture.md'),
      'utf8',
    );
    const rows = statedContractVersions(architecture);
    expect(rows.length, 'current-architecture §9 lists no contract').toBeGreaterThan(0);
    const wrong: string[] = [];
    for (const row of rows) {
      const source = CONTRACT_SOURCES[row.contract];
      if (!source) {
        wrong.push(`${row.contract} has no source this check knows`);
        continue;
      }
      const real = source();
      if (row.version !== real)
        wrong.push(`${row.contract}: stated ${row.version}, defined ${real}`);
    }
    expect(wrong).toEqual([]);
  });

  it('the development loop states no banned model-recommendation form outside the two quoting sections', () => {
    const loop = readFileSync(
      join(repositoryRoot, 'docs', 'engineering', 'development-loop.md'),
      'utf8',
    );
    // The anchor: the section that owns the rule. Edited away, this fails
    // rather than going silent with nothing left to exempt.
    expect(
      loop.includes('\n## Choosing the model and effort'),
      'development-loop.md no longer carries §"Choosing the model and effort"',
    ).toBe(true);
    expect(bannedRecommendationForms(loop)).toEqual([]);
  });

  it('every stated guard, wording-rule and deferral-entry population is the real one', () => {
    const real: Readonly<Record<string, number>> = {
      guards: realRuleCount('guards'),
      'wording rules': realRuleCount('wording rules'),
      'deferral entries': realRuleCount('deferral entries'),
    };
    const claims = anchoredRuleCounts(
      readFileSync(
        join(repositoryRoot, 'docs', 'engineering', 'deferral-and-build-order-status.md'),
        'utf8',
      ),
      readFileSync(
        join(repositoryRoot, 'docs', 'engineering', 'agent-operating-contract.md'),
        'utf8',
      ),
    );
    const wrong = claims
      .filter((claim) => claim.stated !== real[claim.noun])
      .map((claim) =>
        claim.stated === null
          ? `${claim.site} no longer states ${claim.noun}`
          : `${claim.site} states ${claim.stated} ${claim.noun}, and there are ${real[claim.noun]}`,
      );
    expect(wrong).toEqual([]);
  });

  it('every stated served-route count is the number STUDIO_ROUTES declares', () => {
    const { routes } = servedSurfaceCounts(readRepositoryFile(SERVED_SURFACE_AUTHORITY));
    const wrong = anchoredCountClaims(SERVED_ROUTE_CLAIMS, readRepositoryFile)
      .filter((claim) => claim.stated !== routes)
      .map((claim) =>
        claim.stated === null
          ? `${claim.site} no longer states its route count`
          : `${claim.site} states ${claim.stated}`,
      );
    expect(wrong, `STUDIO_ROUTES declares ${routes} routes`).toEqual([]);
  });

  it('every stated served-act count is the number of acts STUDIO_ROUTES declares', () => {
    const { acts } = servedSurfaceCounts(readRepositoryFile(SERVED_SURFACE_AUTHORITY));
    const wrong = anchoredCountClaims(SERVED_ACT_CLAIMS, readRepositoryFile)
      .filter((claim) => claim.stated !== acts)
      .map((claim) =>
        claim.stated === null
          ? `${claim.site} no longer states its act count`
          : `${claim.site} states ${claim.stated}`,
      );
    expect(wrong, `STUDIO_ROUTES declares ${acts} acts`).toEqual([]);
  });
});

// ------------------------- each claim decision fails when its claim is false --

describe('self-hosting: each claims decision fails when the document lies', () => {
  it('reads a count as a word or as digits, and refuses anything else', () => {
    expect(statedNumber('eleven')).toBe(11);
    expect(statedNumber('30')).toBe(30);
    expect(statedNumber('several')).toBeNull();
    expect(statedNumber('thirty-seven')).toBe(37);
    expect(statedNumber('ninety-nine')).toBe(99);
    // A hyphenated phrase that is not a compound number stays unreadable, so a
    // sentence about `well-known` facts never becomes a count.
    expect(statedNumber('well-known')).toBeNull();
    expect(statedNumber('seven-thirty')).toBeNull();
    expect(statedNumber('twenty-zero')).toBeNull();
  });

  it('reads README’s record counts, and answers null when the sentence is gone', () => {
    expect(
      statedRecordCounts('…records 30 Signals, 32 human-authored Cases, and 30 authorized Runs.'),
    ).toEqual({ signals: 30, cases: 32, runs: 30 });
    expect(statedRecordCounts('records a great many things')).toBeNull();
  });

  it('reads README’s fact count through markdown emphasis', () => {
    expect(statedFactCount('The reviewed TAP slice publishes **eleven facts**, and the two')).toBe(
      11,
    );
    expect(statedFactCount('The reviewed TAP slice publishes ten facts')).toBe(10);
    expect(statedFactCount('nothing of the kind')).toBeNull();
  });

  it('finds every semantic-convention version a document states', () => {
    expect(statedSemconvVersions('identified as `continuity.semconv/0.2.0` (0.1.0 plus)')).toEqual([
      'continuity.semconv/0.2.0',
    ]);
    expect(statedSemconvVersions('no version here')).toEqual([]);
  });

  it('finds executor tallies and ignores the same noun without a number', () => {
    expect(statedExecutorTallies('three typed executors, the bounded TAP-subset')).toEqual([3]);
    expect(statedExecutorTallies('**Five typed executors**, a closed set')).toEqual([5]);
    expect(statedExecutorTallies('five executors without a special case')).toEqual([5]);
    expect(statedExecutorTallies('a small set of typed executors')).toEqual([]);
  });

  it('reads the two population sentences, and answers null when one is gone', () => {
    const claims = anchoredRuleCounts(
      'Nineteen guards, eighteen wording rules and twenty deferral entries have accumulated with',
      '12. `pnpm guards` — **nineteen** guards, guard 1 at **zero** exceptions',
    );
    expect(claims.map((claim) => claim.stated)).toEqual([19, 18, 20, 19]);
    // A subset count is not a population claim, and is not read as one.
    const subsets = anchoredRuleCounts(
      'Three boundary guards keep the other halves; twelve wording rules in one place.',
      'Four deferral entries are a not-yet-needed defence, and two guards say so.',
    );
    expect(subsets.map((claim) => claim.stated)).toEqual([null, null]);
    expect(subsets.map((claim) => claim.noun)).toEqual([
      'the accumulation sentence',
      'the `pnpm guards` verification item',
    ]);
  });

  it('finds a banned recommendation form outside the quoting sections, and not inside one', () => {
    const offending = [
      '## Design sessions',
      '- Recommended model: the strongest available, at high or extra-high effort.',
      '',
      '## Closing a session',
      'A range ("high or extra-high") and a class ("the strongest available")',
    ].join('\n');
    const found = bannedRecommendationForms(offending);
    expect(found).toHaveLength(2);
    expect(found[0]).toContain('§"Design sessions"');
    // Only the quoting sections are exempt; a preamble is not.
    expect(bannedRecommendationForms('the strongest available model')).toHaveLength(1);
    expect(
      bannedRecommendationForms(
        ['## Choosing the model and effort', 'the class ("the strongest available")'].join('\n'),
      ),
    ).toEqual([]);
  });

  it('reads the contract table, and stops at the next section', () => {
    const rows = statedContractVersions(
      [
        '## 9. Contract versions',
        '',
        '| Contract       | Version |',
        '| -------------- | ------- |',
        '| Event envelope | 0.9.0   |',
        '',
        '## 10. Measured baseline',
        '',
        '| Metric | Baseline |',
        '| ------ | -------- |',
        '| ADRs   | 41       |',
      ].join('\n'),
    );
    expect(rows).toEqual([{ contract: 'Event envelope', version: '0.9.0' }]);
  });

  it('counts Signal identities across both vocabularies, and never twice', () => {
    const events = [
      { type: 'signal.accepted', data: { signal: { signal_id: 'sig-a' } } },
      { type: 'signal.captured', data: { signal: { signal_id: 'sig-b' } } },
      { type: 'signal.deduplicated', data: { fingerprint: 'f' } },
      { type: 'case.opened', data: {} },
      { type: 'case.opened', data: {} },
      { type: 'run.started', data: {} },
    ];
    expect(recordCounts(events)).toEqual({ signals: 2, cases: 2, runs: 1 });
  });

  it('reads the self-hosting fact count in both shapes, and answers nothing otherwise', () => {
    expect(
      statedSelfHostingFactCounts('The reviewed TAP slice publishes **eleven facts**, and each'),
    ).toEqual([11]);
    expect(statedSelfHostingFactCounts('one of its eleven self-hosting facts asserts')).toEqual([
      11,
    ]);
    expect(statedSelfHostingFactCounts('`pnpm test:tap` — **twelve** self-hosting facts')).toEqual([
      12,
    ]);
    // Two standing lane-7 facts is a different sentence about a different thing.
    expect(statedSelfHostingFactCounts('Two standing lane-7 facts every session')).toEqual([]);
  });

  it('finds the assertions this lane publishes, and one it does not', () => {
    const published = laneAssertionDescriptions();
    expect(published.length).toBeGreaterThan(10);
    expect(published).toContain('nothing outside .continuity is uncommitted in the working tree');
    expect(published).not.toContain('a fact nobody wrote');
  });

  it('reads the ledger shape §2 states, and answers null when the sentence is gone', () => {
    expect(
      statedLedgerShape(
        'interior corruption. On this repository: 596 transition lines, 792 events',
      ),
    ).toEqual({ transitions: 596, events: 792 });
    expect(
      statedLedgerShape('On this repository: **596** transition lines, **792** events'),
    ).toEqual({ transitions: 596, events: 792 });
    expect(statedLedgerShape('the ledger is long')).toBeNull();
  });

  it('finds type-level-fixture counts as words and as digits, and nothing else', () => {
    expect(
      statedTypeFixtureCounts('and thirty-seven type-level fixtures fail compilation'),
    ).toEqual([37]);
    expect(statedTypeFixtureCounts('and thirty type-level fixtures fail compilation')).toEqual([
      30,
    ]);
    expect(statedTypeFixtureCounts('37 type-level fixtures, executed by `pnpm typecheck`')).toEqual(
      [37],
    );
    expect(statedTypeFixtureCounts('type-level fixtures that nobody counted')).toEqual([]);
  });

  it('counts a directive line and not a mention of one', () => {
    expect(
      countDirectives(
        [
          ' * a `@ts-expect-error` directive **is** the assertion, and `pnpm typecheck`',
          '  // @ts-expect-error - C10: the poll holds no publication capability',
          '    // @ts-expect-error — the manifest is plain JavaScript',
          'const x = 1;',
        ].join('\n'),
      ),
    ).toBe(2);
    expect(countDirectives('')).toBe(0);
  });

  it('counts the routes and the acts from the one list that declares them', () => {
    const source = [
      'export const STUDIO_ROUTES = [',
      "  'GET /?k=<token>',",
      "  'GET /',",
      "  'POST /case/opening',",
      "  'POST /run/start',",
      '] as const;',
      "export const ACCEPTANCE_ROUTE = '/decision/case-acceptance';",
    ].join('\n');
    expect(servedSurfaceCounts(source)).toEqual({ routes: 4, acts: 2 });
    // A list nobody exports is no authority, and the count is not guessed at.
    expect(servedSurfaceCounts('const other = [];')).toEqual({ routes: 0, acts: 0 });
  });

  it('reads an anchored count claim, and answers null when its anchor is edited away', () => {
    const claims = [
      { file: 'a.md', what: 'the anchor', pattern: /There are ([A-Za-z0-9-]+) exact routes/ },
      { file: 'b.md', what: 'the missing one', pattern: /Served Studio performs ([A-Za-z0-9-]+)/ },
    ];
    const read = (file: string) =>
      file === 'a.md' ? 'There are **nine** exact routes here.' : 'This sentence was rewritten.';
    expect(anchoredCountClaims(claims, read)).toEqual([
      { site: 'a.md — the anchor', stated: 9 },
      { site: 'b.md — the missing one', stated: null },
    ]);
  });

  it('the currency inventory is exempt, and nothing else maintained is', () => {
    const scanned = maintainedDocuments();
    expect(scanned).toContain('README.md');
    expect(scanned).toContain('packages/runtime/src/index.ts');
    expect(scanned).toContain('docs/architecture/current-architecture.md');
    expect(scanned).not.toContain('docs/engineering/doc-currency-inventory.md');
    // Immutable records and dated snapshots are never scanned at all — except
    // the active index, which is the one maintained file among them.
    expect(scanned).toContain('docs/decisions/README.md');
    expect(
      scanned.filter((path) => path.startsWith('docs/decisions/') && !path.endsWith('README.md')),
    ).toEqual([]);
    expect(scanned.some((path) => path.startsWith('docs/review/'))).toBe(false);
    expect(scanned.some((path) => path.startsWith('docs/evidence/'))).toBe(false);
    // The product's own records state what was true when a human wrote them.
    expect(scanned.some((path) => path.startsWith('.continuity/'))).toBe(false);
  });
});

describe('self-hosting: a maintained document’s attribute table is the shipped allowlist', () => {
  /**
   * Moved here by `C13`, unchanged (ADR-0052 D-A.4). It lived in
   * `packages/contracts/src/runtime/semconv.test.ts` and read
   * `docs/architecture/target-architecture.md` from a package unit test, which
   * made a contracts-package proof depend on this repository's own prose and
   * unrunnable in any other clone. What it asserts is a documentation-currency
   * claim, and this file is where those are decided.
   *
   * The review-draft table writes shared prefixes as shorthand, for example
   * `` `continuity.procedure.id` / `.version` ``. Both forms are collected so
   * the assertion compares the allowlist against the document rather than
   * against itself.
   */
  function documentedAttributes(): { full: Set<string>; shorthand: Set<string> } {
    const architecture = readFileSync(
      join(repositoryRoot, 'docs', 'architecture', 'target-architecture.md'),
      'utf8',
    );
    const full = new Set<string>();
    const shorthand = new Set<string>();
    for (const line of architecture.split('\n')) {
      if (!line.startsWith('| `continuity.') && !line.startsWith('| `gen_ai.')) continue;
      for (const [, token] of line.matchAll(/`([^`]+)`/g)) {
        if (token === undefined) continue;
        if (token.startsWith('continuity.') || token.startsWith('gen_ai.')) full.add(token);
        else if (token.startsWith('.')) shorthand.add(token);
      }
    }
    return { full, shorthand };
  }

  it('matches the attributes documented in the target architecture', () => {
    const { full, shorthand } = documentedAttributes();
    const allowlisted = new Set(Object.keys(continuityAttributeAllowlist));

    expect(full.size).toBeGreaterThan(0);
    expect(shorthand.size).toBeGreaterThan(0);

    // Nothing documented is missing from the allowlist.
    for (const attribute of full) {
      expect(allowlisted.has(attribute), `documented but not allowlisted: ${attribute}`).toBe(true);
    }

    // Nothing is allowlisted that the document does not name, either in full or
    // through one of its documented shorthand suffixes.
    for (const attribute of allowlisted) {
      const documented =
        full.has(attribute) || [...shorthand].some((suffix) => attribute.endsWith(suffix));
      expect(documented, `allowlisted but undocumented: ${attribute}`).toBe(true);
    }
  });
});
