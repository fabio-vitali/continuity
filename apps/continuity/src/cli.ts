import { readdir, readFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { userInfo } from 'node:os';

import { toRecord } from '@continuity/contracts/runtime';
import {
  acceptCaseCommand,
  acceptProfileProposal,
  acceptProjectBrief,
  acceptProjectProcedure,
  inferenceBrief,
  assertDecisionReasonCode,
  ContinuityError,
  explainRun,
  inspectCase,
  inspectSignal,
  listCases,
  listRuns,
  listSignals,
  openCaseCommand,
  openCaseFromProposal,
  pollTracker,
  previewProfile,
  publishGrantSentence,
  publishScopeEntry,
  readStudioSnapshot,
  PUBLISH_GRANT_LIMIT_NOTE,
  PUBLISH_GRANT_STANDING_NOTE,
  startRunCommand,
  submitAgentAnswer,
  submitSignal,
  UsageError,
  verifyLedgerHistory,
  withReadSession,
  type ApplicationPorts,
  type Clock,
  type CommandEnvelope,
  type ExitCode,
} from '@continuity/core';
import { assertProjectBriefNamespace, briefIdentityFromFilename } from '@continuity/runtime';
import {
  continuityPaths,
  initializeWorkspace,
  newIdempotencyKey,
  projectBriefFile,
  projectProcedureFile,
} from '@continuity/storage';

// The one sentence about what the served page may do lives in the bundle that
// renders it, and the banner quotes it (ADR-0041 D-G). It is a dependency-free
// leaf: the CLI gains a string, not a module graph.
import { SERVED_SURFACE_CAN, SERVED_SURFACE_CANNOT } from '@continuity/contracts/studio-capability';

import { parseArguments, type Command, type GlobalOptions } from './args.js';
import { compose, type Composition } from './composition.js';
import {
  assembleStudioPage,
  FILE_SURFACE,
  readStudioTemplate,
  writeStudioPage,
} from './studio-page.js';
import { startStudioServer } from './studio-server.js';
import {
  acceptedRegisterNote,
  atLeast,
  renderInferenceBrief,
  renderCases,
  renderPoll,
  renderProposal,
  renderRescan,
  renderRunOutcome,
  renderRuns,
  renderSignals,
} from './render.js';

export const CONTINUITY_VERSION = '0.1.0';

const HELP = `continuity ${CONTINUITY_VERSION} — observe mode

  continuity init [--format json]                  scan and print the proposed Project Profile; with an
                                                   accepted profile this is the rescan: the same
                                                   deterministic scan, compared to the accepted content
                                                   and shown as a diff, as "no change", or — where the
                                                   declaration no longer declares what the profile binds
                                                   — as the scan's own refusal, which IS the diff a
                                                   person resolves; writes nothing either way
  continuity init --accept --reason <code>         record a Decision, then write the reviewed profile and
                                                   ledger; on a rescan, changed content becomes a new
                                                   profile version superseding the old — never a rewrite,
                                                   and an unchanged rescan writes nothing
       [--test-script <name>]                      verify a script package.json already declares, instead of \`test\`
                                                   (a rescan re-applies the accepted selection by default)
       [--bind-command <name>]...                  bind additional scripts package.json already declares, each
                                                   recorded as a sourced fact and a named command entry; \`test\`
                                                   remains the one role-named, TAP-checked binding, and the
                                                   scanner itself still proposes exactly one bound command
       [--command-timeout <binding>=<ms>]...       review the bounds of a binding by name, \`test\` included; a
       [--command-output-bytes <binding>=<n>]...   rescan re-applies the accepted values, so these say what
       [--command-env <binding>=A,B,C]...          moves. The environment list replaces the reviewed list and
                                                   names variables only — Continuity never reads, prints, or
                                                   records a value, and the list bounds what it hands over
                                                   rather than confining anything. The command a binding runs
                                                   is never settable: it is the project's own declared script
       [--worker-model <binding>=<tier id>]...     declare, for a binding used as a delegated worker, the model
       [--worker-effort <binding>=<effort>]...     tier and effort a Run will supply to it and the reason you
       [--worker-model-justification              chose them. All three or none; never on \`test\`. Continuity
         <binding>=<why>]...                       puts the tier's model id in CONTINUITY_WORKER_MODEL and the
                                                   effort in CONTINUITY_WORKER_EFFORT, composes no command line
                                                   from either, and verifies nothing: your script decides
                                                   whether to read them, and nothing anywhere records what the
                                                   worker ran on
  continuity signal submit <file|->                validate a Signal envelope, deduplicate by fingerprint, accept it
  continuity poll <owner>/<repo>                   read a tracker's open issues by their immutable ids,
                                                   record each as a Signal, and propose — it opens,
                                                   accepts and authorizes nothing. One bounded page,
                                                   and it says so when more exist. The credential comes
                                                   from CONTINUITY_GITHUB_TOKEN, or GITHUB_TOKEN, read
                                                   at the moment of use: Continuity stores none of it,
                                                   and it needs only Issues: read on the one repository
                                                   being polled. Re-polling the same issues records
                                                   nothing new; an edited issue is the same ask
       [--every <seconds>]                         the resident form: the same poll, fired in the
                                                   FOREGROUND once per interval — at least 5 seconds —
                                                   each firing printing its own outcome under the same
                                                   exit codes, until you stop it with Ctrl-C. A firing
                                                   that fails is printed and the next fires on
                                                   schedule: no counter, no retry, no backoff. Nothing
                                                   detaches, nothing is installed, nothing survives
                                                   the process, and nothing chooses work — a poll
                                                   records asks and proposes, which is the whole of
                                                   what a schedule may do unattended. Not combined
                                                   with --format json: the resident form is a schedule
                                                   a person watches, not a document a program reads
  continuity case open --from-signal <id> --from <path>
                                                   open a Case from a reviewed proposal file
                                                   (case-proposal.schema.json): a title, an outcome,
                                                   and one or more completion conditions, each naming
                                                   the Checks that decide it. It may also carry
                                                   "intended_procedure": { "procedure_id": …,
                                                   "version": … } — the Procedure its author means
                                                   the Case's FIRST Run to use. It is an intention,
                                                   not a binding and not a pin: nothing is resolved
                                                   when the Case is opened, every Run still binds
                                                   its own Procedure, and once one has, that Run is
                                                   what names the Procedure a next attempt uses
  continuity case open --from-signal <id> --title <t> --outcome <o>
                       --condition <text> --check <id@version> [--param key=value]
                                                   the single-condition flag form. It has no flag
                                                   for an intended Procedure, deliberately: that
                                                   intention is authored in a reviewed, committed
                                                   file or not at all
  continuity case accept <case-id> --reason <code> record the human-floor Decision that authorises work
       [--may-publish]                             also grant this Case's Runs the effect, in words: a
                                                   Run may publish a candidate branch to this
                                                   repository's own remote and open a pull request
                                                   there; it may not merge. The grant is a second entry
                                                   in the Decision's scope, resolved from your \`origin\`
                                                   remote — never typed, never inferred, never a default.
                                                   It authorises ONE published candidate: however often
                                                   a timer fires, Continuity publishes once per human
                                                   act, and a further publish needs this flag again.
                                                   Accept again without it to withdraw it before then,
                                                   which is recorded, not edited
  continuity procedure accept <path> --reason <code>
                                                   review and accept one of your own Procedure
                                                   definitions, pinning the bytes you read
  continuity brief accept <path> --reason <code>   review and accept one of your own Briefs — the
                                                   Markdown a delegated worker is given — pinning
                                                   the bytes you read
  continuity run start --case <id> --procedure <id@version>
       [--diff-out <path>]                         hand the diff a delegated run observed to a fresh
                                                   file outside this repository, before the clone is
                                                   destroyed; unset, it evaporates with the clone
  continuity run start --resume <run-id>           continue an interrupted Run. It is a NEW Run that
                                                   names the one it continues: its own id, its own
                                                   attempt number, its own record. The interrupted
                                                   Run stays in the ledger exactly as it is.
                                                   WHAT IT CARRIES: a recorded answer, and a
                                                   recorded candidate. An inference step whose
                                                   answer is on the record is replayed and no model
                                                   is invoked; a delegation step whose candidate is
                                                   on the record is RESTORED from the durable
                                                   artifact the record names, and no worker is
                                                   invoked. WHAT IT RE-RUNS: every command, every
                                                   time, and every Check, every time — an
                                                   observation cannot cross a process boundary
                                                   without becoming a claim about a moment that has
                                                   passed, so no verification is ever carried. A
                                                   carried answer is checked against the report THIS
                                                   Run produced, so a resumption can end worse than
                                                   a fresh attempt and can never end better than the
                                                   Checks say. A continued publish step RECONCILES:
                                                   it observes what the provider already holds under
                                                   the origin Run's own candidate ref and writes
                                                   only the half that is missing, so one grant is
                                                   still one branch. WHAT IT REFUSES, by name and
                                                   before anything runs: a delegation step whose
                                                   record names no durable candidate, or whose
                                                   artifact is gone or altered; a Procedure with two
                                                   delegation steps; a Procedure or Check whose
                                                   bytes no longer match what that Run pinned; a Run
                                                   that is not interrupted, unless it failed because
                                                   its publication is unsettled — the one failure a
                                                   continuation answers rather than skips; a Case
                                                   that is no longer open; and a Run with nothing on
                                                   its record to carry.
                                                   --resume is alone: the Case and the Procedure
                                                   version come from the resumed Run's own record,
                                                   so --case, --procedure and --diff-out are all
                                                   refused with it. It runs under the Case's LATEST
                                                   Decision, read fresh — which may not be the one
                                                   the interrupted Run cited
  continuity inference brief <case-id> --procedure <id@version>
                                                   what a pending inference step needs, and how to submit
  continuity agent submit --case <id> --procedure <id@version> --reported-model <id>
       [--cite <assertion>]... [--step <id>] [--overwrite]
                                                   submit a Case-bound answer with provenance
  continuity verify-history                        judge this project's own committed ledger history:
                                                   every committed revision of
                                                   .continuity/ledger/events.jsonl must be a
                                                   byte-prefix of the one committed after it, so a
                                                   revision that was rewritten, truncated or edited
                                                   after it was accepted is named rather than
                                                   trusted. It reads git and the file's committed
                                                   bytes; it checks out nothing, writes nothing, and
                                                   changes no record. Exit 0 when the history is
                                                   append-only, 1 when it is not, 2 when there is no
                                                   committed history to judge
  continuity list <signals|cases|runs>
  continuity inspect <signal|case|run> <id>
  continuity studio [--out <path>]                 write one self-contained page showing this
                                                   project's Signals, Cases, Runs, Decisions and
                                                   Check results, and print where it went. It is a
                                                   FILE, not a server: nothing listens, nothing is
                                                   served, and no socket is opened. Open it in a
                                                   browser; re-run this to refresh it, which is the
                                                   only refresh there is. It records nothing — no
                                                   button, no form, no control — and where the
                                                   record shows something awaiting you, it prints
                                                   the line you would type. One fact on it is not
                                                   from the record: whether a process held this
                                                   project's run lock when the page was produced,
                                                   read once, stated with that moment, and never
                                                   attributed to a Run. Default output:
                                                   .continuity/diagnostics/studio.html, which the
                                                   ignore file already covers; --out names any
                                                   other path. With --format json it prints the
                                                   same snapshot and writes no file
  continuity studio --serve                        serve the same page, and its acts, on 127.0.0.1
                                                   at a port the operating system chooses. It
                                                   writes no file at all. It is a FOREGROUND
                                                   process: it prints a one-time link, serves the
                                                   browser that opens it, prints a line for every
                                                   act and every refusal, and ends when you stop
                                                   it. Nothing detaches, no timer is installed,
                                                   and nothing survives it.
                                                   The page can record the Decision that accepts a
                                                   Case, a Procedure, a Brief or a Profile the
                                                   record proposes, the opening of a Case from a
                                                   committed proposal, and a committed Signal
                                                   envelope under .continuity/signals/ whose
                                                   fingerprint the ledger has not captured — each
                                                   the same command this CLI runs, under whatever
                                                   --actor you started this command with, and
                                                   never with a publish grant. It can also start
                                                   a Run the record proposes whole — a fresh
                                                   attempt, a continuation, or a Case's FIRST
                                                   Run where that Case's own committed proposal
                                                   named the Procedure in intended_procedure —
                                                   and never one whose plan would publish; where
                                                   it may not, the page prints the line and says
                                                   why it is a line rather than a control.
                                                   The link carries a one-time key, the session
                                                   lives in memory and dies with this process, and
                                                   nothing here is a boundary against anything
                                                   already running as you — the operating-system
                                                   user is still the security model. It is not
                                                   combined with --format json or --out: those are
                                                   different acts
  continuity --version | --help

Procedures — product-shipped (provenance: product)
  official.verify-declared-test@1.0.0   run the declared test command, then check it
  official.name-verifying-tests@1.0.0   also ask an agent step which assertions bear on
                                        the Case, and check every name it returns; the
                                        answer replays from the committed answers file
  official.name-verifying-tests@1.1.0   the same step, answered by an external coding
                                        agent through \`continuity agent submit\`

Procedures — your own (provenance: project)
  A definition you commit under .continuity/procedures/ as
  <id>.<version>.procedure.json, with an id beginning "project." — the "official."
  namespace belongs to the product. It may run reviewed profile commands, ask an
  agent step of any catalogue entry including a live one, and reference
  product-shipped Checks. It may not declare "mutating": true.

  A file has no authority by presence. Accept it with \`continuity procedure
  accept\`, which validates it, resolves every model it names against the
  catalogue, records a Decision, and pins the digest of what you read. Afterwards
  it loads only while the file still matches; edit it and the next Run refuses,
  naming the drift. Continuity never writes a definition file. \`inspect case\`
  shows each Procedure a Case used with its provenance and acceptance date.

Checks
  official.declared-test-passes@1.0.0   a named TAP assertion is ok, with no directive
                                        (params: test_name)
  official.declared-command-succeeds@1.0.0
                                        the preceding bound command exited zero — and nothing
                                        else: it reads no report, so it is strictly weaker than
                                        declared-test-passes on a test command (a suite whose
                                        every test is skipped still exits zero) and must never
                                        be presented as covering what that Check covers; it
                                        earns its keep on a second, non-test command
                                        (params: command — the bound command name it judges)
  official.citations-are-grounded@1.0.0 every string the agent step returned appears
                                        verbatim in the report it was given (no params)
  official.change-matches-declared-scope@1.0.0
                                        the change list Continuity observed in its own clone
                                        touched every declared path and nothing outside the
                                        declared scope. It reads WHERE a change landed, never
                                        WHAT it says: a change touching exactly the declared
                                        paths with entirely wrong content passes, and substance
                                        is judged by the other conditions a Case declares. It
                                        cannot see a change to a path the repository ignores,
                                        and a change list it could not read whole is a failure
                                        rather than a pass
                                        (params: must_change, may_change — path prefixes, no
                                        globs)

Agent steps
  Who answers an agent step is declared by the Model Catalog entry the versioned
  Procedure names, and never inferred: recorded.no-model-invoked replays an answer
  a human wrote into .continuity/recorded-answers.json; external.agent-supplied
  replays a Case-bound submission a coding agent made through \`continuity agent
  submit\` — its model is reported by that agent, not verified, and trust in the
  answer comes from the grounding Check; the anthropic.* entries make one live
  Messages API call and are named by no shipped Procedure. A missing answer or a
  missing credential fails the Run closed; nothing falls back, and nothing is
  ever improvised.

Global options
  --project <path>            project root (default: the current directory)
  --format text|json          output format (default: text)
  --verbosity quiet|normal|detailed|diagnostic
  --capture minimal|standard|diagnostic
  --actor <name>              who is recorded as acting. It is a display claim, not an identity:
                              Continuity does not authenticate it, and anything that can run this
                              command can type any name. At one operating-system user that is the
                              honest arrangement — possession of a shell is the authentication —
                              and every surface that shows an actor says so
  --idempotency-key <key>     makes a retried command safe to repeat

Decision reason codes
  reviewed-and-accepted, matches-observed-facts, outcome-agreed, scope-confirmed

Exit codes
  0  success
  1  a typed domain outcome that is not success — a Run's execution failed, its
     verification did not pass, or the reviewed mode forbids the Procedure
  2  usage, validation, or a fail-closed persistence failure; no state changed
  3  another Continuity command, or another Run, holds this project. "Not now",
     not a failure of the work: retry later. A Run no longer blocks ordinary
     commands — only a second Run is refused while one is executing

Continuity installs no timer and arms no unattended schedule. The one resident
form it ships is \`continuity poll --every\`: a foreground schedule around the one
command that only observes, alive exactly as long as the terminal that shows it.
(Until increment 34 this paragraph said Continuity has no scheduler at all; the
resident poll is one, in that bounded form, and the sentence moved with the
fact.) Scheduling anything else — \`run start\` above all — is a line you write
yourself in cron or launchd; Continuity does not read it and does not know it
exists, and the human names the Case and the Procedure. See "Run it on a timer"
in the README.

Observe mode means Continuity writes nothing outside .continuity/. It does not
sandbox the project's own declared test command.
`;

export interface CliDependencies {
  readonly cwd: string;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly readStdin: () => Promise<string>;
  /**
   * What a foreground command waits on. Two commands have one — `studio
   * --serve`, which serves until the person in front of it stops it, and
   * `poll --every`, which fires until they do — and it is a dependency so that
   * no test has to send this process a signal.
   */
  readonly awaitInterrupt: () => Promise<void>;
  /**
   * How the resident poll waits out one interval (ADR-0057 D-A). The default
   * is a real timer the interrupt clears, so a stopped process does not wait
   * out its own interval before exiting; it is a dependency so that a test can
   * make an interval instantaneous.
   */
  readonly waitBetweenFirings?: (ms: number, interrupted: Promise<void>) => Promise<void>;
  readonly clock?: Clock;
  readonly idempotencyKey?: string;
  readonly actor?: string;
}

function defaultDependencies(): CliDependencies {
  return {
    cwd: process.cwd(),
    env: process.env,
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
    readStdin: async () => {
      const chunks: Buffer[] = [];
      for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
      return Buffer.concat(chunks).toString('utf8');
    },
    // Ctrl-C in the terminal that started it, or a terminating signal from
    // whatever started that terminal. Nothing detaches, so this is the whole of
    // the lifecycle: the session dies with the process, and the process dies
    // with the person's own console.
    awaitInterrupt: () =>
      new Promise<void>((stop) => {
        process.once('SIGINT', () => stop());
        process.once('SIGTERM', () => stop());
      }),
    waitBetweenFirings: (ms, interrupted) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ms);
        void interrupted.then(() => {
          clearTimeout(timer);
          resolve();
        });
      }),
  };
}

/** The column the banner's hand-written lines are already broken at. */
const BANNER_WIDTH = 95;

/**
 * Break a composed sentence at the banner's own column.
 *
 * The capability sentence is assembled from a shared constant (ADR-0041 D-G), so
 * its line breaks are computed rather than typed. Everything else in the banner
 * stays hand-wrapped exactly as it was.
 */
function wrapped(sentence: string, width = BANNER_WIDTH): string {
  const lines: string[] = [];
  let line = '';
  for (const word of sentence.split(' ')) {
    if (line.length === 0) line = word;
    else if (`${line} ${word}`.length <= width) line = `${line} ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines.join('\n');
}

/**
 * What the operator's own console says while the page is being served. It names
 * what the page can record and the things it cannot, because a surface that
 * acts is exactly where a reader might otherwise assume it acts on more.
 */
function servedBanner(url: string, actor: string, awaiting: number): string {
  return (
    `\nContinuity Studio is serving this project at\n\n  ${url}\n\n` +
    'Open that link once, in one browser. It carries a one-time key: opening it exchanges the\n' +
    'key for a session held in memory, and the link is then spent. A second browser needs a\n' +
    'restart of this command.\n\n' +
    'This is a foreground process. It writes no file, it listens on the loopback interface\n' +
    'only, and it ends when you stop it with Ctrl-C.\n\n' +
    `${wrapped(
      `The page can record: ${SERVED_SURFACE_CAN}, as ${actor} — a display ` +
        `claim, not an identity. It ${SERVED_SURFACE_CANNOT}. Those stay lines you type here, ` +
        'and the page prints them for you to type.',
    )}\n\n` +
    `${awaiting} ${awaiting === 1 ? 'thing awaits' : 'things await'} a person in this record.\n`
  );
}

/**
 * The CLI. It parses, composes the ports, invokes one application command, and
 * maps the result onto the documented exit codes. It owns no business logic:
 * every surface calls the same commands and queries.
 */
export async function runCli(
  argv: readonly string[],
  overrides: Partial<CliDependencies> = {},
): Promise<ExitCode> {
  const deps: CliDependencies = { ...defaultDependencies(), ...overrides };

  let parsed;
  try {
    parsed = parseArguments(argv, deps.cwd, deps.actor ?? `human:${safeUsername()}`);
  } catch (error) {
    return report(error, deps, 'text');
  }

  const { options, command } = parsed;

  if (command.kind === 'help') {
    deps.stdout(HELP);
    return 0;
  }
  if (command.kind === 'version') {
    deps.stdout(
      options.format === 'json'
        ? `${JSON.stringify({ version: CONTINUITY_VERSION }, null, 2)}\n`
        : `${CONTINUITY_VERSION}\n`,
    );
    return 0;
  }

  const projectRoot = resolve(deps.cwd, options.project);
  const idempotencyKey = options.idempotencyKey ?? deps.idempotencyKey ?? newIdempotencyKey();
  const warn = (message: string) => {
    if (atLeast(options.verbosity, 'normal')) deps.stderr(`warning: ${message}\n`);
  };

  const composition = compose({
    projectRoot,
    capturePolicy: options.capture,
    idempotencyKey,
    env: deps.env,
    warn,
    ...(deps.clock ? { clock: deps.clock } : {}),
  });

  const envelope: CommandEnvelope = {
    actor: options.actor,
    correlationId: idempotencyKey,
    causationId: idempotencyKey,
    idempotencyKey,
  };

  try {
    return await dispatch(command, options, envelope, composition, deps, projectRoot);
  } catch (error) {
    return report(error, deps, options.format);
  } finally {
    await composition.shutdown();
  }
}

async function dispatch(
  command: Exclude<Command, { kind: 'help' } | { kind: 'version' }>,
  options: GlobalOptions,
  envelope: CommandEnvelope,
  composition: Composition,
  deps: CliDependencies,
  projectRoot: string,
): Promise<ExitCode> {
  const ports: ApplicationPorts = composition.ports;
  const emit = (payload: unknown, text: string) => {
    deps.stdout(options.format === 'json' ? `${JSON.stringify(payload, null, 2)}\n` : `${text}\n`);
  };

  switch (command.kind) {
    case 'init': {
      // One selection value reaches both branches, so the preview shows exactly
      // the proposal acceptance would record. On an onboarded project the
      // preview is the rescan: the accepted selections are re-applied by
      // default, and the fresh proposal is compared to the accepted content.
      const scan = {
        ...(command.testScript === null ? {} : { testScript: command.testScript }),
        ...(command.bindCommands.length === 0 ? {} : { bindCommands: command.bindCommands }),
        ...(Object.keys(command.commandBounds).length === 0
          ? {}
          : { commandBounds: command.commandBounds }),
      };
      // What the human typed, so a printed accept line can reproduce every
      // input that shaped the proposal it is printed under (ADR-0026 D-C, F5).
      const reviewed = {
        ...(command.testScript === null ? {} : { testScript: command.testScript }),
        ...(command.bindCommands.length === 0 ? {} : { bindCommands: command.bindCommands }),
        ...(Object.keys(command.commandBounds).length === 0
          ? {}
          : { commandBounds: command.commandBounds }),
      };
      if (!command.accept) {
        const preview = await previewProfile(ports, scan);
        if (preview.diff === null && preview.proposal !== null) {
          emit(toRecord(preview.proposal), renderProposal(preview.proposal, reviewed));
          return 0;
        }
        if (preview.diff === null) throw new Error('a first scan always carries a proposal');
        emit(
          {
            proposal: preview.proposal === null ? null : toRecord(preview.proposal),
            diff: toRecord(preview.diff),
          },
          renderRescan(
            { proposal: preview.proposal, diff: preview.diff, testScript: preview.testScript },
            reviewed,
          ),
        );
        return 0;
      }
      // Everything that can be rejected is rejected before anything is created,
      // so a refused acceptance leaves no `.continuity/` behind.
      const reasonCode = assertDecisionReasonCode(command.reason ?? '');
      const preview = await previewProfile(ports, scan);
      if (preview.proposal === null) {
        throw new UsageError(
          `The accepted bound script no longer resolves, so there is nothing to accept yet.\n` +
            `${preview.diff?.scanRefusal ?? 'The deterministic scan refused.'}\n` +
            'Rebind with `continuity init --accept --test-script <name>` (a script ' +
            'package.json declares), or restore the script the accepted profile binds.',
        );
      }
      // `.continuity/` appears only on acceptance: `continuity init` on its own
      // leaves the project exactly as it found it.
      const workspace = await initializeWorkspace(continuityPaths(projectRoot));
      const accepted = await acceptProfileProposal(ports, envelope, {
        proposal: preview.proposal,
        reasonCode,
        ...scan,
      });
      // Neutral on purpose: the file may be the consumer's own or this
      // product's from an earlier acceptance; "found, left untouched" is true
      // either way.
      const gitignoreNote =
        workspace.gitignore === 'kept'
          ? `\nFound an existing .continuity/.gitignore and left it untouched; the local ` +
            `categories Continuity would have ignored there are evidence/, diagnostics/, and lock.`
          : '';
      emit(
        {
          profile: toRecord(accepted.profile),
          decision: toRecord(accepted.decision),
          digest: accepted.digest,
          already_accepted: accepted.alreadyAccepted,
          ...(accepted.supersededProfileId === undefined
            ? {}
            : { superseded_profile_id: accepted.supersededProfileId }),
        },
        (accepted.alreadyAccepted
          ? `The rescan proposes no change against the accepted Project Profile ` +
            `${accepted.profile.profileId}; nothing was written.`
          : accepted.supersededProfileId !== undefined
            ? `Accepted Project Profile ${accepted.profile.profileId} (mode: ` +
              `${accepted.profile.mode}), superseding ${accepted.supersededProfileId}.\n` +
              `Decision ${accepted.decision.decisionId} recorded with reason ` +
              `${accepted.decision.reasonCode}: ${accepted.decision.summary}\n` +
              `Rewrote .continuity/profile.json after the Decision was persisted.`
            : `Accepted Project Profile ${accepted.profile.profileId} (mode: ${accepted.profile.mode}).\n` +
              `Decision ${accepted.decision.decisionId} recorded with reason ${accepted.decision.reasonCode}.\n` +
              `Wrote .continuity/profile.json and .continuity/ledger/events.jsonl.`) +
          gitignoreNote +
          // **Which register moved, and what accepting it did** (ADR-0037 D-E
          // item 2). This matters most for the person who typed `init --accept`
          // without ever typing `init`, which nothing forbids: they never saw the
          // review, and this is the only place the consequence reaches them. Same
          // function, same claim, past tense. `preview.diff` is the diff the
          // acceptance recorded — `acceptProfileProposal` compares the same
          // accepted content against the same proposal.
          (accepted.supersededProfileId === undefined || preview.diff === null
            ? ''
            : acceptedRegisterNote(preview.diff)),
      );
      return 0;
    }

    case 'signal-submit': {
      const raw =
        command.source === '-'
          ? await deps.readStdin()
          : await readFile(resolve(projectRoot, command.source), 'utf8');
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch (error) {
        throw new UsageError(`The Signal envelope is not valid JSON. ${(error as Error).message}`);
      }
      const result = await submitSignal(ports, envelope, { envelope: parsed });
      if (result.outcome === 'deduplicated') {
        emit(
          {
            outcome: 'deduplicated',
            fingerprint: result.fingerprint,
            duplicate_of_signal_id: result.duplicateOfSignalId,
          },
          `Deduplicated: fingerprint ${result.fingerprint} already arrived as ${result.duplicateOfSignalId}. No Signal was added.`,
        );
        return 0;
      }
      emit(
        { outcome: 'accepted', signal: toRecord(result.signal) },
        `Accepted Signal ${result.signal.signalId} (${result.signal.type}).\n` +
          'A Signal proposes attention. It carries no mutation authority.',
      );
      return 0;
    }

    case 'poll': {
      // The resident form (ADR-0057 D-A): §6 step 4's second half, packaging.
      // The same poll, fired in the foreground once per interval, each firing
      // its own application act with its own composition — exactly as the
      // served surface opens one session per request — until the person stops
      // the process. Nothing detaches, nothing is installed, nothing survives
      // it, and nothing chooses work: a poll records asks and proposes, which
      // is the whole of what a schedule may do unattended (ADR-0030 D-G).
      if (command.everySeconds !== null) {
        return residentPoll(command.container, command.everySeconds, options, deps, projectRoot);
      }
      const result = await pollTracker(ports, envelope, {
        container: command.container,
        // The domain reads no filesystem, so the surface tells it what reviewed
        // proposals this project already carries. They are named as candidates,
        // never chosen.
        candidateProposals: await committedCaseProposals(projectRoot),
      });
      emit(
        {
          provider: result.provider,
          container: result.container,
          host: result.host,
          items_read: result.itemsRead,
          pull_requests_skipped: result.pullRequestsSkipped,
          more_pages_exist: result.morePagesExist,
          recorded: result.recorded,
          remembered: result.remembered,
          issues: result.issues.map((issue) => ({
            item_id: issue.itemId,
            display_key: issue.displayKey,
            observed_title: issue.observedTitle,
            url: issue.url,
            fingerprint: issue.fingerprint,
            outcome: issue.outcome,
            signal_id: issue.signalId,
            ...(issue.contentChanged === undefined
              ? {}
              : { content_changed: issue.contentChanged }),
            correlation: toRecord(issue.correlation),
            // The envelope that was submitted, verbatim. Piping it back into
            // `continuity signal submit -` deduplicates, which is what makes
            // "a poll has no privileged ingress" falsifiable (ADR-0028 D-E).
            submitted_envelope: issue.envelope,
          })),
        },
        renderPoll(result),
      );
      // A complete observation of nothing is a success, said in words above and
      // distinguished from a failure here.
      return 0;
    }

    case 'case-open': {
      const opened =
        command.from !== undefined
          ? await openCaseFromProposal(ports, envelope, {
              fromSignalId: command.fromSignal,
              document: await readJsonFile(command.from, projectRoot, 'no Case was opened'),
              location: command.from,
            })
          : await openCaseCommand(ports, envelope, {
              fromSignalId: command.fromSignal,
              title: command.title,
              intendedOutcome: command.outcome,
              conditionStatement: command.condition,
              checkId: command.check.id,
              checkVersion: command.check.version,
              params: command.params,
            });
      const conditionCount = opened.case.completionConditions.length;
      emit(
        { case: toRecord(opened.case), already_open: opened.alreadyOpen },
        `Opened Case ${opened.case.caseId} — ${opened.case.acceptance}, ${opened.case.lifecycle} — with ` +
          `${conditionCount} completion ${conditionCount === 1 ? 'condition' : 'conditions'}.\n` +
          `Accept it with: continuity case accept ${opened.case.caseId} --reason outcome-agreed`,
      );
      return 0;
    }

    case 'case-accept': {
      const accepted = await acceptCaseCommand(ports, envelope, {
        caseId: command.caseId,
        reasonCode: command.reason,
        mayPublish: command.mayPublish,
      });
      // The grant is shown in words at the moment it is recorded, and again
      // before every Run that may act on it. Both halves of the honesty are
      // printed with it: what the permission covers, and what Continuity cannot
      // see about the credential behind it (ADR-0029 D-B, D-G).
      const grantLines =
        accepted.grant === undefined
          ? ''
          : `\n${publishGrantSentence(accepted.grant.host, accepted.grant.container)}\n` +
            `${PUBLISH_GRANT_STANDING_NOTE}\n${PUBLISH_GRANT_LIMIT_NOTE}`;
      emit(
        {
          case: toRecord(accepted.case),
          decision: toRecord(accepted.decision),
          already_accepted: accepted.alreadyAccepted,
          ...(accepted.supersedesDecisionId === undefined
            ? {}
            : { supersedes_decision_id: accepted.supersedesDecisionId }),
          ...(accepted.grant === undefined
            ? {}
            : {
                publish_grant: {
                  provider: accepted.grant.provider,
                  container: accepted.grant.container,
                  host: accepted.grant.host,
                  scope_entry: publishScopeEntry(accepted.grant.container),
                },
              }),
        },
        accepted.alreadyAccepted
          ? `Case ${accepted.case.caseId} was already accepted; nothing changed.`
          : (accepted.supersedesDecisionId === undefined
              ? `Case ${accepted.case.caseId} is ready. Decision ` +
                `${accepted.decision.decisionId} recorded.`
              : `Case ${accepted.case.caseId} is ready. Decision ` +
                `${accepted.decision.decisionId} recorded, superseding ` +
                `${accepted.supersedesDecisionId}.\n` +
                `The earlier acceptance stays in the ledger exactly as it was; what changed is\n` +
                `which Decision the next Run acts under.` +
                (accepted.grant === undefined
                  ? '\nThis acceptance grants no publish permission, so a Run of this Case ' +
                    'publishes nothing.'
                  : '')) + grantLines,
      );
      return 0;
    }

    case 'procedure-accept': {
      const file = resolve(projectRoot, command.path);
      let raw: string;
      try {
        raw = await readFile(file, 'utf8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          throw new UsageError(`There is no file at ${command.path}.`);
        }
        throw error;
      }
      let document: unknown;
      try {
        document = JSON.parse(raw);
      } catch (error) {
        throw new UsageError(
          `${command.path} is not valid JSON, so it was not accepted. ${(error as Error).message}`,
        );
      }

      // A definition is loaded by the name its id and version imply, so a file
      // accepted from anywhere else would be pinned and then never found. That
      // is refused here rather than discovered at the first Run.
      const declared = document as { procedure_id?: unknown; version?: unknown };
      if (typeof declared.procedure_id === 'string' && typeof declared.version === 'string') {
        const expected = projectProcedureFile(
          composition.paths,
          declared.procedure_id,
          declared.version,
        );
        if (resolve(expected) !== file) {
          throw new UsageError(
            `A project Procedure definition is loaded from the path its own id and version ` +
              `imply. ${declared.procedure_id}@${declared.version} belongs at\n  ` +
              `.continuity/procedures/${declared.procedure_id}.${declared.version}.procedure.json\n` +
              `and was offered from ${command.path}. Move it there, then accept it: Continuity ` +
              'never writes a definition file on your behalf.',
          );
        }
      }

      const accepted = await acceptProjectProcedure(
        ports,
        envelope,
        composition.validateProjectProcedure,
        { document, location: command.path, reasonCode: command.reason },
      );
      emit(
        {
          procedure_id: accepted.procedureId,
          version: accepted.version,
          title: accepted.title,
          provenance: 'project',
          digest: accepted.digest,
          decision: toRecord(accepted.decision),
          accepted_at: accepted.acceptedAt,
          already_accepted: accepted.alreadyAccepted,
        },
        accepted.alreadyAccepted
          ? `${accepted.procedureId}@${accepted.version} was already accepted on ` +
              `${accepted.acceptedAt}, with these exact contents; nothing changed.`
          : `Accepted the consumer-owned Procedure ${accepted.procedureId}@${accepted.version} ` +
              `— "${accepted.title}".\n` +
              `Decision ${accepted.decision.decisionId} recorded with reason ` +
              `${accepted.decision.reasonCode}.\n` +
              `Its digest is pinned: ${accepted.digest}\n` +
              'The definition file stays yours — Continuity wrote only the ledger. Edit the file\n' +
              'and it stops loading, naming the drift; a changed definition is a new version,\n' +
              'never a rewrite. Start a Run with:\n' +
              `  continuity run start --case <id> --procedure ${accepted.procedureId}@` +
              `${accepted.version}`,
      );
      return 0;
    }

    case 'brief-accept': {
      const file = resolve(projectRoot, command.path);
      const identity = briefIdentityFromFilename(basename(file));
      if (!identity) {
        throw new UsageError(
          `A Brief declares its own id and version in its file name, because Markdown cannot ` +
            `name itself the way a JSON definition does. ${command.path} does not: a Brief file ` +
            'is named\n  .continuity/briefs/<brief-id>.<version>.brief.md\n' +
            'with an id beginning "project.", for example ' +
            '.continuity/briefs/project.fix-the-failing-test.1.0.0.brief.md.',
        );
      }
      assertProjectBriefNamespace(identity.briefId);
      const expected = projectBriefFile(composition.paths, identity.briefId, identity.version);
      if (resolve(expected) !== file) {
        throw new UsageError(
          `A Brief is loaded from the path its own id and version imply. ` +
            `${identity.briefId}@${identity.version} belongs at\n  ` +
            `.continuity/briefs/${identity.briefId}.${identity.version}.brief.md\n` +
            `and was offered from ${command.path}. Move it there, then accept it: Continuity ` +
            'never writes a Brief on your behalf.',
        );
      }
      let text: string;
      try {
        text = await readFile(file, 'utf8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          throw new UsageError(`There is no file at ${command.path}.`);
        }
        throw error;
      }

      const accepted = await acceptProjectBrief(ports, envelope, {
        text,
        location: command.path,
        briefId: identity.briefId,
        version: identity.version,
        reasonCode: command.reason,
      });
      emit(
        {
          brief_id: accepted.briefId,
          version: accepted.version,
          provenance: 'project',
          digest: accepted.digest,
          bytes: accepted.bytes,
          decision: toRecord(accepted.decision),
          accepted_at: accepted.acceptedAt,
          already_accepted: accepted.alreadyAccepted,
        },
        accepted.alreadyAccepted
          ? `${accepted.briefId}@${accepted.version} was already accepted on ` +
              `${accepted.acceptedAt}, with these exact bytes; nothing changed.`
          : `Accepted the consumer-owned Brief ${accepted.briefId}@${accepted.version} ` +
              `(${accepted.bytes} bytes).\n` +
              `Decision ${accepted.decision.decisionId} recorded with reason ` +
              `${accepted.decision.reasonCode}.\n` +
              `Its digest is pinned: ${accepted.digest}\n` +
              'The Brief stays yours — Continuity wrote only the ledger. Edit the file and a\n' +
              'delegation step stops loading it, naming the drift; a changed Brief is a new\n' +
              'version, never a rewrite.\n' +
              'It is the only free text a delegated worker is given, and it grants no authority:\n' +
              'what a delegated Run proves is decided by the Checks the Case declares.',
      );
      return 0;
    }

    case 'inference-brief': {
      return withReadSession<ExitCode>(ports, async (session) => {
        const brief = await inferenceBrief(session, {
          caseId: command.caseId,
          procedureId: command.procedure.id,
          procedureVersion: command.procedure.version,
        });
        emit(toRecord(brief), renderInferenceBrief(brief));
        return 0;
      });
    }

    case 'agent-submit': {
      const result = await submitAgentAnswer(ports, envelope, {
        caseId: command.caseId,
        procedureId: command.procedure.id,
        procedureVersion: command.procedure.version,
        stepId: command.stepId,
        citedAssertions: command.citations,
        reportedModelId: command.reportedModel,
        overwrite: command.overwrite,
      });
      emit(
        toRecord(result),
        `${result.overwrote ? 'Replaced the submission' : 'Recorded a submission'} for Case ` +
          `${result.caseId}, step "${result.stepId}".\n` +
          `Reported model: ${result.provenance.reportedModelId} (reported, not verified).\n` +
          `Submitted by ${result.provenance.submittedBy} at ${result.provenance.submittedAt}.\n` +
          'A submission is consumer input: no ledger event was written. The Run that consumes\n' +
          'it records what was used. Start it with:\n' +
          `  continuity run start --case ${result.caseId} --procedure ` +
          `${command.procedure.id}@${command.procedure.version}`,
      );
      return 0;
    }

    case 'run-start': {
      const result = await startRunCommand(
        ports,
        envelope,
        command.resumeRunId === undefined
          ? {
              caseId: command.caseId,
              procedureId: command.procedure.id,
              procedureVersion: command.procedure.version,
              ...(command.diffOut === null ? {} : { diffOut: resolve(deps.cwd, command.diffOut) }),
            }
          : { resumeRunId: command.resumeRunId },
      );
      emit(
        {
          run: toRecord(result.run),
          execution: result.execution,
          verification: result.verification,
          already_run: result.alreadyRun,
          summary: result.summary,
          steps: result.steps.map((step) => toRecord(step)),
          checks: result.checkResults.map((check) => toRecord(check)),
          ...(result.diffCapturedTo === undefined
            ? {}
            : { diff_captured_to: result.diffCapturedTo }),
          // What the granted publish step did, so a program can branch on a
          // fact rather than on an exit code: a Run that verified but could not
          // publish exits 0, and this is where it says so (ADR-0029 D-I).
          ...(result.publication === undefined
            ? {}
            : { publication: toRecord(result.publication) }),
        },
        renderRunOutcome(result, options.verbosity),
      );
      // The exit contract is untouched in substance (ADR-0020 D-C): 0 when the
      // attempt succeeded and its verification passed; 1 for every other typed
      // domain outcome. "There was nothing to run again" still exits 0, and it
      // still means a Run that already **landed** — it is now read off the two
      // recorded facts instead of off a boolean that short-circuited them, which
      // is what made an interrupted Run report success (ADR-0034 D-K).
      return result.execution === 'succeeded' && result.verification === 'passed' ? 0 : 1;
    }

    case 'studio': {
      // A read command: no writer lock, no run lock, nothing swept and nothing
      // appended, so it succeeds while a Run executes (ADR-0031 D-F). In served
      // mode the same holds while it is idle — the writer lock is taken for the
      // one transition the one act records, and for nothing else (ADR-0033 D-H).
      // The one construction both modes share (ADR-0043 D-A): file mode and
      // served mode differ in the surface they render, never in the document.
      const snapshot = await readStudioSnapshot(ports, {
        capturePolicy: options.capture,
        projectRoot,
        continuityVersion: CONTINUITY_VERSION,
      });
      if (command.serve) {
        // The preflight is the snapshot above: a project with no accepted
        // Profile refuses at exit 2 having bound nothing at all.
        const template = await readStudioTemplate();
        const running = await startStudioServer({
          // One application session per request, each with its own idempotency
          // key. The id generator is seeded from that key, so a shared
          // composition would mint one Decision id for every act.
          openSession: () => {
            const key = newIdempotencyKey();
            const session = compose({
              projectRoot,
              capturePolicy: options.capture,
              idempotencyKey: key,
              env: deps.env,
              warn: () => {
                /* a served read is silent; a refusal gets its own printed line */
              },
              ...(deps.clock ? { clock: deps.clock } : {}),
            });
            return {
              ports: session.ports,
              // The browser cannot name an actor (ADR-0033 D-I). The Decision
              // records whatever this command was started with, which is
              // strictly narrower than the CLI — and not more authenticated for
              // being narrower.
              envelope: {
                actor: options.actor,
                correlationId: key,
                causationId: key,
                idempotencyKey: key,
              },
              // The same rules the CLI's own acceptance applies (ADR-0055
              // D-D): composed here, so the served module reaches no
              // definition machinery of its own.
              validateProjectProcedure: session.validateProjectProcedure,
              shutdown: session.shutdown,
            };
          },
          template,
          projectRoot,
          capturePolicy: options.capture,
          continuityVersion: CONTINUITY_VERSION,
          actor: options.actor,
          print: (line) => deps.stdout(`${line}\n`),
        });
        deps.stdout(servedBanner(running.url, options.actor, snapshot.snapshot.awaiting_count));
        // A foreground process, in a terminal a person is looking at. It ends
        // when they end it, and nothing survives it.
        await deps.awaitInterrupt();
        await running.close();
        deps.stdout('\nStopped serving. Nothing was written, and nothing is listening.\n');
        return 0;
      }
      if (options.format === 'json') {
        deps.stdout(`${JSON.stringify(snapshot, null, 2)}\n`);
        return 0;
      }
      const file =
        command.out === null
          ? join(composition.paths.diagnosticsDir, 'studio.html')
          : resolve(deps.cwd, command.out);
      const page = assembleStudioPage(await readStudioTemplate(), snapshot, FILE_SURFACE);
      await writeStudioPage(file, page);
      deps.stdout(
        `${file}\n` +
          `A snapshot of this project's record as of ${snapshot.snapshot.generated_at}, from ` +
          `${snapshot.snapshot.event_count} recorded events. Open it in a browser; run this ` +
          'command again to refresh it. It is a file, not a server: nothing is listening, and the ' +
          'page decides nothing.\n',
      );
      return 0;
    }

    // One read session per command, opened here and nowhere else (ADR-0042
    // D-F). The session is this command's one look at the record: it is not
    // stored, not shared with the next command, and unusable after this arm
    // returns.
    case 'verify-history': {
      const verdict = await verifyLedgerHistory(ports);
      emit(
        {
          ok: verdict.ok,
          revisions: verdict.revisions,
          seams: verdict.seams,
          detail: verdict.detail,
        },
        verdict.ok
          ? `The committed ledger history is append-only: ${verdict.detail}.`
          : `The committed ledger history is NOT append-only: ${verdict.detail}.\n\n` +
              'This is a fact about the commits, not about the file in front of you. An accepted ' +
              'event ledger is portable truth because it only ever grows; a revision that is not ' +
              'a byte-prefix of the next one was rewritten, truncated or edited after it was ' +
              'accepted. Nothing here has been changed — recover the history, or record what ' +
              'happened to it.',
      );
      return verdict.ok ? 0 : 1;
    }

    case 'list': {
      return withReadSession<ExitCode>(ports, async (session) => {
        if (command.what === 'signals') {
          const signals = await listSignals(session);
          emit(
            signals.map((signal) => toRecord(signal)),
            renderSignals(signals, options.verbosity),
          );
          return 0;
        }
        if (command.what === 'cases') {
          const cases = await listCases(session);
          emit(
            cases.map((entry) => toRecord(entry)),
            renderCases(cases, options.verbosity),
          );
          return 0;
        }
        const runs = await listRuns(session);
        emit(
          runs.map((run) => toRecord(run)),
          renderRuns(runs, options.verbosity),
        );
        return 0;
      });
    }

    case 'inspect': {
      return withReadSession<ExitCode>(ports, async (session) => {
        if (command.what === 'run') {
          const explanation = await explainRun(session, command.id, {
            capturePolicy: options.capture,
            projectRoot,
          });
          // The explanation is typed and camelCase in memory, and `snake_case`
          // on the wire — one conversion, at the edge, by the same function
          // every other exchanged record uses (ADR-0050 D-E).
          deps.stdout(`${JSON.stringify(toRecord(explanation), null, 2)}\n`);
          return 0;
        }
        // Typed and camelCase in memory, `snake_case` on the wire — one
        // conversion, at the edge, by the same function every other exchanged
        // record uses (ADR-0055 D-B, `C11`'s recipe).
        const record =
          command.what === 'signal'
            ? toRecord(await inspectSignal(session, command.id))
            : toRecord(await inspectCase(session, command.id));
        deps.stdout(`${JSON.stringify(record, null, 2)}\n`);
        return 0;
      });
    }
  }
}

/**
 * The resident poll (ADR-0057 D-A): a foreground loop around the one command
 * that only observes. Each firing is one poll under the same exit contract —
 * its own composition, its own idempotency key, its outcome printed where a
 * single poll would print it — and a firing that fails prints its outcome and
 * the next fires on schedule: no counter, no escalation, no retry, no backoff.
 * The process exits 0 when the person stops it, because stopping a schedule is
 * not a failure of the work.
 */
async function residentPoll(
  container: string,
  everySeconds: number,
  options: GlobalOptions,
  deps: CliDependencies,
  projectRoot: string,
): Promise<ExitCode> {
  let interrupted = false;
  const interruption = deps.awaitInterrupt().then(() => {
    interrupted = true;
  });
  const wait =
    deps.waitBetweenFirings ??
    ((ms: number, until: Promise<void>) =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ms);
        void until.then(() => {
          clearTimeout(timer);
          resolve();
        });
      }));

  deps.stdout(
    `Polling ${container} every ${everySeconds} s, in the foreground. Each firing is one poll\n` +
      'under the same exit codes; a firing that fails is printed and the next fires on\n' +
      'schedule. Stop it with Ctrl-C. Nothing detaches, nothing is installed, and nothing\n' +
      'survives this process: it is the schedule.\n\n',
  );

  const fireOnce = async (): Promise<ExitCode> => {
    // One composition per firing, each with its own idempotency key — the
    // served surface's per-request discipline, for the same reason: each
    // firing is its own act, and the id generator is seeded from the key.
    const key = newIdempotencyKey();
    const session = compose({
      projectRoot,
      capturePolicy: options.capture,
      idempotencyKey: key,
      env: deps.env,
      warn: (message) => {
        if (atLeast(options.verbosity, 'normal')) deps.stderr(`warning: ${message}\n`);
      },
      ...(deps.clock ? { clock: deps.clock } : {}),
    });
    try {
      const result = await pollTracker(
        session.ports,
        { actor: options.actor, correlationId: key, causationId: key, idempotencyKey: key },
        { container, candidateProposals: await committedCaseProposals(projectRoot) },
      );
      deps.stdout(`${renderPoll(result)}\n`);
      return 0;
    } catch (error) {
      return report(error, deps, 'text');
    } finally {
      await session.shutdown();
    }
  };

  let firing = 0;
  while (!interrupted) {
    firing += 1;
    const code = await fireOnce();
    deps.stdout(
      `— firing ${firing} ended with exit code ${code}; the next fires in ${everySeconds} s.\n`,
    );
    if (interrupted) break;
    await wait(everySeconds * 1000, interruption);
  }
  deps.stdout(
    `\nStopped after ${firing} ${firing === 1 ? 'firing' : 'firings'}. Nothing is scheduled ` +
      'anywhere: the schedule was this process, and it has ended.\n',
  );
  return 0;
}

/**
 * The reviewed Case proposals this project already carries. A poll names them
 * as candidates a human may choose between when an ask has no Case — never one
 * chosen for them, and never a file with any authority by presence.
 */
async function committedCaseProposals(projectRoot: string): Promise<string[]> {
  try {
    const dir = join(projectRoot, '.continuity', 'cases');
    const names = await readdir(dir);
    return names
      .filter((name) => name.endsWith('.case.json'))
      .sort()
      .map((name) => `.continuity/cases/${name}`);
  } catch {
    // No directory is the ordinary case: a project need not carry any.
    return [];
  }
}

/** Read and parse a JSON file the CLI was pointed at, with friendly failures. */
async function readJsonFile(
  path: string,
  projectRoot: string,
  failPhrase: string,
): Promise<unknown> {
  const file = resolve(projectRoot, path);
  let raw: string;
  try {
    raw = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new UsageError(`There is no file at ${path}.`);
    }
    throw error;
  }
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new UsageError(
      `${path} is not valid JSON, so ${failPhrase}. ${(error as Error).message}`,
    );
  }
}

function report(error: unknown, deps: CliDependencies, format: 'text' | 'json'): ExitCode {
  if (error instanceof ContinuityError) {
    if (format === 'json') {
      deps.stderr(
        `${JSON.stringify(
          {
            error: {
              category: error.category,
              reason_code: error.reasonCode,
              message: error.message,
              details: error.details,
            },
          },
          null,
          2,
        )}\n`,
      );
    } else {
      deps.stderr(`${error.message}\n`);
    }
    return error.exitCode;
  }
  const message = error instanceof Error ? error.message : String(error);
  deps.stderr(`${message}\n`);
  return 2;
}

function safeUsername(): string {
  try {
    return userInfo().username;
  } catch {
    return 'unknown';
  }
}
