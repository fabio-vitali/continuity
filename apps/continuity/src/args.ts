import type { CapturePolicy, PresentationVerbosity } from '@continuity/contracts/runtime';
// The one fact this parser states about served mode is stated by the page, the
// banner and `--help` too, so it is read rather than written (ADR-0065 D-1).
// A usage refusal keeps its own opening and its own closing around the clause.
import { SERVED_SURFACE_WRITES_NO_FILE } from '@continuity/contracts/studio-capability';
import { UsageError, type ReviewedCommandBounds } from '@continuity/core';

/**
 * A hand-rolled parser, kept small on purpose. There is exactly one
 * output-format flag (`--format`, global, defaulting to `text`); a second one
 * would be a second way to say the same thing.
 */

export interface GlobalOptions {
  readonly project: string;
  readonly format: 'text' | 'json';
  readonly verbosity: PresentationVerbosity;
  readonly capture: CapturePolicy;
  readonly actor: string;
  readonly idempotencyKey: string | null;
}

export interface DefinitionRef {
  readonly id: string;
  readonly version: string;
}

export type Command =
  | { readonly kind: 'help' }
  | { readonly kind: 'version' }
  | {
      readonly kind: 'init';
      readonly accept: boolean;
      readonly reason: string | null;
      readonly testScript: string | null;
      readonly bindCommands: readonly string[];
      /**
       * The bounds a human reviewed, keyed by the binding name — `test`
       * included. Deliberately not worker-specific: a worker is not a type in
       * this product, it is a binding a Procedure happens to name as
       * `worker_ref` (ADR-0026 D-D).
       */
      readonly commandBounds: Readonly<Record<string, ReviewedCommandBounds>>;
    }
  | { readonly kind: 'signal-submit'; readonly source: string }
  /**
   * One positional argument, in the provider's own name shape. One flag beyond
   * the globals — `--every <seconds>`, the resident form (ADR-0057 D-A): the
   * same poll, fired in the foreground once per interval until the person
   * stops the process. Everything else a connector could carry — a cursor, a
   * filter, a mapping, a second page — stays deferred (ADR-0028 D-A).
   */
  | { readonly kind: 'poll'; readonly container: string; readonly everySeconds: number | null }
  | ({ readonly kind: 'case-open'; readonly fromSignal: string } & (
      | { readonly from: string }
      | {
          readonly from?: undefined;
          readonly title: string;
          readonly outcome: string;
          readonly condition: string;
          readonly check: DefinitionRef;
          readonly params: Readonly<Record<string, string>>;
        }
    ))
  | {
      readonly kind: 'case-accept';
      readonly caseId: string;
      readonly reason: string;
      /**
       * The publish grant, and the only way one can exist: a second entry in the
       * Decision's `scope`, naming the repository's own remote. No default, no
       * inference, no promotion (ADR-0029 D-B).
       */
      readonly mayPublish: boolean;
    }
  | { readonly kind: 'procedure-accept'; readonly path: string; readonly reason: string }
  | { readonly kind: 'brief-accept'; readonly path: string; readonly reason: string }
  | ({ readonly kind: 'run-start' } & (
      | {
          readonly caseId: string;
          readonly procedure: DefinitionRef;
          readonly resumeRunId?: undefined;
          /** Where a delegated run's observed diff is handed over. Unset, it evaporates. */
          readonly diffOut: string | null;
        }
      | {
          /**
           * A continuation of an interrupted Run (ADR-0034 D-L). `--resume` is a
           * **flag on `run start`**, exactly as `--serve`, `--may-publish` and
           * `--diff-out` are flags — there is no `run resume` verb, and the CLI
           * verb budget does not move.
           *
           * It is alone: the Case and the Procedure version come from the
           * resumed Run's own record.
           */
          readonly resumeRunId: string;
          readonly caseId?: undefined;
          readonly procedure?: undefined;
          readonly diffOut?: undefined;
        }
    ))
  | { readonly kind: 'inference-brief'; readonly caseId: string; readonly procedure: DefinitionRef }
  | {
      readonly kind: 'agent-submit';
      readonly caseId: string;
      readonly procedure: DefinitionRef;
      readonly stepId: string | null;
      readonly citations: readonly string[];
      readonly reportedModel: string;
      readonly overwrite: boolean;
    }
  /**
   * The second surface, and the only CLI verb increment 23 added. It reads and
   * renders; it takes no lock, and in its two reading modes it records nothing
   * (ADR-0031 D-F).
   *
   * `--serve` is a **flag, not a verb** (ADR-0033 D-C): it names the act rather
   * than the encoding, and it is the mode in which the page can record one
   * thing — the Decision that accepts a Case a person has read. The three modes
   * are mutually exclusive, and any combination is a usage error.
   */
  | { readonly kind: 'studio'; readonly out: string | null; readonly serve: boolean }
  | { readonly kind: 'list'; readonly what: 'signals' | 'cases' | 'runs' }
  /**
   * No arguments beyond the globals. It reads this project's committed ledger
   * history and judges it; there is nothing to choose, and a flag that let a
   * caller choose which revisions to check would be a flag that lets them pass
   * (ADR-0052 D-G).
   */
  | { readonly kind: 'verify-history' }
  | {
      readonly kind: 'inspect';
      readonly what: 'signal' | 'case' | 'run';
      readonly id: string;
    };

export interface ParsedInvocation {
  readonly options: GlobalOptions;
  readonly command: Command;
}

const FORMATS = ['text', 'json'] as const;
const VERBOSITIES = ['quiet', 'normal', 'detailed', 'diagnostic'] as const;
const CAPTURES = ['minimal', 'standard', 'diagnostic'] as const;

function oneOf<T extends string>(name: string, value: string, allowed: readonly T[]): T {
  if ((allowed as readonly string[]).includes(value)) return value as T;
  throw new UsageError(`--${name} must be one of: ${allowed.join(', ')}. Received "${value}".`);
}

function parseDefinitionRef(flag: string, value: string): DefinitionRef {
  const [id, version] = value.split('@');
  if (!id || !version) {
    throw new UsageError(`--${flag} expects <id>@<version>, for example official.thing@1.0.0.`);
  }
  return { id, version };
}

class FlagBag {
  // `null` marks a flag written without a value. Reporting that is deferred
  // until the flag is read, so an unknown option is reported as unknown rather
  // than as a missing value.
  readonly #flags = new Map<string, (string | null)[]>();
  readonly positionals: string[] = [];

  constructor(argv: readonly string[]) {
    for (let index = 0; index < argv.length; index += 1) {
      const token = argv[index];
      if (token === undefined) continue;
      if (!token.startsWith('--')) {
        this.positionals.push(token);
        continue;
      }
      const [name, inline] = splitFlag(token.slice(2));
      if (BOOLEAN_FLAGS.has(name)) {
        this.#push(name, inline ?? 'true');
        continue;
      }
      const next = argv[index + 1];
      const value = inline ?? (next !== undefined && !next.startsWith('--') ? next : null);
      if (inline === undefined && value !== null) index += 1;
      this.#push(name, value);
    }
  }

  #push(name: string, value: string | null): void {
    const existing = this.#flags.get(name);
    if (existing) existing.push(value);
    else this.#flags.set(name, [value]);
  }

  has(name: string): boolean {
    return this.#flags.has(name);
  }

  all(name: string): string[] {
    return (this.#flags.get(name) ?? []).map((value) => this.#value(name, value));
  }

  optional(name: string): string | null {
    const values = this.#flags.get(name);
    if (!values || values.length === 0) return null;
    if (values.length > 1) throw new UsageError(`--${name} was given more than once.`);
    return this.#value(name, values[0]);
  }

  #value(name: string, value: string | null | undefined): string {
    if (value === null || value === undefined) throw new UsageError(`--${name} expects a value.`);
    return value;
  }

  required(name: string): string {
    const value = this.optional(name);
    if (value === null) throw new UsageError(`--${name} is required.`);
    return value;
  }

  rejectUnknown(allowed: readonly string[]): void {
    for (const name of this.#flags.keys()) {
      if (!allowed.includes(name)) throw new UsageError(`Unknown option --${name}.`);
    }
  }
}

const BOOLEAN_FLAGS = new Set(['accept', 'help', 'version', 'overwrite', 'may-publish', 'serve']);

function splitFlag(token: string): [string, string | undefined] {
  const equals = token.indexOf('=');
  return equals === -1 ? [token, undefined] : [token.slice(0, equals), token.slice(equals + 1)];
}

const GLOBAL_FLAGS = ['project', 'format', 'verbosity', 'capture', 'actor', 'idempotency-key'];

/**
 * The least a resident poll waits between firings (ADR-0057 D-A). A poll asks
 * somebody else's tracker; the floor is stated in the help text, and adaptive
 * behavior — backoff, jitter, a schedule that learns — is deliberately not
 * built.
 */
export const POLL_INTERVAL_FLOOR_SECONDS = 5;

export function parseArguments(
  argv: readonly string[],
  cwd: string,
  defaultActor: string,
): ParsedInvocation {
  const bag = new FlagBag(argv);

  // Global options are read only after the command has rejected any option it
  // does not accept, so `--json` is reported as unknown rather than as a
  // well-known flag missing its value.
  const globals = (): GlobalOptions => ({
    project: bag.optional('project') ?? cwd,
    format: oneOf('format', bag.optional('format') ?? 'text', FORMATS),
    verbosity: oneOf('verbosity', bag.optional('verbosity') ?? 'normal', VERBOSITIES),
    capture: oneOf('capture', bag.optional('capture') ?? 'standard', CAPTURES),
    actor: bag.optional('actor') ?? defaultActor,
    idempotencyKey: bag.optional('idempotency-key'),
  });

  const [first, second, third] = bag.positionals;

  // `--version` and `--help` win over everything, including an absent command.
  if (bag.has('version') || first === 'version') {
    return { options: globals(), command: { kind: 'version' } };
  }
  if (bag.has('help') || first === 'help' || first === undefined) {
    return { options: globals(), command: { kind: 'help' } };
  }

  switch (first) {
    case 'init': {
      bag.rejectUnknown([
        ...GLOBAL_FLAGS,
        'accept',
        'reason',
        'test-script',
        'bind-command',
        ...BOUND_FLAGS.map((entry) => entry.flag),
      ]);
      const accept = bag.has('accept');
      const reason = bag.optional('reason');
      if (accept && !reason) {
        throw new UsageError(
          'Accepting a Project Profile records a Decision, so it requires --reason <code>.',
        );
      }
      if (!accept && reason) {
        throw new UsageError('--reason applies only to `continuity init --accept`.');
      }
      const testScript = bag.optional('test-script');
      if (testScript !== null && testScript.length === 0) {
        throw new UsageError('--test-script expects the name of a script package.json declares.');
      }
      const bindCommands = bag.all('bind-command');
      if (bindCommands.some((name) => name.length === 0)) {
        throw new UsageError('--bind-command expects the name of a script package.json declares.');
      }
      return {
        options: globals(),
        command: {
          kind: 'init',
          accept,
          reason,
          testScript,
          bindCommands,
          commandBounds: parseCommandBounds(bag),
        },
      };
    }

    case 'signal': {
      if (second !== 'submit') throw new UsageError('Usage: continuity signal submit <file|->');
      bag.rejectUnknown(GLOBAL_FLAGS);
      if (!third) throw new UsageError('Usage: continuity signal submit <file|->');
      return { options: globals(), command: { kind: 'signal-submit', source: third } };
    }

    case 'poll': {
      bag.rejectUnknown([...GLOBAL_FLAGS, 'every']);
      if (!second)
        throw new UsageError('Usage: continuity poll <owner>/<repo> [--every <seconds>]');
      if (third !== undefined) {
        throw new UsageError(
          'A poll reads one container. Run it again for another; nothing here follows a list.',
        );
      }
      const every = bag.optional('every');
      if (every === null) {
        return {
          options: globals(),
          command: { kind: 'poll', container: second, everySeconds: null },
        };
      }
      // The resident form's one number (ADR-0057 D-A): a scheduler around one
      // short command needs exactly one, and the floor keeps a schedule from
      // becoming a hammer on somebody else's tracker.
      const seconds = Number(every);
      if (!Number.isInteger(seconds)) {
        throw new UsageError(
          `--every expects a whole number of seconds, at least ${POLL_INTERVAL_FLOOR_SECONDS}. ` +
            `Received "${every}".`,
        );
      }
      if (seconds < POLL_INTERVAL_FLOOR_SECONDS) {
        throw new UsageError(
          `--every waits at least ${POLL_INTERVAL_FLOOR_SECONDS} seconds between firings — a ` +
            `poll asks somebody else's tracker, and asking it more often than that is a hammer, ` +
            `not a schedule. Received "${every}".`,
        );
      }
      if (bag.optional('format') === 'json') {
        throw new UsageError(
          '`--every` and `--format json` are two different acts, so they are not combined. ' +
            '`--format json` prints one document for a program to read; `--every` is a foreground ' +
            'schedule a person watches. Run `continuity poll <owner>/<repo> --format json` from ' +
            'your own scheduler instead.',
        );
      }
      return {
        options: globals(),
        command: { kind: 'poll', container: second, everySeconds: seconds },
      };
    }

    case 'case': {
      if (second === 'open') {
        bag.rejectUnknown([
          ...GLOBAL_FLAGS,
          'from-signal',
          'from',
          'title',
          'outcome',
          'condition',
          'check',
          'param',
        ]);
        const fromSignal = bag.required('from-signal');
        const from = bag.optional('from');
        if (from !== null) {
          // The proposal document carries the title, the outcome, and every
          // completion condition; the flag form's fields would be a second,
          // conflicting source, so they are refused rather than silently ignored.
          for (const flag of ['title', 'outcome', 'condition', 'check', 'param']) {
            if (bag.has(flag)) {
              throw new UsageError(
                `--${flag} is not used with --from; the proposal file carries it.`,
              );
            }
          }
          return { options: globals(), command: { kind: 'case-open', fromSignal, from } };
        }
        return {
          options: globals(),
          command: {
            kind: 'case-open',
            fromSignal,
            title: bag.required('title'),
            outcome: bag.required('outcome'),
            condition: bag.required('condition'),
            check: parseDefinitionRef('check', bag.required('check')),
            params: parseParams(bag.all('param')),
          },
        };
      }
      if (second === 'accept') {
        bag.rejectUnknown([...GLOBAL_FLAGS, 'reason', 'may-publish']);
        if (!third) throw new UsageError('Usage: continuity case accept <case-id> --reason <code>');
        return {
          options: globals(),
          command: {
            kind: 'case-accept',
            caseId: third,
            reason: bag.required('reason'),
            mayPublish: bag.has('may-publish'),
          },
        };
      }
      throw new UsageError('Usage: continuity case <open|accept> …');
    }

    case 'procedure': {
      if (second !== 'accept') {
        throw new UsageError('Usage: continuity procedure accept <path> --reason <code>');
      }
      bag.rejectUnknown([...GLOBAL_FLAGS, 'reason']);
      if (!third) {
        throw new UsageError('Usage: continuity procedure accept <path> --reason <code>');
      }
      return {
        options: globals(),
        command: { kind: 'procedure-accept', path: third, reason: bag.required('reason') },
      };
    }

    case 'brief': {
      if (second !== 'accept') {
        throw new UsageError('Usage: continuity brief accept <path> --reason <code>');
      }
      bag.rejectUnknown([...GLOBAL_FLAGS, 'reason']);
      if (!third) {
        throw new UsageError('Usage: continuity brief accept <path> --reason <code>');
      }
      return {
        options: globals(),
        command: { kind: 'brief-accept', path: third, reason: bag.required('reason') },
      };
    }

    case 'run': {
      if (second === 'resume') {
        throw new UsageError(
          'Continuing an interrupted Run is `continuity run start --resume <run-id>`. There is ' +
            'no `run resume` verb: a resumption starts a Run, so it is the same verb with a flag ' +
            'on it, exactly as `--may-publish` and `--diff-out` are flags.',
        );
      }
      if (second !== 'start')
        throw new UsageError('Usage: continuity run start --case <id> --procedure <id@version>');
      bag.rejectUnknown([...GLOBAL_FLAGS, 'case', 'procedure', 'diff-out', 'resume']);
      const resume = bag.optional('resume');
      if (resume !== null) {
        // `--resume` is alone. The Case and the Procedure version come from the
        // resumed Run's own record, which *is* "what was reviewed is what
        // runs": asking a person to retype what the record already pins adds
        // nothing and invites a mismatch the product would have to adjudicate
        // (ADR-0034 D-L).
        for (const flag of ['case', 'procedure']) {
          if (bag.has(flag)) {
            throw new UsageError(
              `--${flag} is not used with --resume. A resumption is bound to the Case and the ` +
                'Procedure version the Run it continues recorded, not to what is typed now — ' +
                'that is what "what was reviewed is what runs" means across a continuation.',
            );
          }
        }
        // Refused by name rather than left silently inert, and the reason moved
        // on 2026-07-31 (ADR-0048 D-L). A delegated Procedure **can** now be
        // continued — but a continuation **restores** the delegation from the
        // artifact the record names rather than performing it, so it observes no
        // diff and has none to hand over. The one the origin Run observed is
        // Proof on its own record.
        if (bag.has('diff-out')) {
          throw new UsageError(
            '--diff-out names the file that receives the diff a delegated run observed, and a ' +
              'continuation observes none: it restores the candidate its predecessor recorded ' +
              'rather than delegating again, so no worker runs and no diff is taken. The diff ' +
              'the interrupted Run observed is Proof on its record — read it with `continuity ' +
              'inspect run <run-id>`.',
          );
        }
        if (resume.length === 0) {
          throw new UsageError('--resume expects the id of the interrupted Run to continue.');
        }
        return { options: globals(), command: { kind: 'run-start', resumeRunId: resume } };
      }
      return {
        options: globals(),
        command: {
          kind: 'run-start',
          caseId: bag.required('case'),
          procedure: parseDefinitionRef('procedure', bag.required('procedure')),
          diffOut: bag.optional('diff-out'),
        },
      };
    }

    // `inference brief` renders what a pending `inference` step needs. It was
    // `agent brief` until increment 17, when the Brief became a noun of its own
    // and the word had to mean one thing (ADR-0025 D-B). No committed record
    // pins a command name, so no alias exists and none is wanted.
    case 'inference': {
      if (second !== 'brief') {
        throw new UsageError(
          'Usage: continuity inference brief <case-id> --procedure <id@version>',
        );
      }
      bag.rejectUnknown([...GLOBAL_FLAGS, 'procedure']);
      if (!third) {
        throw new UsageError(
          'Usage: continuity inference brief <case-id> --procedure <id@version>',
        );
      }
      return {
        options: globals(),
        command: {
          kind: 'inference-brief',
          caseId: third,
          procedure: parseDefinitionRef('procedure', bag.required('procedure')),
        },
      };
    }

    case 'agent': {
      if (second === 'brief') {
        throw new UsageError(
          '`continuity agent brief` is now `continuity inference brief`. A Brief is the ' +
            'digest-pinned Markdown a delegated worker is given (`continuity brief accept`), and ' +
            'the word means that and nothing else; what a pending `inference` step needs is the ' +
            'inference brief.',
        );
      }
      if (second === 'submit') {
        bag.rejectUnknown([
          ...GLOBAL_FLAGS,
          'case',
          'procedure',
          'step',
          'cite',
          'reported-model',
          'overwrite',
        ]);
        return {
          options: globals(),
          command: {
            kind: 'agent-submit',
            caseId: bag.required('case'),
            procedure: parseDefinitionRef('procedure', bag.required('procedure')),
            stepId: bag.optional('step'),
            // Zero --cite flags is a valid, blocking submission: the agent
            // looked and found nothing that bears on the Case.
            citations: bag.all('cite'),
            reportedModel: bag.required('reported-model'),
            overwrite: bag.has('overwrite'),
          },
        };
      }
      throw new UsageError('Usage: continuity agent submit …');
    }

    case 'studio': {
      bag.rejectUnknown([...GLOBAL_FLAGS, 'out', 'serve']);
      if (second !== undefined) {
        throw new UsageError(
          'Usage: continuity studio [--out <path>] [--format json] [--serve]. It takes no ' +
            'subcommand: there is one page, and it is a reading of the whole record.',
        );
      }
      const out = bag.optional('out');
      if (out !== null && out.length === 0) {
        throw new UsageError('--out expects a path to write the page to.');
      }
      // Three modes, and they are mutually exclusive because they are three
      // different acts rather than three encodings of one (ADR-0033 D-C).
      const serve = bag.has('serve');
      if (serve && bag.optional('format') === 'json') {
        // **This message stated a number, and the number had been false since
        // increment 32** (ADR-0065 D-1). It said the served page performs "one
        // act", which was true when increment 25 wrote it and stopped being
        // true three widenings later; no test named the string, and no
        // instrument reads a count out of source. It states no number now, and
        // that is the fix rather than a pin: the acts have exactly one
        // statement, `STUDIO_ROUTES`, and a count in prose beside it is a copy.
        throw new UsageError(
          '`--serve` and `--format json` are two different acts, so they are not combined. ' +
            '`--format json` prints the snapshot and exits; `--serve` serves the page and the ' +
            'acts the record proposes until you stop it, and prints nothing to pipe.',
        );
      }
      if (serve && out !== null) {
        throw new UsageError(
          `\`--serve\` ${SERVED_SURFACE_WRITES_NO_FILE}, so there is nothing for \`--out\` to ` +
            'name. Run `continuity studio --out <path>` to write the page, or `continuity studio ' +
            '--serve` to serve it.',
        );
      }
      return { options: globals(), command: { kind: 'studio', out, serve } };
    }

    case 'verify-history': {
      bag.rejectUnknown(GLOBAL_FLAGS);
      if (second !== undefined) {
        throw new UsageError('Usage: continuity verify-history');
      }
      return { options: globals(), command: { kind: 'verify-history' } };
    }

    case 'list': {
      bag.rejectUnknown(GLOBAL_FLAGS);
      if (second !== 'signals' && second !== 'cases' && second !== 'runs') {
        throw new UsageError('Usage: continuity list <signals|cases|runs>');
      }
      return { options: globals(), command: { kind: 'list', what: second } };
    }

    case 'inspect': {
      bag.rejectUnknown(GLOBAL_FLAGS);
      if (second !== 'signal' && second !== 'case' && second !== 'run') {
        throw new UsageError('Usage: continuity inspect <signal|case|run> <id>');
      }
      if (!third) throw new UsageError('Usage: continuity inspect <signal|case|run> <id>');
      return { options: globals(), command: { kind: 'inspect', what: second, id: third } };
    }

    default:
      throw new UsageError(`Unknown command "${first}". Run \`continuity --help\`.`);
  }
}

/**
 * The reviewed-bound flags, one per value a `CommandSpec` has carried since
 * increment 1. Each names the binding it applies to, `test` included, and
 * there is no worker vocabulary anywhere in the surface: a worker-only flag
 * would be the worker profile deferral entry 4 keeps deferred (ADR-0026 D-D).
 *
 * `argv` has no flag and will not get one — it comes from the project's own
 * declared script, and the scanner narrows a project's declarations rather
 * than extending them.
 */
const BOUND_FLAGS = [
  { flag: 'command-timeout', field: 'timeoutMs', unit: 'a whole number of milliseconds' },
  { flag: 'command-output-bytes', field: 'maxOutputBytes', unit: 'a whole number of bytes' },
  { flag: 'command-env', field: 'envAllowlist', unit: 'a comma-separated list of variable names' },
  // The worker declaration, in three parts (ADR-0058 D-E). They carry the
  // `worker` vocabulary that ADR-0026 D-D kept out of the three above, and the
  // reason is worth stating rather than glossing: what that rule refused was a
  // worker-only **review surface** — a second path by which a worker binding is
  // reviewed — and that is untouched, because every flag here still names its
  // binding and the three bounds above still apply to every binding, `test`
  // included. What is worker-named is a declaration that is **refused on
  // `test` by name**, so it could never have been a bound every binding shares.
  // A flag whose name differed from the field it sets is the drift ADR-0041 D-D
  // exists to end.
  { flag: 'worker-model', field: 'workerModelCatalogId', unit: 'a Model Catalog tier id' },
  { flag: 'worker-effort', field: 'workerModelEffort', unit: 'one declared effort' },
  {
    flag: 'worker-model-justification',
    field: 'workerModelJustification',
    unit: 'one line saying why this is the cheapest adequate tier',
  },
] as const;

/**
 * Parse `--command-<something> <binding>=<value>`, repeatable, into the bounds
 * keyed by binding name. Only the shape is judged here; whether the binding
 * exists and whether the value is inside `command-spec`'s ceilings is the
 * scanner's, so `init` and `init --accept` refuse identically.
 */
function parseCommandBounds(bag: FlagBag): Record<string, ReviewedCommandBounds> {
  const bounds: Record<
    string,
    { -readonly [K in keyof ReviewedCommandBounds]: ReviewedCommandBounds[K] }
  > = {};
  for (const { flag, field, unit } of BOUND_FLAGS) {
    for (const entry of bag.all(flag)) {
      const equals = entry.indexOf('=');
      if (equals <= 0 || equals === entry.length - 1) {
        throw new UsageError(
          `--${flag} expects <binding>=<value>, naming the bound command it applies to — for ` +
            `example --${flag} test=…. Received "${entry}".`,
        );
      }
      const name = entry.slice(0, equals);
      const value = entry.slice(equals + 1);
      const target = (bounds[name] ??= {});
      if (field === 'envAllowlist') {
        // The list replaces the reviewed list; it never appends to it. A
        // review states what is handed over, in full, readable off one line.
        target.envAllowlist = value.split(',').map((part) => part.trim());
        continue;
      }
      if (
        field === 'workerModelCatalogId' ||
        field === 'workerModelEffort' ||
        field === 'workerModelJustification'
      ) {
        // Three strings, and their shape is the scanner's exactly as a
        // timeout's range is: `init` and `init --accept` must refuse
        // identically, so nothing here judges what a value means.
        target[field] = value;
        continue;
      }
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) {
        throw new UsageError(`--${flag} expects ${unit}. Received "${value}" for "${name}".`);
      }
      target[field] = parsed;
    }
  }
  return bounds;
}

/**
 * Check parameters are given in the persisted `snake_case` form, because that
 * is what the Check definition's own parameter schema declares.
 */
function parseParams(entries: readonly string[]): Record<string, string> {
  const params: Record<string, string> = {};
  for (const entry of entries) {
    const equals = entry.indexOf('=');
    if (equals <= 0) throw new UsageError(`--param expects key=value, received "${entry}".`);
    params[entry.slice(0, equals)] = entry.slice(equals + 1);
  }
  return params;
}
